import { CONFIG } from './GameConfig.js';
import { clamp, lerp } from '../utils/math.js';

/**
 * Distance-based difficulty. Everything that scales with progress reads it from here.
 *
 *   0 – 2,000 m   EASY      accessible, obstacles introduced gradually
 *   2,000 – 4,000 MEDIUM    faster, more frequent, more combinations
 *   4,000 – 7,000 HARD      complex arrangements, vehicles + obstacles + rooftops, fewer safe gaps
 *   7,000 m +     EXTREME   very fast, dense, demanding rooftops, frequent vehicles
 *
 * Tiers set speed and the ODDS of each feature, not availability: vehicles, rooftops and every prop
 * can appear from metre 0 (see WorldGenerator weights); early they are sparse, slow and forgiving.
 *
 * Speed and the 0..1 `level` are piecewise linear through fixed anchor points, so
 * difficulty rises smoothly (no sudden jumps at a tier border).
 */
export const TIERS = [
  { id: 'easy', name: 'EASY', from: 0 },
  { id: 'medium', name: 'MEDIUM', from: 2000 },
  { id: 'hard', name: 'HARD', from: 4000 },
  { id: 'extreme', name: 'EXTREME', from: 7000 },
];

// [distance, speed m/s, level 0..1]
const ANCHORS = [
  [0, CONFIG.speed.start, 0],
  [2000, 30, 0.26],
  [4000, 39, 0.52],
  [7000, 47, 0.8],
  [11000, CONFIG.speed.max, 1],
];

function interp(distance, col) {
  const d = Math.max(0, distance);
  for (let i = 1; i < ANCHORS.length; i++) {
    const a = ANCHORS[i - 1];
    const b = ANCHORS[i];
    if (d <= b[0]) return lerp(a[col], b[col], (d - a[0]) / (b[0] - a[0]));
  }
  return ANCHORS[ANCHORS.length - 1][col];
}

export const Difficulty = {
  /** World speed (m/s) after `distance` metres. */
  speedAt(distance) {
    return Math.min(CONFIG.speed.max, interp(distance, 1));
  },
  /** Smooth 0..1 difficulty (1 = fully extreme). */
  level(distance) {
    return clamp(interp(distance, 2), 0, 1);
  },
  tierIndex(distance) {
    let t = 0;
    for (let i = 0; i < TIERS.length; i++) if (distance >= TIERS[i].from) t = i;
    return t;
  },
  tier(distance) {
    return TIERS[this.tierIndex(distance)];
  },
};
