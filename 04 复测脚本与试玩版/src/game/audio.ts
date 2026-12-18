import type { Tactic } from './legion';

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

export class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private muted = false;
  private timer: number | null = null;
  private nextTime = 0;
  private step = 0;
  private readonly bpm = 92;
  private lastShoot = -1;
  private lastHit = -1;
  private lastSelect = -1;
  private lastClash = -1;
  private lastCombo = -1;

  setMuted(m: boolean) {
    this.muted = m;
    this.syncOutput();
  }

  get isMuted() {
    return this.muted;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state !== 'running' && !document.hidden) void this.ctx.resume().catch(() => {});
      return;
    }
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    try {
      const ctx = new Ctor();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.muted || document.hidden ? 0 : 0.9;
      this.master.connect(ctx.destination);
      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = 0.2;
      this.musicBus.connect(this.master);
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = 0.55;
      this.sfxBus.connect(this.master);
      const len = Math.floor(ctx.sampleRate * 0.6);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noise = buf;
      document.addEventListener('visibilitychange', this.syncOutput);
      this.syncOutput();
    } catch {
      this.ctx = null;
    }
  }

  private syncOutput = () => {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const quiet = this.muted || document.hidden;
    const gain = this.master.gain;
    const now = ctx.currentTime;
    const currentGain = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(currentGain, now);
    gain.linearRampToValueAtTime(quiet ? 0 : 0.9, now + 0.035);
    if (quiet) {
      if (this.timer !== null) window.clearInterval(this.timer);
      this.timer = null;
      return;
    }
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    if (this.timer === null) {
      this.nextTime = now + 0.1;
      this.timer = window.setInterval(() => this.schedule(), 60);
    }
  };

  duck(amount: number) {
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(0.2 * amount, this.ctx.currentTime, 0.15);
    }
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || document.hidden || this.muted) return;
    const stepDur = 60 / this.bpm / 2;
    // Skip beats missed during a stalled frame without playing them all at once.
    const now = ctx.currentTime;
    if (this.nextTime < now) {
      const missed = Math.ceil((now - this.nextTime) / stepDur);
      this.nextTime += missed * stepDur;
      this.step = (this.step + missed) % 64;
    }
    while (this.nextTime < now + 0.25) {
      this.playStep(this.step, this.nextTime);
      this.step = (this.step + 1) % 64;
      this.nextTime += stepDur;
    }
  }

  private playStep(step: number, t: number) {
    const ctx = this.ctx!;
    const bar = Math.floor(step / 16) % 4;
    const s = step % 16;
    // Dm | Bb | F | C
    const roots = [50, 46, 41, 48];
    const chords = [
      [62, 65, 69],
      [58, 62, 65],
      [57, 60, 65],
      [55, 60, 64],
    ];
    const root = roots[bar];
    if (s === 0 || s === 8 || s === 6 || s === 11) {
      this.drum(t, s === 0 ? 1 : 0.6);
    }
    if (s === 4 || s === 12) this.tom(t);
    if (s % 2 === 0) this.shaker(t, s % 4 === 0 ? 0.5 : 0.28);
    if (s === 0 || s === 8) this.tone(midi(root - 12), t, 0.42, 'triangle', 0.14, 680);
    if (s === 3 || s === 10) this.tone(midi(root - 5), t, 0.2, 'triangle', 0.08, 500);
    if (s % 2 === 1) {
      const ch = chords[bar];
      const n = ch[(s + bar) % ch.length] + (s > 8 ? 12 : 0);
      this.pluck(midi(n), t, 0.22, 0.055);
    }
    if (s === 14 && bar === 3) this.tone(midi(62), t, 0.3, 'sine', 0.05, 2000);
  }

  private tone(
    freq: number,
    t: number,
    dur: number,
    type: OscillatorType,
    gain: number,
    cutoff: number,
    target: GainNode | null = null,
  ) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    osc.connect(f);
    f.connect(g);
    g.connect(target ?? this.musicBus!);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private pluck(freq: number, t: number, dur: number, gain: number) {
    this.tone(freq, t, dur, 'triangle', gain, 2400);
    this.tone(freq * 2, t, dur * 0.6, 'sine', gain * 0.4, 3200);
  }

  private drum(t: number, vel: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(130, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22 * vel, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.connect(g);
    g.connect(this.musicBus!);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  private tom(t: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(120, t + 0.1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.07, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    osc.connect(g);
    g.connect(this.musicBus!);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  private shaker(t: number, vel: number) {
    const ctx = this.ctx!;
    if (!this.noise) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 1.6;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 5200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.035 * vel, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    src.connect(f);
    f.connect(g);
    g.connect(this.musicBus!);
    src.start(t);
    src.stop(t + 0.08);
  }

  private noiseBurst(dur: number, gain: number, freq: number, q = 1, type: BiquadFilterType = 'bandpass', delay = 0, endFreq = freq) {
    const ctx = this.ctx;
    if (!ctx || !this.noise || this.muted || document.hidden) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) f.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxBus!);
    src.start(t, Math.random() * 0.08);
    src.stop(t + dur + 0.02);
  }

  shoot() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastShoot < 0.1) return;
    this.lastShoot = now;
    const pitch = 0.95 + Math.random() * 0.1;
    this.sfxNote(760 * pitch, now, 0.08, 'triangle', 0.038, 395 * pitch);
  }

  hit() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastHit < 0.08) return;
    this.lastHit = now;
    this.noiseBurst(0.07, 0.1, 1300, 0.9);
  }

  clash() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (t - this.lastClash < 0.1) return;
    this.lastClash = t;
    this.noiseBurst(0.18, 0.22, 470 + Math.random() * 70, 0.8);
    this.sfxNote(120, t, 0.24, 'sine', 0.22, 42);
  }

  combo(count: number) {
    if (!this.ctx || this.muted || document.hidden || count < 10 || !Number.isFinite(count)) return;
    const t = this.ctx.currentTime;
    if (t - this.lastCombo < 0.25) return;
    this.lastCombo = t;

    // One sweep can cross a milestone by several kills. Move up the D minor
    // pentatonic scale, capped at A6 so long streaks stay gentle.
    const tier = count < 25 ? 0 : count < 50 ? 1 : Math.min(7, 1 + Math.floor(count / 50));
    const scale = [69, 74, 77, 79, 81, 84, 86, 89, 93];
    const notes = scale.slice(Math.max(0, tier - 2), 2 + tier);
    notes.forEach((note, i) => {
      const bell = i === notes.length - 1;
      this.sfxNote(midi(note), t + i * 0.049, bell ? 0.42 : 0.18, bell ? 'sine' : 'triangle', bell ? 0.068 : 0.05);
    });
    if (tier >= 2) this.noiseBurst(0.06, 0.034, 3500, 1.2, 'highpass', 0.09);
  }

  select(tactic: Tactic) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (t - this.lastSelect < 0.065) return;
    this.lastSelect = t;
    const notes = { guard: [62, 69], volley: [69, 74], nova: [74, 81] }[tactic];
    this.sfxNote(midi(notes[0]), t, 0.11, 'triangle', 0.075);
    this.sfxNote(midi(notes[1]), t + 0.055, 0.17, 'sine', 0.07);
  }

  parry() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // A short bronze strike above the existing thump, with a quieter return.
    this.noiseBurst(0.085, 0.14, 3750, 1.6);
    this.sfxNote(1175, t, 0.44, 'sine', 0.118);
    this.sfxNote(2778, t, 0.18, 'sine', 0.044);
    this.sfxNote(1760, t + 0.055, 0.38, 'sine', 0.067);
    this.sfxNote(1175, t + 0.16, 0.48, 'sine', 0.035);
  }

  skill(tactic: Tactic) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (tactic === 'guard') {
      // Broad rising fifths meet the front line at 210 ms.
      this.noiseBurst(0.31, 0.19, 420, 0.8, 'bandpass', 0, 2450);
      this.sfxNote(147, t, 0.44, 'triangle', 0.15, 294);
      this.sfxNote(220, t + 0.065, 0.42, 'triangle', 0.12, 440);
      [74, 81, 86].forEach((note, i) => this.sfxNote(midi(note), t + 0.21 + i * 0.045, 0.6, 'sine', 0.09 - i * 0.016));
    } else if (tactic === 'volley') {
      // Staggered wind and descending whistles precede the five volleys.
      [0, 0.085, 0.18, 0.275].forEach((delay, i) => {
        this.noiseBurst(0.24, 0.145, 4800, 1, 'bandpass', delay, 660);
        this.sfxNote(1050 + i * 220, t + delay, 0.21, 'triangle', 0.063, 365 + i * 40);
      });
    } else {
      // Falling glissando and a glassy halo at the meteor's 480 ms impact.
      this.sfxNote(1480, t, 0.51, 'sine', 0.088, 129, 0.145);
      this.sfxNote(740, t + 0.05, 0.45, 'triangle', 0.1, 64, 0.18);
      this.noiseBurst(0.35, 0.17, 3400, 0.8, 'bandpass', 0.3, 250);
      [81, 86, 89, 93].forEach((note, i) => this.sfxNote(midi(note), t + 0.48 + i * 0.056, 0.8, 'sine', 0.073 - i * 0.01));
    }
  }

  gateGood() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [0, 4, 7, 12].forEach((n, i) => this.sfxNote(midi(67 + n), t + i * 0.055, 0.16, 'triangle', 0.12));
  }

  gateBad() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [0, -3, -8].forEach((n, i) => this.sfxNote(midi(55 + n), t + i * 0.07, 0.18, 'sawtooth', 0.07));
    this.noiseBurst(0.2, 0.1, 380);
  }

  coin() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfxNote(midi(88), t, 0.09, 'sine', 0.07);
    this.sfxNote(midi(93), t + 0.05, 0.12, 'sine', 0.06);
  }

  upgrade() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [0, 7, 12, 16].forEach((n, i) => this.sfxNote(midi(64 + n), t + i * 0.07, 0.2, 'triangle', 0.1));
  }

  click() {
    if (!this.ctx) return;
    this.sfxNote(midi(78), this.ctx.currentTime, 0.05, 'sine', 0.04);
  }

  bossRoar() {
    if (!this.ctx || this.muted || document.hidden) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(52, t);
    osc.frequency.exponentialRampToValueAtTime(82, t + 0.35);
    osc.frequency.exponentialRampToValueAtTime(44, t + 0.9);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.2, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1);
    osc.connect(f);
    f.connect(g);
    g.connect(this.sfxBus!);
    osc.start(t);
    osc.stop(t + 1.05);
    this.noiseBurst(0.5, 0.16, 240, 0.7, 'lowpass');
  }

  victory() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [0, 4, 7, 12, 7, 12, 16].forEach((n, i) =>
      this.sfxNote(midi(55 + n), t + i * 0.11, 0.3, 'triangle', 0.11),
    );
  }

  defeat() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [0, -2, -5, -10].forEach((n, i) => this.sfxNote(midi(60 + n), t + i * 0.16, 0.34, 'sawtooth', 0.07));
  }

  private sfxNote(freq: number, t: number, dur: number, type: OscillatorType, gain: number, endFreq = freq, attack = 0.006) {
    const ctx = this.ctx;
    if (!ctx || this.muted || document.hidden) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.sfxBus!);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }
}

export const audio = new GameAudio();
