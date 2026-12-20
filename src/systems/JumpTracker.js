/**
 * Counts obstacles the runner successfully jumped over.
 *
 * An obstacle counts once when it passes the runner after the runner was in the air
 * over it (same lane, overlapping in depth) without being hit. Only low obstacles that
 * can be jumped are counted; blocks (which can't be cleared) and overhead ones are not.
 * Collision detection itself is untouched: this only reads the player and obstacles.
 */
import { CONFIG } from '../game/GameConfig.js';

const AIR = 0.12; // feet this far off the ground = airborne

export const JumpTracker = {
  /** Call once per frame while playing. Returns how many obstacles were cleared this frame. */
  update(player, obstacles, pb) {
    let cleared = 0;
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (o.counted || o.dying || o.def.kind !== 'low') continue;
      const d = o.def;
      if (Math.abs(player.x - o.x) < d.halfW + CONFIG.player.halfW) {
        const overlapZ = o.z + d.halfD >= pb.z0 && o.z - o.step - d.halfD <= pb.z1;
        if (overlapZ && pb.y0 > (o.baseY || 0) + AIR) o.cleared = true;
      }
      // fully behind the runner now?
      if (o.z - d.halfD > pb.z1) {
        o.counted = true;
        if (o.cleared) cleared++;
      }
    }
    return cleared;
  },
};
