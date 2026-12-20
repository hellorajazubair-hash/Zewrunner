import * as THREE from 'three';
import { CONFIG } from '../game/GameConfig.js';
import { clamp, damp, easeInOutCubic } from '../utils/math.js';

const CAM = CONFIG.camera;

/**
 * Third-person follow camera with a cinematic hand-off from the menu view.
 *  - blend 0 -> menu shot (front of the runner, guard + dog behind)
 *  - blend 1 -> gameplay chase cam (behind and above the runner)
 */
export class CameraController {
  constructor(camera) {
    this.camera = camera;
    this.blend = 0;
    this.goal = 0;
    this.followPos = new THREE.Vector3(0, CAM.height, CAM.back);
    this.followLook = new THREE.Vector3(0, CAM.lookY, CAM.lookZ);
    this.menuPos = new THREE.Vector3(...CAM.menuPos);
    this.menuLook = new THREE.Vector3(...CAM.menuLook);
    this.pos = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this._wantPos = new THREE.Vector3();
    this._wantLook = new THREE.Vector3();
    this._mp = new THREE.Vector3();
    this.shake = 0;
    this.time = 0;
    this.aspect = 1;
    this.baseY = 0; // smoothed height of the surface the runner is on (rooftops raise the camera)
    this.fovBoost = 0;
    this._zoom(1);
  }

  setMode(mode, instant = false) {
    this.goal = mode === 'follow' ? 1 : 0;
    if (instant) this.blend = this.goal;
  }

  addShake(amount) {
    this.shake = Math.min(1.2, this.shake + amount);
  }

  resize(aspect) {
    this.aspect = aspect;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  _zoom() {
    // pull the camera back in portrait so all three lanes stay in view
    const a = this.aspect;
    this.zoom = clamp(0.64 / a, 1, 1.6);
  }

  /**
   * @param {number} dt
   * @param {Player} player
   * @param {number} speedFactor 0..1 how close to max speed we are
   * @param {boolean} frozen true while paused – keeps the picture still
   */
  update(dt, player, speedFactor, frozen = false) {
    if (frozen) return;
    this.time += dt;
    this._zoom();
    const z = this.zoom;
    const rate = 1 / CAM.transition;
    this.blend = this.blend < this.goal ? Math.min(this.goal, this.blend + rate * dt) : Math.max(this.goal, this.blend - rate * dt);
    const e = easeInOutCubic(this.blend);

    // desired chase position
    const px = player.x;
    const ground = player.groundY || 0;
    this.baseY = damp(this.baseY, ground, 3.2, dt);
    const lift = this.baseY * 0.8 + Math.min(Math.max(player.y - this.baseY, 0), 3) * 0.32;
    const bob = Math.sin(this.time * 9) * 0.03 * speedFactor;
    const wantPos = this._wantPos.set(px * 0.6, CAM.height * (1 + 0.16 * (z - 1)) + lift + bob, CAM.back * z);
    const wantLook = this._wantLook.set(px * 0.38, CAM.lookY + lift * 0.4, CAM.lookZ);
    const k = this.blend >= 0.999 ? 7 : 12;
    this.followPos.x = damp(this.followPos.x, wantPos.x, k, dt);
    this.followPos.y = damp(this.followPos.y, wantPos.y, k * 0.8, dt);
    this.followPos.z = damp(this.followPos.z, wantPos.z, k, dt);
    this.followLook.x = damp(this.followLook.x, wantLook.x, k, dt);
    this.followLook.y = damp(this.followLook.y, wantLook.y, k, dt);
    this.followLook.z = damp(this.followLook.z, wantLook.z, k, dt);

    // menu shot (portrait pulls back a little)
    const mp = this._mp.copy(this.menuPos);
    mp.z -= (z - 1) * 3.2;
    mp.y += (z - 1) * 0.5;
    const ml = this.menuLook;

    this.pos.lerpVectors(mp, this.followPos, e);
    this.look.lerpVectors(ml, this.followLook, e);
    // swing around the side of the runner during the hand-off
    this.pos.x += Math.sin(e * Math.PI) * 4.2;
    this.pos.y += Math.sin(e * Math.PI) * 1.2;

    // impact shake
    if (this.shake > 0) {
      const s = this.shake * 0.22;
      this.pos.x += (Math.random() - 0.5) * s;
      this.pos.y += (Math.random() - 0.5) * s;
      this.look.x += (Math.random() - 0.5) * s * 0.5;
      this.shake = Math.max(0, this.shake - dt * 2.8);
    }

    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.look);

    // gentle FOV kick with speed, wider in portrait
    const targetFov = CAM.fov + speedFactor * 7 * e + (z > 1 ? (z - 1) * 6 : 0);
    this.fovBoost = damp(this.fovBoost || CAM.fov, targetFov, 4, dt);
    if (Math.abs(this.camera.fov - this.fovBoost) > 0.01) {
      this.camera.fov = this.fovBoost;
      this.camera.updateProjectionMatrix();
    }
  }
}
