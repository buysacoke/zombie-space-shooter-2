import Phaser from 'phaser';
import { CUTOUT, HEIGHT, PHONE, WIDTH, ZOOM } from '../config';
import { text } from '../ui';

// A phone shows the game at about half size, so its controls are bigger in game pixels
const JOY_R = PHONE ? 90 : 70;
const fireAt = () => (PHONE ? { x: WIDTH - 125, y: HEIGHT - 135, r: 92 } : { x: WIDTH - 115, y: HEIGHT - 115, r: 74 });
const hammerAt = () => (PHONE ? { x: WIDTH - 305, y: HEIGHT - 95, r: 62 } : { x: WIDTH - 265, y: HEIGHT - 70, r: 50 });
const hypnoAt = () => (PHONE ? { x: WIDTH * (1 - CUTOUT) - 66, y: HEIGHT - 325, r: 62 } : { x: WIDTH - 80, y: HEIGHT - 275, r: 50 });
const pauseAt = () => (PHONE ? { x: WIDTH - 90, y: 62, r: 42 } : { x: WIDTH - 44, y: 44, r: 34 });

/** A finger, in game coordinates. */
type Finger = Pick<Phaser.Input.Pointer, 'id' | 'worldX' | 'worldY'> & { wasTouch?: boolean };

const inside = (p: Finger, b: { x: number; y: number; r: number }) =>
  Math.hypot(p.worldX - b.x, p.worldY - b.y) < b.r + 12;

/**
 * iPad and phone controls: a joystick appears wherever the left thumb touches,
 * FIRE (hold) bottom-right, HAMMER next to it, HYPNO above it, pause top-right.
 * On a phone, holding anywhere else on the right also fires, so a thumb that slips keeps shooting.
 */
export class TouchControls {
  moveX = 0;
  moveY = 0;
  firing = false;

  private joyId = -1;
  private fireId = -1;
  private joyBase: Phaser.GameObjects.Arc;
  private joyKnob: Phaser.GameObjects.Arc;
  private fireBtn: Phaser.GameObjects.Arc;
  private hammerBtn: Phaser.GameObjects.Arc;
  private hammerCount: Phaser.GameObjects.Text;
  private hypnoBtn: Phaser.GameObjects.Arc;
  private hypnoCount: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    private enabled: boolean,
    private onHammer: () => void,
    private onHypno: () => void,
    private onPause: () => void,
    private isBlocked: () => boolean,
  ) {
    const [FIRE, HAMMER, HYPNO, PAUSE] = [fireAt(), hammerAt(), hypnoAt(), pauseAt()];
    this.joyBase = scene.add.circle(0, 0, JOY_R, 0xffffff, 0.08).setStrokeStyle(3, 0xffffff, 0.35).setVisible(false);
    this.joyKnob = scene.add.circle(0, 0, JOY_R * 0.43, 0xffffff, 0.35).setVisible(false);
    this.fireBtn = scene.add.circle(FIRE.x, FIRE.y, FIRE.r, 0xff3344, 0.25).setStrokeStyle(4, 0xff8888, 0.7);
    const fireLabel = text(scene, FIRE.x, FIRE.y, 'FIRE', 26).setAlpha(0.8);
    this.hammerBtn = scene.add.circle(HAMMER.x, HAMMER.y, HAMMER.r, 0xbb66ff, 0.25).setStrokeStyle(4, 0xd9a6ff, 0.7);
    const hammerIcon = scene.add.image(HAMMER.x, HAMMER.y - 4, 'hammer').setAlpha(0.85);
    hammerIcon.setScale((HAMMER.r * 1.08) / Math.max(hammerIcon.width, hammerIcon.height));
    this.hammerCount = text(scene, HAMMER.x + 32, HAMMER.y + 30, '0', 20);
    this.hypnoBtn = scene.add.circle(HYPNO.x, HYPNO.y, HYPNO.r, 0xff2fa0, 0.25).setStrokeStyle(4, 0xff9ad2, 0.7);
    const hypnoIcon = scene.add.image(HYPNO.x, HYPNO.y - 4, 'goo-eye').setAlpha(0.85);
    hypnoIcon.setScale((HYPNO.r * 1.08) / Math.max(hypnoIcon.width, hypnoIcon.height));
    this.hypnoCount = text(scene, HYPNO.x + 32, HYPNO.y + 30, '0', 20);
    const pauseBtn = scene.add.circle(PAUSE.x, PAUSE.y, PAUSE.r, 0xffffff, 0.12).setStrokeStyle(3, 0xffffff, 0.5);
    const pauseLabel = text(scene, PAUSE.x, PAUSE.y, 'II', 24);

    const all = [this.fireBtn, fireLabel, this.hammerBtn, hammerIcon, this.hammerCount, this.hypnoBtn, hypnoIcon, this.hypnoCount, pauseBtn, pauseLabel];
    scene.add.container(0, 0, [this.joyBase, this.joyKnob, ...all]).setDepth(150).setScale(1 / ZOOM);
    if (!enabled) {
      all.forEach((o) => o.setVisible(false));
      return;
    }

    const fire = (p: Finger) => {
      this.fireId = p.id;
      this.firing = true;
      this.fireBtn.setFillStyle(0xff3344, 0.55);
    };

    const press = (p: Finger) => {
      if (this.isBlocked()) return;
      if (inside(p, PAUSE)) return this.onPause();
      if (inside(p, HAMMER)) return this.onHammer();
      if (inside(p, HYPNO)) return this.onHypno();
      if (inside(p, FIRE)) return fire(p);
      if (p.worldX < WIDTH * 0.55 && this.joyId === -1) {
        this.joyId = p.id;
        this.joyBase.setPosition(p.worldX, p.worldY).setVisible(true);
        this.joyKnob.setPosition(p.worldX, p.worldY).setVisible(true);
      } else if (PHONE && p.worldX >= WIDTH * 0.55) fire(p);
    };

    const move = (p: Finger) => {
      if (p.id !== this.joyId) return;
      let dx = p.worldX - this.joyBase.x;
      let dy = p.worldY - this.joyBase.y;
      const d = Math.hypot(dx, dy);
      if (d > JOY_R) {
        dx = (dx / d) * JOY_R;
        dy = (dy / d) * JOY_R;
      }
      this.joyKnob.setPosition(this.joyBase.x + dx, this.joyBase.y + dy);
      const dead = 6;
      this.moveX = Math.abs(dx) > dead ? dx / JOY_R : 0;
      this.moveY = Math.abs(dy) > dead ? dy / JOY_R : 0;
    };

    const release = (p: Finger) => {
      if (p.id === this.joyId) {
        this.joyId = -1;
        this.moveX = this.moveY = 0;
        this.joyBase.setVisible(false);
        this.joyKnob.setVisible(false);
      }
      if (p.id === this.fireId) {
        this.fireId = -1;
        this.firing = false;
        this.fireBtn.setFillStyle(0xff3344, 0.25);
      }
    };

    if (PHONE) this.listenToWholeScreen(scene, press, move, release);
    else {
      scene.input.on('pointerdown', press);
      scene.input.on('pointermove', move);
      scene.input.on('pointerup', release);
      scene.input.on('pointerupoutside', release);
    }
  }

  /**
   * On a phone, there can be bars beside the picture where thumbs rest, and Phaser ignores fingers that move there.
   * So read the touches from the page itself. Menus still use Phaser.
   */
  private listenToWholeScreen(scene: Phaser.Scene, press: (f: Finger) => void, move: (f: Finger) => void, release: (f: Finger) => void) {
    const page = document.getElementById('game')!;
    const off = new AbortController();
    const listen = (type: 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel', act: (f: Finger) => void) =>
      page.addEventListener(type, (e) => {
        if (e.cancelable) e.preventDefault();
        const r = scene.game.canvas.getBoundingClientRect();
        for (const t of Array.from(e.changedTouches)) {
          act({ id: t.identifier, worldX: ((t.clientX - r.left) / r.width) * WIDTH, worldY: ((t.clientY - r.top) / r.height) * HEIGHT });
        }
      }, { passive: false, signal: off.signal });
    listen('touchstart', press);
    listen('touchmove', move);
    listen('touchend', release);
    listen('touchcancel', release);
    scene.events.once('shutdown', () => off.abort());
  }

  setHammers(n: number) {
    if (!this.enabled) return;
    this.hammerCount.setText(`${n}`);
    this.hammerBtn.setAlpha(n > 0 ? 1 : 0.4);
  }

  setHypnos(n: number) {
    if (!this.enabled) return;
    this.hypnoCount.setText(`${n}`);
    this.hypnoBtn.setAlpha(n > 0 ? 1 : 0.4);
  }

  reset() {
    this.joyId = this.fireId = -1;
    this.moveX = this.moveY = 0;
    this.firing = false;
    this.joyBase.setVisible(false);
    this.joyKnob.setVisible(false);
  }
}
