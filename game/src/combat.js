// The match: two fighters, a timer, rounds and the rules that join them. One fixed
// step resolves movement, hits, blocks, knockback and the round clock, and returns
// the events that happened, so the caller can spark, shake and sound them. Nothing
// here draws or listens to keys — main.js feeds it commands and renders the result.
import { FIELD, FIGHTER, MOVES, ROUNDS_TO_WIN, ROUND_SECONDS, STEP } from './config.js';
import { attackHitbox, createFighter, hurtbox, resetFighter, stepFighter } from './fighter.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND_START = 8;
export const EVENT_FIGHT = 16;
export const EVENT_TIMEOUT = 32;
export const EVENT_JUMP = 64;
export const EVENT_LAND = 128;
export const EVENT_SPECIAL = 256;

const INTRO_FRAMES = 95;
const FIGHT_BANNER_FRAMES = 42;
const ROUND_END_FRAMES = 150;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createMatch(random) {
  const fighters = [createFighter(0, 'kestrel'), createFighter(1, 'bulwark')];
  const match = {
    fighters,
    random,
    round: 1,
    phase: 'intro',
    phaseFrame: 0,
    timer: ROUND_SECONDS,
    hitstop: 0,
    shake: 0,
    roundWinner: -1,
    matchWinner: -1,
    events: [],
    /** The last clean hit, for the renderer to flash and the particles to burst. */
    lastHit: null,
  };
  return match;
}

export function resetMatch(match) {
  match.fighters[0].roundsWon = 0;
  match.fighters[1].roundsWon = 0;
  match.round = 1;
  match.matchWinner = -1;
  startRound(match);
}

function startRound(match) {
  for (const fighter of match.fighters) resetFighter(fighter, match.round);
  match.phase = 'intro';
  match.phaseFrame = 0;
  match.timer = ROUND_SECONDS;
  match.hitstop = 0;
  match.shake = 0;
  match.roundWinner = -1;
  match.lastHit = null;
  match.events.push({ type: 'roundStart', round: match.round });
}

/** Push the fighters apart when their bodies overlap, so they cannot stand inside each other. */
function separateBodies(a, b) {
  const minGap = 76;
  const gap = b.x - a.x;
  if (Math.abs(gap) >= minGap || a.y < FIELD.groundY - 10 || b.y < FIELD.groundY - 10) return;
  const push = (minGap - Math.abs(gap)) / 2;
  const direction = gap >= 0 ? 1 : -1;
  a.x = Math.min(FIELD.rightWall, Math.max(FIELD.leftWall, a.x - direction * push));
  b.x = Math.min(FIELD.rightWall, Math.max(FIELD.leftWall, b.x + direction * push));
}

function resolveHit(match, attacker, defender, hitbox) {
  const attack = attacker.attack;
  const timing = attack.timing;
  const blocked = defender.state === 'block' && defender.onGround && defender.facing === -attacker.facing;
  const hitX = attacker.facing === 1 ? hitbox.x + hitbox.width : hitbox.x;
  const hitY = hitbox.y + hitbox.height / 2;
  attack.hitDone = true;
  match.hitstop = timing.hitstop;
  match.shake = timing.hitstop * 0.9;
  match.lastHit = { x: hitX, y: hitY, move: attack.name, blocked, frame: 0 };

  if (blocked) {
    defender.hp = Math.max(1, defender.hp - timing.chip);
    defender.state = 'blockstun';
    defender.stateFrame = 0;
    defender.stunFrames = FIGHTER.blockstun;
    defender.vx = attacker.facing * 170;
    attacker.sp = Math.min(FIGHTER.maxSp, attacker.sp + Math.floor(timing.spGain / 2));
    match.events.push({ type: 'block', attacker: attacker.id, defender: defender.id, x: hitX, y: hitY, move: attack.name });
    return EVENT_BLOCK;
  }

  defender.hp = Math.max(0, defender.hp - timing.damage);
  defender.state = 'hit';
  defender.stateFrame = 0;
  defender.stunFrames = FIGHTER.hitstun + (attack.name === 'special' ? 8 : 0);
  defender.vx = attacker.facing * timing.knockback;
  if (attack.name !== 'jab') defender.vy = -140;
  attacker.sp = Math.min(FIGHTER.maxSp, attacker.sp + timing.spGain);
  defender.sp = Math.min(FIGHTER.maxSp, defender.sp + 4);
  match.events.push({ type: 'hit', attacker: attacker.id, defender: defender.id, x: hitX, y: hitY, move: attack.name, damage: timing.damage });
  if (attack.name === 'special') match.events.push({ type: 'special', attacker: attacker.id, x: hitX, y: hitY });
  if (defender.hp <= 0) return EVENT_HIT | EVENT_KO;
  return EVENT_HIT;
}

function endRound(match, winner) {
  match.roundWinner = winner;
  match.phase = 'roundEnd';
  match.phaseFrame = 0;
  match.hitstop = 22;
  match.shake = 14;
  const loser = match.fighters[1 - winner];
  const victor = match.fighters[winner];
  loser.state = 'ko';
  loser.stateFrame = 0;
  loser.vx = 0;
  victor.state = 'win';
  victor.stateFrame = 0;
  victor.attack = null;
  victor.roundsWon += 1;
  match.events.push({ type: 'ko', winner, loser: 1 - winner });
}

function endMatch(match, winner) {
  match.matchWinner = winner;
  match.phase = 'matchEnd';
  match.phaseFrame = 0;
  match.events.push({ type: 'matchEnd', winner });
}

/**
 * One fixed step. `commands` is an array of two fighter commands, or null during the
 * intro and round-end poses (the fighters stand still). Returns a bitmask of what
 * happened; the detailed list is on match.events, cleared by the caller each frame.
 */
export function stepMatch(match, commands) {
  let flags = EVENT_NONE;
  match.events.length = 0;

  if (match.lastHit !== null) match.lastHit.frame += 1;

  // Hit-stop freezes the world for a few frames after a clean hit: the punch lands.
  if (match.hitstop > 0) {
    match.hitstop -= 1;
    return flags;
  }
  if (match.shake > 0) match.shake = Math.max(0, match.shake - 0.7);

  match.phaseFrame += 1;

  if (match.phase === 'intro') {
    if (match.phaseFrame >= INTRO_FRAMES) {
      match.phase = 'fight';
      match.phaseFrame = 0;
      match.events.push({ type: 'fight', round: match.round });
      flags |= EVENT_FIGHT;
    }
    return flags;
  }

  if (match.phase === 'roundEnd') {
    if (match.phaseFrame >= ROUND_END_FRAMES) {
      if (match.fighters[match.roundWinner].roundsWon >= ROUNDS_TO_WIN) {
        endMatch(match, match.roundWinner);
      } else {
        match.round += 1;
        startRound(match);
      }
    }
    return flags;
  }

  if (match.phase === 'matchEnd') return flags;

  // The fight itself.
  match.timer -= STEP;
  const [a, b] = match.fighters;
  const eventA = stepFighter(a, commands[0], b.x);
  const eventB = stepFighter(b, commands[1], a.x);
  if (eventA === 'jump' || eventB === 'jump') flags |= EVENT_JUMP;
  if (eventA === 'land' || eventB === 'land') flags |= EVENT_LAND;
  separateBodies(a, b);

  // Active hitboxes, one check each per swing.
  for (const [attacker, defender] of [[a, b], [b, a]]) {
    if (attacker.attack === null || attacker.attack.hitDone) continue;
    const hitbox = attackHitbox(attacker);
    if (hitbox === null) continue;
    if (defender.state === 'ko') continue;
    if (overlaps(hitbox, hurtbox(defender))) {
      flags |= resolveHit(match, attacker, defender, hitbox);
    }
  }

  if (flags & EVENT_KO) {
    endRound(match, a.hp <= 0 ? 1 : 0);
    return flags;
  }

  if (match.timer <= 0) {
    match.timer = 0;
    flags |= EVENT_TIMEOUT;
    match.events.push({ type: 'timeout' });
    if (a.hp === b.hp) {
      // A dead-even round is replayed: nobody takes it.
      match.roundWinner = -1;
      match.phase = 'roundEnd';
      match.phaseFrame = 0;
      match.events.push({ type: 'ko', winner: -1, loser: -1 });
    } else {
      endRound(match, a.hp > b.hp ? 0 : 1);
    }
  }
  return flags;
}

/** The round clock as whole seconds, for the HUD. */
export function roundSecondsLeft(match) {
  return Math.max(0, Math.ceil(match.timer));
}
