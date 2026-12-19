import * as THREE from 'three';

/**
 * Graphics settings. The game always runs at the highest quality: full
 * device pixel ratio (up to 2x), large soft shadow maps, anti-aliasing,
 * high geometry tessellation and bump maps.
 */
export const Q = {
  name: 'high',
  dpr: 2,
  shadow: 4096,
  soft: true,
  aa: true,
  detail: 1.7,
  bump: true,
  envI: 0.7,
  shadowType: THREE.PCFSoftShadowMap,
  /** scale a tessellation segment count by the detail factor */
  seg(n) {
    return Math.min(36, Math.max(3, Math.round(n * this.detail)));
  },
};
