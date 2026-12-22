// Central tuning values for Zewrunner.
// World convention: the player stays at z = 0 facing -Z; the world scrolls toward +Z.

export const CONFIG = {
  laneX: [-2.6, 0, 2.6],

  speed: {
    start: 19, // m/s at the beginning of a run
    max: 58, // hard cap, reached deep into the EXTREME tier (see game/Difficulty.js for the curve)
    intro: 1.6, // seconds to accelerate from standstill at run start
    menu: 7, // scrolling speed behind the main menu
  },

  player: {
    jumpHeight: 2.3,
    jumpUpTime: 0.4, // time to reach the apex
    fastFall: 3.4, // gravity multiplier when pressing down in the air
    slideTime: 0.85,
    laneRate: 17, // exponential smoothing rate for lane changes
    standHeight: 1.8,
    slideHeight: 0.8,
    halfW: 0.27,
    halfD: 0.35,
    jumpBuffer: 0.14,
    stepUp: 0.5, // ramps / low ledges the runner walks up without jumping
    coyote: 0.09, // jump still works this long after running off an edge
    stumbleTime: 0.75,
  },

  spawn: {
    ahead: 140, // patterns appear this far ahead
    behind: 16, // objects are recycled once this far behind the player
  },

  chase: {
    start: 12, // starting pressure (0-100)
    hit: 52, // pressure added by a head-on collision (two quick hits = caught)
    sideHit: 20, // pressure added by clipping a side
    decay: 3, // pressure lost per second
    max: 100,
    farDist: 3.9, // guard distance behind the runner at 0 pressure
    nearDist: 2.3, // guard distance at max pressure
    invulnerable: 1.0, // seconds of invulnerability after a hit
  },

  powerUps: {
    magnetTime: 8,
    magnetRadius: 9,
    interval: 380, // minimum metres between power-ups
  },

  score: {
    perCoin: 10,
  },

  camera: {
    fov: 60,
    height: 4.5,
    back: 8.6,
    lookY: 1.1,
    lookZ: -6,
    menuPos: [1.7, 1.6, -7.4],
    menuLook: [0.3, 0.75, 3],
    transition: 1.5,
  },

  /** Repeating environmental banners (src/world/Banners.js). All lengths in metres. */
  banners: {
    enabled: true,
    folder: 'Characters/Banners', // under public/
    files: ['Banner (1).jpeg', 'Banner (2).jpeg', 'Banner (3).jpeg'], // used in this order, then repeated
    fenceGap: 0.9, // visible gap between neighbouring fence banners (posts are 5 m apart)
    fenceTop: 3.35, // banners hang from just under the post tops
    fenceMaxHeight: 2.3,
    fenceInset: 0.27, // distance in front of the fence line, so they hang clear of wires and insulators
    wallGap: 0.45, // gap between neighbouring banners on a house wall
    obstacleChance: 0.5, // share of eligible obstacles (containers, plank walls, barricades, long huts) that get one
    glow: 0.3, // emissive lift that keeps the artwork readable in the hazy lighting
    anisotropy: 8,
  },
};

export const COLORS = {
  fog: 0xcbd2d8,
  skyTop: '#8da1b3',
  skyMid: '#aebdca',
  skyHorizon: '#cbd2d8',
};
