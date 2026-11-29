[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/nguyenhuong74/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/nguyenhuong74/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

# Ember Clash — a two-player fighting game

An original two-player fighting game that runs in a desktop browser from static
files, with no network requests. Kestrel, the Ember Swift — fast, long reach,
quick recovery — faces Bulwark, the Stone Warden — slow, heavy, hits like a
falling wall — in a dusk arena. First to two rounds takes the match.

Each fighter has three moves with distinct reach and recovery: a quick jab, a
slow heavy with long reach, and a special that costs half a full SP meter (SP
builds by landing hits). Holds block, jumps cross up, and clean hits freeze the
action for a few frames with sparks, screen shake and a synthesised thud. Rounds
run on a 60-second clock; a round ends in a K.O. or on time, and the match ends
when one fighter has taken two rounds.

## How to run it

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome. No build step, no dependencies:

```sh
node serve.ts
# then open http://localhost:8080
```

## Controls

| | Move | Jump | Block | Jab | Heavy | Special |
|---|------|------|-------|-----|-------|---------|
| Player 1 | A / D | W | S | F | G | H |
| Player 2 | ← / → | ↑ | ↓ | K | L | ; |

Enter or click starts the fight and rematches; P pauses; M mutes. The special
needs at least half a full SP meter.

## Layout

- `game/index.html` — the page; loads `game/src/main.js`.
- `game/src/config.js` — tuning, moves and colours.
- `game/src/fighter.js` — one fighter's state machine and moves.
- `game/src/combat.js` — the match: rounds, timer, hits, blocks, K.O.
- `game/src/render.js` — drawing: fighters, arena, HUD, banners, screens.
- `game/src/stage.js` — the dusk arena backdrop.
- `game/src/particles.js` — hit sparks, dust and drifting embers.
- `game/src/input.js` — keyboard for both players and mouse menus.
- `game/src/audio.js` — synthesised WebAudio sound effects.
- `game/src/shots.js` — the deterministic screenshot scenes (`?shot=`).
- `game/src/random.js` — seeded random for reproducible scenes.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json`.
- `screenshots/` — four real renders of the game running in a browser.

## Entry

An entry for the [best two-player fighting game bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200) on make.fun.
