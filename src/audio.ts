import { AUDIO_URLS } from './assets';
import { T } from './config';

// ── Drop-in sound ─────────────────────────────────────────────────────────────
// Any file saved as assets/audio/<name>.mp3 (or .wav/.ogg/.m4a) replaces the
// built-in synth sound with the same name. Music files loop automatically.

export const SOUNDS: Record<string, string> = {
  'music-menu': 'Title / menu music (loops)',
  'music-level': 'Normal wave music (loops)',
  'music-boss': 'Boss fight music (loops, gets deeper with each barf)',
  'sfx-laser': 'Player laser shot',
  'sfx-empty': 'Out of ammo click',
  'sfx-zombie-die': 'Zombie killed',
  'sfx-armor-hit': 'Laser hits armor (not killed yet)',
  'sfx-player-die': 'Ship explodes',
  'sfx-powerup': 'Power-up collected',
  'sfx-cheeseburger': 'Rare Cheeseburger collected (one of every power-up)',
  'sfx-hammer': 'Hammer smash',
  'sfx-boss-hit': 'Laser hits boss',
  'sfx-boss-laser': 'Boss fires its laser',
  'sfx-barf-stinger': '"Bum, bum, bum" before a barf (plays deeper each time)',
  'sfx-barf': 'Boss barfs out zombies',
  'sfx-boss-die': 'Boss explodes',
  'sfx-level-complete': 'Level complete fanfare',
  'sfx-mirror': 'Shot bounces off a mirror island',
  'sfx-alien': 'Alien pops out of an island hole',
  'sfx-goo-lob': 'Big Goo throws a blob',
  'sfx-goo-splat': 'Goo lands and makes a puddle',
  'sfx-goo-split': 'Big Goo splits in two',
  'sfx-missile': 'Homing missile launches (quiet, it plays often)',
  'sfx-dodge': 'Dodger jumps aside',
  'sfx-lunge': 'Lunger dashes',
  'sfx-steal': 'Thief grabs a power-up',
  'sfx-spit': 'Spitter or Zombipede spits goo',
  'sfx-explode': 'Exploder blows up',
  'sfx-scream': 'Screamer screams',
  'sfx-block': 'Laser hits the shield zombie\'s door',
  'sfx-suit-break': 'Robot suit breaks open',
  'sfx-pede-charge': 'Zombipede is about to charge',
  'sfx-pede-pop': 'A piece of the Zombipede bursts',
  'sfx-squad': 'Warning: a squad is about to arrive from the top or bottom',
  'sfx-hypno': 'Hypno Ring switches on',
  'sfx-hypno-crash': 'Hypnotized zombie crashes and explodes',
  'sfx-beam': 'Mothership tractor beam',
  'sfx-pod-drop': 'Mothership drops pods',
  'sfx-pod-hatch': 'Pod lands and a zombie climbs out',
  'sfx-armor-blow': 'Mothership armor blows off',
  'sfx-warp-in': 'Ship gets pulled into the boss dimension',
  'sfx-warp-out': 'Ship returns to normal space after the boss',
};

type MusicName = 'music-menu' | 'music-level' | 'music-boss';

interface PlayOpts {
  rate?: number;
  volume?: number;
}

class AudioManager {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicGain!: GainNode;
  private sfxGain!: GainNode;
  private buffers = new Map<string, AudioBuffer>();
  private lastPlayed = new Map<string, number>();

  private musicName: MusicName | null = null;
  private musicSource: AudioBufferSourceNode | null = null;
  private musicRate = 1;
  private seqTimer: number | null = null;
  private seqNextTime = 0;
  private seqStep = 0;

  muted = false;

  constructor() {
    // Silent whenever the game isn't on screen. Browsers slow a hidden page down, so its music would crawl along
    let wasOn = false;
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) {
        wasOn = this.ctx.state !== 'suspended'; // Safari may have interrupted it already
        void this.ctx.suspend();
      } else if (wasOn) void this.ctx.resume();
    });
  }

  private ensure(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.connect(this.master);
      this.applyVolumes();
    }
    return this.ctx;
  }

  async loadAll() {
    const ctx = this.ensure();
    await Promise.all(
      Object.entries(AUDIO_URLS).map(async ([name, url]) => {
        try {
          const data = await (await fetch(url)).arrayBuffer();
          this.buffers.set(name, await ctx.decodeAudioData(data));
        } catch (e) {
          console.warn(`Could not load sound "${name}"`, e);
        }
      }),
    );
  }

  /** Browsers (especially iPad Safari) only allow sound after a tap or key press. */
  unlock() {
    const ctx = this.ensure();
    if (ctx.state !== 'running') void ctx.resume();
  }

  applyVolumes() {
    if (!this.ctx) return;
    this.master.gain.value = this.muted ? 0 : 1;
    this.musicGain.gain.value = T.musicVolume;
    this.sfxGain.gain.value = T.sfxVolume;
  }

  toggleMute() {
    this.muted = !this.muted;
    this.applyVolumes();
  }

  has(name: string) {
    return this.buffers.has(name);
  }

  /** Play a sound effect. minGap (seconds) throttles rapid repeats. */
  play(name: string, opts: PlayOpts = {}, minGap = 0) {
    if (document.hidden) return; // or it would all play at once on coming back
    const ctx = this.ensure();
    const now = ctx.currentTime;
    if (minGap > 0) {
      if (now - (this.lastPlayed.get(name) ?? -99) < minGap) return;
      this.lastPlayed.set(name, now);
    }
    const rate = opts.rate ?? 1;
    const volume = opts.volume ?? 1;
    const buf = this.buffers.get(name);
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = rate;
      const g = ctx.createGain();
      g.gain.value = volume;
      src.connect(g).connect(this.sfxGain);
      src.start();
      return;
    }
    SYNTH[name]?.(this.synth(volume), rate);
  }

  // ── Music ──
  playMusic(name: MusicName) {
    if (this.musicName === name) return;
    this.stopMusic();
    this.musicName = name;
    this.musicRate = 1;
    const ctx = this.ensure();
    const buf = this.buffers.get(name);
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(this.musicGain);
      src.start();
      this.musicSource = src;
    } else {
      this.seqStep = 0;
      this.seqNextTime = ctx.currentTime + 0.05;
      this.seqTimer = window.setInterval(() => this.tickSequencer(), 25);
    }
  }

  /** 1 = normal; lower = deeper and slower. */
  setMusicRate(rate: number) {
    this.musicRate = rate;
    if (this.musicSource && this.ctx) {
      this.musicSource.playbackRate.setTargetAtTime(rate, this.ctx.currentTime, 0.3);
    }
  }

  stopMusic() {
    this.musicName = null;
    if (this.musicSource) {
      try {
        this.musicSource.stop();
      } catch {
        // already stopped
      }
      this.musicSource = null;
    }
    if (this.seqTimer !== null) {
      clearInterval(this.seqTimer);
      this.seqTimer = null;
    }
  }

  private tickSequencer() {
    const ctx = this.ctx;
    const song = this.musicName && SONGS[this.musicName];
    if (!ctx || !song) return;
    const stepDur = 60 / song.bpm / 4 / this.musicRate;
    // After a long stall, carry on from now instead of playing every missed note at once
    if (this.seqNextTime < ctx.currentTime - 0.3) this.seqNextTime = ctx.currentTime;
    while (this.seqNextTime < ctx.currentTime + 0.12) {
      song.step(this.seqStep, this.seqNextTime, stepDur, this.musicRate, (f, d, type, vol) =>
        this.note(f, this.seqNextTime, d, type, vol, this.musicGain),
      );
      this.seqNextTime += stepDur;
      this.seqStep++;
    }
  }

  // ── Synth helpers ──
  private note(freq: number, when: number, dur: number, type: OscillatorType, vol: number, out: AudioNode, slideTo?: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), when + dur);
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g).connect(out);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }

  private noise(when: number, dur: number, vol: number, filterFreq: number, out: AudioNode, filterTo?: number) {
    const ctx = this.ctx!;
    const len = Math.ceil(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, when);
    if (filterTo) filter.frequency.exponentialRampToValueAtTime(filterTo, when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(filter).connect(g).connect(out);
    src.start(when);
  }

  private synth(volume: number): Synth {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    return {
      t,
      tone: (f, d, type = 'square', vol = 0.2, delay = 0, slideTo) =>
        this.note(f, t + delay, d, type, vol * volume, this.sfxGain, slideTo),
      noise: (d, vol = 0.3, filt = 2000, delay = 0, filtTo) =>
        this.noise(t + delay, d, vol * volume, filt, this.sfxGain, filtTo),
    };
  }
}

interface Synth {
  t: number;
  tone: (freq: number, dur: number, type?: OscillatorType, vol?: number, delay?: number, slideTo?: number) => void;
  noise: (dur: number, vol?: number, filter?: number, delay?: number, filterTo?: number) => void;
}

// Placeholder sound effects — replaced by any matching file in assets/audio.
const SYNTH: Record<string, (s: Synth, rate: number) => void> = {
  'sfx-laser': (s) => s.tone(1100, 0.08, 'square', 0.06, 0, 300),
  'sfx-empty': (s) => s.tone(180, 0.04, 'square', 0.12),
  'sfx-zombie-die': (s) => {
    s.noise(0.18, 0.25, 1800, 0, 300);
    s.tone(220, 0.2, 'sawtooth', 0.12, 0, 55);
  },
  'sfx-armor-hit': (s) => {
    s.tone(1400, 0.05, 'square', 0.1);
    s.tone(700, 0.08, 'triangle', 0.15);
  },
  'sfx-player-die': (s) => {
    s.noise(0.9, 0.45, 3000, 0, 100);
    s.tone(420, 0.8, 'sawtooth', 0.18, 0, 40);
  },
  'sfx-powerup': (s) => [523, 659, 784, 1047].forEach((f, i) => s.tone(f, 0.12, 'square', 0.1, i * 0.06)),
  'sfx-cheeseburger': (s) => [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => s.tone(f, 0.14, 'square', 0.1, i * 0.07)),
  'sfx-hammer': (s) => {
    s.noise(0.25, 0.5, 900, 0, 120);
    s.tone(110, 0.3, 'sine', 0.5, 0, 35);
    s.tone(1800, 0.05, 'square', 0.06);
  },
  'sfx-boss-hit': (s) => s.tone(150, 0.05, 'square', 0.08, 0, 90),
  'sfx-mirror': (s) => s.tone(2100, 0.12, 'triangle', 0.12, 0, 2900),
  'sfx-alien': (s) => [380, 620, 500, 880].forEach((f, i) => s.tone(f, 0.07, 'square', 0.08, i * 0.05, f * 1.3)),
  'sfx-goo-lob': (s) => s.tone(160, 0.25, 'sine', 0.3, 0, 520),
  'sfx-goo-splat': (s) => {
    s.noise(0.22, 0.35, 1400, 0, 180);
    s.tone(240, 0.2, 'sine', 0.25, 0, 60);
  },
  'sfx-goo-split': (s) => {
    s.noise(0.6, 0.4, 900, 0, 100);
    s.tone(420, 0.35, 'sawtooth', 0.14, 0, 70);
    s.tone(90, 0.3, 'square', 0.12, 0.3, 340);
    s.tone(110, 0.3, 'square', 0.12, 0.42, 420);
  },
  'sfx-missile': (s) => {
    s.noise(0.18, 0.06, 900, 0, 3200);
    s.tone(300, 0.16, 'triangle', 0.07, 0, 720);
  },
  'sfx-dodge': (s) => s.tone(500, 0.1, 'sine', 0.14, 0, 1300),
  'sfx-lunge': (s) => {
    s.noise(0.3, 0.2, 500, 0, 3000);
    s.tone(140, 0.3, 'sawtooth', 0.12, 0, 480);
  },
  'sfx-steal': (s) => [900, 700, 500, 350].forEach((f, i) => s.tone(f, 0.08, 'square', 0.09, i * 0.06)),
  'sfx-spit': (s) => {
    s.noise(0.1, 0.18, 1800, 0, 500);
    s.tone(420, 0.14, 'sine', 0.16, 0, 160);
  },
  'sfx-explode': (s) => {
    s.noise(0.6, 0.5, 1800, 0, 70);
    s.tone(130, 0.5, 'sine', 0.45, 0, 35);
  },
  'sfx-scream': (s) => {
    s.tone(900, 0.9, 'sawtooth', 0.12, 0, 1500);
    s.tone(930, 0.9, 'square', 0.07, 0.03, 1420);
  },
  'sfx-block': (s) => s.tone(1500, 0.07, 'triangle', 0.16, 0, 800),
  'sfx-suit-break': (s) => {
    s.noise(0.4, 0.4, 4000, 0, 300);
    s.tone(700, 0.3, 'square', 0.1, 0, 90);
  },
  'sfx-pede-charge': (s) => [0, 0.12, 0.24, 0.36, 0.48].forEach((t, i) => s.tone(180 + i * 70, 0.1, 'sawtooth', 0.14, t)),
  'sfx-pede-pop': (s) => {
    s.noise(0.18, 0.3, 1600, 0, 200);
    s.tone(320, 0.15, 'square', 0.09, 0, 80);
  },
  'sfx-squad': (s) => [0, 0.22, 0.44].forEach((t) => s.tone(620, 0.12, 'square', 0.08, t, 480)),
  'sfx-hypno': (s) => {
    for (let i = 0; i < 6; i++) s.tone(300 + i * 70, 0.32, 'sine', 0.2, i * 0.13, i % 2 ? 300 : 900);
  },
  'sfx-hypno-crash': (s) => {
    s.noise(0.3, 0.35, 2200, 0, 150);
    s.tone(900, 0.25, 'square', 0.09, 0, 120);
  },
  'sfx-beam': (s) => {
    for (let i = 0; i < 8; i++) s.tone(220, 0.4, 'sawtooth', 0.05, i * 0.4, 330);
    s.tone(110, 3.2, 'sine', 0.2, 0, 140);
  },
  'sfx-pod-drop': (s) => s.tone(1000, 0.7, 'sine', 0.2, 0, 180),
  'sfx-pod-hatch': (s) => {
    s.noise(0.12, 0.35, 3000, 0, 700);
    s.tone(200, 0.2, 'square', 0.1, 0.05, 90);
  },
  'sfx-armor-blow': (s) => {
    s.noise(0.9, 0.5, 3000, 0, 80);
    s.tone(1300, 0.2, 'square', 0.08, 0, 700);
    s.tone(200, 0.9, 'sawtooth', 0.2, 0.1, 1200);
  },
  'sfx-warp-in': (s) => {
    s.tone(80, 0.9, 'sawtooth', 0.12, 0, 1400);
    s.tone(120, 0.9, 'square', 0.06, 0.05, 2200);
    s.noise(0.9, 0.18, 300, 0, 6000);
  },
  'sfx-warp-out': (s) => {
    s.tone(1400, 0.8, 'sawtooth', 0.1, 0, 90);
    s.noise(0.8, 0.15, 6000, 0, 300);
    [784, 1047].forEach((f, i) => s.tone(f, 0.15, 'square', 0.06, 0.7 + i * 0.08));
  },
  'sfx-boss-laser': (s) => {
    s.noise(0.5, 0.35, 600, 0, 80);
    s.tone(70, 0.5, 'sine', 0.4, 0, 30);
  },
  // "Bum, bum, bum" — rate < 1 makes it deeper.
  'sfx-barf-stinger': (s, rate) => {
    for (let i = 0; i < 3; i++) {
      const f = 110 * rate;
      s.tone(f, 0.24, 'sine', 0.55, i * 0.3);
      s.tone(f, 0.18, 'square', 0.12, i * 0.3);
      s.tone(f / 2, 0.24, 'triangle', 0.35, i * 0.3);
    }
  },
  'sfx-barf': (s) => {
    s.noise(0.6, 0.45, 1200, 0, 150);
    s.tone(140, 0.6, 'sawtooth', 0.2, 0, 45);
  },
  'sfx-boss-die': (s) => {
    s.noise(1.8, 0.5, 2500, 0, 60);
    s.tone(300, 1.6, 'sawtooth', 0.25, 0, 30);
    s.tone(80, 1.8, 'sine', 0.4, 0.1, 25);
  },
  'sfx-level-complete': (s) =>
    [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => s.tone(f, i === 6 ? 0.5 : 0.13, 'square', 0.12, i * 0.12)),
};

// Placeholder chiptune music — replaced by music-*.mp3 files.
type NoteFn = (freq: number, dur: number, type: OscillatorType, vol: number) => void;
interface Song {
  bpm: number;
  step: (i: number, when: number, stepDur: number, rate: number, note: NoteFn) => void;
}

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

const SONGS: Record<MusicName, Song> = {
  'music-menu': {
    bpm: 84,
    step: (i, _w, d, rate, note) => {
      const chords = [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]];
      const ch = chords[Math.floor(i / 16) % 4];
      if (i % 2 === 0) note(hz(ch[(i / 2) % 3]) * rate, d * 2.5, 'triangle', 0.12);
      if (i % 16 === 0) note(hz(ch[0] - 24) * rate, d * 14, 'sine', 0.25);
    },
  },
  'music-level': {
    bpm: 138,
    step: (i, _w, d, rate, note) => {
      const bass = [45, 45, 57, 45, 48, 48, 60, 48, 43, 43, 55, 43, 40, 40, 52, 47];
      const lead = [69, 0, 72, 0, 76, 0, 74, 72, 67, 0, 71, 0, 74, 72, 71, 0];
      const bar = Math.floor(i / 16) % 4;
      if (i % 2 === 0) note(hz(bass[(i / 2) % 16]) * rate, d * 1.6, 'square', 0.1);
      const l = lead[i % 16];
      if (bar >= 2 && l) note(hz(l) * rate, d * 1.4, 'square', 0.05);
      if (i % 4 === 2) note(4000 * rate, 0.03, 'square', 0.015);
    },
  },
  'music-boss': {
    bpm: 168,
    step: (i, _w, d, rate, note) => {
      const bass = [40, 40, 52, 40, 41, 41, 53, 41, 40, 40, 52, 40, 46, 45, 44, 43];
      note(hz(bass[i % 16]) * rate, d * 0.9, 'sawtooth', 0.09);
      if (i % 4 === 0) note(55 * rate, d * 2, 'sine', 0.35);
      const lead = [76, 75, 76, 79, 76, 75, 72, 0];
      const l = lead[Math.floor(i / 2) % 8];
      if (Math.floor(i / 32) % 2 === 1 && l && i % 2 === 0) note(hz(l) * rate, d * 1.8, 'square', 0.045);
    },
  },
};

export const audio = new AudioManager();
