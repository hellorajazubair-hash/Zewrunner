import { Page } from './Page.js';

const WARN = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l9.5 16.5h-19z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M12 10v4.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="17.2" r="1.4" fill="currentColor"/></svg>`;
const MUSIC = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l11-2v12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.6" fill="currentColor"/><circle cx="17.5" cy="16" r="2.6" fill="currentColor"/></svg>`;
const SFX = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`;

const k = (t) => `<kbd>${t}</kbd>`;

/**
 * Settings: music + sound-effect switches, the real controls, and Reset progress.
 * handlers: { audio, onBack(), onReset(), sfx() }
 */
export class SettingsPage extends Page {
  constructor(h) {
    super({ id: 'screen-settings', title: 'SETTINGS', onBack: h.onBack });
    this.h = h;
  }

  build() {
    this.body.innerHTML = `
      <section class="pg-card pg-toggles">
        ${this._row('music', MUSIC, 'MUSIC', 'Background theme')}
        ${this._row('sfx', SFX, 'SOUND EFFECTS', 'Coins, jumps, clicks')}
      </section>
      <section class="pg-card">
        <h2 class="pg-h">CONTROLS</h2>
        <div class="pg-controls">
          <div class="pg-ctl-col">
            <h3>KEYBOARD</h3>
            <p><span>${k('←')}${k('A')}</span><em>Move left</em></p>
            <p><span>${k('→')}${k('D')}</span><em>Move right</em></p>
            <p><span>${k('↑')}${k('W')}${k('Space')}</span><em>Jump</em></p>
            <p><span>${k('↓')}${k('S')}</span><em>Slide</em></p>
            <p><span>${k('Esc')}${k('P')}</span><em>Pause</em></p>
          </div>
          <div class="pg-ctl-col">
            <h3>TOUCH</h3>
            <p><span class="sw">Swipe ←</span><em>Move left</em></p>
            <p><span class="sw">Swipe →</span><em>Move right</em></p>
            <p><span class="sw">Swipe ↑</span><em>Jump</em></p>
            <p><span class="sw">Swipe ↓</span><em>Slide</em></p>
          </div>
        </div>
      </section>
      <div class="pg-reset-row">
        <button class="pg-reset" type="button" id="pg-reset">RESET PROGRESS</button>
      </div>`;
    this.sw = {};
    for (const key of ['music', 'sfx']) {
      const b = this.body.querySelector(`[data-key="${key}"]`);
      this.sw[key] = b;
      b.addEventListener('click', () => this._toggle(key));
    }
    this.body.querySelector('#pg-reset').addEventListener('click', () => this._askReset());
  }

  _row(key, icon, label, sub) {
    return `<div class="pg-row">
      <span class="pg-row-ico">${icon}</span>
      <span class="pg-row-text"><b>${label}</b><small>${sub}</small></span>
      <button class="pg-switch" type="button" role="switch" data-key="${key}" aria-label="${label}"><i></i><span></span></button>
    </div>`;
  }

  render() {
    for (const key of ['music', 'sfx']) {
      const on = key === 'music' ? this.h.audio.musicOn : this.h.audio.sfxOn;
      const b = this.sw[key];
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
      b.querySelector('span').textContent = on ? 'ON' : 'OFF';
    }
  }

  _toggle(key) {
    const a = this.h.audio;
    a.unlock();
    if (key === 'music') a.setMusic(!a.musicOn);
    else a.setSfx(!a.sfxOn);
    this.render();
    this.h.sfx(); // a click you can hear when effects are on
  }

  _askReset() {
    this.h.sfx();
    this.dialog({
      icon: WARN,
      title: 'RESET PROGRESS?',
      text: 'This permanently clears your coins, unlocked characters, best score and missions. Your music and sound settings are kept. This cannot be undone.',
      buttons: [
        { label: 'CANCEL', cls: 'btn-secondary', onClick: () => { this.h.sfx(); this.closeDialog(); } },
        { label: 'RESET', cls: 'btn-danger', onClick: () => this._doReset() },
      ],
    });
  }

  _doReset() {
    this.closeDialog();
    this.h.onReset();
    this.render();
    this._flash('PROGRESS RESET');
  }

  _flash(text) {
    const btn = this.body.querySelector('#pg-reset');
    btn.textContent = text;
    btn.classList.add('done');
    clearTimeout(this._t);
    this._t = setTimeout(() => {
      btn.textContent = 'RESET PROGRESS';
      btn.classList.remove('done');
    }, 1800);
  }
}
