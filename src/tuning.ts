import GUI from 'lil-gui';
import type Phaser from 'phaser';
import { audio } from './audio';
import { DEFAULTS, T, resetTuning, saveTuning, type Tuning } from './config';
import { clearScores, unlockLevel } from './save';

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
    zombieSpeedPerBoss: [0, 1, 0.05], zombieSpeedBonusMax: [0, 3, 0.1], 
    spawnSpreadSeconds: [0, 15, 0.5], spawnSafeRadius: [0, 500, 10], zombieRespawn: null, zombieRespawnSeconds: [1, 30, 1], zombieEnterSpeed: [40, 600, 10],
    armoredHits: [2, 10, 1], armoredStartWave: [1, 30, 1], armoredChancePerWave: [0, 0.3, 0.01],
    armoredChanceMax: [0, 1, 0.05],
  },
  'Waves & squads': {
    waveBaseCount: [1, 30, 1], wavePerWaveCount: [0, 10, 1], waveLevelStep: [0, 20, 1], waveLevelStepDrop: [0, 10, 1],
    waveLevelStepMin: [0, 20, 1], waveMaxCount: [5, 150, 1], onScreenBase: [1, 60, 1], onScreenPerLevel: [0, 10, 1],
    onScreenMax: [4, 150, 1], squadGapSeconds: [0, 20, 0.5], squadWarnSeconds: [0, 4, 0.1], rushLimit: [1, 60, 1], rushSpeed: [0.5, 2.5, 0.05],
    waitDistance: [100, 600, 10], waitSpeed: [20, 400, 5],
  },
  'Zombie types': {
    specialIntroCount: [1, 10, 1], specialTypesMax: [0, 10, 1], specialShareBase: [0, 1, 0.05], specialSharePerLevel: [0, 0.3, 0.01],
    specialShareMax: [0, 1, 0.05], runnerSpeed: [50, 600, 5], dodgeSpeed: [100, 1000, 10], dodgeCooldown: [0.1, 5, 0.1],
    lungeRange: [100, 800, 10], lungeSpeed: [200, 1200, 10], lungeShake: [0.1, 2, 0.1], lungeRest: [0, 4, 0.1],
    thiefSpeed: [50, 500, 10], thiefMaxLoot: [1, 10, 1], thiefReach: [0, 1500, 20], spitSeconds: [0.5, 10, 0.1], spitSpeed: [50, 600, 10], robotHits: [1, 30, 1], robotSpeed: [20, 300, 5],
    miniSpeed: [50, 500, 10], blastRadius: [40, 300, 5], screamSeconds: [2, 20, 0.5], frenzySeconds: [0.5, 10, 0.5],
    shieldHits: [1, 15, 1], shieldSpeed: [20, 300, 5], shieldDoorHits: [1, 50, 1], shieldTurn: [0, 6, 0.1], shieldArc: [10, 180, 5],
  },
  'Zombie movement': {
    trickyStartLevel: [1, 10, 1], trickyChancePerLevel: [0, 1, 0.05], trickyChanceMax: [0, 1, 0.05],
    barfTrickyChance: [0, 1, 0.05], weaveAmount: [0, 3, 0.1], spiralTightness: [0.1, 2, 0.05],
  },
  'Big Goo': {
    gooHpPct: [10, 300, 5], gooSplitHpPct: [5, 200, 5], gooLobSeconds: [0.5, 10, 0.1], gooLobFlight: [0.4, 3, 0.1],
    gooSplatHurts: null, gooPuddleSeconds: [1, 30, 1], gooPuddleRadius: [30, 160, 2], gooSlow: [0.1, 1, 0.05],
  },
  'Zombie Mothership': {
    motherHpPct: [10, 300, 5], motherTurretSeconds: [0.3, 6, 0.1], podExtra: [0, 10, 1], motherCoreDamage: [1, 5, 0.1], motherFanAngle: [0, 45, 1], motherDiveSpeed: [100, 1200, 10],
    beamEverySeconds: [1, 30, 0.5], beamSeconds: [1, 10, 0.5], beamPull: [0, 1.5, 0.05], beamGrip: [0.2, 1, 0.05], beamTurn: [0, 3, 0.05], beamHalfAngle: [4, 40, 1],
    beamBreakHits: [1, 60, 1], podFallSeconds: [0.8, 8, 0.1],
  },
  Zombipede: {
    pedeHpPct: [10, 300, 5], pedeSegments: [3, 30, 1], pedeSpeed: [50, 600, 10], pedeTurn: [0.5, 6, 0.1],
    pedeSpitSeconds: [0.5, 10, 0.1], pedeChargeSeconds: [1, 20, 0.5], pedeChargeSpeed: [200, 1200, 10], pedeRageSpeed: [1, 3, 0.05],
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
    homingFromLevel: [1, 9, 1], homingSeconds: [0.1, 3, 0.05], homingSpeed: [200, 1200, 10], homingTurn: [1, 20, 0.5],
    hammerTargets: [1, 50, 1], hammerBossDamagePct: [0, 100, 5], losePowerUpsOnDeath: null,
    spillPowerUps: null, spillSeconds: [3, 120, 1],
  },
  'Hypno Ring': {
    hypnoChance: [0, 1, 0.01], hypnoRingSeconds: [0.5, 10, 0.5], hypnoRadius: [60, 500, 10], hypnoSeconds: [1, 15, 0.5],
    hypnoFuseSeconds: [0, 5, 0.1], hypnoSpeed: [50, 800, 10], hypnoBossDamagePct: [0, 50, 1],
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
    'Meet every zombie type': () => game.events.emit('cheat', 'parade'),
    'Unlock levels 1–10': () => unlockLevel(10),
    'Clear progress & scores': () => {
      if (confirm('Clear unlocked levels and high scores on this device?')) {
        localStorage.removeItem('zss2.unlockedLevel');
        clearScores();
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
