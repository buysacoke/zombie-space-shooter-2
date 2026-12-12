# Drop-in Assets

Save a file here with the right name and it **replaces the placeholder** in the game. Refresh the browser to see it. Delete the file to get the placeholder back.

## Sprites → `assets/sprites/`

PNG (or .webp/.jpg). Any size works, because the game scales it to fit. Square images with **transparent backgrounds** look best.

| File name | What it is |
|---|---|
| `ship.png` | Player ship, nose pointing **up** |
| `zombie.png` | Regular zombie (1 hit) |
| `zombie-armored.png` | Armored zombie (3 hits) |
| `boss.png` | Boss 1: The Original. Keep the **mouth in the lower third**, because barf comes out there |
| `laser.png` | Player laser bolt, pointing up |
| `boss-laser.png` | Boss laser blast |
| `powerup-speed.png` | Speed power-up |
| `powerup-multishot.png` | Multi-shot power-up |
| `powerup-hammer.png` | Hammer power-up |
| `hammer.png` | The hammer that slams down on zombies (head at the top) |
| `background.png` | Space background (wide, dark) |

Prompts for all of these: [`design/chatgpt-prompts.md`](../design/chatgpt-prompts.md)

## Sounds → `assets/audio/`

MP3 (or .wav/.ogg/.m4a). Music files loop automatically.

| File name | What it is |
|---|---|
| `music-menu.mp3` | Title / menu music (loop) |
| `music-level.mp3` | Normal wave music (loop) |
| `music-boss.mp3` | Boss fight music (loop; the game makes it deeper with each barf) |
| `sfx-laser.mp3` | Player laser shot (very short!) |
| `sfx-empty.mp3` | Out-of-ammo click |
| `sfx-zombie-die.mp3` | Zombie killed (splat) |
| `sfx-armor-hit.mp3` | Laser clanks off armor |
| `sfx-player-die.mp3` | Ship explodes |
| `sfx-powerup.mp3` | Power-up collected |
| `sfx-hammer.mp3` | Hammer smash |
| `sfx-boss-hit.mp3` | Laser hits the boss (very short) |
| `sfx-boss-laser.mp3` | Boss fires (thunder zap) |
| `sfx-barf-stinger.mp3` | "Bum, bum, bum" before a barf. **The game pitches it deeper each time**, so make one version |
| `sfx-barf.mp3` | Boss barfs out zombies |
| `sfx-boss-die.mp3` | Boss explodes |
| `sfx-level-complete.mp3` | Level complete fanfare |

Prompts: [`design/sound-prompts.md`](../design/sound-prompts.md)
