import { OBSTACLE_DEFS, buildObstacleMesh } from '../world/Obstacles.js';
import { WorldGenerator } from '../world/WorldGenerator.js';
import { CONFIG } from '../game/GameConfig.js';
import { clamp } from '../utils/math.js';

const AHEAD = CONFIG.spawn.ahead;

/**
 * Spawns generated patterns far ahead of the player, scrolls obstacles,
 * recycles them through per-type pools and animates knocked-away obstacles.
 */
export class ObstacleManager {
  constructor(scene, coins, powerUps) {
    this.scene = scene;
    this.coins = coins;
    this.powerUps = powerUps;
    this.gen = new WorldGenerator();
    this.active = [];
    this.pools = new Map();
    this.reset();
  }

  reset() {
    for (const o of this.active) this._release(o);
    this.active.length = 0;
    this.gen.reset();
    this.frontEdge = -AHEAD + 30; // spawn the first pattern straight away
    this.nextGap = 0;
  }

  _acquire(type, style) {
    const key = type.startsWith('shed') ? `${type}:${style}` : type;
    let pool = this.pools.get(key);
    if (!pool) {
      pool = [];
      this.pools.set(key, pool);
    }
    let mesh = pool.pop();
    if (!mesh) {
      mesh = buildObstacleMesh(type, style);
      mesh.userData.poolKey = key;
      this.scene.add(mesh);
    }
    mesh.visible = true;
    mesh.rotation.set(0, 0, 0);
    mesh.scale.setScalar(1);
    return mesh;
  }

  _release(o) {
    o.mesh.visible = false;
    this.pools.get(o.mesh.userData.poolKey).push(o.mesh);
  }

  _spawnPattern(pattern, zStart) {
    for (const spec of pattern.obstacles) {
      const def = OBSTACLE_DEFS[spec.type];
      const mesh = this._acquire(spec.type, spec.style ?? 0);
      const x = CONFIG.laneX[spec.lane];
      const z = zStart - spec.dz;
      mesh.position.set(x, 0, z);
      this.active.push({
        type: spec.type,
        def,
        mesh,
        lane: spec.lane,
        x,
        z,
        vz: def.vz || 0,
        step: 0,
        dying: 0,
        dir: 1,
        sideCd: 0,
      });
    }
    for (const c of pattern.coins) this.coins.spawn(c.x, c.y, zStart - c.dz);
    if (pattern.power) this.powerUps.spawn(pattern.power.kind, CONFIG.laneX[pattern.power.lane], zStart - pattern.power.dz);
  }

  update(dt, speed, distance, spawn = true) {
    // --- spawning
    if (spawn && this.frontEdge >= -AHEAD + this.nextGap) {
      const pattern = this.gen.next(distance, speed);
      this._spawnPattern(pattern, -AHEAD);
      this.frontEdge = -AHEAD - pattern.length;
      const diff = clamp(distance / 3500, 0, 1);
      this.nextGap = this.gen.gap(diff, speed, pattern);
    }
    this.frontEdge += speed * dt;

    // --- movement / recycling
    for (let i = this.active.length - 1; i >= 0; i--) {
      const o = this.active[i];
      o.step = (speed + o.vz) * dt;
      o.z += o.step;
      if (o.sideCd > 0) o.sideCd -= dt;
      if (o.dying > 0) {
        o.dying += dt;
        const k = o.dying;
        o.x += o.dir * 20 * dt;
        o.mesh.position.y = Math.max(0, 3.2 * k * (1 - k * 1.1)) + 0;
        o.mesh.rotation.z += o.dir * -5 * dt;
        o.mesh.rotation.y += o.dir * 2 * dt;
        if (k > 0.9) {
          this._remove(i);
          continue;
        }
      }
      o.mesh.position.x = o.x;
      o.mesh.position.z = o.z;
      if (o.z - o.def.halfD > CONFIG.spawn.behind) this._remove(i);
    }
  }

  _remove(i) {
    const o = this.active[i];
    this._release(o);
    this.active[i] = this.active[this.active.length - 1];
    this.active.pop();
  }

  /** Knock an obstacle out of the way (after a head-on hit or a shield absorb). */
  knockAway(o, dir) {
    o.dying = 0.001;
    o.dir = dir >= 0 ? 1 : -1;
  }
}
