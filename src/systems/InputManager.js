/**
 * Keyboard + touch/pointer swipe input.
 * Emits abstract actions: 'left' | 'right' | 'jump' | 'slide' | 'pause'.
 * Key auto-repeat is ignored so holding Space never causes continuous jumping.
 */
const KEYMAP = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'jump',
  KeyW: 'jump',
  Space: 'jump',
  ArrowDown: 'slide',
  KeyS: 'slide',
  Escape: 'pause',
  KeyP: 'pause',
};

const SWIPE_MIN = 22; // px

export class InputManager {
  constructor(target, onAction) {
    this.onAction = onAction;
    this.target = target;
    this.pointer = null;

    this._key = (e) => {
      const action = KEYMAP[e.code];
      if (!action) return;
      // keep the browser from scrolling with space / arrows while the game is focused
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (e.repeat) return;
      this.onAction(action, 'key');
    };
    this._down = (e) => {
      if (e.target.closest && e.target.closest('button, .panel')) return;
      this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, done: false };
    };
    this._move = (e) => {
      const p = this.pointer;
      if (!p || p.id !== e.pointerId || p.done) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN) return;
      if (Math.abs(dx) > Math.abs(dy)) this.onAction(dx < 0 ? 'left' : 'right', 'swipe');
      else this.onAction(dy < 0 ? 'jump' : 'slide', 'swipe');
      p.done = true; // exactly one action per swipe; lift and swipe again for the next
    };
    this._up = (e) => {
      if (this.pointer && this.pointer.id === e.pointerId) this.pointer = null;
    };
    this._prevent = (e) => e.preventDefault();
    // scrollable pages (character collection) keep native touch scrolling
    this._touchMove = (e) => {
      if (e.target.closest && e.target.closest('[data-scroll]')) return;
      e.preventDefault();
    };

    window.addEventListener('keydown', this._key);
    target.addEventListener('pointerdown', this._down);
    window.addEventListener('pointermove', this._move);
    window.addEventListener('pointerup', this._up);
    window.addEventListener('pointercancel', this._up);
    // stop the page from scrolling / zooming while playing
    target.addEventListener('touchmove', this._touchMove, { passive: false });
    document.addEventListener('gesturestart', this._prevent);
    target.addEventListener('contextmenu', this._prevent);
  }

  dispose() {
    window.removeEventListener('keydown', this._key);
    this.target.removeEventListener('pointerdown', this._down);
    window.removeEventListener('pointermove', this._move);
    window.removeEventListener('pointerup', this._up);
    window.removeEventListener('pointercancel', this._up);
  }
}
