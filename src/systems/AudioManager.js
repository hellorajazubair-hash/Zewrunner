import { Save } from '../utils/helpers.js';

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

// Am - F - C - G, one bar each (16 steps per bar)
const PROGRESSION = [
  { root: 45, notes: [57, 60, 64, 67] },
  { root: 41, notes: [57, 60, 65, 69] },
  { root: 48, notes: [55, 60, 64, 67] },
  { root: 43, notes: [55, 59, 62, 67] },
];

/**
 * All audio is synthesised with the Web Audio API – no asset files.
 * The AudioContext is only created after a user gesture (autoplay policy).
 */
export class AudioManager {
  constructor() {
    this.ctx = null;
    this.enabled = Save.data.sound !== false;
    this.musicWanted = false;
    this.musicPaused = false;
    this.step = 0;
    this.nextTime = 0;
    this.timer = null;
    this.intensity = 0;
    this.lastStepSfx = 0;
  }

  /** Must be called from a user-gesture handler. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
      } catch (e) {
        return;
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.9 : 0;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 6;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.32;
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.7;
      this.sfxGain.connect(this.master);
      // shared noise buffer
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (this.musicWanted && !this.musicPaused) this._startScheduler();
  }

  setEnabled(on) {
    this.enabled = on;
    Save.set('sound', on);
    if (this.master) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.setTargetAtTime(on ? 0.9 : 0, this.ctx.currentTime, 0.03);
    }
  }
  toggle() {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  /* ------------------------------------------------------------- music */
  startMusic() {
    this.musicWanted = true;
    this.musicPaused = false;
    if (this.ctx) this._startScheduler();
  }
  stopMusic() {
    this.musicWanted = false;
    this._stopScheduler();
  }
  pauseMusic() {
    this.musicPaused = true;
    this._stopScheduler();
  }
  resumeMusic() {
    this.musicPaused = false;
    if (this.musicWanted && this.ctx) this._startScheduler();
  }
  setIntensity(v) {
    this.intensity = v;
  }

  _startScheduler() {
    if (this.timer || !this.ctx) return;
    this.nextTime = this.ctx.currentTime + 0.05;
    this.timer = setInterval(() => this._schedule(), 40);
  }
  _stopScheduler() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  _schedule() {
    if (!this.ctx) return;
    const bpm = 124 + this.intensity * 18;
    const stepDur = 60 / bpm / 4;
    while (this.nextTime < this.ctx.currentTime + 0.18) {
      this._playStep(this.step, this.nextTime, stepDur);
      this.nextTime += stepDur;
      this.step = (this.step + 1) % 64;
    }
  }

  _playStep(step, t, dur) {
    const bar = PROGRESSION[Math.floor(step / 16) % 4];
    const s = step % 16;
    // kick
    if (s % 4 === 0) this._kick(t);
    // hats
    if (s % 2 === 1) this._hat(t, 0.05);
    if (s === 4 || s === 12) this._snare(t);
    // bass (offbeat pumping)
    if (s % 2 === 0) this._tone(midi(bar.root - 12 + (s % 8 === 6 ? 7 : 0)), t, dur * 1.6, 'triangle', 0.3, this.musicGain);
    // arpeggio lead
    const pattern = [0, 2, 1, 3, 2, 1, 3, 2, 0, 2, 1, 3, 2, 3, 1, 2];
    const n = bar.notes[pattern[s] % 4] + 12;
    this._tone(midi(n), t, dur * 0.9, 'square', 0.07, this.musicGain, 2400);
    if (s === 0 || s === 8) this._tone(midi(bar.notes[0]), t, dur * 7, 'sawtooth', 0.04, this.musicGain, 1200);
  }

  _kick(t) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g).connect(this.musicGain);
    o.start(t);
    o.stop(t + 0.2);
  }
  _hat(t, vol) {
    this._noise(t, 0.04, vol, 7000, 'highpass', this.musicGain);
  }
  _snare(t) {
    this._noise(t, 0.12, 0.2, 1800, 'bandpass', this.musicGain);
    this._tone(190, t, 0.08, 'triangle', 0.12, this.musicGain);
  }

  _tone(freq, t, dur, type, vol, dest, lp = 0) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.03, dur));
    let node = o;
    if (lp) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lp;
      o.connect(f);
      node = f;
    }
    node.connect(g).connect(dest);
    o.start(t);
    o.stop(t + Math.max(0.05, dur) + 0.02);
  }

  _noise(t, dur, vol, freq, type, dest, sweepTo = 0) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  _ready() {
    return this.ctx && this.enabled && this.ctx.state === 'running';
  }

  /* --------------------------------------------------------------- sfx */
  coin(combo = 0) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const base = 83 + Math.min(combo, 8);
    this._tone(midi(base), t, 0.09, 'square', 0.18, this.sfxGain, 4000);
    this._tone(midi(base + 7), t + 0.06, 0.18, 'square', 0.16, this.sfxGain, 5000);
  }
  jump() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(260, t);
    o.frequency.exponentialRampToValueAtTime(720, t + 0.16);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g).connect(this.sfxGain);
    o.start(t);
    o.stop(t + 0.22);
  }
  land() {
    if (!this._ready()) return;
    this._noise(this.ctx.currentTime, 0.09, 0.22, 500, 'lowpass', this.sfxGain);
  }
  slide() {
    if (!this._ready()) return;
    this._noise(this.ctx.currentTime, 0.4, 0.3, 3000, 'bandpass', this.sfxGain, 600);
  }
  lane() {
    if (!this._ready()) return;
    this._noise(this.ctx.currentTime, 0.07, 0.12, 2200, 'bandpass', this.sfxGain, 1000);
  }
  hit() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.3, 0.55, 1200, 'lowpass', this.sfxGain, 150);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.3);
    g.gain.setValueAtTime(0.4, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    o.connect(g).connect(this.sfxGain);
    o.start(t);
    o.stop(t + 0.34);
  }
  powerup() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [72, 76, 79, 84].forEach((n, i) => this._tone(midi(n), t + i * 0.07, 0.16, 'square', 0.16, this.sfxGain, 5000));
  }
  shieldBreak() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.25, 0.4, 5000, 'highpass', this.sfxGain, 1500);
    this._tone(midi(88), t, 0.2, 'triangle', 0.2, this.sfxGain);
  }
  gunshot() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.22, 0.9, 5200, 'bandpass', this.sfxGain, 600);
    this._noise(t, 0.6, 0.45, 900, 'lowpass', this.sfxGain, 120);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(35, t + 0.25);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g).connect(this.sfxGain);
    o.start(t);
    o.stop(t + 0.32);
  }
  gameOver() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [67, 64, 60, 55].forEach((n, i) => this._tone(midi(n), t + i * 0.18, 0.35, 'sawtooth', 0.16, this.sfxGain, 1800));
    this._tone(midi(43), t + 0.72, 0.8, 'triangle', 0.3, this.sfxGain);
  }
  click() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    this._tone(midi(84), t, 0.06, 'square', 0.12, this.sfxGain, 4000);
    this._tone(midi(91), t + 0.04, 0.08, 'square', 0.1, this.sfxGain, 4000);
  }
  footstep() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    if (t - this.lastStepSfx < 0.08) return;
    this.lastStepSfx = t;
    this._noise(t, 0.04, 0.045, 900, 'lowpass', this.sfxGain);
  }
}
