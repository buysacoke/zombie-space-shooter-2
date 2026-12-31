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
  shipSpeed: 720,          // was 600, and 520 before that: the start felt too slow
  // Keyboard: a tap starts slow, so small moves are precise. Letting go stops right away, or it would overshoot
  softKeys: true,
  keyStart: 0.3,           // share of shipSpeed you start at...
  keyRampSeconds: 0.25,    // ...and how long until shipSpeed. Speed power-ups don't change this part, so taps stay precise...
  keyTopSeconds: 0.15,     // ...but then it takes only this long to reach their higher top speed
  fireRate: 0.15,          // seconds between shots
  laserSpeed: 760,
  shipRespawnImmune: 3,    // seconds of flashing immunity after losing a life
  respawnFlashSeconds: 1.6, // how long rings close in on the ship when it comes back, so you can find it
  speedBoostPerStack: 0.1, // was 0.15; with the faster start, the top speed is still about the same
  shipSpeedPerBoss: 0.1,   // permanent +10% per boss beaten (ZSS1 rule)

  // Lives
  startLives: 3,
  maxLives: 5,

  // Ammo
  // Enough if you aim a little. Holding the button all the time runs you dry around the first boss
  startAmmo: 200,
  ammoPerWave: 100,
  rechargeAmount: 15,
  rechargeSeconds: 1.5,
  rechargeBelow: 5,        // recharge kicks in when ammo < this

  // Zombies
  zombieSpeed: 63,
  zombieAggroSpeed: 175,
  zombieAggroDist: 188,
  zombieSpeedPerBoss: 0.1, // permanent +10% per boss beaten...
  zombieSpeedBonusMax: 0.4, // ...but never more than +40%. Later levels get trickier movement instead of pure speed
  trickyStartLevel: 1,     // first level where regular zombies can weave, spiral or swing around to your side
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
  squadGapSeconds: 4,      // time between groups (sooner if you've nearly cleared the screen)
  // Fly-in formations (src/game/formations.ts)
  flyShare: 0.8,           // how often a group of plain zombies flies in as a formation instead of from anywhere along an edge
  flyMax: 8,               // zombies in one formation...
  longPatternExtra: 1,     // ...plus more in patterns that take long to reach you (a snake gets twice as many). 0 = none
  flySpeed: 560,
  flySpeedPerLevel: 15,
  flySpeedMax: 700,
  sideShare: 0.4,          // how often the others come from the left or right edge...
  bottomShare: 0,          // ...and from the bottom (never in level 1). Off: you can't shoot down. Otherwise it's the top
  rushLimit: 10,            // most wave zombies coming at you at once; the rest hang back (boss waves have no limit)
  firstLevelPace: 0.85,     // zombies in level 1's waves are this much slower
  rushSpeed: 1.1,          // speed boost for zombies on the attack in regular waves (1 = none)
  chaseSpeed: 160,         // ...and they never come slower than this
  breakShare: 0.35,        // zombies leave their formation at different points: anywhere in this last part of the route...
  breakSeconds: 0.9,       // ...and fan out, slowing down over this long
  laneAngle: 35,           // everyone comes at you along a path of their own: up to this many degrees to either side
  spreadDistance: 125,     // attackers keep this much room between them...
  spreadPush: 170,         // ...by drifting sideways this fast. Never backward: they always keep closing in
  comeFromAbove: 220,      // zombies at your side aim up to this far above you, then curve in
  waitDistance: 300,       // how far away the others wait their turn
  waitSpeed: 110,
  spawnSafeRadius: 220,    // zombies never appear closer than this to the ship
  zombieRespawn: false,    // ZSS1 rule (off for now): dead zombies come back until the whole wave is dead at once
  zombieRespawnSeconds: 10,
  zombieEnterSpeed: 220,   // how fast new zombies slide onto the screen; after that they can't leave it
  // Special zombie types (which level each one starts in: src/game/zombies.ts)
  specialIntroCount: 3,    // how many of a new type come in the wave that introduces it
  specialTypesMax: 3,      // most different special types in one wave
  specialShareBase: 0.15,  // share of a level 1 wave that is special types...
  specialSharePerLevel: 0.05, // ...plus this per level...
  specialShareMax: 0.4,    // ...up to this
  runnerSpeed: 310,        // it can't turn sharply, so it races past you and comes back
  runnerTurn: 5,           // how fast it turns (radians per second). Close to you it turns much less
  armoredPace: 0.7,       // armored zombies are heavy: they march straight at you, but slower than the rest (not in boss fights)
  zigzagSeconds: 0.55,     // Dodger: time between turns
  lungerCircle: 230,       // how fast it circles you before it lunges
  exploderCreep: 80,       // sneaks up slowly...
  exploderSprint: 230,     // ...then runs at you when it's this close:
  exploderRange: 270,
  flankSpeed: 1.7,         // how much faster zombies are while they swing around to your side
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
  robotHits: 18,
  robotSpeed: 85,          // stomps: it moves in bursts
  miniSpeed: 210,          // the two halves of a Splitter
  blastRadius: 115,        // Exploder
  screamSeconds: 7,
  frenzySeconds: 3,        // after a scream everyone attacks at once...
  frenzySpeed: 1.6,        // ...this much faster
  shieldHits: 6,
  shieldSpeed: 85,
  shieldDoorHits: 10,       // blocked shots until the door shatters
  shieldTurn: 0.9,         // how fast it can turn its door (radians per second)
  shieldArc: 55,           // degrees to each side of the door that are covered

  // Laser hits to kill. A well-aimed shot is 2 hits, because the ship fires two lasers side by side
  regularHits: 4,
  runnerHits: 2,           // one good shot: it's fast enough already
  quickHits: 3,            // Dodger, Thief, Exploder
  toughHits: 6,            // Lunger, Splitter, Spitter, Screamer
  armoredHits: 8,
  hitsLevelPct: 15,        // every level after hitsFromLevel makes them this much tougher, because your ship gets stronger too
  hitsFromLevel: 2,
  missileHits: 4,          // what your other weapons count as
  blastHits: 8,
  hypnoHits: 6,
  armoredStartWave: 3,     // first overall wave with armored zombies
  armoredChancePerWave: 0.06,
  armoredChanceMax: 0.5,

  // Boss (The Original)
  bossBaseHp: 100,         // times the level...
  bossLatePct: 75,         // from level 2 on, bosses have only this much of their health, because hammers do less to them
  // The first boss is gentle (level 1 only)
  firstBossHpPct: 250,     // it stays in front of your lasers now, so it needs more
  firstBossSpeedPct: 72,   // slower, because the fight lasts longer
  firstBossCalmSeconds: 7, // how long before it starts rushing at you
  firstBossBarfSeconds: 10, // its first barf comes this soon, so you always get to see it
  firstBossMathPct: 80,    // math mode: its health and speed are cut to this again
  bossHpCapLevel: 7,       // ...up to this level. After it, bosses speed up and shoot more instead
  bossPacePerLevel: 0.08,  // how much faster per level after that
  bossPaceMax: 1.6,
  bossBaseSpeed: 110,
  bossSpeedPerLevel: 22,
  bossAngrySpeed: 2.6,     // speed boost when it's near you (The Original and Big Goo)
  bossAngryMax: 430,       // never faster than this
  bossRushChance: 0.55,    // how often it comes straight at you instead of slipping to a spot with a clear shot
  bossRushSpeed: 1.15,     // it comes at you this much faster than it normally moves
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
  bossMusicFaster: 0.12,   // boss music gets up to this much faster as things get desperate (see danger() in GameScene)...
  bossMusicHigher: 1,      // ...and climbs up to this many semitones

  // The Original below half health
  originalRageSpeed: 1.25,
  originalRageFire: 1.6,   // shoots and barfs this much more often
  originalRageBarf: 2,     // extra zombies in every barf

  // Boss 3: Big Goo
  gooHpPct: 100,           // health of the big blob, as % of a normal boss at that level
  gooSplitHpPct: 45,       // health of each half after it splits
  gooLobSeconds: 2.4,      // average time between goo throws
  gooLobFlight: 1.1,       // seconds a throw is in the air (your warning time)
  gooSplatHurts: true,     // a throw landing right on the ship destroys it
  gooPuddleSeconds: 7,
  gooPuddleRadius: 72,
  gooSlow: 0.45,           // ship speed while stuck in goo

  // Boss 4: Zombie Mothership
  motherHpPct: 215,        // health as % of a normal boss at that level
  motherTurretSeconds: 1.05, // average time between turret shots (half that once the armor is off)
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

  // Boss 2: Zombipede
  pedeHpPct: 195,          // health as % of a normal boss at that level
  pedeSegments: 14,        // body length at full health; it gets shorter as you hurt it
  pedeSpeed: 220,
  pedeTurn: 2.3,           // how sharply it can turn (radians per second)
  pedeSpitSeconds: 2.1,    // time between goo volleys from its body
  pedeChargeSeconds: 5,    // time between charges at the ship
  pedeChargeSpeed: 640,
  pedeRageSpeed: 1.25,     // speed boost below half health; it also charges twice in a row

  // Boss 5: Taco. It never barfs zombies, only food
  tacoHpPct: 205,          // health as % of a normal boss at that level
  tacoBarfSeconds: 1.7,    // rest between barfs
  tacoWindup: 0.6,         // it opens wide and shows the food first: your warning
  tacoFoodSpeed: 1.15,      // speed of everything it throws
  tacoSpinEvery: 11,       // seconds between Taco Tornados
  tacoSpinSeconds: 4.5,
  tacoSpinChase: 0.3,      // how much the tornado comes after you: 0 = stays in the middle, 1 = right at you
  tacoSpinSpeed: 260,      // its top speed while spinning (your ship does 600). It can't cross the chips
  tacoFlingSeconds: 0.15,  // during a tornado, two pieces of food fly out this often (the islands stop them)
  tacoRage: 1.3,           // how much faster it does everything once the shell cracks (half health)
  cheeseSeconds: 5,        // how long melted cheese stays
  sauceHits: 6,            // hits to break the hot sauce bottle
  sauceSeconds: 8,         // it gives up chasing you after this long
  burnSeconds: 1.2,        // your ship burns this long before it blows up...
  burnLives: 2,            // ...and that costs this many lives
  // Every repeat of the Taco: when it gets desperate it pours out its ingredients, and can't be hurt until they're all gone
  tacoFoilHpPct: 150,
  tacoPourAtPct: 25,       // health left when it does that
  tacoIngredients: 20,     // in three helpings
  tacoPourSeconds: 1.8,    // for each helping
  tacoNextHelping: 3,      // the next helping comes when only this many are left
  tacoDropSeconds: 1.4,    // they fly over your head this long, to a marked spot
  cheeseCreepSpeed: 95,    // ingredients: cheese is slow and tough
  tomatoSpitSeconds: 3,    // tomatoes keep away and spit seeds this often
  meatballRollSpeed: 460,  // meatballs shake, then roll at you and bounce off the edges
  meatballRollSeconds: 1.6,
  tacoPoints: 2,           // the Taco power-up: points are worth this many times as much for the whole next level

  // Armored repeats: tougher, and one new attack each
  bossArmorFromLevel: 6,
  bossArmor: 0.9,          // your lasers do this much of their normal damage
  specialSeconds: 9,       // time between new attacks
  novaShots: 12,           // The Original: a ring of shots in every direction
  novaSpeed: 230,
  slamSplash: 7,           // Big Goo: jumps on you; goo balls that fly out when it lands
  slamAirSeconds: 1.1,
  eyePairs: 2,             // Mothership: pairs of eyeballs that pop out and follow you until you shoot them
  eyeSpeed: 170,
  eyeTurn: 1.5,            // how sharply they can turn (radians per second)
  eyeSeconds: 6,

  // Boss dimension islands
  islandCount: 5,          // applies from the next boss wave
  // What happens when a shot hits an island: 'stop' (the island soaks it up), 'bounce' off it, or 'pass' straight through.
  // Bouncing was the first version. It was too hard, so it's saved for a possible hardcore mode
  islandShots: 'stop' as 'bounce' | 'stop' | 'pass',
  mirrorShotsHurt: true,   // bounced shots can destroy the ship
  mirrorShotSpeed: 0.6,    // bounced shots fly at this fraction of laser speed
  bossShotsBounce: true,   // boss shots bounce off islands too...
  bossBounceSpeed: 0.75,   // ...and slow down to this fraction
  alienCooldown: 3,        // seconds before the same island can release another alien
  alienMax: 4,             // most aliens alive at once (0 = no aliens)
  alienFromLevel: 2,       // no aliens in the islands before this level
  alienSpeed: 130,

  // Power-ups
  // How many you find per level, no matter how many zombies there are (see game/supply.ts). Your pick after a boss is extra
  multiPerLevel: 0.6,      // about 3 in level 3, and full around level 5
  multiPickCounts: 0.75,   // each multi-shot you pick after a boss counts this much as found, so picking it every time isn't too strong (0 = a pure extra)
  speedPerLevel: 1,
  hammersPerLevel: 2,
  hypnosPerLevel: 0.4,
  burgersPerLevel: 0.3,    // Cheeseburger: one of everything
  livesPerLevel: 0.25,     // the rarest of all; never while you're at maxLives
  supplyLuck: 0.8,         // how much earlier than planned one can come (1 = up to one whole power-up ahead)
  // Asteroid field: a wave of rocks instead of zombies
  asteroidWavesPerTen: 2,  // how many of these waves there are in every 10 levels, at random
  asteroidFromLevel: 6,    // never before this level
  asteroidInfinitePct: 10, // Infinite mode: this share of the waves
  asteroidSeconds: 22,     // how long they keep coming
  asteroidEvery: 0.42,     // seconds between two
  asteroidMinR: 24,        // smallest and biggest (a regular zombie is 22)
  asteroidMaxR: 84,
  asteroidSpeed: 250,
  asteroidFasterPerLevel: 0.04,
  asteroidAngle: 20,       // most they come in at an angle, in degrees
  asteroidAimed: 0.3,      // share that comes right at where you are
  asteroidHits: 18,        // laser hits for the biggest (a good shot is 2). Small ones take 3
  asteroidBreakChance: 0.7, // chance that a big one breaks into pieces instead of turning to dust
  supplyMaxPerWave: 2,     // also when you're far behind, after losing them all
  floaterMinSeconds: 20,   // boss fights: how often one can float by, if you're behind
  floaterMaxSeconds: 40,
  floaterSpeed: 110,       // how fast power-ups drift across the screen
  dropDriftSpeed: 65,      // power-ups dropped by zombies float off the screen this fast...
  spillDriftSpeed: 45,     // ...and the ones you spill (or a Thief had) float around this fast, but stay on screen
  pickupLifetime: 9,       // seconds for what a Thief had
  maxSpeedStacks: 6,
  maxMultiStacks: 5,       // levels 1-4 add a wider pair of lasers each, level 5 also fires backward
  homingFromLevel: 3,      // multi-shot level that adds a homing missile; the next level adds a second one
  homingSeconds: 1.2,      // time between launches while you're firing
  homingSpeed: 520,
  homingTurn: 7,           // how sharply they curve (radians per second); they turn sharper the longer they fly
  hammerTargets: 10,
  hammerBossDamagePct: 25, // % of its health a hammer takes off the level 1 boss...
  hammerBossPctPerLevel: 4, // ...this much less for every level after that...
  hammerBossPctMin: 10,    // ...but never less than this
  hypnoRingSeconds: 2,     // how long the ring stays around the ship
  hypnoRadius: 190,
  hypnoSeconds: 5,         // how long a zombie stays hypnotized, with or without someone to hunt...
  hypnoFuseSeconds: 1.5,   // ...then it flashes faster and faster for this long and explodes
  hypnoSpeed: 320,
  hypnoRoamSpeed: 170,     // wandering around while there's nobody to hunt
  hypnoBossDamagePct: 4,   // the same for a hypnotized zombie that crashes into it; shrinks along with the hammer
  losePowerUpsOnDeath: true, // speed, multi-shot, hammers and Hypno Rings all reset when you die...
  spillPowerUps: true,     // ...but they spill out where you died, so you can go back for them
  spillSeconds: 20,        // how long the spilled ones stay

  // Combos: quick kills in a row multiply zombie points
  comboSeconds: 2.5,         // go this long without a kill and it's over
  comboDoubleAt: 5,        // kills in a row for double points...
  comboTripleAt: 10,       // ...and for triple

  // Math mode
  mathEveryWaves: 2,       // a problem after every 2nd wave, and always one after the boss for the power-up
  mathWrongMax: 10,        // this many wrong answers in a run and it's game over
  mathReviveProblems: 3,   // to come back when you're out of lives (once per level)
  mathHardestLevel: 5,     // problems get a little harder until this level, always within the grade
  mathAmmoBonus: 250,      // the extra AMMO card after a boss
  mathFloaterSpeed: 66,    // power-ups drift more slowly in math mode...
  mathDropDriftSpeed: 40,
  mathPickupLifetime: 14,

  // Training mode: waves that never end, unlimited lives, no bosses
  trainBaseCount: 5,       // zombies in the first wave
  trainPerStep: 2.5,       // more per step (a step is about as hard as a level)
  trainMaxCount: 28,       // ...and never more than this, except in a Zombie Rush
  trainWavesPerStep: 3,    // it gets a step harder after this many waves, and a step easier when you die
  trainStartSpeed: 0.8,    // zombies are this much slower in step 1, and at full speed by step 3
  trainNextAt: 3,          // the next wave comes when this few zombies are left...
  trainGapSeconds: 0.7,    // ...after this long
  trainRespawnSeconds: 1,
  cheeseburgerChance: 0.08, // training: share of power-ups that are a Cheeseburger...
  hypnoChance: 0.05,       // ...or a Hypno Ring
  trainDropChance: 0.06,   // same as a real run: any more and you're at full power within minutes, which isn't practice
  trainFloaterSeconds: 20, // about how often a power-up floats by (more often than in a real run)

  countdownSeconds: 2.1,   // the 3-2-1 after a pause

  // Audio
  musicVolume: 0.5,
  sfxVolume: 0.8,

  // Cheats / testing
  invincible: false,
  unlimitedLives: false,   // you still blow up and drop your power-ups, but never run out of lives
  showHitboxes: false,
};

// Phones show a smaller field, bigger. Fewer, slower enemies keep it about as hard as on a Mac (checked with a test robot).
if (PHONE) {
  const slower = 0.87;
  for (const k of ['zombieSpeed', 'chaseSpeed', 'zombieAggroSpeed', 'waitSpeed', 'runnerSpeed', 'lungerCircle', 'exploderCreep', 'exploderSprint', 'dodgeSpeed', 'lungeSpeed', 'thiefSpeed', 'spitSpeed',
    'robotSpeed', 'miniSpeed', 'cheeseCreepSpeed', 'shieldSpeed', 'alienSpeed', 'bossLaserSpeed', 'motherDiveSpeed',
    'asteroidSpeed', 'pedeSpeed', 'pedeChargeSpeed', 'novaSpeed', 'eyeSpeed', 'bossAngryMax'] as const) DEFAULTS[k] = Math.round(DEFAULTS[k] * slower);
  Object.assign(DEFAULTS, {
    shipSpeed: 570,
    onScreenBase: 8,
    onScreenPerLevel: 1.5,
    onScreenMax: 16,
    rushLimit: 7,
    chaseSpeed: 120,
    firstLevelPace: 0.8,
    trainMaxCount: 20,
    trainPerStep: 2,
    flyMax: 6,
    longPatternExtra: 0.5,
    regularHits: 3,
    toughHits: 4,
    armoredHits: 6,
    robotHits: 14,
    rushSpeed: 1,
    spreadDistance: 100,
    flySpeed: 460,
    waitDistance: 240,
    zombieAggroDist: 160,
    spawnSafeRadius: 180,
    lungeRange: 280,
    islandCount: 4,
    asteroidEvery: 0.55,
    asteroidMaxR: 70,
    // The bosses that chase you need the most help: there's less room to back away
    bossBaseSpeed: 58,
    bossRushChance: 0.4,
    bossSpeedPerLevel: 15,
    novaShots: 10,
    bossLaserInterval: 2.4,
    bossBaseHp: 66,
    firstBossHpPct: 230,
    firstBossSpeedPct: 55,
    gooHpPct: 90,
    motherHpPct: 240,
    pedeHpPct: 195,
    tacoHpPct: 210,
    tacoFoilHpPct: 175,
    meatballRollSpeed: 370,
    tacoFoodSpeed: 1,
    tacoSpinSpeed: 180,
    tacoFlingSeconds: 0.21,
    tacoIngredients: 14,
    barfMinSeconds: 20,
    gooLobSeconds: 2.9,
    gooPuddleSeconds: 5,
    gooPuddleRadius: 56,
  } satisfies Partial<typeof DEFAULTS>);
}

export type Tuning = typeof DEFAULTS;

const STORAGE_KEY = 'zss2.tuning';
// Bump when DEFAULTS are re-tuned on purpose: older saved tweaks are dropped so everyone gets the new baseline.
const TUNING_VERSION = 5;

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
