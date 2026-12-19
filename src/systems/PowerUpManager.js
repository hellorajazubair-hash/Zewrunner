import * as THREE from 'three';
import { GeoBuilder } from '../utils/GeoBuilder.js';
import { vertexColorMaterial } from '../utils/helpers.js';
import { CONFIG } from '../game/GameConfig.js';
import { getGlowTexture } from '../world/Textures.js';

function buildMagnet() {
  const gb = new GeoBuilder();
  // U shape: half torus on top, two legs, silver tips
  gb.torus(0.3, 0.1, 0, 0.1, 0, 0xe5252d, undefined, Math.PI);
  for (const sx of [-1, 1]) {
    gb.bx(sx * 0.3 - 0.1, sx * 0.3 + 0.1, -0.3, 0.1, -0.1, 0.1, 0xe5252d);
    gb.bx(sx * 0.3 - 0.105, sx * 0.3 + 0.105, -0.42, -0.2, -0.105, 0.105, 0xeef1f4);
  }
  return gb.build();
}

function buildShield() {
  const gb = new GeoBuilder();
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.45);
  shape.lineTo(0.38, 0.32);
  shape.lineTo(0.36, -0.05);
  shape.quadraticCurveTo(0.3, -0.32, 0, -0.5);
  shape.quadraticCurveTo(-0.3, -0.32, -0.36, -0.05);
  shape.lineTo(-0.38, 0.32);
  shape.closePath();
  const outer = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
  outer.translate(0, 0, -0.06);
  gb.add(outer, 0x2f9bff, 0, 0, 0);
  const inner = new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false });
  inner.scale(0.7, 0.7, 1);
  gb.add(inner, 0xbfe8ff, 0, 0, 0.1);
  gb.bx(-0.04, 0.04, -0.2, 0.25, 0.13, 0.17, 0x2f9bff);
  gb.bx(-0.2, 0.2, 0.05, 0.12, 0.13, 0.17, 0x2f9bff);
  return gb.build();
}

const MAX_PER_KIND = 2;

/** Collectible magnet + shield pickups (pooled, max a couple alive at once). */
export class PowerUpManager {
  constructor(scene) {
    this.scene = scene;
    this.geos = { magnet: buildMagnet(), shield: buildShield() };
    this.pool = { magnet: [], shield: [] };
    this.active = [];
    this.time = 0;
    const mat = vertexColorMaterial();
    const glowMats = {
      magnet: new THREE.SpriteMaterial({ map: getGlowTexture(), color: 0xff6b81, transparent: true, opacity: 0.8, depthWrite: false }),
      shield: new THREE.SpriteMaterial({ map: getGlowTexture(), color: 0x4fc3ff, transparent: true, opacity: 0.8, depthWrite: false }),
    };
    for (const kind of ['magnet', 'shield']) {
      for (let i = 0; i < MAX_PER_KIND; i++) {
        const g = new THREE.Group();
        const body = new THREE.Mesh(this.geos[kind], mat);
        body.scale.setScalar(1.35);
        const glow = new THREE.Sprite(glowMats[kind]);
        glow.scale.setScalar(2.2);
        g.add(body, glow);
        g.visible = false;
        g.userData.body = body;
        scene.add(g);
        this.pool[kind].push(g);
      }
    }
  }

  clear() {
    for (const p of this.active) {
      p.mesh.visible = false;
      this.pool[p.kind].push(p.mesh);
    }
    this.active.length = 0;
  }

  spawn(kind, x, z) {
    const mesh = this.pool[kind].pop();
    if (!mesh) return;
    mesh.visible = true;
    mesh.position.set(x, 1.1, z);
    this.active.push({ kind, mesh, x, z, phase: Math.random() * 6, taken: 0 });
  }

  update(dt, speed, player, pb, onCollect) {
    this.time += dt;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const p = this.active[i];
      p.z += speed * dt;
      const m = p.mesh;
      if (p.taken > 0) {
        p.taken += dt;
        const k = p.taken / 0.25;
        m.scale.setScalar(Math.max(0.001, 1 + k * 0.6 - k * k * 1.6));
        m.position.y += 3 * dt;
        if (p.taken > 0.25) {
          this._free(i);
          continue;
        }
      } else {
        m.position.set(p.x, 1.15 + Math.sin(this.time * 3 + p.phase) * 0.15, p.z);
        m.userData.body.rotation.y = this.time * 2.2 + p.phase;
        if (
          pb &&
          Math.abs(player.x - p.x) < 1.0 &&
          p.z + 0.5 > -0.7 &&
          p.z - speed * dt - 0.5 < 0.7 &&
          pb.y1 + 0.3 > 0.7 &&
          pb.y0 - 0.3 < 1.7
        ) {
          p.taken = 0.001;
          onCollect(p.kind, p.x, 1.2, p.z);
        }
      }
      if (p.z > CONFIG.spawn.behind) this._free(i);
    }
  }

  _free(i) {
    const p = this.active[i];
    p.mesh.visible = false;
    p.mesh.scale.setScalar(1);
    this.pool[p.kind].push(p.mesh);
    this.active[i] = this.active[this.active.length - 1];
    this.active.pop();
  }
}
