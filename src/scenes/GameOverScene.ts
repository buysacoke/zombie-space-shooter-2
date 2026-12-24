import Phaser from 'phaser';
import { audio } from '../audio';
import { VERSION, WIDTH } from '../config';
import { NAME_MAX, addHighScore, isHighScore } from '../save';
import { Starfield, button, text } from '../ui';

interface Data {
  score: number;
  level: number;
}

export class GameOverScene extends Phaser.Scene {
  private stars!: Starfield;

  constructor() {
    super('GameOver');
  }

  create(data: Data) {
    this.stars = new Starfield(this, this.textures.exists('background'));
    audio.stopMusic();
    // Let the name box receive Space and arrow keys.
    this.input.keyboard!.clearCaptures();

    text(this, WIDTH / 2, 160, 'GAME OVER', 88, '#ff4444');
    text(this, WIDTH / 2, 260, `SCORE  ${data.score}`, 40);
    text(this, WIDTH / 2, 310, `Reached level ${data.level}`, 22, '#aabbcc');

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
      input.style.display = 'none';
      input.removeEventListener('keydown', onKey);
    });
  }

  update(_t: number, delta: number) {
    this.stars.update(delta / 1000);
  }
}
