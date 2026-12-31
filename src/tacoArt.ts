// Code-drawn art for the Taco boss and its food. Used by assets.ts.
// Drawn on a plain canvas (not Phaser Graphics), because the shell needs clipping and curves.

export type Ctx = CanvasRenderingContext2D;
type Pt = [number, number];

const TAU = Math.PI * 2;
const OUT = '#0a0f1c';

function shape(c: Ctx, path: () => void, fill: string, outline = 0) {
  c.beginPath();
  path();
  c.closePath();
  if (outline) {
    c.lineJoin = 'round';
    c.lineWidth = outline * 2;
    c.strokeStyle = OUT;
    c.stroke();
  }
  c.fillStyle = fill;
  c.fill();
}
const trace = (c: Ctx, pts: Pt[]) => pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
const circ = (c: Ctx, x: number, y: number, r: number, fill: string, outline = 0) => shape(c, () => c.arc(x, y, r, 0, TAU), fill, outline);
const ell = (c: Ctx, x: number, y: number, w: number, h: number, fill: string, outline = 0, turn = 0) => shape(c, () => c.ellipse(x, y, w / 2, h / 2, turn, 0, TAU), fill, outline);
const poly = (c: Ctx, pts: Pt[], fill: string, outline = 0) => shape(c, () => trace(c, pts), fill, outline);
const box = (c: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string, outline = 0) => shape(c, () => {
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
}, fill, outline);
function line(c: Ctx, pts: Pt[], color: string, width: number) {
  c.beginPath();
  trace(c, pts);
  c.lineWidth = width;
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = color;
  c.stroke();
}
function at(c: Ctx, x: number, y: number, turn: number, scale: number, draw: (c: Ctx) => void) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(scale, scale);
  draw(c);
  c.restore();
}
/** A round shape with a bumpy edge. */
const bumpy = (r: number, n: number, f: (a: number) => number): Pt[] => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * TAU, d = r * f(a);
  return [Math.cos(a) * d, Math.sin(a) * d];
});

// ── Food: each about 60 wide, centered on 0,0 ─────────────────────────────────

const FOOD: Record<string, (c: Ctx) => void> = {
  meatball(c) {
    poly(c, bumpy(27, 48, (a) => 1 + 0.06 * Math.sin(a * 9) + 0.04 * Math.sin(a * 5 + 1)), '#7a3f1f', 5);
    poly(c, bumpy(20, 40, (a) => 1 + 0.07 * Math.sin(a * 7 + 2)).map(([x, y]): Pt => [x - 3, y - 4]), '#9c5a30');
    for (const [x, y, r] of [[-10, 8, 4], [9, -3, 5], [2, 14, 3], [13, 11, 3], [-3, -13, 3]]) circ(c, x, y, r, '#5a2c14');
    ell(c, -10, -11, 13, 7, '#d08a55', 0, -0.6);
  },
  cheese(c) {
    box(c, -28, -17, 56, 34, 5, '#ffb01f', 5);
    box(c, -28, -17, 56, 11, 4, '#ffd95a');
    for (const [x, y, r] of [[-13, 5, 6], [9, 1, 5], [18, 11, 3.5], [0, 12, 3]]) circ(c, x, y, r, '#d9860a');
  },
  lettuce(c) {
    poly(c, bumpy(27, 90, (a) => 1 + 0.13 * Math.sin(a * 11) + 0.06 * Math.sin(a * 4)), '#3f9a2a', 5);
    poly(c, bumpy(20, 70, (a) => 1 + 0.12 * Math.sin(a * 9 + 1)), '#7fd63f');
    line(c, [[-18, 10], [0, 0], [19, -9]], '#d8ff9a', 4);
    line(c, [[-6, 3], [-8, -11]], '#d8ff9a', 2.5);
    line(c, [[5, -2], [10, 11]], '#d8ff9a', 2.5);
  },
  tomato(c) {
    circ(c, 0, 0, 27, '#d3201c', 5);
    circ(c, 0, 0, 21, '#ff5a45');
    for (let i = 0; i < 5; i++) {
      at(c, 0, 0, (i / 5) * TAU, 1, () => {
        ell(c, 12, 0, 13, 11, '#c7281f');
        ell(c, 11, -2, 4, 3, '#ffe08a');
        ell(c, 14, 2, 4, 3, '#ffe08a');
      });
    }
    circ(c, 0, 0, 4, '#ffb09a');
  },
  /** The bottle: 46 up, 40 down. */
  sauce(c) {
    poly(c, [[-7, -34], [7, -34], [8, -14], [17, -4], [17, 30], [13, 35], [-13, 35], [-17, 30], [-17, -4], [-8, -14]], '#d3201c', 5);
    box(c, -9, -46, 18, 15, 3, '#2f9e3a', 5);
    box(c, -9, -46, 18, 5, 2, '#7fe07a');
    c.fillStyle = '#fff1c2';
    c.fillRect(-17, 2, 34, 22);
    poly(c, [[0, 3], [7, 12], [5, 21], [-5, 21], [-7, 12]], '#ff6a00');
    poly(c, [[0, 11], [3, 16], [2, 21], [-2, 21], [-3, 16]], '#ffe14a');
    box(c, -13, -4, 5, 32, 2, 'rgba(255,255,255,0.35)');
  },
  /** A splinter of taco shell. */
  chip(c) {
    poly(c, [[-26, 16], [4, -26], [27, 14], [6, 24]], '#d9932a', 5);
    poly(c, [[-16, 12], [4, -16], [17, 10]], '#ffcb5e');
    circ(c, 3, 2, 3, '#b9741a');
    circ(c, 9, 13, 2.5, '#b9741a');
  },
};

// ── The Taco ──────────────────────────────────────────────────────────────────

export interface TacoLook {
  mad?: boolean;   // half health: cracked and spicy
  foil?: boolean;  // the armored repeat
  empty?: boolean; // nothing left inside
}

/** Outline of a half-moon shell. */
function dome(grow = 0, up = 0): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= 50; i++) {
    const a = Math.PI + (i / 50) * Math.PI;
    pts.push([170 + Math.cos(a) * (142 + grow), 214 - up + Math.sin(a) * (160 + grow)]);
  }
  return [...pts, [170 + 136 + grow, 226 - up + grow], [170, 232 - up + grow], [170 - 136 - grow, 226 - up + grow]];
}

/** Around the edge from left to right, in the same order as the family's sketch: angle, food, size. */
const TOPPINGS: [number, string, number][] = [
  [184, 'tomato', 1.15], [197, 'cheese', 0.6], [207, 'lettuce', 0.95], [217, 'cheese', 0.6], [226, 'lettuce', 1], [236, 'cheese', 0.7],
  [246, 'lettuce', 1.05], [257, 'tomato', 1.05], [268, 'cheese', 0.85], [279, 'lettuce', 1.05], [291, 'lettuce', 1.1], [308, 'meatball', 1.1],
  [321, 'lettuce', 1], [332, 'cheese', 0.7], [343, 'tomato', 1], [355, 'tomato', 0.9],
];

/** frame: 0 and 1 are the toppings jiggling, 'open' has the mouth wide open. */
function drawTaco(c: Ctx, { mad, foil, empty }: TacoLook, frame: 0 | 1 | 'open') {
  c.translate(10, 9);
  // Back shell, then the toppings, then the front shell with the face
  poly(c, dome(-2, empty ? 22 : 16), empty ? '#7a4412' : '#a8641a', 6);
  if (empty) poly(c, dome(-14, 24), '#3a1c08'); // you can see right into it
  else {
    for (const [deg, food, size] of TOPPINGS) {
      const a = (deg / 180) * Math.PI, hop = (frame === 1 ? 1 : -1) * Math.sin(deg * 2) * (mad ? 5 : 3);
      at(c, 170 + Math.cos(a) * (146 + hop), 208 + Math.sin(a) * (164 + hop), a + Math.PI / 2, size, FOOD[food]);
    }
  }
  const front = dome(0, empty ? -2 : 0);
  poly(c, front, mad ? '#e8842a' : '#f2b23e', 6);
  c.save();
  c.beginPath();
  trace(c, front);
  c.clip();
  ell(c, 150, 150, 230, 210, mad ? '#f59a3c' : '#ffcb5e');
  for (const [x, y, w] of [[62, 176, 20], [96, 92, 15], [252, 92, 22], [276, 168, 15], [170, 72, 13], [214, 206, 16], [120, 212, 13], [292, 206, 11]]) {
    ell(c, x, y, w, w * 0.7, mad ? '#c25d14' : '#d9932a');
    ell(c, x - 2, y - 2, w * 0.5, w * 0.3, mad ? '#ffb765' : '#ffe39a');
  }
  c.lineWidth = 7;
  c.strokeStyle = mad ? '#b9520f' : '#cf8622';
  c.beginPath();
  c.moveTo(30, 230);
  c.quadraticCurveTo(170, 238, 310, 230);
  c.stroke();
  if (mad) {
    const cracks: Pt[][] = [[[170, 54], [160, 74], [176, 88], [164, 108]], [[60, 122], [80, 132], [76, 150], [94, 160]], [[292, 134], [272, 140], [274, 160], [256, 168]], [[230, 234], [226, 216], [240, 206]]];
    for (const pts of cracks) {
      line(c, pts, '#4a1a06', 6);
      line(c, pts.map(([x, y]): Pt => [x + 3, y + 1]), '#ffd28a', 1.5);
    }
  }
  if (foil) {
    const edge: Pt[] = [[20, 196], [48, 182], [74, 202], [100, 188], [130, 206], [170, 194], [208, 208], [238, 188], [264, 204], [292, 182], [322, 196]];
    poly(c, [[20, 250], ...edge, [322, 250]], '#8f9bab');
    line(c, edge, OUT, 5);
    for (const [x, y, w] of [[40, 200, 26], [92, 206, 30], [150, 214, 34], [222, 212, 30], [284, 202, 26]]) poly(c, [[x, y], [x + w * 0.6, y + 6], [x + w * 0.3, y + 24]], '#dbe4ee');
    for (const [x, y] of [[66, 214], [120, 218], [196, 216], [256, 214]]) line(c, [[x, y], [x + 10, y + 16]], '#5d6878', 3);
  }
  c.restore();
  // Slanted eyes with a point at the outside corner, and slit pupils hanging from the lid
  for (const side of [-1, 1]) {
    c.save();
    c.translate(170 + side * 62, 128);
    c.scale(side, 1);
    const eye: Pt[] = [[14, -30]];
    for (let i = 0; i <= 24; i++) {
      const a = -0.55 + (i / 24) * (Math.PI + 0.75);
      eye.push([Math.cos(a) * 24, Math.sin(a) * 24]);
    }
    poly(c, eye, mad ? '#ffe14a' : '#fff8dc', 5);
    c.save();
    c.beginPath();
    trace(c, eye);
    c.clip();
    ell(c, 0, -2, 20, 34, mad ? '#ff2a1a' : '#e0581c');
    ell(c, 0, -2, 8, 28, '#120405');
    circ(c, 4, -8, 3, '#ffffff');
    c.restore();
    line(c, [[16, -33], [-27, -3]], '#5a2408', 8);
    c.restore();
  }
  at(c, 170, 142, 0, 0.58, FOOD.meatball);
  if (frame === 'open') {
    const h = 66, m = 190;
    ell(c, 170, m, 102, h, '#2a0505', 5);
    ell(c, 170, m + h * 0.22, 62, h * 0.4, '#c22a2a');
    for (let i = 0; i < 7; i++) {
      const x = -42 + i * 14, e = (Math.sqrt(1 - (x / 54) ** 2) * h) / 2;
      poly(c, [[170 + x - 7, m - e], [170 + x + 7, m - e], [170 + x, m - e + 13]], '#fff8dc');
      poly(c, [[170 + x - 6, m + e], [170 + x + 6, m + e], [170 + x, m + e - 11]], '#fff8dc');
    }
    return;
  }
  // Zigzag grin
  const top: Pt[] = [], bottom: Pt[] = [];
  for (let i = 0; i <= 24; i++) {
    const x = 98 + 6 * i, s = Math.sin((i / 24) * Math.PI);
    top.push([x, 162 + 22 * s]);
    bottom.push([x, 162 + 46 * s]);
  }
  poly(c, [...top, ...[...bottom].reverse()], '#2a0505', 5);
  for (let i = 1; i <= 23; i += 2) poly(c, [top[i - 1], top[i + 1], [bottom[i][0], bottom[i][1] - 3]], '#fff8dc');
}

// ── Textures ──────────────────────────────────────────────────────────────────

const LOOKS: Record<string, TacoLook> = {
  'boss-taco': {}, 'boss-taco-mad': { mad: true }, 'boss-taco-foil': { foil: true }, 'boss-taco-foil-mad': { foil: true, mad: true },
  'boss-taco-empty': { foil: true, empty: true }, 'boss-taco-empty-mad': { foil: true, empty: true, mad: true },
};

/** Every texture: width, height and how to draw it. */
export const TACO_ART: Record<string, [number, number, (c: Ctx) => void]> = {
  'cheese-puddle': [200, 200, (c) => {
    c.translate(100, 100);
    const f = (a: number) => 1 + 0.1 * Math.sin(a * 5 + 2) + 0.07 * Math.sin(a * 3);
    poly(c, bumpy(80, 60, f), '#f09a12', 6);
    ell(c, -16, -18, 74, 42, '#ffd95a');
    circ(c, 38, 24, 12, '#ffd95a');
    circ(c, -26, 38, 8, '#d9860a');
    circ(c, 20, -44, 6, '#d9860a');
  }],
  'food-seed': [36, 28, (c) => {
    ell(c, 18, 14, 26, 18, '#ffe08a', 4);
    ell(c, 14, 11, 10, 5, '#fff8dc');
  }],
  'powerup-taco': [80, 80, (c) => {
    c.translate(40, 40);
    circ(c, 0, 0, 40, OUT);
    circ(c, 0, 0, 33, '#111122');
    c.lineWidth = 5;
    c.strokeStyle = '#ffd45a';
    c.beginPath();
    c.arc(0, 0, 33, 0, TAU);
    c.stroke();
    for (const [x, y, food] of [[-15, -5, 'lettuce'], [-6, -13, 'tomato'], [5, -13, 'cheese'], [14, -5, 'lettuce']] as const) at(c, x, y, 0, 0.3, FOOD[food]);
    shape(c, () => c.arc(0, 13, 22, Math.PI, TAU), '#f2b23e', 3);
    for (const [x, y, r] of [[-10, 5, 2], [9, 8, 2], [2, 0, 1.6]]) circ(c, x, y, r, '#d9932a');
  }],
};
for (const [key, look] of Object.entries(LOOKS)) {
  TACO_ART[key] = [360, 270, (c) => drawTaco(c, look, 0)];
  TACO_ART[`${key}-b`] = [360, 270, (c) => drawTaco(c, look, 1)];
  TACO_ART[`${key}-open`] = [360, 270, (c) => drawTaco(c, look, 'open')];
}
for (const food of ['meatball', 'cheese', 'lettuce', 'tomato', 'chip']) {
  TACO_ART[`food-${food}`] = [78, 78, (c) => at(c, 39, 39, 0, 1, FOOD[food])];
  // Squashed a little, so food that's up and about looks alive without a face
  TACO_ART[`food-${food}-b`] = [78, 78, (c) => {
    c.translate(39, 41);
    c.scale(1.07, 0.9);
    FOOD[food](c);
  }];
}
TACO_ART['food-sauce'] = [48, 96, (c) => at(c, 24, 53, 0, 1, FOOD.sauce)];
TACO_ART['food-sauce-b'] = [48, 96, (c) => {
  c.translate(24, 56);
  c.scale(1.06, 0.92);
  FOOD.sauce(c);
}];
