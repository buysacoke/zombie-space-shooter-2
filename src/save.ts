// Progress and high scores, stored in this browser only (global ones are in leaderboard.ts).

import { SEASON } from './leaderboard';

const UNLOCK_KEY = 'zss2.unlockedLevel';
const BOSS_KEY = 'zss2.reachedBoss';
// Each season has its own list, like the world board. Season 1's is still stored under the plain name.
const scoresKey = (math: boolean) => `zss2.highScores.s${SEASON}${math ? '.math' : ''}`;
const practiceKey = (math: boolean) => `zss2.practiceBest.s${SEASON}${math ? '.math' : ''}`;
export const NAME_MAX = 24;

export interface HighScore {
  name: string;
  score: number;
  level: number;
  date: string;
  version?: string; // game version it was earned on (missing on scores from before v0.4)
  grade?: number;   // math mode only: 0 (kindergarten) to 4
}

function read<V>(key: string, fallback: V): V {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as V);
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage unavailable
  }
}

export function getUnlockedLevel(): number {
  return Math.max(1, read<number>(UNLOCK_KEY, 1));
}

export function unlockLevel(level: number) {
  if (level > getUnlockedLevel()) write(UNLOCK_KEY, level);
}

/** The last boss you've met in Campaign (by level; 0 = none yet). Boss mode lets you fight up to that one. */
export function getReachedBoss(): number {
  return Math.max(getUnlockedLevel() - 1, read<number>(BOSS_KEY, 0));
}

export function reachBoss(level: number) {
  if (level > getReachedBoss()) write(BOSS_KEY, level);
}

/** Best practice score for each starting level. Practice never goes on the high score lists. */
export function getPracticeBest(level: number, math = false): number {
  return read<Record<string, number>>(practiceKey(math), {})[level] ?? 0;
}

/** Returns true if it's a new best for that starting level. */
export function savePracticeScore(level: number, score: number, math = false): boolean {
  if (score <= getPracticeBest(level, math)) return false;
  write(practiceKey(math), { ...read<Record<string, number>>(practiceKey(math), {}), [level]: score });
  return true;
}

export function getHighScores(math = false): HighScore[] {
  return read<HighScore[]>(scoresKey(math), []);
}

export function isHighScore(score: number, math = false): boolean {
  const scores = getHighScores(math);
  return score > 0 && (scores.length < 10 || score > scores[scores.length - 1].score);
}

/** Adds a score (math mode scores go on their own list) and returns its rank (0-based), or -1 if it didn't make the top 10. */
export function addHighScore(entry: HighScore): number {
  const math = entry.grade !== undefined;
  const scores = getHighScores(math);
  scores.push(entry);
  scores.sort((a, b) => b.score - a.score);
  const top = scores.slice(0, 10);
  write(scoresKey(math), top);
  return top.indexOf(entry);
}

/** Testing only: empties this device's list and practice bests for the current season. */
export function clearScores() {
  for (const math of [false, true]) {
    localStorage.removeItem(scoresKey(math));
    localStorage.removeItem(practiceKey(math));
  }
}
