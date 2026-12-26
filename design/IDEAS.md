# Ideas Parking Lot

Ideas we want in the game that **aren't in the GDD yet**. This file is kept separate so the GDD can be drafted without interruptions.

When an idea gets merged into `GDD.md`, move it to the "Merged" section at the bottom and note which GDD section it went into.

---

## New Zombie Types (proposed list)
*Drafted 2026-12-25 for critique. Nothing here is decided or built. Relates to GDD §6 Zombies.*

| # | Type | From level | Hits | What it does | How you beat it |
|---|---|---|---|---|---|
| 1 | **Runner** | 1 | 1 | Skinny, sprints straight at you, usually in pairs | Shoot early, before it's close |
| 2 | **Dodger** | 2 | 1 | Jumps sideways when a laser is coming, then needs a moment to recover | Shoot again right after it jumps, or use multi-shot |
| 3 | **Lunger** | 3 | 2 | Stops, shakes, then dashes in a straight line and gets tired | Step aside, then shoot it while it rests |
| 4 | **Thief** | 3 | 1 | Ignores you, grabs a floating power-up and runs for the edge | Shoot it before it escapes and the power-up drops |
| 5 | **Spitter** | 4 | 2 | Keeps its distance and spits slow goo balls | Hunt it down first, or shoot the goo out of the air |
| 6 | **Robot suit** | 5 | 8 | Big and slow. When the suit breaks, a regular zombie climbs out | Keep moving and keep shooting |
| 7 | **Splitter** | 6 | 2 | Fat zombie that bursts into two small, fast ones | Pop it while it's far away |
| 8 | **Exploder** | 7 | 1 | Ticks and glows. Shooting it sets off a blast that kills zombies and you | Shoot it inside a crowd, from a distance |
| 9 | **Screamer** | 8 | 2 | Its scream makes every zombie attack at once for 3 seconds | Take it out first |
| 10 | **Shield zombie** | 9 | 3 | Carries a door that blocks lasers from the front, but turns slowly | Fly around it, or use the hammer or Hypno Ring |

**Rules for mixing them**
- Each new type first shows up in a small group, with its name on the banner.
- At most 3 special types in one wave, and at most 40% of the wave.
- Robot suits, spitters and screamers: at most 2 at once.

**Suggested build order:** Runner, Dodger and Lunger first. Then Spitter, Robot suit and Exploder. The rest after playtesting.

---

## Merged into GDD
- **Hypno Ring** → GDD §5 Power-ups (built 2026-12-25).
- **Backgrounds: Space vs. Boss Dimension** → GDD §10 Art Direction (built in v0.2; open threads answered as drafts, and the rest moved to Open Questions).
- **Longer Player Names** → GDD §9 Leaderboard (max 24 characters; long names shrink, then "…").
- **Zombies Spawn All at Once** → GDD §1 Core Loop (all at once + 220px safe zone around the ship).
- **No Timed Zombie Respawns** → GDD §1 Core Loop (off by default, still a toggle).
