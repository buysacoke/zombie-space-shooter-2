// Which power-up shows up next. Each kind has a target that grows with how far you are (T.…PerLevel),
// so it doesn't matter how many zombies there are or how long a wave takes.

import { T } from '../config';

export type Supplied = 'speed' | 'multishot' | 'hammer' | 'hypno' | 'cheeseburger' | 'life';
type Counts = Record<Supplied, number>;

const rate = (): Counts => ({
  multishot: T.multiPerLevel, speed: T.speedPerLevel, hammer: T.hammersPerLevel,
  hypno: T.hypnosPerLevel, cheeseburger: T.burgersPerLevel, life: T.livesPerLevel,
});
const KINDS = Object.keys(rate()) as Supplied[];
const COMMON: Supplied[] = ['multishot', 'speed', 'hammer']; // the rare ones never come early
const roll = () => Math.random() * T.supplyLuck;

export class Supply {
  private given: Counts;
  private luck: Counts; // makes each one come a bit earlier or later than planned, so it's not the same every game

  /** `levelsDone`: a practice run that starts later doesn't get everything at once. */
  constructor(levelsDone: number) {
    const r = rate();
    this.given = Object.fromEntries(KINDS.map((k) => [k, Math.floor(r[k] * levelsDone)])) as Counts;
    this.luck = Object.fromEntries(KINDS.map((k) => [k, roll()])) as Counts;
  }

  /**
   * The power-up that's most overdue, or null if you're on schedule. With `early` you may get the next one ahead of time
   * (up to that many too soon); it counts, so the ones after it come later.
   * `progress` is in levels: 1.5 is halfway through level 2. `held` is what you found and still have, for the two you keep:
   * lose them, and they become overdue again. `full`: no use for any more of these.
   */
  next(progress: number, held: { speed: number; multishot: number }, full: Partial<Record<Supplied, boolean>>, early = 0): Supplied | null {
    const r = rate();
    let best: Supplied | null = null, most = -Infinity;
    for (const k of KINDS) {
      const have = k === 'speed' || k === 'multishot' ? held[k] : this.given[k];
      const due = r[k] * progress + this.luck[k] - have - 1;
      if (full[k]) {
        if (due >= 0) this.given[k]++; // that one passes you by
      } else if (due >= (COMMON.includes(k) ? -early : 0) && due > most) [best, most] = [k, due];
    }
    if (best) {
      this.given[best]++;
      this.luck[best] = roll();
      if (best === 'cheeseburger') { // has these inside
        this.given.hammer++;
        this.given.hypno++;
      }
    }
    return best;
  }
}
