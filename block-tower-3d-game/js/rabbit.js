/* 블록타워 3D — 직접 만든 3D 토끼 피규어
   ──────────────────────────────────────────────────────────
   기존 블록타워 캐릭터 스타일(둥글둥글·볼터치·짧은 팔다리)을
   3D 피규어로 세운 캐릭터. 외부 3D 에셋 없이 코드로만 만든다.

   · 재질: MeshStandardMaterial — 클레이/피규어 같은 무광 질감
   · 관절: 목(고개)·귀 2쌍·팔 2개·다리 2개·꼬리가 각각 회전축을 가진다
   · 동작: 대기(숨쉬기·깜빡임·귀 흔들림) / 도약(움츠림→뻗기→공중) / 착지(눌림) / 넘어짐
*/
import * as THREE from 'three';

const std = (o) => new THREE.MeshStandardMaterial(Object.assign({
  roughness: 0.72, metalness: 0.0, envMapIntensity: 0.55,
}, o));

function mats() {
  return {
    fur:   std({ color: '#ffe9d6', roughness: 0.78 }),
    belly: std({ color: '#fff6ea', roughness: 0.8 }),
    earIn: std({ color: '#ffb9cd', roughness: 0.78 }),
    paw:   std({ color: '#ffdde7', roughness: 0.82 }),
    eye:   std({ color: '#3a2a34', roughness: 0.16, metalness: 0.06 }),
    glint: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    nose:  std({ color: '#ff9ab4', roughness: 0.5 }),
    mouth: std({ color: '#c98b95', roughness: 0.6 }),
    blush: std({ color: '#ff93b3', roughness: 0.85, transparent: true, opacity: 0.55 }),
    scarf: std({ color: '#82dcc4', roughness: 0.66 }),
    scarfDeep: std({ color: '#5fc9b0', roughness: 0.68 }),
  };
}

const ell = (mat, sx, sy, sz, seg = 24) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75)), mat);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  return m;
};

const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

class Spring {
  constructor(k = 210, d = 16) { this.x = 0; this.v = 0; this.k = k; this.d = d; }
  step(dt, target = 0) {
    const a = (target - this.x) * this.k - this.v * this.d;
    this.v += a * dt; this.x += this.v * dt;
    return this.x;
  }
}

export class RabbitFigure {
  constructor() {
    const M = mats();
    this.M = M;
    const root = new THREE.Group();
    root.name = 'rabbit';

    const bodyRoot = new THREE.Group();      // 움츠림/늘어남
    root.add(bodyRoot);
    this.bodyRoot = bodyRoot;

    /* ── 몸통 ── */
    const torso = ell(M.fur, 0.262, 0.272, 0.232, 28);
    torso.position.set(0, 0.44, 0);
    bodyRoot.add(torso);

    const belly = ell(M.belly, 0.185, 0.185, 0.14, 22);
    belly.position.set(0, 0.40, 0.115);
    belly.castShadow = false;
    bodyRoot.add(belly);

    /* ── 목도리(깃) ── */
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.231, 0.029, 10, 28), M.scarf);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0, 0.588, 0.004);
    scarf.scale.set(1, 0.9, 1);
    scarf.castShadow = true;
    bodyRoot.add(scarf);
    const bow = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 12), M.scarfDeep);
    bow.position.set(0.115, 0.575, 0.185);
    bow.scale.set(1.1, 0.85, 0.75);
    bow.rotation.set(0.2, 0.5, 0.25);
    bodyRoot.add(bow);

    /* ── 꼬리 ── */
    const tail = ell(M.fur, 0.082, 0.082, 0.072, 18);
    tail.position.set(0, 0.375, -0.218);
    bodyRoot.add(tail);
    this.tail = tail;

    /* ── 팔 ── */
    const arm = (s) => {
      const g = new THREE.Group();
      g.position.set(s * 0.242, 0.545, 0.01);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.075, 5, 14), M.fur);
      upper.position.set(0, -0.062, 0);
      upper.castShadow = true;
      g.add(upper);
      const hand = ell(M.paw, 0.058, 0.055, 0.054, 16);
      hand.position.set(0, -0.135, 0.004);
      g.add(hand);
      g.rotation.z = s * 0.2;
      bodyRoot.add(g);
      return g;
    };
    this.armL = arm(1);
    this.armR = arm(-1);

    /* ── 다리 ── */
    const leg = (s) => {
      const g = new THREE.Group();
      g.position.set(s * 0.108, 0.235, 0);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.055, 5, 14), M.fur);
      upper.position.set(0, -0.052, 0);
      upper.castShadow = true;
      g.add(upper);
      const foot = ell(M.paw, 0.082, 0.052, 0.112, 18);
      foot.position.set(0, -0.132, 0.032);
      g.add(foot);
      bodyRoot.add(g);
      return g;
    };
    this.legL = leg(1);
    this.legR = leg(-1);

    /* ── 고개 ── */
    const headRoot = new THREE.Group();
    headRoot.position.set(0, 0.66, 0);
    bodyRoot.add(headRoot);
    this.headRoot = headRoot;
    this.headBaseY = 0.66;

    const head = ell(M.fur, 0.238, 0.224, 0.222, 30);
    head.position.set(0, 0.075, 0.006);
    headRoot.add(head);

    // 볼살
    for (const s of [1, -1]) {
      const cheek = ell(M.fur, 0.088, 0.075, 0.078, 16);
      cheek.position.set(s * 0.145, 0.012, 0.115);
      cheek.castShadow = false;
      headRoot.add(cheek);
    }

    /* ── 귀 ── */
    const ear = (s) => {
      const g = new THREE.Group();
      g.position.set(s * 0.098, 0.222, -0.012);
      const outer = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.17, 6, 16), M.fur);
      outer.position.set(0, 0.128, 0);
      outer.castShadow = true;
      g.add(outer);
      const inner = ell(M.earIn, 0.033, 0.088, 0.024, 14);
      inner.position.set(0, 0.132, 0.036);
      inner.castShadow = false;
      g.add(inner);
      g.rotation.z = s * 0.17;
      g.rotation.x = -0.05;
      headRoot.add(g);
      return g;
    };
    this.earL = ear(1);
    this.earR = ear(-1);

    /* ── 얼굴 ── */
    this.eyes = [];
    for (const s of [1, -1]) {
      const g = new THREE.Group();
      g.position.set(s * 0.093, 0.095, 0.202);
      const eye = ell(M.eye, 0.0405, 0.047, 0.030, 18);
      eye.castShadow = false;
      g.add(eye);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 10, 8), M.glint);
      glint.position.set(s * -0.006, 0.017, 0.026);
      g.add(glint);
      const glint2 = new THREE.Mesh(new THREE.SphereGeometry(0.0068, 8, 6), M.glint);
      glint2.position.set(s * 0.012, -0.012, 0.026);
      glint2.material = glint.material;
      g.add(glint2);
      headRoot.add(g);
      this.eyes.push(g);
    }

    const nose = ell(M.nose, 0.027, 0.021, 0.018, 14);
    nose.position.set(0, 0.032, 0.222);
    nose.castShadow = false;
    headRoot.add(nose);

    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0045, 5, 14, Math.PI), M.mouth);
    mouth.position.set(0, 0.002, 0.219);
    mouth.rotation.set(0.16, 0, Math.PI);
    headRoot.add(mouth);

    this.blush = [];
    for (const s of [1, -1]) {
      const b = ell(M.blush, 0.055, 0.034, 0.014, 16);
      b.position.set(s * 0.152, 0.036, 0.163);
      b.rotation.y = s * -0.55;
      b.castShadow = false;
      headRoot.add(b);
      this.blush.push(b);
    }

    /* ── 상태 ── */
    this.root = root;
    this.mode = 'idle';
    this.t = Math.random() * 4;
    this.jt = 0;
    this.ft = 0;
    this.squash = new Spring(230, 15);
    this.blinkT = 1.4 + Math.random() * 2;
    this.blink = 0;
    this.targetSquash = 0;
    this.height = 1.18;
  }

  setJump(t) { this.mode = 'jump'; this.jt = t; }
  land() { this.mode = 'idle'; this.squash.v -= 4.2; }
  fall() { this.mode = 'fall'; this.ft = 0; }
  idle() { this.mode = 'idle'; }

  update(dt) {
    this.t += dt;
    const B = this.root;

    /* ── 깜빡임 ── */
    this.blinkT -= dt;
    if (this.blinkT <= 0) { this.blinkT = 2.2 + Math.random() * 3.4; this.blink = 0.18; }
    if (this.blink > 0) this.blink = Math.max(0, this.blink - dt);
    const blinkK = this.blink > 0 ? Math.sin((1 - this.blink / 0.18) * Math.PI) : 0;
    const eyeS = 1 - blinkK * 0.92;
    for (const e of this.eyes) e.scale.set(1, eyeS, 1);

    /* ── 기본 자세로 ── */
    const bodyRoot = this.bodyRoot;
    let sy = 1, sxz = 1, bodyY = 0;
    let headX = 0.02 * Math.sin(this.t * 0.9), headY = 0.13 * Math.sin(this.t * 0.45), headZ = 0.02 * Math.sin(this.t * 0.7);
    let earLX = -0.05, earRX = -0.05, earLZ = 0.17, earRZ = -0.17;
    let armLX = 0, armRX = 0, armLZ = 0.2, armRZ = -0.2;
    let legLX = 0, legRX = 0, legLZ = 0.03, legRZ = -0.03;
    let tailX = 0;
    let rootRotX = 0, rootRotZ = 0;

    if (this.mode === 'idle') {
      const b = Math.sin(this.t * 2.05);                 // 호흡
      const b2 = Math.sin(this.t * 2.05 - 0.6);
      sy = 1 + 0.024 * b;
      sxz = 1 - 0.013 * b;
      bodyY = 0.006 * b;
      headX += 0.03 * b2;
      earLZ = 0.17 + 0.075 * Math.sin(this.t * 1.15);
      earRZ = -0.17 - 0.075 * Math.sin(this.t * 1.15 + 0.7);
      earLX = -0.05 + 0.05 * Math.sin(this.t * 1.7);
      earRX = -0.05 + 0.05 * Math.sin(this.t * 1.7 + 0.5);
      armLZ = 0.2 + 0.055 * Math.sin(this.t * 2.05 + 0.3);
      armRZ = -0.2 - 0.055 * Math.sin(this.t * 2.05 + 0.3);
      tailX = 0.12 * Math.sin(this.t * 2.6);

    } else if (this.mode === 'jump') {
      const t = this.jt;
      if (t < 0.085) {
        /* 움츠리기 */
        const k = smooth(t / 0.085);
        sy = 1 - 0.20 * k;
        sxz = 1 + 0.13 * k;
        bodyY = -0.055 * k;
        armLZ = 0.2 + 0.55 * k; armRZ = -0.2 - 0.55 * k;
        armLX = 0.55 * k; armRX = 0.55 * k;
        earLX = -0.05 - 0.30 * k; earRX = -0.05 - 0.30 * k;
        earLZ = 0.17 + 0.22 * k; earRZ = -0.17 - 0.22 * k;
        headX = -0.10 * k;
        legLX = 0.35 * k; legRX = 0.35 * k;
      } else {
        /* 공중 */
        const p = Math.min(1, (t - 0.085) / 0.40);
        const up = Math.sin(Math.min(1, p / 0.45) * Math.PI * 0.5);       // 뻗기
        const tuck = Math.sin(Math.min(1, p / 0.8) * Math.PI);            // 다리 접기
        const down = smooth((p - 0.72) / 0.28);                           // 착지 준비
        sy = 1 + 0.15 * up - 0.05 * down;
        sxz = 1 - 0.09 * up + 0.04 * down;
        bodyY = 0.03 * up;
        armLZ = 0.2 + 1.45 * up - 0.15 * down;
        armRZ = -0.2 - 1.45 * up + 0.15 * down;
        armLX = -0.45 * up; armRX = -0.45 * up;
        earLZ = 0.17 + 0.30 * up - 0.20 * down;
        earRZ = -0.17 - 0.30 * up + 0.20 * down;
        earLX = -0.05 - 0.25 * up;
        earRX = -0.05 - 0.25 * up;
        headX = -0.16 * up + 0.10 * down;
        legLX = -0.95 * tuck + 0.9 * down;
        legRX = -0.80 * tuck + 0.9 * down;
        tailX = -0.3 * up;
      }

    } else if (this.mode === 'fall') {
      this.ft += dt;
      const k = Math.min(1, this.ft / 0.35);
      rootRotX = 0.9 * k;
      rootRotZ = 0.35 * Math.sin(this.ft * 6) * k;
      armLZ = 0.2 + 1.9 * k; armRZ = -0.2 - 1.9 * k;
      armLX = -0.9 * k; armRX = -0.9 * k;
      legLX = -0.7 * k; legRX = 0.7 * k;
      earLZ = 0.17 + 0.6 * k; earRZ = -0.17 - 0.6 * k;
      headX = -0.3 * k;
      sy = 1 + 0.06 * Math.sin(this.ft * 12) * (1 - k);
    }

    /* ── 착지 눌림(스프링) ── */
    const sq = this.squash.step(dt, 0);
    sy *= 1 + sq;
    sxz *= 1 - sq * 0.55;

    bodyRoot.scale.set(sxz, sy, sxz);
    bodyRoot.position.y = bodyY;
    B.rotation.x = rootRotX;
    B.rotation.z = rootRotZ;

    this.headRoot.position.y = this.headBaseY + (this.mode === 'idle' ? 0.008 * Math.sin(this.t * 2.05 - 0.5) : 0);
    this.headRoot.rotation.set(headX, headY, headZ);

    this.earL.rotation.set(earLX, 0, earLZ);
    this.earR.rotation.set(earRX, 0, earRZ);
    this.armL.rotation.set(armLX, 0, armLZ);
    this.armR.rotation.set(armRX, 0, armRZ);
    this.legL.rotation.set(legLX, 0, legLZ);
    this.legR.rotation.set(legRX, 0, legRZ);
    this.tail.rotation.x = tailX;
  }

  dispose() {
    this.root.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        const m = o.material;
        if (Array.isArray(m)) m.forEach((x) => x.dispose()); else m && m.dispose();
      }
    });
  }
}

export function buildRabbit() {
  return new RabbitFigure();
}
