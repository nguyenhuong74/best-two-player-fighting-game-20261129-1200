// Boot and the one loop: input is read every frame, the match advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), particles drift, and
// the renderer paints what is there. The game moves between four screens: title,
// fight, paused and match end.
//
// ?seed=N fixes the fight's randomness. ?shot=start|play|clash|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { FIELD, RECORD_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createMatch, EVENT_FIGHT, EVENT_HIT, EVENT_JUMP, EVENT_KO, EVENT_LAND, resetMatch, stepMatch } from './combat.js';
import { burst, createParticles, puff, stepParticles } from './particles.js';
import { createRenderer, SCREEN_FIGHT, SCREEN_MATCH_END, SCREEN_PAUSED, SCREEN_TITLE } from './render.js';
import { createShotWorld, stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const input = createInput(canvas);
const renderer = createRenderer(canvas);

function readRecord() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECORD_KEY) ?? 'null');
    if (parsed && typeof parsed.kestrelWins === 'number' && typeof parsed.bulwarkWins === 'number') return parsed;
  } catch {
    // Storage can be off (private windows): the record then lasts this visit only.
  }
  return { kestrelWins: 0, bulwarkWins: 0 };
}

function saveRecord(record) {
  try {
    window.localStorage.setItem(RECORD_KEY, JSON.stringify(record));
  } catch {
    // Best effort only.
  }
}

function runShot(name) {
  const { match, particles } = createShotWorld();
  const scene = stageShot(name, match, particles);
  const record = readRecord();
  const game = { match, particles, screen: scene.screen, time: scene.time, mouse: { x: -1, y: -1 }, record, muted: false };
  window.__ember = {
    get match() {
      return match;
    },
    get screen() {
      return scene.screen;
    },
  };
  let painted = 0;
  function paint() {
    renderer.draw(game);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const random = createRandom(seed);
  const match = createMatch(random);
  const particles = createParticles(random);
  const record = readRecord();
  let screen = SCREEN_TITLE;
  let muted = false;
  let time = 0;
  let accumulator = 0;
  let last = performance.now();

  const game = { match, particles, screen, time, mouse: { x: -1, y: -1 }, record, muted };

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    resetMatch(match);
    screen = SCREEN_FIGHT;
    announce('Ember Clash. Kestrel versus Bulwark. First to two rounds.');
  }

  function fighterCommand(player) {
    return {
      steer: input.steer(player),
      jumpHeld: input.wantsJump(player),
      blockHeld: input.wantsBlock(player),
      attacks: input.takeAttacks(player),
    };
  }

  /** Turn the match's events into sparks, dust and sound. */
  function consumeEvents(flags) {
    for (const event of match.events) {
      if (event.type === 'hit') {
        burst(particles, event.x, event.y, event.move === 'special' ? 3 : event.move === 'heavy' ? 2 : 1, false);
        if (event.move === 'jab') audio.jab();
        else if (event.move === 'heavy') audio.heavy();
        else audio.special();
      } else if (event.type === 'block') {
        burst(particles, event.x, event.y, 1, true);
        audio.block();
      } else if (event.type === 'ko') {
        audio.ko();
        if (event.winner >= 0) {
          const loser = match.fighters[event.loser];
          burst(particles, loser.x, loser.y - 90, 3, false);
        }
      } else if (event.type === 'fight') {
        audio.bell();
      } else if (event.type === 'matchEnd') {
        audio.roundWin();
        const winner = match.fighters[event.winner];
        if (winner.key === 'kestrel') record.kestrelWins += 1;
        else record.bulwarkWins += 1;
        saveRecord(record);
        screen = SCREEN_MATCH_END;
        announce(`${winner.def.name} wins the match. Press Enter for a rematch.`);
      }
    }
    if (flags & EVENT_JUMP) audio.jump();
    if (flags & EVENT_LAND) {
      audio.land();
      for (const fighter of match.fighters) if (fighter.onGround) puff(particles, fighter.x, FIELD.groundY, 3);
    }
    if (flags & EVENT_KO) announce('K.O.!');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
      game.muted = muted;
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE) startMatch();
      else if (screen === SCREEN_MATCH_END) startMatch();
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_FIGHT) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_FIGHT;
        announce('Playing.');
      }
    }
    const clicked = input.takeClickedButton();
    if (clicked === 'fight' && screen === SCREEN_TITLE) startMatch();
    else if (clicked === 'rematch' && screen === SCREEN_MATCH_END) startMatch();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    game.screen = screen;
    game.mouse = input.mousePosition();
    game.time = time;

    if (screen === SCREEN_TITLE) {
      input.setButtons([{ x: 540, y: 560, width: 200, height: 56, id: 'fight' }]);
      time += 1 / 60;
      stepParticles(particles, STEP);
    } else if (screen === SCREEN_FIGHT) {
      input.setButtons([]);
      while (accumulator >= STEP) {
        const flags = stepMatch(match, [fighterCommand(0), fighterCommand(1)]);
        consumeEvents(flags);
        stepParticles(particles, STEP);
        time += STEP;
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PAUSED) {
      accumulator = 0;
    } else if (screen === SCREEN_MATCH_END) {
      input.setButtons([{ x: 540, y: 560, width: 200, height: 56, id: 'rematch' }]);
      time += 1 / 60;
      stepParticles(particles, STEP);
    }
    renderer.draw(game);
  }

  // Leaving the tab pauses a running fight rather than letting it play unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_FIGHT) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A read-only handle for play-testing and screenshots: the match and the screen.
  window.__ember = {
    get match() {
      return match;
    },
    get screen() {
      return screen;
    },
  };

  announce('Ember Clash. Two-player fighting. Press Enter or click Fight to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
