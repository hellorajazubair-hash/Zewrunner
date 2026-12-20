import * as THREE from 'three';
import { GeoBuilder } from '../utils/GeoBuilder.js';
import { once, meshOf, vcol, paintMat, PAL } from './propKit.js';

/**
 * Moving military / heavy vehicles. They drive toward the player on their own
 * (vz = extra speed on top of the world scroll), like trains in a runner, and are
 * obstacles only: they cannot be ridden. The FRONT of every model faces +z.
 * Wheels are separate meshes (userData.wheels) so they can be spun while driving.
 */
export const VEHICLE_DEFS = {
  tank: { kind: 'block', halfW: 1.22, halfD: 3.3, y0: 0, y1: 2.5, vz: 7, vehicle: true },
  apc: { kind: 'block', halfW: 1.14, halfD: 3.0, y0: 0, y1: 2.5, vz: 9, vehicle: true },
  militaryTruck: { kind: 'block', halfW: 1.1, halfD: 3.8, y0: 0, y1: 3.0, vz: 10, vehicle: true },
  cargoTruck: { kind: 'block', halfW: 1.1, halfD: 4.6, y0: 0, y1: 3.4, vz: 12, vehicle: true },
  tanker: { kind: 'block', halfW: 1.1, halfD: 4.2, y0: 0, y1: 3.0, vz: 10, vehicle: true },
};

const rotx = { rx: Math.PI / 2 };
const rotz = { rz: Math.PI / 2 };

/** One rolling wheel, axle along x, with bolts so the spin is visible. */
function wheel(r, w, rubber = 0x1b1c1d, hubColor = PAL.steel) {
  const geo = once(`wheel_${r}_${w}`, () => {
    const gb = new GeoBuilder();
    gb.cyl(r, r, w, 0, 0, 0, rubber, 18, rotz);
    gb.cyl(r * 0.62, r * 0.62, w + 0.03, 0, 0, 0, hubColor, 14, rotz);
    gb.cyl(r * 0.2, r * 0.2, w + 0.06, 0, 0, 0, PAL.steelDark, 8, rotz);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      gb.cyl(r * 0.07, r * 0.07, w + 0.08, 0, Math.sin(a) * r * 0.4, Math.cos(a) * r * 0.4, PAL.black, 6, rotz);
    }
    gb.bx(-w / 2, w / 2, r * 0.85, r * 1.0 + 0.001, -0.05, 0.05, 0x3a3b3c); // tread mark
    return gb.build();
  });
  const m = meshOf(geo, vcol());
  m.userData.r = r;
  return m;
}

function addWheels(g, list) {
  g.userData.wheels = [];
  for (const [x, y, z, r, w, hub] of list) {
    const m = wheel(r, w, undefined, hub);
    m.position.set(x, y, z);
    g.add(m);
    g.userData.wheels.push(m);
  }
}

function body(key, build) {
  const geo = once(key, build);
  return meshOf(geo, paintMat());
}

const lamp = (gb, x, y, z, c = 0xfff1b8) => gb.bx(x - 0.14, x + 0.14, y - 0.09, y + 0.09, z, z + 0.05, c);

/* ------------------------------------------------------------------- tank */
function buildTank() {
  const g = new THREE.Group();
  g.add(body('tankGeo', () => {
    const gb = new GeoBuilder();
    const O = 0x5b5f3d, Od = 0x44472d, Ol = 0x6c704a;
    // tracks with skirts
    for (const sx of [-1, 1]) {
      gb.bx(sx * 1.0 - 0.22, sx * 1.0 + 0.22, 0.1, 1.0, -3.0, 2.85, PAL.black);
      gb.bx(sx * 1.0 - 0.24, sx * 1.0 + 0.24, 0.88, 1.12, -3.0, 2.85, Od);
      for (let z = -2.9; z < 2.8; z += 0.28) gb.bx(sx * 1.0 - 0.23, sx * 1.0 + 0.23, 0.04, 0.12, z, z + 0.1, 0x151515);
      for (const z of [-2.85, 2.7]) gb.cyl(0.46, 0.46, 0.44, sx * 1.0, 0.58, z, 0x151515, 14, rotz);
    }
    gb.bx(-0.8, 0.8, 0.5, 1.2, -2.8, 2.7, Od);
    // hull: glacis plate sloping toward the player
    gb.bx(-1.0, 1.0, 1.1, 1.55, -2.9, 1.5, O);
    gb.box(2.0, 0.14, 1.5, 0, 1.4, 2.1, Ol, { rx: -0.38 });
    gb.bx(-1.0, 1.0, 0.85, 1.25, 1.5, 2.8, O);
    gb.bx(-1.0, 1.0, 1.52, 1.6, -2.9, -1.6, Od); // engine deck
    for (let x = -0.8; x <= 0.8; x += 0.2) gb.bx(x - 0.03, x + 0.03, 1.6, 1.64, -2.8, -1.7, PAL.black);
    // turret
    gb.cyl(0.95, 1.05, 0.6, 0, 1.9, -0.2, O, 16);
    gb.box(1.4, 0.4, 1.7, 0, 1.85, 0.25, Ol, { ry: 0 });
    gb.cyl(0.55, 0.6, 0.18, 0, 2.28, -0.3, Od, 12);
    gb.cyl(0.18, 0.18, 0.3, -0.45, 2.42, -0.3, PAL.black, 8); // cupola
    gb.bx(-0.7, 0.7, 1.7, 2.05, 1.05, 1.18, Od); // gun mantlet
    // barrel + muzzle brake, straight at the player
    gb.cyl(0.12, 0.12, 2.6, 0, 2.0, 2.0, PAL.steelDark, 10, rotx);
    gb.cyl(0.18, 0.18, 0.3, 0, 2.0, 3.15, PAL.black, 10, rotx);
    gb.cyl(0.09, 0.09, 0.9, 0.55, 2.35, 0.6, PAL.steelDark, 8, rotx); // coax / MG
    // markings, hatch, headlights, stowage
    gb.bx(-0.3, 0.3, 1.0, 1.2, 2.82, 2.86, 0xd8d4c6);
    lamp(gb, -0.7, 1.05, 2.8);
    lamp(gb, 0.7, 1.05, 2.8);
    gb.bx(-0.85, -0.2, 1.62, 2.0, -1.0, -0.2, Od);
    gb.bx(0.2, 0.85, 1.62, 1.95, -2.3, -1.7, PAL.rust);
    return gb.build();
  }));
  const ws = [];
  for (const sx of [-1, 1]) for (const z of [-2.2, -1.45, -0.7, 0.05, 0.8, 1.55, 2.3]) ws.push([sx * 1.25, 0.46, z, 0.34, 0.1, PAL.steelDark]);
  addWheels(g, ws);
  return g;
}

/* -------------------------------------------------------------------- APC */
function buildApc() {
  const g = new THREE.Group();
  g.add(body('apcGeo', () => {
    const gb = new GeoBuilder();
    const D = 0x6a6c52, Dd = 0x4d4f3a;
    gb.bx(-1.05, 1.05, 0.55, 1.55, -2.9, 2.0, D);
    gb.box(2.1, 0.14, 1.3, 0, 1.2, 2.5, D, { rx: -0.55 }); // sloped nose
    gb.bx(-1.05, 1.05, 0.55, 1.2, 2.0, 2.95, Dd);
    gb.bx(-1.0, 1.0, 1.55, 2.15, -2.4, 0.3, D); // troop compartment
    gb.bx(-0.9, 0.9, 1.55, 1.95, 0.3, 1.5, Dd);
    gb.bx(-0.6, 0.6, 1.62, 1.88, 1.5, 1.56, PAL.glass); // driver vision slit
    for (const sx of [-1, 1]) {
      gb.bx(sx * 1.0 - 0.02, sx * 1.0 + 0.02, 1.7, 1.95, -2.0, -0.2, PAL.black); // firing ports
      gb.bx(sx * 1.05 - 0.02, sx * 1.05 + 0.02, 0.45, 0.65, -2.8, 2.9, Dd); // sponson skirt
    }
    // roof MG turret aimed at the player
    gb.cyl(0.4, 0.45, 0.35, 0, 2.3, -0.5, Dd, 12);
    gb.bx(-0.28, 0.28, 2.4, 2.65, -0.7, 0.0, D);
    gb.cyl(0.05, 0.05, 1.1, 0, 2.52, 0.55, PAL.black, 8, rotx);
    gb.bx(-0.7, 0.7, 2.15, 2.25, -2.3, -1.3, Dd);
    lamp(gb, -0.75, 0.95, 2.95);
    lamp(gb, 0.75, 0.95, 2.95);
    gb.bx(-0.3, 0.3, 0.85, 1.05, 2.93, 2.96, 0xd8d4c6);
    gb.cyl(0.07, 0.07, 1.5, 0.9, 2.25, -1.9, PAL.black, 6); // antenna
    return gb.build();
  }));
  const ws = [];
  for (const sx of [-1, 1]) for (const z of [-2.0, -0.7, 0.6, 1.9]) ws.push([sx * 1.1, 0.52, z, 0.52, 0.28, PAL.steel]);
  addWheels(g, ws);
  return g;
}

/* ----------------------------------------------------------- shared truck */
function cabGeo(gb, zFront, color, windowColor = PAL.glass) {
  // cab + hood, front at +zFront
  gb.bx(-1.0, 1.0, 0.95, 2.45, zFront - 1.9, zFront - 0.5, color);
  gb.bx(-0.95, 0.95, 0.95, 1.65, zFront - 0.5, zFront, color);
  gb.bx(-0.85, 0.85, 1.55, 2.3, zFront - 0.52, zFront - 0.48, windowColor);
  gb.bx(-0.75, 0.75, 1.0, 1.55, zFront, zFront + 0.03, PAL.black); // grille
  for (let x = -0.6; x <= 0.6; x += 0.2) gb.bx(x - 0.02, x + 0.02, 1.02, 1.5, zFront + 0.03, zFront + 0.05, PAL.steelLight);
  gb.bx(-1.0, 1.0, 0.55, 0.85, zFront - 0.1, zFront + 0.14, PAL.steelDark); // bumper
  lamp(gb, -0.7, 1.2, zFront + 0.03);
  lamp(gb, 0.7, 1.2, zFront + 0.03);
  for (const sx of [-1, 1]) gb.bx(sx * 1.0 - 0.02, sx * 1.0 + 0.1, 1.5, 2.15, zFront - 1.7, zFront - 0.7, windowColor); // door glass
  gb.bx(-1.04, -0.9, 1.7, 2.0, zFront - 0.6, zFront - 0.4, PAL.black); // mirrors
  gb.bx(0.9, 1.04, 1.7, 2.0, zFront - 0.6, zFront - 0.4, PAL.black);
}

function buildMilitaryTruck() {
  const g = new THREE.Group();
  g.add(body('milTruckGeo', () => {
    const gb = new GeoBuilder();
    const O = 0x5a5d3e, C = 0x6b7049;
    gb.bx(-0.9, 0.9, 0.55, 0.95, -3.7, 3.6, PAL.black); // chassis
    cabGeo(gb, 3.7, O);
    gb.bx(-1.05, 1.05, 0.95, 1.2, -3.7, 1.6, O); // bed floor
    for (const sx of [-1, 1]) gb.bx(sx * 1.04 - 0.03, sx * 1.04 + 0.03, 1.2, 1.7, -3.7, 1.6, 0x464a32); // side boards
    // canvas tilt
    gb.bx(-1.0, 1.0, 1.7, 2.9, -3.65, 1.5, C);
    gb.bx(-0.8, 0.8, 2.9, 3.0, -3.55, 1.4, C);
    for (let z = -3.4; z < 1.5; z += 0.85) gb.bx(-1.03, 1.03, 1.7, 2.92, z, z + 0.06, 0x555a3a); // canvas bows
    gb.bx(-0.95, 0.95, 1.2, 1.7, -3.72, -3.68, 0x464a32);
    gb.bx(-1.05, 1.05, 0.5, 0.95, 2.0, 2.9, PAL.black); // fenders
    gb.bx(-1.05, 1.05, 0.5, 0.95, -3.4, -1.0, PAL.black);
    gb.cyl(0.07, 0.07, 1.4, 1.1, 2.0, 2.3, PAL.black, 6); // exhaust stack
    return gb.build();
  }));
  addWheels(g, [
    [-1.0, 0.55, 2.55, 0.55, 0.34], [1.0, 0.55, 2.55, 0.55, 0.34],
    [-1.0, 0.55, -1.7, 0.55, 0.34], [1.0, 0.55, -1.7, 0.55, 0.34],
    [-1.0, 0.55, -3.0, 0.55, 0.34], [1.0, 0.55, -3.0, 0.55, 0.34],
  ]);
  return g;
}

function buildCargoTruck(style = 0) {
  const g = new THREE.Group();
  g.add(body('cargoTruckGeo', () => {
    const gb = new GeoBuilder();
    const cab = 0xb8302a;
    gb.bx(-0.9, 0.9, 0.55, 0.95, -4.5, 4.5, PAL.black);
    cabGeo(gb, 4.6, cab);
    gb.bx(-0.7, 0.7, 2.45, 2.7, 3.0, 4.0, cab); // roof deflector
    gb.bx(-1.05, 1.05, 0.95, 1.2, -4.55, 2.5, PAL.steelDark);
    // box container trailer
    gb.bx(-1.1, 1.1, 1.2, 3.3, -4.55, 2.4, 0xd8d4c6);
    for (let z = -4.4; z < 2.3; z += 0.34) {
      gb.bx(-1.12, -1.08, 1.3, 3.2, z, z + 0.08, 0xc2beb0);
      gb.bx(1.08, 1.12, 1.3, 3.2, z, z + 0.08, 0xc2beb0);
    }
    gb.bx(-1.12, 1.12, 3.28, 3.4, -4.6, 2.45, PAL.steelDark);
    gb.bx(-1.12, 1.12, 1.15, 1.25, -4.6, 2.45, PAL.steelDark);
    gb.bx(-1.1, -1.08, 1.8, 2.7, -3.5, -0.5, 0xb8302a); // livery band
    gb.bx(1.08, 1.1, 1.8, 2.7, -3.5, -0.5, 0xb8302a);
    gb.bx(-1.05, 1.05, 0.5, 0.95, 3.5, 4.2, PAL.black);
    return gb.build();
  }));
  const w = [];
  for (const z of [3.7]) for (const sx of [-1, 1]) w.push([sx * 1.0, 0.55, z, 0.55, 0.36]);
  for (const z of [-1.6, -2.9, -4.0]) for (const sx of [-1, 1]) w.push([sx * 1.0, 0.55, z, 0.55, 0.36]);
  addWheels(g, w);
  return g;
}

function buildTanker() {
  const g = new THREE.Group();
  g.add(body('tankerGeo', () => {
    const gb = new GeoBuilder();
    const cab = 0x35568a;
    gb.bx(-0.9, 0.9, 0.55, 0.95, -4.1, 4.1, PAL.black);
    cabGeo(gb, 4.2, cab);
    gb.bx(-1.05, 1.05, 0.95, 1.25, -4.1, 2.1, PAL.steelDark);
    // cylindrical tank along z, domed ends
    gb.cyl(1.05, 1.05, 6.0, 0, 2.2, -0.9, 0xbfc3c4, 20, rotx);
    gb.cyl(1.07, 1.07, 0.1, 0, 2.2, -3.2, PAL.steelDark, 20, rotx);
    gb.cyl(1.07, 1.07, 0.1, 0, 2.2, -1.7, PAL.steelDark, 20, rotx);
    gb.cyl(1.07, 1.07, 0.1, 0, 2.2, 0.0, PAL.steelDark, 20, rotx);
    gb.cyl(1.07, 1.07, 0.1, 0, 2.2, 1.5, PAL.steelDark, 20, rotx);
    gb.sph(1.05, 0, 2.2, 2.1, 0xbfc3c4, { sz: 0.3 }, 14, 10);
    gb.sph(1.05, 0, 2.2, -3.9, 0xbfc3c4, { sz: 0.3 }, 14, 10);
    gb.cyl(0.28, 0.3, 0.2, 0, 3.3, -0.9, PAL.steelDark, 10); // dome hatch
    gb.cyl(0.05, 0.05, 6.0, 0, 3.1, -0.9, PAL.steel, 6, rotx); // walkway rail
    gb.bx(-1.1, -1.0, 1.4, 1.6, -3.0, 1.2, PAL.red); // stripe
    gb.bx(1.0, 1.1, 1.4, 1.6, -3.0, 1.2, PAL.red);
    gb.bx(-0.8, 0.8, 0.5, 1.2, -3.9, -1.6, PAL.steelDark); // rear axle fairing
    return gb.build();
  }));
  const w = [];
  for (const z of [3.3]) for (const sx of [-1, 1]) w.push([sx * 1.0, 0.55, z, 0.55, 0.36]);
  for (const z of [-1.6, -2.9, -3.8]) for (const sx of [-1, 1]) w.push([sx * 1.0, 0.55, z, 0.55, 0.36]);
  addWheels(g, w);
  return g;
}

export function buildVehicle(type) {
  switch (type) {
    case 'tank': return buildTank();
    case 'apc': return buildApc();
    case 'militaryTruck': return buildMilitaryTruck();
    case 'cargoTruck': return buildCargoTruck();
    case 'tanker': return buildTanker();
    default: return null;
  }
}
