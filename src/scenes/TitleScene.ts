import Phaser from 'phaser';
import { audio } from '../audio';
import { HEIGHT, TUNABLE, VERSION, WIDTH } from '../config';
import { Starfield, button, text } from '../ui';

export class TitleScene extends Phaser.Scene {
  private stars!: Starfield;

  constructor() {
    super('Title');
  }

  create() {
    this.stars = new Starfield(this, this.textures.exists('background'));
    audio.playMusic('music-menu');

    const zombie = this.add.image(WIDTH / 2 - 330, 200, 'zombie').setScale(1.4);
    const zombie2 = this.add.image(WIDTH / 2 + 330, 200, 'zombie-armored').setScale(1.4);
    this.tweens.add({ targets: [zombie, zombie2], y: 215, angle: { from: -6, to: 6 }, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    text(this, WIDTH / 2, 170, 'ZOMBIE', 84, '#8dff5a');
    text(this, WIDTH / 2, 255, 'SPACE SHOOTER 2', 56, '#ffffff');
    text(this, WIDTH / 2, 320, `PROTOTYPE v${VERSION}`, 18, '#c8a84b', { fontStyle: 'italic' });

    button(this, WIDTH / 2, 430, 'PLAY', () => this.scene.start('LevelSelect'));
    button(this, WIDTH / 2, 510, 'HIGH SCORES', () => this.scene.start('HighScores', {}));
    if (TUNABLE) button(this, WIDTH / 2, 590, 'TUNING ⚙', () => this.game.events.emit('toggle-tuning'), 320, 60, 0x44506a);

    text(this, WIDTH / 2, HEIGHT - 60,
      `Arrows/WASD move · Space fire · H hammer · Esc pause · M mute${TUNABLE ? ' · ` tuning' : ''}`, 16, '#8899aa');

    this.input.keyboard!.once('keydown-ENTER', () => this.scene.start('LevelSelect'));
  }

  update(_t: number, delta: number) {
    this.stars.update(delta / 1000);
  }
}
