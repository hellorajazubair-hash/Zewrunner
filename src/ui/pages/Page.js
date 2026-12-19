import '../pages.css';

export const BACK_ICON = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M14.5 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const COIN_ICON = `<svg class="cs-coin" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="#ffc728" stroke="#e59400" stroke-width="3"/><circle cx="16" cy="16" r="8.5" fill="none" stroke="#ffe27a" stroke-width="2.4"/><path d="M16 10.5l1.7 3.6 3.9.5-2.9 2.7.8 3.9L16 19.2l-3.5 2 .8-3.9-2.9-2.7 3.9-.5z" fill="#e59400"/></svg>`;

/**
 * A simple full-screen menu page: header (BACK, title, optional right slot) + body.
 * It reuses the Characters page look (.cs / .cs-head). Subclasses fill `this.body`
 * in `build()` and refresh it in `render()`. Escape goes back (or closes a dialog first).
 *
 * options: { id, title, onBack(), sfx(kind), right?: html }
 */
export class Page {
  constructor(options) {
    this.o = options;
    this.root = document.getElementById(options.id);
    this.isOpen = false;
    this.root.innerHTML = `
      <div class="cs-scroll pg-scroll" data-scroll>
        <header class="cs-head">
          <button class="cs-back" type="button" aria-label="Back to main menu">${BACK_ICON}<span>BACK</span></button>
          <h1 class="cs-title"><i class="cs-star" aria-hidden="true">✦</i><span>${options.title}</span><i class="cs-star" aria-hidden="true">✦</i></h1>
          <div class="pg-right">${options.right || ''}</div>
        </header>
        <div class="pg-body"></div>
      </div>
      <div class="cs-modal" aria-hidden="true">
        <div class="cs-dialog" role="alertdialog" aria-modal="true">
          <div class="cs-dlg-icon"></div>
          <h3></h3>
          <p></p>
          <div class="cs-dlg-btns"></div>
        </div>
      </div>`;
    this.scroll = this.root.querySelector('.pg-scroll');
    this.body = this.root.querySelector('.pg-body');
    this.modal = this.root.querySelector('.cs-modal');
    this.root.querySelector('.cs-back').addEventListener('click', () => this.back());
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) this.closeDialog();
    });
    // swipes / clicks on a page must never reach the game input
    this.root.addEventListener('pointerdown', (e) => e.stopPropagation());
    this._onKey = (e) => {
      if (!this.isOpen || e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      if (this.modal.classList.contains('show')) this.closeDialog();
      else this.back();
    };
    this.build();
  }

  build() {}
  render() {}

  open() {
    this.isOpen = true;
    this.closeDialog(true);
    this.render();
    this.scroll.scrollTop = 0;
    window.addEventListener('keydown', this._onKey, true);
  }
  close() {
    this.isOpen = false;
    this.closeDialog(true);
    window.removeEventListener('keydown', this._onKey, true);
  }
  back() {
    this.o.onBack();
  }

  /** Small confirmation dialog: buttons = [{ label, cls, onClick }] */
  dialog({ icon, title, text, buttons }) {
    const d = this.modal;
    d.querySelector('.cs-dlg-icon').innerHTML = icon || '';
    d.querySelector('h3').textContent = title;
    d.querySelector('p').textContent = text;
    const box = d.querySelector('.cs-dlg-btns');
    box.innerHTML = '';
    for (const b of buttons) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `btn ${b.cls || 'btn-secondary'}`;
      el.textContent = b.label;
      el.addEventListener('click', () => b.onClick());
      box.appendChild(el);
    }
    d.classList.add('show');
    d.setAttribute('aria-hidden', 'false');
    const first = box.lastElementChild;
    if (first) first.focus({ preventScroll: true });
  }
  closeDialog() {
    this.modal.classList.remove('show');
    this.modal.setAttribute('aria-hidden', 'true');
  }
}
