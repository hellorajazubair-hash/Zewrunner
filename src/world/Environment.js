import * as THREE from 'three';
import { GeoBuilder } from '../utils/GeoBuilder.js';
import { vertexColorMaterial } from '../utils/helpers.js';
import { pick } from '../utils/math.js';
import { SEGMENT_LENGTH, FENCE_X } from './Track.js';
import { hutMesh } from './Buildings.js';
import { slot } from './Banners.js';
import { CONFIG } from '../game/GameConfig.js';

const H = SEGMENT_LENGTH / 2;

const TINTS = [0xffffff, 0xe6d7c4, 0xd3c0a8, 0xf0e4d2];
const ROOF_TINTS = [0xffffff, 0xe3c9b8, 0xc9b3a4];

const smokeMat = new THREE.MeshBasicMaterial({ color: 0xaeb4b8, transparent: true, opacity: 0.5, depthWrite: false });
const smokeGeo = new THREE.IcosahedronGeometry(1, 1);

/**
 * Builds one decorated side (left or right) of a world segment.
 * Coordinates are given for the right side (+x outward); `s` mirrors them.
 * Everything stays inside the segment's z range so segments can be recycled.
 */
class SideBuilder {
  constructor(s) {
    this.s = s;
    this.gb = new GeoBuilder();
    this.group = new THREE.Group();
    this.slots = []; // banner slots on right-hand building walls
    this.wallRows = 0; // each wall is its own banner row, so neighbours on a wall always differ
  }

  /**
   * A row of banners on a wall that faces the road (right-hand side only), side by side with a small gap.
   * The wall plane is at x = xWall; the row is centred on zc and spans at most `len`.
   */
  wallBanners(xWall, zc, len, yC, h) {
    if (this.s < 0) return;
    const gap = CONFIG.banners.wallGap;
    const w = h * (16 / 9);
    const chain = `H${this.wallRows++}`;
    const n = Math.max(1, Math.floor((len - 0.6 + gap) / (w + gap)));
    const span = n * w + (n - 1) * gap;
    for (let i = 0; i < n; i++) {
      const z = zc - span / 2 + w / 2 + i * (w + gap);
      this.slots.push(slot(chain, xWall - 0.04, z, -Math.PI / 2, w, h, { yC }));
    }
  }
  bx(x0, x1, y0, y1, z0, z1, c) {
    const a = this.s * x0;
    const b = this.s * x1;
    this.gb.bx(Math.min(a, b), Math.max(a, b), y0, y1, z0, z1, c);
  }
  cyl(r, h, x, y, z, c, seg = 8, rb = r) {
    this.gb.cyl(r, rb, h, this.s * x, y + h / 2, z, c, seg);
  }
  cone(r, h, x, y, z, c, seg = 8, o) {
    this.gb.cone(r, h, this.s * x, y + h / 2, z, c, seg, o);
  }

  /** Wooden barracks parallel to the road (long wall faces the road). */
  hut(xNear, zc, len, w = 6.2, wallH = 2.7, roofH = 1.5, kind = 'win', banners = false) {
    const m = hutMesh(w, wallH, roofH, len, kind, pick(TINTS), pick(ROOF_TINTS));
    m.position.set(this.s * (xNear + w / 2), 0, zc);
    // the textured long wall with the door is the +x one – flip so it faces the road
    m.rotation.y = this.s > 0 ? Math.PI : 0;
    this.group.add(m);
    // foundation, stove pipe, gutter, step
    this.bx(xNear - 0.05, xNear + w + 0.05, 0, 0.28, zc - len / 2 - 0.05, zc + len / 2 + 0.05, 0x5a5348);
    this.cyl(0.14, 1.1, xNear + w * 0.62, wallH + roofH * 0.75, zc - len * 0.25, 0x4a4038, 8);
    this.cyl(0.19, 0.1, xNear + w * 0.62, wallH + roofH * 0.75 + 1.1, zc - len * 0.25, 0x33302c, 8);
    this.bx(xNear - 0.34, xNear - 0.24, wallH - 0.12, wallH - 0.02, zc - len / 2, zc + len / 2, 0x4c4a46);
    if (kind === 'door') this.bx(xNear - 1.0, xNear, 0, 0.2, zc + len * 0.12, zc + len * 0.12 + 1.8, 0x6a5a48);
    if (banners) this.wallBanners(xNear, zc, len, wallH * 0.62, 1.5);
  }

  /** Barracks with its gable end facing the road. */
  gableHut(xNear, zc, depth, w = 6, wallH = 2.7, roofH = 1.6) {
    const m = hutMesh(w, wallH, roofH, depth, 'win', pick(TINTS), pick(ROOF_TINTS));
    m.position.set(this.s * (xNear + depth / 2), 0, zc);
    m.rotation.y = Math.PI / 2;
    this.group.add(m);
    this.bx(xNear - 0.05, xNear + depth + 0.05, 0, 0.28, zc - w / 2 - 0.05, zc + w / 2 + 0.05, 0x5a5348);
    this.cyl(0.14, 1.1, xNear + depth * 0.6, wallH + roofH * 0.7, zc + w * 0.1, 0x4a4038, 8);
    this.wallBanners(xNear, zc, w, wallH * 0.6, 1.5);
  }

  fence2(x, z0 = -H, z1 = H, h = 2.8) {
    for (let z = z0 + 2.5; z < z1; z += 5) this.bx(x - 0.12, x + 0.12, 0, h, z - 0.12, z + 0.12, 0x66492f);
    for (let i = 0; i < 8; i++) {
      const y = 0.35 + i * 0.34;
      this.bx(x - 0.012, x + 0.012, y, y + 0.03, z0, z1, 0x2a2926);
    }
  }

  watchtower(x, z) {
    const wood = 0x6a4d33;
    const dark = 0x4a3724;
    const legH = 7.2;
    const k = 1.35;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        this.gb.box(0.2, legH, 0.2, this.s * (x + sx * k), legH / 2, z + sz * k, wood, { rz: -sx * this.s * 0.06, rx: sz * 0.06 });
      }
    }
    // horizontal + diagonal bracing on the four faces
    for (let lv = 0; lv < 3; lv++) {
      const y = 0.4 + lv * 2.2;
      const kk = k - lv * 0.12;
      for (const d of [-1, 1]) {
        this.gb.box(0.07, 0.07, kk * 2, this.s * (x + d * kk), y + 1.1, z, dark);
        this.gb.box(kk * 2, 0.07, 0.07, this.s * x, y + 1.1, z + d * kk, dark);
      }
      this.gb.box(0.06, 2.9, 0.06, this.s * (x + kk), y + 1.1, z, dark, { rx: 0.7 });
      this.gb.box(0.06, 2.9, 0.06, this.s * (x - kk), y + 1.1, z, dark, { rx: -0.7 });
    }
    // ladder
    this.bx(x - 1.45, x - 1.4, 0, legH, z - 0.25, z - 0.2, dark);
    for (let y = 0.5; y < legH; y += 0.5) this.bx(x - 1.5, x - 1.38, y, y + 0.05, z - 0.45, z + 0.0, dark);
    // platform + cabin
    this.bx(x - 1.7, x + 1.7, legH, legH + 0.18, z - 1.7, z + 1.7, dark);
    this.bx(x - 1.4, x + 1.4, legH + 0.18, legH + 1.9, z - 1.4, z + 1.4, 0x7b5a3c);
    this.bx(x - 1.45, x - 1.35, legH + 0.5, legH + 1.7, z - 0.9, z + 0.9, 0x2a2d30);
    this.bx(x - 1.5, x - 1.3, legH + 1.7, legH + 1.78, z - 1.0, z + 1.0, dark);
    for (const e of [-1, 1]) {
      this.bx(x + e * 1.68 - 0.03, x + e * 1.68 + 0.03, legH + 0.18, legH + 0.95, z - 1.7, z + 1.7, wood);
      this.bx(x - 1.7, x + 1.7, legH + 0.18, legH + 0.95, z + e * 1.68 - 0.03, z + e * 1.68 + 0.03, wood);
    }
    // pyramid roof
    this.cone(2.75, 1.25, x, legH + 1.9, z, 0x8a4f37, 4, { ry: Math.PI / 4 });
    this.bx(x - 0.05, x + 0.05, legH + 3.1, legH + 3.5, z - 0.05, z + 0.05, dark);
  }

  waterTower(x, z) {
    const wood = 0x6a4d33;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        this.gb.box(0.22, 6.4, 0.22, this.s * (x + sx * 1.4), 3.2, z + sz * 1.4, wood, { rz: -sx * this.s * 0.05, rx: sz * 0.05 });
      }
    }
    this.bx(x - 1.7, x + 1.7, 5.9, 6.05, z - 1.7, z + 1.7, 0x4a3724);
    this.cyl(1.7, 2.3, x, 6.05, z, 0x70513a, 14);
    for (const y of [6.5, 7.4]) this.cyl(1.76, 0.1, x, y, z, 0x2f2a26, 14);
    this.cone(1.9, 1.1, x, 8.35, z, 0x7d4a36, 14);
  }

  smokestack(x, z, h = 24) {
    this.cyl(0.95, h, x, 0, z, 0x8f5543, 12, 1.5);
    this.cyl(1.05, 0.5, x, h, z, 0x4a3a33, 12);
    for (let y = 4; y < h; y += 5) this.cyl(1.05, 0.18, x, y, z, 0x5e3b30, 12, 1.05);
    // smoke plume drifting away from the road
    const n = 7;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(smokeGeo, smokeMat);
      const t = i / (n - 1);
      m.position.set(this.s * (x + t * 5), h + 1.5 + t * 6, z + (i % 2 ? 0.6 : -0.6));
      m.scale.setScalar(1.1 + t * 2.4);
      this.group.add(m);
    }
  }

  deadTree(x, z, sc = 1) {
    const bark = 0x4b4037;
    this.cyl(0.18 * sc, 4.2 * sc, x, 0, z, bark, 6, 0.3 * sc);
    const arms = [[0.9, 0.9, 0.5], [-0.8, 0.8, -0.4], [0.5, 1.2, -0.7], [-0.5, 1.1, 0.8]];
    arms.forEach(([dx, dy, dz], i) => {
      const y = (2.4 + i * 0.5) * sc;
      this.gb.box(0.07 * sc, 1.6 * sc, 0.07 * sc, this.s * x, y + dy * 0.5 * sc, z, bark, { rz: this.s * Math.sign(dx) * 0.9, rx: Math.sign(dz) * 0.5 });
      this.gb.box(0.05 * sc, 1.0 * sc, 0.05 * sc, this.s * (x + dx * sc), y + dy * sc + 0.4 * sc, z + dz * sc, bark, { rz: -this.s * Math.sign(dx) * 0.4 });
    });
  }

  barrels(x, z) {
    const cols = [0x7a4332, 0x39382f, 0x5b5b3f];
    [[0, 0], [0.8, 0.15], [0.35, 0.8]].forEach(([dx, dz], i) => {
      this.cyl(0.36, 0.95, x + dx, 0, z + dz, cols[i], 10);
      this.cyl(0.38, 0.06, x + dx, 0.5, z + dz, 0x24231f, 10);
    });
  }

  logPile(x, z, len = 4) {
    for (let k = 0; k < 3; k++) {
      for (let j = 0; j < 3 - k; j++) {
        this.gb.cyl(0.28, 0.28, len, this.s * (x + k * 0.5), 0.28 + k * 0.45, z + j * 0.56 + k * 0.28 - 0.5, k % 2 ? 0x6b5239 : 0x5b4331, 8, { rx: Math.PI / 2 });
      }
    }
  }

  handcart(x, z) {
    this.bx(x - 0.6, x + 0.6, 0.55, 0.65, z - 1.0, z + 1.0, 0x5e452d);
    this.bx(x - 0.6, x - 0.52, 0.65, 1.0, z - 1.0, z + 1.0, 0x4e3924);
    this.bx(x + 0.52, x + 0.6, 0.65, 1.0, z - 1.0, z + 1.0, 0x4e3924);
    for (const e of [-1, 1]) this.gb.cyl(0.5, 0.5, 0.08, this.s * (x + e * 0.7), 0.5, z + 0.1, 0x3d2f22, 12, { rz: Math.PI / 2 });
    this.bx(x - 0.5, x - 0.4, 0.55, 0.62, z + 1.0, z + 2.3, 0x4e3924);
    this.bx(x + 0.4, x + 0.5, 0.55, 0.62, z + 1.0, z + 2.3, 0x4e3924);
  }

  /** Timber gate posts set into the fence line (lattice leaf swung back along the fence). */
  gatePosts(z) {
    for (const dz of [-2.4, 2.4]) {
      this.bx(FENCE_X + 0.3, FENCE_X + 0.7, 0, 4.4, z + dz - 0.2, z + dz + 0.2, 0x5b4129);
      this.bx(FENCE_X + 0.22, FENCE_X + 0.78, 4.4, 4.5, z + dz - 0.28, z + dz + 0.28, 0x3f2d1c);
    }
    this.bx(FENCE_X + 0.4, FENCE_X + 0.6, 4.0, 4.2, z - 2.4, z + 2.4, 0x5b4129);
    this.bx(FENCE_X + 0.85, FENCE_X + 0.93, 0, 2.6, z + 2.9, z + 5.1, 0x3b3a37);
    for (let i = 0; i < 4; i++) {
      this.gb.box(0.04, 3.2, 0.05, this.s * (FENCE_X + 0.89), 1.3, z + 4.0, 0x3b3a37, { rx: i < 2 ? 0.6 : -0.6 });
    }
  }

  factoryBlock(x0, x1, z0, z1, h) {
    this.bx(x0, x1, 0, h, z0, z1, 0x8c5a49);
    this.bx(x0 - 0.15, x1 + 0.15, h, h + 0.35, z0 - 0.15, z1 + 0.15, 0x5b3f35);
    for (let z = z0 + 1.2; z < z1 - 1.2; z += 2.6) {
      this.bx(x0 - 0.05, x0, 2.0, 4.2, z - 0.7, z + 0.7, 0x2c3338);
      this.bx(x0 - 0.06, x0, 2.0, 4.2, z - 0.04, z + 0.04, 0x5b3f35);
    }
    for (let z = z0 + 2; z < z1 - 3; z += 5) {
      this.gb.box(x1 - x0 - 1, 0.2, 3.4, this.s * (x0 + x1) / 2, h + 0.9, z, 0x6f4a3d, { rx: 0.5 });
    }
    this.wallBanners(x0 - 0.06, (z0 + z1) / 2, z1 - z0, 5.5, 2.0); // above the window band
  }

  finish() {
    const mesh = new THREE.Mesh(this.gb.build(), vertexColorMaterial());
    this.group.add(mesh);
    this.slots.sort((a, b) => b.z - a.z); // nearest (+z) first: the image sequence runs along the road
    this.group.userData.bannerSlots = this.slots; // plain data, survives clone()
    return this.group;
  }
}

/* --------------------------------------------------------------- variants */

function barracksRow(s) {
  const b = new SideBuilder(s);
  b.hut(13, -8.2, 13, 6.2, 2.7, 1.5, 'win', true);
  b.hut(13, 8.3, 12.5, 6.2, 2.7, 1.5, 'door', true);
  b.hut(24, 0, 27, 6.2, 2.9, 1.6, 'win');
  b.fence2(8.2);
  b.deadTree(18.5, -11, 0.9);
  return b.finish();
}

function towerYard(s) {
  const b = new SideBuilder(s);
  b.watchtower(10, 1);
  b.hut(15.5, -8.5, 11, 6.2, 2.7, 1.5, 'door', true);
  b.hut(15.5, 10, 9, 6.2, 2.7, 1.5, 'win', true);
  b.logPile(7.6, -12.5, 3.2);
  b.fence2(7.8, -H, H, 2.6);
  b.barrels(12.5, 12.5);
  return b.finish();
}

function gableHuts(s) {
  const b = new SideBuilder(s);
  b.gableHut(12.5, -10, 14, 6, 2.7, 1.6);
  b.gableHut(12.5, 0, 14, 6, 2.7, 1.6);
  b.gableHut(12.5, 10, 14, 6, 2.7, 1.6);
  b.fence2(8.2);
  b.deadTree(28, 5, 1.1);
  return b.finish();
}

function factory(s) {
  const b = new SideBuilder(s);
  b.factoryBlock(15, 30, -14, 12, 7);
  b.smokestack(18, -9, 26);
  b.smokestack(25, 4, 22);
  b.hut(13, -7, 10, 5.4, 2.6, 1.4, 'win');
  b.fence2(8);
  b.handcart(10.5, 9);
  b.barrels(13, 4);
  return b.finish();
}

function openYard(s) {
  const b = new SideBuilder(s);
  b.gatePosts(-3);
  b.hut(16.5, 0, 26, 6.2, 2.7, 1.5, 'door', true);
  b.deadTree(10.5, 8, 1.15);
  b.deadTree(12.5, -9, 0.9);
  b.deadTree(30, 0, 1.3);
  b.handcart(8.6, 11);
  b.barrels(7.2, -12);
  b.fence2(8.4);
  return b.finish();
}

function waterTowerRow(s) {
  const b = new SideBuilder(s);
  b.waterTower(11.5, 6);
  b.hut(13, -8, 12, 6.2, 2.7, 1.5, 'door', true);
  b.watchtower(21, -6);
  b.hut(23, 9, 14, 6, 2.7, 1.5, 'win');
  b.logPile(7.8, 13, 3.4);
  b.fence2(8);
  return b.finish();
}

const VARIANT_BUILDERS = [barracksRow, towerYard, gableHuts, factory, openYard, waterTowerRow];
export const VARIANT_COUNT = VARIANT_BUILDERS.length;

export function buildVariant(index, side) {
  const g = VARIANT_BUILDERS[index](side);
  g.visible = false;
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = false;
      o.receiveShadow = false;
    }
  });
  return g;
}
