import type Phaser from 'phaser';
import { T } from '../config';
import type { Ingredient } from './zombies';

// ── The Taco ──────────────────────────────────────────────────────────────────
// Its food, and the order it does things in. The fight itself is in GameScene.

export type FoodKind = 'meatball' | 'cheese' | 'lettuce' | 'tomato' | 'sauce' | 'seed' | 'chip';

/** Extra facts about a shot that is food. */
export interface Food {
  kind: FoodKind;
  r: number;
  hp: number;
  age: number;
  spin: number;      // how fast it turns
  flutter: number;   // lettuce: where in its swing it starts
  covered?: boolean; // the islands stop it (tornado food), so you can hide
  until: number;     // meatball: when it breaks up; cheese: when it melts; hot sauce: when it gives up
}

/** What it can barf. 'mix' only once the shell has cracked, 'chip' only when it's empty. */
export type Barf = 'meatball' | 'cheese' | 'lettuce' | 'tomato' | 'sauce' | 'mix' | 'chip';

export interface TacoState {
  foil: boolean;     // the repeat: pours out its ingredients when it gets desperate
  empty: boolean;
  guarded: boolean;  // can't be hurt while any ingredients are left
  step: 'rest' | 'windup' | 'barf' | 'pour' | 'spinWarn' | 'spin';
  timer: number;     // seconds left in this step
  barf: Barf;
  volley: number;    // how many volleys of this barf it has done
  bag: Barf[];       // the next ones, shuffled, so you see every food before one repeats
  spinIn: number;    // seconds until the next tornado
  spins: number;
  fling: number;
  turn: number;
  batch: Ingredient[];      // still falling out in this helping
  helpings: Ingredient[][]; // still inside, one helping at a time
  poured: number;    // how many of this helping are out
  tilt: number;      // how it was turned when it started pouring
  mouth: number;     // seconds its mouth stays open
  ghosts: Phaser.GameObjects.Image[]; // motion blur while it spins
  snack: Phaser.GameObjects.Image | null; // shows which food is coming
}

export function newTaco(foil: boolean): TacoState {
  return {
    foil, empty: false, guarded: false, step: 'rest', timer: 1,
    barf: 'meatball', volley: 0, bag: [], spinIn: T.tacoSpinEvery * 0.8, spins: 0, fling: 0, turn: 0, batch: [], helpings: foil ? helpings() : [], poured: 0, tilt: 0, mouth: 0, ghosts: [], snack: null,
  };
}

/** How many volleys each barf has, and the seconds between them. */
export function volleys(barf: Barf, mad: boolean): [number, number] {
  switch (barf) {
    case 'meatball': return [mad ? 4 : 3, 0.5];
    case 'cheese': return [2, 0.8];
    case 'lettuce': return [mad ? 4 : 3, 0.6];
    case 'tomato': return [mad ? 6 : 4, 0.45];
    case 'mix': return [3, 0.7];
    case 'chip': return [mad ? 3 : 2, 0.55];
    default: return [1, 0];
  }
}

export function nextBarf(k: TacoState, mad: boolean): Barf {
  if (k.empty || k.guarded) return 'chip';
  if (!k.bag.length) {
    k.bag = ['meatball', 'cheese', 'lettuce', 'tomato', 'sauce', ...(mad ? ['mix', 'mix'] as Barf[] : [])];
    for (let i = k.bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [k.bag[i], k.bag[j]] = [k.bag[j], k.bag[i]];
    }
  }
  return k.bag.pop()!;
}

/** Everything inside the armored Taco. Each helping plays differently, and the hot sauce comes last. */
function helpings(): Ingredient[][] {
  const n = Math.max(3, Math.round(T.tacoIngredients));
  const a = Math.round(n * 0.38), b = Math.round(n * 0.31);
  const fill = (count: number, menu: Ingredient[]) => Array.from({ length: count }, (_, i) => menu[i % menu.length]);
  return [
    fill(a, ['lettuce', 'cheese', 'lettuce']),
    fill(b, ['tomato', 'lettuce', 'tomato', 'cheese']),
    [...fill(n - a - b - 1, ['meatball', 'tomato', 'meatball', 'cheese']), 'sauce'],
  ];
}

export const CRUMBS: Record<string, number[]> = {
  meatball: [0x7a3f1f, 0x9c5a30, 0xd08a55], meatlet: [0x7a3f1f, 0x9c5a30], cheese: [0xffb01f, 0xffd95a], lettuce: [0x3f9a2a, 0x7fd63f, 0xd8ff9a],
  tomato: [0xd3201c, 0xff5a45, 0xffe08a], sauce: [0xd3201c, 0xff6a00, 0xffe14a], seed: [0xffe08a], chip: [0xf2b23e, 0xffcb5e, 0xd9932a],
};
