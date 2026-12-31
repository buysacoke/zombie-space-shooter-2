import type Phaser from 'phaser';
import { FIELD_H, FIELD_W, RES, VERSION } from './config';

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

  watchShip(game);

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

/**
 * Also notes when the ship stands still although an arrow key is held, and why: the game was slow, the window lost
 * focus, or the keyboard itself let go of the key for a moment (a key can't be released and pressed again that fast).
 */
function watchShip(game: Phaser.Game) {
  type Ship = { x: number; y: number; alive: boolean };
  const DIRS: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  };
  const held = new Set<string>();
  const letGo: Record<string, number> = {};
  let lastSent = -1e9;
  const send = (what: string, extra: object) => {
    if (performance.now() - lastSent < 1000) return;
    lastSent = performance.now();
    const entry = { when: new Date().toLocaleTimeString(), shipStopped: what, held: [...held].join('+'), ...extra, version: VERSION };
    console.warn('Ship stopped', entry);
    fetch('/__freeze', { method: 'POST', body: JSON.stringify(entry) }).catch(() => null);
  };
  const playing = () => {
    if (!game.scene.isActive('Game')) return null;
    const s = game.scene.getScene('Game') as unknown as { ship: Ship; paused: boolean; quiz: unknown; countdown: unknown; state: string; freeze: number; stuck: number };
    return s.ship?.alive && !s.paused && !s.quiz && !s.countdown && s.state === 'playing' ? s : null;
  };
  window.addEventListener('keydown', (e) => {
    const gap = e.timeStamp - (letGo[e.code] ?? -1e9);
    if (!e.repeat && DIRS[e.code] && gap < 45 && playing()) send('keyboard dropped the key', { key: e.code, forMs: Math.round(gap) });
    if (e.code in DIRS || e.code === 'Space') held.add(e.code);
  }, true);
  window.addEventListener('keyup', (e) => {
    held.delete(e.code);
    letGo[e.code] = e.timeStamp;
  }, true);
  window.addEventListener('blur', () => {
    if (held.size && playing()) send('window lost focus', {});
    held.clear();
  });

  let last = performance.now(), px = 0, py = 0, still = 0;
  game.events.on('poststep', () => {
    const now = performance.now(), gap = now - last;
    last = now;
    const s = playing();
    if (!s) return void (still = 0);
    let dx = 0, dy = 0;
    for (const k of held) if (DIRS[k]) [dx, dy] = [dx + DIRS[k][0], dy + DIRS[k][1]];
    const moved = Math.hypot(s.ship.x - px, s.ship.y - py) > 0.3;
    [px, py] = [s.ship.x, s.ship.y];
    const wall = (dx < 0 && px < 24) || (dx > 0 && px > FIELD_W - 24) || (dy < 0 && py < 30) || (dy > 0 && py > FIELD_H - 30);
    if (!(dx || dy) || wall) return void (still = 0);
    if (gap > 80) send('slow frame', { ms: Math.round(gap) });
    still = moved ? 0 : still + gap;
    if (still > 45) {
      send('key held but not moving', { ms: Math.round(still), hitStop: +s.freeze.toFixed(2), inGoo: s.stuck > 0 });
      still = 0;
    }
  });
}
