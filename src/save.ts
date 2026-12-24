// Progress and high scores, stored in this browser only (global ones are in leaderboard.ts).

const UNLOCK_KEY = 'zss2.unlockedLevel';
const SCORES_KEY = 'zss2.highScores';
export const NAME_MAX = 24;

export interface HighScore {
  name: string;
  score: number;
  level: number;
  date: string;
  version?: string; // game version it was earned on (missing on scores from before v0.4)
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

export function getHighScores(): HighScore[] {
  return read<HighScore[]>(SCORES_KEY, []);
}

export function isHighScore(score: number): boolean {
  const scores = getHighScores();
  return score > 0 && (scores.length < 10 || score > scores[scores.length - 1].score);
}

/** Adds a score and returns its rank (0-based), or -1 if it didn't make the top 10. */
export function addHighScore(entry: HighScore): number {
  const scores = getHighScores();
  scores.push(entry);
  scores.sort((a, b) => b.score - a.score);
  const top = scores.slice(0, 10);
  write(SCORES_KEY, top);
  return top.indexOf(entry);
}
