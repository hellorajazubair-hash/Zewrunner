import * as THREE from 'three';
import { ContactShadow } from '../utils/ContactShadow.js';
import { Q } from '../game/Quality.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mat } from './Humanoid.js';
import { clamp, damp } from '../utils/math.js';

const FUR = 0xe0a45f;
const FUR_DARK = 0x9a5a2a;
const BELLY = 0xf6dcb4;

function m(geo, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}

/** Small cartoon dog (faces -Z) with a four-legged gallop, floppy ears and a wagging tail. */
export class Dog {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.rotation.order = 'YXZ';
    this.pitch = 0; // tilt on a ramp (set by the chase manager)
    this.groundY = 0; // surface under the paws (street, rooftop, ramp)
    this.inner = new THREE.Group(); // scaled for visibility
    this.inner.scale.setScalar(1.25);
    this.group.add(this.inner);

    this.body = new THREE.Group();
    this.body.position.y = 0.36;
    this.inner.add(this.body);

    const fur = mat(FUR);
    const dark = mat(FUR_DARK);
    // torso: capsule along z
    const torsoGeo = new THREE.CapsuleGeometry(0.17, 0.36, Q.seg(4), Q.seg(12));
    torsoGeo.rotateX(Math.PI / 2);
    this.body.add(m(torsoGeo, fur, 0, 0, 0));
    const belly = m(new THREE.SphereGeometry(0.15, Q.seg(10), Q.seg(8)), mat(BELLY), 0, -0.07, -0.02);
    belly.scale.set(1, 0.7, 2);
    this.body.add(belly);
    const saddle = m(new THREE.SphereGeometry(0.15, Q.seg(10), Q.seg(8)), dark, 0, 0.07, 0.07);
    saddle.scale.set(1.05, 0.55, 1.6);
    this.body.add(saddle);
    // collar
    const collar = m(new THREE.TorusGeometry(0.15, 0.025, 6, 16), mat(0xe5484d), 0, 0.02, -0.26);
    this.body.add(collar);
    this.body.add(m(new THREE.SphereGeometry(0.025, Q.seg(6), Q.seg(6)), mat(0xffd54a), 0, -0.12, -0.28));

    // head
    this.head = new THREE.Group();
    this.head.position.set(0, 0.18, -0.36);
    this.body.add(this.head);
    this.head.add(m(new THREE.SphereGeometry(0.15, Q.seg(14), Q.seg(12)), fur, 0, 0.03, 0));
    this.head.add(m(new RoundedBoxGeometry(0.11, 0.085, 0.13, Q.seg(2), 0.03), mat(BELLY), 0, -0.02, -0.15)); // snout
    this.head.add(m(new THREE.SphereGeometry(0.03, Q.seg(8), Q.seg(6)), mat(0x16161c), 0, 0.005, -0.222)); // nose
    this.tongue = m(new THREE.BoxGeometry(0.04, 0.012, 0.07), mat(0xff6b81), 0, -0.07, -0.18);
    this.head.add(this.tongue);
    for (const sx of [-1, 1]) {
      this.head.add(m(new THREE.SphereGeometry(0.035, Q.seg(8), Q.seg(6)), mat(0xffffff), sx * 0.065, 0.075, -0.115));
      this.head.add(m(new THREE.SphereGeometry(0.02, Q.seg(8), Q.seg(6)), mat(0x16161c), sx * 0.065, 0.075, -0.145));
    }
    // floppy ears
    this.ears = [];
    for (const sx of [-1, 1]) {
      const ear = new THREE.Group();
      ear.position.set(sx * 0.11, 0.12, 0.02);
      const flap = m(new RoundedBoxGeometry(0.05, 0.17, 0.1, Q.seg(2), 0.02), dark, 0, -0.07, 0);
      ear.add(flap);
      ear.rotation.z = sx * 0.55;
      this.head.add(ear);
      this.ears.push({ ear, sx });
    }

    // tail
    this.tail = new THREE.Group();
    this.tail.position.set(0, 0.08, 0.3);
    const tailMesh = m(new THREE.CapsuleGeometry(0.03, 0.2, Q.seg(4), Q.seg(8)), dark, 0, 0.1, 0);
    this.tail.add(tailMesh);
    this.tail.rotation.x = 0.7;
    this.body.add(this.tail);

    // legs
    this.legs = [];
    const legPos = [
      [-0.1, -0.2, 'front'],
      [0.1, -0.2, 'front'],
      [-0.1, 0.2, 'back'],
      [0.1, 0.2, 'back'],
    ];
    for (const [lx, lz, kind] of legPos) {
      const piv = new THREE.Group();
      piv.position.set(lx, -0.06, lz);
      piv.add(m(new THREE.CapsuleGeometry(0.045, 0.14, Q.seg(4), Q.seg(8)), fur, 0, -0.1, 0));
      piv.add(m(new THREE.SphereGeometry(0.055, Q.seg(8), Q.seg(6)), mat(BELLY), 0, -0.21, -0.015));
      this.body.add(piv);
      this.legs.push({ piv, kind, side: Math.sign(lx) });
    }

    this.phase = 0;
    this.lastLeap = 0;
    scene.add(this.group);
    this.blob = new ContactShadow(scene, 0.8, 1.5);
  }

  update(dt, x, y, z, mode, speed) {
    this.group.position.set(x, y, z);
    this.group.rotation.x = this.pitch;
    this.blob.update(this.group, this.groundY);
    const gallop = mode === 'run' ? 1 : 0;
    this.phase += (15 + speed * 0.14) * dt * (speed < 0.5 ? 0.3 : 1);
    const p = this.phase;
    const airborne = mode === 'jump' ? 1 : 0;
    this.lastLeap = damp(this.lastLeap, airborne, 18, dt);
    const leap = this.lastLeap;
    for (const leg of this.legs) {
      const off = leg.kind === 'front' ? 0 : Math.PI;
      const stagger = leg.side * 0.35;
      const run = Math.sin(p + off + stagger) * 0.95;
      const stretch = leg.kind === 'front' ? 1.05 : -1.05;
      leg.piv.rotation.x = run * (1 - leap) * gallop + stretch * leap + (gallop ? 0 : run * (1 - leap));
    }
    this.body.position.y = 0.36 + Math.abs(Math.sin(p)) * 0.07 * (1 - leap) + leap * 0.03;
    this.body.rotation.x = Math.sin(p + 0.8) * 0.12 * (1 - leap) - leap * 0.2;
    this.head.rotation.x = -Math.sin(p + 0.8) * 0.12 + 0.05;
    this.tail.rotation.z = Math.sin(p * 0.9) * 0.6;
    this.tail.rotation.x = 0.8 + Math.sin(p * 1.4) * 0.15;
    for (const e of this.ears) {
      e.ear.rotation.z = e.sx * (0.55 + clamp(Math.sin(p * 1.1 + 0.5), -1, 1) * 0.25 + leap * 0.3);
      e.ear.rotation.x = 0.15 + Math.sin(p) * 0.25;
    }
    this.tongue.rotation.x = Math.sin(p * 1.1) * 0.3;
  }
}
