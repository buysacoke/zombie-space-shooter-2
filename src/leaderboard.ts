import { PHONE, TUNABLE, VERSION } from './config';
import type { HighScore } from './save';

// Global leaderboard, stored in Supabase (table and rules: supabase/setup.sql).
// The publishable key is meant to be public; the database rules only allow reading and adding scores.

const URL = 'https://lwlnxsoytbybptudkbpr.supabase.co/rest/v1/scores';
const KEY = 'sb_publishable_q8EeSsDQXHnnGxq7Q3cwaw_I4MFjRX1';

/** Bump this when the game changes enough that old scores aren't comparable. The board starts empty; old scores stay in the database. */
export const SEASON = 3; // 1: v0.4-v0.5, before only runs from level 1 counted. 2: up to v0.11

/** Math mode has its own board: the same table, under its own season number. The normal board never sees those scores. */
const MATH_SEASONS = 500;
const season = (math: boolean) => SEASON + (math ? MATH_SEASONS : 0);

/** The local dev build has tuning and cheats, so its scores never go online. */
export const ONLINE_SCORES = !TUNABLE;

/** What a run was played on, saved with every world score so the board can be split later. */
export type Platform = 'computer' | 'iphone' | 'ipad' | 'android-phone' | 'android-tablet';

export function platform(): Platform {
  const ua = navigator.userAgent;
  if (/iPhone|iPod/.test(ua)) return 'iphone';
  // iPads call themselves Macs, but Macs have no touch screen
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ipad';
  if (/Android/.test(ua)) return PHONE ? 'android-phone' : 'android-tablet';
  return 'computer';
}

export interface GlobalScore extends HighScore {
  id: number;
}

async function request(query: string, init: RequestInit = {}) {
  const res = await fetch(`${URL}?${query}`, {
    ...init,
    headers: { apikey: KEY, 'Content-Type': 'application/json', ...init.headers },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Leaderboard: ${res.status} ${await res.text()}`);
  return res.json();
}

export async function fetchTopScores(math = false): Promise<GlobalScore[]> {
  const rows = (await request(
    `select=id,name,score,level,version,created_at${math ? ',grade:math_grade' : ''}&season=eq.${season(math)}&order=score.desc,id.asc&limit=10`,
  )) as { id: number; name: string; score: number; level: number; version: string; created_at: string; grade?: number }[];
  return rows.map(({ created_at, ...r }) => ({ ...r, date: new Date(created_at).toLocaleDateString() }));
}

/** Saves a score online and returns its id, so the list can highlight it. */
export async function submitScore({ name, score, level, grade }: HighScore): Promise<number> {
  const rows = (await request('select=id', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({
      season: season(grade !== undefined), version: VERSION, platform: platform(), name, score, level,
      ...(grade !== undefined ? { math_grade: grade } : {}),
    }),
  })) as { id: number }[];
  return rows[0].id;
}
