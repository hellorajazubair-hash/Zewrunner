import { CONFIG } from './GameConfig.js';

const P = CONFIG.player;

/** The runner's jump arc (same numbers the Player uses), for placing gaps that can really be jumped. */
export const GRAVITY = (2 * P.jumpHeight) / (P.jumpUpTime * P.jumpUpTime);
export const JUMP_V = GRAVITY * P.jumpUpTime;

/** Seconds after take-off until the feet are back down at relative height dy (descending). */
export function landTime(dy) {
  const disc = JUMP_V * JUMP_V - 2 * GRAVITY * dy;
  return disc < 0 ? NaN : (JUMP_V + Math.sqrt(disc)) / GRAVITY;
}

/** Seconds after take-off until the feet first reach relative height dy (rising). */
export function riseTime(dy) {
  if (dy <= 0) return 0;
  const disc = JUMP_V * JUMP_V - 2 * GRAVITY * dy;
  return disc < 0 ? NaN : (JUMP_V - Math.sqrt(disc)) / GRAVITY;
}
