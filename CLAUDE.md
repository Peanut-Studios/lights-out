# Game repo rules

This repo is one small game made from the studio web template (`MiBingy/web-game-template`). Read `GAME.md` first: it is the design and the scope.

## Scope
- One core verb: sweep windows of one kind and let go. 32 buildings, one ending. `GAME.md` is the scope.
- Cut features before cutting polish. If it is not in `GAME.md`, it is out of scope.
- `docs/ARCHITECTURE.md` is the contract between modules. Change it together with the code.

## Lessons from Unclaimed (z asked for them; never break these)
- No sweep is ever refused and no order can get stuck: conditions only get easier. The preview is exactly what letting go does.
- A helper never costs the player anything. The porter only takes lamps nobody waits for.
- No timers, no luck, no fast clicking. Little text, no quips.

## Stack and layout
- Plain JavaScript ES modules, HTML and CSS. No bundler, no framework, no build step: `game/` is the web build.
- `game/index.html` the page, `game/css/style.css` the interface, `game/js/` code, `game/assets/` fonts, `tests/` the playtest, `tools/` scripts.
- Keep the rules pure and runnable in Node (everything listed under Rules in `docs/ARCHITECTURE.md`).
- `window.__pw` exposes the game for the browser smoke test. Keep it working.

## Look (this game: a woodblock night print, NOT pixel art)
- Indigo, cream paper, lamp yellow, one seal red. Kaisei Tokumin for headings and numbers, Zen Maru Gothic for text (subset: after adding other characters run `tools/fonts.py`).
- Everything is drawn in code, all sound is synthesized. The stars stand where they really are: never move one for looks.
- Keep the top right corner and the bottom right 45 px free: itch.io puts its own buttons there.
- Runs light: no frames at rest, no animation that runs forever.
- Every asset not made in this repo gets a line in `CREDITS.md` with its source and license.

## Balance
- After changing a rule or the city run `node tools/city.mjs` and `node tools/balance.mjs`.

## itch.io is switched OFF
- There is no itch.io page yet (project limit), so the folder is called `itch-paused/` and builds skip the upload. Read `itch/` below as `itch-paused/`. Turn it on with `tools/itch_page.sh on` only when z says so and the page exists.
- Until then z plays the private link (a copy of `game/`): republish it after each change.

## Done means
- `tools/verify.sh` passes: syntax check, the playtest (rules), the web build (under 10 MB), the bots on the real rooms, the sound check and the browser smoke test, where the bot plays a whole run by clicking the real interface with no script errors.
- Look at the screenshots in `build/screens/` before calling a visual change done.
- The playtest bot (`game/js/bot.js`) still plays the real mechanic. When the mechanic changes, update the bot and keep (or add) checks. Never delete a check to get green.
- `itch/cover.png` (630x500) is up to date: run `node tools/cover.mjs` after art changes. The studio PC uploads it to itch.io by itself within 15 minutes of the change reaching `main`, so never ask the person to upload it.
- `itch/embed.json` holds the itch.io embed size (default 1280x720). Keep it matching the game's layout; the studio PC applies it to the itch.io page automatically.
- `itch/page.json` is the itch.io store page: `tagline`, `genre` (action, adventure, puzzle, platformer, shooter, simulation, strategy, survival, rpg, other, ...), up to 10 `tags` (itch.io tag slugs people search, such as `roguelite` or `pixel-art`; not the genre or platform) and `description` (blank lines split paragraphs, `## ` starts a heading, `- ` lines make a list). Write it from `GAME.md` and keep it up to date. The studio PC applies it automatically.
- `itch/devlog/YYYY-MM-DD-short-name.md` tells players about an update. Add one in the same change whenever the game is public on itch.io and a player would notice what is new or fixed. Leave it out for internal, docs or store page work and before the game is public. The studio PC publishes it as an itch.io devlog by itself once that build is live, so never post by hand. The file starts with a `---` line, `title: ...`, `type: general` (`major` only for real new content, never for fixes) and another `---` line, then the text (same markup as the `page.json` description, plus `**bold**`). Keep it short and in plain words for players: what changed and what they had complained about. Only claim what this update contains and you have checked, and name known problems that are still open. One file per update; a posted file is never posted again.
- Work on a `claude/*` branch and push it. A green build of the branch ships it: `automerge.yml` merges its PR, or opens one itself (or merges the branch straight into main) when none is open, and `main` auto-ships to itch.io. Open a PR when your session can; it is fine if it cannot. Never ask the person to click or merge. To keep a branch from shipping, open it as a draft PR or label its PR `hold`.

## Git
- Small commits with plain messages. PR description: what changed, how it was verified (paste the playtest output).
