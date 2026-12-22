import { OBSTACLE_DEFS, buildObstacleMesh } from '../world/Obstacles.js';
import { dressObstacle } from '../world/Banners.js';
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
    dressObstacle(mesh); // some obstacles carry a banner (visual only)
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

  /**
   * Would a vehicle released at z (centre) in this lane drive into something that is nearer to the
   * player in the same lane? Vehicles are faster than the scenery, so one that appears behind a
   * slower piece catches it up and would pass through it. Such a vehicle is simply not released
   * (leaving a piece out can never make a layout unfair).
   */
  _vehicleBlocked(lane, z, halfD, vz, speed) {
    for (const o of this.active) {
      if (o.lane !== lane || o.dying || o.baseY > 0) continue;
      if (Math.abs(o.z - z) < o.def.halfD + halfD) return true; // would appear inside it (nearer or further out)
      if (o.z < z) continue; // further out than the vehicle: it only drives away from that
      const gap = o.z - o.def.halfD - (z + halfD); // free space between the vehicle's front and the piece
      const closing = vz - o.vz;
      if (closing <= 0) continue; // never catches it up
      const tCatch = gap / closing;
      const tExit = (CONFIG.spawn.behind - o.z) / (speed + o.vz); // until the piece is recycled behind the runner
      if (tCatch < tExit) return true;
    }
    return false;
  }

  _overlapsVehicle(lane, z, halfD) {
    for (const o of this.active) {
      if (o.vz > 0 && o.lane === lane && !o.dying && Math.abs(o.z - z) < o.def.halfD + halfD) return true;
    }
    return false;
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
        const z = zStart - spec.dz;
        // a vehicle released a moment ago may still stand where this piece would appear: leave the piece out
        // (never overlap two solid objects; leaving one out can never make a layout unfair)
        if (!def.walk && !spec.baseY && this._overlapsVehicle(spec.lane, z, def.halfD)) continue;
        this._spawn(spec, z);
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
          const dz = -AHEAD - OBSTACLE_DEFS[d.spec.type].halfD;
          const vdef = OBSTACLE_DEFS[d.spec.type];
          if (!this._vehicleBlocked(d.spec.lane, dz, vdef.halfD, vdef.vz * (d.spec.vzMul ?? 1), speed)) this._spawn(d.spec, dz);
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
