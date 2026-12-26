import Phaser from 'phaser';
import { SPRITE_URLS, makePlaceholders } from '../assets';
import { audio } from '../audio';
import { HEIGHT, WIDTH } from '../config';
import { paintAhead } from '../game/dimension';
import { setupCamera, text } from '../ui';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    setupCamera(this);
    text(this, WIDTH / 2, HEIGHT / 2, 'LOADING...', 32, '#9fff9f');
    for (const [name, url] of Object.entries(SPRITE_URLS)) this.load.image(name, url);
    this.load.on('loaderror', (file: Phaser.Loader.File) => console.warn(`Could not load sprite "${file.key}"`));
  }

  create() {
    makePlaceholders(this);
    paintAhead(this.textures);
    audio.loadAll().finally(() => this.scene.start('Title'));
  }
}
