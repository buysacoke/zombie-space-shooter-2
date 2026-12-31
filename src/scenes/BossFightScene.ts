import Phaser from 'phaser';
import { audio } from '../audio';
import { CUTOUT, HEIGHT, PHONE, T, TUNABLE, WIDTH } from '../config';
import { SPRITE_URLS, tacoKey } from '../assets';
import { type BossKind, armorKey, bossKind, bossName, placeCannon, placeGooEye } from '../game/bosses';
import { getReachedBoss } from '../save';
import { Starfield, button, setupCamera, text } from '../ui';

export interface BossResult {
  level: number;
  won: boolean;
  seconds: number;
}

const ART: Record<BossKind, string> = { original: 'boss', goo: 'boss-goo', mothership: 'boss-mothership', zombipede: 'boss-zombipede', taco: 'boss-taco' };
const COLS = 5;
const SHOWN = 10; // each boss, then its tougher repeat

/** Boss mode: fight any boss you've reached in Campaign (in the testing version, all of them). Nothing is saved or unlocked. */
export class BossFightScene extends Phaser.Scene {
  private stars!: Starfield;
  private selected = 1;
  private open = 0; // how many of the bosses you can fight
  private cards: Phaser.GameObjects.Rectangle[] = [];

  constructor() {
    super('BossFight');
  }

  create(data: { result?: BossResult }) {
    setupCamera(this);
    this.stars = new Starfield(this, this.textures.exists('background'));
    audio.playMusic('music-menu');
    const r = data.result;
    this.open = TUNABLE ? SHOWN : Math.min(SHOWN, getReachedBoss());
    text(this, WIDTH / 2, PHONE ? 60 : 80, 'BOSS MODE', 52, '#8dff5a');
    text(this, WIDTH / 2, 132, TUNABLE ? 'Testing version: every boss is open' : this.open ? 'Fight any boss you have reached in Campaign' : 'Reach a boss in Campaign to fight it here', 20, '#aabbcc');
    if (r) {
      const s = Math.round(r.seconds);
      text(this, WIDTH / 2, 172, r.won ? `You beat ${bossName(r.level)} in ${s} seconds!` : `${bossName(r.level)} got you after ${s} seconds. Enter to try again`, 22, r.won ? '#ffd84a' : '#ff8866');
    }

    this.cards = [];
    const step = PHONE ? (WIDTH * (1 - 2 * CUTOUT)) / COLS : 246;
    for (let lv = 1; lv <= SHOWN; lv++) {
      const x = WIDTH / 2 + (((lv - 1) % COLS) - (COLS - 1) / 2) * step;
      const y = (PHONE ? 312 : 310) + Math.floor((lv - 1) / COLS) * 240;
      const card = this.add.rectangle(x, y, step - (PHONE ? 14 : 20), 216, lv <= this.open ? 0x1b2340 : 0x1a1a22, 0.95).setStrokeStyle(4, lv <= this.open ? 0x7fa8ff : 0x444455);
      this.cards.push(card);
      if (lv > this.open) {
        text(this, x, y - 30, '🔒', 48, '#666677');
        text(this, x, y + 54, 'Locked', 16, '#777788');
        text(this, x, y + 84, `Level ${lv}`, 17, '#777788');
        continue;
      }
      card.setInteractive({ useHandCursor: true })
        .on('pointerover', () => this.select(lv))
        .on('pointerup', () => this.fight(lv));
      const kind = bossKind(lv);
      const img = this.add.image(x, y - 32, kind === 'taco' && lv >= T.bossArmorFromLevel ? tacoKey('-foil') : ART[kind]);
      img.setScale(Math.min(190 / img.width, 124 / img.height));
      if (kind === 'mothership' && !SPRITE_URLS['boss-mothership']) {
        for (const side of [-1, 1]) placeCannon(this.add.image(x, y, 'mothership-cannon'), img, side, Math.PI / 2);
      }
      if (lv >= T.bossArmorFromLevel && kind !== 'taco') this.add.image(x, y - 32, armorKey(kind)).setDisplaySize(img.displayWidth, img.displayHeight);
      if (kind === 'goo' && !SPRITE_URLS['boss-goo']) for (const side of [-1, 1]) placeGooEye(this.add.image(x, y, 'goo-eye'), img, side);
      text(this, x, y + 54, bossName(lv), PHONE ? 17 : 16, '#ffffff', PHONE ? { fontSize: '15px' } : {});
      text(this, x, y + 84, `Level ${lv}`, 17, '#aabbcc');
    }
    this.select(r?.level ?? 1);

    // Not a boss, but it needs testing too
    if (TUNABLE && PHONE) button(this, WIDTH - Math.max(210, WIDTH * 0.13), 70, 'ASTEROIDS', () => this.asteroids(), 240, 78, 0x6b5a48);
    else if (TUNABLE) button(this, WIDTH / 2 + 165, HEIGHT - 62, 'ASTEROID FIELD', () => this.asteroids(), 290, 54, 0x6b5a48);
    if (PHONE) button(this, Math.max(190, WIDTH * 0.13), 70, '◀\uFE0E BACK', () => this.scene.start('Title'), 200, 78, 0x44506a);
    else button(this, WIDTH / 2 - (TUNABLE ? 165 : 0), HEIGHT - 62, '◀\uFE0E BACK', () => this.scene.start('Title'), 220, 54, 0x44506a);
    const kb = this.input.keyboard!;
    kb.on('keydown-LEFT', () => this.select(this.selected - 1));
    kb.on('keydown-RIGHT', () => this.select(this.selected + 1));
    kb.on('keydown-UP', () => this.select(this.selected - COLS));
    kb.on('keydown-DOWN', () => this.select(this.selected + COLS));
    kb.on('keydown-ENTER', () => this.fight(this.selected));
    kb.on('keydown-ESC', () => this.scene.start('Title'));
  }

  private select(lv: number) {
    if (lv < 1 || lv > this.open) return;
    this.selected = lv;
    this.cards.slice(0, this.open).forEach((c, i) => c.setScale(i + 1 === lv ? 1.05 : 1).setStrokeStyle(i + 1 === lv ? 6 : 4, i + 1 === lv ? 0xffd84a : 0x7fa8ff));
  }

  private asteroids() {
    this.scene.start('Game', { level: T.asteroidFromLevel + 1, asteroids: true });
  }

  private fight(level: number) {
    if (level > this.open) return;
    this.scene.start('Game', { level, boss: true });
  }

  update(_t: number, delta: number) {
    this.stars.update(delta / 1000);
  }
}
