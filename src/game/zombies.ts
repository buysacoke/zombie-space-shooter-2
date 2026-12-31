import { T } from '../config';

// ── Zombie types ──────────────────────────────────────────────────────────────
// What each type is called, looks like and is worth, and which ones show up in a wave.
// How they behave is in GameScene (moveSpecial, killZombie); their numbers are in config.ts.

export type Special =
  | 'runner' | 'dodger' | 'lunger' | 'thief' | 'spitter'
  | 'robot' | 'splitter' | 'exploder' | 'screamer' | 'shield';
/** The armored Taco's ingredients. They act like zombies, but they're just food: no faces. */
export type Ingredient = 'meatball' | 'meatlet' | 'cheese' | 'lettuce' | 'tomato' | 'sauce';
export type ZKind = 'regular' | 'armored' | 'alien' | 'mini' | Special | Ingredient;

interface ZombieType {
  sprite: string;
  r: number;       // size (hit circle)
  points: number;
}

export const ZOMBIES: Record<ZKind, ZombieType> = {
  regular: { sprite: 'zombie', r: 22, points: 10 },
  armored: { sprite: 'zombie-armored', r: 22, points: 30 },
  alien: { sprite: 'alien', r: 22, points: 25 },
  mini: { sprite: 'zombie-mini', r: 15, points: 10 },
  runner: { sprite: 'zombie-runner', r: 20, points: 15 },
  dodger: { sprite: 'zombie-dodger', r: 22, points: 20 },
  lunger: { sprite: 'zombie-lunger', r: 23, points: 25 },
  thief: { sprite: 'zombie-thief', r: 21, points: 20 },
  spitter: { sprite: 'zombie-spitter', r: 23, points: 25 },
  robot: { sprite: 'zombie-robot', r: 31, points: 60 },
  splitter: { sprite: 'zombie-splitter', r: 28, points: 20 },
  exploder: { sprite: 'zombie-exploder', r: 22, points: 20 },
  screamer: { sprite: 'zombie-screamer', r: 23, points: 30 },
  shield: { sprite: 'zombie-shield', r: 23, points: 40 },
  meatball: { sprite: 'food-meatball', r: 31, points: 40 },
  meatlet: { sprite: 'food-meatball', r: 17, points: 15 },
  cheese: { sprite: 'food-cheese', r: 25, points: 25 },
  lettuce: { sprite: 'food-lettuce', r: 24, points: 20 },
  tomato: { sprite: 'food-tomato', r: 25, points: 30 },
  sauce: { sprite: 'food-sauce', r: 29, points: 100 },
};

const INGREDIENTS: Ingredient[] = ['meatball', 'meatlet', 'cheese', 'lettuce', 'tomato', 'sauce'];
export const isIngredient = (kind: ZKind) => (INGREDIENTS as ZKind[]).includes(kind);

export interface SpecialType {
  kind: Special;
  level: number;  // first level it appears in
  max: number;    // most in one wave
  name: string;
  hint: string;
}

export const SPECIALS: SpecialType[] = [
  { kind: 'runner', level: 1, max: 12, name: 'RUNNER', hint: 'Fast! Shoot it early' },
  { kind: 'dodger', level: 2, max: 12, name: 'DODGER', hint: 'Shoot again right after it jumps' },
  { kind: 'lunger', level: 3, max: 12, name: 'LUNGER', hint: 'When it shakes, get out of the way' },
  { kind: 'thief', level: 3, max: 2, name: 'THIEF', hint: 'Shoot it before it steals a power-up' },
  { kind: 'spitter', level: 4, max: 2, name: 'SPITTER', hint: 'Shoot its goo, then hunt it down' },
  { kind: 'robot', level: 5, max: 2, name: 'ROBOT SUIT', hint: 'Tough! Someone is inside' },
  { kind: 'splitter', level: 6, max: 8, name: 'SPLITTER', hint: 'Pop it while it\'s far away' },
  { kind: 'exploder', level: 7, max: 6, name: 'EXPLODER', hint: 'Shoot it in a crowd, not up close' },
  { kind: 'screamer', level: 8, max: 2, name: 'SCREAMER', hint: 'Its scream makes all zombies fast and angry' },
  { kind: 'shield', level: 9, max: 2, name: 'SHIELD ZOMBIE', hint: 'Break its door or get around it' },
];

/**
 * How many laser hits it takes. The ship fires two lasers side by side, so a well-aimed shot counts as 2:
 * a regular zombie takes 2 good shots, or 3 when you only clip it. In boss fights they're softer (`boss`).
 */
export function hitsFor(kind: ZKind, boss = false): number {
  switch (kind) {
    case 'regular': return boss ? 1 : T.regularHits;
    case 'armored': return boss ? 3 : T.armoredHits;
    case 'robot': return T.robotHits;
    case 'shield': return T.shieldHits;
    case 'lunger': case 'splitter': case 'spitter': case 'screamer': return T.toughHits;
    case 'runner': return T.runnerHits;
    case 'dodger': case 'thief': case 'exploder': return T.quickHits;
    case 'mini': return 2;
    case 'meatball': case 'sauce': return 5;
    case 'cheese': case 'tomato': return 3;
    default: return 1;
  }
}

/** The type that makes its first appearance in this wave, if any. A level's first one comes in wave 2, a second in wave 4. */
export function introducedIn(level: number, wave: number): SpecialType | undefined {
  const fresh = SPECIALS.filter((s) => s.level === level);
  return wave === 2 ? fresh[0] : wave === 4 ? fresh[1] : undefined;
}

/** Fills a wave: mostly regular and armored zombies, plus a few special types. */
export function buildWave(level: number, wave: number, count: number, armoredChance: number): ZKind[] {
  const plain = (): ZKind => (Math.random() < armoredChance ? 'armored' : 'regular');
  const intro = introducedIn(level, wave);
  if (intro) {
    // A new type arrives as a small group of its own, right at the start
    const n = Math.min(intro.max, T.specialIntroCount, count);
    return Array.from({ length: count }, (_, i) => (i < n ? intro.kind : plain()));
  }

  const known = SPECIALS.filter((s) => s.level < level || [1, 2, 3, 4].some((w) => w < wave && introducedIn(level, w) === s));
  // Pick a few types at random, leaning toward the newest ones
  const types = known
    .map((s, i) => ({ s, order: Math.random() * (i + 2) }))
    .sort((a, b) => b.order - a.order)
    .slice(0, T.specialTypesMax)
    .map(({ s }) => s);
  const share = Math.min(T.specialShareMax, T.specialShareBase + T.specialSharePerLevel * (level - 1));
  const left = new Map(types.map((s) => [s, s.max]));
  const out: ZKind[] = [];
  for (let i = 0, n = Math.round(count * share); i < n; i++) {
    const open = types.filter((s) => left.get(s)! > 0);
    if (!open.length) break;
    const s = open[i % open.length];
    left.set(s, left.get(s)! - 1);
    out.push(s.kind);
  }
  while (out.length < count) out.push(plain());
  // Shuffle
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
