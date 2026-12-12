# Zombie Space Shooter 2 — Game Design Document

Status: **Prototype v0.1 playable** (Levels 1–2+, The Original boss, placeholder art). Last updated 2026-12-12.

Sequel to Zombie Space Shooter 1 (`~/GitRepos/zombie-space-shooter`, by Louis). It's a fresh take: we keep what worked (the boss) and redo what didn't (zombie looks, spawning, depth).

---

## 1. Core Loop

- Top-down shooter. Fly your ship and shoot lasers at zombies.
- Zombies come in **only from the top or bottom** of the screen, never from the sides.
- **Level = 5 waves + 1 boss wave (wave 6).** Beating a boss = one level complete. You must also kill **all of its barf zombies** to clear the level.
- **After every boss you choose a power-up** (Speed, Multi-shot or Hammer in the prototype).

## 2. Levels & Progression

- Beat a level to unlock the next one.
- **Level select:** replay any level you've unlocked. You can go back to earlier levels or replay the one you just beat.
- Level select is on the menu / leaderboard screen.

## 3. Lives

- Start with **3 lives**.
- Beat a boss: **+1 life**, capped at **4** (1→2, 2→3, 3→4, 4 stays 4).
- The extra-life power-up also gives +1 (cap: 4 — *to confirm*).

## 4. Ammo

- Start with **50 shots**. Resets every new game.
- **+15 ammo** at the start of each wave.
- **Recharge:** when you're out or low, you get **+10 ammo every 5 seconds**. *(Open: only at 0, below 10, or always?)*

## 5. Power-ups

| Power-up | Effect | Notes |
|---|---|---|
| Speed | Ship moves faster | |
| Extra Life | +1 life | |
| Multi-shot | Fires several lasers at once | |
| **Hammer** | Smashes **10 random zombies** on screen (all of them if fewer than 10). **A boss counts as one target** and gets smashed too | One-time use, stored; press H / tap the hammer button |
| **Nuke** | Kills everything on screen in one shot, **bosses included** | Max **one per 5 boss waves** |

- **Sources:** dropped by killed zombies, floating across the screen, sometimes **barfed out by a boss**, and **your pick after each boss**.
- **Power-ups carry over** between waves and levels. *(Open: lost on death? stackable?)*

## 6. Zombies

| Type | Hits to kill | Notes |
|---|---|---|
| Regular | 1 | Must look much cooler than in ZSS1 |
| Armored | 3–4 | Wearing armor plates |
| Robot-suit | 3–4 | Same stats as Armored, different look: a zombie inside a robot suit |

*(Open: extra types to consider: fast runner, spitter, splitter, exploder.)*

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
| 4+ | Repeats of 1–3 in **armored versions**: tougher, with new attacks (armor doesn't need to be shot off first) | Later boss levels can have **multiple bosses at once** |

### Boss 1: The Original (nod to ZSS1)
- **Look:** very close to the ZSS1 boss, redrawn in the new sprite style.
- **Attack:** classic edge lasers with the charge-up (border lighten → particles → flash + thunder).
- **Barf:** a straight stream of zombies from its mouth. This is the "learning" boss.
- **Phase 2 (50% HP):** angry state (red face), faster lasers, summons more often.

### Boss 2: Big Goo
- **Look:** a huge wobbly green goo blob with zombie faces and bones floating inside. Silly and gross.
- **Attack:** lobs goo blobs that splat into **sticky puddles that slow the ship** for a few seconds.
- **Barf:** a goo geyser that sprays zombies in a wide arc.
- **Phase 2 (0% HP):** melts and **splits into 2 smaller Goos** with their own health bars. They're faster and barf smaller groups more often. **Stops at 2** (no further splitting). The boss dies for real when both are beaten.

### Boss 3: Zombie Mothership
- **Look:** a rusted alien saucer covered in zombie flesh, with a glowing belly hatch and zombie arms hanging out of the windows.
- **Attack:** a sweeping **tractor beam** that pulls the ship toward it, plus turret shots.
- **Barf:** the belly hatch drops **pods** that crack open into zombies. **Shoot a pod before it lands** and the zombie never comes out.
- **Phase 2:** the armor plates blow off and expose a glowing core. The boss is more vulnerable but fires 2× as fast.

## 8. Music & Audio

- **Boss barf music:** a "bum, bum, bum" motif that drops **deeper with each summon**.
- Better music from an AI music generator. *(Tool TBD in round 3.)*

## 9. Leaderboard

- **Global and persistent:** scores from everyone who plays on the website, saved over time, with the top score shown.
- Likely backend: Supabase (it was already planned for ZSS1). *(Details in round 4.)*

## 10. Art Direction

- **2D sprites rendered from 3D models.** Characters are designed in Blender and/or as ChatGPT concepts, then rendered to detailed 2D sprites. Looks great and stays fast on iPad.

---

## 11. Tech & Art Pipeline

- **Engine:** Phaser 4 + TypeScript + Vite, runs in the browser (MacBook + iPad).
- **Art:** ChatGPT concept → (later) Meshy/Tripo image-to-3D → Blender script renders sprites → `assets/sprites/`. Prototype uses ChatGPT images directly. Prompts: `design/chatgpt-prompts.md`.
- **Sound:** Suno (music), ElevenLabs (effects), or free jsfxr/Pixabay. Prompts: `design/sound-prompts.md`.
- **Drop-in assets:** any file in `assets/sprites/` or `assets/audio/` with the right name replaces the placeholder (see `assets/README.md`).
- **Tuning panel** (` key or gear button): every gameplay number is live-adjustable; "Copy settings" exports changes.

## 12. Prototype v0.1 Scope

In: Levels 1, 2, 3... (all use The Original, getting tougher), regular + armored zombies, barf summon with deepening "bum bum bum", ammo + recharge, lives (max 4), Speed / Multi-shot / Hammer power-ups, power-up choice after each boss, level select with unlocking, local high scores, keyboard + touch.
Out (for now): Big Goo, Mothership, boss phases, robot-suit zombie, nuke, extra-life power-up, global leaderboard.

## Open Questions

### From prototype v0.1
- [ ] **Hammer vs boss:** the prototype removes 25% of the boss's health per hammer (tunable). Should it instantly kill the boss instead? (The nuke is meant to be the boss one-shot.)
- [ ] **Ammo burn rate:** holding fire uses ~6–7 shots/second, so 50 ammo lasts ~7 seconds. Slower fire rate, more ammo, or one ammo per tap?
- [ ] **Respawning zombies (ZSS1 rule):** killed zombies come back after 10s until the whole wave is dead at once. Keep it? It makes limited ammo harder, and hammered zombies come back too.

### Round 2 (gameplay leftovers)
- [ ] Ammo recharge: only at 0, below 10, or always?
- [ ] Power-ups: lost on death, kept all game, or timed? Do they stack?
- [ ] Extra zombie types (fast runner, spitter, splitter, exploder)?
- [ ] Scoring: points per kill type? Boss bonus? Combo multiplier?
- [ ] Difficulty ramp between levels (zombie count, speed, armored mix)?
- [ ] Respawn rules and immunity (ZSS1 had 3s flashing immunity)?

### Round 3 (look & sound)
- [ ] Ship design: one ship, or unlockable ships?
- [ ] Backgrounds: a different space scene per level?
- [ ] Blender setup (not currently installed on this Mac)
- [ ] Music generator tool (Suno / Udio / ElevenLabs) and track list
- [ ] Sound effects source

### Round 4 (leaderboard & platform)
- [ ] Name entry: free text with a bad-word filter, or pick-from-list names?
- [ ] Leaderboard: overall only, or per level too?
- [ ] Platforms: MacBook keyboard + iPad touch (like ZSS1)? Phones?
- [ ] Hosting: GitHub Pages like ZSS1?
- [ ] Tech: stay single-file canvas, or move to a framework (Phaser)?
