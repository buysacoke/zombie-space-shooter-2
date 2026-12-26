import Phaser from 'phaser';
import { audio } from '../audio';
import { HEIGHT, WIDTH } from '../config';
import { ONLINE_SCORES, fetchTopScores, submitScore } from '../leaderboard';
import { getHighScores, type HighScore } from '../save';
import { Starfield, button, setupCamera, text } from '../ui';

interface Data {
  highlight?: number;   // row to flash on this device's list
  submit?: HighScore;   // score from the run that just ended
}

export class HighScoresScene extends Phaser.Scene {
  private stars!: Starfield;
  private list!: Phaser.GameObjects.Container;
  private subtitle!: Phaser.GameObjects.Text;
  private shown = 0; // which request the screen is waiting for; older answers are ignored

  constructor() {
    super('HighScores');
  }

  create(data: Data) {
    setupCamera(this);
    this.stars = new Starfield(this, this.textures.exists('background'));
    audio.playMusic('music-menu');

    text(this, WIDTH / 2, 80, 'HIGH SCORES', 56, '#ffd84a');
    this.subtitle = text(this, WIDTH / 2, 128, '', 16, '#8899aa');
    this.list = this.add.container(0, 0);

    let submitted: Promise<number> | null = null;
    if (data.submit && ONLINE_SCORES) {
      submitted = submitScore(data.submit);
      submitted.catch((e) => console.warn(e));
    }

    const y = HEIGHT - 70;
    button(this, WIDTH / 2 - 330, y, 'PLAY', () => this.scene.start('LevelSelect'), 300, 56);
    const toggle = button(this, WIDTH / 2, y, '', () => show(!global), 300, 56, 0x44506a);
    button(this, WIDTH / 2 + 330, y, 'MENU', () => this.scene.start('Title'), 300, 56, 0x44506a);
    this.input.keyboard!.once('keydown-ENTER', () => this.scene.start('LevelSelect'));

    let global = false;
    const show = (g: boolean) => {
      global = g;
      (toggle.list[1] as Phaser.GameObjects.Text).setText(g ? 'THIS DEVICE' : 'WORLD');
      if (g) void this.showGlobal(submitted);
      else this.showLocal(data.highlight);
    };
    // A local test run goes on this device's list; everything else opens the world list.
    show(ONLINE_SCORES || !data.submit);
  }

  private showLocal(highlight?: number, note = 'Scores from this device, for runs that start at level 1') {
    this.shown++;
    this.subtitle.setText(note);
    this.draw(getHighScores(), highlight ?? -1);
  }

  private async showGlobal(submitted: Promise<number> | null) {
    const ticket = ++this.shown;
    this.subtitle.setText(ONLINE_SCORES ? 'Everyone, everywhere, for runs that start at level 1' : 'Runs that start at level 1 (scores from this test version are not sent)');
    this.list.removeAll(true);
    this.list.add(text(this, WIDTH / 2, 330, 'LOADING...', 26, '#aabbcc'));
    const stale = () => ticket !== this.shown || !this.scene.isActive();
    try {
      let id = -1;
      let failed = false;
      if (submitted) {
        try {
          id = await submitted;
        } catch {
          failed = true;
        }
      }
      const scores = await fetchTopScores();
      if (stale()) return;
      if (failed) this.subtitle.setText("Couldn't send your score. It's saved on this device.");
      else if (submitted && !scores.some((s) => s.id === id)) this.subtitle.setText("Score sent! It didn't reach the world top 10 this time.");
      this.draw(scores, scores.findIndex((s) => s.id === id));
    } catch (e) {
      console.warn(e);
      if (!stale()) this.showLocal(undefined, "Can't reach the world leaderboard. Showing scores from this device");
    }
  }

  private draw(scores: HighScore[], highlight: number) {
    this.list.removeAll(true);
    if (scores.length === 0) this.list.add(text(this, WIDTH / 2, 330, 'No scores yet. Go shoot some zombies!', 26, '#aabbcc'));

    scores.forEach((s, i) => {
      const y = 190 + i * 42;
      const color = i === highlight ? '#ffd84a' : '#ffffff';
      const row = [
        text(this, 250, y, `${i + 1}.`, 26, color).setOrigin(1, 0.5),
        fitName(text(this, 275, y, s.name, 26, color).setOrigin(0, 0.5), 420),
        text(this, 860, y, `${s.score}`, 26, color).setOrigin(1, 0.5),
        text(this, 900, y, `LV ${s.level}`, 22, '#9fcf9f').setOrigin(0, 0.5),
        text(this, 1000, y, s.version ? `v${s.version}` : '', 18, '#7fa8ff').setOrigin(0, 0.5),
        text(this, 1080, y, s.date, 18, '#8899aa').setOrigin(0, 0.5),
      ];
      this.list.add(row);
      if (i === highlight) this.tweens.add({ targets: row, alpha: 0.35, duration: 350, yoyo: true, repeat: -1 });
    });

    if (highlight === 0) this.list.add(text(this, WIDTH / 2, 625, '🏆 NEW HIGH SCORE! 🏆', 30, '#ffd84a'));
  }

  update(_t: number, delta: number) {
    this.stars.update(delta / 1000);
  }
}

/** Long names shrink to fit (down to 11px), then get cut off with "…". */
function fitName(t: Phaser.GameObjects.Text, maxW: number) {
  let size = parseInt(String(t.style.fontSize), 10);
  while (t.width > maxW && size > 11) t.setFontSize(--size);
  const full = t.text;
  let n = full.length;
  while (t.width > maxW && n > 1) t.setText(full.slice(0, --n) + '…');
  return t;
}
