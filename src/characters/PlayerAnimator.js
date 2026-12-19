import { clamp, damp } from '../utils/math.js';

const KEYS = [
  'bodyY', 'bodyPitch', 'bodyRoll', 'bodyYaw', 'twist', 'spinePitch', 'headPitch', 'headYaw',
  'hipL', 'hipR', 'kneeL', 'kneeR', 'shL', 'shR', 'elL', 'elR', 'spreadL', 'spreadR', 'footL', 'footR',
];

/**
 * Procedural, frame-rate independent pose animator for a Humanoid rig.
 * A target pose is computed for the current mode and the rig eases toward it,
 * which gives smooth blends between running, jumping, sliding and stumbling.
 *
 * modes: run | jump | land | slide | stumble | fall
 */
export class HumanoidAnimator {
  constructor(rig, { phaseOffset = 0, bulk = 1 } = {}) {
    this.rig = rig;
    this.phase = phaseOffset;
    this.pose = {};
    this.target = {};
    KEYS.forEach((k) => {
      this.pose[k] = 0;
      this.target[k] = 0;
    });
    this.mode = 'run';
    this.time = 0;
    this.stepped = 0; // 0 none, otherwise 1/-1 on a footfall this frame
    this.lastHalf = 0;
    this.bulk = bulk;
  }

  /**
   * @param {number} dt
   * @param {object} s {mode, speed, vy, laneVel, t (0..1 progress for timed modes)}
   */
  update(dt, s) {
    this.time += dt;
    this.mode = s.mode;
    const T = this.target;
    const speed = s.speed ?? 15;
    const lane = s.laneVel ?? 0;
    let lambda = 32;

    if (s.mode === 'run' || s.mode === 'stumble') {
      const omega = (s.mode === 'stumble' ? 7 : 8.5 + speed * 0.13) * (speed < 0.5 ? 0.3 : 1);
      this.phase += omega * dt;
    }
    const p = this.phase;
    const sp = Math.sin(p);
    const cp = Math.cos(p);

    // default (run)
    T.bodyY = 0.02 + 0.06 * Math.cos(2 * p);
    T.bodyPitch = -0.15;
    T.twist = sp * 0.2;
    T.spinePitch = -0.04;
    T.headPitch = 0.1 + 0.03 * Math.sin(2 * p);
    T.headYaw = -sp * 0.1;
    T.hipL = sp * 0.95;
    T.hipR = -sp * 0.95;
    T.kneeL = -(0.28 + 1.15 * Math.max(0, cp));
    T.kneeR = -(0.28 + 1.15 * Math.max(0, -cp));
    T.shL = -sp * 1.05;
    T.shR = sp * 1.05;
    T.elL = 1.15 + 0.35 * sp;
    T.elR = 1.15 - 0.35 * sp;
    T.spreadL = 0.08;
    T.spreadR = 0.08;
    T.footL = -0.2 * Math.max(0, cp);
    T.footR = -0.2 * Math.max(0, -cp);
    T.bodyRoll = sp * 0.03;
    T.bodyYaw = 0;

    switch (s.mode) {
      case 'jump': {
        lambda = 20;
        const rising = (s.vy ?? 0) > 0;
        T.bodyY = 0.0;
        T.bodyPitch = rising ? -0.08 : -0.02;
        T.twist = 0.1;
        T.hipL = rising ? 1.15 : 0.55;
        T.kneeL = rising ? -1.55 : -0.5;
        T.hipR = rising ? -0.45 : 0.1;
        T.kneeR = rising ? -1.2 : -0.35;
        T.shL = rising ? 2.5 : 1.9;
        T.shR = rising ? 2.1 : 1.6;
        T.elL = rising ? 0.35 : 0.2;
        T.elR = rising ? 0.45 : 0.2;
        T.spreadL = rising ? 0.2 : 0.65;
        T.spreadR = rising ? 0.2 : 0.65;
        T.headPitch = -0.05;
        T.footL = 0.2;
        T.footR = 0.2;
        break;
      }
      case 'land': {
        lambda = 26;
        const k = Math.sin(clamp(s.t ?? 0, 0, 1) * Math.PI);
        T.bodyY = -0.22 * k;
        T.bodyPitch = -0.15 - 0.25 * k;
        T.hipL = T.hipR = 0.6 * k;
        T.kneeL = T.kneeR = -1.1 * k;
        T.shL = T.shR = 0.7;
        T.elL = T.elR = 1.0;
        break;
      }
      case 'slide': {
        lambda = 22;
        T.bodyPitch = 1.15;
        T.bodyY = -0.44;
        T.spinePitch = 0.05;
        T.twist = 0;
        T.hipL = 0.1;
        T.hipR = 0.3;
        T.kneeL = -0.2;
        T.kneeR = -0.55;
        T.shL = -0.6;
        T.shR = -0.2;
        T.elL = 0.7;
        T.elR = 0.5;
        T.spreadL = 0.35;
        T.spreadR = 0.35;
        T.headPitch = -0.7;
        T.footL = 0.5;
        T.footR = 0.5;
        T.bodyRoll = 0;
        break;
      }
      case 'stumble': {
        lambda = 24;
        const t = clamp(s.t ?? 0, 0, 1);
        const k = Math.sin(Math.min(1, t * 1.3) * Math.PI);
        T.bodyPitch = -0.2 - 0.55 * k;
        T.bodyY = -0.08 * k;
        T.shL = Math.sin(p * 1.6) * 2.1;
        T.shR = -Math.sin(p * 1.6) * 2.1;
        T.elL = T.elR = 0.5;
        T.spreadL = T.spreadR = 0.5 * k + 0.1;
        T.headPitch = -0.3 * k;
        T.bodyRoll = Math.sin(p) * 0.12 * k;
        break;
      }
      case 'fall': {
        lambda = 9;
        T.bodyPitch = -1.45;
        T.bodyY = -0.73;
        T.twist = 0.15;
        T.shL = 2.7;
        T.shR = 2.5;
        T.elL = 0.2;
        T.elR = 0.3;
        T.spreadL = 0.6;
        T.spreadR = 0.6;
        T.hipL = 0.15;
        T.hipR = -0.1;
        T.kneeL = -0.2;
        T.kneeR = -0.5;
        T.headPitch = -0.5;
        T.bodyRoll = 0.06;
        T.footL = 0.5;
        T.footR = 0.5;
        break;
      }
      default:
        break;
    }

    // lane-change lean/turn (all modes except slide/fall)
    if (s.mode !== 'fall' && s.mode !== 'slide') {
      T.bodyRoll += clamp(-lane * 0.03, -0.4, 0.4);
      T.bodyYaw = clamp(-lane * 0.02, -0.4, 0.4);
    }

    // ease the pose toward the target
    const P = this.pose;
    for (const k of KEYS) P[k] = damp(P[k], T[k], lambda, dt);

    // footstep detection (every half cycle)
    this.stepped = 0;
    if (s.mode === 'run') {
      const half = Math.floor(this.phase / Math.PI);
      if (half !== this.lastHalf) {
        this.stepped = half % 2 === 0 ? 1 : -1;
        this.lastHalf = half;
      }
    }
    this.apply();
  }

  apply() {
    const r = this.rig;
    const P = this.pose;
    r.body.position.y = (r.hipY ?? 0.93) + P.bodyY;
    r.body.rotation.set(P.bodyPitch, P.bodyYaw, P.bodyRoll);
    r.spine.rotation.set(P.spinePitch, P.twist, 0);
    r.head.rotation.set(P.headPitch, P.headYaw, 0);
    r.legL.hip.rotation.x = P.hipL;
    r.legR.hip.rotation.x = P.hipR;
    r.legL.knee.rotation.x = P.kneeL;
    r.legR.knee.rotation.x = P.kneeR;
    r.legL.foot.rotation.x = P.footL;
    r.legR.foot.rotation.x = P.footR;
    r.armL.shoulder.rotation.set(P.shL, 0, -P.spreadL);
    r.armR.shoulder.rotation.set(P.shR, 0, P.spreadR);
    r.armL.elbow.rotation.x = P.elL;
    r.armR.elbow.rotation.x = P.elR;
    // long coat: the skirt panels follow the legs with a damped swing
    if (r.coatL) {
      r.coatL.rotation.x = clamp(P.hipL * (P.hipL < 0 ? 0.95 : 0.6), -0.9, 0.85);
      r.coatR.rotation.x = clamp(P.hipR * (P.hipR < 0 ? 0.95 : 0.6), -0.9, 0.85);
      r.coatL.rotation.z = 0.06 + Math.abs(P.hipL) * 0.05;
      r.coatR.rotation.z = -0.06 - Math.abs(P.hipR) * 0.05;
    }
  }
}
