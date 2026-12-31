# Zombie Space Shooter 2 — Game Design Document

Status: **Prototype playable** (five bosses, 10 special zombie types, retro arcade art drawn in code, boss dimensions). Last updated 2026-12-30.

Sequel to Zombie Space Shooter 1 (`~/GitRepos/zombie-space-shooter`, by Louis). It's a fresh take: we keep what worked (the boss) and redo what didn't (zombie looks, spawning, depth).

---

## 1. Core Loop

- Top-down shooter. Fly your ship and shoot lasers at zombies.
- Zombies come in **only from the top or bottom** of the screen, never from the sides.
- **Zombies can't leave the screen.** They slide in from the edge, then stay fully on screen, same as the ship (decided 2026-12-24: hiding off screen wasn't fair).
- **Waves arrive in groups:** formations that fly in along a route, mixed with zombies from anywhere along an edge (see §6). Zombies never appear right on top of the ship (safe zone, `spawnSafeRadius`, 220px).
- **Killed zombies stay dead.** The ZSS1 respawn rule is switched off (`zombieRespawn: false`) but kept in the code for possible harder modes later.
- **Boss waves happen in another dimension** (see §10).
- **Level = 5 waves + 1 boss wave (wave 6).** Beating a boss = one level complete. When the boss explodes, **all of its zombies explode with it**, and you get their points (decided 2026-12-30). **Aliens from the islands stay**: clean those up to finish the level.
- **One line shows where you are:** "LEVEL 1  WAVE 4", with the wave in yellow (decided 2026-12-30).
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
- Beat a boss: **+1 life**, up to a maximum of **5** (decided 2026-12-28; was 4).
- The Extra Life power-up also gives +1, with the same maximum.
- Testing only: **Unlimited lives** (you still blow up and drop your power-ups) and **Invincible**, both at the top of the tuning panel.

## 4. Ammo

- **The idea (decided 2026-12-31):** you shouldn't have to worry about ammo, but holding the fire button nonstop shouldn't be free either. Going a little easy pays off.
- Start with **200 shots** *(draft, was 250)*. Resets every new game.
- **+100 ammo** at the start of each wave *(draft, was 120)*.
- **Recharge:** when ammo drops **below 5**, you get **+15 ammo every 1.5 seconds** *(draft, was 20)*. That's about half your normal firing rate.

## 5. Power-ups

- **Never a useless one** (decided 2026-12-31): once a kind is maxed out, no more of it appears, and any already floating around fizzle out. Extra Lives are the exception: one already floating stays.

| Power-up | Effect | Notes |
|---|---|---|
| Speed | Ship moves faster | **6 levels**, +10% each |
| **Extra Life** (built) | +1 life, right away | Now the **rarest** pickup *(draft: about one every 4 levels)*, found floating by or dropped like other power-ups. **Not** a choice after a boss, because beating one already gives a life (decided 2026-12-28). Never appears while you're at the maximum. Not part of the Cheeseburger *(draft)* |
| Multi-shot | Fires several lasers at once | **5 levels**: levels 1–4 each add a wider pair of lasers, **level 5 also fires backward** *(draft)*. **From level 3 it also launches homing missiles** (level confirmed 2026-12-27) that curve toward the closest enemy, even behind you *(numbers are drafts: 1 missile at level 3, 2 from level 4, every 1.2 seconds while firing. It was 0.6 until 2026-12-31: with full Multi-shot you could sit still and win every wave)* |
| **Hammer** | Smashes **10 random zombies** on screen (all of them if fewer than 10). **A boss counts as one target** and gets smashed too | One-time use, stored; press F / tap the hammer button |
| **Cheeseburger** | **One of every power-up at once** (+1 Speed, +1 Multi-shot, +1 Hammer, +1 Hypno Ring). Parts already maxed give +100 points each | **Rare** pickup: about one every 3 levels. Not offered on the after-boss choice screen (decided 2026-12-27) |
| **Hypno Ring** (built) | A spiral aura around the ship for **2 seconds**. Every zombie or alien it touches joins your side | One-time use, stored; press G / tap the hypno button. Rare: about one every 2 or 3 levels. Part of the Cheeseburger, and one of the choices after each boss (decided 2026-12-26) |
| **Taco** (built, being tested) | **Double points for the whole next level**, boss included. Doesn't change the zombies | Only from **beating the Taco boss without losing a ship in that fight** (decided 2026-12-30). You still pick a normal power-up afterwards. It flies to your ship by itself *(draft)* |
| **Nuke** | Kills everything on screen in one shot, **bosses included** | Max **one per 5 boss waves** |

- **How many you find depends on how far you are, not on how many zombies you kill** (decided 2026-12-31). Targets per level *(drafts)*: 1 Speed and 2 Hammers, plus the rare ones, and a Multi-shot about every level and a half. Your pick after a boss comes on top, but a picked Multi-shot counts for 75% as one you found, so the next ones come later. **Multi-shot builds up slowly** (decided 2026-12-31; it was still too quick at 4 by level 3): about 3 in level 3 if you always pick it (about 2 if you don't), and full around level 5. If you lose your power-ups, you're behind, so you find more until you've caught up, but never more than 2 per wave *(draft)*, not counting what a Thief or a boss brings.
- **Sources:** dropped by killed zombies, floating across the screen, sometimes **barfed out by a boss**, and **your pick after each boss**.
- **Power-ups never sit still** (decided 2026-12-30). The ones zombies drop float off toward the far side of the screen, more slowly in math mode.
- **Power-ups carry over** between waves and levels, but **when you die they all spill out where you died** (speed, multi-shot, hammers and Hypno Rings), like in Minecraft. You come back somewhere else and can fly over to pick them up. They stay for 20 seconds (confirmed 2026-12-27), floating around slowly, and **Thieves can steal them**. On trial since 2026-12-25; toggles: `spillPowerUps`, `losePowerUpsOnDeath`.

### Hypno Ring rules (decided 2026-12-25)
- Made for getting out when you're surrounded, and for **recruiting as many zombies as you can** at once.
- A recruit stays hypnotized for **5 seconds**, hunting the nearest enemy. Then it **flashes faster and faster** (1.5s) and explodes, whether or not there was anyone to hunt (decided 2026-12-31). With nobody to hunt, it wanders around.
- **If everyone left in the wave is on your side, the next wave comes right away** and your recruits attack it (decided 2026-12-28). Only the ones with time left make it to the next wave.
- **Each recruit takes out one zombie**, armored recruits included: both explode. Crashing into an **armored** zombie only takes off one hit.
- **Bosses can't be hypnotized**, but recruits can crash into them for damage *(draft: 4% of the boss's health each)*.
- **Aliens can be hypnotized.** Recruits can't hurt you.
- *(Drafts:* your lasers and hammer skip recruits, and you still get the points when they explode.*)*

## 6. Zombies

| Type | Hits to kill | Notes |
|---|---|---|
| Regular | 4 | 2 good shots, or 3 if you only clip it (decided 2026-12-30: "2 to 3 hits with our current ship") |
| Armored | 8 | Heavy: slower than the rest, marches straight at you |
| Robot-suit | 18 | A zombie inside a robot suit |

### Waves & squads (decided 2026-12-25)
| Level | Zombies per wave | Most on screen |
|---|---|---|
| 1 | 6–14 | 10 |
| 2 | 14–22 | 12 |
| 3 | 20–28 | 14 |
| 5 | 28–36 | 18 |
| 10 | 40 (the most ever) | 24 (the most ever) |

- **Why:** waves used to grow by 2 forever (101 zombies in level 10), so late levels were impossible. Later levels should be hard because of **new zombie types**, not bigger crowds.
- **Groups:** a wave arrives in groups, without any warning lines (decided 2026-12-30), and never from an edge you're close to. The next one comes after 4 seconds, or sooner if you've nearly cleared the screen.
- **Fly-in formations** *(drafts)*: they fly in **fast** (about twice as fast as at first), then break up and come straight for you, without waiting their turn (decided 2026-12-30). You can shoot them while they fly.
  - **Snake:** runners, extra fast. **Zigzag:** dodgers. **Crossing streams:** lungers. **Loop:** splitters. **V:** armored in front, exploders hiding at the back. **Ring:** bodyguards circling a robot or a screamer. **Wall:** shield zombies and armored in front, spitters and screamers behind. Plain zombies use any of them. Thieves come in alone.
  - **Patterns that take long to reach you bring more zombies** (decided 2026-12-30): a snake twice as many, a loop 75% more, crossing streams 50%, a zigzag 35%.
  - **A little uneven on purpose** (decided 2026-12-31): each zombie wobbles slightly and the gaps differ a bit, so it looks like real flying.
- **After the formation** (decided 2026-12-31, numbers are drafts): they stalk you. They leave the formation at different moments, turn toward you and never stop closing in, each along its own path. They keep room between each other by moving sideways, never by backing off.
- **Attacks come from the sides and above, not from below** (decided 2026-12-31): you can't shoot down, so zombies that end up below you swing around to your side on the way up. They come up at the same speed as they come down (decided 2026-12-31). The bottom of the screen is no hiding place: they come after you there too.
- **Between waves** (decided 2026-12-31): you can keep firing. Those shots don't use ammo *(draft)*.
- **Where the others come from** *(draft)*: top 60%, sides 40%. The bottom is off for now.
- **Rush limit:** at most **8** zombies attack at once. The rest keep their distance and sway until it's their turn.
- **Attacking zombies are 10% faster** in regular waves *(draft)*, except in level 1, where everything is 15% slower.
- **Boss waves are unchanged:** no rush limit and no speed boost. We like them hard.
- **Asteroid field** (2026-12-31, being tested): a wave of asteroids instead of zombies. They come from the top, straight or at a slight angle, in all sizes but never tiny. You can dodge them or shoot them, and bigger ones may break into smaller ones.
  - Only **2 waves in every 10 levels**, at random. Not in the first round of bosses, only from level 6 on. In Infinite mode: about 10% of the waves.
  - *(Drafts: it lasts 22 seconds, about a third are aimed at you, never two in one level, never in a wave that introduces a new zombie, power-ups float in.)*

### Special zombie types (all 10 built 2026-12-25, numbers are drafts)
| Type | From level | Hits | What it does | How you beat it |
|---|---|---|---|---|
| **Runner** | 1 | 2 | Sprints at you, too fast to turn: if it misses, it races past and comes back | Shoot early |
| **Dodger** | 2 | 3 | Zigzags toward you. Jumps out of the way of a laser, then needs 1.4 seconds before it can jump again | Shoot again right after it jumps |
| **Lunger** | 3 | 6 | Circles you, shakes, dashes in a straight line, then rests | Step aside, shoot while it rests |
| **Thief** | 3 | 3 | Steals power-ups, **up to 3 at a time**, and runs off the top or bottom. If there's nothing to steal, a power-up floats in | Shoot it: it drops everything it stole |
| **Spitter** | 4 | 6 | Keeps its distance, spits slow goo balls | Shoot the goo, then hunt it down |
| **Robot suit** | 5 | 18 | Big and slow, stomps toward you. A regular zombie climbs out when the suit breaks | Keep moving and shooting |
| **Splitter** | 6 | 6 | Sways from side to side. Bursts into two small, fast ones | Pop it far away |
| **Exploder** | 7 | 3 | Sneaks up slowly, then runs at you. Blows up when shot; the blast kills zombies **and you**, and sets off other Exploders | Shoot it in a crowd, from a distance |
| **Screamer** | 8 | 6 | Stays back and screams every 7 seconds. For 3 seconds every zombie glows red, runs 60% faster and attacks at once *(it used to only make waiting zombies attack, which nobody could see)* | Take it out first |
| **Shield zombie** | 9 | 6 | A door blocks lasers from the front and turns slowly. It shatters after 10 blocked hits | Break the door or get around it |

- **A new type arrives in a small group** (3, or 2 for the rarer types) in wave 2 of its level, with a card showing its name and a tip. Level 3's second type (Thief) comes in wave 4.
- **Hits:** your ship fires two lasers side by side, so a well-aimed shot is 2 hits. From level 3 on, all wave zombies get 15% tougher per level (except the Runner), because your ship gets stronger too. Zombies that a boss brings are still as soft as before (1 hit, armored 3) *(drafts, 2026-12-30)*.
- **Mixing:** at most 3 special types per wave. Their share grows from 15% on level 1 to 40% from level 6. At most 2 each of Thief, Spitter, Robot suit, Screamer and Shield zombie per wave.
- Thieves, Spitters and Screamers don't count toward the rush limit.
- Hypnotized ones leave nobody behind, and a hypnotized Exploder's blast can't hurt you.
- Bosses still only summon regular and armored zombies.

### Movement
- **Barfed zombies never fly straight:** they curve out of the boss's mouth, then weave or spiral in.
- **Later levels get smarter zombies, not just faster ones.** Some wave zombies **weave** (swing side to side) **spiral** (circle inward, switching direction at random), or **swing around** you and attack from the side or from behind. *(Numbers are drafts:* starts at level 1, 25% more per level up to 80%; speed bonus per boss cut from 20% to 10% and capped at +40%.*)*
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
- **Balance** (2026-12-30, numbers are drafts): four hammers used to beat every boss. Now it takes about 4, 5, 8, 8 and 10 for levels 1 to 5, and 10 or more after that. In return, bosses from level 2 on have 25% less health, so lasers work better, above all with good Multi-shot.
- **Health climbs with every boss** (2026-12-31, drafts): about 250, 290, 440, 645 and 770 for levels 1 to 5. Phones have less.
- **The first boss is gentler** (numbers are drafts): 28% slower (10% faster since 2026-12-31: too easy), and it doesn't rush at you for the first 7 seconds. It has 250 health, because at 100 and 160 it was still too quick to kill with lasers (playtest 2026-12-31), and its first barf always comes after 10 seconds. In math mode, its health and speed are cut by another 20%.
- **Once the boss is beaten, nothing can hurt you** until the next level (decided 2026-12-30). A golden shield around the ship shows it. *(Draft: flying into an alien or a leftover zombie destroys it.)*
- **The level isn't cleared** until the boss is dead and every alien from the islands is cleaned up. The barf zombies explode with the boss.
- Each boss has its **own look, attack pattern, barf style and phases**.

### Boss Order
New order decided 2026-12-31: it fits the story better, and each boss is a step harder than the last.

| Level | Boss | Then |
|---|---|---|
| 1 | The Original | |
| 2 | Zombipede | |
| 3 | Big Goo | |
| 4 | Zombie Mothership | |
| 5 | Taco | |
| 6+ | Repeats of 1–5 in **armored versions**: tougher, with one new attack each (armor doesn't need to be shot off first) | Later boss levels can have **multiple bosses at once** |

### Boss 1: The Original (nod to ZSS1)
- **Look:** very close to the ZSS1 boss, redrawn in the new sprite style.
- **Attack:** classic edge lasers with the charge-up (border lighten → particles → flash + thunder).
- **Barf:** a straight stream of zombies from its mouth. This is the "learning" boss.
- **Phase 2 (50% HP):** angry state (red face), faster lasers, summons more often.

### Boss 2: Zombipede (built 2026-12-25, whole design is a draft)
- **Look:** a giant zombie centipede with six eyes, a purple shell and 14 body pieces that follow its head.
- **Attack:** slithers in loops around you. Every 5 seconds or so it shakes, shows a dotted line where it's aiming, then **charges**. Body pieces spit goo balls that you can shoot.
- **Every body piece can be shot, and every piece kills you on touch.** It gets **shorter as it loses health**.
- **Barf:** zombies climb out all along its body.
- **Phase 2 (50% health):** gets mad: faster, and charges twice in a row.
- **Death:** bursts piece by piece from the tail up.

### Boss 3: Big Goo (built)
- **Look:** a huge wobbly green goo blob with zombie faces and bones floating inside, and **spinning hypno-spiral eyes** that look like they're hypnotizing you. Silly and gross.
- **Attack:** lobs goo blobs that splat into **sticky puddles that slow the ship** for a few seconds. A ring marks where each blob will land. *(Drafts:* a blob landing right on you destroys the ship (`gooSplatHurts`); puddles only slow you.*)*
- **Barf:** a goo geyser that sprays zombies in every direction.
- **Phase 2 (0% HP):** melts and **splits into 2 smaller Goos** with their own health bars. They're faster and barf smaller groups more often. **Stops at 2** (no further splitting). The boss dies for real when both are beaten.

### Boss 4: Zombie Mothership (built)
- **Look:** a rusted alien saucer covered in zombie flesh, with a glowing belly hatch, zombie arms hanging out of the windows, and a zombie pilot in a glass dome.
- **Attack:** a **tractor beam** that pulls the ship toward it, plus turret shots. *(Drafts:* it cruises along the top instead of chasing you. The beam's outline blinks for 0.9s first, then it follows you for 4.5s. You can fly out of it, or **break it with 18 laser hits**.*)*
- **Barf:** the belly hatch drops **pods** that crack open into zombies. **Shoot a pod before it lands** and the zombie never comes out. Rings mark the landing spots. *(Drafts:* 2.3s to land, +15 points for a shot pod, falling pods don't hurt you.*)*
- **Phase 2 (50% HP):** the armor plates blow off and expose a glowing core. Lasers do 1.5× damage *(draft)*, but it fires 2× as fast and the beam turns faster. The core sits in a metal socket with **wires running into it** and beats like a heart, faster as its health drops. The whole ship flashes **pink**, but only when it's hit (decided 2026-12-31).

**Made harder 2026-12-25** (it was easier than Big Goo) *(numbers are drafts)*:
- **Caught in the beam,** your ship throbs with a soft green glow (no outline, no circles), in time with a UFO hum that gets louder and whines higher the closer you're pulled in (decided 2026-12-31).
- The tractor beam now **follows you** instead of sweeping blindly. It pulls at 65% of your ship's own speed and slows your controls, so Speed power-ups don't cancel it. You can still fly out sideways.
- Breaking the beam takes **18 hits on the Mothership itself**, anywhere (was 12). The first time it catches you in a fight, a message says so, and the Mothership flashes **green** with every hit that counts (decided 2026-12-31). If you don't break it, the Mothership **dives at you** when the beam ends.
- Turrets fire **fans of 3** and keep firing during the beam. One more pod per drop, and pods fall faster.
- Health is 250% of a normal boss at that level.

### Boss 5: Taco (built 2026-12-30, being tested; numbers are drafts)
From the family:
- **Look:** a hard shell taco with a mean face. **Never barfs zombies**, only food.
- **Boss of levels 5 and 10**, and every 5 levels after that.
- **Five barfs:** meatball (breaks into little ones), cheese (melts into sticky puddles), lettuce (flutters down), tomato (drops on a marked spot and splats seeds), and a **bottle of hot sauce** that chases you. If it hits, your ship is on fire and you lose **2 lives** instead of 1. *(How each one moves is a draft.)*
- **Spinning attack:** the Taco Tornado, throwing food in spirals inside a rainbow swirl. **The islands stop the food**, so you can hide behind a chip (decided 2026-12-30). **The chips are solid for the Taco too** (2026-12-31): it can't fly through them during the tornado, so a chip really is a hiding place. It also flies slower and follows you less. *(Draft: how much.)*
- **Level 10, wrapped in foil:** fights like level 5 and cracks at 50% health. **At 25% it gets desperate** and pours out all of its ingredients, which act like zombies, without zombie faces. It **can't be hurt until every ingredient is gone** (changed 2026-12-30: it used to pour at the start, and that was too easy).
- **Beat it without losing a ship** to win the Taco power-up (§5).

Drafts from Claude:
- All food can be shot. The hot sauce bottle takes 6 hits, or gives up after 8 seconds.
- Hot sauce on your last life ends the game. Beating the boss while you're burning puts the fire out.
- **Half health:** the shell cracks, everything speeds up, and it barfs a mix of foods.
- **Level 10 ingredients** fly over your head and land all around you (rings mark the spots), in **three helpings**: 20 in all, 14 on phones. The next helping comes when 3 are left.
  - Lettuce dodges your shots. Cheese is slow and tough, and leaves a puddle. Tomatoes keep away and spit seeds, and burst into more. Meatballs shake, roll at you, bounce off the edges and split in two. The hot sauce bottle comes last, dashes at you and burns you.
  - Hypnotized ingredients count as beaten. Once it's alone, the shell chases you and throws splinters of itself.
- **Dimension:** blanket stripes in cool colors, with tortilla chips as the mirror islands.

### Boss update (built 2026-12-27, being tested; numbers are drafts)
- **The islands soak up boss shots** (decided 2026-12-30), so you can hide behind them. Bouncing is saved for a possible hardcore mode (§10).
- **Bosses look for a clear shot:** they slip around the islands to a spot where they can hit you, and every so often rush straight at you. If there's no clear shot for a moment, they fire anyway and the island stops it.
- **The Original, Big Goo and the empty Taco stay above you** (2026-12-31): they pick spots above or beside you, rush at you, then climb back up instead of sitting at the bottom, where you can't shoot them.
- **Faster:** The Original starts about 75% faster, and when it's near you it goes about 60% of your ship's speed (was about a quarter).
- **The Original's second phase (half health):** turns red for good, moves 25% faster, shoots and barfs 60% more often, and barfs 2 extra zombies.
- **From level 6, bosses wear armor** (your lasers do 10% less; it doesn't come off) **and get one new attack each**:
  - **The Original: shot ring.** Lines show where the shots will go, then 12 fly out in every direction. Two rings when it's mad.
  - **Big Goo: big jump.** Leaps into the air and lands where you were (a red ring marks it), splashing goo balls and leaving a puddle. Its two halves don't jump.
  - **Mothership: eyeballs.** The pilot's eyes swell up and pop out of its face, two at a time, twice. They're bloodshot, trail their nerves, keep staring at you and chase you for 6 seconds. You can shoot them.
  - **Zombipede: wormhole.** Dives into one hole, comes out of another one near you with its whole body following, and charges.
- **Boss health stops growing at level 7.** After that, bosses get 8% faster per level (up to 60%) and attack more often.

## 8. Music & Audio

- **Boss barf music:** a "bum, bum, bum" motif that drops **deeper with each summon**.
- **The boss music builds up subtly as the fight gets more hectic** (decided 2026-12-31): a crescendo toward the end, never high-pitched or crazy. The level music after it always plays at normal speed. *(Drafts:* more barfs, lost boss health, a crowd of zombies and being on your last life all push it up, to 12% faster and 1 semitone higher, with a soft ticking and a second heartbeat fading in.*)*
- Music: the game's own synth tunes, polished in code (echoing hall, slow build, no drums; the boss loud and growly). *(Being tested. Backup: Suno, see `design/sound-prompts.md`.)*

## 9. Leaderboard

- **Global and persistent:** scores from everyone who plays on the website, saved over time, with the top score shown.
- **Names up to 24 characters** (ZSS1 allowed 16). Long names shrink to fit on the list, then get cut off with "…".
- **The online version is not tunable.** The tuning panel and cheats exist only in the local dev build (`npm run dev`), so online scores are all played with the same settings.
- **Backend: Supabase** (`src/leaderboard.ts`, table and rules in `supabase/setup.sql`). The game can only read and add scores. Scores from the local test version are never sent.
- **Only runs that start at level 1 count** (decided 2026-12-25). The lists on your device follow the same rule.
- **One board for every platform for now** (decided 2026-12-27). Later maybe computer and iPad on one, phones on another. Each score records what it was played on (computer, iPhone, iPad, Android), so the board can be split later. Scores from v0.11 and earlier don't have it.
- **Versions:** every score shows the game version it was earned on, and every commit gets a new version (0.4, 0.5, ...). All versions share one board.
- **Seasons:** each score has a season number. Bump `SEASON` to start a fresh board when the game changes a lot; old scores stay in the database. **Season 2** starts with the level-1 rule and the new wave sizes.
- **No bad-word filter for now** (decided 2026-12-22).

## 10. Art Direction

- **Decided 2026-12-13, confirmed 2026-12-22 after playing v0.2: retro arcade style, drawn in code.** After trying ChatGPT renders, we prefer the prototype's own look: flat colors, bold shapes, chunky outlines. Realistic/detailed renders broke the arcade feel. Font: **Press Start 2P**. ChatGPT is still an option for specific pieces (e.g. backgrounds) if they match this style. (Replaces the earlier "2D sprites rendered from 3D models" plan.)
- **Normal waves:** the current scrolling starfield in regular space. Keep it.
- **Boss waves: the Boss Dimension.** The player is pulled out of space into **rainbow space** with **black islands floating** through it. Built in v0.2:
  - **Switch:** warp jump. Stars streak, the camera pushes in, white flash, then the new dimension. *(draft)*
  - **A different crazy background per boss type** (decided 2026-12-22): **rainbow** for The Original, **pink and purple lava lamp** for Big Goo (no green, so its puddles stand out), **warped hypno-checkerboard** for the Mothership, **fiery zigzags** for the Zombipede, **blanket stripes** for the Taco. They repeat every 5 levels, and all are darkened a little so the action stays readable. *(The looks for bosses 2 to 5 are drafts.)*
  - **Islands** (decided 2026-12-30): black floating rocks with shiny edges that **soak up every shot**, yours and the boss's. *(The first version reflected shots like a mirror, and bounced ones could destroy your ship. That was too hard in general, but it's kept in the code for a possible "ultra hardcore" mode: `islandShots: 'bounce'`.)*
  - **Aliens:** shooting an island makes an alien pop out of the **nearest hole** and come after you. *(Drafts: one hit kills it for 25 points, at most 4 at once, 3s per island.)* There are none in level 1, no new ones come once the boss is dead, and you have to beat the ones that are left to clear the level (decided 2026-12-30).
  - **Return:** after the boss is beaten and the aliens are cleaned up, a warp flash brings you back to normal space before the power-up choice. *(draft)*
  - Drop-ins: `background-boss.png` replaces all the backdrops, `boss-island.png` replaces the island shapes.

---

## 10b. Math Mode (built 2026-12-27, being tested)

- **Why:** students can play it in an after-school program that only allows games with math.
- **Turning it on:** a MATH MODE button on the **home screen**, with an on/off switch and the **grade: kindergarten to 4th**. The game remembers both.
- **When problems come up:** **after waves 2 and 4**, **after the boss to get your power-up**, and to **revive** when you're out of lives (every wave was too much, 2026-12-27). Not in the middle of a fight, and no boss shield.
- **Reviving:** solve 3 problems to come back with one life, once per level. It resets as soon as the next level starts. *(Draft numbers.)* END GAME skips it. It has its own red YOU DIED! screen, with a wrecked ship that lights up for each right answer.
- **Answering:** the game pauses and shows the problem with **four big answer buttons** (or keys 1 to 4), no timer. A wrong answer shows the right one, then asks a new problem. You have to get one right to go on.
- **10 wrong answers over the whole run and it's game over.** They're counted on screen.
- **Restarting:** a 3-2-1 countdown while **the ship flashes brighter**, so it's easy to find. Used after a normal pause too, in every mode. After losing a life, big rings close in on the ship where it comes back, without stopping the game.
- **Grades:** K = adding and subtracting to 10, with zombies to count. 1st = to 20. 2nd = to 100. 3rd = times tables and division. 4th = 2-digit × 1-digit, and division with remainders. Problems get a little harder until level 5, always within the grade. *(Draft)*
- **Bonus ammo:** a fifth card after each boss, +100 ammo. *(Draft number.)*
- **For teachers:** the end screen shows how many problems were solved and how many were wrong.
- **Computers and iPads only**, not phones.
- **Its own link:** `buysacoke.com/zombie-space-shooter-2/mm` opens the same game with math mode switched on; you can still switch it off.
- **Its own leaderboard:** one board for every grade, with the grade on each row. Names can be anything.

## 10d. Controls (being tested since 2026-12-29)

From watching a new player: the keyboard was hard to be precise with, and a single tap often overshot.

- **Keyboard, soft start:** a direction starts at 30% of the ship's speed and reaches full speed in a quarter second. A quick tap moves the ship about 32 (the ship is 44 wide). **Letting go stops it right away**: gliding would overshoot more.
- **Faster ship** (decided 2026-12-30, after two rounds of "too slow"): it starts at 720 (was 600, and 520 before that). Speed power-ups add 10% each instead of 15%, so the top speed is still about 1150.
- **Speed power-ups raise only the top speed**, so taps stay just as precise with all six. Holding a key gets you to top speed in 0.4 seconds.
- **Hammer and Hypno keys** (being tried since 2026-12-30): **F** is the hammer, **G** is the Hypno Ring, right above the space bar. J and K do the same for people who fly with WASD. The key is shown under each power-up. H and R are gone.
- **Mouse control** was tried and removed (2026-12-30). The keyboard is better.
- Next idea if aiming is still frustrating: more forgiving shots, where a near miss counts.

## 10c. The Three Modes (first version 2026-12-31)

Three big cards side by side on the main menu, with high scores and math mode below (decided 2026-12-31).

- **Campaign:** the main game, level by level. The only mode with unlocks, a leaderboard and, for now, math problems.
- **Boss mode:** fight any boss you've reached in Campaign, armed as you would be at that level. "Reached" means you got to its fight, even if it beat you *(draft)*. Nothing is saved.
- **Infinite mode:** waves that never stop. It's what we called Training.

Still to come: three lives and a personal best in Infinite mode *(draft)*, and math problems in Boss and Infinite mode *(draft)*.

### Infinite mode

It started as practice for getting a feel for the ship and the zombies.

- **Unlimited lives.** You still blow up, but you're back in 1 second and **keep your power-ups** (decided 2026-12-28).
- **Waves never stop.** The next one comes when 3 zombies are left, with no breaks. No bosses, math problems, power-up cards, scores or level unlocks.
- **It builds up:** a step harder every 3 waves (a step is about as hard as a level). The first waves are small and slow. **Dying makes it a step easier** (decided 2026-12-28).
- **Asteroid fields:** about 1 wave in 10, once you're past the first few waves.
- **Mixes:** every third wave jumps around: a Zombie Rush, a wave of one or two special types, or a small taste of a much later level.
- **All 10 special types** show up in the first 16 waves, each with its tip the first time.
- **Power-ups** drop as often as in a real run, and one floats by about every 20 seconds. More than that gave you full Multi-shot in about 3 minutes, which isn't practice. Ammo is topped up to 80 each wave.
- **Stats:** kills, accuracy and deaths while playing (phones: kills and accuracy). Pausing or finishing shows time, wave, zombies, accuracy, deaths, longest life, best combo, score, and **which zombies got you most**. Nothing is saved.
- **For tuning:** the panel has an Infinite mode folder, and "Infinite mode: jump to harder waves" under Testing.

*(All numbers are drafts.)*

## 11. Tech & Art Pipeline

- **Engine:** Phaser 4 + TypeScript + Vite, runs in the browser (MacBook + iPad + phones).
- **Art:** drawn in code (`src/assets.ts`, `src/game/dimension.ts`), in the retro arcade style (§10). The earlier ChatGPT → Meshy/Tripo → Blender plan is dropped.
- **Sound:** Suno (music), ElevenLabs (effects), or free jsfxr/Pixabay. Prompts: `design/sound-prompts.md`.
- **Drop-in assets:** any file in `assets/sprites/` or `assets/audio/` with the right name replaces the placeholder (see `assets/README.md`).
- **Tuning panel** (` key or gear button, **local dev build only**): every gameplay number is live-adjustable; "Copy settings" exports changes. Saved tweaks are only the values that differ from the defaults, and they're dropped whenever the defaults are re-tuned in code.

## 12. Prototype v0.1 Scope

In: Levels 1, 2, 3... (The Original, the Zombipede, Big Goo, the Zombie Mothership and the Taco take turns, getting tougher), regular + armored zombies, barf summon with deepening "bum bum bum", ammo + recharge, lives (max 5), Speed / Multi-shot / Hammer power-ups, power-up choice after each boss, level select with unlocking, local high scores, keyboard + touch.
Out (for now): The Original's phase 2, armored boss repeats, nuke, global leaderboard.

## Open Questions

### Taco boss
- [ ] Too easy, too hard? Is winning the power-up (no ships lost) possible for everyone in the family?
- [x] ~~Level 10: when does it pour out?~~ At 25% health, in desperation.
- [ ] Level 10: are the three helpings hard enough now, or too much?
- [ ] Level 10: do we like how the empty shell fights?

### Difficulty for kids
- [x] ~~Shots bouncing off the mountains~~ Too hard. The mountains soak up shots (2026-12-30).
- [ ] An "ultra hardcore" mode with bouncing shots? It would need its own leaderboard.

### Controls
- [ ] Soft start: right amount? (`keyStart`, `keyRampSeconds`)
- [x] ~~Mouse mode: keep it?~~ No, remove it (2026-12-30, see `design/PLAN.md`).

### Infinite and Boss mode
- [x] ~~Put Training online too?~~ Yes, as Infinite mode (2026-12-31).
- [ ] Infinite mode: unlimited lives as now, or three lives and a best score?
- [ ] Math problems in Boss and Infinite mode: how often?
- [ ] Does it get harder too quickly or too slowly? (`trainWavesPerStep`)

### Math mode
- [ ] Are the problems right for each grade? Too easy, too hard?
- [ ] Three problems to revive, once per level: right amount?
- [ ] +100 ammo: worth picking over the other cards?

### From prototype v0.7
- [x] ~~Homing missiles: right multi-shot level?~~ Yes, level 3.
- [ ] **Zombipede:** keep the design? Too hard, too easy? (still to be decided, 2026-12-27)
- [ ] **Mothership:** hard enough now, or too much?
- [ ] **Special zombies:** any that feel unfair or boring?

### From prototype v0.1
- [x] ~~Hammer vs boss~~ 25% of the level 1 boss, 4 points less per level after that, down to 10% (2026-12-30).
- [x] ~~Ammo burn rate~~ Tuned: 250 start, +120 per wave, +20 every 1.5s below 5 (raised 2026-12-30 with the tougher zombies, draft).
- [x] ~~Respawning zombies~~ Off (kept in code as a toggle).

### From prototype v0.2
- [x] ~~Boss dimension per boss~~ A different background for each boss type (§10).
- [x] ~~Floating islands in gameplay~~ Mirror islands with aliens, being tested (§10).
- [ ] **Cheeseburger:** right rarity? (Not on the after-boss choice screen: decided.)

### From prototype v0.3
- [x] ~~Do bounced shots hurt?~~ Yes, but only in a possible hardcore mode.
- [x] ~~Mirror islands: should the boss's shots bounce too?~~ Only in a possible hardcore mode.
- [ ] **Aliens:** chase you (now), shoot at you, or steal something? *(They do have to be beaten to clear the level, decided 2026-12-30.)*

### Round 2 (gameplay leftovers)
- [x] ~~Ammo recharge~~ Below 5.
- [x] ~~Power-ups on death: is 20 seconds enough?~~ Yes.
- [ ] Extra zombie types (fast runner, spitter, splitter, exploder)?
- [x] **Combo scoring:** built 2026-12-28. Quick kills in a row multiply zombie points: ×2 from the 5th kill, ×3 from the 10th, over after 2 seconds without a kill or when you die *(numbers are drafts, tuning panel → Combos)*. Made smaller 2026-12-30 *(draft)*: the score itself lights up and jumps, with a small ×2 or ×3 beside it and a thin line for the time left. A small ×2! or ×3! pops up where you made the kill. Boss points aren't multiplied.
- [x] ~~Combos make scores higher: fresh leaderboard?~~ Yes, **clear the leaderboards when this is published** (bump `SEASON`). That's several versions away (2026-12-28).
- [x] ~~Difficulty ramp between levels~~ Wave sizes level off, squads and a rush limit (§6).
- [x] ~~Cap boss health around level 7?~~ Yes (§7).
- [ ] Respawn rules and immunity (ZSS1 had 3s flashing immunity)?

### Round 3 (look & sound)
- [ ] **Unlockable ships:** yes, wanted (2026-12-27). Unlocked by accomplishing things over time. What things, and do ships play differently or only look different?
- [x] ~~Backgrounds~~ Normal waves: current starfield. Boss waves: the Boss Dimension (§10).
- [x] ~~Blender setup~~ Not needed: we're keeping the code-drawn retro look.
- [ ] Music generator tool (Suno / Udio / ElevenLabs) and track list
- [ ] Sound effects source

### Round 4 (leaderboard & platform)
- [x] ~~Name entry~~ Free text, no filter for now.
- [x] ~~Leaderboard: overall only, or per level too?~~ World board for runs from level 1; practice bests per level on your device.
- [x] ~~Platforms~~ MacBook keyboard, iPad touch, and phones (iPhone first).
- [ ] Phone version (**draft**, try it on a real iPhone): played sideways, filling the whole screen (you can turn the phone upright to type your name and see the high scores), with everything about a third bigger than a plain shrunk-down Mac screen. To make up for the smaller field, phones get fewer zombies on screen at once (same total per wave), slower enemies, and bosses with less health. A test robot dies about as often on both, so phone scores go on the same world board (confirmed for now, 2026-12-27).
- [x] ~~Hosting~~ GitHub Pages at buysacoke.com/zombie-space-shooter-2 (`npm run deploy`).
- [x] ~~Tech~~ Phaser 4.
