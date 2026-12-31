import GUI from 'lil-gui';
import type Phaser from 'phaser';
import { audio } from './audio';
import { DEFAULTS, T, resetTuning, saveTuning, type Tuning } from './config';
import { clearScores, unlockLevel } from './save';

// Hidden tuning panel. Toggle with the ` key, or the gear button on the title / pause screens.

type Range = [number, number, number?];

const FOLDERS: Record<string, Partial<Record<keyof Tuning, Range | null>>> = {
  Ship: {
    shipSpeed: [150, 1200, 5], keyStart: [0.05, 1, 0.05], keyRampSeconds: [0.02, 1, 0.01], keyTopSeconds: [0.02, 1, 0.01], fireRate: [0.05, 0.6, 0.01], laserSpeed: [300, 1500, 10],
    shipRespawnImmune: [0, 6, 0.5], respawnFlashSeconds: [0, 5, 0.1], speedBoostPerStack: [0, 1, 0.05], shipSpeedPerBoss: [0, 0.5, 0.05],
  },
  'Lives & Ammo': {
    startLives: [1, 9, 1], maxLives: [1, 9, 1], startAmmo: [0, 600, 10], ammoPerWave: [0, 300, 5],
    rechargeAmount: [0, 50, 1], rechargeSeconds: [0.5, 20, 0.5], rechargeBelow: [1, 50, 1],
  },
  Zombies: {
    zombieSpeed: [10, 300, 1], zombieAggroSpeed: [10, 500, 5], zombieAggroDist: [0, 600, 5],
    zombieSpeedPerBoss: [0, 1, 0.05], zombieSpeedBonusMax: [0, 3, 0.1], 
    spawnSafeRadius: [0, 500, 10], zombieRespawn: null, zombieRespawnSeconds: [1, 30, 1], zombieEnterSpeed: [40, 600, 10],
    regularHits: [1, 20, 1], runnerHits: [1, 20, 1], quickHits: [1, 20, 1], toughHits: [1, 30, 1], armoredHits: [1, 40, 1], hitsLevelPct: [0, 60, 1], hitsFromLevel: [1, 20, 1], missileHits: [1, 20, 1], blastHits: [1, 40, 1], hypnoHits: [1, 40, 1], armoredStartWave: [1, 30, 1], armoredChancePerWave: [0, 0.3, 0.01],
    armoredChanceMax: [0, 1, 0.05],
  },
  'Waves & squads': {
    waveBaseCount: [1, 30, 1], wavePerWaveCount: [0, 10, 1], waveLevelStep: [0, 20, 1], waveLevelStepDrop: [0, 10, 1],
    waveLevelStepMin: [0, 20, 1], waveMaxCount: [5, 150, 1], onScreenBase: [1, 60, 1], onScreenPerLevel: [0, 10, 1],
    onScreenMax: [4, 150, 1], squadGapSeconds: [0, 20, 0.5], flyShare: [0, 1, 0.05], flyMax: [3, 16, 1], longPatternExtra: [0, 3, 0.1], flySpeed: [80, 800, 10], flySpeedPerLevel: [0, 60, 1], flySpeedMax: [80, 900, 10], sideShare: [0, 1, 0.05], bottomShare: [0, 1, 0.05], rushLimit: [1, 60, 1], firstLevelPace: [0.4, 1.5, 0.05], rushSpeed: [0.5, 2.5, 0.05], chaseSpeed: [0, 500, 5], breakShare: [0, 0.9, 0.05], breakSeconds: [0, 3, 0.1], laneAngle: [0, 85, 1], spreadDistance: [0, 300, 5], spreadPush: [0, 400, 10], comeFromAbove: [0, 300, 10],
    waitDistance: [100, 600, 10], waitSpeed: [20, 400, 5],
  },
  'Zombie types': {
    specialIntroCount: [1, 10, 1], specialTypesMax: [0, 10, 1], specialShareBase: [0, 1, 0.05], specialSharePerLevel: [0, 0.3, 0.01],
    specialShareMax: [0, 1, 0.05], runnerSpeed: [50, 600, 5], runnerTurn: [1, 12, 0.5], armoredPace: [0.2, 1.5, 0.05], zigzagSeconds: [0.2, 2, 0.05], lungerCircle: [50, 600, 10], exploderCreep: [20, 300, 5], exploderSprint: [50, 600, 10], exploderRange: [50, 800, 10], flankSpeed: [0.5, 3, 0.1], dodgeSpeed: [100, 1000, 10], dodgeCooldown: [0.1, 5, 0.1],
    lungeRange: [100, 800, 10], lungeSpeed: [200, 1200, 10], lungeShake: [0.1, 2, 0.1], lungeRest: [0, 4, 0.1],
    thiefSpeed: [50, 500, 10], thiefMaxLoot: [1, 10, 1], thiefReach: [0, 1500, 20], spitSeconds: [0.5, 10, 0.1], spitSpeed: [50, 600, 10], robotHits: [1, 60, 1], robotSpeed: [20, 300, 5],
    miniSpeed: [50, 500, 10], blastRadius: [40, 300, 5], screamSeconds: [2, 20, 0.5], frenzySeconds: [0.5, 10, 0.5], frenzySpeed: [1, 3, 0.1],
    shieldHits: [1, 40, 1], shieldSpeed: [20, 300, 5], shieldDoorHits: [1, 50, 1], shieldTurn: [0, 6, 0.1], shieldArc: [10, 180, 5],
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
  Taco: {
    tacoHpPct: [10, 400, 5], tacoBarfSeconds: [0.5, 8, 0.1], tacoWindup: [0.1, 2, 0.05], tacoFoodSpeed: [0.3, 2, 0.05],
    tacoSpinEvery: [3, 40, 1], tacoSpinSeconds: [1, 12, 0.5], tacoSpinChase: [0, 1, 0.05], tacoSpinSpeed: [100, 600, 10], tacoFlingSeconds: [0.05, 0.6, 0.01], tacoRage: [1, 3, 0.05],
    cheeseSeconds: [1, 20, 0.5], sauceHits: [1, 30, 1], sauceSeconds: [2, 20, 0.5], burnSeconds: [0.2, 4, 0.1], burnLives: [1, 5, 1],
    tacoFoilHpPct: [10, 400, 5], tacoPourAtPct: [5, 90, 5], tacoIngredients: [3, 40, 1], tacoPourSeconds: [0.5, 6, 0.1], tacoNextHelping: [0, 10, 1], tacoDropSeconds: [0.5, 4, 0.1],
    cheeseCreepSpeed: [20, 300, 5], tomatoSpitSeconds: [0.5, 10, 0.1], meatballRollSpeed: [100, 900, 10], meatballRollSeconds: [0.3, 4, 0.1], tacoPoints: [1, 5, 0.5],
  },
  'Boss islands': {
    islandCount: [0, 8, 1], mirrorShotsHurt: null, mirrorShotSpeed: [0.2, 1.5, 0.05], bossShotsBounce: null, bossBounceSpeed: [0.2, 1.5, 0.05],
    alienCooldown: [0, 15, 0.5], alienMax: [0, 20, 1], alienFromLevel: [1, 10, 1], alienSpeed: [20, 400, 5],
  },
  'Armored bosses': {
    bossArmorFromLevel: [1, 20, 1], bossArmor: [0.2, 1, 0.05], specialSeconds: [2, 30, 0.5], novaShots: [4, 30, 1], novaSpeed: [80, 600, 10],
    slamSplash: [0, 20, 1], slamAirSeconds: [0.5, 3, 0.1], eyePairs: [1, 6, 1], eyeSpeed: [50, 500, 10], eyeTurn: [0, 6, 0.1], eyeSeconds: [1, 15, 0.5],
  },
  'First boss': {
    firstBossHpPct: [10, 300, 5], firstBossSpeedPct: [10, 200, 5], firstBossCalmSeconds: [0, 60, 1], firstBossBarfSeconds: [1, 60, 1], firstBossMathPct: [10, 150, 5],
  },
  Boss: {
    bossLatePct: [10, 200, 5],
    bossHpCapLevel: [1, 30, 1], bossPacePerLevel: [0, 0.5, 0.01], bossPaceMax: [1, 4, 0.1], bossAngrySpeed: [1, 5, 0.1], bossAngryMax: [100, 900, 10],
    bossRushChance: [0, 1, 0.05], bossRushSpeed: [0.5, 3, 0.05], originalRageSpeed: [1, 3, 0.05], originalRageFire: [1, 4, 0.1], originalRageBarf: [0, 10, 1],
    bossBaseHp: [10, 500, 5], bossBaseSpeed: [10, 300, 1], bossSpeedPerLevel: [0, 100, 1],
    bossLaserSpeed: [100, 900, 10], bossLaserInterval: [0.3, 6, 0.1], barfMinSeconds: [3, 120, 1],
    barfMaxSeconds: [3, 120, 1], barfPauseSeconds: [0.2, 4, 0.1], barfBaseCount: [1, 20, 1],
    barfCountGrowth: [0, 10, 1], barfArmoredStep: [0, 1, 0.05], barfPowerUpChance: [0, 1, 0.05],
    barfStingerSemitones: [0, 6, 0.5], bossMusicFaster: [0, 0.5, 0.01], bossMusicHigher: [0, 12, 1],
  },
  'Power-ups': {
    multiPerLevel: [0, 5, 0.1], multiPickCounts: [0, 1, 0.05], speedPerLevel: [0, 5, 0.1], hammersPerLevel: [0, 8, 0.1], hypnosPerLevel: [0, 3, 0.1], burgersPerLevel: [0, 3, 0.05], livesPerLevel: [0, 3, 0.05],
    supplyLuck: [0, 1, 0.05], supplyMaxPerWave: [0, 8, 1], floaterMinSeconds: [3, 120, 1], floaterMaxSeconds: [3, 120, 1],
    floaterSpeed: [20, 300, 5], dropDriftSpeed: [0, 300, 5], spillDriftSpeed: [0, 300, 5], pickupLifetime: [2, 30, 1], maxSpeedStacks: [1, 12, 1], maxMultiStacks: [1, 8, 1],
    homingFromLevel: [1, 9, 1], homingSeconds: [0.1, 3, 0.05], homingSpeed: [200, 1200, 10], homingTurn: [1, 20, 0.5],
    hammerTargets: [1, 50, 1], hammerBossDamagePct: [0, 100, 5], hammerBossPctPerLevel: [0, 20, 1], hammerBossPctMin: [0, 100, 1], losePowerUpsOnDeath: null,
    spillPowerUps: null, spillSeconds: [3, 120, 1],
  },
  'Hypno Ring': {
    hypnoChance: [0, 1, 0.01], hypnoRingSeconds: [0.5, 10, 0.5], hypnoRadius: [60, 500, 10], hypnoSeconds: [1, 15, 0.5],
    hypnoFuseSeconds: [0, 5, 0.1], hypnoSpeed: [50, 800, 10], hypnoBossDamagePct: [0, 50, 1],
  },
  Combos: {
    comboSeconds: [0.5, 10, 0.1], comboDoubleAt: [2, 50, 1], comboTripleAt: [3, 100, 1],
  },
  'Asteroid field': {
    asteroidWavesPerTen: [0, 10, 1], asteroidFromLevel: [1, 10, 1], asteroidInfinitePct: [0, 100, 5], asteroidSeconds: [5, 60, 1], asteroidEvery: [0.1, 2, 0.01], asteroidMinR: [15, 60, 1], asteroidMaxR: [40, 140, 1],
    asteroidSpeed: [80, 600, 5], asteroidFasterPerLevel: [0, 0.2, 0.01], asteroidAngle: [0, 45, 1], asteroidAimed: [0, 1, 0.05], asteroidHits: [2, 60, 1], asteroidBreakChance: [0, 1, 0.05],
  },
  'Infinite mode': {
    trainBaseCount: [1, 30, 1], trainPerStep: [0, 10, 0.5], trainMaxCount: [4, 60, 1], trainWavesPerStep: [1, 10, 1], trainStartSpeed: [0.3, 1.5, 0.05],
    trainNextAt: [0, 15, 1], trainGapSeconds: [0, 5, 0.1], trainRespawnSeconds: [0.2, 4, 0.1], trainDropChance: [0, 0.5, 0.01], cheeseburgerChance: [0, 1, 0.01], trainFloaterSeconds: [3, 60, 1],
  },
  'Math mode & countdown': {
    mathEveryWaves: [1, 5, 1], mathWrongMax: [1, 50, 1], mathReviveProblems: [1, 10, 1], mathHardestLevel: [1, 20, 1], mathAmmoBonus: [0, 500, 10], mathFloaterSpeed: [20, 300, 5], mathDropDriftSpeed: [0, 300, 5], mathPickupLifetime: [2, 60, 1], countdownSeconds: [0.3, 6, 0.1],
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
  // The panel keeps every key press to itself while something in it is selected, and Phaser stops a click on the game
  // from unselecting it. So let go here, or the ship can't be steered anymore.
  const letGo = () => {
    const el = document.activeElement;
    if (el instanceof HTMLElement && g.domElement.contains(el)) el.blur();
  };
  window.addEventListener('pointerdown', (e) => {
    if (!g.domElement.contains(e.target as Node)) letGo();
  }, true);
  g.domElement.addEventListener('click', () => {
    const el = document.activeElement;
    const typing = el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && el.type !== 'checkbox');
    if (!typing) letGo();
  });
  // A key let go while the panel has the keyboard would otherwise seem to stay down
  g.domElement.addEventListener('focusin', () => game.scene.getScenes(true).forEach((s) => s.input.keyboard?.resetKeys()));

  const onChange = () => {
    saveTuning();
    audio.applyVolumes();
    if (document.activeElement instanceof HTMLSelectElement) letGo();
  };

  // At the top, so it's easy to switch while playing a boss
  g.add(T, 'islandShots', { 'Stop (cover)': 'stop', 'Bounce off (hardcore)': 'bounce', 'Pass through': 'pass' }).name('Shots on mountains').onChange(onChange);
  g.add(T, 'softKeys').name('Keyboard: soft start').onChange(onChange);
  g.add(T, 'unlimitedLives').name('Unlimited lives').onChange(onChange);
  g.add(T, 'invincible').name('Invincible').onChange(onChange);

  for (const [name, fields] of Object.entries(FOLDERS)) {
    const f = g.addFolder(name).close();
    for (const [key, range] of Object.entries(fields) as [keyof Tuning, Range | null][]) {
      const c = range ? f.add(T, key, range[0], range[1], range[2]) : f.add(T, key);
      c.onChange(onChange);
    }
  }

  const cheats = g.addFolder('Testing').close();
  cheats.add(T, 'showHitboxes').onChange(onChange);
  const actions = {
    'Skip to boss wave': () => game.events.emit('cheat', 'boss'),
    'Weaken the boss (to 30% health)': () => game.events.emit('cheat', 'weaken'),
    'Skip to next wave': () => game.events.emit('cheat', 'wave'),
    'Asteroid field': () => game.events.emit('cheat', 'asteroids'),
    'Infinite mode: jump to harder waves': () => game.events.emit('cheat', 'harder'),
    'Give power-ups': () => game.events.emit('cheat', 'powerups'),
    'Drop a cheeseburger': () => game.events.emit('cheat', 'cheeseburger'),
    'Drop a taco (double points next level)': () => game.events.emit('cheat', 'taco'),
    'Drop an extra life': () => game.events.emit('cheat', 'life'),
    'Watch the next fly-in pattern': () => game.events.emit('cheat', 'flyin'),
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
