import Phaser from 'phaser';
import { audio } from '../audio';
import { HEIGHT, VERSION, WIDTH } from '../config';
import { NAME_MAX, addHighScore, getPracticeBest, isHighScore, savePracticeScore } from '../save';
import { Starfield, button, setupCamera, text } from '../ui';

interface Data {
  score: number;
  level: number;
  start: number; // level the run started on; only runs from level 1 count for the leaderboard
}

export class GameOverScene extends Phaser.Scene {
  private stars!: Starfield;

  constructor() {
    super('GameOver');
  }

  create(data: Data) {
    setupCamera(this);
    this.stars = new Starfield(this, this.textures.exists('background'));
    audio.stopMusic();
    // Let the name box receive Space and arrow keys.
    this.input.keyboard!.clearCaptures();

    text(this, WIDTH / 2, 160, 'GAME OVER', 88, '#ff4444');
    text(this, WIDTH / 2, 260, `SCORE  ${data.score}`, 40);
    text(this, WIDTH / 2, 310, `Reached level ${data.level}`, 22, '#aabbcc');

    if (data.start > 1) {
      const isBest = savePracticeScore(data.start, data.score);
      const best = getPracticeBest(data.start);
      text(this, WIDTH / 2, 380, isBest ? `NEW PRACTICE BEST FOR LEVEL ${data.start}!` : `Practice best for level ${data.start}: ${best}`, 28, '#ffd84a');
      text(this, WIDTH / 2, 425, 'Start at level 1 to get on the world leaderboard', 20, '#8899aa');
      const again = () => this.scene.start('Game', { level: data.start });
      button(this, WIDTH / 2, 510, 'TRY AGAIN', again);
      button(this, WIDTH / 2, 590, 'CHOOSE A LEVEL', () => this.scene.start('LevelSelect'), 320, 60, 0x44506a);
      button(this, WIDTH / 2, 670, 'MENU', () => this.scene.start('Title'), 320, 60, 0x44506a);
      return;
    }

    // Any score can go on the world leaderboard, so always ask for a name
    if (data.score <= 0) {
      button(this, WIDTH / 2, 470, 'PLAY AGAIN', () => this.scene.start('LevelSelect'));
      button(this, WIDTH / 2, 550, 'MENU', () => this.scene.start('Title'), 320, 60, 0x44506a);
      return;
    }

    text(this, WIDTH / 2, 380, isHighScore(data.score) ? '🏆 HIGH SCORE! Enter your name:' : 'Enter your name:', 28, '#ffd84a');
    const input = document.getElementById('name-entry') as HTMLInputElement;
    input.value = localStorage.getItem('zss2.lastName') ?? '';
    input.style.display = 'block';
    // The box is a web page element, so keep it lined up with the game picture: between the prompt and SAVE
    const place = () => {
      const r = this.game.canvas.getBoundingClientRect();
      const k = r.width / WIDTH;
      input.style.left = `${r.left + r.width / 2}px`;
      input.style.top = `${r.top + (462 / HEIGHT) * r.height}px`;
      input.style.width = `${Math.min(r.width * 0.9, Math.max(260, 560 * k))}px`;
      input.style.height = `${Math.max(30, 66 * k)}px`;
      input.style.fontSize = `${Math.max(16, 22 * k)}px`; // under 16px, iPhones zoom in on the page
    };
    place();
    this.scale.on('resize', place);
    window.addEventListener('resize', place);
    setTimeout(() => input.focus(), 50);

    let saved = false;
    const save = () => {
      if (saved) return;
      saved = true;
      const name = (input.value.trim() || 'ANON').toUpperCase().slice(0, NAME_MAX);
      try { localStorage.setItem('zss2.lastName', name); } catch { /* ignore */ }
      input.style.display = 'none';
      input.removeEventListener('keydown', onKey);
      const entry = { name, score: data.score, level: data.level, date: new Date().toLocaleDateString(), version: VERSION };
      this.scene.start('HighScores', { highlight: addHighScore(entry), submit: entry });
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') save();
    };
    input.addEventListener('keydown', onKey);
    button(this, WIDTH / 2, 560, 'SAVE', save, 220, 56);
    this.events.once('shutdown', () => {
      this.scale.off('resize', place);
      window.removeEventListener('resize', place);
      input.style.display = 'none';
      input.removeEventListener('keydown', onKey);
    });
  }

  update(_t: number, delta: number) {
    this.stars.update(delta / 1000);
  }
}
