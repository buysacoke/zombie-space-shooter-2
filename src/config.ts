// Game-wide constants and live-tunable values.
// Everything in DEFAULTS can be changed from the tuning panel (press ` or tap the gear)
// and is saved in this browser. "Copy settings" in the panel exports the current values.

import { version } from '../package.json';

/** Shown on the title screen and saved with every score. Bumped on each commit by .githooks/pre-commit. */
export const VERSION = version.replace(/\.0$/, '');

export const WIDTH = 1280;
export const HEIGHT = 800;

/** Tuning panel + cheats exist only in the local dev build. The online build always plays with DEFAULTS. */
export const TUNABLE = import.meta.env.DEV;

export const DEFAULTS = {
  // Ship
  shipSpeed: 415,
  fireRate: 0.15,          // seconds between shots
  laserSpeed: 760,
  shipRespawnImmune: 3,    // seconds of flashing immunity after losing a life
  speedBoostPerStack: 0.15,
  shipSpeedPerBoss: 0.1,   // permanent +10% per boss beaten (ZSS1 rule)

  // Lives
  startLives: 3,
  maxLives: 4,

  // Ammo
  startAmmo: 80,
  ammoPerWave: 30,
  rechargeAmount: 20,
  rechargeSeconds: 1.5,
  rechargeBelow: 5,        // recharge kicks in when ammo < this

  // Zombies
  zombieSpeed: 63,
  zombieAggroSpeed: 175,
  zombieAggroDist: 188,
  zombieSpeedPerBoss: 0.1, // permanent +10% per boss beaten...
  zombieSpeedBonusMax: 0.4, // ...but never more than +40%. Later levels get trickier movement instead of pure speed
  trickyStartLevel: 2,     // first level where wave zombies can weave or spiral
  trickyChancePerLevel: 0.25,
  trickyChanceMax: 0.8,
  barfTrickyChance: 1,     // share of barfed zombies that weave or spiral (any level)
  weaveAmount: 1.1,        // how far weaving zombies swing from side to side
  spiralTightness: 0.55,   // lower = wider, longer spirals around the ship
  waveBaseCount: 3,
  wavePerWaveCount: 2,
  spawnSpreadSeconds: 0,   // 0 = whole wave appears at once; >0 = trickle in over this many seconds
  spawnSafeRadius: 220,    // zombies never appear closer than this to the ship
  zombieRespawn: false,    // ZSS1 rule (off for now): dead zombies come back until the whole wave is dead at once
  zombieRespawnSeconds: 10,
  zombieEnterSpeed: 150,   // how fast new zombies slide onto the screen; after that they can't leave it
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

  // Boss 2: Big Goo
  gooHpPct: 80,            // health of the big blob, as % of a normal boss at that level
  gooSplitHpPct: 40,       // health of each half after it splits
  gooLobSeconds: 2.4,      // average time between goo throws
  gooLobFlight: 1.1,       // seconds a throw is in the air (your warning time)
  gooSplatHurts: true,     // a throw landing right on the ship destroys it
  gooPuddleSeconds: 7,
  gooPuddleRadius: 72,
  gooSlow: 0.45,           // ship speed while stuck in goo

  // Boss dimension islands
  islandCount: 5,          // applies from the next boss wave
  islandsReflect: true,    // islands mirror the player's shots
  mirrorShotsHurt: true,   // bounced shots can destroy the ship
  mirrorShotSpeed: 0.6,    // bounced shots fly at this fraction of laser speed
  alienCooldown: 3,        // seconds before the same island can release another alien
  alienMax: 4,             // most aliens alive at once (0 = no aliens)
  alienSpeed: 130,

  // Power-ups
  dropChance: 0.06,
  cheeseburgerChance: 0.08, // share of power-up spawns that are a Cheeseburger (one of everything)
  floaterMinSeconds: 20,
  floaterMaxSeconds: 40,
  pickupLifetime: 9,
  maxSpeedStacks: 6,
  maxMultiStacks: 5,       // levels 1-4 add a wider pair of lasers each, level 5 also fires backward
  hammerTargets: 10,
  hammerBossDamagePct: 25, // % of boss max HP a hammer smash removes (100 = instant kill)
  losePowerUpsOnDeath: true, // speed, multi-shot and hammers all reset when you die

  // Audio
  musicVolume: 0.5,
  sfxVolume: 0.8,

  // Cheats / testing
  invincible: false,
  showHitboxes: false,
};

export type Tuning = typeof DEFAULTS;

const STORAGE_KEY = 'zss2.tuning';
// Bump when DEFAULTS are re-tuned on purpose: older saved tweaks are dropped so everyone gets the new baseline.
const TUNING_VERSION = 2;

function load(): Tuning {
  if (!TUNABLE) return { ...DEFAULTS };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    if (saved?.v !== TUNING_VERSION) return { ...DEFAULTS };
    return { ...DEFAULTS, ...saved.changed };
  } catch {
    return { ...DEFAULTS };
  }
}

export const T: Tuning = load();

/** Saves only the values that differ from DEFAULTS, so changing a default in code still takes effect. */
export function saveTuning() {
  if (!TUNABLE) return;
  const changed: Partial<Tuning> = {};
  for (const k of Object.keys(DEFAULTS) as (keyof Tuning)[]) {
    if (T[k] !== DEFAULTS[k]) (changed as Record<string, unknown>)[k] = T[k];
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: TUNING_VERSION, changed }));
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
