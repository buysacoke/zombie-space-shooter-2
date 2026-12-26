import Phaser from 'phaser';
import { HEIGHT, PHONE, RES, WIDTH, ZOOM, fitPhone } from './config';

export const FONT = '"Press Start 2P", monospace';
/** The arcade font is much wider than a normal one, so sizes are scaled down to take up about the same room. */
const FONT_SCALE = PHONE ? 0.74 : 0.62;
/** Smallest text, in game pixels. A phone shows the game at about half size, so it needs more. */
const FONT_MIN = PHONE ? 19 : 11;

/** Menu buttons: normal height, and the distance from one to the next. */
export const BUTTON_H = PHONE ? 78 : 60;
export const BUTTON_STEP = PHONE ? 94 : 80;

/** Phones: match the game to the visible screen. Safari's toolbar comes and goes, so this can change. */
export function refit(game: Phaser.Game, uprightOk = false) {
  if (!PHONE) return false;
  const r = document.getElementById('game')!.getBoundingClientRect();
  if (r.width > r.height || uprightOk) {
    if (!fitPhone(r.width, r.height)) return false;
  } else if (WIDTH > HEIGHT || !fitPhone(r.height, r.width)) return false; // behind the "turn your phone" message
  game.scale.setGameSize(Math.round(WIDTH * RES), Math.round(HEIGHT * RES));
  return true;
}

/**
 * Every scene calls this first: the canvas has RES real pixels per screen unit, so the camera zooms in to match.
 * The game itself also zooms in on the field. Screens with "uprightOk" also work with the phone held upright; the
 * others show the "turn your phone" message then.
 */
export function setupCamera(scene: Phaser.Scene, field = false, uprightOk = false) {
  document.body.classList.toggle('upright-ok', uprightOk);
  refit(scene.game, uprightOk);
  const cam = scene.cameras.main;
  const zoom = field ? ZOOM : 1;
  cam.setZoom(RES * zoom).centerOn(WIDTH / zoom / 2, HEIGHT / zoom / 2);
  // Phaser multiplies a shake by the canvas size and the zoom; undo that so it feels the same on every screen
  const shake = cam.shake.bind(cam);
  cam.shake = (duration, intensity = 0.05, ...rest) => shake(duration, (intensity as number) / (RES * RES * zoom), ...rest);
}

/** Runs this now, or once the phone is turned sideways (asking for that first). */
export function whenSideways(then: () => void) {
  const upright = matchMedia('(orientation: portrait)');
  if (!PHONE || !upright.matches) return then();
  document.body.classList.remove('upright-ok');
  upright.addEventListener('change', () => setTimeout(then, 300), { once: true });
}

export function text(
  scene: Phaser.Scene,
  x: number,
  y: number,
  str: string,
  size = 24,
  color = '#ffffff',
  style: Phaser.Types.GameObjects.Text.TextStyle = {},
) {
  const px = Math.max(FONT_MIN, Math.round(size * FONT_SCALE));
  return scene.add
    .text(x, y, str, {
      fontFamily: FONT,
      fontSize: `${px}px`,
      color,
      lineSpacing: Math.round(px * 0.6),
      stroke: '#000000',
      strokeThickness: Math.max(3, px / 4),
      resolution: RES,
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
  h = BUTTON_H,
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
  private stars: { img: Phaser.GameObjects.Image; speed: number; scale: number }[] = [];
  private bg: Phaser.GameObjects.Image | null = null;
  private warp = 1;
  private warpTarget = 1;

  constructor(scene: Phaser.Scene, hasBackground: boolean, private w = WIDTH, private h = HEIGHT) {
    if (hasBackground) {
      this.bg = scene.add.image(w / 2, h / 2, 'background').setDepth(-100);
      this.bg.setScale(Math.max(w / this.bg.width, h / this.bg.height));
    }
    const layers = [
      { n: 70, speed: 18, alpha: 0.35, scale: 0.6 },
      { n: 45, speed: 40, alpha: 0.6, scale: 0.8 },
      { n: 20, speed: 80, alpha: 0.95, scale: 1 },
    ];
    for (const l of layers) {
      for (let i = 0; i < l.n; i++) {
        const img = scene.add
          .image(Math.random() * w, Math.random() * h, 'star')
          .setAlpha(l.alpha)
          .setScale(l.scale)
          .setDepth(-90);
        this.stars.push({ img, speed: l.speed, scale: l.scale });
      }
    }
  }

  /** Show or hide the whole starfield (stars keep their own layer brightness). */
  setAlpha(a: number) {
    this.bg?.setVisible(a > 0);
    for (const s of this.stars) s.img.setVisible(a > 0);
  }

  /** Warp-speed streaks, used when jumping in and out of the boss dimension. */
  streak(on: boolean) {
    this.warpTarget = on ? 14 : 1;
  }

  update(dt: number) {
    this.warp += (this.warpTarget - this.warp) * Math.min(1, dt * 6);
    for (const s of this.stars) {
      s.img.y += s.speed * this.warp * dt;
      s.img.setScale(s.scale, s.scale * Math.max(1, this.warp * 1.5));
      if (s.img.y > this.h + 4) {
        s.img.y = -4;
        s.img.x = Math.random() * this.w;
      }
    }
  }
}

export const isTouch = () => PHONE || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
