import Phaser from 'phaser';
import { fit } from '../assets';
import { audio } from '../audio';
import { HEIGHT, T, WIDTH } from '../config';
import { type MathRun, type Problem, makeProblem } from '../math';
import { button, text } from '../ui';

const PANEL_W = 860, PANEL_H = 620;
const BLUE = 0x24407a, PURPLE = 0x55205c, GREEN = 0x2a8a3a, RED = 0x8a2a2a, GRAY = 0x2a2f3c;

/** The arcade font's own minus, times and divide signs are thin or too low, so these are drawn, 7 × 7 pixels each. */
const SIGNS: Record<string, string[]> = {
  '−': ['.......', '.......', '#######', '#######', '.......', '.......', '.......'],
  '×': ['.......', '##...##', '.##.##.', '..###..', '.##.##.', '##...##', '.......'],
  '÷': ['..##...', '..##...', '.......', '######.', '.......', '..##...', '..##...'],
};

/** One line of math, like "7 × 8 = ?", in big arcade letters. */
export function mathLine(scene: Phaser.Scene, x: number, y: number, str: string, size: number, color = '#ffffff') {
  const t = text(scene, x, y, str.replace(/[−×÷]/g, ' '), size, color);
  const px = parseInt(String(t.style.fontSize), 10), dot = px / 8, edge = Math.max(3, px / 4) / 2;
  const g = scene.add.graphics();
  [...str].forEach((c, i) => {
    const sign = SIGNS[c];
    if (!sign) return;
    const x0 = x + (i - str.length / 2) * px, y0 = y - px / 2;
    for (const [paint, grow] of [[0x000000, edge], [Phaser.Display.Color.HexStringToColor(color).color, 0]]) {
      g.fillStyle(paint);
      sign.forEach((row, r) => [...row].forEach((on, k) => {
        if (on === '#') g.fillRect(x0 + k * dot - grow, y0 + r * dot - grow, dot + grow * 2 + 0.3, dot + grow * 2 + 0.3);
      }));
    }
  });
  return scene.add.container(0, 0, [t, g]);
}

interface Options {
  title: string;
  count: number;       // how many to get right
  level: number;
  onDone: () => void;
  onFail: () => void;  // too many wrong answers
  onGiveUp?: () => void;
  revive?: boolean;    // out of lives: a red screen that brings the ship back, piece by piece
}

/** The math pop-up: a problem and four big answers. A wrong answer shows the right one, then asks a new problem. */
export class MathQuiz {
  readonly view: Phaser.GameObjects.Container;
  private body: Phaser.GameObjects.Container;
  private progress: Phaser.GameObjects.Container;
  private panel: Phaser.GameObjects.Rectangle;
  private beat = 0;
  private problem!: Problem;
  private line!: Phaser.GameObjects.Container;
  private lineY = 0;
  private asked: string[] = [];
  private right = 0;
  private boxes: Phaser.GameObjects.Rectangle[] = [];
  private labels: Phaser.GameObjects.Text[] = [];
  private pressed = -1;   // the answer the finger or mouse went down on
  private selected = -1;  // picked with the arrow keys
  private wait = 0;       // showing "correct" or the right answer
  private then: (() => void) | null = null;
  private grace = 0;      // ignores leftover taps and key presses from the action
  private closed = false;

  constructor(private scene: Phaser.Scene, private run: MathRun, private o: Options) {
    const cx = WIDTH / 2, cy = HEIGHT / 2;
    this.body = scene.add.container(0, 0);
    this.progress = scene.add.container(0, 0);
    const back = scene.add.rectangle(cx, cy, WIDTH, HEIGHT, o.revive ? 0x3a0008 : 0x000000, o.revive ? 0.88 : 0.72).setInteractive();
    this.panel = scene.add.rectangle(cx, cy, PANEL_W, PANEL_H, o.revive ? 0x1d060d : 0x10182e, 0.98).setStrokeStyle(o.revive ? 9 : 5, o.revive ? 0xff3344 : 0xffd84a);
    this.view = scene.add.container(0, 0, [back, this.panel, text(scene, cx, cy - PANEL_H / 2 + 46, o.title, 34, o.revive ? '#ff9aa4' : '#ffd84a'), this.body, this.progress]);
    if (o.revive) {
      this.view.add(text(scene, cx, cy - PANEL_H / 2 - 42, 'YOU DIED!', 66, '#ff3344'));
      for (const side of [-1, 1]) this.view.add(fit(scene.add.image(cx + side * 350, cy - PANEL_H / 2 - 42, 'zombie-b'), 72));
    }
    if (o.onGiveUp) this.view.add(button(scene, cx, cy + PANEL_H / 2 + 44, 'END GAME', () => this.finish(o.onGiveUp!), 240, 50, RED));
    scene.input.keyboard!.on('keydown', this.onKey);
    this.ask();
  }

  destroy() {
    this.closed = true;
    this.scene.input.keyboard?.off('keydown', this.onKey);
    this.view.destroy();
  }

  update(dt: number) {
    this.grace -= dt;
    if (this.o.revive) {
      this.beat += dt;
      this.panel.setStrokeStyle(9 + 4 * Math.max(0, Math.sin(this.beat * 6)), 0xff3344);
    }
    if (this.wait <= 0) return;
    this.wait -= dt;
    if (this.wait > 0) return;
    const next = this.then;
    this.then = null;
    next?.();
  }

  private finish(then: () => void) {
    if (this.closed) return;
    this.destroy();
    then();
  }

  private ask() {
    const { scene, run, o } = this;
    const cx = WIDTH / 2, cy = HEIGHT / 2;
    const p = (this.problem = makeProblem(run.grade, o.level, this.asked.slice(-6)));
    this.asked.push(p.text);
    this.pressed = this.selected = -1;
    this.grace = 0.35;
    this.body.removeAll(true);
    if (o.count > 1) this.drawProgress();
    const pictures = run.grade === 0;
    this.lineY = cy - (!pictures ? 118 : o.count > 1 ? 140 : 158);
    this.body.add((this.line = mathLine(scene, cx, this.lineY, `${p.text} = ?`, 92)));
    if (pictures) this.drawPictures(cx, cy - 72);

    this.boxes = [];
    this.labels = [];
    p.choices.forEach((c, i) => {
      const x = cx + (i % 2 ? 200 : -200), y = cy + 45 + Math.floor(i / 2) * 118;
      const box = scene.add.rectangle(x, y, 376, 100, o.revive ? PURPLE : BLUE).setStrokeStyle(4, this.edge).setInteractive({ useHandCursor: true })
        // Only counts if the press started here: a thumb still holding FIRE could lift right on top of an answer
        .on('pointerdown', () => { if (this.grace <= 0) this.pressed = i; })
        .on('pointerup', () => { if (this.pressed === i) this.answer(i); })
        .on('pointerover', () => this.select(i));
      const label = text(scene, x, y, c, 52);
      this.boxes.push(box);
      this.labels.push(label);
      this.body.add([box, label, text(scene, x - 162, y - 30, `${i + 1}`, 18, '#7fa8ff')]);
    });
    this.drawWrongCount();
  }

  /** One wrecked ship per problem. Each right answer lights one up. */
  private drawProgress() {
    const { scene, o } = this, y = HEIGHT / 2 - 208, step = Math.min(72, 640 / o.count);
    this.progress.removeAll(true);
    const g = scene.add.graphics();
    this.progress.add(g);
    for (let i = 0; i < o.count; i++) {
      const x = WIDTH / 2 + (i - (o.count - 1) / 2) * step, done = i < this.right;
      g.fillStyle(done ? 0x1f7a35 : 0x000000, done ? 1 : 0.45).fillCircle(x, y, 26);
      g.lineStyle(4, done ? 0x8dff5a : i === this.right ? 0xffd84a : 0x6a3a44).strokeCircle(x, y, 26);
      const ship = fit(scene.add.image(x, y, 'ship'), 34, 38);
      if (!done) ship.setTint(0x33222a).setTintMode(Phaser.TintModes.FILL).setAngle(25);
      this.progress.add(ship);
    }
  }

  /** Kindergarten: zombies to count. The ones taken away are crossed out. */
  private drawPictures(cx: number, y: number) {
    const { a, b, op } = this.problem;
    const n = op === '+' ? a + b : a, gap = op === '+' ? 34 : 0, step = 46;
    const g = this.scene.add.graphics();
    for (let i = 0; i < n; i++) {
      const x = cx - ((n - 1) * step + gap) / 2 + i * step + (op === '+' && i >= a ? gap : 0);
      const gone = op === '−' && i >= a - b;
      this.body.add(fit(this.scene.add.image(x, y, op === '+' && i >= a ? 'zombie-armored' : 'zombie'), 40).setAlpha(gone ? 0.45 : 1));
      if (gone) g.lineStyle(6, 0xff4444).lineBetween(x - 17, y - 17, x + 17, y + 17).lineBetween(x + 17, y - 17, x - 17, y + 17);
    }
    this.body.add(g);
  }

  private drawWrongCount() {
    const cx = WIDTH / 2 - 78, y = HEIGHT / 2 + PANEL_H / 2 - 34, max = Math.round(T.mathWrongMax);
    const g = this.scene.add.graphics();
    for (let i = 0; i < max; i++) {
      const x = cx + 50 + i * 26;
      if (i < this.run.wrong) g.lineStyle(5, 0xff4444).lineBetween(x - 8, y - 8, x + 8, y + 8).lineBetween(x + 8, y - 8, x - 8, y + 8);
      else g.lineStyle(3, 0x55617a).strokeCircle(x, y, 8);
    }
    this.body.add([g, text(this.scene, cx + 20, y, 'WRONG ANSWERS', 20, '#aabbcc').setOrigin(1, 0.5)]);
  }

  private get edge() {
    return this.o.revive ? 0xe08aff : 0x7fa8ff;
  }

  private select(i: number) {
    if (this.wait > 0) return;
    this.selected = i;
    this.boxes.forEach((b, j) => b.setStrokeStyle(j === i ? 7 : 4, j === i ? 0xffd84a : this.edge));
  }

  private onKey = (e: KeyboardEvent) => {
    if (this.grace > 0 || this.wait > 0 || e.repeat) return;
    const s = this.selected;
    if (['1', '2', '3', '4'].includes(e.key)) this.answer(Number(e.key) - 1);
    else if (e.key === 'Enter' && s >= 0) this.answer(s);
    else if (e.key === 'ArrowLeft') this.select(s < 0 ? 0 : s - (s % 2));
    else if (e.key === 'ArrowRight') this.select(s < 0 ? 1 : s - (s % 2) + 1);
    else if (e.key === 'ArrowUp') this.select(s < 0 ? 0 : s % 2);
    else if (e.key === 'ArrowDown') this.select(s < 0 ? 2 : 2 + (s % 2));
  };

  private answer(i: number) {
    if (this.closed || this.wait > 0 || this.grace > 0 || !this.boxes[i]) return;
    const { run, o, problem } = this;
    const good = problem.choices.indexOf(problem.answer);
    this.boxes.forEach((b, j) => {
      b.setFillStyle(j === good ? GREEN : j === i ? RED : GRAY).setStrokeStyle(j === good ? 7 : 4, j === good ? 0x9fff9f : 0x55617a);
      if (j !== good && j !== i) this.labels[j].setAlpha(0.4);
    });
    if (i === good) {
      run.solved++;
      this.right++;
      if (o.count > 1) this.drawProgress();
      audio.play('sfx-powerup');
      this.wait = 0.7;
      this.then = () => (this.right >= o.count ? this.finish(o.onDone) : this.ask());
      return;
    }
    run.wrong++;
    audio.play('sfx-steal');
    this.boxes[i].setStrokeStyle(7, 0xff8888);
    this.wait = 2.4; // long enough to read the right answer
    this.line.destroy();
    this.body.add((this.line = mathLine(this.scene, WIDTH / 2, this.lineY, `${problem.text} = ${problem.answer}`, 92, '#8dff5a')));
    this.drawWrongCount();
    this.then = () => (run.wrong >= T.mathWrongMax ? this.finish(o.onFail) : this.ask());
  }
}
