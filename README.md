# EMBERWILD

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/metano0206/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/metano0206/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A 2D survival game for the [make.fun bounty “Make the best survival game”](https://make.fun/bounty/best-survival-game-20261130-2200): gather wood, stone and berries by day, raise a campfire and a shelter before dark, eat to keep your hunger up, and survive three nights while wolves hunt you.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and open http://localhost:8080). No network, no files beyond `game/` — all sound is synthesised with WebAudio.

| Key / mouse | Action |
|---|---|
| WASD / Arrow keys | Move |
| Mouse | Aim |
| Click / Space | Swing the axe — chop trees and rocks, pick berries, fight wolves |
| E | Eat (berry first, then cooked meat, then raw meat) |
| F | Cook raw meat at a campfire (stand close, 1.5 s) |
| 1 | Pick the campfire to build (3 wood, 2 stone), click to place |
| 2 | Pick the shelter to build (8 wood, 4 stone), click to place |
| Right-click / Esc | Cancel building |
| P | Pause |
| M | Mute |
| Enter | Start / play again |

## The rules of the wild

- **Day and night.** A full day lasts 120 seconds: bright day, orange dusk, then a dark night when wolves come out of the treeline. Survive 3 nights and dawn breaks on a win.
- **Health and hunger.** Hunger drains steadily (faster at night). Eat berries (+22 hunger), cooked meat (+45 hunger, +15 health), or raw meat in a pinch (+10 hunger, −5 health). Above 60 hunger you slowly heal; at 0 hunger you starve.
- **Gathering.** Trees give 3 wood (3 chops), rocks give 3 stone, bushes give 3 berries and regrow after a minute. Wolves drop 2 raw meat each.
- **Building.** A campfire (3 wood, 2 stone) lights the night, keeps wolves out of its glow, and cooks your meat. A shelter (8 wood, 4 stone) heals you while you rest inside it.
- **The threat.** Wolves spawn at night, up to 1 + the day number, and stalk you. Three axe hits beat one off — but they will not step into campfire light, so a fire is your best wall.

## Files

- `game/index.html`, `game/style.css` — the page and its layout.
- `game/src/config.js` — every tuning number in one place.
- `game/src/random.js` — seeded random helpers.
- `game/src/world.js` — the clearing: pond, trees, rocks, bushes, buildings, wolves.
- `game/src/input.js` — keyboard and mouse, with edge-triggered presses.
- `game/src/audio.js` — WebAudio synthesis: chops, growls, crackle, chimes.
- `game/src/render.js` — the clearing, creatures, buildings, day/night light, HUD, screens.
- `game/src/shots.js` — the four fixed scenes behind `?shot=`.
- `game/src/main.js` — the loop: time, hunger, wolves, building, cooking, win and loss.
- `main.ts` — copies `game/` and `screenshots/` to the output and writes `dossier.json` with the vendored make.fun library.
- `serve.ts` — a tiny static server for local play (from the kit).
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## Screenshots

1. `1-cover.jpg` — day: chopping a tree, health and hunger bars, inventory, berries gathered.
2. `2-build.jpg` — dusk: a campfire burning beside the finished shelter.
3. `3-threat.jpg` — night: three wolves closing in by the firelight, axe raised.
4. `4-title.jpg` — the title screen.
