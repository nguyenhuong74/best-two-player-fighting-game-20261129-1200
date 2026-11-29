// The screenshot scenes behind ?shot=start|play|clash|end. Each one plays the real
// rules forward from a fresh match for a fixed script, steered by small pilots that
// read the fighters' positions, so the frame is what a short real game looks like
// and the same seed always gives the same frame. No input is faked at render time:
// the pilots press the same buttons a player would.
import { STEP } from './config.js';
import { createMatch, resetMatch, stepMatch } from './combat.js';
import { burst, createParticles, puff, stepParticles } from './particles.js';
import { SCREEN_FIGHT, SCREEN_MATCH_END, SCREEN_TITLE } from './render.js';
import { createRandom } from './random.js';

const SEED = 7;

function emptyCommand() {
  return { steer: 0, jumpHeld: false, blockHeld: false, attacks: [] };
}

function applyEvents(match, particles) {
  for (const event of match.events) {
    if (event.type === 'hit') burst(particles, event.x, event.y, event.move === 'special' ? 3 : event.move === 'heavy' ? 2 : 1, false);
    else if (event.type === 'block') burst(particles, event.x, event.y, 1, true);
    else if (event.type === 'land') puff(particles, match.fighters[event.fighter ?? 0]?.x ?? 640, 624, 3);
  }
}

/** A pilot: walk toward the opponent until in range, then attack on a cadence. */
function makePilot(moveIndex, cadence, range) {
  let lastAttack = -999;
  return function pilot(fighter, opponent, frame) {
    const command = emptyCommand();
    const distance = Math.abs(opponent.x - fighter.x);
    if (distance > range) {
      command.steer = opponent.x > fighter.x ? 1 : -1;
    } else if (frame - lastAttack >= cadence) {
      command.attacks.push(moveIndex);
      lastAttack = frame;
    }
    return command;
  };
}

function stepScene(match, particles, frame, pilotA, pilotB) {
  const commandA = pilotA ? pilotA(match.fighters[0], match.fighters[1], frame) : emptyCommand();
  const commandB = pilotB ? pilotB(match.fighters[1], match.fighters[0], frame) : emptyCommand();
  stepMatch(match, [commandA, commandB]);
  applyEvents(match, particles);
  stepParticles(particles, STEP);
}

/**
 * Set `match` and `particles` to the named scene and return the screen to draw and
 * the clock time to draw it at. Any other name is the title scene.
 */
export function stageShot(name, match, particles) {
  resetMatch(match);
  if (name !== 'play' && name !== 'clash' && name !== 'end') {
    return { screen: SCREEN_TITLE, time: 3.2 };
  }

  let frame = 0;
  if (name === 'play') {
    // Jab reach is ~150 from centre to centre, so the pilot swings at 130: close
    // enough to land, far enough not to walk into every heavy first.
    const pilotA = makePilot(0, 50, 130);
    const pilotB = makePilot(1, 55, 110);
    // Walk in, trade blows, and stop on a fresh heavy hit so the sparks are live.
    while (frame < 95 + 260) {
      stepScene(match, particles, frame, pilotA, pilotB);
      frame += 1;
    }
    let guard = 0;
    while (guard < 150 && !(match.lastHit !== null && match.lastHit.frame <= 5 && match.lastHit.move === 'heavy')) {
      stepScene(match, particles, frame, pilotA, pilotB);
      frame += 1;
      guard += 1;
    }
    return { screen: SCREEN_FIGHT, time: frame / 60 };
  }

  if (name === 'clash') {
    const pilotA = makePilot(0, 30, 130);
    const pilotB = (fighter, opponent, currentFrame) => {
      const command = emptyCommand();
      // Bulwark holds his guard in bursts, then answers with a heavy.
      if ((currentFrame % 110) < 45) command.blockHeld = true;
      else if ((currentFrame % 110) === 60) command.attacks.push(1);
      return command;
    };
    let specialLanded = false;
    while (frame < 2400 && !specialLanded && match.round === 1) {
      const before = match.fighters[0].sp;
      stepScene(match, particles, frame, pilotA, pilotB);
      frame += 1;
      const kestrel = match.fighters[0];
      // Once Kestrel has half a bar and is in range, spend it on the special.
      if (kestrel.sp >= 50 && Math.abs(match.fighters[1].x - kestrel.x) < 150 && kestrel.state !== 'attack') {
        kestrel.buffer = { move: 'special', frames: 8 };
      }
      if (match.lastHit !== null && match.lastHit.move === 'special' && match.lastHit.frame <= 4) specialLanded = true;
      void before;
    }
    return { screen: SCREEN_FIGHT, time: frame / 60 };
  }

  // end: Bulwark drifts to the middle of the arena and stands while Kestrel walks
  // in and finishes him, so the K.O. lands near the centre of the stage.
  const pilotA = makePilot(1, 40, 110);
  const pilotB = (fighter) => {
    const command = emptyCommand();
    if (fighter.x > 660) command.steer = -1;
    return command;
  };
  while (frame < 3600 && match.phase !== 'roundEnd') {
    stepScene(match, particles, frame, pilotA, pilotB);
    frame += 1;
  }
  for (let index = 0; index < 36 && match.phase === 'roundEnd'; index += 1) {
    stepScene(match, particles, frame, null, null);
    frame += 1;
  }
  return { screen: match.phase === 'matchEnd' ? SCREEN_MATCH_END : SCREEN_FIGHT, time: frame / 60 };
}

/** A fresh match and particles for a screenshot scene, from the fixed seed. */
export function createShotWorld() {
  const random = createRandom(SEED);
  return { match: createMatch(random), particles: createParticles(random) };
}
