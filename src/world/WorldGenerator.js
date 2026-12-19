import { OBSTACLE_DEFS, LOW_TYPES, BLOCK_TYPES, HIGH_TYPES } from './Obstacles.js';
import { CONFIG } from '../game/GameConfig.js';
import { clamp, lerp, pick, rand, randInt, chance, weightedPick } from '../utils/math.js';

const LX = CONFIG.laneX;

/**
 * Procedural pattern generator.
 *
 * A pattern is { obstacles, coins, power, length, gapBonus }.
 * dz is the distance *away from the player* measured from the pattern's near edge.
 *
 * FAIRNESS RULES (enforced by construction):
 *  - every row keeps at least one lane clear, or all lanes are crossable with the
 *    same single action (all-low rows -> jump, all-overhead rows -> slide);
 *  - rows are spaced by >= ~0.85 s of travel so two lane changes / a jump + slide fit;
 *  - long sheds never share their length with other blockers.
 */
export class WorldGenerator {
  constructor() {
    this.reset();
  }

  reset() {
    this.lastSafe = 1;
    this.count = 0;
    this.sincePower = 0; // metres since the last power-up spawned
    this.lastType = '';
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

  _obstacleFor(kind) {
    if (kind === 'low') return pick(LOW_TYPES);
    if (kind === 'high') return pick(HIGH_TYPES);
    return pick(BLOCK_TYPES);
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
    const diff = clamp(distance / 2200, 0, 1);
    const types = [];
    const weights = [];
    const add = (name, w) => {
      types.push(name);
      weights.push(w);
    };
    add('coinRun', lerp(1.6, 0.5, diff));
    add('single', lerp(3, 1.6, diff));
    if (distance > 60) add('double', lerp(1, 2.8, diff));
    if (distance > 100) add('rowLow', lerp(0.9, 1.8, diff));
    if (distance > 160) add('rowHigh', lerp(0.8, 1.8, diff));
    if (distance > 90) add('shedOne', lerp(1.4, 2.2, diff));
    if (distance > 140) add('gauntlet', lerp(1.2, 2.6, diff));
    if (distance > 220) add('mixedRow', lerp(1, 2.4, diff));
    if (distance > 300) add('zigzag', lerp(1, 2.2, diff));
    if (distance > 380) add('wallPair', lerp(0.8, 2, diff));
    if (distance > 450) add('shedTwo', lerp(0.8, 2.2, diff));
    if (distance > 520) add('movingWagon', lerp(0.8, 1.8, diff));
    if (distance > 700) add('combo', lerp(0.8, 2, diff));
    // never repeat the exact same pattern twice in a row
    const idx = types.indexOf(this.lastType);
    if (idx >= 0 && types.length > 1) weights[idx] *= 0.15;

    const name = weightedPick(types, weights);
    this.lastType = name;
    const p = this[name](diff, speed, distance);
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
      const t = pick(['barbwire', 'hurdle', 'drums', 'logs', 'crate', 'hurdle']);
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
    for (let l = 0; l < 3; l++) obstacles.push({ type: pick(HIGH_TYPES), lane: l, dz: dz + 0.4 });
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
    obstacles.push({ type: 'wagon', lane, dz: OBSTACLE_DEFS.wagon.halfD + 6 });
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
      const t = pick(['barbwire', 'drums', 'hurdle']);
      obstacles.push({ type: t, lane: l, dz: dz1 + OBSTACLE_DEFS[t].halfD });
    }
    const dz2 = dz1 + Math.max(26, speed * 1.5);
    for (let l = 0; l < 3; l++) obstacles.push({ type: pick(HIGH_TYPES), lane: l, dz: dz2 + 0.1 });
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
    const rows = randInt(4, 6);
    const rowGap = Math.max(15, speed * 0.78);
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
    const spec = [pick(HIGH_TYPES), pick(LOW_TYPES), chance(0.5) ? pick(LOW_TYPES) : pick(BLOCK_TYPES)];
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
      const type = l === open ? pick(['hurdle', 'barbwire', 'logs']) : 'woodWall';
      obstacles.push({ type, lane: l, dz: dz + OBSTACLE_DEFS[type].halfD });
    }
    this._arc(coins, LX[open], dz + 0.8, clamp(speed * 0.72, 10, 24), 9, 1.5);
    this.lastSafe = open;
    return { obstacles, coins, gapBonus: 5 };
  }

  /** Time-based minimum gap between patterns, in metres. */
  gap(diff, speed, pattern) {
    return speed * lerp(1.2, 0.85, diff) + 5 + (pattern.gapBonus || 0);
  }
}
