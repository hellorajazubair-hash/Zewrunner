import { Save } from '../utils/helpers.js';

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

/**
 * Sound effects are synthesised with the Web Audio API. The game theme is the
 * unmodified file public/Audio/Game-Theme.mpeg, looped without end: loud on
 * the menu, a little quieter while playing, and restarted from the beginning
 * every time the player returns to the menu.
 * Everything is fetched and decoded at page load, before the player can press PLAY, using an
 * OfflineAudioContext (decoding needs no user gesture and no running AudioContext). The live
 * AudioContext is only created on the first real interaction (autoplay policy); from then on
 * starting the theme is a synchronous call with an already decoded buffer.
 */
const THEME_URL = `${import.meta.env.BASE_URL}Audio/Game-Theme.mpeg`;
const THEME_LEVEL = { menu: 1.0, game: 0.4 };
const THEME_DUCK = 0.12; // theme level while the "Caught" clip plays
const CAUGHT_URL = `${import.meta.env.BASE_URL}Audio/Caught.mpeg`;
const DECODE_RATE = 48000;
const LOAD_TIMEOUT_MS = 12000; // never keep the player waiting longer than this if a file is slow or missing

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.musicOn = Save.data.music !== false;
    this.sfxOn = Save.data.sfx !== false;
    this.lastStepSfx = 0;
    this.themeMode = 'menu';
    this.themeBuf = null;
    this.themeSrc = null;
    this.themeDuck = false;
    this.caughtBuf = null;
    this.noise = null;
    this.isReady = false;
    this.pending = {}; // raw bytes kept only if this browser cannot decode without a live context
    // fetch + decode everything now; PLAY is held back until this settles (see Game)
    this.ready = this._preload();
    // the very first click / key / touch unlocks audio so the theme can start on the menu
    const first = () => {
      this.unlock();
      if (this.ctx && this.ctx.state === 'running') {
        for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.removeEventListener(ev, first, true);
      }
    };
    for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, first, true);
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
      this.master.gain.value = this.sfxOn ? 0.9 : 0;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 6;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
      // theme bypasses the effects compressor so it plays exactly as recorded
      this.themeGain = this.ctx.createGain();
      this.themeGain.gain.value = this.musicOn ? THEME_LEVEL[this.themeMode] : 0;
      this.themeGain.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.7;
      this.sfxGain.connect(this.master);
      if (!this.noise) this.noise = this._makeNoise(this.ctx, this.ctx.sampleRate);
      this._warmUp();
      if (Object.keys(this.pending).length) this._decodePending();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this._syncTheme();
  }

  /** Background music on / off (the Settings page). */
  setMusic(on) {
    this.musicOn = !!on;
    Save.set('music', this.musicOn);
    if (this.ctx) this._themeLevel(0.03);
  }
  /** Sound effects on / off: coins, jumps, slides, clicks, hits, the caught clip and the shot. */
  setSfx(on) {
    this.sfxOn = !!on;
    Save.set('sfx', this.sfxOn);
    if (this.master) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.setTargetAtTime(this.sfxOn ? 0.9 : 0, this.ctx.currentTime, 0.03);
    }
    if (!this.sfxOn && this.caughtSrc) {
      try {
        this.caughtSrc.stop();
      } catch (e) {
        /* already finished */
      }
      this.caughtSrc = null;
    }
  }
  /** Pause-menu shortcut: everything on, or everything off. */
  get anySound() {
    return this.musicOn || this.sfxOn;
  }
  toggleAll() {
    const on = !this.anySound;
    this.setMusic(on);
    this.setSfx(on);
    return on;
  }

  /* ------------------------------------------------------------ loading */
  /** Fetch and decode the music files and build the shared noise buffer. Never rejects. */
  _preload() {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    let decoder = null;
    try {
      decoder = OAC ? new OAC(2, 1, DECODE_RATE) : null;
    } catch (e) {
      decoder = null;
    }
    if (decoder) this.noise = this._makeNoise(decoder, DECODE_RATE);
    const load = async (key, url) => {
      try {
        const r = await fetch(url);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const bytes = await r.arrayBuffer();
        if (!decoder) {
          this.pending[key] = bytes; // decoded on first unlock instead
          return null;
        }
        const buf = await new Promise((res, rej) => decoder.decodeAudioData(bytes, res, rej));
        this[key === 'theme' ? 'themeBuf' : 'caughtBuf'] = buf; // keep whatever finished, even if the other file stalls
        if (this.isReady) this._syncTheme(); // arrived after the timeout: start the music now
        return buf;
      } catch (e) {
        console.warn(`[Zewrunner] could not load ${url}`, e);
        return null;
      }
    };
    const all = Promise.all([load('theme', THEME_URL), load('caught', CAUGHT_URL)]);
    // the clock starts once the page itself has loaded, so a busy main thread during start-up can't eat the budget
    const timeout = new Promise((res) => {
      const arm = () => setTimeout(res, LOAD_TIMEOUT_MS);
      if (document.readyState === 'complete') arm();
      else window.addEventListener('load', arm, { once: true });
    });
    return Promise.race([all, timeout]).then(() => {
      this.isReady = true;
      this._syncTheme(); // the player may have clicked while we were still loading
    });
  }

  _makeNoise(ctx, rate) {
    const buf = ctx.createBuffer(1, rate, rate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < rate; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  /** Browsers without OfflineAudioContext decoding: decode with the live context once it exists. */
  async _decodePending() {
    for (const [key, bytes] of Object.entries(this.pending)) {
      delete this.pending[key];
      try {
        const buf = await new Promise((res, rej) => this.ctx.decodeAudioData(bytes.slice(0), res, rej));
        if (key === 'theme') this.themeBuf = buf;
        else this.caughtBuf = buf;
      } catch (e) {
        console.warn(`[Zewrunner] could not decode ${key}`, e);
      }
    }
    this._syncTheme();
  }

  /** Wake the audio pipeline and the oscillator / noise code paths so the first real effect is instant. */
  _warmUp() {
    const t = this.ctx.currentTime;
    const mute = this.ctx.createGain();
    mute.gain.value = 0;
    mute.connect(this.ctx.destination);
    this._tone(440, t, 0.05, 'square', 0.1, mute, 2000);
    this._tone(440, t, 0.05, 'sine', 0.1, mute);
    this._noise(t, 0.05, 0.1, 1000, 'lowpass', mute);
    this._noise(t, 0.05, 0.1, 1000, 'bandpass', mute, 500);
  }

  /* ------------------------------------------------------------- theme */
  /**
   * Play the supplied "Caught" clip (unmodified) and push the theme into the background.
   * Returns the clip length in seconds (0 if it is not available) so the caller can
   * hold the shot until it has finished.
   */
  caught() {
    if (!this.caughtBuf || !this.sfxOn) return 0;
    if (this._ready()) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.caughtBuf;
      src.connect(this.ctx.destination);
      src.start(0);
      this.caughtSrc = src;
      this.themeDuck = true;
      this._themeLevel(0.05);
    }
    return this.caughtBuf.duration;
  }

  /** Bring the theme back up after the "Caught" clip. */
  endCaught() {
    this.themeDuck = false;
    this._themeLevel(0.3);
  }

  /** Switch between menu (loud) and game (a little lower); restart = play from the beginning. */
  setTheme(mode, restart = false) {
    this.themeMode = mode;
    this.themeDuck = false;
    if (this.caughtSrc) {
      try {
        this.caughtSrc.stop();
      } catch (e) {
        /* already finished */
      }
      this.caughtSrc = null;
    }
    if (restart) this._stopTheme();
    this._syncTheme();
    this._themeLevel(0.4);
  }

  _themeLevel(tc) {
    if (!this.themeGain) return;
    const v = !this.musicOn ? 0 : this.themeDuck ? THEME_DUCK : THEME_LEVEL[this.themeMode];
    this.themeGain.gain.setTargetAtTime(v, this.ctx.currentTime, tc);
  }

  _stopTheme() {
    if (!this.themeSrc) return;
    try {
      this.themeSrc.stop();
    } catch (e) {
      /* already stopped */
    }
    this.themeSrc.disconnect();
    this.themeSrc = null;
  }

  /** Start the looping theme if it is loaded, audio is unlocked and it is not already playing. */
  _syncTheme() {
    if (!this.ctx || !this.themeBuf || this.themeSrc) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.themeBuf;
    src.loop = true;
    src.connect(this.themeGain);
    src.start(0);
    this.themeSrc = src;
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
    return this.ctx && this.sfxOn && this.ctx.state === 'running';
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
