import type Phaser from 'phaser';
import { fit } from '../assets';
import { PHONE, T } from '../config';
import { text } from '../ui';
import { SPECIALS, ZOMBIES, type Special, type SpecialType, type ZKind, buildWave } from './zombies';

// ── Infinite mode ─────────────────────────────────────────────────────────────
// Waves that never end, with unlimited lives and no bosses. It started out as "Training", which is still its name
// in the code. This file picks the waves and shows the stats; GameScene runs them (updateTraining).

export interface TrainingRun {
  wave: number;
  progress: number;   // waves that count toward getting harder; dying takes some away
  seen: Set<ZKind>;   // special types you've already met (and had the tip for)
  lastWild: string;
  lastRocks: boolean; // the last wave was an asteroid field
  gap: number;        // seconds until the next wave, once few enough zombies are left
  time: number;
  life: number;       // seconds since you last blew up
  bestLife: number;
  volleys: number;    // presses of the fire button whose shots have all landed or missed...
  hits: number;       // ...and how many of them hit something
  kills: number;
  deaths: number;
  bestCombo: number;
  score: number;
  gotYou: Partial<Record<ZKind, number>>; // times each type blew you up
}

export const newTraining = (): TrainingRun => ({
  wave: 0, progress: 0, seen: new Set(), lastWild: '', lastRocks: false, gap: 0, time: 0, life: 0, bestLife: 0,
  volleys: 0, hits: 0, kills: 0, deaths: 0, bestCombo: 0, score: 0, gotYou: {},
});

/** How hard it is right now: 1, 2, 3... About the same as the level in a real run. */
export const trainingStep = (run: TrainingRun) => 1 + Math.floor(run.progress / T.trainWavesPerStep);

export interface TrainingWave {
  title: string;
  level: number; // the zombies are as fast and tricky as in this level
  kinds: ZKind[];
  rocks?: boolean; // an asteroid field instead of zombies
  fresh?: SpecialType; // first time you meet this type
}

/** Waves made of one or two special types. */
const THEMES: { title: string; kinds: Special[] }[] = [
  { title: 'RUNNER RUSH', kinds: ['runner'] },
  { title: 'DODGERS + EXPLODERS', kinds: ['dodger', 'exploder'] },
  { title: 'LUNGER ATTACK', kinds: ['lunger'] },
  { title: 'SPLITTER SPLAT', kinds: ['splitter'] },
  { title: 'ROBOTS + SPITTERS', kinds: ['robot', 'spitter'] },
  { title: 'SHIELDS + SCREAMERS', kinds: ['shield', 'screamer'] },
];

/** Picks the next wave. Two out of three build up step by step; every third one jumps around. */
export function planWave(run: TrainingRun): TrainingWave {
  const step = trainingStep(run);
  const count = Math.min(T.trainMaxCount, T.trainBaseCount + T.trainPerStep * (step - 1) + ((run.wave - 1) % 3));
  const armored = Math.min(T.armoredChanceMax, (step - 1) * T.armoredChancePerWave);
  const plain = (): ZKind => (Math.random() < armored ? 'armored' : 'regular');
  const title = `WAVE ${run.wave}`;
  const next = SPECIALS.find((s) => !run.seen.has(s.kind));
  let plan: TrainingWave;

  // Not while you're just starting out
  if (step > 1 && !run.lastRocks && Math.random() < T.asteroidInfinitePct / 100) {
    run.lastRocks = true;
    return { title: 'ASTEROID FIELD', level: step, kinds: [], rocks: true };
  }
  run.lastRocks = false;

  if (run.wave % 3 === 0) plan = wildWave(run, step, count, armored, next === undefined);
  else if (next && run.wave > 1) {
    const n = Math.min(next.max, T.specialIntroCount, count);
    plan = { title, level: step, kinds: Array.from({ length: count }, (_, i) => (i < n ? next.kind : plain())) };
  } else if (run.wave === 1) plan = { title, level: step, kinds: Array.from({ length: count }, plain) };
  else plan = { title, level: step, kinds: buildWave(step, 5, count, armored) };

  plan.fresh = SPECIALS.find((s) => !run.seen.has(s.kind) && plan.kinds.includes(s.kind));
  if (plan.fresh) run.seen.add(plan.fresh.kind);
  return plan;
}

function wildWave(run: TrainingRun, step: number, count: number, armored: number, metAll: boolean): TrainingWave {
  const options: { id: string; make: () => TrainingWave }[] = [{
    id: 'rush',
    make: () => ({ title: 'ZOMBIE RUSH', level: Math.max(1, step - 1), kinds: Array<ZKind>(Math.round(count * 1.6)).fill('regular') }),
  }];
  if (step > 1) {
    for (const t of THEMES) {
      if (!t.kinds.every((k) => run.seen.has(k))) continue;
      options.push({
        id: t.title,
        make: () => {
          const kinds: ZKind[] = [];
          for (const k of t.kinds) {
            const max = SPECIALS.find((s) => s.kind === k)!.max;
            kinds.push(...Array<ZKind>(Math.min(max, Math.ceil((count * 0.8) / t.kinds.length))).fill(k));
          }
          while (kinds.length < count * 0.8) kinds.push('regular');
          return { title: t.title, level: step, kinds };
        },
      });
    }
  }
  if (metAll) {
    const level = step + 4;
    options.push({ id: 'ahead', make: () => ({ title: `A TASTE OF LEVEL ${level}`, level, kinds: buildWave(level, 5, Math.max(4, Math.round(count * 0.6)), armored) }) });
  }
  const fresh = options.filter((o) => o.id !== run.lastWild);
  const choice = (fresh.length ? fresh : options)[Math.floor(Math.random() * (fresh.length || options.length))];
  run.lastWild = choice.id;
  return choice.make();
}

// ── Stats ─────────────────────────────────────────────────────────────────────

export const accuracy = (run: TrainingRun) => (run.volleys ? `${Math.round((100 * run.hits) / run.volleys)}%` : '-');
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function typeName(k: ZKind) {
  if (k === 'regular') return 'ZOMBIE';
  if (k === 'armored') return 'ARMORED';
  if (k === 'mini') return 'MINI';
  return SPECIALS.find((s) => s.kind === k)?.name ?? k.toUpperCase();
}

/** The stats, for the pause screen and the end. y is the top; it's about 270 tall. */
export function statsPanel(scene: Phaser.Scene, run: TrainingRun, x: number, y: number): Phaser.GameObjects.GameObject[] {
  const w = PHONE ? 1240 : 1000, col = w / 4;
  const cells: [string, string][] = [
    ['TIME', clock(run.time)], ['WAVE', `${run.wave}`], ['ZOMBIES', `${run.kills}`], ['ACCURACY', accuracy(run)],
    ['DEATHS', `${run.deaths}`], ['LONGEST LIFE', clock(run.bestLife)], ['BEST COMBO', `${run.bestCombo}`], ['SCORE', `${run.score}`],
  ];
  const items: Phaser.GameObjects.GameObject[] = [
    scene.add.rectangle(x, y + 135, w, 270, 0x141b33, 0.95).setStrokeStyle(3, 0x7fa8ff),
  ];
  cells.forEach(([label, value], i) => {
    const cx = x - w / 2 + col * ((i % 4) + 0.5), cy = y + 30 + Math.floor(i / 4) * 82;
    items.push(text(scene, cx, cy, label, 17, '#8fb0d8'), text(scene, cx, cy + 34, value, 32));
  });
  const worst = (Object.entries(run.gotYou) as [ZKind, number][]).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const rowY = y + 230;
  if (!worst.length) {
    items.push(text(scene, x, rowY, 'Nothing has got you yet!', 22, '#8dff5a'));
    return items;
  }
  items.push(text(scene, x - w / 2 + col * 0.5, rowY, 'GOT YOU MOST', 17, '#ff8866'));
  worst.forEach(([k, n], i) => {
    const cx = x - w / 2 + col * (i + 1);
    items.push(
      fit(scene.add.image(cx + 26, rowY, ZOMBIES[k].sprite), 44),
      text(scene, cx + 56, rowY - 11, typeName(k), 17).setOrigin(0, 0.5),
      text(scene, cx + 56, rowY + 13, `${n} TIME${n > 1 ? 'S' : ''}`, 17, '#ffd84a').setOrigin(0, 0.5),
    );
  });
  return items;
}
