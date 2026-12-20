import * as THREE from 'three';

let tex = null;
let geo = null;
const mats = new Map();

function texture() {
  if (tex) return tex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  gr.addColorStop(0, 'rgba(0,0,0,0.85)');
  gr.addColorStop(0.55, 'rgba(0,0,0,0.38)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  tex = new THREE.CanvasTexture(c);
  return tex;
}

/**
 * Soft dark blob on the ground: a cheap ambient-occlusion stand-in that grounds
 * characters and props. It shrinks and fades as its owner leaves the ground.
 */
export class ContactShadow {
  constructor(scene, w, d, opacity = 0.55) {
    if (!geo) {
      geo = new THREE.PlaneGeometry(1, 1);
      geo.rotateX(-Math.PI / 2);
    }
    const key = opacity;
    if (!mats.has(key)) {
      mats.set(key, new THREE.MeshBasicMaterial({ map: texture(), transparent: true, depthWrite: false, opacity, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    }
    this.mesh = new THREE.Mesh(geo, mats.get(key));
    this.w = w;
    this.d = d;
    this.mesh.renderOrder = 1;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  /** follow an object that moves in x/y/z; `groundY` is the surface it is above (street, rooftop, ramp) */
  update(obj, groundY = 0) {
    const lift = Math.min(1, Math.max(0, obj.position.y - groundY) / 2.4);
    const k = 1 - lift * 0.45;
    this.mesh.position.set(obj.position.x, groundY + 0.045, obj.position.z);
    this.mesh.scale.set(this.w * k, 1, this.d * k);
    this.mesh.visible = obj.visible;
  }
}
