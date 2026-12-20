import { Guard } from '../characters/Guard.js';
import { Dog } from '../characters/Dog.js';
import { CONFIG } from '../game/GameConfig.js';
import { clamp, damp, lerp } from '../utils/math.js';
import { Surfaces, FLOOR, ROOF } from './Surfaces.js';

const C = CONFIG.chase;
const HISTORY = 240;
const BODY_HW = 0.22; // half width used when asking what the chaser is standing on
const SCAN_STEP = 0.25;
const SCAN_MAX = 18; // how far (m) to look for the far edge of a gap or a wall to hop
const _q = { top: 0, kind: 0, slope: 0, pitch: 0 };
const _p = { y: 0, surf: 0, pitch: 0, air: false };

/**
 * Owns the chase-pressure value and the guard + dog.
 * The pursuers retrace the runner's own recent path (delayed by distance/speed),
 * so they change lanes, jump and slide exactly where the player did and can
 * never teleport or wander independently.
 *
 * Elevation: the chaser never has a height of its own. Wherever it stands it asks the same
 * Surfaces system the runner uses (street, rooftops, ramps) what is underneath, so it follows
 * the runner up ramps and onto rooftops, repeats the runner's jumps, bridges the gaps between
 * houses with a hop, and is never below a roof or floating above one.
 */
export class ChaseManager {
  constructor(scene, player) {
    this.player = player;
    this.guard = new Guard(scene);
    this.dog = new Dog(scene);
    this.hx = new Float32Array(HISTORY);
    this.hy = new Float32Array(HISTORY);
    this.ht = new Float32Array(HISTORY);
    this.hm = new Uint8Array(HISTORY); // 0 run, 1 airborne, 2 slide
    this.hvy = new Float32Array(HISTORY);
    this.hb = new Float32Array(HISTORY); // height of the surface the runner last stood on
    this.world = []; // obstacle list incl. rooftops and ramps (set by the game)
    this._lastG = 0;
    this.latK = 1;
    this.reset();
  }

  reset() {
    this.pressure = C.start;
    this.time = 0;
    this.sinceHit = 99;
    this.guardDist = this.targetGuardDist();
    this.dogDist = this.guardDist - 1.6;
    this.head = 0;
    this.count = 0;
    this.caught = false;
    this.aimT = 0;
    this.fired = false;
    this._cInit = false;
    this._lastG = 0;
    this.latK = 1;
    this.guard.reset();
    this.guard.yS = this.dog.yS = undefined;
    this.dog.pitch = 0;
    this.dog.groundY = 0;
    this.sample(0);
    this._place(0.0001, 15, true);
  }

  targetGuardDist() {
    return lerp(C.nearDist, C.farDist, 1 - clamp(this.pressure / C.max, 0, 1));
  }

  /** Add pressure. Returns true if the runner has been caught. */
  hit(amount) {
    this.pressure = Math.min(C.max, this.pressure + amount);
    this.sinceHit = 0;
    if (this.pressure >= C.max) this.caught = true;
    return this.caught;
  }

  sample() {
    const p = this.player;
    this.head = (this.head + 1) % HISTORY;
    this.hx[this.head] = p.x;
    this.hy[this.head] = p.y;
    this.ht[this.head] = this.time;
    this.hm[this.head] = p.sliding ? 2 : p.grounded ? 0 : 1;
    this.hvy[this.head] = p.vy;
    if (p.grounded) this._lastG = p.y;
    this.hb[this.head] = this._lastG;
    this.count = Math.min(this.count + 1, HISTORY);
  }

  /** Runner state `delay` seconds ago. */
  _history(delay, out) {
    const target = this.time - delay;
    let i = this.head;
    for (let n = 1; n < this.count; n++) {
      const prev = (i - 1 + HISTORY) % HISTORY;
      if (this.ht[prev] <= target) {
        const span = this.ht[i] - this.ht[prev] || 1;
        const f = clamp((target - this.ht[prev]) / span, 0, 1);
        out.x = lerp(this.hx[prev], this.hx[i], f);
        out.y = lerp(this.hy[prev], this.hy[i], f);
        out.m = this.hm[i];
        out.vy = this.hvy[i];
        out.b = this.hb[i];
        return out;
      }
      i = prev;
    }
    // history shorter than delay: use oldest sample
    out.x = this.hx[i];
    out.y = this.hy[i];
    out.m = this.hm[i];
    out.vy = this.hvy[i];
    out.b = this.hb[i];
    return out;
  }

  /* ---------------------------------------------------------- elevation */

  /** Top of whatever walkable surface is under (x, z); z is the distance behind the runner. */
  _surf(x, z) {
    Surfaces.query(this.world, x, 99, _q, z, BODY_HW);
    return _q.top;
  }

  _hasWalk() {
    const w = this.world;
    for (let i = 0; i < w.length; i++) if (w[i].def.walk && !w[i].dying) return true;
    return false;
  }

  /**
   * Where the chaser's feet go at (x, z). Fills { y, surf, pitch, air }.
   *  - on a street / rooftop / ramp: that surface (a ramp also tilts him);
   *  - over the street between two houses: a hop from one roof edge to the other;
   *  - on the street in front of a house wall: he springs up onto the roof.
   */
  _path(x, z, out, bridge = true) {
    const top = this._surf(x, z);
    out.surf = top;
    out.pitch = _q.kind === FLOOR ? 0 : _q.pitch;
    out.y = top;
    if (bridge && top < 0.05 && this._hasWalk()) {
      let zb = 0;
      let hb = 0;
      for (let d = SCAN_STEP; d <= SCAN_MAX; d += SCAN_STEP) {
        const t = this._surf(x, z - d);
        if (_q.kind === FLOOR) continue;
        if (_q.kind === ROOF && t > 0.3) {
          zb = z - d;
          hb = t;
        }
        break; // a ramp is a way up, not a gap
      }
      if (hb > 0) {
        let za = 0;
        let ha = 0;
        for (let d = SCAN_STEP; d <= SCAN_MAX; d += SCAN_STEP) {
          const t = this._surf(x, z + d);
          if (_q.kind === FLOOR) continue;
          if (_q.kind === ROOF && t > 0.3) {
            za = z + d;
            ha = t;
          }
          break;
        }
        if (ha > 0) {
          const u = clamp((za - z) / (za - zb), 0, 1);
          out.y = lerp(ha, hb, u) + 3.2 * u * (1 - u); // arc of the hop
        } else {
          out.y = Math.max(0, hb - (z - zb) * 1.4); // springs up in front of the wall
        }
        out.pitch = 0;
      }
    }
    out.air = out.y - top > 0.15;
    return out;
  }

  /** Feet height, animation mode and ramp tilt for one pursuer at (x, z). */
  _stand(who, x, z, h, k, dt, bridge = true) {
    const out = this._path(x, z, _p, bridge);
    let y = out.y;
    if (h && h.m === 1) {
      // the runner is in the air: repeat his arc (a little lower), but never below the surface
      const ya = h.b + (h.y - h.b) * (h.y > h.b ? k : 1);
      if (ya > y) y = ya;
    }
    // stepping off an edge is a fall under gravity, not a pop
    if (dt > 0.001 && who.yS !== undefined && y < who.yS - 0.001) {
      who.fallV = (who.fallV || 0) + 30 * dt;
      y = Math.max(y, who.yS - who.fallV * dt);
    } else {
      who.fallV = 0;
    }
    who.yS = y;
    who.groundY = out.surf;
    return { y, air: y - out.surf > 0.15, pitch: out.pitch };
  }

  _tilt(who, st, dt) {
    const want = st.air ? 0 : Math.atan(st.pitch) * 0.75;
    who.pitch = dt > 0.001 ? damp(who.pitch, want, 10, dt) : want;
  }

  _place(dt, speed, instant = false) {
    const s = Math.max(6, speed);
    const tmp = this._tmp || (this._tmp = { x: 0, y: 0, m: 0, vy: 0, b: 0 });
    const modeName = ['run', 'jump', 'slide'];

    this._history(this.guardDist / s, tmp);
    // on a one-lane rooftop the pursuers stay close to the runner's line instead of in the next lane
    const lat = tmp.b > 0.05 ? 0.55 : 1;
    this.latK = instant ? lat : damp(this.latK, lat, 6, dt);
    const side = clamp(1 - tmp.x * 0.8, -1, 1); // pursuers keep to the side with more room
    const gx = clamp(tmp.x + side * this.latK, -3.3, 3.3);
    const g = this._stand(this.guard, gx, this.guardDist, tmp, 0.85, dt);
    const gMode = tmp.m === 1 || g.air ? 'jump' : modeName[tmp.m];
    this._tilt(this.guard, g, dt);
    this.guard.update(dt, gx, g.y, this.guardDist, gMode, speed, tmp.vy);

    this._history(this.dogDist / s, tmp);
    const dx = clamp(tmp.x - side * 0.95 * this.latK, -3.3, 3.3);
    const d = this._stand(this.dog, dx, this.dogDist, tmp, 0.8, dt);
    const dMode = tmp.m === 1 || d.air ? 'jump' : 'run';
    this._tilt(this.dog, d, dt);
    this.dog.update(dt, dx, d.y, this.dogDist, dMode, speed);
  }

  /** Normal gameplay update. */
  update(dt, speed) {
    this.time += dt;
    this.sample();
    this.sinceHit += dt;
    // one life: the chaser simply keeps closing in the longer you survive
    this.pressure = Math.min(88, C.start + this.time * 1.2);
    // close in quickly after a hit, back off slowly while running clean
    const target = this.targetGuardDist();
    const rate = target < this.guardDist ? 7 : 1.2;
    this.guardDist = damp(this.guardDist, target, rate, dt);
    this.dogDist = damp(this.dogDist, Math.max(1.7, target - 1.3), rate, dt);
    this._place(dt, speed);
  }

  /**
   * Where the pursuers should end up beside the caught runner: { gd, gx, dd, dx }.
   * On the street that is the classic spot; on a rooftop or ramp it is a spot on the SAME
   * roof, as far back as the roof allows, so the chaser really has followed him up there.
   */
  _restSpot() {
    const p = this.player;
    const G = p.groundY;
    const pick = (ds, offs, ok, nearest = false) => {
      let best = null;
      let bestFit = -Infinity;
      for (const d of ds) {
        for (const o of offs) {
          const t = this._surf(p.x + o, d);
          const fit = t - G;
          if (ok(t, fit)) return { d, o };
          const score = nearest ? -Math.abs(fit) : fit; // street: the spot closest to street level
          if (score > bestFit + 0.02) {
            bestFit = score;
            best = { d, o };
          }
        }
      }
      return best;
    };
    if (G < 0.05) {
      // on the street: the classic spot, moved back / aside only if a house stands there
      const street = (t) => t < 0.05;
      const gp = pick([1.8, 2.4, 3.2, 4.2], [1.0, -1.0], street, true);
      const dp = pick([0.5, 0.9, 1.4], [-gp.o], street, true);
      return { gd: gp.d, gx: p.x + gp.o, dd: dp.d, dx: p.x + dp.o };
    }
    const level = (t, fit) => fit >= -0.06;
    const onRoof = (t) => t > 0.05;
    const GD = [1.8, 1.5, 1.2, 1.0];
    const OFF = [0.7, -0.7, 0];
    let gp = pick(GD, OFF, level);
    if (this._surf(p.x + gp.o, gp.d) - G < -0.06) {
      // the roof is too short behind him: settle for the nearest spot that is still on a roof or ramp
      gp = pick(GD, OFF, onRoof) || gp;
    }
    const dOff = gp.o > 0 ? [-0.7, 0, 0.7] : gp.o < 0 ? [0.7, 0, -0.7] : [-0.7, 0.7, 0];
    const dp = pick([0.5, 0.9, 1.4], dOff, level);
    return { gd: gp.d, gx: p.x + gp.o, dd: dp.d, dx: p.x + dp.o };
  }

  /**
   * After the runner is caught: the chaser runs up (onto the same rooftop if that is where the
   * runner is), raises his pistol and fires. Returns true on the frame the shot is fired.
   */
  updateCaught(dt, speed) {
    this.time += dt;
    this.sample();
    const spot = this._restSpot();
    if (!this._cInit) {
      this._cInit = true;
      this._gx = this.guard.group.position.x;
      this._dx = this.dog.group.position.x;
    }
    this.guardDist = damp(this.guardDist, spot.gd, 5, dt);
    this.dogDist = damp(this.dogDist, spot.dd, 5, dt);
    this._gx = damp(this._gx, spot.gx, 6, dt);
    this._dx = damp(this._dx, spot.dx, 6, dt);
    const near = this.guardDist < spot.gd + 0.3;
    this.aimT = near ? this.aimT + dt : 0;
    const aim = clamp(this.aimT / 0.25, 0, 1);
    const runSpeed = clamp(this.guardDist - (spot.gd + 0.1), 0, 1) * 14;
    const bridge = this.player.groundY > 0.05; // hop gaps only on the way to a runner who is on a roof
    const g = this._stand(this.guard, this._gx, this.guardDist, null, 1, dt, bridge);
    this._tilt(this.guard, g, dt);
    this.guard.update(dt, this._gx, g.y, this.guardDist, g.air ? 'jump' : 'run', runSpeed, 0, aim, { x: this.player.x, z: 0 });
    const d = this._stand(this.dog, this._dx, this.dogDist, null, 1, dt, bridge);
    this._tilt(this.dog, d, dt);
    this.dog.update(dt, this._dx, d.y, this.dogDist, d.air ? 'jump' : 'run', runSpeed);
    if (!this.fired && this.aimT > 0.55) {
      this.fired = true;
      return true;
    }
    return false;
  }

  /** Main menu: the pair jog toward the camera behind the hero. */
  updateMenu(dt) {
    this.time += dt;
    this.guard.update(dt, -0.55, 0, 5.4, 'run', 12);
    this.dog.update(dt, 1.25, 0, 2.9, 'run', 12);
  }
}
