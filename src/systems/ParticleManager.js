import * as THREE from 'three';
import { rand, pick } from '../utils/math.js';

const MAX = 260;
const dummy = new THREE.Object3D();
const color = new THREE.Color();

/**
 * Pooled particle system: one InstancedMesh of small cubes.
 * Particles are attached to the scrolling world (they drift toward +z with it).
 */
export class ParticleManager {
  constructor(scene) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    scene.add(this.mesh);
    this.p = [];
    for (let i = 0; i < MAX; i++) {
      this.p.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 0.1, g: 0, spin: 0, rot: 0, col: 0xffffff });
    }
    this.n = 0; // alive count; alive particles are packed at the front of the pool
  }

  clear() {
    this.n = 0;
    this.mesh.count = 0;
  }

  _emit(x, y, z, o) {
    if (this.n >= MAX) return;
    const p = this.p[this.n++];
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = o.vx;
    p.vy = o.vy;
    p.vz = o.vz;
    p.life = p.max = o.life;
    p.size = o.size;
    p.g = o.g;
    p.spin = rand(-8, 8);
    p.rot = rand(0, 6);
    p.col = o.col;
  }

  /** Generic burst. */
  burst(x, y, z, { count = 10, colors = [0xffffff], speed = 3, up = 2, size = 0.12, life = 0.6, gravity = 9, flat = false } = {}) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const s = rand(0.3, 1) * speed;
      this._emit(x, y, z, {
        vx: Math.cos(a) * s,
        vy: flat ? rand(0, 0.8) : rand(0, 1) * up + 0.5,
        vz: Math.sin(a) * s,
        life: life * rand(0.7, 1.2),
        size: size * rand(0.7, 1.3),
        g: gravity,
        col: pick(colors),
      });
    }
  }

  sparkle(x, y, z) {
    this.burst(x, y, z, { count: 9, colors: [0xffe066, 0xffffff, 0xffc728], speed: 2.6, up: 3, size: 0.09, life: 0.45, gravity: 6 });
  }
  dust(x, z, y = 0) {
    this.burst(x, y + 0.1, z, { count: 8, colors: [0xd9d2c3, 0xc2bbab, 0xeee8da], speed: 1.8, up: 0.8, size: 0.2, life: 0.5, gravity: -0.5, flat: true });
  }
  debris(x, y, z) {
    this.burst(x, y, z, { count: 20, colors: [0xb57a40, 0x8a5528, 0xd6a066, 0x6b4220, 0xcfcfcf], speed: 5, up: 5, size: 0.22, life: 0.8, gravity: 14 });
  }
  poof(x, y, z, colors = [0x4fc3ff, 0xbfe8ff, 0xffffff]) {
    this.burst(x, y, z, { count: 22, colors, speed: 4.5, up: 3.5, size: 0.14, life: 0.65, gravity: 2 });
  }

  update(dt, speed) {
    const p = this.p;
    for (let i = 0; i < this.n; i++) {
      const a = p[i];
      a.life -= dt;
      if (a.life <= 0) {
        // swap-remove keeps alive particles contiguous
        const last = --this.n;
        const tmp = p[i];
        p[i] = p[last];
        p[last] = tmp;
        i--;
        continue;
      }
      a.vy -= a.g * dt;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.z += a.vz * dt + speed * dt;
      if (a.y < 0.04) {
        a.y = 0.04;
        a.vy *= -0.3;
        a.vx *= 0.7;
        a.vz *= 0.7;
      }
      a.rot += a.spin * dt;
    }
    const mesh = this.mesh;
    mesh.count = this.n;
    for (let i = 0; i < this.n; i++) {
      const a = p[i];
      const s = a.size * Math.min(1, (a.life / a.max) * 2.2);
      dummy.position.set(a.x, a.y, a.z);
      dummy.rotation.set(a.rot, a.rot * 0.7, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.setHex(a.col);
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}

/** Thin streaks rushing past the camera at high speed. */
export class SpeedLines {
  constructor(scene) {
    const N = 26;
    this.n = N;
    const geo = new THREE.BoxGeometry(0.025, 0.025, 1);
    this.mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, N);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.lines = [];
    for (let i = 0; i < N; i++) this.lines.push(this._make(true));
  }
  _make(initial) {
    const side = Math.random() < 0.5 ? -1 : 1;
    return {
      x: side * rand(2.5, 9),
      y: rand(0.6, 7),
      z: initial ? rand(-90, 8) : -90,
      len: rand(3, 8),
    };
  }
  update(dt, speed, intensity) {
    this.mat.opacity = intensity * 0.35;
    this.mesh.visible = intensity > 0.02;
    if (!this.mesh.visible) return;
    for (let i = 0; i < this.n; i++) {
      const l = this.lines[i];
      l.z += speed * dt * 1.6;
      if (l.z > 12) Object.assign(l, this._make(false));
      dummy.position.set(l.x, l.y, l.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, l.len * (0.6 + intensity));
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
