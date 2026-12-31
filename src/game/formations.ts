import { FIELD_H, FIELD_W, T } from '../config';
import type { ZKind } from './zombies';

// ── Fly-in formations ─────────────────────────────────────────────────────────
// How a wave is split into groups (planGroups), and the routes those groups fly along when they arrive (planFormation).
// GameScene moves them along the route (fly). At the end they break up and come for the ship, each in its own way.
// Every route starts just off the screen and stays in the upper part, away from where the ship usually is.

export type Pattern = 'snake' | 'loop' | 'cross' | 'vee' | 'zigzag' | 'ring' | 'wall';
export const PATTERNS: Pattern[] = ['snake', 'loop', 'cross', 'vee', 'zigzag', 'ring', 'wall'];
type Pt = { x: number; y: number };

/** A route, cut into short straight steps so zombies can move along it at an even speed. */
export interface Route {
  pts: Pt[];
  at: number[];   // distance from the start to each point
  length: number;
}

/** One zombie's place in a formation. */
export interface Seat {
  route: Route;
  behind: number; // how far it follows behind the leader
  side: number;   // how far it flies beside the route
  sway: number;   // where it is in its wobble, so no two fly alike
  orbit?: { r: number; a: number }; // circles around that spot (a ring)
}

export interface Formation {
  pattern: Pattern;
  routes: Route[];
  seats: Seat[];
  pace: number;   // 1 = normal speed
}

/** How far off the screen a route starts. */
export const OFF = 40;
const GAP = 62;      // between zombies in a line
const STEP = 9;

/** Part of a wave that arrives together. No pattern: they just come in from anywhere along an edge. */
export interface Group {
  pattern: Pattern | null;
  kinds: ZKind[];
}

function route(corners: Pt[], smooth = true): Route {
  const pts: Pt[] = [];
  if (!smooth) pts.push(...corners);
  else {
    // A smooth curve through all the corners (Catmull-Rom)
    for (let i = 0; i < corners.length - 1; i++) {
      const [a, b, c, d] = [corners[Math.max(0, i - 1)], corners[i], corners[i + 1], corners[Math.min(corners.length - 1, i + 2)]];
      const n = Math.max(2, Math.ceil(Math.hypot(c.x - b.x, c.y - b.y) / STEP));
      const mix = (p: number, q: number, r: number, s: number, t: number) =>
        0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t);
      for (let k = 0; k < n; k++) pts.push({ x: mix(a.x, b.x, c.x, d.x, k / n), y: mix(a.y, b.y, c.y, d.y, k / n) });
    }
    pts.push(corners[corners.length - 1]);
  }
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  return { pts, at, length: at[at.length - 1] };
}

/** Where you are after flying `d` along a route, and which way you're heading. Before the start, it's a straight line. */
export function along(r: Route, d: number, side = 0) {
  let lo = 0, hi = r.pts.length - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (r.at[mid] <= d) lo = mid;
    else hi = mid - 1;
  }
  const a = r.pts[lo], b = r.pts[lo + 1], len = r.at[lo + 1] - r.at[lo] || 1;
  const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len, go = d - r.at[lo];
  return { x: a.x + ux * go - uy * side, y: a.y + uy * go + ux * side, angle: Math.atan2(uy, ux) };
}

/** The routes of a pattern, drawn for a leader from the left. `top` = in from the top, otherwise from the side. */
function draw(pattern: Pattern, top: boolean): Pt[][] {
  const W = FIELD_W, H = FIELD_H;
  const p = (x: number, y: number): Pt => ({ x: x * W, y: y * H });
  const from = (x: number, y: number): Pt => (top ? { x: x * W, y: -OFF } : { x: -OFF, y: y * H });

  if (pattern === 'snake') {
    if (top) {
      // Wide swings from side to side on the way down
      return [[from(0.4, 0), p(0.47, 0.06), p(0.74, 0.08), p(0.84, 0.16), p(0.74, 0.24), p(0.5, 0.25), p(0.26, 0.27), p(0.16, 0.35), p(0.26, 0.43), p(0.5, 0.44), p(0.72, 0.46)]];
    }
    // Across in waves, then back a bit lower
    return [[from(0, 0.18), p(0.1, 0.1), p(0.25, 0.27), p(0.4, 0.1), p(0.55, 0.27), p(0.7, 0.1), p(0.86, 0.2), p(0.86, 0.38), p(0.7, 0.46), p(0.52, 0.36), p(0.34, 0.48), p(0.18, 0.4)]];
  }
  if (pattern === 'loop') {
    const c = p(0.5, 0.33), r = Math.min(W * 0.14, H * 0.2);
    const out: Pt[] = [];
    const turn = (a0: number, a1: number) => {
      const n = 60;
      for (let i = 0; i <= n; i++) {
        const a = a0 + ((a1 - a0) * i) / n;
        out.push({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r });
      }
    };
    if (top) {
      // Straight down, all the way around, and out along the bottom of the circle
      out.push({ x: c.x - r, y: -OFF });
      turn(Math.PI, -Math.PI * 1.5);
      out.push({ x: W * 0.85, y: c.y + r });
    } else {
      out.push({ x: -OFF, y: c.y - r });
      turn(-Math.PI / 2, Math.PI * 1.5);
      out.push({ x: W * 0.87, y: c.y - r });
    }
    return [out];
  }
  if (pattern === 'cross') {
    const one = top ? [from(0.1, 0), p(0.16, 0.08), p(0.5, 0.3), p(0.84, 0.5)] : [from(0, 0.1), p(0.12, 0.12), p(0.5, 0.29), p(0.86, 0.48)];
    return [one, one.map((q) => ({ x: W - q.x, y: q.y }))];
  }
  if (pattern === 'zigzag') {
    return [top
      ? [from(0.2, 0), p(0.36, 0.3), p(0.48, 0.09), p(0.62, 0.36), p(0.74, 0.13), p(0.86, 0.42)]
      : [from(0, 0.12), p(0.17, 0.36), p(0.32, 0.1), p(0.47, 0.38), p(0.62, 0.12), p(0.78, 0.4)]];
  }
  if (pattern === 'ring') {
    return [top ? [from(0.3, 0), p(0.32, 0.2), p(0.45, 0.33), p(0.62, 0.3)] : [from(0, 0.26), p(0.2, 0.26), p(0.42, 0.34), p(0.6, 0.28)]];
  }
  if (pattern === 'wall') return [top ? [from(0.4, 0), p(0.4, 0.27)] : [from(0, 0.32), p(0.24, 0.32)]];
  return [top ? [from(0.3, 0), p(0.3, 0.16), p(0.38, 0.33), p(0.56, 0.4), p(0.78, 0.27)] : [from(0, 0.24), p(0.15, 0.24), p(0.42, 0.34), p(0.64, 0.36), p(0.8, 0.22)]];
}

const isBig = (kind: ZKind) => kind === 'robot' || kind === 'screamer';
const isBack = (kind: ZKind) => kind === 'spitter' || kind === 'screamer';

function build(pattern: Pattern, top: boolean, flip: boolean, kinds: ZKind[]): Formation {
  const routes = draw(pattern, top).map((pts) => route(flip ? pts.map((q) => ({ x: FIELD_W - q.x, y: q.y })) : pts, pattern !== 'loop' && pattern !== 'zigzag'));
  const boss = pattern === 'ring' && isBig(kinds[0]) ? 1 : 0; // the one in the middle of a ring
  const ringR = Math.min(95, FIELD_H * 0.14);
  const front = kinds.filter((k) => !isBack(k)).length;
  type Spot = Omit<Seat, 'sway'>;
  const spots = kinds.map((_, i): Spot => {
    if (pattern === 'cross') {
      // Two streams that slip through each other's gaps
      return { route: routes[i % 2], behind: i * 52, side: 0 };
    }
    if (pattern === 'vee') {
      const row = Math.ceil(i / 2);
      return { route: routes[0], behind: row * 46, side: (i % 2 ? 1 : -1) * row * 42 };
    }
    if (pattern === 'ring') {
      const seat = { route: routes[0], behind: ringR, side: 0 };
      return i < boss ? seat : { ...seat, orbit: { r: ringR, a: ((i - boss) / (kinds.length - boss)) * Math.PI * 2 } };
    }
    if (pattern === 'wall') {
      // Side by side, with the spitters and screamers hiding behind
      const back = i >= front, n = back ? kinds.length - front : front, at = back ? i - front : i;
      return { route: routes[0], behind: back ? 72 : 0, side: (at - (n - 1) / 2) * 58 };
    }
    return { route: routes[0], behind: i * GAP, side: 0 };
  });
  // Nobody flies in perfect formation: slightly uneven gaps here, and a little wobble in seatAt
  const seats = spots.map((q): Seat => ({ ...q, behind: q.behind + Math.random() * 16, side: q.side + (Math.random() - 0.5) * 14, sway: Math.random() * 100 }));
  const pace = pattern === 'wall' ? 0.4 : pattern === 'ring' ? 0.55 : kinds.every((k) => k === 'runner') ? 1.2 : 1;
  return { pattern, routes, seats, pace };
}

/** Where a zombie in this seat is after flying `d` along its route. */
export function seatAt(seat: Seat, d: number) {
  const w = seat.sway;
  const at = along(seat.route, d + Math.sin(d * 0.009 + w * 2) * 8, seat.side + Math.sin(d * 0.013 + w) * 7 + Math.sin(d * 0.027 + w * 3) * 3);
  if (!seat.orbit) return at;
  const a = seat.orbit.a + d * 0.011;
  return { x: at.x + Math.cos(a) * seat.orbit.r, y: at.y + Math.sin(a) * seat.orbit.r, angle: at.angle };
}

/** You can sit back and shoot these for a while before they come for you, so they bring more zombies. */
const EXTRA: Partial<Record<Pattern, number>> = { snake: 1, loop: 0.75, cross: 0.5, zigzag: 0.35 };
const shuffle = <V>(arr: V[]) => {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

/**
 * Splits a wave into groups. Types that go well together arrive together, in the pattern they like.
 * The group with the wave's new type (if any) comes first.
 */
export function planGroups(kinds: ZKind[], fresh?: ZKind): Group[] {
  const left = shuffle([...kinds]);
  const take = (n: number, ...of: ZKind[]) => {
    const got: ZKind[] = [];
    for (let i = left.length - 1; i >= 0 && got.length < n; i--) if (of.includes(left[i])) got.push(...left.splice(i, 1));
    return got;
  };
  const plain = (n: number) => take(n, 'regular', 'armored').sort(); // armored first
  const groups: Group[] = [];
  const add = (pattern: Pattern | null, list: ZKind[]) => {
    if (list.length) groups.push({ pattern: list.length >= (pattern === 'wall' || pattern === 'ring' ? 4 : 3) ? pattern : null, kinds: list });
  };
  const upTo = (n: number, list: ZKind[]) => [...list, ...plain(n - list.length)];

  // Shield zombies lead a wall, with spitters and screamers hiding behind it
  const shields = take(4, 'shield');
  if (shields.length) add('wall', [...upTo(5, shields), ...take(3, 'spitter', 'screamer')]);
  // Robots and screamers come with bodyguards circling around them
  for (const big of take(9, 'robot', 'screamer')) add('ring', [big, ...plain(T.flyMax - 2)]);
  for (let n = take(12, 'runner'); n.length; n = []) add('snake', n);
  for (let n = take(T.flyMax, 'dodger'); n.length; n = take(T.flyMax, 'dodger')) add('zigzag', upTo(5, n));
  for (let n = take(T.flyMax, 'lunger'); n.length; n = take(T.flyMax, 'lunger')) add('cross', upTo(6, n));
  for (let n = take(T.flyMax, 'splitter'); n.length; n = take(T.flyMax, 'splitter')) add('loop', upTo(5, n));
  // Exploders hide at the back of a V
  const hidden = take(6, 'exploder');
  if (hidden.length) add('vee', [...plain(Math.max(3, T.flyMax - hidden.length)), ...hidden]);
  add(null, take(9, 'thief', 'spitter')); // loners
  let last: Pattern | null = null;
  while (left.length) {
    const n = left.length - T.flyMax < 3 ? left.length : T.flyMax; // no tiny group at the end
    const options = PATTERNS.filter((q) => q !== last);
    last = Math.random() < T.flyShare ? options[Math.floor(Math.random() * options.length)] : null;
    if (last === 'wall' && n > 7) last = 'vee';
    add(last, left.splice(0, n).sort());
  }

  for (const g of groups) {
    const more = Math.round(g.kinds.length * (EXTRA[g.pattern!] ?? 0) * T.longPatternExtra);
    const same = g.kinds.filter((k) => k === 'regular' || k === 'armored' || k === 'runner');
    for (let i = 0; i < more; i++) g.kinds.push(same.length ? same[i % same.length] : 'regular');
  }
  shuffle(groups);
  if (fresh) groups.sort((a, b) => Number(b.kinds.includes(fresh)) - Number(a.kinds.includes(fresh)));
  return groups;
}

/** Finds a way in for this pattern that doesn't start right on top of the ship. */
export function planFormation(pattern: Pattern, kinds: ZKind[], ship: Pt | null): Formation {
  let best: Formation | null = null;
  let bestScore = -Infinity;
  for (const top of [true, false]) {
    for (const flip of [true, false]) {
      const f = build(pattern, top, flip, kinds);
      let score = Math.random();
      for (const r of ship ? f.routes : []) {
        for (let d = 0; d < r.length; d += 60) {
          const at = along(r, d), gap = Math.hypot(at.x - ship!.x, at.y - ship!.y);
          if (d < 360 && gap < T.spawnSafeRadius) score -= 10; // no time to react
          else if (gap < 90) score -= 0.4;
        }
      }
      if (score > bestScore) [best, bestScore] = [f, score];
    }
  }
  return best!;
}
