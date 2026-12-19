import * as THREE from 'three';

const STORAGE_KEY = 'trackdash.save.v1';

const defaults = {
  best: 0,
  totalCoins: 0,
  bestDistance: 0,
  // settings page (kept when progress is reset)
  music: true,
  sfx: true,
  playerName: 'Zewrunner Player',
  // lifetime coins collected (the spendable balance is totalCoins); null = migrate from an older save
  lifetimeCoins: null,
  // character shop (see systems/CharacterShop.js)
  unlockedCharacters: ['simple'],
  equippedCharacter: 'simple',
  // missions (see systems/Missions.js)
  missions: null,
};

/** Progress that "Reset progress" clears; settings and the player name are preserved. */
export const PROGRESS_KEYS = ['best', 'totalCoins', 'bestDistance', 'lifetimeCoins', 'unlockedCharacters', 'equippedCharacter', 'missions'];

/** LocalStorage-backed persistent data (best score, coins, settings). */
export const Save = {
  data: { ...defaults },
  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.data = { ...defaults, ...parsed };
        // older saves had a single sound switch: it becomes both music and sound effects
        if (parsed.sound === false && parsed.music === undefined && parsed.sfx === undefined) {
          this.data.music = false;
          this.data.sfx = false;
        }
        delete this.data.sound;
      }
    } catch (e) {
      this.data = { ...defaults };
    }
    return this.data;
  },
  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch (e) {
      /* storage may be unavailable (private mode) – the game still works */
    }
  },
  set(key, value) {
    this.data[key] = value;
    this.save();
  },
  /** Clear saved progress only (coins, best score, characters, missions); keeps settings + name. */
  resetProgress() {
    for (const k of PROGRESS_KEYS) {
      const d = defaults[k];
      this.data[k] = Array.isArray(d) ? [...d] : d;
    }
    this.data.lifetimeCoins = 0;
    this.save();
  },
};

/** Dispose of every geometry / material under an object (textures included). */
export function disposeObject(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (m.map) m.map.dispose();
        m.dispose();
      });
    }
  });
}

export const isTouchDevice = () =>
  'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;

export function formatNumber(n) {
  return Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Shared lit material that reads per-vertex colours (used by merged decor geometry). */
let _vcol = null;
export function vertexColorMaterial() {
  if (!_vcol) _vcol = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.0 });
  return _vcol;
}
