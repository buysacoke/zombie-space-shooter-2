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
  'sfx-zombie-hit': 'Laser hits a zombie (not killed yet; quiet, it plays all the time)',
  'sfx-player-die': 'Ship explodes',
  'sfx-powerup': 'Power-up collected',
  'sfx-cheeseburger': 'Rare Cheeseburger collected (one of every power-up)',
  'sfx-extra-life': 'Extra Life collected',
  'sfx-combo': 'Combo reaches double points (plays higher for triple)',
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
  'sfx-rock-hit': 'Laser hits an asteroid (quiet, it plays often)',
  'sfx-rock-break': 'Asteroid breaks up (plays lower for big ones)',
  'sfx-pede-charge': 'Zombipede is about to charge',
  'sfx-pede-pop': 'A piece of the Zombipede bursts',
  'sfx-squad': 'A group of zombies arrives',
  'sfx-hypno': 'Hypno Ring switches on',
  'sfx-hypno-crash': 'Hypnotized zombie crashes and explodes',
  'sfx-beam': 'Mothership tractor beam warms up',
  'sfx-beam-hum': 'Tractor beam while it is on (loops)',
  'sfx-pod-drop': 'Mothership drops pods',
  'sfx-pod-hatch': 'Pod lands and a zombie climbs out',
  'sfx-armor-blow': 'Mothership armor blows off',
  'sfx-taco-spin': 'Taco Tornado: the Taco starts spinning',
  'sfx-taco-crack': 'The Taco\'s shell cracks at half health',
  'sfx-taco-empty': 'The armored Taco pours out its ingredients',
  'sfx-taco-power': 'Taco power-up collected (double points next level)',
  'sfx-burn': 'Hot sauce sets the ship on fire',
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
  private tempo = 1;
  private pitch = 1;
  private intensity = 0;
  private hum: { gain: GainNode; pitch: AudioParam[]; stop: () => void } | null = null;
  private seqTimer: number | null = null;
  private seqNextTime = 0;
  private seqStep = 0;
  private hall: Hall | null = null;
  private rooms = new Map<number, AudioBuffer>();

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
    this.tempo = this.pitch = 1;
    this.intensity = 0;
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
      this.openHall(SONGS[name]);
      this.seqStep = 0;
      this.seqNextTime = ctx.currentTime + 0.05;
      this.seqTimer = window.setInterval(() => this.tickSequencer(), 25);
    }
  }

  /** Boss music only. 0 = normal, 1 = as hectic as it gets: a little faster and higher, and the built-in tune adds layers. */
  setIntensity(x: number) {
    if (this.musicName !== 'music-boss') return; // or the level music that follows would stay sped up
    this.intensity = x;
    const tempo = 1 + T.bossMusicFaster * Math.round(x * 20) / 20;
    this.pitch = Math.pow(2, Math.round(T.bossMusicHigher * x) / 12); // whole semitones, or it sounds out of tune
    if (tempo === this.tempo) return;
    this.tempo = tempo;
    // Keep the echoes in time with the tune
    if (this.hall && this.ctx) {
      for (const d of this.hall.delays) d.delayTime.setTargetAtTime(this.hall.echoTime / tempo, this.ctx.currentTime, 0.1);
    }
    if (this.musicSource && this.ctx) {
      this.musicSource.playbackRate.setTargetAtTime(1 + (tempo - 1) / 2, this.ctx.currentTime, 0.3); // a recording gets higher as well, so go easy
    }
  }

  /**
   * The tractor beam's hum. Call it every frame while the beam is on: without that it fades out by itself, also when the
   * game is paused. `caught`: louder, and it throbs. `close`, 0 to 1: how far you've been pulled in, which makes it whine higher.
   */
  beamHum(caught: boolean, close: number, pulse: number) {
    if (document.hidden) return;
    const ctx = this.ensure(), now = ctx.currentTime;
    this.hum ??= this.startHum(ctx);
    const g = this.hum.gain.gain;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(caught ? 0.55 + 0.45 * pulse : 0.3, now, 0.04);
    g.setTargetAtTime(0, now + 0.15, 0.06);
    for (const p of this.hum.pitch) p.setTargetAtTime(caught ? 1 + 0.9 * close : 1, now, 0.08);
  }

  private startHum(ctx: AudioContext) {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.sfxGain);
    const buf = this.buffers.get('sfx-beam-hum');
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(gain);
      src.start();
      return { gain, pitch: [src.playbackRate], stop: () => src.stop() };
    }
    // Two buzzy waves slightly out of tune, softened, over a deep hum; a fast wobble makes it sound like a UFO
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 900;
    soft.Q.value = 4;
    soft.connect(gain);
    const wobble = ctx.createOscillator(), depth = ctx.createGain();
    wobble.frequency.value = 7;
    depth.gain.value = 14;
    wobble.connect(depth);
    const made = ([['sawtooth', 165, 0.07], ['sawtooth', 167, 0.07], ['sine', 82, 0.3], ['triangle', 495, 0.06]] as const).map(([type, f, vol]) => {
      const osc = ctx.createOscillator(), level = ctx.createGain(), tune = ctx.createConstantSource(), hz = ctx.createGain();
      // Frequency = f times `tune`, so one number moves the whole hum up
      osc.type = type;
      osc.frequency.value = 0;
      hz.gain.value = f;
      tune.connect(hz).connect(osc.frequency);
      if (type !== 'sine') depth.connect(osc.frequency);
      level.gain.value = vol;
      osc.connect(level).connect(soft);
      osc.start();
      tune.start();
      return { osc, tune };
    });
    wobble.start();
    return {
      gain, pitch: made.map((m) => m.tune.offset),
      stop: () => {
        wobble.stop();
        made.forEach((m) => (m.osc.stop(), m.tune.stop()));
      },
    };
  }

  private stopHum() {
    this.hum?.stop();
    this.hum?.gain.disconnect();
    this.hum = null;
  }

  stopMusic() {
    this.musicName = null;
    this.stopHum();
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
    this.closeHall();
  }

  private tickSequencer() {
    const ctx = this.ctx;
    const song = this.musicName && SONGS[this.musicName];
    if (!ctx || !song) return;
    const stepDur = 60 / song.bpm / 4 / this.tempo;
    // After a long stall, carry on from now instead of playing every missed note at once
    if (this.seqNextTime < ctx.currentTime - 0.3) this.seqNextTime = ctx.currentTime;
    while (this.seqNextTime < ctx.currentTime + 0.12) {
      const when = this.seqNextTime;
      song.step(this.seqStep, stepDur, this.pitch, {
        note: (f, d, type, vol, echo) => this.note(f, when, d, type, vol, this.musicGain, undefined, echo),
        swell: (f, d, vol) => this.swell(f, when, d, vol),
        growl: (f, d, vol) => this.growl(f, when, d, vol),
      }, this.intensity);
      this.seqNextTime += stepDur;
      this.seqStep++;
    }
  }

  // ── The hall: the echoing room behind the built-in music ──
  private openHall(song: Song) {
    const ctx = this.ctx!;
    const input = ctx.createGain();
    const out = ctx.createGain();
    const cut = ctx.createBiquadFilter(); // keep the low notes out, or it turns to mud
    cut.type = 'highpass';
    cut.frequency.value = 220;
    input.connect(cut);

    // Echoes in time with the tune, bouncing left and right
    const echoTime = (60 / song.bpm / 4) * 3;
    const left = ctx.createDelay(2);
    const right = ctx.createDelay(2);
    left.delayTime.value = echoTime;
    right.delayTime.value = echoTime;
    const again = ctx.createGain();
    again.gain.value = 0.4;
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 2200;
    const sides = ctx.createChannelMerger(2);
    cut.connect(soft).connect(left);
    left.connect(right);
    right.connect(again).connect(left);
    left.connect(sides, 0, 0);
    right.connect(sides, 0, 1);
    const echoes = ctx.createGain();
    echoes.gain.value = 0.3;
    sides.connect(echoes).connect(out);

    const room = ctx.createConvolver();
    room.buffer = this.room(song.room);
    const roomGain = ctx.createGain();
    roomGain.gain.value = 0.9;
    cut.connect(room).connect(roomGain).connect(out);
    echoes.connect(room);

    // Growling notes are pushed through this until they crackle a little
    const drive = ctx.createWaveShaper();
    drive.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 9) / 9);
    drive.oversample = '2x';
    drive.connect(out);

    out.connect(this.musicGain);
    this.hall = { in: input, out, drive, delays: [left, right], echoTime };
  }

  /** The sound of an empty room: noise that fades away and gets darker, starting just after the note. */
  private room(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const made = this.rooms.get(seconds);
    if (made) return made;
    const len = Math.ceil(ctx.sampleRate * seconds);
    const wait = Math.ceil(ctx.sampleRate * 0.03);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const data = buf.getChannelData(c);
      let y = 0;
      for (let i = wait; i < len; i++) {
        const t = (i - wait) / (len - wait);
        y += (Math.random() * 2 - 1 - y) * (0.6 - 0.5 * t);
        data[i] = y * Math.pow(10, -3 * t);
      }
    }
    this.rooms.set(seconds, buf);
    return buf;
  }

  private closeHall() {
    if (!this.hall || !this.ctx) return;
    const { out } = this.hall;
    this.hall = null;
    out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
    window.setTimeout(() => out.disconnect(), 1500);
  }

  /** A low, buzzy chord note that rises slowly and sinks again. */
  private swell(freq: number, when: number, dur: number, vol: number) {
    if (!this.hall) return;
    const ctx = this.ctx!;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(180, when);
    filter.frequency.linearRampToValueAtTime(700, when + dur * 0.55);
    filter.frequency.linearRampToValueAtTime(180, when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + dur * 0.55);
    g.gain.linearRampToValueAtTime(0, when + dur);
    filter.connect(g).connect(this.hall.out); // so it fades with the hall when the music stops
    for (const cents of [-6, 6]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = cents;
      osc.connect(filter);
      osc.start(when);
      osc.stop(when + dur + 0.02);
    }
  }

  /** A short, snarling bass note: three buzzy waves, opened wide and snapped shut. */
  private growl(freq: number, when: number, dur: number, vol: number) {
    if (!this.hall) return;
    const ctx = this.ctx!;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 5;
    filter.frequency.setValueAtTime(2600, when);
    filter.frequency.exponentialRampToValueAtTime(350, when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.004);
    g.gain.setValueAtTime(vol, when + dur * 0.5);
    g.gain.linearRampToValueAtTime(0, when + dur);
    filter.connect(g).connect(this.hall.drive);
    for (const [type, f, cents] of [['sawtooth', freq, -9], ['sawtooth', freq, 9], ['square', freq / 2, 0]] as const) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = f;
      osc.detune.value = cents;
      osc.connect(filter);
      osc.start(when);
      osc.stop(when + dur + 0.02);
    }
  }

  // ── Synth helpers ──
  private note(freq: number, when: number, dur: number, type: OscillatorType, vol: number, out: AudioNode, slideTo?: number, echo = 0) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), when + dur);
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g).connect(out);
    // The echo is separate, so the note itself stays short and crisp
    if (echo && this.hall) {
      const send = ctx.createGain();
      send.gain.value = echo;
      g.connect(send).connect(this.hall.in);
    }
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
  'sfx-zombie-hit': (s) => s.tone(260, 0.05, 'triangle', 0.13, 0, 150),
  'sfx-player-die': (s) => {
    s.noise(0.9, 0.45, 3000, 0, 100);
    s.tone(420, 0.8, 'sawtooth', 0.18, 0, 40);
  },
  'sfx-powerup': (s) => [523, 659, 784, 1047].forEach((f, i) => s.tone(f, 0.12, 'square', 0.1, i * 0.06)),
  'sfx-combo': (s, r) => [523, 659, 880].forEach((f, i) => s.tone(f * r, 0.12, 'square', 0.09, i * 0.06, f * r * 1.15)),
  'sfx-extra-life': (s) => [659, 784, 1319, 1047, 1175, 1568].forEach((f, i) => s.tone(f, 0.16, 'square', 0.1, i * 0.09)),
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
  'sfx-rock-hit': (s) => s.noise(0.06, 0.14, 900, 0, 300),
  'sfx-rock-break': (s) => {
    s.noise(0.45, 0.42, 1500, 0, 90);
    s.noise(0.25, 0.2, 3200, 0.05, 500);
    s.tone(130, 0.35, 'triangle', 0.22, 0, 45);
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
  // Warming up; once it's on, beamHum takes over
  'sfx-beam': (s) => {
    for (let i = 0; i < 6; i++) s.tone(130 + i * 40, 0.2, 'sawtooth', 0.05, i * 0.15, 260 + i * 70);
    s.tone(60, 1, 'sine', 0.25, 0, 165);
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
  'sfx-taco-spin': (s) => {
    for (let i = 0; i < 9; i++) s.tone(260 + i * 45, 0.22, 'triangle', 0.16, i * 0.12, 700 + i * 60);
    s.noise(1.2, 0.2, 400, 0, 3500);
  },
  'sfx-taco-crack': (s) => {
    [0, 0.09, 0.16, 0.27].forEach((t, i) => s.noise(0.09, 0.5, 5000 - i * 700, t, 900));
    s.tone(220, 0.5, 'sawtooth', 0.16, 0.1, 60);
  },
  'sfx-taco-empty': (s) => {
    for (let i = 0; i < 10; i++) s.tone(520 - i * 30, 0.12, 'sine', 0.2, i * 0.17, 140);
    s.noise(1.8, 0.18, 1500, 0, 300);
  },
  'sfx-taco-power': (s) => [523, 659, 784, 1047, 1319, 1047, 1319, 1568, 2093].forEach((f, i) => s.tone(f, i === 8 ? 0.4 : 0.12, 'square', 0.1, i * 0.08)),
  'sfx-burn': (s) => {
    s.noise(1.1, 0.4, 900, 0, 5000);
    s.tone(300, 0.9, 'sawtooth', 0.12, 0, 1100);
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

// The built-in music. A music-*.mp3 file with the same name plays instead.
interface Hall {
  in: GainNode;
  out: GainNode;
  drive: WaveShaperNode;
  delays: DelayNode[];
  echoTime: number;
}
interface Players {
  note: (freq: number, dur: number, type: OscillatorType, vol: number, echo?: number) => void;
  swell: (freq: number, dur: number, vol: number) => void;
  growl: (freq: number, dur: number, vol: number) => void;
}
interface Song {
  bpm: number;
  /** How long the echoing room behind it rings, in seconds. */
  room: number;
  /** `rate`: 1 = normal, higher = higher notes. `intensity`: 0 to 1, how desperate the boss fight is. */
  step: (i: number, stepDur: number, rate: number, play: Players, intensity: number) => void;
}

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

const SONGS: Record<MusicName, Song> = {
  'music-menu': {
    bpm: 84,
    room: 2.6,
    step: (i, d, rate, { note, swell }) => {
      const chords = [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]];
      const ch = chords[Math.floor(i / 16) % 4];
      // The tune never changes; the space around it grows over four rounds, then starts again
      const round = Math.floor(i / 64) % 4;
      if (i % 2 === 0) {
        const f = hz(ch[(i / 2) % 3]) * rate;
        note(f, d * 2.5, 'triangle', 0.12, 1);
        // A tiny bright tick on top keeps each note short and clear inside the echo
        note(f * 2, d * 0.9, 'triangle', 0.035, 0.6);
        // From the second round, every third note also rings an octave up
        if (round > 0 && (i / 2) % 3 === 0) note(f * 2, d * 2, 'triangle', 0.03, 2);
      }
      if (i % 16 === 0) {
        note(hz(ch[0] - 24) * rate, d * 14, 'sine', 0.25);
        note(hz(ch[0] - 12) * rate, d * 12, 'triangle', 0.05); // so the bass can be heard on small speakers
        if (round > 1) {
          swell(hz(ch[0] - 12) * rate, d * 16, 0.03);
          swell(hz(ch[0] - 5) * rate, d * 16, 0.02);
        }
      }
    },
  },
  'music-level': {
    bpm: 138,
    room: 1.6,
    step: (i, d, rate, { note, swell }) => {
      const bass = [45, 45, 57, 45, 48, 48, 60, 48, 43, 43, 55, 43, 40, 40, 52, 47];
      const lead = [69, 0, 72, 0, 76, 0, 74, 72, 67, 0, 71, 0, 74, 72, 71, 0];
      const bar = Math.floor(i / 16) % 4;
      const round = Math.floor(i / 64) % 4; // builds over four rounds, like the menu
      if (i % 2 === 0) {
        const f = hz(bass[(i / 2) % 16]) * rate;
        note(f, d * 1.6, 'square', 0.1, 0.12);
        note(f, d * 1.8, 'triangle', 0.05); // rounder and fuller underneath
        note(f / 2, d * 1.8, 'sine', 0.07);
      }
      const l = lead[i % 16];
      if (bar >= 2 && l) {
        note(hz(l) * rate, d * 1.4, 'square', 0.055, 1.4);
        if (round > 0) note(hz(l + 12) * rate, d * 1.4, 'triangle', 0.035, 2);
      }
      if (i % 4 === 2) note(4000 * rate, 0.03, 'square', 0.015, 0.5);
      if (round > 1 && i % 8 === 0) {
        const root = [45, 48, 43, 40][(i / 8) % 4];
        swell(hz(root) * rate, d * 8, 0.025);
        swell(hz(root + 7) * rate, d * 8, 0.018);
      }
    },
  },
  'music-boss': {
    bpm: 168,
    room: 1.3,
    step: (i, d, rate, { note, swell, growl }, intensity) => {
      const bass = [40, 40, 52, 40, 41, 41, 53, 41, 40, 40, 52, 40, 46, 45, 44, 43];
      const round = Math.floor(i / 64) % 4;
      const f = hz(bass[i % 16]) * rate;
      note(f, d * 0.9, 'sawtooth', 0.09, 0.15);
      growl(f, d * 0.85, 0.09);
      if (i % 4 === 0) {
        note(55 * rate, d * 2, 'sine', 0.35);
        note(110 * rate, d * 1.5, 'triangle', 0.08); // so the heartbeat can be heard on small speakers
      }
      const lead = [76, 75, 76, 79, 76, 75, 72, 0];
      const l = lead[Math.floor(i / 2) % 8];
      if (Math.floor(i / 32) % 2 === 1 && l && i % 2 === 0) {
        note(hz(l) * rate, d * 1.8, 'square', 0.11, 0.8);
        note(hz(l) * rate * 1.006, d * 1.8, 'sawtooth', 0.09, 0.5); // slightly out of tune, for a nasty edge
        if (round > 0) note(hz(l - 12) * rate, d * 1.8, 'sawtooth', 0.05, 0.4);
      }
      // The more hectic it gets, the more joins in, fading in slowly: a soft ticking, then a second heartbeat
      if (intensity > 0.25 && i % 2 === 1) note(3600 * rate, 0.03, 'square', 0.016 * (intensity - 0.25) / 0.75, 0.3);
      if (intensity > 0.5 && i % 4 === 2) note(55 * rate, d * 1.4, 'sine', 0.26 * (intensity - 0.5) / 0.5);
      // One low chord held under everything: the bass creeping past it is what sounds wrong
      if (round > 1 && i % 16 === 0) {
        swell(hz(40) * rate, d * 16, 0.05);
        swell(hz(47) * rate, d * 16, 0.035);
      }
    },
  },
};

export const audio = new AudioManager();
