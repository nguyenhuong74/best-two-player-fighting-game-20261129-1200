// Particles: hit sparks, dust and drifting embers. A fixed pool, allocated once —
// nothing here allocates while the game runs. Sparks are short bright streaks that
// fly out from the point of impact; dust puffs rise where feet land and slide.
import { FIELD, PALETTE } from './config.js';

const SPARKS = 48;
const DUST = 24;
const EMBERS = 26;

export function createParticles(random) {
  const sparks = [];
  for (let index = 0; index < SPARKS; index += 1) {
    sparks.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, colour: PALETTE.spark });
  }
  const dust = [];
  for (let index = 0; index < DUST; index += 1) {
    dust.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 4 });
  }
  const embers = [];
  for (let index = 0; index < EMBERS; index += 1) {
    embers.push({ x: random() * FIELD.width, y: 120 + random() * 420, speed: 12 + random() * 26, sway: random() * Math.PI * 2, size: 1.5 + random() * 2.5 });
  }
  return { sparks, dust, embers, random, time: 0 };
}

function free(list) {
  for (let index = 0; index < list.length; index += 1) if (!list[index].active) return list[index];
  return null;
}

/** A burst of sparks at (x, y): `power` scales the count and speed. */
export function burst(particles, x, y, power, blocked) {
  const count = blocked ? 8 : Math.min(22, 10 + power);
  for (let index = 0; index < count; index += 1) {
    const spark = free(particles.sparks);
    if (spark === null) return;
    const angle = particles.random() * Math.PI * 2;
    const speed = (blocked ? 160 : 320) + particles.random() * (blocked ? 120 : 380);
    spark.active = true;
    spark.x = x;
    spark.y = y;
    spark.vx = Math.cos(angle) * speed;
    spark.vy = Math.sin(angle) * speed - 60;
    spark.maxLife = 0.16 + particles.random() * 0.22;
    spark.life = spark.maxLife;
    spark.size = 2 + particles.random() * 3;
    spark.colour = blocked ? '#cfe8ff' : particles.random() < 0.3 ? PALETTE.sparkHot : PALETTE.spark;
  }
}

/** A soft dust puff at the fighter's feet, for landings and heavy steps. */
export function puff(particles, x, y, count = 5) {
  for (let index = 0; index < count; index += 1) {
    const mote = free(particles.dust);
    if (mote === null) return;
    mote.active = true;
    mote.x = x + (particles.random() - 0.5) * 40;
    mote.y = y - particles.random() * 6;
    mote.vx = (particles.random() - 0.5) * 90;
    mote.vy = -20 - particles.random() * 40;
    mote.maxLife = 0.4 + particles.random() * 0.3;
    mote.life = mote.maxLife;
    mote.size = 4 + particles.random() * 7;
  }
}

export function stepParticles(particles, dt) {
  particles.time += dt;
  for (const spark of particles.sparks) {
    if (!spark.active) continue;
    spark.life -= dt;
    if (spark.life <= 0) {
      spark.active = false;
      continue;
    }
    spark.vy += 900 * dt;
    spark.x += spark.vx * dt;
    spark.y += spark.vy * dt;
  }
  for (const mote of particles.dust) {
    if (!mote.active) continue;
    mote.life -= dt;
    if (mote.life <= 0) {
      mote.active = false;
      continue;
    }
    mote.x += mote.vx * dt;
    mote.y += mote.vy * dt;
    mote.vx *= 0.96;
  }
  for (const ember of particles.embers) {
    ember.y -= ember.speed * dt;
    ember.sway += dt * 1.4;
    ember.x += Math.sin(ember.sway) * 14 * dt;
    if (ember.y < 90) {
      ember.y = 560 + particles.random() * 60;
      ember.x = particles.random() * FIELD.width;
    }
  }
}

/** Draw sparks and dust (in world space) and the ambient embers behind the fighters. */
export function drawEmbers(context, particles) {
  for (const ember of particles.embers) {
    const alpha = 0.25 + 0.35 * Math.abs(Math.sin(ember.sway * 0.7));
    context.globalAlpha = alpha;
    context.fillStyle = PALETTE.torch;
    context.beginPath();
    context.arc(ember.x, ember.y, ember.size, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;
}

export function drawParticles(context, particles) {
  for (const mote of particles.dust) {
    if (!mote.active) continue;
    const ratio = mote.life / mote.maxLife;
    context.globalAlpha = ratio * 0.28;
    context.fillStyle = '#d8c9e8';
    context.beginPath();
    context.arc(mote.x, mote.y, mote.size * (1.6 - ratio * 0.6), 0, Math.PI * 2);
    context.fill();
  }
  for (const spark of particles.sparks) {
    if (!spark.active) continue;
    const ratio = spark.life / spark.maxLife;
    context.globalAlpha = ratio;
    context.strokeStyle = spark.colour;
    context.lineWidth = spark.size;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(spark.x, spark.y);
    context.lineTo(spark.x - spark.vx * 0.03, spark.y - spark.vy * 0.03);
    context.stroke();
  }
  context.globalAlpha = 1;
}
