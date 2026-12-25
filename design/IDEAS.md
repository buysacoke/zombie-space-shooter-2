# Ideas Parking Lot

Ideas we want in the game that **aren't in the GDD yet**. This file is kept separate so the GDD can be drafted without interruptions.

When an idea gets merged into `GDD.md`, move it to the "Merged" section at the bottom and note which GDD section it went into.

---

## Hypno Ring (power-up)
*Added 2026-12-24. Queued, not built. Relates to GDD §5 Power-ups. The reverse of Big Goo's hypno eyes: this time you do the hypnotizing.*

- Creates an **aura ring around the ship for 5 seconds**.
- Any zombie that goes inside the ring is **hypnotized and joins your side** for a very short time.
- A hypnotized zombie **crashes into another zombie and both explode**.
- **Armored zombies don't explode from one crash.** It only counts as their first hit.
- **Bosses can't be hypnotized.**

**Open threads (not decided yet):**
- Does it start right away when picked up, or is it stored and used with a button like the hammer?
- If a hypnotized zombie can't find a target before time runs out, does it turn back or pop?
- Can hypnotized zombies crash into a boss and hurt it?
- When an armored zombie is the hypnotized one, does it survive the crash and keep going?
- Can hypnotized zombies still hurt you?
- Does it work on aliens?
- How do you get it: normal drops, rare, the after-boss choice, part of the Cheeseburger?

---

## Merged into GDD
- **Backgrounds: Space vs. Boss Dimension** → GDD §10 Art Direction (built in v0.2; open threads answered as drafts, and the rest moved to Open Questions).
- **Longer Player Names** → GDD §9 Leaderboard (max 24 characters; long names shrink, then "…").
- **Zombies Spawn All at Once** → GDD §1 Core Loop (all at once + 220px safe zone around the ship).
- **No Timed Zombie Respawns** → GDD §1 Core Loop (off by default, still a toggle).
