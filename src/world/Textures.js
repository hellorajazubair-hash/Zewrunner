import * as THREE from 'three';
import { COLORS } from '../game/GameConfig.js';

// All textures are drawn procedurally on canvases – no external assets needed.

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function toTexture(c, repeat = false, aniso = 4) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Small seeded PRNG so every texture variant is reproducible. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ sky */
/** Overcast backdrop with big soft cumulus clouds, like the reference image. */
export function makeSkyTexture() {
  const W = 1024;
  const H = 512;
  const [c, g] = canvas(W, H);
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, COLORS.skyTop);
  grad.addColorStop(0.2, COLORS.skyMid);
  grad.addColorStop(0.38, COLORS.skyHorizon);
  grad.addColorStop(1, COLORS.skyHorizon);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  const r = rng(77);
  const puff = (x, y, rad, a, col) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(${col},${a})`);
    gr.addColorStop(0.55, `rgba(${col},${a * 0.7})`);
    gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  };
  const cloud = (cx, cy, s, n = 16) => {
    // grey underside first, bright tops after
    for (let i = 0; i < n; i++) {
      const x = cx + (r() - 0.5) * 230 * s;
      const y = cy + 18 * s + (r() - 0.3) * 30 * s;
      puff(x, y, (36 + r() * 34) * s, 0.5, '168,180,192');
    }
    for (let i = 0; i < n * 1.5; i++) {
      const x = cx + (r() - 0.5) * 220 * s;
      const hump = 1 - Math.abs(x - cx) / (125 * s);
      const y = cy - Math.max(0, hump) * 30 * s + (r() - 0.5) * 26 * s;
      puff(x, y, (30 + r() * 38) * s, 0.92, '250,251,252');
    }
  };
  // large clouds on both sides (the middle stays open like the photo)
  cloud(150, 105, 1.5);
  cloud(850, 120, 1.7);
  cloud(500, 62, 0.8, 9);
  cloud(330, 190, 0.7, 8);
  cloud(720, 205, 0.6, 7);
  cloud(980, 40, 0.8, 8);
  cloud(20, 220, 0.8, 8);
  // thin grey haze band near the horizon
  const haze = g.createLinearGradient(0, H * 0.3, 0, H * 0.45);
  haze.addColorStop(0, 'rgba(214,220,225,0)');
  haze.addColorStop(1, 'rgba(214,220,225,0.7)');
  g.fillStyle = haze;
  g.fillRect(0, H * 0.3, W, H * 0.15);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------------ mud */
const MUD_W = 512;
const MUD_SEG_H = 768; // one 20 m x 30 m segment

let mudCache = null;
let mudRough = null;

/**
 * Muddy yard: churned brown earth, wheel ruts, pebbles, yellowed grass at the
 * edges and shallow puddles reflecting the grey sky. Seamless along z so
 * segments join without a visible seam.
 */
export function getMudTextures(count = 9) {
  if (mudCache && mudCache.length === count) return mudCache;
  const MUD_H = MUD_SEG_H * count;
  const [c, g] = canvas(MUD_W, MUD_H);
  const [rc, rg] = canvas(MUD_W, MUD_H); // roughness: wet puddles are glossy, mud is matte
  rg.fillStyle = '#e6e6e6';
  rg.fillRect(0, 0, MUD_W, MUD_H);
  const r = rng(1234);
  const R = (a, b) => a + r() * (b - a);

  // draws a shape and its wrapped copy at +-height so z stays seamless
  const wrapY = (y, rad, fn) => {
    fn(y);
    if (y - rad < 0) fn(y + MUD_H);
    if (y + rad > MUD_H) fn(y - MUD_H);
  };

  g.fillStyle = '#76593f';
  g.fillRect(0, 0, MUD_W, MUD_H);

  const mudCols = ['#86694a', '#6a4f37', '#7b6044', '#5d4630', '#8f7352', '#6f553b'];
  for (let i = 0; i < 520 * count; i++) {
    const x = R(0, MUD_W);
    const y = R(0, MUD_H);
    const rad = R(6, 46);
    const col = mudCols[Math.floor(r() * mudCols.length)];
    g.globalAlpha = R(0.1, 0.3);
    wrapY(y, rad, (yy) => {
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(x, yy, rad, rad * R(0.4, 0.9), R(0, 3), 0, Math.PI * 2);
      g.fill();
    });
  }
  g.globalAlpha = 1;

  // packed earth bands under the three lanes (x = -2.6, 0, 2.6 of a 20 m wide plane)
  for (const lx of [-2.6, 0, 2.6]) {
    const x = ((lx + 10) / 20) * MUD_W;
    const w = (2.0 / 20) * MUD_W;
    const gr = g.createLinearGradient(x - w, 0, x + w, 0);
    gr.addColorStop(0, 'rgba(160,132,96,0)');
    gr.addColorStop(0.5, 'rgba(160,132,96,0.17)');
    gr.addColorStop(1, 'rgba(160,132,96,0)');
    g.fillStyle = gr;
    g.fillRect(x - w, 0, w * 2, MUD_H);
  }

  // wheel ruts (sinusoid with an integer number of periods → seamless)
  for (let k = 0; k < 6 + count; k++) {
    const x0 = R(60, MUD_W - 60);
    const amp = R(4, 16);
    const per = count * (1 + Math.floor(r() * 3));
    const ph = R(0, 6.28);
    g.strokeStyle = `rgba(48,34,22,${R(0.18, 0.34)})`;
    g.lineWidth = R(3, 7);
    g.beginPath();
    for (let y = 0; y <= MUD_H; y += 8) {
      const x = x0 + Math.sin((y / MUD_H) * per * Math.PI * 2 + ph) * amp;
      if (y === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    g.strokeStyle = 'rgba(150,122,88,0.16)';
    g.lineWidth = 2;
    g.stroke();
  }

  // dry grass at both edges, fading into the surrounding field colour
  const grassCols = ['#8a8450', '#7a7a46', '#9a8d55', '#6f7241'];
  for (let i = 0; i < 260 * count; i++) {
    const left = r() < 0.5;
    const x = left ? R(0, MUD_W * 0.2) : R(MUD_W * 0.8, MUD_W);
    const y = R(0, MUD_H);
    const rad = R(8, 30);
    g.globalAlpha = R(0.18, 0.45);
    wrapY(y, rad, (yy) => {
      g.fillStyle = grassCols[Math.floor(r() * grassCols.length)];
      g.beginPath();
      g.ellipse(x, yy, rad, rad * R(0.5, 1), R(0, 3), 0, Math.PI * 2);
      g.fill();
    });
  }
  g.globalAlpha = 1;
  for (const left of [true, false]) {
    const gr = left ? g.createLinearGradient(0, 0, MUD_W * 0.2, 0) : g.createLinearGradient(MUD_W, 0, MUD_W * 0.8, 0);
    gr.addColorStop(0, 'rgba(116,112,76,1)');
    gr.addColorStop(1, 'rgba(116,112,76,0)');
    g.fillStyle = gr;
    g.fillRect(left ? 0 : MUD_W * 0.8, 0, MUD_W * 0.2, MUD_H);
  }
  // sparse grass blades near the edge
  g.lineWidth = 1.4;
  for (let i = 0; i < 700 * count; i++) {
    const left = r() < 0.5;
    const x = left ? R(0, MUD_W * 0.28) : R(MUD_W * 0.72, MUD_W);
    const y = R(0, MUD_H);
    g.strokeStyle = grassCols[Math.floor(r() * grassCols.length)];
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + R(-3, 3), y - R(4, 10));
    g.stroke();
  }

  // pebbles
  for (let i = 0; i < 420 * count; i++) {
    const x = R(0, MUD_W);
    const y = R(0, MUD_H);
    const rad = R(1, 3.6);
    g.fillStyle = 'rgba(40,28,18,0.45)';
    g.beginPath();
    g.ellipse(x + 1, y + 1.4, rad, rad * 0.7, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = ['#a39a8c', '#8c8478', '#b3a898', '#7b7468'][Math.floor(r() * 4)];
    g.beginPath();
    g.ellipse(x, y, rad, rad * 0.75, 0, 0, Math.PI * 2);
    g.fill();
  }

  // puddles
  const puddles = [];
  const nP = 5 * count;
  for (let i = 0; i < nP; i++) {
    puddles.push({ x: R(70, MUD_W - 70), y: (i + R(0.1, 0.9)) * (MUD_H / nP), rx: R(26, 78), ry: R(10, 28), rot: R(-0.25, 0.25) });
  }
  for (const p of puddles) {
    wrapY(p.y, p.rx, (yy) => {
      // glossy water in the roughness map
      rg.fillStyle = '#8a8a8a';
      rg.beginPath();
      rg.ellipse(p.x, yy, p.rx * 1.14, p.ry * 1.22, p.rot, 0, Math.PI * 2);
      rg.fill();
      rg.fillStyle = '#161616';
      rg.beginPath();
      rg.ellipse(p.x, yy, p.rx * 0.97, p.ry * 0.97, p.rot, 0, Math.PI * 2);
      rg.fill();
      // dark wet rim
      g.fillStyle = 'rgba(46,34,24,0.55)';
      g.beginPath();
      g.ellipse(p.x, yy, p.rx * 1.14, p.ry * 1.22, p.rot, 0, Math.PI * 2);
      g.fill();
      // sky reflection
      const gr = g.createLinearGradient(0, yy - p.ry, 0, yy + p.ry);
      gr.addColorStop(0, '#c4ced6');
      gr.addColorStop(0.5, '#9fadb9');
      gr.addColorStop(1, '#7c8a96');
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(p.x, yy, p.rx, p.ry, p.rot, 0, Math.PI * 2);
      g.fill();
      // brighter cloud streaks + dirty islands
      g.fillStyle = 'rgba(235,241,246,0.55)';
      g.beginPath();
      g.ellipse(p.x - p.rx * 0.15, yy - p.ry * 0.25, p.rx * 0.55, p.ry * 0.28, p.rot, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(92,72,52,0.8)';
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.ellipse(p.x + R(-0.7, 0.7) * p.rx, yy + R(-0.5, 0.5) * p.ry, R(2, 6), R(1.5, 3.5), 0, 0, Math.PI * 2);
        g.fill();
      }
    });
  }

  // The ring of segments is cyclic and ordered by decreasing z, so slice i sits
  // directly below slice i+1 on the canvas (canvas top = far end).
  mudCache = [];
  mudRough = [];
  for (let i = 0; i < count; i++) {
    const [sc, sg] = canvas(MUD_W, MUD_SEG_H);
    const band = count - 1 - i;
    sg.drawImage(c, 0, band * MUD_SEG_H, MUD_W, MUD_SEG_H, 0, 0, MUD_W, MUD_SEG_H);
    const [rsc, rsg] = canvas(MUD_W, MUD_SEG_H);
    rsg.drawImage(rc, 0, band * MUD_SEG_H, MUD_W, MUD_SEG_H, 0, 0, MUD_W, MUD_SEG_H);
    const rt = new THREE.CanvasTexture(rsc);
    rt.anisotropy = 8;
    mudRough.push(rt);
    const t = toTexture(sc, false, 8);
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    mudCache.push(t);
  }
  return mudCache;
}

export function getMudRoughTextures(count = 9) {
  getMudTextures(count);
  return mudRough;
}

/* ------------------------------------------------------------- planks */
const plankCache = {};
const PLANK_TILE_W = 6; // metres covered by one tile horizontally
const PLANK_TILE_H = 3; // metres covered vertically
export { PLANK_TILE_W, PLANK_TILE_H };

/**
 * Weathered wooden barracks wall. kind: 'win' (two windows), 'door' (window +
 * door), 'plain' (just boards).
 */
export function getPlankTexture(kind = 'win') {
  if (plankCache[kind]) return plankCache[kind];
  const W = 512;
  const H = 256;
  const [c, g] = canvas(W, H);
  const r = rng(kind === 'win' ? 5 : kind === 'door' ? 9 : 13);
  const R = (a, b) => a + r() * (b - a);

  const boardW = 21.3; // 24 boards per tile
  const cols = ['#7b5a3c', '#6c4e34', '#85633f', '#5f452e', '#76593d', '#8a6a48'];
  for (let i = 0; i < 24; i++) {
    const x = i * boardW;
    g.fillStyle = cols[Math.floor(r() * cols.length)];
    g.fillRect(x, 0, boardW + 1, H);
    // grain
    g.strokeStyle = 'rgba(40,26,14,0.28)';
    g.lineWidth = 1;
    for (let k = 0; k < 4; k++) {
      const gx = x + R(3, boardW - 3);
      g.beginPath();
      g.moveTo(gx, 0);
      g.bezierCurveTo(gx + R(-3, 3), H * 0.3, gx + R(-3, 3), H * 0.7, gx + R(-2, 2), H);
      g.stroke();
    }
    // weathered grey streaks
    g.fillStyle = `rgba(150,142,128,${R(0.05, 0.22)})`;
    g.fillRect(x + R(0, 8), R(0, H * 0.5), R(3, 9), R(40, 150));
    // dark joint
    g.fillStyle = 'rgba(25,16,8,0.7)';
    g.fillRect(x, 0, 1.6, H);
  }
  // damp bottom and sun-bleached top
  const damp = g.createLinearGradient(0, H * 0.78, 0, H);
  damp.addColorStop(0, 'rgba(30,22,14,0)');
  damp.addColorStop(1, 'rgba(30,22,14,0.5)');
  g.fillStyle = damp;
  g.fillRect(0, H * 0.78, W, H * 0.22);
  const top = g.createLinearGradient(0, 0, 0, H * 0.25);
  top.addColorStop(0, 'rgba(170,160,140,0.22)');
  top.addColorStop(1, 'rgba(170,160,140,0)');
  g.fillStyle = top;
  g.fillRect(0, 0, W, H * 0.25);
  // horizontal rails
  g.fillStyle = 'rgba(30,20,10,0.35)';
  g.fillRect(0, 0, W, 3);
  g.fillRect(0, H - 4, W, 4);

  const windowAt = (x, y, w, h) => {
    g.fillStyle = '#2a1d12';
    g.fillRect(x - 7, y - 7, w + 14, h + 14); // frame
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, '#6d7a83');
    gr.addColorStop(1, '#2c353b');
    g.fillStyle = gr;
    g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(210,222,230,0.22)';
    g.beginPath();
    g.moveTo(x, y + h);
    g.lineTo(x + w * 0.55, y);
    g.lineTo(x + w * 0.8, y);
    g.lineTo(x + w * 0.25, y + h);
    g.fill();
    g.fillStyle = '#2a1d12';
    g.fillRect(x + w / 2 - 2.5, y, 5, h); // muntins
    g.fillRect(x, y + h / 2 - 2.5, w, 5);
    g.fillStyle = '#5a4630';
    g.fillRect(x - 10, y + h + 7, w + 20, 6); // sill
  };
  if (kind === 'win') {
    windowAt(72, 74, 62, 78);
    windowAt(330, 74, 62, 78);
  } else if (kind === 'door') {
    windowAt(86, 74, 62, 78);
    // door
    g.fillStyle = '#241a11';
    g.fillRect(318, 52, 82, 204);
    g.fillStyle = '#4a3523';
    g.fillRect(324, 58, 70, 198);
    g.strokeStyle = 'rgba(20,12,6,0.7)';
    g.lineWidth = 2;
    for (let k = 1; k < 4; k++) {
      g.beginPath();
      g.moveTo(324 + k * 17.5, 58);
      g.lineTo(324 + k * 17.5, 256);
      g.stroke();
    }
    g.fillStyle = '#b9b2a4';
    g.fillRect(380, 150, 5, 12);
    // step
    g.fillStyle = '#5a5248';
    g.fillRect(310, 244, 98, 12);
  }
  const t = toTexture(c, true, 8);
  plankCache[kind] = t;
  return t;
}

/* ------------------------------------------------------------- roofing */
let roofTex = null;
/** Rusty corrugated iron. Texture covers 3 m x 3 m; ridges run along v. */
export function getRoofTexture() {
  if (roofTex) return roofTex;
  const [c, g] = canvas(256, 256);
  const r = rng(21);
  const R = (a, b) => a + r() * (b - a);
  g.fillStyle = '#7d4f3b';
  g.fillRect(0, 0, 256, 256);
  const rust = ['#94583b', '#6e4535', '#855a4c', '#6d655b', '#9a6445', '#76513e'];
  for (let i = 0; i < 90; i++) {
    g.globalAlpha = R(0.25, 0.6);
    g.fillStyle = rust[Math.floor(r() * rust.length)];
    g.fillRect(R(0, 256), R(-40, 256), R(6, 40), R(30, 150));
  }
  g.globalAlpha = 1;
  // corrugation: light/dark stripes
  for (let x = 0; x < 256; x += 16) {
    const gr = g.createLinearGradient(x, 0, x + 16, 0);
    gr.addColorStop(0, 'rgba(255,230,200,0.22)');
    gr.addColorStop(0.5, 'rgba(0,0,0,0.0)');
    gr.addColorStop(1, 'rgba(0,0,0,0.3)');
    g.fillStyle = gr;
    g.fillRect(x, 0, 16, 256);
  }
  // overlapping sheets
  g.fillStyle = 'rgba(30,18,10,0.4)';
  g.fillRect(0, 126, 256, 3);
  g.fillStyle = 'rgba(210,190,170,0.18)';
  g.fillRect(0, 129, 256, 2);
  roofTex = toTexture(c, true, 8);
  return roofTex;
}

/* ---------------------------------------------------------------- crate */
let woodTex = null;
export function getWoodTexture() {
  if (woodTex) return woodTex;
  const [c, g] = canvas(256, 256);
  const r = rng(3);
  g.fillStyle = '#86653f';
  g.fillRect(0, 0, 256, 256);
  const cols = ['#8d6c44', '#7d5d38', '#957349', '#745634'];
  for (let i = 0; i < 6; i++) {
    const y = i * 42.6;
    g.fillStyle = cols[i % cols.length];
    g.fillRect(0, y, 256, 42);
    g.strokeStyle = 'rgba(40,24,10,0.35)';
    g.lineWidth = 1;
    for (let k = 0; k < 5; k++) {
      g.beginPath();
      const yy = y + 6 + r() * 30;
      g.moveTo(0, yy);
      g.bezierCurveTo(80, yy + 3, 160, yy - 3, 256, yy + 1);
      g.stroke();
    }
    g.strokeStyle = '#3d2a17';
    g.lineWidth = 2;
    g.strokeRect(0, y, 256, 42.6);
  }
  g.fillStyle = 'rgba(160,150,134,0.18)';
  for (let i = 0; i < 14; i++) g.fillRect(r() * 256, r() * 256, 6 + r() * 30, 3 + r() * 14);
  // frame
  g.fillStyle = '#5b4126';
  g.fillRect(0, 0, 256, 22);
  g.fillRect(0, 234, 256, 22);
  g.fillRect(0, 0, 22, 256);
  g.fillRect(234, 0, 22, 256);
  // diagonal brace
  g.strokeStyle = '#4a341e';
  g.lineWidth = 24;
  g.beginPath();
  g.moveTo(14, 14);
  g.lineTo(242, 242);
  g.stroke();
  g.strokeStyle = '#6d4f2f';
  g.lineWidth = 16;
  g.beginPath();
  g.moveTo(14, 14);
  g.lineTo(242, 242);
  g.stroke();
  // rusty nails
  g.fillStyle = '#8d8274';
  [[11, 11], [245, 11], [11, 245], [245, 245], [128, 128]].forEach(([x, y]) => {
    g.beginPath();
    g.arc(x, y, 4, 0, Math.PI * 2);
    g.fill();
  });
  // damp darkening
  const damp = g.createLinearGradient(0, 160, 0, 256);
  damp.addColorStop(0, 'rgba(20,12,6,0)');
  damp.addColorStop(1, 'rgba(20,12,6,0.35)');
  g.fillStyle = damp;
  g.fillRect(0, 160, 256, 96);
  woodTex = toTexture(c);
  return woodTex;
}

/* ----------------------------------------------------------- misc glows */
let glowTex = null;
export function getGlowTexture() {
  if (glowTex) return glowTex;
  const [c, g] = canvas(64, 64);
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}
