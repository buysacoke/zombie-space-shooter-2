import Phaser from 'phaser';
import { audio } from '../audio';
import { HEIGHT, PHONE, WIDTH } from '../config';
import { type TrainingRun, statsPanel } from '../game/training';
import { BUTTON_H, Starfield, button, setupCamera, text } from '../ui';

/** How your Infinite mode run went. Nothing is saved. */
export class TrainingDoneScene extends Phaser.Scene {
  private stars!: Starfield;

  constructor() {
    super('TrainingDone');
  }

  create(data: { run: TrainingRun }) {
    setupCamera(this);
    this.stars = new Starfield(this, this.textures.exists('background'));
    audio.playMusic('music-menu');
    text(this, WIDTH / 2, PHONE ? 80 : 130, 'INFINITE MODE', 52, '#8dff5a');
    statsPanel(this, data.run, WIDTH / 2, PHONE ? 150 : 215);

    const again = () => this.scene.start('Game', { training: true });
    const y = PHONE ? Math.min(HEIGHT - 80, 520) : 580, step = PHONE ? 400 : 345;
    button(this, WIDTH / 2 - step, y, 'PLAY AGAIN', again);
    button(this, WIDTH / 2, y, 'CAMPAIGN', () => this.scene.start('LevelSelect'));
    button(this, WIDTH / 2 + step, y, 'MENU', () => this.scene.start('Title'), 320, BUTTON_H, 0x44506a);
    this.input.keyboard!.on('keydown-ENTER', again);
    this.input.keyboard!.on('keydown-ESC', () => this.scene.start('Title'));
  }

  update(_t: number, delta: number) {
    this.stars.update(delta / 1000);
  }
}
