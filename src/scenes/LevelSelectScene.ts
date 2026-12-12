import Phaser from 'phaser';
import { audio } from '../audio';
import { HEIGHT, WIDTH } from '../config';
import { getUnlockedLevel } from '../save';
import { Starfield, button, text } from '../ui';

const BOSS_NAMES = ['The Original', 'Big Goo', 'Zombie Mothership'];

export function bossName(level: number) {
  // Prototype: only The Original exists, so every level uses it for now.
  return level === 1 ? BOSS_NAMES[0] : `${BOSS_NAMES[0]} ${'+'.repeat(Math.min(level - 1, 5))}`;
}

export class LevelSelectScene extends Phaser.Scene {
  private stars!: Starfield;
  private selected = 1;
  private tiles: Phaser.GameObjects.Rectangle[] = [];

  constructor() {
    super('LevelSelect');
  }

  create() {
    this.stars = new Starfield(this, this.textures.exists('background'));
    audio.playMusic('music-menu');
    const unlocked = getUnlockedLevel();
    this.selected = unlocked;
    this.tiles = [];

    text(this, WIDTH / 2, 90, 'CHOOSE A LEVEL', 52, '#8dff5a');
    text(this, WIDTH / 2, 145, 'Beat a level\'s boss to unlock the next one', 20, '#aabbcc');

    const shown = Math.max(5, unlocked + 1);
    const cols = Math.min(5, shown);
    const size = 170, gap = 30;
    const startX = WIDTH / 2 - ((cols - 1) * (size + gap)) / 2;

    for (let lv = 1; lv <= shown; lv++) {
      const i = lv - 1;
      const x = startX + (i % cols) * (size + gap);
      const y = 300 + Math.floor(i / cols) * (size + 40);
      const open = lv <= unlocked;
      const tile = this.add
        .rectangle(x, y, size, size, open ? 0x1d4a26 : 0x1a1a22, 0.95)
        .setStrokeStyle(4, open ? 0x6fdc6f : 0x444455);
      this.tiles.push(tile);
      text(this, x, y - 30, open ? `${lv}` : '🔒', open ? 64 : 48, open ? '#ffffff' : '#666677');
      text(this, x, y + 45, open ? bossName(lv) : 'Locked', 15, open ? '#c8e8c8' : '#555566', {
        wordWrap: { width: size - 16 }, align: 'center',
      });
      if (open) {
        tile.setInteractive({ useHandCursor: true })
          .on('pointerover', () => this.select(lv))
          .on('pointerup', () => this.start(lv));
      }
    }
    this.select(this.selected);

    button(this, WIDTH / 2, HEIGHT - 80, '◀ BACK', () => this.scene.start('Title'), 220, 54, 0x44506a);

    const kb = this.input.keyboard!;
    kb.on('keydown-LEFT', () => this.select(Math.max(1, this.selected - 1)));
    kb.on('keydown-RIGHT', () => this.select(Math.min(unlocked, this.selected + 1)));
    kb.on('keydown-ENTER', () => this.start(this.selected));
    kb.on('keydown-ESC', () => this.scene.start('Title'));
  }

  private select(lv: number) {
    this.selected = lv;
    this.tiles.forEach((t, i) => t.setScale(i + 1 === lv ? 1.08 : 1));
  }

  private start(level: number) {
    this.scene.start('Game', { level });
  }

  update(_t: number, delta: number) {
    this.stars.update(delta / 1000);
  }
}
