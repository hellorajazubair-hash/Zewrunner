import * as THREE from 'three';

const STORAGE_KEY = 'trackdash.save.v1';

const defaults = {
  best: 0,
  totalCoins: 0,
  bestDistance: 0,
  sound: true,
  // character shop (see systems/CharacterShop.js)
  unlockedCharacters: ['simple'],
  equippedCharacter: 'simple',
};

/** LocalStorage-backed persistent data (best score, coins, settings). */
export const Save = {
  data: { ...defaults },
  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) this.data = { ...defaults, ...JSON.parse(raw) };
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
