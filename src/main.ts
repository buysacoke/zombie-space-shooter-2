import '@fontsource/press-start-2p/latin-400.css';
import Phaser from 'phaser';
import { audio } from './audio';
import { HEIGHT, PHONE, RES, TUNABLE, WIDTH } from './config';
import { BootScene } from './scenes/BootScene';
import { BossFightScene } from './scenes/BossFightScene';
import { GameOverScene } from './scenes/GameOverScene';
import { GameScene } from './scenes/GameScene';
import { HighScoresScene } from './scenes/HighScoresScene';
import { LevelSelectScene } from './scenes/LevelSelectScene';
import { MathScene } from './scenes/MathScene';
import { TitleScene } from './scenes/TitleScene';
import { TrainingDoneScene } from './scenes/TrainingDoneScene';
import { refit } from './ui';

// Canvas text can't switch fonts after it's drawn, so load the arcade font first (but never hang on it).
await Promise.race([
  document.fonts.load('16px "Press Start 2P"').catch(() => null),
  new Promise((r) => setTimeout(r, 3000)),
]);

// Opened from the Home Screen while being turned sideways, an iPhone can leave out room for a status bar that isn't
// there, so a strip at the bottom stays empty. Changing the viewport setting for a moment makes it measure again.
const checkHeight = () => {
  const sideways = window.innerWidth > window.innerHeight;
  if (!PHONE || !(navigator as { standalone?: boolean }).standalone || !sideways) return;
  if (window.innerHeight > Math.min(screen.width, screen.height) - 10) return;
  const view = document.querySelector<HTMLMetaElement>('meta[name=viewport]')!;
  const normal = view.content;
  view.content = normal.replace('viewport-fit=cover', 'viewport-fit=auto');
  setTimeout(() => (view.content = normal), 100);
};
setTimeout(checkHeight, 500);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: Math.round(WIDTH * RES),
  height: Math.round(HEIGHT * RES),
  backgroundColor: '#05060d',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  // Touch is normally detected; this also turns it on when trying ?phone on a computer
  input: { activePointers: 4, ...(PHONE ? { touch: true } : {}) },
  // ?timer keeps the game running in a hidden/background tab (for automated testing)
  fps: { forceSetTimeOut: new URLSearchParams(location.search).has('timer'), target: 60 },
  scene: [BootScene, TitleScene, LevelSelectScene, GameScene, GameOverScene, HighScoresScene, MathScene, TrainingDoneScene, BossFightScene],
});

// Sound can only start after the first tap / key press. iPhones and iPads only allow it when the finger lifts.
const unlock = () => audio.unlock();
for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) window.addEventListener(e, unlock);

// Phones play sideways. Upright, index.html shows a "turn your phone" message, and the game pauses behind it.
if (PHONE) {
  document.body.classList.add('phone');
  // The visible area changed (turned, or Safari's toolbar moved): lay the open menu out again. A game in progress keeps
  // its shape, and setupCamera fits the next screen anyway.
  const layOut = () => {
    const open = game.scene.getScenes(true).find((s) => ['Title', 'LevelSelect', 'HighScores', 'BossFight', 'TrainingDone', 'GameOver'].includes(s.scene.key));
    if (open instanceof GameOverScene) open.turned();
    else if (open && refit(game, open.scene.key === 'HighScores')) open.scene.restart(open.scene.settings.data);
  };
  // Twice, because the size can still be settling right after a turn
  window.addEventListener('resize', () => [150, 600].forEach((ms) => setTimeout(layOut, ms)));
  matchMedia('(orientation: portrait)').addEventListener('change', (e) => {
    if (e.matches) game.events.emit('phone-upright');
  });
}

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
