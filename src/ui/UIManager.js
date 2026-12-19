import { Hud } from './hud.js';
import { MenuScreen } from './menu.js';
import { GameOverScreen } from './gameOver.js';

/**
 * Wires every HTML overlay to game actions.
 * handlers: { play, pause, resume, restart, menu, toggleSound, click }
 */
export class UIManager {
  constructor(handlers) {
    this.h = handlers;
    this.hud = new Hud();
    this.menu = new MenuScreen();
    this.over = new GameOverScreen();
    this.screens = {
      menu: document.getElementById('screen-menu'),
      pause: document.getElementById('screen-pause'),
      over: document.getElementById('screen-over'),
      characters: document.getElementById('screen-characters'),
      settings: document.getElementById('screen-settings'),
      howto: document.getElementById('screen-howto'),
      missions: document.getElementById('screen-missions'),
    };
    this.toasts = document.getElementById('toasts');
    this.flash = document.getElementById('damage-flash');
    this.curtainEl = document.getElementById('curtain');

    const bind = (id, fn) => {
      document.getElementById(id).addEventListener('click', (e) => {
        e.stopPropagation();
        this.h.click();
        fn();
      });
    };
    bind('btn-play', () => this.h.play());
    bind('btn-characters', () => this.h.characters());
    bind('btn-settings', () => this.h.openPage('settings'));
    bind('btn-howto', () => this.h.openPage('howto'));
    bind('btn-missions', () => this.h.openPage('missions'));
    bind('btn-profile', () => this.h.openProfile());
    bind('btn-pause', () => this.h.pause());
    bind('btn-resume', () => this.h.resume());
    bind('btn-restart', () => this.h.restart());
    bind('btn-again', () => this.h.restart());
    bind('btn-menu-pause', () => this.h.menu());
    bind('btn-menu-over', () => this.h.menu());
    bind('btn-sound-pause', () => this.h.toggleSound());
  }

  _only(name) {
    for (const [k, el] of Object.entries(this.screens)) el.classList.toggle('show', k === name);
  }

  setAvatar(url) {
    this.menu.setAvatar(url);
  }

  showMenu(best, totalCoins) {
    this.menu.setStats(best, totalCoins);
    this.hud.show(false);
    this._only('menu');
  }
  showCharacters() {
    this._only('characters');
  }
  /** 'settings' | 'howto' | 'missions' */
  showPage(name) {
    this._only(name);
  }
  setName(name) {
    this.menu.setName(name);
  }
  showHud(best) {
    this.hud.setBest(best);
    this.hud.reset();
    this.hud.show(true);
    this._only(null);
  }
  showPause() {
    this._only('pause');
    document.getElementById('btn-resume').focus({ preventScroll: true });
  }
  hidePause() {
    this._only(null);
  }
  showGameOver(result) {
    this.hud.show(false);
    this.over.render(result);
    this._only('over');
  }

  setSound(on) {
    this.menu.setSound(on);
  }

  toast(text, color = '#ffffff') {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    el.style.setProperty('--c', color);
    this.toasts.appendChild(el);
    setTimeout(() => el.remove(), 1500);
    while (this.toasts.children.length > 3) this.toasts.firstChild.remove();
  }

  /** Brief white muzzle-flash blink when the chaser fires. */
  shotFlash() {
    const el = document.getElementById('shot-flash');
    el.classList.add('on');
    setTimeout(() => el.classList.remove('on'), 70);
  }

  damage() {
    this.flash.classList.add('on');
    requestAnimationFrame(() => requestAnimationFrame(() => this.flash.classList.remove('on')));
  }

  /** Quick fade-through-colour used to hide hard resets. */
  curtain(duration = 160) {
    this.curtainEl.classList.add('on');
    setTimeout(() => this.curtainEl.classList.remove('on'), duration);
  }

  updateHud(data) {
    this.hud.update(data);
  }
}
