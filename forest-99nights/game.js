/* ============================================================
   숲속 99밤 — 3D forest survival mini-app (Three.js r149, offline)
   ============================================================ */
(function () {
'use strict';

if (typeof THREE !== 'undefined' && THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;

/* ---------- tiny helpers ---------- */
const $ = (id) => document.getElementById(id);

/* ---------- 오류 표시 도우미 ---------- */
function errToast(msg) { try { if (window.__f99Toast) window.__f99Toast(msg); } catch (e) {} }
function showFatal(title, msg) {
  try {
    const hd = document.getElementById('hud');
    if (hd) hd.classList.add('hide');
    if (window.__f99Fatal) { window.__f99Fatal(title, msg); return; }
    errToast(title + ' — ' + msg);
  } catch (e) {}
}
/* click + pointerup + touchend 를 350ms 디두프 가드로 묶은 멀티이벤트 탭 핸들러 (Android WebView 보강) */
function bindTap(node, fn) {
  if (!node) return;
  let last = 0;
  const fire = (e) => {
    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (now - last < 350) return;
    last = now;
    try { fn(e); } catch (err) { try { console.error(err); } catch (e2) {} errToast(err && err.message ? err.message : String(err)); }
  };
  node.addEventListener('click', fire);
  node.addEventListener('pointerup', fire);
  node.addEventListener('touchend', fire, { passive: true });
  node.onclick = fire; /* 최후의 폴백: addEventListener가 늦게 붙거나 눌리지 않는 환경용 */
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const sstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const rand = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

/* ---------- persistence (event-driven only) ---------- */
const K_BEST = 'f99_best_night', K_MUTE = 'f99_muted';
let bestNight = 0, muted = false;
try {
  bestNight = parseInt(localStorage.getItem(K_BEST) || '0', 10) || 0;
  muted = localStorage.getItem(K_MUTE) === '1';
} catch (e) { /* storage unavailable */ }

/* ---------- orientation: landscape stage (default auto-landscape) ----------
   세로 창(innerHeight > innerWidth)이면 #app 무대를 90° 돌려 가로(W=innerHeight, H=innerWidth)로 보여 준다.
   이미 가로 창이면 그대로. 사용자가 토글을 탭할 때만 f99_orient에 저장한다. */
const K_ORIENT = 'f99_orient';      // 'land' | 'port' — 기본(없음)은 가로
let orientPref = null;
try { const o = localStorage.getItem(K_ORIENT); if (o === 'land' || o === 'port') orientPref = o; } catch (e) {}

const ORIENT = { vw: 0, vh: 0, w: 0, h: 0, rot: 0, land: true };

function applyOrientation() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const vpLand = vw >= vh;
  const land = orientPref !== 'port';
  let rot = 0;
  if (land && !vpLand) rot = 90;          // 세로 창 → 무대를 시계 방향 90° 회전
  else if (!land && vpLand) rot = -90;    // 가로 창에서 세로 선택 → 반시계 방향 90°
  const w = rot ? vh : vw, h = rot ? vw : vh;
  ORIENT.vw = vw; ORIENT.vh = vh; ORIENT.w = w; ORIENT.h = h; ORIENT.rot = rot; ORIENT.land = land;
  const root = document.documentElement, st = root.style;
  root.setAttribute('data-o', land ? 'land' : 'port');
  root.classList.toggle('rot90', rot === 90);
  root.classList.toggle('rot270', rot === -90);
  st.setProperty('--sw', w + 'px'); st.setProperty('--sh', h + 'px');
  st.setProperty('--sx', rot === 90 ? vw + 'px' : '0px');
  st.setProperty('--sy', rot === -90 ? vh + 'px' : '0px');
  st.setProperty('--rot', rot + 'deg');
  const btn = document.getElementById('orientBtn');
  if (btn) {
    const toPort = land;
    const label = toPort ? '세로' : '가로';
    if (btn.textContent !== label) btn.textContent = label;
    btn.setAttribute('aria-label', toPort ? '세로 화면으로 전환' : '가로 화면으로 전환');
  }
  return ORIENT;
}

/* 화면(client) 좌표 → 무대(로컬) 좌표.
   rot90:  (u,v) → (vw - v, u) 이므로 u = clientY, v = vw - clientX  → dx=dy_client, dy=-dx_client
   rot270: (u,v) → (v, vh - u) 이므로 u = vh - clientY, v = clientX  → dx=-dy_client, dy=dx_client */
function stagePoint(cx, cy) {
  if (ORIENT.rot === 90) return { x: cy, y: ORIENT.vw - cx };
  if (ORIENT.rot === -90) return { x: ORIENT.vh - cy, y: cx };
  return { x: cx, y: cy };
}

/* ---------- balance constants ---------- */
const DAY_LEN = 25, NIGHT_LEN = 20, CYCLE = DAY_LEN + NIGHT_LEN;
const DAY_FRAC = DAY_LEN / CYCLE;            // 0.5556
const TARGET_NIGHTS = 99;
const MAX_HP = 100;
const WOOD_FUEL = 24, BERRY_HEAL = 22;
const CAMP_COSTS = [3, 5, 8, 12];            // → Lv2..Lv5
const LAMP_COSTS = [2, 4];                   // → Lv2..Lv3
const RING_BASE = 5.2, RING_LV = 0.13;
const BURN_BASE = 1.35, BURN_LV = 0.12;      // % per second
const LANTERN_RANGE = [7, 9.5, 12];
const FLASH_CD = 3.5, FLASH_DUR = 0.55;
const MAX_TREES = 22, MAX_BUSHES = 15, MAX_SCRAPS = 9;
const WORLD_R = 25.5;

/* ---------- game state ---------- */
const G = {
  state: 'title',            // title | playing | over | victory
  cycleT: 0.06,              // 0..1 through a day-night cycle
  phase: 'day',
  night: 1,
  daysSurvived: 0,
  hp: MAX_HP, fuel: 100,
  wood: 0, berry: 0, scrap: 0,
  campLv: 1, lampLv: 1,
  woodTotal: 0, scrapTotal: 0,
  lanternCd: 0,
  fastDay: false,
  darkWarned: false,
  lastHit: -99,
  inRing: true,
  ringPulse: 0,
};

let T = 0;                  // global visual clock
let curNf = 0, fireGlow = 1; // cached ambient values (for audio)
let ringRShown = RING_BASE;
let flashT = 0, lanternBoost = 0, hurtT = 0;
let camShake = 0;

/* ============================================================
   RENDERER / SCENE / CAMERA / LIGHTS
   ============================================================ */
let canvas = $('scene');
let renderer = null;
/* WebGL 초기화는 단계별 폴백: 고성능+안티엘리어싱 → 일반 → 기본. 모두 실패하면 한국어 안내 배너 */
(function createRenderer() {
  if (typeof THREE === 'undefined') return;
  const optsList = [
    { antialias: true, powerPreference: 'high-performance' },
    { antialias: false },
    {}
  ];
  for (let i = 0; i < optsList.length && !renderer; i++) {
    try {
      const opts = Object.assign({ canvas: canvas }, optsList[i]);
      renderer = new THREE.WebGLRenderer(opts);
    } catch (e) {
      renderer = null;
      try { console.warn('WebGL init attempt ' + (i + 1) + ' failed:', e && e.message ? e.message : e); } catch (e2) {}
      /* 실패한 캔버스는 버리고 깨끗한 캔버스로 다음 시도 */
      try {
        const old = canvas, nc = document.createElement('canvas');
        nc.id = 'scene';
        if (old && old.parentNode) old.parentNode.replaceChild(nc, old);
        canvas = nc;
      } catch (e3) {}
    }
  }
})();
if (!renderer) {
  if (typeof THREE === 'undefined') {
    showFatal('게임 파일을 불러오지 못했어요', '게임에 필요한 3D 라이브러리를 읽지 못했어요. 잠시 후 다시 시도하거나 Pickle 앱을 최신 버전으로 업데이트해 주세요.');
  } else {
    showFatal('3D 그래픽을 시작하지 못했어요', '이 기기의 웹뷰에서 WebGL을 열 수 없어 게임 화면을 만들지 못했어요. ‘다시 시도’를 눌러 보시고, 계속 안 되면 Pickle 앱을 최신 버전으로 업데이트해 주세요.');
  }
  return;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0b1424, 0.02);
const camera = new THREE.PerspectiveCamera(68, 1, 0.1, 320);

const hemi = new THREE.HemisphereLight(0xa9c0d6, 0x2a3320, 1.0);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff0d4, 1.3);
sun.position.set(18, 26, -12);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -26; sun.shadow.camera.right = 26;
sun.shadow.camera.top = 26; sun.shadow.camera.bottom = -26;
sun.shadow.camera.near = 2; sun.shadow.camera.far = 90;
sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.04;
scene.add(sun); scene.add(sun.target); sun.target.position.set(0, 0, 0);

const fireLight = new THREE.PointLight(0xff8a3c, 2.4, 30, 1.35);
fireLight.position.set(0, 1.5, 0);
scene.add(fireLight);

const lanternLight = new THREE.PointLight(0xffcf95, 0, 12, 1.5);
scene.add(lanternLight);

/* ============================================================
   PROCEDURAL TEXTURES
   ============================================================ */
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 4;
  return t;
}

const groundTex = canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#1d2b1b'; g.fillRect(0, 0, w, h);
  const moss = ['#172414', '#1f3019', '#263a1f', '#2c4424', '#142010', '#31492a', '#1a2a16', '#213619'];
  for (let i = 0; i < 3600; i++) {
    g.fillStyle = moss[(Math.random() * moss.length) | 0];
    g.globalAlpha = rand(0.12, 0.42);
    const x = Math.random() * w, y = Math.random() * h, r = rand(5, 30);
    g.beginPath(); g.ellipse(x, y, r, r * rand(0.45, 1), rand(0, TAU), 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
  // dirt clearing in the centre
  const dirt = g.createRadialGradient(512, 512, 16, 512, 512, 142);
  dirt.addColorStop(0, 'rgba(82,62,42,0.97)');
  dirt.addColorStop(0.6, 'rgba(68,52,34,0.84)');
  dirt.addColorStop(1, 'rgba(42,42,26,0)');
  g.fillStyle = dirt; g.beginPath(); g.arc(512, 512, 142, 0, TAU); g.fill();
  for (let i = 0; i < 950; i++) {
    const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * 140;
    g.fillStyle = ['#5c4630', '#3c2e1e', '#6d563c', '#2f2518', '#4a3a26'][(Math.random() * 5) | 0];
    g.globalAlpha = rand(0.25, 0.6);
    g.beginPath(); g.arc(512 + Math.cos(a) * r, 512 + Math.sin(a) * r, rand(1, 4.5), 0, TAU); g.fill();
  }
  // grass flecks outside the clearing
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    if (Math.hypot(x - 512, y - 512) < 150) continue;
    g.fillStyle = ['#3b5a2f', '#2f4a27', '#48682f', '#25401f'][(Math.random() * 4) | 0];
    g.globalAlpha = rand(0.18, 0.5);
    g.fillRect(x, y, rand(1.5, 3), rand(4, 11));
  }
});

const flameTex = canvasTex(128, 256, (g) => {
  g.clearRect(0, 0, 128, 256);
  const grd = g.createRadialGradient(64, 190, 6, 64, 140, 118);
  grd.addColorStop(0, 'rgba(255,252,232,1)');
  grd.addColorStop(0.22, 'rgba(255,228,134,0.95)');
  grd.addColorStop(0.48, 'rgba(255,152,52,0.72)');
  grd.addColorStop(0.75, 'rgba(255,82,18,0.28)');
  grd.addColorStop(1, 'rgba(255,60,0,0)');
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(64, 12);
  g.bezierCurveTo(92, 86, 122, 138, 112, 196);
  g.bezierCurveTo(104, 238, 24, 238, 16, 196);
  g.bezierCurveTo(6, 138, 36, 86, 64, 12);
  g.closePath(); g.fill();
  const c2 = g.createRadialGradient(64, 196, 2, 64, 182, 56);
  c2.addColorStop(0, 'rgba(255,255,246,0.95)');
  c2.addColorStop(0.6, 'rgba(255,232,152,0.5)');
  c2.addColorStop(1, 'rgba(255,200,90,0)');
  g.fillStyle = c2; g.beginPath(); g.ellipse(64, 196, 34, 46, 0, 0, TAU); g.fill();
});

const glowTex = canvasTex(64, 64, (g) => {
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.32, 'rgba(255,255,255,0.6)');
  grd.addColorStop(0.68, 'rgba(255,255,255,0.16)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
});

const blobTex = canvasTex(128, 128, (g) => {
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grd.addColorStop(0, 'rgba(0,0,0,0.78)');
  grd.addColorStop(0.55, 'rgba(0,0,0,0.42)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
});

const ringTex = canvasTex(512, 512, (g) => {
  const grd = g.createRadialGradient(256, 256, 120, 256, 256, 254);
  grd.addColorStop(0, 'rgba(255,170,80,0)');
  grd.addColorStop(0.62, 'rgba(255,176,86,0.035)');
  grd.addColorStop(0.86, 'rgba(255,188,98,0.14)');
  grd.addColorStop(0.945, 'rgba(255,205,122,0.55)');
  grd.addColorStop(0.978, 'rgba(255,226,160,0.82)');
  grd.addColorStop(1, 'rgba(255,190,100,0)');
  g.fillStyle = grd; g.beginPath(); g.arc(256, 256, 256, 0, TAU); g.fill();
});

const moonTex = canvasTex(128, 128, (g) => {
  const gl = g.createRadialGradient(64, 64, 12, 64, 64, 62);
  gl.addColorStop(0, 'rgba(210,224,255,0.55)'); gl.addColorStop(0.5, 'rgba(150,175,240,0.16)'); gl.addColorStop(1, 'rgba(120,150,220,0)');
  g.fillStyle = gl; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#e6eeff'; g.beginPath(); g.arc(64, 64, 17, 0, TAU); g.fill();
  g.fillStyle = 'rgba(160,180,225,.55)'; g.beginPath(); g.arc(58, 60, 5, 0, TAU); g.arc(70, 68, 3.4, 0, TAU); g.arc(66, 55, 2.2, 0, TAU); g.fill();
});

const sunTex = canvasTex(128, 128, (g) => {
  const gl = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  gl.addColorStop(0, 'rgba(255,240,200,0.95)'); gl.addColorStop(0.35, 'rgba(255,206,120,0.5)'); gl.addColorStop(1, 'rgba(255,170,80,0)');
  g.fillStyle = gl; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#fff4d8'; g.beginPath(); g.arc(64, 64, 15, 0, TAU); g.fill();
});

/* ============================================================
   SKY DOME / STARS / SUN & MOON
   ============================================================ */
const skyUniforms = { topColor: { value: new THREE.Color(0x0b1226) }, botColor: { value: new THREE.Color(0x2a2a44) } };
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(190, 24, 16),
  new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: 'varying float vH; void main(){ vH = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 topColor; uniform vec3 botColor; varying float vH; void main(){ float h = clamp(vH, 0.0, 1.0); float t = pow(h, 0.55); vec3 c = mix(botColor, topColor, t); gl_FragColor = vec4(c, 1.0); }',
    side: THREE.BackSide, depthWrite: false, fog: false
  })
);
sky.renderOrder = -10; sky.frustumCulled = false;
scene.add(sky);

const stars = (function () {
  const n = 340, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), el = rand(0.06, 1.42);  // elevation from horizon
    const r = Math.cos(el) * 170, y = Math.sin(el) * 170;
    pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = y + 4; pos[i * 3 + 2] = Math.sin(a) * r;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ map: glowTex, color: 0xcfe0ff, size: 3.4, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, toneMapped: false });
  const p = new THREE.Points(geo, mat); p.frustumCulled = false; scene.add(p); return p;
})();

const moonSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, color: 0xdfe9ff, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false }));
moonSpr.scale.set(30, 30, 1); scene.add(moonSpr);
const sunSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, color: 0xffe8c0, transparent: true, opacity: 1, depthWrite: false, fog: false, toneMapped: false }));
sunSpr.scale.set(34, 34, 1); scene.add(sunSpr);

/* palette keyframes (t in cycle 0..1) */
const RAW_PAL = [
  { t: 0.00, top: 0x2c4a66, bot: 0x93a89e, fog: 0x7e948f, den: 0.010, hi: 1.02, hs: 0x9cb8d4, hg: 0x2a3320, si: 1.35, sc: 0xfff0d4, nf: 0 },
  { t: 0.34, top: 0x2c4a66, bot: 0x93a89e, fog: 0x7e948f, den: 0.010, hi: 1.02, hs: 0x9cb8d4, hg: 0x2a3320, si: 1.35, sc: 0xfff0d4, nf: 0 },
  { t: 0.45, top: 0x22284a, bot: 0xc76f3f, fog: 0x77595c, den: 0.019, hi: 0.70, hs: 0xd9a184, hg: 0x2a2018, si: 0.78, sc: 0xff9552, nf: 0.32 },
  { t: DAY_FRAC, top: 0x090f20, bot: 0x232742, fog: 0x0d1626, den: 0.034, hi: 0.34, hs: 0x4b5f88, hg: 0x0e120e, si: 0.24, sc: 0x9fb2de, nf: 1 },
  { t: 0.78, top: 0x04070f, bot: 0x101a30, fog: 0x081120, den: 0.042, hi: 0.26, hs: 0x3d5282, hg: 0x0b0f0b, si: 0.18, sc: 0xa5b7e4, nf: 1 },
  { t: 0.92, top: 0x18213e, bot: 0xc98568, fog: 0x5f5769, den: 0.021, hi: 0.62, hs: 0xb48d86, hg: 0x1e1a14, si: 0.60, sc: 0xffb27a, nf: 0.35 },
  { t: 1.00, top: 0x2c4a66, bot: 0x93a89e, fog: 0x7e948f, den: 0.010, hi: 1.02, hs: 0x9cb8d4, hg: 0x2a3320, si: 1.35, sc: 0xfff0d4, nf: 0 }
];
const PAL = RAW_PAL.map(k => ({
  t: k.t, den: k.den, hi: k.hi, si: k.si, nf: k.nf,
  top: new THREE.Color(k.top), bot: new THREE.Color(k.bot), fog: new THREE.Color(k.fog),
  hs: new THREE.Color(k.hs), hg: new THREE.Color(k.hg), sc: new THREE.Color(k.sc)
}));
function samplePalette(tod, out) {
  tod = ((tod % 1) + 1) % 1;
  let i = 0;
  while (i < PAL.length - 2 && tod >= PAL[i + 1].t) i++;
  const a = PAL[i], b = PAL[i + 1];
  const f = clamp((tod - a.t) / (b.t - a.t || 1), 0, 1);
  out.top.copy(a.top).lerp(b.top, f);
  out.bot.copy(a.bot).lerp(b.bot, f);
  out.fog.copy(a.fog).lerp(b.fog, f);
  out.hs.copy(a.hs).lerp(b.hs, f);
  out.hg.copy(a.hg).lerp(b.hg, f);
  out.sc.copy(a.sc).lerp(b.sc, f);
  out.den = lerp(a.den, b.den, f);
  out.hi = lerp(a.hi, b.hi, f);
  out.si = lerp(a.si, b.si, f);
  out.nf = lerp(a.nf, b.nf, f);
}
const palOut = {
  den: 0, hi: 0, si: 0, nf: 0,
  top: new THREE.Color(), bot: new THREE.Color(), fog: new THREE.Color(),
  hs: new THREE.Color(), hg: new THREE.Color(), sc: new THREE.Color()
};

/* ============================================================
   GEOMETRY HELPERS
   ============================================================ */
function M4(x, y, z, rx, ry, rz, s) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0));
  const sc = (s === undefined ? 1 : s);
  m.compose(new THREE.Vector3(x || 0, y || 0, z || 0), q, new THREE.Vector3(sc, sc, sc));
  return m;
}
function mergeGeoms(parts) {
  let total = 0;
  const prepped = parts.map((p) => {
    let g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    if (p.matrix) g.applyMatrix4(p.matrix);
    total += g.attributes.position.count;
    return g;
  });
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
  let o = 0;
  prepped.forEach((g, i) => {
    const pa = g.attributes.position.array, na = g.attributes.normal.array;
    pos.set(pa, o * 3); nor.set(na, o * 3);
    const c = parts[i].color;
    const n = g.attributes.position.count;
    for (let k = 0; k < n; k++) { col[(o + k) * 3] = c.r; col[(o + k) * 3 + 1] = c.g; col[(o + k) * 3 + 2] = c.b; }
    o += n;
    g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

/* ============================================================
   GROUND / ROCKS / BACKGROUND FOREST
   ============================================================ */
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(86, 86),
  new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1, metalness: 0, color: 0xffffff })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

(function buildRocks() {
  const parts = [];
  const cA = new THREE.Color(0x4d535a), cB = new THREE.Color(0x3a4046), cC = new THREE.Color(0x2e3a2c);
  for (let i = 0; i < 30; i++) {
    const a = rand(0, TAU), r = rand(5.6, 13);
    const s = rand(0.13, 0.4);
    parts.push({ geo: new THREE.DodecahedronGeometry(1, 0), color: i % 3 === 0 ? cC : (i % 2 ? cA : cB), matrix: M4(Math.cos(a) * r, s * 0.45, Math.sin(a) * r, rand(0, 3), rand(0, 3), rand(0, 3), s) });
  }
  const geo = mergeGeoms(parts);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
  mesh.receiveShadow = true;
  scene.add(mesh);
})();

(function buildBgForest() {
  const parts = [];
  const trunkG = new THREE.CylinderGeometry(0.14, 0.3, 1.6, 5, 1);
  const f1 = new THREE.ConeGeometry(1.32, 1.6, 6), f2 = new THREE.ConeGeometry(1.02, 1.4, 6), f3 = new THREE.ConeGeometry(0.66, 1.25, 6);
  const cTrunk = new THREE.Color(0x1f1712);
  const c1 = new THREE.Color(0x0f2218), c2 = new THREE.Color(0x112a1c), c3 = new THREE.Color(0x143020);
  for (let i = 0; i < 86; i++) {
    const a = (i / 86) * TAU + rand(-0.12, 0.12);
    const r = (i % 2 ? rand(25, 33) : rand(33, 46));
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const s = rand(1.3, 2.5), ry = rand(0, TAU);
    const base = M4(x, 0, z, 0, ry, 0, s);
    parts.push({ geo: trunkG, color: cTrunk, matrix: base.clone().multiply(M4(0, 0.8, 0)) });
    parts.push({ geo: f1, color: c1, matrix: base.clone().multiply(M4(0, 2.05, 0)) });
    parts.push({ geo: f2, color: c2, matrix: base.clone().multiply(M4(0, 2.85, 0)) });
    parts.push({ geo: f3, color: c3, matrix: base.clone().multiply(M4(0, 3.62, 0)) });
  }
  const geo = mergeGeoms(parts);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, emissive: 0x06120c, emissiveIntensity: 0.5 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  scene.add(mesh);
})();

/* ============================================================
   CAMPFIRE
   ============================================================ */
const ashMat = new THREE.MeshStandardMaterial({ color: 0x1a120c, emissive: 0xff5a1a, emissiveIntensity: 0.4, roughness: 1 });
let fireGlowSpr;
const flames = [];
(function buildCampfire() {
  const stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
  const parts = [];
  const cS1 = new THREE.Color(0x565b60), cS2 = new THREE.Color(0x3d4247), cS3 = new THREE.Color(0x494136);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.2;
    parts.push({ geo: new THREE.DodecahedronGeometry(0.24, 0), color: [cS1, cS2, cS3][i % 3], matrix: M4(Math.cos(a) * 0.98, 0.12, Math.sin(a) * 0.98, rand(0, 3), rand(0, 3), rand(0, 3), rand(0.85, 1.2)) });
  }
  const stones = new THREE.Mesh(mergeGeoms(parts), stoneMat);
  stones.castShadow = true; stones.receiveShadow = true; scene.add(stones);

  const logParts = [];
  const cB1 = new THREE.Color(0x4a3222), cB2 = new THREE.Color(0x2a1c13);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    logParts.push({ geo: new THREE.CylinderGeometry(0.085, 0.1, 1.2, 6), color: i % 2 ? cB1 : cB2, matrix: M4(Math.cos(a) * 0.3, 0.5, Math.sin(a) * 0.3, -Math.sin(a) * 0.62, 0, Math.cos(a) * 0.62) });
  }
  const logs = new THREE.Mesh(mergeGeoms(logParts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true, emissive: 0x3a1606, emissiveIntensity: 0.5 }));
  logs.castShadow = true; scene.add(logs);

  const ash = new THREE.Mesh(new THREE.CircleGeometry(0.66, 20), ashMat);
  ash.rotation.x = -Math.PI / 2; ash.position.y = 0.035; scene.add(ash);

  // flames: 4 crossed additive planes
  const fgeo = new THREE.PlaneGeometry(0.78, 1.55); fgeo.translate(0, 0.775, 0);
  const fmat = new THREE.MeshBasicMaterial({ map: flameTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false });
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(fgeo, fmat);
    m.rotation.y = (i / 4) * Math.PI;
    m.position.y = 0.16;
    m.renderOrder = 5;
    scene.add(m); flames.push(m);
  }

  fireGlowSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff9636, transparent: true, opacity: 0.36, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
  fireGlowSpr.position.set(0, 1.0, 0); fireGlowSpr.scale.set(8, 8, 1); fireGlowSpr.renderOrder = 4;
  scene.add(fireGlowSpr);
})();

/* embers */
const EMBER_N = 44;
const emberData = [];
const embers = (function () {
  const pos = new Float32Array(EMBER_N * 3);
  for (let i = 0; i < EMBER_N; i++) {
    emberData.push({ x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1 });
    pos[i * 3 + 1] = -10;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ map: glowTex, size: 0.24, color: 0xffa244, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, toneMapped: false });
  const p = new THREE.Points(geo, mat); p.frustumCulled = false; scene.add(p); return p;
})();
function respawnEmber(e) {
  e.x = rand(-0.3, 0.3); e.y = rand(0.5, 0.9); e.z = rand(-0.3, 0.3);
  e.vx = rand(-0.35, 0.35); e.vy = rand(0.9, 2.0); e.vz = rand(-0.35, 0.35);
  e.max = rand(1.0, 2.2); e.life = 0;
}

/* warm light ring + flash ring */
const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; ring.renderOrder = 3; scene.add(ring);

const flashRing = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: ringTex, color: 0xbfe4ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
flashRing.rotation.x = -Math.PI / 2; flashRing.position.y = 0.07; flashRing.renderOrder = 6; flashRing.visible = false; scene.add(flashRing);

const focusRing = new THREE.Mesh(new THREE.RingGeometry(0.83, 1.0, 40), new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false }));
focusRing.rotation.x = -Math.PI / 2; focusRing.position.y = 0.05; focusRing.visible = false; focusRing.renderOrder = 4; scene.add(focusRing);

/* ============================================================
   TREES / BUSHES / SCRAP
   ============================================================ */
const treeGeo = mergeGeoms([
  { geo: new THREE.CylinderGeometry(0.14, 0.3, 1.6, 6, 1), color: new THREE.Color(0x3a2b20), matrix: M4(0, 0.8, 0) },
  { geo: new THREE.ConeGeometry(1.32, 1.6, 7), color: new THREE.Color(0x16382a), matrix: M4(0, 2.05, 0) },
  { geo: new THREE.ConeGeometry(1.02, 1.4, 7), color: new THREE.Color(0x1c4432), matrix: M4(0, 2.85, 0.02) },
  { geo: new THREE.ConeGeometry(0.66, 1.25, 7), color: new THREE.Color(0x22503a), matrix: M4(0, 3.62, 0) }
]);
const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true, emissive: 0x0b2016, emissiveIntensity: 0.45 });

const bushGeo = mergeGeoms([
  { geo: new THREE.IcosahedronGeometry(0.56, 0), color: new THREE.Color(0x1e4027), matrix: M4(0, 0.44, 0, 0, 0.4, 0) },
  { geo: new THREE.IcosahedronGeometry(0.46, 0), color: new THREE.Color(0x26522f), matrix: M4(0.44, 0.38, 0.18, 0.3, 1, 0) },
  { geo: new THREE.IcosahedronGeometry(0.44, 0), color: new THREE.Color(0x193722), matrix: M4(-0.42, 0.36, -0.14, 0.2, 2, 0.1) },
  { geo: new THREE.IcosahedronGeometry(0.38, 0), color: new THREE.Color(0x214a2b), matrix: M4(0.06, 0.7, -0.22, 0.1, 0.8, 0.2) }
]);
const bushLeafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true, emissive: 0x081a10, emissiveIntensity: 0.4 });
const berryMat = new THREE.MeshStandardMaterial({ color: 0xff3b4e, emissive: 0xc0142c, emissiveIntensity: 0.85, roughness: 0.35 });
const berryGeo = (function () {
  const parts = [];
  const w = new THREE.Color(0xffffff);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + rand(-0.3, 0.3), r = rand(0.3, 0.56), y = rand(0.42, 0.78);
    parts.push({ geo: new THREE.SphereGeometry(0.09, 6, 5), color: w, matrix: M4(Math.cos(a) * r, y, Math.sin(a) * r) });
  }
  return mergeGeoms(parts);
})();

const scrapMat = new THREE.MeshStandardMaterial({ color: 0x6f7a86, metalness: 0.6, roughness: 0.5, emissive: 0x143e50, emissiveIntensity: 0.7, flatShading: true });
const scrapGeo = (function () {
  const w = new THREE.Color(0xffffff);
  return mergeGeoms([
    { geo: new THREE.BoxGeometry(0.5, 0.14, 0.34), color: w, matrix: M4(0, 0.12, 0, 0, 0.4, 0.12) },
    { geo: new THREE.BoxGeometry(0.36, 0.12, 0.28), color: w, matrix: M4(0.08, 0.3, 0.05, 0.1, -0.6, -0.18) },
    { geo: new THREE.BoxGeometry(0.22, 0.5, 0.08), color: w, matrix: M4(-0.18, 0.3, 0.12, 0.5, 0.2, 0.7) },
    { geo: new THREE.CylinderGeometry(0.07, 0.07, 0.52, 6), color: w, matrix: M4(0.24, 0.18, -0.16, 0.3, 0, 1.3) }
  ]);
})();

const trees = [], bushes = [], scraps = [];

function findSpot(rMin, rMax, treeClear) {
  for (let attempt = 0; attempt < 34; attempt++) {
    const a = rand(0, TAU), r = rand(rMin, rMax);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x, z) < 5.3) continue;
    // keep the south view corridor clear for the title-screen camera
    if (x > -4.4 && x < 4.6 && z > 5.0 && z < 13.0) continue;
    let ok = true;
    for (const t of trees) if (Math.hypot(t.x - x, t.z - z) < (treeClear || 2.3)) { ok = false; break; }
    if (ok) for (const b of bushes) if (Math.hypot(b.x - x, b.z - z) < 1.7) { ok = false; break; }
    if (ok) for (const s of scraps) if (Math.hypot(s.x - x, s.z - z) < 1.7) { ok = false; break; }
    if (ok) return { x, z };
  }
  const a = rand(0, TAU), r = rand(rMin, rMax);
  return { x: Math.cos(a) * r, z: Math.sin(a) * r };
}

function spawnTree() {
  const s = rand(0.85, 1.3);
  const p = findSpot(6.6, 18.5);
  const pivot = new THREE.Group(); pivot.position.set(p.x, 0, p.z);
  const mesh = new THREE.Mesh(treeGeo, treeMat);
  mesh.rotation.y = rand(0, TAU); mesh.scale.setScalar(s); mesh.castShadow = true;
  pivot.add(mesh); scene.add(pivot);
  trees.push({ pivot, mesh, x: p.x, z: p.z, r: 0.6 * s, hp: 2, alive: true, shake: 0, falling: 0, dropped: false, fallAxis: null, fallDir: null, phase: rand(0, TAU) });
}

function spawnBush() {
  const p = findSpot(5.5, 15.5);
  const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = rand(0, TAU); g.scale.setScalar(rand(0.9, 1.2));
  const leaves = new THREE.Mesh(bushGeo, bushLeafMat); leaves.castShadow = true; g.add(leaves);
  const berries = new THREE.Mesh(berryGeo, berryMat); g.add(berries);
  scene.add(g);
  bushes.push({ g, berries, x: p.x, z: p.z, hasBerries: true, phase: rand(0, TAU) });
}

function spawnScrap() {
  const p = findSpot(12.5, 23.5);
  const pivot = new THREE.Group(); pivot.position.set(p.x, 0, p.z); pivot.rotation.y = rand(0, TAU);
  const m = new THREE.Mesh(scrapGeo, scrapMat); m.castShadow = true; pivot.add(m);
  scene.add(pivot);
  scraps.push({ pivot, x: p.x, z: p.z, alive: true, phase: rand(0, TAU) });
}

function clearWorldObjects() {
  for (const t of trees) scene.remove(t.pivot);
  for (const b of bushes) scene.remove(b.g);
  for (const s of scraps) scene.remove(s.pivot);
  trees.length = 0; bushes.length = 0; scraps.length = 0;
}

function initWorld() {
  clearWorldObjects();
  for (let i = 0; i < MAX_TREES; i++) spawnTree();
  for (let i = 0; i < 11; i++) spawnBush();
  for (let i = 0; i < 8; i++) spawnScrap();
}

/* ============================================================
   PICKUPS  (wood / berry / scrap)
   ============================================================ */
const pickups = [];
const pickupPools = { wood: [], berry: [], scrap: [] };
const pickupGeos = {
  wood: mergeGeoms([
    { geo: new THREE.CylinderGeometry(0.075, 0.075, 0.5, 6), color: new THREE.Color(0xffffff), matrix: M4(0, 0, 0, 0, 0, Math.PI / 2) },
    { geo: new THREE.CylinderGeometry(0.075, 0.075, 0.46, 6), color: new THREE.Color(0xffffff), matrix: M4(0.02, 0.12, 0.11, 0, 0.3, Math.PI / 2) }
  ]),
  berry: new THREE.SphereGeometry(0.13, 8, 6),
  scrap: new THREE.OctahedronGeometry(0.16, 0)
};
const pickupMats = {
  wood: new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x9a6635, emissive: 0x5a3212, emissiveIntensity: 0.6, roughness: 0.8, flatShading: true }),
  berry: berryMat,
  scrap: new THREE.MeshStandardMaterial({ color: 0x93a1b0, emissive: 0x246b88, emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.4, flatShading: true })
};

function spawnPickup(type, x, z, vx, vz) {
  let m = pickupPools[type].pop();
  if (!m) {
    m = new THREE.Mesh(pickupGeos[type], pickupMats[type]);
    m.castShadow = type !== 'berry';
    m.scale.setScalar(type === 'berry' ? 1.15 : 1.0);
  }
  if (m.parent !== scene) scene.add(m);
  m.visible = true;
  m.position.set(x, 0.5, z);
  pickups.push({ mesh: m, type, x, z, vx: vx || 0, vz: vz || 0, age: 0, alive: true, phase: rand(0, TAU), spin: rand(1.6, 3.2) });
}

function updatePickups(dt) {
  const playing = G.state === 'playing';
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.age += dt;
    if (p.age < 0.45) {
      p.x += p.vx * dt; p.z += p.vz * dt;
      const damp = Math.exp(-dt * 5);
      p.vx *= damp; p.vz *= damp;
    }
    if (playing) {
      const dx = player.x - p.x, dz = player.z - p.z, d = Math.hypot(dx, dz);
      if (d < 2.5) {
        const pull = (3.5 + (2.5 - d) * 7) * dt;
        const step = Math.min(d, pull);
        p.x += dx / (d || 1) * step; p.z += dz / (d || 1) * step;
        if (d < 0.62) { collectPickup(p); continue; }
      }
    }
    p.mesh.position.set(p.x, 0.46 + Math.sin(p.age * 3.2 + p.phase) * 0.08, p.z);
    p.mesh.rotation.y += dt * p.spin;
  }
}

function collectPickup(p) {
  p.alive = false;
  p.mesh.visible = false;
  pickupPools[p.type].push(p.mesh);
  pickups.splice(pickups.indexOf(p), 1);
  if (p.type === 'wood') { G.wood++; G.woodTotal++; popRes('rWood'); sfx.pickup('wood'); }
  else if (p.type === 'berry') { G.berry++; popRes('rBerry'); sfx.pickup('berry'); }
  else { G.scrap++; G.scrapTotal++; popRes('rScrap'); sfx.pickup('scrap'); }
}

/* ============================================================
   BURST PARTICLES
   ============================================================ */
const particles = [];
const partPools = { wood: [], berry: [], spark: [], dust: [] };
const partGeos = {
  wood: new THREE.BoxGeometry(0.11, 0.06, 0.17),
  berry: new THREE.SphereGeometry(0.075, 5, 4),
  spark: new THREE.TetrahedronGeometry(0.085, 0),
  dust: new THREE.SphereGeometry(0.11, 5, 4)
};
const partMats = {
  wood: new THREE.MeshStandardMaterial({ color: 0xc28a4c, emissive: 0x5a3212, emissiveIntensity: 0.5, roughness: 0.8 }),
  berry: new THREE.MeshStandardMaterial({ color: 0xff4a5c, emissive: 0xd01a32, emissiveIntensity: 0.9 }),
  spark: new THREE.MeshBasicMaterial({ color: 0xa8e6ff, toneMapped: false }),
  dust: new THREE.MeshBasicMaterial({ color: 0x9a8b74, transparent: true, opacity: 0.55, depthWrite: false })
};
function spawnBurst(kind, x, y, z, n, spread) {
  for (let i = 0; i < n; i++) {
    let m = partPools[kind].pop();
    if (!m) { m = new THREE.Mesh(partGeos[kind], partMats[kind]); }
    if (m.parent !== scene) scene.add(m);
    m.visible = true;
    m.position.set(x + rand(-0.15, 0.15), y + rand(-0.1, 0.1), z + rand(-0.15, 0.15));
    const a = rand(0, TAU), sp = rand(0.6, spread);
    const s0 = kind === 'dust' ? rand(0.6, 1.3) : rand(0.7, 1.25);
    m.scale.setScalar(s0);
    m.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
    particles.push({ mesh: m, kind, vx: Math.cos(a) * sp, vy: rand(1.6, 3.6), vz: Math.sin(a) * sp, life: 0, max: kind === 'dust' ? rand(0.5, 0.9) : rand(0.45, 0.85), s0, rx: rand(-8, 8), rz: rand(-8, 8), grav: kind === 'dust' ? 0.15 : 1 });
  }
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += dt;
    if (p.life >= p.max) { p.mesh.visible = false; partPools[p.kind].push(p.mesh); particles.splice(i, 1); continue; }
    p.vy -= 9.8 * p.grav * dt;
    p.mesh.position.x += p.vx * dt; p.mesh.position.y += p.vy * dt; p.mesh.position.z += p.vz * dt;
    if (p.mesh.position.y < 0.05) { p.mesh.position.y = 0.05; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; }
    p.mesh.rotation.x += p.rx * dt; p.mesh.rotation.z += p.rz * dt;
    const k = 1 - p.life / p.max;
    p.mesh.scale.setScalar(p.s0 * (p.kind === 'dust' ? (0.6 + (1 - k) * 1.6) : Math.max(0.05, k)));
  }
}

/* ============================================================
   PLAYER (blocky Roblox-style explorer)
   ============================================================ */
const player = { x: 2.7, z: 2.9, vx: 0, vz: 0, facing: Math.atan2(-2.7, -2.9), walkT: 0, moving: false, chopT: -1, chopCd: 0, swingDone: true, swingTarget: null };

const pawn = (function buildPlayer() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const skin = new THREE.Color(0xf2c690), shirt = new THREE.Color(0x2d6b86), shirtD = new THREE.Color(0x24566d);
  const pants = new THREE.Color(0x2a2f3c), hair = new THREE.Color(0x2b1e16), scarfC = new THREE.Color(0xc4402a);
  const packC = new THREE.Color(0x6b4b2e), rollC = new THREE.Color(0x8c6a45), boot = new THREE.Color(0x1e2026), belt = new THREE.Color(0x3c2a1a);
  const woodC = new THREE.Color(0x7d5330), steel = new THREE.Color(0xc3ccd6), dark = new THREE.Color(0x1a1410);
  const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05 });

  // static body: torso, belt, scarf, head, hair, eyes, mouth, backpack, bedroll
  const bparts = [];
  bparts.push({ geo: new THREE.BoxGeometry(0.84, 0.84, 0.46), color: shirt, matrix: M4(0, 1.22, 0) });
  bparts.push({ geo: new THREE.BoxGeometry(0.88, 0.13, 0.5), color: belt, matrix: M4(0, 0.84, 0) });
  bparts.push({ geo: new THREE.BoxGeometry(0.9, 0.17, 0.52), color: scarfC, matrix: M4(0, 1.67, 0) });
  bparts.push({ geo: new THREE.BoxGeometry(0.2, 0.44, 0.1), color: scarfC, matrix: M4(0.3, 1.43, -0.3, 0.12, 0, 0.12) });
  bparts.push({ geo: new THREE.BoxGeometry(0.58, 0.56, 0.56), color: skin, matrix: M4(0, 1.98, 0) });
  bparts.push({ geo: new THREE.BoxGeometry(0.63, 0.2, 0.62), color: hair, matrix: M4(0, 2.29, -0.02) });
  bparts.push({ geo: new THREE.BoxGeometry(0.63, 0.44, 0.14), color: hair, matrix: M4(0, 2.08, -0.28) });
  bparts.push({ geo: new THREE.BoxGeometry(0.6, 0.13, 0.12), color: hair, matrix: M4(0, 2.23, 0.24) });
  bparts.push({ geo: new THREE.BoxGeometry(0.085, 0.105, 0.03), color: dark, matrix: M4(-0.14, 2.0, 0.285) });
  bparts.push({ geo: new THREE.BoxGeometry(0.085, 0.105, 0.03), color: dark, matrix: M4(0.14, 2.0, 0.285) });
  bparts.push({ geo: new THREE.BoxGeometry(0.15, 0.04, 0.03), color: new THREE.Color(0x8a4a3c), matrix: M4(0, 1.83, 0.288) });
  bparts.push({ geo: new THREE.BoxGeometry(0.62, 0.68, 0.3), color: packC, matrix: M4(0, 1.25, -0.4) });
  bparts.push({ geo: new THREE.BoxGeometry(0.2, 0.5, 0.06), color: belt, matrix: M4(-0.2, 1.34, -0.57) });
  bparts.push({ geo: new THREE.BoxGeometry(0.2, 0.5, 0.06), color: belt, matrix: M4(0.2, 1.34, -0.57) });
  bparts.push({ geo: new THREE.CylinderGeometry(0.135, 0.135, 0.74, 8), color: rollC, matrix: M4(0, 1.68, -0.43, 0, 0, Math.PI / 2) });
  const bodyMesh = new THREE.Mesh(mergeGeoms(bparts), bodyMat);
  bodyMesh.castShadow = true; body.add(bodyMesh);

  // legs
  function makeLeg(side) {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.21, 0.82, 0);
    const parts = [
      { geo: new THREE.BoxGeometry(0.4, 0.8, 0.42), color: pants, matrix: M4(0, -0.4, 0) },
      { geo: new THREE.BoxGeometry(0.42, 0.15, 0.5), color: boot, matrix: M4(0, -0.77, 0.04) }
    ];
    const m = new THREE.Mesh(mergeGeoms(parts), bodyMat);
    m.castShadow = true; pivot.add(m); body.add(pivot); return pivot;
  }
  const legL = makeLeg(-1), legR = makeLeg(1);

  // arms
  function makeArm(side) {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.64, 1.6, 0);
    const parts = [
      { geo: new THREE.BoxGeometry(0.36, 0.74, 0.4), color: shirt, matrix: M4(0, -0.37, 0) },
      { geo: new THREE.BoxGeometry(0.3, 0.24, 0.32), color: skin, matrix: M4(0, -0.85, 0) }
    ];
    if (side === 1) {
      // axe: local up = handle, transformed to point forward-down from the hand
      const axeM = new THREE.Matrix4().makeTranslation(0, -0.9, 0.1).multiply(new THREE.Matrix4().makeRotationX(1.25));
      parts.push({ geo: new THREE.CylinderGeometry(0.04, 0.047, 0.9, 6), color: woodC, matrix: axeM.clone().multiply(M4(0, 0.42, 0)) });
      parts.push({ geo: new THREE.BoxGeometry(0.07, 0.3, 0.22), color: steel, matrix: axeM.clone().multiply(M4(0, 0.72, 0.12)) });
      parts.push({ geo: new THREE.BoxGeometry(0.05, 0.46, 0.13), color: steel, matrix: axeM.clone().multiply(M4(0, 0.72, 0.3)) });
    }
    const m = new THREE.Mesh(mergeGeoms(parts), bodyMat);
    m.castShadow = true; pivot.add(m); body.add(pivot); return pivot;
  }
  const armL = makeArm(-1), armR = makeArm(1);

  // lantern in the left hand
  const lanternCore = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.15, 0.1), new THREE.MeshBasicMaterial({ color: 0xffd894, toneMapped: false, fog: false }));
  lanternCore.position.set(0, -1.12, 0.1); armL.add(lanternCore);
  const lanternFrame = new THREE.Mesh(mergeGeoms([
    { geo: new THREE.BoxGeometry(0.17, 0.035, 0.17), color: new THREE.Color(0x3a4048), matrix: M4(0, -1.2, 0.1) },
    { geo: new THREE.BoxGeometry(0.17, 0.035, 0.17), color: new THREE.Color(0x3a4048), matrix: M4(0, -1.045, 0.1) },
    { geo: new THREE.BoxGeometry(0.035, 0.16, 0.035), color: new THREE.Color(0x3a4048), matrix: M4(-0.07, -1.12, 0.03) },
    { geo: new THREE.BoxGeometry(0.035, 0.16, 0.035), color: new THREE.Color(0x3a4048), matrix: M4(0.07, -1.12, 0.03) },
    { geo: new THREE.BoxGeometry(0.035, 0.16, 0.035), color: new THREE.Color(0x3a4048), matrix: M4(-0.07, -1.12, 0.17) },
    { geo: new THREE.BoxGeometry(0.035, 0.16, 0.035), color: new THREE.Color(0x3a4048), matrix: M4(0.07, -1.12, 0.17) }
  ]), bodyMat);
  armL.add(lanternFrame);
  const lanternGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc070, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
  lanternGlow.position.set(0, -1.12, 0.1); lanternGlow.scale.set(1.6, 1.6, 1); armL.add(lanternGlow);

  scene.add(root);
  return { root, body, legL, legR, armL, armR, lanternCore, lanternGlow };
})();

const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.6, toneMapped: false }));
blob.rotation.x = -Math.PI / 2; blob.position.y = 0.022; blob.renderOrder = 2; scene.add(blob);

/* ============================================================
   STALKERS (shadow deer silhouettes with pale glowing eyes)
   ============================================================ */
const stalkers = [];
let stalkerBodyGeo = null, stalkerEyeGeo = null, stalkerLegGeo = null, stalkerBodyMat = null, stalkerEyeMat = null, stalkerLegMat = null;
(function buildStalkerProtos() {
  const cBody = new THREE.Color(0x0b0e15), cHorn = new THREE.Color(0x2a3648), cHoof = new THREE.Color(0x05070b), cSnout = new THREE.Color(0x080b11);
  const parts = [];
  // torso / hind / shoulders
  parts.push({ geo: new THREE.BoxGeometry(0.62, 0.56, 1.24), color: cBody, matrix: M4(0, 1.25, -0.05, -0.06, 0, 0) });
  parts.push({ geo: new THREE.BoxGeometry(0.66, 0.64, 0.6), color: cBody, matrix: M4(0, 1.33, 0.4, 0.12, 0, 0) });
  parts.push({ geo: new THREE.BoxGeometry(0.56, 0.5, 0.44), color: cBody, matrix: M4(0, 1.36, -0.62, -0.25, 0, 0) });
  // neck
  parts.push({ geo: new THREE.BoxGeometry(0.3, 0.72, 0.32), color: cBody, matrix: M4(0, 1.76, 0.74, 0.55, 0, 0) });
  // head + snout + ears
  parts.push({ geo: new THREE.BoxGeometry(0.4, 0.34, 0.56), color: cBody, matrix: M4(0, 2.1, 1.06, -0.1, 0, 0) });
  parts.push({ geo: new THREE.BoxGeometry(0.22, 0.18, 0.28), color: cSnout, matrix: M4(0, 2.0, 1.4) });
  parts.push({ geo: new THREE.BoxGeometry(0.08, 0.26, 0.1), color: cBody, matrix: M4(-0.2, 2.34, 0.98, 0.05, 0, 0.32) });
  parts.push({ geo: new THREE.BoxGeometry(0.08, 0.26, 0.1), color: cBody, matrix: M4(0.2, 2.34, 0.98, 0.05, 0, -0.32) });
  // antlers (both sides)
  for (const s of [-1, 1]) {
    parts.push({ geo: new THREE.CylinderGeometry(0.026, 0.045, 0.92, 5), color: cHorn, matrix: M4(s * 0.21, 2.68, 0.98, -0.12, 0, -s * 0.36) });
    parts.push({ geo: new THREE.CylinderGeometry(0.02, 0.032, 0.44, 5), color: cHorn, matrix: M4(s * 0.36, 2.88, 0.95, -0.15, 0, s * 0.5) });
    parts.push({ geo: new THREE.CylinderGeometry(0.018, 0.028, 0.36, 5), color: cHorn, matrix: M4(s * 0.16, 3.08, 0.94, -0.1, 0, -s * 0.12) });
  }
  stalkerBodyGeo = mergeGeoms(parts);
  stalkerBodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, flatShading: true, emissive: 0x0b1424, emissiveIntensity: 0.85 });

  stalkerLegGeo = (function () {
    const w = new THREE.Color(0xffffff);
    return mergeGeoms([
      { geo: new THREE.BoxGeometry(0.15, 1.04, 0.15), color: w, matrix: M4(0, -0.52, 0) },
      { geo: new THREE.BoxGeometry(0.17, 0.12, 0.22), color: w, matrix: M4(0, -1.0, 0.03) }
    ]);
  })();
  stalkerLegMat = new THREE.MeshStandardMaterial({ color: 0x07090e, roughness: 0.95, emissive: 0x080c14, emissiveIntensity: 0.5 });

  stalkerEyeGeo = (function () {
    const w = new THREE.Color(0xffffff);
    return mergeGeoms([
      { geo: new THREE.SphereGeometry(0.074, 7, 5), color: w, matrix: M4(-0.105, 2.13, 1.33) },
      { geo: new THREE.SphereGeometry(0.074, 7, 5), color: w, matrix: M4(0.105, 2.13, 1.33) }
    ]);
  })();
  stalkerEyeMat = new THREE.MeshBasicMaterial({ color: 0xe2f4ff, toneMapped: false, fog: false });
})();

function makeStalkerMesh() {
  const g = new THREE.Group();
  const bodyMesh = new THREE.Mesh(stalkerBodyGeo, stalkerBodyMat);
  bodyMesh.castShadow = true; g.add(bodyMesh);
  const eyes = new THREE.Mesh(stalkerEyeGeo, stalkerEyeMat); g.add(eyes);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xbfe4ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
  glow.position.set(0, 2.13, 1.42); glow.scale.set(1.75, 0.95, 1); g.add(glow);
  const legs = [];
  const lp = [[-0.23, 0.45], [0.23, 0.45], [-0.23, -0.5], [0.23, -0.5]];
  for (let i = 0; i < 4; i++) {
    const pv = new THREE.Group(); pv.position.set(lp[i][0], 1.04, lp[i][1]);
    const lm = new THREE.Mesh(stalkerLegGeo, stalkerLegMat); lm.castShadow = true; pv.add(lm); g.add(pv); legs.push(pv);
  }
  g.userData = { legs, glow };
  return g;
}

function spawnStalker(idx, count, customAngle) {
  const g = makeStalkerMesh();
  const isTitle = customAngle !== undefined;
  const a = isTitle ? customAngle : ((idx + 0.5) / Math.max(1, count)) * TAU + rand(-0.35, 0.35);
  const r = isTitle ? 7.4 : rand(26, 32);
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  g.position.set(x, 0, z);
  g.scale.setScalar(0.001);
  scene.add(g);
  const s = {
    g, x, z, state: isTitle ? 'title' : 'lurk', orbitAngle: a, phase: rand(0, TAU), spawnT: 0,
    timer: 0, attackCd: 0, walk: rand(0, TAU), retreatDir: null, vanishing: false, fade: 1,
    heading: Math.atan2(-x, -z)
  };
  stalkers.push(s);
  return s;
}

function clearStalkers() {
  for (const s of stalkers) scene.remove(s.g);
  stalkers.length = 0;
}

function updateStalkers(dt) {
  const rr = ringRadius();
  const playing = G.state === 'playing';
  for (let i = stalkers.length - 1; i >= 0; i--) {
    const s = stalkers[i];
    if (s.vanishing) {
      s.fade -= dt * 2.0;
      s.g.scale.setScalar(Math.max(0.001, s.fade));
      s.g.position.y = (1 - Math.max(0, s.fade)) * -1.4;
      if (s.fade <= 0) { scene.remove(s.g); stalkers.splice(i, 1); }
      continue;
    }
    if (s.spawnT < 1) { s.spawnT = Math.min(1, s.spawnT + dt * 1.4); s.g.scale.setScalar(smooth(s.spawnT)); }

    const px = player.x, pz = player.z;
    let tx = s.x, tz = s.z, spd = 0;

    if (s.state === 'title') {
      const edge = rr + 2.1 + 0.25 * Math.sin(T * 0.7 + s.phase);
      tx = Math.cos(s.orbitAngle) * edge; tz = Math.sin(s.orbitAngle) * edge; spd = 1.8;
    } else if (s.state === 'lurk') {
      if (playing && G.fuel <= 0) { s.state = 'hunt'; }
      else if (playing) {
        const pa = Math.atan2(pz, px);
        s.orbitAngle += angDiff(pa, s.orbitAngle) * Math.min(1, dt * 0.28);
        const edge = rr + 1.95 + 0.3 * Math.sin(T * 1.1 + s.phase);
        tx = Math.cos(s.orbitAngle) * edge; tz = Math.sin(s.orbitAngle) * edge; spd = 2.7;
      }
    }
    if (s.state === 'hunt') {
      if (playing && G.fuel > 0) { s.state = 'lurk'; s.orbitAngle = Math.atan2(s.z, s.x); }
      else {
        tx = px; tz = pz; spd = 4.3;
        const dP = Math.hypot(px - s.x, pz - s.z);
        if (playing && dP < 1.5 && s.attackCd <= 0) {
          s.attackCd = 1.7;
          damagePlayer(20, s, dP);
          s.state = 'retreat'; s.timer = 1.9;
          s.retreatDir = { x: (s.x - px) / (dP || 1), z: (s.z - pz) / (dP || 1) };
        }
      }
    }
    if (s.state === 'retreat') {
      s.timer -= dt;
      tx = s.x + s.retreatDir.x * 7; tz = s.z + s.retreatDir.z * 7; spd = 7.2;
      if (s.timer <= 0) { s.state = (playing && G.fuel <= 0) ? 'hunt' : 'lurk'; s.orbitAngle = Math.atan2(s.z, s.x); }
    }
    if (s.attackCd > 0) s.attackCd -= dt;

    const dx = tx - s.x, dz = tz - s.z, dd = Math.hypot(dx, dz);
    let moving = false;
    if (dd > 0.06 && spd > 0) {
      const step = Math.min(dd, spd * dt);
      s.x += (dx / dd) * step; s.z += (dz / dd) * step; moving = true;
      const hd = Math.atan2(dx, dz);
      s.heading += angDiff(hd, s.heading) * Math.min(1, dt * 5);
    } else if (s.state === 'lurk' || s.state === 'title') {
      // face the player when lingering at the ring edge
      const hd = Math.atan2(px - s.x, pz - s.z);
      s.heading += angDiff(hd, s.heading) * Math.min(1, dt * 2.5);
    }
    // cannot cross the firelight edge while the fire burns
    if ((s.state === 'lurk' || s.state === 'title') && G.fuel > 0) {
      const dF = Math.hypot(s.x, s.z), minR = rr + 1.35;
      if (dF < minR) { s.x = (s.x / (dF || 1)) * minR; s.z = (s.z / (dF || 1)) * minR; }
    } else if (s.state === 'retreat') {
      const dF = Math.hypot(s.x, s.z);
      if (dF > 40) { s.timer = 0; }
    }
    s.walk += dt * (moving ? spd * 2.1 + 1.2 : 1.4);
    s.g.position.set(s.x, 0.035 * Math.abs(Math.sin(s.walk * 1.15)), s.z);
    s.g.rotation.y = s.heading;
    const legs = s.g.userData.legs, amp = moving ? 0.55 : 0.05;
    legs[0].rotation.x = Math.sin(s.walk) * amp;
    legs[1].rotation.x = -Math.sin(s.walk) * amp;
    legs[2].rotation.x = -Math.sin(s.walk) * amp;
    legs[3].rotation.x = Math.sin(s.walk) * amp;
    const ep = 0.72 + 0.28 * Math.sin(T * 5.1 + s.phase) + (s.state === 'hunt' ? 0.2 : 0);
    s.g.userData.glow.material.opacity = clamp(ep, 0.3, 1) * clamp(s.spawnT * 1.4, 0, 1);
  }
}

/* ============================================================
   AUDIO (procedural Web Audio)
   ============================================================ */
const A = { ctx: null, master: null, noise: null, windGain: null };
function initAudio() {
  try {
    if (A.ctx) {
      if (A.ctx.state === 'suspended') { const pr = A.ctx.resume(); if (pr && pr.catch) pr.catch(function () {}); }
      return;
    }
  } catch (e) { return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    A.ctx = new AC();
    A.master = A.ctx.createGain(); A.master.gain.value = muted ? 0 : 0.85;
    A.master.connect(A.ctx.destination);
    const len = Math.floor(A.ctx.sampleRate * 2);
    const buf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    A.noise = buf;
    const src = A.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = A.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320; lp.Q.value = 0.5;
    A.windGain = A.ctx.createGain(); A.windGain.gain.value = 0;
    src.connect(lp); lp.connect(A.windGain); A.windGain.connect(A.master);
    src.start();
  } catch (e) { A.ctx = null; }
}
function setMuted(m) {
  muted = m;
  try { localStorage.setItem(K_MUTE, m ? '1' : '0'); } catch (e) {}
  $('muteBtn').textContent = m ? '🔇' : '🔊';
  if (A.master && A.ctx) { try { A.master.gain.setTargetAtTime(m ? 0 : 0.85, A.ctx.currentTime, 0.04); } catch (e) {} }
}
function tone(f, f2, dur, type, vol, delay, attack) {
  const c = A.ctx; if (!c || muted) return;
  try {
    const t0 = c.currentTime + (delay || 0);
    const o = c.createOscillator(); o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t0);
    if (f2 != null) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.15), t0 + (attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(A.master);
    o.start(t0); o.stop(t0 + dur + 0.06);
  } catch (e) {}
}
function noiseBurst(dur, vol, f, type, f2, delay, q) {
  const c = A.ctx; if (!c || muted || !A.noise) return;
  try {
    const t0 = c.currentTime + (delay || 0);
    const src = c.createBufferSource(); src.buffer = A.noise;
    src.playbackRate.value = rand(0.8, 1.2);
    const flt = c.createBiquadFilter(); flt.type = type || 'lowpass';
    flt.frequency.setValueAtTime(f || 800, t0);
    if (f2 != null) flt.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t0 + dur);
    flt.Q.value = q == null ? 1 : q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.2), t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(A.master);
    src.start(t0, Math.random() * 1.4, dur + 0.08);
  } catch (e) {}
}
const sfx = {
  chop() { noiseBurst(0.1, 0.34, 720, 'lowpass', 260); tone(175, 70, 0.13, 'sine', 0.3); },
  treeFall() { noiseBurst(0.45, 0.26, 520, 'lowpass', 120); tone(92, 42, 0.3, 'sine', 0.34, 0.4); noiseBurst(0.18, 0.22, 240, 'lowpass', 60, 0.4); },
  thud() { tone(80, 38, 0.22, 'sine', 0.24); },
  berry() { tone(540, 920, 0.09, 'sine', 0.2); tone(920, 1420, 0.08, 'triangle', 0.13, 0.05); },
  pickup(kind) {
    if (kind === 'wood') tone(470, 640, 0.08, 'triangle', 0.16);
    else if (kind === 'berry') tone(880, 1180, 0.08, 'triangle', 0.14);
    else { tone(1040, 1560, 0.09, 'triangle', 0.13); tone(2090, 2090, 0.05, 'square', 0.035, 0.01); }
  },
  addWood() { noiseBurst(0.3, 0.3, 1500, 'bandpass', 700, 0, 0.8); tone(300, 500, 0.2, 'sine', 0.16, 0.04); },
  eat() { noiseBurst(0.1, 0.2, 1800, 'bandpass', 900, 0, 1.2); tone(680, 960, 0.1, 'sine', 0.12, 0.03); },
  upgrade() { [523, 659, 784, 1047].forEach((f, i) => tone(f, null, 0.16, 'triangle', 0.15, i * 0.07)); tone(130, null, 0.35, 'sine', 0.12); },
  lantern() { noiseBurst(0.32, 0.28, 600, 'bandpass', 2800, 0, 0.7); tone(1300, 480, 0.28, 'sine', 0.1); },
  fizzle() { noiseBurst(0.5, 0.22, 900, 'bandpass', 200, 0, 0.6); tone(220, 70, 0.5, 'sawtooth', 0.08); },
  hurt() { noiseBurst(0.24, 0.42, 300, 'lowpass', 90); tone(118, 52, 0.28, 'sawtooth', 0.24); },
  night() { tone(55, 55, 2.4, 'sawtooth', 0.09, 0, 0.6); tone(110, 82, 1.9, 'sine', 0.12, 0.2); noiseBurst(1.6, 0.14, 320, 'lowpass', 140, 0, 0.5); tone(164.8, 164.8, 1.2, 'triangle', 0.07, 0.9); },
  dawn() {
    [880, 1320, 1760].forEach((f) => tone(f, null, 1.7, 'sine', 0.16, 0));
    tone(1320, null, 1.2, 'sine', 0.07, 0.03);
    [880, 1320].forEach((f) => tone(f, null, 1.5, 'sine', 0.1, 0.55));
    noiseBurst(1.2, 0.07, 2400, 'bandpass', 5000, 0.1, 0.6);
  },
  gameOver() { [392, 330, 262, 196].forEach((f, i) => tone(f, f * 0.94, 0.5, 'sine', 0.19, i * 0.28)); tone(65, 48, 2.2, 'sawtooth', 0.1, 0.1, 0.4); },
  victory() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, null, 0.22, 'triangle', 0.17, i * 0.11)); [523, 659, 784, 1047].forEach((f) => tone(f, null, 1.8, 'sine', 0.1, 0.7)); },
  click() { tone(660, 880, 0.07, 'triangle', 0.12); },
  pop() { tone(300, 520, 0.08, 'sine', 0.13); }
};

/* ambient loops (fire crackle, crickets) */
let ambTick = 0, cricTick = 0;
setInterval(() => {
  if (!A.ctx || A.ctx.state !== 'running' || muted) return;
  if (fireGlow > 0.06 && Math.random() < 0.35 + fireGlow * 0.5) {
    const c = A.ctx; const t0 = c.currentTime;
    try {
      const src = c.createBufferSource(); src.buffer = A.noise; src.playbackRate.value = rand(0.6, 1.5);
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = rand(900, 3400); bp.Q.value = rand(0.8, 2.6);
      const g = c.createGain(); const amp = fireGlow * rand(0.035, 0.1);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(amp, t0 + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0006, t0 + rand(0.03, 0.09));
      src.connect(bp); bp.connect(g); g.connect(A.master);
      src.start(t0, Math.random() * 1.5, 0.12);
    } catch (e) {}
  }
}, 110);
setInterval(() => {
  if (!A.ctx || A.ctx.state !== 'running' || muted) return;
  if (curNf > 0.55 && Math.random() < 0.62) {
    const f = rand(3500, 4500);
    for (let k = 0; k < 3; k++) tone(f, f * 1.02, 0.03, 'triangle', 0.02, k * 0.055, 0.005);
  }
}, 420);

/* ============================================================
   GAME LOGIC
   ============================================================ */
const ringRadius = () => RING_BASE * (1 + RING_LV * (G.campLv - 1));
function burnRate() { return BURN_BASE * (1 - BURN_LV * (G.campLv - 1)) * (1 + G.night * 0.004); }

let curTarget = null;
const input = { mx: 0, mz: 0, actHeld: false, keys: {} };

function startSwing() {
  if (!curTarget || player.chopT >= 0) return;
  const tgt = curTarget;
  const dd = Math.hypot(tgt.obj.x - player.x, tgt.obj.z - player.z) || 1;
  player.facing = Math.atan2(tgt.obj.x - player.x, tgt.obj.z - player.z);
  player.swingTarget = tgt; player.chopT = 0; player.swingDone = false; player.chopCd = 0.1;
}

function performHit() {
  const tgt = player.swingTarget; if (!tgt) return;
  if (tgt.kind === 'tree') {
    const t = tgt.obj;
    if (!t.alive || t.falling > 0) return;
    t.hp--; t.shake = 0.3;
    sfx.chop();
    const dx = t.x - player.x, dz = t.z - player.z, dd = Math.hypot(dx, dz) || 1;
    spawnBurst('wood', t.x - (dx / dd) * 0.42, 1.1, t.z - (dz / dd) * 0.42, 5, 2.6);
    if (t.hp <= 0) fellTree(t, dx / dd, dz / dd);
  } else if (tgt.kind === 'bush') {
    harvestBush(tgt.obj);
  } else if (tgt.kind === 'scrap') {
    collectScrap(tgt.obj);
  }
}

function fellTree(t, nx, nz) {
  t.falling = 0.001;
  t.fallAxis = new THREE.Vector3(nz, 0, -nx).normalize();
  t.fallDir = { x: nx, z: nz };
  sfx.treeFall();
}

function updateTrees(dt) {
  for (let i = trees.length - 1; i >= 0; i--) {
    const t = trees[i];
    if (t.shake > 0) {
      t.shake = Math.max(0, t.shake - dt);
      t.mesh.rotation.z = Math.sin(T * 64 + t.phase) * 0.07 * (t.shake / 0.3);
    }
    if (t.falling > 0) {
      t.falling += dt;
      const k = Math.min(1, t.falling / 0.85);
      t.pivot.quaternion.setFromAxisAngle(t.fallAxis, 1.46 * k * k);
      if (k >= 1 && !t.dropped) {
        t.dropped = true;
        const bx = clamp(t.x + t.fallDir.x * 1.7, -25, 25), bz = clamp(t.z + t.fallDir.z * 1.7, -25, 25);
        spawnBurst('dust', bx, 0.35, bz, 7, 3.2);
        sfx.thud();
        for (let n = 0; n < 3; n++) {
          const along = rand(1.0, 2.5), lat = rand(-0.7, 0.7);
          const px = clamp(t.x + t.fallDir.x * along - t.fallDir.z * lat, -24, 24);
          const pz = clamp(t.z + t.fallDir.z * along + t.fallDir.x * lat, -24, 24);
          spawnPickup('wood', px, pz, rand(-0.9, 0.9), rand(-0.9, 0.9));
        }
      }
      if (t.falling > 1.7) { scene.remove(t.pivot); t.alive = false; trees.splice(i, 1); }
    }
  }
}

function harvestBush(b) {
  if (!b.hasBerries) return;
  b.hasBerries = false; b.berries.visible = false;
  sfx.berry();
  spawnBurst('berry', b.x, 0.75, b.z, 4, 2.2);
  for (let n = 0; n < 3; n++) {
    const a = rand(0, TAU);
    spawnPickup('berry', b.x + Math.cos(a) * 0.3, b.z + Math.sin(a) * 0.3, Math.cos(a) * rand(1.2, 2.2), Math.sin(a) * rand(1.2, 2.2));
  }
}

function collectScrap(s) {
  if (!s.alive) return;
  s.alive = false;
  scene.remove(s.pivot);
  const idx = scraps.indexOf(s); if (idx >= 0) scraps.splice(idx, 1);
  spawnBurst('spark', s.x, 0.45, s.z, 6, 2.8);
  spawnPickup('scrap', s.x, s.z, 0, 0);
  sfx.berry(); tone(740, 1100, 0.08, 'square', 0.05);
}

function damagePlayer(dmg, s, dP) {
  G.hp -= dmg; G.lastHit = T;
  hurtT = 1.0; camShake = 1.0;
  sfx.hurt();
  const dx = player.x - s.x, dz = player.z - s.z, dd = Math.hypot(dx, dz) || 1;
  player.x = clamp(player.x + (dx / dd) * 1.2, -WORLD_R, WORLD_R);
  player.z = clamp(player.z + (dz / dd) * 1.2, -WORLD_R, WORLD_R);
  if (G.hp <= 0) { G.hp = 0; gameOver('stalker'); }
}

function quickPillList() {
  const list = [];
  if (G.state !== 'playing') return list;
  const dFire = Math.hypot(player.x, player.z);
  const nearFire = dFire < 3.8;
  if (G.wood >= 1) list.push({ id: 'wood', ico: '🔥', label: '장작 넣기', cls: 'warm', cost: '+' + WOOD_FUEL });
  if (G.berry >= 1 && G.hp < MAX_HP - 0.5) list.push({ id: 'berry', ico: '🍓', label: '열매 먹기', cls: 'warm', cost: '+' + BERRY_HEAL });
  if (nearFire && G.campLv < 5) {
    const cost = CAMP_COSTS[G.campLv - 1];
    list.push({ id: 'camp', ico: '⛺', label: '캠프 강화', cls: 'warm', cost: '고철 ' + cost, disabled: G.scrap < cost });
  }
  if (nearFire && G.lampLv < 3) {
    const cost = LAMP_COSTS[G.lampLv - 1];
    list.push({ id: 'lampup', ico: '🔦', label: '손전등 강화', cls: 'lamp', cost: '고철 ' + cost, disabled: G.scrap < cost });
  }
  if (G.phase === 'night') list.push({ id: 'flash', ico: '🔦', label: '손전등', cls: 'lamp', cd: G.lanternCd, disabled: G.lanternCd > 0 });
  if (G.phase === 'day' && nearFire) list.push({ id: 'rest', ico: G.fastDay ? '⏸' : '⏩', label: G.fastDay ? '쉬는 중' : '하루 넘기기', cls: 'warm', active: G.fastDay });
  return list;
}

const quickHandlers = {
  wood() {
    if (G.wood < 1) return;
    if (G.fuel >= 99.5) { showToast('🔥 불이 이미 활활 탄다', '', 1100); return; }
    G.wood--; G.fuel = Math.min(100, G.fuel + WOOD_FUEL); G.ringPulse = 1;
    sfx.addWood(); tone(520, 700, 0.14, 'triangle', 0.1, 0.05);
    showToast('🔥 장작을 넣었다  +' + WOOD_FUEL, 'gold', 1200);
  },
  berry() {
    if (G.berry < 1 || G.hp >= MAX_HP) return;
    G.berry--; G.hp = Math.min(MAX_HP, G.hp + BERRY_HEAL);
    sfx.eat();
    showToast('🍓 열매를 먹었다  +' + BERRY_HEAL, 'gold', 1100);
  },
  camp() {
    if (G.campLv >= 5) return;
    const cost = CAMP_COSTS[G.campLv - 1];
    if (G.scrap < cost) { showToast('⚙️ 고철이 부족하다 (' + cost + '개 필요)', 'warn', 1400); sfx.pop(); return; }
    G.scrap -= cost; G.campLv++; G.ringPulse = 1;
    sfx.upgrade();
    showToast('⛺ 캠프 Lv.' + G.campLv + ' — 불빛이 넓어졌다', 'gold', 1700);
  },
  lampup() {
    if (G.lampLv >= 3) return;
    const cost = LAMP_COSTS[G.lampLv - 1];
    if (G.scrap < cost) { showToast('⚙️ 고철이 부족하다 (' + cost + '개 필요)', 'warn', 1400); sfx.pop(); return; }
    G.scrap -= cost; G.lampLv++;
    sfx.upgrade();
    showToast('🔦 손전등 Lv.' + G.lampLv + ' — 밤이 더 밝아졌다', 'gold', 1700);
  },
  flash() { doFlash(); },
  rest() {
    G.fastDay = !G.fastDay;
    showToast(G.fastDay ? '⏩ 불가에서 쉬는 중… (낮이 빨리 간다)' : '⏸ 쉬기 멈춤', '', 1300);
  }
};

function doFlash() {
  if (G.lanternCd > 0) return;
  G.lanternCd = FLASH_CD; flashT = FLASH_DUR; lanternBoost = 0.5;
  sfx.lantern();
  flashRing.visible = true;
  const range = LANTERN_RANGE[G.lampLv - 1];
  flashRing.position.set(player.x, 0.07, player.z);
  flashRing.userData = { range };
  const fx = $('flashFx');
  fx.style.transition = 'none'; fx.style.opacity = '0.7';
  requestAnimationFrame(() => { fx.style.transition = 'opacity .6s ease-out'; fx.style.opacity = '0'; });
  let pushed = 0;
  for (const s of stalkers) {
    if (s.vanishing) continue;
    const dx = s.x - player.x, dz = s.z - player.z, d = Math.hypot(dx, dz);
    if (d < range + 1.6) {
      s.state = 'retreat'; s.timer = 2.9;
      s.retreatDir = { x: dx / (d || 1), z: dz / (d || 1) };
      pushed++;
    }
  }
  if (pushed > 0) spawnBurst('spark', player.x, 1.3, player.z, 4, 2.2);
}

function onNightStart() {
  G.phase = 'night';
  G.fastDay = false;
  const count = 1 + Math.floor(G.night / 5);
  for (let i = 0; i < count; i++) spawnStalker(i, count);
  sfx.night();
  showToast('🌙 NIGHT ' + G.night + (count > 1 ? '  ·  그림자 ' + count + '마리' : '  ·  어둠이 몰려온다'), 'night big', 2500);
}

function onDawn() {
  const survived = G.night;
  G.daysSurvived++;
  if (survived >= TARGET_NIGHTS) {
    if (bestNight < TARGET_NIGHTS) { bestNight = TARGET_NIGHTS; try { localStorage.setItem(K_BEST, String(bestNight)); } catch (e) {} }
    victory(); return;
  }
  let rec = false;
  if (survived > bestNight) { bestNight = survived; rec = true; try { localStorage.setItem(K_BEST, String(bestNight)); } catch (e) {} }
  G.night = survived + 1;
  G.phase = 'day';
  G.fastDay = false;
  for (const s of stalkers) s.vanishing = true;
  // dawn reward
  G.hp = Math.min(MAX_HP, G.hp + 15);
  for (let i = 0; i < 2; i++) { const a = rand(0, TAU), r = rand(2.3, 4.6); spawnPickup('wood', Math.cos(a) * r, Math.sin(a) * r, 0, 0); }
  { const a = rand(0, TAU), r = rand(2.3, 4.4); spawnPickup('berry', Math.cos(a) * r, Math.sin(a) * r, 0, 0); }
  for (const b of bushes) if (!b.hasBerries && Math.random() < 0.85) { b.hasBerries = true; b.berries.visible = true; }
  if (bushes.length < MAX_BUSHES) spawnBush();
  let tries = 0;
  while (trees.length < MAX_TREES && tries < 3) { spawnTree(); tries++; }
  if (scraps.length < MAX_SCRAPS) spawnScrap();
  sfx.dawn();
  showToast('☀️ DAY ' + G.night + ' — 해가 떴다' + (rec ? '  ·  신기록!' : ''), 'gold big', 2500);
}

function updateGame(dt) {
  // --- time of day ---
  let adv = dt / CYCLE;
  if (G.fastDay && G.phase === 'day') adv *= 8;
  G.cycleT += adv;
  if (G.cycleT >= 1) {
    G.cycleT -= 1;
    onDawn();
    if (G.state !== 'playing') return;
  }
  const nowNight = G.cycleT >= DAY_FRAC;
  if (nowNight && G.phase === 'day') onNightStart();
  if (!nowNight && G.phase === 'night') G.phase = 'day';

  // --- movement ---
  let mx = input.mx, mz = input.mz;
  const kx = (input.keys.KeyD || input.keys.ArrowRight ? 1 : 0) - (input.keys.KeyA || input.keys.ArrowLeft ? 1 : 0);
  const kz = (input.keys.KeyS || input.keys.ArrowDown ? 1 : 0) - (input.keys.KeyW || input.keys.ArrowUp ? 1 : 0);
  if (kx || kz) { const kl = Math.hypot(kx, kz); mx = kx / kl; mz = kz / kl; }
  const il = Math.hypot(mx, mz);
  if (il > 1) { mx /= il; mz /= il; }
  const active = il > 0.12;
  const SPD = 5.4;
  player.vx = lerp(player.vx, active ? mx * SPD : 0, 1 - Math.exp(-dt * 15));
  player.vz = lerp(player.vz, active ? mz * SPD : 0, 1 - Math.exp(-dt * 15));
  player.x += player.vx * dt; player.z += player.vz * dt;
  player.moving = active || Math.hypot(player.vx, player.vz) > 0.6;
  if (active && player.chopT < 0) {
    const tf = Math.atan2(mx, mz);
    player.facing += angDiff(tf, player.facing) * Math.min(1, dt * 13);
  }
  // collisions: trees + campfire + world edge
  for (const t of trees) {
    if (t.falling > 0) continue;
    const dx = player.x - t.x, dz = player.z - t.z, d = Math.hypot(dx, dz), minD = t.r + 0.38;
    if (d < minD && d > 0.0001) { player.x = t.x + (dx / d) * minD; player.z = t.z + (dz / d) * minD; }
  }
  {
    const d = Math.hypot(player.x, player.z);
    if (d < 1.15 && d > 0.0001) { player.x = (player.x / d) * 1.15; player.z = (player.z / d) * 1.15; }
    if (d > WORLD_R) { player.x = (player.x / d) * WORLD_R; player.z = (player.z / d) * WORLD_R; }
  }

  // --- campfire fuel / hp ---
  G.fuel = Math.max(0, G.fuel - burnRate() * dt);
  const dFire = Math.hypot(player.x, player.z);
  const inRing = G.fuel > 0.01 && dFire < ringRadius();
  G.inRing = inRing;
  if (inRing && G.hp < MAX_HP) G.hp = Math.min(MAX_HP, G.hp + 1.8 * dt);
  if (G.phase === 'night' && G.state === 'playing') {
    if (!inRing) G.hp -= (G.fuel > 0 ? 1.4 : 0.8) * dt;
  }
  if (G.hp <= 0) {
    G.hp = 0;
    const cause = (G.lastHit > 0 && T - G.lastHit < 2.5) ? 'stalker' : (G.fuel <= 0 && G.phase === 'night') ? 'fire' : 'cold';
    gameOver(cause); return;
  }
  if (G.fuel <= 0 && !G.darkWarned) { G.darkWarned = true; showToast('🔥 불이 꺼졌다! 장작을 넣어라!', 'warn big', 2200); sfx.fizzle(); }
  if (G.fuel > 6) G.darkWarned = false;
  if (G.lanternCd > 0) G.lanternCd = Math.max(0, G.lanternCd - dt);
  if (G.fastDay && (dFire > 4.0 || G.phase !== 'day')) G.fastDay = false;

  // --- interaction target ---
  let target = null, bestD = 1e9;
  for (const t of trees) {
    if (t.falling > 0) continue;
    const d = Math.hypot(player.x - t.x, player.z - t.z) - t.r;
    if (d < 1.75 && d < bestD) { bestD = d; target = { kind: 'tree', obj: t, r: t.r + 0.45 }; }
  }
  for (const b of bushes) {
    if (!b.hasBerries) continue;
    const d = Math.hypot(player.x - b.x, player.z - b.z) - 0.55;
    if (d < 1.75 && d < bestD) { bestD = d; target = { kind: 'bush', obj: b, r: 0.95 }; }
  }
  for (const s of scraps) {
    if (!s.alive) continue;
    const d = Math.hypot(player.x - s.x, player.z - s.z) - 0.35;
    if (d < 1.65 && d < bestD) { bestD = d; target = { kind: 'scrap', obj: s, r: 0.8 }; }
  }
  curTarget = target;

  // --- swing timeline ---
  if (player.chopT >= 0) {
    player.chopT += dt;
    if (!player.swingDone && player.chopT >= 0.29) { player.swingDone = true; performHit(); }
    if (player.chopT > 0.48) player.chopT = -1;
  }
  if (player.chopCd > 0) player.chopCd -= dt;
  if (input.actHeld && curTarget && player.chopT < 0 && player.chopCd <= 0) startSwing();
}

function startGame() {
  if (G.state === 'playing') return;
  // 1) 화면 전환을 가장 먼저: 오디오·월드 초기화가 어떤 이유로 실패해도 타이틀은 즉시 닫힌다
  const tsEl = $('titleScreen'), esEl = $('endScreen');
  if (tsEl) tsEl.classList.remove('show');   /* .overlay 기본이 pointer-events:none — show를 떼는 순간 곧바로 탭이 통과한다 */
  if (esEl) esEl.classList.remove('show');
  $('hud').classList.remove('hide');
  // reset state
  G.state = 'playing'; G.cycleT = 0.055; G.phase = 'day'; G.night = 1; G.daysSurvived = 0;
  G.hp = MAX_HP; G.fuel = 100; G.wood = 0; G.berry = 0; G.scrap = 0; G.campLv = 1; G.lampLv = 1;
  G.woodTotal = 0; G.scrapTotal = 0; G.lanternCd = 0; G.fastDay = false; G.darkWarned = false; G.lastHit = -99; G.ringPulse = 0;
  // 2) 오디오 — 실패해도 게임 시작을 막지 않는다
  try {
    initAudio();
    if (A.ctx && A.ctx.state === 'suspended') { const pr = A.ctx.resume(); if (pr && pr.catch) pr.catch(function () {}); }
  } catch (e) {}
  // 3) 월드 초기화 — 실패해도 화면은 이미 playing, 오류만 알린다
  try {
    clearStalkers(); clearPickupsAndParticles(); clearWorldObjects(); initWorld();
    player.x = 2.7; player.z = 2.9; player.vx = 0; player.vz = 0; player.facing = Math.atan2(-2.7, -2.9);
    player.chopT = -1; player.chopCd = 0; player.swingTarget = null; curTarget = null;
    ringRShown = ringRadius(); flashT = 0; lanternBoost = 0; hurtT = 0; camShake = 0;
    snapCamera();
  } catch (e) { errToast(e && e.message ? e.message : String(e)); }
  try { sfx.click(); } catch (e) {}
  try { showToast('☀️ DAY 1 — 나무를 모아 불을 지켜라', 'gold big', 2400); } catch (e) {}
}

function clearPickupsAndParticles() {
  for (const p of pickups) { p.mesh.visible = false; pickupPools[p.type].push(p.mesh); }
  pickups.length = 0;
  for (const p of particles) { p.mesh.visible = false; partPools[p.kind].push(p.mesh); }
  particles.length = 0;
}

function fillEndStats() {
  $('stNight').textContent = String(G.night);
  $('stDays').textContent = String(G.daysSurvived);
  $('stWood').textContent = String(G.woodTotal);
  $('stScrap').textContent = String(G.scrapTotal);
  $('endBest').textContent = '최고 기록 · ' + bestNight + '일';
}

function gameOver(cause) {
  if (G.state !== 'playing') return;
  G.state = 'over';
  sfx.gameOver();
  const end = $('endScreen');
  end.classList.remove('win');
  $('endKicker').textContent = 'GAME OVER';
  $('endTitle').textContent = cause === 'fire' ? '불이 꺼진 밤' : cause === 'stalker' ? '어둠에 삼켜졌다' : '한기에 쓰러졌다';
  $('endSub').textContent = cause === 'fire' ? '불빛이 사라진 숲에서는 버틸 수 없다' : cause === 'stalker' ? '그림자가 불빛을 빼앗아 갔다' : '밤의 냉기가 뼛속까지 스며들었다';
  fillEndStats();
  end.classList.add('show');
  $('hud').classList.add('hide');
  G.fastDay = false;
}

function victory() {
  if (G.state !== 'playing') return;
  G.state = 'victory';
  sfx.victory();
  const end = $('endScreen');
  end.classList.add('win');
  $('endKicker').textContent = 'VICTORY';
  $('endTitle').textContent = '99일 생존!';
  $('endSub').textContent = '긴 밤을 넘어 아침이 왔다. 숲이 너를 기억한다.';
  fillEndStats();
  end.classList.add('show');
  $('hud').classList.add('hide');
  for (const s of stalkers) s.vanishing = true;
  // celebratory sparks around the fire
  for (let i = 0; i < 3; i++) spawnBurst('spark', rand(-1, 1), 1.5, rand(-1, 1), 6, 4);
}

/* ============================================================
   HUD / UI
   ============================================================ */
const el = {
  nightNum: $('nightNum'), fireFill: $('fireFill'), fireVal: $('fireVal'), hpFill: $('hpFill'), hpVal: $('hpVal'),
  woodN: $('woodN'), berryN: $('berryN'), scrapN: $('scrapN'), campLvChip: $('campLvChip'), lampLvChip: $('lampLvChip'),
  phaseFill: $('phaseFill'), phaseKnob: $('phaseKnob'), toast: $('toast'), quick: $('quick'),
  actBtn: $('actBtn'), actIco: $('actIco'), actLabel: $('actLabel'), joy: $('joy'), joyKnob: $('joyKnob'),
  joyZone: $('joyZone'), hurt: $('hurtFlash'), vignette: $('vignette'), coldVeil: $('coldVeil'), flashFx: $('flashFx')
};
function setTxt(node, v) { if (node._v !== v) { node._v = v; node.textContent = v; } }
function popRes(id) { const n = $(id); if (!n) return; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); }

let toastTimer = 0;
function showToast(text, cls, dur) {
  el.toast.textContent = text;
  el.toast.className = 'show ' + (cls || '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.toast.className = ''; }, dur || 1800);
}

let quickSig = '';
let quickFlashBar = null;
function updateQuickPills() {
  const list = quickPillList();
  let sig = '';
  for (const it of list) sig += it.id + '|' + it.label + '|' + (it.cost || '') + '|' + (it.disabled ? 1 : 0) + '|' + (it.active ? 1 : 0) + ';';
  if (sig !== quickSig) {
    quickSig = sig;
    el.quick.innerHTML = '';
    for (const it of list) {
      const b = document.createElement('button');
      b.className = 'qpill ' + (it.cls || '') + (it.disabled ? ' off' : '') + (it.active ? ' on' : '');
      b.dataset.id = it.id;
      b.innerHTML = '<span class="qi">' + it.ico + '</span><span>' + it.label + '</span>' + (it.cost ? '<span class="qc">' + it.cost + '</span>' : '') + '<i class="cdbar"></i>';
      el.quick.appendChild(b);
    }
    quickFlashBar = el.quick.querySelector('.qpill[data-id="flash"] .cdbar');
  }
  if (quickFlashBar) quickFlashBar.style.width = clamp((G.lanternCd / FLASH_CD) * 100, 0, 100) + '%';
}

let lastPhaseIcon = '';
function updateHUD() {
  if (G.state === 'title') return;
  setTxt(el.nightNum, String(G.night));
  const f = Math.round(G.fuel), h = Math.round(G.hp);
  el.fireFill.style.width = clamp(f, 0, 100) + '%';
  el.fireFill.classList.toggle('low', f < 25);
  setTxt(el.fireVal, String(f));
  el.hpFill.style.width = clamp(h, 0, 100) + '%';
  setTxt(el.hpVal, String(h));
  setTxt(el.woodN, String(G.wood)); setTxt(el.berryN, String(G.berry)); setTxt(el.scrapN, String(G.scrap));
  setTxt(el.campLvChip, '🔥 Lv.' + G.campLv); setTxt(el.lampLvChip, '🔦 Lv.' + G.lampLv);
  const pct = clamp(G.cycleT * 100, 0, 100);
  el.phaseKnob.style.left = pct + '%';
  el.phaseFill.style.width = pct + '%';
  const icon = G.phase === 'night' ? '🌙' : '☀️';
  if (icon !== lastPhaseIcon) { lastPhaseIcon = icon; el.phaseKnob.textContent = icon; }
  // action button label
  let ico = '✋', label = '행동', ready = false;
  if (curTarget) {
    if (curTarget.kind === 'tree') { ico = '🪓'; label = '벌목'; ready = true; }
    else if (curTarget.kind === 'bush') { ico = '🍓'; label = '열매'; ready = true; }
    else { ico = '⚙️'; label = '고철'; ready = true; }
  }
  setTxt(el.actIco, ico); setTxt(el.actLabel, label);
  el.actBtn.classList.toggle('ready', ready);
  el.actBtn.classList.toggle('off', !ready);
}

/* ---------- input wiring ---------- */
let joyId = null, joyOX = 0, joyOY = 0;
const JOY_R = 46;
function updateJoy(cx, cy) {
  let dx = cx - joyOX, dy = cy - joyOY;
  const d = Math.hypot(dx, dy);
  if (d > JOY_R) { dx = (dx / d) * JOY_R; dy = (dy / d) * JOY_R; }
  el.joyKnob.style.transform = 'translate(calc(-50% + ' + dx.toFixed(1) + 'px), calc(-50% + ' + dy.toFixed(1) + 'px))';
  const nx = dx / JOY_R, ny = dy / JOY_R;
  if (Math.hypot(nx, ny) < 0.14) { input.mx = 0; input.mz = 0; }
  else { input.mx = nx; input.mz = ny; }
}
el.joyZone.addEventListener('pointerdown', (e) => {
  if (G.state !== 'playing' || joyId !== null) return;
  e.preventDefault();
  joyId = e.pointerId;
  try { el.joyZone.setPointerCapture(e.pointerId); } catch (err) {}
  const p = stagePoint(e.clientX, e.clientY);
  joyOX = p.x; joyOY = p.y;
  const jw = el.joy.offsetWidth || 120;
  el.joy.style.left = (p.x - jw / 2) + 'px';
  el.joy.style.top = (p.y - jw / 2) + 'px';
  el.joy.style.bottom = 'auto';
  el.joy.classList.add('active');
  updateJoy(p.x, p.y);
});
el.joyZone.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joyId) return;
  const p = stagePoint(e.clientX, e.clientY);
  updateJoy(p.x, p.y);
});
function endJoy(e) {
  if (e.pointerId !== joyId) return;
  joyId = null; input.mx = 0; input.mz = 0;
  el.joy.classList.remove('active');
  el.joyKnob.style.transform = 'translate(-50%,-50%)';
  el.joy.style.cssText = '';
}
el.joyZone.addEventListener('pointerup', endJoy);
el.joyZone.addEventListener('pointercancel', endJoy);
window.addEventListener('blur', () => { input.mx = 0; input.mz = 0; input.actHeld = false; input.keys = {}; });

el.actBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (G.state !== 'playing') return;
  initAudio();
  input.actHeld = true;
  el.actBtn.classList.add('held');
  if (curTarget) {
    if (player.chopT < 0 && player.chopCd <= 0) startSwing();
  } else {
    el.actBtn.classList.remove('pop'); void el.actBtn.offsetWidth; el.actBtn.classList.add('pop');
  }
});
function endAct() { input.actHeld = false; el.actBtn.classList.remove('held'); }
el.actBtn.addEventListener('pointerup', endAct);
el.actBtn.addEventListener('pointercancel', endAct);
el.actBtn.addEventListener('pointerleave', endAct);

el.quick.addEventListener('pointerdown', (e) => {
  const b = e.target.closest ? e.target.closest('.qpill') : null;
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  if (G.state !== 'playing') return;
  initAudio();
  const fn = quickHandlers[b.dataset.id];
  if (fn) fn();
  updateQuickPills();
});

$('muteBtn') && bindTap($('muteBtn'), () => { try { initAudio(); } catch (err) {} setMuted(!muted); try { sfx.click(); } catch (err) {} });
bindTap($('orientBtn'), (e) => {
  if (e && e.stopPropagation) e.stopPropagation();
  orientPref = ORIENT.land ? 'port' : 'land';
  try { localStorage.setItem(K_ORIENT, orientPref); } catch (err) {}
  try { initAudio(); sfx.click(); } catch (err) {}
  resize();
});
bindTap($('startBtn'), () => { startGame(); });
bindTap($('retryBtn'), () => { startGame(); });

window.addEventListener('keydown', (e) => {
  const k = e.code;
  if (k === 'Space' || k === 'KeyE') {
    e.preventDefault();
    if (G.state !== 'playing') return;
    input.keys[k] = true;
    if (!input.actHeld) { input.actHeld = true; if (curTarget && player.chopT < 0 && player.chopCd <= 0) startSwing(); }
    return;
  }
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(k) >= 0) {
    e.preventDefault(); input.keys[k] = true; return;
  }
  if (G.state !== 'playing') return;
  if (k === 'Digit1') quickHandlers.wood();
  else if (k === 'Digit2') quickHandlers.berry();
  else if (k === 'Digit3') quickHandlers.camp();
  else if (k === 'Digit4') doFlash();
  else if (k === 'Digit5') quickHandlers.lampup();
  else if (k === 'KeyR') quickHandlers.rest();
  updateQuickPills();
});
window.addEventListener('keyup', (e) => {
  input.keys[e.code] = false;
  if (e.code === 'Space' || e.code === 'KeyE') { input.actHeld = false; }
});

/* ============================================================
   VISUALS PER FRAME
   ============================================================ */
const _tmp = new THREE.Vector3(), _tmp2 = new THREE.Vector3();
const camPos = new THREE.Vector3(0, 15, 22), camLook = new THREE.Vector3(0, 1.2, 0);
let camFovK = 1;
let lanternWorld = new THREE.Vector3();

function resize() {
  const o = applyOrientation();
  const w = o.w, h = o.h;                 // 가상 가로 무대 크기 (세로 창이면 innerHeight × innerWidth)
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const portrait = camera.aspect < 0.72;
  camera.fov = portrait ? 68 : 50;
  camFovK = portrait ? 1.0 : 0.86;
  camera.updateProjectionMatrix();
  // 방향이 바뀌면 진행 중이던 조이스틱 드래그 좌표계가 달라지므로 초기화
  if (joyId !== null) {
    joyId = null; input.mx = 0; input.mz = 0;
    el.joy.classList.remove('active');
    el.joyKnob.style.transform = 'translate(-50%,-50%)';
    el.joy.style.cssText = '';
  }
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => { setTimeout(resize, 80); setTimeout(resize, 320); });

function snapCamera() {
  camPos.set(player.x, 12.8 * camFovK, player.z + 14.2 * camFovK);
  camLook.set(player.x, 1.1, player.z - 0.4);
}

function updateCamera(dt) {
  if (G.state === 'title') {
    const sw = Math.sin(T * 0.16) * 0.75;
    camPos.lerp(_tmp.set(sw, 3.05, 9.4), 1 - Math.exp(-dt * 1.8));
    camLook.lerp(_tmp2.set(sw * 0.25, -0.3, 0), 1 - Math.exp(-dt * 2.2));
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    return;
  }
  const k = camFovK;
  _tmp.set(player.x, 12.8 * k, player.z + 14.2 * k);
  camPos.lerp(_tmp, 1 - Math.exp(-dt * 4.5));
  _tmp2.set(player.x + player.vx * 0.16, 1.1, player.z + player.vz * 0.16 - 0.4);
  camLook.lerp(_tmp2, 1 - Math.exp(-dt * 6));
  camera.position.copy(camPos);
  if (camShake > 0) {
    camShake = Math.max(0, camShake - dt * 2.6);
    camera.position.x += rand(-1, 1) * camShake * 0.35;
    camera.position.y += rand(-1, 1) * camShake * 0.35;
  }
  camera.lookAt(camLook);
}

function updatePlayerVisual(dt) {
  const P = pawn;
  P.root.position.set(player.x, 0, player.z);
  P.root.rotation.y = player.facing;
  const spdN = clamp(Math.hypot(player.vx, player.vz) / 5.4, 0, 1.3);
  if (player.moving) player.walkT += dt * (6.0 + spdN * 4.6);
  const w = player.walkT;
  const amp = player.moving ? 0.72 * Math.min(1, 0.4 + spdN) : 0;
  P.legL.rotation.x += (Math.sin(w) * amp - P.legL.rotation.x) * Math.min(1, dt * 18);
  P.legR.rotation.x += (-Math.sin(w) * amp - P.legR.rotation.x) * Math.min(1, dt * 18);
  P.body.position.y = player.moving ? Math.abs(Math.sin(w)) * 0.075 : 0.02 + Math.sin(T * 2.2) * 0.016;
  let armR = -0.28 + Math.sin(w + Math.PI) * 0.34 * (player.moving ? 1 : 0);
  let armL = -0.14 + Math.sin(w) * 0.48 * (player.moving ? 1 : 0) + Math.sin(T * 2.2) * 0.03;
  if (player.chopT >= 0) {
    const t = player.chopT;
    let a;
    if (t < 0.2) a = lerp(armR, -2.55, smooth(t / 0.2));
    else if (t < 0.31) a = lerp(-2.55, 0.95, smooth((t - 0.2) / 0.11));
    else a = lerp(0.95, armR, smooth((t - 0.31) / 0.17));
    armR = a;
    P.body.rotation.x = t < 0.2 ? -0.07 * (t / 0.2) : 0.09 * (1 - clamp((t - 0.2) / 0.28, 0, 1));
  } else {
    P.body.rotation.x *= Math.max(0, 1 - dt * 12);
  }
  P.armR.rotation.x += (armR - P.armR.rotation.x) * Math.min(1, dt * 30);
  P.armL.rotation.x += (armL - P.armL.rotation.x) * Math.min(1, dt * 16);
  blob.position.set(player.x, 0.022, player.z);
}

function updateAmbientVisuals(dt) {
  const tod = G.state === 'title' ? 0.472 : G.cycleT;
  samplePalette(tod, palOut);
  curNf = palOut.nf;
  const nf = curNf;

  // sky & fog & lights
  skyUniforms.topColor.value.copy(palOut.top).convertLinearToSRGB();
  skyUniforms.botColor.value.copy(palOut.bot).convertLinearToSRGB();
  scene.fog.color.copy(palOut.fog);
  scene.fog.density = palOut.den;
  hemi.color.copy(palOut.hs); hemi.groundColor.copy(palOut.hg); hemi.intensity = palOut.hi;
  sun.color.copy(palOut.sc); sun.intensity = palOut.si;

  // sun / moon arc
  if (tod < DAY_FRAC) {
    const p = clamp(tod / DAY_FRAC, 0, 1);
    const a = lerp(-0.35, Math.PI + 0.35, p);
    sunSpr.position.set(Math.cos(a) * 95, Math.sin(a) * 68 + 10, -95);
    sunSpr.material.opacity = clamp(1 - nf * 1.5, 0, 1);
    sun.position.set(Math.cos(a) * 26, Math.max(8, Math.sin(a) * 30), -14);
  } else {
    const p = clamp((tod - DAY_FRAC) / (1 - DAY_FRAC), 0, 1);
    const a = lerp(-0.35, Math.PI + 0.35, p);
    moonSpr.position.set(Math.cos(a) * 95, Math.sin(a) * 68 + 10, -95);
    moonSpr.material.opacity = clamp((nf - 0.22) * 1.5, 0, 1);
    sun.position.set(Math.cos(a) * 26, Math.max(10, Math.sin(a) * 30), -14);
  }
  sunSpr.visible = sunSpr.material.opacity > 0.02;
  moonSpr.visible = moonSpr.material.opacity > 0.02;
  stars.material.opacity = sstep(0.55, 0.95, nf) * 0.9;
  el.vignette.style.opacity = (0.42 + nf * 0.28).toFixed(2);

  // ---- fire ----
  const fuelN = clamp(G.fuel / 100, 0, 1);
  const glowRaw = G.state === 'title' ? 1 : (0.16 + 0.84 * Math.pow(fuelN, 0.55));
  fireGlow = glowRaw;
  const flick = 0.9 + 0.08 * Math.sin(T * 9.7) + 0.06 * Math.sin(T * 17.3 + 2.1) + 0.035 * Math.sin(T * 29 + 0.7);
  fireLight.intensity = glowRaw * flick * (0.9 + nf * 0.95) * (1 + 0.09 * (G.campLv - 1));
  ringRShown = lerp(ringRShown, ringRadius(), 1 - Math.exp(-dt * 4.5));
  fireLight.distance = ringRShown * 3.1 + 7;
  ashMat.emissiveIntensity = 0.25 + glowRaw * (0.7 + 0.25 * Math.sin(T * 6.1));
  for (let i = 0; i < flames.length; i++) {
    const m = flames[i];
    m.visible = glowRaw > 0.08;
    const sc = (0.78 + 0.42 * glowRaw) * (1 + (G.campLv - 1) * 0.06);
    m.scale.set(sc * (0.92 + 0.08 * Math.sin(T * 7 + i)), sc * (0.86 + 0.22 * Math.sin(T * 12 + i * 1.7) + 0.06 * Math.sin(T * 31 + i)), 1);
    m.position.y = 0.16;
    m.rotation.z = 0.07 * Math.sin(T * 7.3 + i * 2);
    m.material.opacity = clamp(0.55 + glowRaw * 0.45, 0, 1);
  }
  fireGlowSpr.material.opacity = (0.05 + glowRaw * 0.2) * (0.9 + 0.1 * Math.sin(T * 8.3));
  const gs = (2.8 + glowRaw * 2.0) * (1 + (G.campLv - 1) * 0.08);
  fireGlowSpr.scale.set(gs, gs, 1);

  // embers
  {
    const arr = embers.geometry.attributes.position.array;
    for (let i = 0; i < EMBER_N; i++) {
      const e = emberData[i];
      e.life += dt;
      if (e.life > e.max) { if (Math.random() < glowRaw * 0.9) respawnEmber(e); else { arr[i * 3 + 1] = -10; continue; } }
      e.x += e.vx * dt + Math.sin(T * 2 + i) * 0.12 * dt;
      e.y += e.vy * dt; e.z += e.vz * dt;
      if (e.y > 4.5) e.life = e.max + 1;
      arr[i * 3] = e.x; arr[i * 3 + 1] = e.y; arr[i * 3 + 2] = e.z;
    }
    embers.geometry.attributes.position.needsUpdate = true;
    embers.material.opacity = 0.35 + glowRaw * 0.6;
  }

  // ring pulse on upgrade / wood feed
  if (G.ringPulse > 0) G.ringPulse = Math.max(0, G.ringPulse - dt * 1.8);
  const pulse = G.ringPulse * G.ringPulse;
  const rr = ringRShown * (1 + pulse * 0.1);
  ring.scale.set(rr, rr, 1);
  ring.material.opacity = G.fuel > 0.3 ? (0.62 + 0.14 * Math.sin(T * 2.4)) * clamp(G.fuel / 22, 0.35, 1) + pulse * 0.4 : 0;
  ring.visible = G.fuel > 0.3;

  // focus ring
  if (curTarget && G.state === 'playing') {
    focusRing.visible = true;
    focusRing.position.set(curTarget.obj.x, 0.05, curTarget.obj.z);
    const fs = curTarget.r * (1 + 0.05 * Math.sin(T * 6));
    focusRing.scale.set(fs, fs, 1);
    focusRing.material.opacity = 0.5 + 0.3 * Math.sin(T * 6);
  } else focusRing.visible = false;

  // ---- lantern ----
  lanternBoost = Math.max(0, lanternBoost - dt);
  if (flashT > 0) {
    flashT = Math.max(0, flashT - dt);
    const k = 1 - flashT / FLASH_DUR;
    const range = (flashRing.userData && flashRing.userData.range) || LANTERN_RANGE[G.lampLv - 1];
    const fs = 0.6 + k * range;
    flashRing.scale.set(fs, fs, 1);
    flashRing.material.opacity = (1 - k) * 0.9;
    if (flashT <= 0) flashRing.visible = false;
  }
  pawn.lanternCore.getWorldPosition(lanternWorld);
  lanternLight.position.copy(lanternWorld);
  const lampBase = nf * (1.35 + 0.45 * (G.lampLv - 1)) * (0.92 + 0.08 * Math.sin(T * 9.3));
  const boost = lanternBoost > 0 ? 6.5 : 0;
  lanternLight.intensity = lampBase + boost;
  lanternLight.distance = LANTERN_RANGE[G.lampLv - 1] * (1 + (lanternBoost > 0 ? 1.1 : 0));
  const lglow = nf > 0.12 ? clamp(nf * 1.2, 0, 1) * 0.85 + (lanternBoost > 0 ? 0.4 : 0) : 0;
  pawn.lanternGlow.material.opacity = clamp(lglow, 0, 1);
  const ls = 1.5 + 0.2 * Math.sin(T * 10) + (lanternBoost > 0 ? 1.4 : 0);
  pawn.lanternGlow.scale.set(ls, ls, 1);
  pawn.lanternCore.material.color.setHex(nf > 0.3 || lanternBoost > 0 ? 0xffe2a8 : 0x6b5b45);

  // cold veil (night outside the warm ring)
  const cold = (G.state === 'playing' && G.phase === 'night' && !G.inRing) ? 1 : 0;
  el.coldVeil.style.opacity = cold ? (0.75 + 0.15 * Math.sin(T * 3)) : 0;

  // hurt flash
  if (hurtT > 0) { hurtT = Math.max(0, hurtT - dt * 1.9); el.hurt.style.opacity = (hurtT * 0.85).toFixed(2); }
  else if (el.hurt.style.opacity !== '0') el.hurt.style.opacity = '0';

  // wind ambience level
  if (A.windGain && A.ctx) {
    const target = (G.state === 'playing' || G.state === 'title') ? 0.018 + nf * 0.065 * (0.8 + 0.2 * Math.sin(T * 0.4)) : 0;
    try { A.windGain.gain.setTargetAtTime(target, A.ctx.currentTime, 0.4); } catch (e) {}
  }
}

/* ============================================================
   MAIN LOOP
   ============================================================ */
let lastT = performance.now();
let _frameErrAt = 0;
function frame(now) {
  requestAnimationFrame(frame);
  try {
    let dt = (now - lastT) / 1000; lastT = now;
    if (!(dt > 0)) dt = 0.016;
    dt = Math.min(dt, 0.05);
    T += dt;

    if (G.state === 'playing') updateGame(dt);
    updatePlayerVisual(dt);
    updateTrees(dt);
    updatePickups(dt);
    updateParticles(dt);
    updateStalkers(dt);
    updateCamera(dt);
    updateAmbientVisuals(dt);
    if (G.state !== 'title') { updateHUD(); updateQuickPills(); }
    renderer.render(scene, camera);
  } catch (e) {
    const t = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (t - _frameErrAt > 4000) { _frameErrAt = t; errToast(e && e.message ? e.message : String(e)); }
  }
}

/* ============================================================
   BOOT / TITLE WORLD
   ============================================================ */
function initTitle() {
  initWorld();
  clearStalkers();
  spawnStalker(0, 2, -1.4);
  spawnStalker(1, 2, -1.74);
  $('bestBadge').textContent = bestNight > 0 ? '최고 기록 · ' + bestNight + '일 생존' : '첫 도전';
  $('bestBadge').classList.toggle('fresh', bestNight > 0);
  $('muteBtn').textContent = muted ? '🔇' : '🔊';
  $('hud').classList.add('hide');
  $('endScreen').classList.remove('show');
  $('titleScreen').classList.add('show');
  player.x = 1.75; player.z = -2.7; player.facing = 0.04;
  resize();
  G.state = 'title';
  camPos.set(0, 3.05, 9.4);
  camLook.set(0, -0.3, 0);
}

document.addEventListener('pointerdown', function once() { try { initAudio(); } catch (e) {} document.removeEventListener('pointerdown', once); }, { once: true });

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', function () {
    try { initTitle(); requestAnimationFrame((t) => { lastT = t; frame(t); }); } catch (e) { errToast(e && e.message ? e.message : String(e)); }
  }, { once: true });
} else {
  try { initTitle(); requestAnimationFrame((t) => { lastT = t; frame(t); }); } catch (e) { errToast(e && e.message ? e.message : String(e)); }
}

/* debug hook (does not persist anything) */
window.__f99 = {
  ready: true,
  G, player, stalkers, trees, bushes, scraps, pickups, camera, orient: ORIENT, stagePoint,
  corridorTrees() { return trees.filter(t => t.x > -4.4 && t.x < 4.6 && t.z > 5.0 && t.z < 13.0).length; },
  start: startGame,
  setTod(t) { G.cycleT = t; },
  addRes(w, b, s) { G.wood += w || 0; G.berry += b || 0; G.scrap += s || 0; },
  jumpTo(x, z) { player.x = x; player.z = z; player.vx = 0; player.vz = 0; snapCamera(); },
  nearestTree() { let best = null, bd = 1e9; for (const t of trees) { const d = Math.hypot(t.x - player.x, t.z - player.z); if (d < bd) { bd = d; best = t; } } return best; },
  spawnStalkersNow() { const c = 1 + Math.floor(G.night / 5); for (let i = 0; i < c; i++) { const s = spawnStalker(i, c); s.x = Math.cos(s.orbitAngle) * 12; s.z = Math.sin(s.orbitAngle) * 12; } },
  info() { return { state: G.state, night: G.night, phase: G.phase, cycleT: +G.cycleT.toFixed(3), hp: +G.hp.toFixed(1), fuel: +G.fuel.toFixed(1), wood: G.wood, berry: G.berry, scrap: G.scrap, campLv: G.campLv, lampLv: G.lampLv, trees: trees.length, bushes: bushes.length, scraps: scraps.length, stalkers: stalkers.length, best: bestNight, drawCalls: renderer.info.render.calls, tris: renderer.info.render.triangles }; }
};
})();
