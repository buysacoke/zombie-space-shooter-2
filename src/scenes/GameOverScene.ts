import Phaser from 'phaser';
import { audio } from '../audio';
import { HEIGHT, PHONE, VERSION, WIDTH } from '../config';
import { GRADES, type MathRun } from '../math';
import { NAME_MAX, addHighScore, getPracticeBest, isHighScore, savePracticeScore } from '../save';
import { BUTTON_H, BUTTON_STEP, Starfield, button, setupCamera, text, whenSideways } from '../ui';

/** Heights on the screen. The phone's are higher up, where the on-screen keyboard is less in the way. */
const heights = () => HEIGHT > WIDTH
  ? { title: 180, score: 270, level: 320, prompt: 390, note: 450, box: 460, boxH: 90, save: 565, first: 550 }
  : PHONE
  ? { title: 90, score: 175, level: 225, prompt: 290, note: 340, box: 358, boxH: 84, save: 468, first: 460 }
  : { title: 160, score: 260, level: 310, prompt: 380, note: 425, box: 462, boxH: 66, save: 560, first: 510 };

interface Data {
  score: number;
  level: number;
  start: number; // level the run started on; only runs from level 1 count for the leaderboard
  math?: MathRun | null; // set for runs in math mode
  isBest?: boolean; // practice runs: beat this device's best
}

export class GameOverScene extends Phaser.Scene {
  private stars!: Starfield;
  private turning = false; // laying the screen out again because the phone was turned

  constructor() {
    super('GameOver');
  }

  create(data: Data) {
    setupCamera(this, false, true);
    const Y = heights(), upright = HEIGHT > WIDTH;
    const m = data.math;
    if (m) Object.assign(Y, { title: 135, score: 230, level: 280 }); // room for one more line
    const again = this.turning;
    this.turning = false;
    this.stars = new Starfield(this, this.textures.exists('background'));
    audio.stopMusic();
    // Let the name box receive Space and arrow keys.
    this.input.keyboard!.clearCaptures();

    text(this, WIDTH / 2, Y.title, 'GAME OVER', 88, '#ff4444');
    text(this, WIDTH / 2, Y.score, `SCORE  ${data.score}`, 40);
    text(this, WIDTH / 2, Y.level, `Reached level ${data.level}${m ? ` · Math mode: ${GRADES[m.grade].name}` : ''}`, 22, '#aabbcc');
    if (m) text(this, WIDTH / 2, Y.level + 44, `${m.solved} MATH PROBLEM${m.solved === 1 ? '' : 'S'} SOLVED, ${m.wrong} WRONG`, 26, '#8dff5a');

    if (data.start > 1) {
      const isBest = (data.isBest ??= savePracticeScore(data.start, data.score, !!m));
      const best = getPracticeBest(data.start, !!m);
      text(this, WIDTH / 2, Y.prompt, isBest ? `NEW PRACTICE BEST FOR LEVEL ${data.start}!` : `Practice best for level ${data.start}: ${best}`, 28, '#ffd84a');
      text(this, WIDTH / 2, Y.note, `Start at level 1 to get${upright ? '\n' : ' '}on the ${m ? 'math' : 'world'} leaderboard`, 20, '#8899aa', { align: 'center' });
      button(this, WIDTH / 2, Y.first, 'TRY AGAIN', () => whenSideways(() => this.scene.start('Game', { level: data.start })));
      if (upright) {
        button(this, WIDTH / 2, Y.first + BUTTON_STEP, 'CHOOSE A LEVEL', () => this.scene.start('LevelSelect'), 320, BUTTON_H, 0x44506a);
        button(this, WIDTH / 2, Y.first + BUTTON_STEP * 2, 'MENU', () => this.scene.start('Title'), 320, BUTTON_H, 0x44506a);
        return;
      }
      const x = PHONE ? 180 : 0; // the last two sit side by side on a phone
      button(this, WIDTH / 2 - x, PHONE ? 560 : 590, 'CHOOSE A LEVEL', () => this.scene.start('LevelSelect'), 320, BUTTON_H, 0x44506a);
      button(this, WIDTH / 2 + x, PHONE ? 560 : 670, 'MENU', () => this.scene.start('Title'), 320, BUTTON_H, 0x44506a);
      return;
    }

    // Any score can go on the world leaderboard, so always ask for a name
    if (data.score <= 0) {
      button(this, WIDTH / 2, PHONE ? 400 : 470, 'PLAY AGAIN', () => this.scene.start('LevelSelect'));
      button(this, WIDTH / 2, PHONE ? 500 : 550, 'MENU', () => this.scene.start('Title'), 320, BUTTON_H, 0x44506a);
      return;
    }

    text(this, WIDTH / 2, Y.prompt, isHighScore(data.score, !!m) ? '🏆 HIGH SCORE! Enter your name:' : 'Enter your name:', 28, '#ffd84a');
    const input = document.getElementById('name-entry') as HTMLInputElement;
    if (!again) input.value = localStorage.getItem('zss2.lastName') ?? ''; // turned: keep what's typed
    input.style.display = 'block';
    // The box is a web page element, so keep it lined up with the game picture: between the prompt and SAVE
    const place = () => {
      const r = this.game.canvas.getBoundingClientRect();
      const k = r.width / WIDTH;
      input.style.left = `${r.left + r.width / 2}px`;
      input.style.top = `${r.top + window.scrollY + (Y.box / HEIGHT) * r.height}px`; // Safari slides the page for the keyboard
      input.style.width = `${Math.min(r.width * 0.9, Math.max(260, 560 * k))}px`;
      input.style.height = `${Math.max(30, Y.boxH * k)}px`;
      input.style.fontSize = `${Math.max(16, 22 * k)}px`; // under 16px, iPhones zoom in on the page
    };
    // Sideways, a phone's keyboard covers most of the screen. Safari usually slides the page so the box shows, but not
    // if the phone is turned while typing. So once things settle, move the box above the keyboard if it's still covered.
    let settle = 0;
    const uncover = () => {
      clearTimeout(settle);
      settle = window.setTimeout(() => {
        const seen = window.visualViewport;
        if (!PHONE || !seen || document.activeElement !== input) return;
        const box = input.getBoundingClientRect(), top = seen.pageTop - window.scrollY, bottom = top + seen.height;
        if (box.top >= top && box.bottom <= bottom) return;
        input.style.top = `${parseFloat(input.style.top) + Math.max(top + 4, bottom - box.height - 4) - box.top}px`;
      }, 450);
    };
    place();
    if (again) uncover();
    this.scale.on('resize', place);
    window.addEventListener('resize', place);
    window.visualViewport?.addEventListener('resize', uncover); // the keyboard opened or closed
    // Carry on after the name from last time, instead of typing in front of it
    const toEnd = () => setTimeout(() => input.setSelectionRange(input.value.length, input.value.length), 50);
    input.addEventListener('focus', toEnd);
    // A phone only opens its keyboard when the box is tapped, and may leave the page scrolled when it closes
    if (!PHONE) setTimeout(() => input.focus(), 50);
    const unscroll = () => {
      window.scrollTo(0, 0);
      place();
    };
    input.addEventListener('blur', unscroll);

    let saved = false;
    const save = () => {
      if (saved) return;
      saved = true;
      const name = (input.value.trim() || 'ANON').toUpperCase().slice(0, NAME_MAX);
      try { localStorage.setItem('zss2.lastName', name); } catch { /* ignore */ }
      input.blur();
      input.style.display = 'none';
      input.removeEventListener('keydown', onKey);
      const entry = { name, score: data.score, level: data.level, date: new Date().toLocaleDateString(), version: VERSION, ...(m ? { grade: m.grade } : {}) };
      this.scene.start('HighScores', { highlight: addHighScore(entry), submit: entry, math: !!m });
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') save();
    };
    input.addEventListener('keydown', onKey);
    button(this, WIDTH / 2, Y.save, 'SAVE', save, 220, PHONE ? 78 : 56);
    if (PHONE && !upright) text(this, WIDTH / 2, 560, 'Easier to type? Turn your phone upright', 18, '#8899aa');
    this.events.once('shutdown', () => {
      this.scale.off('resize', place);
      window.removeEventListener('resize', place);
      window.visualViewport?.removeEventListener('resize', uncover);
      clearTimeout(settle);
      input.removeEventListener('focus', toEnd);
      input.removeEventListener('blur', unscroll);
      if (!this.turning) input.style.display = 'none'; // hiding it would close the keyboard
      input.removeEventListener('keydown', onKey);
    });
  }

  /** The phone may have been turned: switch between the sideways and upright layouts, keeping the name being typed. */
  turned() {
    const upright = matchMedia('(orientation: portrait)').matches;
    if (upright === HEIGHT > WIDTH) return;
    this.turning = true;
    this.scene.restart(this.scene.settings.data);
  }

  update(_t: number, delta: number) {
    this.stars.update(delta / 1000);
  }
}
