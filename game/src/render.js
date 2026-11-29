// Drawing only: the match state in, pixels out. The 1280x720 arena is scaled to
// fit the window and centred. Fighters are drawn from shapes — Kestrel tall and
// lean with a trailing headband ribbon, Bulwark broad and armoured with a horned
// helm — so the two read apart at a glance. Health bars, round pips, the timer,
// SP meters, banners and the title, pause and match-end screens live here too.
import { FIELD, FONT, FIGHTER, PALETTE, ROUND_SECONDS } from './config.js';
import { drawEmbers, drawParticles } from './particles.js';
import { drawStage } from './stage.js';
import { roundSecondsLeft } from './combat.js';

export const SCREEN_TITLE = 0;
export const SCREEN_FIGHT = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_MATCH_END = 3;

/** Frames a banner takes to pop in, and how long the big centre banners hold. */
const BANNER_POP = 10;

function limb(context, x1, y1, x2, y2, width, colour) {
  context.strokeStyle = colour;
  context.lineWidth = width;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(x1, y1);
  context.lineTo(x2, y2);
  context.stroke();
}

function kneeBetween(hip, foot, forward) {
  return [(hip[0] + foot[0]) / 2 + forward, (hip[1] + foot[1]) / 2];
}

/**
 * The fighter's pose in local space: origin at the feet, +x forward, -y up.
 * Each state sets the hands, feet and lean; the walk cycle and the idle bob run
 * off the clock, so a standing fighter never looks frozen.
 */
function poseFor(fighter, time) {
  const bob = Math.sin(time * 2.2 + fighter.id * 2.4) * 2;
  const pose = {
    crouch: 0,
    lean: 0,
    hip: [0, -84 + bob * 0.4],
    shoulder: [0, -128 + bob],
    head: [4, -150 + bob],
    frontFoot: [20, 0],
    backFoot: [-20, 0],
    frontElbow: [24, -112 + bob],
    frontHand: [16, -118 + bob],
    backElbow: [-16, -110 + bob],
    backHand: [2, -132 + bob],
  };
  const phase = fighter.walkPhase;
  switch (fighter.state) {
    case 'walk': {
      const swing = Math.sin(phase) * 24;
      pose.frontFoot = [20 + swing, -Math.max(0, Math.cos(phase)) * 7];
      pose.backFoot = [-20 - swing, -Math.max(0, -Math.cos(phase)) * 7];
      pose.lean = 6;
      break;
    }
    case 'jump':
      pose.frontFoot = [14, -34];
      pose.backFoot = [-16, -20];
      pose.frontHand = [30, -138];
      pose.backHand = [-24, -136];
      pose.lean = 4;
      break;
    case 'block':
      pose.crouch = 16;
      pose.hip[1] += 16;
      pose.shoulder[1] += 16;
      pose.head[1] += 16;
      pose.frontElbow = [10, -112];
      pose.frontHand = [22, -138];
      pose.backElbow = [-8, -110];
      pose.backHand = [12, -142];
      break;
    case 'attack': {
      const attack = fighter.attack;
      if (attack !== null) {
        const { frame, timing } = attack;
        const windup = frame < timing.startup ? frame / timing.startup : 1;
        if (attack.name === 'jab') {
          pose.lean = 12;
          pose.frontElbow = [26 + windup * 18, -122];
          pose.frontHand = [30 + windup * 44, -124];
          pose.frontFoot = [30, 0];
        } else if (attack.name === 'heavy') {
          pose.lean = 18;
          pose.frontElbow = [16 + windup * 10, -146 + windup * 6];
          pose.frontHand = [26 + windup * 46, -138 + windup * 10];
          pose.backHand = [-18, -120];
          pose.frontFoot = [36, 0];
          pose.backFoot = [-30, 0];
        } else {
          pose.lean = 22;
          pose.frontElbow = [24 + windup * 20, -120];
          pose.frontHand = [30 + windup * 52, -122];
          pose.backElbow = [18 + windup * 16, -138];
          pose.backHand = [24 + windup * 48, -140];
          pose.frontFoot = [34, 0];
          pose.backFoot = [-28, 0];
        }
      }
      break;
    }
    case 'hit':
      pose.lean = -20;
      pose.head = [-12, -152 + bob];
      pose.frontHand = [34, -146];
      pose.backHand = [-28, -142];
      pose.frontFoot = [26, 0];
      pose.backFoot = [-28, 0];
      break;
    case 'blockstun':
      pose.lean = -10;
      pose.frontHand = [24, -136];
      pose.backHand = [14, -140];
      break;
    case 'win':
      pose.frontHand = [14, -186];
      pose.frontElbow = [20, -150];
      pose.lean = -4;
      pose.frontFoot = [24, 0];
      break;
    default:
      break;
  }
  return pose;
}

/** One fighter, drawn from shapes in local space (feet at the origin, +x forward). */
function drawFighterFigure(context, fighter, time, scale = 1) {
  const def = fighter.def;
  const bulky = fighter.key === 'bulwark';
  const limbWidth = bulky ? 17 : 11;
  const torsoWidth = bulky ? 46 : 26;
  const pose = poseFor(fighter, time);
  const [hipX, hipY] = pose.hip;
  const [shoulderX, shoulderY] = pose.shoulder;
  const [headX, headY] = pose.head;

  // Shadow on the floor, in world space before the local transform.
  context.save();
  context.translate(fighter.x, fighter.y);
  context.scale(fighter.facing * scale, scale);
  if (fighter.state === 'ko') context.rotate(-Math.PI / 2 + 0.12);

  // Special glow behind the fighter while its special is out.
  if (fighter.state === 'attack' && fighter.attack !== null && fighter.attack.name === 'special') {
    const glow = context.createRadialGradient(20, -90, 6, 20, -90, 110);
    glow.addColorStop(0, def.primary + '55');
    glow.addColorStop(1, def.primary + '00');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(20, -90, 110, 0, Math.PI * 2);
    context.fill();
  }

  // Back limbs first, so the torso covers their roots.
  const backKnee = kneeBetween(pose.hip, pose.backFoot, -6);
  limb(context, hipX, hipY, backKnee[0], backKnee[1], limbWidth, def.dark);
  limb(context, backKnee[0], backKnee[1], pose.backFoot[0], pose.backFoot[1], limbWidth - 2, def.dark);
  limb(context, shoulderX, shoulderY, pose.backElbow[0], pose.backElbow[1], limbWidth - 2, def.dark);
  limb(context, pose.backElbow[0], pose.backElbow[1], pose.backHand[0], pose.backHand[1], limbWidth - 3, def.skin);

  // Torso: a tapered slab, with a belt and a chest plate for Bulwark.
  context.strokeStyle = def.primary;
  context.lineWidth = torsoWidth;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(hipX, hipY);
  context.lineTo(shoulderX, shoulderY);
  context.stroke();
  context.strokeStyle = def.dark;
  context.lineWidth = 5;
  context.beginPath();
  context.moveTo(hipX - torsoWidth / 2 + 2, hipY - 4);
  context.lineTo(hipX + torsoWidth / 2 - 2, hipY - 4);
  context.stroke();
  if (bulky) {
    context.fillStyle = def.secondary;
    context.beginPath();
    context.arc(shoulderX - 6, shoulderY + 6, 15, 0, Math.PI * 2);
    context.arc(shoulderX + 6, shoulderY + 6, 15, 0, Math.PI * 2);
    context.fill();
  }

  // Front limbs.
  const frontKnee = kneeBetween(pose.hip, pose.frontFoot, 8);
  limb(context, hipX, hipY, frontKnee[0], frontKnee[1], limbWidth, def.primary);
  limb(context, frontKnee[0], frontKnee[1], pose.frontFoot[0], pose.frontFoot[1], limbWidth - 2, def.primary);
  limb(context, shoulderX, shoulderY, pose.frontElbow[0], pose.frontElbow[1], limbWidth - 2, def.primary);
  limb(context, pose.frontElbow[0], pose.frontElbow[1], pose.frontHand[0], pose.frontHand[1], limbWidth - 3, def.skin);
  // Fists read as fists.
  context.fillStyle = def.skin;
  context.beginPath();
  context.arc(pose.frontHand[0], pose.frontHand[1], limbWidth / 2 + 1, 0, Math.PI * 2);
  context.arc(pose.backHand[0], pose.backHand[1], limbWidth / 2, 0, Math.PI * 2);
  context.fill();

  // Head: skin, then the fighter's own gear.
  context.fillStyle = def.skin;
  context.beginPath();
  context.arc(headX, headY, 15, 0, Math.PI * 2);
  context.fill();
  if (bulky) {
    // Horned helm.
    context.fillStyle = def.dark;
    context.beginPath();
    context.arc(headX, headY - 3, 15, Math.PI, 0);
    context.fill();
    context.strokeStyle = '#e8e0d0';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(headX - 14, headY - 8);
    context.quadraticCurveTo(headX - 28, headY - 26, headX - 24, headY - 34);
    context.moveTo(headX + 14, headY - 8);
    context.quadraticCurveTo(headX + 28, headY - 26, headX + 24, headY - 34);
    context.stroke();
    context.fillStyle = '#1c1424';
    context.fillRect(headX + 2, headY - 4, 10, 4);
  } else {
    // Headband with a ribbon that trails behind and waves with the clock.
    context.strokeStyle = def.secondary;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(headX - 14, headY - 6);
    context.lineTo(headX + 14, headY - 6);
    context.stroke();
    const wave = Math.sin(time * 5 + fighter.id) * 8;
    context.strokeStyle = def.secondary;
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(headX - 12, headY - 4);
    context.quadraticCurveTo(headX - 44, headY - 2 + wave, headX - 66, headY + 10 + wave);
    context.stroke();
    context.fillStyle = '#1c1424';
    context.beginPath();
    context.arc(headX + 7, headY - 2, 2.4, 0, Math.PI * 2);
    context.fill();
  }

  // A fresh hit flashes the body white for a few frames: redrawn in white over
  // the torso and head, so the flash hugs the fighter instead of ballooning.
  if (fighter.state === 'hit' && fighter.stateFrame < 4) {
    context.globalAlpha = 0.35;
    context.strokeStyle = '#ffffff';
    context.lineWidth = torsoWidth;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(hipX, hipY);
    context.lineTo(shoulderX, shoulderY);
    context.stroke();
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(headX, headY, 15, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
  }
  context.restore();
}

function drawHealthBar(context, fighter, x, y, width, alignRight, displayedHp) {
  const ratio = Math.max(0, fighter.hp / FIGHTER.maxHp);
  const ghostRatio = Math.max(0, displayedHp / FIGHTER.maxHp);
  context.fillStyle = 'rgba(10, 6, 16, 0.75)';
  context.fillRect(x - 3, y - 3, width + 6, 26);
  context.fillStyle = '#3a2b45';
  context.fillRect(x, y, width, 20);
  // The pale ghost drains slowly behind the real bar: damage reads at a glance.
  if (ghostRatio > ratio) {
    context.fillStyle = PALETTE.hpGhost;
    context.fillRect(x, y, width * ghostRatio, 20);
  }
  const colour = ratio > 0.5 ? PALETTE.hpFull : ratio > 0.25 ? PALETTE.hpMid : PALETTE.hpLow;
  context.fillStyle = colour;
  if (alignRight) context.fillRect(x + width * (1 - ratio), y, width * ratio, 20);
  else context.fillRect(x, y, width * ratio, 20);
  context.strokeStyle = '#0d0812';
  context.lineWidth = 2;
  context.strokeRect(x, y, width, 20);
}

function drawPips(context, wins, x, y) {
  for (let index = 0; index < 2; index += 1) {
    context.fillStyle = index < wins ? PALETTE.bannerGold : 'rgba(245, 239, 230, 0.25)';
    context.beginPath();
    context.arc(x + index * 22, y, 8, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#0d0812';
    context.lineWidth = 2;
    context.stroke();
  }
}

function drawHud(context, match, displayedHp) {
  const [p1, p2] = match.fighters;
  const barWidth = 470;
  context.textBaseline = 'alphabetic';

  // Names and round pips.
  context.font = 'bold 22px ' + FONT;
  context.textAlign = 'left';
  context.fillStyle = p1.def.primary;
  context.fillText(p1.def.name.toUpperCase(), 40, 44);
  context.textAlign = 'right';
  context.fillStyle = p2.def.primary;
  context.fillText(p2.def.name.toUpperCase(), 1240, 44);
  drawPips(context, p1.roundsWon, 40, 62);
  drawPips(context, p2.roundsWon, 1240 - 22, 62);

  drawHealthBar(context, p1, 40, 76, barWidth, false, displayedHp[0]);
  drawHealthBar(context, p2, 1240 - barWidth, 76, barWidth, true, displayedHp[1]);

  // SP meters under the health bars.
  context.fillStyle = 'rgba(10, 6, 16, 0.75)';
  context.fillRect(37, 104, barWidth + 6, 10);
  context.fillRect(1240 - barWidth - 3, 104, barWidth + 6, 10);
  context.fillStyle = PALETTE.sp;
  context.fillRect(40, 106, barWidth * (p1.sp / FIGHTER.maxSp), 6);
  context.fillRect(1240 - barWidth + barWidth * (1 - p2.sp / FIGHTER.maxSp), 106, barWidth * (p2.sp / FIGHTER.maxSp), 6);
  context.font = 'bold 11px ' + FONT;
  context.textAlign = 'left';
  context.fillStyle = PALETTE.muted;
  context.fillText('SP — special ready at half bar', 40, 132);
  context.textAlign = 'right';
  context.fillText('SP — special ready at half bar', 1240, 132);

  // The round clock.
  context.fillStyle = 'rgba(10, 6, 16, 0.75)';
  context.beginPath();
  context.arc(640, 62, 34, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = PALETTE.bannerGold;
  context.lineWidth = 3;
  context.stroke();
  context.fillStyle = PALETTE.text;
  context.font = 'bold 30px ' + FONT;
  context.textAlign = 'center';
  context.fillText(String(roundSecondsLeft(match)), 640, 73);

  // Round number.
  context.font = 'bold 15px ' + FONT;
  context.fillStyle = PALETTE.muted;
  context.fillText(`ROUND ${match.round}`, 640, 116);
}

function bigText(context, text, y, size, colour, pop) {
  context.save();
  context.translate(640, y);
  const scale = pop < 1 ? 0.7 + 0.3 * pop : 1;
  context.scale(scale, scale);
  context.font = `bold ${size}px ${FONT}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineWidth = 8;
  context.strokeStyle = 'rgba(13, 8, 18, 0.9)';
  context.strokeText(text, 0, 0);
  context.fillStyle = colour;
  context.fillText(text, 0, 0);
  context.restore();
}

function drawButton(context, rect, label, hovered) {
  context.fillStyle = hovered ? '#e2603f' : '#c94f32';
  context.fillRect(rect.x, rect.y, rect.width, rect.height);
  context.strokeStyle = PALETTE.bannerGold;
  context.lineWidth = 3;
  context.strokeRect(rect.x, rect.y, rect.width, rect.height);
  context.fillStyle = PALETTE.text;
  context.font = 'bold 26px ' + FONT;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(label, rect.x + rect.width / 2, rect.y + rect.height / 2 + 1);
  context.textBaseline = 'alphabetic';
}

function drawControls(context) {
  context.font = '16px ' + FONT;
  context.fillStyle = PALETTE.muted;
  context.textAlign = 'center';
  context.fillText('P1 — A / D move · W jump · S block · F jab · G heavy · H special (needs half SP)', 640, 468);
  context.fillText('P2 — ← / → move · ↑ jump · ↓ block · K jab · L heavy · ; special (needs half SP)', 640, 494);
  context.fillText('First to 2 rounds wins the match · P pauses · M mutes', 640, 520);
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const displayedHp = [FIGHTER.maxHp, FIGHTER.maxHp];

  function fit() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
  }

  function draw(game) {
    const { match, particles, screen, time, mouse, record, muted } = game;
    fit();
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const offsetX = (canvas.width - FIELD.width * scale) / 2;
    const offsetY = (canvas.height - FIELD.height * scale) / 2;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    // Screen shake: a few pixels of jitter that decay with the hit-stop.
    if (match.shake > 0.5) {
      const magnitude = Math.min(9, match.shake);
      context.translate((Math.random() - 0.5) * magnitude, (Math.random() - 0.5) * magnitude);
    }

    drawStage(context, time);
    drawEmbers(context, particles);

    if (screen === SCREEN_TITLE) {
      // The two fighters face off behind the title, out at the sides so the
      // controls text between them stays clear.
      const left = { ...match.fighters[0], x: 280, y: FIELD.groundY, state: 'idle', facing: 1, attack: null };
      const right = { ...match.fighters[1], x: 1000, y: FIELD.groundY, state: 'idle', facing: -1, attack: null };
      drawFighterFigure(context, left, time, 0.85);
      drawFighterFigure(context, right, time, 0.85);
      context.fillStyle = 'rgba(16, 10, 26, 0.35)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      context.textAlign = 'center';
      bigText(context, 'EMBER CLASH', 170, 92, PALETTE.bannerGold, 1);
      context.font = 'bold 24px ' + FONT;
      context.fillStyle = PALETTE.text;
      context.fillText('KESTREL  vs  BULWARK', 640, 226);
      context.font = '18px ' + FONT;
      context.fillStyle = PALETTE.muted;
      context.fillText('Two fighters. One arena. First to two rounds takes the match.', 640, 258);
      context.font = 'bold 18px ' + FONT;
      context.fillStyle = match.fighters[0].def.primary;
      context.textAlign = 'left';
      context.fillText('KESTREL — the Ember Swift', 330, 330);
      context.fillStyle = match.fighters[1].def.primary;
      context.textAlign = 'right';
      context.fillText('BULWARK — the Stone Warden', 950, 330);
      context.font = '16px ' + FONT;
      context.fillStyle = PALETTE.muted;
      context.textAlign = 'left';
      context.fillText('Fast jab, long reach, quick recovery', 330, 356);
      context.textAlign = 'right';
      context.fillText('Slow, heavy, hits like a falling wall', 950, 356);
      const button = { x: 540, y: 560, width: 200, height: 56, id: 'fight' };
      const hovered = mouse.x >= button.x && mouse.x <= button.x + button.width && mouse.y >= button.y && mouse.y <= button.y + button.height;
      drawButton(context, button, 'FIGHT', hovered);
      drawControls(context);
      if (record && (record.kestrelWins > 0 || record.bulwarkWins > 0)) {
        context.font = '15px ' + FONT;
        context.fillStyle = PALETTE.muted;
        context.textAlign = 'center';
        context.fillText(`Match record — Kestrel ${record.kestrelWins} · Bulwark ${record.bulwarkWins}`, 640, 660);
      }
      return;
    }

    // The fight and its screens.
    for (const fighter of match.fighters) drawFighterFigure(context, fighter, time);
    drawParticles(context, particles);

    // The ghost health bar drains toward the real one.
    for (let index = 0; index < 2; index += 1) {
      const target = match.fighters[index].hp;
      if (displayedHp[index] > target) displayedHp[index] = Math.max(target, displayedHp[index] - 0.55);
      else displayedHp[index] = target;
    }
    drawHud(context, match, displayedHp);

    // Centre banners, by phase.
    const pop = Math.min(1, match.phaseFrame / BANNER_POP);
    if (match.phase === 'intro') {
      bigText(context, `ROUND ${match.round}`, 300, 64, PALETTE.text, pop);
      if (match.phaseFrame > 52) bigText(context, 'FIGHT!', 380, 84, PALETTE.bannerGold, Math.min(1, (match.phaseFrame - 52) / BANNER_POP));
      context.font = '18px ' + FONT;
      context.fillStyle = PALETTE.muted;
      context.textAlign = 'center';
      context.fillText(match.round === 1 ? 'First to 2 rounds wins' : 'Next round — first to 2 wins', 640, 452);
    } else if (match.phase === 'roundEnd') {
      if (match.roundWinner === -1) {
        bigText(context, 'DRAW', 300, 72, PALETTE.text, pop);
        context.font = '20px ' + FONT;
        context.fillStyle = PALETTE.muted;
        context.textAlign = 'center';
        context.fillText('Even on health — the round is replayed', 640, 380);
      } else {
        const winner = match.fighters[match.roundWinner];
        bigText(context, 'K.O.!', 280, 96, PALETTE.sparkHot, pop);
        context.font = 'bold 30px ' + FONT;
        context.fillStyle = winner.def.primary;
        context.textAlign = 'center';
        context.fillText(`${winner.def.name.toUpperCase()} TAKES ROUND ${match.round}`, 640, 372);
      }
    } else if (match.phase === 'matchEnd') {
      const winner = match.fighters[match.matchWinner];
      context.fillStyle = 'rgba(16, 10, 26, 0.55)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      bigText(context, `${winner.def.name.toUpperCase()} WINS!`, 250, 84, PALETTE.bannerGold, 1);
      context.font = '22px ' + FONT;
      context.fillStyle = PALETTE.text;
      context.textAlign = 'center';
      context.fillText(`${winner.def.name} — ${winner.def.title} — takes the match ${winner.roundsWon} rounds to ${match.fighters[1 - match.matchWinner].roundsWon}.`, 640, 320);
      const button = { x: 540, y: 560, width: 200, height: 56, id: 'rematch' };
      const hovered = mouse.x >= button.x && mouse.x <= button.x + button.width && mouse.y >= button.y && mouse.y <= button.y + button.height;
      drawButton(context, button, 'REMATCH', hovered);
      context.font = '16px ' + FONT;
      context.fillStyle = PALETTE.muted;
      context.fillText('Press Enter or click REMATCH to fight again', 640, 660);
    }

    if (screen === SCREEN_PAUSED) {
      context.fillStyle = 'rgba(16, 10, 26, 0.6)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      bigText(context, 'PAUSED', 300, 72, PALETTE.text, 1);
      context.font = '18px ' + FONT;
      context.fillStyle = PALETTE.muted;
      context.textAlign = 'center';
      context.fillText('P or Esc to resume · M to mute', 640, 380);
    }

    if (muted) {
      context.font = 'bold 14px ' + FONT;
      context.fillStyle = PALETTE.muted;
      context.textAlign = 'left';
      context.fillText('MUTED (M)', 40, 700);
    }
  }

  return { draw };
}
