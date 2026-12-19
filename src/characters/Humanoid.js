import * as THREE from 'three';
import { Q } from '../game/Quality.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// Geometry cache so every humanoid shares the same buffers.
const geoCache = new Map();
function cached(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}
const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.0, ...opts }));
  return matCache.get(key);
}

const capsule = (r, len) => cached(`cap${r}_${len}`, () => new THREE.CapsuleGeometry(r, len, Q.seg(4), Q.seg(10)));
const sphere = (r) => cached(`sph${r}`, () => new THREE.SphereGeometry(r, Q.seg(18), Q.seg(14)));

function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

/**
 * Procedural low-poly person built from articulated pivots.
 * The character faces -Z. Rotation conventions (rotation.x):
 *   limbs hanging down: positive = swings forward
 *   arm/leg lower segment: negative knee = foot goes backward (knee bend)
 *
 * opts: { skin, top, topAccent, pants, shoes, soles, hair, scale,
 *         style: 'runner' | 'guard' }
 */
export function buildHumanoid(opts) {
  const o = {
    skin: 0xf1b98f,
    top: 0xff5a4e,
    topAccent: 0xffffff,
    pants: 0x252a45,
    shoes: 0xf5f5f5,
    soles: 0x3ddc84,
    hair: 0x2fd6c6,
    scale: 1,
    bulk: 1,
    style: 'runner',
    ...opts,
  };
  const b = o.bulk;
  const skin = mat(o.skin);
  const top = mat(o.top);
  const pants = mat(o.pants);

  const root = new THREE.Group();
  const scaleGroup = new THREE.Group();
  scaleGroup.scale.setScalar(o.scale);
  root.add(scaleGroup);

  const body = new THREE.Group(); // pivot at the hips
  body.position.y = 0.93;
  scaleGroup.add(body);

  // pelvis
  body.add(mesh(new RoundedBoxGeometry(0.44 * b, 0.22, 0.27 * b, Q.seg(2), 0.07), pants, 0, 0.02, 0));

  // spine group so the torso can twist/lean independently of the hips
  const spine = new THREE.Group();
  body.add(spine);
  const torso = mesh(new RoundedBoxGeometry(0.5 * b, 0.56, 0.3 * b, Q.seg(3), 0.09), top, 0, 0.33, 0);
  spine.add(torso);

  // neck + head
  const neck = new THREE.Group();
  neck.position.set(0, 0.62, 0);
  spine.add(neck);
  neck.add(mesh(capsule(0.06, 0.06), skin, 0, 0.04, 0));
  const head = new THREE.Group();
  head.position.set(0, 0.2, 0);
  neck.add(head);
  const skull = mesh(sphere(0.22), skin, 0, 0.1, 0);
  skull.scale.set(1, 1.04, 1);
  head.add(skull);
  // ears
  head.add(mesh(sphere(0.045), skin, 0.215, 0.08, 0.0));
  head.add(mesh(sphere(0.045), skin, -0.215, 0.08, 0.0));
  // face (front = -z)
  const white = mat(0xffffff);
  const dark = mat(0x1b1d27);
  for (const sx of [-1, 1]) {
    head.add(mesh(sphere(0.045), white, sx * 0.085, 0.12, -0.185));
    const pupil = mesh(sphere(0.026), dark, sx * 0.085, 0.12, -0.222);
    head.add(pupil);
    const brow = mesh(new THREE.BoxGeometry(0.1, 0.022, 0.02), mat(o.style === 'guard' ? 0x2b1d14 : o.hair), sx * 0.085, 0.19, -0.2);
    brow.rotation.z = (o.style === 'guard' ? 1 : -0.18) * sx * (o.style === 'guard' ? 0.35 : 1);
    head.add(brow);
  }
  head.add(mesh(sphere(0.03), skin, 0, 0.055, -0.22)); // nose
  const mouth = mesh(new THREE.BoxGeometry(0.1, 0.022, 0.02), mat(0x8a2f2f), 0, -0.02, -0.205);
  head.add(mouth);

  if (o.style === 'runner') {
    // Swept-up hair: back cap + front quiff + spikes
    const hairMat = mat(o.hair);
    const cap = mesh(sphere(0.238), hairMat, 0, 0.145, 0.035);
    cap.scale.set(1, 0.92, 1.02);
    head.add(cap);
    const fringe = mesh(new RoundedBoxGeometry(0.34, 0.09, 0.12, Q.seg(2), 0.04), hairMat, 0, 0.275, -0.12);
    fringe.rotation.x = -0.35;
    head.add(fringe);
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.32;
      const spike = mesh(new THREE.ConeGeometry(0.055, 0.2, 6), hairMat, Math.sin(a) * 0.14, 0.38, -0.02 - Math.cos(a) * 0.04);
      spike.rotation.x = -0.45;
      spike.rotation.z = -a * 0.7;
      head.add(spike);
    }
    // headphones around the neck for streetwear flavour
    const hp = mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 18, Math.PI), mat(0x222831), 0, 0.12, 0);
    hp.rotation.z = 0;
    head.add(hp);
    head.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, Q.seg(10)), mat(0xffb703), 0.22, 0.12, 0).rotateZ(Math.PI / 2));
    head.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, Q.seg(10)), mat(0xffb703), -0.22, 0.12, 0).rotateZ(Math.PI / 2));

    // hoodie details
    const hood = mesh(sphere(0.17), top, 0, 0.55, 0.1);
    hood.scale.set(1.35, 0.7, 0.8);
    spine.add(hood);
    for (const sx of [-1, 1]) {
      spine.add(mesh(capsule(0.012, 0.12), mat(0xffffff), sx * 0.06, 0.42, -0.155));
    }
    spine.add(mesh(new THREE.BoxGeometry(0.5 * b, 0.07, 0.31 * b), mat(o.topAccent), 0, 0.12, 0)); // hem
    spine.add(mesh(new THREE.BoxGeometry(0.51 * b, 0.06, 0.31 * b), mat(0xffc928), 0, 0.28, 0)); // chest stripe
    // backpack
    spine.add(mesh(new RoundedBoxGeometry(0.34, 0.42, 0.16, Q.seg(2), 0.05), mat(0xffb703), 0, 0.32, 0.23));
    spine.add(mesh(new RoundedBoxGeometry(0.26, 0.16, 0.06, Q.seg(2), 0.02), mat(0xe58e00), 0, 0.2, 0.32));
    for (const sx of [-1, 1]) {
      spine.add(mesh(new THREE.BoxGeometry(0.05, 0.4, 0.04), mat(0x333a45), sx * 0.14, 0.34, -0.155));
    }
  } else {
    // GUARD: peaked cap, moustache, belt, badge
    const cap = new THREE.Group();
    cap.add(mesh(new THREE.CylinderGeometry(0.235, 0.25, 0.14, Q.seg(16)), mat(0x1f2b4d), 0, 0.3, 0));
    const crown = mesh(sphere(0.24), mat(0x1f2b4d), 0, 0.31, 0);
    crown.scale.set(1, 0.55, 1);
    cap.add(crown);
    const brim = mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.03, 16, 1, false, Math.PI / 2, Math.PI), mat(0x0f1424), 0, 0.235, -0.06);
    cap.add(brim);
    cap.add(mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.03, Q.seg(16)), mat(0xffc928), 0, 0.26, 0)); // gold band
    cap.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, Q.seg(6)), mat(0xffd54a), 0, 0.31, -0.24).rotateX(Math.PI / 2));
    head.add(cap);
    head.add(mesh(sphere(0.2), mat(0x3a2a1c), 0, 0.09, 0.07)); // hair at the back
    // moustache
    const stache = mesh(new RoundedBoxGeometry(0.2, 0.04, 0.04, Q.seg(2), 0.015), mat(0x2b1d14), 0, 0.02, -0.215);
    head.add(stache);
    // jacket details
    spine.add(mesh(new THREE.BoxGeometry(0.52 * b, 0.07, 0.32 * b), mat(0x11162a), 0, 0.08, 0)); // belt
    spine.add(mesh(new THREE.BoxGeometry(0.08, 0.08, 0.02), mat(0xffd54a), 0, 0.08, -0.165)); // buckle
    spine.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, Q.seg(6)), mat(0xffd54a), 0.13, 0.42, -0.155).rotateX(Math.PI / 2)); // badge
    spine.add(mesh(new THREE.BoxGeometry(0.06, 0.34, 0.015), mat(0x8fb4ff), 0, 0.4, -0.153)); // tie/zip
    spine.add(mesh(new THREE.BoxGeometry(0.34 * b, 0.05, 0.31 * b), mat(0xfff200), 0, 0.2, 0)); // hi-vis band
    spine.add(mesh(new THREE.BoxGeometry(0.34 * b, 0.03, 0.31 * b), mat(0xfff200), 0, 0.42, 0));
    spine.add(mesh(new THREE.BoxGeometry(0.4, 0.2, 0.02), mat(0xfff200), 0, 0.33, 0.158)); // back panel
    // collar
    spine.add(mesh(new THREE.BoxGeometry(0.22, 0.05, 0.2), mat(0xffffff), 0, 0.6, -0.02));
  }

  // arms ----------------------------------------------------------------
  const sleeve = o.style === 'guard' ? mat(0x2b3a67) : top;
  function makeArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (0.31 * b + 0.03), 0.52, 0);
    spine.add(shoulder);
    shoulder.add(mesh(sphere(0.085), sleeve, 0, 0, 0));
    shoulder.add(mesh(capsule(0.07, 0.17), sleeve, 0, -0.15, 0));
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.3, 0);
    shoulder.add(elbow);
    elbow.add(mesh(capsule(0.062, 0.15), sleeve, 0, -0.12, 0));
    elbow.add(mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.04, Q.seg(10)), mat(o.style === 'guard' ? 0xfff200 : o.topAccent), 0, -0.2, 0)); // cuff
    elbow.add(mesh(sphere(0.07), skin, 0, -0.28, 0));
    return { shoulder, elbow };
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // legs ----------------------------------------------------------------
  function makeLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.125 * b, -0.04, 0);
    body.add(hip);
    hip.add(mesh(capsule(0.1 * b, 0.28), pants, 0, -0.2, 0));
    const knee = new THREE.Group();
    knee.position.set(0, -0.4, 0);
    hip.add(knee);
    knee.add(mesh(capsule(0.088 * b, 0.26), pants, 0, -0.19, 0));
    const foot = new THREE.Group();
    foot.position.set(0, -0.41, 0);
    knee.add(foot);
    if (o.style === 'guard') {
      foot.add(mesh(new RoundedBoxGeometry(0.17, 0.14, 0.31, Q.seg(2), 0.04), mat(0x15171c), 0, 0.0, -0.05));
      foot.add(mesh(new THREE.BoxGeometry(0.18, 0.04, 0.32), mat(0x000000), 0, -0.07, -0.05));
    } else {
      foot.add(mesh(new RoundedBoxGeometry(0.17, 0.11, 0.32, Q.seg(2), 0.045), mat(o.shoes), 0, -0.005, -0.05));
      foot.add(mesh(new THREE.BoxGeometry(0.18, 0.04, 0.33), mat(o.soles), 0, -0.065, -0.05));
      foot.add(mesh(new THREE.BoxGeometry(0.1, 0.03, 0.1), mat(0xff5a4e), 0, 0.045, -0.12));
    }
    return { hip, knee, foot };
  }
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  return { root, scaleGroup, body, spine, neck, head, armL, armR, legL, legR, torso };
}
