import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Q } from '../game/Quality.js';
import { ContactShadow } from '../utils/ContactShadow.js';
import { GeoBuilder } from '../utils/GeoBuilder.js';
import { vertexColorMaterial } from '../utils/helpers.js';
import { getWoodTexture } from './Textures.js';
import { hutGeometry, plankMaterial, roofMaterial } from './Buildings.js';
import { PROP_DEFS, buildProp } from './Props.js';
import { VEHICLE_DEFS, buildVehicle } from './Vehicles.js';
import { ROOF_DEFS, buildRoofPiece } from './Rooftops.js';
import { attachObstacleBanner } from './Banners.js';

/**
 * kind:
 *   low   – can be jumped over (or avoided by changing lane)
 *   high  – must be slid under (or avoided by changing lane)
 *   block – tall; only a lane change avoids it
 *   roof / ramp – walkable rooftop and ramp pieces (see Rooftops.js and Surfaces.js)
 * Extra fields: vz (drives toward the player, see Vehicles.js), styled (colour variants are
 * pooled separately), onRoof (sits on a roof, spawned with a baseY), walk (can be stood on).
 * Hitboxes are half extents centred on the lane in x and on the mesh origin in z.
 */
export const OBSTACLE_DEFS = {
  crate: { kind: 'low', halfW: 0.95, halfD: 0.95, y0: 0, y1: 1.55 },
  crateStack: { kind: 'block', halfW: 0.95, halfD: 0.95, y0: 0, y1: 3.1 },
  drums: { kind: 'low', halfW: 0.78, halfD: 0.78, y0: 0, y1: 1.1 },
  barbwire: { kind: 'low', halfW: 1.15, halfD: 0.28, y0: 0, y1: 0.98 },
  overhead: { kind: 'high', halfW: 1.2, halfD: 0.3, y0: 1.2, y1: 2.45 },
  handcart: { kind: 'low', halfW: 0.9, halfD: 1.4, y0: 0, y1: 1.3 },
  hurdle: { kind: 'low', halfW: 1.15, halfD: 0.22, y0: 0, y1: 0.88 },
  barrelStack: { kind: 'block', halfW: 0.85, halfD: 0.85, y0: 0, y1: 2.15 },
  woodWall: { kind: 'block', halfW: 1.15, halfD: 0.2, y0: 0, y1: 2.7 },
  swingLog: { kind: 'high', halfW: 1.2, halfD: 0.4, y0: 1.2, y1: 2.6 },
  logs: { kind: 'low', halfW: 0.95, halfD: 0.55, y0: 0, y1: 0.98 },
  locker: { kind: 'block', halfW: 0.8, halfD: 0.55, y0: 0, y1: 2.4 },
  shed1: { kind: 'block', halfW: 1.08, halfD: 5.2, y0: 0, y1: 3.7 },
  shed2: { kind: 'block', halfW: 1.08, halfD: 10.6, y0: 0, y1: 3.7 },
  shed3: { kind: 'block', halfW: 1.08, halfD: 16.0, y0: 0, y1: 3.7 },
  wagon: { kind: 'block', halfW: 1.08, halfD: 2.9, y0: 0, y1: 2.6, vz: 9 },
};

// props, vehicles and rooftop pieces register themselves here
Object.assign(OBSTACLE_DEFS, PROP_DEFS, VEHICLE_DEFS, ROOF_DEFS);

export const LOW_TYPES = ['crate', 'drums', 'barbwire', 'handcart', 'logs', 'hurdle'];
export const BLOCK_TYPES = ['crateStack', 'locker', 'barrelStack', 'woodWall'];
export const HIGH_TYPES = ['overhead', 'swingLog'];
export const LONG_PREFIX = 'shed';
export const SHED_STYLE_COUNT = 4;

const shared = {};
function once(key, make) {
  if (!shared[key]) shared[key] = make();
  return shared[key];
}

const vcol = () => vertexColorMaterial();

function meshOf(geo, mat) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  return m;
}

/* ------------------------------------------------------------- builders */

function buildCrate() {
  const g = new THREE.Group();
  const geo = once('crateGeo', () => new RoundedBoxGeometry(1.9, 1.55, 1.9, Q.seg(2), 0.07));
  const mat = once('crateMat', () => new THREE.MeshStandardMaterial({ map: getWoodTexture(), roughness: 0.85, metalness: 0, bumpMap: Q.bump ? getWoodTexture() : null, bumpScale: 1.4 }));
  const m = meshOf(geo, mat);
  m.position.y = 0.775;
  g.add(m);
  return g;
}

function buildCrateStack() {
  const g = new THREE.Group();
  const geo = once('crateGeo', () => new RoundedBoxGeometry(1.9, 1.55, 1.9, Q.seg(2), 0.07));
  const mat = once('crateMat', () => new THREE.MeshStandardMaterial({ map: getWoodTexture(), roughness: 0.85, metalness: 0, bumpMap: Q.bump ? getWoodTexture() : null, bumpScale: 1.4 }));
  const a = meshOf(geo, mat);
  a.position.y = 0.775;
  const b = meshOf(geo, mat);
  b.position.set(0.05, 2.325, 0);
  b.rotation.y = 0.08;
  g.add(a, b);
  return g;
}

function buildDrums() {
  const geo = once('drumsGeo', () => {
    const gb = new GeoBuilder();
    const cols = [0x7a3d2c, 0x34332d, 0x5b5d3f, 0x6b4a2e];
    let i = 0;
    for (const dx of [-0.38, 0.38]) {
      for (const dz of [-0.38, 0.38]) {
        const c = cols[i++ % cols.length];
        gb.cyl(0.36, 0.36, 1.0, dx, 0.5, dz, c, 12);
        gb.cyl(0.385, 0.385, 0.07, dx, 0.2, dz, 0x24231f, 12);
        gb.cyl(0.385, 0.385, 0.07, dx, 0.8, dz, 0x24231f, 12);
        gb.cyl(0.33, 0.33, 0.03, dx, 1.01, dz, 0x1d1c19, 12); // lid
        gb.cyl(0.12, 0.12, 0.04, dx + 0.1, 1.04, dz - 0.05, 0x55534c, 8);
      }
    }
    // rust streaks
    gb.bx(-0.72, -0.65, 0.1, 0.8, -0.1, 0.1, 0x4e2a1d);
    return gb.build();
  });
  const g = new THREE.Group();
  g.add(meshOf(geo, vcol()));
  return g;
}

function buildBarbwire() {
  const geo = once('barbGeo', () => {
    const gb = new GeoBuilder();
    const wood = 0x65482e;
    for (const sx of [-1, 1]) {
      // crossed timbers at each end
      gb.box(0.1, 1.25, 0.12, sx * 0.9, 0.55, 0, wood, { rz: 0.5 });
      gb.box(0.1, 1.25, 0.12, sx * 0.9, 0.55, 0, 0x57402a, { rz: -0.5 });
      gb.bx(sx * 0.9 - 0.12, sx * 0.9 + 0.12, 0, 0.08, -0.2, 0.2, 0x3d2f22);
    }
    gb.bx(-1.0, 1.0, 0.5, 0.6, -0.06, 0.06, 0x4b3825);
    // barbed-wire coil: stacked rings around the x axis
    for (let i = 0; i < 21; i++) {
      const x = -1.0 + i * 0.1;
      gb.torus(0.3, 0.018, x, 0.62, 0, i % 2 ? 0x2c2c2a : 0x5d5d58, { ry: Math.PI / 2 });
    }
    // barbs
    for (let i = 0; i < 12; i++) {
      const x = -0.95 + i * 0.17;
      gb.box(0.02, 0.14, 0.02, x, 0.93, 0, 0x2c2c2a, { rz: 0.5 });
      gb.box(0.02, 0.02, 0.14, x + 0.05, 0.62, 0.3, 0x2c2c2a, { rx: 0.4 });
    }
    return gb.build();
  });
  const g = new THREE.Group();
  g.add(meshOf(geo, vcol()));
  return g;
}

function buildOverhead() {
  const geo = once('overheadGeo', () => {
    const gb = new GeoBuilder();
    const wood = 0x5e432b;
    for (const sx of [-1, 1]) {
      gb.bx(sx * 1.3 - 0.12, sx * 1.3 + 0.12, 0, 2.8, -0.15, 0.15, wood);
      gb.bx(sx * 1.3 - 0.24, sx * 1.3 + 0.24, 0, 0.12, -0.3, 0.3, 0x3d2f22);
      gb.box(0.08, 0.9, 0.08, sx * 1.1, 2.35, 0, wood, { rz: sx * 0.7 }); // brace
    }
    gb.bx(-1.45, 1.45, 2.5, 2.8, -0.16, 0.16, 0x54391f);
    // hanging plank panel with faded hazard stripes (y 1.2 – 2.45)
    for (let i = 0; i < 10; i++) {
      const x0 = -1.2 + i * 0.24;
      gb.bx(x0, x0 + 0.24, 1.2, 2.45, -0.1, 0.1, i % 2 ? 0x2d2a26 : 0xb8a05e);
    }
    gb.bx(-1.22, 1.22, 1.15, 1.25, -0.13, 0.13, 0x3d2f22);
    gb.bx(-1.22, 1.22, 2.4, 2.5, -0.13, 0.13, 0x3d2f22);
    // ropes
    for (const sx of [-0.9, 0.9]) gb.bx(sx - 0.02, sx + 0.02, 2.45, 2.5, -0.02, 0.02, 0x9a8a68);
    // barbed wire strand along the lower edge
    for (let i = 0; i < 18; i++) gb.torus(0.07, 0.014, -1.15 + i * 0.135, 1.1, 0, 0x2c2c2a, { ry: Math.PI / 2 });
    return gb.build();
  });
  const g = new THREE.Group();
  g.add(meshOf(geo, vcol()));
  return g;
}

function buildHandcart() {
  const geo = once('handcartGeo', () => {
    const gb = new GeoBuilder();
    const wood = 0x6b4d31;
    const dark = 0x4a3724;
    gb.bx(-0.75, 0.75, 0.45, 0.58, -1.0, 1.0, wood); // deck
    for (const sx of [-1, 1]) gb.bx(sx * 0.75 - 0.05 + (sx > 0 ? 0 : 0.0), sx * 0.75 + 0.05, 0.58, 1.0, -1.0, 1.0, dark);
    gb.bx(-0.75, 0.75, 0.58, 1.0, -1.05, -0.95, dark);
    gb.bx(-0.75, 0.75, 0.58, 1.0, 0.95, 1.05, dark);
    // big spoked wheels
    for (const sx of [-1, 1]) {
      gb.cyl(0.5, 0.5, 0.09, sx * 0.86, 0.5, 0.1, 0x30261c, 14, { rz: Math.PI / 2 });
      gb.cyl(0.4, 0.4, 0.1, sx * 0.86, 0.5, 0.1, 0x6b4d31, 14, { rz: Math.PI / 2 });
      gb.cyl(0.1, 0.1, 0.14, sx * 0.86, 0.5, 0.1, 0x2a2018, 8, { rz: Math.PI / 2 });
    }
    // shafts
    gb.bx(-0.55, -0.45, 0.5, 0.58, 1.0, 2.35, dark);
    gb.bx(0.45, 0.55, 0.5, 0.58, 1.0, 2.35, dark);
    gb.bx(-0.55, 0.55, 0.5, 0.58, 2.3, 2.38, dark);
    // sacks
    const sacks = [[-0.35, 0.8, -0.4], [0.3, 0.8, -0.45], [-0.3, 0.8, 0.35], [0.35, 0.8, 0.4], [0.0, 1.12, 0.0]];
    sacks.forEach(([x, y, z], i) => gb.sph(0.34, x, y, z, i % 2 ? 0xb3a07c : 0xa08c68, { sx: 1, sy: 0.78, sz: 1.05 }, 8, 6));
    return gb.build();
  });
  const g = new THREE.Group();
  g.add(meshOf(geo, vcol()));
  return g;
}

function buildLogs() {
  const geo = once('logsGeo', () => {
    const gb = new GeoBuilder();
    const r = 0.26;
    gb.cyl(r, r, 1.9, 0, r, -0.28, 0x5b4331, 9, { rz: Math.PI / 2 });
    gb.cyl(r, r, 1.9, 0, r, 0.28, 0x654a35, 9, { rz: Math.PI / 2 });
    gb.cyl(r, r, 1.9, 0, r * 2 + 0.2, 0, 0x6a4f38, 9, { rz: Math.PI / 2 });
    // pale cut ends
    for (const sx of [-1, 1]) {
      gb.cyl(0.22, 0.22, 0.03, sx * 0.96, r, -0.28, 0xb59a70, 9, { rz: Math.PI / 2 });
      gb.cyl(0.22, 0.22, 0.03, sx * 0.96, r, 0.28, 0xb59a70, 9, { rz: Math.PI / 2 });
      gb.cyl(0.22, 0.22, 0.03, sx * 0.96, r * 2 + 0.2, 0, 0xb59a70, 9, { rz: Math.PI / 2 });
      gb.bx(sx * 0.75 - 0.04, sx * 0.75 + 0.04, 0, 0.5, -0.55, 0.55, 0x3d2f22); // chocks
    }
    return gb.build();
  });
  const g = new THREE.Group();
  g.add(meshOf(geo, vcol()));
  return g;
}

function buildHurdle() {
  const geo = once('hurdleGeo', () => {
    const gb = new GeoBuilder();
    const wood = 0x70513a;
    const pale = 0xb7a88a;
    for (const sx of [-1, 1]) {
      // A-frame legs
      gb.box(0.1, 0.95, 0.1, sx * 0.95, 0.42, -0.14, wood, { rx: 0.22 });
      gb.box(0.1, 0.95, 0.1, sx * 0.95, 0.42, 0.14, wood, { rx: -0.22 });
    }
    // two painted rails
    gb.bx(-1.12, 1.12, 0.62, 0.8, -0.05, 0.05, pale);
    gb.bx(-1.12, 1.12, 0.34, 0.5, -0.05, 0.05, 0x3a342e);
    for (let i = 0; i < 6; i++) gb.bx(-1.1 + i * 0.4, -0.95 + i * 0.4, 0.62, 0.8, -0.06, 0.06, 0x8a2a24); // faded red stripes
    return gb.build();
  });
  const g = new THREE.Group();
  g.add(meshOf(geo, vcol()));
  return g;
}

function buildBarrelStack() {
  const geo = once('barrelStackGeo', () => {
    const gb = new GeoBuilder();
    const cols = [0x7a3d2c, 0x34332d, 0x5b5d3f, 0x6b4a2e, 0x7a3d2c];
    let i = 0;
    const barrel = (x, y, z) => {
      const c = cols[i++ % cols.length];
      gb.cyl(0.38, 0.38, 1.0, x, y + 0.5, z, c, 14);
      gb.cyl(0.4, 0.4, 0.07, x, y + 0.22, z, 0x24231f, 14);
      gb.cyl(0.4, 0.4, 0.07, x, y + 0.78, z, 0x24231f, 14);
      gb.cyl(0.34, 0.34, 0.03, x, y + 1.01, z, 0x1d1c19, 14);
    };
    for (const dx of [-0.42, 0.42]) for (const dz of [-0.42, 0.42]) barrel(dx, 0, dz);
    barrel(0, 1.0, 0);
    barrel(0, 1.0, 0.0);
    return gb.build();
  });
  const g = new THREE.Group();
  g.add(meshOf(geo, vcol()));
  return g;
}

function buildWoodWall() {
  const geo = once('woodWallGeo', () => {
    const gb = new GeoBuilder();
    const cols = [0x6d5036, 0x5e4430, 0x76583b, 0x654a33];
    for (let i = 0; i < 12; i++) {
      const x0 = -1.12 + i * (2.24 / 12);
      gb.bx(x0, x0 + 2.24 / 12 - 0.01, 0, 2.3 + (i % 3) * 0.06, -0.1, 0.1, cols[i % 4]);
    }
    gb.bx(-1.15, 1.15, 0.45, 0.6, 0.1, 0.16, 0x3f2f21); // cross rails
    gb.bx(-1.15, 1.15, 1.7, 1.85, 0.1, 0.16, 0x3f2f21);
    for (const sx of [-1, 1]) gb.bx(sx * 1.1 - 0.09, sx * 1.1 + 0.09, 0, 2.55, -0.16, 0.16, 0x4e3a28); // posts
    // barbed wire on top
    for (let i = 0; i < 20; i++) gb.torus(0.09, 0.015, -1.1 + i * 0.116, 2.5, 0, 0x2c2c2a, { ry: Math.PI / 2 });
    return gb.build();
  });
  const g = new THREE.Group();
  g.add(meshOf(geo, vcol()));
  return g;
}

function buildSwingLog() {
  const geo = once('swingLogGeo', () => {
    const gb = new GeoBuilder();
    const wood = 0x5e432b;
    for (const sx of [-1, 1]) {
      gb.bx(sx * 1.4 - 0.12, sx * 1.4 + 0.12, 0, 2.95, -0.14, 0.14, wood);
      gb.box(0.09, 1.0, 0.09, sx * 1.15, 2.55, 0, wood, { rz: sx * 0.75 });
    }
    gb.bx(-1.5, 1.5, 2.72, 2.95, -0.16, 0.16, 0x54391f);
    // log hanging on ropes (bottom at y = 1.2)
    gb.cyl(0.34, 0.34, 2.1, 0, 1.55, 0, 0x6b4f35, 12, { rz: Math.PI / 2 });
    for (const sx of [-1, 1]) {
      gb.cyl(0.345, 0.345, 0.05, sx * 0.9, 1.55, 0, 0x3d2f22, 12, { rz: Math.PI / 2 });
      gb.cyl(0.3, 0.3, 0.03, sx * 1.06, 1.55, 0, 0xb59a70, 12, { rz: Math.PI / 2 });
      gb.bx(sx * 0.9 - 0.02, sx * 0.9 + 0.02, 1.85, 2.72, -0.02, 0.02, 0x9a8a68); // ropes
    }
    return gb.build();
  });
  const g = new THREE.Group();
  g.add(meshOf(geo, vcol()));
  return g;
}

function buildLocker() {
  const geo = once('lockerGeo', () => {
    const gb = new GeoBuilder();
    // tall weathered wooden tool shed / outhouse with a tin roof
    for (let i = 0; i < 9; i++) {
      const x0 = -0.75 + i * (1.5 / 9);
      const c = [0x6d5036, 0x5e4430, 0x76583b][i % 3];
      gb.bx(x0, x0 + 1.5 / 9 + 0.005, 0, 2.3, -0.5, 0.5, c);
    }
    gb.bx(-0.85, 0.85, 2.25, 2.4, -0.6, 0.6, 0x7a4a39); // tin roof
    gb.bx(-0.8, 0.8, 2.38, 2.44, -0.1, 0.1, 0x5e3a2e);
    gb.bx(-0.45, 0.45, 0.1, 2.0, 0.5, 0.55, 0x3c2c1e); // door
    gb.bx(-0.4, 0.4, 0.15, 1.95, 0.55, 0.58, 0x4d3a28);
    gb.bx(0.25, 0.32, 1.0, 1.15, 0.58, 0.62, 0xb2ab9d); // latch
    gb.bx(-0.2, 0.2, 1.75, 1.88, 0.58, 0.6, 0x15181a); // vent slit
    gb.bx(-0.8, 0.8, 0, 0.12, -0.55, 0.55, 0x4a3f33);
    return gb.build();
  });
  const g = new THREE.Group();
  g.add(meshOf(geo, vcol()));
  return g;
}

/* long wooden sheds (replace the old long blockers) ----------------------- */
const SHED_TINTS = [0xffffff, 0xe3d3bf, 0xcdb9a2, 0xf0e2cf];
const SHED_ROOF = [0xffffff, 0xdcc4b4, 0xc7b0a0, 0xe8d2c2];

export function buildShed(count, style) {
  const lens = { 1: 10.4, 2: 21.2, 3: 32 };
  const len = lens[count];
  const geo = once(`shedGeo${count}`, () => hutGeometry(2.1, 2.6, 1.0, len, 0.1, 0.12));
  const s = style % SHED_STYLE_COUNT;
  const mats = [plankMaterial(s % 2 ? 'door' : 'win', SHED_TINTS[s]), roofMaterial(SHED_ROOF[s])];
  const g = new THREE.Group();
  const m = meshOf(geo, mats);
  g.add(m);
  // stove pipes + base
  const extras = once(`shedExtra${count}`, () => {
    const gb = new GeoBuilder();
    gb.bx(-1.1, 1.1, 0, 0.22, -len / 2 - 0.05, len / 2 + 0.05, 0x4f493f);
    for (let z = -len / 2 + 2.5; z < len / 2 - 1; z += 7) {
      gb.cyl(0.11, 0.11, 0.9, 0.35, 3.3, z, 0x3c342d, 8);
      gb.cyl(0.15, 0.15, 0.08, 0.35, 3.78, z, 0x2a2622, 8);
    }
    return gb.build();
  });
  g.add(meshOf(extras, vcol()));
  return g;
}

/* moving hay/sack wagon -------------------------------------------------- */
function buildWagon() {
  const geo = once('wagonGeo', () => {
    const gb = new GeoBuilder();
    const wood = 0x6b4d31;
    const dark = 0x453320;
    gb.bx(-0.95, 0.95, 0.72, 0.86, -2.5, 2.5, wood); // bed
    for (const sx of [-1, 1]) {
      gb.bx(sx * 0.95 - 0.06, sx * 0.95 + 0.06, 0.86, 1.5, -2.5, 2.5, dark); // side boards
      gb.bx(sx * 0.96 - 0.07, sx * 0.96 + 0.07, 0.95, 1.05, -2.5, 2.5, wood);
      gb.bx(sx * 0.96 - 0.07, sx * 0.96 + 0.07, 1.25, 1.35, -2.5, 2.5, wood);
      for (const z of [-1.7, 1.7]) {
        gb.cyl(0.62, 0.62, 0.12, sx * 1.02, 0.62, z, 0x2f251a, 16, { rz: Math.PI / 2 });
        gb.cyl(0.5, 0.5, 0.13, sx * 1.02, 0.62, z, wood, 16, { rz: Math.PI / 2 });
        gb.cyl(0.12, 0.12, 0.2, sx * 1.02, 0.62, z, 0x2a2018, 8, { rz: Math.PI / 2 });
      }
    }
    gb.bx(-0.95, 0.95, 0.86, 1.5, -2.55, -2.45, dark);
    gb.bx(-0.95, 0.95, 0.86, 1.5, 2.45, 2.55, dark);
    // drawbar toward the player
    gb.bx(-0.08, 0.08, 0.6, 0.72, 2.5, 3.0, dark);
    // load of sacks
    const cols = [0xb3a07c, 0xa08c68, 0xbaa985];
    let n = 0;
    for (let layer = 0; layer < 3; layer++) {
      for (let zi = 0; zi < 6; zi++) {
        for (const x of [-0.55, 0, 0.55]) {
          if (layer === 2 && (zi === 0 || zi === 5)) continue;
          const z = -2.1 + zi * 0.84 + (layer % 2) * 0.15;
          gb.sph(0.34, x, 1.35 + layer * 0.4, z, cols[n++ % 3], { sx: 0.95, sy: 0.62, sz: 1.2 }, 8, 6);
        }
      }
    }
    return gb.build();
  });
  const g = new THREE.Group();
  g.add(meshOf(geo, vcol()));
  return g;
}

export function buildObstacleMesh(type, style = 0) {
  const g = buildRaw(type, style);
  attachObstacleBanner(g, type); // a hidden banner plane on the broad front faces (see Banners.js)
  // soft contact shadow under every obstacle (ambient-occlusion stand-in)
  const def = OBSTACLE_DEFS[type];
  const blob = new ContactShadow({ add() {} }, 1, 1, 0.38).mesh;
  // rooftop objects keep their soft shadow inside the roof edges
  blob.scale.set(Math.min(def.halfW * 2 + 0.9, def.onRoof ? 2.4 : 99), 1, def.halfD * 2 + (def.onRoof ? 0.5 : 0.9));
  blob.position.y = 0.045;
  g.add(blob);
  return g;
}

function buildRaw(type, style) {
  switch (type) {
    case 'crate': return buildCrate();
    case 'crateStack': return buildCrateStack();
    case 'drums': return buildDrums();
    case 'barbwire': return buildBarbwire();
    case 'overhead': return buildOverhead();
    case 'handcart': return buildHandcart();
    case 'logs': return buildLogs();
    case 'locker': return buildLocker();
    case 'hurdle': return buildHurdle();
    case 'barrelStack': return buildBarrelStack();
    case 'woodWall': return buildWoodWall();
    case 'swingLog': return buildSwingLog();
    case 'shed1': return buildShed(1, style);
    case 'shed2': return buildShed(2, style);
    case 'shed3': return buildShed(3, style);
    case 'wagon': return buildWagon();
    default: {
      const g = buildProp(type, style) || buildVehicle(type) || buildRoofPiece(type, style);
      if (!g) throw new Error(`Unknown obstacle type: ${type}`);
      return g;
    }
  }
}
