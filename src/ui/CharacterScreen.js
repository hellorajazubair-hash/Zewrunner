import './characters.css';
import { CHARACTERS, VIEWS, VIEW_LABELS, getCharacter } from '../characters/CharacterConfig.js';
import { formatNumber } from '../utils/helpers.js';

const COIN = `<svg class="cs-coin" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="#ffc728" stroke="#e59400" stroke-width="3"/><circle cx="16" cy="16" r="8.5" fill="none" stroke="#ffe27a" stroke-width="2.4"/><path d="M16 10.5l1.7 3.6 3.9.5-2.9 2.7.8 3.9L16 19.2l-3.5 2 .8-3.9-2.9-2.7 3.9-.5z" fill="#e59400"/></svg>`;
const LOCK = `<svg class="cs-lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.4" fill="currentColor"/><path d="M8 10.5V8a4 4 0 018 0v2.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`;
const CHECK = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const BACK = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M14.5 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ARROW = (dir) =>
  `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="${dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const price = (c) => (c.price === 0 ? 'FREE' : formatNumber(c.price));
const esc = (t) => String(t).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m]);

/**
 * Character collection / shop page.
 * All data and rules come from CharacterShop (coins, ownership, equipped id);
 * this class only renders and forwards the player's choices.
 *
 * handlers: { shop, onBack(), onEquip(id), onChange(), sfx(kind) }
 *   sfx kinds: 'select' | 'buy' | 'deny' | 'equip'
 */
export class CharacterScreen {
  constructor(handlers) {
    this.h = handlers;
    this.shop = handlers.shop;
    this.root = document.getElementById('screen-characters');
    this.selected = this.shop.equippedId;
    this.viewIdx = 0;
    this.isOpen = false;
    this.busy = false; // purchase in progress (blocks repeated clicks)
    this.shownCoins = this.shop.coins;
    this.preloaded = false;
    this._swapTimer = 0;
    this._countRaf = 0;

    this._build();
    this._onKey = (e) => this._key(e);
  }

  /* ------------------------------------------------------------ build */
  _build() {
    this.root.innerHTML = `
      <div class="cs-scroll" data-scroll>
        <header class="cs-head">
          <button class="cs-back" type="button" aria-label="Back to main menu">${BACK}<span>BACK</span></button>
          <h1 class="cs-title"><i class="cs-star" aria-hidden="true">✦</i><span>CHARACTER COLLECTION</span><i class="cs-star" aria-hidden="true">✦</i></h1>
          <div class="cs-balance" aria-live="polite" aria-label="Coin balance">${COIN}<b class="cs-coins">0</b><i class="cs-float"></i></div>
        </header>
        <div class="cs-body">
          <section class="cs-preview" aria-label="Selected character">
            <div class="cs-stage">
              <div class="cs-spot" aria-hidden="true"></div>
              <div class="cs-sparks" aria-hidden="true">${'<i></i>'.repeat(9)}</div>
              <div class="cs-pedestal" aria-hidden="true"></div>
              <button class="cs-arrow cs-prev" type="button" aria-label="Previous view">${ARROW(-1)}</button>
              <div class="cs-imgbox loading">
                <img class="cs-main" alt="" draggable="false" />
                <div class="cs-skel"></div>
                <div class="cs-missing">IMAGE NOT FOUND</div>
              </div>
              <button class="cs-arrow cs-next" type="button" aria-label="Next view">${ARROW(1)}</button>
              <span class="cs-state-badge"></span>
            </div>
            <div class="cs-views" role="tablist" aria-label="Character views"></div>
            <div class="cs-info">
              <h2 class="cs-name"></h2>
              <div class="cs-meta"></div>
              <p class="cs-blurb"></p>
              <button class="btn cs-action" type="button"></button>
              <p class="cs-hint" aria-live="polite"></p>
            </div>
          </section>
          <h2 class="cs-section">ALL CHARACTERS <small>TAP TO PREVIEW</small></h2>
          <section class="cs-grid" aria-label="All characters"></section>
        </div>
      </div>
      <div class="cs-modal" aria-hidden="true">
        <div class="cs-dialog" role="alertdialog" aria-modal="true" aria-labelledby="cs-dlg-title" aria-describedby="cs-dlg-text">
          <div class="cs-dlg-icon"></div>
          <h3 id="cs-dlg-title"></h3>
          <p id="cs-dlg-text"></p>
          <div class="cs-dlg-btns"></div>
        </div>
      </div>`;
    const q = (s) => this.root.querySelector(s);
    this.el = {
      scroll: q('.cs-scroll'),
      back: q('.cs-back'),
      coins: q('.cs-coins'),
      float: q('.cs-float'),
      balance: q('.cs-balance'),
      box: q('.cs-imgbox'),
      img: q('.cs-main'),
      prev: q('.cs-prev'),
      next: q('.cs-next'),
      badge: q('.cs-state-badge'),
      views: q('.cs-views'),
      name: q('.cs-name'),
      meta: q('.cs-meta'),
      blurb: q('.cs-blurb'),
      action: q('.cs-action'),
      hint: q('.cs-hint'),
      grid: q('.cs-grid'),
      preview: q('.cs-preview'),
      modal: q('.cs-modal'),
      dlgIcon: q('.cs-dlg-icon'),
      dlgTitle: q('#cs-dlg-title'),
      dlgText: q('#cs-dlg-text'),
      dlgBtns: q('.cs-dlg-btns'),
    };

    // cards
    this.el.grid.innerHTML = CHARACTERS.map(
      (c, i) => `
      <button class="cs-card${c.id === 'champion' ? ' is-champion' : ''}" type="button" data-id="${c.id}" style="--i:${i}" aria-label="${esc(c.name)}">
        <span class="cs-card-img loading"><img src="${c.images.front}" alt="${esc(c.name)}, front view" draggable="false" decoding="async" /><span class="cs-skel"></span><span class="cs-missing">IMAGE NOT FOUND</span></span>
        <span class="cs-lockbadge">${LOCK}</span>
        <span class="cs-card-name">${esc(c.name)}</span>
        <span class="cs-card-price"></span>
        <span class="cs-card-tag"></span>
      </button>`,
    ).join('');
    this.cards = new Map([...this.el.grid.querySelectorAll('.cs-card')].map((b) => [b.dataset.id, b]));

    // view tabs (thumbnails of the four supplied perspectives)
    this.el.views.innerHTML = VIEWS.map(
      (v, i) => `<button class="cs-view" type="button" role="tab" data-i="${i}" aria-label="${VIEW_LABELS[v]} view"><span class="cs-thumb"><img alt="" draggable="false" /></span><small>${VIEW_LABELS[v]}</small></button>`,
    ).join('');
    this.viewBtns = [...this.el.views.querySelectorAll('.cs-view')];

    // missing / loaded handling for the card images
    for (const [id, card] of this.cards) {
      const img = card.querySelector('img');
      const box = card.querySelector('.cs-card-img');
      const done = () => box.classList.remove('loading');
      img.addEventListener('load', done);
      img.addEventListener('error', () => {
        const orig = getCharacter(id).originals.front;
        if (!img.dataset.fb && img.getAttribute('src') !== orig) {
          img.dataset.fb = '1'; // cutout missing: show the supplied picture instead
          box.classList.add('raw');
          img.src = orig;
          return;
        }
        box.classList.remove('loading');
        box.classList.add('missing');
        console.warn('[Zewrunner] missing character image', img.src, `(${id})`);
      });
      if (img.complete && img.naturalWidth) done();
      card.addEventListener('click', () => this.select(id));
    }
    this.viewBtns.forEach((b) => b.addEventListener('click', () => this.setView(+b.dataset.i)));
    this.el.prev.addEventListener('click', () => this.stepView(-1));
    this.el.next.addEventListener('click', () => this.stepView(1));
    this.el.back.addEventListener('click', () => this.requestBack());
    this.el.action.addEventListener('click', () => this._onAction());
    this.el.modal.addEventListener('click', (e) => {
      if (e.target === this.el.modal && !this.busy) this._closeModal();
    });

    // never let page-level swipe/click handling see events from this page
    this.root.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  /* ------------------------------------------------------------ open / close */
  open() {
    this.isOpen = true;
    this.selected = this.shop.equippedId;
    this.viewIdx = 0;
    this._closeModal(true);
    this.shownCoins = this.shop.coins;
    this._renderBalance();
    this._renderCards();
    this._renderPreview(false);
    this.el.scroll.scrollTop = 0;
    window.addEventListener('keydown', this._onKey, true);
    this._preload();
  }

  close() {
    this.isOpen = false;
    this._closeModal(true);
    window.removeEventListener('keydown', this._onKey, true);
  }

  requestBack() {
    if (this.busy) return;
    this.h.onBack();
  }

  _preload() {
    if (this.preloaded) return;
    this.preloaded = true;
    for (const c of CHARACTERS) for (const v of VIEWS) new Image().src = c.images[v];
  }

  _key(e) {
    if (!this.isOpen) return;
    const k = e.key;
    if (k === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (this.el.modal.classList.contains('show')) {
        if (!this.busy) this._closeModal();
      } else this.requestBack();
    } else if (k === 'ArrowLeft' || k === 'ArrowRight') {
      if (this.el.modal.classList.contains('show')) return;
      e.preventDefault();
      e.stopPropagation();
      this.stepView(k === 'ArrowLeft' ? -1 : 1);
    }
  }

  /* ------------------------------------------------------------ selection / views */
  select(id) {
    if (id === this.selected || this.busy) return;
    this.selected = id;
    this.viewIdx = 0;
    this.h.sfx('select');
    this._renderCards();
    this._renderPreview(true);
    // on phones the preview sits above the cards: bring it back into view
    if (this.el.scroll.scrollTop > 4 && window.matchMedia('(max-aspect-ratio: 5/4)').matches) {
      this.el.scroll.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  setView(i) {
    const n = VIEWS.length;
    const next = ((i % n) + n) % n;
    if (next === this.viewIdx) return;
    this.viewIdx = next;
    this._renderPreview(true, true);
  }
  stepView(d) {
    this.h.sfx('select');
    this.setView(this.viewIdx + d);
  }

  /* ------------------------------------------------------------ rendering */
  _renderBalance() {
    this.el.coins.textContent = formatNumber(this.shownCoins);
  }

  _renderCards() {
    for (const c of CHARACTERS) {
      const card = this.cards.get(c.id);
      const st = this.shop.stateOf(c.id);
      card.classList.toggle('is-locked', st === 'locked');
      card.classList.toggle('is-owned', st !== 'locked');
      card.classList.toggle('is-equipped', st === 'equipped');
      card.classList.toggle('is-selected', c.id === this.selected);
      card.setAttribute('aria-pressed', String(c.id === this.selected));
      card.querySelector('.cs-card-price').innerHTML = c.price === 0 ? '<span class="cs-free">FREE</span>' : `${COIN}<span>${price(c)}</span>`;
      const tag = card.querySelector('.cs-card-tag');
      tag.textContent = st === 'equipped' ? 'EQUIPPED' : st === 'unlocked' ? 'UNLOCKED' : 'LOCKED';
    }
  }

  _stateBadge(st) {
    if (st === 'equipped') return `${CHECK}<span>EQUIPPED</span>`;
    if (st === 'unlocked') return `${CHECK}<span>UNLOCKED</span>`;
    return `${LOCK}<span>LOCKED</span>`;
  }

  _renderPreview(animate, viewOnly = false, keepImage = false) {
    const c = getCharacter(this.selected);
    const st = this.shop.stateOf(c.id);
    const view = VIEWS[this.viewIdx];
    const el = this.el;

    el.preview.dataset.state = st;
    el.preview.classList.toggle('is-champion', c.id === 'champion');
    el.badge.className = `cs-state-badge ${st}`;
    el.badge.innerHTML = this._stateBadge(st);

    // big image (cross-fade through a short swap animation)
    const url = c.images[view];
    el.img.alt = `${c.name}, ${view} view`;
    const apply = () => {
      el.box.classList.add('loading');
      el.box.classList.remove('missing', 'raw');
      const probe = new Image();
      probe.onload = () => {
        if (el.img.dataset.want !== url) return;
        el.img.src = probe.src;
        el.box.classList.remove('loading');
        el.img.classList.remove('swap-out');
        el.img.classList.add('swap-in');
        setTimeout(() => el.img.classList.remove('swap-in'), 320);
      };
      probe.onerror = () => {
        if (el.img.dataset.want !== url) return;
        if (!probe.dataset.fb) {
          probe.dataset.fb = '1'; // cutout missing: use the supplied picture
          el.box.classList.add('raw');
          probe.src = c.originals[view];
          return;
        }
        el.box.classList.remove('loading');
        el.box.classList.add('missing');
        el.img.removeAttribute('src');
        el.img.classList.remove('swap-out');
        console.warn('[Zewrunner] missing character image', url);
      };
      el.img.dataset.want = url;
      probe.src = url;
    };
    clearTimeout(this._swapTimer);
    if (keepImage) {
      /* purchase / equip: the picture stays as it is */
    } else if (animate && el.img.getAttribute('src')) {
      el.img.classList.add('swap-out');
      this._swapTimer = setTimeout(apply, 130);
    } else apply();

    this.viewBtns.forEach((b, i) => {
      const v = VIEWS[i];
      const timg = b.querySelector('img');
      if (!viewOnly || timg.dataset.for !== `${c.id}/${v}`) {
        timg.dataset.for = `${c.id}/${v}`;
        timg.onerror = () => {
          timg.onerror = null;
          b.querySelector('.cs-thumb').classList.add('raw');
          timg.src = c.originals[v];
        };
        b.querySelector('.cs-thumb').classList.remove('raw');
        timg.src = c.images[v];
        timg.alt = '';
      }
      b.classList.toggle('on', i === this.viewIdx);
      b.setAttribute('aria-selected', String(i === this.viewIdx));
    });

    if (!viewOnly) {
      el.name.textContent = c.name.toUpperCase();
      el.blurb.textContent = c.blurb;
      el.meta.innerHTML =
        (c.price === 0
          ? '<span class="cs-chip free">FREE</span>'
          : `<span class="cs-chip price">${COIN}<b>${formatNumber(c.price)}</b></span>`) +
        `<span class="cs-chip ${st}">${this._stateBadge(st)}</span>`;
      if (animate) {
        el.preview.classList.remove('flash');
        void el.preview.offsetWidth;
        el.preview.classList.add('flash');
      }
    }
    this._renderAction();
  }

  _renderAction() {
    const c = getCharacter(this.selected);
    const st = this.shop.stateOf(c.id);
    const b = this.el.action;
    b.disabled = false;
    b.className = 'btn cs-action';
    this.el.hint.textContent = '';
    if (st === 'equipped') {
      b.classList.add('btn-ghost', 'is-equipped');
      b.innerHTML = `${CHECK}<span>EQUIPPED</span>`;
      b.disabled = true;
    } else if (st === 'unlocked') {
      b.classList.add('btn-primary');
      b.innerHTML = '<span>EQUIP</span>';
    } else {
      b.classList.add('btn-gold');
      const afford = this.shop.canAfford(c.id);
      if (!afford) b.classList.add('short');
      b.innerHTML = `${LOCK}<span>UNLOCK</span>${COIN}<span>${formatNumber(c.price)}</span>`;
      this.el.hint.textContent = afford
        ? ''
        : `You need ${formatNumber(c.price - this.shop.coins)} more coins. Keep playing to collect them!`;
    }
  }

  /* ------------------------------------------------------------ actions */
  _onAction() {
    if (this.busy) return;
    const c = getCharacter(this.selected);
    const st = this.shop.stateOf(c.id);
    if (st === 'equipped') return;
    if (st === 'unlocked') {
      if (this.shop.equip(c.id)) {
        this.h.onEquip(c.id);
        this.h.sfx('equip');
        this._renderCards();
        this._renderPreview(false, false, true);
        this._pulse(this.cards.get(c.id), 'equip-pop');
        this.el.preview.classList.remove('flash');
        void this.el.preview.offsetWidth;
        this.el.preview.classList.add('flash');
      }
      return;
    }
    // locked
    if (!this.shop.canAfford(c.id)) {
      this._showPoor(c);
      return;
    }
    this._showConfirm(c);
  }

  _pulse(node, cls) {
    if (!node) return;
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
    setTimeout(() => node.classList.remove(cls), 900);
  }

  /* ------------------------------------------------------------ dialogs */
  _openModal({ icon, title, text, buttons }) {
    const m = this.el;
    m.dlgIcon.innerHTML = icon;
    m.dlgTitle.textContent = title;
    m.dlgText.innerHTML = text;
    m.dlgBtns.innerHTML = '';
    for (const b of buttons) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn ${b.cls}`;
      btn.textContent = b.label;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        b.fn(btn);
      });
      m.dlgBtns.appendChild(btn);
    }
    m.modal.classList.add('show');
    m.modal.setAttribute('aria-hidden', 'false');
    const first = m.dlgBtns.lastElementChild;
    if (first) first.focus({ preventScroll: true });
  }

  _closeModal(instant = false) {
    this.el.modal.classList.remove('show');
    this.el.modal.setAttribute('aria-hidden', 'true');
    if (instant) this.el.dlgBtns.innerHTML = '';
  }

  _showPoor(c) {
    this.h.sfx('deny');
    const need = c.price - this.shop.coins;
    this._openModal({
      icon: `<span class="cs-dlg-x">!</span>`,
      title: 'NOT ENOUGH COINS!',
      text: `Keep playing and collect more coins to unlock this character.<br><strong>${esc(c.name)}</strong> costs <b>${formatNumber(c.price)}</b> coins.<br>You have <b>${formatNumber(this.shop.coins)}</b> &mdash; you need <b class="need">${formatNumber(need)}</b> more.`,
      buttons: [{ label: 'OK', cls: 'btn-secondary', fn: () => this._closeModal() }],
    });
  }

  _showConfirm(c) {
    this._openModal({
      icon: LOCK,
      title: 'UNLOCK CHARACTER',
      text: `Unlock <strong>${esc(c.name)}</strong> for <b>${formatNumber(c.price)}</b> coins?`,
      buttons: [
        { label: 'CANCEL', cls: 'btn-ghost', fn: () => this._closeModal() },
        { label: 'UNLOCK', cls: 'btn-gold', fn: (btn) => this._confirmBuy(c, btn) },
      ],
    });
  }

  _confirmBuy(c, btn) {
    if (this.busy) return; // rapid double-clicks are ignored
    this.busy = true;
    for (const b of this.el.dlgBtns.querySelectorAll('button')) b.disabled = true;
    const before = this.shop.coins;
    const res = this.shop.purchase(c.id);
    if (!res.ok) {
      this.busy = false;
      this._closeModal();
      this._renderCards();
      this._renderPreview(false, false, true);
      if (res.reason === 'poor') this._showPoor(c);
      return;
    }
    this._closeModal();
    this.h.sfx('buy');
    this.h.onChange();
    // coin deduction: floating "-price" + counting balance
    this.el.float.textContent = `-${formatNumber(res.price)}`;
    this.el.float.classList.remove('go');
    void this.el.float.offsetWidth;
    this.el.float.classList.add('go');
    this._countTo(before, this.shop.coins);
    this._renderCards();
    this._renderPreview(false, false, true);
    const card = this.cards.get(c.id);
    this._pulse(card, 'unlock-pop');
    this.el.preview.classList.remove('unlocking');
    void this.el.preview.offsetWidth;
    this.el.preview.classList.add('unlocking');
    setTimeout(() => this.el.preview.classList.remove('unlocking'), 1100);
    setTimeout(() => {
      this.busy = false;
    }, 450);
  }

  _countTo(from, to) {
    cancelAnimationFrame(this._countRaf);
    const t0 = performance.now();
    const dur = 650;
    const tick = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - t, 3);
      this.shownCoins = Math.round(from + (to - from) * e);
      this._renderBalance();
      if (t < 1) this._countRaf = requestAnimationFrame(tick);
    };
    this._countRaf = requestAnimationFrame(tick);
    this.el.balance.classList.remove('spend');
    void this.el.balance.offsetWidth;
    this.el.balance.classList.add('spend');
  }
}
