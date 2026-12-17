/* 블록타워 3D 시제품 — 사람 리그(skeleton + 스킨드 메시)
   ────────────────────────────────────────────────────────────
   · 코드로만 만든 오리지널 인체. 외부 3D 에셋 없음.
   · 뼈대: hips → spine → chest → neck → head
           chest → shoulder → upperArm → forearm → hand
           hips  → thigh → shin → foot
   · 몸(몸통·팔·다리)은 정점 가중치로 스키닝해서 관절이 부드럽게 접힌다.
   · 머리·손·발은 단단한 부품(뼈에 그대로 붙임).
   · 나중에 동물형을 붙일 수 있게 관절 이름·치수는 DIM 한 곳에 모았다.
*/
import * as THREE from '../vendor/three.module.min.js';

/* ── 치수(미터). 성인 남성 1.78m 기준 ───────────────────────── */
export const DIM = {
  groundY: 0,
  hipY: 0.98,          // 골반 뼈 시작
  hipJointY: 0.92,     // 다리 관절
  hipJointX: 0.095,
  kneeY: 0.50,
  ankleY: 0.09,
  spineY: 1.06,
  chestY: 1.22,
  shoulderY: 1.42,
  shoulderX: 0.203,
  neckY: 1.42,
  headBaseY: 1.50,
  headY: 1.650,        // 머리 중심
  armElbowY: 1.16,
  wristY: 0.92,
  headR: { x: 0.076, y: 0.100, z: 0.090 },
};

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const QZ = (a) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, a));
const QX = (a) => new THREE.Quaternion().setFromEuler(new THREE.Euler(a, 0, 0));

/* ── 재질 ─────────────────────────────────────────────────── */
function materials() {
  const mk = (o) => new THREE.MeshPhysicalMaterial(Object.assign({
    metalness: 0, roughness: 0.7, clearcoat: 0, clearcoatRoughness: 0.8,
    envMapIntensity: 0.85, side: THREE.DoubleSide,
  }, o));
  return {
    skin:  mk({ color: '#e5b394', roughness: 0.55, clearcoat: 0.10, sheen: 0.3, sheenColor: '#ffd9c4', sheenRoughness: 0.7 }),
    shirt: mk({ color: '#63769a', roughness: 0.84, sheen: 0.5, sheenColor: '#c2d2ea', sheenRoughness: 0.5 }),
    pants: mk({ color: '#414c68', roughness: 0.88, sheen: 0.38, sheenColor: '#9aaac6', sheenRoughness: 0.55 }),
    shoe:  mk({ color: '#2b2e37', roughness: 0.5, clearcoat: 0.3 }),
    sole:  mk({ color: '#c9ccd4', roughness: 0.8 }),
    hair:  mk({ color: '#2a2019', roughness: 0.62, clearcoat: 0.15 }),
    eyeW:  mk({ color: '#f6f2ee', roughness: 0.16, clearcoat: 0.9, clearcoatRoughness: 0.1 }),
    iris:  mk({ color: '#3a2a20', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }),
    brow:  mk({ color: '#33271f', roughness: 0.7 }),
    lip:   mk({ color: '#b97b6d', roughness: 0.5 }),
  };
}

/* ── 뼈 만들기 ────────────────────────────────────────────── */
function bone(name, pos, rest, parent) {
  const b = new THREE.Bone();
  b.name = name;
  b.position.set(pos[0], pos[1], pos[2]);
  b.quaternion.copy(rest);
  b.userData.rest = rest.clone();
  if (parent) parent.add(b);
  return b;
}

const DOWN = QZ(Math.PI);        // 뼈의 +Y 가 아래(-Y)를 향하게
const OUTL = QZ(-Math.PI / 2);   // 뼈의 +Y 가 +X 를 향하게 (왼어깨)
const OUTR = QZ(Math.PI / 2);    // 뼈의 +Y 가 -X 를 향하게 (오른어깨)
const UP = new THREE.Quaternion();
const FWD = QX(Math.PI / 2);     // 뼈의 +Y 가 +Z 를 향하게 (발)

/* ── 튜브(몸통·팔·다리) ──────────────────────────────────────
   points : 관절 위치 배열 [ [x,y,z], ... ]
   radii  : 각 관절의 단면 반지름 [{rx, rz}, ...]
   bones  : 구간별 뼈 이름 (points.length-1 개)
   prevBone / nextBone : 양 끝에서 이어지는 뼈 (관절이 50:50 으로 섞이게)
   각 고리 정점에 뼈 가중치를 직접 넣어 스키닝한다.
*/
function makeTube({ points, radii, bones, boneIndex, prevBone = null, nextBone = null,
                    segSteps = 4, radial = 16, blend = 0.34, capStart = false, capEnd = false,
                    capStartDepth = 1, capEndDepth = 1 }) {
  const pos = [], idx = [], si = [], sw = [];
  let vcount = 0;

  const prevIdx = prevBone ? boneIndex[prevBone] : -1;
  const nextIdx = nextBone ? boneIndex[nextBone] : -1;

  function pushWeight(list) {
    const w = list.slice(0, 4);
    while (w.length < 4) w.push({ i: 0, w: 0 });
    for (const o of w) { si.push(o.i); sw.push(o.w); }
  }

  function weights(seg, t) {
    const hasPrev = seg > 0 || prevIdx >= 0;
    const hasNext = seg < bones.length - 1 || nextIdx >= 0;
    let wp = 0, wn = 0;
    if (hasPrev && t < blend) wp = 0.5 * (1 - t / blend);
    if (hasNext && t > 1 - blend) wn = 0.5 * ((t - (1 - blend)) / blend);
    const self = 1 - wp - wn;
    const list = [];
    if (wp > 0) list.push({ i: seg > 0 ? boneIndex[bones[seg - 1]] : prevIdx, w: wp });
    list.push({ i: boneIndex[bones[seg]], w: self });
    if (wn > 0) list.push({ i: seg < bones.length - 1 ? boneIndex[bones[seg + 1]] : nextIdx, w: wn });
    return list;
  }

  function ring(center, u, v, rx, rz, wlist, tag) {
    const base = vcount;
    for (let k = 0; k < radial; k++) {
      const a = (k / radial) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      pos.push(center.x + u.x * rx * c + v.x * rz * s,
               center.y + u.y * rx * c + v.y * rz * s,
               center.z + u.z * rx * c + v.z * rz * s);
      pushWeight(wlist);
      vcount++;
    }
    const info = { base, center: center.clone(), u: u.clone(), v: v.clone(), rx, rz };
    return info;
  }

  const ringBases = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = V3(...points[i]), b = V3(...points[i + 1]);
    const dir = new THREE.Vector3().subVectors(b, a);
    dir.normalize();
    const ref = Math.abs(dir.y) > 0.7 ? V3(0, 0, 1) : V3(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(dir, ref).normalize();
    const v = new THREE.Vector3().crossVectors(dir, u).normalize();

    for (let s = 0; s <= segSteps; s++) {
      if (i > 0 && s === 0) continue;            // 관절 고리는 앞 구간 것이 쓴다
      const t = s / segSteps;
      const c = new THREE.Vector3().lerpVectors(a, b, t);
      const rx = radii[i].rx + (radii[i + 1].rx - radii[i].rx) * t;
      const rz = radii[i].rz + (radii[i + 1].rz - radii[i].rz) * t;
      ringBases.push(ring(c, u, v, rx, rz, weights(i, t)));
    }
  }

  for (let i = 0; i < ringBases.length - 1; i++) {
    const A = ringBases[i].base, B = ringBases[i + 1].base;
    for (let k = 0; k < radial; k++) {
      const k2 = (k + 1) % radial;
      idx.push(A + k, B + k, B + k2);
      idx.push(A + k, B + k2, A + k2);
    }
  }

  // 뚜껑 — 원뿔 대신 둥근 반구로 닫는다
  function cap(atStart) {
    const end = atStart ? ringBases[0] : ringBases[ringBases.length - 1];
    const p0 = V3(...points[0]), p1 = V3(...points[1]);
    const pn = V3(...points[points.length - 2]), pf = V3(...points[points.length - 1]);
    const from = atStart ? p0 : pf, to = atStart ? p1 : pn;
    const n = new THREE.Vector3().subVectors(from, to).normalize();   // 바깥 방향
    const wl = atStart ? [{ i: boneIndex[bones[0]], w: 1 }] : [{ i: boneIndex[bones[bones.length - 1]], w: 1 }];
    const R = Math.max(end.rx, end.rz) * (atStart ? capStartDepth : capEndDepth);

    let prev = end.base;
    const levels = [[0.88, 0.48], [0.68, 0.74], [0.40, 0.92]];
    for (const [k, h] of levels) {
      const kk = 1 - (1 - k) * Math.min(1, (atStart ? capStartDepth : capEndDepth));
      const c2 = end.center.clone().addScaledVector(n, R * h);
      const info = ring(c2, end.u, end.v, end.rx * kk, end.rz * kk, wl);
      const cur = info.base;
      for (let q = 0; q < radial; q++) {
        const q2 = (q + 1) % radial;
        if (atStart) { idx.push(prev + q, cur + q, cur + q2); idx.push(prev + q, cur + q2, prev + q2); }
        else { idx.push(prev + q, cur + q2, cur + q); idx.push(prev + q, prev + q2, cur + q2); }
      }
      prev = cur;
    }
    const tip = vcount;
    const c3 = end.center.clone().addScaledVector(n, R);
    pos.push(c3.x, c3.y, c3.z);
    pushWeight(wl);
    vcount++;
    for (let q = 0; q < radial; q++) {
      const q2 = (q + 1) % radial;
      if (atStart) idx.push(prev + q, tip, prev + q2);
      else idx.push(prev + q, prev + q2, tip);
    }
  }
  if (capStart) cap(true);
  if (capEnd) cap(false);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ── 인체 조립 ────────────────────────────────────────────── */
export function buildHuman() {
  const M = materials();
  const root = new THREE.Group();
  root.name = 'human';

  /* 뼈대 --------------------------------------------------
     모든 뼈의 기본 회전은 '없음'이다. 뼈의 로컬 축이 월드 축과 같아서
     X축 회전 = 앞뒤로 접기, Y = 돌리기, Z = 옆으로 벌리기로 읽힌다.
     (부모 뼈의 회전을 물려받지 않아 관절 계산이 단순해진다.) */
  const hips   = bone('hips',  [0, DIM.hipY, 0], UP, root);
  const spine  = bone('spine', [0, DIM.spineY - DIM.hipY, 0], UP, hips);
  const chest  = bone('chest', [0, DIM.chestY - DIM.spineY, 0], UP, spine);
  const neck   = bone('neck',  [0, DIM.neckY - DIM.chestY, 0], UP, chest);
  const head   = bone('head',  [0, DIM.headBaseY - DIM.neckY, 0], UP, neck);

  const shoulderL = bone('shoulderL', [0.035, DIM.shoulderY - DIM.chestY, 0], UP, chest);
  const upperArmL = bone('upperArmL', [DIM.shoulderX - 0.035, 0, 0], UP, shoulderL);
  const forearmL  = bone('forearmL', [0, -(DIM.shoulderY - DIM.armElbowY), 0], UP, upperArmL);
  const handL     = bone('handL', [0, -(DIM.armElbowY - DIM.wristY), 0], UP, forearmL);

  const shoulderR = bone('shoulderR', [-0.035, DIM.shoulderY - DIM.chestY, 0], UP, chest);
  const upperArmR = bone('upperArmR', [-(DIM.shoulderX - 0.035), 0, 0], UP, shoulderR);
  const forearmR  = bone('forearmR', [0, -(DIM.shoulderY - DIM.armElbowY), 0], UP, upperArmR);
  const handR     = bone('handR', [0, -(DIM.armElbowY - DIM.wristY), 0], UP, forearmR);

  const thighL = bone('thighL', [DIM.hipJointX, DIM.hipJointY - DIM.hipY, 0], UP, hips);
  const shinL  = bone('shinL', [0, -(DIM.hipJointY - DIM.kneeY), 0], UP, thighL);
  const footL  = bone('footL', [0, -(DIM.kneeY - DIM.ankleY), 0], UP, shinL);

  const thighR = bone('thighR', [-DIM.hipJointX, DIM.hipJointY - DIM.hipY, 0], UP, hips);
  const shinR  = bone('shinR', [0, -(DIM.hipJointY - DIM.kneeY), 0], UP, thighR);
  const footR  = bone('footR', [0, -(DIM.kneeY - DIM.ankleY), 0], UP, shinR);

  const bones = [hips, spine, chest, neck, head,
                 shoulderL, upperArmL, forearmL, handL,
                 shoulderR, upperArmR, forearmR, handR,
                 thighL, shinL, footL, thighR, shinR, footR];
  const boneIndex = {};
  bones.forEach((b, i) => { boneIndex[b.name] = i; });

  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  const boneMap = {};
  bones.forEach((b) => { boneMap[b.name] = b; });

  const skinned = [];
  function skinMesh(geo, mat) {
    const m = new THREE.SkinnedMesh(geo, mat);
    m.castShadow = true; m.receiveShadow = true;
    m.frustumCulled = false;
    root.add(m);
    m.bind(skeleton);
    skinned.push(m);
    return m;
  }

  /* 몸통 -------------------------------------------------- */
  const torsoGeo = makeTube({
    points: [[0, 0.965, 0], [0, 1.03, 0.005], [0, 1.20, 0.002], [0, 1.34, -0.004],
             [0, DIM.shoulderY, 0], [0, 1.462, 0], [0, 1.487, 0]],
    radii: [{ rx: 0.126, rz: 0.096 }, { rx: 0.148, rz: 0.103 }, { rx: 0.168, rz: 0.115 },
            { rx: 0.192, rz: 0.117 }, { rx: 0.204, rz: 0.107 }, { rx: 0.126, rz: 0.085 },
            { rx: 0.046, rz: 0.044 }],
    bones: ['hips', 'spine', 'chest', 'chest', 'chest', 'chest'],
    boneIndex, nextBone: 'neck', segSteps: 3, radial: 18, capStart: true, capEnd: true, capStartDepth: 0.22,
  });
  skinMesh(torsoGeo, M.shirt);

  /* 골반 — 다리 사이를 부드럽게 채운다 */
  const pelvisGeo = makeTube({
    points: [[0, 0.885, 0.004], [0, 0.96, 0.002], [0, 1.015, 0]],
    radii: [{ rx: 0.100, rz: 0.090 }, { rx: 0.107, rz: 0.092 }, { rx: 0.109, rz: 0.093 }],
    bones: ['hips', 'hips'], boneIndex, segSteps: 3, radial: 20,
    capStart: true, capStartDepth: 0.75,
  });
  skinMesh(pelvisGeo, M.pants);

  /* 목 ---------------------------------------------------- */
  const neckGeo = makeTube({
    points: [[0, 1.42, 0], [0, 1.50, 0.004], [0, 1.585, 0.006]],
    radii: [{ rx: 0.062, rz: 0.058 }, { rx: 0.052, rz: 0.050 }, { rx: 0.056, rz: 0.052 }],
    bones: ['neck', 'head'], boneIndex, prevBone: 'chest', segSteps: 3, radial: 14,
  });
  skinMesh(neckGeo, M.skin);

  /* 팔 (양쪽) ---------------------------------------------- */
  for (const s of [1, -1]) {
    const L = s > 0 ? 'L' : 'R';
    const armGeo = makeTube({
      points: [[s * DIM.shoulderX, DIM.shoulderY, 0],
               [s * DIM.shoulderX, DIM.armElbowY, 0.004],
               [s * DIM.shoulderX, DIM.wristY - 0.01, 0.008]],
      radii: [{ rx: 0.062, rz: 0.062 }, { rx: 0.043, rz: 0.045 }, { rx: 0.031, rz: 0.033 }],
      bones: ['upperArm' + L, 'forearm' + L], boneIndex, prevBone: 'shoulder' + L,
      segSteps: 4, radial: 14,
    });
    skinMesh(armGeo, M.skin);

    // 반소매
    // 반소매 — 팔을 감싸는 짧은 소매 (끝단이 팔에 딱 붙는다)
    const sleeveGeo = makeTube({
      points: [[s * DIM.shoulderX, DIM.shoulderY + 0.004, 0],
               [s * DIM.shoulderX, 1.365, 0.002],
               [s * DIM.shoulderX, 1.305, 0.003]],
      radii: [{ rx: 0.067, rz: 0.067 }, { rx: 0.063, rz: 0.063 }, { rx: 0.057, rz: 0.058 }],
      bones: ['upperArm' + L, 'upperArm' + L], boneIndex, prevBone: 'shoulder' + L,
      segSteps: 3, radial: 16, capStart: true, capStartDepth: 0.34,
    });
    skinMesh(sleeveGeo, M.shirt);

    const legGeo = makeTube({
      points: [[s * (DIM.hipJointX + 0.002), 0.95, 0],
               [s * DIM.hipJointX, 0.80, 0.002],
               [s * DIM.hipJointX, DIM.kneeY, 0.004],
               [s * DIM.hipJointX, DIM.ankleY + 0.03, 0]],
      radii: [{ rx: 0.101, rz: 0.101 }, { rx: 0.097, rz: 0.098 }, { rx: 0.072, rz: 0.074 }, { rx: 0.043, rz: 0.045 }],
      bones: ['thigh' + L, 'shin' + L], boneIndex, prevBone: 'hips',
      segSteps: 4, radial: 14, capStart: true, capStartDepth: 0.1, blend: 0.55,
    });
    skinMesh(legGeo, M.pants);
  }

  /* 손 ---------------------------------------------------- */
  const hands = {};
  for (const s of [1, -1]) {
    const L = s > 0 ? 'L' : 'R';
    const hb = s > 0 ? handL : handR;
    const hand = new THREE.Group();
    hand.position.set(0, -0.012, 0);
    hb.add(hand);

    const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), M.skin);
    palm.scale.set(0.031, 0.045, 0.019);
    palm.position.set(0, -0.033, 0.002);
    palm.castShadow = true;
    hand.add(palm);

    const fingers = new THREE.Group();
    fingers.position.set(0, -0.072, 0.004);
    hand.add(fingers);
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.0072, 0.028, 4, 8), M.skin);
      f.position.set((i - 1.5) * 0.0145, -0.012, 0.002);
      f.rotation.z = (i - 1.5) * 0.045;
      f.castShadow = true;
      fingers.add(f);
    }
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.024, 4, 8), M.skin);
    thumb.position.set(s * -0.026, -0.036, 0.012);
    thumb.rotation.z = s * 0.55;
    thumb.rotation.x = -0.35;
    thumb.castShadow = true;
    hand.add(thumb);

    hands[L] = { hand, fingers };
  }

  /* 발 ---------------------------------------------------- */
  for (const s of [1, -1]) {
    const L = s > 0 ? 'L' : 'R';
    const fb = s > 0 ? footL : footR;
    const g = new THREE.Group();
    fb.add(g);

    const shoe = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), M.shoe);
    shoe.scale.set(0.055, 0.052, 0.148);
    shoe.position.set(0, -0.030, 0.062);
    shoe.castShadow = true; shoe.receiveShadow = true;
    g.add(shoe);


    const collar = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), M.shoe);
    collar.scale.set(0.048, 0.040, 0.050);
    collar.position.set(0, 0.016, 0.006);
    g.add(collar);

    const sole = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), M.sole);
    sole.scale.set(0.056, 0.014, 0.166);
    sole.position.set(0, -0.076, 0.080);
    sole.receiveShadow = true;
    g.add(sole);
  }

  /* 머리 --------------------------------------------------- */
  const hg = new THREE.Group();     // 머리 뼈에 붙는 단단한 부품들
  head.add(hg);
  const R = DIM.headR;

  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), M.skin);
  skull.scale.set(R.x, R.y, R.z);
  skull.position.set(0, 0.155, 0.004);
  skull.castShadow = true; skull.receiveShadow = true;
  hg.add(skull);

  // 턱 — 살짝 앞·아래로
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), M.skin);
  jaw.scale.set(0.058, 0.056, 0.070);
  jaw.position.set(0, 0.092, 0.024);
  hg.add(jaw);

  // 귀
  for (const s of [1, -1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), M.skin);
    ear.scale.set(0.014, 0.031, 0.023);
    ear.position.set(s * (R.x - 0.002), 0.152, -0.004);
    ear.rotation.y = s * -0.22;
    hg.add(ear);
  }

  // 코
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), M.skin);
  nose.scale.set(0.014, 0.023, 0.020);
  nose.position.set(0, 0.146, R.z - 0.005);
  nose.rotation.x = -0.18;
  hg.add(nose);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), M.skin);
  noseTip.scale.set(0.016, 0.013, 0.013);
  noseTip.position.set(0, 0.136, R.z + 0.008);
  hg.add(noseTip);

  // 눈 (흰자 + 홍채 + 눈꺼풀)
  const eyes = {};
  for (const s of [1, -1]) {
    const ex = s * 0.032, ey = 0.166, ez = R.z - 0.020;
    const eye = new THREE.Group();
    eye.position.set(ex, ey, ez);
    hg.add(eye);

    const white = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), M.eyeW);
    white.scale.set(0.0145, 0.0125, 0.0125);
    eye.add(white);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), M.iris);
    iris.scale.set(0.0082, 0.0082, 0.0082);
    iris.position.set(0, 0, 0.0072);
    eye.add(iris);

    // 위 눈꺼풀 — 회전해서 감는다
    const lid = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), M.skin);
    lid.scale.set(0.0148, 0.0148, 0.0148);
    lid.rotation.x = 1.12;
    lid.position.set(0, 0.0, 0.0);
    eye.add(lid);

    // 눈썹
    const brow = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), M.brow);
    brow.scale.set(0.021, 0.0055, 0.007);
    brow.position.set(s * 0.031, 0.186, R.z - 0.020);
    brow.rotation.z = s * 0.12;
    hg.add(brow);

    eyes[s > 0 ? 'L' : 'R'] = { group: eye, lid, iris };
  }

  // 입
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0032, 6, 20, Math.PI * 0.8), M.lip);
  mouth.position.set(0, 0.112, R.z - 0.010);
  mouth.rotation.set(-0.15, 0, Math.PI + (Math.PI - Math.PI * 0.8) / 2);
  mouth.scale.set(1, 0.6, 1);
  hg.add(mouth);

  // 머리카락 (윗머리 덮개 + 뒤통수)
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.38), M.hair);
  cap.scale.set(R.x + 0.006, R.y + 0.005, R.z + 0.006);
  cap.position.set(0, 0.155, 0.002);
  cap.rotation.x = -0.08;
  hg.add(cap);

  const back = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 16, 0, Math.PI, 0, Math.PI * 0.62), M.hair);
  back.scale.set(R.x + 0.004, R.y + 0.004, R.z + 0.004);
  back.position.set(0, 0.152, -0.012);
  back.rotation.y = Math.PI / 2;
  hg.add(back);

  return {
    root, bones: boneMap, boneList: bones, boneIndex, skeleton, DIM,
    parts: {
      torso: { mesh: skinned[0] },
      head: hg, skull, eyes, mouth, brow: null,
      hands,
      hips, spine, chest, neck, headBone: head,
      shoulderL, shoulderR, upperArmL, upperArmR, forearmL, forearmR, handL, handR,
      thighL, thighR, shinL, shinR, footL, footR,
    },
  };
}
