// Which boss guards which level. The Zombie Mothership isn't built yet, so The Original stands in for it.

export type BossKind = 'original' | 'goo';

export function bossKind(level: number): BossKind {
  return level % 3 === 2 ? 'goo' : 'original';
}

/** Repeats of a boss get a "+" for every time you've already met it. */
export function bossName(level: number) {
  const kind = bossKind(level);
  let seen = 0;
  for (let l = 1; l < level; l++) if (bossKind(l) === kind) seen++;
  return `${kind === 'goo' ? 'Big Goo' : 'The Original'}${seen ? ' ' + '+'.repeat(Math.min(seen, 5)) : ''}`;
}
