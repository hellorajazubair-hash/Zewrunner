import * as THREE from 'three';
import { CONFIG } from '../game/GameConfig.js';
import { SEGMENT_LENGTH, FENCE_X } from './Track.js';

/**
 * Repeating environmental banners.
 *
 * The artwork (public/Characters/Banners, listed in CONFIG.banners.files) is used exactly as supplied:
 * one shared texture + one shared material per image, one shared unit plane. A banner is only ever
 * a scaled plane, so aspect ratios are preserved (size comes from the image's own width / height).
 *
 *  - Fence + house-wall banners are "slots" owned by a world segment. A BannerSet (three
 *    InstancedMeshes per segment, one per image) draws them, so the whole world costs 3 draw calls per
 *    segment instead of one per banner. Slots travel with the segment, so recycling the segment
 *    recycles its banners; nothing is created or destroyed while the game runs.
 *  - Obstacle banners are one plane per eligible obstacle mesh, shown on a random share of spawns.
 *
 * Images are dealt out in sequence per row ("chain"), nearest banner first, so neighbouring banners
 * always differ and the order carries on across segment recycling.
 */
const B = CONFIG.banners;
const BASE = import.meta.env?.BASE_URL ?? './'; // (optional chaining keeps the module importable from plain Node test scripts)
const DEFAULT_ASPECT = 16 / 9;
const SET_CAPACITY = 48; // fence (12) + house walls of the visible variant, per image

const lib = {
  ready: false,
  geo: null,
  mats: [],
  tex: [],
  aspect: [],
  seq: Object.create(null),
  listeners: new Set(),
  aniso: 8,
};

function init() {
  if (lib.ready) return;
  lib.ready = true;
  lib.geo = new THREE.PlaneGeometry(1, 1);
  const loader = new THREE.TextureLoader();
  B.files.forEach((file, i) => {
    // Lambert: matte printed vinyl, lit by the scene's lights, and cheaper per pixel than PBR
    const mat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      emissive: 0xffffff, // keeps the artwork legible in the hazy light without changing the scene lighting
      emissiveIntensity: B.glow,
      polygonOffset: true, // never z-fights with the wall / post it hangs on
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    mat.visible = false; // until the picture has loaded
    lib.mats.push(mat);
    lib.aspect.push(DEFAULT_ASPECT);
    loader.load(
      `${BASE}${encodeURI(`${B.folder}/${file}`)}`,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = lib.aniso;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        lib.tex[i] = tex;
        lib.aspect[i] = tex.image.width / tex.image.height;
        mat.map = tex;
        mat.emissiveMap = tex;
        mat.visible = true;
        mat.needsUpdate = true;
        if (lib.renderer) lib.renderer.initTexture(tex); // upload now, not on the first frame it is seen
        lib.listeners.forEach((fn) => fn());
      },
      undefined,
      () => console.warn(`[Zewrunner] banner not found: ${file}`),
    );
  });
}

/** Next image index for a row: images rotate in order, so neighbours differ. */
function nextIndex(chain) {
  const n = lib.mats.length;
  const k = (lib.seq[chain] = (lib.seq[chain] || 0) + 1) - 1;
  return k % n;
}

/** Fit an image of `aspect` into maxW x maxH without distorting it. */
function fit(aspect, maxW, maxH) {
  const h = Math.min(maxH, maxW / aspect);
  return [h * aspect, h];
}

export const Banners = {
  get enabled() {
    return B.enabled && B.files.length > 0;
  },

  /** Call once with the renderer: sharper filtering + early texture upload. */
  prepare(renderer) {
    if (!this.enabled) return;
    lib.renderer = renderer;
    lib.aniso = Math.min(B.anisotropy, renderer.capabilities.getMaxAnisotropy());
    init();
    lib.tex.forEach((t) => {
      t.anisotropy = lib.aniso;
      renderer.initTexture(t);
    });
  },

  /** Release GPU resources (the game never needs this at runtime; provided for completeness). */
  dispose() {
    lib.tex.forEach((t) => t.dispose());
    lib.mats.forEach((m) => m.dispose());
    lib.geo?.dispose();
    lib.tex.length = lib.mats.length = lib.aspect.length = 0;
    lib.listeners.clear();
    lib.ready = false;
  },
};

/* ------------------------------------------------------------------ slots */

/**
 * A banner slot (plain data, so it survives Object3D.clone): position in segment space, yaw, and the
 * box the artwork must fit in. `yTop` hangs it from a height, `yC` centres it on one.
 */
export function slot(chain, x, z, ry, maxW, maxH, { yC, yTop } = {}) {
  return { chain, x, z, ry, maxW, maxH, yC, yTop };
}

const FENCE_PITCH = 5; // posts are 5 m apart (Track.js)

/** Banners hung on the road side of every fence post, both sides of the track. Same for every segment. */
export function fenceSlots() {
  const out = [];
  const h = SEGMENT_LENGTH / 2;
  for (const s of [1, -1]) {
    const x = s * (FENCE_X - B.fenceInset);
    const ry = s > 0 ? -Math.PI / 2 : Math.PI / 2; // face the road
    for (let z = h - 2.5; z > -h; z -= FENCE_PITCH) {
      out.push(slot(s > 0 ? 'FR' : 'FL', x, z, ry, FENCE_PITCH - B.fenceGap, B.fenceMaxHeight, { yTop: B.fenceTop }));
    }
  }
  return out; // chains are ordered nearest (+z) first
}

/* -------------------------------------------------------------- BannerSet */

const _o = new THREE.Object3D();

/** The banners of one world segment: 3 InstancedMeshes (one per image). */
export class BannerSet {
  constructor(parent) {
    this.slots = [];
    this.meshes = [];
    if (!Banners.enabled) return;
    init();
    for (const mat of lib.mats) {
      const im = new THREE.InstancedMesh(lib.geo, mat, SET_CAPACITY);
      im.count = 0;
      im.frustumCulled = false; // a handful of quads; culling them separately costs more than drawing
      im.castShadow = false;
      im.receiveShadow = false;
      parent.add(im);
      this.meshes.push(im);
    }
    lib.listeners.add(() => this.set(this.slots)); // image sizes are known once loaded
  }

  /** Lay out `slots` (grouped by chain, nearest first) and deal the images out in sequence. */
  set(slots) {
    this.slots = slots;
    if (!this.meshes.length) return;
    const used = this.meshes.map(() => 0);
    for (const s of slots) {
      const k = nextIndex(s.chain);
      const i = used[k];
      if (i >= SET_CAPACITY) continue;
      used[k]++;
      const [w, h] = fit(lib.aspect[k], s.maxW, s.maxH);
      _o.position.set(s.x, s.yTop !== undefined ? s.yTop - h / 2 : s.yC, s.z);
      _o.rotation.set(0, s.ry, 0);
      _o.scale.set(w, h, 1);
      _o.updateMatrix();
      this.meshes[k].setMatrixAt(i, _o.matrix);
    }
    this.meshes.forEach((m, k) => {
      m.count = used[k];
      m.instanceMatrix.needsUpdate = true;
    });
  }
}

/* -------------------------------------------------------------- obstacles */

/**
 * Obstacles that have a broad, flat face toward the player. `z` is where that face is (local
 * space), the banner floats 2 cm in front of it. Purely visual: hitboxes are untouched.
 */
const OBSTACLE_FACES = {
  container: { z: 3.1, y: 1.3, w: 1.8 }, // painted doors
  containerStack: { z: 3.1, y: 1.3, w: 1.8 }, // doors of the lower container
  woodWall: { z: 0.17, y: 1.25, w: 1.9 }, // plank wall, over the cross rails
  metalBarricade: { z: 0.13, y: 1.65, w: 1.9 }, // steel plate above the hazard stripes
  shed1: { z: 5.2, y: 1.35, w: 1.7 }, // gable end of the long huts
  shed2: { z: 10.6, y: 1.35, w: 1.7 },
  shed3: { z: 16.0, y: 1.35, w: 1.7 },
};

/** Add a (hidden) banner plane to an obstacle mesh if its shape suits one. */
export function attachObstacleBanner(group, type) {
  const f = OBSTACLE_FACES[type];
  if (!f || !Banners.enabled) return;
  init();
  const m = new THREE.Mesh(lib.geo, lib.mats[0]);
  m.position.set(0, f.y, f.z + 0.02);
  m.castShadow = false;
  m.visible = false;
  m.userData.face = f;
  group.add(m);
  group.userData.banner = m;
}

/** Called every time a pooled obstacle is (re)used: a random share of them carry a banner. */
export function dressObstacle(group) {
  const m = group.userData.banner;
  if (!m) return;
  if (Math.random() >= B.obstacleChance) {
    m.visible = false;
    return;
  }
  const k = nextIndex('OBS');
  m.material = lib.mats[k];
  const [w, h] = fit(lib.aspect[k], m.userData.face.w, 99);
  m.scale.set(w, h, 1);
  m.visible = true;
}
