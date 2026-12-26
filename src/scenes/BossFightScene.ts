import Phaser from 'phaser';
import { audio } from '../audio';
import { HEIGHT, PHONE, WIDTH } from '../config';
import { type BossKind, bossKind, bossName } from '../game/bosses';
import { Starfield, button, setupCamera, text } from '../ui';

export interface BossResult {
  level: number;
  won: boolean;
  seconds: number;
}

const ART: Record<BossKind, string> = { original: 'boss', goo: 'boss-goo', mothership: 'boss-mothership', zombipede: 'boss-zombipede' };
const COLS = 4;
const SHOWN = 8; // each boss, then its tougher repeat

/** Testing only (not in the online build): go straight to any boss. Nothing is saved or unlocked. */
export class BossFightScene extends Phaser.Scene {
  private stars!: Starfield;
  private selected = 1;
  private cards: Phaser.GameObjects.Rectangle[] = [];

  constructor() {
    super('BossFight');
  }

  create(data: { result?: BossResult }) {
    setupCamera(this);
    this.stars = new Starfield(this, this.textures.exists('background'));
    audio.playMusic('music-menu');
    const r = data.result;
    text(this, WIDTH / 2, PHONE ? 60 : 80, 'BOSS FIGHT', 52, '#8dff5a');
    text(this, WIDTH / 2, 132, 'Testing only: nothing is saved or unlocked', 20, '#aabbcc');
    if (r) {
      const s = Math.round(r.seconds);
      text(this, WIDTH / 2, 172, r.won ? `You beat ${bossName(r.level)} in ${s} seconds!` : `${bossName(r.level)} got you after ${s} seconds. Enter to try again`, 22, r.won ? '#ffd84a' : '#ff8866');
    }

    this.cards = [];
    for (let lv = 1; lv <= SHOWN; lv++) {
      const x = WIDTH / 2 + (((lv - 1) % COLS) - (COLS - 1) / 2) * (PHONE ? 350 : 290);
      const y = (PHONE ? 312 : 310) + Math.floor((lv - 1) / COLS) * 240;
      const card = this.add.rectangle(x, y, PHONE ? 335 : 266, 216, 0x1b2340, 0.95).setStrokeStyle(4, 0x7fa8ff)
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => this.select(lv))
        .on('pointerup', () => this.fight(lv));
      this.cards.push(card);
      const img = this.add.image(x, y - 32, ART[bossKind(lv)]);
      img.setScale(Math.min(210 / img.width, 124 / img.height));
      text(this, x, y + 54, bossName(lv), 19, '#ffffff', PHONE ? { fontSize: '17px' } : {});
      text(this, x, y + 84, `Level ${lv}`, 17, '#aabbcc');
    }
    this.select(r?.level ?? 1);

    if (PHONE) button(this, Math.max(190, WIDTH * 0.13), 70, '◀\uFE0E BACK', () => this.scene.start('Title'), 200, 78, 0x44506a);
    else button(this, WIDTH / 2, HEIGHT - 62, '◀\uFE0E BACK', () => this.scene.start('Title'), 220, 54, 0x44506a);
    const kb = this.input.keyboard!;
    kb.on('keydown-LEFT', () => this.select(this.selected - 1));
    kb.on('keydown-RIGHT', () => this.select(this.selected + 1));
    kb.on('keydown-UP', () => this.select(this.selected - COLS));
    kb.on('keydown-DOWN', () => this.select(this.selected + COLS));
    kb.on('keydown-ENTER', () => this.fight(this.selected));
    kb.on('keydown-ESC', () => this.scene.start('Title'));
  }

  private select(lv: number) {
    if (lv < 1 || lv > SHOWN) return;
    this.selected = lv;
    this.cards.forEach((c, i) => c.setScale(i + 1 === lv ? 1.05 : 1).setStrokeStyle(i + 1 === lv ? 6 : 4, i + 1 === lv ? 0xffd84a : 0x7fa8ff));
  }

  private fight(level: number) {
    this.scene.start('Game', { level, boss: true });
  }

  update(_t: number, delta: number) {
    this.stars.update(delta / 1000);
  }
}
