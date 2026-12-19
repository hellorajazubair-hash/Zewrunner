import { formatNumber } from '../utils/helpers.js';

/** In-game HUD. DOM writes only happen when a value actually changes. */
export class Hud {
  constructor() {
    this.root = document.getElementById('hud');
    this.score = document.getElementById('hud-score');
    this.dist = document.getElementById('hud-dist');
    this.coins = document.getElementById('hud-coins');
    this.coinChip = document.getElementById('coin-chip');
    this.best = document.getElementById('hud-best');
    this.chase = document.getElementById('chase');
    this.chaseFill = document.getElementById('chase-fill');
    this.chaseLabel = document.getElementById('chase-label');
    this.puMagnet = document.getElementById('pu-magnet');
    this.puMagnetFill = document.getElementById('pu-magnet-fill');
    this.puShield = document.getElementById('pu-shield');
    this.cache = {};
  }

  show(on) {
    this.root.classList.toggle('show', on);
  }

  setBest(v) {
    this.best.textContent = `BEST ${formatNumber(v)}`;
  }

  reset() {
    this.cache = {};
  }

  update({ score, distance, coins, pressure, magnetLeft, magnetMax, shield }) {
    const c = this.cache;
    const s = Math.floor(score);
    if (c.score !== s) {
      c.score = s;
      this.score.textContent = formatNumber(s);
    }
    const d = Math.floor(distance);
    if (c.dist !== d) {
      c.dist = d;
      this.dist.textContent = formatNumber(d);
    }
    if (c.coins !== coins) {
      if (c.coins !== undefined && coins > c.coins) {
        this.coinChip.classList.remove('bump');
        void this.coinChip.offsetWidth; // restart the CSS animation
        this.coinChip.classList.add('bump');
      }
      c.coins = coins;
      this.coins.textContent = formatNumber(coins);
    }
    const p = Math.round(pressure);
    if (c.pressure !== p) {
      c.pressure = p;
      this.chaseFill.style.width = `${Math.max(6, p)}%`;
      const danger = p >= 60;
      this.chase.classList.toggle('danger', danger);
      this.chaseLabel.textContent = danger ? 'DANGER!' : p > 30 ? 'CLOSE' : 'CHASE';
    }
    const m = magnetLeft > 0;
    if (c.magnet !== m) {
      c.magnet = m;
      this.puMagnet.classList.toggle('on', m);
    }
    if (m) {
      const w = Math.round((magnetLeft / magnetMax) * 100);
      if (c.magnetW !== w) {
        c.magnetW = w;
        this.puMagnetFill.style.width = `${w}%`;
      }
    }
    if (c.shield !== shield) {
      c.shield = shield;
      this.puShield.classList.toggle('on', shield);
    }
  }
}
