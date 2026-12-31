# Drop-in Assets

Save a file here with the right name and it **replaces the placeholder** in the game. Refresh the browser to see it. Delete the file to get the placeholder back.

## Sprites → `assets/sprites/`

PNG (or .webp/.jpg). Any size works, because the game scales it to fit. Square images with **transparent backgrounds** look best.

| File name | What it is |
|---|---|
| `ship.png` | Player ship, nose pointing **up** |
| `zombie.png` | Regular zombie (1 hit) |
| `zombie-armored.png` | Armored zombie (3 hits) |
| `alien.png` | Alien that pops out of the mirror islands |
| `zombie-runner.png`, `zombie-dodger.png`, `zombie-lunger.png`, `zombie-thief.png`, `zombie-spitter.png`, `zombie-robot.png`, `zombie-splitter.png`, `zombie-exploder.png`, `zombie-screamer.png`, `zombie-shield.png` | The special zombie types |
| `zombie-mini.png` | The small ones a Splitter bursts into |
| `shield-door.png` | The shield zombie's door, seen edge-on (wide and flat) |
| `boss.png` | Boss 1: The Original. Keep the **mouth in the lower third**, because barf comes out there |
| `boss-goo.png` | Boss 3: Big Goo. Your image replaces the spinning eyes too |
| `goo-blob.png` | Goo that Big Goo throws |
| `goo-puddle.png` | Sticky puddle |
| `boss-mothership.png` | Boss 4: Zombie Mothership, a wide saucer with its belly hatch at the bottom |
| `boss-mothership-core.png` | The Mothership after its armor blows off (glowing core) |
| `boss-zombipede.png` | Boss 2: the Zombipede's head |
| `zombipede-segment.png` | One piece of the Zombipede's body, heading right |
| `mothership-heart.png` | The glowing ball in the Mothership's core (the game makes it beat; only used with the built-in Mothership) |
| `mothership-cannon.png` | One of the Mothership's cannons, pointing down, turning around the ball at its top (the game aims it; only used with the built-in Mothership) |
| `eyeball.png` | Eyeball that pops out of the Mothership pilot, without a pupil (the game draws it) |
| `zombipede-segment-armored.png` | The same piece in armor (level 6 and up) |
| `armor-original.png`, `armor-goo.png`, `armor-mothership.png`, `armor-zombipede.png` | Armor drawn over each boss from level 6 (transparent, same shape as the boss image) |
| `boss-taco.png` | Boss 5: the Taco (used for all of its looks) |
| `food-meatball.png`, `food-cheese.png`, `food-lettuce.png`, `food-tomato.png`, `food-sauce.png` | The food it barfs, and its ingredients at level 10 (hot sauce bottle standing up) |
| `food-seed.png`, `food-chip.png` | Tomato seed / splinter of taco shell |
| `cheese-puddle.png` | Melted cheese |
| `powerup-taco.png` | Taco power-up (only from beating the Taco) |
| `pod.png` | Pod the Mothership drops |
| `laser.png` | Player laser bolt, pointing up |
| `missile.png` | Homing missile, pointing up |
| `boss-laser.png` | Boss laser blast |
| `powerup-speed.png` | Speed power-up |
| `powerup-multishot.png` | Multi-shot power-up |
| `powerup-hammer.png` | Hammer power-up |
| `powerup-ammo.png` | Ammo card (math mode, after a boss) |
| `powerup-hypno.png` | Hypno Ring power-up |
| `powerup-life.png` | Extra Life power-up (the rarest) |
| `hypno-ring.png` | The ring around the ship (the game spins it) |
| `powerup-cheeseburger.png` | Cheeseburger power-up (rare: one of everything) |
| `hammer.png` | The hammer that slams down on zombies (head at the top) |
| `background.png` | Space background (wide, dark). Optional: the starfield is the look we're keeping |
| `background-boss.png` | Boss dimension backdrop (replaces every boss backdrop; islands still float over it) |
| `asteroid-1.png` to `asteroid-5.png` | Five asteroids, about round (transparent PNG); the game spins and sizes them |
| `boss-island.png` | One black floating island for the boss dimension (transparent PNG) |

All of these are optional. The game draws its own retro-arcade versions, and that's the look we're keeping (2026-12-13). Drop a file in only if it matches that style.

Prompts: [`design/chatgpt-prompts.md`](../design/chatgpt-prompts.md)

Font: [Press Start 2P](https://fontsource.org/fonts/press-start-2p) by CodeMan38, SIL Open Font License 1.1.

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
| `sfx-cheeseburger.mp3` | Cheeseburger collected (bigger, happier power-up sound) |
| `sfx-extra-life.mp3` | Extra Life collected |
| `sfx-combo.mp3` | Combo reaches double points (played higher for triple) |
| `sfx-hammer.mp3` | Hammer smash |
| `sfx-boss-hit.mp3` | Laser hits the boss (very short) |
| `sfx-boss-laser.mp3` | Boss fires (thunder zap) |
| `sfx-barf-stinger.mp3` | "Bum, bum, bum" before a barf. **The game pitches it deeper each time**, so make one version |
| `sfx-barf.mp3` | Boss barfs out zombies |
| `sfx-boss-die.mp3` | Boss explodes |
| `sfx-level-complete.mp3` | Level complete fanfare |
| `sfx-mirror.mp3` | Shot bounces off a mirror island (tiny ping) |
| `sfx-alien.mp3` | Alien pops out of a hole |
| `sfx-goo-lob.mp3` | Big Goo throws a blob |
| `sfx-goo-splat.mp3` | Goo lands (splat) |
| `sfx-goo-split.mp3` | Big Goo splits in two |
| `sfx-squad.mp3` | Warning: a squad is about to arrive |
| `sfx-dodge.mp3`, `sfx-lunge.mp3`, `sfx-steal.mp3`, `sfx-spit.mp3`, `sfx-explode.mp3`, `sfx-scream.mp3` | Special zombies: Dodger, Lunger, Thief, Spitter, Exploder, Screamer (`sfx-spit` and `sfx-lunge` are used by bosses too) |
| `sfx-missile.mp3` | Homing missile launches (keep it quiet, it plays often) |
| `sfx-block.mp3` / `sfx-suit-break.mp3` | Laser hits the shield zombie's door / door or robot suit breaks |
| `sfx-rock-hit.mp3` / `sfx-rock-break.mp3` | Laser hits an asteroid (keep it quiet, it plays often) / asteroid breaks up |
| `sfx-pede-charge.mp3` / `sfx-pede-pop.mp3` | A boss is about to charge / a piece of the Zombipede bursts |
| `sfx-hypno.mp3` | Hypno Ring switches on |
| `sfx-hypno-crash.mp3` | Hypnotized zombie crashes and explodes |
| `sfx-beam.mp3` | Mothership tractor beam warming up (about 1 second) |
| `sfx-beam-hum.mp3` | Tractor beam while it's on. Loops, and plays higher as you're pulled in |
| `sfx-pod-drop.mp3` | Mothership drops pods |
| `sfx-pod-hatch.mp3` | Pod lands and hatches |
| `sfx-armor-blow.mp3` | Mothership armor blows off |
| `sfx-taco-spin.mp3` / `sfx-taco-crack.mp3` | The Taco starts its tornado / its shell cracks |
| `sfx-taco-empty.mp3` | The Taco pours out its ingredients (level 10) |
| `sfx-taco-power.mp3` | Taco power-up collected |
| `sfx-burn.mp3` | Hot sauce sets the ship on fire |
| `sfx-warp-in.mp3` | Warp into the boss dimension (whoosh rising) |
| `sfx-warp-out.mp3` | Warp back to normal space (whoosh falling) |

Prompts: [`design/sound-prompts.md`](../design/sound-prompts.md)
