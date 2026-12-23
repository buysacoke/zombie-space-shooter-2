import Phaser from 'phaser';
import { audio } from '../audio';
import { HEIGHT, WIDTH } from '../config';
import { getHighScores } from '../save';
import { Starfield, button, text } from '../ui';

export class HighScoresScene extends Phaser.Scene {
  private stars!: Starfield;

  constructor() {
    super('HighScores');
  }

  create(data: { highlight?: number }) {
    this.stars = new Starfield(this, this.textures.exists('background'));
    audio.playMusic('music-menu');

    text(this, WIDTH / 2, 80, 'HIGH SCORES', 56, '#ffd84a');
    text(this, WIDTH / 2, 128, 'This device only — the global leaderboard comes later', 16, '#8899aa');

    const scores = getHighScores();
    if (scores.length === 0) text(this, WIDTH / 2, 330, 'No scores yet. Go shoot some zombies!', 26, '#aabbcc');

    scores.forEach((s, i) => {
      const y = 190 + i * 42;
      const color = i === data.highlight ? '#ffd84a' : '#ffffff';
      const row = [
        text(this, 250, y, `${i + 1}.`, 26, color).setOrigin(1, 0.5),
        fitName(text(this, 275, y, s.name, 26, color).setOrigin(0, 0.5), 420),
        text(this, 860, y, `${s.score}`, 26, color).setOrigin(1, 0.5),
        text(this, 900, y, `LV ${s.level}`, 22, '#9fcf9f').setOrigin(0, 0.5),
        text(this, 1010, y, s.date, 18, '#8899aa').setOrigin(0, 0.5),
      ];
      if (i === data.highlight) {
        this.tweens.add({ targets: row, alpha: 0.35, duration: 350, yoyo: true, repeat: -1 });
      }
    });

    if (data.highlight === 0) text(this, WIDTH / 2, 625, '🏆 NEW HIGH SCORE! 🏆', 30, '#ffd84a');

    button(this, WIDTH / 2 - 180, HEIGHT - 70, 'PLAY', () => this.scene.start('LevelSelect'), 300, 56);
    button(this, WIDTH / 2 + 180, HEIGHT - 70, 'MENU', () => this.scene.start('Title'), 300, 56, 0x44506a);
    this.input.keyboard!.once('keydown-ENTER', () => this.scene.start('LevelSelect'));
  }

  update(_t: number, delta: number) {
    this.stars.update(delta / 1000);
  }
}

/** Long names shrink to fit (down to 16px), then get cut off with "…". */
function fitName(t: Phaser.GameObjects.Text, maxW: number) {
  let size = 26;
  while (t.width > maxW && size > 16) {
    size -= 2;
    t.setFontSize(size);
  }
  const full = t.text;
  let n = full.length;
  while (t.width > maxW && n > 1) t.setText(full.slice(0, --n) + '…');
  return t;
}
