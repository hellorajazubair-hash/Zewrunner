import { formatNumber, Save } from '../../utils/helpers.js';
import { Stats, cleanName, NAME_MAX } from '../../systems/Stats.js';

const X = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>`;
const PENCIL = `<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M4 20l1-4.2L16.6 4.2a2 2 0 012.8 0l.4.4a2 2 0 010 2.8L8.2 19z" fill="currentColor"/></svg>`;
const OK = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const COIN = `<svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="#ffc728" stroke="#e59400" stroke-width="3"/><circle cx="16" cy="16" r="8.5" fill="none" stroke="#ffe27a" stroke-width="2.4"/><path d="M16 10.5l1.7 3.6 3.9.5-2.9 2.7.8 3.9L16 19.2l-3.5 2 .8-3.9-2.9-2.7 3.9-.5z" fill="#e59400"/></svg>`;
const STAR = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 2.5l2.9 6.2 6.6.8-4.9 4.6 1.3 6.7L12 17.5l-5.9 3.3 1.3-6.7L2.5 9.5l6.6-.8z" fill="#ffd23f" stroke="#c88a10" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
const PERSON = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="7.5" r="4" fill="#8fb2f0"/><path d="M4 21c0-4.6 3.6-8 8-8s8 3.4 8 8z" fill="#8fb2f0"/></svg>`;

/**
 * Small floating player profile (not a page): avatar, editable name and three stats.
 * handlers: { onClose(), onRename(name), sfx() }
 */
export class ProfilePopup {
  constructor(h) {
    this.h = h;
    this.root = document.getElementById('profile-pop');
    this.isOpen = false;
    this.editing = false;
    this.root.innerHTML = `
      <div class="pp-card" role="dialog" aria-modal="true" aria-labelledby="pp-title">
        <button class="pp-close" type="button" aria-label="Close profile">${X}</button>
        <h2 id="pp-title" class="pp-title">PLAYER PROFILE</h2>
        <div class="pp-avatar"><img alt="" draggable="false" /></div>
        <div class="pp-name-row">
          <span class="pp-name"></span>
          <button class="pp-edit" type="button" aria-label="Edit name">${PENCIL}</button>
        </div>
        <form class="pp-form" novalidate>
          <input class="pp-input" type="text" maxlength="${NAME_MAX}" autocomplete="off" spellcheck="false" aria-label="Player name" />
          <button class="pp-save" type="submit" aria-label="Save name">${OK}</button>
        </form>
        <p class="pp-error" role="alert"></p>
        <div class="pp-stats">
          <div class="pp-stat">${STAR}<small>BEST SCORE</small><b class="pp-best"></b></div>
          <div class="pp-stat">${COIN}<small>TOTAL COINS COLLECTED</small><b class="pp-life"></b></div>
          <div class="pp-stat">${PERSON}<small>CHARACTERS UNLOCKED</small><b class="pp-chars"></b></div>
        </div>
      </div>`;
    const q = (s) => this.root.querySelector(s);
    this.el = {
      img: q('.pp-avatar img'),
      name: q('.pp-name'),
      nameRow: q('.pp-name-row'),
      edit: q('.pp-edit'),
      form: q('.pp-form'),
      input: q('.pp-input'),
      error: q('.pp-error'),
      best: q('.pp-best'),
      life: q('.pp-life'),
      chars: q('.pp-chars'),
    };
    q('.pp-close').addEventListener('click', () => this.requestClose());
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) this.requestClose(); // click outside the panel
    });
    this.root.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.el.edit.addEventListener('click', () => this._startEdit());
    this.el.form.addEventListener('submit', (e) => {
      e.preventDefault();
      this._saveEdit();
    });
    this.el.input.addEventListener('input', () => (this.el.error.textContent = ''));
    this._onKey = (e) => {
      if (!this.isOpen) return;
      // while the popup is open no key may reach the game (Space would start a run)
      e.stopPropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        if (this.editing) this._cancelEdit();
        else this.requestClose();
      }
    };
  }

  setAvatar(url) {
    if (this.el.img.getAttribute('src') !== url) this.el.img.src = url;
  }

  open() {
    this.isOpen = true;
    this._cancelEdit(true);
    this.render();
    this.root.classList.add('show');
    this.root.setAttribute('aria-hidden', 'false');
    window.addEventListener('keydown', this._onKey, true);
    this.root.querySelector('.pp-close').focus({ preventScroll: true });
  }

  close() {
    this.isOpen = false;
    this.editing = false;
    this.root.classList.remove('show');
    this.root.setAttribute('aria-hidden', 'true');
    window.removeEventListener('keydown', this._onKey, true);
  }

  requestClose() {
    this.h.onClose();
  }

  render() {
    this.el.name.textContent = Save.data.playerName;
    this.el.best.textContent = formatNumber(Stats.best);
    this.el.life.textContent = formatNumber(Stats.lifetimeCoins);
    this.el.chars.textContent = `${Stats.unlocked} / ${Stats.total}`;
  }

  _startEdit() {
    this.h.sfx();
    this.editing = true;
    this.root.classList.add('editing');
    this.el.input.value = Save.data.playerName;
    this.el.error.textContent = '';
    this.el.input.focus();
    this.el.input.select();
  }

  _cancelEdit(silent) {
    if (!this.editing && silent) return;
    this.editing = false;
    this.root.classList.remove('editing');
    this.el.error.textContent = '';
  }

  _saveEdit() {
    const raw = this.el.input.value;
    const name = cleanName(raw);
    if (!name) {
      this.el.error.textContent = raw.trim() ? `Name must be 1–${NAME_MAX} characters.` : 'Please enter a name.';
      this.el.input.focus();
      return;
    }
    this.h.onRename(name);
    this.editing = false;
    this.root.classList.remove('editing');
    this.render();
  }
}
