import { OBSTACLE_DEFS, LOW_TYPES, BLOCK_TYPES, HIGH_TYPES } from './Obstacles.js';
import { CONFIG } from '../game/GameConfig.js';
import { clamp, lerp, pick, rand, randInt, chance, weightedPick } from '../utils/math.js';
import { Difficulty } from '../game/Difficulty.js';
import { landTime, riseTime } from '../game/JumpPhysics.js';
import { ROOF_HEIGHTS, ROOF_LENGTHS, rampLength } from './Rooftops.js';

const LX = CONFIG.laneX;

/**
 * The newer static obstacles are in the pool from the very first metre. Each has a weight at the
 * start of a run (w0) that rises to the same 1.3 for all of them as the difficulty level reaches 1,
 * so small, forgiving props dominate early and the heavy equipment and artillery become common later.
 */
const NEW_STATIC = [
  { type: 'coneRow', kind: 'low', w0: 1.0 },
  { type: 'jerseyBarrier', kind: 'low', w0: 0.9 },
  { type: 'roadblock', kind: 'low', w0: 0.8 },
  { type: 'pipeStack', kind: 'low', w0: 0.7 },
  { type: 'cableDrum', kind: 'low', w0: 0.6 },
  { type: 'gunNest', kind: 'low', w0: 0.6 },
  { type: 'hedgehog', kind: 'low', w0: 0.5 },
  { type: 'generator', kind: 'low', w0: 0.5 },
  { type: 'fieldGun', kind: 'low', w0: 0.5 },
  { type: 'scaffold', kind: 'high', w0: 0.9 },
  { type: 'pipeBridge', kind: 'high', w0: 0.6 },
  { type: 'craneBeam', kind: 'high', w0: 0.5 },
  { type: 'container', kind: 'block', w0: 0.9 },
  { type: 'metalBarricade', kind: 'block', w0: 0.6 },
  { type: 'fuelTank', kind: 'block', w0: 0.5 },
  { type: 'flakGun', kind: 'block', w0: 0.4 },
  { type: 'howitzer', kind: 'block', w0: 0.4 },
  { type: 'bulldozer', kind: 'block', w0: 0.35 },
  { type: 'excavator', kind: 'block', w0: 0.35 },
  { type: 'containerStack', kind: 'block', w0: 0.25 },
];

/**
 * Driving vehicles (all block a lane): [type, weight at level 0, weight at level 1].
 * The slow, short ones lead early; the fast heavy trucks become the norm later.
 */
const VEHICLES = [
  ['wagon', 0.8, 0.5],
  ['apc', 1.0, 1.0],
  ['tank', 1.0, 1.2],
  ['militaryTruck', 0.7, 1.2],
  ['tanker', 0.4, 1.2],
  ['cargoTruck', 0.3, 1.3],
];

const NEWER = new Set(['movingWagon', 'vehicleLane', 'roofRoute', 'vehicleMix', 'vehicleRow', 'convoy']);

/**
 * [name, first distance, weight at level 0, weight at level 1]
 * The older patterns keep their gentle start (first distance > 0); everything new is part of the
 * normal pool from the start and only its weight changes with the difficulty level.
 */
const PATTERNS = [
  ['coinRun', 0, 1.6, 0.35],
  ['single', 0, 3, 1.2],
  ['double', 60, 1, 2.8],
  ['rowLow', 100, 0.9, 1.8],
  ['rowHigh', 160, 0.8, 1.8],
  ['shedOne', 90, 1.4, 2.2],
  ['gauntlet', 140, 1.2, 3.0],
  ['mixedRow', 220, 1, 2.6],
  ['zigzag', 300, 1, 2.2],
  ['wallPair', 380, 0.8, 2],
  ['shedTwo', 450, 0.8, 2.2],
  ['combo', 700, 0.8, 2.2],
  ['movingWagon', 0, 0.6, 0.5],
  ['vehicleLane', 0, 1.1, 2.0],
  ['roofRoute', 0, 1.1, 2.4],
  ['vehicleMix', 0, 0.3, 1.8],
  ['vehicleRow', 0, 0.2, 2.0],
  ['convoy', 0, 0.08, 2.6],
];

export class WorldGenerator {
  constructor() {
    this.reset();
  }

  reset() {
    this.lastSafe = 1;
    this.count = 0;
    this.sincePower = 0; // metres since the last power-up spawned
    this.lastType = '';
    this.dist = 0;
  }

  _safeLane(diff) {
    // prefer staying near the previous safe lane; allow 2-lane jumps more as difficulty rises
    const weights = [0, 1, 2].map((l) => {
      const d = Math.abs(l - this.lastSafe);
      return d === 0 ? 2 : d === 1 ? 3 : 1 + diff * 2;
    });
    const lane = weightedPick([0, 1, 2], weights);
    this.lastSafe = lane;
    return lane;
  }

  /** Random static obstacle of a kind, drawn from everything unlocked at the current distance. */
  _obstacleFor(kind, exclude = []) {
    const base = kind === 'low' ? LOW_TYPES : kind === 'high' ? HIGH_TYPES : BLOCK_TYPES;
    const items = base.slice();
    const weights = base.map(() => 1);
    const level = Difficulty.level(this.dist);
    for (const s of NEW_STATIC) {
      if (s.kind === kind) {
        items.push(s.type);
        weights.push(lerp(s.w0, 1.3, level));
      }
    }
    for (const x of exclude) {
      const i = items.indexOf(x);
      if (i >= 0) {
        items.splice(i, 1);
        weights.splice(i, 1);
      }
    }
    return weightedPick(items, weights);
  }

  /** A vehicle spec: the type plus how fast it drives (slow early, faster with the difficulty level). */
  _vehicle(lane, dz) {
    const level = Difficulty.level(this.dist);
    const type = weightedPick(VEHICLES.map((v) => v[0]), VEHICLES.map((v) => lerp(v[1], v[2], level)));
    return { type, lane, dz: dz + OBSTACLE_DEFS[type].halfD, vzMul: lerp(0.55, 1.2, level) };
  }

  /** Pick a blocker category suitable for the current difficulty. */
  _blockerKind(diff) {
    return weightedPick(['low', 'block', 'high'], [2.6 - diff, 1.2 + diff * 2, 1 + diff * 1.2]);
  }

  _line(coins, x, dz0, count, spacing = 2.2, y = 0.8) {
    for (let i = 0; i < count; i++) coins.push({ x, y, dz: dz0 + i * spacing });
  }

  _arc(coins, x, dzCenter, span, count = 9, h = 1.5) {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      coins.push({ x, y: 0.8 + h * 4 * t * (1 - t), dz: dzCenter - span / 2 + t * span });
    }
  }

  /**
   * @param {number} distance metres travelled so far
   * @param {number} speed current world speed (m/s)
   */
  next(distance, speed) {
    this.dist = distance;
    const level = Difficulty.level(distance);
    const tier = Difficulty.tierIndex(distance);
    const diff = clamp(level * 1.4, 0, 1); // shape of the older patterns' weights
    const types = [];
    const weights = [];
    for (const [name, from, w0, w1] of PATTERNS) {
      if (distance < from) continue;
      if (this.count < 2 && NEWER.has(name)) continue; // let the first two patterns settle the runner in
      let w = lerp(w0, w1, diff) * (from > 0 ? clamp((distance - from) / 450, 0.2, 1) : 1);
      if (tier === 3 && /^(vehicle|convoy|roofRoute|gauntlet)/.test(name)) w *= 1.35;
      types.push(name);
      weights.push(w);
    }
    // never repeat the exact same pattern twice in a row
    const idx = types.indexOf(this.lastType);
    if (idx >= 0 && types.length > 1) weights[idx] *= 0.15;

    const name = weightedPick(types, weights);
    this.lastType = name;
    const p = this[name](diff, speed, distance, level);
    p.name = name;
    this.count++;

    // finalise length
    let len = 0;
    for (const o of p.obstacles) len = Math.max(len, o.dz + OBSTACLE_DEFS[o.type].halfD);
    for (const c of p.coins) len = Math.max(len, c.dz);
    p.length = len;

    // occasional power-up in a clear lane of simple patterns
    this.sincePower += len;
    p.power = null;
    if (
      p.safe !== undefined &&
      this.sincePower > CONFIG.powerUps.interval &&
      distance > 250 &&
      chance(0.55)
    ) {
      p.power = { kind: chance(0.5) ? 'magnet' : 'shield', lane: p.safe, dz: Math.max(2, len * 0.5) };
      // drop coins that would overlap the pickup
      p.coins = p.coins.filter((c) => !(Math.abs(c.x - LX[p.safe]) < 0.5 && Math.abs(c.dz - p.power.dz) < 2.4));
      this.sincePower = 0;
    }
    return p;
  }

  /* ----------------------------------------------------------- patterns */

  coinRun(diff, speed) {
    const coins = [];
    const v = pick(['line', 'line', 'curve', 'stairs', 'zigzag', 'wide']);
    let safe;
    if (v === 'line') {
      safe = this._safeLane(diff);
      this._line(coins, LX[safe], 0, randInt(9, 15));
    } else if (v === 'wide') {
      safe = this._safeLane(diff);
      for (let l = 0; l < 3; l++) this._line(coins, LX[l], l === safe ? 0 : 3, l === safe ? 8 : 4, 2.4);
    } else if (v === 'curve') {
      const n = 16;
      for (let i = 0; i < n; i++) coins.push({ x: Math.sin(i * 0.42) * LX[2], y: 0.8, dz: i * 2.2 });
      safe = this.lastSafe;
    } else if (v === 'stairs') {
      safe = this._safeLane(diff);
      for (let i = 0; i < 7; i++) coins.push({ x: LX[safe], y: 0.8 + i * 0.28, dz: i * 2.3 });
      this._line(coins, LX[safe], 16.5, 4, 2.2, 2.4);
    } else {
      let lane = this._safeLane(diff);
      safe = lane;
      let dz = 0;
      for (let seg = 0; seg < 4; seg++) {
        this._line(coins, LX[lane], dz, 3);
        dz += 3 * 2.2;
        const nl = clamp(lane + pick([-1, 1]), 0, 2);
        coins.push({ x: (LX[lane] + LX[nl]) / 2, y: 0.8, dz });
        dz += 2.2;
        lane = nl;
      }
      this.lastSafe = lane;
      safe = lane;
    }
    return { obstacles: [], coins, gapBonus: -4, safe };
  }

  single(diff, speed) {
    const obstacles = [];
    const coins = [];
    const lane = randInt(0, 2);
    const kind = this._blockerKind(diff);
    const type = this._obstacleFor(kind);
    const halfD = OBSTACLE_DEFS[type].halfD;
    obstacles.push({ type, lane, dz: halfD + 6 });
    const safe = (lane + pick([1, 2])) % 3;
    this.lastSafe = safe;
    this._line(coins, LX[safe], 0, 12);
    if (kind === 'low' && chance(0.7)) {
      const span = clamp(speed * 0.72, 10, 22);
      this._arc(coins, LX[lane], halfD + 6, span);
    } else if (kind === 'high') {
      this._line(coins, LX[lane], 6, 3, 1.6, 0.6);
    }
    return { obstacles, coins, gapBonus: 0, safe };
  }

  double(diff, speed) {
    const obstacles = [];
    const coins = [];
    const safe = this._safeLane(diff);
    const others = [0, 1, 2].filter((l) => l !== safe);
    const dz = 8;
    others.forEach((l) => {
      const kind = this._blockerKind(diff);
      const type = this._obstacleFor(kind);
      obstacles.push({ type, lane: l, dz: dz + OBSTACLE_DEFS[type].halfD });
    });
    this._line(coins, LX[safe], 0, 14);
    return { obstacles, coins, gapBonus: 2, safe };
  }

  rowLow(diff, speed) {
    const obstacles = [];
    const coins = [];
    const dz = 8;
    const types = [];
    for (let l = 0; l < 3; l++) {
      const t = this._obstacleFor('low', ['handcart', 'fieldGun']);
      types.push(t);
      obstacles.push({ type: t, lane: l, dz: dz + OBSTACLE_DEFS[t].halfD });
    }
    const span = clamp(speed * 0.72, 10, 22);
    const lane = randInt(0, 2);
    this._arc(coins, LX[lane], dz + 0.8, span, 9, 1.5);
    this.lastSafe = lane;
    return { obstacles, coins, gapBonus: 4 };
  }

  rowHigh(diff, speed) {
    const obstacles = [];
    const coins = [];
    const dz = 8;
    for (let l = 0; l < 3; l++) {
      const t = this._obstacleFor('high');
      obstacles.push({ type: t, lane: l, dz: dz + OBSTACLE_DEFS[t].halfD });
    }
    const lane = randInt(0, 2);
    this._line(coins, LX[lane], dz - 4, 5, 1.6, 0.6);
    this.lastSafe = lane;
    return { obstacles, coins, gapBonus: 4 };
  }

  shedOne(diff, speed) {
    const obstacles = [];
    const coins = [];
    const n = diff < 0.2 ? 1 : randInt(1, 3);
    const type = `shed${n}`;
    const halfD = OBSTACLE_DEFS[type].halfD;
    const lane = randInt(0, 2);
    const style = randInt(0, 3);
    obstacles.push({ type, lane, dz: halfD + 6, style });
    const free = [0, 1, 2].filter((l) => l !== lane);
    const safe = pick(free);
    this.lastSafe = safe;
    this._line(coins, LX[safe], 2, Math.floor((halfD * 2 + 4) / 2.2));
    if (chance(0.5)) {
      const l2 = free.find((l) => l !== safe);
      this._line(coins, LX[l2], 6, Math.floor((halfD * 2) / 2.4), 2.4);
    }
    return { obstacles, coins, gapBonus: 2, safe };
  }

  shedTwo(diff, speed) {
    const obstacles = [];
    const coins = [];
    const safe = this._safeLane(diff);
    const others = [0, 1, 2].filter((l) => l !== safe);
    const n = randInt(1, 2);
    const type = `shed${n}`;
    const halfD = OBSTACLE_DEFS[type].halfD;
    others.forEach((l) => obstacles.push({ type, lane: l, dz: halfD + 6, style: randInt(0, 3) }));
    this._line(coins, LX[safe], 2, Math.floor((halfD * 2 + 4) / 2.2));
    return { obstacles, coins, gapBonus: 3, safe };
  }

  movingWagon(diff, speed) {
    const obstacles = [];
    const coins = [];
    const lane = randInt(0, 2);
    obstacles.push({ type: 'wagon', lane, dz: OBSTACLE_DEFS.wagon.halfD + 6, vzMul: lerp(0.55, 1.2, Difficulty.level(this.dist)) });
    const free = [0, 1, 2].filter((l) => l !== lane);
    const safe = pick(free);
    this.lastSafe = safe;
    this._line(coins, LX[safe], 0, 10);
    return { obstacles, coins, gapBonus: 6, safe };
  }

  zigzag(diff, speed) {
    const obstacles = [];
    const coins = [];
    const rows = randInt(3, 4);
    const rowGap = Math.max(18, speed * 0.95);
    let free = this._safeLane(diff);
    let dz = 8;
    for (let r = 0; r < rows; r++) {
      if (r > 0) free = clamp(free + pick([-1, 1]), 0, 2);
      for (let l = 0; l < 3; l++) {
        if (l === free) continue;
        const kind = chance(0.7) ? 'low' : 'block';
        const type = this._obstacleFor(kind);
        obstacles.push({ type, lane: l, dz: dz + OBSTACLE_DEFS[type].halfD });
      }
      this._line(coins, LX[free], dz - 1.5, 3, 1.5);
      dz += rowGap;
    }
    this.lastSafe = free;
    return { obstacles, coins, gapBonus: 2 };
  }

  combo(diff, speed) {
    // jump row followed (with room to recover) by a slide row
    const obstacles = [];
    const coins = [];
    const dz1 = 8;
    for (let l = 0; l < 3; l++) {
      const t = this._obstacleFor('low', ['handcart', 'fieldGun', 'logs', 'crate']);
      obstacles.push({ type: t, lane: l, dz: dz1 + OBSTACLE_DEFS[t].halfD });
    }
    const dz2 = dz1 + Math.max(26, speed * 1.5);
    for (let l = 0; l < 3; l++) {
      const t = this._obstacleFor('high');
      obstacles.push({ type: t, lane: l, dz: dz2 + OBSTACLE_DEFS[t].halfD });
    }
    const lane = randInt(0, 2);
    this._arc(coins, LX[lane], dz1 + 0.8, clamp(speed * 0.72, 10, 22), 9, 1.5);
    this._line(coins, LX[lane], dz2 - 3, 4, 1.5, 0.6);
    this.lastSafe = lane;
    return { obstacles, coins, gapBonus: 6 };
  }

  /** A rapid series of single blockers (any kind) in shifting lanes. */
  gauntlet(diff, speed) {
    const obstacles = [];
    const coins = [];
    const extreme = this.dist >= 7000;
    const rows = extreme ? randInt(5, 7) : randInt(4, 6);
    const rowGap = Math.max(15, speed * (extreme ? 0.7 : 0.78));
    let dz = 8;
    let lane = randInt(0, 2);
    for (let i = 0; i < rows; i++) {
      lane = clamp(lane + pick([-2, -1, 0, 1, 2]), 0, 2);
      const kind = this._blockerKind(diff);
      const type = this._obstacleFor(kind);
      obstacles.push({ type, lane, dz: dz + OBSTACLE_DEFS[type].halfD });
      const free = pick([0, 1, 2].filter((l) => l !== lane));
      this._line(coins, LX[free], dz - 2, 2, 1.6);
      dz += rowGap;
    }
    this.lastSafe = 1;
    return { obstacles, coins, gapBonus: 2 };
  }

  /** One row with a different challenge per lane: slide / jump / jump-or-dodge. */
  mixedRow(diff, speed) {
    const obstacles = [];
    const coins = [];
    const lanes = [0, 1, 2].sort(() => Math.random() - 0.5);
    const dz = 8;
    const spec = [this._obstacleFor('high'), this._obstacleFor('low', ['fieldGun']), chance(0.5) ? this._obstacleFor('low', ['fieldGun']) : this._obstacleFor('block')];
    spec.forEach((type, i) => obstacles.push({ type, lane: lanes[i], dz: dz + OBSTACLE_DEFS[type].halfD }));
    this._arc(coins, LX[lanes[1]], dz + 0.8, clamp(speed * 0.72, 10, 24), 9, 1.5);
    this._line(coins, LX[lanes[0]], dz - 3, 3, 1.5, 0.6);
    this.lastSafe = lanes[1];
    return { obstacles, coins, gapBonus: 5 };
  }

  /** Two solid fence walls and a low hurdle: change lane and jump. */
  wallPair(diff, speed) {
    const obstacles = [];
    const coins = [];
    const open = randInt(0, 2);
    const dz = 8;
    for (let l = 0; l < 3; l++) {
      const type = l === open ? this._obstacleFor('low', ['handcart', 'fieldGun', 'crate', 'drums']) : pick(['woodWall', 'woodWall', 'metalBarricade'].filter((t) => t === 'woodWall' || this.dist >= 700));
      obstacles.push({ type, lane: l, dz: dz + OBSTACLE_DEFS[type].halfD });
    }
    this._arc(coins, LX[open], dz + 0.8, clamp(speed * 0.72, 10, 24), 9, 1.5);
    this.lastSafe = open;
    return { obstacles, coins, gapBonus: 5 };
  }

  /* ------------------------------------------------------ vehicles */

  /** One driving vehicle in a lane, the other two clear. */
  vehicleLane(diff, speed) {
    const lane = randInt(0, 2);
    const obstacles = [this._vehicle(lane, 6)];
    const coins = [];
    const safe = pick([0, 1, 2].filter((l) => l !== lane));
    this.lastSafe = safe;
    this._line(coins, LX[safe], 0, 10);
    return { obstacles, coins, gapBonus: 5, safe };
  }

  /** Two vehicles side by side, one lane open. */
  vehicleRow(diff, speed) {
    const obstacles = [];
    const coins = [];
    const safe = this._safeLane(diff);
    for (const l of [0, 1, 2]) {
      if (l === safe) continue;
      obstacles.push(this._vehicle(l, 8));
    }
    this._line(coins, LX[safe], 0, 12);
    return { obstacles, coins, gapBonus: 6, safe };
  }

  /** A vehicle, a jumpable obstacle and (sometimes) an overhead one in one row: three different answers. */
  vehicleMix(diff, speed) {
    const obstacles = [];
    const coins = [];
    const lanes = [0, 1, 2].sort(() => Math.random() - 0.5);
    const lt = this._obstacleFor('low', ['fieldGun']);
    obstacles.push(this._vehicle(lanes[0], 8));
    obstacles.push({ type: lt, lane: lanes[1], dz: 8 + OBSTACLE_DEFS[lt].halfD });
    let safe = lanes[2];
    if (chance(0.4)) {
      const ht = this._obstacleFor('high');
      obstacles.push({ type: ht, lane: lanes[2], dz: 8 + OBSTACLE_DEFS[ht].halfD });
      safe = undefined;
    } else {
      this._line(coins, LX[lanes[2]], 0, 10);
    }
    this._arc(coins, LX[lanes[1]], 8 + 0.8, clamp(speed * 0.72, 10, 24), 9, 1.5);
    this.lastSafe = lanes[1];
    return { obstacles, coins, gapBonus: 6, safe };
  }

  /** Rows of vehicles (and the odd obstacle) with the open lane drifting sideways. */
  convoy(diff, speed, distance, level) {
    const obstacles = [];
    const coins = [];
    const rows = distance > 4000 ? randInt(3, 4) : distance > 1500 ? randInt(2, 3) : 2;
    let free = this._safeLane(diff);
    let dz = 8;
    for (let r = 0; r < rows; r++) {
      if (r > 0) free = clamp(free + pick([-1, 1]), 0, 2);
      let depth = 0;
      for (let l = 0; l < 3; l++) {
        if (l === free) continue;
        const spec = chance(0.75) ? this._vehicle(l, dz) : null;
        const type = spec ? spec.type : this._obstacleFor('block');
        const d = OBSTACLE_DEFS[type];
        obstacles.push(spec || { type, lane: l, dz: dz + d.halfD });
        depth = Math.max(depth, d.halfD * 2);
      }
      this._line(coins, LX[free], dz - 1.5, 3, 1.5);
      // next row starts one reaction time after this row's deepest vehicle has cleared
      dz += depth + speed * lerp(0.95, 0.72, level);
    }
    this.lastSafe = free;
    return { obstacles, coins, gapBonus: 4 };
  }

  /* ------------------------------------------------------- rooftops */

  /**
   * A connected rooftop route: ramp up from the street, one or more flat roofs separated by
   * gaps the runner must jump, then a ramp down (or a drop) back to the street.
   *
   * Every gap is derived from the jump arc (see JumpPhysics): the runner may take off up to W
   * seconds before the edge and still land on the next roof, and a take-off 0.09 s late (coyote
   * time) still clears its facade. Pieces are long enough to land and set up the next jump, and
   * the routes occupy at most two lanes, so the street stays open beside them.
   */
  roofRoute(diff, speed, distance, level) {
    const v = speed;
    const tier = Difficulty.tierIndex(distance);
    const obstacles = [];
    const coins = [];
    const W = lerp(0.52, 0.3, clamp((level - 0.2) / 0.7, 0, 1)); // take-off window, seconds
    const l0 = randInt(0, 2);
    const wide = tier >= 2 ? chance(0.7) : tier === 1 ? chance(0.5) : chance(0.4); // two lanes = a wider path
    const lanes = wide ? (l0 === 1 ? [pick([0, 2]), 1].sort() : [l0, 1].sort()) : [l0];
    const nPieces = tier === 0 ? (chance(0.3 + 0.35 * clamp(distance / 1500, 0, 1)) ? 2 : 1) : tier === 1 ? randInt(2, 3) : tier === 2 ? randInt(3, 4) : randInt(4, 6);
    const classes = [tier >= 2 && chance(0.3) ? 'b' : 'a'];
    for (let i = 1; i < nPieces; i++) {
      const c = classes[i - 1];
      classes.push(tier >= 2 && chance(0.35) ? (c === 'a' ? 'b' : 'a') : c);
    }
    const lenFor = (need) => ROOF_LENGTHS.find((L) => L >= need) || ROOF_LENGTHS[ROOF_LENGTHS.length - 1];

    // lay out ramp, pieces and gaps along the route (s = metres away from the player)
    const pieces = [];
    let s = 8;
    const rampIn = { type: 'rampUp' + classes[0], s, len: rampLength(classes[0]) };
    s += rampIn.len;
    let q = 0; // how far into the piece the runner lands after the previous jump
    for (let i = 0; i < nPieces; i++) {
      const last = i === nPieces - 1;
      const h = classes[i];
      let need = i === 0 ? Math.max(0.45 * v, 8) : q + 0.14 * v + 3;
      // roof objects: only on the final piece, after the landing and reaction zone
      let props = 0;
      const zoneStart = i === 0 ? 0.5 * v : q + 0.33 * v;
      const rowSpace = Math.max(0.9 * v, 16);
      if (last) {
        const want = tier === 0 ? randInt(0, 1) : tier === 1 ? randInt(1, 2) : randInt(1, 3);
        const room = ROOF_LENGTHS[ROOF_LENGTHS.length - 1] - zoneStart - 0.35 * v;
        props = clamp(Math.min(want, Math.floor(room / rowSpace) + 1), 0, 3);
        if (props > 0) need = Math.max(need, zoneStart + (props - 1) * rowSpace + 0.35 * v);
      }
      const len = lenFor(need);
      const piece = { type: 'roof' + len + h, s, len, h, zoneStart, props, rowSpace, q };
      pieces.push(piece);
      s += len;
      if (!last) {
        const dy = ROOF_HEIGHTS[classes[i + 1]] - ROOF_HEIGHTS[h];
        let tl = landTime(dy);
        let gMin = 0.35 + v * (riseTime(Math.max(0, dy - 0.14)) + 0.09) + 2.5;
        let gMax = (landTime(dy - 0.14) - W) * v + 0.35;
        if (!(gMin <= gMax)) {
          classes[i + 1] = h; // that step cannot be jumped safely at this speed: keep the height
          tl = landTime(0);
          gMin = 0.35 + v * 0.09 + 2.5;
          gMax = (landTime(-0.14) - W) * v + 0.35;
        }
        const g = clamp((tl - W) * v, gMin, gMax);
        piece.gap = g;
        q = tl * v - g;
        s += g;
      }
    }
    const lastH = classes[nPieces - 1];
    const ramp = chance(0.65);
    const rampOut = ramp ? { type: 'rampDown' + lastH, s, len: rampLength(lastH) } : null;
    if (rampOut) s += rampOut.len;

    // place the pieces in each route lane
    for (const lane of lanes) {
      obstacles.push({ type: rampIn.type, lane, dz: rampIn.s + rampIn.len / 2 });
      for (const p of pieces) obstacles.push({ type: p.type, lane, dz: p.s + p.len / 2, style: randInt(0, 3) });
      if (rampOut) obstacles.push({ type: rampOut.type, lane, dz: rampOut.s + rampOut.len / 2 });
    }
    // objects on the final roof: every row keeps a lane free of anything that is not jumpable or slidable
    const lastPiece = pieces[nPieces - 1];
    const H = ROOF_HEIGHTS[lastH];
    const lowTypes = ['acUnit', 'roofVent', 'roofBarrier'].concat(tier >= 1 ? ['chimney'] : []);
    for (let r = 0; r < lastPiece.props; r++) {
      const dz = lastPiece.s + lastPiece.zoneStart + r * lastPiece.rowSpace;
      const blockLane = wide && tier >= 2 && chance(0.55) ? pick(lanes) : -1;
      for (const lane of lanes) {
        if (lane === blockLane) {
          obstacles.push({ type: 'waterTank', lane, dz: dz + OBSTACLE_DEFS.waterTank.halfD, baseY: H });
        } else if (wide && blockLane < 0 && lane !== lanes[0] && chance(0.4)) {
          continue; // leave a gap in a row now and then
        } else {
          const type = tier >= 2 && chance(0.25) ? 'laundryLine' : pick(lowTypes);
          obstacles.push({ type, lane, dz: dz + OBSTACLE_DEFS[type].halfD, baseY: H });
        }
      }
    }

    // coins: a line along the first roof lane and an arc over every gap
    const cl = LX[lanes[0]];
    pieces.forEach((p, i) => {
      const h = ROOF_HEIGHTS[p.h] + 0.8;
      const from = p.s + (i === 0 ? 2 : p.q + 2);
      const to = p.s + p.len - 3;
      const n = Math.floor((to - from) / 2.4);
      for (let k = 0; k < n; k++) {
        const dz = from + k * 2.4;
        const blocked = obstacles.some((o) => o.baseY && Math.abs(o.dz - dz) < 2.6 && Math.abs(LX[o.lane] - cl) < 0.1);
        if (!blocked) coins.push({ x: cl, y: h, dz });
      }
      if (p.gap && i < nPieces - 1) {
        const h2 = ROOF_HEIGHTS[pieces[i + 1].h] + 0.8;
        const cnt = 5;
        for (let k = 0; k < cnt; k++) {
          const t = (k + 0.5) / cnt;
          coins.push({ x: cl, y: lerp(h, h2, t) + 1.3 * 4 * t * (1 - t), dz: p.s + p.len + t * p.gap });
        }
      }
    });
    this.lastSafe = [0, 1, 2].find((l) => !lanes.includes(l)); // the open street lane beside the route
    // after a ramp the runner is back on the street at once; after a drop it takes a moment to land
    return { obstacles, coins, gapBonus: ramp ? 0.25 * v : 0.9 * v };
  }

  /** Time-based minimum gap between patterns, in metres. */
  gap(level, speed, pattern) {
    return speed * lerp(1.2, 0.56, level) + 5 + (pattern.gapBonus || 0);
  }
}
