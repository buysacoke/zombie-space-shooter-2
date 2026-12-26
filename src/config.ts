// Game-wide constants and live-tunable values.
// Everything in DEFAULTS can be changed from the tuning panel (press ` or tap the gear)
// and is saved in this browser. "Copy settings" in the panel exports the current values.

import { version } from '../package.json';

/** Shown on the title screen and saved with every score. Bumped on each commit by .githooks/pre-commit. */
export const VERSION = version.replace(/\.0$/, '');

/** Tuning panel + cheats exist only in the local dev build. The online build always plays with DEFAULTS. */
export const TUNABLE = import.meta.env.DEV;

const longSide = Math.max(screen.width, screen.height), shortSide = Math.min(screen.width, screen.height);
const touchScreen = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

/** Phones get their own field shape, bigger text and bigger buttons. In the dev build, add ?phone to the URL to try it on a computer. */
export const PHONE = (touchScreen && shortSide < 500) || (TUNABLE && new URLSearchParams(location.search).has('phone'));

/** Real pixels per CSS pixel (3 = limit, to keep it fast). */
const DPR = Math.min(3, window.devicePixelRatio || 1);

// These are "let" because a phone's change: they follow the shape of its screen (see fitPhone). Always read them
// live, never copy them into a constant at the top of a file.

/** The screen, in the units that menus, scores and buttons are laid out in. */
export let WIDTH = 1280;
export let HEIGHT = 800;
/** The playing field: where the ship, zombies and bosses live. Smaller than the screen on phones, so it's shown bigger. */
export let FIELD_W = WIDTH;
export let FIELD_H = HEIGHT;
/** How much bigger the field is drawn than the menus and buttons. */
export let ZOOM = 1;
/** Real pixels drawn per screen unit: enough to fill this screen, so nothing looks stretched on a Retina display. */
export let RES = Math.min(3, Math.max(1, Math.min(longSide / WIDTH, shortSide / HEIGHT) * (window.devicePixelRatio || 1)));

/** Room to fly on a phone. The Mac's field is 1,024,000. */
const PHONE_AREA = 655000;

/** Fits the game to a phone's visible area (in CSS pixels), edge to edge. Returns false if nothing changed. */
export function fitPhone(w: number, h: number) {
  if (h > w) { // upright: only for typing a name and the high scores
    const tall = Math.round((840 * h) / w);
    if (WIDTH === 840 && HEIGHT === tall) return false;
    WIDTH = 840;
    HEIGHT = tall;
    RES = (w * DPR) / WIDTH;
    return true;
  }
  const shape = Math.min(3, w / h);
  const width = Math.round(Math.max(1440, 710 * shape)), height = Math.round(width / shape);
  const res = (h * DPR) / height;
  if (width === WIDTH && height === HEIGHT && Math.abs(res - RES) < 0.01) return false;
  WIDTH = width;
  HEIGHT = height;
  RES = res;
  // The same room on every phone, but never too flat to dodge in
  FIELD_H = Math.min(600, Math.max(530, Math.sqrt(PHONE_AREA / shape)));
  ZOOM = HEIGHT / FIELD_H;
  FIELD_W = WIDTH / ZOOM;
  return true;
}
if (PHONE) fitPhone(longSide, shortSide); // a first guess; refined as soon as the phone is sideways

/** Share of a phone's width at each end that its camera cutout can cover, whichever way it's turned. */
export const CUTOUT = 0.063;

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
  waveBaseCount: 6,        // zombies in level 1, wave 1
  wavePerWaveCount: 2,     // more per wave within a level
  waveLevelStep: 8,        // more per level: +8, then +6, then +4 for every level after that...
  waveLevelStepDrop: 2,
  waveLevelStepMin: 4,
  waveMaxCount: 40,        // ...and never more than this in one wave
  onScreenBase: 10,        // most wave zombies on screen at once in level 1; bigger waves arrive in squads
  onScreenPerLevel: 2,
  onScreenMax: 24,
  squadGapSeconds: 5,      // time between squads (sooner if you've nearly cleared the screen)
  squadWarnSeconds: 1,     // how long the edge flashes before a squad arrives
  rushLimit: 8,            // most wave zombies coming at you at once; the rest hang back (boss waves have no limit)
  rushSpeed: 1.15,         // speed boost for zombies on the attack in regular waves (1 = none)
  waitDistance: 300,       // how far away the others wait their turn
  waitSpeed: 110,
  spawnSpreadSeconds: 0,   // small waves: 0 = whole wave appears at once; >0 = trickle in over this many seconds
  spawnSafeRadius: 220,    // zombies never appear closer than this to the ship
  zombieRespawn: false,    // ZSS1 rule (off for now): dead zombies come back until the whole wave is dead at once
  zombieRespawnSeconds: 10,
  zombieEnterSpeed: 150,   // how fast new zombies slide onto the screen; after that they can't leave it
  // Special zombie types (which level each one starts in: src/game/zombies.ts)
  specialIntroCount: 3,    // how many of a new type come in the wave that introduces it
  specialTypesMax: 3,      // most different special types in one wave
  specialShareBase: 0.15,  // share of a level 1 wave that is special types...
  specialSharePerLevel: 0.05, // ...plus this per level...
  specialShareMax: 0.4,    // ...up to this
  runnerSpeed: 235,
  dodgeSpeed: 520,
  dodgeCooldown: 1.4,      // seconds before a Dodger can jump again: your chance to hit it
  lungeRange: 340,
  lungeSpeed: 620,
  lungeShake: 0.6,         // warning time before the dash
  lungeRest: 1.1,          // how long it's worn out afterward
  thiefSpeed: 190,
  thiefMaxLoot: 3,         // power-ups one thief can carry
  thiefReach: 320,         // once it's carrying something, it only goes for more within this distance
  spitSeconds: 3,          // time between a Spitter's goo balls
  spitSpeed: 200,
  robotHits: 8,
  robotSpeed: 70,
  miniSpeed: 210,          // the two halves of a Splitter
  blastRadius: 115,        // Exploder
  screamSeconds: 7,
  frenzySeconds: 3,        // how long everyone attacks after a scream
  shieldHits: 3,
  shieldSpeed: 85,
  shieldDoorHits: 6,       // blocked shots until the door shatters
  shieldTurn: 0.9,         // how fast it can turn its door (radians per second)
  shieldArc: 55,           // degrees to each side of the door that are covered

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

  // Boss 3: Zombie Mothership
  motherHpPct: 250,        // health as % of a normal boss at that level
  motherTurretSeconds: 1.2, // average time between turret shots (half that once the armor is off)
  motherFanAngle: 16,      // each turret shot is a fan of three, this many degrees apart
  motherDiveSpeed: 520,    // it dives at you after a beam, unless you broke the beam
  motherCoreDamage: 1.5,   // laser damage multiplier once the core is exposed (half health)
  beamEverySeconds: 6,     // time between tractor beams
  beamSeconds: 4.5,
  beamPull: 0.65,          // how hard it pulls, as a share of your ship's own speed (so Speed power-ups don't cancel it)
  beamGrip: 0.7,           // your controls work at this share of normal speed inside the beam
  beamTurn: 0.5,           // how fast the beam follows you (radians per second)
  beamHalfAngle: 12,       // half the beam's width, in degrees
  beamBreakHits: 18,       // laser hits on the ship that cut the beam off early
  podExtra: 1,             // pods on top of the usual barf count
  podFallSeconds: 2.3,     // time to shoot a pod before it lands and hatches

  // Boss 4: Zombipede
  pedeHpPct: 165,          // health as % of a normal boss at that level
  pedeSegments: 14,        // body length at full health; it gets shorter as you hurt it
  pedeSpeed: 220,
  pedeTurn: 2.3,           // how sharply it can turn (radians per second)
  pedeSpitSeconds: 2.1,    // time between goo volleys from its body
  pedeChargeSeconds: 5,    // time between charges at the ship
  pedeChargeSpeed: 640,
  pedeRageSpeed: 1.25,     // speed boost below half health; it also charges twice in a row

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
  hypnoChance: 0.05,       // share that are a Hypno Ring (the rarest of all)
  floaterMinSeconds: 20,
  floaterMaxSeconds: 40,
  pickupLifetime: 9,
  maxSpeedStacks: 6,
  maxMultiStacks: 5,       // levels 1-4 add a wider pair of lasers each, level 5 also fires backward
  homingFromLevel: 3,      // multi-shot level that adds a homing missile; the next level adds a second one
  homingSeconds: 0.6,      // time between launches while you're firing
  homingSpeed: 520,
  homingTurn: 7,           // how sharply they curve (radians per second); they turn sharper the longer they fly
  hammerTargets: 10,
  hammerBossDamagePct: 25, // % of boss max HP a hammer smash removes (100 = instant kill)
  hypnoRingSeconds: 2,     // how long the ring stays around the ship
  hypnoRadius: 190,
  hypnoSeconds: 5,         // how long a zombie stays hypnotized...
  hypnoFuseSeconds: 1.5,   // ...then it flashes faster and faster for this long and explodes
  hypnoSpeed: 320,
  hypnoBossDamagePct: 4,   // % of boss max HP removed when a hypnotized zombie crashes into it
  losePowerUpsOnDeath: true, // speed, multi-shot, hammers and Hypno Rings all reset when you die...
  spillPowerUps: true,     // ...but they spill out where you died, so you can go back for them
  spillSeconds: 20,        // how long the spilled ones stay

  // Audio
  musicVolume: 0.5,
  sfxVolume: 0.8,

  // Cheats / testing
  invincible: false,
  showHitboxes: false,
};

// Phones show a smaller field, bigger. Fewer, slower enemies keep it about as hard as on a Mac (checked with a test robot).
if (PHONE) {
  const slower = 0.87;
  for (const k of ['zombieSpeed', 'zombieAggroSpeed', 'waitSpeed', 'runnerSpeed', 'dodgeSpeed', 'lungeSpeed', 'thiefSpeed', 'spitSpeed',
    'robotSpeed', 'miniSpeed', 'shieldSpeed', 'alienSpeed', 'bossLaserSpeed', 'motherDiveSpeed',
    'pedeSpeed', 'pedeChargeSpeed'] as const) DEFAULTS[k] = Math.round(DEFAULTS[k] * slower);
  Object.assign(DEFAULTS, {
    shipSpeed: 380,
    onScreenBase: 8,
    onScreenPerLevel: 1.5,
    onScreenMax: 16,
    rushLimit: 6,
    waitDistance: 240,
    zombieAggroDist: 160,
    spawnSafeRadius: 180,
    lungeRange: 280,
    islandCount: 4,
    // The bosses that chase you need the most help: there's less room to back away
    bossBaseSpeed: 40,
    bossSpeedPerLevel: 17,
    bossLaserInterval: 2.4,
    bossBaseHp: 66,
    gooHpPct: 80,
    motherHpPct: 300,
    pedeHpPct: 195,
    barfMinSeconds: 20,
    gooLobSeconds: 2.9,
    gooPuddleSeconds: 5,
    gooPuddleRadius: 56,
  } satisfies Partial<typeof DEFAULTS>);
}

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
  // On phones bosses grow less than everything else, to leave room to dodge
  bossBaseR: PHONE ? 58 : 65,
  bossMaxR: PHONE ? 81 : 90,
  pickupR: 20,
  laserW: 4,
  laserH: 20,
  laserGap: 10,
};
