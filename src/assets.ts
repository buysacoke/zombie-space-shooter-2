import Phaser from 'phaser';

// ── Drop-in art ───────────────────────────────────────────────────────────────
// Any image saved as assets/sprites/<name>.png (or .webp/.jpg) replaces the
// placeholder with the same name. Images are scaled to fit the game object, so
// any size works — square, transparent-background PNGs look best.

export const SPRITES: Record<string, string> = {
  ship: 'Player ship, nose pointing up',
  zombie: 'Regular zombie (1 hit)',
  'zombie-armored': 'Armored zombie (3 hits)',
  boss: 'Boss 1: The Original — mouth in the lower part of the image',
  laser: 'Player laser bolt, pointing up',
  'boss-laser': 'Boss laser blast',
  'powerup-speed': 'Speed power-up icon',
  'powerup-multishot': 'Multi-shot power-up icon',
  'powerup-hammer': 'Hammer power-up icon',
  'powerup-cheeseburger': 'Cheeseburger power-up icon (rare: one of every power-up)',
  hammer: 'Hammer that slams down on zombies',
  background: 'Space background (fills the screen)',
  'background-boss': 'Boss dimension background (replaces the rainbow; islands still float over it)',
  'boss-island': 'One black floating island for the boss dimension (transparent PNG)',
};

function byName(urls: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [path, url] of Object.entries(urls)) {
    const name = path.split('/').pop()!.replace(/\.[^.]+$/, '');
    out[name] = url;
  }
  return out;
}

export const SPRITE_URLS = byName(
  import.meta.glob('../assets/sprites/*.{png,webp,jpg,jpeg}', {
    eager: true,
    query: '?url',
    import: 'default',
  }) as Record<string, string>,
);

export const AUDIO_URLS = byName(
  import.meta.glob('../assets/audio/*.{mp3,wav,ogg,m4a}', {
    eager: true,
    query: '?url',
    import: 'default',
  }) as Record<string, string>,
);

/** Scale an image to fit inside a w×h box, keeping its proportions. */
export function fit<O extends Phaser.GameObjects.Image>(img: O, w: number, h = w): O {
  img.setScale(Math.min(w / img.width, h / img.height));
  return img;
}

// Where the boss's mouth is, as a fraction of its radius below center.
// Barfed zombies come out here.
export const BOSS_MOUTH_Y = 0.42;

// ── Placeholder art ───────────────────────────────────────────────────────────
// Drawn at 2× and scaled down for crisp edges.

type G = Phaser.GameObjects.Graphics;

const DRAW: Record<string, [number, number, (g: G) => void]> = {
  ship: [88, 112, (g) => {
    const w = 88, h = 112, c = w / 2;
    g.fillStyle(0xffaa22, 0.9).fillTriangle(c - 12, h - 18, c + 12, h - 18, c, h);
    g.fillStyle(0x2f5f96).fillTriangle(c, 34, 0, h - 22, w, h - 22);
    g.fillStyle(0xff3355).fillRect(2, h - 34, 8, 12).fillRect(w - 10, h - 34, 8, 12);
    g.fillStyle(0xd6dee8).fillTriangle(c, 0, c - 17, h - 16, c + 17, h - 16);
    g.fillStyle(0x8b97a6).fillRect(c - 17, h - 22, 34, 6);
    g.fillStyle(0x33ddff).fillEllipse(c, 46, 14, 28);
    g.fillStyle(0xffffff, 0.7).fillEllipse(c - 2, 40, 4, 10);
  }],

  zombie: [88, 88, (g) => drawZombie(g, false)],
  'zombie-armored': [88, 88, (g) => drawZombie(g, true)],

  boss: [260, 260, (g) => {
    const c = 130;
    g.fillStyle(0x0d260a).fillCircle(c, c, 129);
    g.fillStyle(0x4f8a2e).fillCircle(c, c, 122);
    g.fillStyle(0x3e7023).fillCircle(78, 60, 26).fillCircle(190, 170, 20).fillCircle(200, 70, 14);
    // veins
    g.lineStyle(3, 0x7a2a4a, 0.8);
    g.lineBetween(30, 120, 55, 105).lineBetween(55, 105, 60, 80).lineBetween(225, 130, 205, 118);
    // eyes
    g.fillStyle(0xf2e86b).fillCircle(86, 102, 27).fillCircle(174, 102, 27);
    g.fillStyle(0xcc1111).fillCircle(90, 106, 12).fillCircle(170, 106, 12);
    g.fillStyle(0x000000).fillCircle(90, 106, 5).fillCircle(170, 106, 5);
    // brows
    g.fillStyle(0x1f3d10).fillTriangle(50, 62, 120, 84, 116, 68).fillTriangle(210, 62, 140, 84, 144, 68);
    // mouth
    g.fillStyle(0x1a0000).fillEllipse(c, 186, 128, 56);
    g.fillStyle(0x5a0a0a).fillEllipse(c, 196, 80, 22);
    g.fillStyle(0xf4f0d8);
    for (let i = 0; i < 7; i++) {
      const x = 76 + i * 18;
      g.fillTriangle(x, 162, x + 14, 162, x + 7, 180);
    }
    for (let i = 0; i < 5; i++) {
      const x = 90 + i * 18;
      g.fillTriangle(x, 212, x + 14, 212, x + 7, 198);
    }
    // drool
    g.fillStyle(0x9cff5a, 0.85).fillRect(176, 200, 6, 30).fillCircle(179, 232, 6);
  }],

  laser: [8, 40, (g) => {
    g.fillStyle(0x66ffcc, 0.35).fillRect(0, 0, 8, 40);
    g.fillStyle(0xd8fff2).fillRect(2, 0, 4, 40);
  }],

  'boss-laser': [28, 28, (g) => {
    g.fillStyle(0xff6600, 0.4).fillCircle(14, 14, 14);
    g.fillStyle(0xffaa33).fillCircle(14, 14, 8);
    g.fillStyle(0xffffff).fillCircle(14, 14, 3);
  }],

  'powerup-speed': [80, 80, (g) => {
    pickupBase(g, 0x33aaff);
    g.fillStyle(0xffffff).fillTriangle(40, 14, 22, 36, 58, 36).fillTriangle(40, 36, 22, 58, 58, 58);
    g.fillStyle(0x0a2a44).fillTriangle(40, 30, 30, 40, 50, 40);
  }],

  'powerup-multishot': [80, 80, (g) => {
    pickupBase(g, 0xff9933);
    g.lineStyle(6, 0xffffff);
    g.lineBetween(40, 62, 40, 18).lineBetween(40, 62, 20, 24).lineBetween(40, 62, 60, 24);
    g.fillStyle(0xffffff).fillCircle(40, 16, 5).fillCircle(19, 22, 5).fillCircle(61, 22, 5);
  }],

  'powerup-hammer': [80, 80, (g) => {
    pickupBase(g, 0xbb66ff);
    drawHammer(g, 40, 40, 0.75);
  }],

  'powerup-cheeseburger': [80, 80, (g) => {
    pickupBase(g, 0xffd84a);
    // Top bun + sesame seeds
    g.fillStyle(0xe0952f).fillEllipse(40, 30, 44, 26).fillRect(18, 30, 44, 6);
    g.fillStyle(0xfff2c8).fillEllipse(32, 24, 4, 2.5).fillEllipse(44, 21, 4, 2.5).fillEllipse(50, 28, 4, 2.5).fillEllipse(37, 30, 4, 2.5);
    // Lettuce, cheese, patty
    g.fillStyle(0x5fd13a).fillRoundedRect(16, 36, 48, 6, 3);
    g.fillStyle(0xffd21f).fillTriangle(18, 41, 62, 41, 44, 51).fillRect(18, 41, 44, 4);
    g.fillStyle(0x6b3a1e).fillRoundedRect(18, 44, 44, 9, 4);
    // Bottom bun
    g.fillStyle(0xe0952f).fillRoundedRect(19, 53, 42, 9, 4);
  }],

  hammer: [96, 96, (g) => drawHammer(g, 48, 48, 1.2)],
};

function pickupBase(g: G, color: number) {
  g.fillStyle(color, 0.35).fillCircle(40, 40, 40);
  g.fillStyle(0x111122).fillCircle(40, 40, 33);
  g.lineStyle(5, color).strokeCircle(40, 40, 33);
}

function drawHammer(g: G, cx: number, cy: number, s: number) {
  g.fillStyle(0x8b5a2b).fillRect(cx - 4 * s, cy - 8 * s, 8 * s, 40 * s);
  g.fillStyle(0x6b6f78).fillRoundedRect(cx - 24 * s, cy - 26 * s, 48 * s, 22 * s, 4 * s);
  g.fillStyle(0xb8bec8).fillRect(cx - 22 * s, cy - 24 * s, 44 * s, 5 * s);
}

function drawZombie(g: G, armored: boolean) {
  g.fillStyle(0x0b2a0b).fillCircle(44, 44, 43);
  g.fillStyle(0x5f9e3a).fillCircle(44, 44, 40);
  g.fillStyle(0x4a7f2c).fillCircle(28, 24, 10).fillCircle(62, 62, 8);
  g.fillStyle(0x111111).fillCircle(30, 40, 10).fillCircle(58, 40, 10);
  g.fillStyle(0xff2a2a).fillCircle(31, 41, 4).fillCircle(57, 41, 4);
  g.fillStyle(0x220000).fillRect(26, 56, 36, 12);
  g.fillStyle(0xf4f0d8).fillRect(28, 56, 6, 6).fillRect(38, 56, 6, 5).fillRect(48, 56, 6, 6).fillRect(56, 62, 5, 6);
  g.lineStyle(2, 0x1a1a1a).lineBetween(50, 14, 66, 22).lineBetween(54, 12, 52, 20).lineBetween(60, 15, 58, 23);
  if (armored) {
    g.fillStyle(0x7d8590).fillRoundedRect(8, 4, 72, 26, 10);
    g.fillStyle(0xaab2bd).fillRect(12, 8, 64, 4);
    g.fillStyle(0x3a3f47).fillCircle(16, 22, 3).fillCircle(44, 24, 3).fillCircle(72, 22, 3);
    g.fillStyle(0x7d8590).fillRoundedRect(0, 48, 16, 28, 5).fillRoundedRect(72, 48, 16, 28, 5);
    g.fillStyle(0x3a3f47).fillCircle(8, 56, 2.5).fillCircle(80, 56, 2.5);
  }
}

/** Create placeholder textures for any sprite that wasn't dropped into assets/sprites. */
export function makePlaceholders(scene: Phaser.Scene) {
  for (const [key, [w, h, draw]] of Object.entries(DRAW)) {
    if (scene.textures.exists(key)) continue;
    const g = scene.add.graphics();
    draw(g);
    g.generateTexture(key, w, h);
    g.destroy();
  }

  // Effect textures (never swapped)
  const fx: [string, number, (g: G) => void][] = [
    ['spark', 8, (g) => g.fillStyle(0xffffff).fillCircle(4, 4, 4)],
    ['goo', 14, (g) => g.fillStyle(0xffffff).fillCircle(7, 7, 7)],
    ['star', 3, (g) => g.fillStyle(0xffffff).fillRect(0, 0, 3, 3)],
    ['ring', 64, (g) => g.lineStyle(4, 0xffffff).strokeCircle(32, 32, 29)],
  ];
  for (const [key, size, draw] of fx) {
    if (scene.textures.exists(key)) continue;
    const g = scene.add.graphics();
    draw(g);
    g.generateTexture(key, size, size);
    g.destroy();
  }
}
