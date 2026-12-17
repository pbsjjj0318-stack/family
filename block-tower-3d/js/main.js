/* 블록타워 3D 시제품 — 화면 구성
   · 밤하늘 톤의 조용한 스튜디오, 부드러운 그림자, 은은한 반사
   · 캐릭터를 톡 누르면 점프, 좌우로 끌면 돌려 보기
*/
import * as THREE from '../vendor/three.module.min.js';
import { buildHuman } from './skeleton.js';
import { Animator } from './animator.js';

const stage = document.getElementById('stage');
const boot = document.getElementById('boot');
const errBox = document.getElementById('err');
const fpsEl = document.getElementById('fps');

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;

function fail(msg) {
  errBox.style.display = 'flex';
  errBox.textContent = msg;
  boot.classList.add('gone');
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  fail('이 브라우저에서는 3D 화면을 열 수 없어요. (WebGL)');
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0c0d18, 0.038);

/* ── 하늘 그라데이션 ─────────────────────────────────────── */
function skyTexture() {
  const c = document.createElement('canvas');
  c.width = 8; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.00, '#080915');
  g.addColorStop(0.38, '#141830');
  g.addColorStop(0.58, '#241f42');
  g.addColorStop(0.72, '#37294a');
  g.addColorStop(0.86, '#1b1729');
  g.addColorStop(1.00, '#0b0c16');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(38, 24, 20),
  new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false })
);
scene.add(sky);

/* ── 환경 반사(직접 만든 스튜디오) ───────────────────────── */
function makeEnv() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.00, '#3c4670');
  g.addColorStop(0.45, '#1a1e33');
  g.addColorStop(0.62, '#2a2440');
  g.addColorStop(1.00, '#0a0b12');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 256);

  // 부드러운 큰 빛 (키 라이트 반사)
  let rg = ctx.createRadialGradient(330, 70, 4, 330, 70, 120);
  rg.addColorStop(0, 'rgba(255,238,214,0.95)');
  rg.addColorStop(0.35, 'rgba(255,226,196,0.35)');
  rg.addColorStop(1, 'rgba(255,226,196,0)');
  ctx.fillStyle = rg; ctx.fillRect(0, 0, 512, 256);

  // 차가운 반대편 빛
  rg = ctx.createRadialGradient(120, 96, 4, 120, 96, 140);
  rg.addColorStop(0, 'rgba(150,180,255,0.55)');
  rg.addColorStop(1, 'rgba(150,180,255,0)');
  ctx.fillStyle = rg; ctx.fillRect(0, 0, 512, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromEquirectangular(tex);
  pmrem.dispose();
  tex.dispose();
  return rt.texture;
}
scene.environment = makeEnv();

/* ── 빛 ──────────────────────────────────────────────────── */
const hemi = new THREE.HemisphereLight(0x9aa8ff, 0x2a2238, 0.85);
scene.add(hemi);

const key = new THREE.DirectionalLight(0xffe8cc, 3.1);
key.position.set(1.6, 3.0, 2.4);
key.castShadow = false;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.near = 0.6;
key.shadow.camera.far = 9;
key.shadow.camera.left = -1.8;
key.shadow.camera.right = 1.8;
key.shadow.camera.top = 2.6;
key.shadow.camera.bottom = -0.4;
key.shadow.bias = -0.00035;
key.shadow.normalBias = 0.03;
key.shadow.radius = 4;
scene.add(key);

const rim = new THREE.DirectionalLight(0x9dbcff, 3.0);
rim.position.set(-2.2, 2.2, -2.4);
scene.add(rim);

const fill = new THREE.DirectionalLight(0xffd2b8, 0.95);
fill.position.set(-1.6, 1.0, 2.2);
scene.add(fill);

const amb = new THREE.AmbientLight(0x2c3050, 1.1);
scene.add(amb);

/* ── 바닥 ────────────────────────────────────────────────── */
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(9, 72),
  new THREE.MeshStandardMaterial({ color: 0x121020, roughness: 0.96, metalness: 0.02 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = false;
scene.add(floor);

// 바닥에 번지는 빛 웅덩이
function poolTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 126);
  g.addColorStop(0, 'rgba(150,130,255,0.55)');
  g.addColorStop(0.45, 'rgba(110,95,200,0.16)');
  g.addColorStop(1, 'rgba(80,70,160,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const pool = new THREE.Mesh(
  new THREE.PlaneGeometry(5.2, 5.2),
  new THREE.MeshBasicMaterial({
    map: poolTexture(), transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, opacity: 0.55,
  })
);
pool.rotation.x = -Math.PI / 2;
pool.position.y = 0.004;
scene.add(pool);

// 발밑 접지 그림자 — 점프하면 작아지고 옅어진다
function blobTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.62)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const blob = new THREE.Mesh(
  new THREE.PlaneGeometry(0.9, 0.9),
  new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, opacity: 0.85 })
);
blob.rotation.x = -Math.PI / 2;
blob.position.y = 0.006;
scene.add(blob);

/* ── 별 ──────────────────────────────────────────────────── */
(function stars() {
  const N = 260;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const r = 22 + Math.random() * 12;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(Math.random() * 0.85 + 0.05);
    pos[i * 3] = Math.sin(ph) * Math.cos(th) * r;
    pos[i * 3 + 1] = Math.cos(ph) * r * 0.75 + 2.5;
    pos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color: 0xbfc8ff, size: 0.075, transparent: true, opacity: 0.55, sizeAttenuation: true, fog: false });
  scene.add(new THREE.Points(g, m));
})();

/* ── 캐릭터 ──────────────────────────────────────────────── */
const rig = buildHuman();
scene.add(rig.root);
const anim = new Animator(rig);

let shake = 0;
anim.onLand = (imp) => { shake = Math.min(0.9, imp * 0.55); };

/* ── 카메라 ──────────────────────────────────────────────── */
const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 120);
const camTarget = new THREE.Vector3(0, 0.95, 0);
const cam = { az: 0.30, el: 0.10, azV: 0, dist: 4.2, distT: 4.2 };

function fitDistance() {
  const vFov = (camera.fov * Math.PI) / 180;
  const halfH = 1.02;
  const halfW = 0.66;
  const dV = halfH / Math.tan(vFov / 2);
  const dH = halfW / (Math.tan(vFov / 2) * camera.aspect);
  return Math.max(dV, dH) * 1.04;
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  cam.distT = fitDistance();
  cam.dist = cam.distT;
}
window.addEventListener('resize', resize);
resize();

/* ── 입력 ────────────────────────────────────────────────── */
let down = null;
const canvas = renderer.domElement;
canvas.style.touchAction = 'none';

canvas.addEventListener('pointerdown', (e) => {
  down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, az0: cam.az, el0: cam.el };
  canvas.setPointerCapture?.(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!down) return;
  const dx = e.clientX - down.x, dy = e.clientY - down.y;
  down.moved = Math.max(down.moved, Math.hypot(dx, dy));
  cam.az = clamp(down.az0 - dx * 0.006, -0.85, 0.85);
  cam.el = clamp(down.el0 + dy * 0.0035, -0.05, 0.34);
});
canvas.addEventListener('pointerup', () => {
  if (!down) return;
  const quick = performance.now() - down.t < 520;
  if (down.moved < 12 && quick) anim.jump();
  down = null;
});
canvas.addEventListener('pointercancel', () => { down = null; });

document.getElementById('btnJump').addEventListener('click', () => anim.jump());
const btnWalk = document.getElementById('btnWalk');
btnWalk.addEventListener('click', () => {
  const on = !btnWalk.classList.contains('on');
  btnWalk.classList.toggle('on', on);
  anim.setWalking(on);
});

/* ── 루프 ────────────────────────────────────────────────── */
let last = performance.now();
let fpsAcc = 0, fpsN = 0, fpsT = 0;
let started = false;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (!window.__freeze) anim.update(dt);

  // 카메라 — 아주 약한 손떨림 + 착지 흔들림, 부드럽게 따라간다
  cam.dist = lerp(cam.dist, cam.distT, 1 - Math.exp(-dt * 4));
  shake *= Math.exp(-dt * 5.5);
  const t = now / 1000;
  const handX = Math.sin(t * 0.63) * 0.006 + Math.sin(t * 1.7) * 0.002;
  const handY = Math.cos(t * 0.51) * 0.005 + Math.sin(t * 2.1) * 0.0015;
  const shX = (Math.sin(t * 41) * 0.55 + Math.sin(t * 67) * 0.45) * shake * 0.05;
  const shY = (Math.cos(t * 53) * 0.5 + Math.sin(t * 89) * 0.5) * shake * 0.035;

  const lookY = camTarget.y + anim.rootY * 0.45;
  const ce = Math.cos(cam.el), se = Math.sin(cam.el);
  const px = Math.sin(cam.az) * ce * cam.dist + handX + shX;
  const pz = Math.cos(cam.az) * ce * cam.dist;
  const py = lookY + se * cam.dist + handY + shY;

  camera.position.set(px, py, pz);
  camera.lookAt(0 + handX * 0.4, lookY - 0.02 + shY * 0.5, 0);

  // 발밑 그림자
  const hgt = anim.rootY;
  const k = clamp(1 - hgt * 1.25, 0.35, 1);
  blob.scale.setScalar(0.72 + k * 0.42);
  blob.material.opacity = 0.72 * k;
  blob.position.x = 0;
  blob.position.z = 0.02 + Math.sin(anim.walkPhase * Math.PI * 2) * 0.0;

  // 조명은 캐릭터를 따라간다(그림자 품질 유지)
  key.target.position.set(0, 0.9, 0);
  key.target.updateMatrixWorld();

  renderer.render(scene, camera);

  if (!started) {
    started = true;
    setTimeout(() => boot.classList.add('gone'), 120);
  }

  fpsAcc += dt; fpsN++;
  if (fpsAcc > 0.5) {
    const f = Math.round(fpsN / fpsAcc);
    fpsEl.textContent = f + ' fps';
    fpsAcc = 0; fpsN = 0;
  }

  window.__THREE = THREE;
window.__rig = rig;
window.__anim = anim;
window.__cam = cam;
window.__camTarget = camTarget;
window.__camera = camera;
window.__scene = scene;
requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) last = performance.now();
});

window.__THREE = THREE;
window.__rig = rig;
window.__anim = anim;
window.__cam = cam;
window.__camTarget = camTarget;
window.__camera = camera;
window.__scene = scene;
requestAnimationFrame(frame);
