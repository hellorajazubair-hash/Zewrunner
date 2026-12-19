import { Guard } from '../characters/Guard.js';
import { Dog } from '../characters/Dog.js';
import { CONFIG } from '../game/GameConfig.js';
import { clamp, damp, lerp } from '../utils/math.js';

const C = CONFIG.chase;
const HISTORY = 240;

/**
 * Owns the chase-pressure value and the guard + dog.
 * The pursuers retrace the runner's own recent path (delayed by distance/speed),
 * so they change lanes, jump and slide exactly where the player did and can
 * never teleport or wander independently.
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
    this.guard.reset();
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
        return out;
      }
      i = prev;
    }
    // history shorter than delay: use oldest sample
    out.x = this.hx[i];
    out.y = this.hy[i];
    out.m = this.hm[i];
    out.vy = this.hvy[i];
    return out;
  }

  _place(dt, speed, instant = false) {
    const s = Math.max(6, speed);
    const tmp = this._tmp || (this._tmp = { x: 0, y: 0, m: 0, vy: 0 });
    const modeName = ['run', 'jump', 'slide'];

    this._history(this.guardDist / s, tmp);
    const side = clamp(1 - tmp.x * 0.8, -1, 1); // pursuers keep to the side with more room
    const gx = clamp(tmp.x + side * 1.0, -3.3, 3.3);
    const gMode = tmp.m === 1 ? (tmp.vy > 0 ? 'jump' : 'jump') : modeName[tmp.m];
    this.guard.update(dt, gx, tmp.y * 0.85, this.guardDist, gMode, speed, tmp.vy);

    this._history(this.dogDist / s, tmp);
    const dx = clamp(tmp.x - side * 0.95, -3.3, 3.3);
    const dMode = tmp.m === 1 ? 'jump' : 'run';
    this.dog.update(dt, dx, tmp.y * 0.8, this.dogDist, dMode, speed);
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
   * After the runner is caught: the chaser runs up, raises his pistol and fires.
   * Returns true on the frame the shot is fired.
   */
  updateCaught(dt, speed) {
    this.time += dt;
    this.sample();
    this.guardDist = damp(this.guardDist, 1.8, 5, dt);
    this.dogDist = damp(this.dogDist, 0.5, 5, dt);
    const gx = this.player.x + 1.0;
    const dx = this.player.x - 1.0;
    const near = this.guardDist < 2.1;
    this.aimT = near ? this.aimT + dt : 0;
    const aim = clamp(this.aimT / 0.25, 0, 1);
    const runSpeed = clamp(this.guardDist - 1.9, 0, 1) * 14;
    this.guard.update(dt, gx, 0, this.guardDist, 'run', runSpeed, 0, aim, { x: this.player.x, z: 0 });
    this.dog.update(dt, dx, 0, this.dogDist, 'run', runSpeed);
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
