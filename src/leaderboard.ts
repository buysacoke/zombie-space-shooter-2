import { TUNABLE, VERSION } from './config';
import type { HighScore } from './save';

// Global leaderboard, stored in Supabase (table and rules: supabase/setup.sql).
// The publishable key is meant to be public; the database rules only allow reading and adding scores.

const URL = 'https://lwlnxsoytbybptudkbpr.supabase.co/rest/v1/scores';
const KEY = 'sb_publishable_q8EeSsDQXHnnGxq7Q3cwaw_I4MFjRX1';

/** Bump this when the game changes enough that old scores aren't comparable. The board starts empty; old scores stay in the database. */
export const SEASON = 2; // 1: v0.4-v0.5, before only runs from level 1 counted

/** The local dev build has tuning and cheats, so its scores never go online. */
export const ONLINE_SCORES = !TUNABLE;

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

export async function fetchTopScores(): Promise<GlobalScore[]> {
  const rows = (await request(
    `select=id,name,score,level,version,created_at&season=eq.${SEASON}&order=score.desc,id.asc&limit=10`,
  )) as { id: number; name: string; score: number; level: number; version: string; created_at: string }[];
  return rows.map(({ created_at, ...r }) => ({ ...r, date: new Date(created_at).toLocaleDateString() }));
}

/** Saves a score online and returns its id, so the list can highlight it. */
export async function submitScore({ name, score, level }: HighScore): Promise<number> {
  const rows = (await request('select=id', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ season: SEASON, version: VERSION, name, score, level }),
  })) as { id: number }[];
  return rows[0].id;
}
