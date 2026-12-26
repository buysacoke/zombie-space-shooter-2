import Phaser from 'phaser';
import { fit } from '../assets';
import { audio } from '../audio';
import { HEIGHT, TUNABLE, VERSION, WIDTH } from '../config';
import { Starfield, button, setupCamera, text } from '../ui';

export class TitleScene extends Phaser.Scene {
  private stars!: Starfield;

  constructor() {
    super('Title');
  }

  create() {
    setupCamera(this);
    this.stars = new Starfield(this, this.textures.exists('background'));
    audio.playMusic('music-menu');

    const zombie = fit(this.add.image(WIDTH / 2 - 330, 200, 'zombie'), 123);
    const zombie2 = fit(this.add.image(WIDTH / 2 + 330, 200, 'zombie-armored'), 123);
    this.tweens.add({ targets: [zombie, zombie2], y: 215, angle: { from: -6, to: 6 }, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    text(this, WIDTH / 2, 170, 'ZOMBIE', 84, '#8dff5a');
    text(this, WIDTH / 2, 255, 'SPACE SHOOTER 2', 56, '#ffffff');
    text(this, WIDTH / 2, 320, `PROTOTYPE v${VERSION}`, 18, '#c8a84b');

    button(this, WIDTH / 2, 430, 'PLAY', () => this.scene.start('LevelSelect'));
    button(this, WIDTH / 2, 510, 'HIGH SCORES', () => this.scene.start('HighScores', {}));
    if (TUNABLE) {
      // Testing only: the online build has neither of these
      button(this, WIDTH / 2, 590, 'BOSS FIGHT', () => this.scene.start('BossFight', {}), 320, 60, 0x8a2a2a);
      button(this, WIDTH / 2, 670, 'TUNING ⚙', () => this.game.events.emit('toggle-tuning'), 320, 60, 0x44506a);
    }

    text(this, WIDTH / 2, HEIGHT - 60,
      `Arrows/WASD move · Space fire · H hammer · R hypno · Esc pause · M mute${TUNABLE ? ' · [`] tuning' : ''}`, 16, '#8899aa');

    this.input.keyboard!.once('keydown-ENTER', () => this.scene.start('LevelSelect'));
  }

  update(_t: number, delta: number) {
    this.stars.update(delta / 1000);
  }
}
