import { CONFIG } from '../game/GameConfig.js';

const _pb = { x0: 0, x1: 0, y0: 0, y1: 0, z0: 0, z1: 0 };
const _hit = { obstacle: null, side: false };

/**
 * AABB collision between the runner and obstacles.
 * Obstacle boxes are swept along z by the distance they travelled this frame,
 * so nothing can tunnel through the player at high speed or low frame rate.
 */
export const CollisionSystem = {
  /** Returns { obstacle, side } or null. `side` = clipped a flank while changing lanes. */
  checkObstacles(player, obstacles) {
    const pb = player.getBounds(_pb);
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (o.dying) continue;
      const d = o.def;
      if (d.kind === 'ramp') continue; // ramps are surfaces to run on, not obstacles
      // a rooftop is only entered through its facade or its sides: once the runner's centre has left
      // its far end (running off it or down the ramp that follows) the roof cannot be hit any more
      if (d.walk && o.z - d.halfD > 0) continue;
      const dx = player.x - o.x;
      if (Math.abs(dx) >= d.halfW + CONFIG.player.halfW) continue;
      // vertical: standing on top edge of a low obstacle is forgiven
      const base = o.baseY || 0; // rooftop objects sit on top of a roof
      if (pb.y0 >= base + d.y1 - 0.14 || pb.y1 <= base + d.y0 + 0.02) continue;
      // swept z overlap
      if (o.z + d.halfD < pb.z0 || o.z - o.step - d.halfD > pb.z1) continue;
      if (o.sideCd > 0) continue;
      _hit.obstacle = o;
      _hit.side = Math.abs(dx) > d.halfW - 0.12;
      return _hit;
    }
    return null;
  },
};
