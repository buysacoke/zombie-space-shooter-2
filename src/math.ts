import { PHONE, T } from './config';

// Math mode: the same game, plus math problems every other wave, before each power-up, and to come back from a game over.
// For computers and iPads only. Turned on from the title screen, or by opening the /mm link.

export type Grade = 0 | 1 | 2 | 3 | 4; // 0 = kindergarten
export const GRADES: { name: string; short: string; about: string; example: string }[] = [
  { name: 'KINDERGARTEN', short: 'K', about: 'Add and subtract\nup to 10', example: '3 + 4' },
  { name: '1ST GRADE', short: '1ST', about: 'Add and subtract\nup to 20', example: '8 + 7' },
  { name: '2ND GRADE', short: '2ND', about: 'Add and subtract\nup to 100', example: '46 + 27' },
  { name: '3RD GRADE', short: '3RD', about: 'Times tables\nand division', example: '7 × 8' },
  { name: '4TH GRADE', short: '4TH', about: 'Big times, and\nremainders', example: '34 × 6' },
];

const KEY = 'zss2.math';
interface Settings { on: boolean; grade: Grade }

let settings: Settings = { on: false, grade: 1 };
try {
  const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
  settings = { on: saved.on === true, grade: GRADES[saved.grade ?? -1] ? saved.grade! : 1 };
} catch { /* keep the defaults */ }

/** Opened with the math link. */
export const FROM_MATH_LINK = new URLSearchParams(location.search).has('mm');
if (FROM_MATH_LINK) {
  settings.on = true;
  save();
  // Added to an iPad's Home Screen, this makes it open the math link instead of the normal game
  document.querySelector('link[rel=manifest]')?.remove();
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch { /* storage unavailable: it still works until the page closes */ }
}

export const mathOn = () => settings.on && !PHONE;
export const mathGrade = () => settings.grade;

export function setMath(change: Partial<Settings>) {
  settings = { ...settings, ...change };
  save();
  // Switched off after opening the math link: don't let a reload switch it back on
  const url = new URL(location.href);
  if (!settings.on && url.searchParams.has('mm')) {
    url.searchParams.delete('mm');
    history.replaceState(null, '', url);
  }
}

/** What a run in math mode keeps track of. */
export interface MathRun {
  grade: Grade;
  solved: number;
  wrong: number;
  revivedOn: number; // the last level you came back on; once per level
}

export interface Problem {
  text: string;
  answer: string;
  choices: string[]; // four, the answer included
  a: number;
  b: number;
  op: '+' | '−' | '×' | '÷';
}

const int = (lo: number, hi: number) => lo + Math.floor(Math.random() * (hi - lo + 1));
const coin = () => Math.random() < 0.5;

function shuffle<V>(list: V[]) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = int(0, i);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** Problems get a little harder over the first few levels, but never leave the grade. */
export function makeProblem(grade: Grade, level: number, avoid: string[] = []): Problem {
  for (let tries = 0; ; tries++) {
    const p = draw(grade, Math.min(1, (level - 1) / Math.max(1, T.mathHardestLevel - 1)));
    if (!avoid.includes(p.text) || tries > 20) return p;
  }
}

function draw(grade: Grade, hard: number): Problem {
  const upTo = (from: number, to: number) => Math.round(from + (to - from) * hard);
  if (grade <= 2) {
    const max = grade === 0 ? upTo(6, 10) : grade === 1 ? upTo(12, 20) : upTo(50, 100);
    const slips = grade === 0 ? [2, -2, 3] : [10, -10, 2];
    const low = grade === 0 ? 1 : grade === 1 ? 2 : 11;
    if (coin()) {
      const sum = int(low * 2, max), a = int(low, sum - low);
      return whole(a, sum - a, '+', sum, slips);
    }
    const a = int(low + (grade === 2 ? 9 : 1), max), b = int(grade === 2 ? 5 : 1, a - (grade === 2 ? 1 : 0));
    return whole(a, b, '−', a - b, slips);
  }
  if (grade === 3) {
    const a = int(2, upTo(6, 10)), b = int(2, 10);
    if (coin()) return coin() ? whole(a, b, '×', a * b, [a, -a, b, -b]) : whole(b, a, '×', a * b, [a, -a, b, -b]);
    return whole(a * b, a, '÷', b, [2, -2, 3]);
  }
  if (coin()) {
    const a = int(12, upTo(35, 99)), b = int(3, 9);
    return whole(a, b, '×', a * b, [10, -10, b, -b, a]);
  }
  // Division with a remainder
  const b = int(3, 9), q = int(3, upTo(9, 12)), r = int(1, b - 1);
  const say = (n: number, left: number) => `${n} R ${left}`;
  const wrong = [say(q, (r % (b - 1)) + 1), say(q + 1, r), say(q - 1, r), say(q + 1, Math.max(0, r - 1)), say(q - 1, (r % (b - 1)) + 1)];
  return { text: `${b * q + r} ÷ ${b}`, a: b * q + r, b, op: '÷', answer: say(q, r), choices: pickChoices(say(q, r), wrong) };
}

/** A problem with a whole-number answer. The wrong choices are the kind of slips people really make. */
function whole(a: number, b: number, op: Problem['op'], answer: number, slips: number[]): Problem {
  const near = [1, -1, ...slips].map((d) => answer + d);
  if (op === '+' && a !== b) near.push(Math.abs(a - b));
  if (op === '−') near.push(a + b);
  const wrong = near.filter((n) => n >= 0);
  for (let d = 2; wrong.length < 8; d++) wrong.push(answer + d);
  return { text: `${a} ${op} ${b}`, a, b, op, answer: `${answer}`, choices: pickChoices(`${answer}`, wrong.map(String)) };
}

function pickChoices(answer: string, wrong: string[]) {
  const others = shuffle([...new Set(wrong)].filter((w) => w !== answer)).slice(0, 3);
  return shuffle([answer, ...others]);
}
