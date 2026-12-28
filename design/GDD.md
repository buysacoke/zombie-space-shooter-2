# Zombie Space Shooter 2 — Game Design Document

Status: **Prototype playable** (four bosses, 10 special zombie types, retro arcade art drawn in code, boss dimensions). Last updated 2026-12-25.

Sequel to Zombie Space Shooter 1 (`~/GitRepos/zombie-space-shooter`, by Louis). It's a fresh take: we keep what worked (the boss) and redo what didn't (zombie looks, spawning, depth).

---

## 1. Core Loop

- Top-down shooter. Fly your ship and shoot lasers at zombies.
- Zombies come in **only from the top or bottom** of the screen, never from the sides.
- **Zombies can't leave the screen.** They slide in from the edge, then stay fully on screen, same as the ship (decided 2026-12-24: hiding off screen wasn't fair).
- **Small waves arrive all at once; big waves arrive in squads** (see §6). Zombies never appear right on top of the ship (safe zone, `spawnSafeRadius`, 220px).
- **Killed zombies stay dead.** The ZSS1 respawn rule is switched off (`zombieRespawn: false`) but kept in the code for possible harder modes later.
- **Boss waves happen in another dimension** (see §10).
- **Level = 5 waves + 1 boss wave (wave 6).** Beating a boss = one level complete. You must also kill **all of its barf zombies** to clear the level.
- **After every boss you choose a power-up** (Speed, Multi-shot, Hammer or Hypno Ring).

## 2. Levels & Progression

- Beat a level to unlock the next one.
- **Runs that start at level 1 count for the leaderboard. Starting later is practice** (decided 2026-12-25). Skipping ahead was worth too many points: beating only level 8 scored more than levels 1–4 together.
  - Practice gives you the power-ups you'd have picked by then, one per boss *(draft: Multi-shot, Speed, Hammer in turn)*.
  - It saves your best score for each starting level, on your device only. Beating a boss still unlocks the next level.
- **Level select:** replay any level you've unlocked. You can go back to earlier levels or replay the one you just beat.
- Level select is on the menu / leaderboard screen.

## 3. Lives

- Start with **3 lives**.
- Beat a boss: **+1 life**, capped at **4** (1→2, 2→3, 3→4, 4 stays 4).
- The extra-life power-up also gives +1 (cap: 4 — *to confirm*).

## 4. Ammo

- Start with **80 shots**. Resets every new game.
- **+30 ammo** at the start of each wave.
- **Recharge:** when ammo drops **below 5**, you get **+20 ammo every 1.5 seconds**. (Tuned by playtesting, 2026-12-12.)

## 5. Power-ups

| Power-up | Effect | Notes |
|---|---|---|
| Speed | Ship moves faster | **6 levels**, +15% each |
| Extra Life | +1 life | |
| Multi-shot | Fires several lasers at once | **5 levels**: levels 1–4 each add a wider pair of lasers, **level 5 also fires backward** *(draft)*. **From level 3 it also launches homing missiles** that curve toward the closest enemy, even behind you *(numbers are drafts: 1 missile at level 3, 2 from level 4, every 0.6 seconds while firing)* |
| **Hammer** | Smashes **10 random zombies** on screen (all of them if fewer than 10). **A boss counts as one target** and gets smashed too | One-time use, stored; press H / tap the hammer button |
| **Cheeseburger** | **One of every power-up at once** (+1 Speed, +1 Multi-shot, +1 Hammer, +1 Hypno Ring). Parts already maxed give +100 points each | **Rare** pickup: about 8% of power-up spawns (`cheeseburgerChance`). Not offered on the after-boss choice screen *(draft)* |
| **Hypno Ring** (built) | A spiral aura around the ship for **2 seconds**. Every zombie or alien it touches joins your side | One-time use, stored; press R / tap the hypno button. The **rarest** pickup: about 5% of power-up spawns (`hypnoChance`). Part of the Cheeseburger, and one of the choices after each boss (decided 2026-12-26) |
| **Nuke** | Kills everything on screen in one shot, **bosses included** | Max **one per 5 boss waves** |

- **Sources:** dropped by killed zombies, floating across the screen, sometimes **barfed out by a boss**, and **your pick after each boss**.
- **Power-ups carry over** between waves and levels, but **when you die they all spill out where you died** (speed, multi-shot, hammers and Hypno Rings), like in Minecraft. You come back somewhere else and can fly over to pick them up. They stay for 20 seconds *(draft)*, and **Thieves can steal them**. On trial since 2026-12-25; toggles: `spillPowerUps`, `losePowerUpsOnDeath`.

### Hypno Ring rules (decided 2026-12-25)
- Made for getting out when you're surrounded, and for **recruiting as many zombies as you can** at once.
- A recruit stays hypnotized for **5 seconds**, hunting the nearest enemy. If it doesn't find one, it **flashes faster and faster** (1.5s), then explodes.
- **Each recruit takes out one zombie**, armored recruits included: both explode. Crashing into an **armored** zombie only takes off one hit.
- **Bosses can't be hypnotized**, but recruits can crash into them for damage *(draft: 4% of the boss's health each)*.
- **Aliens can be hypnotized.** Recruits can't hurt you.
- *(Drafts:* your lasers and hammer skip recruits, and you still get the points when they explode.*)*

## 6. Zombies

| Type | Hits to kill | Notes |
|---|---|---|
| Regular | 1 | Must look much cooler than in ZSS1 |
| Armored | 3–4 | Wearing armor plates |
| Robot-suit | 3–4 | Same stats as Armored, different look: a zombie inside a robot suit |

### Waves & squads (decided 2026-12-25)
| Level | Zombies per wave | Most on screen |
|---|---|---|
| 1 | 6–14 | 10 |
| 2 | 14–22 | 12 |
| 3 | 20–28 | 14 |
| 5 | 28–36 | 18 |
| 10 | 40 (the most ever) | 24 (the most ever) |

- **Why:** waves used to grow by 2 forever (101 zombies in level 10), so late levels were impossible. Later levels should be hard because of **new zombie types**, not bigger crowds.
- **Squads:** a wave bigger than the on-screen limit arrives in groups. Each comes from **one edge**, after a 1-second flashing warning, and never from an edge you're close to. The next one comes after 5 seconds, or sooner if you've nearly cleared the screen.
- **Rush limit:** at most **8** zombies attack at once. The rest keep their distance and sway until it's their turn.
- **Attacking zombies are 15% faster** in regular waves, so the early levels are a bit harder *(draft)*.
- **Boss waves are unchanged:** no rush limit and no speed boost. We like them hard.

### Special zombie types (all 10 built 2026-12-25, numbers are drafts)
| Type | From level | Hits | What it does | How you beat it |
|---|---|---|---|---|
| **Runner** | 1 | 1 | Sprints straight at you | Shoot early |
| **Dodger** | 2 | 1 | Jumps out of the way of a laser, then needs 1.4 seconds before it can jump again | Shoot again right after it jumps |
| **Lunger** | 3 | 2 | Shakes, dashes in a straight line, then rests | Step aside, shoot while it rests |
| **Thief** | 3 | 1 | Steals power-ups, **up to 3 at a time**, and runs off the top or bottom. If there's nothing to steal, a power-up floats in | Shoot it: it drops everything it stole |
| **Spitter** | 4 | 2 | Keeps its distance, spits slow goo balls | Shoot the goo, then hunt it down |
| **Robot suit** | 5 | 8 | Big and slow. A regular zombie climbs out when the suit breaks | Keep moving and shooting |
| **Splitter** | 6 | 2 | Bursts into two small, fast ones | Pop it far away |
| **Exploder** | 7 | 1 | Blows up when shot; the blast kills zombies **and you**, and sets off other Exploders | Shoot it in a crowd, from a distance |
| **Screamer** | 8 | 2 | Its scream makes every zombie attack for 3 seconds | Take it out first |
| **Shield zombie** | 9 | 3 | A door blocks lasers from the front and turns slowly. It shatters after 6 blocked shots | Break the door or get around it |

- **A new type arrives in a small group** (3, or 2 for the rarer types) in wave 2 of its level, with a card showing its name and a tip. Level 3's second type (Thief) comes in wave 4.
- **Mixing:** at most 3 special types per wave. Their share grows from 15% on level 1 to 40% from level 6. At most 2 each of Thief, Spitter, Robot suit, Screamer and Shield zombie per wave.
- Thieves, Spitters and Screamers don't count toward the rush limit.
- Hypnotized ones leave nobody behind, and a hypnotized Exploder's blast can't hurt you.
- Bosses still only summon regular and armored zombies.

### Movement
- **Barfed zombies never fly straight:** they curve out of the boss's mouth, then weave or spiral in.
- **Later levels get smarter zombies, not just faster ones.** Some wave zombies **weave** (swing side to side) or **spiral** (circle inward, switching direction at random). *(Numbers are drafts:* starts at level 2, 25% more per level up to 80%; speed bonus per boss cut from 20% to 10% and capped at +40%.*)*
- All of it is adjustable in the tuning panel under "Zombie movement".

*(Next: new zombie types. The proposed list is in `IDEAS.md`, waiting for critique.)*

## 7. Bosses

### Shared Boss Rules
- **Big health bar** at the top of the screen during boss fights.
- **Barf summon:** at a random time every **15–45 seconds**, the boss pauses for ~1 second, pulses and concentrates, then **barfs zombies out of its mouth**.
  - **During the pulse the boss stops firing lasers**, which gives the player a window to attack.
  - **Count grows** each time: 3 → 5 → 7 → 9...
  - **Toughness grows** each time: regular first, then armored and robot-suit mixed in.
  - Bosses sometimes **barf a power-up**.
- **The level isn't cleared** until the boss **and all barf zombies** are dead.
- Each boss has its **own look, attack pattern, barf style and phases**.

### Boss Order
| Level | Boss | Then |
|---|---|---|
| 1 | The Original | |
| 2 | Big Goo | |
| 3 | Zombie Mothership | |
| 4 | Zombipede | |
| 5+ | Repeats of 1–4 in **armored versions**: tougher, with new attacks (armor doesn't need to be shot off first) *(today they repeat with more health and speed only)* | Later boss levels can have **multiple bosses at once** |

### Boss 1: The Original (nod to ZSS1)
- **Look:** very close to the ZSS1 boss, redrawn in the new sprite style.
- **Attack:** classic edge lasers with the charge-up (border lighten → particles → flash + thunder).
- **Barf:** a straight stream of zombies from its mouth. This is the "learning" boss.
- **Phase 2 (50% HP):** angry state (red face), faster lasers, summons more often.

### Boss 2: Big Goo (built)
- **Look:** a huge wobbly green goo blob with zombie faces and bones floating inside, and **spinning hypno-spiral eyes** that look like they're hypnotizing you. Silly and gross.
- **Attack:** lobs goo blobs that splat into **sticky puddles that slow the ship** for a few seconds. A ring marks where each blob will land. *(Drafts:* a blob landing right on you destroys the ship (`gooSplatHurts`); puddles only slow you.*)*
- **Barf:** a goo geyser that sprays zombies in every direction.
- **Phase 2 (0% HP):** melts and **splits into 2 smaller Goos** with their own health bars. They're faster and barf smaller groups more often. **Stops at 2** (no further splitting). The boss dies for real when both are beaten.

### Boss 3: Zombie Mothership (built)
- **Look:** a rusted alien saucer covered in zombie flesh, with a glowing belly hatch, zombie arms hanging out of the windows, and a zombie pilot in a glass dome.
- **Attack:** a **tractor beam** that pulls the ship toward it, plus turret shots. *(Drafts:* it cruises along the top instead of chasing you. The beam's outline blinks for 0.9s first, then it follows you for 4.5s. You can fly out of it, or **break it with 18 laser hits**.*)*
- **Barf:** the belly hatch drops **pods** that crack open into zombies. **Shoot a pod before it lands** and the zombie never comes out. Rings mark the landing spots. *(Drafts:* 2.3s to land, +15 points for a shot pod, falling pods don't hurt you.*)*
- **Phase 2 (50% HP):** the armor plates blow off and expose a glowing core. Lasers do 1.5× damage *(draft)*, but it fires 2× as fast and the beam turns faster.

**Made harder 2026-12-25** (it was easier than Big Goo) *(numbers are drafts)*:
- The tractor beam now **follows you** instead of sweeping blindly. It pulls at 65% of your ship's own speed and slows your controls, so Speed power-ups don't cancel it. You can still fly out sideways.
- Breaking the beam takes **18 hits** (was 12). If you don't break it, the Mothership **dives at you** when the beam ends.
- Turrets fire **fans of 3** and keep firing during the beam. One more pod per drop, and pods fall faster.
- Health is 250% of a normal boss at that level.

### Boss 4: Zombipede (built 2026-12-25, whole design is a draft)
- **Look:** a giant zombie centipede with six eyes, a purple shell and 14 body pieces that follow its head.
- **Attack:** slithers in loops around you. Every 5 seconds or so it shakes, shows a dotted line where it's aiming, then **charges**. Body pieces spit goo balls that you can shoot.
- **Every body piece can be shot, and every piece kills you on touch.** It gets **shorter as it loses health**.
- **Barf:** zombies climb out all along its body.
- **Phase 2 (50% health):** gets mad: faster, and charges twice in a row.
- **Death:** bursts piece by piece from the tail up.

## 8. Music & Audio

- **Boss barf music:** a "bum, bum, bum" motif that drops **deeper with each summon**.
- Better music from an AI music generator. *(Tool TBD in round 3.)*

## 9. Leaderboard

- **Global and persistent:** scores from everyone who plays on the website, saved over time, with the top score shown.
- **Names up to 24 characters** (ZSS1 allowed 16). Long names shrink to fit on the list, then get cut off with "…".
- **The online version is not tunable.** The tuning panel and cheats exist only in the local dev build (`npm run dev`), so online scores are all played with the same settings.
- **Backend: Supabase** (`src/leaderboard.ts`, table and rules in `supabase/setup.sql`). The game can only read and add scores. Scores from the local test version are never sent.
- **Only runs that start at level 1 count** (decided 2026-12-25). The lists on your device follow the same rule.
- **Versions:** every score shows the game version it was earned on, and every commit gets a new version (0.4, 0.5, ...). All versions share one board.
- **Seasons:** each score has a season number. Bump `SEASON` to start a fresh board when the game changes a lot; old scores stay in the database. **Season 2** starts with the level-1 rule and the new wave sizes.
- **No bad-word filter for now** (decided 2026-12-22).

## 10. Art Direction

- **Decided 2026-12-13, confirmed 2026-12-22 after playing v0.2: retro arcade style, drawn in code.** After trying ChatGPT renders, we prefer the prototype's own look: flat colors, bold shapes, chunky outlines. Realistic/detailed renders broke the arcade feel. Font: **Press Start 2P**. ChatGPT is still an option for specific pieces (e.g. backgrounds) if they match this style. (Replaces the earlier "2D sprites rendered from 3D models" plan.)
- **Normal waves:** the current scrolling starfield in regular space. Keep it.
- **Boss waves: the Boss Dimension.** The player is pulled out of space into **rainbow space** with **black islands floating** through it. Built in v0.2:
  - **Switch:** warp jump. Stars streak, the camera pushes in, white flash, then the new dimension. *(draft)*
  - **A different crazy background per boss type** (decided 2026-12-22): **rainbow** for The Original, **pink and purple lava lamp** for Big Goo (no green, so its puddles stand out), **warped hypno-checkerboard** for the Mothership, **fiery zigzags** for the Zombipede. They repeat every 4 levels, and all are darkened a little so the action stays readable. *(The looks for bosses 2, 3 and 4 are drafts.)*
  - **Mirror islands** (tested, boss difficulty confirmed as fun 2026-12-24): black floating rocks with shiny edges that **reflect your shots like a mirror**. Bounced shots turn pink, fly slower, and can destroy your ship.
  - **Aliens:** shooting an island makes an alien pop out of the **nearest hole** and come after you. *(Drafts: one hit kills it for 25 points, at most 4 at once, 3s per island, and you don't have to kill them to clear the level.)*
  - **Return:** after the boss and all its barf zombies are beaten, a warp flash brings you back to normal space before the power-up choice. *(draft)*
  - Drop-ins: `background-boss.png` replaces all the backdrops, `boss-island.png` replaces the island shapes.

---

## 11. Tech & Art Pipeline

- **Engine:** Phaser 4 + TypeScript + Vite, runs in the browser (MacBook + iPad + phones).
- **Art:** drawn in code (`src/assets.ts`, `src/game/dimension.ts`), in the retro arcade style (§10). The earlier ChatGPT → Meshy/Tripo → Blender plan is dropped.
- **Sound:** Suno (music), ElevenLabs (effects), or free jsfxr/Pixabay. Prompts: `design/sound-prompts.md`.
- **Drop-in assets:** any file in `assets/sprites/` or `assets/audio/` with the right name replaces the placeholder (see `assets/README.md`).
- **Tuning panel** (` key or gear button, **local dev build only**): every gameplay number is live-adjustable; "Copy settings" exports changes. Saved tweaks are only the values that differ from the defaults, and they're dropped whenever the defaults are re-tuned in code.

## 12. Prototype v0.1 Scope

In: Levels 1, 2, 3... (The Original, Big Goo, the Zombie Mothership and the Zombipede take turns, getting tougher), regular + armored zombies, barf summon with deepening "bum bum bum", ammo + recharge, lives (max 4), Speed / Multi-shot / Hammer power-ups, power-up choice after each boss, level select with unlocking, local high scores, keyboard + touch.
Out (for now): The Original's phase 2, armored boss repeats, nuke, extra-life power-up, global leaderboard.

## Open Questions

### From prototype v0.7
- [ ] **Homing missiles:** right multi-shot level? Too strong?
- [ ] **Zombipede:** keep the design? Too hard, too easy?
- [ ] **Mothership:** hard enough now, or too much?
- [ ] **Special zombies:** any that feel unfair or boring?

### From prototype v0.1
- [x] ~~Hammer vs boss~~ Stays at 25% of the boss's health.
- [x] ~~Ammo burn rate~~ Tuned: 80 start, +30 per wave, +20 every 1.5s below 5.
- [x] ~~Respawning zombies~~ Off (kept in code as a toggle).

### From prototype v0.2
- [x] ~~Boss dimension per boss~~ A different background for each boss type (§10).
- [x] ~~Floating islands in gameplay~~ Mirror islands with aliens, being tested (§10).
- [ ] **Cheeseburger:** right rarity? Should it ever appear on the after-boss choice screen?

### From prototype v0.3
- [x] ~~Do bounced shots hurt?~~ Yes, keep it.
- [ ] **Mirror islands:** should the boss's shots bounce too?
- [ ] **Aliens:** chase you (now), shoot at you, or steal something? Do they have to be beaten to clear the level?

### Round 2 (gameplay leftovers)
- [x] ~~Ammo recharge~~ Below 5.
- [ ] **Power-ups on death:** trying "they spill where you died". Keep it? Is 20 seconds enough time?
- [ ] Extra zombie types (fast runner, spitter, splitter, exploder)?
- [ ] Scoring: points per kill type? Boss bonus? Combo multiplier?
- [x] ~~Difficulty ramp between levels~~ Wave sizes level off, squads and a rush limit (§6).
- [ ] Boss health grows by 100 every level forever. Cap it around level 7?
- [ ] Respawn rules and immunity (ZSS1 had 3s flashing immunity)?

### Round 3 (look & sound)
- [ ] Ship design: one ship, or unlockable ships?
- [x] ~~Backgrounds~~ Normal waves: current starfield. Boss waves: the Boss Dimension (§10).
- [x] ~~Blender setup~~ Not needed: we're keeping the code-drawn retro look.
- [ ] Music generator tool (Suno / Udio / ElevenLabs) and track list
- [ ] Sound effects source

### Round 4 (leaderboard & platform)
- [x] ~~Name entry~~ Free text, no filter for now.
- [x] ~~Leaderboard: overall only, or per level too?~~ World board for runs from level 1; practice bests per level on your device.
- [x] ~~Platforms~~ MacBook keyboard, iPad touch, and phones (iPhone first).
- [ ] Phone version (**draft**, try it on a real iPhone): played sideways, filling the whole screen (you can turn the phone upright to type your name and see the high scores), with everything about a third bigger than a plain shrunk-down Mac screen. To make up for the smaller field, phones get fewer zombies on screen at once (same total per wave), slower enemies, and bosses with less health. A test robot dies about as often on both, so phone scores go on the same world board. OK, or should phones get their own board?
- [x] ~~Hosting~~ GitHub Pages at buysacoke.com/zombie-space-shooter-2 (`npm run deploy`).
- [x] ~~Tech~~ Phaser 4.
