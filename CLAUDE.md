# CLAUDE.md

Zombie Space Shooter 2: sequel to Zombie Space Shooter 1 (`~/GitRepos/zombie-space-shooter`, read-only reference, by Louis).

## Status
**Prototype v0.1.** Playable with placeholder art and synth sounds. Goal right now: nail visuals, sounds and level progression before building the full game.

## Source of Truth
- `design/GDD.md`: the game design doc. Update it as decisions are made, and keep its "Open Questions" list current.
- `design/chatgpt-prompts.md`, `design/sound-prompts.md`: asset prompts.
- `assets/README.md`: drop-in file names for sprites and sounds.

## Run
- `npm run dev`: serves on http://localhost:5173 and on the LAN (for iPad testing on the same Wi-Fi).
- `npm run typecheck` / `npm run build`
- Add `?timer` to the URL to keep the game loop running in a hidden tab (automated testing). In dev, `window.game` is the Phaser game.

## Architecture (Phaser 4 + TypeScript + Vite)
- `src/config.ts`: every tunable number (`T`), persisted in localStorage and edited live by the tuning panel (`src/tuning.ts`, ` key). New gameplay numbers go here, not inline.
- `src/assets.ts`: drop-in sprites via `import.meta.glob('assets/sprites/*')`. Each has a placeholder drawn with Graphics. Always size sprites with `fit()` so any image dimensions work.
- `src/audio.ts`: Web Audio manager. Drop-in files from `assets/audio/`, with synth fallbacks for every sound and the music.
- `src/scenes/GameScene.ts`: all gameplay (waves, zombies, boss + barf, power-ups, hammer, HUD). Collisions are hand-rolled circles; no physics engine.
- `src/game/touch.ts`: iPad controls. `src/save.ts`: unlocked level + local high scores.

## Working Rules
- Never modify the ZSS1 repo. Read it only for reference.
- Design decisions come from the user. Propose ideas, but mark them as drafts until confirmed.
- Keep it working on both MacBook keyboard and iPad touch.
- Phaser 4 note: tint mode is separate from color (`setTint(c).setTintMode(Phaser.TintModes.FILL)`); `setTintFill` doesn't exist.
