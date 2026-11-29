// One fighter: its body, its state machine and its moves. No drawing and no
// opponent in here — combat.js drives two of these against each other. A fighter is
// always in one state (idle, walk, jump, attack, block, hit, blockstun, ko, win) and
// its moves are data in config.js, so the two fighters differ only by tuning.
import { FIELD, FIGHTER, FIGHTERS, MOVES, STEP } from './config.js';

const MOVE_NAMES = ['jab', 'heavy', 'special'];

/** The attack's timing, scaled by this fighter's speed for that move. */
export function moveTiming(fighter, name) {
  const base = MOVES[name];
  const scale = fighter.def.moveScale[name];
  return {
    startup: Math.max(2, Math.round(base.startup * scale)),
    active: base.active,
    recovery: Math.max(3, Math.round(base.recovery * scale)),
    range: base.range + fighter.def.rangeBonus,
    damage: Math.max(1, Math.round(base.damage * fighter.def.damageScale[name])),
    knockback: base.knockback,
    hitstop: base.hitstop,
    spGain: base.spGain,
    chip: base.chip,
    spCost: base.spCost ?? 0,
  };
}

export function createFighter(id, key) {
  const def = FIGHTERS[key];
  return {
    id,
    def,
    key,
    x: id === 0 ? 380 : 900,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing: id === 0 ? 1 : -1,
    hp: FIGHTER.maxHp,
    sp: 0,
    roundsWon: 0,
    state: 'idle',
    stateFrame: 0,
    attack: null,
    buffer: null,
    prevJumpHeld: false,
    onGround: true,
    stunFrames: 0,
    walkPhase: 0,
  };
}

export function resetFighter(fighter, round) {
  fighter.x = fighter.id === 0 ? 380 : 900;
  fighter.y = FIELD.groundY;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.facing = fighter.id === 0 ? 1 : -1;
  fighter.hp = FIGHTER.maxHp;
  fighter.sp = round === 1 ? 0 : Math.min(FIGHTER.maxSp, fighter.sp);
  fighter.state = 'idle';
  fighter.stateFrame = 0;
  fighter.attack = null;
  fighter.buffer = null;
  fighter.prevJumpHeld = false;
  fighter.onGround = true;
  fighter.stunFrames = 0;
}

function startAttack(fighter, name) {
  const timing = moveTiming(fighter, name);
  if (name === 'special') fighter.sp -= timing.spCost;
  fighter.state = 'attack';
  fighter.stateFrame = 0;
  fighter.attack = { name, timing, frame: 0, hitDone: false };
  fighter.vx = 0;
}

function canAct(fighter) {
  return fighter.state === 'idle' || fighter.state === 'walk' || fighter.state === 'block' || fighter.state === 'jump';
}

/**
 * One fixed step for one fighter. `command` is { steer, jumpHeld, blockHeld, attacks }
 * and `opponentX` is where the other fighter stands, for facing. Returns 'jump' or
 * 'land' when those happen, so the caller can play the sound; otherwise null.
 */
export function stepFighter(fighter, command, opponentX) {
  let event = null;
  const stun = fighter.state === 'hit' || fighter.state === 'blockstun';

  if (fighter.state === 'ko' || fighter.state === 'win') {
    fighter.vx = 0;
    fighter.stateFrame += 1;
    return null;
  }

  if (stun) {
    if (fighter.stateFrame >= fighter.stunFrames) {
      fighter.state = 'idle';
      fighter.stateFrame = 0;
    }
  } else if (fighter.state === 'attack') {
    const attack = fighter.attack;
    attack.frame += 1;
    const total = attack.timing.startup + attack.timing.active + attack.timing.recovery;
    // A heavy lunge carries the fighter forward as it starts.
    if (attack.name !== 'jab' && attack.frame <= attack.timing.startup) fighter.vx = fighter.facing * 55;
    else fighter.vx = 0;
    if (attack.frame >= total) {
      fighter.state = 'idle';
      fighter.stateFrame = 0;
      fighter.attack = null;
    }
  } else {
    // Face the opponent whenever free to move.
    if (fighter.onGround) fighter.facing = opponentX >= fighter.x ? 1 : -1;

    // Queue the newest attack press; an older one expires after a few frames, so a
    // press just before landing still comes out — inputs land when you mean them.
    for (const index of command.attacks) {
      fighter.buffer = { move: MOVE_NAMES[index], frames: FIGHTER.bufferFrames };
    }
    if (fighter.buffer !== null) {
      fighter.buffer.frames -= 1;
      if (fighter.buffer.frames < 0) fighter.buffer = null;
    }

    const buffered = fighter.buffer;
    if (buffered !== null && fighter.onGround) {
      const timing = moveTiming(fighter, buffered.move);
      if (buffered.move !== 'special' || fighter.sp >= timing.spCost) {
        fighter.buffer = null;
        startAttack(fighter, buffered.move);
      } else {
        fighter.buffer = null;
      }
    }

    if (fighter.state !== 'attack') {
      const jumpPressed = command.jumpHeld && !fighter.prevJumpHeld;
      if (command.blockHeld && fighter.onGround) {
        fighter.state = 'block';
        fighter.vx = 0;
      } else {
        if (jumpPressed && fighter.onGround) {
          fighter.vy = -FIGHTER.jumpSpeed;
          fighter.onGround = false;
          fighter.state = 'jump';
          event = 'jump';
        }
        if (fighter.onGround) {
          fighter.vx = command.steer * fighter.def.walkSpeed;
          fighter.state = command.steer !== 0 ? 'walk' : 'idle';
        } else {
          // A little air control, so a jump can still be steered.
          fighter.vx = command.steer * fighter.def.walkSpeed * 0.55;
        }
      }
    }
  }
  fighter.prevJumpHeld = command.jumpHeld;

  // Gravity and the floor.
  if (!fighter.onGround) {
    fighter.vy += FIGHTER.gravity * STEP;
    fighter.y += fighter.vy * STEP;
    if (fighter.y >= FIELD.groundY) {
      fighter.y = FIELD.groundY;
      fighter.vy = 0;
      fighter.onGround = true;
      if (fighter.state === 'jump') {
        fighter.state = 'idle';
        fighter.stateFrame = 0;
        event = 'land';
      }
    }
  }

  // Knockback slides the fighter along the ground and decays.
  fighter.x += fighter.vx * STEP;
  if (fighter.onGround) fighter.vx *= 0.82;
  if (Math.abs(fighter.vx) < 4) fighter.vx = 0;
  fighter.x = Math.min(FIELD.rightWall, Math.max(FIELD.leftWall, fighter.x));
  if (fighter.state === 'walk') fighter.walkPhase += Math.abs(command.steer) * 0.35;
  fighter.stateFrame += 1;
  return event;
}

/** The fighter's hurtbox, for hit tests: a standing body, narrower while crouched in block. */
export function hurtbox(fighter) {
  const half = fighter.state === 'block' ? 34 : 40;
  const top = fighter.y - FIGHTER.height + (fighter.state === 'block' ? 26 : 0);
  return { x: fighter.x - half, y: top, width: half * 2, height: fighter.y - top };
}

/** The attack's hitbox while its active frames run, or null when it is not out. */
export function attackHitbox(fighter) {
  if (fighter.state !== 'attack' || fighter.attack === null) return null;
  const { timing, frame } = fighter.attack;
  if (frame < timing.startup || frame >= timing.startup + timing.active) return null;
  const reach = timing.range;
  const front = fighter.x + fighter.facing * 30;
  return {
    x: fighter.facing === 1 ? front : front - reach,
    y: fighter.y - 148,
    width: reach,
    height: 108,
  };
}

export function isAttackActive(fighter) {
  return attackHitbox(fighter) !== null;
}
