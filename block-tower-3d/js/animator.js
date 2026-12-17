/* 블록타워 3D 시제품 — 사람 애니메이션
   ────────────────────────────────────────────────────────────
   원칙: 등속 회전 없음.
     · 예비동작 → 동작 → 팔로우스루/오버슈트
     · 무게감(엉덩이가 내려가고, 무거운 부위는 늦게 따라온다)
     · 2차 동작(고개·팔·손가락이 몸통보다 반 박자 늦게, 스프링으로 감쇠)
   다리·발은 2본 IK 로 발 목표 위치를 잡아, 발이 땅에서
   떠 보이거나 미끄러져 보이지 않게 한다.
*/
import * as THREE from '../vendor/three.module.min.js';
import { DIM } from './skeleton.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeInCubic = (t) => Math.pow(clamp(t, 0, 1), 3);
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/* 키프레임 곡선(코사인 이징) — 관절을 애니메이터처럼 곡선으로 잇는다 */
function curve(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i], [t1, v1] = keys[i + 1];
    if (t <= t1) {
      const u = clamp((t - t0) / (t1 - t0 || 1), 0, 1);
      return v0 + (v1 - v0) * (0.5 - 0.5 * Math.cos(Math.PI * u));
    }
  }
  return keys[keys.length - 1][1];
}

class Spring {
  constructor(x = 0, k = 160, d = 15) { this.x = x; this.v = 0; this.k = k; this.d = d; }
  step(dt, target = 0) {
    const a = (target - this.x) * this.k - this.v * this.d;
    this.v += a * dt;
    this.x += this.v * dt;
    return this.x;
  }
}

const THIGH_LEN = DIM.hipJointY - DIM.kneeY;   // 0.42
const SHIN_LEN = DIM.kneeY - DIM.ankleY;       // 0.41
const LEG_MAX = THIGH_LEN + SHIN_LEN;
const CYCLE = 1.16;                            // 한 걸음 왕복(초)

const KEYS = ['hipsY', 'hipsX', 'hipsYaw', 'hipsRoll', 'hipsPitch',
  'spineX', 'spineYaw', 'spineRoll', 'chestX', 'chestYaw', 'chestRoll', 'chestScale',
  'neckX', 'headX', 'headYaw', 'headRoll', 'shZ',
  'armXL', 'armXR', 'armZL', 'armZR', 'elbowL', 'elbowR', 'handXL', 'handXR', 'finger',
  'footYL', 'footYR', 'footZL', 'footZR', 'pitchL', 'pitchR'];

export class Animator {
  constructor(rig) {
    this.rig = rig;
    this.t = 0;

    this.walkW = 0;
    this.wantWalk = false;
    this.walkPhase = 0.1;

    this.jumpOn = false;
    this.jphase = '';
    this.jt = 0;
    this.rootY = 0;
    this.vy = 0;
    this.jw = 0;
    this.onLand = null;

    this.blinkTimer = 1.6 + Math.random() * 2.2;
    this.blinking = false;
    this.blinkT = 0;
    this.blinkClose = 0;

    this.fidgetYaw = new Spring(0, 55, 8.5);
    this.fidgetPitch = new Spring(0, 45, 8.5);
    this.fidgetRoll = new Spring(0, 45, 8.5);
    this.fidgetTimer = 2.4;
    this.fidgetTarget = { yaw: 0, pitch: 0, roll: 0 };

    this.headLagX = new Spring(0, 90, 11);
    this.headLagY = new Spring(0, 80, 11);
    this.settle = new Spring(0, 260, 17);

    this._e = new THREE.Euler();
    this._q = new THREE.Quaternion();

    this.idle = this.base();
    this.walk = this.base();
    this.jumpPose = this.base();
    this.out = this.base();
  }

  base() {
    const P = {};
    for (const k of KEYS) P[k] = 0;
    Object.assign(P, {
      hipsY: -0.014, hipsPitch: 0.014, spineX: 0.024, chestX: 0.012,
      neckX: -0.022, headX: 0.006, chestScale: 1,
      armZL: 0.115, armZR: 0.115, elbowL: 0.17, elbowR: 0.17, finger: 0.05,
      footYL: DIM.ankleY, footYR: DIM.ankleY,
      footZL: 0.012, footZR: 0.012, pitchL: 0, pitchR: 0,
    });
    return P;
  }

  jump() {
    if (this.jumpOn) return false;
    this.jumpOn = true;
    this.jphase = 'crouch';
    this.jt = 0;
    this.rootY = 0;
    this.vy = 0;
    return true;                              // 뜨는 동안은 걷기가 잠시 멈춘다
  }

  setWalking(v) { this.wantWalk = !!v; }

  /* ── 프레임 ────────────────────────────────────────────── */
  update(dt) {
    dt = Math.min(dt, 1 / 30);
    this.t += dt;

    // 걷기 가중치 — 0.2초쯤에 걸쳐 부드럽게 넘어간다
    const wTarget = this.wantWalk && !this.jumpOn ? 1 : 0;
    this.walkW += (wTarget - this.walkW) * (1 - Math.exp(-dt * 7));
    if (this.walkW > 0.002) this.walkPhase = (this.walkPhase + dt / CYCLE) % 1;

    this.updateBlink(dt);
    this.updateFidget(dt);
    this.updateJump(dt);

    this.buildIdle(this.idle);
    this.buildWalk(this.walk);
    if (this.jumpOn || this.jw > 0.001) this.buildJump(this.jumpPose);

    const w = this.walkW, j = this.jw;
    for (const k of KEYS) {
      let v = lerp(this.idle[k], this.walk[k], w);
      if (j > 0.001) v = lerp(v, this.jumpPose[k], j);
      this.out[k] = v;
    }
    this.apply(this.out, dt);
  }

  /* ── idle ──────────────────────────────────────────────── */
  buildIdle(P) {
    const B = this.base();
    Object.assign(P, B);
    const t = this.t;
    const breath = Math.sin(t * (Math.PI * 2 / 4.6));
    const breath2 = Math.sin(t * (Math.PI * 2 / 4.6) - 0.55);   // 가슴은 살짝 늦게
    const sway = Math.sin(t * (Math.PI * 2 / 8.8));

    // 호흡 — 가슴이 부풀고 어깨가 아주 조금 올라간다
    P.chestScale = 1 + 0.018 * breath2;
    P.chestX = B.chestX - 0.015 * breath2;
    P.spineX = B.spineX + 0.007 * breath2;
    P.hipsY = B.hipsY + 0.0035 * breath;
    P.shZ = 0.02 * breath2;
    P.armZL = P.armZR = B.armZL + 0.014 * breath2;

    // 체중 이동 — 골반이 기울고 상체가 반대로 따라온다
    P.hipsRoll = 0.032 * sway;
    P.hipsX = 0.008 * sway;
    P.chestRoll = -0.022 * sway;
    P.chestYaw = 0.018 * sway;

    // 고개 — 아주 느린 두리번 + 가끔 파지트
    P.headYaw = 0.05 * Math.sin(t * 0.41 + 1.3) + this.fidgetYaw.x;
    P.headX = B.headX + 0.014 * Math.sin(t * 0.57 + 0.7) + this.fidgetPitch.x;
    P.headRoll = 0.014 * Math.sin(t * 0.33) + this.fidgetRoll.x;

    // 팔 — 몸통보다 반 박자 늦게
    P.armXL = B.armXL + 0.032 * Math.sin(t * 0.62 + 0.9);
    P.armXR = B.armXR + 0.032 * Math.sin(t * 0.62 + 1.1);
    P.elbowL = B.elbowL + 0.035 * Math.sin(t * 0.62 + 1.5);
    P.elbowR = B.elbowR + 0.035 * Math.sin(t * 0.62 + 1.7);
    P.handXL = 0.02 * Math.sin(t * 0.9 + 0.4);
    P.handXR = 0.02 * Math.sin(t * 0.9 + 0.6);
    P.finger = 0.05 + 0.02 * Math.sin(t * 1.15 + 0.2);

    // 한쪽 다리에 무게가 실리면 반대 발이 살짝 풀린다
    P.footZL = B.footZL + 0.012 + 0.012 * sway;
    P.footZR = B.footZR + 0.012 - 0.012 * sway;
    P.pitchL = 0.02 * sway;
    P.pitchR = -0.02 * sway;
  }

  /* ── 걷기 ──────────────────────────────────────────────── */
  buildWalk(P) {
    const B = this.base();
    Object.assign(P, B);
    const ph = this.walkPhase;
    const phiL = ph, phiR = (ph + 0.5) % 1;
    const tau = Math.PI * 2;

    // 골반 — 좌우로 돌고, 두 번 오르내린다
    P.hipsYaw = -0.13 * Math.cos(tau * ph);
    P.hipsRoll = 0.045 * Math.sin(tau * ph) - 0.02;
    P.hipsY = B.hipsY - 0.020 * Math.cos(tau * 2 * ph) - 0.004;
    P.hipsPitch = B.hipsPitch + 0.02;

    // 상체는 골반과 반대로 비틀린다
    P.chestYaw = -0.85 * P.hipsYaw;
    P.chestRoll = -0.55 * P.hipsRoll;
    P.chestX = B.chestX + 0.05;
    P.spineX = B.spineX + 0.022;

    // 고개는 상체 비틀림을 상쇄해 정면을 지킨다
    P.headYaw = -(P.hipsYaw + P.chestYaw) * 0.85;
    P.headX = B.headX - 0.018 + 0.014 * Math.cos(tau * 2 * ph);
    P.headRoll = -0.4 * P.hipsRoll;

    // 팔 — 반대쪽 다리와 같은 위상
    const armL = this.armPose(phiL), armR = this.armPose(phiR);
    P.armXL = armL.x; P.elbowL = armL.elbow; P.armZL = armL.z;
    P.armXR = armR.x; P.elbowR = armR.elbow; P.armZR = armR.z;
    P.shZ = 0.015 * Math.sin(tau * ph);
    P.finger = 0.10;

    this.footTarget(phiL, 'L', P);
    this.footTarget(phiR, 'R', P);
  }

  armPose(phi) {
    const c = Math.cos(Math.PI * 2 * phi);
    const s = Math.sin(Math.PI * 2 * phi);
    return {
      x: -0.58 * c + 0.03,          // 다리가 앞이면 팔은 뒤로
      elbow: 0.34 - 0.34 * c,       // 팔이 앞으로 나가면 팔꿈치가 더 접힌다
      z: 0.10 + 0.025 * s,
    };
  }

  /* 발목 목표 위치 — 디딤 58%, 흔듦 42% */
  footTarget(phi, side, P) {
    const ST = 0.58;
    const S = 0.31;
    let z, y, pitch;
    if (phi < ST) {
      const s = phi / ST;
      z = S * 0.5 - s * S;
      y = DIM.ankleY;
      pitch = curve([[0, -0.26], [0.15, 0.0], [0.55, 0.03], [0.8, 0.17], [1, 0.55]], s);
    } else {
      const s = (phi - ST) / (1 - ST);
      const e = easeInOut(s);
      z = -S * 0.5 + e * S;
      y = DIM.ankleY + 0.072 * Math.sin(Math.PI * Math.pow(s, 0.85));
      pitch = curve([[0, 0.46], [0.24, -0.12], [0.62, -0.10], [1, -0.22]], s);
    }
    if (side === 'L') { P.footYL = y; P.footZL = z; P.pitchL = pitch; }
    else { P.footYR = y; P.footZR = z; P.pitchR = pitch; }
  }

  /* ── 점프 ──────────────────────────────────────────────── */
  updateJump(dt) {
    if (!this.jumpOn) {
      this.jw = Math.max(0, this.jw - dt * 4.0);
      return;
    }
    this.jt += dt;
    if (this.jphase === 'crouch') {
      this.jw = Math.min(1, this.jw + dt * 10);
      if (this.jt >= 0.17) { this.jphase = 'push'; this.jt = 0; }
    } else if (this.jphase === 'push') {
      if (this.jt >= 0.13) { this.jphase = 'air'; this.jt = 0; this.vy = 2.62; }
    } else if (this.jphase === 'air') {
      this.vy -= 9.8 * dt;
      this.rootY += this.vy * dt;
      if (this.rootY <= 0) {
        this.rootY = 0;
        const impact = clamp(Math.abs(this.vy) / 3.2, 0, 1.3);
        this.jphase = 'land';
        this.jt = 0;
        this.settle.v -= 1.5 * impact;
        this.headLagX.v += 2.4 * impact;
        if (this.onLand) this.onLand(impact);
      }
    } else if (this.jphase === 'land') {
      if (this.jt > 0.46) { this.jumpOn = false; this.jphase = ''; }
      this.jw = this.jt > 0.22 ? Math.max(0, 1 - (this.jt - 0.22) / 0.22) : 1;
    }
  }

  buildJump(P) {
    const B = this.base();
    Object.assign(P, B);
    const t = this.jt;

    if (this.jphase === 'crouch') {
      // 예비동작 — 무릎이 풀리고 엉덩이가 내려가며 팔이 뒤로, 고개는 앞을 지킨다
      const e = easeOutCubic(clamp(t / 0.17, 0, 1));
      P.hipsY = -0.014 - 0.150 * e;
      P.hipsPitch = 0.014 + 0.10 * e;
      P.spineX = 0.024 + 0.24 * e;
      P.chestX = 0.012 + 0.05 * e;
      P.headX = 0.006 - 0.18 * e;
      P.armXL = P.armXR = -0.18 - 0.80 * e;
      P.elbowL = P.elbowR = 0.22 + 0.20 * e;
      P.armZL = P.armZR = 0.10 + 0.05 * e;
      P.footZL = P.footZR = 0.035;
      P.pitchL = P.pitchR = -0.10;

    } else if (this.jphase === 'push') {
      // 도약 — 다리를 폭발적으로 펴고 팔을 앞위로 던진다
      const e = easeInCubic(clamp(t / 0.13, 0, 1));
      P.hipsY = -0.164 + 0.206 * e;
      P.hipsPitch = 0.114 - 0.09 * e;
      P.spineX = 0.264 - 0.25 * e;
      P.chestX = 0.062 - 0.05 * e;
      P.headX = -0.174 + 0.17 * e;
      P.armXL = P.armXR = -0.98 + 2.30 * e;
      P.elbowL = P.elbowR = 0.42 - 0.20 * e;
      P.armZL = P.armZR = 0.13;
      P.footZL = P.footZR = 0.03;
      P.pitchL = P.pitchR = -0.10 + 0.55 * e;
      this.rootY = 0.055 * e;

    } else if (this.jphase === 'air') {
      const apex = 0.40;
      const up = clamp(this.rootY / apex, 0, 1);
      const rising = this.vy > 0;
      const tuck = rising ? 0.92 * smooth(up) : 0.92 * Math.pow(up, 0.55);

      P.hipsY = -0.022;
      P.hipsPitch = 0.02;
      P.spineX = rising ? 0.10 : 0.17;
      P.chestX = rising ? 0.03 : 0.08;
      P.headX = rising ? -0.06 : 0.05;
      P.armXL = P.armXR = rising ? 1.00 + 0.45 * up : 1.30 - 0.85 * (1 - up);
      P.elbowL = P.elbowR = rising ? 0.45 : 0.62;
      P.armZL = P.armZR = 0.30 + 0.10 * up;
      P.finger = 0.16;

      const hipY = DIM.hipJointY + P.hipsY;
      const fy = Math.max(DIM.ankleY, hipY - LEG_MAX + 0.30 * tuck);
      P.footYL = P.footYR = fy;
      P.footZL = 0.02 + 0.17 * tuck;
      P.footZR = 0.02 + 0.11 * tuck;
      P.pitchL = P.pitchR = 0.35 * tuck;

    } else if (this.jphase === 'land') {
      // 착지 — 닿는 순간 깊게 흡수하고, 오버슈트로 다시 선다
      const absorb = t < 0.085 ? easeOutCubic(t / 0.085)
        : 1 - easeInOut(clamp((t - 0.085) / 0.34, 0, 1));
      P.hipsY = -0.014 - 0.175 * absorb;
      P.hipsPitch = 0.014 + 0.09 * absorb;
      P.spineX = 0.024 + 0.26 * absorb;
      P.chestX = 0.012 + 0.09 * absorb;
      P.headX = 0.006 + 0.15 * absorb;
      P.armXL = P.armXR = 0.68 * absorb;
      P.elbowL = P.elbowR = 0.17 + 0.55 * absorb;
      P.armZL = P.armZR = 0.115 + 0.22 * absorb;
      P.footZL = 0.022 + 0.02 * absorb;
      P.footZR = 0.022 + 0.02 * absorb;
      P.pitchL = P.pitchR = -0.05 * absorb;
      P.finger = 0.05 + 0.12 * absorb;
    }
  }

  /* ── 깜빡임 ────────────────────────────────────────────── */
  updateBlink(dt) {
    this.blinkTimer -= dt;
    if (!this.blinking && this.blinkTimer <= 0) {
      this.blinking = true; this.blinkT = 0;
      this.blinkTimer = 2.2 + Math.random() * 3.6;
      if (Math.random() < 0.2) this.blinkTimer = 0.3;   // 두 번 깜빡
    }
    if (this.blinking) {
      this.blinkT += dt;
      if (this.blinkT > 0.16) this.blinking = false;
    }
    // 0(뜸) → 1(감음) → 0
    const u = this.blinking ? clamp(this.blinkT / 0.16, 0, 1) : 0;
    this.blinkClose = Math.sin(Math.PI * u) * (u < 0.5 ? 1.05 : 1.0);
  }

  /* ── 파지트 ────────────────────────────────────────────── */
  updateFidget(dt) {
    this.fidgetTimer -= dt;
    if (this.fidgetTimer <= 0) {
      this.fidgetTimer = 2.8 + Math.random() * 4.6;
      const r = Math.random();
      if (r < 0.45) {
        this.fidgetTarget.yaw = (Math.random() * 2 - 1) * 0.34;
        this.fidgetYaw.x += this.fidgetTarget.yaw * 0.2;
      } else if (r < 0.78) {
        this.fidgetTarget.roll = (Math.random() * 2 - 1) * 0.09;
      } else {
        this.fidgetTarget.pitch = -0.02 - Math.random() * 0.025;
      }
      setTimeout(() => {
        this.fidgetTarget.yaw *= 0.25;
        this.fidgetTarget.roll = 0;
        this.fidgetTarget.pitch = 0;
      }, 900 + Math.random() * 1000);
    }
    this.fidgetYaw.step(dt, this.fidgetTarget.yaw);
    this.fidgetRoll.step(dt, this.fidgetTarget.roll);
    this.fidgetPitch.step(dt, this.fidgetTarget.pitch);
  }

  /* ── 자세 적용 ─────────────────────────────────────────── */
  apply(P, dt) {
    const R = this.rig.parts;
    const B = this.rig.bones;
    const set = (bone, x, y, z) => {
      this._e.set(x || 0, y || 0, z || 0);
      this._q.setFromEuler(this._e);
      bone.quaternion.copy(bone.userData.rest).multiply(this._q);
    };

    // 몸통
    const hips = B.hips;
    const settleY = this.settle.step(dt, 0);
    hips.position.set(P.hipsX, DIM.hipY + P.hipsY + settleY * 0.03, 0);
    set(hips, P.hipsPitch, P.hipsYaw, P.hipsRoll);
    set(B.spine, P.spineX, P.spineYaw, P.spineRoll);
    set(B.chest, P.chestX, P.chestYaw, P.chestRoll);
    B.chest.scale.set(1, 1, Math.max(0.9, P.chestScale));

    // 고개 — 몸통보다 늦게 따라오는 2차 동작
    this.headLagX.step(dt, 0);
    this.headLagY.step(dt, 0);
    set(B.neck, P.neckX, -P.chestYaw * 0.45, 0);
    set(B.head, P.headX + this.headLagX.x * 0.4, P.headYaw + this.headLagY.x * 0.3, P.headRoll);

    // 팔
    const arm = (side, ax, az, elbow, hand) => {
      const s = side === 'L' ? 1 : -1;
      set(side === 'L' ? B.shoulderL : B.shoulderR, 0, 0, s * P.shZ);
      set(side === 'L' ? B.upperArmL : B.upperArmR, -ax, 0, s * az);   // X음수 = 앞으로
      set(side === 'L' ? B.forearmL : B.forearmR, -elbow, 0, 0);
      set(side === 'L' ? B.handL : B.handR, -hand, 0, s * 0.06);
    };
    arm('L', P.armXL, P.armZL, P.elbowL, P.handXL);
    arm('R', P.armXR, P.armZR, P.elbowR, P.handXR);

    for (const s of ['L', 'R']) R.hands[s].fingers.rotation.x = -(P.finger || 0.05) * 3.0;

    // 눈꺼풀
    const openA = 1.12, closeA = -1.42;
    const lidA = lerp(openA, closeA, this.blinkClose);
    R.eyes.L.lid.rotation.x = lidA;
    R.eyes.R.lid.rotation.x = lidA;

    // 다리 IK — 발 목표 위치를 향해 무릎 각을 푼다
    const hipYaw = P.hipsYaw, hipPitch = P.hipsPitch;
    for (const side of ['L', 'R']) {
      const s = side === 'L' ? 1 : -1;
      const thigh = side === 'L' ? B.thighL : B.thighR;
      const shin = side === 'L' ? B.shinL : B.shinR;
      const foot = side === 'L' ? B.footL : B.footR;

      const localY = DIM.hipJointY - DIM.hipY;
      const hx = P.hipsX + s * DIM.hipJointX * Math.cos(hipYaw);
      const hy = DIM.hipY + P.hipsY + settleY * 0.03 + localY * Math.cos(hipPitch);
      const hz = localY * Math.sin(hipPitch) - s * DIM.hipJointX * Math.sin(hipYaw);

      const tY = side === 'L' ? P.footYL : P.footYR;
      const tZ = side === 'L' ? P.footZL : P.footZR;
      const pitch = side === 'L' ? P.pitchL : P.pitchR;

      const dy = tY - hy, dz = tZ - hz;
      let d = Math.hypot(dy, dz);
      d = clamp(d, Math.abs(THIGH_LEN - SHIN_LEN) + 0.03, LEG_MAX - 0.008);

      const phiLine = Math.atan2(-dz, -dy);
      const cosB = clamp((d * d + THIGH_LEN * THIGH_LEN - SHIN_LEN * SHIN_LEN) / (2 * d * THIGH_LEN), -1, 1);
      const phiThigh = phiLine - Math.acos(cosB);
      const cosG = clamp((THIGH_LEN * THIGH_LEN + SHIN_LEN * SHIN_LEN - d * d) / (2 * THIGH_LEN * SHIN_LEN), -1, 1);
      const knee = Math.PI - Math.acos(cosG);
      const phiShin = phiThigh + knee;

      set(thigh, phiThigh - hipPitch, 0, s * 0.025);
      set(shin, knee, 0, 0);
      set(foot, pitch - phiShin, 0, 0);
    }

    this.rig.root.position.y = this.rootY;
  }
}
