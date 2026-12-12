// Game-wide constants and live-tunable values.
// Everything in DEFAULTS can be changed from the tuning panel (press ` or tap the gear)
// and is saved in this browser. "Copy settings" in the panel exports the current values.

export const WIDTH = 1280;
export const HEIGHT = 800;

export const DEFAULTS = {
  // Ship
  shipSpeed: 415,
  fireRate: 0.15,          // seconds between shots
  laserSpeed: 760,
  shipRespawnImmune: 3,    // seconds of flashing immunity after losing a life
  speedBoostPerStack: 0.25,
  shipSpeedPerBoss: 0.1,   // permanent +10% per boss beaten (ZSS1 rule)

  // Lives
  startLives: 3,
  maxLives: 4,

  // Ammo
  startAmmo: 50,
  ammoPerWave: 15,
  rechargeAmount: 10,
  rechargeSeconds: 5,
  rechargeBelow: 1,        // recharge kicks in when ammo < this (1 = only when empty)

  // Zombies
  zombieSpeed: 63,
  zombieAggroSpeed: 175,
  zombieAggroDist: 188,
  zombieSpeedPerBoss: 0.2, // permanent +20% per boss beaten (ZSS1 rule)
  waveBaseCount: 3,
  wavePerWaveCount: 2,
  spawnSpreadSeconds: 3,   // zombies trickle in over this many seconds
  zombieRespawn: true,     // ZSS1 rule: dead zombies come back until the whole wave is dead at once
  zombieRespawnSeconds: 10,
  armoredHits: 3,
  armoredStartWave: 3,     // first overall wave with armored zombies
  armoredChancePerWave: 0.06,
  armoredChanceMax: 0.5,

  // Boss (The Original)
  bossBaseHp: 100,
  bossBaseSpeed: 63,
  bossSpeedPerLevel: 27,
  bossLaserSpeed: 338,
  bossLaserInterval: 2.0,
  barfMinSeconds: 15,
  barfMaxSeconds: 45,
  barfPauseSeconds: 1,
  barfBaseCount: 3,
  barfCountGrowth: 2,
  barfArmoredStep: 0.3,    // armored share added per barf (0, 30%, 60%, 90%...)
  barfPowerUpChance: 0.3,
  barfStingerSemitones: 2, // how much deeper the "bum bum bum" gets each barf
  bossMusicSemitones: 1,   // boss music also drops this much per barf

  // Power-ups
  dropChance: 0.06,
  floaterMinSeconds: 20,
  floaterMaxSeconds: 40,
  pickupLifetime: 9,
  maxSpeedStacks: 3,
  maxMultiStacks: 2,
  hammerTargets: 10,
  hammerBossDamagePct: 25, // % of boss max HP a hammer smash removes (100 = instant kill)
  losePowerUpsOnDeath: false,

  // Audio
  musicVolume: 0.5,
  sfxVolume: 0.8,

  // Cheats / testing
  invincible: false,
  showHitboxes: false,
};

export type Tuning = typeof DEFAULTS;

const STORAGE_KEY = 'zss2.tuning';

function load(): Tuning {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    return { ...DEFAULTS, ...saved };
  } catch {
    return { ...DEFAULTS };
  }
}

export const T: Tuning = load();

export function saveTuning() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(T));
  } catch {
    // storage unavailable — values still apply for this session
  }
}

export function resetTuning() {
  Object.assign(T, DEFAULTS);
  saveTuning();
}

// Sizes used for collisions and for scaling swapped-in sprites.
export const SIZES = {
  shipW: 44,
  shipH: 56,
  shipHitR: 14,
  zombieR: 22,
  bossBaseR: 65,
  bossMaxR: 90,
  pickupR: 20,
  laserW: 4,
  laserH: 20,
  laserGap: 10,
};
