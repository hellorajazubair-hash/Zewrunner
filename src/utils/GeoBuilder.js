import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

/**
 * Collects primitive shapes with per-vertex colours and merges them into a
 * single BufferGeometry – one draw call for a whole prop / building / vehicle.
 */
export class GeoBuilder {
  constructor() {
    this.list = [];
  }

  add(geo, color, x = 0, y = 0, z = 0, o) {
    o = o || {};
    if (geo.index) {
      const flat = geo.toNonIndexed();
      geo.dispose();
      geo = flat;
    }
    _e.set(o.rx || 0, o.ry || 0, o.rz || 0);
    _q.setFromEuler(_e);
    _p.set(x, y, z);
    _s.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
    _m.compose(_p, _q, _s);
    geo.applyMatrix4(_m);
    _c.set(color);
    const n = geo.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = _c.r;
      arr[i * 3 + 1] = _c.g;
      arr[i * 3 + 2] = _c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    this.list.push(geo);
    return this;
  }

  /** Box by centre + size. */
  box(w, h, d, x, y, z, color, o) {
    return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, o);
  }

  /** Box by min/max extents – handy for architecture. */
  bx(x0, x1, y0, y1, z0, z1, color) {
    return this.box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, color);
  }

  cyl(rt, rb, h, x, y, z, color, seg = 8, o) {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y, z, o);
  }

  sph(r, x, y, z, color, o, ws = 8, hs = 6) {
    return this.add(new THREE.SphereGeometry(r, ws, hs), color, x, y, z, o);
  }

  ico(r, x, y, z, color, o) {
    return this.add(new THREE.IcosahedronGeometry(r, 0), color, x, y, z, o);
  }

  cone(r, h, x, y, z, color, seg = 8, o) {
    return this.add(new THREE.ConeGeometry(r, h, seg), color, x, y, z, o);
  }

  torus(r, tube, x, y, z, color, o, arc = Math.PI * 2) {
    return this.add(new THREE.TorusGeometry(r, tube, 6, 16, arc), color, x, y, z, o);
  }

  build() {
    const g = mergeGeometries(this.list, false);
    this.list.forEach((geo) => geo.dispose());
    this.list = [];
    g.computeBoundingSphere();
    return g;
  }
}
