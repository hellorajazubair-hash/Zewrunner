import * as THREE from 'three';
import { Q } from '../game/Quality.js';
import { getPlankTexture, getRoofTexture, PLANK_TILE_W, PLANK_TILE_H } from './Textures.js';

/**
 * Weathered wooden hut with a rusty corrugated gable roof (the barracks from
 * the reference image). The ridge runs along z. Geometry has two groups:
 * 0 = plank walls (+ gable ends), 1 = roof.
 */
const geoCache = new Map();

export function hutGeometry(w, wallH, roofH, len, overhang = 0.28, gableOverhang = 0.18) {
  const key = [w, wallH, roofH, len, overhang, gableOverhang].join('|');
  if (geoCache.has(key)) return geoCache.get(key);

  const wallPos = [];
  const wallUv = [];
  const roofPos = [];
  const roofUv = [];

  const tw = PLANK_TILE_W;
  const th = PLANK_TILE_H;
  const hw = w / 2;
  const hl = len / 2;

  const quad = (pos, uv, p0, p1, p2, p3, uvs) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const p = [p0, p1, p2, p3][i];
      pos.push(p[0], p[1], p[2]);
      uv.push(uvs[i][0], uvs[i][1]);
    }
  };
  const tri = (pos, uv, p0, p1, p2, uvs) => {
    [p0, p1, p2].forEach((p, i) => {
      pos.push(p[0], p[1], p[2]);
      uv.push(uvs[i][0], uvs[i][1]);
    });
  };

  // long walls
  const uL = len / tw;
  const vH = wallH / th;
  quad(wallPos, wallUv, [hw, 0, hl], [hw, 0, -hl], [hw, wallH, -hl], [hw, wallH, hl], [[0, 0], [uL, 0], [uL, vH], [0, vH]]);
  quad(wallPos, wallUv, [-hw, 0, -hl], [-hw, 0, hl], [-hw, wallH, hl], [-hw, wallH, -hl], [[0, 0], [uL, 0], [uL, vH], [0, vH]]);
  // gable ends (rectangle + triangle)
  const uW = w / tw;
  const apexV = (wallH + roofH) / th;
  quad(wallPos, wallUv, [-hw, 0, hl], [hw, 0, hl], [hw, wallH, hl], [-hw, wallH, hl], [[0, 0], [uW, 0], [uW, vH], [0, vH]]);
  tri(wallPos, wallUv, [-hw, wallH, hl], [hw, wallH, hl], [0, wallH + roofH, hl], [[0, vH], [uW, vH], [uW / 2, apexV]]);
  quad(wallPos, wallUv, [hw, 0, -hl], [-hw, 0, -hl], [-hw, wallH, -hl], [hw, wallH, -hl], [[0, 0], [uW, 0], [uW, vH], [0, vH]]);
  tri(wallPos, wallUv, [hw, wallH, -hl], [-hw, wallH, -hl], [0, wallH + roofH, -hl], [[0, vH], [uW, vH], [uW / 2, apexV]]);

  // roof slopes with overhang
  const k = overhang / hw;
  const ex = hw * (1 + k);
  const ey = wallH - roofH * k;
  const slope = Math.hypot(ex, wallH + roofH - ey) / 3;
  const zl = hl + gableOverhang;
  const uR = (zl * 2) / 3;
  const ridgeY = wallH + roofH + 0.03;
  quad(roofPos, roofUv, [ex, ey, zl], [ex, ey, -zl], [0, ridgeY, -zl], [0, ridgeY, zl], [[0, 0], [uR, 0], [uR, slope], [0, slope]]);
  quad(roofPos, roofUv, [-ex, ey, -zl], [-ex, ey, zl], [0, ridgeY, zl], [0, ridgeY, -zl], [[0, 0], [uR, 0], [uR, slope], [0, slope]]);

  const pos = new Float32Array([...wallPos, ...roofPos]);
  const uv = new Float32Array([...wallUv, ...roofUv]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  geo.addGroup(0, wallPos.length / 3, 0);
  geo.addGroup(wallPos.length / 3, roofPos.length / 3, 1);
  geo.computeBoundingSphere();
  geoCache.set(key, geo);
  return geo;
}

const matCache = {};
export function plankMaterial(kind = 'win', tint = 0xffffff) {
  const key = `p:${kind}:${tint}`;
  if (!matCache[key]) matCache[key] = new THREE.MeshStandardMaterial({ map: getPlankTexture(kind), color: tint, roughness: 0.92, metalness: 0, bumpMap: Q.bump ? getPlankTexture(kind) : null, bumpScale: 1.6 });
  return matCache[key];
}
export function roofMaterial(tint = 0xffffff) {
  const key = `r:${tint}`;
  if (!matCache[key]) matCache[key] = new THREE.MeshStandardMaterial({ map: getRoofTexture(), color: tint, side: THREE.DoubleSide, roughness: 0.58, metalness: 0.4, bumpMap: Q.bump ? getRoofTexture() : null, bumpScale: 2.5 });
  return matCache[key];
}

export function hutMesh(w, wallH, roofH, len, kind = 'win', tint = 0xffffff, roofTint = 0xffffff) {
  const m = new THREE.Mesh(hutGeometry(w, wallH, roofH, len), [plankMaterial(kind, tint), roofMaterial(roofTint)]);
  return m;
}
