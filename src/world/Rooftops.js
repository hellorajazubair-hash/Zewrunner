import * as THREE from 'three';
import { GeoBuilder } from '../utils/GeoBuilder.js';
import { once, meshOf, vcol, PAL } from './propKit.js';

/**
 * Rooftop running: small flat-roofed houses of several lengths and two heights,
 * plus ramps that lead up from / down to the track.
 *
 * Walkable pieces carry `walk: true`. `roof` pieces have a flat deck at y1;
 * `ramp` pieces have a sloped deck described by `ramp` ('up' | 'down') and `H`.
 * Houses are exactly one lane wide plus a hair, so neighbouring lanes join up.
 */
export const ROOF_W = 1.3; // half width
export const ROOF_HEIGHTS = { a: 2.0, b: 2.8 };
export const ROOF_LENGTHS = [6, 10, 14, 20, 26, 32, 40, 48, 60, 72];
export const RAMP_SLOPE = 0.22; // rise / run: gentle enough to run up at full speed
export const STYLE_COUNT = 4;

export const ROOF_DEFS = {};

for (const [hk, H] of Object.entries(ROOF_HEIGHTS)) {
  for (const len of ROOF_LENGTHS) {
    const name = `roof${len}${hk}`;
    ROOF_DEFS[name] = { kind: 'roof', walk: true, halfW: ROOF_W, halfD: len / 2, y0: 0, y1: H, styled: true };
  }
  const rl = Math.round((H / RAMP_SLOPE) * 2) / 2; // run length, rounded to 0.5 m
  for (const dir of ['up', 'down']) {
    const name = dir === 'up' ? `rampUp${hk}` : `rampDown${hk}`;
    ROOF_DEFS[name] = { kind: 'ramp', walk: true, ramp: dir, H, halfW: ROOF_W, halfD: rl / 2, y0: 0, y1: H };
  }
}

export const rampLength = (hk) => ROOF_DEFS[`rampUp${hk}`].halfD * 2;

const WALL = [0xcdb89a, 0xb9a688, 0xa99a87, 0xd2c5a8];
const WALL_DARK = [0xa89472, 0x96846a, 0x88796a, 0xada184];
const DECK = [0x4a4945, 0x574d44, 0x3f4144, 0x5d5850];
const TRIM = [0xe6dcc6, 0xd9cdb4, 0xcfc6b4, 0xece5d2];

/** Extruded wedge (a ramp body): length L along -z, rises to H. Low end at local +z. */
function wedgeGeometry(L, H, w, dir) {
  const shape = new THREE.Shape();
  if (dir === 'up') {
    shape.moveTo(0, 0); shape.lineTo(L, 0); shape.lineTo(L, H);
  } else {
    shape.moveTo(0, 0); shape.lineTo(L, 0); shape.lineTo(0, H);
  }
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
  g.rotateY(Math.PI / 2); // length axis -> -z, depth -> +x
  g.translate(-w / 2, 0, L / 2);
  return g;
}

function buildHouse(len, hk, style) {
  const H = ROOF_HEIGHTS[hk];
  const geo = once(`roofGeo_${len}${hk}_${style}`, () => {
    const gb = new GeoBuilder();
    const w = ROOF_W;
    const wall = WALL[style], dark = WALL_DARK[style], trim = TRIM[style];
    const z0 = -len / 2, z1 = len / 2;
    gb.bx(-w, w, 0, H - 0.18, z0, z1, wall); // body
    gb.bx(-w - 0.06, w + 0.06, 0, 0.22, z0 - 0.04, z1 + 0.04, dark); // plinth
    gb.bx(-w - 0.08, w + 0.08, H - 0.2, H - 0.01, z0 - 0.06, z1 + 0.06, trim); // cornice
    gb.bx(-w + 0.02, w - 0.02, H - 0.2, H, z0, z1, DECK[style]); // flat tar deck, top at exactly H
    // deck seams and edge paint
    for (let z = z0 + 1.5; z < z1 - 0.7; z += 2.4) gb.bx(-w + 0.1, w - 0.1, H - 0.002, H + 0.012, z, z + 0.07, 0x32332f);
    gb.bx(-w + 0.02, -w + 0.2, H - 0.002, H + 0.015, z0, z1, 0xd9d4c6);
    gb.bx(w - 0.2, w - 0.02, H - 0.002, H + 0.015, z0, z1, 0xd9d4c6);
    gb.bx(-w + 0.02, w - 0.02, H - 0.002, H + 0.015, z1 - 0.2, z1 - 0.02, PAL.yellow); // edge line facing the runner
    // windows along both long walls, door + windows on the front (+z) facade
    const rows = H > 2.4 ? [0.55, 1.65] : [0.8];
    const wh = 0.62;
    for (const sx of [-1, 1]) {
      for (let z = z0 + 1.1; z < z1 - 0.6; z += 2.1) {
        for (const y of rows) {
          const xa = sx * w, xb = sx * (w + 0.1), xc = sx * (w + 0.12);
          gb.bx(Math.min(xa, xb), Math.max(xa, xb), y, y + wh, z, z + 0.85, trim); // frame
          gb.bx(Math.min(xa, xc), Math.max(xa, xc), y + 0.07, y + wh - 0.07, z + 0.07, z + 0.78, PAL.glass);
        }
      }
    }
    gb.bx(-0.45, 0.45, 0.22, 1.35, z1, z1 + 0.06, 0x5b4128); // door
    gb.bx(-0.52, 0.52, 1.35, 1.43, z1, z1 + 0.08, trim);
    gb.bx(0.25, 0.32, 0.7, 0.85, z1 + 0.06, z1 + 0.1, PAL.yellow);
    for (const sx of [-0.95, 0.95]) {
      gb.bx(sx - 0.28, sx + 0.28, 0.65, 1.3, z1, z1 + 0.05, trim);
      gb.bx(sx - 0.22, sx + 0.22, 0.71, 1.24, z1 + 0.05, z1 + 0.08, PAL.glass);
    }
    if (H > 2.4) for (const sx of [-0.95, 0.95]) {
      gb.bx(sx - 0.28, sx + 0.28, 1.55, 2.2, z1, z1 + 0.05, trim);
      gb.bx(sx - 0.22, sx + 0.22, 1.61, 2.14, z1 + 0.05, z1 + 0.08, PAL.glass);
    }
    gb.bx(-w, w, 0.0, 0.05, z1, z1 + 0.5, 0x8a877e); // doorstep slab under the facade
    return gb.build();
  });
  const g = new THREE.Group();
  g.add(meshOf(geo, vcol()));
  return g;
}

function buildRamp(dir, hk) {
  const H = ROOF_HEIGHTS[hk];
  const L = rampLength(hk);
  const geo = once(`rampGeo_${dir}${hk}`, () => {
    const gb = new GeoBuilder();
    gb.add(wedgeGeometry(L, H, ROOF_W * 2, dir), 0x77746b, 0, 0, 0);
    // construction-ramp surface: planks laid across the slope + edge rails
    const ang = Math.atan2(H, L);
    const n = Math.floor(L / 0.9);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n; // 0 at the low end
      const z = L / 2 - t * L;
      const y = (dir === 'up' ? t : 1 - t) * H;
      const slope = dir === 'up' ? ang : -ang;
      gb.box(ROOF_W * 2 - 0.1, 0.05, L / n - 0.07, 0, y + 0.01, z, i % 2 ? 0x6b4d31 : 0x5a4129, { rx: slope });
    }
    for (const sx of [-1, 1]) {
      const slope = dir === 'up' ? ang : -ang;
      gb.box(0.12, 0.1, Math.hypot(L, H), sx * (ROOF_W - 0.06), H / 2 + 0.05, 0, PAL.yellow, { rx: slope });
    }
    return gb.build();
  });
  const g = new THREE.Group();
  g.add(meshOf(geo, vcol()));
  return g;
}

export function buildRoofPiece(type, style = 0) {
  const def = ROOF_DEFS[type];
  if (!def) return null;
  if (def.kind === 'ramp') return buildRamp(def.ramp, type.slice(-1));
  return buildHouse(def.halfD * 2, type.slice(-1), style % STYLE_COUNT);
}
