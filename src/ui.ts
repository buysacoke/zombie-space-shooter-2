import Phaser from 'phaser';
import { HEIGHT, WIDTH } from './config';

export const FONT = 'monospace';

export function text(
  scene: Phaser.Scene,
  x: number,
  y: number,
  str: string,
  size = 24,
  color = '#ffffff',
  style: Phaser.Types.GameObjects.Text.TextStyle = {},
) {
  return scene.add
    .text(x, y, str, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      color,
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: Math.max(2, size / 8),
      ...style,
    })
    .setOrigin(0.5);
}

export function button(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onClick: () => void,
  w = 320,
  h = 60,
  color = 0x2a8a3a,
) {
  const bg = scene.add.rectangle(0, 0, w, h, color, 0.9).setStrokeStyle(3, 0x9fff9f);
  const t = text(scene, 0, 0, label, 26);
  const c = scene.add.container(x, y, [bg, t]).setSize(w, h);
  bg.setInteractive({ useHandCursor: true })
    .on('pointerover', () => bg.setFillStyle(color, 1).setScale(1.04))
    .on('pointerout', () => bg.setFillStyle(color, 0.9).setScale(1))
    .on('pointerup', onClick);
  return c;
}

/** Scrolling three-layer starfield, plus the background image if one was dropped in. */
export class Starfield {
  private stars: { img: Phaser.GameObjects.Image; speed: number }[] = [];

  constructor(scene: Phaser.Scene, hasBackground: boolean) {
    if (hasBackground) {
      const bg = scene.add.image(WIDTH / 2, HEIGHT / 2, 'background').setDepth(-100);
      bg.setScale(Math.max(WIDTH / bg.width, HEIGHT / bg.height));
    }
    const layers = [
      { n: 70, speed: 18, alpha: 0.35, scale: 0.6 },
      { n: 45, speed: 40, alpha: 0.6, scale: 0.8 },
      { n: 20, speed: 80, alpha: 0.95, scale: 1 },
    ];
    for (const l of layers) {
      for (let i = 0; i < l.n; i++) {
        const img = scene.add
          .image(Math.random() * WIDTH, Math.random() * HEIGHT, 'star')
          .setAlpha(l.alpha)
          .setScale(l.scale)
          .setDepth(-90);
        this.stars.push({ img, speed: l.speed });
      }
    }
  }

  update(dt: number) {
    for (const s of this.stars) {
      s.img.y += s.speed * dt;
      if (s.img.y > HEIGHT + 4) {
        s.img.y = -4;
        s.img.x = Math.random() * WIDTH;
      }
    }
  }
}

export const isTouch = () => 'ontouchstart' in window || navigator.maxTouchPoints > 0;
