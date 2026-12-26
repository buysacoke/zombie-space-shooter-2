import Phaser from 'phaser';
import { HEIGHT, WIDTH } from '../config';
import { text } from '../ui';

const JOY_R = 70;
const FIRE = { x: WIDTH - 115, y: HEIGHT - 115, r: 74 };
const HAMMER = { x: WIDTH - 265, y: HEIGHT - 70, r: 50 };
const HYPNO = { x: WIDTH - 80, y: HEIGHT - 275, r: 50 };
const PAUSE = { x: WIDTH - 44, y: 44, r: 34 };

const inside = (p: Phaser.Input.Pointer, b: { x: number; y: number; r: number }) =>
  Math.hypot(p.worldX - b.x, p.worldY - b.y) < b.r + 12;

/**
 * iPad controls: a joystick appears wherever the left thumb touches,
 * FIRE (hold) bottom-right, HAMMER next to it, HYPNO above it, pause top-right.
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
    const depth = 150;
    this.joyBase = scene.add.circle(0, 0, JOY_R, 0xffffff, 0.08).setStrokeStyle(3, 0xffffff, 0.35).setDepth(depth).setVisible(false);
    this.joyKnob = scene.add.circle(0, 0, 30, 0xffffff, 0.35).setDepth(depth).setVisible(false);
    this.fireBtn = scene.add.circle(FIRE.x, FIRE.y, FIRE.r, 0xff3344, 0.25).setStrokeStyle(4, 0xff8888, 0.7).setDepth(depth);
    const fireLabel = text(scene, FIRE.x, FIRE.y, 'FIRE', 26).setDepth(depth).setAlpha(0.8);
    this.hammerBtn = scene.add.circle(HAMMER.x, HAMMER.y, HAMMER.r, 0xbb66ff, 0.25).setStrokeStyle(4, 0xd9a6ff, 0.7).setDepth(depth);
    const hammerIcon = scene.add.image(HAMMER.x, HAMMER.y - 4, 'hammer').setDepth(depth).setAlpha(0.85);
    hammerIcon.setScale(54 / Math.max(hammerIcon.width, hammerIcon.height));
    this.hammerCount = text(scene, HAMMER.x + 32, HAMMER.y + 30, '0', 20).setDepth(depth);
    this.hypnoBtn = scene.add.circle(HYPNO.x, HYPNO.y, HYPNO.r, 0xff2fa0, 0.25).setStrokeStyle(4, 0xff9ad2, 0.7).setDepth(depth);
    const hypnoIcon = scene.add.image(HYPNO.x, HYPNO.y - 4, 'goo-eye').setDepth(depth).setAlpha(0.85);
    hypnoIcon.setScale(54 / Math.max(hypnoIcon.width, hypnoIcon.height));
    this.hypnoCount = text(scene, HYPNO.x + 32, HYPNO.y + 30, '0', 20).setDepth(depth);
    const pauseBtn = scene.add.circle(PAUSE.x, PAUSE.y, PAUSE.r, 0xffffff, 0.12).setStrokeStyle(3, 0xffffff, 0.5).setDepth(depth);
    const pauseLabel = text(scene, PAUSE.x, PAUSE.y, 'II', 24).setDepth(depth);

    const all = [this.fireBtn, fireLabel, this.hammerBtn, hammerIcon, this.hammerCount, this.hypnoBtn, hypnoIcon, this.hypnoCount, pauseBtn, pauseLabel];
    if (!enabled) {
      all.forEach((o) => o.setVisible(false));
      return;
    }

    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.isBlocked()) return;
      if (inside(p, PAUSE)) return this.onPause();
      if (inside(p, FIRE)) {
        this.fireId = p.id;
        this.firing = true;
        this.fireBtn.setFillStyle(0xff3344, 0.55);
        return;
      }
      if (inside(p, HAMMER)) return this.onHammer();
      if (inside(p, HYPNO)) return this.onHypno();
      if (p.worldX < WIDTH * 0.55 && this.joyId === -1) {
        this.joyId = p.id;
        this.joyBase.setPosition(p.worldX, p.worldY).setVisible(true);
        this.joyKnob.setPosition(p.worldX, p.worldY).setVisible(true);
      }
    });

    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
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
    });

    const release = (p: Phaser.Input.Pointer) => {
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
    scene.input.on('pointerup', release);
    scene.input.on('pointerupoutside', release);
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
