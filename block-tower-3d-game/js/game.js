/* ══════════════════════════════════════════════════════════════
   3D 블록타워 — 조합 테스트 버전
   ──────────────────────────────────────────────────────────────
   · 1번: CC0 동물 모델(여우·허스키) + 모션 클립(AnimationMixer)
   · 3번: 직접 만든 3D 토끼 피규어(관절 애니메이션)
   · 실제 3D 블록을 쌓으며 점프해 올라가는 게임
       블록이 좌/우에서 번갈아 미끄러져 들어온다 → 눌러서 점프
       → 블록 위에 착지하면 그만큼 폭이 남고 층이 오른다
       → 너무 빗나가면 떨어져 게임 끝
   ══════════════════════════════════════════════════════════════ */
import * as THREE from 'three';
import { loadGlbPet } from './pets.js';
import { buildRabbit } from './rabbit.js';
import { makeBlock, resizeBlock, disposeBlock, blockColor } from './blocks.js';

const $ = (id) => document.getElementById(id);

/* ── 오류 모으기(검증용) ── */
window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message || e.error)));
window.addEventListener('unhandledrejection', (e) =>
  window.__errors.push('rejection: ' + String(e.reason && (e.reason.message || e.reason))));
const _cerr = console.error.bind(console);
console.error = (...a) => { window.__errors.push(a.map(String).join(' ')); _cerr(...a); };

/* ── 숫자 ── */
const CFG = {
  baseW: 2.45, baseH: 0.9, baseD: 1.9,
  bh: 0.44, bd: 1.85, br: 0.16,
  range: 3.35,                       // 블록이 미끄러지는 좌우 폭
  speed0: 1.65, speedStep: 0.09, speedMax: 3.9,
  jumpG: 21, jumpApex: 0.9,          // 점프: 0.9m 정점, 약 0.5초
  minOverlap: 0.24,                  // 이보다 덜 겹치면 떨어진다
  perfectGap: 0.1,
  fov: 46,
  camOff: new THREE.Vector3(4.3, 3.25, 7.15),
};

/* ── 렌더러 ── */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('stage').appendChild(renderer.domElement);

/* ── 씬 ── */
const scene = new THREE.Scene();

function skyTexture() {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.00, '#ffffff');
  grad.addColorStop(0.30, '#f4eeff');
  grad.addColorStop(0.58, '#f3e4f6');
  grad.addColorStop(0.82, '#f7e2ee');
  grad.addColorStop(1.00, '#efe0f7');
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
scene.background = skyTexture();
scene.fog = new THREE.Fog(0xf4ebfa, 17, 46);

/* 부드러운 환경광(반사) */
(function environment() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.55, '#f4eeff');
  grad.addColorStop(1, '#ddd2f0');
  g.fillStyle = grad; g.fillRect(0, 0, 256, 128);
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.beginPath(); g.ellipse(64, 26, 38, 22, 0, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,214,232,0.85)';
  g.beginPath(); g.ellipse(192, 40, 34, 20, 0, 0, 7); g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(tex).texture;
  pmrem.dispose();
  tex.dispose();
})();

/* ── 카메라 ── */
const camera = new THREE.PerspectiveCamera(CFG.fov, window.innerWidth / window.innerHeight, 0.1, 120);
const camTarget = new THREE.Vector3(0, CFG.baseH + 0.8, 0);

/* 화면비가 가로로 넓으면 카메라를 조금 당겨 탑이 화면에 차게 한다 */
let camScale = 1;
function updateCamScale() {
  const a = window.innerWidth / Math.max(1, window.innerHeight);
  camScale = a <= 0.62 ? 1 : Math.max(0.7, 1 - (a - 0.62) * 0.22);
}
updateCamScale();
const _camPos = new THREE.Vector3().copy(CFG.camOff).multiplyScalar(camScale);
camera.position.copy(camTarget).add(_camPos);
camera.lookAt(camTarget);

/* ── 조명 ── */
scene.add(new THREE.HemisphereLight(0xffffff, 0xbcaad8, 0.42));

const key = new THREE.DirectionalLight(0xfff2e6, 2.0);
key.position.set(4.6, 9, 5.6);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = -5.5;
key.shadow.camera.right = 5.5;
key.shadow.camera.top = 6.5;
key.shadow.camera.bottom = -5;
key.shadow.camera.near = 0.5;
key.shadow.camera.far = 28;
key.shadow.bias = -0.0008;
key.shadow.normalBias = 0.022;
scene.add(key);
scene.add(key.target);

const fill = new THREE.DirectionalLight(0xbed0ff, 0.34);
fill.position.set(-6.5, 4.5, 5);
scene.add(fill);

const rim = new THREE.DirectionalLight(0xffdcee, 0.5);
rim.position.set(-2.5, 3.4, -7);
scene.add(rim);

/* ── 바닥 ── */
(function ground() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  rg.addColorStop(0, 'rgba(233,222,250,1)');
  rg.addColorStop(0.55, 'rgba(243,235,252,1)');
  rg.addColorStop(1, 'rgba(248,242,253,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(24, 64),
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 1, metalness: 0 })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = -0.002;
  m.receiveShadow = true;
  scene.add(m);
})();

/* ── 떠다니는 먼지(깊이감) ── */
const dust = (function () {
  const N = 70;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 17;
    pos[i * 3 + 1] = Math.random() * 26 - 3;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 17;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.12, color: 0xb79cf0, transparent: true, opacity: 0.32, map: sparkTexture(),
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);
  return { pts, pos, geo };
})();

/* ── 반짝임(완벽 착지) ── */
function sparkTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, 'rgba(255,255,255,1)');
  rg.addColorStop(0.35, 'rgba(255,214,240,0.9)');
  rg.addColorStop(1, 'rgba(255,180,225,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const SPRITE = sparkTexture();

class Burst {
  constructor(n = 18) {
    this.n = n;
    this.pos = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.mat = new THREE.PointsMaterial({
      size: 0.11, map: SPRITE, transparent: true, opacity: 0,
      color: 0xffb8e0,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.life = -1;

    const ringGeo = new THREE.RingGeometry(0.2, 0.235, 40);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0xffc2e6, transparent: true, opacity: 0, side: THREE.DoubleSide,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.ring = new THREE.Mesh(ringGeo, this.ringMat);
    this.ring.rotation.x = -Math.PI / 2;
    scene.add(this.ring);
  }

  fire(x, y, z) {
    for (let i = 0; i < this.n; i++) {
      const a = (i / this.n) * Math.PI * 2 + Math.random() * 0.4;
      const sp = 1.1 + Math.random() * 1.5;
      this.pos[i * 3] = x + Math.cos(a) * 0.1;
      this.pos[i * 3 + 1] = y + 0.05;
      this.pos[i * 3 + 2] = z + Math.sin(a) * 0.1;
      this.vel[i * 3] = Math.cos(a) * sp;
      this.vel[i * 3 + 1] = 1.3 + Math.random() * 1.8;
      this.vel[i * 3 + 2] = Math.sin(a) * sp;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.life = 0;
    this.mat.opacity = 0.95;
    this.ring.position.set(x, y + 0.02, z);
    this.ring.scale.setScalar(1);
    this.ringMat.opacity = 0.32;
  }

  update(dt) {
    if (this.life < 0) return;
    this.life += dt;
    const k = this.life / 0.7;
    if (k >= 1) {
      this.life = -1;
      this.mat.opacity = 0;
      this.ringMat.opacity = 0;
      return;
    }
    for (let i = 0; i < this.n; i++) {
      this.vel[i * 3 + 1] -= 8 * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.mat.opacity = 0.95 * (1 - k);
    this.ring.scale.setScalar(1 + k * 3.6);
    this.ringMat.opacity = 0.32 * (1 - k) * (1 - k);
  }
}
const burst = new Burst();

/* ── 탑 ── */
const tower = [];            // { w, h, x, group }
let topY = 0;
let top = null;

const mover = { w: 2.55, x: 0, dir: 1, speed: CFG.speed0, group: null, frozen: false, side: 1 };

/* ── 캐릭터 ── */
const charMount = new THREE.Group();
scene.add(charMount);
let char = null;
let charKey = 'rabbit';
const charPos = { x: 0, y: 0 };
let switching = false;

const FACING = { fox: 0, husky: 0, rabbit: 0 };
const CHAR_SCALE = { rabbit: 1.24, fox: 1, husky: 1 };

function idleChar() {
  if (!char) return;
  if (char.idle) char.idle();
  else if (char.playIdle) char.playIdle(0.18);
}

async function selectChar(key, quiet = false) {
  if (switching || (key === charKey && char)) return;
  switching = true;
  setNavBusy(true);
  if (!quiet) navLoading(key);
  try {
    const next = key === 'rabbit' ? buildRabbit() : await loadGlbPet(key);
    if (char) {
      charMount.remove(char.root);
      char.dispose();
    }
    char = next;
    charKey = key;
    char.root.rotation.y = FACING[key] ?? 0;
    if (CHAR_SCALE[key]) char.root.scale.setScalar(CHAR_SCALE[key]);
    charMount.add(char.root);
    if (state.phase === 'over') char.fall && char.fall();
    char.update(0.016);
    setNavOn(key);
    window.__charReady = key;
  } catch (e) {
    console.error(e);
    setNavOn(charKey);
    toast('캐릭터를 불러오지 못했어요');
  } finally {
    switching = false;
    setNavBusy(false);
  }
}

/* ── 상태 ── */
const state = {
  phase: 'play',        // play | jumping | over
  floor: 0,
  combo: 0,
  best: 0,
  jumping: false,
  jumpT: 0,
  jy: 0,
  jv: 0,
  fallT: 0,
  fallV: 0,
  time: 0,
  hintGone: false,
};
try { state.best = parseInt(localStorage.getItem('bt3d.best') || '0', 10) || 0; } catch (e) { state.best = 0; }

/* ── HUD ── */
function updateHUD() {
  $('floor').textContent = String(state.floor);
  $('best').textContent = '최고 ' + state.best + '층';
}

let comboTimer = 0;
function showCombo(n) {
  const el = $('combo');
  el.textContent = n >= 2 ? 'PERFECT ×' + n : 'PERFECT!';
  el.classList.add('show');
  comboTimer = 1.25;
}
function hideCombo() {
  $('combo').classList.remove('show');
  comboTimer = 0;
}

function toast(msg) {
  const el = $('hint');
  el.style.opacity = '1';
  el.innerHTML = msg;
  state.hintGone = false;
}

function setNavOn(key) {
  document.querySelectorAll('#chars button').forEach((b) => {
    b.classList.toggle('on', b.dataset.char === key);
    b.removeAttribute('data-loading');
  });
}
function navLoading(key) {
  document.querySelectorAll('#chars button').forEach((b) => {
    if (b.dataset.char === key) b.setAttribute('data-loading', '1');
  });
}
function setNavBusy(busy) {
  document.querySelectorAll('#chars button').forEach((b) => { b.disabled = !!busy; });
}

/* ── 블록 쌓기 ── */
function addBlock({ w, h, x, d = CFG.bd, color }) {
  const level = tower.length;
  const g = makeBlock({ w, h, d, color: color || blockColor(level), radius: CFG.br });
  g.position.set(x, topY + h / 2, 0);
  scene.add(g);
  const blk = { w, h, x, d, group: g, level };
  tower.push(blk);
  topY += h;
  top = blk;
  return blk;
}

function spawnMover(side) {
  if (mover.group) {
    scene.remove(mover.group);
    disposeBlock(mover.group);
    mover.group = null;
  }
  const w = Math.max(0.5, top.w);
  mover.w = w;
  mover.side = side;
  mover.dir = side > 0 ? 1 : -1;
  mover.x = side > 0 ? -CFG.range : CFG.range;
  mover.speed = Math.min(CFG.speedMax, CFG.speed0 + state.floor * CFG.speedStep);
  mover.frozen = false;
  const g = makeBlock({ w, h: CFG.bh, d: CFG.bd, color: blockColor(tower.length + 1), radius: CFG.br, opacity: 0.66 });
  g.position.set(mover.x, topY + CFG.bh / 2, 0);
  scene.add(g);
  mover.group = g;
}

/* ── 시작/다시 ── */
function reset() {
  for (const b of tower) {
    scene.remove(b.group);
    disposeBlock(b.group);
  }
  tower.length = 0;
  if (mover.group) {
    scene.remove(mover.group);
    disposeBlock(mover.group);
    mover.group = null;
  }
  topY = 0;
  top = null;

  state.phase = 'play';
  state.floor = 0;
  state.combo = 0;
  state.jumping = false;
  state.jy = 0;
  state.jv = 0;
  state.jumpT = 0;
  state.fallT = 0;
  state.fallV = 0;

  addBlock({ w: CFG.baseW, h: CFG.baseH, x: 0, d: CFG.baseD, color: '#cdb8ef' });
  charPos.x = 0;
  charPos.y = topY;
  charMount.position.set(0, topY, 0);
  charMount.visible = true;
  idleChar();

  hideCombo();
  $('over').classList.remove('show');
  updateHUD();

  camTarget.set(0, topY + 0.8, 0);
  camera.position.copy(camTarget).add(_camPos);
  camera.lookAt(camTarget);

  spawnMover(1);
}

/* ── 점프 ── */
function jump() {
  if (state.phase !== 'play' || state.jumping) return;
  state.jumping = true;
  state.phase = 'jumping';
  state.jumpT = 0;
  state.jy = 0;
  state.jv = Math.sqrt(2 * CFG.jumpG * CFG.jumpApex);
  if (char && char.setJump) char.setJump(0);
  if (!state.hintGone) {
    state.hintGone = true;
    $('hint').style.opacity = '0';
  }
}

/* ── 착지 판정 ── */
function land() {
  const aMin = top.x - top.w / 2;
  const aMax = top.x + top.w / 2;
  const bMin = mover.x - mover.w / 2;
  const bMax = mover.x + mover.w / 2;
  const ov = Math.min(aMax, bMax) - Math.max(aMin, bMin);

  if (ov < CFG.minOverlap) {
    fail();
    return;
  }

  const nx = (Math.max(aMin, bMin) + Math.min(aMax, bMax)) / 2;
  const nw = ov;

  // 들어온 블록을 겹친 폭만 남기고 다듬는다
  resizeBlock(mover.group, nw, CFG.bh, CFG.bd, CFG.br);
  const mm = mover.group.userData.mesh.material;
  mm.transparent = false;
  mm.opacity = 1;
  mm.needsUpdate = true;
  mover.group.position.set(nx, topY + CFG.bh / 2, 0);
  const blk = { w: nw, h: CFG.bh, x: nx, d: CFG.bd, group: mover.group, level: tower.length };
  tower.push(blk);
  topY += CFG.bh;
  top = blk;
  mover.group.userData.mesh.scale.set(1.045, 1, 1);
  mover.group = null;

  state.floor = tower.length - 1;
  state.jumping = false;
  state.phase = 'play';
  state.jy = 0;

  charPos.x = nx;
  charPos.y = topY;
  charMount.position.set(nx, topY, 0);
  if (char && char.land) char.land();

  const err = Math.abs(nx - (aMin + aMax) / 2);
  const perfect = err < Math.max(CFG.perfectGap, nw * 0.06);
  if (perfect) {
    state.combo += 1;
    burst.fire(nx, topY, 0);
    showCombo(state.combo);
  } else {
    state.combo = 0;
    hideCombo();
  }

  if (state.floor > state.best) {
    state.best = state.floor;
    try { localStorage.setItem('bt3d.best', String(state.best)); } catch (e) {}
  }
  updateHUD();
  spawnMover(-mover.side);
}

/* ── 떨어짐 ── */
function fail() {
  state.phase = 'over';
  state.jumping = false;
  state.jy = CFG.bh;
  state.fallT = 0;
  state.fallV = 0;
  if (char && char.fall) char.fall();
  hideCombo();

  if (state.floor > state.best) {
    state.best = state.floor;
    try { localStorage.setItem('bt3d.best', String(state.best)); } catch (e) {}
  }
  updateHUD();

  const isNew = state.floor > 0 && state.floor >= state.best;
  setTimeout(() => {
    $('finalFloor').textContent = String(state.floor);
    const sub = $('overSub');
    sub.textContent = isNew
      ? '새 최고 기록! 최고 ' + state.best + '층'
      : '최고 ' + state.best + '층';
    sub.classList.toggle('new', isNew);
    $('over').classList.add('show');
  }, 420);
}

/* ── 입력 ── */
$('stage').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  jump();
}, { passive: false });

$('jumpBtn').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  jump();
}, { passive: false });

$('retry').addEventListener('click', (e) => {
  e.preventDefault();
  reset();
});

document.querySelectorAll('#chars button').forEach((b) => {
  b.addEventListener('click', () => selectChar(b.dataset.char));
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyZ') {
    e.preventDefault();
    jump();
  } else if (e.code === 'KeyR') {
    reset();
  }
});

window.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateCamScale();
  _camPos.copy(CFG.camOff).multiplyScalar(camScale);
});

/* ── 매 프레임 ── */
const clock = new THREE.Clock();
const _camWant = new THREE.Vector3();

function tick() {
  const dt = Math.min(0.05, clock.getDelta());
  state.time += dt;

  /* 움직이는 블록 */
  if (mover.group && !mover.frozen) {
    mover.x += mover.dir * mover.speed * dt;
    if (mover.x > CFG.range) { mover.x = CFG.range; mover.dir = -1; }
    if (mover.x < -CFG.range) { mover.x = -CFG.range; mover.dir = 1; }
    mover.group.position.x = mover.x;
  }

  /* 방금 놓인 블록의 살짝 튀는 자리 잡기 */
  for (let i = Math.max(0, tower.length - 2); i < tower.length; i++) {
    const m = tower[i].group.userData.mesh;
    if (Math.abs(m.scale.x - 1) > 0.0005) m.scale.x += (1 - m.scale.x) * Math.min(1, dt * 13);
  }

  /* 점프 궤적 */
  if (state.jumping) {
    state.jumpT += dt;
    state.jv -= CFG.jumpG * dt;
    state.jy += state.jv * dt;
    if (state.jv < 0 && state.jy <= CFG.bh) {
      state.jy = CFG.bh;
      charPos.y = topY + state.jy;
      charMount.position.set(charPos.x, charPos.y, 0);
      land();
    } else {
      charPos.y = topY + state.jy;
      charMount.position.set(charPos.x, charPos.y, 0);
    }
    if (char && char.setJump && state.jumping) char.setJump(state.jumpT);
  }

  /* 떨어지는 중 */
  if (state.phase === 'over') {
    if (charPos.y > -9) {
      state.fallT += dt;
      state.fallV -= 17 * dt;
      charPos.y += state.fallV * dt;
      charPos.x += dt * 0.25;
      charMount.position.set(charPos.x, charPos.y, state.fallT * 0.35);
    }
    if (charPos.y < -6) charMount.visible = false;
  }

  /* 캐릭터 */
  if (char) char.update(dt);

  /* 조명이 탑 꼭대기를 따라간다 */
  key.position.set(4.6, topY + 9, 5.6);
  key.target.position.set(0, topY, 0);
  key.target.updateMatrixWorld();

  /* 카메라 */
  _camWant.set(top.x * 0.5, topY + 0.78, 0);
  camTarget.lerp(_camWant, 1 - Math.pow(0.0025, dt));
  camera.position.copy(camTarget).add(_camPos);
  camera.lookAt(camTarget);

  /* 콤보 타이머 */
  if (comboTimer > 0) {
    comboTimer -= dt;
    if (comboTimer <= 0) hideCombo();
  }

  /* 먼지 ── 살짝 떠오른다 */
  for (let i = 0; i < dust.pos.length; i += 3) {
    dust.pos[i + 1] += dt * 0.16;
    if (dust.pos[i + 1] > 23) dust.pos[i + 1] = -3;
  }
  dust.geo.attributes.position.needsUpdate = true;

  burst.update(dt);
  renderer.render(scene, camera);
}

/* ── 켜기 ── */
async function boot() {
  updateHUD();
  reset();
  await selectChar('rabbit', true);
  renderer.setAnimationLoop(tick);
  // 첫 프레임 뒤 로딩 화면을 걷는다
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      $('boot').classList.add('gone');
      window.__ready = true;
    });
  });
  // 동물 모델은 미리 받아 둔다(처음 바꿀 때 빠르게)
  setTimeout(() => {
    fetch('./assets/fox.glb.gz').catch(() => {});
    fetch('./assets/husky.glb.gz').catch(() => {});
  }, 1600);
}

/* ── 검증용 훅 ── */
window.__game = {
  CFG,
  state,
  THREE,
  jump,
  reset,
  land,
  setChar: (k) => selectChar(k, true),
  charRoot: () => (char ? char.root : null),
  charObj: () => char,
  setMover(x) { mover.x = x; if (mover.group) mover.group.position.x = x; },
  rotateChar(y) { if (char) char.root.rotation.y = y; },
  freezeMover(v) { mover.frozen = !!v; },
  info: () => ({
    phase: state.phase,
    floor: state.floor,
    combo: state.combo,
    topY: +topY.toFixed(3),
    topX: top ? +top.x.toFixed(3) : null,
    topW: top ? +top.w.toFixed(3) : null,
    moverX: +mover.x.toFixed(3),
    moverW: +mover.w.toFixed(3),
    moverDir: mover.dir,
    jumping: state.jumping,
    charKey,
    charY: +charMount.position.y.toFixed(3),
    blocks: tower.length,
    errors: window.__errors.slice(0, 6),
  }),
  jumpApex: () => { state.jy = CFG.jumpApex; charMount.position.y = topY + CFG.jumpApex; },
};

boot().catch((e) => {
  console.error(e);
  const el = $('err');
  el.style.display = 'flex';
  el.textContent = '게임을 켜지 못했어요.\n' + (e && (e.message || e)) + '\n\n새로고침 해 보세요.';
  $('boot').classList.add('gone');
});
