import { OBSTACLE_DEFS, buildObstacleMesh } from '../world/Obstacles.js';
import { WorldGenerator } from '../world/WorldGenerator.js';
import { CONFIG } from '../game/GameConfig.js';
import { Difficulty } from '../game/Difficulty.js';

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
    this.delayed = []; // moving vehicles waiting for their spawn moment (see _spawnPattern)
    this.pools = new Map();
    this.reset();
  }

  reset() {
    for (const o of this.active) this._release(o);
    this.active.length = 0;
    this.delayed.length = 0;
    this.gen.reset();
    this.frontEdge = -AHEAD + 30; // spawn the first pattern straight away
    this.nextGap = 0;
  }

  _acquire(type, style) {
    const key = type.startsWith('shed') || OBSTACLE_DEFS[type].styled ? `${type}:${style}` : type;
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

  _spawn(spec, z) {
    const def = OBSTACLE_DEFS[spec.type];
    const mesh = this._acquire(spec.type, spec.style ?? 0);
    const x = CONFIG.laneX[spec.lane];
    const baseY = spec.baseY || 0;
    mesh.position.set(x, baseY, z);
    this.active.push({
      type: spec.type,
      def,
      mesh,
      lane: spec.lane,
      x,
      z,
      baseY,
      vz: (def.vz || 0) * (spec.vzMul ?? 1), // vehicles in the generator drive slower early on
      wheels: mesh.userData.wheels || null,
      step: 0,
      dying: 0,
      dir: 1,
      sideCd: 0,
    });
  }

  _spawnPattern(pattern, zStart, speed) {
    for (const spec of pattern.obstacles) {
      const def = OBSTACLE_DEFS[spec.type];
      if (def.vz) {
        const vz = def.vz * (spec.vzMul ?? 1);
        // A driving vehicle covers ground faster than the scenery, so it is released later
        // and from the edge of view: it then reaches the runner at the moment the same
        // layout made of static pieces would have, which keeps the spacing fair.
        const nearDz = spec.dz - def.halfD;
        this.delayed.push({ spec, wait: nearDz + (AHEAD * vz) / (speed + vz) });
      } else {
        this._spawn(spec, zStart - spec.dz);
      }
    }
    for (const c of pattern.coins) this.coins.spawn(c.x, c.y, zStart - c.dz);
    if (pattern.power) this.powerUps.spawn(pattern.power.kind, CONFIG.laneX[pattern.power.lane], zStart - pattern.power.dz);
  }

  update(dt, speed, distance, spawn = true) {
    // --- spawning
    if (spawn && this.frontEdge >= -AHEAD + this.nextGap) {
      const pattern = this.gen.next(distance, speed);
      this._spawnPattern(pattern, -AHEAD, speed);
      this.frontEdge = -AHEAD - pattern.length;
      this.nextGap = this.gen.gap(Difficulty.level(distance), speed, pattern);
    }
    this.frontEdge += speed * dt;
    if (spawn) {
      for (let i = this.delayed.length - 1; i >= 0; i--) {
        const d = this.delayed[i];
        d.wait -= speed * dt;
        if (d.wait <= 0) {
          this._spawn(d.spec, -AHEAD - OBSTACLE_DEFS[d.spec.type].halfD);
          this.delayed.splice(i, 1);
        }
      }
    }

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
        o.mesh.position.y = o.baseY + Math.max(0, 3.2 * k * (1 - k * 1.1));
        o.mesh.rotation.z += o.dir * -5 * dt;
        o.mesh.rotation.y += o.dir * 2 * dt;
        if (k > 0.9) {
          this._remove(i);
          continue;
        }
      }
      if (o.wheels) {
        // wheels roll at the vehicle's own speed over the road
        for (let w = 0; w < o.wheels.length; w++) o.wheels[w].rotation.x += (o.vz * dt) / o.wheels[w].userData.r;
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
