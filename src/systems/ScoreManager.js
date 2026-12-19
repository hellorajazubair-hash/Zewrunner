import { CONFIG } from '../game/GameConfig.js';
import { Save } from '../utils/helpers.js';
import { Missions } from './Missions.js';

/** Tracks the current run and persists best score / lifetime coins. */
export class ScoreManager {
  constructor() {
    this.missions = new Missions();
    this.reset();
  }

  get best() {
    return Save.data.best || 0;
  }
  get totalCoins() {
    return Save.data.totalCoins || 0;
  }

  reset() {
    this.distance = 0;
    this.coins = 0;
    this.jumps = 0; // obstacles jumped over this run
  }

  addDistance(d) {
    this.distance += d;
  }
  addCoin() {
    this.coins++;
  }
  addJumps(n) {
    this.jumps += n;
  }

  get score() {
    return this.distance + this.coins * CONFIG.score.perCoin;
  }

  /** Commit the finished run. Returns the summary shown on the game-over screen. */
  finish() {
    const score = Math.floor(this.score);
    const isRecord = score > this.best;
    if (isRecord) Save.data.best = score;
    Save.data.totalCoins = this.totalCoins + this.coins;
    Save.data.lifetimeCoins = (Save.data.lifetimeCoins || 0) + this.coins;
    this.missions.addRun({ coins: this.coins, distance: Math.floor(this.distance), jumps: this.jumps });
    Save.data.bestDistance = Math.max(Save.data.bestDistance || 0, Math.floor(this.distance));
    Save.save();
    return { score, distance: Math.floor(this.distance), coins: this.coins, best: this.best, isRecord };
  }
}
