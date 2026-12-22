import * as THREE from 'three';
import { buildTrackGeometry, createTrackMesh, createRoadMesh, SEGMENT_LENGTH } from './Track.js';
import { buildVariant, VARIANT_COUNT } from './Environment.js';
import { pick, rand } from '../utils/math.js';
import { BannerSet, fenceSlots } from './Banners.js';

const SEGMENT_COUNT = 9;
const RECYCLE_Z = SEGMENT_LENGTH / 2 + 22; // segment centre beyond this z is recycled

/**
 * Endless world: a ring of reusable segments that scroll toward the camera and
 * are re-used ahead of the player once they pass behind it. No objects are
 * created or destroyed while the game runs.
 */
export class World {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.trackGeo = buildTrackGeometry();
    this.segments = [];
    this.fenceSlots = fenceSlots(); // the same on every segment: a banner on each fence post, both sides

    // Pre-build every decor variant once per side, then clone cheaply per segment.
    const templates = { left: [], right: [] };
    for (let i = 0; i < VARIANT_COUNT; i++) {
      templates.left.push(buildVariant(i, -1));
      templates.right.push(buildVariant(i, 1));
    }

    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const root = new THREE.Group();
      root.add(createRoadMesh(i, SEGMENT_COUNT));
      root.add(createTrackMesh(this.trackGeo));
      const left = templates.left.map((t) => this._instance(t, root));
      const right = templates.right.map((t) => this._instance(t, root));
      const seg = { root, left, right, li: -1, ri: -1, banners: new BannerSet(root) };
      root.position.z = 18 - i * SEGMENT_LENGTH;
      this.group.add(root);
      this.segments.push(seg);
    }
    // Choose initial variants avoiding immediate repeats
    this.segments.forEach((seg, i) => this._assignVariants(seg, i === 0 ? 1 : null));

    this._buildSky();
    this.time = 0;
  }

  _instance(template, root) {
    const clone = template.clone(true);
    clone.visible = false;
    root.add(clone);
    return clone;
  }

  _assignVariants(seg, forceLeft = null) {
    const prevLeft = seg.li;
    const prevRight = seg.ri;
    let li;
    let ri;
    do {
      li = forceLeft ?? Math.floor(Math.random() * VARIANT_COUNT);
    } while (li === this.lastLeft && forceLeft === null);
    do {
      ri = Math.floor(Math.random() * VARIANT_COUNT);
    } while (ri === this.lastRight);
    if (prevLeft >= 0) seg.left[prevLeft].visible = false;
    if (prevRight >= 0) seg.right[prevRight].visible = false;
    seg.left[li].visible = true;
    seg.right[ri].visible = true;
    seg.li = li;
    seg.ri = ri;
    // banners travel with the segment: fence rows + the house walls of the right-hand variant now showing
    seg.banners.set(this.fenceSlots.concat(seg.right[ri].userData.bannerSlots || []));
    this.lastLeft = li;
    this.lastRight = ri;
  }

  _buildSky() {
    // Distant compound on the horizon: low barracks, watchtowers, smokestacks and
    // bare trees, all tinted toward the haze colour (fog is off for these).
    this.sky = new THREE.Group();
    const mat = (c) => new THREE.MeshBasicMaterial({ color: c, fog: false });
    const tints = [0xb3bcc4, 0xa8b1ba, 0xbcc4cb];
    const box = new THREE.BoxGeometry(1, 1, 1);
    const prism = new THREE.CylinderGeometry(0.72, 0.72, 1, 3); // triangular roofs
    prism.rotateZ(Math.PI / 2);
    prism.rotateY(Math.PI / 2);

    const Z0 = 300;
    for (let i = 0; i < 44; i++) {
      const w = rand(10, 24);
      const h = rand(3.5, 6);
      const d = rand(8, 16);
      const x = -330 + i * 15 + rand(-5, 5);
      if (Math.abs(x) < 20) continue; // keep the vanishing point open like the photo
      const c = pick(tints);
      const body = new THREE.Mesh(box, mat(c));
      body.scale.set(w, h, d);
      body.position.set(x, h / 2 - 1, -(Z0 + rand(0, 70)));
      const roof = new THREE.Mesh(prism, mat(0x9ea6ae));
      roof.scale.set(w * 1.02, d * 0.38, d);
      roof.position.set(body.position.x, h + 0.3, body.position.z);
      roof.rotation.y = 0;
      this.sky.add(body, roof);
    }
    // watchtowers
    for (const x of [-95, -40, 55, 120, -190, 210]) {
      const z = -(Z0 + rand(10, 60));
      const c = mat(0x9ea8b1);
      const legs = new THREE.Mesh(box, c);
      legs.scale.set(3, 17, 3);
      legs.position.set(x, 8, z);
      const cab = new THREE.Mesh(box, c);
      cab.scale.set(7, 4, 7);
      cab.position.set(x, 19, z);
      const top = new THREE.Mesh(new THREE.ConeGeometry(5.4, 3, 4), mat(0x98a2ab));
      top.position.set(x, 22.5, z);
      top.rotation.y = Math.PI / 4;
      this.sky.add(legs, cab, top);
    }
    // smokestacks with drifting smoke
    this.smoke = [];
    const puffMat = new THREE.MeshBasicMaterial({ color: 0xb4bbc0, transparent: true, opacity: 0.55, fog: false, depthWrite: false });
    const puff = new THREE.IcosahedronGeometry(1, 1);
    for (const [x, h] of [[-30, 48], [32, 56], [-120, 42], [150, 50]]) {
      const z = -(Z0 + 40 + Math.abs(x) * 0.1);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.4, h, 10), mat(0xa6a39f));
      st.position.set(x, h / 2 - 1, z);
      this.sky.add(st);
      for (let k = 0; k < 6; k++) {
        const m = new THREE.Mesh(puff, puffMat);
        m.userData = { base: new THREE.Vector3(x, h + 2, z), k, drift: rand(0.8, 1.4) };
        this.sky.add(m);
        this.smoke.push(m);
      }
    }
    // bare trees in the mist: thin trunks with a few forked branches
    const trunkMat = mat(0x939ba2);
    for (let i = 0; i < 40; i++) {
      const x = rand(-280, 280);
      if (Math.abs(x) < 25) continue;
      const z = -rand(250, 335);
      const hgt = rand(9, 16);
      const t = new THREE.Mesh(box, trunkMat);
      t.scale.set(0.6, hgt, 0.6);
      t.position.set(x, hgt / 2 - 1, z);
      this.sky.add(t);
      for (let k = 0; k < 4; k++) {
        const br = new THREE.Mesh(box, trunkMat);
        const len = rand(3, 6);
        br.scale.set(0.3, len, 0.3);
        br.position.set(x + (k % 2 ? 1 : -1) * len * 0.3, hgt * (0.55 + k * 0.1), z);
        br.rotation.z = (k % 2 ? -1 : 1) * rand(0.5, 0.9);
        this.sky.add(br);
      }
    }
    this.scene.add(this.sky);
  }

  /** Move the world toward the player by speed*dt and animate details. */
  update(dt, speed) {
    const dz = speed * dt;
    for (const seg of this.segments) seg.root.position.z += dz;
    // the front edge is measured after the move, so recycled segments butt up against it exactly
    // (fence posts, and the banners hung on them, keep an even pitch across segment seams)
    let front = Infinity;
    for (const seg of this.segments) front = Math.min(front, seg.root.position.z);
    for (const seg of this.segments) {
      if (seg.root.position.z > RECYCLE_Z) {
        seg.root.position.z = front - SEGMENT_LENGTH;
        front = seg.root.position.z;
        this._assignVariants(seg);
      }
    }

    // ambient animation: slowly rising smoke columns on the horizon
    this.time += dt;
    for (const m of this.smoke) {
      const { base, k, drift } = m.userData;
      const t = ((this.time * 0.06 * drift + k / 6) % 1);
      m.position.set(base.x + t * 38, base.y + t * 30, base.z);
      m.scale.setScalar(4 + t * 14);
      m.material.opacity = 0.55;
    }
  }
}
