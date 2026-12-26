// Which boss guards which level. They take turns: The Original, Big Goo, Zombie Mothership, Zombipede, then around again.

export type BossKind = 'original' | 'goo' | 'mothership' | 'zombipede';

const ORDER: BossKind[] = ['original', 'goo', 'mothership', 'zombipede'];
const NAMES: Record<BossKind, string> = {
  original: 'The Original',
  goo: 'Big Goo',
  mothership: 'Zombie Mothership',
  zombipede: 'Zombipede',
};

export function bossKind(level: number): BossKind {
  return ORDER[(level - 1) % ORDER.length];
}

/** Repeats of a boss get a "+" for every time you've already met it. */
export function bossName(level: number) {
  const seen = Math.floor((level - 1) / ORDER.length);
  return `${NAMES[bossKind(level)]}${seen ? ' ' + '+'.repeat(Math.min(seen, 5)) : ''}`;
}
