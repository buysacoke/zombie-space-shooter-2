import '@fontsource/press-start-2p/latin-400.css';
import Phaser from 'phaser';
import { audio } from './audio';
import { HEIGHT, RES, TUNABLE, WIDTH } from './config';
import { BootScene } from './scenes/BootScene';
import { BossFightScene } from './scenes/BossFightScene';
import { GameOverScene } from './scenes/GameOverScene';
import { GameScene } from './scenes/GameScene';
import { HighScoresScene } from './scenes/HighScoresScene';
import { LevelSelectScene } from './scenes/LevelSelectScene';
import { TitleScene } from './scenes/TitleScene';

// Canvas text can't switch fonts after it's drawn, so load the arcade font first (but never hang on it).
await Promise.race([
  document.fonts.load('16px "Press Start 2P"').catch(() => null),
  new Promise((r) => setTimeout(r, 3000)),
]);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: Math.round(WIDTH * RES),
  height: Math.round(HEIGHT * RES),
  backgroundColor: '#05060d',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 4 },
  // ?timer keeps the game running in a hidden/background tab (for automated testing)
  fps: { forceSetTimeOut: new URLSearchParams(location.search).has('timer'), target: 60 },
  scene: [BootScene, TitleScene, LevelSelectScene, GameScene, GameOverScene, HighScoresScene, ...(TUNABLE ? [BossFightScene] : [])],
});

// Sound can only start after the first tap / key press.
const unlock = () => audio.unlock();
window.addEventListener('pointerdown', unlock);
window.addEventListener('keydown', unlock);

window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  if (e.key === 'm' || e.key === 'M') audio.toggleMute();
});

// Freeze recorder: local dev only.
if (TUNABLE) import('./freezeLog').then(({ watchForFreezes }) => watchForFreezes(game));

// Tuning panel: local dev only (not even bundled into the online build).
if (TUNABLE) {
  import('./tuning').then(({ toggleTuning }) => {
    window.addEventListener('keydown', (e) => {
      if (!(e.target instanceof HTMLInputElement) && e.key === '`') toggleTuning(game);
    });
    game.events.on('toggle-tuning', () => toggleTuning(game));
  });
}

// Handy for debugging in the browser console during development.
if (import.meta.env.DEV) (window as unknown as { game: Phaser.Game }).game = game;
