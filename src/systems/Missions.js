import { Save } from '../utils/helpers.js';

/**
 * Three simple, cumulative missions. Progress is added when a run ends (the same moment
 * the run's coins join the coin balance), so it carries across runs and browser refreshes.
 * Rewards go straight into the existing coin balance (`Save.data.totalCoins`).
 */
export const MISSIONS = Object.freeze([
  { id: 'coins', name: 'Coin Collector', text: 'Collect 500 coins', stat: 'coins', target: 500, reward: 500 },
  { id: 'distance', name: 'Distance Runner', text: 'Run 1,000 meters', stat: 'distance', target: 1000, reward: 750 },
  { id: 'jumps', name: 'Obstacle Master', text: 'Jump over 20 obstacles', stat: 'jumps', target: 20, reward: 1000 },
]);

const fresh = () => ({ coins: 0, distance: 0, jumps: 0, claimed: {} });
const num = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

export class Missions {
  constructor() {
    this.sanitize();
  }

  /** Repair missing / invalid saved mission data. */
  sanitize() {
    const m = Save.data.missions;
    const clean = fresh();
    if (m && typeof m === 'object') {
      clean.coins = num(m.coins);
      clean.distance = num(m.distance);
      clean.jumps = num(m.jumps);
      for (const d of MISSIONS) if (m.claimed && m.claimed[d.id] === true) clean.claimed[d.id] = true;
    }
    const changed = JSON.stringify(m) !== JSON.stringify(clean);
    Save.data.missions = clean;
    if (changed) Save.save();
  }

  get data() {
    if (!Save.data.missions) this.sanitize();
    return Save.data.missions;
  }

  /** Add a finished run's numbers (does not save: ScoreManager.finish saves once). */
  addRun({ coins = 0, distance = 0, jumps = 0 }) {
    const m = this.data;
    m.coins += num(coins);
    m.distance += num(distance);
    m.jumps += num(jumps);
  }

  progress(def) {
    return Math.min(def.target, this.data[def.stat] || 0);
  }
  isDone(def) {
    return (this.data[def.stat] || 0) >= def.target;
  }
  isClaimed(def) {
    return this.data.claimed[def.id] === true;
  }
  /** 'active' | 'ready' (complete, reward waiting) | 'claimed' */
  stateOf(def) {
    return this.isClaimed(def) ? 'claimed' : this.isDone(def) ? 'ready' : 'active';
  }

  /** Claim a finished mission once. The reward is added to the real coin balance. */
  claim(id) {
    const def = MISSIONS.find((d) => d.id === id);
    if (!def) return { ok: false, reason: 'unknown' };
    if (this.isClaimed(def)) return { ok: false, reason: 'claimed' };
    if (!this.isDone(def)) return { ok: false, reason: 'incomplete' };
    this.data.claimed[def.id] = true; // mark first so a repeat call can never pay twice
    Save.data.totalCoins = Math.max(0, Math.floor(Save.data.totalCoins || 0)) + def.reward;
    Save.save();
    return { ok: true, reward: def.reward, coins: Save.data.totalCoins };
  }

  get readyCount() {
    return MISSIONS.filter((d) => this.stateOf(d) === 'ready').length;
  }
}
