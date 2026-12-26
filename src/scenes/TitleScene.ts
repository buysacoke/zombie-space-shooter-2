import Phaser from 'phaser';
import { fit } from '../assets';
import { audio } from '../audio';
import { HEIGHT, PHONE, TUNABLE, VERSION, WIDTH } from '../config';
import { BUTTON_H, BUTTON_STEP, Starfield, button, isTouch, setupCamera, text } from '../ui';

export class TitleScene extends Phaser.Scene {
  private stars!: Starfield;

  constructor() {
    super('Title');
  }

  create() {
    setupCamera(this);
    this.stars = new Starfield(this, this.textures.exists('background'));
    audio.playMusic('music-menu');

    const up = PHONE ? 70 : 0; // the phone field is shorter
    const side = PHONE ? 430 : 330;
    const zombie = fit(this.add.image(WIDTH / 2 - side, 200 - up, 'zombie'), 123);
    const zombie2 = fit(this.add.image(WIDTH / 2 + side, 200 - up, 'zombie-armored'), 123);
    this.tweens.add({ targets: [zombie, zombie2], y: 215 - up, angle: { from: -6, to: 6 }, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    text(this, WIDTH / 2, 170 - up, 'ZOMBIE', 84, '#8dff5a');
    text(this, WIDTH / 2, 255 - up, 'SPACE SHOOTER 2', 56, '#ffffff');
    text(this, WIDTH / 2, 320 - up, `PROTOTYPE v${VERSION}`, 18, '#c8a84b');

    const y = PHONE ? 370 : 430;
    button(this, WIDTH / 2, y, 'PLAY', () => this.scene.start('LevelSelect'));
    button(this, WIDTH / 2, y + BUTTON_STEP, 'HIGH SCORES', () => this.scene.start('HighScores', {}));
    if (TUNABLE) {
      // Testing only: the online build has neither of these
      const x = PHONE ? 400 : 0; // side by side on a phone
      button(this, WIDTH / 2 - x, PHONE ? y : y + BUTTON_STEP * 2, 'BOSS FIGHT', () => this.scene.start('BossFight', {}), 320, BUTTON_H, 0x8a2a2a);
      button(this, WIDTH / 2 + x, PHONE ? y : y + BUTTON_STEP * 3, 'TUNING ⚙', () => this.game.events.emit('toggle-tuning'), 320, BUTTON_H, 0x44506a);
    }

    // Only iPhones and iPads have navigator.standalone; it's true when opened from the Home Screen
    const inSafari = (navigator as { standalone?: boolean }).standalone === false;
    if (isTouch()) {
      text(this, WIDTH / 2, HEIGHT - 95, 'Left thumb: fly  ·  Right thumb: fire', 18, '#c8d8e8');
      if (inSafari) text(this, WIDTH / 2, HEIGHT - 50, 'Full screen: tap Share, then Add to Home Screen', 16, '#8899aa');
    } else text(this, WIDTH / 2, HEIGHT - 60,
      `Arrows/WASD move · Space fire · H hammer · R hypno · Esc pause · M mute${TUNABLE ? ' · [`] tuning' : ''}`, 16, '#8899aa');

    this.input.keyboard!.once('keydown-ENTER', () => this.scene.start('LevelSelect'));
  }

  update(_t: number, delta: number) {
    this.stars.update(delta / 1000);
  }
}
