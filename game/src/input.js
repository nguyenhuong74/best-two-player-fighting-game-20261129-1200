// Keyboard and mouse input for both players, plus the menus. Held keys steer a
// fighter; attack presses are edge-triggered and queued as one-shot actions, so a
// press between two frames is never lost and never counted twice. The two players
// share one keyboard: P1 on WASD + F/G/H, P2 on the arrows + K/L/;. Clicks work
// on the on-screen buttons, so the menus play with a mouse alone.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

/** Keys that steer, per player: [left, right, jump, block]. */
const STEER = [
  ['KeyA', 'KeyD', 'KeyW', 'KeyS'],
  ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'],
];
/** Keys that attack, per player: [jab, heavy, special]. */
const ATTACK = [
  ['KeyF', 'KeyG', 'KeyH'],
  ['KeyK', 'KeyL', 'Semicolon'],
];
const CONFIRM = new Set(['Enter', 'Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

/** A button drawn on the canvas: {x, y, width, height, id}. */
export function createInput(canvas) {
  const held = [new Set(), new Set()];
  const pressed = [[], []]; // attack presses queued since the last take, per player
  let actions = 0;
  let buttons = [];
  let clickedButton = null;
  let mouse = { x: -1, y: -1 };

  function playerOf(code) {
    for (let player = 0; player < 2; player += 1) {
      const steerIndex = STEER[player].indexOf(code);
      if (steerIndex !== -1) return { player, kind: 'steer', index: steerIndex };
      const attackIndex = ATTACK[player].indexOf(code);
      if (attackIndex !== -1) return { player, kind: 'attack', index: attackIndex };
    }
    return null;
  }

  window.addEventListener('keydown', (event) => {
    const found = playerOf(event.code);
    if (found !== null) {
      if (found.kind === 'steer') {
        if (found.index === 2 && !event.repeat) held[found.player].add('jump');
        else if (found.index === 3) held[found.player].add('block');
        else held[found.player].add(found.index === 0 ? 'left' : 'right');
      } else if (!event.repeat) {
        pressed[found.player].push(found.index);
      }
      event.preventDefault();
      return;
    }
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    }
  });
  window.addEventListener('keyup', (event) => {
    const found = playerOf(event.code);
    if (found !== null && found.kind === 'steer') {
      if (found.index === 0) held[found.player].delete('left');
      else if (found.index === 1) held[found.player].delete('right');
      else if (found.index === 2) held[found.player].delete('jump');
      else held[found.player].delete('block');
    }
  });
  // A key released while the tab is hidden never sends keyup: let go of everything.
  window.addEventListener('blur', () => {
    held[0].clear();
    held[1].clear();
  });

  function pointerPosition(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY };
  }
  canvas.addEventListener('pointermove', (event) => {
    mouse = pointerPosition(event);
  });
  canvas.addEventListener('pointerdown', (event) => {
    mouse = pointerPosition(event);
    const logical = { x: (mouse.x / canvas.width) * 1280, y: (mouse.y / canvas.height) * 720 };
    for (const button of buttons) {
      if (logical.x >= button.x && logical.x <= button.x + button.width && logical.y >= button.y && logical.y <= button.y + button.height) {
        clickedButton = button.id;
        actions |= ACTION_CONFIRM;
        return;
      }
    }
    // A click anywhere else on a menu screen also confirms, like a key press.
    actions |= ACTION_CONFIRM;
  });

  return {
    /** -1 for left, 1 for right, 0 for neither or both, for player 0 or 1. */
    steer(player) {
      const keys = held[player];
      return (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
    },
    wantsJump(player) {
      return held[player].has('jump');
    },
    wantsBlock(player) {
      return held[player].has('block');
    },
    /** Attack presses (0 jab, 1 heavy, 2 special) queued since the last call. */
    takeAttacks(player) {
      const taken = pressed[player];
      pressed[player] = [];
      return taken;
    },
    /** One-shot menu actions since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The id of the button clicked since the last call, or null. */
    takeClickedButton() {
      const taken = clickedButton;
      clickedButton = null;
      return taken;
    },
    /** The buttons the current screen offers; the renderer draws them, input hit-tests them. */
    setButtons(list) {
      buttons = list;
    },
    /** Mouse position in canvas pixels, for hover highlights. */
    mousePosition() {
      return { x: (mouse.x / canvas.width) * 1280, y: (mouse.y / canvas.height) * 720 };
    },
  };
}
