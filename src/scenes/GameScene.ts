import Phaser from 'phaser';
import { CORE, CORE_WIRES, BOSS_MOUTH_Y, SPRITE_URLS, altFrame, fit, onWire, tacoKey } from '../assets';
import { audio } from '../audio';
import { CUTOUT, FIELD_H, FIELD_W, HEIGHT, PHONE, SIZES, T, TUNABLE, WIDTH, ZOOM } from '../config';
import { GRADES, type MathRun, mathGrade, mathOn } from '../math';
import { MathQuiz } from '../game/quiz';
import { type BossKind, armorKey, bossKind, bossName, cannonBase, placeCannon, placeGooEye } from '../game/bosses';
import { Supply, type Supplied } from '../game/supply';
import { BossDimension, type Island } from '../game/dimension';
import { type Barf, CRUMBS, type Food, type FoodKind, type TacoState, newTaco, nextBarf, volleys } from '../game/taco';
import { TouchControls } from '../game/touch';
import { ROCK_ART, type Rock, pickAsteroidWaves, planRock, rockHits, rockPoints } from '../game/asteroids';
import { type Group, PATTERNS, type Pattern, type Seat, planFormation, planGroups, seatAt } from '../game/formations';
import { type TrainingRun, accuracy, newTraining, planWave, statsPanel, trainingStep } from '../game/training';
import { type Ingredient, SPECIALS, ZOMBIES, type ZKind, buildWave, hitsFor, introducedIn, isIngredient } from '../game/zombies';
import { reachBoss, unlockLevel } from '../save';
import { BUTTON_H, BUTTON_STEP, Starfield, button, isTouch, setupCamera, text } from '../ui';

/** Scores, ammo and lives are bigger on phones, and the boss's health bar is shorter to make room. */
const HUD_SCALE = PHONE ? 1.15 : 1;
/** Keys for the power-ups you set off yourself (J and K work too). */
const KEY_HINT: Partial<Record<Kind, { key: string; color: number }>> = { hammer: { key: 'F', color: 0xd9a6ff }, hypno: { key: 'G', color: 0xff9ad2 } };
const BOSS_BAR = PHONE ? 420 : 560;
const COMBO_COLORS = ['#ffffff', '#ffd84a', '#ff5fa8']; // normal, double and triple points
const GLOW_RINGS = 6;
const MUSIC_BACK = 1500; // milliseconds after a boss is beaten: once the fanfare is over

type Kind = 'speed' | 'multishot' | 'hammer' | 'hypno';
/** The everyday power-ups: common drops, and the cards after a boss. */
// Boss hit flashes, added to its colors
const HIT_WHITE = 0x777777, HIT_GREEN = 0x18a028, HIT_PINK = 0xb0287c;
const COMMON: Kind[] = ['speed', 'multishot', 'hammer'];
/** Everything you can carry, including the rare Hypno Ring. */
const KINDS: Kind[] = [...COMMON, 'hypno'];
/** An Extra Life isn't carried: it counts right away. */
type Gain = Kind | 'life';
/** Pickups also include the rare Cheeseburger: one of everything you can carry. */
type PickupKind = Gain | 'cheeseburger' | 'taco'; // the taco only comes from beating the Taco
/** How a zombie closes in: straight at you, swinging side to side, or circling inward. */
type Move = 'straight' | 'weave' | 'spiral' | 'zigzag' | 'flank';
type State = 'intro' | 'playing' | 'waveClear' | 'levelComplete' | 'choosing' | 'reviving' | 'gameOver'; // reviving = math mode only

type Edge = 'top' | 'bottom' | 'left' | 'right';

interface Flight {
  seat: Seat;
  end: number;      // where it leaves the route
  pace: number;     // 1 = normal speed
  d: number;        // how far along its route
}

interface Zombie {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: ZKind;
  r: number;
  hp: number;
  hits: number;     // health it started with
  mode: '' | 'shake' | 'dash' | 'rest' | 'windup'; // step of a special move
  timer: number;    // seconds left in that step
  cool: number;     // seconds until its next special move
  side: number;     // flanking: the angle it wants to attack from (0 = not picked yet)
  face: number;     // shield zombie: direction its door points
  door: number;     // blocked shots left until the door shatters
  prop: Phaser.GameObjects.Image | null; // shield zombie's door
  loot: { kind: PickupKind; img: Phaser.GameObjects.Image }[]; // what a thief is carrying
  alive: boolean;
  respawn: number;
  barf: boolean;    // barfed by the boss: never respawns
  launch: number;   // seconds left flying out of the boss's mouth
  seed: number;
  flash: number;
  alien: boolean;   // popped out of a mirror island; doesn't count toward clearing the level
  move: Move;
  spin: 1 | -1;     // which way it swings or circles
  turn: number;     // seconds until it changes direction
  hypno: number;    // >0 while hypnotized: on your side, hunting other zombies
  eyes: Phaser.GameObjects.Image[]; // spiral eyes while hypnotized
  rush: boolean;    // its turn to come at you; the others hang back
  fly: Flight | null; // following a formation's route
  lean: number;     // tilt while flying
  glide: number;    // seconds left breaking away from the formation
  lane: number;     // -1 to 1: which way around it likes to come at you
  inside: boolean;  // has fully entered the screen; from then on it can't leave
}

interface Shot {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dead: boolean;
  bounces: number; // times this shot has bounced off a mirror island
  from?: { x: number; y: number }; // where it last bounced
  seek?: { age: number; target: Zombie | Boss | Rock | null }; // homing missiles only
  food?: Food; // the Taco's shots
  hunt?: number; // Mothership eyeballs only: seconds left of following the ship
  volley?: { left: number; hit: boolean }; // training: the lasers fired together, to work out your accuracy
}

/** An Exploder going off, a moment after it dies so chain reactions ripple outward. */
interface Blast {
  x: number;
  y: number;
  t: number;
  friendly: boolean; // a hypnotized one can't hurt the ship
}

interface Pickup {
  img: Phaser.GameObjects.Image;
  kind: PickupKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  cx: number;           // the speed it settles into
  cy: number;
  life: number;
  crosses: boolean;     // floats off the screen in the end. The others stay on it until their time is up
  dead: boolean;
  t: number;
}

/** Goo flying through the air toward a marked spot. */
interface Lob {
  img: Phaser.GameObjects.Image;
  mark: Phaser.GameObjects.Image;
  x0: number;
  y0: number;
  x: number;
  y: number;
  t: number;
  tomato: boolean; // splats into seeds instead of a puddle
  drop?: Ingredient; // one of the Taco's ingredients: gets up when it lands
}

/** Dropped by the Mothership. Shoot it before it lands, or a zombie hatches. */
interface Pod {
  img: Phaser.GameObjects.Image;
  mark: Phaser.GameObjects.Image;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  x: number;
  y: number;
  t: number;
  kind: ZKind;
}

interface Puddle {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  life: number;
  cheese: boolean;
}

type Spot = { x: number; y: number };

interface Boss {
  kind: BossKind;
  small: boolean;       // one of Big Goo's halves
  eyes: Phaser.GameObjects.Image[];
  scale: number;
  vx: number;           // fling when Big Goo splits; fades out
  vy: number;
  bar: number;          // which health bar it uses
  shield: number;       // >0 right after splitting: can't be hurt
  img: Phaser.GameObjects.Image;
  baseScale: number;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  speed: number;
  entering: boolean;
  laserTimer: number;
  laserInterval: number;
  charging: number;     // >0 while charging a laser
  calm: number;         // >0 while the first boss doesn't rush at you yet
  barfTimer: number;
  barfIndex: number;
  pausing: number;      // >0 during the barf "concentrate" pulse (no lasers!)
  flash: number;
  flashColor: number;   // added to its picture while it flashes
  dying: number;        // >0 while exploding
  // Charging (Zombipede) and diving (Mothership)
  heading: number;
  charge: 'off' | 'warn' | 'dash';
  chargeTimer: number;
  // Zombipede only
  segs: { img: Phaser.GameObjects.Image; x: number; y: number }[];
  trail: { x: number; y: number; jump?: boolean }[]; // where the head has been; the body follows it. jump = came out of a wormhole here
  charges: number;      // dashes left in this attack
  wormhole: { in: Spot; out: Spot; used: boolean } | null;
  rage: boolean;        // below half health (The Original too)
  // Moving around
  pace: number;         // everything it does is this much faster (after the health cap)
  goal: Spot;           // where it's heading. For the Zombipede: how wide it circles the ship
  goalTimer: number;    // seconds until it changes its mind
  rush: boolean;        // coming straight at the ship
  gx: number;           // current speed, so it swings into turns
  gy: number;
  orbit: number;
  orbitDir: 1 | -1;
  holding: number;      // seconds it has been waiting for a clear shot
  // Armored repeats only
  plate: Phaser.GameObjects.Image | null;
  special: 'off' | 'warn' | 'go';
  specialTimer: number; // until the next one, or seconds left in this step
  specialAim: number;
  waves: number;        // rings of shots left
  jump: { x0: number; y0: number; x1: number; y1: number; mark: Phaser.GameObjects.Image } | null; // Big Goo
  lift: number;         // how high it's drawn above the ground; >0 = in the air, can't touch or be shot
  // Zombie Mothership only
  core: boolean;        // armor blown off
  heart: Phaser.GameObjects.Image | null; // the core's glowing ball
  beat: number;         // where its heartbeat is: 0 = just beat, 1 = about to beat again
  turret: 1 | -1;       // which side fired last
  cannons: { img: Phaser.GameObjects.Image; side: 1 | -1; angle: number; kick: number }[]; // Mothership only
  beam: 'off' | 'warn' | 'on';
  beamTimer: number;    // seconds left in the current beam step
  beamAngle: number;    // radians from straight down
  beamHits: number;     // hits left to cut it off
  taco: TacoState | null;
}

const EYE_SIZE = 44; // the Mothership's flying eyeballs
const EYE_SWELL = 1.2; // seconds they swell up before popping out
const segmentKey = (b: Boss) => (b.plate ? 'zombipede-segment-armored' : 'zombipede-segment');
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <V>(arr: V[]) => arr[Math.floor(Math.random() * arr.length)];

export class GameScene extends Phaser.Scene {
  // Run state
  private rocks: Rock[] = [];
  private field: { left: number; next: number } | null = null; // the asteroid field you're in: seconds until the last ones, and until the next one
  private fieldWaves = new Map<number, Set<string>>(); // which waves are asteroid fields, for every ten levels
  private fieldTest = false; // testing: just one asteroid field
  private bossOnly = false; // Boss mode: just the boss, nothing saved
  private training: TrainingRun | null = null; // Infinite mode
  private fightStart = 0;
  private fightEnd = 0;
  private deathSpot: [number, number] = [-999, -999];
  private startLevel = 1; // above 1 = practice: doesn't count for the leaderboard
  private level = 1;
  private wave = 1;
  private score = 0;
  private lives = 3;
  private ammo = 50;
  private speedStacks = 0;
  private multiStacks = 0;
  private hammers = 0;
  private hypnos = 0;
  private bossesBeaten = 0;
  private bossDeaths = 0; // ships lost in this boss fight: beat the Taco with none to win its power-up
  private tacoWon = false;
  private tacoLevel = 0;  // the level where points count double
  private firstWave = true;
  private spotlight = 0; // >0 while rings point out where the ship came back
  private justSolved = false; // a math problem was just solved...
  private countIn = false;    // ...so the next wave starts with a 3-2-1

  private state: State = 'intro';
  private stateTimer = 0;
  private paused = false;
  private freeze = 0; // brief hit-stop on big hits
  private time0 = 0;

  // Entities
  private ship!: { img: Phaser.GameObjects.Image; x: number; y: number; alive: boolean; immune: number; respawn: number; bank: number; scale: number; burn: number }; // burn = seconds until the hot sauce blows it up
  private zombies: Zombie[] = [];
  private lasers: Shot[] = [];
  private bossLasers: Shot[] = [];
  private pickups: Pickup[] = [];
  private bosses: Boss[] = [];
  private lobs: Lob[] = [];
  private puddles: Puddle[] = [];
  private pods: Pod[] = [];
  private spits: Shot[] = []; // goo balls you can shoot out of the air
  private blasts: Blast[] = [];
  private frenzy = 0; // >0 after a scream: everyone attacks
  private ringTime = 0; // >0 while the Hypno Ring is on
  private stuck = 0; // >0 while the ship is slowed by goo...
  private stuckIn = 0x9cff5a; // ...or by cheese

  private groups: Group[] = []; // still to come in this wave
  private onScreenMax = 0;
  private squadTimer = 0;
  private nextPattern = 0; // testing: 'Watch the next fly-in pattern'
  private floaterTimer = 0;
  private supply = new Supply(0);
  private supplyAt: number[] = []; // a power-up may come when this share of the wave is beaten
  private waveSize = 1;
  private picked = { speed: 0, multishot: 0 }; // from the cards after a boss: these come on top of what you find
  private rechargeTimer = 0;
  private lastFire = -99;
  private lastMissile = -99;

  // Presentation
  private stars!: Starfield;
  private flame!: Phaser.GameObjects.Image;
  private dimension!: BossDimension;
  private fx!: Record<'goo' | 'rock' | 'spark' | 'fire' | 'purple' | 'crumbs', Phaser.GameObjects.Particles.ParticleEmitter>;
  private hud!: Record<string, Phaser.GameObjects.Text>;
  private lifeIcons: Phaser.GameObjects.Image[] = [];
  private combo = { kills: 0, left: 0 };
  private comboView!: { box: Phaser.GameObjects.Container; mult: Phaser.GameObjects.Text; bar: Phaser.GameObjects.Rectangle };
  private puIcons!: Record<Kind, { icon: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text; cap?: Phaser.GameObjects.Container }>;
  private tacoBadge: Phaser.GameObjects.Container | null = null;
  private bossBars: { bg: Phaser.GameObjects.Rectangle; fill: Phaser.GameObjects.Rectangle }[] = [];
  private bossLabel!: Phaser.GameObjects.Text;
  private overlay: Phaser.GameObjects.Container | null = null;
  private hitboxes!: Phaser.GameObjects.Graphics;
  private beamGfx!: Phaser.GameObjects.Graphics;
  private shipGlow: Phaser.GameObjects.Image[] = []; // ship-shaped copies: rings of 12 behind it make a soft glow, the last one lights it up
  private heartGfx!: Phaser.GameObjects.Graphics;
  private beamTip = false; // told you in this fight how to break the beam
  private glow = 0; // 0 to 1: how strongly it glows
  private tension = 0; // see danger()
  private choiceAt = 0;
  private eyeGfx!: Phaser.GameObjects.Graphics;
  private bounceGfx!: Phaser.GameObjects.Graphics;
  private burnGfx!: Phaser.GameObjects.Graphics;
  private glints: { x: number; y: number; t: number; color: number }[] = []; // flashes where shots bounced
  private ring!: Phaser.GameObjects.Image;
  private touch!: TouchControls;
  private held = { x: 0, y: 0, tx: 0, ty: 0 }; // direction keys held, and for how long
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private choiceIndex = 0;
  private math: MathRun | null = null;
  private quiz: MathQuiz | null = null;
  private countdown: { left: number; label: Phaser.GameObjects.Text; box: Phaser.GameObjects.Container } | null = null; // 3-2-1 before the action goes on
  private waveCountdown: Phaser.GameObjects.Container | null = null;
  private reviveTo: State = 'playing';
  private flashGfx!: Phaser.GameObjects.Graphics;
  private choiceCards: { kind: Kind | 'ammo'; rect: Phaser.GameObjects.Rectangle; enabled: boolean }[] = [];

  constructor() {
    super('Game');
  }

  create(data: { level?: number; boss?: boolean; asteroids?: boolean; training?: boolean }) {
    setupCamera(this, true);
    this.level = this.startLevel = data.level ?? 1;
    this.fieldTest = TUNABLE && !!data.asteroids;
    this.bossOnly = !!data.boss || this.fieldTest;
    this.rocks = [];
    this.field = null;
    this.fieldWaves.clear();
    this.held = { x: 0, y: 0, tx: 0, ty: 0 };
    this.training = data.training ? newTraining() : null;
    this.wave = this.bossOnly && !this.fieldTest ? 6 : 1; // training stays on 1 and counts its own
    this.math = mathOn() && !this.bossOnly && !this.training ? { grade: mathGrade(), solved: 0, wrong: 0, revivedOn: 0 } : null;
    this.quiz = null;
    this.countdown = this.waveCountdown = null;
    this.score = 0;
    this.lives = T.startLives;
    this.combo = { kills: 0, left: 0 };
    this.ammo = T.startAmmo;
    this.speedStacks = this.multiStacks = this.hammers = this.hypnos = 0;
    // Practice runs get the picks they'd have had by now, one per boss
    const picks = ['multishot', 'speed', 'hammer'] as Kind[];
    this.picked = { speed: 0, multishot: 0 };
    for (let i = 0; i < this.startLevel - 1; i++) this.pickPowerUp(picks[i % picks.length], false);
    this.supply = new Supply(this.startLevel - 1);
    this.supplyAt = [];
    this.bossesBeaten = this.level - 1; // starting at level N = as if N-1 bosses were beaten
    this.firstWave = !this.bossOnly;
    this.deathSpot = [-999, -999];
    this.bossDeaths = this.tacoLevel = 0;
    this.tacoWon = false;
    this.paused = false;
    this.freeze = 0;
    this.time.paused = false; // stays set if the last run was quit from the pause menu
    this.overlay = null;
    this.zombies = [];
    this.lasers = [];
    this.bossLasers = [];
    this.pickups = [];
    this.bosses = [];
    this.lobs = [];
    this.puddles = [];
    this.pods = [];
    this.spits = [];
    this.blasts = [];
    this.frenzy = 0;
    this.ringTime = 0;
    this.stuck = 0;
    this.groups = [];
    this.floaterTimer = this.training ? T.trainFloaterSeconds * 0.5 : rand(T.floaterMinSeconds, T.floaterMaxSeconds);
    this.rechargeTimer = 0;
    this.lastFire = this.lastMissile = -99;
    this.time0 = 0;

    this.stars = new Starfield(this, this.textures.exists('background'), FIELD_W, FIELD_H);
    this.dimension = new BossDimension(this);
    this.makeFx();

    const shipImg = fit(this.add.image(FIELD_W / 2, FIELD_H * 0.65, 'ship'), SIZES.shipW, SIZES.shipH).setDepth(20);
    this.ship = { img: shipImg, x: FIELD_W / 2, y: FIELD_H * 0.65, alive: true, immune: 0, respawn: 0, bank: 0, scale: shipImg.scale, burn: 0 };

    this.glow = 0;
    this.shipGlow = Array.from({ length: GLOW_RINGS * 12 + 1 }, () => this.add.image(0, 0, 'ship').setDepth(18.6)
      .setTint(0x2bff4a).setTintMode(Phaser.TintModes.FILL).setVisible(false));
    this.shipGlow[GLOW_RINGS * 12].setDepth(20.1).setTint(0x7dff7a).setBlendMode('ADD');
    this.flame = this.add.image(0, 0, 'flame').setOrigin(0.5, 0).setDepth(19).setVisible(false);

    this.ring = this.add.image(0, 0, 'hypno-ring').setDepth(6).setVisible(false);
    this.beamGfx = this.add.graphics().setDepth(11).setBlendMode('ADD');
    this.heartGfx = this.add.graphics().setDepth(12.18).setBlendMode('ADD');
    this.eyeGfx = this.add.graphics().setDepth(16.5);
    this.bounceGfx = this.add.graphics().setDepth(18.5);
    this.burnGfx = this.add.graphics().setDepth(19.6);
    this.glints = [];
    this.justSolved = false;
    this.spotlight = 0;
    this.flashGfx = this.add.graphics().setDepth(21);
    this.hitboxes = this.add.graphics().setDepth(300);
    this.makeHud();

    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D,SPACE') as Record<string, Phaser.Input.Keyboard.Key>;
    // F and G sit right above the space bar, for the hand that isn't on the arrows. J and K do the same for people flying with WASD
    const press = (use: () => void) => (e: KeyboardEvent) => {
      if (!e.repeat && !e.metaKey && !e.ctrlKey) use();
    };
    for (const key of ['F', 'J']) kb.on(`keydown-${key}`, press(() => this.useHammer()));
    for (const key of ['G', 'K']) kb.on(`keydown-${key}`, press(() => this.useHypno()));
    kb.on('keydown-ESC', () => this.togglePause());
    kb.on('keydown-P', () => this.togglePause());
    kb.on('keydown', (e: KeyboardEvent) => this.onChoiceKey(e));

    const blocked = () => this.paused || !!this.quiz || this.state === 'choosing';
    this.touch = new TouchControls(this, isTouch(), () => this.useHammer(), () => this.useHypno(), () => this.togglePause(), blocked);

    const onCheat = (c: string) => this.cheat(c);
    this.game.events.on('cheat', onCheat);
    const onHidden = () => { if (!this.paused && this.state !== 'gameOver') this.togglePause(); };
    this.game.events.on('hidden', onHidden);
    this.game.events.on('phone-upright', onHidden);
    this.events.once('shutdown', () => {
      this.game.events.off('cheat', onCheat);
      this.game.events.off('hidden', onHidden);
      this.game.events.off('phone-upright', onHidden);
    });

    this.startWave();
  }

  // ── Main loop ───────────────────────────────────────────────────────────────

  update(_t: number, delta: number) {
    const dt = Math.min(delta / 1000, 0.05);
    this.stars.update(dt);
    if (this.paused) return;
    if (this.quiz) return this.quiz.update(dt);
    if (this.countdown) return this.updateCountdown(dt);
    if (this.freeze > 0) {
      this.freeze -= dt;
      return;
    }
    this.dimension.update(dt);
    this.time0 += dt;

    switch (this.state) {
      case 'intro':
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) this.beginWave();
        break;
      case 'waveClear':
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) this.fieldTest ? this.scene.start('BossFight', {}) : this.nextWave();
        break;
      case 'reviving':
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) this.offerRevive();
        break;
      case 'levelComplete':
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          if (this.bossOnly) this.endBossFight(true);
          else if (this.math) {
            this.openQuiz('SOLVE THIS TO GET YOUR POWER-UP!', 1, () => {
              this.resumeTime();
              this.showChoice();
            });
          } else this.showChoice();
        }
        break;
      case 'gameOver':
        this.stateTimer -= dt;
        if (this.stateTimer > 0) break;
        if (this.fieldTest) this.scene.start('BossFight', {});
        else if (this.bossOnly) this.endBossFight(false);
        else this.scene.start('GameOver', { score: this.score, level: this.level, start: this.startLevel, math: this.math });
        break;
    }

    const active = this.state === 'playing' || this.state === 'intro' || this.state === 'waveClear';
    if (this.state !== 'choosing') {
      this.updateShip(dt);
      if (this.state === 'playing') {
        this.updateSpawning(dt);
        this.sendRocks(dt);
        this.updateRecharge(dt);
        this.updateFloaters(dt);
        this.updateTraining(dt);
      }
      if (active || this.state === 'levelComplete') this.tryFire();
      this.updateShots(dt);
      this.updateRing(dt);
      this.updateRocks(dt);
      this.updateZombies(dt);
      this.updateBosses(dt);
      this.updateGoo(dt);
      this.updatePods(dt);
      this.updateBlasts(dt);
      this.updatePickups(dt);
      this.updateCombo(dt);
      if (active) this.collide();
      if (this.state === 'playing' && !this.training) this.checkWaveDone();
    }

    this.showShip(dt);
    this.glowInBeam(dt);
    this.countIntoWave();
    this.updateHud();
    this.drawHitboxes();
  }

  // ── Waves & levels ──────────────────────────────────────────────────────────

  private nextWave() {
    const go = () => {
      this.wave++;
      this.startWave();
    };
    if (!this.math || this.wave % T.mathEveryWaves !== 0) return go();
    this.openQuiz(this.wave === 5 ? 'SOLVE THIS TO FACE THE BOSS!' : `SOLVE THIS TO START WAVE ${this.wave + 1}!`, 1, () => {
      this.resumeTime();
      go();
    });
  }

  // ── Math mode ───────────────────────────────────────────────────────────────

  private openQuiz(title: string, count: number, onDone: () => void, onGiveUp?: () => void) {
    this.justSolved = true;
    this.touch.reset();
    this.input.keyboard!.resetKeys();
    this.tweens.pauseAll();
    this.time.paused = true;
    const close = (then: () => void) => () => {
      this.quiz = null;
      then();
    };
    this.quiz = new MathQuiz(this, this.math!, {
      title, count, level: this.level, revive: !!onGiveUp, onDone: close(onDone), onGiveUp: onGiveUp && close(onGiveUp),
      onFail: close(() => {
        this.resumeTime();
        this.endRun(`${this.math!.wrong} WRONG ANSWERS`);
      }),
    });
    this.quiz.view.setDepth(260).setScale(1 / ZOOM);
  }

  private resumeTime() {
    this.tweens.resumeAll();
    this.time.paused = false;
  }

  private canRevive() {
    return !!this.math && this.math.revivedOn !== this.level;
  }

  /** Out of lives in math mode: solve a few problems to come back with one life, once per level. */
  private offerRevive() {
    const n = Math.round(T.mathReviveProblems);
    this.openQuiz(n === 1 ? 'SOLVE THIS TO COME BACK!' : `SOLVE ${n} TO COME BACK!`, n, () => {
      this.math!.revivedOn = this.level;
      this.lives = 1;
      this.state = this.reviveTo;
      this.justSolved = false; // it gets its own countdown right now
      this.respawn();
      this.spotlight = 0; // the countdown points it out
      this.updateHud();
      this.floatText(this.ship.x, this.ship.y - 105, 'BACK TO LIFE!', '#8dff5a', 34);
      this.startCountdown();
    }, () => {
      this.resumeTime();
      this.endRun('');
    });
  }

  private endRun(why: string) {
    this.state = 'gameOver';
    this.fightEnd = this.time0;
    this.stateTimer = 2.5;
    if (this.ship.alive) this.fx.fire.explode(50, this.ship.x, this.ship.y);
    this.ship.alive = false;
    this.ship.img.setVisible(false);
    audio.stopMusic();
    this.banner('GAME OVER', why, '#ff4444');
  }

  // ── 3-2-1 ───────────────────────────────────────────────────────────────────

  /** Everything stands still while it counts, and the ship flashes so you can find it. */
  private startCountdown() {
    this.tweens.pauseAll();
    this.time.paused = true;
    const label = text(this, WIDTH / 2, HEIGHT * 0.27, '3', 170, '#ffd84a');
    this.countdown = { left: T.countdownSeconds, label, box: this.onScreen([label], 240) };
    audio.play('sfx-squad', { volume: 0.7 });
  }

  private stopCountdown() {
    this.countdown?.box.destroy();
    this.countdown = null;
    this.flashGfx.clear();
    this.ship.img.clearTint();
  }

  private updateCountdown(dt: number) {
    const c = this.countdown!;
    c.left -= dt;
    if (c.left <= 0) {
      this.stopCountdown();
      this.resumeTime();
      return;
    }
    const n = (c.left / T.countdownSeconds) * 3; // 3 → 0
    this.setText(c.label, `${Math.ceil(n)}`);
    c.label.setScale(0.75 + 0.5 * (n % 1 || 1)).setAlpha(0.35 + 0.65 * (n % 1 || 1));
    this.flashShip(c.left);
  }

  /** After a math problem, the same 3-2-1 runs under the next wave's title. */
  private countIntoWave() {
    if (this.countIn && this.state === 'intro' && this.stateTimer > 0) {
      const total = 2.2, n = (this.stateTimer / total) * 3;
      this.waveCountdown ??= this.onScreen([text(this, WIDTH / 2, HEIGHT * 0.78, '3', 120, '#ffd84a')], 101);
      const label = this.waveCountdown.list[0] as Phaser.GameObjects.Text;
      this.setText(label, `${Math.ceil(n)}`);
      label.setAlpha(0.35 + 0.65 * (n % 1 || 1));
      this.flashShip(this.stateTimer);
    } else if (this.waveCountdown) {
      this.waveCountdown.destroy();
      this.waveCountdown = null;
      this.flashGfx.clear();
      this.ship.img.clearTint();
    }
  }

  /** After losing a life: big rings close in on the spot where the ship came back, while the game goes on. */
  private showShip(dt: number) {
    if (this.spotlight <= 0) return;
    this.spotlight -= dt;
    if (this.spotlight > 0 && this.ship.alive) return this.flashShip(this.spotlight, 330);
    this.spotlight = 0;
    this.flashGfx.clear();
    this.ship.img.clearTint();
  }

  /** The ship blinks bright white, with rings closing in on it. */
  private flashShip(left: number, reach = 130) {
    const s = this.ship, g = this.flashGfx.clear();
    if (!s.alive) return;
    const on = Math.sin(left * 18) > 0;
    s.img.setVisible(true).setAlpha(1);
    if (on) s.img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else s.img.clearTint();
    g.fillStyle(0x9fe8ff, on ? 0.35 : 0.12).fillCircle(s.x, s.y, 46);
    for (const shift of [0, 0.5]) {
      const k = (((left * 1.4 + shift) % 1) + 1) % 1; // 1 → 0
      g.lineStyle(6, on ? 0xffffff : 0x66e0ff, 1 - k * 0.8).strokeCircle(s.x, s.y, 36 + k * reach);
    }
  }

  private startWave() {
    this.countIn = this.justSolved;
    this.justSolved = false;
    if (!this.firstWave) this.ammo += T.ammoPerWave;
    this.firstWave = false;
    this.state = 'intro';
    this.stateTimer = 2.2;
    const isBoss = this.wave === 6;
    if (isBoss) {
      if (!this.dimension.active) audio.play('sfx-warp-in');
      this.dimension.enter(this.stars, bossKind(this.level));
      if (!this.bossOnly) reachBoss(this.level); // now you can fight it in Boss mode too
      audio.playMusic('music-boss');
      this.tension = 0;
      this.banner('⚠ BOSS WAVE ⚠', bossName(this.level).toUpperCase(), '#ff5544');
    } else {
      audio.playMusic('music-level');
      if (this.training) {
        this.banner('INFINITE MODE', isTouch() ? 'Left thumb: fly  ·  Right thumb: fire' : 'Arrows to fly  ·  Space to fire', '#8fd0ff');
        return;
      }
      const practice = !this.fieldTest && this.startLevel > 1 && this.level === this.startLevel && this.wave === 1;
      const extra = this.wave === 1 && this.tacoLevel === this.level ? 'TACO TIME! DOUBLE POINTS' : practice ? 'PRACTICE, NOT FOR THE LEADERBOARD' : this.wave > 1 ? `+${T.ammoPerWave} AMMO` : '';
      this.banner(`LEVEL ${this.level}`, extra, '#ffffff', `WAVE ${this.wave}`);
      const fresh = introducedIn(this.level, this.wave), rocks = this.isAsteroidWave();
      this.stars.streak(rocks); // you speed into the asteroid field
      if (rocks) {
        audio.play('sfx-warp-in');
        this.introduce('asteroid-1', 'ENTERING ASTEROID FIELD', 'Fly around them, or shoot them to pieces');
      } else if (fresh) this.introduce(ZOMBIES[fresh.kind].sprite, `NEW: ${fresh.name}`, fresh.hint);
    }
  }

  private beginWave() {
    this.state = 'playing';
    if (this.wave === 6) {
      this.fightStart = this.fightEnd = this.time0;
      this.floaterTimer = T.floaterMinSeconds * rand(0.4, 0.8); // the first one comes sooner
      this.spawnBoss();
      return;
    }
    if (this.training) return this.nextTrainingWave();
    const n = T.supplyMaxPerWave;
    this.supplyAt = Array.from({ length: n }, (_, i) => rand(0.15, 0.85) / n + i / n);
    if (this.isAsteroidWave()) {
      this.stars.streak(false);
      this.field = { left: T.asteroidSeconds, next: 0 };
      return;
    }
    const count = this.waveCount();
    this.onScreenMax = Math.min(T.onScreenMax, T.onScreenBase + T.onScreenPerLevel * (this.level - 1));
    const overall = (this.level - 1) * 6 + this.wave;
    const armoredChance = overall >= T.armoredStartWave
      ? Math.min(T.armoredChanceMax, (overall - T.armoredStartWave + 1) * T.armoredChancePerWave)
      : 0;
    this.groups = planGroups(buildWave(this.level, this.wave, count, armoredChance), introducedIn(this.level, this.wave)?.kind);
    this.squadTimer = 0;
    this.waveSize = Math.max(1, this.zombiesLeft());
  }

  // ── Asteroid field ──────────────────────────────────────────────────────────

  private isAsteroidWave() {
    if (this.fieldTest) return true;
    if (this.training || this.wave === 6) return false;
    const ten = Math.floor((this.level - 1) / 10);
    if (!this.fieldWaves.has(ten)) this.fieldWaves.set(ten, pickAsteroidWaves(this.level));
    return this.fieldWaves.get(ten)!.has(`${this.level}-${this.wave}`);
  }

  private sendRocks(dt: number) {
    const f = this.field;
    if (!f || !this.ship.alive) return; // it waits while you're blown up
    f.left -= dt;
    f.next -= dt;
    // There are no zombies to drop power-ups, so they float in
    if (this.supplyAt.length && 1 - f.left / T.asteroidSeconds >= this.supplyAt[0]) {
      this.supplyAt.shift();
      const kind = this.nextPowerUp();
      if (kind) this.floatIn(kind);
    }
    if (f.left <= 0 || f.next > 0) return;
    f.next = T.asteroidEvery * rand(0.6, 1.4);
    const p = planRock(this.level, this.rocks, this.ship.x);
    this.addRock(p.x, p.y, p.r, p.vx, p.vy);
  }

  private addRock(x: number, y: number, r: number, vx: number, vy: number) {
    const img = fit(this.add.image(x, y, `asteroid-${Phaser.Math.Between(1, ROCK_ART)}`), r * 2.15).setDepth(9).setRotation(Math.random() * 6.3);
    this.rocks.push({ img, x, y, vx, vy, r, hp: rockHits(r), spin: (rand(0.3, 1.3) * (Math.random() < 0.5 ? -1 : 1) * 45) / r, flash: 0, alive: true, hypno: 0 });
  }

  private updateRocks(dt: number) {
    for (const o of this.rocks) {
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.flash -= dt;
      o.img.setPosition(o.x, o.y);
      o.img.rotation += o.spin * dt;
      if (o.flash > 0) o.img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      else if (o.img.isTinted) o.img.clearTint();
      const out = o.r + 20;
      if (o.y > FIELD_H + out || (o.y > 0 && (o.vx > 0 ? o.x > FIELD_W + out : o.x < -out))) o.alive = false;
    }
    this.rocks.forEach((o) => !o.alive && o.img.destroy());
    this.rocks = this.rocks.filter((o) => o.alive);
  }

  private clearRocks() {
    this.rocks.forEach((o) => o.img.destroy());
    this.rocks = [];
    this.field = null;
  }

  private hitRock(o: Rock, dmg: number, x: number, y: number) {
    o.hp -= dmg;
    if (o.hp <= 0) return this.breakRock(o);
    o.flash = 0.05;
    this.fx.rock.explode(3, x, y);
    audio.play('sfx-rock-hit', {}, 0.05);
  }

  /** Big ones may break into two or three pieces that fly apart, still falling. `dust`: nothing is left of it. */
  private breakRock(o: Rock, dust = false) {
    if (!o.alive) return;
    o.alive = false;
    const big = o.r / T.asteroidMaxR;
    this.fx.rock.explode(Math.round(10 + 26 * big), o.x, o.y);
    if (big > 0.6) this.cameras.main.shake(110, 0.004);
    audio.play('sfx-rock-break', { rate: 1.5 - 0.7 * big }, 0.04);
    const times = this.addToCombo(o.x, o.y);
    if (this.training) this.training.bestCombo = Math.max(this.training.bestCombo, this.combo.kills);
    const points = this.addScore(rockPoints(o.r) * times);
    this.floatText(o.x, o.y - 18, `+${points}`, times > 1 ? COMBO_COLORS[times - 1] : '#e0d2c0', times > 1 ? 20 : 16);
    const n = o.r > T.asteroidMaxR * 0.7 && Math.random() < 0.6 ? 3 : 2, r = o.r * (n === 3 ? 0.5 : 0.6);
    if (dust || r < T.asteroidMinR || Math.random() > T.asteroidBreakChance) return;
    const turn = rand(-0.4, 0.4);
    for (let i = 0; i < n; i++) {
      const a = turn + (i / (n - 1) - 0.5) * 2.2; // left to right, and never back up
      const size = Math.max(T.asteroidMinR, r * rand(0.85, 1.1));
      this.addRock(o.x + Math.sin(a) * r * 0.8, o.y + Math.cos(a) * r * 0.4, size, o.vx * 0.6 + Math.sin(a) * 130, o.vy * 0.8 + Math.cos(a) * 60);
    }
  }

  // ── Infinite mode ("training" in the code) ────────────────────────────────────────────────────────────────

  /** Keeps the waves coming: the next one arrives while the last few zombies are still around. */
  private updateTraining(dt: number) {
    const t = this.training;
    if (!t) return;
    t.time += dt;
    t.score = this.score;
    if (!this.ship.alive) return;
    t.life += dt;
    t.bestLife = Math.max(t.bestLife, t.life);
    const left = this.zombies.filter((z) => z.alive && z.hypno <= 0).length;
    if (this.field && this.field.left <= 0 && !this.rocks.length) this.field = null;
    if (this.groups.length || this.field || left > T.trainNextAt) {
      t.gap = T.trainGapSeconds;
      return;
    }
    t.gap -= dt;
    if (t.gap <= 0) this.nextTrainingWave();
  }

  private nextTrainingWave() {
    const t = this.training!;
    t.wave++;
    const plan = planWave(t);
    t.progress++;
    t.gap = T.trainGapSeconds;
    this.level = plan.level;
    this.ammo = Math.max(this.ammo, T.startAmmo);
    this.onScreenMax = Math.min(T.onScreenMax, T.onScreenBase + T.onScreenPerLevel * (this.level - 1));
    this.groups = planGroups(plan.kinds, plan.fresh?.kind);
    this.squadTimer = 0;
    this.field = plan.rocks ? { left: T.asteroidSeconds, next: 1 } : null;
    if (plan.fresh) this.introduce(ZOMBIES[plan.fresh.kind].sprite, `NEW: ${plan.fresh.name}`, plan.fresh.hint);
    else this.waveTitle(plan.title);
  }

  /** A quick title at the top while the game goes on. */
  private waveTitle(title: string, color = '#8fd0ff', seconds = 1.3, size = 38, y = PHONE ? 105 : 90) {
    const t = text(this, WIDTH / 2, y, title, size, color);
    const box = this.onScreen([t], 99);
    t.setAlpha(0).setScale(1.5);
    this.tweens.add({ targets: t, alpha: 1, scale: 1, duration: 200, ease: 'Quad.out' });
    this.tweens.add({ targets: t, alpha: 0, duration: 300, delay: seconds * 1000, onComplete: () => box.destroy() });
  }

  /** "New zombie" or asteroid field card under the wave banner. In training it's at the top and see-through, because the game goes on. */
  private introduce(sprite: string, title: string, hint: string) {
    const y = this.training ? (PHONE ? 238 : 130) : HEIGHT / 2 - (PHONE ? 142 : 165); // above the wave title, clear of the ship
    const w = this.training ? (PHONE ? 820 : 540) : PHONE ? 1010 : 640;
    const items = [
      this.add.rectangle(WIDTH / 2, y, w, PHONE ? 100 : 110, 0x1b2340, this.training ? 0.55 : 0.92).setStrokeStyle(4, 0xffd84a),
      fit(this.add.image(WIDTH / 2 - w / 2 + 65, y, sprite), 80),
      text(this, WIDTH / 2 + 45, y - 20, title, 30, '#ffd84a'),
      text(this, WIDTH / 2 + 45, y + 22, hint, 20, '#dddddd'),
    ];
    const card = this.onScreen(items, 110).setAlpha(0);
    this.tweens.add({ targets: card, alpha: 1, duration: 250 });
    this.tweens.add({ targets: card, alpha: 0, duration: 400, delay: 2900, onComplete: () => card.destroy() });
  }

  /** Waves grow quickly at first, then level off, so late levels stay possible. */
  private waveCount() {
    let n = T.waveBaseCount + T.wavePerWaveCount * (this.wave - 1);
    let step = T.waveLevelStep;
    for (let l = 1; l < this.level; l++) {
      n += step;
      step = Math.max(T.waveLevelStepMin, step - T.waveLevelStepDrop);
    }
    return Math.min(T.waveMaxCount, n);
  }

  /** A wave arrives in groups. The next one comes after a while if there's room on screen, or as soon as you've nearly cleared it. */
  private updateSpawning(dt: number) {
    if (this.groups.length === 0) return;
    this.squadTimer -= dt;
    const alive = this.zombies.filter((z) => z.alive && !z.alien && z.hypno <= 0).length;
    if (alive > 3 && (this.squadTimer > 0 || alive + this.groups[0].kinds.length > this.onScreenMax)) return;
    this.arrive(this.groups.shift()!);
  }

  private arrive({ pattern, kinds }: Group) {
    audio.play('sfx-squad');
    if (pattern) {
      const f = planFormation(pattern, kinds, this.ship.alive ? this.ship : null);
      f.seats.forEach((seat, i) => {
        const at = seatAt(seat, -seat.behind);
        const z = this.addZombie(at.x, at.y, kinds[i], false);
        z.fly = { seat, end: seat.route.length * (1 - Math.random() * T.breakShare), pace: f.pace, d: -seat.behind };
        z.lane = ((i * 0.618) % 1) * 2 - 1; // neighbors get very different ones
      });
      this.squadTimer = T.squadGapSeconds;
      return;
    }
    const edge = this.pickEdge();
    const batch: [number, number][] = [];
    for (const kind of kinds) {
      const [x, y] = this.edgeSpawn(batch, edge);
      batch.push([x, y]);
      this.addZombie(x, y, kind, false);
    }
    this.squadTimer = kinds.length < 4 ? 1 : T.squadGapSeconds; // a few loners don't fill the screen
  }

  /** Mostly the top and the sides, and never an edge the ship is hugging. */
  private pickEdge(): Edge {
    const s = this.ship;
    const room: Record<Edge, number> = { top: s.y, bottom: FIELD_H - s.y, left: s.x, right: FIELD_W - s.x };
    const r = Math.random();
    const bottom = this.level > 1 ? T.bottomShare : 0;
    const edge: Edge = r < T.sideShare ? pick<Edge>(['left', 'right']) : r < T.sideShare + bottom ? 'bottom' : 'top';
    if (!s.alive || room[edge] >= T.spawnSafeRadius) return edge;
    return pick((['top', 'left', 'right'] as Edge[]).filter((e) => room[e] >= T.spawnSafeRadius)); // one side always has room
  }

  /** Flies a zombie along its route. At the end it breaks away and acts like any other. */
  private fly(z: Zombie, f: Flight, dt: number) {
    const speed = Math.min(T.flySpeedMax, T.flySpeed + T.flySpeedPerLevel * (this.level - 1)) * f.pace;
    f.d += speed * dt;
    const at = seatAt(f.seat, f.d);
    [z.x, z.y] = [at.x, at.y];
    z.lean = Math.cos(at.angle) * 0.3;
    z.inside = z.x >= z.r && z.x <= FIELD_W - z.r && z.y >= z.r && z.y <= FIELD_H - z.r;
    if (f.d < f.end) return;
    z.fly = null;
    z.lean = 0;
    z.inside = true;
    // Peel off to its own side, still fast
    const a = at.angle + z.lane * 1.1;
    z.vx = Math.cos(a);
    z.vy = Math.sin(a);
    z.glide = T.breakSeconds;
    z.rush = !this.isLoner(z); // straight on to the attack, no waiting in line
  }

  /** A spot just outside an edge: never within spawnSafeRadius of the ship, and spread out from the others. */
  private edgeSpawn(taken: [number, number][] = [], edge: Edge = this.pickEdge()): [number, number] {
    const r = SIZES.zombieR + 4;
    const s = this.ship;
    let best: [number, number] = [FIELD_W / 2, -r];
    let bestScore = -Infinity;
    for (let i = 0; i < 24; i++) {
      const side = edge === 'left' || edge === 'right';
      const x = side ? (edge === 'left' ? -r : FIELD_W + r) : rand(r, FIELD_W - r);
      const y = side ? rand(r, FIELD_H * 0.75) : edge === 'top' ? -r : FIELD_H + r;
      const shipD = s.alive ? Math.hypot(x - s.x, y - s.y) : Infinity;
      const crowd = taken.reduce((m, [tx, ty]) => Math.min(m, Math.hypot(x - tx, y - ty)), Infinity);
      // Being inside the safe radius is a hard fail; after that, prefer room from other new zombies.
      const score = (shipD >= T.spawnSafeRadius ? 1e6 : shipD * 100) + Math.min(crowd, r * 4);
      if (score > bestScore) {
        bestScore = score;
        best = [x, y];
      }
    }
    return best;
  }

  /** Only a few wave zombies come at you at once. When one dies, the closest one waiting takes its place. */
  private pickRushers() {
    const s = this.ship;
    const zs = this.zombies.filter((z) => z.alive && z.inside && !z.fly && !z.alien && z.hypno <= 0 && !this.isLoner(z));
    if (this.wave === 6 || this.frenzy > 0 || zs.length <= T.rushLimit) {
      zs.forEach((z) => (z.rush = true));
      return;
    }
    let open = T.rushLimit - zs.filter((z) => z.rush).length;
    if (open <= 0) return;
    const dist = (z: Zombie) => Math.hypot(z.x - s.x, z.y - s.y);
    for (const z of zs.filter((o) => !o.rush).sort((a, b) => dist(a) - dist(b))) {
      if (open-- <= 0) break;
      z.rush = true;
    }
  }

  private checkWaveDone() {
    // Hypnotized zombies are on your side, so nobody has to wait for them: they stay for the next wave
    const anyAlive = this.zombies.some((z) => z.alive && !z.alien && z.hypno <= 0) || this.groups.length > 0 || (!!this.field && (this.field.left > 0 || this.rocks.length > 0));
    if (this.wave < 6) {
      if (!anyAlive) {
        this.field = null;
        this.clearSpits();
        this.blasts = [];
        this.frenzy = 0;
        this.state = 'waveClear';
        this.stateTimer = 1.5;
        this.clearZombies(true);
      }
    } else if (this.bosses.length === 0 && !anyAlive && this.aliensLeft() === 0 && !this.pickups.some((p) => p.kind === 'taco')) {
      // The boss took its zombies with it (blowUpLeftovers). Aliens don't belong to it, so those are yours to clean up
      this.levelComplete();
    }
  }

  private aliensLeft() {
    return this.zombies.filter((z) => z.alive && z.alien && z.hypno <= 0).length;
  }

  /** The boss's last explosion takes all of its zombies with it. You get their points, but they don't count for the combo. */
  private blowUpLeftovers(x: number, y: number) {
    this.clearSpits();
    const gone = this.zombies.filter((z) => z.alive && !z.alien && z.hypno <= 0);
    if (!gone.length) return;
    const ring = this.add.image(x, y, 'ring').setDepth(29).setTint(0xffd84a).setScale(0.5);
    this.tweens.add({ targets: ring, scale: 22, alpha: 0, duration: 650, ease: 'Quad.out', onComplete: () => ring.destroy() });
    audio.play('sfx-explode');
    for (const z of gone) {
      this.fx.goo.explode(16, z.x, z.y);
      this.fx.fire.explode(10, z.x, z.y);
      this.floatText(z.x, z.y - 18, `+${this.addScore(ZOMBIES[z.kind].points)}`, '#ffd84a', 16);
      z.img.destroy();
      this.dropParts(z);
    }
    this.zombies = this.zombies.filter((z) => !gone.includes(z));
  }

  private levelComplete() {
    this.state = 'levelComplete';
    this.stateTimer = 2.8;
    for (const z of this.zombies) if (z.hypno <= 0) this.fx.purple.explode(14, z.x, z.y);
    this.clearZombies(true);
    this.fightEnd = this.time0;
    if (!this.bossOnly) unlockLevel(this.level + 1);
    audio.stopMusic();
    audio.play('sfx-level-complete');
    // The level music comes back after the fanfare and plays on through the math problem and the power-up cards
    if (!this.bossOnly) this.time.delayedCall(MUSIC_BACK, () => audio.playMusic('music-level'));
    // Back to normal space right after the fanfare starts
    this.time.delayedCall(900, () => {
      audio.play('sfx-warp-out');
      this.dimension.exit(this.stars);
    });
    const taco = bossKind(this.level) !== 'taco' ? '' : this.tacoWon ? `Double points all through level ${this.level + 1}!` : 'Beat it without dying to win the taco!';
    if (this.bossOnly) this.banner('BOSS BEATEN!', taco || bossName(this.level).toUpperCase(), '#8dff5a');
    else this.banner(`LEVEL ${this.level} COMPLETE!`, taco || `Level ${this.level + 1} unlocked`, '#8dff5a');
  }

  private endBossFight(won: boolean) {
    this.scene.start('BossFight', { result: { level: this.level, won, seconds: this.fightEnd - this.fightStart } });
  }

  // ── Power-up choice after a boss ────────────────────────────────────────────

  private showChoice() {
    this.state = 'choosing';
    this.choiceAt = this.time.now;
    this.touch.reset();
    const items: Phaser.GameObjects.GameObject[] = [];
    items.push(this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x000000, 0.75));
    items.push(text(this, WIDTH / 2, PHONE ? 95 : 130, 'CHOOSE YOUR POWER-UP', 46, '#ffd84a'));
    items.push(text(this, WIDTH / 2, PHONE ? 155 : 180, PHONE ? 'Tap a card' : 'Tap a card, or use the arrow keys and Enter', 22, '#aabbcc'));

    // The Cheeseburger is a rare find, so it isn't offered here. Neither is an Extra Life: beating the boss already gave one
    const cards: (Kind | 'ammo')[] = this.math ? [...KINDS, 'ammo'] : KINDS;
    const info: Record<Kind | 'ammo', [string, string, boolean]> = {
      ammo: ['AMMO', `+${T.mathAmmoBonus} shots\nYou have ${this.ammo}`, true],
      speed: ['SPEED', `Fly faster\n${this.speedStacks >= T.maxSpeedStacks ? 'MAXED OUT' : `You have ${this.speedStacks} of ${T.maxSpeedStacks}`}`, this.speedStacks < T.maxSpeedStacks],
      multishot: ['MULTI-SHOT', `${this.multiStacks + 1 === T.homingFromLevel ? 'Homing missiles!' : 'More lasers'}\n${this.multiStacks >= T.maxMultiStacks ? 'MAXED OUT' : `You have ${this.multiStacks} of ${T.maxMultiStacks}`}`, this.multiStacks < T.maxMultiStacks],
      hammer: ['HAMMER', `Smashes ${T.hammerTargets} zombies\nYou have ${this.hammers}`, true],
      hypno: ['HYPNO RING', `Zombies join you\nYou have ${this.hypnos}`, true],
    };
    this.choiceCards = [];
    let pressed = -1; // a finger that was still on FIRE doesn't pick a card when it lets go
    const step = (WIDTH * (PHONE ? 1 - 2 * CUTOUT : 0.92)) / cards.length; // from one card to the next
    cards.forEach((kind, i) => {
      const x = WIDTH / 2 + (i - (cards.length - 1) / 2) * step;
      const [name, desc, enabled] = info[kind];
      const rect = this.add.rectangle(x, PHONE ? 455 : 440, step - 26, PHONE ? 360 : 330, enabled ? 0x1b2340 : 0x1a1a1a, 0.95).setStrokeStyle(4, enabled ? 0x7fa8ff : 0x444444);
      const icon = fit(this.add.image(x, 375, `powerup-${kind}`), 120).setAlpha(enabled ? 1 : 0.35);
      const t1 = text(this, x, 475, name, 30, enabled ? '#ffffff' : '#666666');
      const t2 = text(this, x, PHONE ? 505 : 514, desc, 21, enabled ? '#c8d8ff' : '#666666', { align: 'center', wordWrap: { width: step - 46 } }).setOrigin(0.5, 0);
      items.push(rect, icon, t1, t2);
      this.choiceCards.push({ kind, rect, enabled });
      if (enabled) {
        rect.setInteractive({ useHandCursor: true })
          .on('pointerover', () => this.highlightChoice(i))
          .on('pointerdown', () => (pressed = i))
          .on('pointerup', () => { if (pressed === i) this.chooseCard(i); });
      }
    });
    this.overlay = this.onScreen(items, 200);
    this.highlightChoice(this.choiceCards.findIndex((c) => c.enabled));
  }

  private highlightChoice(i: number) {
    this.choiceIndex = i;
    this.choiceCards.forEach((c, j) => c.rect.setScale(j === i ? 1.06 : 1).setStrokeStyle(j === i ? 6 : 4, c.enabled ? (j === i ? 0xffd84a : 0x7fa8ff) : 0x444444));
  }

  private onChoiceKey(e: KeyboardEvent) {
    if (this.state !== 'choosing' || e.repeat) return;
    if (e.key === ' ' && this.time.now - this.choiceAt < 700) return; // still firing, not choosing
    const enabled = this.choiceCards.map((c, i) => (c.enabled ? i : -1)).filter((i) => i >= 0);
    const pos = enabled.indexOf(this.choiceIndex);
    if (e.key === 'ArrowLeft') this.highlightChoice(enabled[Math.max(0, pos - 1)]);
    else if (e.key === 'ArrowRight') this.highlightChoice(enabled[Math.min(enabled.length - 1, pos + 1)]);
    else if (e.key === 'Enter' || e.key === ' ') this.chooseCard(this.choiceIndex);
    else if (['1', '2', '3', '4', '5'].includes(e.key)) this.chooseCard(Number(e.key) - 1);
  }

  private chooseCard(i: number) {
    const card = this.choiceCards[i];
    if (!card || !card.enabled || this.state !== 'choosing') return;
    if (card.kind === 'ammo') {
      this.ammo += T.mathAmmoBonus;
      audio.play('sfx-powerup');
    } else this.pickPowerUp(card.kind);
    this.overlay?.destroy();
    this.overlay = null;
    this.level++;
    this.wave = 1;
    this.startWave();
  }

  /** Your choice after a boss. */
  private pickPowerUp(kind: Kind, sound = true) {
    if (this.applyPowerUp(kind, sound) && (kind === 'speed' || kind === 'multishot')) this.picked[kind]++;
  }

  /** Returns false if that power-up was already maxed. */
  private applyPowerUp(kind: Gain, sound = true): boolean {
    if (sound) audio.play(kind === 'life' && this.lives < T.maxLives ? 'sfx-extra-life' : 'sfx-powerup');
    if (kind === 'life') {
      if (this.lives >= T.maxLives) return false;
      this.lives++;
    } else if (kind === 'speed') {
      if (this.speedStacks >= T.maxSpeedStacks) return false;
      this.speedStacks++;
    } else if (kind === 'multishot') {
      if (this.multiStacks >= T.maxMultiStacks) return false;
      this.multiStacks++;
    } else if (kind === 'hammer') {
      this.hammers = Math.min(9, this.hammers + 1);
    } else {
      this.hypnos = Math.min(9, this.hypnos + 1);
    }
    return true;
  }

  // ── Ship ────────────────────────────────────────────────────────────────────

  private shipSpeed() {
    return T.shipSpeed * (1 + T.shipSpeedPerBoss * this.bossesBeaten) * (1 + T.speedBoostPerStack * this.speedStacks);
  }

  /** Share of full speed after holding a direction key this long. The first part is the same with any number of Speed power-ups. */
  private keySpeed(held: number) {
    if (!T.softKeys) return 1;
    const base = T.shipSpeed / this.shipSpeed();
    if (held < T.keyRampSeconds) return base * (T.keyStart + ((1 - T.keyStart) * held) / T.keyRampSeconds);
    return Math.min(1, base + ((1 - base) * (held - T.keyRampSeconds)) / T.keyTopSeconds);
  }

  private updateShip(dt: number) {
    const s = this.ship;
    this.flame.setVisible(s.alive && !SPRITE_URLS.ship);
    this.burnGfx.clear();
    if (!s.alive) {
      if (this.state === 'gameOver' || this.state === 'reviving') return;
      s.respawn -= dt;
      if (s.respawn <= 0) this.respawn();
      return;
    }
    if (s.immune > 0) s.immune -= dt;

    const k = this.keys;
    // When both directions are down, as happens for a moment when switching, go with the newest instead of stopping
    const since = (a: Phaser.Input.Keyboard.Key, b: Phaser.Input.Keyboard.Key) => Math.max(a.isDown ? a.timeDown : -1, b.isDown ? b.timeDown : -1);
    const kx = Math.sign(since(k.RIGHT, k.D) - since(k.LEFT, k.A));
    const ky = Math.sign(since(k.DOWN, k.S) - since(k.UP, k.W));
    const h = this.held;
    h.tx = kx && kx === h.x ? h.tx + dt : dt / 2;
    h.ty = ky && ky === h.y ? h.ty + dt : dt / 2;
    [h.x, h.y] = [kx, ky];
    const diag = kx && ky ? Math.SQRT1_2 : 1;
    let mx = kx * diag * this.keySpeed(h.tx);
    let my = ky * diag * this.keySpeed(h.ty);
    mx += this.touch.moveX;
    my += this.touch.moveY;
    const [px, py] = this.beamPull();
    const spd = this.shipSpeed() * (this.stuck > 0 ? T.gooSlow : 1) * (px || py ? T.beamGrip : 1);
    s.x = Phaser.Math.Clamp(s.x + (mx * spd + px) * dt, SIZES.shipW / 2, FIELD_W - SIZES.shipW / 2);
    s.y = Phaser.Math.Clamp(s.y + (my * spd + py) * dt, SIZES.shipH / 2, FIELD_H - SIZES.shipH / 2);

    s.bank += (Phaser.Math.Clamp(mx, -1, 1) * 0.28 - s.bank) * Math.min(1, dt * 7);
    s.img.setPosition(s.x, s.y).setScale(s.scale * (1 - Math.abs(s.bank) * 0.6), s.scale).setRotation(s.bank * 0.4);
    const thrust = 0.8 + Math.min(1, Math.hypot(mx, my)) * 0.5 + Math.sin(this.time0 * 55) * 0.15;
    this.flame.setPosition(s.x, s.y + SIZES.shipH * 0.34).setDisplaySize(14, 22 * thrust);
    s.img.setAlpha(s.immune > 0 ? (Math.sin(this.time0 * 30) > 0 ? 0.3 : 1) : 1);
    if (s.burn > 0) this.burn(dt);
    if (this.bossBeaten()) {
      // A golden shield shows that you're safe
      const beat = 0.5 + 0.5 * Math.sin(this.time0 * 6);
      this.burnGfx.fillStyle(0xffd84a, 0.1 + 0.08 * beat).fillCircle(s.x, s.y, 44);
      this.burnGfx.lineStyle(3, 0xffe58a, 0.6 + 0.35 * beat).strokeCircle(s.x, s.y, 43 + 3 * beat);
    }
  }

  private respawn() {
    const s = this.ship;
    s.alive = true;
    [s.x, s.y] = this.safestSpot();
    s.immune = T.shipRespawnImmune;
    s.burn = 0;
    this.spotlight = T.respawnFlashSeconds;
    s.img.setVisible(true).setPosition(s.x, s.y);
    this.bossLasers.forEach((l) => l.img.destroy());
    this.bossLasers = [];
    this.clearLobs(true);
    this.clearSpits();
  }

  /** Respawn point: away from where the ship died, and as far as possible from every zombie and the boss. */
  private safestSpot(): [number, number] {
    let best: [number, number] = [FIELD_W / 2, FIELD_H * 0.6];
    let bestD = -1;
    for (let gx = 1; gx <= 5; gx++) {
      for (let gy = 1; gy <= 3; gy++) {
        const x = (FIELD_W * gx) / 6, y = (FIELD_H * gy) / 4;
        if (Math.hypot(x - this.deathSpot[0], y - this.deathSpot[1]) < (PHONE ? 200 : 250)) continue;
        let d = Infinity;
        for (const z of this.zombies) if (z.alive && z.hypno <= 0) d = Math.min(d, Math.hypot(z.x - x, z.y - y));
        for (const b of this.bosses) d = Math.min(d, this.bossDist(b, x, y));
        for (const o of this.rocks) for (const t of [0, 0.5, 1]) d = Math.min(d, Math.hypot(o.x + o.vx * t - x, o.y + o.vy * t - y) - o.r);
        if (d > bestD) {
          bestD = d;
          best = [x, y];
        }
      }
    }
    return best;
  }

  /** You can keep firing between waves too. Those shots are free, so nobody loses ammo by holding the button. */
  private tryFire() {
    if (!this.ship.alive) return;
    const free = this.state !== 'playing';
    if (!this.keys.SPACE.isDown && !this.touch.firing) return;
    if (this.time0 - this.lastFire < T.fireRate) return;
    this.lastFire = this.time0;
    if (!free && this.ammo <= 0) {
      audio.play('sfx-empty', {}, 0.25);
      return;
    }
    if (!free) this.ammo--;
    audio.play('sfx-laser', {}, 0.03);
    const { x, y } = this.ship;
    const tipY = y - SIZES.shipH / 2;
    this.fx.spark.explode(2, x, tipY);
    const first = this.lasers.length;
    this.addLaser(x - SIZES.laserGap, tipY, 0);
    this.addLaser(x + SIZES.laserGap, tipY, 0);
    // Each multi-shot level adds a wider pair of lasers; level 5 is a backward shot
    const lv = this.multiStacks;
    const pairs = lv >= 5 ? lv - 1 : lv;
    for (let i = 1; i <= pairs; i++) {
      this.addLaser(x, tipY + 6, i * 10);
      this.addLaser(x, tipY + 6, i * -10);
    }
    if (lv >= 5) this.addLaser(x, y + SIZES.shipH / 2, 180);
    if (this.training && !free) {
      const shots = this.lasers.slice(first), volley = { left: shots.length, hit: false };
      shots.forEach((l) => (l.volley = volley));
    }
    if (lv >= T.homingFromLevel && this.time0 - this.lastMissile >= T.homingSeconds) {
      this.lastMissile = this.time0;
      if (lv > T.homingFromLevel) {
        this.addMissile(-1);
        this.addMissile(1);
      } else this.addMissile(Math.random() < 0.5 ? -1 : 1);
    }
  }

  /** Pops out of one side of the ship, then curves toward the closest enemy, even behind you. */
  private addMissile(side: 1 | -1) {
    if (!this.closestEnemy(this.ship.x, this.ship.y)) return;
    const a = side * 1.2;
    const x = this.ship.x + side * 16, y = this.ship.y;
    const img = fit(this.add.image(x, y, 'missile'), 14, 26).setDepth(15).setRotation(a);
    this.lasers.push({ img, x, y, vx: Math.sin(a) * T.homingSpeed, vy: -Math.cos(a) * T.homingSpeed, dead: false, bounces: 0, seek: { age: 0, target: null } });
    audio.play('sfx-missile', {}, 0.05);
  }

  /** Skips enemies another missile is already chasing, unless there's nobody else. */
  private closestEnemy(x: number, y: number): Zombie | Boss | Rock | null {
    const taken = new Set(this.lasers.map((l) => (l.dead ? null : l.seek?.target)));
    let best: Zombie | Boss | Rock | null = null;
    let bestD = Infinity;
    const consider = (o: Zombie | Boss | Rock, d: number) => {
      if (taken.has(o)) d += 5000;
      if (d < bestD) [best, bestD] = [o, d];
    };
    for (const z of this.zombies) if (z.alive && z.inside && z.hypno <= 0) consider(z, Math.hypot(z.x - x, z.y - y) - z.r);
    for (const o of this.rocks) if (o.alive && o.y > 0) consider(o, Math.hypot(o.x - x, o.y - y) - o.r);
    for (const b of this.bosses) if (!b.dying && !b.entering && !this.protectedNow(b)) consider(b, this.bossDist(b, x, y));
    return best;
  }

  private steerMissile(l: Shot, dt: number) {
    const k = l.seek!;
    k.age += dt;
    const t = k.target;
    const gone = !t || ('maxHp' in t ? t.dying > 0 || !this.bosses.includes(t) : !t.alive || t.hypno > 0);
    if (gone) {
      k.target = null;
      k.target = this.closestEnemy(l.x, l.y);
    }
    if (k.age > 3) l.dead = true;
    if (k.target) {
      const now = Math.atan2(l.vy, l.vx);
      const want = Math.atan2(k.target.y - l.y, k.target.x - l.x);
      const turn = T.homingTurn * (1 + k.age * 1.5) * dt;
      const a = now + Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(want - now), -turn, turn);
      l.vx = Math.cos(a) * T.homingSpeed;
      l.vy = Math.sin(a) * T.homingSpeed;
      l.img.setRotation(a + Math.PI / 2);
    }
    if (Math.random() < dt * 40) this.fx.spark.explode(1, l.x, l.y);
  }

  private addLaser(x: number, y: number, angleDeg: number) {
    const a = Phaser.Math.DegToRad(angleDeg);
    const img = fit(this.add.image(x, y, 'laser'), 10, 24).setDepth(15).setRotation(a);
    this.lasers.push({ img, x, y, vx: Math.sin(a) * T.laserSpeed, vy: -Math.cos(a) * T.laserSpeed, dead: false, bounces: 0 });
  }

  /** From the moment the boss is beaten until the next level, nothing can hurt the ship anymore. */
  private bossBeaten() {
    return this.wave === 6 && (this.state === 'levelComplete' || (this.state === 'playing' && this.bosses.every((b) => b.dying > 0)));
  }

  private canDie() {
    return !this.bossBeaten() && this.ship.alive && this.ship.immune <= 0 && !T.invincible && this.state !== 'gameOver' && this.state !== 'reviving';
  }

  /** "by" is what did it, for the training stats (there, only Spitters shoot). */
  private killShip(by?: ZKind, cost = 1) {
    const s = this.ship;
    if (!this.canDie()) return;
    if (s.burn > 0) cost = T.burnLives;
    s.burn = 0;
    this.burnGfx.clear();
    if (this.wave === 6) this.bossDeaths++;
    s.alive = false;
    s.respawn = this.training ? T.trainRespawnSeconds : 1.5;
    s.img.setVisible(false);
    this.fx.fire.explode(50, s.x, s.y);
    this.fx.spark.explode(30, s.x, s.y);
    this.cameras.main.shake(350, 0.012);
    audio.play('sfx-player-die');
    this.endCombo();
    this.touch.reset();
    if (this.training) {
      // You keep your power-ups, and it gets a bit easier
      const t = this.training;
      t.deaths++;
      t.life = 0;
      if (by) t.gotYou[by] = (t.gotYou[by] ?? 0) + 1;
      t.progress = Math.max(0, t.progress - T.trainWavesPerStep);
      this.deathSpot = [s.x, s.y];
      return;
    }
    if (!T.unlimitedLives) this.lives = Math.max(0, this.lives - cost);
    if (cost > 1) this.floatText(s.x, s.y - 64, `${cost} LIVES LOST!`, '#ff5a3a', 36);
    this.deathSpot = [s.x, s.y];
    if (T.losePowerUpsOnDeath && !this.math) { // in math mode you keep them
      const had: Record<Kind, number> = { speed: this.speedStacks, multishot: this.multiStacks, hammer: this.hammers, hypno: this.hypnos };
      const all = KINDS.flatMap((k) => Array<PickupKind>(had[k]).fill(k));
      if (all.length && (this.lives > 0 || this.canRevive())) {
        this.floatText(s.x, s.y - 30, T.spillPowerUps ? 'POWER-UPS DROPPED!' : 'POWER-UPS LOST!', '#ff8866', 26);
        if (T.spillPowerUps) this.spill(all, s.x, s.y, T.spillSeconds);
      }
      this.speedStacks = this.multiStacks = this.hammers = this.hypnos = 0;
    }
    if (this.lives > 0) return;
    if (this.canRevive()) {
      this.reviveTo = this.state;
      this.state = 'reviving';
      this.stateTimer = 1.4;
    } else this.endRun('');
  }

  // ── Zombies ─────────────────────────────────────────────────────────────────

  private addZombie(x: number, y: number, kind: ZKind, barf: boolean, vx = 0, vy = 0) {
    const type = ZOMBIES[kind];
    const alien = kind === 'alien';
    const img = fit(this.add.image(x, y, type.sprite), type.r * 2.2).setDepth(10);
    // Only plain zombies weave and spiral; the special types have moves of their own
    const tricky = (kind === 'regular' || (kind === 'armored' && this.wave === 6)) && // armored ones march straight at you, except in boss fights
      Math.random() < (barf ? T.barfTrickyChance : this.trickyChance());
    const style: Partial<Record<ZKind, Move>> = { lettuce: 'weave', tomato: 'weave', cheese: 'spiral', dodger: 'zigzag', splitter: 'weave', mini: 'weave' };
    const boss = this.wave === 6;
    const tougher = boss || isIngredient(kind) || alien || kind === 'runner' ? 1 : 1 + (Math.max(0, this.level - T.hitsFromLevel) * T.hitsLevelPct) / 100;
    const hits = Math.round(hitsFor(kind, boss) * tougher);
    const z: Zombie = {
      img, x, y, vx, vy, kind, barf, r: type.r, hp: hits, hits,
      mode: '', timer: 0, cool: rand(0.5, 1.5), side: 0, face: Math.PI / 2, door: T.shieldDoorHits, loot: [],
      prop: kind === 'shield' ? fit(this.add.image(x, y, 'shield-door'), type.r * 2.5).setDepth(10.6) : null,
      alive: true, respawn: 0, launch: barf ? 0.55 : 0, seed: Math.random(), flash: 0,
      alien, move: style[kind] ?? (alien ? 'weave' : tricky ? pick<Move>(boss ? ['weave', 'spiral'] : ['weave', 'spiral', 'flank']) : 'straight'),
      spin: Math.random() < 0.5 ? 1 : -1, turn: rand(2, 5),
      inside: barf || alien, hypno: 0, eyes: [], rush: barf || alien, fly: null, lean: 0, glide: 0, lane: rand(-1, 1),
    };
    this.zombies.push(z);
    return z;
  }

  /** Everything attached to a zombie: spiral eyes, door, loot. */
  private dropParts(z: Zombie) {
    z.eyes.forEach((e) => e.destroy());
    z.eyes = [];
    z.prop?.destroy();
    z.prop = null;
    z.loot.forEach((l) => l.img.destroy());
    z.loot = [];
  }

  /** These keep to themselves, so they don't take up one of the attack spots. */
  private isLoner(z: Zombie) {
    return z.kind === 'tomato' || z.kind === 'thief' || z.kind === 'spitter' || z.kind === 'screamer';
  }

  /**
   * Moves of the special types. Returns true if it moved the zombie this frame;
   * otherwise it waits or attacks like any other zombie.
   */
  private moveSpecial(z: Zombie, dt: number): boolean {
    const s = this.ship;
    const dx = s.x - z.x, dy = s.y - z.y;
    const dist = Math.hypot(dx, dy) || 1;
    const mult = this.zombieSpeedMult();
    const go = (ux: number, uy: number, speed: number) => {
      z.x += ux * speed * dt;
      z.y += uy * speed * dt;
      return true;
    };
    const [hx, hy] = this.ownPath(z, dx / dist, dy / dist, dist);
    z.cool -= dt;
    z.timer -= dt;

    switch (z.kind) {
      case 'runner': {
        // Too fast to turn sharply: if it misses you, it races past, swings around and comes back
        if (!z.rush || !s.alive) return false;
        const goal = Math.atan2(hy, hx), now = z.vx || z.vy ? Math.atan2(z.vy, z.vx) : goal;
        const turn = T.runnerTurn * (dist < 170 ? 0.25 : 1) * dt;
        const a = now + Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(goal - now), -turn, turn);
        z.vx = Math.cos(a);
        z.vy = Math.sin(a);
        return go(z.vx, z.vy, T.runnerSpeed * mult);
      }
      case 'mini': {
        if (!z.rush || !s.alive) return false;
        const [ux, uy] = this.steer(z, hx, hy, dist, dt);
        return go(ux, uy, T.miniSpeed * mult);
      }
      case 'robot': // stomp... stomp... stomp
        return z.rush && s.alive && go(hx, hy, T.robotSpeed * mult * (Math.sin(this.time0 * 7 + z.seed * 9) > 0 ? 1.8 : 0.2));
      case 'exploder': // sneaks up, then runs at you
        return z.rush && s.alive && go(hx, hy, (dist < T.exploderRange ? T.exploderSprint : T.exploderCreep) * mult);

      case 'dodger':
      case 'lettuce': {
        if (z.timer > 0) return go(z.vx, z.vy, T.dodgeSpeed);
        if (z.cool > 0) return false;
        for (const l of this.lasers) {
          // Will this laser pass close by in the next moment?
          const v2 = l.vx * l.vx + l.vy * l.vy;
          const rx = z.x - l.x, ry = z.y - l.y;
          const t = (rx * l.vx + ry * l.vy) / v2;
          const side = (l.vx * ry - l.vy * rx) / Math.sqrt(v2);
          if (t < 0 || t > 0.28 || Math.abs(side) > z.r + 14) continue;
          const dir = (side >= 0 ? 1 : -1) / Math.sqrt(v2);
          z.vx = -l.vy * dir;
          z.vy = l.vx * dir;
          z.timer = 0.17;
          z.cool = T.dodgeCooldown;
          audio.play('sfx-dodge', {}, 0.08);
          return go(z.vx, z.vy, T.dodgeSpeed);
        }
        return false;
      }

      case 'lunger':
      case 'sauce':
        if (z.mode === '') {
          if (!z.rush || !s.alive || dist > T.lungeRange) return false;
          if (z.kind === 'lunger' && z.cool > 0) return this.keepAway(z, T.lungeRange * 0.8, dt, T.lungerCircle); // circles you first, so you don't know from where
          z.mode = 'shake';
          z.timer = T.lungeShake;
        } else if (z.mode === 'shake' && z.timer <= 0) {
          z.mode = 'dash';
          z.timer = 0.6;
          z.vx = dx / dist;
          z.vy = dy / dist;
          audio.play('sfx-lunge', {}, 0.05);
        } else if (z.mode === 'dash') {
          if (z.timer > 0) return go(z.vx, z.vy, T.lungeSpeed);
          z.mode = 'rest';
          z.timer = T.lungeRest;
        } else if (z.mode === 'rest' && z.timer <= 0) {
          z.mode = '';
          z.cool = rand(0.6, 1.8);
        }
        return true;

      // The Taco's ingredients. Lettuce dodges and hot sauce lunges, like the zombies above
      case 'cheese':
        return s.alive && go(dx / dist, dy / dist, T.cheeseCreepSpeed * mult);

      case 'tomato':
        if (!s.alive) return true;
        if (z.mode === 'windup') {
          if (z.timer > 0) return true;
          z.mode = '';
          z.cool = T.tomatoSpitSeconds * rand(0.85, 1.15);
          for (const a of [-0.22, 0, 0.22]) this.throwFood('seed', z.x, z.y, Math.atan2(dy, dx) + a, 250, 8, { spin: 0 });
          audio.play('sfx-spit', {}, 0.05);
        } else if (z.cool <= 0 && this.state === 'playing') {
          z.mode = 'windup';
          z.timer = 0.5;
        }
        return this.keepAway(z, 360, dt);

      case 'meatball':
        if (z.mode === '') {
          if (z.cool > 0 || !s.alive) return false;
          z.mode = 'shake';
          z.timer = 0.7;
        } else if (z.mode === 'shake' && z.timer <= 0) {
          z.mode = 'dash';
          z.timer = T.meatballRollSeconds;
          z.vx = dx / dist;
          z.vy = dy / dist;
          audio.play('sfx-pede-charge', { volume: 0.6 }, 0.05);
        } else if (z.mode === 'dash') {
          // A bowling ball: rolls straight and bounces off the edges
          if (z.x <= z.r + 2) z.vx = Math.abs(z.vx);
          if (z.x >= FIELD_W - z.r - 2) z.vx = -Math.abs(z.vx);
          if (z.y <= z.r + 2) z.vy = Math.abs(z.vy);
          if (z.y >= FIELD_H - z.r - 2) z.vy = -Math.abs(z.vy);
          if (z.timer > 0) return go(z.vx, z.vy, T.meatballRollSpeed);
          z.mode = '';
          z.cool = rand(1, 2);
          z.vx = z.vy = 0;
        }
        return true;

      case 'spitter':
        if (!s.alive) return true;
        if (z.cool <= 0 && this.state === 'playing') {
          z.cool = T.spitSeconds * rand(0.85, 1.15);
          this.spit(z.x, z.y);
        }
        return this.keepAway(z, 430, dt);

      case 'screamer':
        if (!s.alive) return true;
        if (z.mode === 'windup') {
          if (z.timer <= 0) this.scream(z);
          return true;
        }
        if (z.cool <= 0 && this.state === 'playing') {
          z.mode = 'windup';
          z.timer = 0.8;
        }
        return this.keepAway(z, 380, dt);

      case 'shield': {
        const turn = Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - z.face);
        z.face += Phaser.Math.Clamp(turn, -T.shieldTurn * dt, T.shieldTurn * dt);
        return z.rush && s.alive && go(hx, hy, T.shieldSpeed * mult);
      }

      case 'thief':
        return this.moveThief(z, dt);
      default:
        return false;
    }
  }

  /** Stay about this far from the ship, drifting from side to side. */
  private keepAway(z: Zombie, want: number, dt: number, speed = T.waitSpeed) {
    const s = this.ship;
    const dx = s.x - z.x, dy = s.y - z.y;
    const dist = Math.hypot(dx, dy) || 1;
    z.turn -= dt;
    if (z.turn <= 0) {
      z.turn = rand(1.5, 3.5);
      z.spin = z.spin === 1 ? -1 : 1;
    }
    const near = Phaser.Math.Clamp((dist - want) / 60, -1, 1);
    const v = speed * dt;
    z.x += ((dx * near - dy * z.spin * 0.6) / dist) * v;
    z.y += ((dy * near + dx * z.spin * 0.6) / dist) * v;
    // Lasers go up, so don't let these hide below the ship
    if (this.isLoner(z) && z.y > s.y - 120) z.y -= v * 1.5;
    return true;
  }

  /** Runs for the nearest power-up, then for the exit. If there's nothing to steal, it makes something show up. */
  private moveThief(z: Zombie, dt: number) {
    let goal: Pickup | null = null;
    let best = z.loot.length ? T.thiefReach : Infinity;
    if (z.loot.length < T.thiefMaxLoot) {
      for (const p of this.pickups) {
        const d = Math.hypot(p.x - z.x, p.y - z.y);
        if (!p.dead && d < best) [goal, best] = [p, d];
      }
    }
    if (z.loot.length && !goal) {
      // Hands full, or nothing else nearby: run for it
      z.y += (z.y < FIELD_H / 2 ? -1 : 1) * T.thiefSpeed * dt;
      if (z.y < -z.r || z.y > FIELD_H + z.r) {
        this.floatText(z.x, z.y < 0 ? 40 : FIELD_H - 40, z.loot.length > 1 ? `${z.loot.length} STOLEN!` : 'STOLEN!', '#ff8866', 26);
        z.alive = false;
        this.dropParts(z);
        z.img.destroy();
        this.zombies = this.zombies.filter((o) => o !== z);
      }
      return true;
    }
    if (!goal) {
      if (z.mode === '' && this.state === 'playing') {
        z.mode = 'rest'; // only once per thief
        const bait = this.nextPowerUp(1) ?? (!this.isMaxed('speed') ? 'speed' : this.hammers < 3 ? 'hammer' : null);
        if (bait) this.addPickup(bait, rand(200, FIELD_W - 200), rand(250, FIELD_H - 250), 0, 0, true);
      }
      return this.keepAway(z, 330, dt);
    }
    if (best < z.r + SIZES.pickupR) {
      goal.dead = true;
      z.loot.push({ kind: goal.kind, img: fit(this.add.image(z.x, z.y, `powerup-${goal.kind}`), 28).setDepth(10.6) });
      audio.play('sfx-steal');
      return true;
    }
    z.x += ((goal.x - z.x) / best) * T.thiefSpeed * dt;
    z.y += ((goal.y - z.y) / best) * T.thiefSpeed * dt;
    return true;
  }

  private spit(x: number, y: number, speed = T.spitSpeed, a = Math.atan2(this.ship.y - y, this.ship.x - x)) {
    const img = fit(this.add.image(x, y, 'goo-blob'), 26).setDepth(16);
    this.spits.push({ img, x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, dead: false, bounces: 0 });
    audio.play('sfx-spit', {}, 0.05);
  }

  private clearSpits() {
    this.spits.forEach((l) => l.img.destroy());
    this.spits = [];
  }

  private scream(z: Zombie) {
    z.mode = '';
    z.cool = T.screamSeconds;
    this.frenzy = T.frenzySeconds;
    this.floatText(z.x, z.y - 44, 'ATTACK!', '#ff7766', 30);
    audio.play('sfx-scream');
    for (let i = 0; i < 3; i++) {
      const ring = this.add.image(z.x, z.y, 'ring').setDepth(9).setTint(0x8fd0ff).setScale(0.5);
      this.tweens.add({ targets: ring, scale: 9, alpha: 0, duration: 900, delay: i * 160, onComplete: () => ring.destroy() });
    }
  }

  /** True if a laser hit the shield zombie's door instead of the zombie. */
  private blocked(z: Zombie, l: Shot) {
    if (z.kind !== 'shield' || z.door <= 0) return false;
    const from = Math.atan2(l.y - z.y, l.x - z.x);
    return Math.abs(Phaser.Math.Angle.Wrap(from - z.face)) < Phaser.Math.DegToRad(T.shieldArc);
  }

  private updateBlasts(dt: number) {
    if (this.frenzy > 0) {
      this.frenzy -= dt;
      if (this.frenzy <= 0) this.zombies.forEach((z) => (z.rush = z.barf || z.alien)); // back to taking turns
    }
    for (const b of [...this.blasts]) {
      b.t -= dt;
      if (b.t > 0) continue;
      this.blasts = this.blasts.filter((o) => o !== b);
      this.fx.fire.explode(45, b.x, b.y);
      this.cameras.main.shake(160, 0.007);
      audio.play('sfx-explode', {}, 0.05);
      const ring = this.add.image(b.x, b.y, 'ring').setDepth(24).setTint(0xffb02e).setScale(0.4);
      this.tweens.add({ targets: ring, scale: T.blastRadius / 30, alpha: 0, duration: 320, onComplete: () => ring.destroy() });
      for (const z of [...this.zombies]) {
        if (z.alive && z.hypno <= 0 && Math.hypot(z.x - b.x, z.y - b.y) < T.blastRadius + z.r * 0.5) this.hitZombie(z, T.blastHits, z.x, z.y);
      }
      const s = this.ship;
      if (!b.friendly && Math.hypot(s.x - b.x, s.y - b.y) < T.blastRadius * 0.85) this.killShip('exploder');
    }
  }

  private zombieSpeedMult() {
    return this.basePace() * (this.frenzy > 0 ? T.frenzySpeed : 1);
  }

  private basePace() {
    if (this.training) {
      // Slow at first, then as fast as in a real run
      const start = Math.min(1, T.trainStartSpeed + ((1 - T.trainStartSpeed) / 2) * (trainingStep(this.training) - 1));
      return start * (1 + Math.min(T.zombieSpeedBonusMax, T.zombieSpeedPerBoss * (this.level - 1)));
    }
    const start = this.level === 1 && this.wave < 6 ? T.firstLevelPace : 1;
    return start * (1 + Math.min(T.zombieSpeedBonusMax, T.zombieSpeedPerBoss * this.bossesBeaten));
  }

  /** Later levels get trickier zombies rather than endlessly faster ones. */
  private trickyChance() {
    return Phaser.Math.Clamp((this.level - T.trickyStartLevel + 1) * T.trickyChancePerLevel, 0, T.trickyChanceMax);
  }

  /** Turns the direction to the ship a bit, so everyone comes along a path of their own. Close to the ship it's straight. */
  private ownPath(z: Zombie, ux: number, uy: number, dist: number): [number, number] {
    if (this.wave === 6 || z.alien) return [ux, uy];
    const s = this.ship, dx = s.x - z.x, dy = s.y - z.y, far = Phaser.Math.Clamp((dist - 90) / 250, 0, 1);
    // They hunt you wherever you are, but from the sides and above: you can't shoot down.
    // From beside you they curve in from a bit higher. From below they first go around to your side.
    const below = Phaser.Math.Clamp((-dy - 25) / 70, 0, 1) * Phaser.Math.Clamp((dist - 70) / 50, 0, 1);
    const side = this.roomBeside(Math.abs(dx) > 25 ? -Math.sign(dx) : z.spin);
    const gx = dx + side * (130 + z.lane * 60) * below; // not all to the same spot
    // Level with you or lower they aim higher still, or they'd trail beside you where you can't hit them.
    const low = Phaser.Math.Clamp((40 - dy) / 40, 0, 1) * Phaser.Math.Clamp((dist - 70) / 50, 0, 1);
    const gy = dy - Math.min(T.comeFromAbove, Math.max(0, Math.abs(dx) - 35) * 0.9) - 60 * low;
    const len = Math.hypot(gx, gy) || 1;
    const a = far * (z.lane * Phaser.Math.DegToRad(T.laneAngle) + Math.sin(this.time0 * 1.4 + z.seed * 30) * 0.2);
    const c = Math.cos(a), n = Math.sin(a);
    let x = (gx * c - gy * n) / len, y = (gx * n + gy * c) / len;
    if (y > 0 && z.y > s.y - 15 - far * z.seed * 90 && dist > 70) [x, y] = [Math.sign(x) || 1, 0]; // no diving below you, and no slowing down either
    return [x, y];
  }

  /** The side to go around: the one asked for, unless the ship is too close to that edge. */
  private roomBeside(side: number) {
    const x = this.ship.x + side * 150;
    return x < 30 || x > FIELD_W - 30 ? -side : side;
  }

  /** Attackers spread out sideways instead of clumping. */
  private keepRoom(z: Zombie, dt: number) {
    const s = this.ship;
    const dx = s.x - z.x, dy = s.y - z.y, dist = Math.hypot(dx, dy) || 1;
    if (this.wave < 6 && !z.alien) {
      let px = 0, py = 0;
      for (const o of this.zombies) {
        if (o === z || !o.alive || o.fly || o.hypno > 0) continue;
        const ox = z.x - o.x, oy = z.y - o.y, d = Math.hypot(ox, oy);
        if (d < 0.1 || d > T.spreadDistance) continue;
        px += (ox / d) * (1 - d / T.spreadDistance);
        py += (oy / d) * (1 - d / T.spreadDistance);
      }
      // Never let the others push it away from the ship, unless it's far off or stuck in a crowd below
      const hunting = s.alive ? Phaser.Math.Clamp((420 - dist) / 150, 0, 1) * (dy < -40 ? 0 : 1) : 0;
      const back = Math.min(0, (px * dx + py * dy) / dist) * hunting;
      px -= (back * dx) / dist;
      py -= (back * dy) / dist;
      if (py > 0 && z.y > s.y - 15 && dy > -40) py = 0;
      if (dy < -25) py = Math.max(0, py); // below you it climbs at its own speed: a shove upward looks unnatural
      const len = Math.max(1, Math.hypot(px, py));
      z.x += (px / len) * T.spreadPush * dt;
      z.y += (py / len) * T.spreadPush * dt;
    }
  }

  /** Direction to travel, given the unit vector toward the ship. Patterns straighten out for the final lunge. */
  private steer(z: Zombie, ux: number, uy: number, dist: number, dt: number): [number, number] {
    if (z.move === 'straight' || dist < 70) return [ux, uy];
    if (z.move === 'zigzag') {
      const side = Math.sin((this.time0 * Math.PI) / T.zigzagSeconds + z.seed * 20) > 0 ? 0.77 : -0.77;
      return [ux * 0.64 - uy * side, uy * 0.64 + ux * side];
    }
    if (z.move === 'flank') {
      // Swings around to a spot beside you, and attacks from there
      const s = this.ship, at = Math.atan2(z.y - s.y, z.x - s.x);
      if (!z.side) z.side = at + z.spin * rand(1.4, 2.4);
      const gx = Phaser.Math.Clamp(s.x + Math.cos(z.side) * 240, z.r, FIELD_W - z.r) - z.x;
      const gy = Phaser.Math.Clamp(s.y + Math.sin(z.side) * 240, z.r, Math.min(FIELD_H - z.r, s.y)) - z.y;
      const left = Phaser.Math.Angle.Wrap(z.side - at), d = Math.hypot(gx, gy) || 1;
      if (Math.abs(left) < 0.3 || d < 40) {
        z.move = 'straight';
        return [ux, uy];
      }
      // Too close to cut across: go around
      const out = Phaser.Math.Clamp((230 - dist) / 60, 0, 1), way = Math.sign(left);
      const x = gx / d - ux * out + uy * way * out, y = gy / d - uy * out - ux * way * out, len = Math.hypot(x, y) || 1;
      return [x / len, y / len];
    }
    z.turn -= dt;
    if (z.turn <= 0) {
      z.turn = rand(2, 5);
      z.spin = z.spin === 1 ? -1 : 1;
    }
    const near = Phaser.Math.Clamp((dist - 70) / 150, 0.25, 1);
    const side = near * (z.move === 'weave'
      ? Math.sin(this.time0 * 3.2 + z.seed * 20) * T.weaveAmount
      : z.spin / T.spiralTightness);
    const dx = ux - uy * side, dy = uy + ux * side;
    const len = Math.hypot(dx, dy);
    return [dx / len, dy / len];
  }

  private updateZombies(dt: number) {
    const s = this.ship;
    this.pickRushers();
    for (const z of this.zombies) {
      const r = z.r;
      if (!z.alive) {
        if (z.respawn > 0 && this.state === 'playing') {
          z.respawn -= dt;
          if (z.respawn <= 0) {
            [z.x, z.y] = this.edgeSpawn();
            z.hp = z.hits;
            z.mode = '';
            z.door = T.shieldDoorHits;
            if (z.kind === 'shield') z.prop = fit(this.add.image(z.x, z.y, 'shield-door'), r * 2.5).setDepth(10.6);
            z.alive = true;
            z.inside = false;
            z.fly = null;
            z.glide = 0;
            z.rush = false;
            z.img.setVisible(true).clearTint();
          }
        }
        continue;
      }

      if (z.fly) this.fly(z, z.fly, dt);
      else if (!z.inside) {
        // Slide straight in from the edge; after that it stays on screen, same as the ship
        if (z.x < r || z.x > FIELD_W - r) z.x += (z.x < r ? 1 : -1) * T.zombieEnterSpeed * dt;
        else z.y += (z.y < FIELD_H / 2 ? 1 : -1) * T.zombieEnterSpeed * dt;
        z.inside = z.x >= r && z.x <= FIELD_W - r && z.y >= r && z.y <= FIELD_H - r;
      } else if (z.launch > 0) {
        // Flying out of the boss's mouth (or an island hole), curving as it goes
        z.launch -= dt;
        if (z.move !== 'straight') {
          const c = Math.cos(z.spin * 4 * dt), n = Math.sin(z.spin * 4 * dt);
          [z.vx, z.vy] = [z.vx * c - z.vy * n, z.vx * n + z.vy * c];
        }
        z.x += z.vx * dt;
        z.y += z.vy * dt;
        z.vx *= 1 - 3 * dt;
        z.vy *= 1 - 3 * dt;
      } else if (z.glide > 0) {
        z.glide -= dt;
        if (s.alive) { // already turning toward you
          const now = Math.atan2(z.vy, z.vx), turn = 2.6 * dt;
          const a = now + Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(Math.atan2(s.y - z.y, s.x - z.x) - now), -turn, turn);
          [z.vx, z.vy] = [Math.cos(a), Math.sin(a)];
        }
        const speed = T.chaseSpeed + (T.flySpeed * 0.7 - T.chaseSpeed) * Math.max(0, z.glide / T.breakSeconds);
        z.x += z.vx * speed * dt;
        z.y += z.vy * speed * dt;
      } else if (z.hypno > 0) {
        if (this.huntZombies(z, dt)) continue; // crashed and exploded
      } else if (this.moveSpecial(z, dt)) {
        if (!z.alive) continue; // a thief got away
      } else if (!z.rush && s.alive) {
        // Waiting its turn: keep its distance and sway from side to side
        this.keepAway(z, T.waitDistance * (0.9 + z.seed * 0.4), dt);
      } else if (this.state !== 'levelComplete' && s.alive) {
        const tx = s.x, ty = s.y;
        const dist = Math.hypot(tx - z.x, ty - z.y);
        let spd: number;
        if (dist < T.zombieAggroDist) {
          spd = T.zombieAggroSpeed * (0.6 + 0.4 * (1 - dist / T.zombieAggroDist));
        } else {
          const t = Math.max(0, 1 - dist / (T.zombieAggroDist * 4));
          spd = T.zombieSpeed + (T.zombieAggroSpeed - T.zombieSpeed) * 0.4 * t;
        }
        if (this.wave < 6) spd = Math.max(spd * T.rushSpeed, T.chaseSpeed);
        spd *= this.zombieSpeedMult();
        if (z.kind === 'armored' && this.wave < 6) spd *= T.armoredPace;
        if (z.alien) spd = T.alienSpeed;
        else if (z.move !== 'straight') spd *= z.move === 'flank' ? T.flankSpeed : z.move === 'weave' ? 1.15 : 1.3; // their path is longer
        if (dist > 0.5) {
          const [ux, uy] = this.ownPath(z, (tx - z.x) / dist, (ty - z.y) / dist, dist);
          const [dx, dy] = this.steer(z, ux, uy, dist, dt);
          z.x += dx * spd * dt;
          z.y += dy * spd * dt;
        }
      }

      // Push apart so zombies don't merge into one blob
      for (const o of this.zombies) {
        if (o === z || !o.alive || z.fly) continue; // a formation holds its shape
        const dx = z.x - o.x, dy = z.y - o.y;
        const d2 = dx * dx + dy * dy;
        const min = (r + o.r) * 0.85;
        if (d2 > 0.01 && d2 < min * min) {
          const d = Math.sqrt(d2);
          const push = ((min - d) / min) * 120 * dt;
          z.x += (dx / d) * push;
          z.y += (dy / d) * push;
        }
      }
      if (z.inside && !z.fly && z.launch <= 0 && z.hypno <= 0 && z.mode !== 'dash') this.keepRoom(z, dt);

      // Stay in the arena; circling zombies turn around at the edges
      const buf = z.inside && !z.loot.length ? -r : r + 10; // only a thief with loot may leave
      const cx = z.fly || !z.inside ? z.x : Phaser.Math.Clamp(z.x, r, FIELD_W - r), cy = z.fly ? z.y : Phaser.Math.Clamp(z.y, -buf, FIELD_H + buf);
      if ((cx !== z.x || cy !== z.y) && z.turn < 4) {
        z.spin = z.spin === 1 ? -1 : 1;
        z.turn = 5;
      }
      z.x = cx;
      z.y = cy;

      // Two-frame chomp
      const key = ZOMBIES[z.kind].sprite;
      const frame = Math.sin(this.time0 * 7 + z.seed * 20) > 0.2 ? altFrame(key) : key;
      if (z.img.texture.key !== frame) z.img.setTexture(frame);

      const shaking = z.mode === 'shake' || z.mode === 'windup' ? 4 : 0;
      const tilt = z.kind === 'runner' && !z.fly ? 0.3 * Math.sign(s.x - z.x) : z.mode === 'rest' && (z.kind === 'lunger' || z.kind === 'sauce') ? 0.5 : z.lean;
      const rolls = z.kind === 'meatball' || z.kind === 'meatlet';
      z.img.setPosition(z.x + rand(-shaking, shaking), z.y + rand(-shaking, shaking)).setRotation(rolls ? this.time0 * (z.mode === 'dash' ? 14 : 5) * z.spin : Math.sin(this.time0 * 2.2 + z.seed * 9) * (z.kind === 'lettuce' ? 0.6 : 0.12) + tilt);
      if (z.kind === 'shield') z.prop?.setPosition(z.x + Math.cos(z.face) * (r + 5), z.y + Math.sin(z.face) * (r + 5)).setRotation(z.face + Math.PI / 2);
      z.loot.forEach((l, i) => l.img.setPosition(z.x + (i - (z.loot.length - 1) / 2) * 24, z.y - r - 10));
      if (z.hypno > 0) {
        this.showHypno(z, dt);
      } else if (z.flash > 0) {
        z.flash -= dt;
        z.img.setTint(0x777777).setTintMode(Phaser.TintModes.ADD);
      } else if (shaking) {
        z.img.setTint(0x662200).setTintMode(Phaser.TintModes.ADD);
      } else if (this.frenzy > 0 && !z.alien && z.kind !== 'screamer') {
        z.img.setTint(Math.sin(this.time0 * 22) > 0 ? 0xff3322 : 0xff7766).setTintMode(Phaser.TintModes.MULTIPLY); // furious after a scream
      } else if (z.mode === 'rest' && z.kind === 'lunger') {
        z.img.setTint(0x8890aa).setTintMode(Phaser.TintModes.MULTIPLY); // worn out
      } else if (z.hp < z.hits) {
        z.img.setTint(z.hp <= z.hits / 3 ? 0xff7766 : 0xffbbaa).setTintMode(Phaser.TintModes.MULTIPLY);
      } else {
        z.img.clearTint();
      }
    }
  }

  private hitZombie(z: Zombie, dmg: number, x: number, y: number) {
    z.hp -= dmg;
    if (z.hp > 0) {
      z.flash = 0.06;
      const metal = z.kind === 'armored' || z.kind === 'robot' || z.kind === 'shield';
      if (metal) this.fx.spark.explode(6, x, y);
      else this.fx.goo.explode(3, x, y);
      audio.play(metal ? 'sfx-armor-hit' : 'sfx-zombie-hit', {}, 0.04);
      return;
    }
    this.killZombie(z);
  }

  private killZombie(z: Zombie, friendly = false) {
    const metal = z.kind === 'armored' || z.kind === 'robot';
    const loot = z.loot.map((l) => l.kind);
    z.alive = false;
    z.hypno = 0;
    this.dropParts(z);
    if (isIngredient(z.kind)) this.crumble(z.kind, z.x, z.y, z.r > 25 ? 30 : 18);
    else this.fx.goo.explode(metal || z.r > 25 ? 26 : 16, z.x, z.y);
    if (metal) this.fx.spark.explode(10, z.x, z.y);
    audio.play(z.kind === 'robot' ? 'sfx-suit-break' : 'sfx-zombie-die', {}, 0.03);
    const times = this.addToCombo(z.x, z.y);
    if (this.training) {
      this.training.kills++;
      this.training.bestCombo = Math.max(this.training.bestCombo, this.combo.kills);
    }
    const points = this.addScore(ZOMBIES[z.kind].points * times);
    this.floatText(z.x, z.y - 18, `+${points}`, times > 1 ? COMBO_COLORS[times - 1] : z.alien ? '#e6a8ff' : '#bfffa0', times > 1 ? 20 : 16);
    if (loot.length) this.spill(loot, z.x, z.y);
    else if (this.training) {
      const kind = Math.random() < T.trainDropChance ? this.randomPickup() : null;
      if (kind) this.addPickup(kind, z.x, z.y, rand(-30, 30), rand(-30, 30), true);
    } else if (this.supplyAt.length && 1 - this.zombiesLeft() / this.waveSize >= this.supplyAt[0]) {
      this.supplyAt.shift();
      const kind = this.nextPowerUp();
      if (kind && Math.random() < 0.6) this.addPickup(kind, z.x, z.y, rand(-30, 30), rand(-30, 30), true);
      else if (kind) this.floatIn(kind);
    }
    if (z.barf || !T.zombieRespawn || this.wave === 6) {
      z.img.destroy();
      this.zombies = this.zombies.filter((o) => o !== z);
    } else {
      z.img.setVisible(false);
      z.respawn = T.zombieRespawnSeconds;
    }

    // Last surprises. A hypnotized zombie doesn't leave new enemies behind
    if (z.kind === 'exploder') this.blasts.push({ x: z.x, y: z.y, t: 0.09, friendly });
    if (friendly) return;
    const away = Math.atan2(z.y - this.ship.y, z.x - this.ship.x);
    if (z.kind === 'robot') {
      this.addZombie(z.x, z.y, 'regular', true, Math.cos(away) * 160, Math.sin(away) * 160);
    } else if (z.kind === 'splitter') {
      for (const side of [-1, 1]) this.addZombie(z.x, z.y, 'mini', true, Math.cos(away + side) * 330, Math.sin(away + side) * 330);
    } else if (z.kind === 'meatball') {
      for (const side of [-1, 1]) this.addZombie(z.x, z.y, 'meatlet', true, Math.cos(away + side) * 330, Math.sin(away + side) * 330);
    } else if (z.kind === 'cheese') {
      this.addPuddle(z.x, z.y, true);
      audio.play('sfx-goo-splat');
    } else if (z.kind === 'tomato') this.seeds(z.x, z.y, 5, 170);
    else if (z.kind === 'sauce') {
      this.fx.fire.explode(40, z.x, z.y);
      audio.play('sfx-explode');
    }
  }

  /** Every point goes through here, because the Taco power-up doubles them for a whole level. Returns what you got. */
  private addScore(n: number) {
    const got = Math.round(n * (this.tacoLevel === this.level ? T.tacoPoints : 1));
    this.score += got;
    return got;
  }

  // ── Combos ──────────────────────────────────────────────────────────────────

  private comboTimes() {
    return this.combo.kills >= T.comboTripleAt ? 3 : this.combo.kills >= T.comboDoubleAt ? 2 : 1;
  }

  /** Counts a kill toward the combo. Returns what its points are multiplied by. */
  private addToCombo(x: number, y: number) {
    const c = this.combo, before = this.comboTimes();
    c.kills++;
    c.left = T.comboSeconds;
    const times = this.comboTimes();
    if (times === 1) return times;
    // The score itself lights up and jumps with every kill
    const v = this.comboView, color = COMBO_COLORS[times - 1], score = this.hud.score;
    this.tweens.killTweensOf([v.box, score]);
    v.box.setVisible(true).setAlpha(1);
    v.mult.setText(`×${times}`).setColor(color);
    v.bar.setVisible(true).setFillStyle(Phaser.Display.Color.HexStringToColor(color).color);
    if (score.style.color !== color) score.setColor(color);
    this.tweens.add({ targets: score.setScale(1.18), scale: 1, duration: 200, ease: 'Quad.out' });
    if (times > before) {
      // The moment it doubles or triples pops up right where you made it happen
      this.floatText(x, y - 44, `×${times}!`, color, 40);
      this.tweens.add({ targets: v.mult.setScale(1.8), scale: 1, duration: 300, ease: 'Back.out' });
      audio.play('sfx-combo', { rate: times > 2 ? 1.5 : 1 });
    }
    return times;
  }

  private updateCombo(dt: number) {
    const c = this.combo;
    if (c.kills === 0) return;
    c.left -= dt;
    if (c.left <= 0) return this.endCombo();
    // Next to the score and as wide as it, so it has to follow when the score gets longer
    const v = this.comboView, w = this.hud.score.width;
    v.mult.x = -w - 16;
    v.bar.setSize(w, 4).setScale(c.left / T.comboSeconds, 1).setAlpha(c.left < 0.7 && Math.sin(this.time0 * 30) > 0 ? 0.35 : 1);
  }

  private endCombo() {
    const c = this.combo, v = this.comboView;
    const shown = this.comboTimes() > 1;
    c.kills = 0;
    if (!shown) return;
    this.tweens.killTweensOf(this.hud.score);
    this.hud.score.setScale(1).setColor('#ffffff');
    v.bar.setVisible(false);
    this.tweens.add({ targets: v.box, alpha: 0, duration: 250, onComplete: () => v.box.setVisible(false) });
  }

  /** Part of the score: a small ×2 or ×3 beside it, and a thin line under it that shows the time left. */
  private makeComboView(x: number) {
    const mult = text(this, 0, 13, '', 26).setOrigin(1, 0.5);
    const bar = this.add.rectangle(0, 31, 10, 4, 0xffffff).setOrigin(1, 0.5);
    const box = this.onScreen([mult, bar], 105, HUD_SCALE);
    box.setPosition(x * box.scale, 14 * box.scale).setVisible(false);
    this.comboView = { box, mult, bar };
  }

  // ── Boss ────────────────────────────────────────────────────────────────────

  private makeBoss(kind: BossKind, small: boolean, x: number, y: number, r: number, hp: number): Boss {
    const lv = this.level;
    const goo = kind === 'goo', mother = kind === 'mothership';
    const armored = lv >= T.bossArmorFromLevel;
    const pace = Math.min(T.bossPaceMax, 1 + Math.max(0, lv - T.bossHpCapLevel) * T.bossPacePerLevel);
    const key = goo ? 'boss-goo' : mother ? 'boss-mothership' : kind === 'zombipede' ? 'boss-zombipede' : kind === 'taco' ? tacoKey(armored ? '-foil' : '') : 'boss';
    const img = fit(this.add.image(x, y, key), r * (mother || kind === 'taco' ? 2.75 : kind === 'zombipede' ? 2.6 : 2.1)).setDepth(12);
    const eyes = goo && !SPRITE_URLS['boss-goo'] ? [0, 1].map(() => this.add.image(x, y, 'goo-eye').setDepth(12.5)) : [];
    const interval = goo ? T.gooLobSeconds * (small ? 1.2 : 1) : mother ? T.motherTurretSeconds : kind === 'zombipede' ? T.pedeSpitSeconds : Math.max(0.5, T.bossLaserInterval - (lv - 1) * 0.2);
    const b: Boss = {
      kind, small, img, eyes, x, y, r, hp, maxHp: hp, baseScale: img.scale, scale: img.scale, vx: 0, vy: 0, bar: 0, shield: 0,
      speed: (T.bossBaseSpeed + T.bossSpeedPerLevel * (Math.min(lv, T.bossHpCapLevel) - 1)) * pace * (goo ? (small ? 1.15 : 0.75) : 1) * (lv === 1 ? this.firstBoss(T.firstBossSpeedPct) : 1),
      entering: true, laserTimer: interval, laserInterval: interval, charging: 0, calm: lv === 1 ? T.firstBossCalmSeconds : 0,
      barfTimer: lv === 1 ? T.firstBossBarfSeconds : rand(T.barfMinSeconds, T.barfMaxSeconds) * (small ? 0.6 : 1), barfIndex: 0, pausing: 0, flash: 0, flashColor: HIT_WHITE, dying: 0,
      cannons: mother && !SPRITE_URLS['boss-mothership'] ? ([-1, 1] as const).map((side) => ({ img: this.add.image(x, y, 'mothership-cannon').setDepth(12.1), side, angle: Math.PI / 2, kick: 0 })) : [],
      core: false, heart: null, beat: 0, turret: 1, beam: 'off', beamTimer: T.beamEverySeconds * 0.6, beamAngle: 0, beamHits: 0,
      segs: [], trail: [], heading: Math.PI / 2, charge: 'off', chargeTimer: T.pedeChargeSeconds, charges: 0, rage: false,
      pace, goal: { x: 300, y: 240 }, goalTimer: 0, rush: false, gx: 0, gy: 0, orbit: rand(0, 6), orbitDir: 1, holding: 0, wormhole: null,
      taco: kind === 'taco' ? newTaco(armored) : null,
      plate: armored && kind !== 'taco' ? this.add.image(x, y, armorKey(kind)).setDepth(12.2) : null,
      special: 'off', specialTimer: T.specialSeconds * rand(0.6, 0.9), specialAim: 0, waves: 0, jump: null, lift: 0,
    };
    if (kind === 'zombipede') {
      for (let i = 0; i < T.pedeSegments; i++) {
        const seg = fit(this.add.image(x, y, segmentKey(b)), (74 - i * 1.6) * (PHONE ? 0.9 : 1)).setDepth(11.9 - i * 0.02);
        b.segs.push({ img: seg, x, y: y - (i + 1) * 40 });
      }
      b.trail = [{ x, y }, { x, y: y - 2000 }];
    }
    this.bosses.push(b);
    return b;
  }

  private spawnBoss() {
    const lv = this.level;
    this.bossDeaths = 0;
    this.tacoWon = this.beamTip = false;
    const kind = bossKind(lv);
    const r = Math.min(SIZES.bossMaxR, SIZES.bossBaseR + (lv - 1) * 5) * (kind === 'goo' ? 1.2 : kind === 'mothership' ? 1.15 : kind === 'zombipede' ? 0.62 : kind === 'taco' ? 1.22 : 1);
    const pct: Record<BossKind, number> = { original: 100, goo: T.gooHpPct, mothership: T.motherHpPct, zombipede: T.pedeHpPct, taco: lv >= T.bossArmorFromLevel ? T.tacoFoilHpPct : T.tacoHpPct };
    const hp = this.bossHealth(pct[kind]) * (lv === 1 ? this.firstBoss(T.firstBossHpPct) : 1);
    this.makeBoss(kind, false, FIELD_W / 2, -r - 10, r, Math.round(hp));
    this.bossLabel.setText(bossName(lv).toUpperCase());
  }

  /** Boss health at this level. Each kind of boss has a different share of it. */
  private bossHealth(pct: number) {
    return (T.bossBaseHp * Math.min(this.level, T.bossHpCapLevel) * pct * (this.level > 1 ? T.bossLatePct : 100)) / 10000;
  }

  /** The level 1 boss is gentler, and even more so in math mode. */
  private firstBoss(pct: number) {
    return (pct / 100) * (this.math ? T.firstBossMathPct / 100 : 1);
  }

  /** Hammers take off a smaller share of the later bosses, or four of them would always be enough. Big Goo's halves take triple. */
  private hammerPct(b: Boss) {
    return Math.max(T.hammerBossPctMin, T.hammerBossDamagePct - T.hammerBossPctPerLevel * (this.level - 1)) * (b.small ? 3 : 1);
  }

  private removeBoss(b: Boss) {
    this.endSpecial(b);
    this.stopSpin(b);
    b.img.destroy();
    b.plate?.destroy();
    b.heart?.destroy();
    b.cannons.forEach((c) => c.img.destroy());
    b.eyes.forEach((e) => e.destroy());
    b.segs.forEach((o) => o.img.destroy());
    this.bosses = this.bosses.filter((o) => o !== b);
  }

  /** How desperate a boss fight is, 0 to 1. It makes the music faster and wilder. */
  private danger() {
    const bosses = this.bosses.filter((b) => !b.dying);
    if (!bosses.length) return 0;
    const barfs = Math.max(...bosses.map((b) => b.taco?.spins ?? b.barfIndex));
    const hurt = 1 - bosses.reduce((n, b) => n + b.hp, 0) / bosses.reduce((n, b) => n + b.maxHp, 0);
    const zombies = this.zombies.filter((z) => z.alive && z.hypno <= 0).length;
    return Math.min(1, Math.min(0.5, barfs * 0.15) + hurt * 0.4 + Math.min(0.25, zombies * 0.02) + (this.lives <= 1 ? 0.25 : 0));
  }

  private updateBosses(dt: number) {
    // Follows the fight slowly, so the music builds up instead of jumping around
    if (this.wave === 6) {
      this.tension += Phaser.Math.Clamp(this.danger() - this.tension, -0.06 * dt, 0.25 * dt);
      audio.setIntensity(this.tension);
    }
    this.beamGfx.clear();
    this.heartGfx.clear();
    this.drawEyes();
    for (const b of [...this.bosses]) {
      this.updateBoss(b, dt);
      if (!this.bosses.includes(b)) continue;

      if (b.small && !b.dying) {
        // Fling apart after the split, then keep the halves from overlapping
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= 1 - 2.5 * dt;
        b.vy *= 1 - 2.5 * dt;
        for (const o of this.bosses) {
          if (o === b || o.dying) continue;
          const dx = b.x - o.x, dy = b.y - o.y;
          const d = Math.hypot(dx, dy) || 1, gap = b.r + o.r + 50 - d;
          if (gap > 0) {
            b.x += (dx / d) * gap * 2 * dt;
            b.y += (dy / d) * gap * 2 * dt;
          }
        }
        b.x = Phaser.Math.Clamp(b.x, b.r, FIELD_W - b.r);
        b.y = Phaser.Math.Clamp(b.y, b.r, FIELD_H - b.r);
        b.img.setPosition(b.x, b.y);
      }

      if (b.kind !== 'goo') {
        b.img.setScale(b.scale);
        if (b.kind === 'mothership') this.drawMothershipLights(b);
        if (b.kind === 'zombipede') this.followHead(b);
        continue;
      }
      // Wobble like jelly, with hypnotic eyes spinning in opposite directions
      const w = Math.sin(this.time0 * 5 + b.bar * 2) * 0.06;
      const sx = b.scale * (1 + w), sy = b.scale * (1 - w);
      b.img.setScale(sx, sy).setAlpha(b.shield > 0 ? 0.6 : b.img.alpha === 0.6 ? 1 : b.img.alpha);
      const spin = b.pausing > 0 ? 14 : 4;
      b.eyes.forEach((e, i) => {
        const side = i ? 1 : -1;
        placeGooEye(e, b.img, side, sx, sy)
          .setScale(sx * (0.88 + Math.sin(this.time0 * 3 + i * 2) * 0.06))
          .setAlpha(b.img.alpha);
        e.rotation += side * spin * dt;
      });
    }
    for (const b of this.bosses) {
      this.aimCannons(b, dt);
      this.beatCore(b, dt);
      b.plate?.setPosition(b.img.x, b.img.y).setRotation(b.img.rotation).setAlpha(b.img.alpha).setDisplaySize(b.img.displayWidth, b.img.displayHeight);
    }
  }

  /** Both cannons follow the ship. The one about to fire snaps onto it, then kicks back. */
  private aimCannons(b: Boss, dt: number) {
    const s = this.ship;
    for (const c of b.cannons) {
      const base = cannonBase(b.img, c.side);
      const want = s.alive && !b.entering ? Math.atan2(s.y - base.y, s.x - base.x) : Math.PI / 2;
      const next = c.side !== b.turret;
      const quick = next && b.charging > 0 ? 20 : next ? 7 : 3;
      if (!b.dying) c.angle += Phaser.Math.Angle.Wrap(want - c.angle) * Math.min(1, dt * quick);
      c.kick = Math.max(0, c.kick - dt * 4);
      const tip = placeCannon(c.img, b.img, c.side, c.angle, c.kick);
      c.img.setAlpha(b.img.alpha).setTint(b.img.tintTopLeft).setTintMode(b.img.tintMode);
      if (next && b.charging > 0) this.fx.fire.explode(1, tip.x, tip.y);
    }
  }

  private updateBoss(b: Boss, dt: number) {
    const s = this.ship;

    if (b.dying > 0) {
      b.dying -= dt;
      if (Math.random() < dt * 14) {
        const a = Math.random() * Math.PI * 2, d = Math.random() * b.r;
        this.fx.fire.explode(14, b.x + Math.cos(a) * d, b.y + Math.sin(a) * d);
      }
      b.img.setPosition(b.x + rand(-4, 4), b.y + rand(-4, 4)).setAlpha(Math.min(1, b.dying / (b.small ? 0.9 : 2.5)));
      if (b.dying <= 0) {
        this.fx.goo.explode(80, b.x, b.y);
        this.fx.fire.explode(60, b.x, b.y);
        this.removeBoss(b);
        if (!this.bosses.length) this.blowUpLeftovers(b.x, b.y);
        if (b.taco) {
          this.crumble('chip', b.x, b.y, 90);
          if (this.bossDeaths === 0) this.dropTaco(b.x, b.y);
        }
      }
      return;
    }

    if (b.calm > 0 && !b.entering) b.calm -= dt;
    if (b.entering) {
      b.y += 90 * dt;
      if (b.y >= 170) b.entering = false;
      b.img.setPosition(b.x, b.y);
      return;
    }
    if (this.state !== 'playing') {
      b.img.setPosition(b.x, b.y);
      return;
    }

    if (b.taco) return this.updateTaco(b, b.taco, dt);
    if (b.shield > 0) b.shield -= dt;
    const goo = b.kind === 'goo', mother = b.kind === 'mothership', pede = b.kind === 'zombipede';
    if (b.kind === 'original' || pede) {
      const key = pede ? 'boss-zombipede' : 'boss';
      const face = b.pausing <= 0 && this.time0 % 3.1 < 0.14 ? altFrame(key) : key;
      if (b.img.texture.key !== face) b.img.setTexture(face);
    }
    let scale = b.baseScale;
    if (b.pausing > 0) {
      // Concentrating... no lasers, no movement — the player's chance to attack!
      b.pausing -= dt;
      scale *= 1 + 0.07 * Math.sin(this.time0 * 28) + 0.05 * (1 - b.pausing / T.barfPauseSeconds);
      b.img.setTint(0xd9a0ff).setTintMode(Phaser.TintModes.MULTIPLY);
      if (Math.random() < dt * 30) {
        const a = Math.random() * Math.PI * 2;
        this.fx.purple.explode(2, b.x + Math.cos(a) * b.r * 1.3, b.y + Math.sin(a) * b.r * 1.3);
      }
      if (b.pausing <= 0) this.barf(b);
    } else {
      const angry = !mother && !pede && s.alive && b.calm <= 0 && Math.hypot(s.x - b.x, s.y - b.y) < T.zombieAggroDist * 2;
      const busy = this.special(b, dt);
      if (busy) b.gx = b.gy = 0;
      else if (mother) this.flyMothership(b, dt);
      else if (pede) this.crawl(b, dt);
      else this.prowl(b, angry, dt);
      if (b.flash > 0) b.img.setTint(b.flashColor).setTintMode(Phaser.TintModes.ADD);
      else if ((angry && !goo) || b.rage) b.img.setTint(0xff8080).setTintMode(Phaser.TintModes.MULTIPLY);
      else b.img.clearTint();

      // Laser: 0.25s charge-up, then fire from the edge facing the ship
      if (b.charging > 0) {
        b.charging -= dt;
        if (!b.cannons.length) (goo ? this.fx.goo : this.fx.fire).explode(2, b.x + rand(-b.r, b.r) * 0.5, b.y + rand(-b.r, b.r) * 0.5);
        if (b.charging <= 0 && s.alive) {
          if (goo) this.lobGoo(b);
          else if (pede) this.spitVolley(b);
          else this.fireBossLaser(b);
        }
      } else if (b.charge === 'off' && !busy) { // no shooting while it charges or dives
        b.laserTimer -= dt * b.pace * (b.core ? 2 : b.rage && b.kind === 'original' ? T.originalRageFire : 1);
        // Wait a moment for a clear shot; if there still isn't one, bounce it off an island
        const waiting = b.laserTimer <= 0 && !goo && !pede && b.holding < 0.8 && !this.dimension.clear(b.x, b.y, s.x, s.y);
        if (waiting) b.holding += dt;
        else if (b.laserTimer <= 0) {
          b.holding = 0;
          b.charging = 0.25;
          b.laserTimer = b.laserInterval * rand(0.6, 1.4);
        }
      }

      // Barf timer
      b.barfTimer -= dt * (b.rage && b.kind === 'original' ? T.originalRageFire : 1);
      if (b.barfTimer <= 0 && b.charging <= 0 && b.beam === 'off' && b.charge === 'off' && b.special === 'off') {
        b.pausing = T.barfPauseSeconds;
        const stingerRate = Math.pow(2, (-T.barfStingerSemitones * b.barfIndex) / 12);
        audio.play('sfx-barf-stinger', { rate: stingerRate });
      }
    }
    if (b.flash > 0) b.flash -= dt;
    b.img.setPosition(b.x, b.y - b.lift);
    b.scale = scale * (1 + b.lift / 260);
  }

  /** The Original and Big Goo slip around the islands to a spot with a clear shot, and every so often come straight at you. */
  private prowl(b: Boss, angry: boolean, dt: number) {
    const s = this.ship;
    let v = b.speed * (b.rage ? T.originalRageSpeed : 1) * (b.rush && !b.small ? T.bossRushSpeed : 1);
    const tooLow = this.tooLow(b);
    if (angry || tooLow) v = Math.max(v, Math.min(T.bossAngryMax, v * T.bossAngrySpeed));
    b.goalTimer -= dt;
    if (b.goalTimer <= 0 || (b.rush && tooLow) || (b.rush ? !s.alive : Math.hypot(b.goal.x - b.x, b.goal.y - b.y) < 25)) this.pickGoal(b, v);
    const to = b.rush ? s : b.goal;
    const dx = to.x - b.x, dy = to.y - b.y;
    const d = Math.hypot(dx, dy) || 1;
    const go = b.rush ? v : v * Math.min(1, d / 50);
    const swing = Math.min(1, dt * (b.rush ? 5 : 3.5));
    b.gx += ((dx / d) * go - b.gx) * swing;
    b.gy += ((dy / d) * go - b.gy) * swing;
    b.x = Phaser.Math.Clamp(b.x + b.gx * dt, b.r * 0.8, FIELD_W - b.r * 0.8);
    b.y = Phaser.Math.Clamp(b.y + b.gy * dt, b.r * 0.8, FIELD_H - b.r * 0.8);
  }

  /** Level with you or lower, or still down at the bottom after a rush. You can't shoot down, so then it goes back up. */
  private tooLow(b: Boss) {
    return (this.ship.alive && b.y > this.ship.y - 10) || (!b.rush && b.y > FIELD_H * 0.65);
  }

  private pickGoal(b: Boss, v: number) {
    const s = this.ship;
    const goo = b.kind === 'goo'; // throws over the islands, so it doesn't need a clear shot
    const chance = T.bossRushChance * (b.small ? 0.5 : goo || b.rage ? 1.4 : 1);
    b.rush = s.alive && b.calm <= 0 && !b.rush && !this.tooLow(b) && Math.random() < chance && (goo || this.dimension.clear(b.x, b.y, s.x, s.y));
    // A rush goes on until it gets to you, so the bottom of the screen is no hiding place. Goo's halves come in pairs, so they give up sooner
    b.goalTimer = b.rush ? Math.max(rand(1.4, 2.4), Math.min(b.small ? 0 : 4, Math.hypot(s.x - b.x, s.y - b.y) / (v * T.bossRushSpeed))) : rand(1.2, 2.4);
    if (b.rush) return;
    const at: Spot = s.alive ? s : { x: FIELD_W / 2, y: FIELD_H * 0.6 };
    let bestScore = -Infinity;
    for (let i = 0; i < 16; i++) {
      const a = -Math.random() * Math.PI, far = rand(0.3, 0.5) * FIELD_H; // above you, or beside you
      const x = Phaser.Math.Clamp(at.x + Math.cos(a) * far, b.r, FIELD_W - b.r), y = Phaser.Math.Clamp(at.y + Math.sin(a) * far, b.r, FIELD_H * 0.6);
      const score = (this.dimension.clear(x, y, at.x, at.y) ? 2.5 : 0) + (this.dimension.clear(b.x, b.y, x, y) ? 0.7 : 0)
        + Math.random() * 1.2 - Math.hypot(x - b.x, y - b.y) / (v * 2);
      if (score > bestScore) {
        bestScore = score;
        b.goal = { x, y };
      }
    }
  }

  // ── New attacks for armored bosses (level 6 and up) ─────────────────────────

  /** One extra attack per boss type. Returns true while it keeps the boss too busy to move or shoot. */
  private special(b: Boss, dt: number): boolean {
    if (!b.plate || b.small) return false; // Big Goo's halves are too small to jump
    const s = this.ship;
    b.specialTimer -= dt * (b.special === 'off' ? b.pace : 1);
    if (b.special === 'off') {
      if (b.specialTimer > 0 || !s.alive || b.charging > 0 || b.beam !== 'off' || b.charge !== 'off' || b.barfTimer < 1.5) return false;
      b.special = 'warn';
      b.specialTimer = b.kind === 'zombipede' ? 3 : b.kind === 'original' ? 1 : b.kind === 'mothership' ? EYE_SWELL : 0.7;
      b.specialAim = Math.random() * Math.PI * 2;
      if (b.kind === 'zombipede') this.openWormhole(b);
      if (b.kind === 'goo') {
        const mark = this.add.image(s.x, s.y, 'ring').setDepth(4).setTint(0xff5a3a).setTintMode(Phaser.TintModes.FILL);
        b.jump = { x0: b.x, y0: b.y, x1: s.x, y1: s.y, mark };
      }
      audio.play(b.kind === 'zombipede' ? 'sfx-warp-in' : 'sfx-pede-charge');
    }
    if (b.kind === 'original') return this.nova(b);
    if (b.kind === 'goo') return this.slam(b, dt);
    if (b.kind === 'mothership') return this.popEyes(b);
    return this.burrow(b, dt);
  }

  private endSpecial(b: Boss) {
    if (b.special !== 'off') b.specialTimer = T.specialSeconds * rand(0.8, 1.2);
    b.special = 'off';
    b.jump?.mark.destroy();
    b.jump = null;
    b.lift = 0;
    if (b.kind === 'mothership') {
      b.eyes.forEach((e) => e.destroy());
      b.eyes = [];
    }
    b.img.setDepth(12);
    b.plate?.setDepth(12.2);
    b.eyes.forEach((e) => e.setDepth(12.5));
  }

  /** The Original: stops, shows where the shots will go, then fires a ring of them. Two rings when it's mad. */
  private nova(b: Boss): boolean {
    const n = Math.max(3, Math.round(T.novaShots));
    const at = (i: number) => b.specialAim + (i / n) * Math.PI * 2;
    if (b.specialTimer > 0) {
      const k = b.special === 'warn' ? 1 - b.specialTimer : 1;
      const g = this.beamGfx;
      g.lineStyle(5, 0xffb02e, 0.35 + 0.35 * Math.sin(this.time0 * 26));
      for (let i = 0; i < n; i++) {
        const c = Math.cos(at(i)), q = Math.sin(at(i));
        g.lineBetween(b.x + c * b.r, b.y + q * b.r, b.x + c * (b.r + 20 + 70 * k), b.y + q * (b.r + 20 + 70 * k));
      }
      return true;
    }
    if (b.special === 'warn') b.waves = b.rage ? 2 : 1;
    for (let i = 0; i < n; i++) this.addBossLaser(b.x + Math.cos(at(i)) * b.r, b.y + Math.sin(at(i)) * b.r, at(i), T.novaSpeed);
    this.cameras.main.flash(60, 255, 160, 60, false);
    this.cameras.main.shake(160, 0.006);
    audio.play('sfx-boss-laser');
    b.special = 'go';
    b.specialAim += Math.PI / n; // the second ring fills the gaps
    b.specialTimer = 0.55;
    if (--b.waves <= 0) this.endSpecial(b);
    return true;
  }

  /** Big Goo: jumps high and lands where you were, splashing goo balls all around. A red ring marks the spot. */
  private slam(b: Boss, dt: number): boolean {
    const s = this.ship, j = b.jump!;
    if (b.special === 'warn') {
      if (s.alive) {
        j.x1 = Phaser.Math.Clamp(s.x, b.r, FIELD_W - b.r);
        j.y1 = Phaser.Math.Clamp(s.y, b.r, FIELD_H - b.r);
      }
      j.mark.setPosition(j.x1, j.y1).setScale((b.r / 32) * 1.5).setAlpha(0.5 + 0.4 * Math.sin(this.time0 * 24));
      if (b.specialTimer > 0) return true;
      b.special = 'go';
      b.specialTimer = T.slamAirSeconds;
      b.img.setDepth(27);
      b.plate?.setDepth(27.1);
      b.eyes.forEach((e) => e.setDepth(27.2));
      audio.play('sfx-lunge');
      return true;
    }
    const k = Phaser.Math.Clamp(1 - b.specialTimer / T.slamAirSeconds, 0, 1);
    b.x = j.x0 + (j.x1 - j.x0) * k;
    b.y = j.y0 + (j.y1 - j.y0) * k;
    b.lift = Math.max(1, Math.sin(k * Math.PI) * 170);
    j.mark.setScale((b.r / 32) * (1.5 - 0.45 * k)).setAlpha(0.4 + 0.6 * k);
    if (b.specialTimer > dt / 2) return true;
    const n = Math.round(T.slamSplash);
    for (let i = 0; i < n; i++) this.spit(b.x, b.y, 235, b.specialAim + (i / n) * Math.PI * 2);
    this.addPuddle(b.x, b.y);
    this.fx.goo.explode(60, b.x, b.y);
    this.cameras.main.shake(260, 0.012);
    audio.play('sfx-goo-splat');
    audio.play('sfx-explode');
    this.endSpecial(b);
    return true;
  }

  /** Mothership: the pilot's eyes swell up, pop out of its face two at a time, and chase you. Shoot them or outlast them. */
  private popEyes(b: Boss): boolean {
    if (b.special === 'warn' && !b.eyes.length) b.waves = Math.max(1, Math.round(T.eyePairs));
    if (!b.eyes.length) b.eyes = [0, 1].map(() => this.add.image(b.x, b.y, 'eyeball').setDepth(15));
    const k = Phaser.Math.Clamp(1 - b.specialTimer / (b.special === 'warn' ? EYE_SWELL : EYE_SWELL * 0.6), 0, 1);
    const face = b.img.displayWidth / 340; // the pilot's face, measured on the 340 wide drawing
    b.eyes.forEach((e, i) => {
      const side = i ? 1 : -1;
      const x0 = b.img.x + side * 15 * face, y0 = b.img.y - 52 * face;
      const shake = k * 4, out = k * k;
      const x = x0 + side * out * 44 + rand(-shake, shake), y = y0 - out * 34 + rand(-shake, shake);
      this.nerve(x0, y0, x, y);
      fit(e.setPosition(x, y), 16 + 54 * k + Math.sin(this.time0 * 30 + i) * 4 * k);
      this.pupil(x, y, e.displayWidth / 2, 1 + k * 0.5);
    });
    if (b.specialTimer > 0) return true;
    for (const [i, e] of b.eyes.entries()) {
      const a = i ? -0.5 : Math.PI + 0.5; // up and away from the face, then they turn around
      const img = fit(this.add.image(e.x, e.y, 'eyeball'), EYE_SIZE).setDepth(16);
      this.spits.push({ img, x: e.x, y: e.y, vx: Math.cos(a) * T.eyeSpeed, vy: Math.sin(a) * T.eyeSpeed, dead: false, bounces: 0, hunt: T.eyeSeconds });
      this.fx.goo.explode(16, e.x, e.y);
      e.destroy();
    }
    this.floatText(b.x, b.y - b.r - 8, 'POP!', '#ff6a8a', 26);
    b.eyes = [];
    this.cameras.main.shake(140, 0.006);
    audio.play('sfx-pede-pop');
    audio.play('sfx-alien');
    b.special = 'go';
    b.specialTimer = EYE_SWELL * 0.6;
    if (--b.waves <= 0) this.endSpecial(b);
    return true;
  }

  private steerEye(l: Shot, dt: number) {
    const s = this.ship;
    l.hunt! -= dt;
    const now = Math.atan2(l.vy, l.vx);
    const want = s.alive ? Math.atan2(s.y - l.y, s.x - l.x) : now;
    const a = now + Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(want - now), -T.eyeTurn * dt, T.eyeTurn * dt);
    l.vx = Math.cos(a) * T.eyeSpeed;
    l.vy = Math.sin(a) * T.eyeSpeed;
    l.img.setRotation(Math.sin(this.time0 * 9 + T.eyeSeconds * l.bounces) * 0.25);
    if (l.hunt! < 1) l.img.setTint(Math.sin(this.time0 * 30) > 0 ? 0xff7a7a : 0xffffff); // about to burst
    if (l.hunt! > 0) return;
    l.dead = true;
    this.fx.goo.explode(14, l.x, l.y);
  }

  /** The flying eyeballs' pupils always look at the ship, and each eye trails its nerve behind it. */
  private drawEyes() {
    this.eyeGfx.clear();
    for (const l of this.spits) {
      if (l.hunt === undefined || l.dead) continue;
      const r = EYE_SIZE / 2, a = Math.atan2(l.vy, l.vx) + Math.PI;
      this.nerve(l.x + Math.cos(a) * r * 0.9, l.y + Math.sin(a) * r * 0.9, l.x + Math.cos(a) * (r + 30), l.y + Math.sin(a) * (r + 30), 7);
      this.pupil(l.x, l.y, r, 1 + 0.18 * Math.sin(this.time0 * 17 + l.hunt * 3));
    }
  }

  private pupil(x: number, y: number, r: number, size: number) {
    const s = this.ship, a = Math.atan2(s.y - y, s.x - x);
    const px = x + Math.cos(a) * r * 0.42, py = y + Math.sin(a) * r * 0.42;
    const g = this.eyeGfx;
    g.fillStyle(0x2c5a10).fillCircle(px, py, r * 0.46);
    g.fillStyle(0xb8ff3a).fillCircle(px, py, r * 0.39);
    g.fillStyle(0x000000).fillCircle(px, py, Math.min(r * 0.34, r * 0.21 * size));
    g.fillStyle(0xffffff).fillCircle(px - r * 0.13, py - r * 0.15, r * 0.1);
  }

  /** A wiggly pink string. */
  private nerve(x0: number, y0: number, x1: number, y1: number, wiggle = 4) {
    const d = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / d, ny = (x1 - x0) / d;
    const pts = [0, 1, 2, 3, 4, 5].map((i) => {
      const w = Math.sin(this.time0 * 16 + i * 1.3) * wiggle * (i / 5);
      return new Phaser.Math.Vector2(x0 + ((x1 - x0) * i) / 5 + nx * w, y0 + ((y1 - y0) * i) / 5 + ny * w);
    });
    this.eyeGfx.lineStyle(9, 0x0a0f1c).strokePoints(pts).lineStyle(5, 0xff5a7a).strokePoints(pts);
  }

  /** Zombipede: opens a wormhole in front of itself, and another one near you. */
  private openWormhole(b: Boss) {
    const s = this.ship, M = 80;
    const inX = Phaser.Math.Clamp(b.x + Math.cos(b.heading) * 150, M, FIELD_W - M), inY = Phaser.Math.Clamp(b.y + Math.sin(b.heading) * 150, M, FIELD_H - M);
    let out: Spot = { x: FIELD_W / 2, y: M }, bestScore = -Infinity;
    for (let i = 0; i < 14; i++) {
      const x = rand(M, FIELD_W - M), y = rand(M, FIELD_H - M);
      const d = Math.hypot(x - s.x, y - s.y);
      const score = Math.min(1, Math.hypot(x - inX, y - inY) / 350) * 2 - Math.abs(d - 320) / 160 - (d < 230 ? 5 : 0);
      if (score > bestScore) {
        bestScore = score;
        out = { x, y };
      }
    }
    b.wormhole = { in: { x: inX, y: inY }, out, used: false };
  }

  /** It dives in, comes out of the other hole with its whole body following, and charges. */
  private burrow(b: Boss, dt: number): boolean {
    const s = this.ship, w = b.wormhole!;
    const d = Math.hypot(w.in.x - b.x, w.in.y - b.y);
    b.heading += Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(Math.atan2(w.in.y - b.y, w.in.x - b.x) - b.heading), -8 * dt, 8 * dt);
    const step = Math.min(d, T.pedeSpeed * b.pace * 0.9 * dt);
    b.x += Math.cos(b.heading) * step;
    b.y += Math.sin(b.heading) * step;
    if (d > 24 && b.specialTimer > 0) return true;
    if (d > 24) b.wormhole = null; // couldn't reach it
    else {
      w.used = true;
      b.trail.unshift({ x: w.in.x, y: w.in.y });
      b.trail.unshift({ x: w.out.x, y: w.out.y, jump: true });
      [b.x, b.y] = [w.out.x, w.out.y];
      this.fx.purple.explode(30, w.in.x, w.in.y);
      this.fx.purple.explode(40, w.out.x, w.out.y);
      audio.play('sfx-warp-out');
      b.heading = Math.atan2(s.y - b.y, s.x - b.x);
      b.charge = 'warn';
      b.chargeTimer = 0.7;
      b.charges = 1;
    }
    this.endSpecial(b);
    return true;
  }

  private drawWormhole(b: Boss) {
    const w = b.wormhole;
    if (!w) return;
    const g = this.beamGfx;
    for (const [p, color] of [[w.in, 0x9a4dff], [w.out, 0xff4fc3]] as const) {
      const blink = p === w.out && !w.used ? 0.6 + 0.4 * Math.sin(this.time0 * 26) : 1;
      g.fillStyle(color, 0.3 * blink).fillCircle(p.x, p.y, 62);
      for (let i = 0; i < 3; i++) {
        const a = this.time0 * (5 + i) + i * 2;
        g.lineStyle(6, i ? color : 0xffffff, 0.85 * blink).beginPath().arc(p.x, p.y, 24 + i * 17, a, a + 4).strokePath();
      }
    }
  }

  private fireBossLaser(b: Boss) {
    const s = this.ship;
    let dx = s.x - b.x, dy = s.y - b.y;
    const d = Math.hypot(dx, dy) || 1;
    let x = b.x + (dx / d) * b.r, y = b.y + (dy / d) * b.r;
    if (b.kind === 'mothership') {
      // Left and right turrets take turns
      b.turret = b.turret === 1 ? -1 : 1;
      const c = b.cannons.find((o) => o.side === b.turret);
      if (c) {
        const base = cannonBase(b.img, c.side);
        c.angle = Math.atan2(s.y - base.y, s.x - base.x);
        c.kick = 1;
        ({ x, y } = placeCannon(c.img, b.img, c.side, c.angle));
        this.fx.fire.explode(8, x, y);
        dx = Math.cos(c.angle);
        dy = Math.sin(c.angle);
      } else {
        x = b.x + b.turret * b.r * 1.15;
        y = b.y + b.r * 0.55;
        dx = s.x - x;
        dy = s.y - y;
      }
    }
    const aim = Math.atan2(dy, dx);
    for (const turn of b.kind === 'mothership' ? [-1, 0, 1] : [0]) {
      this.addBossLaser(x, y, aim + Phaser.Math.DegToRad(turn * T.motherFanAngle), T.bossLaserSpeed);
    }
    this.cameras.main.flash(60, 255, 160, 60, false);
    audio.play('sfx-boss-laser');
  }

  private addBossLaser(x: number, y: number, a: number, speed: number) {
    const img = fit(this.add.image(x, y, 'boss-laser'), 24).setDepth(18);
    this.bossLasers.push({ img, x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, dead: false, bounces: 0 });
  }

  /** The boss barfs zombies out of its mouth — more and tougher each time. */
  private barf(b: Boss) {
    const goo = b.kind === 'goo';
    const n = b.small ? 2 + b.barfIndex : T.barfBaseCount + T.barfCountGrowth * b.barfIndex + (b.kind === 'mothership' ? T.podExtra : b.kind === 'original' && b.rage ? T.originalRageBarf : 0);
    const armoredShare = Math.min(1, T.barfArmoredStep * b.barfIndex);
    const kind = (): ZKind => (Math.random() < armoredShare ? 'armored' : 'regular');
    const mx = b.x, my = goo ? b.y : b.y + b.r * BOSS_MOUTH_Y;
    for (let i = 0; i < n; i++) {
      if (b.kind === 'mothership') {
        this.dropPod(b, i, n, kind());
        continue;
      }
      if (b.segs.length) {
        // Zombies climb out all along the Zombipede's body
        const seg = b.segs[Math.floor(((i + 0.5) / n) * b.segs.length)];
        const out = Math.random() * Math.PI * 2;
        const x = Phaser.Math.Clamp(seg.x, 30, FIELD_W - 30), y = Phaser.Math.Clamp(seg.y, 30, FIELD_H - 30);
        this.addZombie(x, y, kind(), true, Math.cos(out) * 260, Math.sin(out) * 260);
        this.fx.goo.explode(12, x, y);
        continue;
      }
      // The Original spews a downward fan; Big Goo erupts like a geyser in every direction
      const a = Phaser.Math.DegToRad(goo ? ((i + rand(0.1, 0.9)) / n) * 360 : rand(15, 165));
      const v = goo ? rand(380, 560) : rand(220, 420);
      this.addZombie(mx, my, kind(), true, Math.cos(a) * v, Math.sin(a) * v);
    }
    if (Math.random() < T.barfPowerUpChance) {
      const gift = this.nextPowerUp(1);
      if (gift) this.addPickup(gift, mx, my, rand(-120, 120), rand(120, 220), true);
    }
    this.fx.goo.explode(60, mx, my);
    this.cameras.main.shake(220, 0.008);
    audio.play(b.kind === 'mothership' ? 'sfx-pod-drop' : 'sfx-barf');
    b.barfIndex++;
    b.barfTimer = rand(T.barfMinSeconds, T.barfMaxSeconds) * (b.small ? 0.6 : 1);
    b.img.clearTint();
  }

  /** Big Goo throws a blob at the ship. A ring marks the landing spot, and it leaves a sticky puddle. */
  private lobGoo(b: Boss) {
    const s = this.ship;
    const x = Phaser.Math.Clamp(s.x + rand(-40, 40), 40, FIELD_W - 40);
    const y = Phaser.Math.Clamp(s.y + rand(-40, 40), 40, FIELD_H - 40);
    const mark = this.add.image(x, y, 'ring').setDepth(4).setTint(0xc8ff4a).setTintMode(Phaser.TintModes.FILL);
    const img = this.add.image(b.x, b.y, 'goo-blob').setDepth(18);
    this.lobs.push({ img, mark, x0: b.x, y0: b.y, x, y, t: 0, tomato: false });
    audio.play('sfx-goo-lob');
  }

  /** The Taco's ingredients have to land, or you could never beat them all. */
  private clearLobs(keepDrops = false) {
    for (const l of this.lobs) {
      if (keepDrops && l.drop) continue;
      l.img.destroy();
      l.mark.destroy();
    }
    this.lobs = keepDrops ? this.lobs.filter((l) => l.drop) : [];
  }

  private updateGoo(dt: number) {
    const s = this.ship;
    const R = T.gooPuddleRadius;
    for (const l of [...this.lobs]) {
      l.t += dt / (l.drop ? T.tacoDropSeconds : T.gooLobFlight);
      const k = Math.min(1, l.t), arc = Math.sin(k * Math.PI), size = l.drop ? ZOMBIES[l.drop].r : 0;
      l.img.setPosition(l.x0 + (l.x - l.x0) * k, l.y0 + (l.y - l.y0) * k - arc * (l.drop ? 190 : 110));
      fit(l.img, l.drop ? size * 2.2 * (1 + arc * 0.6) : 56 * (0.35 + 0.35 * k + arc * 0.7));
      l.img.rotation += 6 * dt;
      l.mark.setScale(((l.drop ? size * 1.3 : R * 0.55) / 32) * (1.5 - 0.5 * k)).setAlpha(0.35 + 0.65 * k);
      if (l.t < 1) continue;
      l.img.destroy();
      l.mark.destroy();
      this.lobs = this.lobs.filter((o) => o !== l);
      if (l.drop) {
        this.addZombie(l.x, l.y, l.drop, true).launch = 0;
        this.crumble(l.drop, l.x, l.y, 10);
        audio.play('sfx-goo-splat', { volume: 0.6 }, 0.1);
        continue;
      }
      if (l.tomato) {
        this.crumble('tomato', l.x, l.y, 26);
        this.seeds(l.x, l.y, 8, 230 * T.tacoFoodSpeed);
      } else {
        this.addPuddle(l.x, l.y);
        this.fx.goo.explode(24, l.x, l.y);
      }
      audio.play('sfx-goo-splat');
      if (T.gooSplatHurts && Math.hypot(s.x - l.x, s.y - l.y) < R * 0.55) this.killShip();
      if (!this.lobs.length) break; // the ship's respawn may have cleared the rest
    }

    this.stuck -= dt;
    for (const p of this.puddles) {
      p.life -= dt;
      p.img.setAlpha(Phaser.Math.Clamp(p.life / 1.2, 0, 0.85));
      if (s.alive && p.life > 0.4 && Math.hypot(s.x - p.x, s.y - p.y) < R) {
        this.stuck = 0.35;
        this.stuckIn = p.cheese ? 0xffd95a : 0x9cff5a;
      }
      if (p.life <= 0) p.img.destroy();
    }
    this.puddles = this.puddles.filter((p) => p.life > 0);
    if (s.burn > 0) s.img.setTint(0xff8a4a).setTintMode(Phaser.TintModes.MULTIPLY);
    else if (this.stuck > 0 && s.alive) s.img.setTint(this.stuckIn).setTintMode(Phaser.TintModes.MULTIPLY);
    else s.img.clearTint();
  }

  private addPuddle(x: number, y: number, cheese = false) {
    const img = fit(this.add.image(x, y, cheese ? 'cheese-puddle' : 'goo-puddle'), T.gooPuddleRadius * 2.2).setDepth(-20).setAngle(rand(0, 360));
    this.puddles.push({ img, x, y, life: cheese ? T.cheeseSeconds : T.gooPuddleSeconds, cheese });
  }

  /** Big Goo at 0 health: it bursts into two smaller, faster halves. They don't split again. */
  private splitGoo(b: Boss) {
    const hp = Math.ceil(this.bossHealth(T.gooSplitHpPct));
    const { x, y } = b;
    const r = b.r * 0.62;
    this.removeBoss(b);
    for (const side of [-1, 1]) {
      const h = this.makeBoss('goo', true, Phaser.Math.Clamp(x + side * r * 0.7, r, FIELD_W - r), y, r, hp);
      h.entering = false;
      h.shield = 0.9;
      h.vx = side * 520;
      h.vy = -140;
      h.bar = side < 0 ? 0 : 1;
      h.barfIndex = Math.min(1, b.barfIndex);
    }
    this.freeze = 0.14;
    this.addScore(250 * this.level);
    this.fx.goo.explode(90, x, y);
    this.cameras.main.shake(500, 0.01);
    audio.play('sfx-goo-split');
    this.floatText(x, y - r - 30, 'IT SPLIT!', '#c8ff4a', 34);
  }

  /** The first half dies: a smaller pop, and the fight goes on. */
  private popHalf(b: Boss) {
    b.dying = 0.9;
    this.endSpecial(b);
    b.pausing = 0;
    b.img.clearTint();
    this.addScore(100 * this.level);
    this.floatText(b.x, b.y - b.r - 10, 'ONE DOWN!', '#c8ff4a', 28);
    audio.play('sfx-goo-split');
  }

  private hitBoss(b: Boss, dmg: number, x: number, y: number) {
    if (b.dying > 0 || b.entering || b.shield > 0) return;
    if (b.taco?.guarded) {
      this.fx.spark.explode(4, x, y);
      audio.play('sfx-block', {}, 0.05);
      return;
    }
    // The foil Taco can't be finished off before it has poured out its ingredients
    const floor = b.taco?.helpings.length ? (b.maxHp * T.tacoPourAtPct) / 100 : 0;
    b.hp = Math.max(floor, b.hp - dmg);
    // With its core exposed, the Mothership lights up pink with every hit
    b.flash = b.core ? 0.09 : 0.05;
    b.flashColor = b.core ? HIT_PINK : HIT_WHITE;
    this.fx.spark.explode(4, x, y);
    audio.play(b.plate && Math.random() < 0.3 ? 'sfx-armor-hit' : 'sfx-boss-hit', {}, 0.06);
    if (b.kind === 'original' && !b.rage && b.hp > 0 && b.hp <= b.maxHp / 2) this.enrage(b);
    if (b.kind === 'mothership' && !b.core && b.hp > 0 && b.hp <= b.maxHp / 2) this.blowArmor(b);
    if (b.kind === 'zombipede') this.shrinkPede(b);
    if (b.taco && !b.rage && b.hp > 0 && b.hp <= b.maxHp / 2) this.crackShell(b, b.taco);
    if (b.taco && floor > 0 && b.hp <= floor) this.startPour(b, b.taco);
    if (b.hp > 0) return;
    if (b.kind === 'goo' && !b.small) this.splitGoo(b);
    else if (this.bosses.some((o) => o !== b && !o.dying)) this.popHalf(b);
    else this.killBoss(b);
  }

  private killBoss(b: Boss) {
    b.dying = 2.5;
    this.endSpecial(b);
    b.wormhole = null;
    this.stopSpin(b);
    if (b.taco && this.ship.burn > 0) {
      this.ship.burn = 0; // just in time
      this.floatText(this.ship.x, this.ship.y - 50, 'FIRE\'S OUT!', '#8fd0ff', 26);
    }
    this.freeze = 0.14;
    b.pausing = 0;
    b.img.clearTint();
    this.addScore(500 * this.level);
    this.bossesBeaten++;
    const gained = this.lives < T.maxLives;
    this.lives = Math.min(T.maxLives, this.lives + 1);
    this.bossLasers.forEach((l) => l.img.destroy());
    this.bossLasers = [];
    this.clearLobs();
    this.clearPods(true);
    this.clearSpits();
    b.beam = 'off';
    b.charge = 'off';
    this.puddles.forEach((p) => (p.life = Math.min(p.life, 0.5)));
    this.cameras.main.shake(2400, 0.006);
    audio.play('sfx-boss-die');
    this.floatText(b.x, b.y - b.r - 20, gained ? 'BOSS DEFEATED!  +1 LIFE' : 'BOSS DEFEATED!', '#ffd84a', 30);
  }

  // ── Shots & collisions ──────────────────────────────────────────────────────

  private updateShots(dt: number) {
    for (const list of [this.lasers, this.bossLasers, this.spits]) {
      for (const l of list) {
        const x0 = l.x, y0 = l.y;
        if (l.seek) this.steerMissile(l, dt);
        if (l.hunt !== undefined) this.steerEye(l, dt);
        if (l.food) this.moveFood(l, l.food, dt);
        l.x += l.vx * dt;
        l.y += l.vy * dt;
        const yours = list === this.lasers;
        if (T.islandShots === 'stop' || l.food?.covered) this.stopAtIsland(l, x0, y0, yours);
        else if (T.islandShots === 'bounce' && !l.seek && (yours || T.bossShotsBounce)) this.bounce(l, x0, y0, yours);
        l.img.setPosition(l.x, l.y);
        if (l.x < -30 || l.x > FIELD_W + 30 || l.y < -30 || l.y > FIELD_H + 30) l.dead = true;
      }
    }
    this.prune();
    this.drawBounced(dt);
  }

  /** The islands work as cover: shots end there. Homing missiles and eyeballs still find their way around. */
  private stopAtIsland(l: Shot, x0: number, y0: number, yours: boolean) {
    if (l.seek || l.hunt !== undefined || l.food?.kind === 'sauce') return;
    const hit = this.dimension.hitTest(x0, y0, l.x, l.y);
    if (!hit || this.bosses.some((b) => !b.dying && this.bossDist(b, hit.x, hit.y) < 6)) return;
    l.dead = true;
    if (l.food) this.crumble(l.food.kind, hit.x, hit.y, 7);
    else this.fx.spark.explode(5, hit.x, hit.y);
    audio.play('sfx-block', { volume: l.food ? 0.4 : 1 }, 0.08);
    if (yours) this.popAlien(hit.island, hit.x, hit.y);
  }

  /** Bounced shots are the ones that catch you out, so they fly as bright comets, with a flash where they bounced. */
  private drawBounced(dt: number) {
    const g = this.bounceGfx.clear();
    for (const p of this.glints) {
      p.t += dt / 0.28;
      const k = Math.min(1, p.t);
      g.lineStyle(5 * (1 - k) + 1, p.color, 1 - k).strokeCircle(p.x, p.y, 6 + 22 * k);
      g.fillStyle(0xffffff, 1 - k).fillCircle(p.x, p.y, 9 * (1 - k));
    }
    this.glints = this.glints.filter((p) => p.t < 1);
    const beat = 1 + 0.16 * Math.sin(this.time0 * 32);
    for (const list of [this.lasers, this.bossLasers, this.spits]) {
      const yours = list === this.lasers;
      if (yours && !T.mirrorShotsHurt) continue;
      for (const l of list) {
        if (!l.from || l.hunt !== undefined || l.food) continue;
        const v = Math.hypot(l.vx, l.vy) || 1, ux = l.vx / v, uy = l.vy / v;
        const tail = Math.min(yours ? 36 : 46, Math.hypot(l.x - l.from.x, l.y - l.from.y)); // never past the corner it turned
        const r = (yours ? 5.5 : 9) * beat;
        const comet = (color: number, size: number, len: number) => {
          g.fillStyle(color).fillCircle(l.x, l.y, size);
          g.fillTriangle(l.x - uy * size, l.y + ux * size, l.x + uy * size, l.y - ux * size, l.x - ux * len, l.y - uy * len);
        };
        comet(0x0a0f1c, r + 3, tail + 6);
        comet(yours ? 0xff2f9e : 0xff5a1f, r, tail);
        comet(0xffffff, r * 0.5, tail * 0.45);
      }
    }
  }

  /** Mirror islands: shots reflect off the edges. When it's yours, an alien may climb out of the nearest hole. */
  private bounce(l: Shot, x0: number, y0: number, yours: boolean) {
    const hit = this.dimension.hitTest(x0, y0, l.x, l.y);
    if (!hit) return;
    // An island drifting behind the boss doesn't shield it
    if (this.bosses.some((b) => !b.dying && this.bossDist(b, hit.x, hit.y) < 6)) return;
    if (++l.bounces > 4) {
      l.dead = true;
      return;
    }
    const slow = l.bounces > 1 ? 1 : yours ? T.mirrorShotSpeed : T.bossBounceSpeed;
    const dot = l.vx * hit.nx + l.vy * hit.ny;
    l.vx = (l.vx - 2 * dot * hit.nx) * slow;
    l.vy = (l.vy - 2 * dot * hit.ny) * slow;
    l.x = hit.x + hit.nx * 2;
    l.y = hit.y + hit.ny * 2;
    l.from = { x: hit.x, y: hit.y };
    this.glints.push({ x: hit.x, y: hit.y, t: 0, color: yours ? 0xff2f9e : 0xff8a3a });
    this.fx.spark.explode(5, hit.x, hit.y);
    audio.play('sfx-mirror', {}, 0.05);
    if (!yours) return;
    l.img.setRotation(Math.atan2(l.vx, -l.vy));
    if (T.mirrorShotsHurt) l.img.setTint(0xff4fc3).setTintMode(Phaser.TintModes.FILL);
    this.popAlien(hit.island, hit.x, hit.y);
  }

  private popAlien(island: Island, x: number, y: number) {
    if (this.state !== 'playing' || island.cooldown > 0 || this.level < T.alienFromLevel) return;
    if (!this.bosses.some((b) => !b.dying)) return; // or you'd never be done cleaning up
    if (this.zombies.filter((z) => z.alien).length >= T.alienMax) return;
    island.cooldown = T.alienCooldown;
    const h = this.dimension.nearestHole(island, x, y);
    const z = this.addZombie(h.x, h.y, 'alien', false, rand(-60, 60), -200);
    z.launch = 0.5;
    this.fx.purple.explode(18, h.x, h.y);
    audio.play('sfx-alien');
  }

  private prune() {
    const keep = (l: Shot) => {
      if (l.dead) {
        l.img.destroy();
        if (l.volley && --l.volley.left === 0 && this.training) {
          this.training.volleys++;
          if (l.volley.hit) this.training.hits++;
        }
      }
      return !l.dead;
    };
    this.lasers = this.lasers.filter(keep);
    this.bossLasers = this.bossLasers.filter(keep);
    this.spits = this.spits.filter(keep);
  }

  private collide() {
    for (const l of this.lasers) {
      for (const p of this.spits) {
        if (l.dead || p.dead || Math.hypot(l.x - p.x, l.y - p.y) > (p.food ? p.food.r + 6 : 20)) continue;
        l.dead = true;
        if (p.food) {
          this.hitFood(p, p.food, l.x, l.y);
          continue;
        }
        p.dead = true;
        if (l.volley) l.volley.hit = true;
        this.fx.goo.explode(10, p.x, p.y);
      }
      for (const z of this.zombies) {
        if (!z.alive || l.dead || z.hypno > 0) continue; // your shots pass through zombies on your side
        if ((l.x - z.x) ** 2 + (l.y - z.y) ** 2 < (z.r + 3) ** 2) {
          l.dead = true;
          if (l.volley) l.volley.hit = true;
          if (this.blocked(z, l)) {
            this.fx.spark.explode(5, l.x, l.y);
            audio.play('sfx-block', {}, 0.05);
            if (--z.door <= 0) {
              this.fx.spark.explode(20, l.x, l.y);
              audio.play('sfx-suit-break');
              this.dropParts(z);
            }
            continue;
          }
          this.hitZombie(z, l.seek ? T.missileHits : 1, l.x, l.y);
        }
      }
      for (const o of this.rocks) {
        if (l.dead || !o.alive || Math.hypot(l.x - o.x, l.y - o.y) > o.r) continue;
        l.dead = true;
        this.hitRock(o, l.seek ? T.missileHits : 1, l.x, l.y);
      }
      for (const p of this.pods) {
        if (l.dead || p.t >= 1 || Math.hypot(l.x - p.x, l.y - p.y) > 24) continue;
        l.dead = true;
        this.popPod(p, true);
      }
      for (const b of this.bosses) {
        if (l.dead || b.dying || b.lift || this.bossDist(b, l.x, l.y) >= 0) continue;
        l.dead = true;
        this.hitBoss(b, (b.core ? T.motherCoreDamage : 1) * (b.plate ? T.bossArmor : 1), l.x, l.y);
        if (b.beam === 'on') {
          // Green: this one helps to break the beam
          b.flash = 0.09;
          b.flashColor = HIT_GREEN;
          if (--b.beamHits <= 0) this.breakBeam(b);
        }
      }
    }
    this.prune();

    const s = this.ship;
    if (!s.alive) return;
    const hr = SIZES.shipHitR;
    const danger = T.mirrorShotsHurt ? [...this.bossLasers, ...this.spits, ...this.lasers.filter((l) => l.bounces > 0)] : [...this.bossLasers, ...this.spits];
    for (const l of danger) {
      if (Math.hypot(l.x - s.x, l.y - s.y) < hr + (l.food ? l.food.r * 0.7 : l.bounces > 0 ? 3 : 6)) {
        l.dead = true;
        if (l.food?.kind === 'sauce') this.ignite(l.x, l.y);
        else this.killShip('spitter');
        return;
      }
    }
    for (const z of this.zombies) {
      if (z.alive && z.hypno <= 0 && Math.hypot(z.x - s.x, z.y - s.y) < z.r + hr - 4) {
        if (this.bossBeaten()) this.killZombie(z); // now you can ram them. Otherwise an alien would just sit on top of the ship
        else if (z.kind !== 'sauce') this.killShip(z.kind);
        else if (this.canDie()) {
          this.ignite(z.x, z.y);
          this.killZombie(z);
        }
        return;
      }
    }
    if (this.rocks.some((o) => o.alive && Math.hypot(o.x - s.x, o.y - s.y) < o.r * 0.92 + hr - 4)) return this.killShip();
    if (this.bosses.some((b) => !b.dying && !b.lift && b.shield <= 0 && this.bossDist(b, s.x, s.y) < hr - 6)) this.killShip();
  }

  // ── Ammo recharge ───────────────────────────────────────────────────────────

  private updateRecharge(dt: number) {
    if (this.ammo >= T.rechargeBelow) {
      this.rechargeTimer = 0;
      return;
    }
    this.rechargeTimer += dt;
    if (this.rechargeTimer >= T.rechargeSeconds) {
      this.rechargeTimer = 0;
      this.ammo += T.rechargeAmount;
      this.floatText(this.ship.x, this.ship.y - 50, `+${T.rechargeAmount} AMMO`, '#66ffcc');
    }
  }

  // ── Power-up pickups ────────────────────────────────────────────────────────

  /** Training only. Real runs follow a schedule (nextPowerUp). */
  private randomPickup(): PickupKind | null {
    const r = Math.random();
    if (r < T.cheeseburgerChance && !this.isMaxed('cheeseburger')) return 'cheeseburger';
    if (r < T.cheeseburgerChance + T.hypnoChance && !this.isMaxed('hypno')) return 'hypno';
    const useful = COMMON.filter((k) => !this.isMaxed(k));
    return useful.length ? pick(useful) : null;
  }

  /** You have as many as you can carry, so another one would do nothing. */
  private isMaxed(kind: PickupKind): boolean {
    switch (kind) {
      case 'speed': return this.speedStacks >= T.maxSpeedStacks;
      case 'multishot': return this.multiStacks >= T.maxMultiStacks;
      case 'hammer': return this.hammers >= 9;
      case 'hypno': return this.hypnos >= 9;
      case 'life': return this.lives >= T.maxLives;
      case 'cheeseburger': return KINDS.every((k) => this.isMaxed(k));
      default: return false;
    }
  }

  /** What you should find by now, if you don't have it yet. `early` allows one that isn't due yet (see supply.ts). */
  private nextPowerUp(early = 0): Supplied | null {
    const floating = (k: Kind) => this.pickups.filter((p) => !p.dead && (p.kind === k || p.kind === 'cheeseburger')).length;
    const speed = this.speedStacks + floating('speed'), multishot = this.multiStacks + floating('multishot');
    return this.supply.next(this.level - 1 + this.wave / 6, { speed: speed - this.picked.speed, multishot: multishot - this.picked.multishot * (1 - T.multiPickCounts) },
      {
        speed: speed >= T.maxSpeedStacks, multishot: multishot >= T.maxMultiStacks, hammer: this.isMaxed('hammer'),
        hypno: this.isMaxed('hypno'), life: this.isMaxed('life'), cheeseburger: this.isMaxed('cheeseburger'),
      }, early);
  }

  /** Zombies still to beat in this wave, on screen or on their way. */
  private zombiesLeft() {
    return this.zombies.filter((z) => z.alive && !z.alien && z.hypno <= 0).length + this.groups.reduce((n, g) => n + g.kinds.length, 0);
  }

  private pickupLife() {
    return this.math ? T.mathPickupLifetime : T.pickupLifetime;
  }

  private addPickup(kind: PickupKind, x: number, y: number, vx: number, vy: number, crosses: boolean, life = this.pickupLife()) {
    const img = fit(this.add.image(x, y, `powerup-${kind}`), SIZES.pickupR * 2).setDepth(5);
    // Dropped ones float off toward the far side, so there's time to get there. Spilled ones float around in any direction
    const a = Math.random() * Math.PI * 2;
    const cx = crosses ? (this.math ? T.mathDropDriftSpeed : T.dropDriftSpeed) * (x < FIELD_W / 2 ? 1 : -1) : Math.cos(a) * T.spillDriftSpeed;
    const cy = crosses ? 0 : Math.sin(a) * T.spillDriftSpeed;
    this.pickups.push({ img, kind, x, y, vx, vy, cx, cy, life, crosses, dead: false, t: Math.random() * 6 });
  }

  /** Bursts power-ups out in a pile that spreads wider the more there are. */
  private spill(kinds: PickupKind[], x: number, y: number, life = this.pickupLife()) {
    // Keep the pile's middle away from the walls so it doesn't get squashed flat
    const reach = kinds.length > 1 ? 32 * Math.sqrt(kinds.length) : 0;
    const cx = Phaser.Math.Clamp(x, 20 + reach, FIELD_W - 20 - reach), cy = Phaser.Math.Clamp(y, 20 + reach, FIELD_H - 20 - reach);
    const start = Math.random() * Math.PI * 2;
    Phaser.Utils.Array.Shuffle([...kinds]).forEach((kind, i) => {
      const a = start + i * 2.4; // golden angle: evenly spread
      const d = kinds.length > 1 ? 32 * Math.sqrt(i + 0.5) : 0;
      // Pickups slow down so that they travel half their starting speed
      this.addPickup(kind, x, y, (cx + Math.cos(a) * d - x) * 2, (cy + Math.sin(a) * d - y) * 2, false, life);
    });
  }

  /** Rare pickup: +1 of every power-up. Parts that are already maxed are worth +100 each. */
  private eatCheeseburger(x: number, y: number) {
    audio.play('sfx-cheeseburger');
    let bonus = 0;
    for (const k of KINDS) if (!this.applyPowerUp(k, false)) bonus += 100;
    bonus = this.addScore(bonus);
    this.floatText(x, y - 34, 'CHEESEBURGER!', '#ffd84a', 30);
    this.time.delayedCall(250, () => this.floatText(x, y - 4, bonus ? `ONE OF EVERYTHING  +${bonus}` : 'ONE OF EVERYTHING', '#ffffff', 18));
    this.fx.spark.explode(40, x, y);
    this.fx.fire.explode(20, x, y);
    this.cameras.main.flash(150, 255, 216, 74);
  }

  /** Training and boss fights go by the clock, regular waves by how much of the wave is beaten (killZombie). */
  private updateFloaters(dt: number) {
    if (!this.training && this.wave < 6) return;
    this.floaterTimer -= dt;
    if (this.floaterTimer > 0) return;
    this.floaterTimer = this.training ? T.trainFloaterSeconds * rand(0.7, 1.3) : rand(T.floaterMinSeconds, T.floaterMaxSeconds);
    const kind = this.training ? this.randomPickup() : this.nextPowerUp();
    if (kind) this.floatIn(kind);
  }

  private floatIn(kind: PickupKind) {
    const left = Math.random() < 0.5;
    const v = this.math ? T.mathFloaterSpeed : T.floaterSpeed;
    this.addPickup(kind, left ? -30 : FIELD_W + 30, rand(140, FIELD_H - 140), left ? v : -v, 0, true);
    const p = this.pickups[this.pickups.length - 1];
    p.cx = p.vx;
  }

  private updatePickups(dt: number) {
    const s = this.ship;
    for (const p of this.pickups) {
      if (p.kind !== 'life' && this.isMaxed(p.kind)) {
        // You just maxed that one out, so the others of its kind fizzle out
        p.dead = true;
        this.fx.spark.explode(8, p.x, p.y);
        continue;
      }
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt + (p.crosses ? Math.sin(p.t * 3) * 40 * dt : 0);
      if (p.kind === 'taco') this.flyTacoHome(p, dt);
      else {
        p.vx += (p.cx - p.vx) * 2 * dt;
        p.vy += (p.cy - p.vy) * 2 * dt;
        p.y = Phaser.Math.Clamp(p.y, 20, FIELD_H - 20);
        if (p.crosses) {
          if (p.x < -60 || p.x > FIELD_W + 60) p.dead = true;
        } else {
          p.life -= dt;
          if (p.life <= 0) p.dead = true;
          p.x = Phaser.Math.Clamp(p.x, 20, FIELD_W - 20);
          // Turn around at the edges
          if (p.x <= 20 || p.x >= FIELD_W - 20) p.cx = Math.abs(p.cx) * (p.x <= 20 ? 1 : -1);
          if (p.y <= 20 || p.y >= FIELD_H - 20) p.cy = Math.abs(p.cy) * (p.y <= 20 ? 1 : -1);
        }
      }
      p.img.setPosition(p.x, p.y).setScale(p.img.scale).setAlpha(!p.crosses && p.life < 2 && Math.sin(p.t * 20) > 0 ? 0.3 : 1);
      p.img.setAngle(Math.sin(p.t * 2) * 10);
      if (s.alive && !p.dead && Math.hypot(p.x - s.x, p.y - s.y) < SIZES.pickupR + SIZES.shipHitR + 8) {
        p.dead = true;
        if (p.kind === 'taco') {
          this.eatTaco();
          continue;
        }
        if (p.kind === 'cheeseburger') {
          this.eatCheeseburger(p.x, p.y);
          continue;
        }
        const ok = this.applyPowerUp(p.kind);
        const names: Record<Gain, string> = { life: '+1 LIFE!', speed: '+SPEED', multishot: '+MULTI-SHOT', hammer: isTouch() ? '+HAMMER' : '+HAMMER (press F)', hypno: isTouch() ? '+HYPNO RING' : '+HYPNO RING (press G)' };
        if (ok && p.kind === 'life') {
          this.floatText(p.x, p.y - 34, names.life, '#ff6b85', 34);
          this.cameras.main.flash(150, 255, 77, 109);
        } else if (ok) this.floatText(p.x, p.y - 30, names[p.kind], '#ffd84a');
        else {
          this.floatText(p.x, p.y - 30, `MAXED!  +${this.addScore(100)}`, '#ffd84a');
        }
        this.fx.spark.explode(16, p.x, p.y);
      }
    }
    this.pickups = this.pickups.filter((p) => {
      if (p.dead) p.img.destroy();
      return !p.dead;
    });
  }

  // ── Hammer ──────────────────────────────────────────────────────────────────

  /** Smashes up to 10 random zombies (or asteroids) on screen. The boss counts as one target. */
  private useHammer() {
    if (this.paused || this.countdown || this.hammers <= 0 || this.state !== 'playing' || !this.ship.alive) return;
    const onScreen = (x: number, y: number) => x > -10 && x < FIELD_W + 10 && y > -10 && y < FIELD_H + 10;
    const zs = Phaser.Utils.Array.Shuffle(this.zombies.filter((z) => z.alive && z.hypno <= 0 && onScreen(z.x, z.y)));
    const bs = this.bosses.filter((b) => !b.dying && !b.entering && !this.protectedNow(b));
    const os = this.rocks.filter((o) => o.alive && onScreen(o.x, o.y)).sort((a, b) => b.r - a.r); // biggest first
    const targets: (Zombie | Boss | Rock)[] = [...bs, ...zs, ...os].slice(0, T.hammerTargets);
    if (targets.length === 0) {
      this.floatText(this.ship.x, this.ship.y - 50, 'NOTHING TO SMASH', '#aabbcc');
      return;
    }
    this.hammers--;
    targets.forEach((t, i) => this.time.delayedCall(i * 90, () => this.smash(t)));
  }

  private smash(t: Zombie | Boss | Rock) {
    const isBoss = 'maxHp' in t;
    if (isBoss ? t.dying > 0 || !this.bosses.includes(t) : !t.alive) return;
    const size = isBoss ? 200 : 80;
    const h = fit(this.add.image(t.x, t.y - size * 0.6, 'hammer'), size).setDepth(30).setAngle(-70);
    this.tweens.add({
      targets: h, angle: 15, y: t.y - size * 0.1, duration: 130, ease: 'Quad.in',
      onComplete: () => {
        const ring = this.add.image(t.x, t.y, 'ring').setDepth(29).setTint(0xd9a6ff).setScale(0.3);
        this.tweens.add({ targets: ring, scale: isBoss ? 4 : 2, alpha: 0, duration: 300, onComplete: () => ring.destroy() });
        this.tweens.add({ targets: h, alpha: 0, duration: 250, delay: 80, onComplete: () => h.destroy() });
        this.fx.purple.explode(20, t.x, t.y);
        this.cameras.main.shake(90, 0.008);
        audio.play('sfx-hammer', {}, 0.05);
        if (!('kind' in t)) this.breakRock(t, true);
        else if (isBoss) this.hitBoss(t as Boss, Math.ceil(((t as Boss).maxHp * this.hammerPct(t as Boss)) / 100), t.x, t.y);
        else if ((t as Zombie).alive) this.killZombie(t as Zombie);
      },
    });
  }

  // ── Zombipede ───────────────────────────────────────────────────────────────

  /** The head slithers around the ship, and every few seconds it stops, shakes and charges. */
  private crawl(b: Boss, dt: number) {
    const s = this.ship;
    const boost = (b.rage ? T.pedeRageSpeed : 1) * b.pace;
    const toShip = Math.atan2(s.y - b.y, s.x - b.x);
    const steer = (goal: number, rate: number) => {
      b.heading += Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(goal - b.heading), -rate * dt, rate * dt);
    };
    const go = (angle: number, speed: number) => {
      b.x += Math.cos(angle) * speed * dt;
      b.y += Math.sin(angle) * speed * dt;
    };
    b.chargeTimer -= dt;

    if (b.charge === 'warn') {
      steer(toShip, 9);
      if (b.chargeTimer <= 0) {
        b.charge = 'dash';
        b.chargeTimer = 1;
        audio.play('sfx-lunge');
      }
    } else if (b.charge === 'dash') {
      go(b.heading, T.pedeChargeSpeed);
      const wall = b.x < b.r || b.x > FIELD_W - b.r || b.y < b.r || b.y > FIELD_H - b.r;
      if (wall || b.chargeTimer <= 0) {
        if (wall) this.cameras.main.shake(180, 0.008);
        b.charges--;
        b.charge = b.charges > 0 && s.alive ? 'warn' : 'off';
        b.chargeTimer = b.charge === 'warn' ? 0.6 : (T.pedeChargeSeconds * rand(0.6, 1.3)) / b.pace;
        if (b.charge === 'warn') audio.play('sfx-pede-charge');
      }
    } else {
      // Circle around the ship in loops that keep changing size and direction, wiggling along the way
      b.goalTimer -= dt;
      if (b.goalTimer <= 0) {
        b.goalTimer = rand(1.4, 3.4);
        b.goal = { x: rand(200, 350), y: rand(170, 280) };
        if (Math.random() < 0.45) b.orbitDir = b.orbitDir === 1 ? -1 : 1;
      }
      b.orbit += b.orbitDir * 0.95 * dt;
      const gx = (s.alive ? s.x : FIELD_W / 2) + Math.cos(b.orbit) * b.goal.x;
      const gy = (s.alive ? s.y : FIELD_H / 2) + Math.sin(b.orbit) * b.goal.y;
      const goal = Math.atan2(Phaser.Math.Clamp(gy, 90, FIELD_H - 90) - b.y, Phaser.Math.Clamp(gx, 90, FIELD_W - 90) - b.x);
      steer(goal, T.pedeTurn);
      go(b.heading + Math.sin(this.time0 * 5) * 0.55, T.pedeSpeed * boost);
      if (b.chargeTimer <= 0 && s.alive) {
        b.charge = 'warn';
        b.chargeTimer = 0.9;
        b.charges = b.rage ? 2 : 1;
        audio.play('sfx-pede-charge');
      }
    }
    b.x = Phaser.Math.Clamp(b.x, b.r, FIELD_W - b.r);
    b.y = Phaser.Math.Clamp(b.y, b.r, FIELD_H - b.r);
  }

  /** Lays the body out along the path the head took. */
  private followHead(b: Boss) {
    const GAP = 40;
    if (b.dying > 0) {
      // Bursts piece by piece, from the tail up
      while (b.segs.length > (b.dying / 2.5) * T.pedeSegments) this.popSegment(b);
    }
    if (b.trail[0].x !== b.x || b.trail[0].y !== b.y) b.trail.unshift({ x: b.x, y: b.y });
    let at = 0; // index into the trail
    let walked = 0;
    b.segs.forEach((seg, i) => {
      const want = (i + 1) * GAP + 14;
      while (at < b.trail.length - 2) {
        if (b.trail[at].jump) { // through the wormhole: no distance at all
          at++;
          continue;
        }
        const len = Math.hypot(b.trail[at + 1].x - b.trail[at].x, b.trail[at + 1].y - b.trail[at].y);
        if (walked + len >= want) break;
        walked += len;
        at++;
      }
      const p = b.trail[at], q = b.trail[at + 1];
      const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const k = Math.min(1, (want - walked) / len);
      seg.x = p.x + (q.x - p.x) * k;
      seg.y = p.y + (q.y - p.y) * k;
      const frame = Math.sin(this.time0 * 16 + i * 1.3) > 0 ? altFrame(segmentKey(b)) : segmentKey(b);
      if (seg.img.texture.key !== frame) seg.img.setTexture(frame);
      seg.img.setPosition(seg.x, seg.y).setRotation(Math.atan2(p.y - q.y, p.x - q.x));
      if (b.flash > 0) seg.img.setTint(0x555555).setTintMode(Phaser.TintModes.ADD);
      else if (b.pausing > 0) seg.img.setTint(0xd9a0ff).setTintMode(Phaser.TintModes.MULTIPLY);
      else seg.img.clearTint();
    });
    b.trail.length = Math.min(b.trail.length, at + 60);
    if (b.wormhole?.used && !b.trail.some((p, i) => p.jump && i <= at)) b.wormhole = null; // the tail is through
    this.drawWormhole(b);

    if (b.charge === 'warn') this.showAim(b);
  }

  private popSegment(b: Boss) {
    const seg = b.segs.pop();
    if (!seg) return;
    this.fx.goo.explode(22, seg.x, seg.y);
    this.fx.purple.explode(10, seg.x, seg.y);
    audio.play('sfx-pede-pop', {}, 0.08);
    seg.img.destroy();
  }

  /** It loses tail pieces as its health drops, and gets faster and meaner below half. */
  private shrinkPede(b: Boss) {
    const want = Math.max(2, Math.ceil((b.hp / b.maxHp) * T.pedeSegments));
    while (b.hp > 0 && b.segs.length > want) this.popSegment(b);
    if (!b.rage && b.hp > 0 && b.hp <= b.maxHp / 2) this.enrage(b);
  }

  /** The Original and the Zombipede at half health. */
  private enrage(b: Boss) {
    b.rage = true;
    b.calm = 0;
    this.floatText(b.x, b.y - b.r - 20, 'NOW IT\'S MAD!', '#ff8866', 30);
    audio.play('sfx-scream');
  }

  /** Three body pieces spit goo at the ship at once. */
  private spitVolley(b: Boss) {
    // One each from the front, middle and back, from a piece with a clear shot if there is one
    const n = Math.min(3, b.segs.length);
    for (let i = 0; i < n; i++) {
      const part = b.segs.slice(Math.floor((i * b.segs.length) / n), Math.floor(((i + 1) * b.segs.length) / n))
        .filter((o) => o.x > 0 && o.x < FIELD_W && o.y > 0 && o.y < FIELD_H);
      const clear = part.filter((o) => this.dimension.clear(o.x, o.y, this.ship.x, this.ship.y));
      const seg = pick(clear.length ? clear : part);
      if (seg) this.spit(seg.x, seg.y, 235);
    }
  }

  // ── The Taco ────────────────────────────────────────────────────────────────

  /** Can't be hurt right now: Big Goo's fresh halves, and the empty Taco until its ingredients are gone. */
  private protectedNow(b: Boss) {
    return b.shield > 0 || !!b.taco?.guarded;
  }

  private updateTaco(b: Boss, k: TacoState, dt: number) {
    const s = this.ship;
    const quick = b.pace * (b.rage ? T.tacoRage : 1);
    const calm = k.step === 'rest' || k.step === 'windup' || k.step === 'barf';
    let size = 1, shake = 0;
    k.timer -= dt * (k.step === 'rest' ? quick * (k.guarded ? 0.5 : 1) : 1);
    k.mouth -= dt;
    if (!k.guarded) k.spinIn -= dt * quick;
    if (k.guarded) this.countIngredients(b, k);

    if (calm) {
      // The full Taco drifts around up high and throws. The empty shell has to come after you itself
      if (k.empty && !k.guarded) this.prowl(b, s.alive && Math.hypot(s.x - b.x, s.y - b.y) < T.zombieAggroDist * 2, dt);
      else this.hover(b, quick, dt);
      b.img.rotation = Phaser.Math.Angle.Wrap(b.img.rotation) * (1 - Math.min(1, dt * 9));
    }

    if (k.step === 'pour') {
      shake = this.pourOut(b, k);
    } else if (k.step === 'rest' && k.timer <= 0 && s.alive) {
      if (k.spinIn <= 0) {
        k.step = 'spinWarn';
        k.timer = 1;
        if (k.spins === 0) this.floatText(FIELD_W / 2, FIELD_H * 0.6, 'HIDE BEHIND A CHIP!', '#ffd45a', 34);
        const rate = Math.pow(2, (-T.barfStingerSemitones * k.spins) / 12);
        audio.play('sfx-barf-stinger', { rate });
      } else {
        k.barf = nextBarf(k, b.rage);
        if (k.barf === 'sauce' && this.spits.some((l) => l.food?.kind === 'sauce')) k.barf = 'tomato'; // one bottle at a time
        k.step = 'windup';
        k.timer = T.tacoWindup / Math.min(1.5, quick);
        k.snack?.destroy();
        k.snack = this.add.image(b.x, b.y, `food-${k.barf === 'mix' ? 'lettuce' : k.barf}`).setDepth(12.3);
      }
    } else if (k.step === 'windup') {
      // Opens wide, with the food that's coming swelling up in its mouth
      const p = Phaser.Math.Clamp(1 - k.timer / T.tacoWindup, 0, 1);
      size = 1 + 0.05 * Math.sin(this.time0 * 28);
      k.mouth = 0.1;
      const [mx, my] = this.tacoMouth(b);
      if (k.snack) {
        if (k.barf === 'mix') k.snack.setTexture(`food-${['meatball', 'cheese', 'lettuce', 'tomato'][Math.floor(this.time0 * 14) % 4]}`);
        fit(k.snack.setPosition(mx, my).setAngle(Math.sin(this.time0 * 20) * 12), 20 + 46 * p);
      }
      if (k.timer <= 0) {
        k.snack?.destroy();
        k.snack = null;
        k.step = 'barf';
        k.timer = k.volley = 0;
      }
    } else if (k.step === 'barf' && k.timer <= 0) {
      const [n, gap] = volleys(k.barf, b.rage);
      this.barfFood(b, k.barf, k.volley++);
      k.mouth = 0.32;
      k.timer = gap;
      if (k.volley >= n) {
        k.step = 'rest';
        k.timer = T.tacoBarfSeconds * rand(0.8, 1.2);
      }
    } else if (k.step === 'spinWarn') {
      shake = 5;
      this.drawSwirl(b, k, 0.35 * (1 - k.timer));
      this.bumpChips(b, dt);
      if (k.timer <= 0) this.startSpin(b, k);
    } else if (k.step === 'spin') {
      size = 1.1;
      this.spin(b, k, dt);
    }

    const look = `${k.empty ? '-empty' : k.foil ? '-foil' : ''}${b.rage ? '-mad' : ''}`;
    const face = tacoKey(look, k.mouth > 0 ? '-open' : Math.sin(this.time0 * (b.rage ? 20 : 7)) > 0 ? '' : '-b');
    if (b.img.texture.key !== face) b.img.setTexture(face);
    if (b.flash > 0) {
      b.flash -= dt;
      b.img.setTint(0x777777).setTintMode(Phaser.TintModes.ADD);
    } else if (k.guarded) b.img.setTint(0xb4c0d4).setTintMode(Phaser.TintModes.MULTIPLY);
    else b.img.clearTint();
    b.img.setPosition(b.x + rand(-shake, shake), b.y + rand(-shake, shake));
    b.scale = b.baseScale * size;
  }

  private tacoMouth(b: Boss): [number, number] {
    return [b.x, b.y + b.r * 0.49];
  }

  /** Drifts from spot to spot in the upper part of the field. */
  private hover(b: Boss, quick: number, dt: number) {
    b.goalTimer -= dt;
    if (b.goalTimer <= 0 || Math.hypot(b.goal.x - b.x, b.goal.y - b.y) < 20) {
      b.goalTimer = rand(1.4, 2.6);
      const at = this.ship.alive ? this.ship.x : FIELD_W / 2;
      b.goal = {
        x: Phaser.Math.Clamp(at + rand(-0.32, 0.32) * FIELD_W, b.r * 1.3, FIELD_W - b.r * 1.3),
        y: rand(PHONE ? 135 : 185, FIELD_H * 0.42),
      };
    }
    const dx = b.goal.x - b.x, dy = b.goal.y - b.y, d = Math.hypot(dx, dy) || 1;
    const v = Math.min(260, b.speed * 0.9) * Math.min(1.3, quick) * Math.min(1, d / 80);
    b.gx += ((dx / d) * v - b.gx) * Math.min(1, dt * 3);
    b.gy += ((dy / d) * v - b.gy) * Math.min(1, dt * 3);
    b.x += b.gx * dt;
    b.y += b.gy * dt;
  }

  /** Throws one piece of food. */
  private throwFood(kind: FoodKind, x: number, y: number, a: number, speed: number, r: number, extra: Partial<Food> = {}) {
    const v = speed * T.tacoFoodSpeed;
    const food: Food = { kind, r, hp: kind === 'sauce' ? T.sauceHits : kind === 'meatball' && r > 18 ? 3 : 1, age: 0, spin: rand(-5, 5), flutter: 0, until: Infinity, ...extra };
    const img = fit(this.add.image(x, y, `food-${kind}`), r * (kind === 'sauce' ? 3.2 : 2.45)).setDepth(16);
    if (kind === 'seed') img.setRotation(a);
    this.spits.push({ img, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, dead: false, bounces: 0, food });
  }

  private seeds(x: number, y: number, n: number, speed: number) {
    const start = Math.random() * Math.PI;
    for (let i = 0; i < n; i++) this.throwFood('seed', x, y, start + (i / n) * Math.PI * 2, speed / T.tacoFoodSpeed, 8, { spin: 0 });
  }

  /** The five barfs, plus a mix once it's cracked, and shell splinters when there's nothing left inside. */
  private barfFood(b: Boss, barf: Barf, i: number) {
    const s = this.ship;
    const [x, y] = this.tacoMouth(b);
    const aim = Math.atan2(s.y - y, s.x - x), far = Math.hypot(s.x - x, s.y - y);
    if (barf === 'meatball') this.throwFood('meatball', x, y, aim + ((i % 3) - 1) * 0.14, 300, 25, { spin: 7, until: rand(0.8, 1.05) });
    if (barf === 'cheese') {
      for (let j = -1; j <= 1; j++) {
        this.throwFood('cheese', x, y, aim + j * 0.5 + (i ? 0.25 : 0), 360, 19, { until: Phaser.Math.Clamp(far / (360 * T.tacoFoodSpeed), 0.45, 1.4) * rand(0.8, 1.05) });
      }
    }
    if (barf === 'lettuce') for (let j = 0; j < 6; j++) this.throwFood('lettuce', x, y, aim + (j - 2.5) * 0.34 + (i % 2) * 0.17, 190, 18, { spin: 2, flutter: j * 1.1 });
    if (barf === 'tomato') {
      const near = [0, -150, 160, 40][i % 4];
      this.lobTomato(x, y, s.x + near + rand(-25, 25), s.y + (i % 4 ? rand(-90, 50) : 0));
    }
    if (barf === 'sauce') this.throwFood('sauce', x, y, aim, 190, 20, { spin: 0, until: T.sauceSeconds });
    if (barf === 'mix') {
      (['meatball', 'cheese', 'lettuce', 'tomato', 'lettuce'] as const).forEach((food, j) => this.throwFood(food, x, y, aim + (j - 2) * 0.32 + (i % 2) * 0.16, 300, food === 'meatball' ? 22 : 18,
        food === 'lettuce' ? { flutter: j } : food === 'tomato' ? {} : { until: rand(0.8, 1.2) }));
    }
    if (barf === 'chip') for (let j = -2; j <= 2; j++) this.throwFood('chip', x, y, aim + j * 0.27 + (i % 2) * 0.135, 290, 15, { spin: 6 });
    this.fx.fire.explode(8, x, y);
    this.cameras.main.shake(110, 0.004);
    if (i === 0) audio.play('sfx-barf');
    else audio.play(barf === 'tomato' ? 'sfx-goo-lob' : 'sfx-spit', {}, 0.05);
  }

  /** A ring marks where the tomato lands. */
  private lobTomato(x0: number, y0: number, tx: number, ty: number) {
    const x = Phaser.Math.Clamp(tx, 40, FIELD_W - 40), y = Phaser.Math.Clamp(ty, 40, FIELD_H - 40);
    const mark = this.add.image(x, y, 'ring').setDepth(4).setTint(0xff5a3a).setTintMode(Phaser.TintModes.FILL);
    const img = this.add.image(x0, y0, 'food-tomato').setDepth(18);
    this.lobs.push({ img, mark, x0, y0, x, y, t: 0, tomato: true });
  }

  private moveFood(l: Shot, f: Food, dt: number) {
    const s = this.ship;
    f.age += dt;
    if (f.kind === 'lettuce') {
      // Flutters across the way it's going
      const v = Math.hypot(l.vx, l.vy) || 1, w = Math.sin(f.age * 4.2 + f.flutter) * 170 * T.tacoFoodSpeed * dt;
      l.x -= (l.vy / v) * w;
      l.y += (l.vx / v) * w;
    }
    if (f.kind === 'sauce') {
      // Chases you, slowly at first, trailing fire
      const v = (180 + f.age * 25) * T.tacoFoodSpeed, d = Math.hypot(s.x - l.x, s.y - l.y) || 1;
      if (s.alive) {
        l.vx += (((s.x - l.x) / d) * v - l.vx) * Math.min(1, dt * 2.4);
        l.vy += (((s.y - l.y) / d) * v - l.vy) * Math.min(1, dt * 2.4);
      }
      l.img.setRotation(Math.sin(f.age * 9) * 0.3);
      if (Math.random() < dt * 40) this.fx.fire.explode(1, l.x + rand(-6, 6), l.y - 22);
      if (f.until - f.age < 1) l.img.setAlpha(Math.sin(f.age * 40) > 0 ? 0.4 : 1);
    } else if (f.kind !== 'seed') l.img.rotation += f.spin * dt;
    if (f.age < f.until) return;
    l.dead = true;
    if (f.kind === 'meatball') {
      this.crumble('meatball', l.x, l.y, 14);
      const a = Math.atan2(l.vy, l.vx);
      for (let i = -2; i <= 2; i++) this.throwFood('meatball', l.x, l.y, a + i * 0.5, 270, 12);
      audio.play('sfx-pede-pop', {}, 0.08);
    } else if (f.kind === 'cheese') {
      this.addPuddle(Phaser.Math.Clamp(l.x, 30, FIELD_W - 30), Phaser.Math.Clamp(l.y, 30, FIELD_H - 30), true);
      audio.play('sfx-goo-splat', {}, 0.05);
    } else this.crumble(f.kind, l.x, l.y, 14);
  }

  /** Your lasers break food, so there's always a way through. */
  private hitFood(l: Shot, f: Food, x: number, y: number) {
    this.crumble(f.kind, x, y, 5);
    if (--f.hp > 0) {
      l.img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      this.time.delayedCall(50, () => l.img.active && l.img.clearTint());
      audio.play('sfx-boss-hit', {}, 0.06);
      return;
    }
    l.dead = true;
    this.crumble(f.kind, l.x, l.y, 14);
    if (f.kind !== 'sauce') return;
    this.fx.fire.explode(30, l.x, l.y);
    this.floatText(l.x, l.y - 24, 'SMASHED!', '#ffb06a', 22);
    audio.play('sfx-suit-break');
  }

  private crumble(kind: string, x: number, y: number, n: number) {
    this.fx.crumbs.setParticleTint(pick(CRUMBS[kind]));
    this.fx.crumbs.explode(n, x, y);
  }

  /** Hot sauce: the ship catches fire, and a moment later it's gone, along with an extra life. */
  private ignite(x: number, y: number) {
    this.fx.fire.explode(45, x, y);
    if (!this.canDie() || this.ship.burn > 0) return;
    this.ship.burn = T.burnSeconds;
    this.cameras.main.shake(250, 0.01);
    this.floatText(this.ship.x, this.ship.y - 60, 'TOO SPICY!', '#ff7a3a', 32);
    audio.play('sfx-burn');
  }

  private burn(dt: number) {
    const s = this.ship, g = this.burnGfx, t = this.time0;
    s.burn -= dt;
    if (s.burn <= 0) {
      s.burn = 0;
      this.killShip(undefined, T.burnLives);
      return;
    }
    for (let i = 0; i < 9; i++) {
      const q = i / 8, x = s.x - 30 + q * 60, base = s.y + 28;
      const h = 34 + 30 * Math.sin(q * Math.PI) + Math.sin(t * 20 + i * 2) * 11;
      for (const [k, color, alpha] of [[1, 0xff3a14, 0.55], [0.62, 0xff8a1a, 0.7], [0.32, 0xffe14a, 0.85]]) {
        g.fillStyle(color, alpha).fillTriangle(x - 10 * k, base, x + 10 * k, base, x + Math.sin(t * 14 + i) * 7, base - h * k * 1.15);
      }
    }
    if (Math.random() < dt * 30) this.fx.fire.explode(1, s.x + pick([-26, 26]), s.y - 6);
  }

  // Taco Tornado

  private startSpin(b: Boss, k: TacoState) {
    k.step = 'spin';
    k.timer = T.tacoSpinSeconds;
    k.spins++;
    k.fling = 0.25;
    k.ghosts = [1, 2, 3, 4].map((i) => this.add.image(b.x, b.y, b.img.texture.key).setDepth(11.9 - i * 0.02).setAlpha(0.36 - i * 0.07));
    audio.play('sfx-taco-spin');
  }

  /** Whirls after the ship in big loops and flings food out in two spiral arms. */
  private spin(b: Boss, k: TacoState, dt: number) {
    const p = 1 - k.timer / T.tacoSpinSeconds;
    const s = this.ship, chase = s.alive ? T.tacoSpinChase : 0;
    const homeX = FIELD_W / 2 + (s.x - FIELD_W / 2) * chase, homeY = FIELD_H * 0.4 + (s.y - FIELD_H * 0.4) * chase;
    const gx = homeX + Math.sin(p * Math.PI * 2) * FIELD_W * 0.24, gy = homeY + Math.sin(p * Math.PI * 4) * FIELD_H * 0.15;
    // Never faster than this, so a moving ship can always get away
    const dx = gx - b.x, dy = gy - b.y, d = Math.hypot(dx, dy) || 1, go = Math.min(d * 2.6, T.tacoSpinSpeed) * dt;
    b.x += (dx / d) * go;
    b.y += (dy / d) * go;
    this.bumpChips(b, dt);
    b.gx = b.gy = 0;
    b.img.rotation += 21 * dt;
    k.ghosts.forEach((g, i) => g.setPosition(b.x, b.y).setRotation(b.img.rotation - (i + 1) * 0.26).setScale(b.img.scaleX));
    this.drawSwirl(b, k, Math.min(1, p * 5, k.timer * 2));
    k.fling -= dt;
    if (k.fling <= 0 && k.timer > 0.3) {
      k.fling = T.tacoFlingSeconds;
      k.turn += 0.42;
      const menu: FoodKind[] = k.empty ? ['chip'] : ['meatball', 'cheese', 'lettuce', 'tomato'];
      const food = menu[Math.round(k.turn / 0.42) % menu.length];
      for (const a of [k.turn, k.turn + Math.PI]) this.throwFood(food, b.x + Math.cos(a) * b.r * 0.6, b.y + Math.sin(a) * b.r * 0.6, a, 260, 14, { covered: true });
      audio.play('sfx-dodge', { volume: 0.5 }, 0.12);
    }
    if (k.timer > 0) return;
    this.stopSpin(b);
    k.step = 'rest';
    k.timer = T.tacoBarfSeconds * 1.2; // dizzy for a moment: your chance
    k.spinIn = T.tacoSpinEvery * rand(0.85, 1.15);
  }

  /** The chips are solid during the tornado: it slides around them, so you can hide behind one. */
  private bumpChips(b: Boss, dt: number) {
    const [px, py] = this.dimension.pushOut(b.x, b.y, b.r * 0.8), d = Math.hypot(px, py);
    if (!d) return;
    const go = Math.min(1, ((T.tacoSpinSpeed + 150) * dt) / d);
    b.x = Phaser.Math.Clamp(b.x + px * go, b.r * 0.8, FIELD_W - b.r * 0.8);
    b.y = Phaser.Math.Clamp(b.y + py * go, b.r * 0.8, FIELD_H - b.r * 0.8);
  }

  private stopSpin(b: Boss) {
    const k = b.taco;
    if (!k) return;
    k.ghosts.forEach((g) => g.destroy());
    k.ghosts = [];
    k.snack?.destroy();
    k.snack = null;
  }

  /** Rainbow arms whirling around it. */
  private drawSwirl(b: Boss, k: TacoState, strength: number) {
    if (strength <= 0) return;
    const g = this.beamGfx, t = this.time0, reach = FIELD_W * 0.55;
    for (let arm = 0; arm < 6; arm++) {
      const hue = (((arm / 6 + t * 0.3) % 1) + 1) % 1;
      const color = k.foil ? (arm % 2 ? 0xb8c6d8 : 0xffb84a) : (Phaser.Display.Color.HSVToRGB(hue, 0.85, 1) as Phaser.Types.Display.ColorObject).color;
      let last: number[] | null = null;
      for (let i = 0; i <= 22; i++) {
        const q = i / 22, a = (arm / 6) * Math.PI * 2 + q * 5 - t * 8, r = b.r * 0.7 + q * q * reach, w = 0.05 + 0.2 * (1 - q * 0.5);
        const edge = [b.x + Math.cos(a) * r, b.y + Math.sin(a) * r, b.x + Math.cos(a + w * 1.6) * r, b.y + Math.sin(a + w * 1.6) * r];
        if (last) {
          g.fillStyle(color, 0.34 * strength * (1 - q * 0.8));
          g.fillTriangle(last[0], last[1], last[2], last[3], edge[0], edge[1]).fillTriangle(last[2], last[3], edge[2], edge[3], edge[0], edge[1]);
        }
        last = edge;
      }
    }
  }

  // Half health, and the armored repeat

  private crackShell(b: Boss, k: TacoState) {
    b.rage = true;
    k.bag = [];
    this.freeze = 0.12;
    this.crumble('chip', b.x, b.y, 60);
    this.fx.spark.explode(30, b.x, b.y);
    this.cameras.main.shake(500, 0.01);
    this.floatText(b.x, Math.max(105, b.y - b.r - 16), 'EXTRA SPICY!', '#ff8a4a', 34);
    audio.play('sfx-taco-crack');
  }

  /** Desperate: nothing left to throw but its own filling. It comes out in helpings. */
  private startPour(b: Boss, k: TacoState) {
    const first = !k.guarded, last = k.helpings.length === 1;
    this.stopSpin(b);
    k.guarded = true;
    k.step = 'pour';
    k.timer = T.tacoPourSeconds;
    k.batch = k.helpings.shift()!;
    k.poured = 0;
    k.tilt = Phaser.Math.Angle.Wrap(b.img.rotation);
    if (first) {
      this.clearSpits(); // a clean start
      this.cameras.main.flash(200, 255, 212, 90);
    }
    audio.play('sfx-taco-empty');
    this.floatText(FIELD_W / 2, FIELD_H * 0.56, first ? 'EVERYBODY OUT!' : last ? 'THE LAST OF IT!' : 'SECOND HELPING!', '#ffd45a', 40);
  }

  /** Turns upside down and flings its filling high over your head, to spots all around you. Returns how hard it's shaking. */
  private pourOut(b: Boss, k: TacoState): number {
    const p = Phaser.Math.Clamp(1 - k.timer / T.tacoPourSeconds, 0, 1);
    const ease = (v: number) => { const c = Phaser.Math.Clamp(v, 0, 1); return c * c * (3 - 2 * c); };
    const over = ease(p / 0.25);
    b.img.rotation = k.tilt * (1 - over) + Math.PI * over * (1 - ease((p - 0.8) / 0.2));
    const due = Math.min(k.batch.length, Math.ceil(((p - 0.25) / 0.5) * k.batch.length));
    while (k.poured < due) this.flingIngredient(b, k.batch[k.poured++]);
    if (p > 0.78 && !k.helpings.length) k.empty = true;
    if (k.timer <= 0) {
      b.img.rotation = 0;
      k.step = 'rest';
      k.timer = T.tacoBarfSeconds;
    }
    return p > 0.2 && p < 0.78 ? 6 : 0;
  }

  /** Lands away from the ship, and away from the others, so one burst of shots can't get them all. */
  private flingIngredient(b: Boss, kind: Ingredient) {
    const s = this.ship, m = 70;
    const taken = [...this.lobs, ...this.zombies.filter((z) => z.alive)];
    let x = FIELD_W / 2, y = m, best = -Infinity;
    for (let i = 0; i < 16; i++) {
      const cx = rand(m, FIELD_W - m), cy = rand(m, FIELD_H - m);
      const room = Math.min(220, ...taken.map((o) => Math.hypot(o.x - cx, o.y - cy)));
      const score = room - 4 * Math.max(0, FIELD_H * 0.36 - Math.hypot(s.x - cx, s.y - cy)) + rand(0, 40);
      if (score > best) [x, y, best] = [cx, cy, score];
    }
    const mark = this.add.image(x, y, 'ring').setDepth(4).setTint(0xffd45a).setTintMode(Phaser.TintModes.FILL);
    const img = this.add.image(b.x, b.y + b.r * 0.6, ZOMBIES[kind].sprite).setDepth(18);
    this.lobs.push({ img, mark, x0: b.x, y0: b.y + b.r * 0.6, x, y, t: 0, tomato: false, drop: kind });
    this.crumble(kind, b.x, b.y + b.r * 0.6, 6);
  }

  /** The Taco can't be hurt until every last ingredient is beaten. Hypnotized ones count as beaten. */
  private countIngredients(b: Boss, k: TacoState) {
    const out = this.zombies.filter((z) => z.alive && z.hypno <= 0 && isIngredient(z.kind)).length + this.lobs.filter((l) => l.drop).length;
    const left = out + k.batch.length - k.poured + k.helpings.flat().length;
    this.setText(this.bossLabel, left ? `INGREDIENTS LEFT: ${left}` : bossName(this.level).toUpperCase());
    if (k.step === 'pour') return;
    if (k.helpings.length) {
      if (k.step === 'rest' && out <= T.tacoNextHelping) this.startPour(b, k);
      return;
    }
    if (left) return;
    k.guarded = false;
    k.timer = Math.max(k.timer, 1);
    k.spinIn = 5;
    this.fx.spark.explode(40, b.x, b.y);
    this.cameras.main.shake(300, 0.008);
    this.floatText(b.x, Math.max(105, b.y - b.r - 16), 'NOW GET THE SHELL!', '#8dff5a', 34);
    audio.play('sfx-armor-blow');
  }

  // The Taco power-up

  private dropTaco(x: number, y: number) {
    this.addPickup('taco', x, y, 0, 0, false, 999);
    const p = this.pickups[this.pickups.length - 1];
    p.t = 0;
    fit(p.img, 64).setDepth(17);
    this.cameras.main.flash(300, 255, 212, 90);
  }

  /** You earned it, so you can't miss it: it hangs there shining for a moment, then flies to the ship. */
  private flyTacoHome(p: Pickup, dt: number) {
    const s = this.ship, g = this.eyeGfx;
    for (let i = 0; i < 10; i++) {
      const a = this.time0 * 0.9 + (i / 10) * Math.PI * 2;
      g.fillStyle(0xffd45a, 0.2).fillTriangle(p.x, p.y, p.x + Math.cos(a - 0.1) * 95, p.y + Math.sin(a - 0.1) * 95, p.x + Math.cos(a + 0.1) * 95, p.y + Math.sin(a + 0.1) * 95);
    }
    if (!s.alive || p.t < 0.7) return;
    const d = Math.hypot(s.x - p.x, s.y - p.y) || 1, step = Math.min(d, (200 + (p.t - 0.7) * 700) * dt);
    p.x += ((s.x - p.x) / d) * step;
    p.y += ((s.y - p.y) / d) * step;
  }

  private eatTaco() {
    const s = this.ship;
    this.tacoWon = true;
    this.tacoLevel = this.level + 1;
    audio.play('sfx-taco-power');
    this.floatText(s.x, s.y - 60, 'TACO TIME!', '#ffd45a', 44);
    this.time.delayedCall(300, () => this.floatText(s.x, s.y - 14, `×${T.tacoPoints} POINTS NEXT LEVEL`, '#ffffff', 22));
    for (const food of ['cheese', 'lettuce', 'tomato']) this.crumble(food, s.x, s.y, 18);
    this.cameras.main.flash(250, 255, 212, 90);
  }

  // ── Hypno Ring ──────────────────────────────────────────────────────────────

  /** A ring around the ship: every zombie that touches it switches to your side. Bosses are immune. */
  private useHypno() {
    if (this.paused || this.countdown || this.hypnos <= 0 || this.ringTime > 0 || this.state !== 'playing' || !this.ship.alive) return;
    this.hypnos--;
    this.ringTime = T.hypnoRingSeconds;
    audio.play('sfx-hypno');
  }

  private updateRing(dt: number) {
    const s = this.ship;
    if (this.ringTime > 0) this.ringTime = s.alive && this.state === 'playing' ? this.ringTime - dt : 0;
    this.ring.setVisible(this.ringTime > 0);
    if (this.ringTime <= 0) return;
    const age = T.hypnoRingSeconds - this.ringTime;
    const r = T.hypnoRadius * Math.min(1, 0.3 + age / 0.25) * (1 + Math.sin(this.time0 * 12) * 0.015);
    this.ring.setPosition(s.x, s.y).setDisplaySize((r / 194) * 400, (r / 194) * 400).setAlpha(Math.min(1, this.ringTime / 0.3));
    this.ring.rotation += 5 * dt;
    for (const z of this.zombies) {
      if (z.alive && z.inside && z.hypno <= 0 && Math.hypot(z.x - s.x, z.y - s.y) < r + z.r * 0.5) this.hypnotize(z);
    }
  }

  private hypnotize(z: Zombie) {
    z.hypno = T.hypnoSeconds + T.hypnoFuseSeconds;
    const a = Math.random() * Math.PI * 2;
    [z.vx, z.vy] = [Math.cos(a), Math.sin(a)]; // which way it wanders
    z.launch = 0;
    z.fly = null;
    z.lean = 0;
    z.glide = 0;
    z.mode = '';
    z.eyes = (z.alien ? [0] : [-1, 1]).map(() => this.add.image(z.x, z.y, 'goo-eye').setDepth(10.5));
    this.fx.purple.explode(10, z.x, z.y);
  }

  /** A hypnotized zombie charges the nearest enemy and takes one hit off it. Returns true once it has exploded. */
  private huntZombies(z: Zombie, dt: number): boolean {
    let best: Zombie | Boss | null = null;
    let bestD = Infinity; // gap between edges
    for (const o of this.zombies) {
      if (!o.alive || o.hypno > 0) continue;
      const d = Math.hypot(o.x - z.x, o.y - z.y) - o.r - z.r;
      if (d < bestD) [best, bestD] = [o, d];
    }
    for (const b of this.bosses) {
      if (b.dying > 0 || b.entering || this.protectedNow(b)) continue;
      const d = this.bossDist(b, z.x, z.y) - z.r;
      if (d < bestD) [best, bestD] = [b, d];
    }
    z.hypno -= dt;
    if (z.hypno <= 0) {
      this.crash(z);
      return true;
    }
    if (!best) {
      this.roam(z, dt);
      return false;
    }
    if (bestD < 0) {
      this.crash(z);
      if ('maxHp' in best) this.hitBoss(best, (best.maxHp * T.hypnoBossDamagePct * this.hammerPct(best)) / T.hammerBossDamagePct / 100, z.x, z.y);
      else this.hitZombie(best, T.hypnoHits, z.x, z.y);
      return true;
    }
    const d = Math.hypot(best.x - z.x, best.y - z.y) || 1;
    z.x += ((best.x - z.x) / d) * T.hypnoSpeed * dt;
    z.y += ((best.y - z.y) / d) * T.hypnoSpeed * dt;
    return false;
  }

  /** Nobody to hunt: it wanders around, turning now and then, and stays away from the edges. */
  private roam(z: Zombie, dt: number) {
    z.turn -= dt;
    if (z.turn <= 0) {
      z.turn = rand(0.4, 1.2);
      z.spin = z.spin === 1 ? -1 : 1;
      z.side = rand(0.8, 2.6); // how sharply it turns
    }
    const edge = 90;
    const now = Math.atan2(z.vy, z.vx);
    const out = z.x < edge || z.x > FIELD_W - edge || z.y < edge || z.y > FIELD_H - edge;
    const inward = Phaser.Math.Angle.Wrap(Math.atan2(FIELD_H / 2 - z.y, FIELD_W / 2 - z.x) - now);
    const a = now + (out ? Phaser.Math.Clamp(inward, -5 * dt, 5 * dt) : z.spin * z.side * dt);
    [z.vx, z.vy] = [Math.cos(a), Math.sin(a)];
    z.x += z.vx * T.hypnoRoamSpeed * dt;
    z.y += z.vy * T.hypnoRoamSpeed * dt;
  }

  private crash(z: Zombie) {
    this.fx.purple.explode(24, z.x, z.y);
    this.fx.fire.explode(16, z.x, z.y);
    audio.play('sfx-hypno-crash', {}, 0.05);
    this.killZombie(z, true);
  }

  /** Spinning spiral eyes, then white flashes that speed up until it blows. */
  private showHypno(z: Zombie, dt: number) {
    const k = z.r / 44; // art is drawn at 88px
    z.eyes.forEach((e, i) => {
      const side = z.alien ? 0 : i ? 1 : -1;
      e.setPosition(z.x + side * 15 * k, z.y + (z.alien ? 1 : -4) * k).setDisplaySize((z.alien ? 44 : 36) * k, (z.alien ? 44 : 36) * k);
      e.rotation += (side || 1) * 9 * dt;
    });
    const fuse = 1 - z.hypno / Math.max(0.01, T.hypnoFuseSeconds); // 0 → 1 while flashing
    if (fuse > 0 && Math.sin(fuse * fuse * 60 + fuse * 14) > 0) z.img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else z.img.setTint(0x5a0a48).setTintMode(Phaser.TintModes.ADD);
  }

  private clearZombies(keepRecruits = false) {
    const stay = (z: Zombie) => keepRecruits && z.alive && z.hypno > 0;
    for (const z of this.zombies) {
      if (stay(z)) continue;
      z.img.destroy();
      this.dropParts(z);
    }
    this.zombies = this.zombies.filter(stay);
  }

  // ── Zombie Mothership ───────────────────────────────────────────────────────

  /** Half width and half height. Every boss is round except the saucer and the Taco. */
  private bossShape(b: Boss): [number, number] {
    if (b.taco) return b.taco.step === 'spin' ? [b.r * 0.95, b.r * 0.95] : [b.r * 1.12, b.r * 0.82];
    return b.kind === 'mothership' ? [b.r * 1.28, b.r * 0.82] : [b.r, b.r];
  }

  /** Roughly how far a point is from the boss's edge (body included); negative = inside. */
  private bossDist(b: Boss, x: number, y: number) {
    const [w, h] = this.bossShape(b);
    const dx = x - b.x, dy = y - b.y;
    const d = Math.hypot(dx, dy);
    let gap = d < 1 ? -h : d - d / (Math.hypot(dx / w, dy / h) || 1e-6);
    for (const o of b.segs) gap = Math.min(gap, Math.hypot(x - o.x, y - o.y) - o.img.displayWidth * 0.36);
    return gap;
  }

  /** It cruises along the top instead of chasing you, and hunts for you with its tractor beam. */
  private flyMothership(b: Boss, dt: number) {
    const s = this.ship;
    const top = PHONE ? 140 : 185;
    b.goalTimer -= dt;
    if (b.goalTimer <= 0) {
      // Slide to somewhere it can shoot you from
      b.goalTimer = rand(1, 2.4);
      let bestScore = -Infinity;
      for (let i = 0; i < 10; i++) {
        const x = Phaser.Math.Clamp((s.alive ? s.x : FIELD_W / 2) + rand(-0.2, 0.2) * FIELD_W, b.r * 1.3, FIELD_W - b.r * 1.3), y = top + rand(-28, 55);
        const score = (this.dimension.clear(x, y, s.x, s.y) ? 2 : 0) + Math.random() * 1.2 - Math.abs(x - b.x) / FIELD_W;
        if (score > bestScore) {
          bestScore = score;
          b.goal = { x, y };
        }
      }
    }
    const goalX = b.goal.x;
    const goalY = b.goal.y + Math.sin(this.time0 * 1.1) * 10;
    if (b.charge !== 'off') {
      this.dive(b, dt);
      return;
    }
    const v = b.y > top + 95 ? 280 : b.speed * (b.beam === 'off' ? 1.5 : 0.35); // hurry back up after a dive
    const step = Phaser.Math.Clamp((goalX - b.x) * 1.5, -v, v);
    b.x += step * dt;
    b.y += Phaser.Math.Clamp(goalY - b.y, -v, v) * dt;
    b.img.rotation += ((step / b.speed) * 0.07 - b.img.rotation) * Math.min(1, dt * 3);

    b.beamTimer -= dt;
    const toShip = Phaser.Math.Clamp(Math.atan2(s.x - b.x, Math.max(40, s.y - b.y)), -1.15, 1.15);
    if (b.beam === 'off') {
      if (b.beamTimer > 0 || !s.alive) return;
      b.beam = 'warn';
      b.beamTimer = 0.9;
      // Start a little off to one side of the ship, then follow it
      b.beamAngle = toShip + (toShip > 0 ? -0.4 : 0.4);
      audio.play('sfx-beam');
    } else if (b.beam === 'warn') {
      if (b.beamTimer > 0) return;
      b.beam = 'on';
      b.beamTimer = T.beamSeconds;
      b.beamHits = T.beamBreakHits;
    } else {
      const turn = T.beamTurn * (b.core ? 1.4 : 1) * dt;
      if (s.alive) b.beamAngle += Phaser.Math.Clamp(toShip - b.beamAngle, -turn, turn);
      if (b.beamTimer <= 0) {
        this.endBeam(b);
        if (!s.alive) return;
        b.charge = 'warn';
        b.chargeTimer = 0.8;
        audio.play('sfx-pede-charge');
      }
    }
  }

  /** Shakes, then swoops at where the ship was. Breaking the beam in time stops this from happening. */
  private dive(b: Boss, dt: number) {
    const s = this.ship;
    b.chargeTimer -= dt;
    if (b.charge === 'warn') {
      b.heading = Math.atan2(s.y - b.y, s.x - b.x);
      if (b.chargeTimer > 0) return;
      b.charge = 'dash';
      b.chargeTimer = Math.min(1.3, (Math.hypot(s.x - b.x, s.y - b.y) + 60) / T.motherDiveSpeed);
      audio.play('sfx-lunge');
      return;
    }
    b.x = Phaser.Math.Clamp(b.x + Math.cos(b.heading) * T.motherDiveSpeed * dt, b.r * 1.3, FIELD_W - b.r * 1.3);
    b.y = Phaser.Math.Clamp(b.y + Math.sin(b.heading) * T.motherDiveSpeed * dt, b.r, FIELD_H - b.r);
    if (b.chargeTimer <= 0) b.charge = 'off';
  }

  /** Before a charge or dive: the boss shakes, and blinking dots show where it's aiming. */
  private showAim(b: Boss) {
    b.img.setPosition(b.x + rand(-5, 5), b.y + rand(-5, 5)).setTint(0x883300).setTintMode(Phaser.TintModes.ADD);
    const g = this.beamGfx;
    for (let i = 1; i <= 7; i++) {
      const d = b.r + i * 46;
      g.fillStyle(0xffe27a, (0.9 - i * 0.1) * (0.5 + 0.5 * Math.sin(this.time0 * 28 - i)));
      g.fillCircle(b.x + Math.cos(b.heading) * d, b.y + Math.sin(b.heading) * d, 9);
    }
  }

  private endBeam(b: Boss) {
    b.beam = 'off';
    b.beamTimer = (T.beamEverySeconds * rand(0.8, 1.2)) / b.pace;
  }

  private breakBeam(b: Boss) {
    this.endBeam(b);
    this.fx.spark.explode(40, b.x, b.y + b.r * 0.6);
    this.floatText(b.x, b.y + b.r + 24, 'BEAM BROKEN!', '#d8ff8a', 26);
    audio.play('sfx-armor-hit');
  }

  /** Extra velocity on the ship while it's caught in a tractor beam. */
  private beamPull(): [number, number] {
    const s = this.ship;
    if (this.state !== 'playing') return [0, 0];
    for (const b of this.bosses) {
      if (b.beam !== 'on' || b.dying > 0) continue;
      const dx = s.x - b.x, dy = s.y - (b.y + b.r * 0.4);
      const d = Math.hypot(dx, dy) || 1;
      if (dy <= 0 || Math.abs(Math.atan2(dx, dy) - b.beamAngle) > Phaser.Math.DegToRad(T.beamHalfAngle)) continue;
      const pull = T.beamPull * this.shipSpeed();
      return [(-dx / d) * pull, (-dy / d) * pull];
    }
    return [0, 0];
  }

  /** Caught in the beam, the ship throbs with a soft green glow in its own shape, in time with the beam's hum. */
  private glowInBeam(dt: number) {
    const s = this.ship, [px, py] = this.beamPull();
    const caught = s.alive && !!(px || py);
    if (caught && !this.beamTip) {
      this.beamTip = true;
      this.waveTitle('SHOOT THE MOTHERSHIP TO BREAK THE BEAM!', '#8dff5a', 3.5, PHONE ? 26 : 30, HEIGHT * 0.86);
    }
    this.glow = s.alive ? Phaser.Math.Clamp(this.glow + (caught ? dt / 0.15 : -dt / 0.4), 0, 1) : 0;
    const pulse = 0.5 + 0.5 * Math.sin(this.time0 * 8);
    const b = this.state === 'playing' ? this.bosses.find((o) => o.beam === 'on' && !o.dying) : undefined;
    if (b) audio.beamHum(caught, Phaser.Math.Clamp(1 - Math.hypot(s.x - b.x, s.y - b.y) / (FIELD_H * 0.8), 0, 1), pulse);
    this.shipGlow.forEach((img, i) => {
      img.setVisible(this.glow > 0);
      if (!this.glow) return;
      const ring = Math.floor(i / 12), lit = ring === GLOW_RINGS; // the last copy sits on the ship itself
      const a = ((i % 12) + (ring % 2) / 2) * (Math.PI / 6), r = lit ? 0 : (3 + ring * 4.5) * (0.65 + 0.55 * pulse);
      img.setPosition(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r).setScale(s.img.scaleX, s.img.scaleY).setRotation(s.img.rotation);
      img.setAlpha(this.glow * (lit ? 0.4 * pulse : (0.16 - ring * 0.022) * (0.7 + 0.3 * pulse)));
    });
  }

  private drawMothershipLights(b: Boss) {
    const g = this.beamGfx;
    if (b.dying > 0) return;
    if (b.charge === 'warn') this.showAim(b);
    if (b.beam === 'off') return;
    const ox = b.x, oy = b.y + b.r * 0.4;
    const half = Phaser.Math.DegToRad(T.beamHalfAngle);
    const at = (a: number, d: number) => new Phaser.Math.Vector2(ox + Math.sin(a) * d, oy + Math.cos(a) * d);
    const [l, r] = [b.beamAngle - half, b.beamAngle + half];
    const LEN = 1300;
    if (b.beam === 'warn') {
      // Blinking outline shows where the beam is about to start
      if (Math.sin(this.time0 * 30) < 0) return;
      g.lineStyle(3, 0xb6ff3a, 0.8);
      for (const a of [l, r]) g.lineBetween(ox, oy, at(a, LEN).x, at(a, LEN).y);
      return;
    }
    const pl = at(l, LEN), pr = at(r, LEN);
    g.fillStyle(0xb6ff3a, 0.2).fillTriangle(ox, oy, pl.x, pl.y, pr.x, pr.y);
    // Bands sliding up toward the ship show which way it pulls
    for (let i = 0; i < 12; i++) {
      const d = 60 + ((((i / 12) * 1200 - this.time0 * 380) % 1200) + 1200) % 1200;
      g.fillStyle(0xe8ffb0, 0.28).fillPoints([at(l, d), at(b.beamAngle, d + 8), at(r, d), at(r, d + 22), at(b.beamAngle, d + 30), at(l, d + 22)], true);
    }
    g.lineStyle(3, 0xf4ffd0, 0.7).lineBetween(ox, oy, pl.x, pl.y).lineBetween(ox, oy, pr.x, pr.y);
  }

  /** The exposed core beats like a heart, faster as the end gets near. Light runs through the wires into it before every beat. */
  private beatCore(b: Boss, dt: number) {
    if (!b.core) return;
    b.beat = (b.beat + dt * (1.1 + 1.1 * (1 - (2 * b.hp) / b.maxHp))) % 1;
    const k = b.beat < 0.1 ? b.beat / 0.1 : (1 - (b.beat - 0.1) / 0.9) ** 2; // swells fast, fades slowly
    const u = b.img.displayWidth / 340, cos = Math.cos(b.img.rotation), sin = Math.sin(b.img.rotation), alpha = b.img.alpha;
    const at = (x: number, y: number) => [b.img.x + ((x - 170) * cos - (y - 120) * sin) * u, b.img.y + ((x - 170) * sin + (y - 120) * cos) * u] as const;
    const [x, y] = at(CORE.x, CORE.y), g = this.heartGfx;
    for (const [r, a] of [[70, 0.09], [55, 0.14], [42, 0.24]]) g.fillStyle(0xff2fa0, a * k * alpha).fillCircle(x, y, r * u * (0.75 + 0.35 * k));
    g.lineStyle(5 * u, 0xff9ad2, 0.8 * (1 - b.beat) ** 2 * alpha).strokeCircle(x, y, (34 + 60 * b.beat) * u);
    if (!b.heart) return; // a dropped-in picture has its own core
    b.heart.setPosition(x, y).setAlpha(alpha).setDisplaySize(CORE.r * 2 * u * (0.68 + 0.5 * k), CORE.r * 2 * u * (0.68 + 0.5 * k));
    const dim = Math.round(120 + 135 * k);
    b.heart.setTint((dim << 16) | (dim << 8) | dim);
    for (const w of CORE_WIRES) {
      for (const lag of [0, 0.1, 0.2]) {
        const t = (b.beat - 0.35) / 0.65 - lag;
        if (t < 0) continue;
        const p = onWire(w, t), [px, py] = at(p.x, p.y);
        g.fillStyle(0xffc4ea, (0.95 - lag * 3) * alpha).fillCircle(px, py, (6.5 - lag * 12) * u);
      }
    }
  }

  /** Half health: the armor flies off. The core takes extra damage, but the turrets fire twice as fast. */
  private blowArmor(b: Boss) {
    b.core = true;
    b.img.setTexture('boss-mothership-core');
    fit(b.img, b.r * 2.75);
    b.baseScale = b.scale = b.img.scale;
    if (!SPRITE_URLS['boss-mothership'] && !SPRITE_URLS['boss-mothership-core']) b.heart = this.add.image(b.x, b.y, 'mothership-heart').setDepth(12.05);
    this.freeze = 0.12;
    this.fx.fire.explode(60, b.x, b.y);
    this.fx.spark.explode(50, b.x, b.y);
    this.cameras.main.shake(500, 0.01);
    audio.play('sfx-armor-blow');
    this.floatText(b.x, b.y + b.r + 30, 'ARMOR OFF! EXTRA DAMAGE!', '#ff9ad2', 30);
    for (const side of [-1, 1]) {
      const plate = this.add.rectangle(b.x + side * 20, b.y + 10, 34, 34, 0x7d8590).setStrokeStyle(4, 0x0a0f1c).setDepth(13);
      this.tweens.add({
        targets: plate, x: b.x + side * 320, y: b.y + rand(180, 380), angle: side * 720, alpha: 0,
        duration: 1100, ease: 'Quad.out', onComplete: () => plate.destroy(),
      });
    }
  }

  /** Pods fan out from the belly hatch. A ring marks each landing spot, never right next to the ship. */
  private dropPod(b: Boss, i: number, n: number, kind: ZKind) {
    const s = this.ship;
    const x0 = b.x, y0 = b.y + b.r * 0.6;
    let x1 = 0, y1 = 0;
    for (let tries = 0; tries < 12; tries++) {
      x1 = 60 + ((i + rand(0.1, 0.9)) / n) * (FIELD_W - 120);
      y1 = rand(FIELD_H * 0.52, FIELD_H - 60);
      if (!s.alive || Math.hypot(x1 - s.x, y1 - s.y) > 170) break;
    }
    const mark = this.add.image(x1, y1, 'ring').setDepth(4).setTint(0xffb02e).setTintMode(Phaser.TintModes.FILL).setScale(0.9);
    const img = fit(this.add.image(x0, y0, 'pod'), 52).setDepth(14);
    this.pods.push({ img, mark, x0, y0, x1, y1, x: x0, y: y0, t: 0, kind });
  }

  private updatePods(dt: number) {
    for (const p of [...this.pods]) {
      p.t += dt / T.podFallSeconds;
      const k = Math.min(1, p.t);
      p.x = p.x0 + (p.x1 - p.x0) * (1 - (1 - k) ** 2);
      p.y = p.y0 + (p.y1 - p.y0) * k * k;
      p.img.setPosition(p.x, p.y).setAngle(Math.sin(this.time0 * 9 + p.x1) * (8 + k * 14));
      p.mark.setAlpha(0.3 + 0.7 * k).setScale(1.3 - 0.4 * k);
      if (p.t < 1) continue;
      this.popPod(p, false);
      audio.play('sfx-pod-hatch', {}, 0.05);
      this.addZombie(p.x1, p.y1, p.kind, true).launch = 0.35;
    }
  }

  private popPod(p: Pod, shot: boolean) {
    p.t = 1;
    p.img.destroy();
    p.mark.destroy();
    this.pods = this.pods.filter((o) => o !== p);
    this.fx.goo.explode(18, p.x, p.y);
    if (!shot) return;
    this.floatText(p.x, p.y - 18, `+${this.addScore(15)}`, '#ffd08a', 16);
    audio.play('sfx-zombie-die', {}, 0.05);
  }

  private clearPods(burst = false) {
    for (const p of this.pods) {
      if (burst) this.fx.goo.explode(12, p.x, p.y);
      p.img.destroy();
      p.mark.destroy();
    }
    this.pods = [];
  }

  // ── Pause & cheats ──────────────────────────────────────────────────────────

  private togglePause() {
    if (this.quiz || this.state === 'choosing' || this.state === 'gameOver') return;
    this.paused = !this.paused;
    this.touch.reset();
    if (this.paused) {
      this.stopCountdown();
      this.tweens.pauseAll();
      this.time.paused = true;
      const t = this.training;
      const y = t ? (PHONE ? 430 : 490) : PHONE ? 310 : 360;
      const quit = () => {
        if (t) this.scene.start('TrainingDone', { run: t });
        else this.scene.start(this.bossOnly ? 'BossFight' : 'Title', {});
      };
      const items: Phaser.GameObjects.GameObject[] = [
        this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x000000, 0.7),
        text(this, WIDTH / 2, t ? (PHONE ? 55 : 95) : PHONE ? 180 : 220, 'PAUSED', 72),
        ...(t ? statsPanel(this, t, WIDTH / 2, PHONE ? 105 : 160) : []),
        button(this, WIDTH / 2, y, 'RESUME', () => this.togglePause()),
        ...(TUNABLE ? [button(this, WIDTH / 2, y + BUTTON_STEP, 'TUNING ⚙', () => this.game.events.emit('toggle-tuning'), 320, BUTTON_H, 0x44506a)] : []),
        button(this, WIDTH / 2, y + BUTTON_STEP * (TUNABLE ? 2 : 1), t ? 'FINISH' : this.bossOnly ? 'QUIT TO BOSSES' : 'QUIT TO MENU', quit, 320, BUTTON_H, 0x8a2a2a),
      ];
      this.overlay = this.onScreen(items, 250);
    } else {
      this.overlay?.destroy();
      this.overlay = null;
      this.startCountdown();
    }
  }

  private cheat(c: string) {
    if (this.quiz || this.state === 'reviving') return;
    if (this.paused) this.togglePause();
    if (this.countdown) {
      this.stopCountdown();
      this.resumeTime();
    }
    if (c === 'cheeseburger' || c === 'life' || (c === 'taco' && !this.training)) {
      this.addPickup(c, Phaser.Math.Clamp(this.ship.x + 120, 40, FIELD_W - 40), this.ship.y, 0, 0, false);
      return;
    }
    if (c === 'flyin') {
      if (this.state !== 'playing' || this.wave === 6) return;
      this.clearZombies();
      this.groups = [];
      const pattern = PATTERNS[this.nextPattern++ % PATTERNS.length];
      const cast: Partial<Record<Pattern, ZKind[]>> = {
        snake: Array(12).fill('runner'), zigzag: Array(6).fill('dodger'), ring: ['robot', ...Array(6).fill('regular')],
        wall: ['shield', 'shield', 'armored', 'armored', 'spitter', 'screamer'], vee: ['armored', 'armored', 'armored', 'regular', 'regular', 'exploder', 'exploder'],
      };
      this.arrive({ pattern, kinds: cast[pattern] ?? Array(10).fill('regular') });
      this.waveTitle(pattern.toUpperCase());
      return;
    }
    if (c === 'parade') {
      SPECIALS.forEach((t, i) => (this.addZombie(110 + i * 118, 90, t.kind, false).inside = true));
      return;
    }
    if (c === 'powerups') {
      this.speedStacks = T.maxSpeedStacks;
      this.multiStacks = T.maxMultiStacks;
      this.hammers = Math.min(9, this.hammers + 3);
      this.hypnos = Math.min(9, this.hypnos + 3);
      this.ammo += 100;
      return;
    }
    if (c === 'weaken') {
      // Down to 30% health, to try the end of a fight
      for (const b of [...this.bosses]) if (!b.dying && b.hp > b.maxHp * 0.3) this.hitBoss(b, b.hp - b.maxHp * 0.3, b.x, b.y);
      return;
    }
    if (this.state !== 'playing' && this.state !== 'intro') return;
    if ((c === 'harder' && !this.training) || (c === 'asteroids' && (this.training || this.wave === 6))) return;
    this.clearRocks();
    this.clearZombies();
    this.clearPods();
    this.clearSpits();
    this.blasts = [];
    this.frenzy = 0;
    this.groups = [];
    [...this.bosses].forEach((b) => this.removeBoss(b));
    this.clearLobs();
    this.puddles.forEach((p) => (p.life = 0));
    if (this.training) {
      if (c === 'harder') this.training.progress += 3 * T.trainWavesPerStep;
      this.state = 'playing';
      return this.nextTrainingWave();
    }
    if (c === 'asteroids') {
      this.isAsteroidWave(); // makes sure these ten levels have their list
      this.fieldWaves.get(Math.floor((this.level - 1) / 10))?.add(`${this.level}-${this.wave}`);
    } else if (c === 'boss') this.wave = 6;
    else if (this.wave < 6) this.wave++;
    else return this.levelComplete();
    this.startWave();
  }

  // ── Presentation ────────────────────────────────────────────────────────────

  private makeFx() {
    const base = { emitting: false, lifespan: { min: 300, max: 700 } };
    this.fx = {
      rock: this.add.particles(0, 0, 'goo', { ...base, speed: { min: 50, max: 280 }, scale: { start: 1, end: 0 }, tint: [0xb0a89c, 0x7a7078, 0x5a5058] }).setDepth(25),
      goo: this.add.particles(0, 0, 'goo', { ...base, speed: { min: 60, max: 260 }, scale: { start: 0.9, end: 0 }, tint: [0x6fdc3a, 0x3f9a1a, 0xa8ff6a] }).setDepth(25),
      spark: this.add.particles(0, 0, 'spark', { ...base, speed: { min: 80, max: 320 }, scale: { start: 0.8, end: 0 }, tint: [0xffffff, 0xffee88], blendMode: 'ADD' }).setDepth(26),
      fire: this.add.particles(0, 0, 'goo', { ...base, speed: { min: 40, max: 240 }, scale: { start: 1.2, end: 0 }, tint: [0xff5500, 0xffaa00, 0xffdd55], blendMode: 'ADD' }).setDepth(26),
      crumbs: this.add.particles(0, 0, 'goo', { ...base, speed: { min: 70, max: 320 }, scale: { start: 0.95, end: 0 } }).setDepth(25),
      purple: this.add.particles(0, 0, 'spark', { ...base, speed: { min: 50, max: 260 }, scale: { start: 1, end: 0 }, tint: [0xbb66ff, 0xe6c2ff], blendMode: 'ADD' }).setDepth(26),
    };
  }

  /** Displays are laid out in screen units and stay the same size, however much the field is zoomed in. */
  private onScreen(items: Phaser.GameObjects.GameObject[], depth: number, bigger = 1) {
    return this.add.container(0, 0, items).setDepth(depth).setScale(bigger / ZOOM);
  }

  private makeHud() {
    const W = WIDTH / HUD_SCALE;
    const left = (x: number, y: number, s: string, size = 22, color = '#ffffff') =>
      text(this, x, y, s, size, color).setOrigin(0, 0);
    const x0 = PHONE ? Math.max(62, W * CUTOUT - 19) : 0; // clear of a phone's round corners and camera
    const scoreX = PHONE ? W - 135 : isTouch() ? W - 96 : W - 20;
    this.hud = {
      level: left(x0 + 20, 14, '', 24),
      wave: left(x0 + 20, 14, '', 24, '#ffd84a'),
      stats: left(x0 + 20, 50, '', 18, '#8fd0ff'), // training only, where the lives are otherwise
      ammo: left(x0 + 20, 86, ''),
      score: text(this, scoreX, 14, '', 26).setOrigin(1, 0),
      zombies: text(this, W / 2, 16, '', 20, '#c8e8c8').setOrigin(0.5, 0),
    };
    const items: Phaser.GameObjects.GameObject[] = Object.values(this.hud);
    const note = this.training ? '' : this.fieldTest ? 'TEST' : this.bossOnly ? 'BOSS MODE' : [this.startLevel > 1 ? 'PRACTICE' : '', this.math ? `MATH: ${GRADES[this.math.grade].name}` : ''].filter(Boolean).join(' · ');
    if (note) items.push(text(this, scoreX, 54, note, 18, '#8fd0ff').setOrigin(1, 0));
    this.makeComboView(scoreX);
    this.lifeIcons = Array.from({ length: 9 }, (_, i) =>
      fit(this.add.image(x0 + 34 + i * 30, 62, 'ship'), 22, 28).setDepth(100).setVisible(false));
    this.puIcons = {} as typeof this.puIcons;
    KINDS.forEach((k, i) => {
      const x = x0 + 36 + i * (PHONE ? 82 : 76) + (k === 'hypno' ? 8 : 0);
      const icon = fit(this.add.image(x, 136, `powerup-${k}`), 34).setDepth(100);
      const label = left(x + 21, 129, '', 22);
      this.puIcons[k] = { icon, label };
      const key = KEY_HINT[k];
      if (!key || isTouch()) return;
      // The key to press, drawn as a key right under the power-up
      const cap = this.add.container(0, 0, [this.add.rectangle(x, 172, 28, 26, 0x1b2340).setStrokeStyle(2, key.color), text(this, x, 172, key.key, 18)]);
      this.puIcons[k].cap = cap;
      items.push(cap);
    });
    const [tx, ty] = [x0 + 36, isTouch() ? 184 : 214];
    this.tacoBadge = this.add.container(0, 0, [fit(this.add.image(tx, ty, 'powerup-taco'), 34), left(tx + 21, ty - 7, `×${T.tacoPoints} POINTS`, 18, '#ffd45a')]).setVisible(false);
    items.push(this.tacoBadge);
    const bw = BOSS_BAR;
    // Two bars, for when Big Goo splits; a single boss uses the first at full width
    this.bossBars = [0, 1].map(() => ({
      bg: this.add.rectangle(W / 2, 30, bw + 6, 26, 0x000000, 0.8).setStrokeStyle(2, 0xff5544).setDepth(100),
      fill: this.add.rectangle(W / 2 - bw / 2, 30, bw, 20, 0xff3322).setOrigin(0, 0.5).setDepth(101),
    }));
    this.bossLabel = text(this, W / 2, 58, '', 18, '#ffaaaa');
    items.push(...this.lifeIcons, ...KINDS.flatMap((k) => [this.puIcons[k].icon, this.puIcons[k].label]), ...this.bossBars.flatMap((b) => [b.bg, b.fill]), this.bossLabel);
    this.onScreen(items, 100, HUD_SCALE);
  }

  private setText(t: Phaser.GameObjects.Text, s: string) {
    if (t.text !== s) t.setText(s);
  }

  private updateHud() {
    const W = WIDTH / HUD_SCALE;
    const t = this.training;
    if (t) this.setText(this.hud.stats, PHONE ? `KILLS ${t.kills}  HIT ${accuracy(t)}` : `KILLS ${t.kills}  ACCURACY ${accuracy(t)}  DEATHS ${t.deaths}`);
    this.setText(this.hud.level, t ? 'INFINITE' : `LEVEL ${this.level}`);
    this.setText(this.hud.wave, t ? `WAVE ${t.wave || 1}` : this.wave === 6 ? 'BOSS' : `WAVE ${this.wave}`);
    this.hud.wave.x = this.hud.level.x + this.hud.level.width + 18;
    this.setText(this.hud.score, `SCORE ${this.score}`);
    this.lifeIcons.forEach((ic, i) => ic.setVisible(!t && i < this.lives));

    const empty = this.ammo < T.rechargeBelow;
    const recharge = empty ? `   RECHARGING ${(T.rechargeSeconds - this.rechargeTimer).toFixed(1)}s` : '';
    this.setText(this.hud.ammo, `AMMO ${this.ammo}${recharge}`);
    // Changing a text's color redraws the whole text, so only do it when it's really different
    const color = this.ammo === 0 ? (Math.sin(this.time0 * 10) > 0 ? '#ff4444' : '#ffaaaa') : this.ammo < 10 ? '#ffaa44' : '#ffffff';
    if (this.hud.ammo.style.color !== color) this.hud.ammo.setColor(color);

    const counts: Record<Kind, number> = { speed: this.speedStacks, multishot: this.multiStacks, hammer: this.hammers, hypno: this.hypnos };
    for (const k of KINDS) {
      const n = counts[k];
      this.puIcons[k].icon.setAlpha(n > 0 ? 1 : 0.25);
      this.setText(this.puIcons[k].label, KEY_HINT[k] ? `×${n}` : `${n}`);
      this.puIcons[k].label.setAlpha(n > 0 ? 1 : 0.4);
      this.puIcons[k].cap?.setAlpha(n > 0 ? 1 : 0.35);
    }
    this.tacoBadge?.setVisible(this.tacoLevel === this.level).setAlpha(0.85 + 0.15 * Math.sin(this.time0 * 5));
    this.touch.setHammers(this.hammers);
    this.touch.setHypnos(this.hypnos);

    const showBoss = this.bosses.some((b) => !b.entering);
    const halves = this.bosses.some((b) => b.small);
    this.bossLabel.setVisible(showBoss);
    this.bossBars.forEach((bar, i) => {
      const b = this.bosses.find((o) => o.bar === i);
      const on = showBoss && !!b;
      bar.bg.setVisible(on);
      bar.fill.setVisible(on);
      if (!b) return;
      const w = halves ? BOSS_BAR / 2 - 10 : BOSS_BAR;
      const cx = halves ? W / 2 + (BOSS_BAR / 4 + 5) * (i ? 1 : -1) : W / 2;
      bar.bg.setPosition(cx, 30).setSize(w + 6, 26);
      bar.fill.setPosition(cx - w / 2, 30).setSize(w * (b.hp / b.maxHp), 20).setFillStyle(b.taco?.guarded ? 0x8f9bab : 0xff3322); // gray = can't be hurt yet
    });

    const alive = this.zombiesLeft(), field = this.field && `ASTEROID FIELD${this.field.left > 0 ? ` ${Math.ceil(this.field.left)}` : ''}`;
    this.setText(this.hud.zombies, showBoss ? '' : this.state === 'playing' ? field || `ZOMBIES ${alive}` : '');
    const aliens = this.wave === 6 && !this.bosses.length && this.state === 'playing' ? this.aliensLeft() : 0;
    if (aliens) this.setText(this.hud.zombies, `${PHONE ? '' : 'CLEAN UP THE '}ALIENS: ${aliens}`);
    else if (this.wave === 6) this.setText(this.hud.zombies, '');
  }

  /** `second` goes on the same line, in yellow. */
  private banner(title: string, sub: string, color = '#ffffff', second = '') {
    const t1 = text(this, WIDTH / 2, HEIGHT / 2 - 30, title, 64, color);
    const t3 = text(this, WIDTH / 2, HEIGHT / 2 - 30, second, 64, '#ffd84a');
    if (second) {
      const gap = 50, all = t1.width + gap + t3.width;
      t1.x = WIDTH / 2 - all / 2 + t1.width / 2;
      t3.x = WIDTH / 2 + all / 2 - t3.width / 2;
    }
    const t2 = text(this, WIDTH / 2, HEIGHT / 2 + 35, sub, 26, '#dddddd');
    const box = this.onScreen([t1, t2, t3], 110);
    this.time.delayedCall(2600, () => box.destroy());
    for (const t of [t1, t2, t3]) {
      t.setScale(0.6).setAlpha(0);
      this.tweens.add({ targets: t, scale: 1, alpha: 1, duration: 250, ease: 'Back.out' });
      this.tweens.add({ targets: t, alpha: 0, duration: 400, delay: 1800, onComplete: () => t.destroy() });
    }
  }

  private floatText(x: number, y: number, s: string, color = '#ffffff', size = 20) {
    const t = text(this, x, y, s, size, color).setDepth(110).setScale(HUD_SCALE / ZOOM);
    this.tweens.add({ targets: t, y: y - 50, alpha: 0, duration: 1300, ease: 'Quad.out', onComplete: () => t.destroy() });
  }

  private drawHitboxes() {
    const g = this.hitboxes;
    g.clear();
    if (!T.showHitboxes) return;
    g.lineStyle(1, 0x00ff00);
    if (this.ship.alive) g.strokeCircle(this.ship.x, this.ship.y, SIZES.shipHitR);
    for (const z of this.zombies) if (z.alive) g.strokeCircle(z.x, z.y, z.r);
    for (const o of this.rocks) g.strokeCircle(o.x, o.y, o.r);
    for (const b of this.bosses) {
      const [w, h] = this.bossShape(b);
      g.strokeEllipse(b.x, b.y, w * 2, h * 2);
      for (const o of b.segs) g.strokeCircle(o.x, o.y, o.img.displayWidth * 0.36);
    }
    for (const p of this.pods) g.strokeCircle(p.x, p.y, 24);
    for (const p of this.spits) g.strokeCircle(p.x, p.y, p.food?.r ?? 13);
    for (const p of this.puddles) g.strokeCircle(p.x, p.y, T.gooPuddleRadius);
    for (const l of this.lobs) g.strokeCircle(l.x, l.y, T.gooPuddleRadius * 0.55);
    this.dimension.drawOutlines(g);
    for (const p of this.pickups) g.strokeCircle(p.x, p.y, SIZES.pickupR);
  }
}
