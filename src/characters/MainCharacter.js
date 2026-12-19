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

const GOLD = 0xd9a93a;
const GOLD_LIGHT = 0xf2d27a;
const BEARD = 0x2b1a11;

/**
 * Cosmetic outfits (same body, same rig, same collision size).
 * Each one mirrors the supplied artwork in public/Characters/Main Character/<name>.
 * Keys override the base colours; the flags switch on extra geometry in buildMainCharacter.
 */
export const LOOKS = {
  simple: {},
  upgraded: {
    coat: 0x1b2236, coatLight: 0x293150, hat: 0x15161d, hatBand: 0x2b2d38, pants: 0x1a1d2b, cuff: 0x262a3d,
    beard: 1, stitch: 0x7c88ad, watch: true, belt: 0x2a1c14,
  },
  mega: {
    coat: 0x121214, coatLight: 0x26262c, hat: 0x0f0f11, hatBand: 0x25252b, pants: 0x131316, cuff: 0x202024,
    beard: 1, sash: { color: 0x0e0e11, tassel: 0x0e0e11 }, fringe: true, sheen: true,
  },
  ultra: {
    coat: 0x141a34, coatLight: 0x1c2444, hat: 0x12152b, hatBand: GOLD, pants: 0x14172b, cuff: 0x20263f,
    beard: 1, gold: true, vest: 0x5b3b30, sash: { color: GOLD, tassel: GOLD }, chain: true, hatTrim: true, sleeveCuff: GOLD, hem: GOLD,
  },
  super: {
    coat: 0x101012, coatLight: 0x1e1e22, hat: 0x0f0f11, hatBand: GOLD, pants: 0x111114, cuff: 0x1f1f23,
    beard: 0.8, gold: true, vest: 0xe5d5a2, sash: { color: GOLD, tassel: GOLD }, hatTrim: true, sleeveCuff: GOLD, hem: GOLD, bootTrim: true,
  },
  champion: {
    coat: 0x141a42, coatLight: 0x1e2860, hat: 0x11153a, hatBand: GOLD, pants: 0x12163a, cuff: 0x1f2658,
    beard: 1.25, gold: true, vest: 0xe9dcb0, sash: { color: GOLD, tassel: GOLD }, scarf: true, chain: true, hatTrim: true,
    sleeveCuff: GOLD, hem: GOLD, bootTrim: true,
  },
};

export function buildMainCharacter(variant = 'simple') {
  const look = LOOKS[variant] || LOOKS.simple;
  const C = { ...COL, ...look };
  const skin = mat(C.skin, { roughness: 0.5 });
  const sheen = look.sheen ? { roughness: 0.42 } : {};
  const coat = mat(C.coat, { emissive: 0x0a0a0a, ...sheen });
  const pants = mat(C.pants, { emissive: 0x0a0a0a });

  const gold = mat(GOLD, { metalness: 0.6, roughness: 0.32 });
  const goldLight = mat(GOLD_LIGHT, { metalness: 0.5, roughness: 0.3 });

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
  spine.add(mesh(new THREE.BoxGeometry(0.14, 0.3, 0.02), mat(C.shirt), 0, 0.2, -0.123));
  for (let i = 0; i < 5; i++) spine.add(mesh(sphere(0.009, 8, 6), mat(0xdfe3ea), 0, 0.06 + i * 0.058, -0.135));
  // lapels
  for (const sx of [-1, 1]) {
    const lap = mesh(new THREE.BoxGeometry(0.07, 0.28, 0.022), mat(C.coatLight), sx * 0.088, 0.22, -0.127);
    lap.rotation.z = sx * -0.13;
    spine.add(lap);
    // collar (white shirt collar points)
    const col = mesh(new THREE.BoxGeometry(0.075, 0.05, 0.03), mat(C.shirt), sx * 0.048, 0.375, -0.102);
    col.rotation.z = sx * 0.45;
    spine.add(col);
  }
  // coat collar at the back of the neck + shirt band
  spine.add(mesh(new THREE.BoxGeometry(0.2, 0.05, 0.13), mat(C.coatLight), 0, 0.385, 0.03));
  spine.add(mesh(new THREE.BoxGeometry(0.13, 0.03, 0.12), mat(C.shirt), 0, 0.378, 0.0));
  // back seam
  spine.add(mesh(new THREE.BoxGeometry(0.008, 0.4, 0.004), mat(0x1b1a20), 0, 0.18, 0.121));
  // belt + buckle
  spine.add(mesh(new THREE.BoxGeometry(0.34, 0.045, 0.25), mat(C.belt), 0, 0.0, 0));
  spine.add(mesh(new THREE.BoxGeometry(0.055, 0.042, 0.016), mat(C.silver), 0, 0.0, -0.128));
  spine.add(mesh(new THREE.BoxGeometry(0.03, 0.022, 0.018), mat(C.belt), 0, 0.0, -0.131));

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
    const cheek = mesh(sphere(0.032, 12, 10), mat(C.blush), sx * 0.088, 0.12, -0.124);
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
    const brow = mesh(new THREE.CapsuleGeometry(0.018, 0.09, Q.seg(4), Q.seg(8)), mat(C.brow), sx * 0.07, 0.247, -0.114);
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
  const hair = mesh(sphere(0.165, 24, 16), mat(C.hair), 0, 0.172, 0.022);
  hair.scale.set(0.97, 0.98, 1.0);
  head.add(hair);
  const locks = new GeoBuilder();
  for (const sx of [-1, 1]) {
    const n = 18;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const a = t * Math.PI * 5.5 + (sx > 0 ? 0 : 1.2);
      const r = 0.017 - t * 0.003;
      locks.sph(r, sx * (0.142 + 0.02 * Math.cos(a)), 0.245 - t * 0.225, -0.045 + 0.022 * Math.sin(a), C.hair, undefined, 8, 6);
    }
  }
  head.add(new THREE.Mesh(locks.build(), vertexColorMaterial()));

  // hat (slightly tilted: front up, back down) + band
  const hat = new THREE.Group();
  hat.position.set(0, 0.235, 0.012);
  hat.rotation.x = 0.1;
  const hatMat = mat(C.hat, { side: THREE.DoubleSide, emissive: 0x0a0a0a });
  const hatMesh = mesh(hatGeometry(), hatMat, 0, 0, 0);
  hatMesh.scale.set(1, 1, 0.92);
  hat.add(hatMesh);
  const band = mesh(new THREE.CylinderGeometry(0.1825, 0.1845, 0.052, 36, 1, true), mat(C.hatBand, { side: THREE.DoubleSide, ...(look.hatTrim ? { metalness: 0.55, roughness: 0.33 } : {}) }), 0, 0.085, 0);
  hat.add(band);
  if (look.hatTrim) {
    const rim = mesh(new THREE.TorusGeometry(0.353, 0.0065, 6, 48), gold, 0, 0.048, 0);
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(1, 0.92, 1);
    hat.add(rim);
  }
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
    elbow.add(mesh(new THREE.CylinderGeometry(0.064, 0.066, 0.055, Q.seg(14)), mat(C.sleeveCuff ?? C.cuff, C.sleeveCuff ? { metalness: 0.55, roughness: 0.35 } : {}), 0, -0.205, 0)); // folded cuff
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
    knee.add(mesh(new THREE.CylinderGeometry(0.087, 0.093, 0.055, Q.seg(14)), mat(C.cuff), 0, -0.355, 0)); // trouser cuff
    const foot = new THREE.Group();
    foot.position.set(0, -0.41, 0);
    knee.add(foot);
    const boot = mat(C.boot, { emissive: 0x080808, roughness: 0.32 });
    foot.add(mesh(new THREE.CylinderGeometry(0.073, 0.079, 0.085, Q.seg(12)), boot, 0, 0.035, 0)); // ankle
    foot.add(mesh(new RoundedBoxGeometry(0.165, 0.085, 0.31, Q.seg(3), 0.04), boot, 0, -0.03, -0.07)); // body
    const toe = mesh(sphere(0.082, 14, 10), boot, 0, -0.032, -0.2);
    toe.scale.set(1, 0.75, 0.8);
    foot.add(toe);
    foot.add(mesh(new RoundedBoxGeometry(0.175, 0.035, 0.37, Q.seg(2), 0.015), mat(C.sole), 0, -0.0625, -0.075)); // sole
    foot.add(mesh(new THREE.BoxGeometry(0.075, 0.012, 0.09), mat(0x4a4952), 0, 0.01, -0.115)); // laces
    if (look.bootTrim) {
      const cap = mesh(sphere(0.045, 10, 8), gold, 0, -0.012, -0.235);
      cap.scale.set(1.15, 0.55, 0.6);
      foot.add(cap);
      const anklet = mesh(new THREE.TorusGeometry(0.078, 0.007, 6, 16), gold, 0, 0.07, 0);
      anklet.rotation.x = Math.PI / 2;
      foot.add(anklet);
    }
    return { hip, knee, foot };
  }
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // coat skirt panels (follow the hips with damped rotation so the coat swings)
  function makeCoat(side) {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.0, 0);
    const m = mesh(coatPanel(side), mat(C.coat, { emissive: 0x0a0a0a, side: THREE.DoubleSide }), 0, 0, 0);
    pivot.add(m);
    // pocket flap
    pivot.add(mesh(new THREE.BoxGeometry(0.085, 0.028, 0.012), mat(C.coatLight), side * 0.15, -0.2, -0.123));
    // hem trim
    pivot.add(mesh(new THREE.BoxGeometry(0.27, look.hem ? 0.028 : 0.012, 0.26), mat(C.hem ?? C.coatLight, look.hem ? { metalness: 0.55, roughness: 0.35 } : {}), side * 0.15, -0.495, 0));
    if (look.gold) {
      // embroidery along the coat front
      for (let i = 0; i < 4; i++) {
        const d = mesh(new THREE.BoxGeometry(0.03, 0.03, 0.008), gold, side * (0.06 + i * 0.035), -0.42 + (i % 2) * 0.03, -0.147);
        d.rotation.z = Math.PI / 4;
        pivot.add(d);
      }
      pivot.add(mesh(new THREE.BoxGeometry(0.012, 0.42, 0.006), gold, side * 0.018, -0.25, -0.12));
    }
    body.add(pivot);
    return pivot;
  }
  const coatL = makeCoat(-1);
  const coatR = makeCoat(1);

  // ------------------------------------------------------------- outfit extras
  if (look.beard) {
    const bm = mat(BEARD, { roughness: 0.85 });
    const k = look.beard;
    const jaw = mesh(sphere(0.1, 20, 14), bm, 0, 0.03, -0.088);
    jaw.scale.set(0.98 * k, 0.6 * (0.85 + 0.15 * k), 0.72);
    head.add(jaw);
    for (const sx of [-1, 1]) {
      const burn = mesh(sphere(0.05, 12, 10), bm, sx * 0.1, 0.085, -0.075);
      burn.scale.set(0.5, 1.1 * (0.8 + 0.2 * k), 0.8);
      head.add(burn);
      const stache = mesh(new THREE.CapsuleGeometry(0.0125, 0.045, Q.seg(3), Q.seg(8)), bm, sx * 0.027, 0.117, -0.152);
      stache.rotation.z = Math.PI / 2 + sx * -0.28;
      head.add(stache);
    }
  }

  if (look.vest) {
    const vm = mat(look.vest, { roughness: 0.5 });
    spine.add(mesh(new THREE.BoxGeometry(0.15, 0.27, 0.012), vm, 0, 0.14, -0.138));
    for (let i = 0; i < 4; i++) spine.add(mesh(sphere(0.011, 8, 6), gold, 0, 0.06 + i * 0.058, -0.148));
    for (const sx of [-1, 1]) spine.add(mesh(new THREE.BoxGeometry(0.008, 0.27, 0.005), gold, sx * 0.0755, 0.14, -0.143));
  }

  if (look.gold) {
    // gold embroidery on both lapels
    for (const sx of [-1, 1]) {
      for (const ex of [0.053, 0.123]) {
        const strip = mesh(new THREE.BoxGeometry(0.011, 0.285, 0.008), gold, sx * ex, 0.22, -0.141);
        strip.rotation.z = sx * -0.13;
        spine.add(strip);
      }
      for (let i = 0; i < 4; i++) {
        const fl = mesh(new THREE.BoxGeometry(0.022, 0.022, 0.006), goldLight, sx * (0.088 - i * 0.004), 0.12 + i * 0.062, -0.145);
        fl.rotation.z = Math.PI / 4;
        spine.add(fl);
      }
    }
  } else if (look.stitch) {
    for (const sx of [-1, 1]) {
      for (const ex of [0.056, 0.12]) {
        const st = mesh(new THREE.BoxGeometry(0.005, 0.28, 0.004), mat(look.stitch), sx * ex, 0.22, -0.139);
        st.rotation.z = sx * -0.13;
        spine.add(st);
      }
    }
  }

  if (look.sash) {
    const sm = mat(look.sash.color, look.sash.color === GOLD ? { metalness: 0.5, roughness: 0.38 } : { roughness: 0.5 });
    spine.add(mesh(new THREE.BoxGeometry(0.365, 0.075, 0.272), sm, 0, 0.005, 0));
    const tm = mat(look.sash.tassel, look.sash.tassel === GOLD ? { metalness: 0.5, roughness: 0.38 } : { roughness: 0.6 });
    const knot = mesh(sphere(0.04, 10, 8), sm, 0.13, 0.005, -0.145);
    knot.scale.set(1, 0.9, 0.7);
    spine.add(knot);
    for (const [dx, len] of [[0.115, 0.17], [0.15, 0.2]]) {
      spine.add(mesh(new THREE.CapsuleGeometry(0.011, len, Q.seg(3), Q.seg(8)), tm, dx + 0.01, -0.05 - len / 2, -0.15));
      spine.add(mesh(sphere(0.02, 8, 6), tm, dx + 0.01, -0.1 - len, -0.15));
    }
  }

  if (look.fringe) {
    // white tallit with blue stripes peeking out below the sash
    const wm = mat(0xf4f4f6, { roughness: 0.8 });
    const bl = mat(0x5b7fb5, { roughness: 0.8 });
    spine.add(mesh(new THREE.BoxGeometry(0.12, 0.13, 0.01), wm, 0, -0.1, -0.128));
    for (const y of [-0.075, -0.118]) spine.add(mesh(new THREE.BoxGeometry(0.12, 0.012, 0.012), bl, 0, y, -0.129));
    for (let i = 0; i < 7; i++) spine.add(mesh(new THREE.CapsuleGeometry(0.004, 0.05, 2, 4), wm, -0.05 + i * 0.0167, -0.19, -0.128));
  }

  if (look.scarf) {
    // fringed tallit scarf hanging over both shoulders
    const sc = mat(0xf1ead4, { roughness: 0.75 });
    spine.add(mesh(new THREE.BoxGeometry(0.235, 0.05, 0.16), sc, 0, 0.385, 0.01));
    for (const sx of [-1, 1]) {
      spine.add(mesh(new THREE.BoxGeometry(0.058, 0.4, 0.022), sc, sx * 0.105, 0.19, -0.148));
      for (const y of [0.1, 0.16, 0.22]) spine.add(mesh(new THREE.BoxGeometry(0.058, 0.01, 0.024), gold, sx * 0.105, y, -0.149));
      for (let i = 0; i < 5; i++) spine.add(mesh(new THREE.CapsuleGeometry(0.004, 0.05, 2, 4), goldLight, sx * 0.105 + (i - 2) * 0.012, -0.035, -0.148));
    }
  }

  if (look.chain) {
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      spine.add(mesh(sphere(0.0085, 6, 5), goldLight, -0.07 + t * 0.14, 0.26 - Math.sin(t * Math.PI) * 0.12 - t * 0.1, -0.151));
    }
  }

  if (look.watch) {
    // pocket-watch pendant hanging from the belt
    spine.add(mesh(new THREE.BoxGeometry(0.004, 0.06, 0.004), mat(0x9aa0b4), -0.115, -0.04, -0.14));
    const pend = mesh(sphere(0.022, 10, 8), mat(0x8a8576, { metalness: 0.5, roughness: 0.4 }), -0.115, -0.085, -0.14);
    pend.scale.set(0.8, 1.1, 0.5);
    spine.add(pend);
  }

  return { root, scaleGroup, body, spine, neck, head, armL, armR, legL, legR, torso, coatL, coatR };
}
