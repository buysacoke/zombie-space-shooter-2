import type Phaser from 'phaser';
import { RES, VERSION } from './config';

// Dev build only: whenever the game stands still for a moment, note what was going on and send it to the
// dev server, which adds it to freeze-log.txt (see vite.config.ts). Works from an iPad on the same Wi-Fi too.

const FREEZE_MS = 300;

export function watchForFreezes(game: Phaser.Game) {
  // A heartbeat on another thread. If it stops as well, the whole browser or computer was stuck, not just the game.
  const src = 'let last=Date.now(),worst=0;setInterval(()=>{const n=Date.now();worst=Math.max(worst,n-last-50);last=n},50);onmessage=()=>{postMessage(Math.max(worst,Date.now()-last-50));worst=0}';
  const worker = new Worker(URL.createObjectURL(new Blob([src])));

  let last = performance.now();
  let stepStart = 0;
  let drawStart = 0;
  let update = 0;
  let draw = 0;
  let hiddenAt = -1e9;
  document.addEventListener('visibilitychange', () => (hiddenAt = performance.now()));
  let lost = 0;
  game.canvas.addEventListener('webglcontextlost', () => lost++);

  game.events.on('prestep', () => {
    const now = performance.now();
    const gap = now - last;
    last = stepStart = now;
    if (gap > FREEZE_MS && now - hiddenAt > gap + 1000 && !document.hidden) report(gap);
  });
  game.events.on('prerender', () => {
    drawStart = performance.now();
    update = drawStart - stepStart;
  });
  game.events.on('postrender', () => (draw = performance.now() - drawStart));

  function report(gap: number) {
    const s = game.scene.getScenes(true).at(-1) as unknown as Record<string, { length: number } | number | string> & Phaser.Scene;
    const count = (k: string) => (s[k] as { length: number } | undefined)?.length;
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    const entry = {
      when: new Date().toLocaleTimeString(),
      frozeMs: Math.round(gap),
      // Time the game itself used in the frame before; the rest of the freeze was outside the game's code
      gameLogicMs: Math.round(update),
      drawingMs: Math.round(draw),
      otherThreadStuckMs: 0,
      graphicsLost: lost,
      memoryMB: mem ? Math.round(mem.usedJSHeapSize / 1e6) : undefined,
      scene: s.scene.key, level: s.level, wave: s.wave, state: s.state,
      zombies: count('zombies'), shots: count('lasers'), bosses: count('bosses'), objects: s.children.length,
      sharpness: +RES.toFixed(2), version: VERSION, browser: navigator.userAgent,
    };
    worker.onmessage = (e: MessageEvent<number>) => {
      entry.otherThreadStuckMs = Math.max(0, Math.round(e.data));
      console.warn('Game froze', entry);
      fetch('/__freeze', { method: 'POST', body: JSON.stringify(entry) }).catch(() => null);
    };
    worker.postMessage(0);
  }
  setInterval(() => { worker.onmessage = null; worker.postMessage(0); }, 10000); // forget old hiccups
}
