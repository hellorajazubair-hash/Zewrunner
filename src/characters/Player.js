import * as THREE from 'three';
import { ContactShadow } from '../utils/ContactShadow.js';
import { buildMainCharacter } from './MainCharacter.js';
import { HumanoidAnimator } from './PlayerAnimator.js';
import { CONFIG } from '../game/GameConfig.js';
import { clamp, damp } from '../utils/math.js';
import { Surfaces, RAMP } from '../systems/Surfaces.js';

const P = CONFIG.player;
const GRAVITY = (2 * P.jumpHeight) / (P.jumpUpTime * P.jumpUpTime);
const JUMP_V = GRAVITY * P.jumpUpTime;
const _s = { top: 0, kind: 0, slope: 0 };

export class Player {
  constructor(scene) {
    this.scene = scene;
    // every outfit is built once on first use and kept, so swapping is instant
    this.rigs = new Map();
    this.variant = 'simple';
    this.rig = this._rigFor(this.variant);
    this.group = this.rig.root;
    this.anim = this._animFor(this.variant);
    scene.add(this.group);
    this.blob = new ContactShadow(scene, 1.35, 1.7);

    // power-up visuals
    this.shieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.25, 20, 14),
      new THREE.MeshBasicMaterial({ color: 0x4fc3ff, transparent: true, opacity: 0.22, depthWrite: false }),
    );
    this.shieldMesh.position.y = 0.95;
    this.shieldMesh.visible = false;
    this.group.add(this.shieldMesh);

    this.magnetRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.1, 0.05, 6, 28),
      new THREE.MeshBasicMaterial({ color: 0xff4d6d, transparent: true, opacity: 0.8 }),
    );
    this.magnetRing.rotation.x = Math.PI / 2;
    this.magnetRing.position.y = 0.12;
    this.magnetRing.visible = false;
    this.group.add(this.magnetRing);

    this.onEvent = () => {};
    this.world = []; // obstacle list the runner can stand on (set by the game)
    this.reset();
  }

  _rigFor(id) {
    let e = this.rigs.get(id);
    if (!e) {
      const rig = buildMainCharacter(id);
      rig.root.traverse((o) => {
        if (o.isMesh) o.castShadow = true;
      });
      e = { rig, anim: new HumanoidAnimator(rig) };
      this.rigs.set(id, e);
    }
    return e.rig;
  }

  _animFor(id) {
    return this.rigs.get(id).anim;
  }

  /**
   * Switch the cosmetic outfit. Cosmetic only: size, collision box and animation
   * are identical for every outfit, so no gameplay value changes.
   */
  setVariant(id) {
    if (id === this.variant) return;
    const old = this.group;
    const pos = old.position.clone();
    const rig = this._rigFor(id);
    this.scene.remove(old);
    old.remove(this.shieldMesh);
    old.remove(this.magnetRing);
    this.variant = id;
    this.rig = rig;
    this.group = rig.root;
    this.anim = this._animFor(id);
    this.group.add(this.shieldMesh);
    this.group.add(this.magnetRing);
    this.group.position.copy(pos);
    this.scene.add(this.group);
    this.anim.phase = 0;
    this.anim.lastHalf = 0;
    for (let i = 0; i < 20; i++) this.anim.update(0.05, { mode: 'run', speed: 15 });
  }

  reset() {
    this.lane = 1;
    this.prevLane = 1;
    this.x = 0;
    this.y = 0;
    this.vy = 0;
    this.grounded = true;
    this.groundY = 0; // top of whatever is under the runner (street, rooftop or ramp)
    this.coyote = 0;
    this.sliding = false;
    this.slideT = 0;
    this.landT = 1;
    this.fastFall = false;
    this.jumpBuffer = 0;
    this.slideOnLand = false;
    this.stumbleT = 1; // 1 = not stumbling
    this.invulnerable = 0;
    this.fallen = false;
    this.laneVel = 0;
    this.shield = false;
    this.magnet = false;
    this.time = 0;
    this.group.position.set(0, 0, 0);
    this.group.visible = true;
    this.shieldMesh.visible = false;
    this.magnetRing.visible = false;
    this.anim.phase = 0;
    this.anim.lastHalf = 0;
    this.mode = 'run';
    this.anim.update(0.0001, { mode: 'run', speed: 15 });
    for (let i = 0; i < 20; i++) this.anim.update(0.05, { mode: 'run', speed: 15 });
  }

  get active() {
    return !this.fallen;
  }

  moveLane(dir) {
    if (this.fallen) return false;
    const next = clamp(this.lane + dir, 0, 2);
    if (next === this.lane) return false;
    this.prevLane = this.lane;
    this.lane = next;
    this.onEvent('lane', dir);
    return true;
  }

  jump() {
    if (this.fallen) return;
    if (this.grounded || this.coyote > 0) {
      this.grounded = false;
      this.coyote = 0;
      this.vy = JUMP_V;
      this.sliding = false;
      this.slideT = 0;
      this.fastFall = false;
      this.slideOnLand = false;
      this.onEvent('jump');
    } else {
      this.jumpBuffer = P.jumpBuffer; // safe buffer so near-landing presses are not lost
    }
  }

  slide() {
    if (this.fallen) return;
    if (this.grounded) {
      this.sliding = true;
      this.slideT = P.slideTime;
      this.onEvent('slide');
    } else {
      this.fastFall = true; // drop quickly, slide on landing
      this.slideOnLand = true;
      this.jumpBuffer = 0;
    }
  }

  stumble(severity = 1) {
    this.stumbleT = 0;
    this.stumbleDur = P.stumbleTime * (severity < 1 ? 0.6 : 1);
    this.sliding = false;
    this.slideT = 0;
  }

  fall() {
    this.fallen = true;
    this.sliding = false;
    this.group.visible = true;
  }

  setShield(on) {
    this.shield = on;
    this.shieldMesh.visible = on;
  }
  setMagnet(on) {
    this.magnet = on;
    this.magnetRing.visible = on;
  }

  /** Hitbox in world space (player is always at z = 0). */
  getBounds(out) {
    out.x0 = this.x - P.halfW;
    out.x1 = this.x + P.halfW;
    out.y0 = this.y;
    out.y1 = this.y + (this.sliding ? P.slideHeight : P.standHeight);
    out.z0 = -P.halfD;
    out.z1 = P.halfD;
    return out;
  }

  update(dt, speed) {
    this.time += dt;
    const prevX = this.x;
    if (!this.fallen) {
      this.x = damp(this.x, CONFIG.laneX[this.lane], P.laneRate, dt);
    }
    this.laneVel = (this.x - prevX) / dt;

    // vertical motion (exact for constant gravity, frame-rate independent)
    const reach = P.stepUp + speed * dt * 0.25;
    if (this.grounded) {
      // follow the street / rooftop / ramp under the feet; walking off an edge starts a fall
      Surfaces.query(this.world, this.x, this.y + reach, _s);
      if (_s.top >= this.y - (0.3 + speed * dt * 0.3)) {
        this.y = _s.top;
        this.groundY = _s.top;
      } else {
        this.grounded = false;
        this.vy = 0;
        this.coyote = P.coyote;
        this.fastFall = false;
      }
    }
    if (!this.grounded) {
      const g = GRAVITY * (this.fastFall ? P.fastFall : 1);
      const yPrev = this.y;
      const vyPrev = this.vy;
      this.y += vyPrev * dt - 0.5 * g * dt * dt;
      this.vy -= g * dt;
      if (this.jumpBuffer > 0) this.jumpBuffer -= dt;
      if (this.coyote > 0) this.coyote -= dt;
      // jumping on an up-ramp keeps the usual arc above the slope instead of being swallowed by it
      Surfaces.query(this.world, this.x, yPrev + 0.05, _s);
      const lift = _s.kind === RAMP && _s.slope > 0 ? _s.slope * speed * dt : 0;
      this.y += lift;
      Surfaces.query(this.world, this.x, yPrev + lift + 0.05, _s);
      this.groundY = _s.top;
      if (this.y <= _s.top) {
        this.y = _s.top;
        if (vyPrev <= 0) {
          this.vy = 0;
          this.grounded = true;
          this.coyote = 0;
          this.fastFall = false;
          this.landT = 0;
          this.onEvent('land');
          if (this.jumpBuffer > 0 && !this.fallen) {
            this.jumpBuffer = 0;
            this.jump();
          } else if (this.slideOnLand) {
            this.slideOnLand = false;
            this.slide();
          }
        }
      }
    }
    if (this.sliding) {
      this.slideT -= dt;
      if (this.slideT <= 0) {
        this.sliding = false;
        this.slideT = 0;
      }
    }
    if (this.landT < 1) this.landT = Math.min(1, this.landT + dt / 0.22);
    if (this.stumbleT < 1) this.stumbleT = Math.min(1, this.stumbleT + dt / (this.stumbleDur || P.stumbleTime));
    if (this.invulnerable > 0) this.invulnerable -= dt;

    // choose animation mode
    let mode = 'run';
    let t = 0;
    if (this.fallen) mode = 'fall';
    else if (this.stumbleT < 1) {
      mode = 'stumble';
      t = this.stumbleT;
    } else if (!this.grounded) mode = 'jump';
    else if (this.sliding) mode = 'slide';
    else if (this.landT < 1) {
      mode = 'land';
      t = this.landT;
    }
    this.mode = mode;
    this.anim.update(dt, { mode, speed, vy: this.vy, laneVel: this.laneVel, t });
    if (this.anim.stepped) this.onEvent('step', this.anim.stepped);

    this.group.position.set(this.x, this.y, 0);
    // blink while invulnerable
    this.group.visible = !(this.invulnerable > 0 && !this.fallen && Math.floor(this.time * 16) % 2 === 0);
    this.blob.update(this.group, this.groundY);

    if (this.shieldMesh.visible) {
      const s = 1 + Math.sin(this.time * 6) * 0.04;
      this.shieldMesh.scale.setScalar(s);
    }
    if (this.magnetRing.visible) {
      this.magnetRing.rotation.z += dt * 4;
      this.magnetRing.scale.setScalar(1 + Math.sin(this.time * 8) * 0.08);
    }
  }

  /** Menu idle: keep running on the spot, facing the camera. */
  updateMenu(dt) {
    this.time += dt;
    this.x = damp(this.x, 0, 8, dt);
    this.anim.update(dt, { mode: 'run', speed: 9, laneVel: 0 });
    this.group.position.set(this.x, 0, 0);
    this.group.visible = true;
    this.blob.update(this.group, 0);
  }
}
