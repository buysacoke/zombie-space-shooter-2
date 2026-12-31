import Phaser from 'phaser';
import { fit } from '../assets';
import { audio } from '../audio';
import { CUTOUT, HEIGHT, PHONE, TUNABLE, VERSION, WIDTH } from '../config';
import { FROM_MATH_LINK, GRADES, mathGrade, mathOn } from '../math';
import { BUTTON_H, Starfield, button, isTouch, setupCamera, text } from '../ui';

interface Mode {
  name: string;
  about: string;
  color: number;
  edge: number;
  art: (x: number, y: number, size: number) => void;
  start: () => void;
}

export class TitleScene extends Phaser.Scene {
  private stars!: Starfield;
  private cards: { box: Phaser.GameObjects.Container; bg: Phaser.GameObjects.Rectangle; mode: Mode }[] = [];
  private selected = 0;

  constructor() {
    super('Title');
  }

  create() {
    setupCamera(this);
    this.stars = new Starfield(this, this.textures.exists('background'));
    audio.playMusic('music-menu');

    const zombieY = PHONE ? 105 : 175;
    const side = PHONE ? 430 : 350;
    const zombie = fit(this.add.image(WIDTH / 2 - side, zombieY, 'zombie'), 123);
    const zombie2 = fit(this.add.image(WIDTH / 2 + side, zombieY, 'zombie-armored'), 123);
    this.tweens.add({ targets: [zombie, zombie2], y: zombieY + 15, angle: { from: -6, to: 6 }, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    text(this, WIDTH / 2, PHONE ? 68 : 135, 'ZOMBIE', PHONE ? 72 : 84, '#8dff5a');
    text(this, WIDTH / 2, PHONE ? 142 : 220, 'SPACE SHOOTER 2', PHONE ? 50 : 56, '#ffffff');
    text(this, WIDTH / 2, PHONE ? 190 : 278, `PROTOTYPE v${VERSION}`, 18, '#c8a84b');

    this.makeCards();

    // Everything else goes in a row below
    const row: [string, () => void, number][] = [['HIGH SCORES', () => this.scene.start('HighScores', {}), 0x44506a]];
    if (!PHONE) {
      const on = mathOn();
      row.push([on ? `MATH: ${GRADES[mathGrade()].name}` : 'MATH MODE', () => this.scene.start('Math'), on ? 0x9a6a00 : 0x44506a]);
    }
    if (TUNABLE) row.push(['TUNING ⚙', () => this.game.events.emit('toggle-tuning'), 0x44506a]); // testing version only
    const w = 370, y = PHONE ? 562 : 640;
    row.forEach(([label, go, color], i) => button(this, WIDTH / 2 + (i - (row.length - 1) / 2) * (w + 25), y, label, go, w, BUTTON_H, color));

    // Only iPhones and iPads have navigator.standalone; it's true when opened from the Home Screen
    const inSafari = (navigator as { standalone?: boolean }).standalone === false;
    const hints: string[] = [];
    if (PHONE && FROM_MATH_LINK) hints.push('Math mode works on computers and iPads');
    if (isTouch()) {
      hints.push('Left thumb: fly  ·  Right thumb: fire');
      if (inSafari) hints.push('Full screen: tap Share, then Add to Home Screen');
    } else hints.push(`Arrows/WASD move · Space fire · F hammer · G hypno · Esc pause · M mute${TUNABLE ? ' · [`] tuning' : ''}`);
    hints.slice(0, 2).forEach((h, i) => text(this, WIDTH / 2, HEIGHT - (PHONE ? 78 : 88) + i * 36, h, 16, i ? '#8899aa' : '#b4c4d6'));
  }

  /** The three ways to play: big cards, side by side. */
  private makeCards() {
    const modes: Mode[] = [
      {
        name: 'CAMPAIGN', about: mathOn() ? 'Beat every boss,\nwith math problems' : 'Level by level,\nbeat every boss', color: 0x1d5a2a, edge: 0x6fdc6f,
        art: (x, y, s) => {
          fit(this.add.image(x, y, 'ship'), s);
          for (const side of [-1, 1]) fit(this.add.image(x + side * s * 0.95, y + s * 0.08, side < 0 ? 'zombie' : 'zombie-runner'), s * 0.6);
        },
        start: () => this.scene.start('LevelSelect'),
      },
      {
        name: 'BOSS MODE', about: 'Fight the bosses\nyou have reached', color: 0x6a2230, edge: 0xff7a6a,
        art: (x, y, s) => fit(this.add.image(x, y, 'boss'), s * 1.1),
        start: () => this.scene.start('BossFight', {}),
      },
      {
        name: 'INFINITE MODE', about: 'Waves that never\nstop coming', color: 0x1f4a80, edge: 0x7fc4ff,
        art: (x, y, s) => this.infinity(x, y, s),
        start: () => this.scene.start('Game', { training: true }),
      },
    ];
    const gap = 28, w = Math.min(PHONE ? 430 : 370, (WIDTH * (PHONE ? 1 - 2 * CUTOUT : 0.94) - 2 * gap) / 3), h = PHONE ? 262 : 262;
    const y = PHONE ? 358 : 445;
    this.cards = modes.map((mode, i) => {
      const x = WIDTH / 2 + (i - 1) * (w + gap);
      const bg = this.add.rectangle(0, 0, w, h, mode.color, 0.92).setStrokeStyle(4, mode.edge).setInteractive({ useHandCursor: true })
        .on('pointerover', () => this.select(i))
        .on('pointerup', () => mode.start());
      const before = this.children.length;
      mode.art(0, -58, 100);
      const art = this.children.list.slice(before);
      const box = this.add.container(x, y, [
        bg, ...art,
        text(this, 0, 34, mode.name, 32, '#ffffff'),
        text(this, 0, 88, mode.about, 18, '#d8e4f0', { align: 'center', lineSpacing: 6 }),
      ]);
      return { box, bg, mode };
    });
    this.select(0);
    const kb = this.input.keyboard!;
    kb.on('keydown-LEFT', () => this.select(this.selected - 1));
    kb.on('keydown-RIGHT', () => this.select(this.selected + 1));
    kb.on('keydown-ENTER', () => modes[this.selected].start());
  }

  private select(i: number) {
    if (!this.cards[i]) return;
    this.selected = i;
    this.cards.forEach(({ box, bg, mode }, k) => {
      box.setScale(k === i ? 1.04 : 1);
      bg.setStrokeStyle(k === i ? 7 : 4, k === i ? 0xffd84a : mode.edge);
    });
  }

  /** A fat infinity sign, with a zombie in each loop. */
  private infinity(x: number, y: number, size: number) {
    const pts = Array.from({ length: 65 }, (_, i) => {
      const a = (i / 64) * Math.PI * 2, k = (size * 1.12) / (1 + Math.sin(a) ** 2);
      return new Phaser.Math.Vector2(x + Math.cos(a) * k, y + Math.sin(a) * Math.cos(a) * k * 1.35);
    });
    const g = this.add.graphics();
    for (const [width, color] of [[21, 0x0a0f1c], [13, 0x8dff5a]]) {
      g.lineStyle(width, color).strokePoints(pts);
      g.fillStyle(color);
      for (const p of pts) g.fillCircle(p.x, p.y, width / 2);
    }
    for (const side of [-1, 1]) fit(this.add.image(x + side * size * 0.63, y, side < 0 ? 'zombie-splitter' : 'zombie-dodger'), size * 0.44);
  }

  update(_t: number, delta: number) {
    this.stars.update(delta / 1000);
  }
}
