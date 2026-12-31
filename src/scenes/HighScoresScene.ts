import Phaser from 'phaser';
import { audio } from '../audio';
import { HEIGHT, PHONE, WIDTH } from '../config';
import { ONLINE_SCORES, fetchTopScores, submitScore } from '../leaderboard';
import { mathOn } from '../math';
import { getHighScores, type HighScore } from '../save';
import { Starfield, button, setupCamera, text } from '../ui';

interface Data {
  highlight?: number;   // row to flash on this device's list
  submit?: HighScore;   // score from the run that just ended
  // Kept when the phone is turned, which lays this screen out again
  sent?: Promise<number>; // so the score is never sent twice
  world?: boolean;        // which list was showing
  math?: boolean;         // math mode's own board (it follows the setting if this is left out)
}

export class HighScoresScene extends Phaser.Scene {
  private stars!: Starfield;
  private list!: Phaser.GameObjects.Container;
  private subtitle!: Phaser.GameObjects.Text;
  private math = false;
  private shown = 0; // which request the screen is waiting for; older answers are ignored

  constructor() {
    super('HighScores');
  }

  create(data: Data) {
    setupCamera(this, false, true);
    const upright = HEIGHT > WIDTH;
    this.math = !PHONE && (data.math ??= mathOn());
    this.stars = new Starfield(this, this.textures.exists('background'));
    audio.playMusic('music-menu');

    text(this, WIDTH / 2, upright ? 180 : PHONE ? 56 : 80, this.math ? 'MATH HIGH SCORES' : 'HIGH SCORES', 56, '#ffd84a');
    this.subtitle = text(this, WIDTH / 2, upright ? 260 : PHONE ? 110 : 128, '', 16, '#8899aa', upright ? { align: 'center', wordWrap: { width: WIDTH - 60 } } : {});
    this.list = this.add.container(0, 0);

    if (data.submit && ONLINE_SCORES && !data.sent) {
      data.sent = submitScore(data.submit);
      data.sent.catch((e) => console.warn(e));
    }
    const submitted = data.sent ?? null;

    const y = HEIGHT - (PHONE ? 58 : 70), h = PHONE ? 78 : 56;
    // Side by side, or on top of each other when upright
    const at = (i: number): [number, number] => upright ? [WIDTH / 2, HEIGHT - 236 + i * 94] : [WIDTH / 2 + i * (PHONE ? 330 : 298), y];
    const w = PHONE ? 300 : 276, [first, last] = PHONE ? [-1, 1] : [-1.5, 1.5]; // computers and iPads have a fourth button
    button(this, ...at(first), 'PLAY', () => this.scene.start('LevelSelect'), w, h);
    const toggle = button(this, ...at(PHONE ? 0 : -0.5), '', () => show(!global), w, h, 0x44506a);
    if (!PHONE) button(this, ...at(0.5), this.math ? 'NORMAL MODE' : 'MATH MODE', () => this.scene.start('HighScores', { math: !this.math, world: global }), w, h, 0x9a6a00);
    button(this, ...at(last), 'MENU', () => this.scene.start('Title'), w, h, 0x44506a);
    this.input.keyboard!.once('keydown-ENTER', () => this.scene.start('LevelSelect'));

    let global = false;
    const show = (g: boolean) => {
      global = data.world = g;
      (toggle.list[1] as Phaser.GameObjects.Text).setText(g ? 'THIS DEVICE' : 'WORLD');
      if (g) void this.showGlobal(submitted);
      else this.showLocal(data.highlight);
    };
    // A local test run goes on this device's list; everything else opens the world list.
    show(data.world ?? (ONLINE_SCORES || !data.submit));
  }

  private showLocal(highlight?: number, note = 'Scores from this device, for runs that start at level 1') {
    this.shown++;
    this.subtitle.setText(note);
    this.draw(getHighScores(this.math), highlight ?? -1);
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
      const scores = await fetchTopScores(this.math);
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

    if (HEIGHT > WIDTH) {
      // Upright there's no room for the version and date
      const step = Math.min(70, (HEIGHT - 760) / 10);
      scores.forEach((s, i) => {
        const y = 350 + i * step, color = i === highlight ? '#ffd84a' : '#ffffff';
        const row = [
          text(this, 90, y, `${i + 1}.`, 26, color).setOrigin(1, 0.5),
          fitName(text(this, 112, y, s.name, 26, color).setOrigin(0, 0.5), 400),
          text(this, 690, y, `${s.score}`, 26, color).setOrigin(1, 0.5),
          text(this, 712, y, `LV ${s.level}`, 22, '#9fcf9f').setOrigin(0, 0.5),
        ];
        this.list.add(row);
        if (i === highlight) this.tweens.add({ targets: row, alpha: 0.35, duration: 350, yoyo: true, repeat: -1 });
      });
      if (highlight === 0) {
        this.subtitle.setText('');
        this.list.add(text(this, WIDTH / 2, 260, '🏆 NEW HIGH SCORE! 🏆', 30, '#ffd84a'));
      }
      return;
    }

    const x0 = PHONE ? (WIDTH - 1440) / 2 + 40 : 0;
    scores.forEach((s, i) => {
      const y = PHONE ? 158 + i * 45 : 190 + i * 42;
      const color = i === highlight ? '#ffd84a' : '#ffffff';
      const row = [
        text(this, x0 + 250, y, `${i + 1}.`, 26, color).setOrigin(1, 0.5),
        fitName(text(this, x0 + 275, y, s.name, 26, color).setOrigin(0, 0.5), this.math ? 325 : 420),
        ...(s.grade === undefined ? [] : [text(this, x0 + 620, y, `GRADE ${s.grade || 'K'}`, 20, '#8fd0ff').setOrigin(0, 0.5)]),
        text(this, x0 + 860, y, `${s.score}`, 26, color).setOrigin(1, 0.5),
        text(this, x0 + 900, y, `LV ${s.level}`, 22, '#9fcf9f').setOrigin(0, 0.5),
        text(this, x0 + (PHONE ? 1010 : 1000), y, s.version ? `v${s.version}` : '', 18, '#7fa8ff').setOrigin(0, 0.5),
        text(this, x0 + (PHONE ? 1125 : 1080), y, s.date, 18, '#8899aa').setOrigin(0, 0.5),
      ];
      this.list.add(row);
      if (i === highlight) this.tweens.add({ targets: row, alpha: 0.35, duration: 350, yoyo: true, repeat: -1 });
    });

    if (highlight === 0 && PHONE) this.subtitle.setText(''); // no room below the list
    if (highlight === 0) this.list.add(text(this, WIDTH / 2, PHONE ? 110 : 625, '🏆 NEW HIGH SCORE! 🏆', 30, '#ffd84a'));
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
