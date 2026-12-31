import type Phaser from 'phaser';
import { FIELD_H, FIELD_W, T } from '../config';
import { introducedIn } from './zombies';

// ── Asteroid field ────────────────────────────────────────────────────────────
// A wave without zombies: asteroids of all sizes rush through from the top, straight or at a slight angle.
// You can dodge them or shoot them, and the bigger ones may break into pieces. GameScene moves them.

export interface Rock {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  spin: number;
  flash: number;
  alive: boolean;
  hypno: 0; // rocks can't be hypnotized. Homing missiles ask
}

export const ROCK_ART = 5; // how many different ones there are to draw

/** Which waves of these ten levels are asteroid fields ("7-3" = level 7, wave 3). Random every run. */
export function pickAsteroidWaves(level: number): Set<string> {
  const start = Math.floor((level - 1) / 10) * 10 + 1;
  const levels = Array.from({ length: 10 }, (_, i) => start + i).filter((l) => l >= T.asteroidFromLevel);
  const out = new Set<string>();
  while (out.size < T.asteroidWavesPerTen && levels.length) {
    const [l] = levels.splice(Math.floor(Math.random() * levels.length), 1); // never two in one level
    const waves = [1, 2, 3, 4, 5].filter((w) => !introducedIn(l, w)); // a new zombie type gets its own wave
    out.add(`${l}-${waves[Math.floor(Math.random() * waves.length)]}`);
  }
  return out;
}

export const rockHits = (r: number) => Math.max(2, Math.round(T.asteroidHits * (r / T.asteroidMaxR) ** 1.4));
export const rockPoints = (r: number) => Math.round(r / 10) * 5;

/** Where the next one starts, how big it is and where it's headed. */
export function planRock(level: number, rocks: Rock[], shipX: number) {
  const size = Math.random() ** 1.4; // 0 to 1, more small ones than big ones
  const r = T.asteroidMinR + (T.asteroidMaxR - T.asteroidMinR) * size;
  const pace = 1 + Math.min(0.5, T.asteroidFasterPerLevel * Math.max(0, level - T.asteroidFromLevel));
  const v = T.asteroidSpeed * pace * (1.25 - 0.45 * size) * (0.8 + Math.random() * 0.45); // big ones are slower
  const a = ((Math.random() * 2 - 1) * T.asteroidAngle * Math.PI) / 180;
  const vx = Math.sin(a) * v, vy = Math.cos(a) * v;
  const y = -r - 10;
  // Some are aimed where you are, so there's no safe place to sit. The others go where there's room
  const cross = FIELD_H * 0.65 - y;
  const start = (tx: number) => tx - (vx / vy) * cross;
  if (Math.random() < T.asteroidAimed) return { r, x: start(shipX), y, vx, vy };
  let x = 0, best = -Infinity;
  for (let i = 0; i < 4; i++) {
    const at = start(Math.random() * FIELD_W);
    const room = Math.min(999, ...rocks.map((o) => Math.hypot(o.x - at, o.y - y) - o.r - r));
    if (room > best) [x, best] = [at, room];
  }
  return { r, x, y, vx, vy };
}

// ── Art ───────────────────────────────────────────────────────────────────────

const LOOKS: [body: number, light: number, dark: number][] = [
  [0x8b8494, 0xaba4b4, 0x5d5767], // gray
  [0x94755a, 0xb8967a, 0x65492f], // brown
  [0x6f7f95, 0x94a6bd, 0x46536a], // blue gray
  [0x9a6250, 0xbf8570, 0x6b3b2e], // rusty
  [0x7d8068, 0xa1a588, 0x54573f], // mossy
];

/** Draws number `n` in a 180×180 box: a lumpy rock with craters. */
export function drawRock(g: Phaser.GameObjects.Graphics, n: number, outline: number) {
  let seed = n * 97 + 13;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 5; i++) rnd();
  const [body, light, dark] = LOOKS[n % LOOKS.length];
  const corners = 11 + (n % 3) * 2;
  const shape = Array.from({ length: corners }, (_, i) => {
    const a = ((i + (rnd() - 0.5) * 0.5) / corners) * Math.PI * 2;
    return [Math.cos(a), Math.sin(a), 74 + rnd() * 13];
  });
  const lump = (color: number, k: number, dx = 0, dy = 0, grow = 0) =>
    g.fillStyle(color).fillPoints(shape.map(([c, s, r]) => ({ x: 90 + dx + c * (r * k + grow), y: 90 + dy + s * (r * k + grow) })) as Phaser.Math.Vector2[], true);
  lump(outline, 1, 0, 0, 3);
  lump(dark, 1, 0, 0, -4);
  lump(body, 0.86, -4, -5);
  lump(light, 0.62, -13, -16);
  lump(body, 0.56, -8, -10);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.35 + rnd() * 0.8, far = 18 + rnd() * 36, r = 7 + rnd() * 10;
    const x = 90 + Math.cos(a) * far, y = 90 + Math.sin(a) * far;
    g.fillStyle(light).fillEllipse(x + 2, y + 3, r * 2.1, r * 1.8);
    g.fillStyle(dark).fillEllipse(x, y, r * 2, r * 1.7);
    g.fillStyle(outline, 0.35).fillEllipse(x - 1, y - 2, r * 1.3, r);
  }
}
