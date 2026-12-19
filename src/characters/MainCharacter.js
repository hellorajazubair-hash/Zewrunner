import * as THREE from 'three';
import { Q } from '../game/Quality.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { GeoBuilder } from '../utils/GeoBuilder.js';
import { vertexColorMaterial } from '../utils/helpers.js';
import { mat } from './Humanoid.js';

/**
 * The hero, modelled after the four reference images in
 * public/Characters/Main Character (front / back / left / right):
 * a young boy in a wide-brimmed black hat with a band, long black coat with
 * lapels and a centre-back seam, white collared shirt with buttons, black belt
 * with silver buckle, cuffed black trousers, chunky black lace-up boots,
 * dark-brown hair with curled sidelocks, thick brows and big brown eyes.
 *
 * Proportions are taken from the references (hat top = 1.9 m, hips = 0.93 m,
 * coat hem = 0.45 m, boots ~0.36 m long). Same rig interface as Humanoid.js
 * plus two coat panels that swing with the legs.
 */
const COL = {
  skin: 0xf3c29b,
  blush: 0xf3a88f,
  hair: 0x3b2417,
  brow: 0x2a1710,
  coat: 0x3a393c,
  coatLight: 0x4a494d,
  hat: 0x353438,
  hatBand: 0x48474c,
  pants: 0x3a393c,
  cuff: 0x474649,
  boot: 0x272629,
  sole: 0x111112,
  shirt: 0xfafafd,
  belt: 0x131217,
  silver: 0xc9ced8,
};

function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

const sphereCache = new Map();
function sphere(r, ws = 20, hs = 14) {
  const k = `${r}_${ws}`;
  if (!sphereCache.has(k)) sphereCache.set(k, new THREE.SphereGeometry(r, Q.seg(ws), Q.seg(hs)));
  return sphereCache.get(k);
}

/** Tapered coat-skirt half: hangs from y = 0, inner edge at the centre line, flares toward the hem. */
function coatPanel(side, h = 0.5) {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const yy = y + 0.5; // 0 hem .. 1 waist
    const width = THREE.MathUtils.lerp(0.3, 0.205, yy);
    const depth = THREE.MathUtils.lerp(0.28, 0.225, yy);
    p.setXYZ(i, side * (0.008 + (x + 0.5) * width), (yy - 1) * h, z * depth);
  }
  if (side < 0) {
    // mirroring flipped the winding – restore it so lighting stays correct
    const idx = g.index.array;
    for (let i = 0; i < idx.length; i += 3) {
      const t = idx[i + 1];
      idx[i + 1] = idx[i + 2];
      idx[i + 2] = t;
    }
  }
  g.computeVertexNormals();
  return g;
}

function hatGeometry() {
  // closed cross-section (crown + upturned brim) revolved around the Y axis
  const pts = [
    [0, 0.285], [0.085, 0.285], [0.15, 0.27], [0.172, 0.235], [0.178, 0.12], [0.18, 0.05],
    [0.26, 0.037], [0.34, 0.042], [0.357, 0.058], [0.362, 0.04], [0.352, 0.02],
    [0.26, 0.005], [0.17, 0.0], [0.15, 0.0], [0.148, 0.2], [0, 0.2],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, 40);
}

export function buildMainCharacter() {
  const skin = mat(COL.skin, { roughness: 0.5 });
  const coat = mat(COL.coat, { emissive: 0x0a0a0a });
  const pants = mat(COL.pants, { emissive: 0x0a0a0a });

  const root = new THREE.Group();
  const scaleGroup = new THREE.Group();
  root.add(scaleGroup);

  const body = new THREE.Group(); // pivot at the hips / belt line
  body.position.y = 0.93;
  scaleGroup.add(body);

  // pelvis
  body.add(mesh(new RoundedBoxGeometry(0.34, 0.2, 0.22, Q.seg(2), 0.06), pants, 0, -0.03, 0));

  const spine = new THREE.Group();
  body.add(spine);

  // ------------------------------------------------------------ torso / coat
  const torso = mesh(new RoundedBoxGeometry(0.4, 0.42, 0.24, Q.seg(3), 0.08), coat, 0, 0.18, 0);
  spine.add(torso);
  // white shirt between the lapels
  spine.add(mesh(new THREE.BoxGeometry(0.14, 0.3, 0.02), mat(COL.shirt), 0, 0.2, -0.123));
  for (let i = 0; i < 5; i++) spine.add(mesh(sphere(0.009, 8, 6), mat(0xdfe3ea), 0, 0.06 + i * 0.058, -0.135));
  // lapels
  for (const sx of [-1, 1]) {
    const lap = mesh(new THREE.BoxGeometry(0.07, 0.28, 0.022), mat(COL.coatLight), sx * 0.088, 0.22, -0.127);
    lap.rotation.z = sx * -0.13;
    spine.add(lap);
    // collar (white shirt collar points)
    const col = mesh(new THREE.BoxGeometry(0.075, 0.05, 0.03), mat(COL.shirt), sx * 0.048, 0.375, -0.102);
    col.rotation.z = sx * 0.45;
    spine.add(col);
  }
  // coat collar at the back of the neck + shirt band
  spine.add(mesh(new THREE.BoxGeometry(0.2, 0.05, 0.13), mat(COL.coatLight), 0, 0.385, 0.03));
  spine.add(mesh(new THREE.BoxGeometry(0.13, 0.03, 0.12), mat(COL.shirt), 0, 0.378, 0.0));
  // back seam
  spine.add(mesh(new THREE.BoxGeometry(0.008, 0.4, 0.004), mat(0x1b1a20), 0, 0.18, 0.121));
  // belt + buckle
  spine.add(mesh(new THREE.BoxGeometry(0.34, 0.045, 0.25), mat(COL.belt), 0, 0.0, 0));
  spine.add(mesh(new THREE.BoxGeometry(0.055, 0.042, 0.016), mat(COL.silver), 0, 0.0, -0.128));
  spine.add(mesh(new THREE.BoxGeometry(0.03, 0.022, 0.018), mat(COL.belt), 0, 0.0, -0.131));

  // ------------------------------------------------------------ neck + head
  const neck = new THREE.Group();
  neck.position.set(0, 0.37, 0);
  spine.add(neck);
  neck.add(mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.1, Q.seg(12)), skin, 0, 0.03, 0));

  const head = new THREE.Group(); // pivot at chin level
  head.position.set(0, 0.055, 0);
  neck.add(head);

  const skull = mesh(sphere(0.16, 28, 20), skin, 0, 0.16, 0);
  skull.scale.set(0.93, 1.0, 0.96);
  head.add(skull);
  // ears
  for (const sx of [-1, 1]) {
    const ear = mesh(sphere(0.042, 12, 10), skin, sx * 0.146, 0.155, 0.0);
    ear.scale.set(0.45, 1, 0.8);
    head.add(ear);
    const inner = mesh(sphere(0.03, 10, 8), mat(0xea9f88), sx * 0.15, 0.155, -0.003);
    inner.scale.set(0.3, 0.7, 0.5);
    head.add(inner);
  }
  // cheeks
  for (const sx of [-1, 1]) {
    const cheek = mesh(sphere(0.032, 12, 10), mat(COL.blush), sx * 0.088, 0.12, -0.124);
    cheek.scale.set(1.1, 0.8, 0.32);
    head.add(cheek);
  }
  // eyes: sclera, brown iris, pupil, highlight
  const white = mat(0xffffff);
  const iris = mat(0x5a2f1c);
  const dark = mat(0x0b0a0d);
  for (const sx of [-1, 1]) {
    const x = sx * 0.065;
    const w = mesh(sphere(0.04, 16, 12), white, x, 0.18, -0.128);
    w.scale.set(1, 1.1, 0.45);
    head.add(w);
    const ir = mesh(sphere(0.027, 14, 10), iris, x, 0.18, -0.142);
    ir.scale.set(1, 1.05, 0.4);
    head.add(ir);
    const pu = mesh(sphere(0.015, 10, 8), dark, x, 0.18, -0.1485);
    pu.scale.set(1, 1, 0.4);
    head.add(pu);
    head.add(mesh(sphere(0.0075, 6, 5), white, x + sx * 0.008, 0.19, -0.1555));
    // lid line
    const lid = mesh(new THREE.CapsuleGeometry(0.004, 0.06, Q.seg(3), Q.seg(6)), dark, x, 0.218, -0.131);
    lid.rotation.z = Math.PI / 2;
    head.add(lid);
    // thick brow
    const brow = mesh(new THREE.CapsuleGeometry(0.018, 0.09, Q.seg(4), Q.seg(8)), mat(COL.brow), sx * 0.07, 0.247, -0.114);
    brow.rotation.z = Math.PI / 2 + sx * 0.0;
    brow.rotation.x = 0.0;
    brow.rotation.y = 0;
    const tilt = new THREE.Group();
    tilt.position.set(sx * 0.07, 0.247, -0.114);
    tilt.rotation.z = sx * 0.13;
    brow.position.set(0, 0, 0);
    tilt.add(brow);
    head.add(tilt);
  }
  // nose + smile
  const nose = mesh(sphere(0.03, 12, 10), skin, 0, 0.14, -0.146);
  nose.scale.set(0.9, 0.85, 0.9);
  head.add(nose);
  const smile = mesh(new THREE.TorusGeometry(0.027, 0.0048, 6, 16, Math.PI), mat(0x9b4b3a), 0, 0.099, -0.138);
  smile.rotation.z = Math.PI;
  head.add(smile);

  // hair (back + sides, visible under the hat) and curled sidelocks
  const hair = mesh(sphere(0.165, 24, 16), mat(COL.hair), 0, 0.172, 0.022);
  hair.scale.set(0.97, 0.98, 1.0);
  head.add(hair);
  const locks = new GeoBuilder();
  for (const sx of [-1, 1]) {
    const n = 18;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const a = t * Math.PI * 5.5 + (sx > 0 ? 0 : 1.2);
      const r = 0.017 - t * 0.003;
      locks.sph(r, sx * (0.142 + 0.02 * Math.cos(a)), 0.245 - t * 0.225, -0.045 + 0.022 * Math.sin(a), COL.hair, undefined, 8, 6);
    }
  }
  head.add(new THREE.Mesh(locks.build(), vertexColorMaterial()));

  // hat (slightly tilted: front up, back down) + band
  const hat = new THREE.Group();
  hat.position.set(0, 0.235, 0.012);
  hat.rotation.x = 0.1;
  const hatMat = mat(COL.hat, { side: THREE.DoubleSide, emissive: 0x0a0a0a });
  const hatMesh = mesh(hatGeometry(), hatMat, 0, 0, 0);
  hatMesh.scale.set(1, 1, 0.92);
  hat.add(hatMesh);
  const band = mesh(new THREE.CylinderGeometry(0.1825, 0.1845, 0.052, 36, 1, true), mat(COL.hatBand, { side: THREE.DoubleSide }), 0, 0.085, 0);
  hat.add(band);
  head.add(hat);

  // ------------------------------------------------------------------- arms
  const sleeve = coat;
  function makeArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.208, 0.3, 0);
    spine.add(shoulder);
    shoulder.add(mesh(sphere(0.06, 14, 10), sleeve, 0, 0, 0));
    shoulder.add(mesh(new THREE.CapsuleGeometry(0.058, 0.15, Q.seg(4), Q.seg(10)), sleeve, 0, -0.125, 0));
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.25, 0);
    shoulder.add(elbow);
    elbow.add(mesh(sphere(0.055, 12, 8), sleeve, 0, 0, 0));
    elbow.add(mesh(new THREE.CapsuleGeometry(0.052, 0.12, Q.seg(4), Q.seg(10)), sleeve, 0, -0.11, 0));
    elbow.add(mesh(new THREE.CylinderGeometry(0.064, 0.066, 0.055, Q.seg(14)), mat(COL.cuff), 0, -0.205, 0)); // folded cuff
    const hand = mesh(sphere(0.05, 12, 10), skin, 0, -0.29, 0);
    hand.scale.set(0.9, 1.2, 0.75);
    elbow.add(hand);
    const thumb = mesh(sphere(0.02, 8, 6), skin, -side * 0.04, -0.27, -0.025);
    elbow.add(thumb);
    return { shoulder, elbow };
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // ------------------------------------------------------------------- legs
  function makeLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.115, -0.04, 0);
    body.add(hip);
    hip.add(mesh(new THREE.CapsuleGeometry(0.09, 0.24, Q.seg(4), Q.seg(10)), pants, 0, -0.2, 0));
    const knee = new THREE.Group();
    knee.position.set(0, -0.4, 0);
    hip.add(knee);
    knee.add(mesh(new THREE.CapsuleGeometry(0.08, 0.25, Q.seg(4), Q.seg(10)), pants, 0, -0.2, 0));
    knee.add(mesh(new THREE.CylinderGeometry(0.087, 0.093, 0.055, Q.seg(14)), mat(COL.cuff), 0, -0.355, 0)); // trouser cuff
    const foot = new THREE.Group();
    foot.position.set(0, -0.41, 0);
    knee.add(foot);
    const boot = mat(COL.boot, { emissive: 0x080808, roughness: 0.32 });
    foot.add(mesh(new THREE.CylinderGeometry(0.073, 0.079, 0.085, Q.seg(12)), boot, 0, 0.035, 0)); // ankle
    foot.add(mesh(new RoundedBoxGeometry(0.165, 0.085, 0.31, Q.seg(3), 0.04), boot, 0, -0.03, -0.07)); // body
    const toe = mesh(sphere(0.082, 14, 10), boot, 0, -0.032, -0.2);
    toe.scale.set(1, 0.75, 0.8);
    foot.add(toe);
    foot.add(mesh(new RoundedBoxGeometry(0.175, 0.035, 0.37, Q.seg(2), 0.015), mat(COL.sole), 0, -0.0625, -0.075)); // sole
    foot.add(mesh(new THREE.BoxGeometry(0.075, 0.012, 0.09), mat(0x4a4952), 0, 0.01, -0.115)); // laces
    return { hip, knee, foot };
  }
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // coat skirt panels (follow the hips with damped rotation so the coat swings)
  function makeCoat(side) {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.0, 0);
    const m = mesh(coatPanel(side), mat(COL.coat, { emissive: 0x0a0a0a, side: THREE.DoubleSide }), 0, 0, 0);
    pivot.add(m);
    // pocket flap
    pivot.add(mesh(new THREE.BoxGeometry(0.085, 0.028, 0.012), mat(COL.coatLight), side * 0.15, -0.2, -0.123));
    // hem trim
    pivot.add(mesh(new THREE.BoxGeometry(0.27, 0.012, 0.26), mat(COL.coatLight), side * 0.15, -0.495, 0));
    body.add(pivot);
    return pivot;
  }
  const coatL = makeCoat(-1);
  const coatR = makeCoat(1);

  return { root, scaleGroup, body, spine, neck, head, armL, armR, legL, legR, torso, coatL, coatR };
}
