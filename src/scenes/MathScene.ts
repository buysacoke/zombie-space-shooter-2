import Phaser from 'phaser';
import { audio } from '../audio';
import { HEIGHT, WIDTH } from '../config';
import { mathLine } from '../game/quiz';
import { GRADES, type Grade, mathGrade, mathOn, setMath } from '../math';
import { Starfield, button, setupCamera, text } from '../ui';

/** Math mode settings: on or off, and which grade. */
export class MathScene extends Phaser.Scene {
  private stars!: Starfield;

  constructor() {
    super('Math');
  }

  create() {
    setupCamera(this);
    this.stars = new Starfield(this, this.textures.exists('background'));
    audio.playMusic('music-menu');
    const cx = WIDTH / 2;
    text(this, cx, 90, 'MATH MODE', 60, '#ffd84a');
    text(this, cx, 152, 'Solve a problem every other wave, for each power-up, and to come back to life', 20, '#aabbcc');

    const draw = () => this.scene.restart();
    const on = mathOn();
    button(this, cx, 228, on ? 'MATH MODE IS ON' : 'MATH MODE IS OFF', () => {
      setMath({ on: !on });
      draw();
    }, 460, 70, on ? 0x2a8a3a : 0x44506a);

    const pick = (g: number) => {
      if (!GRADES[g]) return;
      setMath({ grade: g as Grade, on: true });
      draw();
    };
    text(this, cx, 318, 'CHOOSE A GRADE', 28);
    GRADES.forEach((g, i) => {
      const x = cx + (i - 2) * 236, y = 462, mine = on && i === mathGrade();
      this.add.rectangle(x, y, 218, 214, mine ? 0x1d4a26 : 0x1b2340, 0.95).setStrokeStyle(mine ? 7 : 4, mine ? 0xffd84a : 0x7fa8ff)
        .setInteractive({ useHandCursor: true }).on('pointerup', () => pick(i));
      text(this, x, y - 74, g.name, i ? 24 : 21, mine ? '#ffd84a' : '#ffffff');
      mathLine(this, x, y - 14, g.example, 38, on && !mine ? '#8899aa' : '#ffffff');
      text(this, x, y + 60, g.about, 17, '#aabbcc', { align: 'center' });
    });

    text(this, cx, 616, 'Teachers: this link opens the game with math mode on', 18, '#aabbcc');
    text(this, cx, 646, 'buysacoke.com/zombie-space-shooter-2/mm', 20, '#8fd0ff');
    const back = () => this.scene.start('Title');
    button(this, cx, HEIGHT - 80, on ? 'DONE' : '◀\uFE0E BACK', back, 240, 56, on ? 0x2a8a3a : 0x44506a);

    const kb = this.input.keyboard!;
    kb.on('keydown-LEFT', () => pick(mathGrade() - 1));
    kb.on('keydown-RIGHT', () => pick(mathGrade() + 1));
    kb.on('keydown-ENTER', back);
    kb.on('keydown-ESC', back);
  }

  update(_t: number, delta: number) {
    this.stars.update(delta / 1000);
  }
}
