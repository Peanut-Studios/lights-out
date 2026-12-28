# Modules

Plain JavaScript modules, no build step. `game/` is the web build.

## Rules (run in Node, no DOM)
- `building.js` `Plan`: one building's windows and who waits for whom. State is one number a window: LIT 0, TUCKED 1, DARK 2. `settle(st)` turns off everybody who can sleep, in waves; `why(st, c)` says what a window still waits for; `chainOf(waves)` counts everybody after the first wave. Conditions are monotone: a darker or more tucked-in house never keeps anybody awake. Keep it so, or a building can get stuck.
- `city.js` baked by `tools/city.mjs` (which also writes `tests/plans.json`, the proof of the goals). Never edit it by hand. A new city breaks saves of unfinished buildings.
- `data.js` streets, rule texts, upgrades, numbers. `logic.js` `Game`: `preview`, `release`, `pullFloor`, `restart`, `buy`, `tick`, `absent`, `finish`, `toJSON`, `fromJSON` (repairs old or broken saves). Events wait in a queue: `drain()`.
- `bot.js` the players for the tests and the search for the best last sweep. `tests/player.mjs` plays whole games with it.

## Page
- `skyline.js` two canvases: sky and city, painted only when something changed. `close.js` the building you are in and its waves. `paint.js` window drawings. `stars.js` baked by `tools/sky.py` from real star positions.
- `ui.js` all HTML. `main.js` wiring, pointer, frames. `audio.js` synthesized sound. `save.js` localStorage and IndexedDB, save codes.
- The stage is 1280x720 and scaled to the window. itch.io covers the top right corner and the bottom right 45 px: nothing to click there.

## Frames
A frame is asked for only while lights are fading (`close.tick` returns true). Every frame the screen has is drawn, and movement follows the time passed, so 75 and 144 Hz are both smooth. At rest: zero frames (the smoke test checks it). `node tools/cpu_check.mjs` measures the load.

## Hooks for tests
`window.__pw`: `app`, `game`, `use(game)`, `enter(i)`, `leave()`, `settle()`, `advance(sec)`, `acts`, `Game`, `PLANS`, `UPGRADES`, `saver`, `audio`. `?new` ignores the save, `?manual` stops the clock. Buttons carry `data-act`.
