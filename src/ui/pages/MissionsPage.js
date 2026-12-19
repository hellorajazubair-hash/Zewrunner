import { Page, COIN_ICON } from './Page.js';
import { MISSIONS } from '../../systems/Missions.js';
import { formatNumber } from '../../utils/helpers.js';

const CHECK = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/**
 * Three cumulative missions. All rules live in systems/Missions.js; this page renders
 * them and forwards CLAIM clicks.
 * handlers: { missions, coins(), onBack(), onClaim(result), sfx(kind) }
 */
export class MissionsPage extends Page {
  constructor(h) {
    super({
      id: 'screen-missions',
      title: 'MISSIONS',
      onBack: h.onBack,
      right: `<div class="cs-balance" aria-label="Coin balance">${COIN_ICON}<b class="pg-coins">0</b></div>`,
    });
    this.h = h;
  }

  build() {
    this.coinsEl = this.root.querySelector('.pg-coins');
    this.body.innerHTML = `<div class="pg-missions">${MISSIONS.map(
      (m, i) => `<article class="pg-mission" data-id="${m.id}" style="--i:${i}">
        <div class="pg-m-top">
          <div class="pg-m-text"><h2>${m.name}</h2><p>${m.text}</p></div>
          <div class="pg-m-reward">${COIN_ICON}<b>+${formatNumber(m.reward)}</b><small>COINS</small></div>
        </div>
        <div class="pg-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${m.target}" aria-label="${m.name} progress"><i></i></div>
        <div class="pg-m-bottom">
          <span class="pg-prog"></span>
          <button class="btn pg-claim" type="button"></button>
        </div>
      </article>`,
    ).join('')}</div>`;
    this.cards = new Map([...this.body.querySelectorAll('.pg-mission')].map((c) => [c.dataset.id, c]));
    for (const [id, card] of this.cards) card.querySelector('.pg-claim').addEventListener('click', () => this._claim(id));
  }

  render() {
    this.coinsEl.textContent = formatNumber(this.h.coins());
    for (const m of MISSIONS) {
      const card = this.cards.get(m.id);
      const st = this.h.missions.stateOf(m);
      const cur = this.h.missions.progress(m);
      card.dataset.state = st;
      card.querySelector('.pg-bar i').style.width = `${(cur / m.target) * 100}%`;
      card.querySelector('.pg-bar').setAttribute('aria-valuenow', String(cur));
      card.querySelector('.pg-prog').textContent = `${formatNumber(cur)} / ${formatNumber(m.target)}`;
      const btn = card.querySelector('.pg-claim');
      btn.disabled = st !== 'ready';
      btn.innerHTML = st === 'claimed' ? `${CHECK}<span>CLAIMED</span>` : st === 'ready' ? '<span>CLAIM</span>' : '<span>IN PROGRESS</span>';
    }
  }

  _claim(id) {
    const r = this.h.missions.claim(id);
    if (!r.ok) {
      this.render();
      return;
    }
    this.h.onClaim(r);
    this.render();
    const card = this.cards.get(id);
    card.classList.remove('pop');
    void card.offsetWidth;
    card.classList.add('pop');
    this.coinsEl.parentElement.classList.remove('spend');
    void this.coinsEl.offsetWidth;
    this.coinsEl.parentElement.classList.add('spend');
  }
}
