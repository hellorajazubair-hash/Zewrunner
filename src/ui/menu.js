import './menu.css';
import { formatNumber } from '../utils/helpers.js';

const SOUND_ON = `<svg class="snd-svg" viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
const SOUND_OFF = `<svg class="snd-svg" viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="#ff4d6d" stroke-width="2.4" stroke-linecap="round"/></svg>`;

/** Main-menu content + the sound toggle widgets (menu and pause menu share state). */
export class MenuScreen {
  constructor() {
    this.root = document.getElementById('screen-menu');
    this.best = document.getElementById('menu-best');
    this.coins = document.getElementById('menu-coins');
    this.coinsTop = document.getElementById('menu-coins-top');
    this.avatar = document.getElementById('menu-avatar');
    this.soundMenu = document.getElementById('btn-sound-menu');
    this.soundPause = document.getElementById('btn-sound-pause');
  }

  setStats(best, totalCoins) {
    this.best.textContent = formatNumber(best);
    this.coins.textContent = formatNumber(totalCoins);
    this.coinsTop.textContent = formatNumber(totalCoins);
  }

  /** Face portrait of the equipped character (cropped from its front picture). */
  setAvatar(url) {
    if (this.avatar.getAttribute('src') !== url) this.avatar.src = url;
  }

  setSound(on) {
    this.soundMenu.innerHTML = on ? SOUND_ON : SOUND_OFF;
    this.soundMenu.setAttribute('aria-pressed', String(on));
    this.soundPause.querySelector('.snd-ico').innerHTML = on ? SOUND_ON : SOUND_OFF;
    this.soundPause.querySelector('.snd-label').textContent = on ? 'SOUND ON' : 'SOUND OFF';
  }
}
