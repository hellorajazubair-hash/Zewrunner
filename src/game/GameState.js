export const State = Object.freeze({
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  GAME_OVER: 'GAME_OVER',
});

// Legal transitions – anything else is rejected, which keeps the state machine honest.
const ALLOWED = {
  [State.MENU]: [State.PLAYING],
  [State.PLAYING]: [State.PAUSED, State.GAME_OVER, State.MENU],
  [State.PAUSED]: [State.PLAYING, State.MENU],
  [State.GAME_OVER]: [State.PLAYING, State.MENU],
};

export class GameState {
  constructor() {
    this.current = State.MENU;
    this.listeners = [];
  }

  is(s) {
    return this.current === s;
  }

  onChange(fn) {
    this.listeners.push(fn);
  }

  /** Returns true when the transition happened. */
  set(next) {
    if (next === this.current) return false;
    if (!ALLOWED[this.current].includes(next)) {
      console.warn(`[GameState] illegal transition ${this.current} -> ${next}`);
      return false;
    }
    const prev = this.current;
    this.current = next;
    this.listeners.forEach((fn) => fn(next, prev));
    return true;
  }
}
