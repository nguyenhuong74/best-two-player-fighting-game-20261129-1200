// The stage: a dusk arena that never fights the fighters. A warm gradient sky, a
// low sun, two ridges of mountains, stone floor, hanging banners and two torches
// whose flames flicker with the clock. Everything is drawn from shapes, so the
// stage needs no image files.
import { FIELD, PALETTE } from './config.js';

function ridge(context, baseY, amplitude, colour, phase, width) {
  context.fillStyle = colour;
  context.beginPath();
  context.moveTo(0, FIELD.height);
  context.lineTo(0, baseY);
  for (let x = 0; x <= FIELD.width; x += 80) {
    const y = baseY - Math.abs(Math.sin(x * 0.004 + phase)) * amplitude - Math.sin(x * 0.011 + phase * 2) * amplitude * 0.35;
    context.lineTo(x, y);
  }
  context.lineTo(FIELD.width, FIELD.height);
  context.closePath();
  context.fill();
}

function torch(context, x, time, seed) {
  const flame = Math.sin(time * 6 + seed) * 3 + Math.sin(time * 11 + seed * 2) * 2;
  // Bracket and pole.
  context.fillStyle = '#1c1424';
  context.fillRect(x - 3, 468, 6, 86);
  context.fillStyle = '#57406b';
  context.fillRect(x - 14, 462, 28, 8);
  // Flame: two layered teardrops that wobble with the clock.
  context.fillStyle = '#ff7b2f';
  context.beginPath();
  context.moveTo(x, 438 + flame);
  context.quadraticCurveTo(x + 14, 458, x + 4, 466);
  context.quadraticCurveTo(x, 470, x - 4, 466);
  context.quadraticCurveTo(x - 14, 458, x, 438 + flame);
  context.fill();
  context.fillStyle = '#ffd166';
  context.beginPath();
  context.moveTo(x, 448 + flame);
  context.quadraticCurveTo(x + 8, 460, x + 2, 466);
  context.quadraticCurveTo(x, 468, x - 2, 466);
  context.quadraticCurveTo(x - 8, 460, x, 448 + flame);
  context.fill();
  // Warm glow on the floor.
  const glow = context.createRadialGradient(x, 470, 4, x, 470, 90);
  glow.addColorStop(0, 'rgba(255, 157, 69, 0.28)');
  glow.addColorStop(1, 'rgba(255, 157, 69, 0)');
  context.fillStyle = glow;
  context.beginPath();
  context.arc(x, 470, 90, 0, Math.PI * 2);
  context.fill();
}

function banner(context, x, colour, emblem) {
  const top = 150;
  context.fillStyle = colour;
  context.beginPath();
  context.moveTo(x - 34, top);
  context.lineTo(x + 34, top);
  context.lineTo(x + 34, top + 122);
  context.lineTo(x, top + 100);
  context.lineTo(x - 34, top + 122);
  context.closePath();
  context.fill();
  context.strokeStyle = PALETTE.bannerGold;
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(x - 34, top);
  context.lineTo(x + 34, top);
  context.lineTo(x + 34, top + 122);
  context.lineTo(x, top + 100);
  context.lineTo(x - 34, top + 122);
  context.closePath();
  context.stroke();
  context.fillStyle = PALETTE.bannerGold;
  context.font = 'bold 44px system-ui, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(emblem, x, top + 56);
}

/** Draw the whole stage behind the fighters. `time` is seconds, for the flames. */
export function drawStage(context, time) {
  // Sky.
  const sky = context.createLinearGradient(0, 0, 0, FIELD.groundY);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  context.fillStyle = sky;
  context.fillRect(0, 0, FIELD.width, FIELD.groundY);

  // Low sun with a soft halo.
  const halo = context.createRadialGradient(640, 300, 10, 640, 300, 190);
  halo.addColorStop(0, 'rgba(255, 209, 102, 0.55)');
  halo.addColorStop(1, 'rgba(255, 209, 102, 0)');
  context.fillStyle = halo;
  context.beginPath();
  context.arc(640, 300, 190, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = PALETTE.sun;
  context.beginPath();
  context.arc(640, 300, 54, 0, Math.PI * 2);
  context.fill();

  ridge(context, 470, 90, PALETTE.mountainFar, 1.7);
  ridge(context, 520, 70, PALETTE.mountainNear, 4.2);

  // Arena floor.
  context.fillStyle = PALETTE.ground;
  context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  context.fillStyle = PALETTE.groundTop;
  context.fillRect(0, FIELD.groundY, FIELD.width, 10);
  context.fillStyle = PALETTE.floorLine;
  for (let x = 40; x < FIELD.width; x += 120) {
    context.fillRect(x, FIELD.groundY + 34, 2, FIELD.height - FIELD.groundY - 34);
  }
  context.fillRect(0, FIELD.groundY + 34, FIELD.width, 2);

  // Centre emblem worn into the floor.
  context.strokeStyle = 'rgba(255, 209, 102, 0.35)';
  context.lineWidth = 3;
  context.beginPath();
  context.arc(640, FIELD.groundY + 62, 46, 0, Math.PI * 2);
  context.stroke();
  context.beginPath();
  context.moveTo(640, FIELD.groundY + 26);
  context.lineTo(640, FIELD.groundY + 98);
  context.moveTo(604, FIELD.groundY + 62);
  context.lineTo(676, FIELD.groundY + 62);
  context.stroke();

  banner(context, 150, PALETTE.banner, 'K');
  banner(context, 1130, '#2e7d74', 'B');
  torch(context, 250, time, 1.3);
  torch(context, 1030, time, 2.9);
}
