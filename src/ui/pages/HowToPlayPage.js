import { Page } from './Page.js';

const I = {
  move: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 24l9-9v6h10v-6l9 9-9 9v-6H19v6z" fill="currentColor"/></svg>`,
  jump: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 7l13 15h-8v10H19V22h-8z" fill="currentColor"/><path d="M13 40h22" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>`,
  slide: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 41L11 26h8V16h10v10h8z" fill="currentColor"/><path d="M13 8h22" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>`,
  coin: `<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="#ffc728" stroke="#e59400" stroke-width="3"/><circle cx="16" cy="16" r="8.5" fill="none" stroke="#ffe27a" stroke-width="2.4"/><path d="M16 10.5l1.7 3.6 3.9.5-2.9 2.7.8 3.9L16 19.2l-3.5 2 .8-3.9-2.9-2.7 3.9-.5z" fill="#e59400"/></svg>`,
};

// The wording matches what the game really supports (see systems/InputManager.js).
const STEPS = [
  { key: 'move', title: 'MOVE', text: 'Press ← → or A D, or swipe left / right, to change lane.' },
  { key: 'jump', title: 'JUMP', text: 'Press ↑, W or Space, or swipe up, to jump over obstacles.' },
  { key: 'slide', title: 'SLIDE', text: 'Press ↓ or S, or swipe down, to slide under overhead obstacles.' },
  { key: 'coin', title: 'COLLECT COINS', text: 'Grab coins as you run to unlock new characters.' },
];

/** How to play: four action cards, one tip and one line about the chaser. */
export class HowToPlayPage extends Page {
  constructor(h) {
    super({ id: 'screen-howto', title: 'HOW TO PLAY', onBack: h.onBack });
  }

  build() {
    this.body.innerHTML = `
      <div class="pg-steps">
        ${STEPS.map(
          (s, i) => `<article class="pg-step pg-step-${s.key}" style="--i:${i}">
            <span class="pg-step-ico">${I[s.key]}</span>
            <h2>${s.title}</h2>
            <p>${s.text}</p>
          </article>`,
        ).join('')}
      </div>
      <p class="pg-tip">AVOID OBSTACLES AND WAGONS. KEEP RUNNING TO ACHIEVE YOUR HIGHEST SCORE!</p>
      <p class="pg-note"><b>THE CHASER</b> runs right behind you. You have one life: hit anything and he catches you.</p>`;
  }
}
