import Phaser from 'phaser';
import { PHONE, RES } from './config';
import { OUTLINE, ZOMBIE_ART } from './zombieArt';

// ── Drop-in art ───────────────────────────────────────────────────────────────
// Any image saved as assets/sprites/<name>.png (or .webp/.jpg) replaces the
// placeholder with the same name. Images are scaled to fit the game object, so
// any size works — square, transparent-background PNGs look best.

export const SPRITES: Record<string, string> = {
  ship: 'Player ship, nose pointing up',
  zombie: 'Regular zombie (1 hit)',
  'zombie-armored': 'Armored zombie (3 hits)',
  'zombie-runner': 'Runner: fast and weak',
  'zombie-dodger': 'Dodger: jumps away from lasers',
  'zombie-lunger': 'Lunger: shakes, then dashes',
  'zombie-thief': 'Thief: steals power-ups',
  'zombie-spitter': 'Spitter: spits goo from far away',
  'zombie-robot': 'Robot suit: big, slow and tough',
  'zombie-splitter': 'Splitter: bursts into two mini zombies',
  'zombie-mini': 'Mini zombie from a Splitter',
  'zombie-exploder': 'Exploder: blows up when shot',
  'zombie-screamer': 'Screamer: makes every zombie attack',
  'zombie-shield': 'Shield zombie (without its door)',
  'shield-door': 'The door the shield zombie hides behind, seen edge-on, wide',
  alien: 'Alien that pops out of the mirror islands',
  boss: 'Boss 1: The Original — mouth in the lower part of the image',
  'boss-goo': 'Boss 2: Big Goo (your own image replaces the spinning eyes too)',
  'goo-blob': 'Goo that Big Goo throws',
  'goo-puddle': 'Sticky puddle',
  'boss-mothership': 'Boss 3: Zombie Mothership, a wide saucer with its belly hatch at the bottom',
  'boss-mothership-core': 'Zombie Mothership after its armor blows off (glowing core)',
  pod: 'Pod the Mothership drops; hatches into a zombie',
  'boss-zombipede': 'Boss 4: Zombipede head',
  'zombipede-segment': 'One piece of the Zombipede body, heading right',
  missile: 'Homing missile, pointing up',
  laser: 'Player laser bolt, pointing up',
  'boss-laser': 'Boss laser blast',
  'powerup-speed': 'Speed power-up icon',
  'powerup-multishot': 'Multi-shot power-up icon',
  'powerup-hammer': 'Hammer power-up icon',
  'powerup-cheeseburger': 'Cheeseburger power-up icon (rare: one of every power-up)',
  'powerup-hypno': 'Hypno Ring power-up icon (the rarest)',
  'hypno-ring': 'Hypno Ring around the ship (the game spins it)',
  hammer: 'Hammer that slams down on zombies',
  background: 'Space background (fills the screen)',
  'background-boss': 'Boss dimension background (replaces every boss backdrop; islands still float over it)',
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

/** Second animation frame (chomp, blink). Dropped-in sprites have only one frame, so they keep it. */
export const altFrame = (key: string) => (SPRITE_URLS[key] ? key : `${key}-b`);

// Where the boss's mouth is, as a fraction of its radius below center.
// Barfed zombies come out here.
export const BOSS_MOUTH_Y = 0.42;

// ── Placeholder art ───────────────────────────────────────────────────────────
// Drawn bigger than shown for crisp edges, and with twice the detail on sharp screens.
// So never set an image's scale directly: use fit(), or work from its width.
export const ART = PHONE || RES > 1.4 ? 2 : 1;

type G = Phaser.GameObjects.Graphics;

const DRAW: Record<string, [number, number, (g: G) => void]> = {
  ship: [88, 112, (g) => {
    const w = 88, h = 112, c = w / 2;
    g.lineStyle(8, OUTLINE).strokeTriangle(c, 36, 6, h - 24, w - 6, h - 24).strokeTriangle(c, 8, c - 17, h - 12, c + 17, h - 12);
    g.fillStyle(OUTLINE).fillRoundedRect(1, h - 42, 14, 22, 4).fillRoundedRect(w - 15, h - 42, 14, 22, 4);
    g.fillStyle(0x2f5f96).fillTriangle(c, 36, 6, h - 24, w - 6, h - 24);
    g.fillStyle(0x4d86c6).fillTriangle(c, 36, 6, h - 24, c, h - 40);
    g.fillStyle(0xff3355).fillRect(4, h - 39, 8, 16).fillRect(w - 12, h - 39, 8, 16);
    g.fillStyle(0xd6dee8).fillTriangle(c, 8, c - 17, h - 12, c + 17, h - 12);
    g.fillStyle(0x8b97a6).fillRect(c - 15, h - 20, 30, 6);
    g.fillStyle(0x33ddff).fillEllipse(c, 46, 14, 28);
    g.fillStyle(0xffffff, 0.7).fillEllipse(c - 2, 40, 4, 10);
  }],

  // Engine flame, drawn separately so it can flicker
  flame: [28, 44, (g) => {
    g.fillStyle(0xff7a1a, 0.9).fillTriangle(1, 0, 27, 0, 14, 44);
    g.fillStyle(0xffe27a).fillTriangle(7, 0, 21, 0, 14, 26);
  }],

  zombie: [88, 88, (g) => drawZombie(g, false, false)],
  'zombie-b': [88, 88, (g) => drawZombie(g, false, true)],
  'zombie-armored': [88, 88, (g) => drawZombie(g, true, false)],
  'zombie-armored-b': [88, 88, (g) => drawZombie(g, true, true)],
  alien: [88, 88, (g) => drawAlien(g, false)],
  'alien-b': [88, 88, (g) => drawAlien(g, true)],

  boss: [260, 260, (g) => drawBoss(g, false)],
  'boss-b': [260, 260, (g) => drawBoss(g, true)],

  'boss-goo': [260, 260, (g) => drawGoo(g)],
  // Big Goo's hypnotic eye; the game spins it
  'goo-eye': [96, 96, (g) => {
    g.fillStyle(OUTLINE).fillCircle(48, 48, 47);
    g.fillStyle(0xfdf6ff).fillCircle(48, 48, 41);
    spiral(g, 48, 37, 2.5, 5.5);
    g.fillStyle(OUTLINE).fillCircle(48, 48, 6);
  }],
  'goo-blob': [56, 56, (g) => {
    g.fillStyle(0x16380c).fillCircle(28, 28, 27);
    g.fillStyle(0x7ed62f).fillCircle(28, 28, 22);
    g.fillStyle(0xd8ff8a).fillEllipse(21, 19, 13, 8);
  }],
  'goo-puddle': [200, 200, (g) => {
    const blob = (r: number) => Array.from({ length: 40 }, (_, i) => {
      const a = (i / 40) * Math.PI * 2, d = r * (1 + 0.09 * Math.sin(a * 5) + 0.05 * Math.sin(a * 3 + 1));
      return new Phaser.Math.Vector2(100 + Math.cos(a) * d, 100 + Math.sin(a) * d);
    });
    g.fillStyle(0x16380c).fillPoints(blob(87), true);
    g.fillStyle(0x5fae22).fillPoints(blob(80), true);
    g.fillStyle(0x8fe03a).fillEllipse(80, 78, 62, 34).fillCircle(136, 120, 13).fillCircle(84, 138, 8);
  }],

  'boss-mothership': [340, 240, (g) => drawMothership(g, false)],
  'boss-mothership-core': [340, 240, (g) => drawMothership(g, true)],
  pod: [64, 76, (g) => {
    g.fillStyle(OUTLINE).fillEllipse(32, 38, 62, 74);
    g.fillStyle(0x3f7a2a).fillEllipse(32, 38, 52, 64);
    g.fillStyle(0x6fb03e).fillEllipse(26, 30, 30, 38);
    g.lineStyle(3, 0x7a2a4a).lineBetween(12, 50, 24, 58).lineBetween(24, 58, 38, 54).lineBetween(44, 16, 52, 28);
    // Something is looking out through the crack
    g.fillStyle(0xffb02e).fillEllipse(32, 38, 38, 15);
    g.fillStyle(0x1a0a00).fillEllipse(32, 38, 32, 10);
    g.fillStyle(0xff2a2a).fillCircle(24, 38, 4).fillCircle(40, 38, 4);
  }],

  laser: [8, 40, (g) => {
    g.fillStyle(0x66ffcc, 0.35).fillRect(0, 0, 8, 40);
    g.fillStyle(0xd8fff2).fillRect(2, 0, 4, 40);
  }],

  missile: [28, 52, (g) => {
    g.fillStyle(0xffb02e, 0.9).fillTriangle(9, 40, 19, 40, 14, 52);
    g.fillStyle(OUTLINE).fillEllipse(14, 22, 20, 42).fillTriangle(0, 42, 14, 24, 28, 42);
    g.fillStyle(0xff4f6a).fillTriangle(3, 40, 14, 27, 25, 40);
    g.fillStyle(0xf2f6ff).fillEllipse(14, 22, 13, 35);
    g.fillStyle(0xff4f6a).fillEllipse(14, 10, 10, 12);
    g.fillStyle(0x66ffcc).fillCircle(14, 22, 4);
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

  'powerup-hypno': [80, 80, (g) => {
    pickupBase(g, 0xff2fa0);
    g.fillStyle(0xfdf6ff).fillCircle(40, 40, 26);
    spiral(g, 40, 24, 2, 4.5);
  }],
  // The aura around the ship; the game spins and grows it
  'hypno-ring': [400, 400, (g) => {
    g.fillStyle(0x7a1fd0, 0.16).fillCircle(200, 200, 194);
    spiral(g, 200, 186, 2.5, 9, 0.5);
    g.lineStyle(12, 0xff2fa0, 0.95).strokeCircle(200, 200, 192);
    g.lineStyle(4, 0xffffff, 0.9).strokeCircle(200, 200, 192);
  }],

  hammer: [96, 96, (g) => drawHammer(g, 48, 48, 1.2)],

  ...ZOMBIE_ART,
};

/** The hypno look: two arms, purple and pink, winding out from the center. */
function spiral(g: G, c: number, maxR: number, turns: number, width: number, alpha = 1) {
  for (const [start, color] of [[0, 0x7a1fd0], [Math.PI, 0xff2fa0]]) {
    const pts = Array.from({ length: 90 }, (_, i) => {
      const a = start + (i / 89) * Math.PI * 2 * turns, r = 1 + (i / 89) * maxR;
      return new Phaser.Math.Vector2(c + Math.cos(a) * r, c + Math.sin(a) * r);
    });
    g.lineStyle(width, color, alpha).strokePoints(pts);
  }
}

function pickupBase(g: G, color: number) {
  g.fillStyle(OUTLINE).fillCircle(40, 40, 40);
  g.fillStyle(0x111122).fillCircle(40, 40, 33);
  g.lineStyle(5, color).strokeCircle(40, 40, 33);
}

function drawHammer(g: G, cx: number, cy: number, s: number) {
  g.fillStyle(OUTLINE).fillRect(cx - 7 * s, cy - 8 * s, 14 * s, 43 * s).fillRoundedRect(cx - 27 * s, cy - 29 * s, 54 * s, 28 * s, 6 * s);
  g.fillStyle(0x8b5a2b).fillRect(cx - 4 * s, cy - 8 * s, 8 * s, 40 * s);
  g.fillStyle(0x6b6f78).fillRoundedRect(cx - 24 * s, cy - 26 * s, 48 * s, 22 * s, 4 * s);
  g.fillStyle(0xb8bec8).fillRect(cx - 22 * s, cy - 24 * s, 44 * s, 5 * s);
}

function drawZombie(g: G, armored: boolean, open: boolean) {
  g.fillStyle(0x0b2a0b).fillCircle(44, 44, 43);
  g.fillStyle(0x5f9e3a).fillCircle(44, 44, 40);
  g.fillStyle(0x4a7f2c).fillCircle(28, 24, 10).fillCircle(62, 62, 8);
  g.fillStyle(0x111111).fillCircle(30, 40, 10).fillCircle(58, 40, 10);
  g.fillStyle(0xff2a2a).fillCircle(31, 41, 4).fillCircle(57, 41, 4);
  g.fillStyle(0x220000).fillRect(26, 56, 36, open ? 20 : 12);
  g.fillStyle(0xf4f0d8).fillRect(28, 56, 6, 6).fillRect(38, 56, 6, 5).fillRect(48, 56, 6, 6).fillRect(56, open ? 70 : 62, 5, 6);
  g.lineStyle(2, 0x1a1a1a).lineBetween(50, 14, 66, 22).lineBetween(54, 12, 52, 20).lineBetween(60, 15, 58, 23);
  if (armored) {
    g.fillStyle(OUTLINE).fillRoundedRect(5, 1, 78, 32, 12).fillRoundedRect(0, 45, 19, 34, 7).fillRoundedRect(69, 45, 19, 34, 7);
    g.fillStyle(0x7d8590).fillRoundedRect(8, 4, 72, 26, 10);
    g.fillStyle(0xaab2bd).fillRect(12, 8, 64, 4);
    g.fillStyle(0x3a3f47).fillCircle(16, 22, 3).fillCircle(44, 24, 3).fillCircle(72, 22, 3);
    g.fillStyle(0x7d8590).fillRoundedRect(3, 48, 13, 28, 4).fillRoundedRect(72, 48, 13, 28, 4);
    g.fillStyle(0x3a3f47).fillCircle(8, 56, 2.5).fillCircle(80, 56, 2.5);
  }
}

function drawBoss(g: G, blink: boolean) {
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
  if (blink) {
    g.fillStyle(0x3e7023).fillCircle(86, 102, 27).fillCircle(174, 102, 27);
    g.lineStyle(5, 0x1f3d10).lineBetween(62, 108, 110, 108).lineBetween(150, 108, 198, 108);
  }
}

function drawGoo(g: G) {
  const blob = (r: number) => Array.from({ length: 60 }, (_, i) => {
    const a = (i / 60) * Math.PI * 2, d = r * (1 + 0.05 * Math.sin(a * 6) + 0.04 * Math.sin(a * 4 + 2));
    return new Phaser.Math.Vector2(130 + Math.cos(a) * d, 130 + Math.sin(a) * d);
  });
  g.fillStyle(0x16380c).fillPoints(blob(118), true);
  g.fillStyle(0x6cc62a).fillPoints(blob(110), true);
  g.fillStyle(0x8fe03a, 0.8).fillEllipse(118, 100, 170, 130);
  // Zombies and bones it has swallowed
  for (const [x, y, s] of [[44, 160, 17], [214, 150, 15], [130, 40, 15]]) {
    g.fillStyle(0x3f8a1c).fillCircle(x, y, s);
    g.fillStyle(0x16380c).fillCircle(x - s * 0.35, y - s * 0.15, s * 0.22).fillCircle(x + s * 0.35, y - s * 0.15, s * 0.22);
    g.fillRect(x - s * 0.4, y + s * 0.35, s * 0.8, s * 0.2);
  }
  for (const [x, y] of [[70, 208], [178, 42], [186, 206]]) {
    g.fillStyle(0xeef7d0, 0.9).fillRect(x - 12, y - 3, 24, 6);
    g.fillCircle(x - 12, y - 4, 5).fillCircle(x - 12, y + 4, 5).fillCircle(x + 12, y - 4, 5).fillCircle(x + 12, y + 4, 5);
  }
  // Wide drippy grin
  g.fillStyle(0x16380c).fillEllipse(130, 184, 112, 46);
  g.fillStyle(0x2c0a34).fillEllipse(130, 186, 98, 34);
  g.fillStyle(0x8fe03a).fillRect(98, 168, 9, 20).fillCircle(102, 188, 5).fillRect(128, 166, 10, 28).fillCircle(133, 194, 5).fillRect(157, 168, 8, 16).fillCircle(161, 184, 4);
  // Shine
  g.fillStyle(0xf2ffd0, 0.9).fillEllipse(78, 54, 34, 15).fillCircle(54, 76, 6);
}

function drawMothership(g: G, core: boolean) {
  const c = 170;
  // Belly hatch
  g.fillStyle(OUTLINE).fillEllipse(c, 188, 142, 74);
  g.fillStyle(0x4a4f58).fillEllipse(c, 188, 128, 62);
  g.fillStyle(0xb6ff3a).fillEllipse(c, 198, 92, 34);
  g.fillStyle(0xf4ffd0).fillEllipse(c, 200, 54, 16);
  // Glass dome with the zombie pilot inside
  g.fillStyle(OUTLINE).fillEllipse(c, 84, 162, 152);
  g.fillStyle(0x1c5f78).fillEllipse(c, 84, 148, 138);
  g.fillStyle(0x0b2a0b).fillCircle(c, 74, 44);
  g.fillStyle(0x5f9e3a).fillCircle(c, 74, 40);
  g.fillStyle(0x4a7f2c).fillCircle(c - 18, 50, 9);
  g.fillStyle(0x111111).fillCircle(c - 15, 68, 11).fillCircle(c + 15, 68, 11);
  g.fillStyle(0xff2a2a).fillCircle(c - 14, 70, 5).fillCircle(c + 14, 70, 5);
  g.fillStyle(0x220000).fillRect(c - 20, 86, 40, 11);
  g.fillStyle(0xf4f0d8).fillRect(c - 16, 86, 7, 6).fillRect(c - 2, 86, 7, 5).fillRect(c + 11, 86, 6, 6);
  g.fillStyle(0xcff6ff, 0.55).fillEllipse(c - 44, 48, 18, 40);
  // Saucer: rusty metal, patched with zombie flesh
  g.fillStyle(OUTLINE).fillEllipse(c, 142, 338, 112);
  g.fillStyle(0x7a3f22).fillEllipse(c, 142, 324, 98);
  g.fillStyle(0xa85f34).fillEllipse(c, 132, 306, 70);
  g.fillStyle(0x5f9e3a).fillEllipse(62, 128, 62, 30).fillEllipse(270, 160, 70, 28).fillEllipse(236, 112, 44, 16);
  g.fillStyle(0x4a7f2c).fillEllipse(54, 132, 24, 12).fillEllipse(282, 162, 26, 11);
  g.lineStyle(3, 0x7a2a4a).lineBetween(82, 122, 100, 130).lineBetween(100, 130, 112, 124).lineBetween(240, 164, 226, 172);
  // Turrets on the rim
  for (const x of [28, 312]) {
    g.fillStyle(OUTLINE).fillCircle(x, 150, 24).fillRect(x - 10, 160, 20, 32);
    g.fillStyle(0x8b929e).fillCircle(x, 150, 18).fillRect(x - 5, 164, 10, 23);
    g.fillStyle(0xff7a1a).fillCircle(x, 150, 7);
  }
  // Windows with arms hanging out
  for (const [x, y] of [[86, 158], [254, 134]]) {
    g.fillStyle(OUTLINE).fillCircle(x, y, 17);
    g.fillStyle(0xffd84a).fillCircle(x, y, 12);
    g.lineStyle(15, OUTLINE).lineBetween(x, y + 2, x + 5, y + 42);
    g.fillStyle(OUTLINE).fillCircle(x + 5, y + 46, 12);
    g.lineStyle(8, 0x6fb03e).lineBetween(x, y + 2, x + 5, y + 42);
    g.fillStyle(0x6fb03e).fillCircle(x + 5, y + 45, 8).fillRect(x - 3, y + 46, 4, 12).fillRect(x + 3, y + 48, 4, 13).fillRect(x + 9, y + 46, 4, 11);
  }
  if (core) {
    // Torn-open hull and the glowing core
    g.fillStyle(OUTLINE).fillCircle(c, 146, 48).fillTriangle(110, 130, 130, 112, 134, 156).fillTriangle(232, 160, 208, 122, 206, 166);
    g.fillStyle(0xff2fa0).fillCircle(c, 146, 40);
    g.fillStyle(0xff9ad2).fillCircle(c, 146, 28);
    g.fillStyle(0xffffff).fillCircle(c, 146, 16);
  } else {
    // Bolted armor plates over the middle
    g.fillStyle(OUTLINE).fillRoundedRect(108, 112, 124, 66, 12);
    g.fillStyle(0x7d8590).fillRoundedRect(114, 118, 54, 54, 8).fillRoundedRect(172, 118, 54, 54, 8);
    g.fillStyle(0xaab2bd).fillRect(119, 122, 44, 5).fillRect(177, 122, 44, 5);
    g.fillStyle(0x3a3f47);
    for (const x of [122, 160, 180, 218]) g.fillCircle(x, 134, 3.5).fillCircle(x, 163, 3.5);
  }
}

function drawAlien(g: G, open: boolean) {
  g.lineStyle(9, OUTLINE).lineBetween(32, 26, 20, 8).lineBetween(56, 26, 68, 8);
  g.lineStyle(4, 0xb45cff).lineBetween(32, 26, 20, 8).lineBetween(56, 26, 68, 8);
  g.fillStyle(OUTLINE).fillCircle(20, 9, 8).fillCircle(68, 9, 8).fillEllipse(44, 52, 78, 68);
  g.fillStyle(0xffe14a).fillCircle(20, 9, 5).fillCircle(68, 9, 5);
  g.fillStyle(0xb45cff).fillEllipse(44, 52, 70, 60);
  g.fillStyle(0x8a3fd0).fillEllipse(24, 66, 16, 10).fillEllipse(66, 58, 10, 12);
  g.fillStyle(0xffffff).fillCircle(44, 44, 17);
  g.fillStyle(0x12b5a6).fillCircle(44, 46, 9);
  g.fillStyle(0x000000).fillCircle(44, 46, 5);
  g.fillStyle(0x2a0a40).fillEllipse(44, 70, 30, open ? 14 : 6);
  if (open) g.fillStyle(0xffffff).fillTriangle(34, 65, 42, 65, 38, 71).fillTriangle(46, 65, 54, 65, 50, 71);
}

/** Create placeholder textures for any sprite that wasn't dropped into assets/sprites. */
export function makePlaceholders(scene: Phaser.Scene) {
  for (const [key, [w, h, draw]] of Object.entries(DRAW)) {
    if (scene.textures.exists(key)) continue;
    const g = scene.add.graphics().setScale(ART);
    draw(g);
    g.generateTexture(key, w * ART, h * ART);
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
