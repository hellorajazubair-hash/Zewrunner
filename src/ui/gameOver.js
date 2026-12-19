import { formatNumber } from '../utils/helpers.js';

/** "CAUGHT!" screen – final stats with a count-up animation. */
export class GameOverScreen {
  constructor() {
    this.score = document.getElementById('over-score');
    this.dist = document.getElementById('over-dist');
    this.coins = document.getElementById('over-coins');
    this.best = document.getElementById('over-best');
    this.record = document.getElementById('over-record');
    this.raf = 0;
  }

  render({ score, distance, coins, best, isRecord }) {
    cancelAnimationFrame(this.raf);
    this.dist.textContent = formatNumber(distance);
    this.coins.textContent = formatNumber(coins);
    this.best.textContent = formatNumber(best);
    this.record.classList.toggle('on', isRecord);
    const start = performance.now();
    const dur = 900;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const e = 1 - Math.pow(1 - t, 3);
      this.score.textContent = formatNumber(score * e);
      if (t < 1) this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }
}
