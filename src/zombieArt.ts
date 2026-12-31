import Phaser from 'phaser';

// Code-drawn art for the special zombie types and the Zombipede. Used by assets.ts.

type G = Phaser.GameObjects.Graphics;
type Art = [number, number, (g: G) => void];

/** Every sprite gets the same thick dark outline. */
export const OUTLINE = 0x0a0f1c;

/** The slice of an 88px zombie head between two heights: masks, hats and bandanas. */
function band(g: G, color: number, y0: number, y1: number, r = 40) {
  const pts: Phaser.Math.Vector2[] = [];
  const half = (y: number) => Math.sqrt(Math.max(0, r * r - (y - 44) ** 2));
  for (let i = 0; i <= 8; i++) { const y = y0 + ((y1 - y0) * i) / 8; pts.push(new Phaser.Math.Vector2(44 + half(y), y)); }
  for (let i = 8; i >= 0; i--) { const y = y0 + ((y1 - y0) * i) / 8; pts.push(new Phaser.Math.Vector2(44 - half(y), y)); }
  g.fillStyle(color).fillPoints(pts, true);
}

function skull(g: G, skin: number, patch: number) {
  g.fillStyle(OUTLINE).fillCircle(44, 44, 43);
  g.fillStyle(skin).fillCircle(44, 44, 40);
  g.fillStyle(patch).fillCircle(26, 24, 9).fillCircle(64, 64, 8);
}

function eyes(g: G, color = 0xff2a2a, y = 40) {
  g.fillStyle(0x111111).fillCircle(30, y, 10).fillCircle(58, y, 10);
  g.fillStyle(color).fillCircle(31, y + 1, 4).fillCircle(57, y + 1, 4);
}

function mouth(g: G, open: boolean) {
  g.fillStyle(0x220000).fillRect(27, 57, 34, open ? 18 : 11);
  g.fillStyle(0xf4f0d8).fillRect(30, 57, 6, 6).fillRect(40, 57, 6, 5).fillRect(50, 57, 6, 6);
}

const HEADS: Record<string, (g: G, open: boolean) => void> = {
  // Red sweatband with flapping tails
  'zombie-runner': (g, open) => {
    g.fillStyle(OUTLINE).fillTriangle(70, 20, 88, 6, 86, 22).fillTriangle(70, 22, 88, 26, 82, 38);
    skull(g, 0xb6cf3f, 0x8fa52c);
    eyes(g);
    mouth(g, open);
    band(g, OUTLINE, 13, 31);
    band(g, 0xe8283c, 16, 28);
    g.fillStyle(0xe8283c).fillTriangle(74, 20, 86, 9, 84, 20);
    g.fillStyle(0xffffff).fillRect(38, 19, 12, 6);
  },
  // Ninja mask
  'zombie-dodger': (g, open) => {
    skull(g, 0x49c2ae, 0x2f8f80);
    band(g, 0x1b2340, 4, 29);
    band(g, 0x1b2340, 52, 84);
    eyes(g, 0xffe14a);
    g.fillStyle(0x3a4a7a).fillRect(20, open ? 62 : 60, 48, 3).fillRect(24, open ? 72 : 68, 40, 3);
    g.fillStyle(0xe8283c).fillCircle(44, 18, 6);
  },
  // Horns and long fangs
  'zombie-lunger': (g, open) => {
    g.fillStyle(OUTLINE).fillTriangle(6, 0, 34, 14, 10, 34).fillTriangle(82, 0, 54, 14, 78, 34);
    skull(g, 0x9a63bd, 0x74449a);
    g.fillStyle(0xf4f0d8).fillTriangle(10, 5, 28, 15, 13, 27).fillTriangle(78, 5, 60, 15, 75, 27);
    eyes(g, 0xffb02e);
    g.fillStyle(0x3a1a50).fillTriangle(16, 26, 42, 36, 40, 30).fillTriangle(72, 26, 46, 36, 48, 30);
    g.fillStyle(0x220000).fillRect(24, 57, 40, open ? 20 : 12);
    g.fillStyle(0xf4f0d8).fillTriangle(27, 57, 37, 57, 32, open ? 78 : 72).fillTriangle(51, 57, 61, 57, 56, open ? 78 : 72);
  },
  // Burglar mask and stripy beanie
  'zombie-thief': (g, open) => {
    skull(g, 0x9ab585, 0x7a9468);
    band(g, 0x222a3a, 4, 25);
    band(g, 0xf0f0f0, 9, 13);
    band(g, 0xf0f0f0, 18, 22);
    g.fillStyle(OUTLINE).fillCircle(44, 6, 7);
    g.fillStyle(0xf0f0f0).fillCircle(44, 6, 4);
    band(g, 0x111111, 31, 50);
    g.fillStyle(0xffffff).fillCircle(30, 41, 7).fillCircle(58, 41, 7);
    g.fillStyle(0x111111).fillCircle(open ? 33 : 28, 41, 3).fillCircle(open ? 61 : 56, 41, 3);
    g.fillStyle(0x220000).fillRect(32, 60, 26, 7);
    g.fillStyle(0xffd84a).fillRect(42, 60, 6, 6);
  },
  // Bulging cheeks full of goo
  'zombie-spitter': (g, open) => {
    g.fillStyle(OUTLINE).fillCircle(14, 58, 14).fillCircle(74, 58, 14);
    skull(g, 0xd0c23a, 0xa89a28);
    g.fillStyle(0xe8dc5a).fillCircle(16, 58, 11).fillCircle(72, 58, 11);
    eyes(g, 0xff2a2a, 34);
    g.fillStyle(OUTLINE).fillCircle(44, 63, open ? 16 : 12);
    g.fillStyle(0x7ed62f).fillCircle(44, 63, open ? 12 : 8);
    g.fillStyle(0xd8ff8a).fillCircle(40, 59, 3);
  },
  // A zombie looking out of a metal suit
  'zombie-robot': (g, open) => {
    g.fillStyle(OUTLINE).fillRect(41, 0, 6, 10).fillRoundedRect(3, 8, 82, 78, 12).fillRect(0, 34, 88, 26);
    g.fillStyle(0xff3355).fillCircle(44, 4, 4);
    g.fillStyle(0x6f86a6).fillRoundedRect(8, 13, 72, 68, 8).fillRect(3, 38, 82, 18);
    g.fillStyle(0xa9bdd6).fillRect(13, 17, 62, 5);
    g.fillStyle(OUTLINE).fillRoundedRect(16, 26, 56, 28, 6);
    g.fillStyle(0x5f9e3a).fillRoundedRect(20, 30, 48, 20, 4);
    g.fillStyle(0x111111).fillCircle(32, 40, 8).fillCircle(56, 40, 8);
    g.fillStyle(0xff2a2a).fillCircle(32, 40, 4).fillCircle(56, 40, 4);
    g.fillStyle(0x2a3444).fillRect(24, 61, 40, 14);
    g.fillStyle(open ? 0xffb02e : 0x8b97a6);
    for (let x = 27; x < 62; x += 9) g.fillRect(x, 63, 5, 10);
  },
  // Two zombies badly stitched together
  'zombie-splitter': (g, open) => {
    skull(g, 0xe08a7a, 0xb8685a);
    const half: Phaser.Math.Vector2[] = [];
    for (let i = 0; i <= 16; i++) { const a = -Math.PI / 2 + (i / 16) * Math.PI; half.push(new Phaser.Math.Vector2(44 + Math.cos(a) * 40, 44 + Math.sin(a) * 40)); }
    g.fillStyle(0x7fb04a).fillPoints(half, true);
    eyes(g);
    mouth(g, open);
    g.lineStyle(4, OUTLINE).lineBetween(44, 4, 44, 84);
    g.lineStyle(3, 0xf4f0d8);
    for (let y = 12; y < 82; y += 11) g.lineBetween(37, y, 51, y + 3);
  },
  'zombie-mini': (g, open) => {
    skull(g, 0xe08a7a, 0xb8685a);
    g.fillStyle(0x111111).fillCircle(29, 38, 13).fillCircle(59, 38, 13);
    g.fillStyle(0xff2a2a).fillCircle(31, 39, 6).fillCircle(57, 39, 6);
    mouth(g, open);
  },
  // Glowing cracks and a lit fuse
  'zombie-exploder': (g, open) => {
    g.lineStyle(9, OUTLINE).lineBetween(44, 14, 58, 3);
    skull(g, 0xc8452a, 0x97301c);
    g.lineStyle(4, 0xd8c8a0).lineBetween(46, 12, 58, 4);
    g.fillStyle(open ? 0xffffff : 0xffd84a).fillCircle(60, 4, open ? 7 : 5);
    g.lineStyle(4, open ? 0xffe27a : 0xffa030);
    g.lineBetween(14, 30, 24, 52).lineBetween(24, 52, 16, 64).lineBetween(74, 28, 66, 50).lineBetween(66, 50, 74, 62).lineBetween(40, 8, 46, 24);
    eyes(g, 0xffe27a);
    mouth(g, open);
  },
  // Pale, long hair, enormous mouth
  'zombie-screamer': (g, open) => {
    g.fillStyle(OUTLINE).fillRoundedRect(0, 24, 18, 62, 8).fillRoundedRect(70, 24, 18, 62, 8);
    skull(g, 0xd3deee, 0xa9b8cf);
    band(g, 0x2a2140, 4, 18);
    g.fillStyle(0x2a2140).fillRoundedRect(4, 20, 11, 62, 5).fillRoundedRect(73, 20, 11, 62, 5);
    eyes(g, 0x8fd0ff, 34);
    g.fillStyle(OUTLINE).fillEllipse(44, 63, 30, open ? 38 : 22);
    g.fillStyle(0xe8283c).fillEllipse(44, 67, 18, open ? 20 : 8);
  },
  // Viking helmet; the door is drawn separately so it can turn
  'zombie-shield': (g, open) => {
    g.fillStyle(OUTLINE).fillTriangle(0, 2, 26, 14, 10, 32).fillTriangle(88, 2, 62, 14, 78, 32);
    skull(g, 0x6f9a5a, 0x557a44);
    g.fillStyle(0xf4f0d8).fillTriangle(4, 6, 20, 16, 12, 26).fillTriangle(84, 6, 68, 16, 76, 26);
    band(g, OUTLINE, 4, 31);
    band(g, 0xb08a3a, 5, 28);
    g.fillStyle(0xe0ba5a).fillRect(39, 5, 10, 23);
    eyes(g);
    mouth(g, open);
  },
};

function pedeHead(g: G, blink: boolean) {
  const c = 130;
  // Antennae and pincers
  g.lineStyle(16, OUTLINE).lineBetween(90, 50, 46, 8).lineBetween(170, 50, 214, 8);
  g.lineStyle(8, 0xffd84a).lineBetween(90, 50, 46, 8).lineBetween(170, 50, 214, 8);
  g.fillStyle(OUTLINE).fillCircle(46, 10, 12).fillCircle(214, 10, 12);
  g.fillStyle(0xff3355).fillCircle(46, 10, 7).fillCircle(214, 10, 7);
  g.fillStyle(OUTLINE).fillTriangle(52, 186, 112, 200, 92, 260).fillTriangle(208, 186, 148, 200, 168, 260);
  g.fillStyle(0xffd84a).fillTriangle(64, 194, 102, 204, 92, 246).fillTriangle(196, 194, 158, 204, 168, 246);
  g.fillStyle(OUTLINE).fillCircle(c, 126, 104);
  g.fillStyle(0x6f9e35).fillCircle(c, 126, 96);
  g.fillStyle(0x55802a).fillCircle(72, 160, 16).fillCircle(196, 150, 13);
  // Purple shell over the top of the head
  g.fillStyle(OUTLINE).slice(c, 126, 98, Math.PI * 1.03, Math.PI * 1.97).fillPath();
  g.fillStyle(0x7a45c0).slice(c, 122, 90, Math.PI * 1.04, Math.PI * 1.96).fillPath();
  g.fillStyle(0xa678e8).fillEllipse(104, 62, 56, 18);
  // Six eyes
  for (const [x, y, r] of [[92, 118, 25], [168, 118, 25], [54, 132, 13], [206, 132, 13], [112, 82, 11], [148, 82, 11]]) {
    g.fillStyle(OUTLINE).fillCircle(x, y, r + 4);
    if (blink) {
      g.fillStyle(0x55802a).fillCircle(x, y, r);
      g.lineStyle(4, OUTLINE).lineBetween(x - r, y, x + r, y);
    } else {
      g.fillStyle(0xff2a2a).fillCircle(x, y, r);
      g.fillStyle(0xffd84a).fillCircle(x, y, r * 0.55);
      g.fillStyle(0x000000).fillEllipse(x, y, r * 0.3, r * 0.9);
    }
  }
  // Mouth
  g.fillStyle(0x1a0000).fillEllipse(c, 184, 88, 40);
  g.fillStyle(0xf4f0d8);
  for (let i = 0; i < 5; i++) g.fillTriangle(94 + i * 15, 168, 107 + i * 15, 168, 100 + i * 15, 186);
}

/** One piece of the Zombipede's body, heading right. The legs swap between the two frames. */
function pedeSegment(g: G, step: boolean, armored = false) {
  const k = step ? 10 : -10;
  for (const [w, color] of [[13, OUTLINE], [6, 0xffd84a]]) {
    g.lineStyle(w, color);
    g.lineBetween(44, 60, 34 + k, 8).lineBetween(76, 60, 86 - k, 8).lineBetween(44, 60, 34 - k, 112).lineBetween(76, 60, 86 + k, 112);
  }
  g.fillStyle(OUTLINE).fillCircle(60, 60, 42);
  g.fillStyle(0x6f9e35).fillCircle(60, 60, 36);
  g.fillStyle(OUTLINE).fillEllipse(60, 60, 50, 66);
  g.fillStyle(armored ? 0x7d8590 : 0x7a45c0).fillEllipse(60, 60, 42, 58);
  g.fillStyle(armored ? 0xc3cad3 : 0xa678e8).fillEllipse(66, 48, 16, 22);
  if (armored) g.fillStyle(0x3a3f47).fillCircle(60, 38, 4).fillCircle(60, 82, 4).fillCircle(74, 66, 4);
  g.fillStyle(0xf4f0d8).fillTriangle(38, 52, 38, 68, 20, 60);
}

export const ZOMBIE_ART: Record<string, Art> = {
  ...Object.fromEntries(Object.entries(HEADS).flatMap(([key, draw]): [string, Art][] => [
    [key, [88, 88, (g) => draw(g, false)]],
    [`${key}-b`, [88, 88, (g) => draw(g, true)]],
  ])),
  'shield-door': [92, 30, (g) => {
    g.fillStyle(OUTLINE).fillRoundedRect(0, 0, 92, 30, 6);
    g.fillStyle(0x9a6232).fillRect(5, 5, 82, 20);
    g.fillStyle(0x7a4a22).fillRect(5, 14, 82, 3);
    g.fillStyle(0xb8bec8).fillRect(16, 5, 8, 20).fillRect(68, 5, 8, 20);
    g.fillStyle(0xffd84a).fillCircle(46, 11, 5);
  }],
  'boss-zombipede': [260, 260, (g) => pedeHead(g, false)],
  'boss-zombipede-b': [260, 260, (g) => pedeHead(g, true)],
  'zombipede-segment': [120, 120, (g) => pedeSegment(g, false)],
  'zombipede-segment-b': [120, 120, (g) => pedeSegment(g, true)],
  'zombipede-segment-armored': [120, 120, (g) => pedeSegment(g, false, true)],
  'zombipede-segment-armored-b': [120, 120, (g) => pedeSegment(g, true, true)],
};
