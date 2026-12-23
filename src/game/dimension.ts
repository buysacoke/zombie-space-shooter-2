import Phaser from 'phaser';
import { HEIGHT, WIDTH } from '../config';

// ── The Boss Dimension ────────────────────────────────────────────────────────
// Boss waves pull the player out of normal space into rainbow space with black
// islands floating through it (design/IDEAS.md). Everything here is drawn in
// code. Drop-ins: assets/sprites/background-boss.png replaces the rainbow, and
// assets/sprites/boss-island.png replaces the island shapes.

const RAINBOW = 'dimension-rainbow';
const VIGNETTE = 'dimension-vignette';
const ISLANDS = ['dimension-island-0', 'dimension-island-1', 'dimension-island-2', 'dimension-island-3'];

interface Island {
  img: Phaser.GameObjects.Image;
  y: number;
  speed: number;
  phase: number;
  spin: number;
}

export class BossDimension {
  private scene: Phaser.Scene;
  private layer: Phaser.GameObjects.Container;
  private rainbow: Phaser.GameObjects.TileSprite | null = null;
  private shimmer: Phaser.GameObjects.TileSprite | null = null;
  private islands: Island[] = [];
  private t = 0;
  active = false;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    makeTextures(scene);
    const items: Phaser.GameObjects.GameObject[] = [];

    if (scene.textures.exists('background-boss')) {
      const bg = scene.add.image(WIDTH / 2, HEIGHT / 2, 'background-boss');
      bg.setScale(Math.max(WIDTH / bg.width, HEIGHT / bg.height));
      items.push(bg);
    } else {
      this.rainbow = scene.add.tileSprite(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, RAINBOW).setTileScale(2.6);
      // A second, bigger copy drifting the other way makes the colors swirl.
      this.shimmer = scene.add.tileSprite(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, RAINBOW)
        .setTileScale(4.2).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD);
      items.push(this.rainbow, this.shimmer);
    }
    // Darken a little so zombies and lasers stay easy to read.
    items.push(scene.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x000000, 0.38));

    // Sparkles
    for (let i = 0; i < 40; i++) {
      const s = scene.add.image(Math.random() * WIDTH, Math.random() * HEIGHT, 'star').setAlpha(0.8);
      scene.tweens.add({ targets: s, alpha: 0.1, duration: 400 + Math.random() * 900, yoyo: true, repeat: -1, delay: Math.random() * 1000 });
      items.push(s);
    }

    // Black floating islands, back (small, slow) to front (big, faster)
    const custom = scene.textures.exists('boss-island');
    for (let i = 0; i < 8; i++) {
      const depth = i / 7;
      const key = custom ? 'boss-island' : ISLANDS[i % ISLANDS.length];
      const img = scene.add.image(Math.random() * WIDTH, 0, key);
      const w = 90 + depth * 170;
      img.setScale(w / img.width).setFlipX(Math.random() < 0.5);
      const y = (i / 8) * (HEIGHT + 300) - 150;
      this.islands.push({ img, y, speed: 10 + depth * 26, phase: Math.random() * Math.PI * 2, spin: (Math.random() - 0.5) * 6 });
      items.push(img);
    }

    items.push(scene.add.image(WIDTH / 2, HEIGHT / 2, VIGNETTE));

    this.layer = scene.add.container(0, 0, items).setDepth(-80).setAlpha(0).setVisible(false);
  }

  /** Warp from normal space into the dimension. */
  enter(stars: { setAlpha: (a: number) => void; streak: (on: boolean) => void }) {
    if (this.active) return;
    this.active = true;
    const cam = this.scene.cameras.main;
    stars.streak(true);
    cam.zoomTo(1.06, 450, 'Sine.easeIn');
    this.scene.time.delayedCall(450, () => {
      cam.flash(450, 255, 255, 255);
      cam.zoomTo(1, 350, 'Back.easeOut');
      stars.streak(false);
      stars.setAlpha(0);
      this.layer.setVisible(true).setAlpha(1);
    });
  }

  /** Warp back to normal space (after the boss and its barf zombies are beaten). */
  exit(stars: { setAlpha: (a: number) => void; streak: (on: boolean) => void }) {
    if (!this.active) return;
    this.active = false;
    const cam = this.scene.cameras.main;
    cam.flash(500, 255, 255, 255);
    this.layer.setAlpha(0).setVisible(false);
    stars.setAlpha(1);
    stars.streak(true);
    this.scene.time.delayedCall(500, () => stars.streak(false));
  }

  update(dt: number) {
    if (!this.layer.visible) return;
    this.t += dt;
    if (this.rainbow) {
      this.rainbow.tilePositionX += 18 * dt;
      this.rainbow.tilePositionY -= 32 * dt;
    }
    if (this.shimmer) {
      this.shimmer.tilePositionX -= 26 * dt;
      this.shimmer.tilePositionY += 12 * dt;
    }
    for (const isl of this.islands) {
      isl.y += isl.speed * dt;
      const h = isl.img.displayHeight;
      if (isl.y > HEIGHT + h) {
        isl.y = -h;
        isl.img.x = Math.random() * WIDTH;
      }
      isl.img.y = isl.y + Math.sin(this.t * 0.8 + isl.phase) * 6;
      isl.img.angle = Math.sin(this.t * 0.5 + isl.phase) * isl.spin;
    }
  }
}

// ── Textures ──────────────────────────────────────────────────────────────────

function makeTextures(scene: Phaser.Scene) {
  if (!scene.textures.exists(RAINBOW)) {
    // Diagonal rainbow bands that tile seamlessly (period divides 256 in x and y).
    const n = 256;
    const tex = scene.textures.createCanvas(RAINBOW, n, n)!;
    const ctx = tex.getContext();
    const img = ctx.createImageData(n, n);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const wave = Math.sin((y / n) * Math.PI * 4) * 0.06;
        const h = (((x + y) / n + wave) % 1 + 1) % 1;
        const [r, g, b] = hsl(h, 0.85, 0.52);
        const i = (y * n + x) * 4;
        img.data[i] = r;
        img.data[i + 1] = g;
        img.data[i + 2] = b;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    tex.refresh();
  }

  if (!scene.textures.exists(VIGNETTE)) {
    const tex = scene.textures.createCanvas(VIGNETTE, WIDTH, HEIGHT)!;
    const ctx = tex.getContext();
    const grd = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, HEIGHT * 0.35, WIDTH / 2, HEIGHT / 2, WIDTH * 0.62);
    grd.addColorStop(0, 'rgba(0,0,0,0)');
    grd.addColorStop(1, 'rgba(0,0,0,0.75)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    tex.refresh();
  }

  ISLANDS.forEach((key, i) => {
    if (scene.textures.exists(key)) return;
    const w = 260, h = 170;
    const g = scene.add.graphics();
    const pts = islandShape(w, h, i);
    // Rim light picks up the rainbow, then the solid black rock on top.
    g.fillStyle(0xffffff, 0.5).fillPoints(pts.map((p) => new Phaser.Math.Vector2(p.x, p.y + 3)), true);
    g.fillStyle(0xff66ff, 0.6).fillPoints(pts.map((p) => new Phaser.Math.Vector2(p.x, p.y - 2)), true);
    g.fillStyle(0x050208).fillPoints(pts, true);
    // A few tiny rocks floating under it
    g.fillStyle(0x050208);
    for (let k = 0; k < 3; k++) g.fillCircle(w * (0.3 + k * 0.2) + (i * 7) % 11, h - 14 + (k % 2) * 8, 4 + (k % 2) * 2);
    g.generateTexture(key, w, h);
    g.destroy();
  });
}

/** Floating-rock silhouette: lumpy flat top, jagged underside tapering to a point. */
function islandShape(w: number, h: number, seed: number): Phaser.Math.Vector2[] {
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const pts: Phaser.Math.Vector2[] = [];
  const top = 34;
  const steps = 9;
  for (let k = 0; k <= steps; k++) {
    const x = 10 + ((w - 20) * k) / steps;
    pts.push(new Phaser.Math.Vector2(x, top + (rnd() - 0.5) * 16 - (k > 2 && k < 6 ? 8 : 0)));
  }
  const tipX = w * (0.4 + rnd() * 0.2);
  const under = 8;
  for (let k = 1; k < under; k++) {
    const f = k / under;
    // Right half sweeps down to the tip, left half back up.
    const x = (w - 14) - f * (w - 28);
    const depthAt = 1 - Math.abs(x - tipX) / (w / 2);
    const y = top + 14 + depthAt * (h - top - 40) + (rnd() - 0.5) * 22;
    pts.push(new Phaser.Math.Vector2(x, y));
  }
  return pts;
}

function hsl(h: number, s: number, l: number): [number, number, number] {
  const c = Phaser.Display.Color.HSLToColor(h, s, l);
  return [c.red, c.green, c.blue];
}
