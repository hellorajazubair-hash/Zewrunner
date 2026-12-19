import * as THREE from 'three';
import { GeoBuilder } from '../utils/GeoBuilder.js';
import { vertexColorMaterial } from '../utils/helpers.js';
import { getMudTextures, getMudRoughTextures } from './Textures.js';
import { Q } from '../game/Quality.js';

export const SEGMENT_LENGTH = 30;
export const FENCE_X = 5.4; // inner barbed-wire fence line (both sides)
export const GROUND_COLOR = 0x74704c;

const ROAD_W = 20;

/**
 * Geometry shared by every world segment: the surrounding field, grass tufts
 * and the barbed-wire fence lines with wooden posts and gooseneck lamps.
 * Merged into one mesh so a segment's common furniture is a single draw call.
 */
export function buildTrackGeometry() {
  const gb = new GeoBuilder();
  const h = SEGMENT_LENGTH / 2;

  // Surrounding field (the muddy road plane sits on top of it)
  gb.bx(-130, 130, -0.4, 0, -h, h, GROUND_COLOR);

  // patches of yellowed grass along the fences
  const patches = [
    [5.9, 8.0, -13.5, -9.0, 0x8b8750],
    [6.3, 7.6, -6.0, -1.2, 0x7d7a48],
    [5.7, 8.6, 1.5, 6.5, 0x938c55],
    [6.1, 7.4, 9.0, 13.8, 0x7f7c4a],
  ];
  for (const [x0, x1, z0, z1, c] of patches) {
    for (const s of [-1, 1]) gb.bx(Math.min(s * x0, s * x1), Math.max(s * x0, s * x1), 0, 0.035, z0, z1, c);
  }
  // grass tufts (clusters of thin cones)
  const tufts = [
    [5.0, -12.2], [5.2, -8.3], [4.9, -4.6], [5.1, -0.9], [4.8, 2.7], [5.2, 6.2], [5.0, 9.9], [4.9, 13.1],
    [6.4, -10.5], [6.8, -2.9], [6.5, 4.4], [7.0, 11.4],
  ];
  for (const [x, z] of tufts) {
    for (const s of [-1, 1]) {
      const zz = s > 0 ? z : -z * 0.9 + 1;
      for (let k = 0; k < 5; k++) {
        const a = k * 1.3;
        gb.cone(0.05, 0.3 + (k % 3) * 0.07, s * x + Math.cos(a) * 0.12, 0.16, zz + Math.sin(a) * 0.12, k % 2 ? 0xa89d5e : 0x938f50, 4, { rz: Math.cos(a) * 0.25, rx: Math.sin(a) * 0.25 });
      }
    }
  }

  // Fences on both sides
  for (const s of [-1, 1]) {
    const fx = s * FENCE_X;
    const bay = 5;
    // posts + insulators
    for (let z = -h + 2.5; z < h; z += bay) {
      gb.bx(fx - 0.14, fx + 0.14, 0, 3.4, z - 0.14, z + 0.14, 0x6a4b30);
      gb.bx(fx - 0.17, fx + 0.17, 3.3, 3.4, z - 0.17, z + 0.17, 0x57402b); // cap
      gb.bx(fx - 0.12, fx + 0.12, 0, 0.12, z - 0.12, z + 0.12, 0x4a3623); // damp foot
      for (const y of [0.5, 1.2, 1.9, 2.6]) gb.box(0.1, 0.08, 0.1, fx - s * 0.17, y, z, 0xcfc9bb);
    }
    // horizontal strands
    for (let i = 0; i < 10; i++) {
      const y = 0.35 + i * 0.3;
      gb.bx(fx - s * 0.18 - 0.014, fx - s * 0.18 + 0.014, y, y + 0.03, -h, h, i > 6 ? 0x1f1f1f : 0x2b2a28);
    }
    // diagonal cross wires in every bay
    for (let z0 = -h + 2.5; z0 < h - 1; z0 += bay) {
      const len = Math.hypot(bay, 2.2);
      const ang = Math.atan2(2.2, bay);
      gb.box(0.02, 0.025, len, fx - s * 0.2, 1.5, z0 + bay / 2, 0x3a3835, { rx: -ang });
      gb.box(0.02, 0.025, len, fx - s * 0.2, 1.5, z0 + bay / 2, 0x3a3835, { rx: ang });
    }
    // barbs: tiny crosses scattered along the top strands
    for (let z = -h + 0.6; z < h; z += 0.9) {
      gb.box(0.03, 0.12, 0.03, fx - s * 0.18, 3.03, z, 0x202020);
      gb.box(0.03, 0.03, 0.12, fx - s * 0.18, 2.73, z + 0.4, 0x202020);
    }
  }

  // Gooseneck lamps – one every 15 m, alternating sides (like the reference)
  const lampZ = [-h + 3.5, 3.5];
  lampZ.forEach((z, i) => {
    const s = i % 2 ? -1 : 1;
    const fx = s * (FENCE_X + 0.45);
    gb.bx(fx - 0.13, fx + 0.13, 0, 4.9, z - 0.13, z + 0.13, 0x5e432b);
    // curved arm: three segments bending toward the road
    gb.box(0.1, 0.1, 0.1, fx - s * 0.2, 4.95, z, 0x3a2e24);
    gb.bx(Math.min(fx - s * 0.1, fx - s * 0.9), Math.max(fx - s * 0.1, fx - s * 0.9), 4.92, 5.02, z - 0.05, z + 0.05, 0x3a2e24);
    gb.box(0.1, 0.35, 0.1, fx - s * 0.9, 4.82, z, 0x3a2e24, { rz: s * 0.4 });
    // shade (flattened cone) + glowing bulb
    gb.cone(0.42, 0.28, fx - s * 1.05, 4.62, z, 0x4a4a46, 12);
    gb.sph(0.12, fx - s * 1.05, 4.46, z, 0xfff3c4);
  });

  return gb.build();
}

export function createTrackMesh(geometry) {
  const m = new THREE.Mesh(geometry, vertexColorMaterial());
  m.receiveShadow = true;
  return m;
}

const roadGeo = new THREE.PlaneGeometry(ROAD_W, SEGMENT_LENGTH);
roadGeo.rotateX(-Math.PI / 2);
const roadMats = [];
/**
 * Muddy road surface. The ring of segments is cyclic, so each segment gets its
 * own slice of one long seamless texture (index = ring position).
 */
export function createRoadMesh(index, count) {
  if (!roadMats[index]) {
    const map = getMudTextures(count)[index];
    roadMats[index] = new THREE.MeshStandardMaterial({
      map,
      roughnessMap: getMudRoughTextures(count)[index],
      roughness: 1,
      metalness: 0,
      bumpMap: Q.bump ? map : null,
      bumpScale: 2.2,
    });
  }
  const m = new THREE.Mesh(roadGeo, roadMats[index]);
  m.position.y = 0.02;
  m.receiveShadow = true;
  return m;
}
