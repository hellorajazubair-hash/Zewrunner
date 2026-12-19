import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CONFIG } from '../game/GameConfig.js';
import { Q } from '../game/Quality.js';
import { clamp, damp } from '../utils/math.js';

const MAX_COINS = 320;
const dummy = new THREE.Object3D();

/** Golden coins rendered with a single InstancedMesh. */
export class CoinManager {
  constructor(scene, envMap) {
    this.scene = scene;
    // coin = bevelled lathe body (rim, sloped edge, recessed face) + embossed star on both faces
    const paint = (g, hex) => {
      const c = new THREE.Color(hex);
      const n = g.attributes.position.count;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        arr[i * 3] = c.r;
        arr[i * 3 + 1] = c.g;
        arr[i * 3 + 2] = c.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      return g;
    };
    const flat = (g) => (g.index ? g.toNonIndexed() : g);
    const seg = 26;
    const prof = [
      [0, -0.045], [0.27, -0.045], [0.315, -0.06], [0.37, -0.07], [0.395, -0.05], [0.4, 0],
      [0.395, 0.05], [0.37, 0.07], [0.315, 0.06], [0.27, 0.045], [0, 0.045],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const body = new THREE.LatheGeometry(prof, seg);
    body.rotateX(Math.PI / 2);
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.07 : 0.17;
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      if (i === 0) star.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
      else star.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    }
    star.closePath();
    const starGeo = new THREE.ExtrudeGeometry(star, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 });
    const starA = starGeo.clone();
    starA.translate(0, 0, 0.04);
    const starB = starGeo.clone();
    starB.rotateY(Math.PI);
    starB.translate(0, 0, -0.04);
    // ring groove between rim and face
    const groove = new THREE.TorusGeometry(0.235, 0.012, 3, seg);
    const grooveB = groove.clone();
    grooveB.translate(0, 0, -0.046);
    groove.translate(0, 0, 0.046);
    const geo = mergeGeometries([
      paint(flat(body), 0xffc728),
      paint(flat(starA), 0xffe27a),
      paint(flat(starB), 0xffe27a),
      paint(flat(groove), 0xd98e00),
      paint(flat(grooveB), 0xd98e00),
    ]);
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.9,
      roughness: 0.26,
      emissive: 0x6b4300,
      emissiveIntensity: 0.45,
      envMap,
      envMapIntensity: 1.1,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_COINS);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.castShadow = false;
    scene.add(this.mesh);

    this.list = [];
    this.free = [];
    this.time = 0;
  }

  clear() {
    while (this.list.length) this.free.push(this.list.pop());
    this.mesh.count = 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  spawn(x, y, z) {
    if (this.list.length >= MAX_COINS) return;
    const c = this.free.pop() || {};
    c.x = x;
    c.y = y;
    c.z = z;
    c.phase = Math.random() * Math.PI * 2;
    c.state = 0; // 0 alive, 1 collected (animating)
    c.t = 0;
    this.list.push(c);
  }

  /**
   * @param onCollect (x, y, z) => void
   */
  update(dt, speed, player, magnet, onCollect, pb) {
    this.time += dt;
    const dz = speed * dt;
    const px = player.x;
    const py = player.y + (player.sliding ? 0.4 : 0.9);
    const R = CONFIG.powerUps.magnetRadius;
    const list = this.list;

    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i];
      c.z += dz;

      if (c.state === 0) {
        if (magnet) {
          const ddx = px - c.x;
          const ddy = py - c.y;
          const ddz = 0 - c.z;
          if (ddz > -R * 1.9 && ddz < 3 && ddx * ddx + ddy * ddy + ddz * ddz < R * R * 3.2) {
            const k = 1 - Math.exp(-9 * dt);
            c.x += ddx * k;
            c.y += ddy * k;
            c.z += ddz * (1 - Math.exp(-6 * dt)) * 0.9;
          }
        }
        // collection test (swept in z so fast frames can't skip a coin)
        const adx = Math.abs(px - c.x);
        const inY = pb ? c.y > pb.y0 - 0.35 && c.y < pb.y1 + 0.35 : false;
        if (pb && adx < 0.75 && inY && c.z + 0.45 > -0.6 && c.z - dz - 0.45 < 0.6) {
          c.state = 1;
          c.t = 0;
          onCollect(c.x, c.y, c.z);
        }
      } else {
        c.t += dt;
        if (c.t > 0.22) {
          this.free.push(c);
          list[i] = list[list.length - 1];
          list.pop();
          continue;
        }
      }
      if (c.z > CONFIG.spawn.behind) {
        this.free.push(c);
        list[i] = list[list.length - 1];
        list.pop();
      }
    }

    // write instance matrices
    const mesh = this.mesh;
    mesh.count = list.length;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      let s = 1;
      let y = c.y + Math.sin(this.time * 3 + c.phase) * 0.07;
      if (c.state === 1) {
        const k = clamp(c.t / 0.22, 0, 1);
        s = 1 + k * 0.7 * (1 - k) * 2 - k * k;
        y += k * 0.9;
      }
      dummy.position.set(c.x, y, c.z);
      dummy.rotation.set(0, this.time * 3.2 + c.phase, 0);
      dummy.scale.setScalar(Math.max(0.001, s));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
}
