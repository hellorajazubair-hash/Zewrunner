/**
 * A single requestAnimationFrame loop with clamped delta time.
 * start() is idempotent so a restart can never create a second loop.
 */
export class GameLoop {
  constructor(tick, maxDelta = 1 / 20) {
    this.tick = tick;
    this.maxDelta = maxDelta;
    this.running = false;
    this.last = 0;
    this.raf = 0;
    this._frame = this._frame.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this._frame);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  _frame(now) {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this._frame);
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (!(dt > 0)) return;
    if (dt > this.maxDelta) dt = this.maxDelta; // tab switches / hitches
    this.tick(dt);
  }
}
