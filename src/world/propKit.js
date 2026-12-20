import * as THREE from 'three';
import { vertexColorMaterial } from '../utils/helpers.js';

/** Small helpers shared by the obstacle / vehicle / rooftop builders. */
const shared = {};
export function once(key, make) {
  if (!shared[key]) shared[key] = make();
  return shared[key];
}

export const vcol = () => vertexColorMaterial();

/** Slightly glossier vertex-colour paint for vehicles and machinery. */
export const paintMat = () =>
  once('paintMat', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.28 }));

export function meshOf(geo, mat = vcol()) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  return m;
}

/** A group holding one merged mesh. */
export function single(key, build, mat) {
  const geo = once(key, build);
  const g = new THREE.Group();
  g.add(meshOf(geo, mat || vcol()));
  return g;
}

export const PAL = {
  olive: 0x5a5d3e,
  oliveDark: 0x44472f,
  sand: 0xa8935f,
  steel: 0x5d6368,
  steelDark: 0x33373a,
  steelLight: 0x8a9096,
  black: 0x1f2021,
  rust: 0x7a4a2c,
  yellow: 0xd9a516,
  red: 0xa8372a,
  white: 0xd8d4c6,
  concrete: 0x9a978d,
  concreteDark: 0x7c7a71,
  orange: 0xd9691e,
  wood: 0x6b4d31,
  woodDark: 0x4a3724,
  canvas: 0x6b7049,
  glass: 0x4c6272,
};
