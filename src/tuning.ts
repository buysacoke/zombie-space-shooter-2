import GUI from 'lil-gui';
import type Phaser from 'phaser';
import { audio } from './audio';
import { DEFAULTS, T, resetTuning, saveTuning, type Tuning } from './config';
import { unlockLevel } from './save';

// Hidden tuning panel. Toggle with the ` key, or the gear button on the title / pause screens.

type Range = [number, number, number?];

const FOLDERS: Record<string, Partial<Record<keyof Tuning, Range | null>>> = {
  Ship: {
    shipSpeed: [150, 900, 5], fireRate: [0.05, 0.6, 0.01], laserSpeed: [300, 1500, 10],
    shipRespawnImmune: [0, 6, 0.5], speedBoostPerStack: [0, 1, 0.05], shipSpeedPerBoss: [0, 0.5, 0.05],
  },
  'Lives & Ammo': {
    startLives: [1, 9, 1], maxLives: [1, 9, 1], startAmmo: [0, 300, 5], ammoPerWave: [0, 100, 1],
    rechargeAmount: [0, 50, 1], rechargeSeconds: [0.5, 20, 0.5], rechargeBelow: [1, 50, 1],
  },
  Zombies: {
    zombieSpeed: [10, 300, 1], zombieAggroSpeed: [10, 500, 5], zombieAggroDist: [0, 600, 5],
    zombieSpeedPerBoss: [0, 1, 0.05], zombieSpeedBonusMax: [0, 3, 0.1], waveBaseCount: [1, 30, 1], wavePerWaveCount: [0, 10, 1],
    spawnSpreadSeconds: [0, 15, 0.5], spawnSafeRadius: [0, 500, 10], zombieRespawn: null, zombieRespawnSeconds: [1, 30, 1], zombieEnterSpeed: [40, 600, 10],
    armoredHits: [2, 10, 1], armoredStartWave: [1, 30, 1], armoredChancePerWave: [0, 0.3, 0.01],
    armoredChanceMax: [0, 1, 0.05],
  },
  'Zombie movement': {
    trickyStartLevel: [1, 10, 1], trickyChancePerLevel: [0, 1, 0.05], trickyChanceMax: [0, 1, 0.05],
    barfTrickyChance: [0, 1, 0.05], weaveAmount: [0, 3, 0.1], spiralTightness: [0.1, 2, 0.05],
  },
  'Big Goo': {
    gooHpPct: [10, 300, 5], gooSplitHpPct: [5, 200, 5], gooLobSeconds: [0.5, 10, 0.1], gooLobFlight: [0.4, 3, 0.1],
    gooSplatHurts: null, gooPuddleSeconds: [1, 30, 1], gooPuddleRadius: [30, 160, 2], gooSlow: [0.1, 1, 0.05],
  },
  'Boss islands': {
    islandCount: [0, 8, 1], islandsReflect: null, mirrorShotsHurt: null, mirrorShotSpeed: [0.2, 1.5, 0.05],
    alienCooldown: [0, 15, 0.5], alienMax: [0, 20, 1], alienSpeed: [20, 400, 5],
  },
  Boss: {
    bossBaseHp: [10, 500, 5], bossBaseSpeed: [10, 300, 1], bossSpeedPerLevel: [0, 100, 1],
    bossLaserSpeed: [100, 900, 10], bossLaserInterval: [0.3, 6, 0.1], barfMinSeconds: [3, 120, 1],
    barfMaxSeconds: [3, 120, 1], barfPauseSeconds: [0.2, 4, 0.1], barfBaseCount: [1, 20, 1],
    barfCountGrowth: [0, 10, 1], barfArmoredStep: [0, 1, 0.05], barfPowerUpChance: [0, 1, 0.05],
    barfStingerSemitones: [0, 6, 0.5], bossMusicSemitones: [0, 4, 0.25],
  },
  'Power-ups': {
    dropChance: [0, 0.5, 0.01], cheeseburgerChance: [0, 1, 0.01], floaterMinSeconds: [3, 120, 1], floaterMaxSeconds: [3, 120, 1],
    pickupLifetime: [2, 30, 1], maxSpeedStacks: [1, 12, 1], maxMultiStacks: [1, 8, 1],
    hammerTargets: [1, 50, 1], hammerBossDamagePct: [0, 100, 5], losePowerUpsOnDeath: null,
  },
  Audio: { musicVolume: [0, 1, 0.05], sfxVolume: [0, 1, 0.05] },
};

let gui: GUI | null = null;

export function toggleTuning(game: Phaser.Game) {
  if (!gui) gui = build(game);
  else gui.show(gui._hidden);
}

function build(game: Phaser.Game): GUI {
  const g = new GUI({ title: 'Tuning (` to hide)', width: 320 });
  const onChange = () => {
    saveTuning();
    audio.applyVolumes();
  };

  for (const [name, fields] of Object.entries(FOLDERS)) {
    const f = g.addFolder(name).close();
    for (const [key, range] of Object.entries(fields) as [keyof Tuning, Range | null][]) {
      const c = range ? f.add(T, key, range[0], range[1], range[2]) : f.add(T, key);
      c.onChange(onChange);
    }
  }

  const cheats = g.addFolder('Testing').close();
  cheats.add(T, 'invincible').onChange(onChange);
  cheats.add(T, 'showHitboxes').onChange(onChange);
  const actions = {
    'Skip to boss wave': () => game.events.emit('cheat', 'boss'),
    'Skip to next wave': () => game.events.emit('cheat', 'wave'),
    'Give power-ups': () => game.events.emit('cheat', 'powerups'),
    'Drop a cheeseburger': () => game.events.emit('cheat', 'cheeseburger'),
    'Unlock levels 1–10': () => unlockLevel(10),
    'Clear progress & scores': () => {
      if (confirm('Clear unlocked levels and high scores on this device?')) {
        localStorage.removeItem('zss2.unlockedLevel');
        localStorage.removeItem('zss2.highScores');
      }
    },
  };
  for (const k of Object.keys(actions) as (keyof typeof actions)[]) cheats.add(actions, k);

  const tools = {
    'Copy settings': () => {
      const changed = Object.fromEntries(
        Object.entries(T).filter(([k, v]) => DEFAULTS[k as keyof Tuning] !== v),
      );
      const json = JSON.stringify(changed, null, 2);
      navigator.clipboard?.writeText(json).then(
        () => alert(`Copied ${Object.keys(changed).length} changed settings. Paste them to Claude!`),
        () => prompt('Copy these settings:', json),
      );
    },
    'Reset to defaults': () => {
      resetTuning();
      g.controllersRecursive().forEach((c) => c.updateDisplay());
      audio.applyVolumes();
    },
  };
  g.add(tools, 'Copy settings');
  g.add(tools, 'Reset to defaults');
  return g;
}
