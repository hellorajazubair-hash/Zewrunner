import { GeoBuilder } from '../utils/GeoBuilder.js';
import { single, PAL } from './propKit.js';

/**
 * Static obstacle props: barriers and roadblocks, construction equipment, artillery
 * and gun-shaped scenery, metal barricades, containers and rooftop objects.
 * Everything here is a non-functional environmental prop: nothing fires or moves.
 *
 * def.kind: 'low' (jump over), 'high' (slide under) or 'block' (change lane).
 * Hitbox = half extents in x / z around the mesh origin, y0..y1 above the base height.
 */
export const PROP_DEFS = {
  // ---- low: jump over (or change lane)
  jerseyBarrier: { kind: 'low', halfW: 1.15, halfD: 0.32, y0: 0, y1: 0.9 },
  roadblock: { kind: 'low', halfW: 1.2, halfD: 0.22, y0: 0, y1: 1.08 },
  hedgehog: { kind: 'low', halfW: 0.95, halfD: 0.95, y0: 0, y1: 1.45 },
  gunNest: { kind: 'low', halfW: 1.15, halfD: 0.6, y0: 0, y1: 1.45 },
  cableDrum: { kind: 'low', halfW: 0.75, halfD: 0.85, y0: 0, y1: 1.6 },
  coneRow: { kind: 'low', halfW: 1.15, halfD: 0.5, y0: 0, y1: 0.85 },
  pipeStack: { kind: 'low', halfW: 1.05, halfD: 0.75, y0: 0, y1: 1.2 },
  generator: { kind: 'low', halfW: 0.95, halfD: 0.7, y0: 0, y1: 1.5 },
  fieldGun: { kind: 'low', halfW: 0.98, halfD: 2.2, y0: 0, y1: 1.55 },
  // ---- high: slide under
  scaffold: { kind: 'high', halfW: 1.25, halfD: 0.4, y0: 1.2, y1: 2.55 },
  craneBeam: { kind: 'high', halfW: 1.25, halfD: 0.35, y0: 1.2, y1: 2.7 },
  pipeBridge: { kind: 'high', halfW: 1.25, halfD: 0.45, y0: 1.2, y1: 2.5 },
  // ---- block: change lane
  container: { kind: 'block', halfW: 1.12, halfD: 3.0, y0: 0, y1: 2.6, styled: true },
  containerStack: { kind: 'block', halfW: 1.12, halfD: 3.0, y0: 0, y1: 5.2, styled: true },
  excavator: { kind: 'block', halfW: 1.25, halfD: 2.8, y0: 0, y1: 3.4 },
  bulldozer: { kind: 'block', halfW: 1.2, halfD: 2.4, y0: 0, y1: 2.8 },
  howitzer: { kind: 'block', halfW: 1.15, halfD: 3.2, y0: 0, y1: 2.7 },
  flakGun: { kind: 'block', halfW: 1.15, halfD: 1.4, y0: 0, y1: 2.8 },
  metalBarricade: { kind: 'block', halfW: 1.22, halfD: 0.4, y0: 0, y1: 2.8 },
  fuelTank: { kind: 'block', halfW: 1.15, halfD: 2.3, y0: 0, y1: 2.7 },
  // ---- rooftop objects (spawned on top of a roof; see Rooftops.js)
  acUnit: { kind: 'low', onRoof: true, halfW: 0.62, halfD: 0.5, y0: 0, y1: 0.95 },
  roofVent: { kind: 'low', onRoof: true, halfW: 0.45, halfD: 0.45, y0: 0, y1: 1.05 },
  roofBarrier: { kind: 'low', onRoof: true, halfW: 1.2, halfD: 0.2, y0: 0, y1: 0.95 },
  chimney: { kind: 'low', onRoof: true, halfW: 0.5, halfD: 0.5, y0: 0, y1: 1.7 },
  laundryLine: { kind: 'high', onRoof: true, halfW: 1.25, halfD: 0.18, y0: 1.25, y1: 2.35 },
  waterTank: { kind: 'block', onRoof: true, halfW: 0.92, halfD: 0.92, y0: 0, y1: 2.8 },
};

export const CONTAINER_COLORS = [0xa8372a, 0x2f5a8a, 0x3f7a4a, 0xc9a02c];

/* ------------------------------------------------------------------ helpers */
const rot = (rx = 0, ry = 0, rz = 0) => ({ rx, ry, rz });

/** Corrugated steel panel: ribs along z, on the x faces of a container-like body. */
function ribs(gb, x, y0, y1, z0, z1, color, step = 0.26) {
  for (let z = z0 + step / 2; z < z1; z += step) gb.bx(x - 0.04, x + 0.04, y0, y1, z - 0.045, z + 0.045, color);
}

function sandbag(gb, x, y, z, color, sx = 1) {
  gb.sph(0.3, x, y, z, color, { sx: 1.25 * sx, sy: 0.5, sz: 0.85 }, 8, 6);
}

/* --------------------------------------------------------------------- low */
function buildJerseyBarrier() {
  return single('jerseyGeo', () => {
    const gb = new GeoBuilder();
    gb.bx(-1.15, 1.15, 0, 0.3, -0.32, 0.32, PAL.concrete);
    gb.bx(-1.15, 1.15, 0.3, 0.62, -0.22, 0.22, PAL.concreteDark);
    gb.bx(-1.15, 1.15, 0.62, 0.9, -0.14, 0.14, PAL.concrete);
    // red / white warning stripes on the face turned to the player
    for (let i = 0; i < 6; i++) gb.box(0.24, 0.3, 0.02, -0.95 + i * 0.38, 0.56, 0.235, i % 2 ? PAL.white : PAL.red, rot(0, 0, 0.55));
    gb.bx(-1.15, 1.15, 0.86, 0.9, -0.16, 0.16, PAL.yellow);
    return gb.build();
  });
}

function buildRoadblock() {
  return single('roadblockGeo', () => {
    const gb = new GeoBuilder();
    for (const sx of [-1, 1]) {
      gb.bx(sx * 1.05 - 0.1, sx * 1.05 + 0.1, 0, 1.15, -0.1, 0.1, PAL.steelDark);
      gb.bx(sx * 1.05 - 0.28, sx * 1.05 + 0.28, 0, 0.1, -0.2, 0.2, PAL.black);
      gb.sph(0.09, sx * 1.05, 1.2, 0, 0xff9a1f);
    }
    // striped boom
    for (let i = 0; i < 10; i++) gb.bx(-1.1 + i * 0.22, -0.88 + i * 0.22, 0.72, 1.04, -0.07, 0.07, i % 2 ? PAL.white : PAL.red);
    gb.bx(-1.15, 1.15, 0.7, 0.74, -0.09, 0.09, PAL.black);
    gb.bx(-1.15, 1.15, 1.02, 1.06, -0.09, 0.09, PAL.black);
    return gb.build();
  });
}

function buildHedgehog() {
  return single('hedgehogGeo', () => {
    const gb = new GeoBuilder();
    const beam = (o) => {
      gb.box(0.14, 2.1, 0.46, 0, 0.73, 0, PAL.steel, o);
      gb.box(0.4, 2.1, 0.12, 0, 0.73, 0, PAL.steelDark, o);
    };
    beam(rot(0, 0, 0.75));
    beam(rot(0, 0, -0.75));
    beam(rot(0.75, 0, 0));
    gb.cyl(0.12, 0.12, 0.3, 0, 0.73, 0, PAL.rust, 8);
    return gb.build();
  });
}

function buildGunNest() {
  return single('gunNestGeo', () => {
    const gb = new GeoBuilder();
    const cols = [0xb09a6b, 0xa18c60, 0xb8a374];
    let n = 0;
    for (let row = 0; row < 3; row++) {
      const cnt = row === 2 ? 3 : 5;
      for (let i = 0; i < cnt; i++) {
        const off = row % 2 ? 0.2 : 0;
        const x = (row === 2 ? -0.5 : -0.95) + i * (row === 2 ? 0.5 : 0.475) + off * (row === 2 ? 0 : 0.5);
        sandbag(gb, x, 0.17 + row * 0.27, row === 2 ? -0.05 : 0.18, cols[n++ % 3]);
        if (row < 2) sandbag(gb, x + 0.1, 0.17 + row * 0.27, -0.25, cols[n++ % 3]);
      }
    }
    // machine gun on a tripod pointing at the player (inert scenery)
    for (const a of [0, 2.1, 4.2]) gb.box(0.05, 0.62, 0.05, Math.cos(a) * 0.2, 1.0, Math.sin(a) * 0.2 - 0.05, PAL.steelDark, rot(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45));
    gb.box(0.28, 0.2, 0.55, 0, 1.38, -0.05, PAL.steelDark);
    gb.cyl(0.045, 0.045, 0.95, 0, 1.4, 0.55, PAL.black, 8, rot(Math.PI / 2, 0, 0));
    gb.cyl(0.08, 0.08, 0.2, 0, 1.4, 0.98, PAL.steelDark, 8, rot(Math.PI / 2, 0, 0));
    gb.box(0.16, 0.2, 0.18, 0.18, 1.42, -0.1, PAL.olive);
    return gb.build();
  });
}

function buildCableDrum() {
  return single('drumReelGeo', () => {
    const gb = new GeoBuilder();
    for (const sx of [-1, 1]) {
      gb.cyl(0.8, 0.8, 0.1, sx * 0.55, 0.8, 0, PAL.wood, 20, rot(0, 0, Math.PI / 2));
      gb.cyl(0.84, 0.84, 0.03, sx * 0.6, 0.8, 0, PAL.woodDark, 20, rot(0, 0, Math.PI / 2));
      gb.cyl(0.16, 0.16, 0.14, sx * 0.55, 0.8, 0, PAL.steelDark, 8, rot(0, 0, Math.PI / 2));
    }
    gb.cyl(0.42, 0.42, 1.0, 0, 0.8, 0, PAL.black, 18, rot(0, 0, Math.PI / 2));
    gb.cyl(0.46, 0.46, 0.72, 0, 0.8, 0, 0xd9691e, 18, rot(0, 0, Math.PI / 2)); // orange cable windings
    for (let i = 0; i < 7; i++) gb.torus(0.46, 0.02, -0.32 + i * 0.107, 0.8, 0, 0xb5541a, rot(0, Math.PI / 2, 0));
    return gb.build();
  });
}

function buildConeRow() {
  return single('coneRowGeo', () => {
    const gb = new GeoBuilder();
    const cone = (x, z) => {
      gb.bx(x - 0.22, x + 0.22, 0, 0.05, z - 0.22, z + 0.22, PAL.black);
      gb.cyl(0.07, 0.2, 0.72, x, 0.41, z, 0xf0731c, 12);
      gb.cyl(0.115, 0.125, 0.12, x, 0.44, z, PAL.white, 12);
      gb.cyl(0.085, 0.1, 0.1, x, 0.6, z, PAL.white, 12);
    };
    [-0.95, -0.48, 0, 0.48, 0.95].forEach((x, i) => cone(x, i % 2 ? 0.18 : -0.12));
    // warning board behind the cones
    gb.bx(-0.55, 0.55, 0.42, 0.82, -0.35, -0.3, PAL.yellow);
    for (let i = 0; i < 5; i++) gb.box(0.12, 0.5, 0.02, -0.4 + i * 0.2, 0.62, -0.285, PAL.black, rot(0, 0, 0.6));
    gb.bx(-0.45, -0.38, 0, 0.45, -0.34, -0.3, PAL.steelDark);
    gb.bx(0.38, 0.45, 0, 0.45, -0.34, -0.3, PAL.steelDark);
    return gb.build();
  });
}

function buildPipeStack() {
  return single('pipeStackGeo', () => {
    const gb = new GeoBuilder();
    const pipe = (y, z, c) => {
      gb.cyl(0.4, 0.4, 2.0, 0, y, z, c, 16, rot(0, 0, Math.PI / 2));
      gb.cyl(0.29, 0.29, 2.02, 0, y, z, PAL.black, 14, rot(0, 0, Math.PI / 2));
      gb.cyl(0.44, 0.44, 0.1, 0.95, y, z, c, 16, rot(0, 0, Math.PI / 2));
    };
    pipe(0.4, -0.36, PAL.concrete);
    pipe(0.4, 0.36, PAL.concreteDark);
    pipe(1.1, 0.0, 0xc2562a);
    gb.bx(-0.95, -0.85, 0, 0.45, -0.7, 0.7, PAL.woodDark);
    gb.bx(0.85, 0.95, 0, 0.45, -0.7, 0.7, PAL.woodDark);
    return gb.build();
  });
}

function buildGenerator() {
  return single('generatorGeo', () => {
    const gb = new GeoBuilder();
    gb.bx(-0.9, 0.9, 0.12, 1.15, -0.65, 0.65, PAL.olive);
    gb.bx(-0.95, 0.95, 0, 0.14, -0.68, 0.68, PAL.black);
    gb.bx(-0.92, 0.92, 1.15, 1.22, -0.66, 0.66, PAL.oliveDark);
    for (let i = 0; i < 5; i++) gb.bx(-0.7 + i * 0.35, -0.55 + i * 0.35, 0.3, 0.95, 0.65, 0.69, PAL.steelDark);
    gb.cyl(0.1, 0.1, 0.55, 0.55, 1.5, -0.35, PAL.black, 8);
    gb.cyl(0.16, 0.16, 0.06, 0.55, 1.79, -0.35, PAL.steelDark, 8);
    gb.bx(-0.75, -0.25, 1.22, 1.5, -0.55, -0.1, PAL.red);
    gb.cyl(0.07, 0.07, 0.1, 0.1, 1.28, 0.25, PAL.yellow, 8);
    gb.bx(-0.9, 0.9, 0.12, 0.2, -0.7, -0.62, PAL.yellow);
    return gb.build();
  });
}

function buildFieldGun() {
  return single('fieldGunGeo', () => {
    const gb = new GeoBuilder();
    for (const sx of [-1, 1]) {
      gb.cyl(0.62, 0.62, 0.14, sx * 0.84, 0.62, 0.1, PAL.black, 18, rot(0, 0, Math.PI / 2));
      gb.cyl(0.5, 0.5, 0.16, sx * 0.84, 0.62, 0.1, PAL.oliveDark, 18, rot(0, 0, Math.PI / 2));
      gb.cyl(0.13, 0.13, 0.26, sx * 0.84, 0.62, 0.1, PAL.steelDark, 8, rot(0, 0, Math.PI / 2));
    }
    gb.cyl(0.07, 0.07, 1.8, 0, 0.62, 0.1, PAL.steelDark, 8, rot(0, 0, Math.PI / 2)); // axle
    gb.bx(-0.55, 0.55, 0.6, 1.5, 0.35, 0.42, PAL.olive); // gun shield
    gb.bx(-0.3, 0.3, 1.0, 1.1, 0.42, 0.5, PAL.oliveDark);
    gb.bx(-0.25, 0.25, 0.7, 1.0, -0.4, 0.4, PAL.oliveDark); // breech / cradle
    gb.cyl(0.11, 0.09, 2.7, 0, 0.98, 1.15, PAL.olive, 12, rot(Math.PI / 2 + 0.08, 0, 0)); // barrel
    gb.cyl(0.14, 0.14, 0.25, 0, 0.93, 2.14, PAL.steelDark, 10, rot(Math.PI / 2 + 0.08, 0, 0)); // muzzle brake
    // split trails behind
    for (const sx of [-1, 1]) {
      gb.box(0.09, 0.1, 2.2, sx * 0.55, 0.14, -1.05, PAL.steelDark, rot(0, sx * 0.25, 0));
      gb.cyl(0.14, 0.14, 0.04, sx * 0.84 + sx * 0.0, 0.06, -2.1, PAL.steelDark, 8);
    }
    return gb.build();
  });
}

/* -------------------------------------------------------------------- high */
function buildScaffold() {
  return single('scaffoldGeo', () => {
    const gb = new GeoBuilder();
    for (const sx of [-1, 1]) {
      for (const z of [-0.3, 0.3]) gb.cyl(0.05, 0.05, 2.7, sx * 1.2, 1.35, z, PAL.steelLight, 8);
      gb.box(0.05, 0.05, 0.7, sx * 1.2, 2.5, 0, PAL.steelLight);
      gb.box(0.05, 1.5, 0.05, sx * 1.2, 1.2, 0.3, PAL.steelDark, rot(0, 0, sx * 0.6));
      gb.bx(sx * 1.2 - 0.2, sx * 1.2 + 0.2, 0, 0.05, -0.38, 0.38, PAL.steelDark);
    }
    for (const y of [1.25, 2.0, 2.5]) for (const z of [-0.3, 0.3]) gb.cyl(0.045, 0.045, 2.45, 0, y, z, PAL.steelLight, 8, rot(0, 0, Math.PI / 2));
    for (let i = 0; i < 8; i++) gb.bx(-1.15 + i * 0.3, -0.9 + i * 0.3, 2.5, 2.54, -0.34, 0.34, PAL.wood); // deck planks
    // orange safety netting hanging from the top tube
    for (let i = 0; i < 12; i++) gb.bx(-1.1 + i * 0.2, -1.08 + i * 0.2, 1.3, 2.0, 0.28, 0.3, i % 2 ? PAL.orange : 0xe0822a);
    return gb.build();
  });
}

function buildCraneBeam() {
  return single('craneBeamGeo', () => {
    const gb = new GeoBuilder();
    // two vertical cables from an overhead rail down to a yellow I-beam (hook block on top)
    gb.bx(-1.25, 1.25, 2.6, 2.7, -0.15, 0.15, PAL.steelDark);
    for (const sx of [-0.75, 0.75]) {
      gb.cyl(0.02, 0.02, 1.0, sx, 2.1, 0, PAL.black, 6);
      gb.box(0.3, 0.1, 0.3, sx, 2.55, 0, PAL.steel);
    }
    gb.bx(-1.15, 1.15, 1.2, 1.28, -0.28, 0.28, PAL.yellow);
    gb.bx(-1.15, 1.15, 1.28, 1.52, -0.05, 0.05, PAL.yellow);
    gb.bx(-1.15, 1.15, 1.52, 1.6, -0.28, 0.28, PAL.yellow);
    for (let i = 0; i < 6; i++) gb.bx(-1.0 + i * 0.4, -0.88 + i * 0.4, 1.2, 1.28, 0.27, 0.285, i % 2 ? PAL.black : PAL.yellow);
    gb.sph(0.16, 0, 1.75, 0, PAL.steelDark, null, 8, 6);
    gb.cyl(0.018, 0.018, 0.85, 0, 2.18, 0, PAL.black, 6);
    return gb.build();
  });
}

function buildPipeBridge() {
  return single('pipeBridgeGeo', () => {
    const gb = new GeoBuilder();
    for (const sx of [-1, 1]) {
      gb.bx(sx * 1.2 - 0.09, sx * 1.2 + 0.09, 0, 2.2, -0.12, 0.12, PAL.steelDark);
      gb.bx(sx * 1.2 - 0.26, sx * 1.2 + 0.26, 0, 0.1, -0.3, 0.3, PAL.black);
    }
    const pipes = [[1.35, -0.22, PAL.red, 0.17], [1.38, 0.2, PAL.steelLight, 0.14], [1.85, 0, 0x8a8f4a, 0.2], [2.15, -0.2, PAL.yellow, 0.12]];
    for (const [y, z, c, r] of pipes) {
      gb.cyl(r, r, 2.6, 0, y, z, c, 12, rot(0, 0, Math.PI / 2));
      for (const x of [-0.8, 0.1, 0.9]) gb.cyl(r + 0.03, r + 0.03, 0.08, x, y, z, PAL.steelDark, 12, rot(0, 0, Math.PI / 2));
    }
    gb.bx(-1.3, 1.3, 1.15, 1.2, -0.4, 0.4, PAL.steelDark);
    // overhead cable tray: keeps the pipe bridge higher than the top of a jump
    gb.bx(-1.3, 1.3, 2.38, 2.5, -0.42, 0.42, PAL.steelDark);
    for (let x = -1.1; x <= 1.1; x += 0.55) gb.bx(x - 0.03, x + 0.03, 2.15, 2.38, -0.04, 0.04, PAL.steel);
    return gb.build();
  });
}

/* ------------------------------------------------------------------- block */
function buildContainer(style = 0) {
  const col = CONTAINER_COLORS[style % CONTAINER_COLORS.length];
  return single(`containerGeo${style}`, () => {
    const gb = new GeoBuilder();
    gb.bx(-1.1, 1.1, 0.12, 2.5, -3.0, 3.0, col);
    ribs(gb, -1.1, 0.2, 2.42, -2.9, 2.9, col);
    ribs(gb, 1.1, 0.2, 2.42, -2.9, 2.9, col);
    // frame, floor beams, corner castings
    gb.bx(-1.12, 1.12, 0, 0.14, -3.02, 3.02, PAL.steelDark);
    gb.bx(-1.12, 1.12, 2.46, 2.6, -3.02, 3.02, PAL.steelDark);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) gb.bx(sx * 1.1 - 0.1, sx * 1.1 + 0.1, 0, 2.6, sz * 3.0 - 0.1, sz * 3.0 + 0.1, PAL.steelDark);
    // doors with locking bars facing the player
    gb.bx(-1.0, 0.0, 0.2, 2.4, 3.0, 3.05, col);
    gb.bx(0.0, 1.0, 0.2, 2.4, 3.0, 3.05, col);
    for (const x of [-0.7, -0.3, 0.3, 0.7]) gb.bx(x - 0.03, x + 0.03, 0.25, 2.35, 3.05, 3.1, PAL.steelLight);
    gb.bx(-1.0, 1.0, 1.25, 1.3, 3.05, 3.12, PAL.steelDark);
    // faded paint patch
    gb.bx(-1.11, -1.09, 1.0, 1.7, -1.8, 0.4, 0xe8e2d0);
    return gb.build();
  });
}

function buildContainerStack(style = 0) {
  const g = buildContainer(style);
  const top = buildContainer((style + 1) % CONTAINER_COLORS.length);
  top.position.set(0.04, 2.6, 0);
  top.rotation.y = 0.02;
  g.add(top);
  return g;
}

function buildExcavator() {
  return single('excavatorGeo', () => {
    const gb = new GeoBuilder();
    const Y = 0xdea61a;
    const Yd = 0xb88510;
    // tracks
    for (const sx of [-1, 1]) {
      gb.bx(sx * 0.95 - 0.28, sx * 0.95 + 0.28, 0.1, 0.78, -2.0, 2.0, PAL.steelDark);
      for (const z of [-2.0, 2.0]) gb.cyl(0.34, 0.34, 0.56, sx * 0.95, 0.44, z, PAL.steelDark, 14, rot(0, 0, Math.PI / 2));
      for (let z = -1.8; z <= 1.8; z += 0.3) gb.bx(sx * 0.95 - 0.3, sx * 0.95 + 0.3, 0.02, 0.1, z - 0.07, z + 0.07, PAL.black);
      for (const z of [-1.2, -0.4, 0.4, 1.2]) gb.cyl(0.24, 0.24, 0.6, sx * 0.95, 0.3, z, PAL.black, 10, rot(0, 0, Math.PI / 2));
    }
    gb.bx(-0.75, 0.75, 0.75, 1.0, -1.6, 1.6, Yd); // undercarriage
    // house with counterweight and cab
    gb.bx(-1.1, 1.1, 1.0, 1.55, -1.8, 1.0, Y);
    gb.bx(-1.1, 1.1, 1.0, 1.85, -2.35, -1.7, Yd);
    gb.bx(-0.55, 0.65, 1.55, 2.65, 0.1, 1.05, Y);
    gb.bx(-0.5, 0.6, 1.75, 2.5, 0.95, 1.08, PAL.glass);
    gb.bx(-0.6, 0.7, 2.6, 2.72, 0.05, 1.1, Yd);
    // boom, stick and bucket raised towards the player
    gb.box(0.28, 0.28, 3.1, -0.6, 2.05, 1.75, Y, rot(0.55, 0, 0));
    gb.box(0.2, 0.2, 2.3, -0.6, 3.15, 3.25, Y, rot(-0.35, 0, 0));
    gb.cyl(0.07, 0.07, 1.4, -0.82, 1.6, 1.0, PAL.steel, 8, rot(0.55, 0, 0));
    gb.bx(-1.0, -0.2, 2.1, 2.9, 3.4, 3.9, PAL.steelDark);
    for (const x of [-0.95, -0.75, -0.55, -0.35]) gb.cone(0.05, 0.24, x, 2.05, 3.95, PAL.steel, 4, rot(Math.PI / 2, 0, 0));
    return gb.build();
  });
}

function buildBulldozer() {
  return single('bulldozerGeo', () => {
    const gb = new GeoBuilder();
    const Y = 0xdea61a;
    for (const sx of [-1, 1]) {
      gb.bx(sx * 0.9 - 0.26, sx * 0.9 + 0.26, 0.08, 0.8, -1.7, 1.7, PAL.steelDark);
      for (const z of [-1.6, 1.6]) gb.cyl(0.38, 0.38, 0.52, sx * 0.9, 0.46, z, PAL.steelDark, 14, rot(0, 0, Math.PI / 2));
      for (let z = -1.5; z <= 1.5; z += 0.3) gb.bx(sx * 0.9 - 0.28, sx * 0.9 + 0.28, 0.0, 0.08, z - 0.07, z + 0.07, PAL.black);
      gb.bx(sx * 0.9 - 0.08, sx * 0.9 + 0.08, 0.5, 1.3, 1.5, 2.2, Y); // blade arms
    }
    gb.bx(-0.7, 0.7, 0.8, 1.55, -1.5, 1.3, Y);
    gb.bx(-0.6, 0.6, 1.55, 2.5, -1.4, -0.2, Y);
    gb.bx(-0.52, 0.52, 1.7, 2.35, -0.22, -0.18, PAL.glass);
    gb.bx(-0.65, 0.65, 2.45, 2.58, -1.5, -0.1, PAL.steelDark);
    gb.cyl(0.09, 0.09, 0.9, 0.45, 2.15, 0.5, PAL.black, 8);
    // big front blade facing the player
    gb.bx(-1.2, 1.2, 0.35, 1.65, 2.15, 2.35, PAL.steel);
    gb.bx(-1.22, 1.22, 1.6, 1.72, 2.1, 2.4, PAL.steelDark);
    gb.bx(-1.22, 1.22, 0.3, 0.4, 2.1, 2.4, PAL.steelDark);
    return gb.build();
  });
}

function buildHowitzer() {
  return single('howitzerGeo', () => {
    const gb = new GeoBuilder();
    for (const sx of [-1, 1]) {
      gb.cyl(0.78, 0.78, 0.2, sx * 0.95, 0.78, 0.4, PAL.black, 20, rot(0, 0, Math.PI / 2));
      gb.cyl(0.55, 0.55, 0.22, sx * 0.95, 0.78, 0.4, PAL.oliveDark, 18, rot(0, 0, Math.PI / 2));
      gb.cyl(0.16, 0.16, 0.34, sx * 0.95, 0.78, 0.4, PAL.steelDark, 8, rot(0, 0, Math.PI / 2));
      // spreading trail legs
      gb.box(0.18, 0.16, 3.0, sx * 0.55, 0.3, -1.6, PAL.steelDark, rot(0, sx * 0.3, 0));
      gb.cyl(0.22, 0.22, 0.08, sx * 0.97, 0.08, -3.0, PAL.steelDark, 8);
    }
    gb.cyl(0.1, 0.1, 1.9, 0, 0.78, 0.4, PAL.steelDark, 8, rot(0, 0, Math.PI / 2));
    gb.bx(-0.9, 0.9, 0.8, 1.9, 0.05, 0.18, PAL.olive); // gun shield
    gb.bx(-0.55, 0.55, 1.9, 2.1, 0.0, 0.2, PAL.oliveDark);
    gb.bx(-0.4, 0.4, 0.9, 1.7, -0.8, 0.0, PAL.oliveDark); // cradle
    gb.cyl(0.19, 0.15, 4.4, 0, 1.75, 1.6, PAL.olive, 14, rot(Math.PI / 2 + 0.45, 0, 0)); // long barrel raised
    gb.cyl(0.24, 0.24, 0.55, 0, 2.2, 3.35, PAL.steelDark, 12, rot(Math.PI / 2 + 0.45, 0, 0)); // muzzle brake
    gb.cyl(0.1, 0.1, 1.2, 0.3, 1.2, 0.5, PAL.steel, 8, rot(0.3, 0, 0)); // recoil cylinder
    return gb.build();
  });
}

function buildFlakGun() {
  return single('flakGeo', () => {
    const gb = new GeoBuilder();
    gb.cyl(1.0, 1.1, 0.3, 0, 0.3, 0, PAL.steelDark, 16);
    for (let a = 0; a < 4; a++) gb.box(0.18, 0.14, 1.4, Math.sin(a * 1.57) * 0.6, 0.12, Math.cos(a * 1.57) * 0.6, PAL.steelDark, rot(0, a * 1.57, 0));
    gb.cyl(0.55, 0.62, 0.7, 0, 0.8, 0, PAL.oliveDark, 14);
    gb.bx(-0.7, 0.7, 1.12, 1.25, -0.5, 0.7, PAL.olive);
    gb.bx(-0.65, -0.55, 1.25, 1.75, -0.2, 0.55, PAL.olive);
    gb.bx(0.55, 0.65, 1.25, 1.75, -0.2, 0.55, PAL.olive);
    gb.bx(-0.3, 0.3, 1.2, 1.55, -0.65, -0.3, PAL.steelDark); // seat
    for (const sx of [-0.3, 0.3]) {
      gb.cyl(0.075, 0.07, 2.0, sx, 2.0, 0.7, PAL.black, 10, rot(Math.PI / 2 + 0.9, 0, 0)); // twin barrels pointing up
      gb.cyl(0.11, 0.11, 0.2, sx, 2.6, 1.15, PAL.steelDark, 10, rot(Math.PI / 2 + 0.9, 0, 0));
    }
    gb.bx(-0.45, 0.45, 1.35, 1.75, 0.45, 0.62, PAL.oliveDark);
    return gb.build();
  });
}

function buildMetalBarricade() {
  return single('metalBarricadeGeo', () => {
    const gb = new GeoBuilder();
    const frame = PAL.steelDark;
    for (const sx of [-1, 1]) {
      gb.bx(sx * 1.15 - 0.1, sx * 1.15 + 0.1, 0, 2.7, -0.22, 0.22, frame);
      gb.bx(sx * 1.15 - 0.3, sx * 1.15 + 0.3, 0, 0.14, -0.4, 0.4, PAL.black);
    }
    gb.bx(-1.2, 1.2, 0.2, 2.5, -0.06, 0.06, PAL.steel); // steel plate
    for (let x = -1.05; x < 1.1; x += 0.2) gb.bx(x - 0.015, x + 0.015, 0.2, 2.5, 0.06, 0.1, PAL.steelDark); // ribs
    gb.bx(-1.2, 1.2, 1.3, 1.36, -0.12, 0.12, frame);
    // hazard stripes on the lower band, braces and barbed top
    for (let i = 0; i < 9; i++) gb.box(0.18, 0.5, 0.02, -1.05 + i * 0.26, 0.5, 0.11, i % 2 ? PAL.black : PAL.yellow, rot(0, 0, 0.6));
    gb.box(0.08, 1.75, 0.08, -0.55, 1.35, -0.12, frame, rot(0, 0, 0.62));
    gb.box(0.08, 1.75, 0.08, 0.55, 1.35, -0.12, frame, rot(0, 0, -0.62));
    for (let i = 0; i < 16; i++) gb.torus(0.07, 0.012, -1.15 + i * 0.15, 2.65, 0, 0x2c2c2a, rot(0, Math.PI / 2, 0));
    return gb.build();
  });
}

function buildFuelTank() {
  return single('fuelTankGeo', () => {
    const gb = new GeoBuilder();
    gb.cyl(1.05, 1.05, 4.3, 0, 1.55, 0, PAL.steelLight, 22, rot(Math.PI / 2, 0, 0));
    for (const sz of [-1, 1]) gb.sph(1.05, 0, 1.55, sz * 2.15, PAL.steelLight, { sz: 0.35 }, 14, 10);
    for (const z of [-1.5, 0, 1.5]) gb.cyl(1.07, 1.07, 0.08, 0, 1.55, z, PAL.steelDark, 22, rot(Math.PI / 2, 0, 0));
    for (const z of [-1.4, 1.4]) {
      gb.bx(-0.85, 0.85, 0, 0.55, z - 0.12, z + 0.12, PAL.concreteDark);
    }
    gb.cyl(0.3, 0.3, 0.18, 0, 2.68, 0, PAL.steelDark, 12);
    gb.bx(-0.04, 0.04, 0.2, 2.5, 1.6, 1.68, PAL.steelDark); // ladder rails
    for (let y = 0.35; y < 2.4; y += 0.28) gb.bx(-0.3, 0.3, y, y + 0.04, 1.6, 1.7, PAL.steelDark);
    // red hazard diamond
    gb.bx(-0.45, 0.45, 1.2, 1.9, 1.06, 1.08, PAL.red);
    gb.bx(-0.3, 0.3, 1.35, 1.75, 1.08, 1.1, PAL.white);
    return gb.build();
  });
}

/* --------------------------------------------------------- rooftop objects */
function buildAcUnit() {
  return single('acUnitGeo', () => {
    const gb = new GeoBuilder();
    gb.bx(-0.6, 0.6, 0.12, 0.8, -0.48, 0.48, 0xb6b9ba);
    gb.bx(-0.64, 0.64, 0.8, 0.88, -0.5, 0.5, 0x8a8d8e);
    gb.cyl(0.36, 0.36, 0.05, 0, 0.92, 0, PAL.black, 18);
    for (let i = 0; i < 4; i++) gb.bx(-0.3, 0.3, 0.935, 0.95, -0.015 + (i - 1.5) * 0.14, 0.015 + (i - 1.5) * 0.14, PAL.steelDark);
    for (let y = 0.25; y < 0.75; y += 0.08) gb.bx(-0.55, 0.55, y, y + 0.03, 0.48, 0.5, 0x8a8d8e);
    gb.bx(-0.55, -0.45, 0, 0.12, -0.4, 0.4, PAL.steelDark);
    gb.bx(0.45, 0.55, 0, 0.12, -0.4, 0.4, PAL.steelDark);
    gb.cyl(0.06, 0.06, 0.7, 0.7, 0.55, 0.1, PAL.steelDark, 8, rot(Math.PI / 2, 0, 0.0));
    return gb.build();
  });
}

function buildRoofVent() {
  return single('roofVentGeo', () => {
    const gb = new GeoBuilder();
    gb.cyl(0.3, 0.34, 0.2, 0, 0.1, 0, PAL.steelDark, 14);
    gb.cyl(0.22, 0.24, 0.7, 0, 0.55, 0, PAL.steelLight, 14);
    gb.cone(0.42, 0.28, 0, 0.99, 0, 0x6b7075, 14);
    for (const a of [0, 2.09, 4.19]) gb.box(0.04, 0.3, 0.04, Math.cos(a) * 0.17, 0.84, Math.sin(a) * 0.17, PAL.steelDark);
    gb.cyl(0.11, 0.11, 0.8, 0.35, 0.4, 0.15, 0xb6b9ba, 10);
    gb.cyl(0.14, 0.14, 0.06, 0.35, 0.82, 0.15, PAL.steelDark, 10);
    return gb.build();
  });
}

function buildRoofBarrier() {
  return single('roofBarrierGeo', () => {
    const gb = new GeoBuilder();
    for (const sx of [-1, 1]) gb.bx(sx * 1.1 - 0.07, sx * 1.1 + 0.07, 0, 0.95, -0.12, 0.12, PAL.steelDark);
    for (let i = 0; i < 4; i++) gb.bx(-1.2, 1.2, 0.18 + i * 0.2, 0.32 + i * 0.2, -0.07, 0.07, i % 2 ? PAL.wood : PAL.woodDark);
    gb.bx(-1.2, 1.2, 0.92, 0.97, -0.1, 0.1, PAL.yellow);
    for (let i = 0; i < 6; i++) gb.box(0.14, 0.12, 0.02, -0.9 + i * 0.36, 0.935, 0.105, PAL.black, rot(0, 0, 0.6));
    return gb.build();
  });
}

function buildChimney() {
  return single('chimneyGeo', () => {
    const gb = new GeoBuilder();
    const brick = [0x8a4a36, 0x7d4230, 0x93503a];
    for (let i = 0; i < 9; i++) gb.bx(-0.4, 0.4, i * 0.17, i * 0.17 + 0.16, -0.4, 0.4, brick[i % 3]);
    gb.bx(-0.48, 0.48, 1.53, 1.7, -0.48, 0.48, PAL.concreteDark);
    gb.bx(-0.3, 0.3, 1.7, 1.72, -0.3, 0.3, PAL.black);
    return gb.build();
  });
}

function buildLaundryLine() {
  return single('laundryGeo', () => {
    const gb = new GeoBuilder();
    for (const sx of [-1, 1]) {
      gb.bx(sx * 1.2 - 0.05, sx * 1.2 + 0.05, 0, 2.4, -0.05, 0.05, PAL.steel);
      gb.box(0.05, 0.6, 0.05, sx * 1.12, 2.1, 0, PAL.steel, rot(0, 0, sx * 0.7));
      gb.bx(sx * 1.2 - 0.18, sx * 1.2 + 0.18, 0, 0.06, -0.16, 0.16, PAL.steelDark);
    }
    gb.bx(-1.2, 1.2, 2.3, 2.33, -0.01, 0.01, PAL.black);
    const cloth = [0xd8d4c6, 0xb5564a, 0x5b7fa3, 0xd9b84a, 0xc4c0b0, 0x6f8f5a];
    cloth.forEach((c, i) => gb.bx(-1.05 + i * 0.37, -0.75 + i * 0.37, 1.3 + (i % 2) * 0.12, 2.3, -0.015, 0.015, c));
    return gb.build();
  });
}

function buildWaterTank() {
  return single('waterTankGeo', () => {
    const gb = new GeoBuilder();
    for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) gb.bx(x - 0.05, x + 0.05, 0, 1.2, z - 0.05, z + 0.05, PAL.steelDark);
    gb.bx(-0.7, 0.7, 1.15, 1.22, -0.7, 0.7, PAL.steelDark);
    gb.cyl(0.84, 0.84, 1.35, 0, 1.9, 0, PAL.wood, 20);
    for (const y of [1.45, 1.9, 2.35]) gb.cyl(0.87, 0.87, 0.06, 0, y, 0, PAL.black, 20);
    gb.cone(0.9, 0.35, 0, 2.75, 0, 0x4a4a46, 20);
    gb.cyl(0.04, 0.04, 0.5, 0.7, 1.5, 0, PAL.steel, 8, rot(0, 0, 0.9));
    gb.bx(0.55, 0.62, 0, 1.2, 0.1, 0.16, PAL.steelDark);
    return gb.build();
  });
}

export function buildProp(type, style = 0) {
  switch (type) {
    case 'jerseyBarrier': return buildJerseyBarrier();
    case 'roadblock': return buildRoadblock();
    case 'hedgehog': return buildHedgehog();
    case 'gunNest': return buildGunNest();
    case 'cableDrum': return buildCableDrum();
    case 'coneRow': return buildConeRow();
    case 'pipeStack': return buildPipeStack();
    case 'generator': return buildGenerator();
    case 'fieldGun': return buildFieldGun();
    case 'scaffold': return buildScaffold();
    case 'craneBeam': return buildCraneBeam();
    case 'pipeBridge': return buildPipeBridge();
    case 'container': return buildContainer(style);
    case 'containerStack': return buildContainerStack(style);
    case 'excavator': return buildExcavator();
    case 'bulldozer': return buildBulldozer();
    case 'howitzer': return buildHowitzer();
    case 'flakGun': return buildFlakGun();
    case 'metalBarricade': return buildMetalBarricade();
    case 'fuelTank': return buildFuelTank();
    case 'acUnit': return buildAcUnit();
    case 'roofVent': return buildRoofVent();
    case 'roofBarrier': return buildRoofBarrier();
    case 'chimney': return buildChimney();
    case 'laundryLine': return buildLaundryLine();
    case 'waterTank': return buildWaterTank();
    default: return null;
  }
}
