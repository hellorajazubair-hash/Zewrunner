import { CONFIG } from '../game/GameConfig.js';

import { clamp } from '../utils/math.js';

const PW = CONFIG.player.halfW;
const SEAM = 0.06;

export const FLOOR = 0;
export const ROOF = 1;
export const RAMP = 2;

/**
 * Walkable surfaces: the street (y = 0), flat rooftops and sloped ramps.
 * The runner stays at z = 0 while the world scrolls, so a surface is "under" the
 * runner when its z extent straddles 0 and the body overlaps it sideways.
 */
export const Surfaces = {
  /**
   * Highest walkable top at or below `maxTop` under the runner at lane position x.
   * Fills and returns `out` = { top, kind, slope, pitch } (slope = rise per metre travelled, up-ramps only;
   * pitch = signed rise toward the far end, up- and down-ramps, used to tilt the chaser on a ramp).
   * `z` / `hw` let the chaser ask about the spot behind the runner: z = distance behind (+z), hw = body half width.
   */
  query(obstacles, x, maxTop, out, z = 0, hw = PW) {
    let top = 0;
    let kind = FLOOR;
    let slope = 0;
    let pitch = 0;
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      const d = o.def;
      if (!d.walk || o.dying) continue;
      if (Math.abs(x - o.x) >= d.halfW + hw) continue;
      const zn = o.z + d.halfD - z; // near (+z) end, relative to the query point
      const zf = o.z - d.halfD - z; // far (-z) end
      if (zn < -SEAM || zf > SEAM) continue; // pieces placed end to end overlap by a hair so there is no gap to fall through
      let t;
      let s = 0;
      let pt = 0;
      if (d.kind === 'ramp') {
        const f = clamp(zn / (zn - zf), 0, 1); // 0 at the near end, 1 at the far end
        if (d.ramp === 'up') {
          t = d.H * f;
          s = d.H / (zn - zf);
          pt = s;
        } else {
          t = d.H * (1 - f);
          pt = -d.H / (zn - zf);
        }
      } else {
        t = d.y1;
      }
      if (t <= maxTop && t >= top) {
        top = t;
        kind = d.kind === 'ramp' ? RAMP : ROOF;
        slope = s;
        pitch = pt;
      }
    }
    out.top = top;
    out.kind = kind;
    out.slope = slope;
    out.pitch = pitch;
    return out;
  },
};
