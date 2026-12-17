import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';

/* ─────────────────────────────────────────────
   CC0 3D 모델 + 모션 클립 시제품
   - 모델: Quaternius Ultimate Animated Animals (CC0-1.0)
   - three.js GLTFLoader + AnimationMixer, 클립 크로스페이드
   ───────────────────────────────────────────── */

const $ = (id) => document.getElementById(id);

/* 검증용 오류 수집 */
window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message || e.error)));
window.addEventListener('unhandledrejection', (e) => window.__errors.push('rejection: ' + String(e.reason && (e.reason.message || e.reason))));
const _cerr = console.error.bind(console);
console.error = (...a) => { window.__errors.push(a.map(String).join(' ')); _cerr(...a); };
const stage = $('stage');
const bootEl = $('boot');
const bootMsg = $('bootmsg');
const errEl = $('err');
const fpsEl = $('fps');
const clipEl = $('clipname');

const LABEL = {
  Idle: '대기',
  Walk: '걷기',
  Gallop: '달리기',
  Jump_ToIdle: '점프(제자리)',
  Gallop_Jump: '점프(달리며)',
  Attack: '공격',
  Eating: '먹기',
  Death: '쓰러지기',
  Idle_2: '대기2',
  Idle_2_HeadLow: '고개 숙임',
  Idle_HitReact1: '피격1',
  Idle_HitReact2: '피격2'
};

const PETS = {
  fox:   { url: './assets/fox.glb',   height: 1.30, facing: 0, radius: 6.0 },
  husky: { url: './assets/husky.glb', height: 1.36, facing: 0, radius: 6.0 }
};

const state = {
  pet: 'fox',
  mode: 'idle',          // idle | walk | gallop
  angle: 0,              // 원 위 위치(라디안)
  speed: 0,
  y: 0,
  jumping: false,
  jumpT: 0,
  jumpDelay: 0.22,
  jumpAir: 0.70,
  jumpApex: 0.78,
  oneShot: null,
  clipName: 'Idle',
  fps: 0,
  freeze: false
};

/* ── 렌더러 · 씬 ── */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = makeSky();
scene.fog = new THREE.Fog(0x22224a, 13, 48);

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 120);

function makeSky() {
  const c = document.createElement('canvas');
  c.width = 8; c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.00, '#070812');
  grad.addColorStop(0.42, '#111634');
  grad.addColorStop(0.70, '#22224a');
  grad.addColorStop(0.88, '#3b3157');
  grad.addColorStop(1.00, '#4a3653');
  g.fillStyle = grad;
  g.fillRect(0, 0, 8, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ── 조명 3점 + 환경광 ── */
scene.add(new THREE.HemisphereLight(0xcfd8ea, 0x1c1826, 0.55));

const key = new THREE.DirectionalLight(0xfff4e6, 3.1);
key.position.set(5.5, 9, 6);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = -8.5;
key.shadow.camera.right = 8.5;
key.shadow.camera.top = 8.5;
key.shadow.camera.bottom = -8.5;
key.shadow.camera.near = 1;
key.shadow.camera.far = 32;
key.shadow.bias = -0.0006;
key.shadow.normalBias = 0.02;
scene.add(key);

const fill = new THREE.DirectionalLight(0xa8bcff, 0.5);
fill.position.set(-7, 4.5, 3);
scene.add(fill);

const rim = new THREE.DirectionalLight(0xbfe0ff, 0.85);
rim.position.set(-3, 3.4, -8);
scene.add(rim);

/* ── 바닥 · 링 ── */
const charGroup = new THREE.Group();       // 월드 위치·방향
scene.add(charGroup);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(70, 70),
  new THREE.MeshStandardMaterial({ color: 0x121627, roughness: 0.95, metalness: 0.0 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const rings = new THREE.Mesh(
  new THREE.PlaneGeometry(34, 34),
  new THREE.MeshBasicMaterial({
    map: makeRings(), transparent: true, opacity: 0.55,
    depthWrite: false, blending: THREE.AdditiveBlending
  })
);
rings.rotation.x = -Math.PI / 2;
rings.position.y = 0.004;
charGroup.add(rings);

function makeRings() {
  const s = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  g.clearRect(0, 0, s, s);
  g.translate(s / 2, s / 2);
  const radii = [s * 0.10, s * 0.155, s * 0.235, s * 0.33, s * 0.45];
  radii.forEach((r, i) => {
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.strokeStyle = `rgba(143,214,200,${0.30 - i * 0.045})`;
    g.lineWidth = 2.4;
    g.stroke();
  });
  // 흐릿한 중심 원
  const rg = g.createRadialGradient(0, 0, 0, 0, 0, s * 0.2);
  rg.addColorStop(0, 'rgba(120,200,190,0.16)');
  rg.addColorStop(1, 'rgba(120,200,190,0)');
  g.fillStyle = rg;
  g.beginPath(); g.arc(0, 0, s * 0.2, 0, Math.PI * 2); g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ── 별 ── */
(function stars() {
  const n = 620;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = 45 + Math.random() * 25;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.random() * Math.PI * 0.42;      // 위쪽 하늘만
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.cos(ph) * 0.9 + 3;
    pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xdfe6ff, size: 0.55, sizeAttenuation: true,
    transparent: true, opacity: 0.55, depthWrite: false, fog: false
  });
  scene.add(new THREE.Points(geo, mat));
})();

/* ── 캐릭터 그릇은 위에서 만듦 ── */

/* ── 캐릭터 아래 따뜻한 빛 웅덩이 ── */
(function pool() {
  const s2 = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s2;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(s2 / 2, s2 / 2, 0, s2 / 2, s2 / 2, s2 / 2);
  rg.addColorStop(0, 'rgba(255,203,148,0.30)');
  rg.addColorStop(0.45, 'rgba(255,180,120,0.10)');
  rg.addColorStop(1, 'rgba(255,170,110,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, s2, s2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(5.4, 5.4),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  charGroup.add(m);
})();

/* ── 먼지 링(착지) ── */
const dust = new THREE.Mesh(
  new THREE.RingGeometry(0.26, 0.46, 48),
  new THREE.MeshBasicMaterial({ color: 0x9fe8d8, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
);
dust.rotation.x = -Math.PI / 2;
dust.position.y = 0.02;
charGroup.add(dust);
let dustT = -1;

/* ── 애니메이션 ── */
let mixer = null;
let actions = {};
let model = null;
let baseClip = 'Idle';
let curClip = null;

const loader = new GLTFLoader();

async function fetchGLB(url) {
  // 1) gzip 판(작음)을 먼저 시도, 실패하면 원본
  try {
    const r = await fetch(url + '.gz', { cache: 'force-cache' });
    if (r.ok) {
      let buf = await r.arrayBuffer();
      const head = new Uint8Array(buf.slice(0, 4));
      const isGlb = head[0] === 0x67 && head[1] === 0x6c && head[2] === 0x54 && head[3] === 0x46;
      if (!isGlb) {
        if (typeof DecompressionStream === 'undefined') throw new Error('no DecompressionStream');
        const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
        buf = await new Response(stream).arrayBuffer();
      }
      state.transport = 'gzip';
      return buf;
    }
  } catch (e) {
    console.warn('[model] gzip 판 실패 → 원본 사용:', e && e.message);
  }
  state.transport = 'plain';
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' 내려받기 실패 (' + r.status + ')');
  return await r.arrayBuffer();
}

function disposeModel() {
  if (!model) return;
  charGroup.remove(model);
  model.traverse((o) => {
    if (o.isMesh) {
      o.geometry && o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => m && m.dispose());
    }
  });
  model = null;
}

/* 스킨(뼈대)까지 반영한 실제 크기 측정 */
const _tmpBox = new THREE.Box3();
function measureSkinned(root) {
  const box = new THREE.Box3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (o.isSkinnedMesh) {
      if (o.skeleton) o.skeleton.update();
      o.computeBoundingBox();
      if (o.boundingBox) { _tmpBox.copy(o.boundingBox).applyMatrix4(o.matrixWorld); box.union(_tmpBox); }
    } else if (o.isMesh) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      _tmpBox.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
      box.union(_tmpBox);
    }
  });
  if (box.isEmpty()) box.setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  const radius = box.getBoundingSphere(new THREE.Sphere()).radius;
  return { box, center, radius };
}

let modelRadius = 1.8;
let camTargetY = 0.7;

function fitCamera(radius) {
  modelRadius = radius;
  cam.dist = Math.max(4.4, radius * 2.6);
  if (!model) { camTarget.set(0, camTargetY, 0); placeCamera(true); return; }

  // 실제 투영으로 여백 맞추기: 캐릭터 8개 모서리가 화면 안에 들어오게
  const keepPos = charGroup.position.clone();
  const keepRot = charGroup.rotation.y;
  charGroup.position.set(0, 0, 0);
  charGroup.rotation.set(0, 0, 0);
  charGroup.updateMatrixWorld(true);

  const m = measureSkinned(model);
  const corners = [];
  for (const x of [m.box.min.x, m.box.max.x])
    for (const y of [m.box.min.y, m.box.max.y])
      for (const z of [m.box.min.z, m.box.max.z]) corners.push(new THREE.Vector3(x, y, z));

  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();

  const azKeep = cam.az;
  for (let i = 0; i < 8; i++) {
    let k = 0;
    for (const az of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      cam.az = az;
      camTarget.set(0, camTargetY, 0);
      placeCamera(true);
      let mx = 0, my = 0;
      corners.forEach((c) => {
        const p = c.clone().project(camera);
        mx = Math.max(mx, Math.abs(p.x));
        my = Math.max(my, Math.abs(p.y));
      });
      k = Math.max(k, mx / 0.86, my / 0.66);   // 어느 방위에서도 화면 안에
    }
    if (k > 1.02 || k < 0.96) cam.dist *= k; else break;
    cam.dist = Math.min(16, Math.max(4.4, cam.dist));
  }
  cam.az = azKeep;

  // 캐릭터 중심을 화면 가운데보다 살짝 위로
  camTarget.set(0, camTargetY, 0);
  placeCamera(true);
  const c = m.center.clone().project(camera);
  const visH = 2 * cam.dist * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  camTargetY += (c.y - 0.12) * visH * 0.5;
  camTargetY = Math.min(2.2, Math.max(0.15, camTargetY));

  charGroup.position.copy(keepPos);
  charGroup.rotation.y = keepRot;
  charGroup.updateMatrixWorld(true);

  camTarget.set(charGroup.position.x, camTargetY, charGroup.position.z);
  placeCamera(true);
}

function placeCamera(instant) {
  const ce = Math.cos(cam.el), se = Math.sin(cam.el);
  const dEff = cam.dist + cam.extra;
  const want = new THREE.Vector3(
    camTarget.x + Math.cos(cam.az) * dEff * ce,
    camTarget.y + se * dEff + 0.25,
    camTarget.z + Math.sin(cam.az) * dEff * ce
  );
  if (instant) camera.position.copy(want);
  camera.lookAt(camTarget.x, camTarget.y + 0.04, camTarget.z);
  camera.updateMatrixWorld(true);
}

async function loadPet(name) {
  const pet = PETS[name];
  bootMsg.textContent = (name === 'fox' ? '여우' : '허스키') + ' 모델을 불러오는 중';
  const buf = await fetchGLB(pet.url);
  const gltf = await new Promise((resolve, reject) => {
    loader.parse(buf, '', resolve, reject);
  });

  disposeModel();
  model = gltf.scene;

  // 크기·위치 정리: 스킨(뼈대)까지 반영한 실제 크기로 키를 맞춘다
  charGroup.position.set(0, 0, 0);
  charGroup.rotation.set(0, 0, 0);
  model.rotation.y = pet.facing;
  charGroup.add(model);
  charGroup.updateMatrixWorld(true);

  let m = measureSkinned(model);
  const rawH = Math.max(0.0001, m.box.max.y - m.box.min.y);
  model.scale.multiplyScalar(pet.height / rawH);
  model.updateMatrixWorld(true);

  m = measureSkinned(model);
  model.position.x -= m.center.x;
  model.position.z -= m.center.z;
  model.position.y -= m.box.min.y;
  model.updateMatrixWorld(true);

  model.traverse((o) => {
    if (o.isMesh || o.isSkinnedMesh) {
      o.castShadow = true;
      o.receiveShadow = false;
      o.frustumCulled = false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((mm) => {
        if (!mm) return;
        mm.envMapIntensity = 0.6;
        mm.metalness = 0;
        mm.roughness = Math.max(0.72, mm.roughness ?? 1);
        mm.needsUpdate = true;
      });
    }
  });

  // 카메라 거리: 화면 비율에 맞춰 모델이 다 들어오게
  camTargetY = pet.height * 0.42;
  fitCamera(m.radius);

  // 애니메이션
  mixer = new THREE.AnimationMixer(model);
  mixer.addEventListener('finished', onMixerFinished);
  actions = {};
  gltf.animations.forEach((clip) => {
    const a = mixer.clipAction(clip);
    a.enabled = true;
    actions[clip.name] = a;
  });

  state.pet = name;
  state.mode = 'idle';
  state.angle = 0;
  state.jumping = false; state.jumpT = 0; state.y = 0;
  state.oneShot = null;

  baseClip = 'Idle';
  curClip = null;
  play('Idle', 0);

  buildClips(gltf.animations.map((c) => c.name));
  document.querySelectorAll('#pets button').forEach((b) => b.classList.toggle('on', b.dataset.pet === name));
  updateButtons();

  // 첫 프레임이 그려질 시간을 준다
  await new Promise((r) => setTimeout(r, 60));
  bootEl.classList.add('gone');
  window.__ready = true;
  if (window.__proto) window.__proto.ready = true;
}

/* 클립 재생 */
function play(name, fade = 0.22, once = false) {
  const next = actions[name];
  if (!next) return false;
  if (curClip === name && !once) return true;

  next.reset();
  next.enabled = true;
  next.setEffectiveTimeScale(1);
  next.setEffectiveWeight(1);
  next.clampWhenFinished = once;
  next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);

  if (curClip && actions[curClip] && actions[curClip] !== next) {
    next.crossFadeFrom(actions[curClip], fade, false);
  }
  next.play();
  curClip = name;
  state.clipName = name;
  clipEl.textContent = (LABEL[name] || name) + ' · ' + name;
  return true;
}

function backToBase(fade = 0.25) {
  state.oneShot = null;
  play(baseClip, fade);
}

function setMode(mode) {
  state.mode = mode;
  baseClip = mode === 'walk' ? 'Walk' : mode === 'gallop' ? 'Gallop' : 'Idle';
  if (!state.oneShot) play(baseClip, 0.24);
  updateButtons();
}

function updateButtons() {
  $('btnWalk').classList.toggle('on', state.mode === 'walk');
  $('btnRun').classList.toggle('on', state.mode === 'gallop');
}

/* 점프 */
function jump() {
  if (state.jumping || !mixer) return;
  state.jumping = true;
  state.jumpT = 0;
  const moving = state.mode !== 'idle';
  const clip = moving ? 'Gallop_Jump' : 'Jump_ToIdle';
  state.oneShot = clip;
  play(clip, 0.10, true);
}

function land() {
  dustT = 0;
  shake = 0.055;
}

/* 착지 먼지 · 카메라 흔들림 */
let shake = 0;

/* ── 카메라 궤도 ── */
const cam = {
  az: Math.PI * 0.72,
  el: 0.25,
  dist: 5.5,
  extra: 0,
  target: new THREE.Vector3(0, 0.8, 0)
};

/* ── 입력: 끌어서 회전 ── */
let drag = null;
const el = renderer.domElement;
el.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, y: e.clientY, az: cam.az, el: cam.el, moved: 0, t: performance.now() };
  el.setPointerCapture(e.pointerId);
});
el.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
  cam.az = drag.az - dx * 0.0075;
  cam.el = Math.min(0.72, Math.max(0.06, drag.el + dy * 0.0035));
});
let azHoldUntil = 0;
el.addEventListener('pointerup', (e) => {
  azHoldUntil = performance.now() + 2600;    // 직접 돌린 뒤엔 잠시 그대로
  if (drag && drag.moved < 9 && performance.now() - drag.t < 340) {
    const hit = pick(e.clientX, e.clientY);
    if (hit) jump();
  }
  drag = null;
});
el.addEventListener('pointercancel', () => { drag = null; });

const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function pick(x, y) {
  if (!model) return false;
  ndc.x = (x / window.innerWidth) * 2 - 1;
  ndc.y = -(y / window.innerHeight) * 2 + 1;
  ray.setFromCamera(ndc, camera);
  return ray.intersectObject(model, true).length > 0;
}

/* ── 단추 ── */
$('btnWalk').addEventListener('click', () => setMode(state.mode === 'walk' ? 'idle' : 'walk'));
$('btnRun').addEventListener('click', () => setMode(state.mode === 'gallop' ? 'idle' : 'gallop'));
$('btnJump').addEventListener('click', jump);

document.querySelectorAll('#pets button').forEach((b) => {
  b.addEventListener('click', async () => {
    if (state.pet === b.dataset.pet) return;
    bootMsg.textContent = (b.dataset.pet === 'fox' ? '여우' : '허스키') + ' 모델을 불러오는 중';
    bootEl.classList.remove('gone');
    try {
      await loadPet(b.dataset.pet);
    } catch (e) {
      fail(e);
    }
  });
});

function buildClips(names) {
  const box = $('clips');
  box.innerHTML = '';
  names.forEach((n) => {
    const b = document.createElement('button');
    b.textContent = LABEL[n] || n;
    b.dataset.clip = n;
    b.addEventListener('click', () => {
      if (n === 'Idle' || n === 'Walk' || n === 'Gallop') {
        setMode(n === 'Walk' ? 'walk' : n === 'Gallop' ? 'gallop' : 'idle');
        return;
      }
      if (state.jumping) return;
      state.oneShot = n;
      play(n, 0.14, true);
    });
    box.appendChild(b);
  });
}

/* ── 실패 화면 ── */
function fail(e) {
  console.error(e);
  errEl.style.display = 'flex';
  errEl.textContent = '모델을 불러오지 못했어요.\n' + (e && (e.message || e)) + '\n\n새로고침 해 보세요.';
  bootEl.classList.add('gone');
}

/* ── 매 프레임 ── */
const clock = new THREE.Clock();
let acc = 0, frames = 0;
const camTarget = new THREE.Vector3(0, 0.8, 0);

function tick() {
  const raw = clock.getDelta();
  const dt = state.freeze ? 0 : Math.min(0.05, raw);

  // 걷기·달리기: 원을 따라 이동
  if (state.mode !== 'idle' && !state.jumping) {
    const v = state.mode === 'gallop' ? 0.95 : 0.34;      // rad/s
    state.angle += v * dt;
  } else if (state.mode !== 'idle' && state.jumping) {
    const v = state.mode === 'gallop' ? 0.72 : 0.26;
    state.angle += v * dt;
  }
  const R = PETS[state.pet].radius;
  if (state.mode !== 'idle') {
    charGroup.position.x = Math.cos(state.angle) * R;
    charGroup.position.z = Math.sin(state.angle) * R;
    // 원의 접선 방향으로 몸을 돌린다
    charGroup.rotation.y = -state.angle;
  }

  // 점프 궤적
  if (state.jumping) {
    state.jumpT += dt;
    const t = state.jumpT - state.jumpDelay;
    if (t > 0 && t < state.jumpAir) {
      const g = (8 * state.jumpApex) / (state.jumpAir * state.jumpAir);
      const v0 = (4 * state.jumpApex) / state.jumpAir;
      state.y = Math.max(0, v0 * t - 0.5 * g * t * t);
    } else if (t >= state.jumpAir) {
      if (state.y > 0.01) { state.y = 0; land(); }
    }
  } else {
    state.y *= Math.pow(0.0001, dt);
  }
  charGroup.position.y = state.y;

  // 착지 먼지
  if (dustT >= 0) {
    dustT += dt;
    const k = dustT / 0.55;
    if (k >= 1) { dustT = -1; dust.material.opacity = 0; dust.scale.setScalar(1); }
    else {
      dust.material.opacity = 0.55 * (1 - k);
      dust.scale.setScalar(1 + k * 3.2);
    }
  }

  // 이동 중에는 캐릭터 뒤 3/4 지점에서 따라간다
  if (state.mode !== 'idle' && !drag && performance.now() > azHoldUntil) {
    // 캐릭터 뒤쪽 3/4 지점(왼쪽 어깨 너머)에서 따라간다
    const wantAz = state.angle - Math.PI / 2 + 0.9;
    let dAz = ((wantAz - cam.az + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    cam.az += dAz * (1 - Math.pow(0.12, dt));
  }

  // 카메라: 캐릭터를 부드럽게 따라간다
  const want = new THREE.Vector3(charGroup.position.x, camTargetY + state.y * 0.42, charGroup.position.z);
  camTarget.lerp(want, 1 - Math.pow(0.00035, dt));
  const ce = Math.cos(cam.el), se = Math.sin(cam.el);
  cam.extra = state.y * 0.75;                  // 점프하면 살짝 물러난다
  const dEff = cam.dist + cam.extra;
  const wantPos = new THREE.Vector3(
    camTarget.x + Math.cos(cam.az) * dEff * ce,
    camTarget.y + se * dEff + 0.25,
    camTarget.z + Math.sin(cam.az) * dEff * ce
  );
  camera.position.lerp(wantPos, 1 - Math.pow(0.00025, dt));
  camera.lookAt(camTarget.x, camTarget.y + 0.04, camTarget.z);

  if (shake > 0.0005) {
    camera.position.y += (Math.random() - 0.5) * shake;
    camera.position.x += (Math.random() - 0.5) * shake;
    shake *= Math.pow(0.02, dt);
  }

  if (mixer) mixer.update(dt);
  renderer.render(scene, camera);

  // fps
  acc += dt; frames++;
  if (acc >= 0.5) {
    state.fps = Math.round(frames / acc);
    fpsEl.textContent = state.fps;
    acc = 0; frames = 0;
  }
}

/* ── 믹서 이벤트: 한 번 재생이 끝나면 기본 동작으로 ── */
function onMixerFinished(e) {
  const done = e.action;
  if (state.oneShot && actions[state.oneShot] === done) {
    if (state.jumping) {
      state.jumping = false;
      state.y = 0;
    }
    backToBase(0.28);
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  fitCamera(modelRadius);
});

/* ── 디버그 훅(스크린샷·검증용) ── */
window.__proto = {
  ready: false,
  state,
  setMode,
  jump,
  playClip: (n) => { state.oneShot = n; play(n, 0.14, true); },
  listClips: () => Object.keys(actions),
  screen: () => {
    const m = measureSkinned(model);
    const a = m.box.min.clone().project(camera);
    const b = m.box.max.clone().project(camera);
    return {
      feetNdcY: +a.y.toFixed(3), headNdcY: +b.y.toFixed(3),
      screenH: window.innerHeight, screenW: window.innerWidth,
      camY: +camera.position.y.toFixed(2), dist: +cam.dist.toFixed(2),
      targetY: +camTarget.y.toFixed(2), camTargetY: +camTargetY.toFixed(2),
      radius: +modelRadius.toFixed(2)
    };
  },
  info2: () => {
    const bones = [];
    model.traverse((o) => { if (o.isBone) bones.push(o); });
    const v = new THREE.Vector3();
    let mn = new THREE.Vector3(Infinity, Infinity, Infinity);
    let mx = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    bones.forEach((b) => {
      b.getWorldPosition(v);
      mn.min(v); mx.max(v);
    });
    const meshes = [];
    model.traverse((o) => {
      if (o.isSkinnedMesh) {
        o.skeleton.update();
        let local = null;
        try { o.computeBoundingBox(); local = o.boundingBox ? [o.boundingBox.min.toArray(), o.boundingBox.max.toArray()] : null; } catch (e) {}
        meshes.push({ name: o.name, scale: o.getWorldScale(new THREE.Vector3()).toArray().map((x) => +x.toFixed(3)), skinnedBox: local });
      }
    });
    return { bones: bones.length, boneMin: mn.toArray().map((x) => +x.toFixed(2)), boneMax: mx.toArray().map((x) => +x.toFixed(2)), meshes, modelScale: model.scale.x };
  },
  info: () => {
    const b = new THREE.Box3().setFromObject(model);
    const sz = new THREE.Vector3(); b.getSize(sz);
    return {
      size: sz.toArray().map((v) => +v.toFixed(3)),
      min: b.min.toArray().map((v) => +v.toFixed(3)),
      max: b.max.toArray().map((v) => +v.toFixed(3)),
      scale: model.scale.x,
      cam: camera.position.toArray().map((v) => +v.toFixed(2)),
      target: camTarget.toArray().map((v) => +v.toFixed(2)),
      dist: cam.dist,
      charPos: charGroup.position.toArray().map((v) => +v.toFixed(2))
    };
  },
  // 점프 정점에서 멈춘 것처럼 보이게 (검증용)
  freeze(v = true) { state.freeze = v; return state.freeze; },
  jumpApex() {
    state.freeze = false;
    jump();
    state.jumpT = state.jumpDelay + state.jumpAir * 0.5;
    state.y = state.jumpApex;
    if (actions[state.oneShot]) actions[state.oneShot].time = 0.45;
    charGroup.position.y = state.y;
    camTarget.set(charGroup.position.x, camTargetY + state.y * 0.42, charGroup.position.z);
    cam.extra = state.y * 0.75;
    placeCamera(true);
    state.freeze = true;
  },
  // 세로 화면(예: 390x844)에서 구도가 어떻게 되는지 숫자로 확인
  fitPreview(w, h) {
    const keepAspect = camera.aspect;
    const keepDist = cam.dist;
    const keepTargetY = camTargetY;
    const keepAz = cam.az;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    cam.dist = Math.max(4.4, modelRadius * 2.6);
    camTargetY = PETS[state.pet].height * 0.42;
    camTarget.set(0, camTargetY, 0);
    const m = measureSkinned(model);
    const corners = [];
    for (const x of [m.box.min.x, m.box.max.x])
      for (const y of [m.box.min.y, m.box.max.y])
        for (const z of [m.box.min.z, m.box.max.z]) corners.push(new THREE.Vector3(x, y, z));
    let worstY = 0, worstX = 0;
    for (let i = 0; i < 8; i++) {
      let k = 0;
      worstY = 0; worstX = 0;
      for (const az of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
        cam.az = az;
        placeCamera(true);
        corners.forEach((c) => {
          const p = c.clone().project(camera);
          worstX = Math.max(worstX, Math.abs(p.x));
          worstY = Math.max(worstY, Math.abs(p.y));
        });
        k = Math.max(k, worstX / 0.86, worstY / 0.66);
      }
      if (k > 1.02 || k < 0.96) cam.dist *= k; else break;
      cam.dist = Math.min(16, Math.max(4.4, cam.dist));
    }
    const out = { aspect: +(w / h).toFixed(3), dist: +cam.dist.toFixed(2), ndcX: +worstX.toFixed(2), ndcY: +worstY.toFixed(2), screenShareH: +((worstY * 100) / 1).toFixed(0) };
    cam.az = keepAz;
    camera.aspect = keepAspect;
    camera.updateProjectionMatrix();
    cam.dist = keepDist;
    camTargetY = keepTargetY;
    camTarget.set(charGroup.position.x, camTargetY, charGroup.position.z);
    placeCamera(true);
    return out;
  }
};

renderer.setAnimationLoop(tick);
loadPet('fox').catch(fail);
