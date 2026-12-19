import * as THREE from 'three';
import { Q } from '../game/Quality.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mat } from './Humanoid.js';

/**
 * The chaser, modelled after the four reference images in
 * public/Characters/Chaser (front / back / left / right): a stern, stocky
 * figure with an oversized head, side-parted dark-brown hair with shaved sides,
 * heavy angry brows, big brown eyes, a toothbrush moustache and big ears;
 * brown four-pocket tunic with notched lapels, white shirt and black tie,
 * silver buttons, a black belt with a square silver buckle, an iron-cross badge
 * on the left breast, a red armband on the left sleeve, flared brown breeches
 * and tall black lace-up boots.
 *
 * Same rig interface as Humanoid.js (+ tunic skirt panels). The hips sit at
 * `hipY`, which the animator reads instead of a fixed height.
 */
const COL = {
  skin: 0xf0b896,
  skinShade: 0xe0a07f,
  hair: 0x2e1b12,
  brow: 0x24150d,
  tunic: 0x7a6554,
  tunicLight: 0x88725f,
  tunicDark: 0x66543f,
  breeches: 0x65524a,
  boot: 0x14100e,
  sole: 0x0a0807,
  shirt: 0xf6f4ef,
  tie: 0x121014,
  belt: 0x15120f,
  silver: 0xc8ccd2,
  red: 0xc4161c,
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

/** Armband texture: red band with a white disc and the black emblem, as in the references. */
let armbandTex = null;
function armbandTexture() {
  if (armbandTex) return armbandTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#d21a20');
  grad.addColorStop(1, '#a51117');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 128);
  // the emblem sits on the outer-front of the arm (u = 0.625)
  const cx = 512 * 0.625;
  const cy = 64;
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(cx, cy, 58, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.translate(cx, cy);
  g.rotate(0.35);
  g.strokeStyle = '#0c0c0c';
  g.lineWidth = 14;
  g.lineCap = 'butt';
  for (let k = 0; k < 4; k++) {
    g.save();
    g.rotate((k * Math.PI) / 2);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -34);
    g.lineTo(26, -34);
    g.stroke();
    g.restore();
  }
  g.restore();
  armbandTex = new THREE.CanvasTexture(c);
  armbandTex.colorSpace = THREE.SRGBColorSpace;
  armbandTex.anisotropy = 4;
  return armbandTex;
}

/** Tunic skirt half: hangs from y = 0, inner edge at the centre line, flares slightly. */
function skirtPanel(side, h = 0.27, wTop = 0.235, wHem = 0.27, dTop = 0.25, dHem = 0.29) {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const yy = y + 0.5; // 0 hem .. 1 top
    const width = THREE.MathUtils.lerp(wHem, wTop, yy);
    const depth = THREE.MathUtils.lerp(dHem, dTop, yy);
    p.setXYZ(i, side * (0.004 + (x + 0.5) * width), (yy - 1) * h, z * depth);
  }
  if (side < 0) {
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

export function buildVillain() {
  const skin = mat(COL.skin, { roughness: 0.5 });
  const tunic = mat(COL.tunic, { emissive: 0x120d09 });
  const tunicLight = mat(COL.tunicLight, { emissive: 0x0c0907 });
  const tunicDark = mat(COL.tunicDark, { emissive: 0x0c0907 });
  const breeches = mat(COL.breeches, { emissive: 0x0b0806 });
  const silver = mat(COL.silver);
  const hipY = 0.84;

  const root = new THREE.Group();
  const scaleGroup = new THREE.Group();
  root.add(scaleGroup);

  const body = new THREE.Group(); // pivot at the hips
  body.position.y = hipY;
  scaleGroup.add(body);
  body.add(mesh(new RoundedBoxGeometry(0.4, 0.2, 0.26, Q.seg(2), 0.07), breeches, 0, 0.0, 0));

  const spine = new THREE.Group();
  body.add(spine);

  // ------------------------------------------------------------------ torso
  const torso = mesh(new RoundedBoxGeometry(0.46, 0.46, 0.27, Q.seg(3), 0.09), tunic, 0, 0.32, 0);
  spine.add(torso);
  // shirt V + tie
  const shirt = mat(COL.shirt);
  const vee = mesh(new THREE.BoxGeometry(0.11, 0.2, 0.02), shirt, 0, 0.44, -0.133);
  spine.add(vee);
  const tie = mesh(new THREE.BoxGeometry(0.036, 0.2, 0.014), mat(COL.tie), 0, 0.42, -0.145);
  spine.add(tie);
  const knot = mesh(new THREE.BoxGeometry(0.044, 0.035, 0.02), mat(COL.tie), 0, 0.525, -0.143);
  spine.add(knot);
  // notched lapels / collar
  for (const sx of [-1, 1]) {
    const lap = mesh(new THREE.BoxGeometry(0.1, 0.22, 0.026), tunicLight, sx * 0.082, 0.43, -0.138);
    lap.rotation.z = sx * -0.42;
    spine.add(lap);
    const col = mesh(new THREE.BoxGeometry(0.07, 0.045, 0.03), shirt, sx * 0.04, 0.56, -0.115);
    col.rotation.z = sx * 0.5;
    spine.add(col);
  }
  // stand collar at the back + shirt band
  spine.add(mesh(new THREE.BoxGeometry(0.22, 0.06, 0.14), tunicLight, 0, 0.545, 0.035));
  spine.add(mesh(new THREE.BoxGeometry(0.14, 0.025, 0.13), shirt, 0, 0.58, 0.01));
  // shoulder straps
  for (const sx of [-1, 1]) {
    const strap = mesh(new THREE.BoxGeometry(0.1, 0.012, 0.07), tunicDark, sx * 0.18, 0.555, 0.0);
    strap.rotation.z = sx * -0.18;
    spine.add(strap);
  }
  // buttons down the front
  for (const y of [0.11, 0.25, 0.38]) spine.add(mesh(sphere(0.016, 10, 8), silver, 0, y, -0.138));
  // breast pockets (flap + button) – iron cross on the wearer's left
  for (const sx of [-1, 1]) {
    spine.add(mesh(new THREE.BoxGeometry(0.1, 0.085, 0.022), tunicLight, sx * 0.13, 0.38, -0.135));
    spine.add(mesh(new THREE.BoxGeometry(0.1, 0.012, 0.026), tunicDark, sx * 0.13, 0.34, -0.136));
    spine.add(mesh(sphere(0.013, 8, 6), silver, sx * 0.13, 0.345, -0.15));
  }
  {
    const cross = new THREE.Group();
    cross.position.set(-0.13, 0.285, -0.14);
    cross.add(mesh(new THREE.BoxGeometry(0.05, 0.016, 0.008), mat(0x121212), 0, 0, 0));
    cross.add(mesh(new THREE.BoxGeometry(0.016, 0.05, 0.008), mat(0x121212), 0, 0, 0));
    cross.add(mesh(new THREE.BoxGeometry(0.012, 0.012, 0.01), silver, 0, 0, -0.002));
    spine.add(cross);
  }
  // back seam + belt + buckle
  spine.add(mesh(new THREE.BoxGeometry(0.008, 0.42, 0.004), tunicDark, 0, 0.32, 0.136));
  spine.add(mesh(new THREE.BoxGeometry(0.455, 0.055, 0.285), mat(COL.belt), 0, 0.14, 0));
  const buckle = mesh(new THREE.BoxGeometry(0.075, 0.058, 0.014), silver, 0, 0.14, -0.147);
  spine.add(buckle);
  spine.add(mesh(new THREE.BoxGeometry(0.044, 0.03, 0.016), mat(COL.belt), 0, 0.14, -0.153));

  // ------------------------------------------------------------ neck + head
  const neck = new THREE.Group();
  neck.position.set(0, 0.54, 0);
  spine.add(neck);
  neck.add(mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.1, Q.seg(14)), skin, 0, 0.025, 0));

  const head = new THREE.Group(); // pivot at chin level
  head.position.set(0, 0.045, 0);
  head.scale.setScalar(1.2); // oversized head, as in the references
  neck.add(head);

  const skull = mesh(sphere(0.19, 30, 22), skin, 0, 0.215, 0);
  skull.scale.set(0.9, 1.0, 0.97);
  head.add(skull);
  // jaw / chin
  const jaw = mesh(sphere(0.12, 20, 14), skin, 0, 0.075, -0.045);
  jaw.scale.set(1.15, 0.9, 0.9);
  head.add(jaw);
  // big ears
  for (const sx of [-1, 1]) {
    const ear = mesh(sphere(0.058, 14, 12), skin, sx * 0.178, 0.205, 0.01);
    ear.scale.set(0.42, 1.15, 0.85);
    head.add(ear);
    const inner = mesh(sphere(0.038, 10, 8), mat(0xdf9279), sx * 0.184, 0.205, 0.003);
    inner.scale.set(0.3, 0.75, 0.55);
    head.add(inner);
  }
  // cheeks (slightly ruddy)
  for (const sx of [-1, 1]) {
    const cheek = mesh(sphere(0.045, 12, 10), mat(0xeba98b), sx * 0.105, 0.13, -0.135);
    cheek.scale.set(1.0, 0.8, 0.3);
    head.add(cheek);
  }
  // eyes: big round whites, brown iris, pupil, highlight
  const white = mat(0xffffff);
  const iris = mat(0x3b2216);
  const dark = mat(0x070606);
  for (const sx of [-1, 1]) {
    const x = sx * 0.076;
    const w = mesh(sphere(0.046, 18, 14), white, x, 0.235, -0.15);
    w.scale.set(1, 0.95, 0.5);
    head.add(w);
    const ir = mesh(sphere(0.031, 16, 12), iris, x, 0.233, -0.166);
    ir.scale.set(1, 1, 0.4);
    head.add(ir);
    const pu = mesh(sphere(0.017, 10, 8), dark, x, 0.233, -0.173);
    pu.scale.set(1, 1, 0.4);
    head.add(pu);
    head.add(mesh(sphere(0.008, 6, 5), white, x + sx * 0.008, 0.245, -0.178));
    // heavy upper lid
    const lid = mesh(new THREE.CapsuleGeometry(0.008, 0.07, Q.seg(3), Q.seg(6)), mat(0x4a2c1f), x, 0.268, -0.151);
    lid.rotation.z = Math.PI / 2;
    head.add(lid);
    // thick angry brow – inner end lower
    const tilt = new THREE.Group();
    tilt.position.set(sx * 0.08, 0.292, -0.15);
    tilt.rotation.z = sx * 0.42;
    const brow = mesh(new THREE.CapsuleGeometry(0.02, 0.1, Q.seg(4), Q.seg(8)), mat(COL.brow), 0, 0, 0);
    brow.rotation.z = Math.PI / 2;
    tilt.add(brow);
    head.add(tilt);
  }
  // brow ridge / frown between the eyes
  const ridge = mesh(sphere(0.04, 10, 8), mat(0xe0a082), 0, 0.27, -0.165);
  ridge.scale.set(1.0, 0.7, 0.5);
  head.add(ridge);
  // nose
  const nose = mesh(sphere(0.036, 14, 12), skin, 0, 0.17, -0.178);
  nose.scale.set(0.95, 1.1, 1.0);
  head.add(nose);
  const nostrils = mesh(sphere(0.04, 12, 10), skin, 0, 0.152, -0.172);
  nostrils.scale.set(1.0, 0.5, 0.8);
  head.add(nostrils);
  // toothbrush moustache
  const mous = mesh(new RoundedBoxGeometry(0.1, 0.034, 0.03, Q.seg(2), 0.012), mat(COL.brow), 0, 0.127, -0.172);
  head.add(mous);
  // mouth: flat, down-turned
  const mouth = mesh(new THREE.TorusGeometry(0.03, 0.005, 6, 16, Math.PI), mat(0x8a4535), 0, 0.075, -0.165);
  mouth.rotation.z = 0;
  head.add(mouth);

  // hair: dark brown, side-parted, swept across the forehead; short sides
  const hairMat = mat(COL.hair);
  const hair = mesh(sphere(0.2, 28, 20), hairMat, 0, 0.335, 0.05);
  hair.scale.set(0.93, 0.86, 1.0);
  head.add(hair);
  // back of the head (neat, short)
  const nape = mesh(sphere(0.185, 20, 14), hairMat, 0, 0.2, 0.06);
  nape.scale.set(0.88, 0.85, 0.85);
  head.add(nape);
  // closely cropped sides above the ears
  const sides = mesh(sphere(0.176, 22, 14), mat(0x4a3123), 0, 0.27, 0.0);
  sides.scale.set(0.935, 0.5, 0.975);
  head.add(sides);
  // the swept fringe: a heavy lock from the parting down toward the wearer's right temple
  const fringe = mesh(new RoundedBoxGeometry(0.2, 0.065, 0.09, Q.seg(3), 0.03), hairMat, 0.04, 0.385, -0.1);
  fringe.rotation.z = 0.32;
  head.add(fringe);
  const quiff = mesh(sphere(0.1, 14, 10), hairMat, 0.0, 0.43, -0.03);
  quiff.scale.set(1.6, 0.5, 1.4);
  quiff.rotation.z = 0.12;
  head.add(quiff);

  // ------------------------------------------------------------------- arms
  function makeArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.285, 0.47, 0);
    spine.add(shoulder);
    shoulder.add(mesh(sphere(0.085, 14, 10), tunic, 0, 0, 0));
    shoulder.add(mesh(new THREE.CapsuleGeometry(0.075, 0.14, Q.seg(4), Q.seg(10)), tunic, 0, -0.12, 0));
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.25, 0);
    shoulder.add(elbow);
    elbow.add(mesh(sphere(0.07, 12, 8), tunic, 0, 0, 0));
    elbow.add(mesh(new THREE.CapsuleGeometry(0.068, 0.1, Q.seg(4), Q.seg(10)), tunic, 0, -0.1, 0));
    elbow.add(mesh(new THREE.CylinderGeometry(0.083, 0.087, 0.07, Q.seg(16)), tunicLight, 0, -0.195, 0)); // turned-up cuff
    const hand = mesh(sphere(0.06, 14, 12), skin, 0, -0.285, 0);
    hand.scale.set(1.0, 1.15, 0.9);
    elbow.add(hand);
    elbow.add(mesh(sphere(0.026, 8, 6), skin, -side * 0.05, -0.265, -0.04)); // thumb
    if (side < 0) {
      // armband on the wearer's left sleeve
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.087, 0.087, 0.115, 32, 1, true),
        new THREE.MeshStandardMaterial({ map: armbandTexture(), side: THREE.DoubleSide, roughness: 0.8 }),
      );
      band.position.set(0, -0.14, 0);
      band.castShadow = true;
      shoulder.add(band);
    }
    return { shoulder, elbow };
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // ------------------------------------------------------------------- legs
  function makeLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.125, -0.02, 0);
    body.add(hip);
    // flared riding breeches
    const thigh = mesh(new THREE.CapsuleGeometry(0.115, 0.15, Q.seg(4), Q.seg(12)), breeches, 0, -0.17, 0);
    thigh.scale.set(1.15, 1, 1.05);
    hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.set(0, -0.36, 0);
    hip.add(knee);
    const bloom = mesh(sphere(0.115, 14, 10), breeches, 0, 0.0, 0);
    bloom.scale.set(1.1, 0.8, 1.0);
    knee.add(bloom);
    const bootMat = mat(COL.boot, { emissive: 0x070605, roughness: 0.3 });
    // tall boot shaft
    knee.add(mesh(new THREE.CylinderGeometry(0.093, 0.082, 0.4, Q.seg(16)), bootMat, 0, -0.2, 0));
    knee.add(mesh(new THREE.CylinderGeometry(0.1, 0.095, 0.035, Q.seg(16)), bootMat, 0, -0.04, 0)); // top lip
    const foot = new THREE.Group();
    foot.position.set(0, -0.38, 0);
    knee.add(foot);
    foot.add(mesh(new RoundedBoxGeometry(0.17, 0.095, 0.34, Q.seg(3), 0.045), bootMat, 0, -0.025, -0.08));
    const toe = mesh(sphere(0.088, 14, 10), bootMat, 0, -0.03, -0.225);
    toe.scale.set(1, 0.78, 0.85);
    foot.add(toe);
    foot.add(mesh(new RoundedBoxGeometry(0.18, 0.035, 0.4, Q.seg(2), 0.015), mat(COL.sole), 0, -0.066, -0.08));
    foot.add(mesh(new THREE.BoxGeometry(0.07, 0.012, 0.1), mat(0x3a332f), 0, 0.03, -0.13)); // laces
    return { hip, knee, foot };
  }
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // tunic skirt (follows the hips with damped rotation)
  function makeSkirt(side) {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.12, 0);
    pivot.add(mesh(skirtPanel(side), mat(COL.tunic, { emissive: 0x0c0907, side: THREE.DoubleSide }), 0, 0, 0));
    // lower pocket flap + button
    pivot.add(mesh(new THREE.BoxGeometry(0.11, 0.075, 0.02), tunicLight, side * 0.135, -0.1, -0.147));
    pivot.add(mesh(sphere(0.013, 8, 6), silver, side * 0.135, -0.07, -0.16));
    body.add(pivot);
    return pivot;
  }
  const coatL = makeSkirt(-1);
  const coatR = makeSkirt(1);

  return { root, scaleGroup, body, spine, neck, head, armL, armR, legL, legR, torso, coatL, coatR, hipY };
}
