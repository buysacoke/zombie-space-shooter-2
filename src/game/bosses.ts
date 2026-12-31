import type Phaser from 'phaser';
import { ART } from '../assets';

// Which boss guards which level. They take turns: The Original, Zombipede, Big Goo, Zombie Mothership, Taco, then around again.

export type BossKind = 'original' | 'goo' | 'mothership' | 'zombipede' | 'taco';

const ORDER: BossKind[] = ['original', 'zombipede', 'goo', 'mothership', 'taco'];
const NAMES: Record<BossKind, string> = {
  original: 'The Original',
  goo: 'Big Goo',
  mothership: 'Zombie Mothership',
  zombipede: 'Zombipede',
  taco: 'Taco',
};

export function bossKind(level: number): BossKind {
  return ORDER[(level - 1) % ORDER.length];
}

/** Drawn over a boss from level 6 on (see T.bossArmorFromLevel). The Taco has no armor picture: it comes back wrapped in foil. */
export const armorKey = (kind: BossKind) => `armor-${kind}`;

/** Repeats of a boss get a "+" for every time you've already met it. */
export function bossName(level: number) {
  const seen = Math.floor((level - 1) / ORDER.length);
  return `${NAMES[bossKind(level)]}${seen ? ' ' + '+'.repeat(Math.min(seen, 5)) : ''}`;
}

/** Where Big Goo's eyes go (they're separate pictures, so they can spin). `side`: -1 or 1. `sx` and `sy`: how much its body is stretched. */
export function placeGooEye(eye: Phaser.GameObjects.Image, body: Phaser.GameObjects.Image, side: number, sx = body.scaleX, sy = body.scaleY) {
  return eye.setPosition(body.x + side * 46 * ART * sx, body.y - 22 * ART * sy).setScale(sx * 0.88);
}

// The Mothership's cannons sit on the rim of its saucer (in the units its 340-wide picture is drawn in)
const CANNON = { x: 142, y: 30, length: 58, pivot: 28 / 92 };

/** Puts a cannon on its socket, aimed at `angle`. `kick` (0 to 1) slides it back after a shot. Returns the tip of the barrel. */
export function placeCannon(img: Phaser.GameObjects.Image, body: Phaser.GameObjects.Image, side: number, angle: number, kick = 0) {
  const u = body.displayWidth / 340;
  const { x, y } = cannonBase(body, side);
  const back = kick * 13 * u;
  img.setOrigin(0.5, CANNON.pivot).setDisplaySize(60 * u, 92 * u).setRotation(angle - Math.PI / 2)
    .setPosition(x - Math.cos(angle) * back, y - Math.sin(angle) * back);
  return { x: x + Math.cos(angle) * CANNON.length * u, y: y + Math.sin(angle) * CANNON.length * u };
}

/** The point a cannon turns around. */
export function cannonBase(body: Phaser.GameObjects.Image, side: number) {
  const u = body.displayWidth / 340, c = Math.cos(body.rotation), s = Math.sin(body.rotation);
  const ox = side * CANNON.x * u, oy = CANNON.y * u;
  return { x: body.x + ox * c - oy * s, y: body.y + ox * s + oy * c };
}
