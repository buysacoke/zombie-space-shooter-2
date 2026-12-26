# CLAUDE.md

Zombie Space Shooter 2: sequel to Zombie Space Shooter 1 (`~/GitRepos/zombie-space-shooter`, read-only reference, by Louis).

## Status
**Prototype.** Playable with code-drawn art and synth sounds. **Art direction (decided): keep the retro arcade look drawn in code**, not realistic renders. Goal right now: polish visuals, sounds and level progression, then put it online with a global leaderboard.

## Source of Truth
- `design/GDD.md`: the game design doc. Update it as decisions are made, and keep its "Open Questions" list current.
- `design/chatgpt-prompts.md`, `design/sound-prompts.md`: asset prompts.
- `assets/README.md`: drop-in file names for sprites and sounds.

## Run
- `npm run dev`: serves on http://localhost:5173 and on the LAN (for iPad testing on the same Wi-Fi). The user keeps it running in a Terminal tab; `.claude/launch.json` attaches the preview to that server instead of starting its own.
- `npm run typecheck` / `npm run build`
- `npm run deploy`: pushes main and publishes it to https://buysacoke.com/zombie-space-shooter-2/ (GitHub Pages, `gh-pages` branch). Needs a clean working tree. Only publish when the user asks.
- Add `?timer` to the URL to keep the game loop running in a hidden tab (automated testing). In dev, `window.game` is the Phaser game.

## Architecture (Phaser 4 + TypeScript + Vite)
- `src/config.ts`: every tunable number (`T`). New gameplay numbers go here, not inline. The tuning panel (`src/tuning.ts`, ` key) exists **only in the dev build** (`TUNABLE = import.meta.env.DEV`); production always uses `DEFAULTS`. Saved tweaks store only diffs from DEFAULTS; bump `TUNING_VERSION` when re-tuning defaults so old tweaks are dropped.
- `src/assets.ts`: drop-in sprites via `import.meta.glob('assets/sprites/*')`. Each is otherwise drawn with Graphics, with a dark `OUTLINE`; animated ones have a second frame named `<key>-b`. Always size sprites with `fit()` so any image dimensions work.
- `src/audio.ts`: Web Audio manager. Drop-in files from `assets/audio/`, with synth fallbacks for every sound and the music. All sound stops while the page is hidden.
- `src/scenes/GameScene.ts`: all gameplay (waves, zombies, boss + barf, power-ups incl. the rare Cheeseburger, hammer, Hypno Ring, HUD). Collisions are hand-rolled circles; no physics engine.
- `src/game/zombies.ts`: the zombie types (size, points, first level, tip) and `buildWave`, which picks the mix for a wave. Their moves are in `moveSpecial` / `killZombie` in GameScene, their art in `src/zombieArt.ts`.
- `src/game/bosses.ts`: which boss guards which level, and their names. GameScene supports several bosses at once (`bosses`), used when Big Goo splits.
- `src/game/dimension.ts`: the boss dimensions (one theme per boss type, warp in/out) and the mirror islands' shapes and hit tests. Bouncing shots and aliens are in GameScene.
- `src/leaderboard.ts`: global scores in Supabase (rules in `supabase/setup.sql`). The dev build reads the board but never sends scores. Bump `SEASON` to start a fresh board (the lists on each device follow it too). Only runs that start at level 1 are submitted; later starts are practice (`startLevel` in GameScene, bests in `save.ts`).
- **Resolution:** menus, scores and buttons are laid out in `WIDTH`×`HEIGHT` screen units (1280×800 on computers and iPads), but the canvas is `RES` times bigger to match the screen. The action (ship, zombies, bosses) lives in the **field**, `FIELD_W`×`FIELD_H`, which is drawn `ZOOM` times bigger. On computers and iPads the two are the same. In GameScene, anything laid out in screen units goes through `onScreen()`. Every scene calls `setupCamera(this)` first (GameScene passes `true` for the field), and pointer positions must use `worldX/worldY`. Sprites are drawn at `ART`× detail, so size them with `fit()` or `setDisplaySize`, never a fixed `setScale`.
- `src/scenes/BossFightScene.ts`: pick any boss to fight. **Dev build only**, saves and unlocks nothing.
- `src/freezeLog.ts` + `scripts/freeze-log.mjs`: **dev build only**. Any freeze over 0.3s is written to `freeze-log.txt` (not in git) with what the game was doing. Read it when someone reports freezing. Close test copies of the game when done: each one draws at full resolution.
- **Phones** (`PHONE` in config.ts: a touch screen under 500 points on its short side): same game, played sideways, filling the whole screen with everything about a third bigger. `WIDTH`, `HEIGHT`, `RES`, `ZOOM` and the field are `let`s that follow the phone's shape (`fitPhone`, `refit`), so read them live: never copy them into a top-level constant or assume 1280×800. The smaller field has its own balance numbers (the `if (PHONE)` block after `DEFAULTS`); when re-tuning enemies, check phones too. Only Game Over (name entry) and High Scores also work upright: they call `setupCamera(this, false, true)` and lay themselves out for both shapes, and turning keeps the typed name. Everything else shows the "turn your phone" message; use `whenSideways` to start a game from an upright screen. Phone keyboards cover the name box in different ways (tapped sideways, or turned while typing), so test both in the iPhone Simulator after touching it. Keep buttons out of the `CUTOUT` strip at each end. Try it on a computer with `?phone` in the URL (dev build only), in windows about 874×402 (Home Screen), 874×330 (Safari) and 667×325 (small iPhone). `public/` holds the Home Screen icon and manifest.
- `src/game/touch.ts`: iPad and phone controls. On phones it reads touches from the whole page, because Phaser ignores fingers that slide off the picture. `src/save.ts`: unlocked level + local high scores.

## Working Rules
- **Every commit gets a new version** (0.4 → 0.5 → ...), because each score records the version it was earned on. `.githooks/pre-commit` bumps `version` in `package.json` automatically, unless the commit already changes it. In a fresh clone, turn it on with `git config core.hooksPath .githooks`. Never use `--no-verify`.
- Never modify the ZSS1 repo. Read it only for reference.
- Design decisions come from the user. Propose ideas, but mark them as drafts until confirmed.
- Keep it working on MacBook keyboard, iPad touch and iPhone (sideways).
- Phaser 4 note: tint mode is separate from color (`setTint(c).setTintMode(Phaser.TintModes.FILL)`); `setTintFill` doesn't exist.
