import * as THREE from 'three';
import { buildVillain } from './Villain.js';
import { HumanoidAnimator } from './PlayerAnimator.js';
import { getGlowTexture } from '../world/Textures.js';
import { mat } from './Humanoid.js';
import { ContactShadow } from '../utils/ContactShadow.js';

/**
 * Compact pistol held in the chaser's right hand. Built along the forearm axis
 * (barrel toward -y) so that when the arm is raised forward the barrel points
 * the same way the arm does.
 */
function buildPistol() {
  const g = new THREE.Group();
  const steel = mat(0x2a2c30, { roughness: 0.35, metalness: 0.8 });
  const grip = mat(0x4a3322, { roughness: 0.7 });
  const add = (geo, m, x, y, z, rx = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.rotation.x = rx;
    o.castShadow = true;
    g.add(o);
    return o;
  };
  add(new THREE.BoxGeometry(0.036, 0.2, 0.05), steel, 0, -0.36, -0.004); // slide
  add(new THREE.CylinderGeometry(0.014, 0.014, 0.07, 10), steel, 0, -0.5, -0.004); // barrel
  add(new THREE.BoxGeometry(0.03, 0.07, 0.04), steel, 0, -0.28, 0.0); // rear
  add(new THREE.BoxGeometry(0.034, 0.05, 0.1), grip, 0, -0.3, 0.04, -0.25); // grip
  add(new THREE.BoxGeometry(0.01, 0.05, 0.01), steel, 0, -0.27, 0.0); // hammer/sight
  g.scale.setScalar(1.45);
  g.position.y = -0.1;
  return g;
}

/** The chaser pursuing the runner (modelled on public/Characters/Chaser). Same rig system as the player. */
export class Guard {
  constructor(scene) {
    this.rig = buildVillain();
    this.rig.scaleGroup.scale.setScalar(1.02);
    this.group = this.rig.root;
    this.group.rotation.order = 'YXZ'; // turn first, then tilt with the ramp
    this.pitch = 0; // tilt on a ramp (set by the chase manager)
    this.groundY = 0; // surface under the feet (street, rooftop, ramp)
    this.group.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    this.anim = new HumanoidAnimator(this.rig, { phaseOffset: 1.3 });
    scene.add(this.group);
    this.blob = new ContactShadow(scene, 1.55, 1.9);

    // pistol in the right hand + muzzle flash
    this.gun = buildPistol();
    this.rig.armR.elbow.add(this.gun);
    this.muzzle = new THREE.Group();
    this.muzzle.position.set(0, -0.62, -0.006);
    const fm = new THREE.SpriteMaterial({ map: getGlowTexture(), color: 0xffd36a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    const flash = new THREE.Sprite(fm);
    flash.scale.setScalar(0.9);
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlowTexture(), color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    core.scale.setScalar(0.4);
    this.muzzle.add(flash, core);
    this.muzzle.visible = false;
    this.gun.add(this.muzzle);
    this.flashT = 0;
    this.yaw = 0;
  }

  /** Fire the pistol: returns the muzzle position in world space. */
  fire() {
    this.flashT = 0.09;
    this.muzzle.visible = true;
    this.recoil = 1;
    this.group.updateMatrixWorld(true);
    return this.muzzle.getWorldPosition(new THREE.Vector3());
  }

  /**
   * mode: run | jump | slide | land ; the chaser mirrors what the runner did a moment ago.
   * aim (0..1) raises the pistol toward target {x, z}.
   */
  update(dt, x, y, z, mode, speed, vy = 0, aim = 0, target = null) {
    this.group.position.set(x, y, z);
    this.anim.update(dt, { mode, speed: speed * 0.95, vy, laneVel: 0, t: 0.5 });

    // turn toward the target while aiming, back to facing forward otherwise
    let want = 0;
    if (aim > 0 && target) want = Math.atan2(-(target.x - x), -(target.z - z));
    this.yaw += (want * aim - this.yaw) * (1 - Math.exp(-14 * dt));
    this.group.rotation.y = this.yaw;
    this.group.rotation.x = this.pitch;

    if (aim > 0) {
      // right arm straight out in front, a little above level; left hand steadies
      const kick = (this.recoil || 0) * 0.35;
      this.rig.armR.shoulder.rotation.x = 1.5 * aim + 0.08 + kick;
      this.rig.armR.shoulder.rotation.z = -0.04 * aim;
      this.rig.armR.elbow.rotation.x = 0;
      this.rig.armL.shoulder.rotation.x *= 1 - aim * 0.7;
      this.rig.head.rotation.x = -0.08 * aim;
      this.recoil = Math.max(0, (this.recoil || 0) - dt * 6);
    }
    if (this.flashT > 0) {
      this.flashT -= dt;
      if (this.flashT <= 0) this.muzzle.visible = false;
    }
    this.blob.update(this.group, this.groundY);
  }

  reset() {
    this.pitch = 0;
    this.groundY = 0;
    this.flashT = 0;
    this.muzzle.visible = false;
    this.yaw = 0;
    this.recoil = 0;
    this.group.rotation.y = 0;
    this.group.rotation.x = 0;
  }
}
