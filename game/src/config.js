// Every tuning number and colour in one place. The arena is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on screen size.

export const FIELD = { width: 1280, height: 720, groundY: 624, leftWall: 64, rightWall: 1216 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A round lasts this long; the healthier fighter wins on time. */
export const ROUND_SECONDS = 60;

/** Rounds a fighter must win to take the match. */
export const ROUNDS_TO_WIN = 2;

export const FIGHTER = {
  width: 84,
  height: 168,
  gravity: 2600,
  jumpSpeed: 980,
  maxHp: 100,
  maxSp: 100,
  /** Frames an attack press stays buffered while the fighter cannot act yet. */
  bufferFrames: 8,
  /** Frames of blockstun after a blocked hit. */
  blockstun: 11,
  /** Frames of hitstun after a clean hit. */
  hitstun: 14,
};

/**
 * The three moves. Each has a startup (wind-up), active frames (the hitbox is out),
 * recovery, reach, damage, knockback, hit-stop frames and the SP it builds on landing.
 * Jab is quick and short, heavy is slow and long, special is the slowest, longest and
 * hardest — and costs SP, so it cannot be spammed.
 */
export const MOVES = {
  jab: { startup: 4, active: 3, recovery: 9, range: 82, damage: 6, knockback: 130, hitstop: 4, spGain: 9, chip: 1 },
  heavy: { startup: 11, active: 4, recovery: 18, range: 122, damage: 13, knockback: 280, hitstop: 7, spGain: 15, chip: 2 },
  special: { startup: 15, active: 5, recovery: 26, range: 146, damage: 21, knockback: 460, hitstop: 11, spGain: 0, chip: 3, spCost: 50 },
};

/** Per-fighter tuning: Kestrel is fast and light, Bulwark is slow and heavy. */
export const FIGHTERS = {
  kestrel: {
    name: 'Kestrel',
    title: 'the Ember Swift',
    walkSpeed: 335,
    moveScale: { jab: 0.85, heavy: 0.9, special: 0.95 },
    damageScale: { jab: 1, heavy: 0.92, special: 0.95 },
    rangeBonus: 0,
    primary: '#ff5a3c',
    secondary: '#ffb347',
    dark: '#7a1f10',
    skin: '#f2c094',
  },
  bulwark: {
    name: 'Bulwark',
    title: 'the Stone Warden',
    walkSpeed: 248,
    moveScale: { jab: 1.1, heavy: 1.05, special: 1 },
    damageScale: { jab: 1, heavy: 1.15, special: 1.14 },
    rangeBonus: 10,
    primary: '#2ec4b6',
    secondary: '#7fe7d2',
    dark: '#0d3b36',
    skin: '#c9a184',
  },
};

export const PALETTE = {
  backdrop: '#14101d',
  skyTop: '#2b1a4a',
  skyMid: '#7a2e4d',
  skyLow: '#e2603f',
  sun: '#ffd166',
  mountainFar: '#3d2358',
  mountainNear: '#2a1740',
  ground: '#241a2e',
  groundTop: '#3a2b45',
  floorLine: '#57406b',
  banner: '#c94f32',
  bannerGold: '#ffd166',
  torch: '#ff9d45',
  text: '#f5efe6',
  muted: '#b9a8c9',
  panel: 'rgba(16, 10, 26, 0.82)',
  hpFull: '#7ee081',
  hpMid: '#ffd166',
  hpLow: '#ff5a3c',
  hpGhost: '#f5efe6',
  sp: '#4fc3f7',
  spark: '#ffe066',
  sparkHot: '#ff7b2f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the match record is kept between visits (this browser only). */
export const RECORD_KEY = 'ember-clash.record';
