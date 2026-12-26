import Phaser from 'phaser';
import { BOSS_MOUTH_Y, SPRITE_URLS, altFrame, fit } from '../assets';
import { audio } from '../audio';
import { HEIGHT, SIZES, T, TUNABLE, WIDTH } from '../config';
import { type BossKind, bossKind, bossName } from '../game/bosses';
import { BossDimension, type Island } from '../game/dimension';
import { TouchControls } from '../game/touch';
import { unlockLevel } from '../save';
import { Starfield, button, isTouch, text } from '../ui';

type Kind = 'speed' | 'multishot' | 'hammer' | 'hypno';
/** The everyday power-ups: common drops, and the cards after a boss. */
const COMMON: Kind[] = ['speed', 'multishot', 'hammer'];
/** Everything, including the rare Hypno Ring. */
const KINDS: Kind[] = [...COMMON, 'hypno'];
/** Pickups also include the rare Cheeseburger: one of every power-up. */
type PickupKind = Kind | 'cheeseburger';
/** How a zombie closes in: straight at you, swinging side to side, or circling inward. */
type Move = 'straight' | 'weave' | 'spiral';
type State = 'intro' | 'playing' | 'waveClear' | 'levelComplete' | 'choosing' | 'gameOver';

interface Zombie {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  armored: boolean;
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
}

interface Pickup {
  img: Phaser.GameObjects.Image;
  kind: PickupKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  floater: boolean;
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
  armored: boolean;
}

interface Puddle {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  life: number;
}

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
  barfTimer: number;
  barfIndex: number;
  pausing: number;      // >0 during the barf "concentrate" pulse (no lasers!)
  flash: number;
  dying: number;        // >0 while exploding
  // Zombie Mothership only
  core: boolean;        // armor blown off
  turret: 1 | -1;       // which side fires next
  beam: 'off' | 'warn' | 'on';
  beamTimer: number;    // seconds left in the current beam step
  beamDir: 1 | -1;      // sweep direction
  beamAngle: number;    // radians from straight down
  beamHits: number;     // hits left to cut it off
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <V>(arr: V[]) => arr[Math.floor(Math.random() * arr.length)];

export class GameScene extends Phaser.Scene {
  // Run state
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
  private firstWave = true;

  private state: State = 'intro';
  private stateTimer = 0;
  private paused = false;
  private freeze = 0; // brief hit-stop on big hits
  private time0 = 0;

  // Entities
  private ship!: { img: Phaser.GameObjects.Image; x: number; y: number; alive: boolean; immune: number; respawn: number; bank: number; scale: number };
  private zombies: Zombie[] = [];
  private lasers: Shot[] = [];
  private bossLasers: Shot[] = [];
  private pickups: Pickup[] = [];
  private bosses: Boss[] = [];
  private lobs: Lob[] = [];
  private puddles: Puddle[] = [];
  private pods: Pod[] = [];
  private ringTime = 0; // >0 while the Hypno Ring is on
  private stuck = 0; // >0 while the ship is slowed by goo

  private spawnQueue: boolean[] = []; // true = armored
  private spawnTimer = 0;
  private onScreenMax = 0;
  private squads = false; // this wave is too big to arrive all at once
  private squad: { top: boolean; size: number; warn: number } | null = null; // on its way in
  private squadTimer = 0;
  private squadCount = 0;
  private floaterTimer = 0;
  private rechargeTimer = 0;
  private lastFire = -99;

  // Presentation
  private stars!: Starfield;
  private flame!: Phaser.GameObjects.Image;
  private dimension!: BossDimension;
  private fx!: Record<'goo' | 'spark' | 'fire' | 'purple', Phaser.GameObjects.Particles.ParticleEmitter>;
  private hud!: Record<string, Phaser.GameObjects.Text>;
  private lifeIcons: Phaser.GameObjects.Image[] = [];
  private puIcons!: Record<Kind, { icon: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text }>;
  private bossBars: { bg: Phaser.GameObjects.Rectangle; fill: Phaser.GameObjects.Rectangle }[] = [];
  private bossLabel!: Phaser.GameObjects.Text;
  private overlay: Phaser.GameObjects.Container | null = null;
  private hitboxes!: Phaser.GameObjects.Graphics;
  private warnGfx!: Phaser.GameObjects.Graphics;
  private beamGfx!: Phaser.GameObjects.Graphics;
  private ring!: Phaser.GameObjects.Image;
  private touch!: TouchControls;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private choiceIndex = 0;
  private choiceCards: { kind: Kind; rect: Phaser.GameObjects.Rectangle; enabled: boolean }[] = [];

  constructor() {
    super('Game');
  }

  create(data: { level?: number }) {
    this.level = this.startLevel = data.level ?? 1;
    this.wave = 1;
    this.score = 0;
    this.lives = T.startLives;
    this.ammo = T.startAmmo;
    this.speedStacks = this.multiStacks = this.hammers = this.hypnos = 0;
    // Practice runs get the picks they'd have had by now, one per boss
    const picks: Kind[] = ['multishot', 'speed', 'hammer'];
    for (let i = 0; i < this.startLevel - 1; i++) this.applyPowerUp(picks[i % picks.length], false);
    this.bossesBeaten = this.level - 1; // starting at level N = as if N-1 bosses were beaten
    this.firstWave = true;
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
    this.ringTime = 0;
    this.stuck = 0;
    this.spawnQueue = [];
    this.squad = null;
    this.squads = false;
    this.floaterTimer = rand(T.floaterMinSeconds, T.floaterMaxSeconds);
    this.rechargeTimer = 0;
    this.lastFire = -99;
    this.time0 = 0;

    this.stars = new Starfield(this, this.textures.exists('background'));
    this.dimension = new BossDimension(this);
    this.makeFx();

    const shipImg = fit(this.add.image(WIDTH / 2, HEIGHT * 0.65, 'ship'), SIZES.shipW, SIZES.shipH).setDepth(20);
    this.ship = { img: shipImg, x: WIDTH / 2, y: HEIGHT * 0.65, alive: true, immune: 0, respawn: 0, bank: 0, scale: shipImg.scale };

    this.flame = this.add.image(0, 0, 'flame').setOrigin(0.5, 0).setDepth(19).setVisible(false);

    this.ring = this.add.image(0, 0, 'hypno-ring').setDepth(6).setVisible(false);
    this.warnGfx = this.add.graphics().setDepth(90);
    this.beamGfx = this.add.graphics().setDepth(11).setBlendMode('ADD');
    this.hitboxes = this.add.graphics().setDepth(300);
    this.makeHud();

    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D,SPACE') as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on('keydown-H', () => this.useHammer());
    kb.on('keydown-R', () => this.useHypno());
    kb.on('keydown-ESC', () => this.togglePause());
    kb.on('keydown-P', () => this.togglePause());
    kb.on('keydown', (e: KeyboardEvent) => this.onChoiceKey(e));

    this.touch = new TouchControls(this, isTouch(), () => this.useHammer(), () => this.useHypno(), () => this.togglePause(), () => this.paused || this.state === 'choosing');

    const onCheat = (c: string) => this.cheat(c);
    this.game.events.on('cheat', onCheat);
    const onHidden = () => { if (!this.paused && this.state !== 'gameOver') this.togglePause(); };
    this.game.events.on('hidden', onHidden);
    this.events.once('shutdown', () => {
      this.game.events.off('cheat', onCheat);
      this.game.events.off('hidden', onHidden);
    });

    this.startWave();
  }

  // ── Main loop ───────────────────────────────────────────────────────────────

  update(_t: number, delta: number) {
    const dt = Math.min(delta / 1000, 0.05);
    this.stars.update(dt);
    if (this.paused) return;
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
        if (this.stateTimer <= 0) {
          this.wave++;
          this.startWave();
        }
        break;
      case 'levelComplete':
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) this.showChoice();
        break;
      case 'gameOver':
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) this.scene.start('GameOver', { score: this.score, level: this.level, start: this.startLevel });
        break;
    }

    const active = this.state === 'playing' || this.state === 'intro' || this.state === 'waveClear';
    if (this.state !== 'choosing') {
      this.updateShip(dt);
      if (this.state === 'playing') {
        this.updateSpawning(dt);
        this.updateRecharge(dt);
        this.updateFloaters(dt);
        this.tryFire();
      }
      this.updateShots(dt);
      this.updateRing(dt);
      this.updateZombies(dt);
      this.updateBosses(dt);
      this.updateGoo(dt);
      this.updatePods(dt);
      this.updatePickups(dt);
      if (active) this.collide();
      if (this.state === 'playing') this.checkWaveDone();
    }

    this.updateHud();
    this.drawSquadWarning();
    this.drawHitboxes();
  }

  // ── Waves & levels ──────────────────────────────────────────────────────────

  private startWave() {
    if (!this.firstWave) this.ammo += T.ammoPerWave;
    this.firstWave = false;
    this.state = 'intro';
    this.stateTimer = 2.2;
    const isBoss = this.wave === 6;
    if (isBoss) {
      if (!this.dimension.active) audio.play('sfx-warp-in');
      this.dimension.enter(this.stars, this.level - 1);
      audio.playMusic('music-boss');
      audio.setMusicRate(1);
      this.banner('⚠ BOSS WAVE ⚠', bossName(this.level).toUpperCase(), '#ff5544');
    } else {
      audio.playMusic('music-level');
      const practice = this.startLevel > 1 && this.level === this.startLevel && this.wave === 1;
      this.banner(`LEVEL ${this.level}`, practice ? 'PRACTICE RUN: NOT FOR THE LEADERBOARD' : `WAVE ${this.wave} OF 5${this.wave > 1 ? `   +${T.ammoPerWave} AMMO` : ''}`);
    }
  }

  private beginWave() {
    this.state = 'playing';
    if (this.wave === 6) {
      this.spawnBoss();
      return;
    }
    const count = this.waveCount();
    this.onScreenMax = Math.min(T.onScreenMax, T.onScreenBase + T.onScreenPerLevel * (this.level - 1));
    const overall = (this.level - 1) * 6 + this.wave;
    const armoredChance = overall >= T.armoredStartWave
      ? Math.min(T.armoredChanceMax, (overall - T.armoredStartWave + 1) * T.armoredChancePerWave)
      : 0;
    this.spawnQueue = Array.from({ length: count }, () => Math.random() < armoredChance);
    this.spawnTimer = 0;
    this.squads = count > this.onScreenMax;
    this.squad = null;
    this.squadTimer = 0;
    this.squadCount = 0;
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

  /**
   * Big waves arrive in squads. Each one comes from a single edge, after a warning, and only when
   * there's room on screen, so there's always a way out.
   */
  private updateSquads(dt: number) {
    if (this.squad) {
      this.squad.warn -= dt;
      if (this.squad.warn > 0) return;
      const { top, size } = this.squad;
      const batch: [number, number][] = [];
      for (const armored of this.spawnQueue.splice(0, size)) {
        const [x, y] = this.edgeSpawn(batch, top);
        batch.push([x, y]);
        this.addZombie(x, y, armored, false);
      }
      this.squad = null;
      this.squadTimer = T.squadGapSeconds;
      return;
    }
    this.squadTimer -= dt;
    const alive = this.zombies.filter((z) => z.alive && !z.alien && z.hypno <= 0).length;
    const size = Math.min(this.spawnQueue.length, Math.ceil(this.onScreenMax * (this.squadCount === 0 ? 0.6 : 1 / 3)));
    if (alive + size > this.onScreenMax || (this.squadTimer > 0 && alive > 3)) return;
    // Take turns between top and bottom, but never use the edge the ship is hugging
    let top = this.squadCount % 2 === 0;
    if (this.ship.alive && (top ? this.ship.y : HEIGHT - this.ship.y) < T.spawnSafeRadius) top = !top;
    this.squad = { top, size, warn: T.squadWarnSeconds };
    this.squadCount++;
    audio.play('sfx-squad');
  }

  /** Flashing arrows along the edge a squad is about to come from. */
  private drawSquadWarning() {
    const g = this.warnGfx;
    g.clear();
    if (!this.squad || this.state !== 'playing') return;
    const { top, warn } = this.squad;
    const edge = top ? 0 : HEIGHT, dir = top ? 1 : -1;
    const pulse = 0.5 + 0.5 * Math.sin(warn * 24);
    g.fillStyle(0xff3322, 0.15 + 0.2 * pulse).fillRect(0, top ? 0 : HEIGHT - 16, WIDTH, 16);
    g.fillStyle(0xff5544, 0.35 + 0.65 * pulse);
    for (let x = 80; x < WIDTH; x += 160) g.fillTriangle(x - 16, edge + dir * 20, x + 16, edge + dir * 20, x, edge + dir * 42);
  }

  /** Only a few wave zombies come at you at once. When one dies, the closest one waiting takes its place. */
  private pickRushers() {
    const s = this.ship;
    const zs = this.zombies.filter((z) => z.alive && z.inside && !z.alien && z.hypno <= 0);
    if (this.wave === 6 || zs.length <= T.rushLimit) {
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

  private updateSpawning(dt: number) {
    if (this.spawnQueue.length === 0) return;
    if (this.squads) return this.updateSquads(dt);
    this.spawnTimer -= dt;
    const batch: [number, number][] = [];
    while (this.spawnTimer <= 0 && this.spawnQueue.length > 0) {
      const armored = this.spawnQueue.shift()!;
      const [x, y] = this.edgeSpawn(batch);
      batch.push([x, y]);
      this.addZombie(x, y, armored, false);
      this.spawnTimer += T.spawnSpreadSeconds / Math.max(1, this.spawnQueue.length + 1);
    }
  }

  /**
   * Zombies only enter from the top or bottom edge, never within spawnSafeRadius of the ship,
   * and (when a whole wave arrives at once) spread out from each other.
   */
  private edgeSpawn(taken: [number, number][] = [], top?: boolean): [number, number] {
    const r = SIZES.zombieR;
    const s = this.ship;
    let best: [number, number] = [WIDTH / 2, -r - 4];
    let bestScore = -Infinity;
    for (let i = 0; i < 24; i++) {
      const x = rand(r, WIDTH - r);
      const y = (top ?? Math.random() < 0.5) ? -r - 4 : HEIGHT + r + 4;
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

  private checkWaveDone() {
    const anyAlive = this.zombies.some((z) => z.alive && !z.alien) || this.spawnQueue.length > 0;
    if (this.wave < 6) {
      if (!anyAlive) {
        this.state = 'waveClear';
        this.stateTimer = 1.5;
        this.clearZombies();
      }
    } else if (this.bosses.length === 0 && !anyAlive) {
      // Boss dead AND all barf zombies dead → level complete
      this.levelComplete();
    }
  }

  private levelComplete() {
    this.state = 'levelComplete';
    this.stateTimer = 2.8;
    for (const z of this.zombies) {
      this.fx.purple.explode(14, z.x, z.y);
    }
    this.clearZombies();
    unlockLevel(this.level + 1);
    audio.stopMusic();
    audio.play('sfx-level-complete');
    // Back to normal space right after the fanfare starts
    this.time.delayedCall(900, () => {
      audio.play('sfx-warp-out');
      this.dimension.exit(this.stars);
    });
    this.banner(`LEVEL ${this.level} COMPLETE!`, `Level ${this.level + 1} unlocked`, '#8dff5a');
  }

  // ── Power-up choice after a boss ────────────────────────────────────────────

  private showChoice() {
    this.state = 'choosing';
    this.touch.reset();
    const items: Phaser.GameObjects.GameObject[] = [];
    items.push(this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x000000, 0.75));
    items.push(text(this, WIDTH / 2, 130, 'CHOOSE YOUR POWER-UP', 46, '#ffd84a'));
    items.push(text(this, WIDTH / 2, 180, 'Tap a card, or use the arrow keys and Enter', 22, '#aabbcc'));

    // The Hypno Ring and Cheeseburger are rare finds, so they aren't offered here
    const info: Partial<Record<Kind, [string, string, boolean]>> = {
      speed: ['SPEED', `Fly faster\n${this.speedStacks >= T.maxSpeedStacks ? 'MAXED OUT' : `Level ${this.speedStacks + 1} of ${T.maxSpeedStacks}`}`, this.speedStacks < T.maxSpeedStacks],
      multishot: ['MULTI-SHOT', `More lasers\n${this.multiStacks >= T.maxMultiStacks ? 'MAXED OUT' : `Level ${this.multiStacks + 1} of ${T.maxMultiStacks}`}`, this.multiStacks < T.maxMultiStacks],
      hammer: ['HAMMER', `Smashes ${T.hammerTargets} zombies\nYou have ${this.hammers}`, true],
    };
    this.choiceCards = [];
    COMMON.forEach((kind, i) => {
      const x = WIDTH / 2 + (i - 1) * 340;
      const [name, desc, enabled] = info[kind]!;
      const rect = this.add.rectangle(x, 440, 290, 330, enabled ? 0x1b2340 : 0x1a1a1a, 0.95).setStrokeStyle(4, enabled ? 0x7fa8ff : 0x444444);
      const icon = fit(this.add.image(x, 375, `powerup-${kind}`), 120).setAlpha(enabled ? 1 : 0.35);
      const t1 = text(this, x, 475, name, 30, enabled ? '#ffffff' : '#666666');
      const t2 = text(this, x, 540, desc, 21, enabled ? '#c8d8ff' : '#666666', { align: 'center' });
      items.push(rect, icon, t1, t2);
      this.choiceCards.push({ kind, rect, enabled });
      if (enabled) {
        rect.setInteractive({ useHandCursor: true })
          .on('pointerover', () => this.highlightChoice(i))
          .on('pointerup', () => this.chooseCard(i));
      }
    });
    this.overlay = this.add.container(0, 0, items).setDepth(200);
    this.highlightChoice(this.choiceCards.findIndex((c) => c.enabled));
  }

  private highlightChoice(i: number) {
    this.choiceIndex = i;
    this.choiceCards.forEach((c, j) => c.rect.setScale(j === i ? 1.06 : 1).setStrokeStyle(j === i ? 6 : 4, c.enabled ? (j === i ? 0xffd84a : 0x7fa8ff) : 0x444444));
  }

  private onChoiceKey(e: KeyboardEvent) {
    if (this.state !== 'choosing') return;
    const enabled = this.choiceCards.map((c, i) => (c.enabled ? i : -1)).filter((i) => i >= 0);
    const pos = enabled.indexOf(this.choiceIndex);
    if (e.key === 'ArrowLeft') this.highlightChoice(enabled[Math.max(0, pos - 1)]);
    else if (e.key === 'ArrowRight') this.highlightChoice(enabled[Math.min(enabled.length - 1, pos + 1)]);
    else if (e.key === 'Enter' || e.key === ' ') this.chooseCard(this.choiceIndex);
    else if (['1', '2', '3'].includes(e.key)) this.chooseCard(Number(e.key) - 1);
  }

  private chooseCard(i: number) {
    const card = this.choiceCards[i];
    if (!card || !card.enabled || this.state !== 'choosing') return;
    this.applyPowerUp(card.kind);
    this.overlay?.destroy();
    this.overlay = null;
    this.level++;
    this.wave = 1;
    this.startWave();
  }

  /** Returns false if that power-up was already maxed. */
  private applyPowerUp(kind: Kind, sound = true): boolean {
    if (sound) audio.play('sfx-powerup');
    if (kind === 'speed') {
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

  private updateShip(dt: number) {
    const s = this.ship;
    this.flame.setVisible(s.alive && !SPRITE_URLS.ship);
    if (!s.alive) {
      if (this.state === 'gameOver') return;
      s.respawn -= dt;
      if (s.respawn <= 0) {
        s.alive = true;
        [s.x, s.y] = this.safestSpot();
        s.immune = T.shipRespawnImmune;
        s.img.setVisible(true);
        this.bossLasers.forEach((l) => l.img.destroy());
        this.bossLasers = [];
        this.clearLobs();
      }
      return;
    }
    if (s.immune > 0) s.immune -= dt;

    const k = this.keys;
    let mx = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown ? 1 : 0);
    let my = (k.DOWN.isDown || k.S.isDown ? 1 : 0) - (k.UP.isDown || k.W.isDown ? 1 : 0);
    if (mx && my) {
      mx *= Math.SQRT1_2;
      my *= Math.SQRT1_2;
    }
    mx += this.touch.moveX;
    my += this.touch.moveY;
    const spd = this.shipSpeed() * (this.stuck > 0 ? T.gooSlow : 1);
    const [px, py] = this.beamPull();
    s.x = Phaser.Math.Clamp(s.x + (mx * spd + px) * dt, SIZES.shipW / 2, WIDTH - SIZES.shipW / 2);
    s.y = Phaser.Math.Clamp(s.y + (my * spd + py) * dt, SIZES.shipH / 2, HEIGHT - SIZES.shipH / 2);

    s.bank += (Phaser.Math.Clamp(mx, -1, 1) * 0.28 - s.bank) * Math.min(1, dt * 7);
    s.img.setPosition(s.x, s.y).setScale(s.scale * (1 - Math.abs(s.bank) * 0.6), s.scale).setRotation(s.bank * 0.4);
    const thrust = 0.8 + Math.min(1, Math.hypot(mx, my)) * 0.5 + Math.sin(this.time0 * 55) * 0.15;
    this.flame.setPosition(s.x, s.y + SIZES.shipH * 0.34).setScale(0.5, 0.5 * thrust);
    s.img.setAlpha(s.immune > 0 ? (Math.sin(this.time0 * 30) > 0 ? 0.3 : 1) : 1);
  }

  /** Respawn point: whichever candidate spot is farthest from every zombie and the boss. */
  private safestSpot(): [number, number] {
    let best: [number, number] = [WIDTH / 2, HEIGHT * 0.6];
    let bestD = -1;
    for (let gx = 1; gx <= 5; gx++) {
      for (let gy = 1; gy <= 3; gy++) {
        const x = (WIDTH * gx) / 6, y = (HEIGHT * gy) / 4;
        let d = Infinity;
        for (const z of this.zombies) if (z.alive && z.hypno <= 0) d = Math.min(d, Math.hypot(z.x - x, z.y - y));
        for (const b of this.bosses) d = Math.min(d, Math.hypot(b.x - x, b.y - y) - b.r);
        if (d > bestD) {
          bestD = d;
          best = [x, y];
        }
      }
    }
    return best;
  }

  private tryFire() {
    if (!this.ship.alive) return;
    if (!this.keys.SPACE.isDown && !this.touch.firing) return;
    if (this.time0 - this.lastFire < T.fireRate) return;
    this.lastFire = this.time0;
    if (this.ammo <= 0) {
      audio.play('sfx-empty', {}, 0.25);
      return;
    }
    this.ammo--;
    audio.play('sfx-laser', {}, 0.03);
    const { x, y } = this.ship;
    const tipY = y - SIZES.shipH / 2;
    this.fx.spark.explode(2, x, tipY);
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
  }

  private addLaser(x: number, y: number, angleDeg: number) {
    const a = Phaser.Math.DegToRad(angleDeg);
    const img = fit(this.add.image(x, y, 'laser'), 10, 24).setDepth(15).setRotation(a);
    this.lasers.push({ img, x, y, vx: Math.sin(a) * T.laserSpeed, vy: -Math.cos(a) * T.laserSpeed, dead: false, bounces: 0 });
  }

  private killShip() {
    const s = this.ship;
    if (!s.alive || s.immune > 0 || T.invincible || this.state === 'gameOver') return;
    s.alive = false;
    s.respawn = 1.5;
    s.img.setVisible(false);
    this.fx.fire.explode(50, s.x, s.y);
    this.fx.spark.explode(30, s.x, s.y);
    this.cameras.main.shake(350, 0.012);
    audio.play('sfx-player-die');
    this.lives--;
    this.touch.reset();
    if (T.losePowerUpsOnDeath) {
      if (this.speedStacks + this.multiStacks + this.hammers + this.hypnos > 0 && this.lives > 0) {
        this.floatText(s.x, s.y - 30, 'POWER-UPS LOST!', '#ff8866', 26);
      }
      this.speedStacks = this.multiStacks = this.hammers = this.hypnos = 0;
    }
    if (this.lives <= 0) {
      this.state = 'gameOver';
      this.stateTimer = 2.5;
      audio.stopMusic();
      this.banner('GAME OVER', '', '#ff4444');
    }
  }

  // ── Zombies ─────────────────────────────────────────────────────────────────

  private addZombie(x: number, y: number, armored: boolean, barf: boolean, vx = 0, vy = 0, alien = false) {
    const img = fit(this.add.image(x, y, alien ? 'alien' : armored ? 'zombie-armored' : 'zombie'), SIZES.zombieR * 2.2).setDepth(10);
    const tricky = Math.random() < (barf ? T.barfTrickyChance : this.trickyChance());
    const z: Zombie = {
      img, x, y, vx, vy, armored, barf,
      hp: armored ? T.armoredHits : 1,
      alive: true, respawn: 0, launch: barf ? 0.55 : 0, seed: Math.random(), flash: 0,
      alien, move: alien ? 'weave' : tricky ? pick<Move>(['weave', 'spiral']) : 'straight',
      spin: Math.random() < 0.5 ? 1 : -1, turn: rand(2, 5),
      inside: barf || alien, hypno: 0, eyes: [], rush: barf || alien,
    };
    this.zombies.push(z);
    return z;
  }

  private zombieSpeedMult() {
    return 1 + Math.min(T.zombieSpeedBonusMax, T.zombieSpeedPerBoss * this.bossesBeaten);
  }

  /** Later levels get trickier zombies rather than endlessly faster ones. */
  private trickyChance() {
    return Phaser.Math.Clamp((this.level - T.trickyStartLevel + 1) * T.trickyChancePerLevel, 0, T.trickyChanceMax);
  }

  /** Direction to travel, given the unit vector toward the ship. Patterns straighten out for the final lunge. */
  private steer(z: Zombie, ux: number, uy: number, dist: number, dt: number): [number, number] {
    if (z.move === 'straight' || dist < 70) return [ux, uy];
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
    const r = SIZES.zombieR;
    const s = this.ship;
    this.pickRushers();
    for (const z of this.zombies) {
      if (!z.alive) {
        if (z.respawn > 0 && this.state === 'playing') {
          z.respawn -= dt;
          if (z.respawn <= 0) {
            [z.x, z.y] = this.edgeSpawn();
            z.hp = z.armored ? T.armoredHits : 1;
            z.alive = true;
            z.inside = false;
            z.rush = false;
            z.img.setVisible(true).clearTint();
          }
        }
        continue;
      }

      if (!z.inside) {
        // Slide straight in from the edge; after that it stays on screen, same as the ship
        z.y += (z.y < HEIGHT / 2 ? 1 : -1) * T.zombieEnterSpeed * dt;
        z.inside = z.y >= r && z.y <= HEIGHT - r;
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
      } else if (z.hypno > 0) {
        if (this.huntZombies(z, dt)) continue; // crashed and exploded
      } else if (!z.rush && s.alive) {
        // Waiting its turn: keep its distance and sway from side to side
        const dx = s.x - z.x, dy = s.y - z.y;
        const dist = Math.hypot(dx, dy) || 1;
        z.turn -= dt;
        if (z.turn <= 0) {
          z.turn = rand(1.5, 3.5);
          z.spin = z.spin === 1 ? -1 : 1;
        }
        const near = Phaser.Math.Clamp((dist - T.waitDistance * (0.9 + z.seed * 0.4)) / 60, -1, 1);
        const v = T.waitSpeed * dt;
        z.x += ((dx * near - dy * z.spin * 0.6) / dist) * v;
        z.y += ((dy * near + dx * z.spin * 0.6) / dist) * v;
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
        spd *= this.zombieSpeedMult() * (this.wave < 6 ? T.rushSpeed : 1);
        if (z.alien) spd = T.alienSpeed;
        else if (z.move !== 'straight') spd *= z.move === 'spiral' ? 1.3 : 1.15; // their path is longer
        if (dist > 0.5) {
          const [dx, dy] = this.steer(z, (tx - z.x) / dist, (ty - z.y) / dist, dist, dt);
          z.x += dx * spd * dt;
          z.y += dy * spd * dt;
        }
      }

      // Push apart so zombies don't merge into one blob
      for (const o of this.zombies) {
        if (o === z || !o.alive) continue;
        const dx = z.x - o.x, dy = z.y - o.y;
        const d2 = dx * dx + dy * dy;
        const min = r * 1.7;
        if (d2 > 0.01 && d2 < min * min) {
          const d = Math.sqrt(d2);
          const push = ((min - d) / min) * 120 * dt;
          z.x += (dx / d) * push;
          z.y += (dy / d) * push;
        }
      }

      // Stay in the arena; circling zombies turn around at the edges
      const buf = z.inside ? -r : r + 10;
      const cx = Phaser.Math.Clamp(z.x, r, WIDTH - r), cy = Phaser.Math.Clamp(z.y, -buf, HEIGHT + buf);
      if ((cx !== z.x || cy !== z.y) && z.turn < 4) {
        z.spin = z.spin === 1 ? -1 : 1;
        z.turn = 5;
      }
      z.x = cx;
      z.y = cy;

      // Two-frame chomp
      const key = z.alien ? 'alien' : z.armored ? 'zombie-armored' : 'zombie';
      const frame = Math.sin(this.time0 * 7 + z.seed * 20) > 0.2 ? altFrame(key) : key;
      if (z.img.texture.key !== frame) z.img.setTexture(frame);

      z.img.setPosition(z.x, z.y).setRotation(Math.sin(this.time0 * 2.2 + z.seed * 9) * 0.12);
      if (z.hypno > 0) {
        this.showHypno(z, dt);
      } else if (z.flash > 0) {
        z.flash -= dt;
        z.img.setTint(0x777777).setTintMode(Phaser.TintModes.ADD);
      } else if (z.armored && z.hp < T.armoredHits) {
        z.img.setTint(z.hp === 1 ? 0xff7766 : 0xffbbaa).setTintMode(Phaser.TintModes.MULTIPLY);
      } else {
        z.img.clearTint();
      }
    }
  }

  private hitZombie(z: Zombie, dmg: number, x: number, y: number) {
    z.hp -= dmg;
    if (z.hp > 0) {
      z.flash = 0.06;
      this.fx.spark.explode(6, x, y);
      audio.play('sfx-armor-hit', {}, 0.04);
      return;
    }
    this.killZombie(z);
  }

  private killZombie(z: Zombie) {
    z.alive = false;
    z.hypno = 0;
    z.eyes.forEach((e) => e.destroy());
    z.eyes = [];
    this.fx.goo.explode(z.armored ? 26 : 16, z.x, z.y);
    if (z.armored) this.fx.spark.explode(10, z.x, z.y);
    audio.play('sfx-zombie-die', {}, 0.03);
    const points = z.alien ? 25 : z.armored ? 30 : 10;
    this.score += points;
    this.floatText(z.x, z.y - 18, `+${points}`, z.alien ? '#e6a8ff' : '#bfffa0', 16);
    if (Math.random() < T.dropChance) this.addPickup(this.randomPickup(), z.x, z.y, rand(-30, 30), rand(-30, 30), false);
    if (z.barf || !T.zombieRespawn || this.wave === 6) {
      z.img.destroy();
      this.zombies = this.zombies.filter((o) => o !== z);
    } else {
      z.img.setVisible(false);
      z.respawn = T.zombieRespawnSeconds;
    }
  }

  // ── Boss ────────────────────────────────────────────────────────────────────

  private makeBoss(kind: BossKind, small: boolean, x: number, y: number, r: number, hp: number): Boss {
    const lv = this.level;
    const goo = kind === 'goo', mother = kind === 'mothership';
    const key = goo ? 'boss-goo' : mother ? 'boss-mothership' : 'boss';
    const img = fit(this.add.image(x, y, key), r * (mother ? 2.75 : 2.1)).setDepth(12);
    const eyes = goo && !SPRITE_URLS['boss-goo'] ? [0, 1].map(() => this.add.image(x, y, 'goo-eye').setDepth(12.5)) : [];
    const interval = goo ? T.gooLobSeconds * (small ? 1.2 : 1) : mother ? T.motherTurretSeconds : Math.max(0.5, T.bossLaserInterval - (lv - 1) * 0.2);
    const b: Boss = {
      kind, small, img, eyes, x, y, r, hp, maxHp: hp, baseScale: img.scale, scale: img.scale, vx: 0, vy: 0, bar: 0, shield: 0,
      speed: (T.bossBaseSpeed + T.bossSpeedPerLevel * (lv - 1)) * (goo ? (small ? 1.15 : 0.75) : 1),
      entering: true, laserTimer: interval, laserInterval: interval, charging: 0,
      barfTimer: rand(T.barfMinSeconds, T.barfMaxSeconds) * (small ? 0.6 : 1), barfIndex: 0, pausing: 0, flash: 0, dying: 0,
      core: false, turret: 1, beam: 'off', beamTimer: T.beamEverySeconds * 0.6, beamDir: 1, beamAngle: 0, beamHits: 0,
    };
    this.bosses.push(b);
    return b;
  }

  private spawnBoss() {
    const lv = this.level;
    const kind = bossKind(lv);
    const r = Math.min(SIZES.bossMaxR, SIZES.bossBaseR + (lv - 1) * 5) * (kind === 'goo' ? 1.2 : kind === 'mothership' ? 1.15 : 1);
    const hp = T.bossBaseHp * lv * ((kind === 'goo' ? T.gooHpPct : kind === 'mothership' ? T.motherHpPct : 100) / 100);
    this.makeBoss(kind, false, WIDTH / 2, -r - 10, r, Math.ceil(hp));
    this.bossLabel.setText(bossName(lv).toUpperCase());
  }

  private removeBoss(b: Boss) {
    b.img.destroy();
    b.eyes.forEach((e) => e.destroy());
    this.bosses = this.bosses.filter((o) => o !== b);
  }

  private updateBosses(dt: number) {
    this.beamGfx.clear();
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
        b.x = Phaser.Math.Clamp(b.x, b.r, WIDTH - b.r);
        b.y = Phaser.Math.Clamp(b.y, b.r, HEIGHT - b.r);
        b.img.setPosition(b.x, b.y);
      }

      if (b.kind !== 'goo') {
        b.img.setScale(b.scale);
        if (b.kind === 'mothership') this.drawMothershipLights(b);
        continue;
      }
      // Wobble like jelly, with hypnotic eyes spinning in opposite directions
      const w = Math.sin(this.time0 * 5 + b.bar * 2) * 0.06;
      const sx = b.scale * (1 + w), sy = b.scale * (1 - w);
      b.img.setScale(sx, sy).setAlpha(b.shield > 0 ? 0.6 : b.img.alpha === 0.6 ? 1 : b.img.alpha);
      const spin = b.pausing > 0 ? 14 : 4;
      b.eyes.forEach((e, i) => {
        const side = i ? 1 : -1;
        e.setPosition(b.img.x + side * 46 * sx, b.img.y - 22 * sy)
          .setScale(sx * (0.88 + Math.sin(this.time0 * 3 + i * 2) * 0.06))
          .setAlpha(b.img.alpha);
        e.rotation += side * spin * dt;
      });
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
      }
      return;
    }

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

    if (b.shield > 0) b.shield -= dt;
    const goo = b.kind === 'goo', mother = b.kind === 'mothership';
    if (b.kind === 'original') {
      const face = b.pausing <= 0 && this.time0 % 3.1 < 0.14 ? altFrame('boss') : 'boss';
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
      const angry = !mother && s.alive && Math.hypot(s.x - b.x, s.y - b.y) < T.zombieAggroDist * 2;
      const tx = s.alive ? s.x : WIDTH / 2, ty = s.alive ? s.y : HEIGHT / 3;
      const d = Math.hypot(tx - b.x, ty - b.y);
      if (mother) {
        this.flyMothership(b, dt);
      } else if (d > 0.5) {
        const v = b.speed * (angry ? (goo ? 1.5 : 2) : 1);
        b.x += ((tx - b.x) / d) * v * dt;
        b.y += ((ty - b.y) / d) * v * dt;
      }
      if (b.flash > 0) b.img.setTint(0x777777).setTintMode(Phaser.TintModes.ADD);
      else if (angry && !goo) b.img.setTint(0xff8080).setTintMode(Phaser.TintModes.MULTIPLY);
      else b.img.clearTint();

      // Laser: 0.25s charge-up, then fire from the edge facing the ship
      if (b.charging > 0) {
        b.charging -= dt;
        (goo ? this.fx.goo : this.fx.fire).explode(2, b.x + rand(-b.r, b.r) * 0.5, b.y + rand(-b.r, b.r) * 0.5);
        if (b.charging <= 0 && s.alive) {
          if (goo) this.lobGoo(b);
          else this.fireBossLaser(b);
        }
      } else if (b.beam === 'off' || b.core) { // the Mothership's turrets rest during the beam, until its armor is off
        b.laserTimer -= dt * (b.core ? 2 : 1);
        if (b.laserTimer <= 0) {
          b.charging = 0.25;
          b.laserTimer = b.laserInterval * rand(0.6, 1.4);
        }
      }

      // Barf timer
      b.barfTimer -= dt;
      if (b.barfTimer <= 0 && b.charging <= 0 && b.beam === 'off') {
        b.pausing = T.barfPauseSeconds;
        const stingerRate = Math.pow(2, (-T.barfStingerSemitones * b.barfIndex) / 12);
        audio.play('sfx-barf-stinger', { rate: stingerRate });
      }
    }
    if (b.flash > 0) b.flash -= dt;
    b.img.setPosition(b.x, b.y);
    b.scale = scale;
  }

  private fireBossLaser(b: Boss) {
    const s = this.ship;
    let dx = s.x - b.x, dy = s.y - b.y;
    let d = Math.hypot(dx, dy) || 1;
    let x = b.x + (dx / d) * b.r, y = b.y + (dy / d) * b.r;
    if (b.kind === 'mothership') {
      // Left and right turrets take turns
      b.turret = b.turret === 1 ? -1 : 1;
      x = b.x + b.turret * b.r * 1.15;
      y = b.y + b.r * 0.55;
      d = Math.hypot(s.x - x, s.y - y) || 1;
      dx = s.x - x;
      dy = s.y - y;
    }
    const img = fit(this.add.image(x, y, 'boss-laser'), 24).setDepth(18);
    this.bossLasers.push({ img, x, y, vx: (dx / d) * T.bossLaserSpeed, vy: (dy / d) * T.bossLaserSpeed, dead: false, bounces: 0 });
    this.cameras.main.flash(60, 255, 160, 60, false);
    audio.play('sfx-boss-laser');
  }

  /** The boss barfs zombies out of its mouth — more and tougher each time. */
  private barf(b: Boss) {
    const goo = b.kind === 'goo';
    const n = b.small ? 2 + b.barfIndex : T.barfBaseCount + T.barfCountGrowth * b.barfIndex;
    const armoredShare = Math.min(1, T.barfArmoredStep * b.barfIndex);
    const mx = b.x, my = goo ? b.y : b.y + b.r * BOSS_MOUTH_Y;
    for (let i = 0; i < n; i++) {
      if (b.kind === 'mothership') {
        this.dropPod(b, i, n, Math.random() < armoredShare);
        continue;
      }
      // The Original spews a downward fan; Big Goo erupts like a geyser in every direction
      const a = Phaser.Math.DegToRad(goo ? ((i + rand(0.1, 0.9)) / n) * 360 : rand(15, 165));
      const v = goo ? rand(380, 560) : rand(220, 420);
      this.addZombie(mx, my, Math.random() < armoredShare, true, Math.cos(a) * v, Math.sin(a) * v);
    }
    if (Math.random() < T.barfPowerUpChance) {
      this.addPickup(this.randomPickup(), mx, my, rand(-120, 120), rand(120, 220), false);
    }
    this.fx.goo.explode(60, mx, my);
    this.cameras.main.shake(220, 0.008);
    audio.play(b.kind === 'mothership' ? 'sfx-pod-drop' : 'sfx-barf');
    b.barfIndex++;
    audio.setMusicRate(Math.max(0.5, Math.pow(2, (-T.bossMusicSemitones * b.barfIndex) / 12)));
    b.barfTimer = rand(T.barfMinSeconds, T.barfMaxSeconds) * (b.small ? 0.6 : 1);
    b.img.clearTint();
  }

  /** Big Goo throws a blob at the ship. A ring marks the landing spot, and it leaves a sticky puddle. */
  private lobGoo(b: Boss) {
    const s = this.ship;
    const x = Phaser.Math.Clamp(s.x + rand(-40, 40), 40, WIDTH - 40);
    const y = Phaser.Math.Clamp(s.y + rand(-40, 40), 40, HEIGHT - 40);
    const mark = this.add.image(x, y, 'ring').setDepth(4).setTint(0xc8ff4a).setTintMode(Phaser.TintModes.FILL);
    const img = this.add.image(b.x, b.y, 'goo-blob').setDepth(18);
    this.lobs.push({ img, mark, x0: b.x, y0: b.y, x, y, t: 0 });
    audio.play('sfx-goo-lob');
  }

  private clearLobs() {
    for (const l of this.lobs) {
      l.img.destroy();
      l.mark.destroy();
    }
    this.lobs = [];
  }

  private updateGoo(dt: number) {
    const s = this.ship;
    const R = T.gooPuddleRadius;
    for (const l of [...this.lobs]) {
      l.t += dt / T.gooLobFlight;
      const k = Math.min(1, l.t), arc = Math.sin(k * Math.PI);
      l.img.setPosition(l.x0 + (l.x - l.x0) * k, l.y0 + (l.y - l.y0) * k - arc * 110).setScale(0.35 + 0.35 * k + arc * 0.7);
      l.img.rotation += 6 * dt;
      l.mark.setScale(((R * 0.55) / 32) * (1.5 - 0.5 * k)).setAlpha(0.35 + 0.65 * k);
      if (l.t < 1) continue;
      l.img.destroy();
      l.mark.destroy();
      this.lobs = this.lobs.filter((o) => o !== l);
      const img = fit(this.add.image(l.x, l.y, 'goo-puddle'), R * 2.2).setDepth(-20).setAngle(rand(0, 360));
      this.puddles.push({ img, x: l.x, y: l.y, life: T.gooPuddleSeconds });
      this.fx.goo.explode(24, l.x, l.y);
      audio.play('sfx-goo-splat');
      if (T.gooSplatHurts && Math.hypot(s.x - l.x, s.y - l.y) < R * 0.55) this.killShip();
      if (!this.lobs.length) break; // the ship's respawn may have cleared the rest
    }

    this.stuck -= dt;
    for (const p of this.puddles) {
      p.life -= dt;
      p.img.setAlpha(Phaser.Math.Clamp(p.life / 1.2, 0, 0.85));
      if (s.alive && p.life > 0.4 && Math.hypot(s.x - p.x, s.y - p.y) < R) this.stuck = 0.35;
      if (p.life <= 0) p.img.destroy();
    }
    this.puddles = this.puddles.filter((p) => p.life > 0);
    if (this.stuck > 0 && s.alive) s.img.setTint(0x9cff5a).setTintMode(Phaser.TintModes.MULTIPLY);
    else s.img.clearTint();
  }

  /** Big Goo at 0 health: it bursts into two smaller, faster halves. They don't split again. */
  private splitGoo(b: Boss) {
    const hp = Math.ceil((T.bossBaseHp * this.level * T.gooSplitHpPct) / 100);
    const { x, y } = b;
    const r = b.r * 0.62;
    this.removeBoss(b);
    for (const side of [-1, 1]) {
      const h = this.makeBoss('goo', true, Phaser.Math.Clamp(x + side * r * 0.7, r, WIDTH - r), y, r, hp);
      h.entering = false;
      h.shield = 0.9;
      h.vx = side * 520;
      h.vy = -140;
      h.bar = side < 0 ? 0 : 1;
      h.barfIndex = Math.min(1, b.barfIndex);
    }
    this.freeze = 0.14;
    this.score += 250 * this.level;
    this.fx.goo.explode(90, x, y);
    this.cameras.main.shake(500, 0.01);
    audio.play('sfx-goo-split');
    this.floatText(x, y - r - 30, 'IT SPLIT!', '#c8ff4a', 34);
  }

  /** The first half dies: a smaller pop, and the fight goes on. */
  private popHalf(b: Boss) {
    b.dying = 0.9;
    b.pausing = 0;
    b.img.clearTint();
    this.score += 100 * this.level;
    this.floatText(b.x, b.y - b.r - 10, 'ONE DOWN!', '#c8ff4a', 28);
    audio.play('sfx-goo-split');
  }

  private hitBoss(b: Boss, dmg: number, x: number, y: number) {
    if (b.dying > 0 || b.entering || b.shield > 0) return;
    b.hp = Math.max(0, b.hp - dmg);
    b.flash = 0.05;
    this.fx.spark.explode(4, x, y);
    audio.play('sfx-boss-hit', {}, 0.06);
    if (b.kind === 'mothership' && !b.core && b.hp > 0 && b.hp <= b.maxHp / 2) this.blowArmor(b);
    if (b.hp > 0) return;
    if (b.kind === 'goo' && !b.small) this.splitGoo(b);
    else if (this.bosses.some((o) => o !== b && !o.dying)) this.popHalf(b);
    else this.killBoss(b);
  }

  private killBoss(b: Boss) {
    b.dying = 2.5;
    this.freeze = 0.14;
    b.pausing = 0;
    b.img.clearTint();
    this.score += 500 * this.level;
    this.bossesBeaten++;
    const gained = this.lives < T.maxLives;
    this.lives = Math.min(T.maxLives, this.lives + 1);
    this.bossLasers.forEach((l) => l.img.destroy());
    this.bossLasers = [];
    this.clearLobs();
    this.clearPods(true);
    b.beam = 'off';
    this.puddles.forEach((p) => (p.life = Math.min(p.life, 0.5)));
    this.cameras.main.shake(2400, 0.006);
    audio.play('sfx-boss-die');
    audio.setMusicRate(1);
    this.floatText(b.x, b.y - b.r - 20, gained ? 'BOSS DEFEATED!  +1 LIFE' : 'BOSS DEFEATED!', '#ffd84a', 30);
  }

  // ── Shots & collisions ──────────────────────────────────────────────────────

  private updateShots(dt: number) {
    for (const list of [this.lasers, this.bossLasers]) {
      for (const l of list) {
        const x0 = l.x, y0 = l.y;
        l.x += l.vx * dt;
        l.y += l.vy * dt;
        if (list === this.lasers && T.islandsReflect) this.bounce(l, x0, y0);
        l.img.setPosition(l.x, l.y);
        if (l.x < -30 || l.x > WIDTH + 30 || l.y < -30 || l.y > HEIGHT + 30) l.dead = true;
      }
    }
    this.prune();
  }

  /** Mirror islands: the player's shots reflect off the edges, and an alien may climb out of the nearest hole. */
  private bounce(l: Shot, x0: number, y0: number) {
    const hit = this.dimension.hitTest(x0, y0, l.x, l.y);
    if (!hit) return;
    // An island drifting behind the boss doesn't shield it
    if (this.bosses.some((b) => !b.dying && this.bossDist(b, hit.x, hit.y) < 6)) return;
    if (++l.bounces > 4) {
      l.dead = true;
      return;
    }
    const slow = l.bounces === 1 ? T.mirrorShotSpeed : 1;
    const dot = l.vx * hit.nx + l.vy * hit.ny;
    l.vx = (l.vx - 2 * dot * hit.nx) * slow;
    l.vy = (l.vy - 2 * dot * hit.ny) * slow;
    l.x = hit.x + hit.nx * 2;
    l.y = hit.y + hit.ny * 2;
    l.img.setRotation(Math.atan2(l.vx, -l.vy));
    if (T.mirrorShotsHurt) l.img.setTint(0xff4fc3).setTintMode(Phaser.TintModes.FILL);
    this.fx.spark.explode(5, hit.x, hit.y);
    audio.play('sfx-mirror', {}, 0.05);
    this.popAlien(hit.island, hit.x, hit.y);
  }

  private popAlien(island: Island, x: number, y: number) {
    if (this.state !== 'playing' || island.cooldown > 0) return;
    if (this.zombies.filter((z) => z.alien).length >= T.alienMax) return;
    island.cooldown = T.alienCooldown;
    const h = this.dimension.nearestHole(island, x, y);
    const z = this.addZombie(h.x, h.y, false, false, rand(-60, 60), -200, true);
    z.launch = 0.5;
    this.fx.purple.explode(18, h.x, h.y);
    audio.play('sfx-alien');
  }

  private prune() {
    const keep = (l: Shot) => {
      if (l.dead) l.img.destroy();
      return !l.dead;
    };
    this.lasers = this.lasers.filter(keep);
    this.bossLasers = this.bossLasers.filter(keep);
  }

  private collide() {
    const zr = SIZES.zombieR;
    for (const l of this.lasers) {
      for (const z of this.zombies) {
        if (!z.alive || l.dead || z.hypno > 0) continue; // your shots pass through zombies on your side
        if ((l.x - z.x) ** 2 + (l.y - z.y) ** 2 < (zr + 3) ** 2) {
          l.dead = true;
          this.hitZombie(z, 1, l.x, l.y);
        }
      }
      for (const p of this.pods) {
        if (l.dead || p.t >= 1 || Math.hypot(l.x - p.x, l.y - p.y) > 24) continue;
        l.dead = true;
        this.popPod(p, true);
      }
      for (const b of this.bosses) {
        if (l.dead || b.dying || this.bossDist(b, l.x, l.y) >= 0) continue;
        l.dead = true;
        this.hitBoss(b, b.core ? T.motherCoreDamage : 1, l.x, l.y);
        if (b.beam === 'on' && --b.beamHits <= 0) this.breakBeam(b);
      }
    }
    this.prune();

    const s = this.ship;
    if (!s.alive) return;
    const hr = SIZES.shipHitR;
    const danger = T.mirrorShotsHurt ? [...this.bossLasers, ...this.lasers.filter((l) => l.bounces > 0)] : this.bossLasers;
    for (const l of danger) {
      if (Math.hypot(l.x - s.x, l.y - s.y) < hr + (l.bounces > 0 ? 3 : 6)) {
        l.dead = true;
        this.killShip();
        return;
      }
    }
    for (const z of this.zombies) {
      if (z.alive && z.hypno <= 0 && Math.hypot(z.x - s.x, z.y - s.y) < zr + hr - 4) {
        this.killShip();
        return;
      }
    }
    if (this.bosses.some((b) => !b.dying && b.shield <= 0 && this.bossDist(b, s.x, s.y) < hr - 6)) this.killShip();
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

  private randomPickup(): PickupKind {
    const r = Math.random();
    if (r < T.cheeseburgerChance) return 'cheeseburger';
    return r < T.cheeseburgerChance + T.hypnoChance ? 'hypno' : pick(COMMON);
  }

  private addPickup(kind: PickupKind, x: number, y: number, vx: number, vy: number, floater: boolean) {
    const img = fit(this.add.image(x, y, `powerup-${kind}`), SIZES.pickupR * 2).setDepth(5);
    this.pickups.push({ img, kind, x, y, vx, vy, life: T.pickupLifetime, floater, dead: false, t: Math.random() * 6 });
  }

  /** Rare pickup: +1 of every power-up. Parts that are already maxed are worth +100 each. */
  private eatCheeseburger(x: number, y: number) {
    audio.play('sfx-cheeseburger');
    let bonus = 0;
    for (const k of KINDS) if (!this.applyPowerUp(k, false)) bonus += 100;
    this.score += bonus;
    this.floatText(x, y - 34, 'CHEESEBURGER!', '#ffd84a', 30);
    this.time.delayedCall(250, () => this.floatText(x, y - 4, bonus ? `ONE OF EVERYTHING  +${bonus}` : 'ONE OF EVERYTHING', '#ffffff', 18));
    this.fx.spark.explode(40, x, y);
    this.fx.fire.explode(20, x, y);
    this.cameras.main.flash(150, 255, 216, 74);
  }

  private updateFloaters(dt: number) {
    this.floaterTimer -= dt;
    if (this.floaterTimer > 0) return;
    this.floaterTimer = rand(T.floaterMinSeconds, T.floaterMaxSeconds);
    const left = Math.random() < 0.5;
    this.addPickup(this.randomPickup(), left ? -30 : WIDTH + 30, rand(140, HEIGHT - 140), left ? 110 : -110, 0, true);
  }

  private updatePickups(dt: number) {
    const s = this.ship;
    for (const p of this.pickups) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt + (p.floater ? Math.sin(p.t * 3) * 40 * dt : 0);
      if (!p.floater) {
        p.vx *= 1 - 2 * dt;
        p.vy *= 1 - 2 * dt;
        p.life -= dt;
        if (p.life <= 0) p.dead = true;
        p.x = Phaser.Math.Clamp(p.x, 20, WIDTH - 20);
        p.y = Phaser.Math.Clamp(p.y, 20, HEIGHT - 20);
      } else if (p.x < -60 || p.x > WIDTH + 60) {
        p.dead = true;
      }
      p.img.setPosition(p.x, p.y).setScale(p.img.scale).setAlpha(!p.floater && p.life < 2 && Math.sin(p.t * 20) > 0 ? 0.3 : 1);
      p.img.setAngle(Math.sin(p.t * 2) * 10);
      if (s.alive && !p.dead && Math.hypot(p.x - s.x, p.y - s.y) < SIZES.pickupR + SIZES.shipHitR + 8) {
        p.dead = true;
        if (p.kind === 'cheeseburger') {
          this.eatCheeseburger(p.x, p.y);
          continue;
        }
        const ok = this.applyPowerUp(p.kind);
        const names: Record<Kind, string> = { speed: '+SPEED', multishot: '+MULTI-SHOT', hammer: isTouch() ? '+HAMMER' : '+HAMMER (press H)', hypno: isTouch() ? '+HYPNO RING' : '+HYPNO RING (press R)' };
        if (ok) this.floatText(p.x, p.y - 30, names[p.kind], '#ffd84a');
        else {
          this.score += 100;
          this.floatText(p.x, p.y - 30, 'MAXED!  +100', '#ffd84a');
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

  /** Smashes up to 10 random zombies on screen. The boss counts as one target. */
  private useHammer() {
    if (this.paused || this.hammers <= 0 || this.state !== 'playing' || !this.ship.alive) return;
    const onScreen = (x: number, y: number) => x > -10 && x < WIDTH + 10 && y > -10 && y < HEIGHT + 10;
    const zs = Phaser.Utils.Array.Shuffle(this.zombies.filter((z) => z.alive && z.hypno <= 0 && onScreen(z.x, z.y)));
    const bs = this.bosses.filter((b) => !b.dying && !b.entering && b.shield <= 0);
    const targets: (Zombie | Boss)[] = [...bs, ...zs].slice(0, T.hammerTargets);
    if (targets.length === 0) {
      this.floatText(this.ship.x, this.ship.y - 50, 'NO ZOMBIES TO SMASH', '#aabbcc');
      return;
    }
    this.hammers--;
    targets.forEach((t, i) => this.time.delayedCall(i * 90, () => this.smash(t)));
  }

  private smash(t: Zombie | Boss) {
    const isBoss = 'maxHp' in t;
    if (isBoss ? t.dying > 0 || !this.bosses.includes(t) : !(t as Zombie).alive) return;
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
        if (isBoss) this.hitBoss(t as Boss, Math.ceil(((t as Boss).maxHp * T.hammerBossDamagePct) / 100), t.x, t.y);
        else if ((t as Zombie).alive) this.killZombie(t as Zombie);
      },
    });
  }

  // ── Hypno Ring ──────────────────────────────────────────────────────────────

  /** A ring around the ship: every zombie that touches it switches to your side. Bosses are immune. */
  private useHypno() {
    if (this.paused || this.hypnos <= 0 || this.ringTime > 0 || this.state !== 'playing' || !this.ship.alive) return;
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
    this.ring.setPosition(s.x, s.y).setScale(r / 194).setAlpha(Math.min(1, this.ringTime / 0.3));
    this.ring.rotation += 5 * dt;
    for (const z of this.zombies) {
      if (z.alive && z.inside && z.hypno <= 0 && Math.hypot(z.x - s.x, z.y - s.y) < r + SIZES.zombieR * 0.5) this.hypnotize(z);
    }
  }

  private hypnotize(z: Zombie) {
    z.hypno = T.hypnoSeconds + T.hypnoFuseSeconds;
    z.launch = 0;
    z.eyes = (z.alien ? [0] : [-1, 1]).map(() => this.add.image(z.x, z.y, 'goo-eye').setDepth(10.5));
    this.fx.purple.explode(10, z.x, z.y);
  }

  /** A hypnotized zombie charges the nearest enemy and takes one hit off it. Returns true once it has exploded. */
  private huntZombies(z: Zombie, dt: number): boolean {
    z.hypno -= dt;
    if (z.hypno <= 0) {
      this.crash(z);
      return true;
    }
    let best: Zombie | Boss | null = null;
    let bestD = Infinity;
    for (const o of this.zombies) {
      if (!o.alive || o.hypno > 0) continue;
      const d = Math.hypot(o.x - z.x, o.y - z.y);
      if (d < bestD) [best, bestD] = [o, d];
    }
    for (const b of this.bosses) {
      if (b.dying > 0 || b.entering || b.shield > 0) continue;
      const d = this.bossDist(b, z.x, z.y) + SIZES.zombieR;
      if (d < bestD) [best, bestD] = [b, d];
    }
    if (!best) return false; // nobody left to hit: wait for the fuse
    if (bestD < SIZES.zombieR * 2) {
      this.crash(z);
      if ('maxHp' in best) this.hitBoss(best, (best.maxHp * T.hypnoBossDamagePct) / 100, z.x, z.y);
      else this.hitZombie(best, 1, z.x, z.y);
      return true;
    }
    const d = Math.hypot(best.x - z.x, best.y - z.y) || 1;
    z.x += ((best.x - z.x) / d) * T.hypnoSpeed * dt;
    z.y += ((best.y - z.y) / d) * T.hypnoSpeed * dt;
    return false;
  }

  private crash(z: Zombie) {
    this.fx.purple.explode(24, z.x, z.y);
    this.fx.fire.explode(16, z.x, z.y);
    audio.play('sfx-hypno-crash', {}, 0.05);
    this.killZombie(z);
  }

  /** Spinning spiral eyes, then white flashes that speed up until it blows. */
  private showHypno(z: Zombie, dt: number) {
    const k = SIZES.zombieR / 44; // art is drawn at 88px
    z.eyes.forEach((e, i) => {
      const side = z.alien ? 0 : i ? 1 : -1;
      e.setPosition(z.x + side * 15 * k, z.y + (z.alien ? 1 : -4) * k).setScale(((z.alien ? 44 : 36) / 96) * k);
      e.rotation += (side || 1) * 9 * dt;
    });
    const fuse = 1 - z.hypno / Math.max(0.01, T.hypnoFuseSeconds); // 0 → 1 while flashing
    if (fuse > 0 && Math.sin(fuse * fuse * 60 + fuse * 14) > 0) z.img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else z.img.setTint(0x5a0a48).setTintMode(Phaser.TintModes.ADD);
  }

  private clearZombies() {
    for (const z of this.zombies) {
      z.img.destroy();
      z.eyes.forEach((e) => e.destroy());
    }
    this.zombies = [];
  }

  // ── Zombie Mothership ───────────────────────────────────────────────────────

  /** Half width and half height. Every boss is round except the saucer. */
  private bossShape(b: Boss): [number, number] {
    return b.kind === 'mothership' ? [b.r * 1.28, b.r * 0.82] : [b.r, b.r];
  }

  /** Roughly how far a point is from the boss's edge; negative = inside. */
  private bossDist(b: Boss, x: number, y: number) {
    const [w, h] = this.bossShape(b);
    const dx = x - b.x, dy = y - b.y;
    const d = Math.hypot(dx, dy);
    if (d < 1) return -h;
    return d - d / (Math.hypot(dx / w, dy / h) || 1e-6);
  }

  /** It cruises along the top instead of chasing you, and sweeps its tractor beam below. */
  private flyMothership(b: Boss, dt: number) {
    const s = this.ship;
    const goalX = s.alive ? Phaser.Math.Clamp(s.x + Math.sin(this.time0 * 0.8) * 260, b.r * 1.3, WIDTH - b.r * 1.3) : WIDTH / 2;
    const goalY = 185 + Math.sin(this.time0 * 1.1) * 28;
    const v = b.speed * (b.beam === 'off' ? 1.2 : 0.35);
    const step = Phaser.Math.Clamp((goalX - b.x) * 1.5, -v, v);
    b.x += step * dt;
    b.y += Phaser.Math.Clamp(goalY - b.y, -v, v) * dt;
    b.img.rotation += ((step / b.speed) * 0.07 - b.img.rotation) * Math.min(1, dt * 3);

    b.beamTimer -= dt;
    const sweep = 0.75;
    if (b.beam === 'off') {
      if (b.beamTimer > 0 || !s.alive) return;
      b.beam = 'warn';
      b.beamTimer = 0.9;
      // Start on the far side of the ship and sweep across it
      b.beamDir = s.x > b.x ? 1 : -1;
      b.beamAngle = -b.beamDir * sweep;
      audio.play('sfx-beam');
    } else if (b.beam === 'warn') {
      if (b.beamTimer > 0) return;
      b.beam = 'on';
      b.beamTimer = T.beamSeconds;
      b.beamHits = T.beamBreakHits;
    } else {
      b.beamAngle += (b.beamDir * sweep * 2 * dt) / T.beamSeconds;
      if (b.beamTimer <= 0) this.endBeam(b);
    }
  }

  private endBeam(b: Boss) {
    b.beam = 'off';
    b.beamTimer = T.beamEverySeconds * rand(0.8, 1.2);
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
      return [(-dx / d) * T.beamPull, (-dy / d) * T.beamPull];
    }
    return [0, 0];
  }

  private drawMothershipLights(b: Boss) {
    const g = this.beamGfx;
    if (b.dying > 0) return;
    if (b.core) g.fillStyle(0xff4fc3, 0.25 + 0.2 * Math.sin(this.time0 * 14)).fillCircle(b.x, b.y + b.r * 0.2, b.r * 0.62);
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

  /** Half health: the armor flies off. The core takes extra damage, but the turrets fire twice as fast. */
  private blowArmor(b: Boss) {
    b.core = true;
    b.img.setTexture('boss-mothership-core');
    fit(b.img, b.r * 2.75);
    b.baseScale = b.scale = b.img.scale;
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
  private dropPod(b: Boss, i: number, n: number, armored: boolean) {
    const s = this.ship;
    const x0 = b.x, y0 = b.y + b.r * 0.6;
    let x1 = 0, y1 = 0;
    for (let tries = 0; tries < 12; tries++) {
      x1 = 60 + ((i + rand(0.1, 0.9)) / n) * (WIDTH - 120);
      y1 = rand(HEIGHT * 0.52, HEIGHT - 60);
      if (!s.alive || Math.hypot(x1 - s.x, y1 - s.y) > 170) break;
    }
    const mark = this.add.image(x1, y1, 'ring').setDepth(4).setTint(0xffb02e).setTintMode(Phaser.TintModes.FILL).setScale(0.9);
    const img = fit(this.add.image(x0, y0, 'pod'), 52).setDepth(14);
    this.pods.push({ img, mark, x0, y0, x1, y1, x: x0, y: y0, t: 0, armored });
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
      this.addZombie(p.x1, p.y1, p.armored, true).launch = 0.35;
    }
  }

  private popPod(p: Pod, shot: boolean) {
    p.t = 1;
    p.img.destroy();
    p.mark.destroy();
    this.pods = this.pods.filter((o) => o !== p);
    this.fx.goo.explode(18, p.x, p.y);
    if (!shot) return;
    this.score += 15;
    this.floatText(p.x, p.y - 18, '+15', '#ffd08a', 16);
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
    if (this.state === 'choosing' || this.state === 'gameOver') return;
    this.paused = !this.paused;
    this.touch.reset();
    if (this.paused) {
      this.tweens.pauseAll();
      this.time.paused = true;
      const items: Phaser.GameObjects.GameObject[] = [
        this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x000000, 0.7),
        text(this, WIDTH / 2, 220, 'PAUSED', 72),
        button(this, WIDTH / 2, 360, 'RESUME', () => this.togglePause()),
        ...(TUNABLE ? [button(this, WIDTH / 2, 440, 'TUNING ⚙', () => this.game.events.emit('toggle-tuning'), 320, 60, 0x44506a)] : []),
        button(this, WIDTH / 2, TUNABLE ? 520 : 440, 'QUIT TO MENU', () => this.scene.start('Title'), 320, 60, 0x8a2a2a),
      ];
      this.overlay = this.add.container(0, 0, items).setDepth(250);
    } else {
      this.tweens.resumeAll();
      this.time.paused = false;
      this.overlay?.destroy();
      this.overlay = null;
    }
  }

  private cheat(c: string) {
    if (this.paused) this.togglePause();
    if (c === 'cheeseburger') {
      this.addPickup('cheeseburger', Phaser.Math.Clamp(this.ship.x + 120, 40, WIDTH - 40), this.ship.y, 0, 0, false);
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
    if (this.state !== 'playing' && this.state !== 'intro') return;
    this.clearZombies();
    this.clearPods();
    this.squad = null;
    this.spawnQueue = [];
    [...this.bosses].forEach((b) => this.removeBoss(b));
    this.clearLobs();
    this.puddles.forEach((p) => (p.life = 0));
    if (c === 'boss') this.wave = 6;
    else if (this.wave < 6) this.wave++;
    else return this.levelComplete();
    this.startWave();
  }

  // ── Presentation ────────────────────────────────────────────────────────────

  private makeFx() {
    const base = { emitting: false, lifespan: { min: 300, max: 700 } };
    this.fx = {
      goo: this.add.particles(0, 0, 'goo', { ...base, speed: { min: 60, max: 260 }, scale: { start: 0.9, end: 0 }, tint: [0x6fdc3a, 0x3f9a1a, 0xa8ff6a] }).setDepth(25),
      spark: this.add.particles(0, 0, 'spark', { ...base, speed: { min: 80, max: 320 }, scale: { start: 0.8, end: 0 }, tint: [0xffffff, 0xffee88], blendMode: 'ADD' }).setDepth(26),
      fire: this.add.particles(0, 0, 'goo', { ...base, speed: { min: 40, max: 240 }, scale: { start: 1.2, end: 0 }, tint: [0xff5500, 0xffaa00, 0xffdd55], blendMode: 'ADD' }).setDepth(26),
      purple: this.add.particles(0, 0, 'spark', { ...base, speed: { min: 50, max: 260 }, scale: { start: 1, end: 0 }, tint: [0xbb66ff, 0xe6c2ff], blendMode: 'ADD' }).setDepth(26),
    };
  }

  private makeHud() {
    const left = (x: number, y: number, s: string, size = 22, color = '#ffffff') =>
      text(this, x, y, s, size, color).setOrigin(0, 0).setDepth(100);
    const scoreX = isTouch() ? WIDTH - 96 : WIDTH - 20;
    this.hud = {
      level: left(20, 14, ''),
      ammo: left(20, 84, ''),
      score: text(this, scoreX, 14, '', 26).setOrigin(1, 0).setDepth(100),
      zombies: text(this, WIDTH / 2, 16, '', 20, '#c8e8c8').setOrigin(0.5, 0).setDepth(100),
    };
    if (this.startLevel > 1) text(this, scoreX, 46, 'PRACTICE', 18, '#8fd0ff').setOrigin(1, 0).setDepth(100);
    this.lifeIcons = Array.from({ length: 9 }, (_, i) =>
      fit(this.add.image(34 + i * 30, 62, 'ship'), 22, 28).setDepth(100).setVisible(false));
    this.puIcons = {} as typeof this.puIcons;
    KINDS.forEach((k, i) => {
      const x = 36 + i * 76 + (i === 3 ? 28 : 0); // room for the hammer's key hint
      const icon = fit(this.add.image(x, 136, `powerup-${k}`), 34).setDepth(100);
      const label = left(x + 21, 129, '', 22);
      this.puIcons[k] = { icon, label };
    });
    const bw = 560;
    // Two bars, for when Big Goo splits; a single boss uses the first at full width
    this.bossBars = [0, 1].map(() => ({
      bg: this.add.rectangle(WIDTH / 2, 30, bw + 6, 26, 0x000000, 0.8).setStrokeStyle(2, 0xff5544).setDepth(100),
      fill: this.add.rectangle(WIDTH / 2 - bw / 2, 30, bw, 20, 0xff3322).setOrigin(0, 0.5).setDepth(101),
    }));
    this.bossLabel = text(this, WIDTH / 2, 58, '', 18, '#ffaaaa').setDepth(101);
  }

  private setText(t: Phaser.GameObjects.Text, s: string) {
    if (t.text !== s) t.setText(s);
  }

  private updateHud() {
    this.setText(this.hud.level, `LEVEL ${this.level}  ·  ${this.wave === 6 ? 'BOSS' : `WAVE ${this.wave}/5`}`);
    this.setText(this.hud.score, `SCORE ${this.score}`);
    this.lifeIcons.forEach((ic, i) => ic.setVisible(i < this.lives));

    const empty = this.ammo < T.rechargeBelow;
    const recharge = empty ? `   RECHARGING ${(T.rechargeSeconds - this.rechargeTimer).toFixed(1)}s` : '';
    this.setText(this.hud.ammo, `AMMO ${this.ammo}${recharge}`);
    this.hud.ammo.setColor(this.ammo === 0 ? (Math.sin(this.time0 * 10) > 0 ? '#ff4444' : '#ffaaaa') : this.ammo < 10 ? '#ffaa44' : '#ffffff');

    const counts: Record<Kind, number> = { speed: this.speedStacks, multishot: this.multiStacks, hammer: this.hammers, hypno: this.hypnos };
    const hint: Partial<Record<Kind, string>> = { hammer: ' H', hypno: ' R' };
    for (const k of KINDS) {
      const n = counts[k];
      this.puIcons[k].icon.setAlpha(n > 0 ? 1 : 0.25);
      this.setText(this.puIcons[k].label, hint[k] ? `×${n}${n > 0 && !isTouch() ? hint[k] : ''}` : `${n}`);
      this.puIcons[k].label.setAlpha(n > 0 ? 1 : 0.4);
    }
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
      const w = halves ? 270 : 560;
      const cx = halves ? WIDTH / 2 + (i ? 145 : -145) : WIDTH / 2;
      bar.bg.setPosition(cx, 30).setSize(w + 6, 26);
      bar.fill.setPosition(cx - w / 2, 30).setSize(w * (b.hp / b.maxHp), 20);
    });

    const alive = this.zombies.filter((z) => z.alive && !z.alien).length + this.spawnQueue.length;
    this.setText(this.hud.zombies, showBoss ? '' : this.state === 'playing' ? `ZOMBIES ${alive}` : '');
    if (!showBoss && this.wave === 6 && alive > 0) this.setText(this.hud.zombies, `FINISH THE BARF ZOMBIES: ${alive}`);
  }

  private banner(title: string, sub: string, color = '#ffffff') {
    const t1 = text(this, WIDTH / 2, HEIGHT / 2 - 30, title, 64, color).setDepth(110);
    const t2 = text(this, WIDTH / 2, HEIGHT / 2 + 35, sub, 26, '#dddddd').setDepth(110);
    for (const t of [t1, t2]) {
      t.setScale(0.6).setAlpha(0);
      this.tweens.add({ targets: t, scale: 1, alpha: 1, duration: 250, ease: 'Back.out' });
      this.tweens.add({ targets: t, alpha: 0, duration: 400, delay: 1800, onComplete: () => t.destroy() });
    }
  }

  private floatText(x: number, y: number, s: string, color = '#ffffff', size = 20) {
    const t = text(this, x, y, s, size, color).setDepth(110);
    this.tweens.add({ targets: t, y: y - 50, alpha: 0, duration: 1300, ease: 'Quad.out', onComplete: () => t.destroy() });
  }

  private drawHitboxes() {
    const g = this.hitboxes;
    g.clear();
    if (!T.showHitboxes) return;
    g.lineStyle(1, 0x00ff00);
    if (this.ship.alive) g.strokeCircle(this.ship.x, this.ship.y, SIZES.shipHitR);
    for (const z of this.zombies) if (z.alive) g.strokeCircle(z.x, z.y, SIZES.zombieR);
    for (const b of this.bosses) {
      const [w, h] = this.bossShape(b);
      g.strokeEllipse(b.x, b.y, w * 2, h * 2);
    }
    for (const p of this.pods) g.strokeCircle(p.x, p.y, 24);
    for (const p of this.puddles) g.strokeCircle(p.x, p.y, T.gooPuddleRadius);
    for (const l of this.lobs) g.strokeCircle(l.x, l.y, T.gooPuddleRadius * 0.55);
    this.dimension.drawOutlines(g);
    for (const p of this.pickups) g.strokeCircle(p.x, p.y, SIZES.pickupR);
  }
}
