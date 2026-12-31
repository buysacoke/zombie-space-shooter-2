import Phaser from 'phaser';
import { ART } from '../assets';
import type { BossKind } from './bosses';
import { FIELD_H, FIELD_W, RES, T, ZOOM } from '../config';

// ── The Boss Dimensions ───────────────────────────────────────────────────────
// Boss waves pull the player out of normal space into another dimension, with a
// different crazy background per boss type. Black islands float through it: their
// edges are mirrors that bounce the player's shots back, and aliens hide in their
// holes. Everything is drawn in code. Drop-ins: background-boss.png replaces the
// backdrops, boss-island.png replaces the island art (collisions keep the built-in shapes).

interface Theme {
  key: string;
  shade: number;  // how much black goes over the backdrop so the action stays readable
  scale: number;
  drift: [number, number];
  chips?: boolean; // the islands are tortilla chips
  /** Color at u,v (both 0..1). Must tile, i.e. only use whole-number waves. */
  color: (u: number, v: number) => [number, number, number];
}

const TAU = Math.PI * 2;
const wave = (n: number) => Math.sin(n * TAU);

const BLANKET: [number, number, number][] = [[30, 60, 170], [18, 130, 150], [30, 60, 170], [120, 30, 150], [70, 20, 120], [215, 40, 140], [70, 20, 120], [120, 30, 150]];

const THEMES: Record<BossKind, Theme> = {
  original: { // rainbow space
    key: 'dimension-rainbow', shade: 0.38, scale: 2.6, drift: [18, -32],
    color: (u, v) => hsl(u + v + wave(v * 2) * 0.06, 0.85, 0.52),
  },
  goo: { // a pink and purple lava lamp. No green, so its sticky puddles stand out
    key: 'dimension-slime', shade: 0.42, scale: 2.8, drift: [6, 26],
    color: (u, v) => {
      const n = wave(u + wave(v) * 0.18) + wave(v * 2 + wave(u) * 0.2) + wave(u * 2 - v);
      if (n > 1.15) return [255, 150, 90];
      if (n > 0.75) return [235, 60, 150];
      return n > -0.4 ? [120, 30, 130] : [74, 14, 96];
    },
  },
  mothership: { // warped hypno-checkerboard
    key: 'dimension-hypno', shade: 0.45, scale: 2.4, drift: [-44, 14],
    color: (u, v) => {
      const a = wave((u + wave(v) * 0.08) * 2), b = wave((v + wave(u) * 0.08) * 2);
      const edge = Math.min(Math.abs(a), Math.abs(b));
      if (edge < 0.12) return [255, 240, 120];
      return a * b > 0 ? [235, 40, 140] : [30, 70, 210];
    },
  },
  zombipede: { // rows of fiery zigzags
    key: 'dimension-zigzag', shade: 0.5, scale: 2.4, drift: [10, 48],
    color: (u, v) => {
      const zig = Math.abs(((u * 4) % 1) * 2 - 1);
      const n = (v * 6 + zig) % 3;
      if (n % 1 < 0.1) return [255, 215, 90];
      return n < 1 ? [225, 85, 20] : n < 2 ? [150, 20, 40] : [70, 15, 60];
    },
  },
  taco: { // wavy blanket stripes in cool colors, so the food stands out
    key: 'dimension-blanket', shade: 0.5, scale: 2.8, drift: [16, -28], chips: true,
    color: (u, v) => {
      const n = (((v + wave(u * 2) * 0.05 + wave(u + v) * 0.03) * 16) % 16 + 16) % 16, stripe = Math.floor(n), f = n % 1;
      if (f < 0.08) return [250, 225, 140];
      const diamond = Math.abs(((u * 16) % 1) - 0.5) + Math.abs(f - 0.5) < 0.28;
      return diamond && stripe % 4 === 1 ? [255, 200, 90] : BLANKET[stripe % 8];
    },
  },
};

const VIGNETTE = 'dimension-vignette';
const ISLAND_W = 260;
const ISLAND_H = 150;
const ISLAND_KINDS = 4;
const MAX_ISLANDS = 8;
const HOLES = [{ x: 74, y: 62 }, { x: 130, y: 84 }, { x: 188, y: 60 }];
/** Tortilla chips: one pointing up and one pointing down, each with its own holes. */
const CHIP_HOLES = [[{ x: 130, y: 52 }, { x: 92, y: 108 }, { x: 170, y: 106 }], [{ x: 88, y: 42 }, { x: 168, y: 44 }, { x: 130, y: 96 }]];
const holesOf = (kind: number) => (kind < ISLAND_KINDS ? HOLES : CHIP_HOLES[kind - ISLAND_KINDS]);

type Pt = { x: number; y: number };

export interface Island {
  img: Phaser.GameObjects.Image;
  kind: number;
  y: number;
  speed: number;
  phase: number;
  spin: number;
  cooldown: number; // seconds until another alien can pop out
  poly: Pt[];       // outline in world space, refreshed every frame
}

export interface MirrorHit {
  island: Island;
  x: number;
  y: number;
  nx: number; // outward surface normal
  ny: number;
}

interface Stars {
  setAlpha: (a: number) => void;
  streak: (on: boolean) => void;
}

export class BossDimension {
  private scene: Phaser.Scene;
  private layer: Phaser.GameObjects.Container;
  private back: Phaser.GameObjects.TileSprite | null = null;
  private swirl: Phaser.GameObjects.TileSprite | null = null;
  private shade: Phaser.GameObjects.Rectangle;
  private theme = THEMES.original;
  private islands: Island[] = [];
  private t = 0;
  active = false;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    makeTextures(scene);
    const items: Phaser.GameObjects.GameObject[] = [];

    if (scene.textures.exists('background-boss')) {
      const bg = scene.add.image(FIELD_W / 2, FIELD_H / 2, 'background-boss');
      bg.setScale(Math.max(FIELD_W / bg.width, FIELD_H / bg.height));
      items.push(bg);
    } else {
      this.back = scene.add.tileSprite(FIELD_W / 2, FIELD_H / 2, FIELD_W, FIELD_H, this.theme.key);
      // A second, bigger copy drifting the other way makes the colors swirl.
      this.swirl = scene.add.tileSprite(FIELD_W / 2, FIELD_H / 2, FIELD_W, FIELD_H, this.theme.key)
        .setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD);
      items.push(this.back, this.swirl);
    }
    this.shade = scene.add.rectangle(FIELD_W / 2, FIELD_H / 2, FIELD_W, FIELD_H, 0x000000);
    items.push(this.shade);

    for (let i = 0; i < 40; i++) {
      const s = scene.add.image(Math.random() * FIELD_W, Math.random() * FIELD_H, 'star').setAlpha(0.8);
      scene.tweens.add({ targets: s, alpha: 0.1, duration: 400 + Math.random() * 900, yoyo: true, repeat: -1, delay: Math.random() * 1000 });
      items.push(s);
    }
    items.push(scene.add.image(FIELD_W / 2, FIELD_H / 2, VIGNETTE).setDisplaySize(FIELD_W, FIELD_H));

    const custom = scene.textures.exists('boss-island');
    for (let i = 0; i < MAX_ISLANDS; i++) {
      const kind = i % ISLAND_KINDS;
      const img = scene.add.image(0, 0, custom ? 'boss-island' : `dimension-island-${kind}`).setVisible(false);
      this.islands.push({ img, kind, y: 0, speed: 0, phase: Math.random() * TAU, spin: (Math.random() - 0.5) * 6, cooldown: 0, poly: [] });
      items.push(img);
    }

    this.layer = scene.add.container(0, 0, items).setDepth(-80).setVisible(false);
  }

  /** Warp from normal space into the dimension for this boss. */
  enter(stars: Stars, boss: BossKind) {
    if (this.active) return;
    this.active = true;
    this.theme = THEMES[boss];
    this.back?.setTexture(this.theme.key).setTileScale(this.theme.scale / ART);
    this.swirl?.setTexture(this.theme.key).setTileScale((this.theme.scale * 1.6) / ART);
    this.shade.setAlpha(this.theme.shade);
    this.placeIslands();

    const cam = this.scene.cameras.main;
    stars.streak(true);
    cam.zoomTo(RES * ZOOM * 1.06, 450, 'Sine.easeIn');
    this.scene.time.delayedCall(450, () => {
      cam.flash(450, 255, 255, 255);
      cam.zoomTo(RES * ZOOM, 350, 'Back.easeOut');
      stars.streak(false);
      stars.setAlpha(0);
      this.layer.setVisible(true);
    });
  }

  /** Warp back to normal space (after the boss and its barf zombies are beaten). */
  exit(stars: Stars) {
    if (!this.active) return;
    this.active = false;
    this.scene.cameras.main.flash(500, 255, 255, 255);
    this.layer.setVisible(false);
    stars.setAlpha(1);
    stars.streak(true);
    this.scene.time.delayedCall(500, () => stars.streak(false));
  }

  private placeIslands() {
    const n = Math.min(MAX_ISLANDS, Math.round(T.islandCount));
    const x0 = Math.random();
    this.islands.forEach((isl, i) => {
      isl.kind = this.theme.chips ? ISLAND_KINDS + (i % CHIP_HOLES.length) : i % ISLAND_KINDS;
      if (!this.scene.textures.exists('boss-island')) isl.img.setTexture(`dimension-island-${isl.kind}`);
      const depth = n > 1 ? i / (n - 1) : 1;
      isl.img.setVisible(i < n);
      isl.img.setDisplaySize(130 + depth * 130, (130 + depth * 130) * (ISLAND_H / ISLAND_W));
      isl.img.x = 90 + ((x0 + i * 0.618) % 1) * (FIELD_W - 180); // golden ratio keeps them spread out
      isl.y = ((i + 0.5) / Math.max(1, n)) * FIELD_H;
      isl.speed = 10 + depth * 18;
      isl.cooldown = 0;
      isl.poly = [];
    });
  }

  update(dt: number) {
    if (!this.layer.visible) return;
    this.t += dt;
    const [dx, dy] = this.theme.drift;
    if (this.back) {
      this.back.tilePositionX += dx * ART * dt; // measured in the texture's own pixels
      this.back.tilePositionY += dy * ART * dt;
    }
    if (this.swirl) {
      this.swirl.tilePositionX -= dx * 1.3 * ART * dt;
      this.swirl.tilePositionY -= dy * 0.5 * ART * dt;
    }
    for (const isl of this.islands) {
      if (!isl.img.visible) continue;
      isl.cooldown -= dt;
      isl.y += isl.speed * dt;
      const h = isl.img.displayHeight;
      if (isl.y > FIELD_H + h) {
        isl.y = -h;
        isl.img.x = 90 + Math.random() * (FIELD_W - 180);
      }
      isl.img.y = isl.y + Math.sin(this.t * 0.8 + isl.phase) * 6;
      isl.img.angle = Math.sin(this.t * 0.5 + isl.phase) * isl.spin;
      isl.poly = SHAPES[isl.kind].map((p) => toWorld(isl, p));
    }
  }

  /** First mirror edge hit by a shot moving from (x0,y0) to (x1,y1). Shots already inside an island fly out freely. */
  hitTest(x0: number, y0: number, x1: number, y1: number): MirrorHit | null {
    if (!this.active || !this.layer.visible) return null;
    const vx = x1 - x0, vy = y1 - y0;
    // Look a few pixels back too: an island can drift over a shot between frames
    const back = -4 / (Math.hypot(vx, vy) || 1);
    let best: MirrorHit | null = null;
    let bestT = Infinity;
    for (const island of this.islands) {
      const p = island.poly;
      if (!island.img.visible || p.length === 0) continue;
      if (Math.hypot(island.img.x - x1, island.img.y - y1) > island.img.displayWidth * 0.7) continue;
      for (let i = 0; i < p.length; i++) {
        const a = p[i], b = p[(i + 1) % p.length];
        const ex = b.x - a.x, ey = b.y - a.y;
        const len = Math.hypot(ex, ey) || 1;
        const nx = ey / len, ny = -ex / len; // outlines run clockwise on screen
        const facing = vx * nx + vy * ny;
        if (facing >= 0) continue;
        const t = ((a.x - x0) * nx + (a.y - y0) * ny) / facing;
        if (t < back || t > 1 || t >= bestT) continue;
        const x = x0 + vx * t, y = y0 + vy * t;
        const along = ((x - a.x) * ex + (y - a.y) * ey) / (len * len);
        if (along < 0 || along > 1) continue;
        bestT = t;
        best = { island, x, y, nx, ny };
      }
    }
    return best;
  }

  /** Is there a straight path between two points with no island in the way? */
  clear(x0: number, y0: number, x1: number, y1: number) {
    if (!this.active || !this.layer.visible || T.islandShots === 'pass') return true;
    const side = (ax: number, ay: number, bx: number, by: number, px: number, py: number) => (bx - ax) * (py - ay) - (by - ay) * (px - ax);
    return !this.islands.some(({ img, poly }) => img.visible && poly.some((a, i) => {
      const b = poly[(i + 1) % poly.length];
      return side(x0, y0, x1, y1, a.x, a.y) * side(x0, y0, x1, y1, b.x, b.y) < 0
        && side(a.x, a.y, b.x, b.y, x0, y0) * side(a.x, a.y, b.x, b.y, x1, y1) < 0;
    }));
  }

  /** Which way, and how far, a circle has to move to get out of the islands. [0, 0] if it isn't touching any. */
  pushOut(x: number, y: number, r: number): [number, number] {
    if (!this.active || !this.layer.visible) return [0, 0];
    let px = 0, py = 0;
    for (const { img, poly } of this.islands) {
      if (!img.visible || !poly.length) continue;
      let near = Infinity, nx = 0, ny = 0, inside = false;
      poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length], ex = b.x - a.x, ey = b.y - a.y;
        const t = Math.max(0, Math.min(1, ((x - a.x) * ex + (y - a.y) * ey) / (ex * ex + ey * ey || 1)));
        const dx = x - a.x - ex * t, dy = y - a.y - ey * t, d = Math.hypot(dx, dy);
        if (d < near) [near, nx, ny] = [d, dx, dy];
        if (a.y > y !== b.y > y && x < a.x + ((y - a.y) / ey) * ex) inside = !inside;
      });
      const out = inside ? -(r + near) : r - near;
      if (!inside && out <= 0) continue;
      px += (nx / (near || 1)) * out;
      py += (ny / (near || 1)) * out;
    }
    return [px, py];
  }

  /** The hole nearest to where the island was shot, in world space. */
  nearestHole(island: Island, x: number, y: number): Pt {
    const holes = holesOf(island.kind).map((h) => toWorld(island, h));
    return holes.reduce((m, h) => (Math.hypot(h.x - x, h.y - y) < Math.hypot(m.x - x, m.y - y) ? h : m));
  }

  drawOutlines(g: Phaser.GameObjects.Graphics) {
    if (!this.active || !this.layer.visible) return;
    for (const isl of this.islands) {
      if (isl.img.visible && isl.poly.length) g.strokePoints(isl.poly.map((p) => new Phaser.Math.Vector2(p.x, p.y)), true);
    }
  }
}

function toWorld(isl: Island, p: Pt): Pt {
  const s = isl.img.displayWidth / ISLAND_W;
  const lx = (p.x - ISLAND_W / 2) * s, ly = (p.y - ISLAND_H / 2) * s;
  const c = Math.cos(isl.img.rotation), n = Math.sin(isl.img.rotation);
  return { x: isl.img.x + lx * c - ly * n, y: isl.img.y + lx * n + ly * c };
}

// ── Island shapes & textures ──────────────────────────────────────────────────

/** Floating rock, clockwise from the top left. The belly is fairly flat, so shots from below come mostly straight back. */
function islandShape(seed: number): Pt[] {
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const pts: Pt[] = [];
  for (let k = 0; k <= 8; k++) {
    pts.push({ x: 8 + ((ISLAND_W - 16) * k) / 8, y: 30 + (rnd() - 0.5) * 12 - (k > 2 && k < 6 ? 7 : 0) });
  }
  for (let k = 1; k < 10; k++) {
    const x = ISLAND_W - 8 - (k / 10) * (ISLAND_W - 16);
    const c = (x - ISLAND_W / 2) / (ISLAND_W / 2);
    pts.push({ x, y: 36 + Math.sqrt(Math.max(0, 1 - c * c)) * 88 + (rnd() - 0.5) * 12 });
  }
  return pts;
}

/** A tortilla chip, clockwise: a triangle with its corners snapped off. */
const CHIPS: Pt[][] = [
  [[118, 8], [142, 8], [236, 130], [226, 143], [34, 143], [24, 130]],
  [[36, 7], [224, 7], [236, 20], [142, 142], [118, 142], [24, 20]],
].map((pts) => pts.map(([x, y]) => ({ x, y })));

const SHAPES = [...Array.from({ length: ISLAND_KINDS }, (_, i) => islandShape(i)), ...CHIPS];

/** Paints the backdrops a few rows at a time: over a million dots, which froze a phone for a second when done in one go. */
function* paintBackdrops(textures: Phaser.Textures.TextureManager) {
  const n = 256 * ART;
  for (const th of Object.values(THEMES)) {
    const img = new ImageData(n, n);
    let i = 0;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const c = th.color(x / n, y / n);
        img.data[i++] = c[0];
        img.data[i++] = c[1];
        img.data[i++] = c[2];
        img.data[i++] = 255;
      }
      if (y % 8 === 7) yield;
    }
    const tex = textures.createCanvas(th.key, n, n)!;
    tex.getContext().putImageData(img, 0, 0);
    tex.refresh();
    yield;
  }
}

let painting: Generator | null = null;

/** Paints the backdrops in the background while the menus are open, so the first level starts without a pause. */
export function paintAhead(textures: Phaser.Textures.TextureManager) {
  painting ??= paintBackdrops(textures);
  const work = () => {
    const until = performance.now() + 4;
    while (performance.now() < until) if (painting!.next().done) return;
    setTimeout(work, 12);
  };
  setTimeout(work, 200);
}

function makeTextures(scene: Phaser.Scene) {
  // Finish whatever paintAhead hasn't got to yet
  painting ??= paintBackdrops(scene.textures);
  while (!painting.next().done);

  if (!scene.textures.exists(VIGNETTE)) {
    const tex = scene.textures.createCanvas(VIGNETTE, FIELD_W, FIELD_H)!;
    const ctx = tex.getContext();
    const grd = ctx.createRadialGradient(FIELD_W / 2, FIELD_H / 2, FIELD_H * 0.35, FIELD_W / 2, FIELD_H / 2, FIELD_W * 0.62);
    grd.addColorStop(0, 'rgba(0,0,0,0)');
    grd.addColorStop(1, 'rgba(0,0,0,0.75)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);
    tex.refresh();
  }

  SHAPES.forEach((shape, i) => {
    const key = `dimension-island-${i}`;
    if (scene.textures.exists(key)) return;
    const g = scene.add.graphics().setScale(ART);
    const pts = shape.map((p) => new Phaser.Math.Vector2(p.x, p.y));
    g.fillStyle(0x050208).fillPoints(pts, true);
    // Mirror edge: a glassy blue-white rim, so it looks like shots will bounce
    g.lineStyle(7, 0x3f6f9f).strokePoints(pts, true, true);
    g.lineStyle(3, 0xdff6ff).strokePoints(pts, true, true);
    // Alien holes
    for (const h of holesOf(i)) {
      g.fillStyle(0x8a3fd0).fillEllipse(h.x, h.y, 36, 24);
      g.fillStyle(0x24073d).fillEllipse(h.x, h.y + 2, 28, 17);
    }
    g.generateTexture(key, ISLAND_W * ART, ISLAND_H * ART);
    g.destroy();
  });
}

function hsl(h: number, s: number, l: number): [number, number, number] {
  const a = s * Math.min(l, 1 - l);
  const part = (n: number) => {
    const k = (n + (((h % 1) + 1) % 1) * 12) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [part(0), part(8), part(4)];
}
