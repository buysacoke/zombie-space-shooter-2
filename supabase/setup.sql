-- Zombie Space Shooter 2: global leaderboard.
-- Paste all of this into the Supabase SQL Editor and click Run. Safe to run again.

create table if not exists public.scores (
  id         bigint generated always as identity primary key,
  season     int  not null check (season between 1 and 1000),
  name       text not null check (char_length(name) <= 24 and char_length(btrim(name)) >= 1),
  level      int  not null check (level between 1 and 100),
  score      int  not null check (score > 0 and score <= 25000 * level),
  created_at timestamptz not null default now()
);

-- Game version the score was earned on, like 0.4 (added after the first setup).
alter table public.scores add column if not exists version text not null default '0.3'
  check (version ~ '^[0-9]{1,3}([.][0-9]{1,3}){1,2}$');
alter table public.scores alter column version drop default;

create index if not exists scores_season_score on public.scores (season, score desc, id);

-- Players can read scores and add new ones. Nobody can change or delete them through the game.
alter table public.scores enable row level security;

revoke all on public.scores from anon, authenticated;
grant select on public.scores to anon;
grant insert (season, version, name, level, score) on public.scores to anon;

drop policy if exists "anyone can read scores" on public.scores;
create policy "anyone can read scores" on public.scores for select to anon using (true);

drop policy if exists "anyone can add a score" on public.scores;
create policy "anyone can add a score" on public.scores for insert to anon with check (true);
