/* ============================================================
   숲속 99밤 — 2D Canvas 입체(2.5D) 숲속 생존 mini-app
   순수 HTML5 Canvas 2D(getContext('2d')) — WebGL · Three.js · 외부 요청 없음
   ============================================================ */
(function () {
'use strict';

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
try {
  const forced = window.__pbGameOrient;
  const qp = new URLSearchParams(location.search).get('o');
  if (forced === 'land' || forced === 'port') orientPref = forced;
  else if (qp === 'land' || qp === 'port') orientPref = qp;
  else { const o = localStorage.getItem(K_ORIENT); if (o === 'land' || o === 'port') orientPref = o; }
} catch (e) {}

/* ---------- 짭블록스 공용 아바타 (pb_avatar) ---------- */
let pbAvatar = (window.PBAvatar ? window.PBAvatar.load() : null);
function pbApplyAvatar(a) {
  if (!window.PBAvatar) return;
  pbAvatar = window.PBAvatar.normalize(a);
  if (pbPaused) pbDrawMiniAvatar();
}
window.addEventListener('message', (e) => {
  const d = e && e.data; if (!d || typeof d !== 'object') return;
  if (d.type === 'pb_avatar') pbApplyAvatar(d.avatar);
  else if (d.type === 'pb_orient' && (d.mode === 'land' || d.mode === 'port')) { orientPref = d.mode; resize(); }
});
window.addEventListener('storage', (e) => { if (e.key === 'pb_avatar' && window.PBAvatar) pbApplyAvatar(PBAvatar.load()); });
/* ---------- 친구랑 같이 생존 (방 코드 연결 시) ---------- */
const pbFriend = { connected:false, name:'친구', x:3.6, z:2.2, facing:0, moving:false, walkT:0, hp:100, state:'title', last:0, avatar:null, down:false, jumpH:0, bellX:0, bellZ:0, bellUntil:0 };
let pbNetRole='';
function pbNetSend(msg){ try{ window.parent.postMessage({type:'pb_net_send',msg:msg},'*'); }catch(e){} }
window.addEventListener('message',(e)=>{
  const d=e&&e.data; if(!d||typeof d!=='object') return;
  if(d.type==='pb_net_state'){ pbFriend.connected=!!d.connected; pbNetRole=d.role||''; if(d.partnerName) pbFriend.name=d.partnerName;
    if(pbFriend.connected){ showToast('🤝 '+pbFriend.name+'와 같이 생존 시작!','gold big',2200); pbNetSend({type:'forest_hello'}); if(G.state==='playing') pbNetSend({type:'forest_start'}); } }
  else if(d.type==='pb_net_msg' && d.msg){
    const m=d.msg;
    if(m.type==='forest_pos'){ pbFriend.x=m.x; pbFriend.z=m.z; pbFriend.facing=m.f; pbFriend.moving=!!m.m; pbFriend.hp=m.hp; pbFriend.state=m.st; pbFriend.down=!!m.down; pbFriend.jumpH=(typeof m.j==='number'?m.j:0); pbFriend.last=performance.now();
      if(pbFriend.down) showToast('🩹 친구가 쓰러졌다! 붕대를 들고 가까이 가서 살려줘','warn big',2600);
      if(typeof m.fuel==='number' && m.fuel>G.fuel+3){ G.fuel=Math.min(100,m.fuel); }
      if(typeof m.campLv==='number' && m.campLv>G.campLv) G.campLv=m.campLv;
    }
    else if(m.type==='forest_start'){ if(G.state!=='playing') startGame(); }
    else if(m.type==='forest_hello'){ if(G.state==='playing') pbNetSend({type:'forest_start'}); }
    else if(m.type==='forest_event'){ showToast('🤝 '+m.text,'gold',1800); }
    else if(m.type==='forest_wood'){ G.fuel=Math.min(100,G.fuel+(m.v||18)); G.ringPulse=1; showToast('🔥 친구가 장작을 넣었다!','gold',1400); }
    else if(m.type==='forest_bell'){ pbFriend.bellX=(typeof m.x==='number'?m.x:pbFriend.x); pbFriend.bellZ=(typeof m.z==='number'?m.z:pbFriend.z); pbFriend.bellUntil=performance.now()+30000;
      showToast('🔔 친구가 벨을 울렸다! 🔔 화살표·지도 보고 따라가줘 ('+Math.round(Math.hypot(pbFriend.bellX-player.x,pbFriend.bellZ-player.z))+'m)','gold big',4200);
      try{ sfx.bell(); }catch(e){} }
    else if(m.type==='forest_revive'){ if(G.down){ G.down=false; G.downT=0; G.reviveGraceUntil=T+3; G.hp=55; G.hunger=Math.max(G.hunger,40); showToast('🩹 친구가 붕대로 살려줬다!','gold big',3000); sfx.upgrade(); } }
  }
});
setInterval(()=>{ if(pbFriend.connected) pbNetSend({type:'forest_pos',x:+player.x.toFixed(2),z:+player.z.toFixed(2),f:+player.facing.toFixed(2),m:player.moving?1:0,hp:Math.round(G.hp),fuel:Math.round(G.fuel),campLv:G.campLv,st:G.state,down:G.down?1:0,j:+player.jumpH.toFixed(2)}); },120);
try{ window.parent.postMessage({type:'pb_net_hello'},'*'); }catch(e){}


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

/* 화면(client) 좌표 → 무대(로컬) 좌표. */
function stagePoint(cx, cy) {
  if (ORIENT.rot === 90) return { x: cy, y: ORIENT.vw - cx };
  if (ORIENT.rot === -90) return { x: ORIENT.vh - cy, y: cx };
  return { x: cx, y: cy };
}

/* ---------- balance constants ---------- */
const DAY_LEN = 180, NIGHT_LEN = 120, CYCLE = DAY_LEN + NIGHT_LEN; // 아침(낮) 3분 · 밤 2분
const DAY_FRAC = DAY_LEN / CYCLE;            // 0.6
const TARGET_NIGHTS = 99;
const MAX_HP = 100;
const WOOD_FUEL = 24, BERRY_HEAL = 22;
const CAMP_COSTS = [3, 5, 8, 12];            // → Lv2..Lv5
const LAMP_COSTS = [2, 4];                   // → Lv2..Lv3
const RING_BASE = 5.2, RING_LV = 0.13;
const FIRE_DURATION = 150;                  // 불 가득 찼을 때 지속시간 2분 30초
const BURN_BASE = 100 / FIRE_DURATION, BURN_LV = 0.12; // % per second (캠프 강화 시 더 오래, 밤이 깊어질수록 조금씩 짧아짐)
const LANTERN_RANGE = [7, 9.5, 12];
const FLASH_CD = 3.5, FLASH_DUR = 0.55;
const MAX_TREES = 92, MAX_BUSHES = 48, MAX_SCRAPS = 30;
const WORLD_R = 90;
const GROUND_R = 76, GPX = 12;               // 지면 텍스처 반경(월드 단위) · 월드 단위당 픽셀

/* ---------- game state ---------- */
const G = {
  state: 'title',            // title | playing | over | victory
  cycleT: 0.06,              // 0..1 through a day-night cycle
  phase: 'day',
  night: 1,
  daysSurvived: 0,
  hp: MAX_HP, fuel: 100, hunger: 100, down: false, downT: 0, downCause: 'stalker', reviveGraceUntil: 0,
  wood: 0, berry: 0, scrap: 0, iron: 0, storedIron: 0, meat: 0, pelt: 0, foot: 0, bandage: 0, rescued: 0,
  shelf: false, bed: false, bench: false, axeLv: 1, bagLv: 0, weapon: 'axe',
  stored: { wood: 0, berry: 0, scrap: 0, meat: 0, pelt: 0, foot: 0, bandage: 0 }, /* 모닥불에 놔둔 물건 (철은 storedIron) */
  owned: {}, shopTradedDay: 0,
  campLv: 1, lampLv: 1,
  woodTotal: 0, scrapTotal: 0,
  lanternCd: 0,
  fastDay: false,
  darkWarned: false,
  lastHit: -99,
  inRing: true,
  ringPulse: 0,
};

let T = 0;                   // global visual clock
let curNf = 0, curDarkA = 0, fireGlow = 1;
let ringRShown = RING_BASE;
let safePrev = false, safeChipEl = null;
let flashT = 0, flashRange = 7, flashX = 0, flashZ = 0, lanternBoost = 0, hurtT = 0;
let flashOn = true; /* 🔦 손전등 스위치 — 켜면 빛줄기로 그림자가 얼어붙는다 */
let camShake = 0;

/* ============================================================
   VIEW / CANVAS
   ============================================================ */
const canvas = $('scene');
const g2d = (function () {
  try { return canvas.getContext('2d'); } catch (e) { return null; }
})();
if (!g2d) {
  showFatal('게임을 시작하지 못했어요', '이 기기에서 2D 캔버스를 열 수 없어 게임 화면을 만들지 못했어요. 짭블록스 앱을 최신 버전으로 업데이트해 주세요.');
  return;
}
const darkCanvas = document.createElement('canvas');
const darkCtx = darkCanvas.getContext('2d');
const DK_SCALE = 0.5;   // 어둠 층은 부드러운 그라디언트뿐이라 반해상도로 그려 합성한다 (성능)

const view = { W: 390, H: 844, dpr: 1, PX: 26, SY: 0.72 };
const cam = { x: 0, z: 0, sx: 0, sy: 0, yaw: 0, yawT: 0 }; /* yaw: 화면 돌리기(카메라 회전) */
const lights = { lanternX: 0, lanternY: 0, playerX: 0, playerY: 0 };
const eyeGlows = [];

/* 화면 돌리기: 월드 좌표를 카메라 yaw만큼 돌려서 투영한다 */
const projX = (wx, wz) => { const dx = wx - cam.x, dz = (wz || 0) - cam.z, c = Math.cos(cam.yaw), sn = Math.sin(cam.yaw);
  return view.W * 0.5 + cam.sx + (dx * c - dz * sn) * view.PX; };
const projY = (wx, wz) => { const dx = wx - cam.x, dz = (wz || 0) - cam.z, c = Math.cos(cam.yaw), sn = Math.sin(cam.yaw);
  return view.H * 0.5 + cam.sy + (dx * sn + dz * c) * view.PX * view.SY; };
const depthOf = (wx, wz) => (wx - cam.x) * Math.sin(cam.yaw) + (wz - cam.z) * Math.cos(cam.yaw);

/* ---------- cached sprites (glow / shadow / mist) ---------- */
function makeGlow(r, g, b) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',1)');
  gr.addColorStop(0.26, 'rgba(' + r + ',' + g + ',' + b + ',0.55)');
  gr.addColorStop(0.60, 'rgba(' + r + ',' + g + ',' + b + ',0.16)');
  gr.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  return c;
}
function makeShadowSprite() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,0.82)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.46)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  return c;
}
function makeMistSprite() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d');
  x.save(); x.translate(128, 64); x.scale(1, 0.5);
  const gr = x.createRadialGradient(0, 0, 4, 0, 0, 124);
  gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.26)'); gr.addColorStop(0.8, 'rgba(255,255,255,0.06)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.beginPath(); x.arc(0, 0, 124, 0, TAU); x.fill(); x.restore();
  return c;
}
const shadowSpr = makeShadowSprite();
const mistSpr = makeMistSprite();
const glowWarm = makeGlow(255, 150, 60);
const glowBright = makeGlow(255, 214, 140);
const glowEmber = makeGlow(255, 160, 70);
const glowRed = makeGlow(255, 60, 74);
const glowCyan = makeGlow(80, 210, 255);
const glowBlue = makeGlow(170, 205, 255);
const glowBlueDark = makeGlow(34, 48, 86);
const glowFirefly = makeGlow(200, 255, 130);

/* ---------- canvas helpers ---------- */
function rrPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, Math.abs(w) * 0.5, Math.abs(h) * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}
function drawGlowEll(ctx, spr, x, y, rx, ry, alpha) {
  if (alpha <= 0.004) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.drawImage(spr, x - rx, y - ry, rx * 2, ry * 2);
  ctx.restore();
}
function drawSparkle(ctx, x, y, r, a, color) {
  if (a <= 0.02 || r <= 0.2) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp(a, 0, 1);
  ctx.fillStyle = color || '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

/* ============================================================
   PALETTE (time-of-day keyframes)
   ============================================================ */
const KP = [
  { t: 0.00, nf: 0.00, a: 0.00, mk: 0.00, dk: 0.00, fire: 1.00, fog: 0.30, dark: [14, 20, 40], mult: [255, 245, 225], dusk: [255, 170, 110] },
  { t: 0.40, nf: 0.00, a: 0.00, mk: 0.00, dk: 0.00, fire: 1.00, fog: 0.30, dark: [14, 20, 40], mult: [255, 245, 225], dusk: [255, 170, 110] },
  { t: 0.52, nf: 0.32, a: 0.10, mk: 0.13, dk: 0.05, fire: 1.15, fog: 0.36, dark: [30, 26, 58], mult: [255, 196, 160], dusk: [255, 136, 78] },
  /* 밤이 깊어질수록 점점 어두워진다 (a·mk 단계 상승) */
  { t: 0.60, nf: 1.00, a: 0.19, mk: 0.14, dk: 0.00, fire: 1.40, fog: 0.41, dark: [28, 40, 76], mult: [202, 216, 246], dusk: [80, 90, 170] },
  { t: 0.71, nf: 1.00, a: 0.27, mk: 0.18, dk: 0.00, fire: 1.55, fog: 0.45, dark: [25, 36, 71], mult: [192, 207, 242], dusk: [70, 82, 162] },
  { t: 0.82, nf: 1.00, a: 0.35, mk: 0.22, dk: 0.00, fire: 1.70, fog: 0.49, dark: [21, 30, 63], mult: [180, 196, 236], dusk: [60, 72, 152] },
  { t: 0.92, nf: 1.00, a: 0.41, mk: 0.25, dk: 0.00, fire: 1.85, fog: 0.53, dark: [17, 24, 54], mult: [168, 186, 230], dusk: [52, 64, 142] },
  { t: 0.97, nf: 0.35, a: 0.13, mk: 0.15, dk: 0.05, fire: 1.15, fog: 0.36, dark: [32, 28, 60], mult: [255, 204, 180], dusk: [255, 152, 122] },
  { t: 1.00, nf: 0.00, a: 0.00, mk: 0.00, dk: 0.00, fire: 1.00, fog: 0.30, dark: [14, 20, 40], mult: [255, 245, 225], dusk: [255, 170, 110] }
];
const pal = { nf: 0, a: 0, mk: 0, dk: 0, fire: 1, fog: 0.3, dark: [14, 20, 40], mult: [255, 255, 255], dusk: [255, 255, 255] };
function samplePalette(tod) {
  tod = ((tod % 1) + 1) % 1;
  let i = 0;
  while (i < KP.length - 2 && tod >= KP[i + 1].t) i++;
  const A = KP[i], B = KP[i + 1];
  const f = clamp((tod - A.t) / ((B.t - A.t) || 1), 0, 1);
  pal.nf = lerp(A.nf, B.nf, f);
  pal.a = lerp(A.a, B.a, f);
  pal.mk = lerp(A.mk, B.mk, f);
  pal.dk = lerp(A.dk, B.dk, f);
  pal.fire = lerp(A.fire, B.fire, f);
  pal.fog = lerp(A.fog, B.fog, f);
  for (let k = 0; k < 3; k++) {
    pal.dark[k] = lerp(A.dark[k], B.dark[k], f);
    pal.mult[k] = lerp(A.mult[k], B.mult[k], f);
    pal.dusk[k] = lerp(A.dusk[k], B.dusk[k], f);
  }
}

/* ============================================================
   GROUND TEXTURE (pre-rendered, world space)
   ============================================================ */
function makeGround() {
  const S = GROUND_R * 2 * GPX;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d');
  const cx = S / 2, U2 = GPX;
  g.fillStyle = '#2a3d24'; g.fillRect(0, 0, S, S);
  const moss = ['#22351c', '#2c4223', '#354e2a', '#3a5630', '#1e3019', '#415c36', '#273b20', '#2f4727'];
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = moss[(Math.random() * moss.length) | 0];
    g.globalAlpha = rand(0.12, 0.42);
    const x = Math.random() * S, y = Math.random() * S, r = rand(5, 32);
    g.beginPath(); g.ellipse(x, y, r, r * rand(0.45, 1), rand(0, TAU), 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
  // dirt clearing around the campfire
  const DR = 7.8 * U2;
  const dirt = g.createRadialGradient(cx, cx, 12, cx, cx, DR);
  dirt.addColorStop(0, 'rgba(86,64,43,0.97)');
  dirt.addColorStop(0.5, 'rgba(69,52,34,0.86)');
  dirt.addColorStop(0.8, 'rgba(50,47,29,0.42)');
  dirt.addColorStop(1, 'rgba(42,42,26,0)');
  g.fillStyle = dirt; g.beginPath(); g.arc(cx, cx, DR, 0, TAU); g.fill();
  for (let i = 0; i < 1500; i++) {
    const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * DR * 0.98;
    g.fillStyle = ['#5c4630', '#3c2e1e', '#6d563c', '#2f2518', '#4a3a26', '#77603f'][(Math.random() * 6) | 0];
    g.globalAlpha = rand(0.25, 0.6);
    g.beginPath(); g.arc(cx + Math.cos(a) * r, cx + Math.sin(a) * r, rand(1, 4.6), 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
  // grass flecks outside the clearing
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * S, y = Math.random() * S;
    if (Math.hypot(x - cx, y - cx) < DR * 0.95) continue;
    g.fillStyle = ['#3b5a2f', '#2f4a27', '#48682f', '#25401f', '#365228'][(Math.random() * 5) | 0];
    g.globalAlpha = rand(0.18, 0.5);
    g.fillRect(x, y, rand(1.5, 3.2), rand(4, 11));
  }
  // grass tufts
  for (let i = 0; i < 460; i++) {
    const a = rand(0, TAU), r = rand(8.4, 45);
    const x = cx + Math.cos(a) * r * U2, y = cx + Math.sin(a) * r * U2;
    g.globalAlpha = rand(0.32, 0.66);
    for (let k = -1; k <= 1; k++) {
      g.strokeStyle = ['#3f6a35', '#2f5529', '#4b7a3b'][(Math.random() * 3) | 0];
      g.lineWidth = rand(1.2, 2.2);
      g.beginPath(); g.moveTo(x + k * 3, y); g.quadraticCurveTo(x + k * 4, y - 6, x + k * 6 + rand(-2, 2), y - rand(8, 15)); g.stroke();
    }
  }
  // fallen leaves
  for (let i = 0; i < 340; i++) {
    const a = rand(0, TAU), r = rand(5.6, 44);
    const x = cx + Math.cos(a) * r * U2, y = cx + Math.sin(a) * r * U2;
    g.globalAlpha = rand(0.35, 0.72);
    g.fillStyle = ['#7a4a22', '#8a5a2a', '#5d3a1c', '#a26a30'][(Math.random() * 4) | 0];
    g.beginPath(); g.ellipse(x, y, rand(2, 4.2), rand(1, 2.4), rand(0, TAU), 0, TAU); g.fill();
  }
  // tiny flowers
  for (let i = 0; i < 70; i++) {
    const a = rand(0, TAU), r = rand(8.2, 43);
    const x = cx + Math.cos(a) * r * U2, y = cx + Math.sin(a) * r * U2;
    g.globalAlpha = 0.55;
    g.fillStyle = ['#cfd8e6', '#e8d68a', '#b9c4ee'][(Math.random() * 3) | 0];
    g.beginPath(); g.arc(x, y, rand(1.4, 2.6), 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
  // soft edge fade
  g.globalCompositeOperation = 'destination-in';
  const fade = g.createRadialGradient(cx, cx, 60 * U2, cx, cx, GROUND_R * U2);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(0.72, 'rgba(0,0,0,0.94)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fade; g.fillRect(0, 0, S, S);
  return c;
}
const groundCanvas = makeGround();

/* ============================================================
   DECOR ROCKS + BACKGROUND FOREST
   ============================================================ */
const rocks = [];
for (let i = 0; i < 150; i++) {
  const a = rand(0, TAU), r = rand(5.9, 84);
  rocks.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, s: rand(0.55, 1.25), tone: i % 3, seed: rand(0, TAU) });
}
const bgTrees = [];
(function buildBgForest() {
  for (let i = 0; i < 240; i++) {
    const a = (i / 240) * TAU + rand(-0.13, 0.13);
    const r = (i % 2 ? rand(70, 82) : rand(83, 96));
    bgTrees.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, s: rand(1.25, 2.4), tone: i % 3 });
  }
})();
/* 캠프 소품 (장식용 — 충돌 없음): 장작 더미 · 통나무 의자 */
const campProps = [
  { x: -1.75, z: -0.55, kind: 'wood', s: 1.0 },
  { x: 0.55, z: 2.0, kind: 'bench', s: 1.0 }
];

/* ============================================================
   WORLD ENTITIES
   ============================================================ */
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
  const big = Math.random() < 0.3;
  const s = big ? rand(1.3, 1.6) : rand(0.8, 1.05);
  const p = findSpot(6.6, 82);
  trees.push({
    x: p.x, z: p.z, s, big, hits: 0, r: 0.6 * s, hp: 2, alive: true, shake: 0, falling: 0, dropped: false,
    fallDir: null, phase: rand(0, TAU), oak: Math.random() < 0.24, tone: (Math.random() * 3) | 0
  });
}

function spawnBush() {
  const p = findSpot(5.5, 74);
  const pts = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + rand(-0.3, 0.3), rr = rand(0.30, 0.58);
    pts.push([Math.cos(a) * rr, -(0.46 + rand(0, 0.40))]);
  }
  bushes.push({ x: p.x, z: p.z, s: rand(0.9, 1.2), hasBerries: true, phase: rand(0, TAU), berryPts: pts });
}

function spawnScrap() {
  const p = findSpot(12.5, 85);
  scraps.push({ x: p.x, z: p.z, rot: rand(0, TAU), alive: true, phase: rand(0, TAU) });
}

function clearWorldObjects() { trees.length = 0; bushes.length = 0; scraps.length = 0; }

function initWorld() {
  clearWorldObjects(); initWild();
  for (let i = 0; i < MAX_TREES; i++) spawnTree();
  for (let i = 0; i < 36; i++) spawnBush();
  for (let i = 0; i < 22; i++) spawnScrap();
}

/* WILD — 상자깡·철·토끼·늑대·아이·신도 */
const chests=[],irons=[],rabbits=[],wolves=[],cultists=[],shelters=[];
function initShelters(){shelters.length=0;
 for(let i=0;i<12;i++){let x=0,z=0,ok=false;
  for(let t=0;t<60&&!ok;t++){const a=(i/12)*TAU+rand(-0.35,0.35),r=rand(19,79);x=Math.cos(a)*r;z=Math.sin(a)*r;
   ok=shelters.every(o=>Math.hypot(o.x-x,o.z-z)>15);}
  shelters.push({x:x,z:z,kind:i%2?'tent':'cabin',phase:rand(0,TAU),s:rand(0.95,1.2)});}}
const child={state:'none',x:0,z:0,phase:0,cageHp:3};
function farSpot(a,b){const t=rand(0,TAU),r=rand(a,b);return{x:Math.cos(t)*r,z:Math.sin(t)*r};}
function spawnChestAt(x,z,sh){chests.push({x:x,z:z,opened:false,phase:rand(0,TAU),tier:Math.random()<0.32?2:1,shelter:sh||null});}
function spawnChest(){ /* 상자깡은 오두막·텐트 안에 숨긴다 */
 const free=shelters.filter(sh=>!chests.some(c=>!c.opened&&c.shelter===sh));
 if(free.length){const sh=free[(Math.random()*free.length)|0];spawnChestAt(sh.x,sh.z+1.05*sh.s,sh);return;}
 const p=farSpot(18,84);spawnChestAt(p.x,p.z,null);}
function spawnIron(){const p=farSpot(11,84);irons.push({x:p.x,z:p.z,hp:3,phase:rand(0,TAU),s:rand(0.9,1.35)});}
function spawnRabbit(){const p=farSpot(7,72);rabbits.push({x:p.x,z:p.z,hop:rand(0,TAU),dir:rand(0,TAU),timer:rand(0.4,1.6),hp:12,maxHp:12,hurt:0});}
function spawnWolf(x,z,opts){opts=opts||{};const p=x===undefined?farSpot(24,84):{x:x,z:z};
 const kind=opts.kind||'wolf';const hp=kind==='bear'?48:kind==='alpha'?36:18+Math.floor(G.night/6)*2;
 wolves.push({x:p.x,z:p.z,hp:hp,maxHp:hp,kind:kind,guard:!!opts.guard,homeX:p.x,homeZ:p.z,dir:rand(0,TAU),timer:rand(0,2),atkCd:0,walk:rand(0,TAU),hurt:0});}
function spawnAlpha(){spawnWolf(undefined,undefined,{kind:'alpha'});showToast('🐺👑 알파늑대가 나타났다!','warn big',2600);}
function spawnBear(){spawnWolf(undefined,undefined,{kind:'bear'});showToast('🐻 곰이 나타났다! 조심해!','warn big',2600);}
function spawnCultist(){const a=rand(0,TAU),r=rand(62,86);cultists.push({x:Math.cos(a)*r,z:Math.sin(a)*r,hp:18,maxHp:18,atkCd:0,walk:rand(0,TAU),hurt:0,phase:rand(0,TAU)});}
function placeChild(){const p=farSpot(38+Math.min(14,G.rescued*3),82);child.state='cage';child.x=p.x;child.z=p.z;child.cageHp=3;
 for(let i=0;i<7;i++){const a=i/7*TAU;spawnWolf(p.x+Math.cos(a)*2.6,p.z+Math.sin(a)*2.6,{guard:true});}
 showToast('🧒 아이를 늑대 7마리가 지키고 있다! 전부 물리쳐야 구할 수 있어','gold big',3400);}
function childGuardsLeft(){return wolves.filter(w=>w.guard).length;}
function initWild(){chests.length=0;irons.length=0;rabbits.length=0;wolves.length=0;cultists.length=0;initShelters();
 for(let i=0;i<12;i++)spawnChest();for(let i=0;i<18;i++)spawnIron();for(let i=0;i<14;i++)spawnRabbit();for(let i=0;i<5;i++)spawnWolf();child.state='none';}
/* 아이템: 좋은(도끼/자루15/손전등) · 강력한(도끼/자루30/손전등/창/총=1번) · 창 · 권총(4번) · 소총(3번) · 붕대 */
const SHOP_DAYS=[1,15,26,30,40,68,70,89,98];
const SHOP_POS={x:5.6,z:-3.4};
const ITEMS={
 spear:{ico:'🔱',name:'창'}, goodAxe:{ico:'🪓',name:'좋은 도끼'}, goodBag:{ico:'🎒',name:'좋은 자루(15개)'},
 flashlight:{ico:'🔦',name:'손전등'}, pistol:{ico:'🔫',name:'권총'}, strongAxe:{ico:'🪓',name:'강력한 도끼'},
 strongBag:{ico:'🎒',name:'강력한 자루(30개)'}, strongFlash:{ico:'🔦',name:'강력한 손전등'}, rifle:{ico:'🎯',name:'소총'},
 strongSpear:{ico:'🔱',name:'강력한 창'}, strongGun:{ico:'💥',name:'강력한 총'}, bandage:{ico:'🩹',name:'붕대'}
};
const SHOP_SEQ=['spear','goodAxe','goodBag','flashlight','pistol','strongAxe','strongBag','strongFlash','rifle','strongSpear','strongGun'];
const WEAPONS={axe:{ico:'🪓',name:'도끼'},spear:{ico:'🔱',name:'창'},strongSpear:{ico:'🔱',name:'강력한 창'},
 pistol:{ico:'🔫',name:'권총'},rifle:{ico:'🎯',name:'소총'},strongGun:{ico:'💥',name:'강력한 총'}};
function bagCap(){return G.bagLv>=2?30:G.bagLv>=1?15:10;}
function carried(){return G.wood+G.berry+G.scrap+G.iron+G.meat+G.pelt+G.foot+G.bandage;}
/* 자루 ↔ 모닥불 보관: 자루 안 물건을 모닥불에 놔두고, 필요하면 다시 담는다 */
const BAG_TYPES=[['wood','🪵','나무'],['berry','🍓','열매'],['scrap','⚙️','고철'],['iron','⛏️','철'],['meat','🍖','고기'],['pelt','🐺','늑대가죽'],['foot','🐾','토끼발'],['bandage','🩹','붕대']];
function storedOf(t){return t==='iron'?G.storedIron:(G.stored[t]||0);}
function totalOf(t){return G[t]+storedOf(t);}
function storedTotal(){return BAG_TYPES.reduce((sum,b)=>sum+storedOf(b[0]),0);}
function nearFireNow(){return Math.hypot(player.x,player.z)<3.8;}
function spendRes(t,n){ /* 자루 먼저, 모자라면 모닥불 보관분에서 (합계 충분할 때만 호출) */
  const fromBag=Math.min(G[t],n); G[t]-=fromBag; n-=fromBag;
  if(n>0){ if(t==='iron')G.storedIron-=n; else G.stored[t]-=n; }
}
function canUseRes(t){return G[t]>=1||(nearFireNow()&&storedOf(t)>=1);}
function shopHere(){return SHOP_DAYS.indexOf(G.night)>=0;}
function nextShopItem(){for(const id of SHOP_SEQ)if(!G.owned[id])return id;return 'bandage';}
function shopChoices(){const c=SHOP_SEQ.filter(id=>!G.owned[id]).slice(0,3);if(c.length<3)c.push('bandage');return c;}
const ITEM_DESC={spear:'토끼 2번 · 늑대 3번',goodAxe:'작은 나무 10번',goodBag:'물건 15개까지',flashlight:'밤이 더 밝아져 · 빛 비추면 그림자 정지',pistol:'멀리서 쏘기 · 동물 4번',strongAxe:'큰 나무 5번 · 작은 나무 1번',strongBag:'물건 30개까지',strongFlash:'밤이 훨씬 밝아져 · 넓게 비춰 정지',rifle:'멀리서 쏘기 · 동물 3번',strongSpear:'무엇이든 1번!',strongGun:'멀리서 · 무엇이든 1번!',bandage:'체력 +50 · 죽으면 스스로 살리기'};
function ownedWeapons(){return ['axe'].concat(['spear','strongSpear','pistol','rifle','strongGun'].filter(id=>G.owned[id]));}
function weaponName(id){return id==='axe'?(G.axeLv>=3?'강력한 도끼':G.axeLv===2?'좋은 도끼':'도끼'):WEAPONS[id].name;}
function equipWeapon(id){
 if(id!=='axe'&&!G.owned[id]){showToast('🔒 '+WEAPONS[id].name+'은 아직 없어 — 모피상점·상자에서 얻어줘','warn',1700);return;}
 G.weapon=id;sfx.click();showToast(WEAPONS[id].ico+' '+weaponName(id)+' 들었다!','gold',1300);updateWeaponBar(true);
}
function grantItem(id,src,quiet){
 if(id==='bandage'){G.bandage+=2;if(!quiet)showToast('🩹 붕대 2개 획득!','gold big',2200);return '붕대 2개';}
 if(G.owned[id]){G.bandage++;if(!quiet)showToast('🩹 이미 있는 아이템이라 붕대로 바꿨다','gold',1800);return '붕대 1개 (이미 있는 아이템)';}
 G.owned[id]=true;
 if(id==='goodAxe')G.axeLv=Math.max(G.axeLv,2);
 else if(id==='strongAxe')G.axeLv=3;
 else if(id==='goodBag')G.bagLv=Math.max(G.bagLv,1);
 else if(id==='strongBag')G.bagLv=2;
 else if(id==='flashlight')G.lampLv=Math.max(G.lampLv,2);
 else if(id==='strongFlash')G.lampLv=3;
 else if(WEAPONS[id])G.weapon=id;
 sfx.upgrade();
 if(!quiet)showToast(ITEMS[id].ico+' '+ITEMS[id].name+' 획득!'+(src?' ('+src+')':''),'gold big',2800);
 return ITEMS[id].name;
}
function cycleWeapon(){
 const list=ownedWeapons();
 const i=list.indexOf(G.weapon);equipWeapon(list[(i+1)%list.length]);
}
const shots=[];
/* 상자깡 결과 카드 — 뭐 나왔는지 크게 알려준다 */
let chestRevealEl=null,chestRevealTimer=0;
function showChestReveal(strong,ico,name,desc){
 if(!chestRevealEl){
  chestRevealEl=document.createElement('div');chestRevealEl.id='chestReveal';
  chestRevealEl.setAttribute('role','status');
  $('app').appendChild(chestRevealEl);
 }
 chestRevealEl.innerHTML='<div class="cr-tier">'+(strong?'💎 강력한 상자깡':'✨ 좋은 상자깡')+'</div>'+
  '<div class="cr-ico">'+ico+'</div>'+
  '<div class="cr-name">'+name+'</div>'+
  (desc?'<div class="cr-desc">'+desc+'</div>':'')+
  '<div class="cr-got">획득!</div>';
 chestRevealEl.classList.remove('show');void chestRevealEl.offsetWidth;
 chestRevealEl.classList.add('show');
 clearTimeout(chestRevealTimer);
 chestRevealTimer=setTimeout(()=>{if(chestRevealEl)chestRevealEl.classList.remove('show');},3400);
}
function openChest(c){if(c.opened)return;c.opened=true;sfx.upgrade();spawnBurst('spark',c.x,0.8,c.z,16,3.4);
 const strong=c.tier>1,roll=Math.random();
 let ico='🎁',name='',desc='';
 const pool=strong?['strongAxe','strongBag','strongFlash','strongSpear','strongGun','rifle','pistol','spear','bandage']
                  :['goodAxe','goodBag','flashlight'];
 const unowned=pool.filter(id=>id==='bandage'||!G.owned[id]);
 if(roll<0.55&&unowned.length){const id=unowned[(Math.random()*unowned.length)|0];
   ico=ITEMS[id].ico;desc=ITEM_DESC[id]||'';
   name=grantItem(id,strong?'강력한 상자':'좋은 상자',true)||ITEMS[id].name;
   if(name.indexOf('붕대')===0)ico='🩹';}
 else if(roll<0.72){const n=strong?6:3;for(let i=0;i<n;i++)spawnPickup('iron',c.x+rand(-.6,.6),c.z+rand(-.6,.6),rand(-1,1),rand(-1,1));
   ico='⛏️';name='철 '+n+'개';desc='모닥불 저장소에 넣어 선반·침대 구매';}
 else if(roll<0.84){spawnPickup('bandage',c.x,c.z,0,0);if(strong)spawnPickup('bandage',c.x+0.5,c.z,0,0);
   ico='🩹';name='붕대 '+(strong?2:1)+'개';desc='체력 +50 · 죽으면 스스로 살리기';}
 else if(roll<0.93){spawnPickup('meat',c.x,c.z,0,0);spawnPickup('berry',c.x+0.5,c.z,0,0);
   ico='🍖';name='고기와 열매';desc='먹으면 음식피 회복';}
 else{spawnPickup('foot',c.x,c.z,0,0);ico='🐰';name='행운의 토끼발';desc='모피상점에서 아이템 교환';}
 showChestReveal(strong,ico,name,desc);
 showToast((strong?'💎 강력한 상자깡! ':'✨ 좋은 상자깡! ')+ico+' '+name+' 획득!','gold big',3400);
 addFloat(c.x,c.z,ico+' '+name,'#ffe28a');
 if(pbFriend.connected)pbNetSend({type:'forest_event',text:'친구가 '+(strong?'강력한':'좋은')+' 상자에서 '+ico+' '+name+'을(를) 얻었다!'});}
function weaponDamage(kind,o){
 const w=G.weapon,max=o.maxHp||o.hp;
 if(w==='strongGun'||w==='strongSpear')return 9999;      // 강력한 = 무엇이든 1번
 if(w==='pistol')return max/4;                            // 권총 = 동물 4번
 if(w==='rifle')return max/3;                             // 소총 = 3번
 if(w==='spear')return 6;                                 // 창 = 토끼 2번, 늑대 3번
 return G.axeLv>=3?9999:G.axeLv===2?6:4;                  // 강력한 도끼도 1번
}
function hitAnimal(kind,o){const dmg=weaponDamage(kind,o);o.hp-=dmg;o.hurt=0.25;
 if(G.weapon==='pistol'||G.weapon==='rifle'||G.weapon==='strongGun'){
   shots.push({x1:player.x,z1:player.z,x2:o.x,z2:o.z,life:0.14});noiseBurst(0.16,0.5,2400,'highpass',400);tone(160,60,0.14,'square',0.22);
 } else sfx.chop();
 spawnBurst(kind==='rabbit'?'berry':'dust',o.x,0.6,o.z,6,2.6);
 const dx=o.x-player.x,dz=o.z-player.z,dd=Math.hypot(dx,dz)||1;
 const kb=(G.weapon==='pistol'||G.weapon==='rifle'||G.weapon==='strongGun')?0.25:0.7;
 o.x+=dx/dd*kb;o.z+=dz/dd*kb;if(o.hp>0)return;
 if(kind==='rabbit'){rabbits.splice(rabbits.indexOf(o),1);spawnPickup('meat',o.x,o.z,0,0);
  if(Math.random()<0.55)spawnPickup('foot',o.x+0.4,o.z,0,0);
  showToast('🐰 토끼를 잡았다! 고기'+(G.foot>=0?'':'')+' 획득 — 토끼발은 모피상점에서 교환','gold',1700);
  setTimeout(()=>{if(G.state==='playing')spawnRabbit();},4000);}
 else if(kind==='wolf'){wolves.splice(wolves.indexOf(o),1);
  const pelts=o.kind==='bear'?3:o.kind==='alpha'?2:1,meats=o.kind==='bear'?3:o.kind==='alpha'?2:1;
  for(let i=0;i<pelts;i++)spawnPickup('pelt',o.x+rand(-.5,.5),o.z+rand(-.5,.5),0,0);
  for(let i=0;i<meats;i++)spawnPickup('meat',o.x+rand(-.5,.5),o.z+rand(-.5,.5),0,0);
  const nm=o.kind==='bear'?'🐻 곰':o.kind==='alpha'?'🐺👑 알파늑대':'🐺 늑대';
  showToast(nm+'를 물리쳤다! 가죽 '+pelts+'개 획득'+(o.guard?' (지킴이 늑대 '+childGuardsLeft()+'마리 남음)':''),'gold big',2200);}
 else{cultists.splice(cultists.indexOf(o),1);spawnPickup('iron',o.x,o.z,0,0);spawnPickup('scrap',o.x+0.5,o.z,0,0);
  showToast('🕯️ 신도를 쫓아냈다! 철과 고철 획득','gold',1800);}}
function updateWild(dt){const playing=G.state==='playing';
 for(const r of rabbits){r.timer-=dt;r.hop+=dt*9;
  if(r.timer<=0){r.timer=rand(0.5,1.8);const dp=Math.hypot(player.x-r.x,player.z-r.z);
   r.dir=dp<4?Math.atan2(r.x-player.x,r.z-player.z)+rand(-0.5,0.5):rand(0,TAU);}
  const sp=Math.sin(r.hop)>0?2.6:0.4;r.x+=Math.sin(r.dir)*sp*dt;r.z+=Math.cos(r.dir)*sp*dt;
  const d=Math.hypot(r.x,r.z);if(d>WORLD_R-1){r.x*=(WORLD_R-1)/d;r.z*=(WORLD_R-1)/d;r.dir+=Math.PI;}}
 if(!playing)return;
 for(const w of wolves){if(w.hurt>0)w.hurt-=dt;if(w.atkCd>0)w.atkCd-=dt;w.walk+=dt*7;
  const dx=player.x-w.x,dz=player.z-w.z,dp=Math.hypot(dx,dz);
  const nearFire=Math.hypot(w.x,w.z)<ringRadius()+0.6&&G.fuel>0&&!w.guard;let tx,tz,sp=1.1;
  const aggro=w.kind==='bear'?13:w.kind==='alpha'?12:11;
  if(w.guard&&child.state==='cage'&&Math.hypot(player.x-child.x,player.z-child.z)>9){tx=w.homeX;tz=w.homeZ;sp=2.6;}
  else if(dp<aggro&&!nearFire&&!G.down&&!playerAtFire()){tx=player.x;tz=player.z;sp=(w.kind==='bear'?2.9:w.kind==='alpha'?3.9:3.4)+G.night*0.02;}
  else{w.timer-=dt;if(w.timer<=0){w.timer=rand(1.5,3.5);w.dir=rand(0,TAU);}tx=w.x+Math.sin(w.dir)*4;tz=w.z+Math.cos(w.dir)*4;}
  const ddx=tx-w.x,ddz=tz-w.z,dd=Math.hypot(ddx,ddz)||1;
  if(!nearFire||dp<aggro){w.x+=ddx/dd*sp*dt;w.z+=ddz/dd*sp*dt;w.dir=Math.atan2(ddx,ddz);}
  if(G.fuel>0&&!w.guard)keepOutOfRing(w,0.6); /* 불 켜진 링 안은 안전지대: 늑대는 못 들어온다 */
  if(dp<1.35&&w.atkCd<=0&&!G.down&&!playerAtFire()&&!G.inRing){w.atkCd=w.kind==='bear'?1.9:1.4;
   damagePlayer(w.kind==='bear'?20:w.kind==='alpha'?16:9,w,dp);
   showToast((w.kind==='bear'?'🐻 곰이':w.kind==='alpha'?'🐺👑 알파늑대가':'🐺 늑대가')+' 공격했다!','warn',1200);}}
 for(let i=cultists.length-1;i>=0;i--){const c=cultists[i];if(c.hurt>0)c.hurt-=dt;if(c.atkCd>0)c.atkCd-=dt;c.walk+=dt*6;
  const dp=Math.hypot(player.x-c.x,player.z-c.z),df=Math.hypot(c.x,c.z);let tx=0,tz=0,sp=2.2;
  if(dp<5&&!playerAtFire()){tx=player.x;tz=player.z;sp=2.9;}
  const dx=tx-c.x,dz=tz-c.z,dd=Math.hypot(dx,dz)||1;
  if(df>2.2||dp<5){c.x+=dx/dd*sp*dt;c.z+=dz/dd*sp*dt;}
  if(G.fuel>0)keepOutOfRing(c,0.5); /* 불 켜진 링 안은 안전지대: 신도는 못 들어온다 */
  if(df<=2.4&&G.fuel>0){G.fuel=Math.max(0,G.fuel-2.2*dt);if(Math.random()<dt*0.7)showToast('🕯️ 신도가 불을 끄려 한다! 막아줘!','warn',1300);}
  if(dp<1.3&&c.atkCd<=0&&!playerAtFire()&&!G.inRing){c.atkCd=1.6;damagePlayer(12,c,dp);}}
 if(child.state==='follow'){const dx=player.x-child.x,dz=player.z-child.z,d=Math.hypot(dx,dz);
  if(d>1.6){child.x+=dx/d*4.6*dt;child.z+=dz/d*4.6*dt;}child.phase+=dt*9;
  if(Math.hypot(child.x,child.z)<ringRadius()){child.state='camp';G.rescued++;G.hp=Math.min(MAX_HP,G.hp+25);
   for(let i=0;i<3;i++)spawnPickup('iron',rand(-2,2),rand(-2,2),0,0);
   showToast('🧒 아이를 구했다! ('+G.rescued+'명) 철 3개 선물','gold big',3200);sfx.victory();
   if(pbFriend.connected)pbNetSend({type:'forest_event',text:'친구가 아이를 구했다!'});
   setTimeout(()=>{if(G.state==='playing'&&child.state==='camp')placeChild();},25000);}}
 else if(child.state==='camp'){child.phase+=dt*2;const a=T*0.25+G.rescued;child.x=Math.cos(a)*2.6;child.z=Math.sin(a)*2.6;}}

/* ---------- pickups ---------- */
const pickups = [];
const floats = [];
let dragItem = null; /* 손으로 들고 다니는 물건 (드래그): [물건 가져가기]로 들고 [드래그 해제]로 내려놓는다 */
let floatSeq = 0;
function spawnPickup(type, x, z, vx, vz) {
  pickups.push({ type, x, z, vx: vx || 0, vz: vz || 0, age: 0, phase: rand(0, TAU), spin: rand(1.6, 3.2) });
}
function addFloat(wx, wz, text, color) {
  floatSeq++;
  floats.push({ x: wx, z: wz, h: 1.15, text, color: color || '#ffe2a0', life: 0, max: 1.05, ox: ((floatSeq % 3) - 1) * 17 });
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
    /* 자동 담기 없음: [획득] 버튼을 눌러야만 자루에 들어간다 */
  }
}
function addOneToBag(type, wx, wz) {
  if (type === 'wood') { G.wood++; G.woodTotal++; popRes('rWood'); sfx.pickup('wood'); addFloat(wx, wz, '+1', '#ffd08a'); }
  else if (type === 'berry') { G.berry++; popRes('rBerry'); sfx.pickup('berry'); addFloat(wx, wz, '+1', '#ff9daa'); }
  else if (type === 'iron') { G.iron++; popRes('rIron'); sfx.pickup('scrap'); addFloat(wx, wz, '철 +1', '#ffd9a0'); }
  else if (type === 'meat') { G.meat++; popRes('rMeat'); sfx.pickup('berry'); addFloat(wx, wz, '고기 +1', '#ffb08a'); }
  else if (type === 'pelt') { G.pelt++; popRes('rPelt'); sfx.pickup('wood'); addFloat(wx, wz, '늑대가죽 +1', '#cfd8ff'); }
  else if (type === 'foot') { G.foot++; popRes('rFoot'); sfx.upgrade(); addFloat(wx, wz, '토끼발 +1', '#ffe9f4'); }
  else if (type === 'bandage') { G.bandage++; popRes('rBand'); sfx.pickup('berry'); addFloat(wx, wz, '붕대 +1', '#ffd9d9'); }
  else { G.scrap++; G.scrapTotal++; popRes('rScrap'); sfx.pickup('scrap'); addFloat(wx, wz, '+1', '#9fe6ff'); }
}
function collectPickup(p) {
  pickups.splice(pickups.indexOf(p), 1);
  addOneToBag(p.type, p.x, p.z);
}
function dragItemMeta(type) { return BAG_TYPES.find(function(b){ return b[0] === type; }) || [type, '📦', '물건']; }


/* ---------- burst particles ---------- */
const particles = [];
function spawnBurst(kind, x, h, z, n, spread) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), sp = rand(0.6, spread);
    const s0 = kind === 'dust' ? rand(0.6, 1.3) : rand(0.7, 1.25);
    particles.push({
      kind, x: x + rand(-0.15, 0.15), z: z + rand(-0.15, 0.15), h: h + rand(-0.1, 0.1),
      vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vh: rand(1.6, 3.6),
      life: 0, max: kind === 'dust' ? rand(0.5, 0.9) : rand(0.45, 0.85), s0,
      rot: rand(0, 3), vr: rand(-8, 8), grav: kind === 'dust' ? 0.15 : 1
    });
  }
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += dt;
    if (p.life >= p.max) { particles.splice(i, 1); continue; }
    p.vh -= 9.8 * p.grav * dt;
    p.x += p.vx * dt; p.z += p.vz * dt; p.h += p.vh * dt;
    if (p.h < 0.05) { p.h = 0.05; p.vh *= -0.35; p.vx *= 0.6; p.vz *= 0.6; }
    p.rot += p.vr * dt;
  }
}

/* ---------- ambient embers / fireflies / fog ---------- */
const EMBER_N = 44;
const emberData = [];
for (let i = 0; i < EMBER_N; i++) emberData.push({ x: 0, z: 0, h: -10, vx: 0, vy: 0, vz: 0, life: 0, max: 1 });
function respawnEmber(e) {
  e.x = rand(-0.3, 0.3); e.h = rand(0.5, 0.9); e.z = rand(-0.3, 0.3);
  e.vx = rand(-0.35, 0.35); e.vy = rand(0.9, 2.0); e.vz = rand(-0.35, 0.35);
  e.max = rand(1.0, 2.2); e.life = 0;
}
const fireflies = [];
for (let i = 0; i < 20; i++) {
  fireflies.push({ a: rand(0, TAU), r: rand(4.8, 14.5), sp: rand(-0.16, 0.16), ph: rand(0, TAU), x: 0, z: 0 });
}
const fogs = [];
for (let i = 0; i < 7; i++) {
  fogs.push({ x: rand(-0.3, 1.2), y: rand(0.05, 0.95), rx: rand(0.35, 0.72), ry: rand(0.07, 0.16), vx: rand(0.004, 0.014), ph: rand(0, TAU) });
}

/* ============================================================
   PLAYER
   ============================================================ */
const player = {
  x: 2.7, z: 2.9, vx: 0, vz: 0, facing: Math.atan2(-2.7, -2.9), walkT: 0, moving: false,
  chopT: -1, chopCd: 0, swingDone: true, swingTarget: null, jumpH: 0, jumpV: 0, jumpBuf: 0,
  pose: { armR: -0.28, armL: -0.14, legL: 0, legR: 0, bob: 0, lean: 0 }
};

/* ============================================================
   STALKERS (shadow deer)
   ============================================================ */
const stalkers = [];
function spawnStalker(idx, count, customAngle) {
  const isTitle = customAngle !== undefined;
  const a = isTitle ? customAngle : ((idx + 0.5) / Math.max(1, count)) * TAU + rand(-0.35, 0.35);
  const r = isTitle ? 7.4 : rand(26, 32);
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  const s = {
    x, z, state: isTitle ? 'title' : 'lurk', orbitAngle: a, phase: rand(0, TAU), spawnT: 0,
    timer: 0, attackCd: 0, walk: rand(0, TAU), retreatDir: null, vanishing: false, fade: 1, frozen: 0,
    heading: Math.atan2(x, z)
  };
  stalkers.push(s);
  return s;
}
function clearStalkers() { stalkers.length = 0; }

/* 🔦 손전등(빛 폭발 + 밤에 켜진 빛줄기 원뿔)이 이 그림자에 닿는지. G.lampLv가 높을수록 더 멀리 비춘다 */
function stalkerLitByFlashlight(s) {
  if (flashT > 0 && Math.hypot(s.x - flashX, s.z - flashZ) < flashRange + 1.2) return true;
  if (!flashOn) return false;
  if (!(curNf > 0.3 || lanternBoost > 0)) return false;
  const dx = s.x - player.x, dz = s.z - player.z, d = Math.hypot(dx, dz);
  const len = (LANTERN_RANGE[Math.max(1, G.lampLv) - 1] || 7) * (1.42 + (lanternBoost > 0 ? 0.30 : 0)) + 0.7;
  if (d > len) return false;
  const half = 0.46 + (lanternBoost > 0 ? 0.22 : 0) + 0.04 * (Math.max(1, G.lampLv) - 1);
  return Math.abs(angDiff(Math.atan2(dx, dz), player.facing)) <= half;
}
function updateStalkers(dt) {
  const rr = ringRadius();
  const playing = G.state === 'playing';
  for (let i = stalkers.length - 1; i >= 0; i--) {
    const s = stalkers[i];
    if (s.vanishing) {
      s.fade -= dt * 2.0;
      if (s.fade <= 0) { stalkers.splice(i, 1); }
      continue;
    }
    if (s.spawnT < 1) s.spawnT = Math.min(1, s.spawnT + dt * 1.4);

    const px = player.x, pz = player.z;
    let tx = s.x, tz = s.z, spd = 0;
    // 🔦 손전등 빛이 닿으면 얼어붙어 추격·공격을 못 한다 (빛을 벗어나면 다시 따라온다)
    const lit = playing && stalkerLitByFlashlight(s);
    if (lit) s.frozen = 0.28; else if (s.frozen > 0) s.frozen = Math.max(0, s.frozen - dt);
    if (s.attackCd > 0) s.attackCd -= dt;
    if (lit && s.state !== 'retreat') {
      const hd = Math.atan2(px - s.x, pz - s.z);
      s.heading += angDiff(hd, s.heading) * Math.min(1, dt * 3);
      s.walk += dt * 1.2;
      if (G.fuel > 0) keepOutOfRing(s, 1.35);
      continue;
    }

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

    const dx = tx - s.x, dz = tz - s.z, dd = Math.hypot(dx, dz);
    let moving = false;
    if (dd > 0.06 && spd > 0) {
      const step = Math.min(dd, spd * dt);
      s.x += (dx / dd) * step; s.z += (dz / dd) * step; moving = true;
      const hd = Math.atan2(dx, dz);
      s.heading += angDiff(hd, s.heading) * Math.min(1, dt * 5);
    } else if (s.state === 'lurk' || s.state === 'title') {
      const hd = Math.atan2(px - s.x, pz - s.z);
      s.heading += angDiff(hd, s.heading) * Math.min(1, dt * 2.5);
    }
    // cannot cross the firelight edge while the fire burns — 불 켜진 링 안은 안전지대
    if (G.fuel > 0) { keepOutOfRing(s, 1.35); }
    if (s.state === 'retreat') {
      const dF = Math.hypot(s.x, s.z);
      if (dF > 40) { s.timer = 0; }
    }
    s.walk += dt * (moving ? spd * 2.1 + 1.2 : 1.4);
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
  bell() { [1568,2093,1568,2093].forEach((f,i)=>tone(f,null,0.45,'sine',0.2,i*0.22)); },
  pop() { tone(300, 520, 0.08, 'sine', 0.13); },
  jump() { tone(360, 780, 0.16, 'triangle', 0.14); },
  land() { noiseBurst(0.08, 0.16, 500, 'lowpass', 160); }
};

/* ambient loops (fire crackle, crickets) */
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
/* 🔥 불 켜진 모닥불 링 안은 안전지대 — 적은 못 들어오고 어떤 공격도 통하지 않는다 (불이 꺼지면 해제) */
function keepOutOfRing(o, margin) {
  if (!(G.fuel > 0)) return;
  const minR = ringRadius() + margin, d = Math.hypot(o.x, o.z);
  if (d < minR) { const a = d > 0.001 ? Math.atan2(o.z, o.x) : rand(0, TAU); o.x = Math.cos(a) * minR; o.z = Math.sin(a) * minR; }
}
function burnRate() { return BURN_BASE * (1 - BURN_LV * (G.campLv - 1)) * (1 + G.night * 0.004); }

let curTarget = null;
const input = { mx: 0, mz: 0, actHeld: false, keys: {} };

/* 아무 때나 터치하면 도끼질/공격 — 대상이 없어도 휘두르고, 있으면 그 대상을 친다 */
function swingAny() {
  if (G.state !== 'playing' || G.down || player.chopT >= 0 || player.chopCd > 0) return;
  if (curTarget && curTarget.kind === 'shop') { openShopPanel(); return; }
  if (curTarget) { startSwing(); return; }
  player.swingTarget = null; player.chopT = 0; player.swingDone = true; player.chopCd = 0.1;
  try { sfx.chop(); } catch (e) {}
}
function doJump() {
  if (G.state !== 'playing' || G.down) return;
  if (player.jumpH <= 0.001 && player.jumpV <= 0) {
    player.jumpV = 6.4; player.jumpH = 0.001; player.jumpBuf = 0;
    try { initAudio(); sfx.jump(); } catch (e) {}
    spawnBurst('dust', player.x, 0.08, player.z, 5, 1.6);
  } else player.jumpBuf = 0.14; /* 착지 직전 입력도 받아준다 */
}
function updateJump(dt) {
  if (player.jumpBuf > 0) player.jumpBuf -= dt;
  if (player.jumpH <= 0 && player.jumpV <= 0) return;
  player.jumpV -= 17.5 * dt;
  player.jumpH += player.jumpV * dt;
  if (player.jumpH <= 0) {
    player.jumpH = 0; player.jumpV = 0;
    try { sfx.land(); } catch (e) {}
    spawnBurst('dust', player.x, 0.08, player.z, 7, 2.0);
    if (player.jumpBuf > 0) doJump();
  }
}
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
    if (G.weapon !== 'axe') { showToast('🪓 나무는 도끼로 베야 해 — 무기 바꾸기를 눌러줘','warn',1500); return; }
    // 좋은 도끼: 작은 나무 10번, 엄청 큰 나무 불가 / 강력한 도끼: 큰 나무 5번, 작은 나무 1번 / 기본: 작은 4번
    const need = t.big ? (G.axeLv>=3?5:Infinity) : (G.axeLv>=3?1:G.axeLv===2?10:4);
    t.shake = 0.3; sfx.chop();
    const dx = t.x - player.x, dz = t.z - player.z, dd = Math.hypot(dx, dz) || 1;
    spawnBurst('wood', t.x - (dx / dd) * 0.42, 1.1, t.z - (dz / dd) * 0.42, 5, 2.6);
    if (need === Infinity) { showToast('🌲 엄청 큰 나무는 강력한 도끼가 있어야 벨 수 있어!','warn',1800); return; }
    t.hits++;
    if (t.hits < need) addFloat(t.x, t.z, (need-t.hits)+'번 더', '#ffd08a');
    else fellTree(t, dx / dd, dz / dd);
  } else if (tgt.kind === 'bush') {
    harvestBush(tgt.obj);
  } else if (tgt.kind === 'scrap') { collectScrap(tgt.obj); }
  else if (tgt.kind === 'chest') { openChest(tgt.obj); }
  else if (tgt.kind === 'iron') { const o=tgt.obj; o.hp-=(G.axeLv>=3?3:G.axeLv); sfx.chop(); spawnBurst('spark',o.x,0.7,o.z,7,2.8);
    if(o.hp<=0){ irons.splice(irons.indexOf(o),1); for(let i=0;i<3;i++) spawnPickup('iron',o.x+rand(-.6,.6),o.z+rand(-.6,.6),rand(-1,1),rand(-1,1));
      showToast('⛏️ 철광석을 캤다! 철 3개','gold',1500); setTimeout(()=>{if(G.state==='playing')spawnIron();},6000); } }
  else if (tgt.kind === 'rabbit' || tgt.kind === 'wolf' || tgt.kind === 'cultist') { hitAnimal(tgt.kind, tgt.obj); }
  else if (tgt.kind === 'child') {
    if (childGuardsLeft() > 0) { showToast('🐺 지킴이 늑대 '+childGuardsLeft()+'마리를 먼저 물리쳐야 해!','warn big',2000); sfx.pop(); return; }
    child.cageHp-=1; sfx.chop(); spawnBurst('wood',child.x,0.9,child.z,8,3);
    if(child.cageHp<=0){ child.state='follow'; showToast('🧒 우리를 열었다! 아이를 모닥불까지 데려가줘','gold big',2800); sfx.upgrade(); }
    else showToast('🧒 우리를 부수는 중… '+child.cageHp+'번 더!','',1200); }
}

function fellTree(t, nx, nz) {
  t.falling = 0.001;
  t.fallDir = { x: nx, z: nz };
  sfx.treeFall();
}

function updateTrees(dt) {
  for (let i = trees.length - 1; i >= 0; i--) {
    const t = trees[i];
    if (t.shake > 0) t.shake = Math.max(0, t.shake - dt);
    if (t.falling > 0) {
      t.falling += dt;
      const k = Math.min(1, t.falling / 0.85);
      if (k >= 1 && !t.dropped) {
        t.dropped = true;
        const bx = clamp(t.x + t.fallDir.x * 1.7, -41, 41), bz = clamp(t.z + t.fallDir.z * 1.7, -41, 41);
        spawnBurst('dust', bx, 0.35, bz, 7, 3.2);
        sfx.thud();
        for (let n = 0; n < (t.big?8:3); n++) {
          const along = rand(1.0, 2.5), lat = rand(-0.7, 0.7);
          const px = clamp(t.x + t.fallDir.x * along - t.fallDir.z * lat, -41, 41);
          const pz = clamp(t.z + t.fallDir.z * along + t.fallDir.x * lat, -41, 41);
          spawnPickup('wood', px, pz, rand(-0.9, 0.9), rand(-0.9, 0.9));
        }
      }
      if (t.falling > 1.7) { t.alive = false; trees.splice(i, 1); }
    }
  }
}

function harvestBush(b) {
  if (!b.hasBerries) return;
  b.hasBerries = false;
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
  const idx = scraps.indexOf(s); if (idx >= 0) scraps.splice(idx, 1);
  spawnBurst('spark', s.x, 0.45, s.z, 6, 2.8);
  spawnPickup('scrap', s.x, s.z, 0, 0);
  sfx.berry(); tone(740, 1100, 0.08, 'square', 0.05);
}

function playerAtFire(){ return G.fuel > 0 && Math.hypot(player.x, player.z) < ringRadius(); }
function inSafeZone(){ return G.fuel > 0 && (G.inRing || Math.hypot(player.x, player.z) < ringRadius()); }
function damagePlayer(dmg, s, dP) {
  if (inSafeZone()) return; /* 🔥 불 켜진 모닥불 링 안은 안전지대: 어떤 공격도 통하지 않는다 */
  if (G.down || T < G.reviveGraceUntil) return;
  G.hp -= dmg; G.lastHit = T;
  hurtT = 1.0; camShake = 1.0;
  sfx.hurt();
  const dx = player.x - s.x, dz = player.z - s.z, dd = Math.hypot(dx, dz) || 1;
  player.x = clamp(player.x + (dx / dd) * 1.2, -WORLD_R, WORLD_R);
  player.z = clamp(player.z + (dz / dd) * 1.2, -WORLD_R, WORLD_R);
  if (G.hp <= 0) { G.hp = 0; playerDown('stalker'); }
}
function playerDown(cause) {
  if (G.down) return;
  const hasBandage = totalOf('bandage') >= 1; /* 자루 + 모닥불에 놔둔 붕대 */
  if (pbFriend.connected || hasBandage) {
    G.down = true; G.downCause = cause || 'stalker';
    G.downT = pbFriend.connected ? 90 : 60;
    if (hasBandage) showToast('🩹 쓰러졌다! [붕대로 스스로 살리기] 버튼을 눌러줘!','warn big',4200);
    else showToast('🩹 쓰러졌다! 친구가 붕대로 살려주길 기다려…','warn big',3400);
    sfx.hurt();
    if (pbFriend.connected) pbNetSend({type:'forest_event',text:'친구가 쓰러졌다! 붕대로 살려줘!'});
    updateQuickPills();
  } else gameOver(cause);
}
function selfRevive() {
  if (!G.down || totalOf('bandage') < 1) return;
  spendRes('bandage',1);
  G.down = false; G.downT = 0; G.hp = 55; G.hunger = Math.max(G.hunger, 40);
  G.reviveGraceUntil = T + 3; /* 살아나자마자 또 물리지 않게 3초 보호 */
  hurtT = 0; sfx.upgrade();
  showToast('🩹 붕대로 스스로 살아났다! 체력 55 (붕대 '+totalOf('bandage')+'개 남음)','gold big',3200);
  if (pbFriend.connected) pbNetSend({type:'forest_event',text:'친구가 붕대로 스스로 살아났다!'});
  updateQuickPills();
}

function quickPillList() {
  const list = [];
  if (G.state !== 'playing') return list;
  if (G.down && totalOf('bandage') >= 1) {
    list.push({ id:'selfRevive', ico:'🩹', label:'붕대로 살리기', cls:'warm self-revive', cost:'붕대 '+totalOf('bandage')+'개' });
    return list;
  }
  const dFire = Math.hypot(player.x, player.z);
  const nearFire = dFire < 3.8;
  const nearShop = shopHere() && Math.hypot(player.x-SHOP_POS.x, player.z-SHOP_POS.z) < 3.6;
  if (nearShop) {
    if (G.shopTradedDay !== G.night) list.push({ id:'shop', ico:'🦊', label:'모피상점', cls:'warm mini', cost:'🐾'+totalOf('foot')+' 🐺'+totalOf('pelt') });
  }
  if (pbFriend.connected && pbFriend.down) {
    const fd = Math.hypot(player.x-pbFriend.x, player.z-pbFriend.z);
    list.push({ id:'revive', ico:'🩹', label:'친구 살리기', cls:'warm', cost:'붕대 '+G.bandage, disabled:!(fd<2.8&&G.bandage>=1) });
  }
  const nearItems = pickups.filter(function(p){ return Math.hypot(player.x-p.x, player.z-p.z) < 3.6; }).length;
  /* 물건 담기 버튼은 한 개만: 들고 있으면 그 한 개, 아니면 바닥 물건 한 개씩 담는다 */
  if (dragItem) {
    const dm = dragItemMeta(dragItem.type);
    if (dragItem.type === 'berry' || dragItem.type === 'meat') {
      list.push({ id:'eatDrag', ico:'', label:'음식 먹기', cls:'warm acquire', cost: dm[2] + ' 음식 +' + (dragItem.type === 'berry' ? 20 : 45) });
    }
    list.push({ id:'bagDrag', ico:'🧺', label:'물건 담기', cls:'warm acquire', cost: dm[1] + ' ' + dm[2] + ' 1개', disabled: carried() >= bagCap() });
    if (nearFire) list.push({ id:'fireDrag', ico:'🎒', label:'모닥불에 놔두기', cls:'warm mini' });
  } else if (nearItems > 0) {
    list.push({ id:'collectBag', ico:'🧺', label:'물건 담기', cls:'warm acquire', cost: '1개씩 · 근처 ' + nearItems + '개', disabled: carried() >= bagCap() });
  }
  if (carried() >= 1) list.push({ id:'dropBag', ico:'⬇️', label:'한 개 내려놓기', cls:'warm', cost: carried()+'개' });
  list.push({ id:'dress', ico:'🎀', label:'꾸미기', cls:'lamp mini' });
  if (nearFire && carried() >= 1) list.push({ id:'depositBag', ico:'🎒', label:'자루 놔두기', cls:'warm mini', cost:''+carried() });
  if (nearFire && storedTotal() >= 1 && !dragItem && nearItems === 0) list.push({ id:'takeBag', ico:'🧺', label:'물건 담기', cls:'warm mini', cost:'모닥불 보관 1개씩 · '+storedTotal()+'개', disabled: carried() >= bagCap() });
  if (canUseRes('bandage') && G.hp < MAX_HP - 0.5 && !G.down) list.push({ id:'bandage', ico:'🩹', label:'붕대', cls:'warm mini', cost:'+50' });
  /* 장작 넣기 버튼은 없다 — 불 앞에서는 [드래그 해제]를 누르면 자루 속 나무로 불을 피운다 */
  if (canUseRes('berry') && (G.hp < MAX_HP - 0.5 || G.hunger < 95)) list.push({ id: 'berry', ico: '🍓', label: '열매', cls: 'warm mini', cost: '+20' });
  if (nearFire && G.campLv < 5 && totalOf('scrap') >= CAMP_COSTS[G.campLv - 1]) {
    const cost = CAMP_COSTS[G.campLv - 1];
    list.push({ id: 'camp', ico: '⛺', label: '캠프 강화', cls: 'warm mini', cost: '⚙️' + cost });
  }
  if (nearFire && G.lampLv < 3 && totalOf('scrap') >= LAMP_COSTS[G.lampLv - 1]) {
    const cost = LAMP_COSTS[G.lampLv - 1];
    list.push({ id: 'lampup', ico: '🔦', label: '손전등 강화', cls: 'lamp mini', cost: '⚙️' + cost });
  }
  if (canUseRes('meat') && (G.hp < MAX_HP - 0.5 || G.hunger < 95)) list.push({ id: 'meat', ico: '🍖', label: '고기', cls: 'warm mini', cost: '+45' });
  if (nearFire && !G.shelf && totalOf('wood')>=4&&G.storedIron>=2) list.push({ id: 'shelf', ico: '🗄️', label: '선반', cls: 'warm mini' });
  if (nearFire && !G.bed && totalOf('wood')>=5&&G.storedIron>=2&&totalOf('pelt')>=1) list.push({ id: 'bed', ico: '🛏️', label: '침대', cls: 'warm mini' });
  if (nearFire && !G.bench && totalOf('wood')>=6&&G.storedIron>=4) list.push({ id: 'bench', ico: '🔨', label: '작업대', cls: 'warm mini' });
  if (G.phase === 'day' && nearFire) list.push({ id: 'rest', ico: G.fastDay ? '⏸' : '⏩', label: G.fastDay ? '쉬는 중' : '넘기기', cls: 'warm mini', active: G.fastDay });
  return list;
}

function tradeShop(pay, id) {
  if (!shopHere() || G.shopTradedDay === G.night) return;
  id = id || nextShopItem();
  if (shopChoices().indexOf(id) < 0) return;
  if (pay === 'foot' && totalOf('foot') < 1) { showToast('🐾 토끼발이 없어 — 토끼를 잡으면 나와','warn',1800); return; }
  if (pay === 'pelt' && totalOf('pelt') < 1) { showToast('🐺 늑대가죽이 없어 — 늑대를 잡으면 나와','warn',1800); return; }
  spendRes(pay,1);
  G.shopTradedDay = G.night;
  closeShopPanel();
  grantItem(id, '모피상점');
  if (WEAPONS[id]) equipWeapon(id);
  const nx = SHOP_DAYS.filter(d=>d>G.night)[0];
  showToast('🦊 모피상점 거래 완료!'+(nx?' 다음 상점은 '+nx+'일차에 와':''),'gold',2600);
  updateQuickPills();
}
let shopPanelEl=null;
function closeShopPanel(){ if(shopPanelEl){ shopPanelEl.remove(); shopPanelEl=null; } }
function openShopPanel(){
  closeShopPanel(); closeDressPanel(); closeBagPanel();
  if (!shopHere()) { showToast('🦊 모피상점은 '+SHOP_DAYS.join(', ')+'일차에 와','',2400); return; }
  if (G.shopTradedDay === G.night) { showToast('🦊 오늘 거래는 끝! 다음 상점을 기다려줘','',2200); return; }
  const wrap=document.createElement('div'); wrap.className='pb-panel-wrap'; wrap.id='shopPanel';
  const cards=shopChoices().map(id=>
    '<div class="shop-card"><div class="shop-ico">'+ITEMS[id].ico+'</div><b>'+ITEMS[id].name+'</b><span>'+(ITEM_DESC[id]||'')+'</span>'+
    '<button type="button" class="shop-pay" data-pay="foot" data-id="'+id+'"'+(totalOf('foot')<1?' disabled':'')+'>🐾 토끼발 1개로 교환</button>'+
    '<button type="button" class="shop-pay alt" data-pay="pelt" data-id="'+id+'"'+(totalOf('pelt')<1?' disabled':'')+'>🐺 늑대가죽 1개로 교환</button></div>').join('');
  wrap.innerHTML='<div class="pb-panel"><div class="pb-panel-head"><b>🦊 모피상점</b><span>무기·아이템 3가지 중 하나 골라줘 · 🐾 '+totalOf('foot')+'개 · 🐺 '+totalOf('pelt')+'개 (자루+모닥불 보관)</span>'+
    '<button type="button" class="pb-panel-x" aria-label="닫기">✕</button></div><div class="shop-cards">'+cards+'</div></div>';
  $('app').appendChild(wrap); shopPanelEl=wrap;
  wrap.querySelector('.pb-panel-x').addEventListener('click',closeShopPanel);
  wrap.addEventListener('pointerdown',e=>{ if(e.target===wrap) closeShopPanel(); });
  wrap.querySelectorAll('.shop-pay').forEach(b=>b.addEventListener('click',()=>tradeShop(b.dataset.pay,b.dataset.id)));
}
let dressPanelEl=null;
function closeDressPanel(){ if(dressPanelEl){ dressPanelEl.remove(); dressPanelEl=null; } }
function applyDress(av,label){
  if(!window.PBAvatar) return;
  pbAvatar=PBAvatar.save(av);
  try{ if(window.parent) window.parent.postMessage({type:'pb_save_avatar',avatar:pbAvatar},'*'); }catch(e){}
  sfx.click(); showToast('🎀 '+label+' 꾸미기 완료!','gold big',2000); closeDressPanel();
}
function openDressPanel(){
  closeDressPanel(); closeShopPanel(); closeBagPanel();
  if(!window.PBAvatar){ showToast('꾸미기를 불러오지 못했어','warn',1600); return; }
  const c3=(PBAvatar.CHAR3D||[]);
  const wrap=document.createElement('div'); wrap.className='pb-panel-wrap'; wrap.id='dressPanel';
  wrap.innerHTML='<div class="pb-panel"><div class="pb-panel-head"><b>🎀 캐릭터 바꾸기</b><span>눌러서 바로 바꿔 입어 · 전부 무료</span>'+
    '<button type="button" class="pb-panel-x" aria-label="닫기">✕</button></div><div class="dress-grid">'+
    c3.map(c=>'<button type="button" class="dress-chip" data-c3="'+c.id+'"><span>'+(c.sex==='boy'?'👦':'👧')+'</span><b>'+c.name+'</b></button>').join('')+
    '<button type="button" class="dress-chip" data-rand="1"><span>🎲</span><b>랜덤 캐릭터</b></button></div>'+
    '<p class="dress-note">다른 캐릭터는 로비 아바타 탭에서도 고를 수 있어</p></div>';
  $('app').appendChild(wrap); dressPanelEl=wrap;
  wrap.querySelector('.pb-panel-x').addEventListener('click',closeDressPanel);
  wrap.addEventListener('pointerdown',e=>{ if(e.target===wrap) closeDressPanel(); });
  wrap.querySelectorAll('.dress-chip').forEach(b=>b.addEventListener('click',()=>{
    if(b.dataset.rand){ const r=c3[(Math.random()*c3.length)|0]; if(r) applyDress(Object.assign({}, pbAvatar||{}, {char3d:r.id}), r.name); }
    else { const c=c3.find(x=>x.id===b.dataset.c3); if(c) applyDress(Object.assign({}, pbAvatar||{}, {char3d:c.id}), c.name); }
  }));
}
let bagPanelEl=null;
function closeBagPanel(){ if(bagPanelEl){ bagPanelEl.remove(); bagPanelEl=null; } }
function renderBagPanel(){
  closeBagPanel();
  const near=nearFireNow();
  const lvName=G.bagLv>=2?'강력한 자루':G.bagLv>=1?'좋은 자루':'기본 자루';
  const inRows=BAG_TYPES.filter(b=>G[b[0]]>0).map(b=>'<div class="bag-item"><span>'+b[1]+'</span><b>'+b[2]+'</b><em>'+G[b[0]]+'개</em></div>').join('')||'<p class="bag-empty">자루가 비어 있어요</p>';
  const stRows=BAG_TYPES.filter(b=>storedOf(b[0])>0).map(b=>'<div class="bag-item"><span>'+b[1]+'</span><b>'+b[2]+'</b><em>'+storedOf(b[0])+'개</em></div>').join('')||'<p class="bag-empty">모닥불에 보관한 물건이 없어요</p>';
  const wrap=document.createElement('div'); wrap.className='pb-panel-wrap'; wrap.id='bagPanel';
  wrap.innerHTML='<div class="pb-panel"><div class="pb-panel-head"><b>🎒 자루 '+carried()+' / '+bagCap()+'</b><span>'+lvName+(G.bagLv>=2?'':' · 상점에서 좋은 자루(15)·강력한 자루(30)로 늘릴 수 있어')+'</span>'+
    '<button type="button" class="pb-panel-x" aria-label="닫기">✕</button></div>'+
    '<div class="bag-cols"><section class="bag-box"><h4>🎒 지금 자루 ('+carried()+'/'+bagCap()+')</h4><div class="bag-list">'+inRows+'</div></section>'+
    '<section class="bag-box"><h4>🔥 모닥불 보관 ('+storedTotal()+')</h4><div class="bag-list">'+stRows+'</div></section></div>'+
    '<div class="bag-acts">'+
    '<button type="button" class="shop-pay" data-bag="dropBag"'+(carried()<1?' disabled':'')+'>⬇️ 한 개 내려놓기</button>'+
    '<button type="button" class="shop-pay alt" data-bag="depositBag"'+(near&&carried()>=1?'':' disabled')+'>🎒 자루 놔두기</button>'+
    '<button type="button" class="shop-pay alt" data-bag="takeBag"'+(near&&storedTotal()>=1&&carried()<bagCap()?'':' disabled')+'>🧺 모닥불에서 1개 담기</button>'+
    '</div><p class="dress-note">'+(near?'🔥 모닥불 옆이에요 — 자루를 비우거나 보관한 물건을 담을 수 있어':'🔥 자루 놔두기·모닥불에서 담기는 모닥불 옆에서만 돼요')+'</p></div>';
  $('app').appendChild(wrap); bagPanelEl=wrap;
  wrap.querySelector('.pb-panel-x').addEventListener('click',closeBagPanel);
  wrap.addEventListener('pointerdown',e=>{ if(e.target===wrap) closeBagPanel(); });
  wrap.querySelectorAll('[data-bag]').forEach(b=>b.addEventListener('click',()=>{
    const fn=quickHandlers[b.dataset.bag]; if(!fn) return;
    fn(); updateWeaponBar(true); updateHUD(); renderBagPanel();
  }));
}
function openBagPanel(){
  if(G.state!=='playing') return;
  closeShopPanel(); closeDressPanel();
  try{ sfx.click(); }catch(e){}
  renderBagPanel();
}
/* 불 앞에서 드래그 해제: 자루 속 나무를 불에 넣는다. 불이 가득 차면 남는 나무는 태우지 않는다 */
function burnWoodAtFire(count) {
  const none = { used: 0, added: 0, wasOut: G.fuel <= 0 };
  if (count < 1 || !nearFireNow()) return none;
  const room = Math.max(0, 100 - G.fuel);
  const used = Math.min(count, Math.ceil(room / WOOD_FUEL));
  if (used < 1) return none;
  const added = Math.min(room, used * WOOD_FUEL);
  G.fuel = Math.min(100, G.fuel + used * WOOD_FUEL);
  G.ringPulse = 1;
  sfx.addWood(); tone(520, 700, 0.14, 'triangle', 0.1, 0.05);
  if (pbFriend.connected) pbNetSend({ type: 'forest_wood', v: added });
  return { used: used, added: Math.round(added), wasOut: none.wasOut };
}
/* 바닥 물건을 손으로 잡는다. 이미 들고 있으면 들고 있던 건 발밑에 내려놓고 바꿔 잡는다 */
function grabPickup(p) {
  const idx = pickups.indexOf(p);
  if (idx < 0) return false;
  pickups.splice(idx, 1);
  if (dragItem) {
    const a = player.facing;
    spawnPickup(dragItem.type, clamp(player.x + Math.sin(a) * 0.7, -WORLD_R, WORLD_R), clamp(player.z + Math.cos(a) * 0.7, -WORLD_R, WORLD_R), Math.sin(a) * 0.5, Math.cos(a) * 0.5);
  }
  dragItem = { type: p.type };
  const dm = dragItemMeta(p.type);
  sfx.pickup(p.type === 'berry' ? 'berry' : (p.type === 'wood' ? 'wood' : 'scrap'));
  if (p.type === 'berry' || p.type === 'meat') showToast(dm[2] + ' 잡았다! [음식 먹기]를 누르면 먹어져', 'gold', 2000);
  else showToast('🫳 ' + dm[1] + ' ' + dm[2] + ' 잡았다! — [드래그 해제]로 바닥에 내려놓기', 'gold', 1900);
  updateQuickPills();
  return true;
}
/* 화면에서 터치한 자리에 있는 바닥 물건 찾기 */
function pickupAtScreen(sx, sy) {
  const r = Math.max(38, view.PX * 1.0);
  let best = null, bestD = 1e9;
  for (const p of pickups) {
    const px = projX(p.x, p.z), py = projY(p.x, p.z) - 0.32 * view.PX;
    const d = Math.hypot(sx - px, (sy - py) * 1.15);
    if (d < r && d < bestD) { best = p; bestD = d; }
  }
  return best;
}
/* 물건을 터치하면 잡는다. 너무 멀면 가까이 가라고 알려주고 공격은 하지 않는다 */
function tryGrabAtScreen(sx, sy) {
  if (G.state !== 'playing' || G.down) return false;
  const p = pickupAtScreen(sx, sy);
  if (!p) return false;
  if (Math.hypot(player.x - p.x, player.z - p.z) > 4.6) {
    const dm = dragItemMeta(p.type);
    showToast(dm[2] + ' 가까이 가서 터치해줘', '', 1400);
    return true;
  }
  grabPickup(p);
  return true;
}
const quickHandlers = {
  wood() {
    showToast('🔥 불 앞에서 [드래그 해제]를 누르면 자루 속 나무로 불을 피워', '', 1800);
  },
  berry() {
    if (!canUseRes('berry')) return;
    spendRes('berry',1); G.hunger = Math.min(100, G.hunger + 20); G.hp = Math.min(MAX_HP, G.hp + 8);
    sfx.eat();
    showToast('🍓 열매를 먹었다  음식 +20', 'gold', 1100);
  },
  weapon() { cycleWeapon(); },
  collectBag() {
    const near = pickups.filter(function(p){ return Math.hypot(player.x-p.x, player.z-p.z) < 3.6; })
      .sort(function(a,b){ return Math.hypot(player.x-a.x,player.z-a.z) - Math.hypot(player.x-b.x,player.z-b.z); });
    if (!near.length) { showToast('🧺 근처에 담을 물건이 없어','',1300); return; }
    if (carried() >= bagCap()) { showToast('🎒 자루가 가득 찼다! ('+carried()+'/'+bagCap()+')','warn',1800); return; }
    const p = near[0], dm = dragItemMeta(p.type);
    collectPickup(p);
    showToast('🧺 ' + dm[1] + ' ' + dm[2] + ' 1개 담았다 (자루 '+carried()+'/'+bagCap()+(near.length>1?' · 근처 '+(near.length-1)+'개 남음':'')+')','gold',1500);
    updateQuickPills();
  },
  eatDrag() {
    if (!dragItem || (dragItem.type !== 'berry' && dragItem.type !== 'meat')) { showToast('먹을 음식을 먼저 잡아줘', '', 1400); return; }
    const t = dragItem.type, dm = dragItemMeta(t);
    dragItem = null;
    if (t === 'berry') { G.hunger = Math.min(100, G.hunger + 20); G.hp = Math.min(MAX_HP, G.hp + 8); }
    else { G.hunger = Math.min(100, G.hunger + 45); G.hp = Math.min(MAX_HP, G.hp + 15); }
    sfx.eat();
    showToast(dm[2] + ' 먹었다 음식 +' + (t === 'berry' ? 20 : 45), 'gold', 1400);
    updateQuickPills(); updateHUD();
  },
  dragTake() {
    const near = pickups.filter(function(p){ return Math.hypot(player.x-p.x, player.z-p.z) < 3.6; })
      .sort(function(a,b){ return Math.hypot(player.x-a.x,player.z-a.z) - Math.hypot(player.x-b.x,player.z-b.z); });
    if (!near.length) { showToast('🫳 근처에 가져갈 물건이 없어','',1300); return; }
    grabPickup(near[0]);
  },
  dropDrag() {
    if (!dragItem) { showToast('들고 있는 물건이 없어','',1200); return; }
    const t = dragItem.type, dm = dragItemMeta(t);
    if (t === 'wood' && nearFireNow()) {
      const burned = burnWoodAtFire(1);
      if (burned.used >= 1) {
        dragItem = null;
        showToast(burned.wasOut ? '🔥 드래그 해제 — 나무로 불을 피웠다! +' + burned.added : '🔥 드래그 해제 — 나무를 불에 넣었다 +' + burned.added, 'gold big', 2200);
        updateQuickPills(); updateHUD();
        return;
      }
      showToast('🔥 불이 이미 활활 타서 나무를 바닥에 내려놨어', '', 1600);
    }
    dragItem = null;
    const a = player.facing;
    spawnPickup(t, clamp(player.x + Math.sin(a)*0.7, -WORLD_R, WORLD_R), clamp(player.z + Math.cos(a)*0.7, -WORLD_R, WORLD_R), Math.sin(a)*0.6, Math.cos(a)*0.6);
    sfx.pickup('wood');
    showToast('✋ 드래그 해제 — ' + dm[1] + ' ' + dm[2] + ' 바닥에 내려놨어','gold',1600);
    updateQuickPills();
  },
  bagDrag() {
    if (!dragItem) return;
    if (carried() >= bagCap()) { showToast('🎒 자루가 가득 찼다! ('+carried()+'/'+bagCap()+')','warn',1800); return; }
    const t = dragItem.type, dm = dragItemMeta(t); dragItem = null;
    addOneToBag(t, player.x, player.z);
    showToast('🧺 ' + dm[1] + ' ' + dm[2] + ' 자루에 담았다 (자루 '+carried()+'/'+bagCap()+')','gold',1500);
    updateQuickPills();
  },
  fireDrag() {
    if (!dragItem) return;
    if (!nearFireNow()) { showToast('🔥 모닥불 옆으로 가서 눌러줘','warn',1500); return; }
    const t = dragItem.type, dm = dragItemMeta(t); dragItem = null;
    if (t === 'iron') G.storedIron++; else G.stored[t] = (G.stored[t] || 0) + 1;
    G.ringPulse = 1; sfx.upgrade();
    showToast('🎒 ' + dm[1] + ' ' + dm[2] + ' 모닥불에 놔뒀다 (보관 '+storedTotal()+'개)','gold',1700);
    updateQuickPills();
  },
  dropBag() {
    if (carried() < 1) { showToast('🎒 자루가 비어 있어','',1400); return; }
    const atFire = nearFireNow();
    if (atFire && G.wood >= 1) {
      const burned = burnWoodAtFire(1);
      if (burned.used >= 1) {
        G.wood -= 1;
        showToast('드래그 해제 — ' + (burned.wasOut ? '🔥 나무 1개로 불을 피웠다! +' + burned.added : '🔥 나무 1개를 불에 넣었다 +' + burned.added) + ' (자루 ' + carried() + '개 남음)', 'gold big', 2400);
        updateQuickPills(); updateHUD();
        return;
      }
    }
    const entry = BAG_TYPES.find(function(b){ return G[b[0]] >= 1; });
    const t = entry[0], ico = entry[1], name = entry[2];
    G[t] -= 1;
    const a = player.facing + rand(-0.25, 0.25);
    spawnPickup(t, clamp(player.x + Math.sin(a)*0.85, -WORLD_R, WORLD_R), clamp(player.z + Math.cos(a)*0.85, -WORLD_R, WORLD_R), Math.sin(a)*0.7, Math.cos(a)*0.7);
    sfx.pickup('wood');
    const fullNote = (atFire && t === 'wood') ? '🔥 불이 이미 활활 타서 ' : '';
    showToast('드래그 해제 — ' + fullNote + ico + ' ' + name + ' 1개 바닥에 떨어졌다 (자루 ' + carried() + '개 남음)', 'gold', 2000);
    updateQuickPills(); updateHUD();
  },
  depositBag() {
    if (!nearFireNow()) { showToast('🎒 모닥불 옆으로 가서 눌러줘','warn',1600); return; }
    if (carried() < 1) { showToast('🎒 자루가 비어 있어','',1400); return; }
    const parts=[];
    for (const [t,ico,name] of BAG_TYPES) {
      if (G[t] < 1) continue;
      parts.push(ico+name+' '+G[t]+'개');
      if (t === 'iron') G.storedIron += G.iron; else G.stored[t] += G[t];
      G[t] = 0;
    }
    G.ringPulse = 1; sfx.upgrade();
    showToast('🎒 자루를 모닥불에 놔뒀다! '+parts.join(' · ')+' — 자루가 비었다 (보관 '+storedTotal()+'개)','gold big',3400);
    if (pbFriend.connected) pbNetSend({type:'forest_event',text:'친구가 자루를 모닥불에 놔뒀다!'});
  },
  takeBag() {
    if (!nearFireNow()) { showToast('🧺 모닥불 옆으로 가서 눌러줘','warn',1600); return; }
    if (storedTotal() < 1) { showToast('🧺 모닥불에 놔둔 게 없어','',1400); return; }
    if (carried() >= bagCap()) { showToast('🎒 자루가 가득 찼다! ('+carried()+'/'+bagCap()+')','warn',1800); return; }
    const order=['bandage','foot','pelt','meat','berry','wood','scrap','iron'];
    const t = order.find(function(x){ return storedOf(x) >= 1; });
    if (!t) return;
    if (t==='iron') G.storedIron-=1; else G.stored[t]-=1;
    G[t]+=1;
    const b=BAG_TYPES.find(x=>x[0]===t);
    sfx.pickup('wood');
    showToast('🧺 모닥불에서 ' + b[1] + ' ' + b[2] + ' 1개 담았다 (자루 '+carried()+'/'+bagCap()+' · 보관 '+storedTotal()+'개 남음)','gold',1800);
    updateQuickPills(); updateHUD();
  },
  deposit() {
    if (G.iron < 1) return;
    G.storedIron += G.iron; const n = G.iron; G.iron = 0; sfx.upgrade();
    showToast('⛏️ 철 '+n+'개를 저장소에 넣었다 (저장 철 '+G.storedIron+'개) — 선반·침대를 살 수 있어','gold big',2400);
  },
  bandage() {
    if (!canUseRes('bandage') || G.down) return;
    spendRes('bandage',1); G.hp = Math.min(MAX_HP, G.hp + 50); sfx.eat();
    showToast('🩹 붕대를 감았다  체력 +50','gold',1400);
  },
  selfRevive() { selfRevive(); },
  revive() {
    if (G.bandage < 1 || !pbFriend.down) return;
    if (Math.hypot(player.x-pbFriend.x, player.z-pbFriend.z) >= 2.8) { showToast('🩹 친구 가까이 가야 살릴 수 있어','warn',1500); return; }
    G.bandage--; pbFriend.down = false; pbFriend.hp = 55; sfx.upgrade();
    pbNetSend({type:'forest_revive'});
    showToast('🩹 붕대로 친구를 살렸다!','gold big',2600);
  },
  shop() { openShopPanel(); },
  dress() { openDressPanel(); },
  shopdone() { showToast('🦊 오늘 거래는 끝! 모피상점은 '+SHOP_DAYS.join(', ')+'일차에 와','',2600); },
  camp() {
    if (G.campLv >= 5) return;
    const cost = CAMP_COSTS[G.campLv - 1];
    if (totalOf('scrap') < cost) { showToast('⚙️ 고철이 부족하다 (' + cost + '개 필요)', 'warn', 1400); sfx.pop(); return; }
    spendRes('scrap',cost); G.campLv++; G.ringPulse = 1;
    sfx.upgrade();
    showToast('⛺ 캠프 Lv.' + G.campLv + ' — 불빛이 넓어졌다', 'gold', 1700);
  },
  lampup() {
    if (G.lampLv >= 3) return;
    const cost = LAMP_COSTS[G.lampLv - 1];
    if (totalOf('scrap') < cost) { showToast('⚙️ 고철이 부족하다 (' + cost + '개 필요)', 'warn', 1400); sfx.pop(); return; }
    spendRes('scrap',cost); G.lampLv++;
    sfx.upgrade();
    showToast('🔦 손전등 Lv.' + G.lampLv + ' — 밤이 더 밝아졌다', 'gold', 1700);
  },
  meat() { if(!canUseRes('meat')) return; spendRes('meat',1); G.hunger=Math.min(100,G.hunger+45); G.hp=Math.min(MAX_HP,G.hp+15); sfx.eat(); showToast('🍖 고기를 먹었다 음식 +45','gold',1200); },
  shelf() { if(totalOf('wood')<4||G.storedIron<2){showToast('나무 4개와 저장소 철 2개가 필요해 (자루를 모닥불에 놔두면 철도 보관돼)','warn',1800);return;} spendRes('wood',4);G.storedIron-=2;G.shelf=true;sfx.upgrade();showToast('🗄️ 선반 완성! 아침마다 장작·열매가 쌓인다','gold big',2400); },
  bed() { if(totalOf('wood')<5||G.storedIron<2||totalOf('pelt')<1){showToast('나무 5, 저장소 철 2, 늑대가죽 1이 필요해','warn',1800);return;} spendRes('wood',5);G.storedIron-=2;spendRes('pelt',1);G.bed=true;sfx.upgrade();showToast('🛏️ 좋은 침대 완성! 아침 회복이 커진다','gold big',2400); },
  bench() { if(totalOf('wood')<6||G.storedIron<4){showToast('나무 6개와 저장소 철 4개가 필요해','warn',1800);return;} spendRes('wood',6);G.storedIron-=4;G.bench=true;if(!G.owned.goodAxe)grantItem('goodAxe','작업대');sfx.upgrade();showToast('🔨 작업대 완성! 도끼가 강해졌다','gold big',2400); },
  flash() { toggleFlash(); },
  rest() {
    G.fastDay = !G.fastDay;
    showToast(G.fastDay ? '⏩ 불가에서 쉬는 중… (낮이 빨리 간다)' : '⏸ 쉬기 멈춤', '', 1300);
  }
};

function doFlash() {
  if (G.lanternCd > 0) return;
  G.lanternCd = FLASH_CD; flashT = FLASH_DUR; lanternBoost = 0.5;
  sfx.lantern();
  flashRange = LANTERN_RANGE[G.lampLv - 1];
  flashX = player.x; flashZ = player.z;
  const fx = $('flashFx');
  fx.style.transition = 'none'; fx.style.opacity = '0.7';
  requestAnimationFrame(() => { fx.style.transition = 'opacity .6s ease-out'; fx.style.opacity = '0'; });
  let pushed = 0;
  for (const s of stalkers) {
    if (s.vanishing) continue;
    const dx = s.x - player.x, dz = s.z - player.z, d = Math.hypot(dx, dz);
    if (d < flashRange + 1.6) {
      s.state = 'retreat'; s.timer = 2.9;
      s.retreatDir = { x: dx / (d || 1), z: dz / (d || 1) };
      pushed++;
    }
  }
  if (pushed > 0) spawnBurst('spark', player.x, 1.3, player.z, 4, 2.2);
}

function toggleFlash() {
  if (G.state !== 'playing') return;
  flashOn = !flashOn;
  try { initAudio(); } catch (e) {}
  if (flashOn) {
    if (G.lanternCd <= 0) { doFlash(); showToast('🔦 손전등 켬 — 그림자에게 비추면 얼어붙어!', 'gold', 1500); }
    else { sfx.click(); showToast('🔦 손전등 켬 — 빛줄기로 그림자를 얼려!', 'gold', 1300); }
  } else { try { sfx.click(); } catch (e) {} showToast('🔦 손전등 끔 — 빛이 닿지 않으면 그림자가 따라와!', '', 1300); }
  updateQuickPills(); updateWeaponBar(true);
}

function onNightStart() {
  G.phase = 'night';
  G.fastDay = false;
  if (G.night >= 5 && !wolves.some(w=>w.kind==='alpha')) spawnAlpha();
  if (G.night >= 8 && !wolves.some(w=>w.kind==='bear')) spawnBear();
  const count = 1 + Math.floor(G.night / 5);
  const nw = Math.min(2 + Math.floor(G.night/2), 8);
  while (wolves.length < nw) spawnWolf();
  if (G.night >= 3) { const nc = Math.min(1 + Math.floor((G.night-3)/2), 6);
    for (let i=0;i<nc;i++) spawnCultist();
    setTimeout(()=>{ if(G.state==='playing') showToast('🕯️ 신도들이 모닥불로 다가온다!','warn big',2600); }, 1800); }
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
  G.hp = Math.min(MAX_HP, G.hp + (G.bed ? 45 : 15));
  if (G.shelf) { for(let i=0;i<2;i++) spawnPickup('wood',rand(-3,3),rand(-3,3),0,0); spawnPickup('berry',rand(-3,3),rand(-3,3),0,0); }
  while (chests.filter(c=>!c.opened).length < 8) spawnChest();
  while (irons.length < 13) spawnIron();
  while (rabbits.length < 11) spawnRabbit();
  cultists.length = 0;
  if (child.state === 'none' && G.night >= 2) placeChild();
  for (let i = 0; i < 2; i++) { const a = rand(0, TAU), r = rand(2.3, 4.6); spawnPickup('wood', Math.cos(a) * r, Math.sin(a) * r, 0, 0); }
  { const a = rand(0, TAU), r = rand(2.3, 4.4); spawnPickup('berry', Math.cos(a) * r, Math.sin(a) * r, 0, 0); }
  for (const b of bushes) if (!b.hasBerries && Math.random() < 0.85) b.hasBerries = true;
  if (bushes.length < MAX_BUSHES) spawnBush();
  let tries = 0;
  while (trees.length < MAX_TREES && tries < 3) { spawnTree(); tries++; }
  if (scraps.length < MAX_SCRAPS) spawnScrap();
  sfx.dawn();
  showToast('☀️ DAY ' + G.night + ' — 해가 떴다' + (rec ? '  ·  신기록!' : ''), 'gold big', 2500);
  if (shopHere()) setTimeout(()=>{ if(G.state==='playing') showToast('🦊 모피상점이 왔다! 모닥불 옆에서 3가지 중 골라 교환해줘','gold big',3600); }, 2600);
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
  { /* 조이스틱 방향은 화면 기준 — 카메라가 돌아간 만큼 월드 방향으로 바꾼다 */
    const c = Math.cos(cam.yaw), sn = Math.sin(cam.yaw);
    const wx = mx * c + mz * sn, wz = -mx * sn + mz * c; mx = wx; mz = wz;
  }
  const active = il > 0.12 && !G.down;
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

  // --- 음식피(허기) / 체력 재생 / 쓰러짐 ---
  if (G.down) {
    G.downT -= dt;
    if (G.downT <= 0) { G.down = false; gameOver(G.downCause || 'stalker'); return; }
  } else {
    G.hunger = Math.max(0, G.hunger - dt * 0.09); /* 낮3분·밤2분 주기에 맞춘 음식피 소모 */
    if (G.hunger <= 0) { G.hp -= dt * 1.6; if (!G._hungerWarn || T-G._hungerWarn>6){G._hungerWarn=T;showToast('🍖 배가 고파 체력이 닳고 있어! 열매나 고기를 먹어줘','warn big',2400);} }
    else if (G.hunger > 30 && G.hp < MAX_HP) G.hp = Math.min(MAX_HP, G.hp + dt * 1.1);  // 피는 시간 지나면 찬다
  }
  // --- campfire fuel / hp ---
  G.fuel = Math.max(0, G.fuel - burnRate() * dt);
  const dFire = Math.hypot(player.x, player.z);
  const inRing = G.fuel > 0.01 && dFire < ringRadius();
  G.inRing = inRing;
  if (inRing !== safePrev) {
    safePrev = inRing;
    if (inRing && G.state === 'playing') showToast('🔥 안전지대 — 불빛 안에선 늑대·신도·그림자가 못 들어와!', 'gold', 1500);
  }
  if (inRing && G.hp < MAX_HP && !G.down) G.hp = Math.min(MAX_HP, G.hp + 1.8 * dt);
  if (G.phase === 'night' && G.state === 'playing' && !G.down) {
    if (!inRing) G.hp -= (G.fuel > 0 ? 1.4 : 0.8) * dt;
  }
  if (G.hp <= 0 && !G.down) {
    G.hp = 0;
    const cause = (G.lastHit > 0 && T - G.lastHit < 2.5) ? 'stalker' : (G.fuel <= 0 && G.phase === 'night') ? 'fire' : 'cold';
    playerDown(cause); if (G.state !== 'playing') return;
  }
  if (G.fuel <= 0 && !G.darkWarned) { G.darkWarned = true; showToast('🔥 불이 꺼졌다! 자루에 나무를 담아 불 앞에서 [드래그 해제]를 눌러줘!', 'warn big', 2600); sfx.fizzle(); }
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
  const isGun = G.weapon==='pistol'||G.weapon==='rifle'||G.weapon==='strongGun';
  const animalReach = isGun ? 14 : (G.weapon==='spear'||G.weapon==='strongSpear') ? 3.4 : 1.9;
  const wildT=[['chest',chests,c=>!c.opened,0.9],['iron',irons,null,0.9],['rabbit',rabbits,null,0.7],['wolf',wolves,null,1.0],['cultist',cultists,null,0.9]];
  for(const [kind,arr,ok,r] of wildT) for(const o of arr){ if(ok&&!ok(o)) continue;
    const d=Math.hypot(player.x-o.x,player.z-o.z)-0.4;
    const reach=(kind==='rabbit'||kind==='wolf'||kind==='cultist')?animalReach:1.9;
    // 총을 들면 멀리 있는 동물부터 조준한다
    if(d<reach&&(isGun&&reach>2 ? (!target||target.kind==='tree'||target.kind==='bush'||d<bestD) : d<bestD)){bestD=d;target={kind,obj:o,r};} }
  if (shopHere() && Math.hypot(player.x-SHOP_POS.x,player.z-SHOP_POS.z)<3.6 && !target)
    target={kind:'shop',obj:SHOP_POS,r:1.2};
  if(child.state==='cage'){ const d=Math.hypot(player.x-child.x,player.z-child.z)-0.4;
    if(d<2.0&&d<bestD){bestD=d;target={kind:'child',obj:child,r:1.0};} }
  curTarget = target;

  // --- swing timeline ---
  if (player.chopT >= 0) {
    player.chopT += dt;
    if (!player.swingDone && player.chopT >= 0.29) { player.swingDone = true; performHit(); }
    if (player.chopT > 0.48) player.chopT = -1;
  }
  if (player.chopCd > 0) player.chopCd -= dt;
  updateJump(dt);
  if (input.actHeld && !G.down && player.chopT < 0 && player.chopCd <= 0) swingAny();
}

function startGame() {
  if (G.state === 'playing') return;
  // 1) 화면 전환을 가장 먼저: 오디오·월드 초기화가 어떤 이유로 실패해도 타이틀은 즉시 닫힌다
  const tsEl = $('titleScreen'), esEl = $('endScreen');
  if (tsEl) tsEl.classList.remove('show');
  if (esEl) esEl.classList.remove('show');
  $('hud').classList.remove('hide');
  // reset state
  G.state = 'playing'; G.cycleT = 0.055; G.phase = 'day'; G.night = 1; G.daysSurvived = 0;
  G.hp = MAX_HP; G.fuel = 100; G.hunger = 100; G.down = false; G.downT = 0; G.reviveGraceUntil = 0; G.wood = 0; G.berry = 0; G.scrap = 0; G.campLv = 1; G.lampLv = 1;
  G.iron=0;G.storedIron=0;G.stored={wood:0,berry:0,scrap:0,meat:0,pelt:0,foot:0,bandage:0};G.meat=0;G.pelt=0;G.foot=0;G.bandage=0;G.rescued=0;G.shelf=false;G.bed=false;G.bench=false;G.axeLv=1;
  G.bagLv=0;G.weapon='axe';G.owned={};G.shopTradedDay=0;shots.length=0;closeShopPanel();closeDressPanel();closeBagPanel();weaponBarSig='';
  G.woodTotal = 0; G.scrapTotal = 0; G.lanternCd = 0; G.fastDay = false; G.darkWarned = false; G.lastHit = -99; G.ringPulse = 0; dragItem = null;
  // 2) 오디오 — 실패해도 게임 시작을 막지 않는다
  try {
    initAudio();
    if (A.ctx && A.ctx.state === 'suspended') { const pr = A.ctx.resume(); if (pr && pr.catch) pr.catch(function () {}); }
  } catch (e) {}
  // 3) 월드 초기화 — 실패해도 화면은 이미 playing, 오류만 알린다
  try {
    clearStalkers(); clearPickupsAndParticles(); clearWorldObjects(); initWorld();
    player.x = 2.7; player.z = 2.9; player.vx = 0; player.vz = 0; player.facing = Math.atan2(-2.7, -2.9);
    player.jumpH = 0; player.jumpV = 0; player.jumpBuf = 0; cam.yaw = 0; cam.yawT = 0;
    player.chopT = -1; player.chopCd = 0; player.swingTarget = null; curTarget = null;
    ringRShown = ringRadius(); flashT = 0; lanternBoost = 0; hurtT = 0; camShake = 0; safePrev = true; flashOn = true;
    snapCamera();
  } catch (e) { errToast(e && e.message ? e.message : String(e)); }
  try { sfx.click(); } catch (e) {}
  try { showToast('☀️ DAY 1 — 모피상점이 와 있어! 토끼발·늑대가죽으로 아이템 교환 가능', 'gold big', 3200); } catch (e) {}
  if(pbFriend.connected) pbNetSend({type:'forest_start'});
}

function clearPickupsAndParticles() {
  pickups.length = 0; particles.length = 0; floats.length = 0;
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
  for (let i = 0; i < 3; i++) spawnBurst('spark', rand(-1, 1), 1.5, rand(-1, 1), 6, 4);
}

/* ============================================================
   HUD / UI
   ============================================================ */
const el = {
  nightNum: $('nightNum'), fireFill: $('fireFill'), fireVal: $('fireVal'), hpFill: $('hpFill'), hpVal: $('hpVal'), hungerFill: $('hungerFill'), hungerVal: $('hungerVal'),
  woodN: $('woodN'), berryN: $('berryN'), scrapN: $('scrapN'), ironN: $('ironN'), storedN: $('storedN'), meatN: $('meatN'), peltN: $('peltN'), footN: $('footN'), bandN: $('bandN'), kidN: $('kidN'), weaponChip: $('weaponChip'), campLvChip: $('campLvChip'), lampLvChip: $('lampLvChip'),
  phaseFill: $('phaseFill'), phaseKnob: $('phaseKnob'), toast: $('toast'), quick: $('quick'),
  joy: $('joy'), joyKnob: $('joyKnob'),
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
      b.title = it.label + (it.cost ? ' ' + it.cost : '');
      b.innerHTML = (it.cls && it.cls.indexOf('mini') >= 0)
        ? '<span class="qi">' + it.ico + '</span><i class="cdbar"></i>'
        : (it.ico ? '<span class="qi">' + it.ico + '</span>' : '') + '<span>' + it.label + '</span>' + (it.cost ? '<span class="qc">' + it.cost + '</span>' : '') + '<i class="cdbar"></i>';
      el.quick.appendChild(b);
    }
    quickFlashBar = el.quick.querySelector('.qpill[data-id="flash"] .cdbar');
  }
  if (quickFlashBar) quickFlashBar.style.width = clamp((G.lanternCd / FLASH_CD) * 100, 0, 100) + '%';
}

let lastPhaseIcon = '';
let weaponBarEl=null, weaponBarSig='';
let targetHintEl=null;
function hotbarKeys(){ return ['axe','__bag','__flash'].concat(['spear','strongSpear','pistol','rifle','strongGun'].filter(function(id){ return G.owned[id]; })); }
let wbFireAt = 0;
function robloxSlotTap(k){
  const t = nowMs(); if (t - wbFireAt < 260) return; wbFireAt = t;
  try { initAudio(); } catch (e) {}
  if (k === '__bag') { openBagPanel(); return; }
  if (k === '__flash') { toggleFlash(); return; }
  equipWeapon(k);
  updateQuickPills();
}
function updateWeaponBar(force){
  if(G.state!=='playing'){ if(weaponBarEl) weaponBarEl.style.display='none'; return; }
  const bagTxt='자루 '+carried()+'/'+bagCap();
  const hk=hotbarKeys();
  const sig=hk.join(',')+'|'+G.weapon+'|'+G.axeLv+'|'+bagTxt+'|'+storedTotal()+'|'+flashOn+'|'+(nearFireNow()?1:0);
  if(!weaponBarEl){
    weaponBarEl=document.createElement('div'); weaponBarEl.id='weaponBar';
    weaponBarEl.setAttribute('aria-label','단축바');
    $('hud').appendChild(weaponBarEl);
  }
  weaponBarEl.style.display='flex';
  if(!force&&sig===weaponBarSig) return;
  weaponBarSig=sig;
  weaponBarEl.innerHTML=hk.map(function(id,n){
    let ico='🪓',name=weaponName('axe'),on=G.weapon==='axe',lit=false;
    if(id==='__bag'){ ico='🎒'; name=bagTxt; on=false; }
    else if(id==='__flash'){ ico='🔦'; name='손전등 '+(flashOn?'ON':'OFF'); on=false; lit=flashOn; }
    else if(id!=='axe'){ ico=WEAPONS[id].ico; name=weaponName(id); on=(G.weapon===id); }
    return '<button type="button" class="wb-slot'+(on?' on':'')+(lit?' lit':'')+'" data-w="'+id+'" aria-label="'+(n+1)+' '+name+'">'+
      '<span class="wb-num">'+(n+1)+'</span><span class="wb-ico">'+ico+'</span><span class="wb-name">'+name+'</span></button>';
  }).join('');
  weaponBarEl.querySelectorAll('.wb-slot').forEach(b=>{
    const fire=e=>{ e.preventDefault(); e.stopPropagation(); robloxSlotTap(b.dataset.w); };
    b.addEventListener('pointerdown',fire);
    b.addEventListener('touchstart',fire,{passive:false});
  });
}
function updateHUD() {
  if (G.state === 'title') return;
  setTxt(el.nightNum, String(G.night));
  const f = Math.round(G.fuel), h = Math.round(G.hp);
  el.fireFill.style.width = clamp(f, 0, 100) + '%';
  el.fireFill.classList.toggle('low', f < 25);
  setTxt(el.fireVal, String(f));
  el.hpFill.style.width = clamp(h, 0, 100) + '%';
  setTxt(el.hpVal, String(h));
  if (el.hungerFill) { const hu=Math.round(G.hunger); el.hungerFill.style.width=clamp(hu,0,100)+'%'; el.hungerFill.classList.toggle('low',hu<25); setTxt(el.hungerVal,String(hu)); }
  setTxt(el.woodN, String(G.wood)); setTxt(el.berryN, String(G.berry)); setTxt(el.scrapN, String(G.scrap));
  if(el.ironN)setTxt(el.ironN,String(G.iron)); if(el.meatN)setTxt(el.meatN,String(G.meat));
  if(el.peltN)setTxt(el.peltN,String(G.pelt)); if(el.footN)setTxt(el.footN,String(G.foot)); if(el.kidN)setTxt(el.kidN,String(G.rescued));
  if(el.storedN)setTxt(el.storedN,String(G.storedIron)); if(el.bandN)setTxt(el.bandN,String(G.bandage));
  if(el.weaponChip)setTxt(el.weaponChip,'🎒'+carried()+'/'+bagCap()+(storedTotal()>0?' 🔥'+storedTotal():''));
  if(!safeChipEl){ safeChipEl=document.createElement('span'); safeChipEl.id='safeChip'; safeChipEl.className='lv-chip safe-chip'; safeChipEl.textContent='🔥 안전지대';
    var rrRow=document.querySelector('#hudTop .res-row'); (rrRow||$('hud')).appendChild(safeChipEl); }
  safeChipEl.style.display=(G.inRing&&G.fuel>0)?'':'none';
  [['rScrap',G.scrap],['rIron',G.iron],['rStored',G.storedIron],['rMeat',G.meat],['rPelt',G.pelt],['rFoot',G.foot],['rBand',G.bandage],['rKid',G.rescued]].forEach(function(r){var n=$(r[0]);if(n)n.style.display=r[1]>0?'':'none';});
  if(el.campLvChip)el.campLvChip.style.display=G.campLv>1?'':'none';
  if(el.lampLvChip)el.lampLvChip.style.display=G.lampLv>1?'':'none';
  setTxt(el.campLvChip, '🔥 Lv.' + G.campLv); setTxt(el.lampLvChip, '🔦 Lv.' + G.lampLv);
  updateWeaponBar();
  const pct = clamp(G.cycleT * 100, 0, 100);
  el.phaseKnob.style.left = pct + '%';
  el.phaseFill.style.width = pct + '%';
  const icon = G.phase === 'night' ? '🌙' : '☀️';
  if (icon !== lastPhaseIcon) { lastPhaseIcon = icon; el.phaseKnob.textContent = icon; }
  // 대상 힌트 (행동 버튼 없이 화면 터치로 공격)
  let ico = '', label = '';
  if (curTarget) {
    if (curTarget.kind === 'tree') { ico = '🪓'; label = curTarget.obj.big ? '큰 나무' : '벌목'; }
    else if (curTarget.kind === 'bush') { ico = '🍓'; label = '열매 따기'; }
    else if (curTarget.kind === 'chest') { ico = '📦'; label = '상자 열기'; }
    else if (curTarget.kind === 'iron') { ico = '⛏️'; label = '철 캐기'; }
    else if (curTarget.kind === 'rabbit') { ico = '🐰'; label = '토끼 잡기'; }
    else if (curTarget.kind === 'wolf') { ico = curTarget.obj.kind === 'bear' ? '🐻' : curTarget.obj.kind === 'alpha' ? '👑' : '🐺';
      label = curTarget.obj.kind === 'bear' ? '곰 공격' : curTarget.obj.kind === 'alpha' ? '알파 공격' : '늑대 공격'; }
    else if (curTarget.kind === 'shop') { ico = '🦊'; label = '모피상점'; }
    else if (curTarget.kind === 'cultist') { ico = '🕯️'; label = '신도 막기'; }
    else if (curTarget.kind === 'child') { ico = '🧒'; label = '아이 구하기'; }
    else { ico = '⚙️'; label = '고철 줍기'; }
  }
  if (targetHintEl) {
    const txt = label ? ico + ' ' + label + ' · 화면 터치!' : '';
    if (targetHintEl._v !== txt) { targetHintEl._v = txt; targetHintEl.textContent = txt; targetHintEl.style.display = txt ? 'block' : 'none'; }
  }
  /* 로블록스풍 오른쪽 버튼: 상황형(물건 가져가기) · 손전등 ON/OFF · 드래그 해제(자루 내용물 바닥에 떨어뜨리기)
     들고 있는 물건의 해제는 아래 드래그 해제 버튼이 맡으므로, 상황형 버튼은 가져가기만 보여준다 */
  if (ctxBtnEl) {
    const nearP = dragItem ? false : pickups.some(function(p){ return Math.hypot(player.x - p.x, player.z - p.z) < 3.6; });
    if (ctxBtnEl._show !== nearP) { ctxBtnEl._show = nearP; ctxBtnEl.style.display = nearP ? '' : 'none'; }
  }
  if (flashBtnEl) {
    const st = flashOn ? 'ON' : 'OFF';
    if (flashBtnEl._st !== st) { flashBtnEl._st = st; flashBtnEl.querySelector('.rb-state').textContent = st; }
    const lit = flashOn && G.phase === 'night';
    if (flashBtnEl._lit !== lit) { flashBtnEl._lit = lit; flashBtnEl.classList.toggle('on', lit); }
    const bar = flashBtnEl.querySelector('.cdbar'); if (bar) bar.style.width = clamp((G.lanternCd / FLASH_CD) * 100, 0, 100) + '%';
  }
  if (bagDropBtnEl) {
    /* 자루가 비어도 버튼은 그대로 보인다 (누르면 비었다고 알려준다) */
    const empty = carried() < 1 && !dragItem;
    if (bagDropBtnEl._empty !== empty) { bagDropBtnEl._empty = empty; bagDropBtnEl.classList.toggle('empty', empty); }
    const aria = (nearFireNow() && G.wood >= 1)
      ? '드래그 해제 — 나무 1개로 불 피우기 (자루 속 나무 ' + G.wood + '개)'
      : '드래그 해제 — 물건 한 개 바닥에 떨어뜨리기 (자루 ' + carried() + '개)';
    if (bagDropBtnEl._aria !== aria) { bagDropBtnEl._aria = aria; bagDropBtnEl.setAttribute('aria-label', aria); }
  }
}

/* ---------- input wiring ----------
   Android WebView는 PointerEvent가 없거나, 회전(rot90) 컨테이너 안에서 setPointerCapture가
   pointercancel로 끊기거나, 터치가 PointerEvent 대신 touch 이벤트로만 오는 경우가 있다.
   그래서 조이스틱·행동 버튼·빠른 버튼 모두 터치(touchstart/move/end/cancel) + 포인터 + 클릭을 받는다.
   손가락 하나는 pointer 이벤트와 touch 이벤트를 함께 발생시키므로, 먼저 온 소스 하나만 채택하고
   뒤따라온 쌍둥이 이벤트는 무시한다(중복 실행·중복 해제 방지). */
const nowMs = () => (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
let joyId = null, joySrc = null, joyTouchShadow = null, joyOX = 0, joyOY = 0, joyCX = 0, joyCY = 0;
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
function joyStart(src, id, cx, cy) {
  if (G.state !== 'playing') return false;
  if (joySrc !== null) return false;
  joySrc = src; joyId = id; joyTouchShadow = null;
  joyCX = cx; joyCY = cy;
  const p = stagePoint(cx, cy);
  joyOX = p.x; joyOY = p.y;
  const jw = el.joy.offsetWidth || 120;
  el.joy.style.left = (p.x - jw / 2) + 'px';
  el.joy.style.top = (p.y - jw / 2) + 'px';
  el.joy.style.bottom = 'auto';
  el.joy.classList.remove('pulse'); void el.joy.offsetWidth; el.joy.classList.add('pulse');
  el.joy.classList.add('active');
  updateJoy(p.x, p.y);
  return true;
}
function joyMove(src, id, cx, cy) {
  if (joySrc !== src || joyId !== id) return;
  const p = stagePoint(cx, cy);
  updateJoy(p.x, p.y);
}
function joyReset() {
  joySrc = null; joyId = null; joyTouchShadow = null;
  input.mx = 0; input.mz = 0;
  el.joy.classList.remove('active');
  el.joyKnob.style.transform = 'translate(-50%,-50%)';
  el.joy.style.cssText = '';
}
function joyEnd(src, id) {
  if (joySrc !== src || joyId !== id) return;
  joyReset();
}

/* ----- 조이스틱: PointerEvent ----- */
el.joyZone.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (G.state !== 'playing') return;
  e.preventDefault();
  if (joySrc !== null) return;
  /* setPointerCapture는 회전 컨테이너·구형 WebView에서 실패/pointercancel을 유발할 수 있어 쓰지 않는다.
     move/up은 window에서 받는다. */
  joyStart('pointer', e.pointerId, e.clientX, e.clientY);
});
window.addEventListener('pointermove', (e) => {
  if (joySrc !== 'pointer' || e.pointerId !== joyId) return;
  joyMove('pointer', e.pointerId, e.clientX, e.clientY);
}, { passive: false });
window.addEventListener('pointerup', (e) => {
  if (joySrc === 'pointer' && e.pointerId === joyId) joyEnd('pointer', e.pointerId);
}, true);
window.addEventListener('pointercancel', (e) => {
  if (joySrc !== 'pointer' || e.pointerId !== joyId) return;
  /* 같은 손가락의 touch 스트림이 살아 있으면 터치 소스로 갈아탄다 */
  if (joyTouchShadow !== null) { joySrc = 'touch'; joyId = joyTouchShadow; joyTouchShadow = null; return; }
  joyEnd('pointer', e.pointerId);
}, true);

/* ----- 조이스틱: TouchEvent (PointerEvent가 없거나 끊기는 WebView용) ----- */
el.joyZone.addEventListener('touchstart', (e) => {
  if (G.state !== 'playing') return;
  for (let i = 0; i < e.changedTouches.length; i++) {
    const t = e.changedTouches[i];
    if (joySrc === null) {
      if (e.cancelable) e.preventDefault();
      joyStart('touch', t.identifier, t.clientX, t.clientY);
      break;
    }
    if (joySrc === 'pointer' && joyTouchShadow === null && Math.abs(t.clientX - joyCX) < 40 && Math.abs(t.clientY - joyCY) < 40) {
      /* 방금 pointerdown을 낸 바로 그 손가락의 쌍둥이 touchstart — 나중에 pointer가 끊기면 이걸로 이어 간다 */
      joyTouchShadow = t.identifier;
      break;
    }
  }
}, { passive: false });
window.addEventListener('touchmove', (e) => {
  if (joySrc !== 'touch' && joyTouchShadow === null) return;
  for (let i = 0; i < e.changedTouches.length; i++) {
    const t = e.changedTouches[i];
    if (joySrc === 'touch' && t.identifier === joyId) {
      if (e.cancelable) e.preventDefault();
      joyMove('touch', t.identifier, t.clientX, t.clientY);
    } else if (joySrc === 'pointer' && joyTouchShadow !== null && t.identifier === joyTouchShadow) {
      if (e.cancelable) e.preventDefault();
      joyMove('pointer', joyId, t.clientX, t.clientY); /* pointermove가 멈춰도 터치로 계속 따라간다 */
    }
  }
}, { passive: false });
function onJoyTouchDone(e) {
  for (let i = 0; i < e.changedTouches.length; i++) {
    const t = e.changedTouches[i];
    if (joySrc === 'touch' && t.identifier === joyId) { joyReset(); return; }
    if (joyTouchShadow !== null && t.identifier === joyTouchShadow) {
      if (joySrc === 'pointer') joyReset();
      else joyTouchShadow = null;
      return;
    }
  }
}
window.addEventListener('touchend', onJoyTouchDone, true);
window.addEventListener('touchcancel', onJoyTouchDone, true);

/* ----- 점프 버튼 · 화면 터치 공격 · 드래그로 화면 돌리기 (행동 버튼 없음) -----
   오른쪽/위쪽 화면: 터치하면 바로 도끼질·공격, 끌면 카메라가 돈다.
   왼쪽 조이스틱 자리: 짧게 톡 치면 공격, 끌면 이동. */
let jumpBtnEl = null, bagDropBtnEl = null, flashBtnEl = null, ctxBtnEl = null;
(function buildRobloxPad() {
  const col = $('rightCol'); if (!col) return;
  const pad = document.createElement('div'); pad.id = 'rbPad';
  pad.innerHTML =
    '<button type="button" id="rbCtx" class="rb-btn rb-ctx" style="display:none" aria-label="물건 가져가기">' +
      '<span class="rb-ico">🫳</span><span class="rb-label">물건 가져가기</span></button>' +
    '<button type="button" id="rbFlash" class="rb-btn rb-flash on" aria-label="손전등 켜기/끄기">' +
      '<span class="rb-ico">🔦</span><span class="rb-label">손전등 <b class="rb-state">ON</b></span><i class="cdbar"></i></button>' +
    '<button type="button" id="jumpBtn" class="rb-btn rb-jump" aria-label="점프">' +
      '<span class="jb-ico">⬆</span><span class="jb-label">점프</span></button>' +
    '<button type="button" id="bagDropBtn" class="rb-btn rb-bagdrop" aria-label="드래그 해제 — 자루 내용물 바닥에 떨어뜨리기">' +
      '<span class="rb-ico">🎒</span><span class="rb-label">드래그 해제</span></button>';
  col.appendChild(pad);
  ctxBtnEl = pad.querySelector('#rbCtx');
  flashBtnEl = pad.querySelector('#rbFlash');
  jumpBtnEl = pad.querySelector('#jumpBtn');
  bagDropBtnEl = pad.querySelector('#bagDropBtn');
  /* 대상 힌트 알약 */
  targetHintEl = document.createElement('div');
  targetHintEl.id = 'targetHint'; targetHintEl.style.display = 'none';
  $('hud').appendChild(targetHintEl);

  /* pointerdown · touchstart · click(폴백): 먼저 온 하나만 실행, 합성 click은 700ms 안에 오면 무시 */
  function bindBtn(node, fn, hold) {
    if (!node) return;
    let last = 0, lastDown = 0;
    const fire = (e) => {
      const isClick = !!(e && e.type === 'click');
      const t = nowMs();
      if (isClick) { if (t - lastDown < 700) return; }
      else { if (t - last < 120) return; last = t; lastDown = t; }
      if (e) { if (e.cancelable) { try { e.preventDefault(); } catch (err) {} } if (e.stopPropagation) e.stopPropagation(); }
      try { initAudio(); } catch (err) {}
      fn(e);
      updateQuickPills();
    };
    node.addEventListener('pointerdown', fire);
    node.addEventListener('touchstart', fire, { passive: false });
    node.addEventListener('click', fire);
    if (hold) {
      const up = (e) => { input.actHeld = false; };
      node.addEventListener('pointerup', up);
      node.addEventListener('pointercancel', up);
      node.addEventListener('touchend', up, { passive: true });
      node.addEventListener('touchcancel', up, { passive: true });
    }
  }
  bindBtn(jumpBtnEl, () => doJump());
  bindBtn(flashBtnEl, () => toggleFlash());
  bindBtn(ctxBtnEl, () => {
    if (G.state !== 'playing') return;
    if (!dragItem) quickHandlers.dragTake();
    updateQuickPills();
  });
  /* 공격 버튼 자리: 드래그 해제 — 한 번 누르면 물건 한 개만 빠지고, 불 앞에서는 나무 한 개로 불을 피운다 */
  bindBtn(bagDropBtnEl, () => {
    if (G.state !== 'playing') return;
    if (G.down) { showToast('쓰러져 있어 자루를 비울 수 없어','warn',1400); return; }
    if (dragItem) quickHandlers.dropDrag();
    else quickHandlers.dropBag();
    updateQuickPills(); updateHUD();
  });
})();

let camDrag = null; /* {src,id,x,y,moved} */
function isUiTarget(t) {
  return !!(t && t.closest && t.closest('button, .qpill, .wb-slot, #joyZone, #weaponBar, .overlay, .pb-panel-wrap, #pbPause, #hudTop, a, input, select, textarea'));
}
function tapAttackDown(src, id, cx, cy) {
  if (G.state !== 'playing' || pbPaused) return false;
  if (camDrag) return false;
  const p = stagePoint(cx, cy);
  camDrag = { src, id, x: p.x, y: p.y, moved: 0 };
  try { initAudio(); } catch (err) {}
  if (tryGrabAtScreen(p.x, p.y)) { input.actHeld = false; return true; } /* 물건을 터치하면 잡힌다 */
  input.actHeld = true;
  swingAny(); /* 빈 곳을 터치하면 바로 도끼질/동물 공격 */
  return true;
}
function tapAttackMove(src, id, cx, cy) {
  if (!camDrag || camDrag.src !== src || camDrag.id !== id) return;
  const p = stagePoint(cx, cy);
  const dx = p.x - camDrag.x, dy = p.y - camDrag.y;
  camDrag.x = p.x; camDrag.y = p.y;
  camDrag.moved += Math.abs(dx) + Math.abs(dy);
  if (camDrag.moved > 14) input.actHeld = false; /* 끌기 시작하면 공격 반복 중단, 화면 돌리기만 */
  cam.yawT += dx * 0.0085; /* 끄는 방향대로 화면이 돈다 */
}
function tapAttackUp(src, id) {
  if (!camDrag || camDrag.src !== src || camDrag.id !== id) return;
  camDrag = null; input.actHeld = false;
}
document.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (isUiTarget(e.target)) return;
  tapAttackDown('pointer', e.pointerId, e.clientX, e.clientY);
}, true);
window.addEventListener('pointermove', (e) => { tapAttackMove('pointer', e.pointerId, e.clientX, e.clientY); }, { passive: false });
window.addEventListener('pointerup', (e) => { tapAttackUp('pointer', e.pointerId); }, true);
window.addEventListener('pointercancel', (e) => { tapAttackUp('pointer', e.pointerId); }, true);
document.addEventListener('touchstart', (e) => {
  if (isUiTarget(e.target)) return;
  for (let i = 0; i < e.changedTouches.length; i++) {
    const t = e.changedTouches[i];
    if (tapAttackDown('touch', t.identifier, t.clientX, t.clientY)) { if (e.cancelable) e.preventDefault(); break; }
  }
}, { passive: false, capture: true });
window.addEventListener('touchmove', (e) => {
  if (!camDrag || camDrag.src !== 'touch') return;
  for (let i = 0; i < e.changedTouches.length; i++) {
    const t = e.changedTouches[i];
    if (t.identifier === camDrag.id) { if (e.cancelable) e.preventDefault(); tapAttackMove('touch', t.identifier, t.clientX, t.clientY); }
  }
}, { passive: false });
function onTapTouchDone(e) {
  if (!camDrag || camDrag.src !== 'touch') return;
  for (let i = 0; i < e.changedTouches.length; i++) {
    if (e.changedTouches[i].identifier === camDrag.id) { tapAttackUp('touch', camDrag.id); return; }
  }
}
window.addEventListener('touchend', onTapTouchDone, true);
window.addEventListener('touchcancel', onTapTouchDone, true);
/* 조이스틱 자리를 짧게 톡 치면 공격 (끌면 이동) */
let joyTapAt = 0, joyTapX = 0, joyTapY = 0;
el.joyZone.addEventListener('pointerdown', (e) => { const p = stagePoint(e.clientX, e.clientY); joyTapAt = nowMs(); joyTapX = p.x; joyTapY = p.y; }, true);
el.joyZone.addEventListener('pointerup', (e) => {
  const p = stagePoint(e.clientX, e.clientY);
  if (G.state === 'playing' && nowMs() - joyTapAt < 260 && Math.hypot(p.x - joyTapX, p.y - joyTapY) < 14 && !tryGrabAtScreen(p.x, p.y)) swingAny();
}, true);
el.joyZone.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; if (!t) return;
  const p = stagePoint(t.clientX, t.clientY); joyTapAt = nowMs(); joyTapX = p.x; joyTapY = p.y; }, true);
el.joyZone.addEventListener('touchend', (e) => { const t = e.changedTouches[0]; if (!t) return;
  const p = stagePoint(t.clientX, t.clientY);
  if (G.state === 'playing' && nowMs() - joyTapAt < 260 && Math.hypot(p.x - joyTapX, p.y - joyTapY) < 14 && !tryGrabAtScreen(p.x, p.y)) swingAny();
}, true);

/* ----- 빠른 버튼(장작·열매·강화·손전등·하루 넘기기): 탭 한 번에 정확히 한 번만 ----- */
const pillFireAt = Object.create(null);
function firePill(b, e) {
  if (!b) return;
  if (e) { if (e.cancelable) { try { e.preventDefault(); } catch (err) {} } if (e.stopPropagation) e.stopPropagation(); }
  if (G.state !== 'playing') return;
  const id = b.dataset.id;
  const t = nowMs();
  if (pillFireAt[id] && t - pillFireAt[id] < 250) return; /* pointerdown·touchstart·click 중 먼저 온 하나만 */
  pillFireAt[id] = t;
  try { initAudio(); } catch (err) {}
  const fn = quickHandlers[id];
  if (fn) fn();
  updateQuickPills();
}
function pillFromEvent(e) { return (e.target && e.target.closest) ? e.target.closest('.qpill') : null; }
el.quick.addEventListener('pointerdown', (e) => { firePill(pillFromEvent(e), e); });
el.quick.addEventListener('touchstart', (e) => { firePill(pillFromEvent(e), e); }, { passive: false });
el.quick.addEventListener('click', (e) => { firePill(pillFromEvent(e), e); });

function resetAllInput() {
  joyReset();
  camDrag = null; input.actHeld = false;
  input.keys = {};
}
window.addEventListener('blur', resetAllInput);
document.addEventListener('visibilitychange', () => { if (document.hidden) resetAllInput(); });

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

/* ============================================================
   짭블록스 — 로블록스식 인게임 메뉴(≡) · 일시정지 · 나가기
   ============================================================ */
let pbPaused = false;
function pbDrawMiniAvatar() {
  const cv = document.getElementById('pbPauseAvatar'); if (!cv || !window.PBAvatar) return;
  const w = cv.clientWidth || 58, h = cv.clientHeight || 58;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cw = Math.round(w * dpr), ch = Math.round(h * dpr);
  if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
  const x = cv.getContext('2d'); if (!x) return;
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.clearRect(0, 0, w, h);
  const sc = Math.min(w / 2.5, h / 2.15);
  const feet = h * 0.965;
  const av = pbAvatar || (window.PBAvatar ? PBAvatar.load() : null);
  if (av && PBAvatar.drawChar3DHead(x, av.char3d, w * 0.5, h * 0.54, Math.min(w, h) * 1.06)) return;
  PBAvatar.render(x, { avatar: av, x: w * 0.5, y: feet, scale: sc, yaw: 0.38, pitch: 0.10, outline: 'rgba(4,5,9,.40)', lineWidth: 0.65 });
}
function pbSuspendAudio() { try { if (A.ctx && A.ctx.state === 'running') A.ctx.suspend(); } catch (e) {} }
function pbResumeAudio() { try { if (A.ctx && A.ctx.state === 'suspended' && !document.hidden) A.ctx.resume(); } catch (e) {} }
function pbSetPaused(on) {
  on = !!on;
  if (pbPaused === on) return;
  pbPaused = on;
  const overlay = document.getElementById('pbPause');
  const btn = document.getElementById('pbMenuBtn');
  if (overlay) { overlay.classList.toggle('show', on); overlay.setAttribute('aria-hidden', on ? 'false' : 'true'); }
  if (btn) {
    btn.classList.toggle('open', on);
    btn.setAttribute('aria-expanded', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? '게임 메뉴 닫기' : '게임 메뉴 열기');
  }
  if (on) {
    try { resetAllInput(); } catch (e) {}
    const pe = document.getElementById('pbPausePlayer');
    if (pe) { let n = '플레이어'; try { n = (localStorage.getItem('pb_nickname') || '').trim() || '플레이어'; } catch (e) {} pe.textContent = n; }
    pbDrawMiniAvatar();
  }
}
function pbExitToHub() {
  try { resetAllInput(); } catch (e) {}
  pbPaused = false;
  const overlay = document.getElementById('pbPause'); if (overlay) { overlay.classList.remove('show'); overlay.setAttribute('aria-hidden', 'true'); }
  if (window.parent && window.parent !== window) {
    try {
      window.parent.postMessage({ type: 'pb_exit' }, (location.origin && location.origin !== 'null') ? location.origin : '*');
    } catch (e) { try { window.parent.postMessage({ type: 'pb_exit' }, '*'); } catch (e2) {} }
  } else {
    try { errToast('짭블록스 허브에서 열어 주세요.'); } catch (e) {}
  }
}
bindTap(document.getElementById('pbMenuBtn'), () => pbSetPaused(!pbPaused));
bindTap(document.getElementById('pbExitBtn'), pbExitToHub);
bindTap(document.getElementById('pbResumeBtn'), () => pbSetPaused(false));
bindTap(document.getElementById('pbRestartBtn'), () => {
  pbSetPaused(false);
  try { initAudio(); } catch (e) {}
  startGame();
});
bindTap(document.getElementById('pbLeaveBtn'), pbExitToHub);
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    e.preventDefault();
    if (pbPaused) pbSetPaused(false);
    else if (G.state === 'playing') pbSetPaused(true);
  }
});
window.addEventListener('resize', () => { if (pbPaused) pbDrawMiniAvatar(); });

window.addEventListener('keydown', (e) => {
  const k = e.code;
  if (k === 'Space') { e.preventDefault(); if (G.state === 'playing' && !G.down) { if (!e.repeat) { input.actHeld = true; swingAny(); } } return; }
  if (k === 'KeyE') {
    e.preventDefault();
    if (G.state !== 'playing') return;
    if (!e.repeat) {
      const nearP = pickups.some(function(p){ return Math.hypot(player.x - p.x, player.z - p.z) < 3.6; });
      if (dragItem) quickHandlers.dropDrag();
      else if (nearP) quickHandlers.dragTake();
      else { input.keys[k] = true; if (!input.actHeld) { input.actHeld = true; swingAny(); } }
      updateQuickPills();
    }
    return;
  }
  if (k === 'KeyF') { e.preventDefault(); if (!e.repeat && G.state === 'playing') { toggleFlash(); updateQuickPills(); } return; }
  if (k === 'KeyQ') { cam.yawT += Math.PI / 4; return; }
  if (k === 'KeyR' && e.shiftKey) { cam.yawT -= Math.PI / 4; return; }
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(k) >= 0) {
    e.preventDefault(); input.keys[k] = true; return;
  }
  if (G.state !== 'playing') return;
  if (/^Digit[1-9]$/.test(k)) { e.preventDefault(); if (!e.repeat) { const sl = hotbarKeys()[parseInt(k.slice(5), 10) - 1]; if (sl) robloxSlotTap(sl); } updateQuickPills(); return; }
  if (k === 'KeyR') quickHandlers.rest();
  updateQuickPills();
});
window.addEventListener('keyup', (e) => {
  input.keys[e.code] = false;
  if (e.code === 'KeyE' || e.code === 'Space') input.actHeld = false;
});

/* ============================================================
   RESIZE / CAMERA
   ============================================================ */
function resize() {
  const o = applyOrientation();
  const W = o.w, H = o.h;
  view.W = W; view.H = H;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.dpr = dpr;
  const cw = Math.max(1, Math.round(W * dpr)), ch = Math.max(1, Math.round(H * dpr));
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  const dw = Math.max(1, Math.round(cw * DK_SCALE)), dh = Math.max(1, Math.round(ch * DK_SCALE));
  if (darkCanvas.width !== dw || darkCanvas.height !== dh) { darkCanvas.width = dw; darkCanvas.height = dh; }
  view.PX = clamp(Math.min(W, H) / 14.5, 20, 38);
  // 방향이 바뀌면 진행 중이던 조이스틱 드래그 좌표계가 달라지므로 초기화
  if (joySrc !== null) joyReset();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => { setTimeout(resize, 80); setTimeout(resize, 320); });

function snapCamera() {
  if (G.state === 'title') {
    cam.x = ORIENT.land ? -3.8 : 0;
    cam.z = ORIENT.land ? -1.6 : 2.6;
  } else {
    cam.x = player.x; cam.z = player.z - 0.9;
  }
  cam.sx = 0; cam.sy = 0;
}

function updateCamera(dt) {
  cam.yaw += angDiff(cam.yawT, cam.yaw) * Math.min(1, dt * 14);
  if (G.state === 'title') {
    const sw = Math.sin(T * 0.16) * 0.6;
    const tx = (ORIENT.land ? -3.8 : 0) + sw;
    const tz = ORIENT.land ? -1.6 : 2.6;
    cam.x = lerp(cam.x, tx, 1 - Math.exp(-dt * 1.8));
    cam.z = lerp(cam.z, tz, 1 - Math.exp(-dt * 1.8));
    cam.sx = 0; cam.sy = 0;
    return;
  }
  const tx = player.x + player.vx * 0.10;
  const tz = player.z - 0.9 + player.vz * 0.08;
  cam.x = lerp(cam.x, tx, 1 - Math.exp(-dt * 4.8));
  cam.z = lerp(cam.z, tz, 1 - Math.exp(-dt * 4.8));
  if (camShake > 0) {
    camShake = Math.max(0, camShake - dt * 2.6);
    cam.sx = rand(-1, 1) * camShake * 9;
    cam.sy = rand(-1, 1) * camShake * 7;
  } else { cam.sx = 0; cam.sy = 0; }
}

/* ============================================================
   VISUAL UPDATE (per frame)
   ============================================================ */
function updatePlayerVisual(dt) {
  const spdN = clamp(Math.hypot(player.vx, player.vz) / 5.4, 0, 1.3);
  if (player.moving) player.walkT += dt * (6.0 + spdN * 4.6);
  const w = player.walkT;
  const amp = player.moving ? 0.72 * Math.min(1, 0.4 + spdN) : 0;
  const P = player.pose;
  if (player.jumpH > 0.02) { /* 점프 중 자세: 다리 벌리고 팔 올리기 */
    P.legL += (0.55 - P.legL) * Math.min(1, dt * 16);
    P.legR += (-0.45 - P.legR) * Math.min(1, dt * 16);
    P.bob = 0;
    P.armL += (-1.9 - P.armL) * Math.min(1, dt * 12);
    if (player.chopT < 0) P.armR += (-1.6 - P.armR) * Math.min(1, dt * 12);
    return;
  }
  P.legL += (Math.sin(w) * amp - P.legL) * Math.min(1, dt * 18);
  P.legR += (-Math.sin(w) * amp - P.legR) * Math.min(1, dt * 18);
  P.bob = player.moving ? Math.abs(Math.sin(w)) * 0.075 : 0.02 + Math.sin(T * 2.2) * 0.016;
  let armR = -0.28 + Math.sin(w + Math.PI) * 0.34 * (player.moving ? 1 : 0);
  let armL = -0.14 + Math.sin(w) * 0.48 * (player.moving ? 1 : 0) + Math.sin(T * 2.2) * 0.03;
  let leanT = 0;
  if (player.chopT >= 0) {
    const t = player.chopT; let a;
    if (t < 0.2) a = lerp(armR, -2.55, smooth(t / 0.2));
    else if (t < 0.31) a = lerp(-2.55, 0.95, smooth((t - 0.2) / 0.11));
    else a = lerp(0.95, armR, smooth((t - 0.31) / 0.17));
    armR = a;
    leanT = t < 0.2 ? -0.07 * (t / 0.2) : 0.09 * (1 - clamp((t - 0.2) / 0.28, 0, 1));
  } else P.lean *= Math.max(0, 1 - dt * 12);
  if (player.chopT >= 0) P.lean = leanT;
  P.armR += (armR - P.armR) * Math.min(1, dt * 30);
  P.armL += (armL - P.armL) * Math.min(1, dt * 16);
}

function updateAmbient(dt) {
  const tod = G.state === 'title' ? 0.472 : G.cycleT;
  samplePalette(tod);
  curNf = pal.nf;
  curDarkA = pal.a;

  // fire glow (0..1) — title is always bright
  const fuelN = clamp(G.fuel / 100, 0, 1);
  fireGlow = G.state === 'title' ? 1 : (0.16 + 0.84 * Math.pow(fuelN, 0.55));
  ringRShown = lerp(ringRShown, ringRadius(), 1 - Math.exp(-dt * 4.5));
  if (G.ringPulse > 0) G.ringPulse = Math.max(0, G.ringPulse - dt * 1.8);
  lanternBoost = Math.max(0, lanternBoost - dt);
  if (flashT > 0) flashT = Math.max(0, flashT - dt);

  // embers
  for (let i = 0; i < EMBER_N; i++) {
    const e = emberData[i];
    e.life += dt;
    if (e.life > e.max) {
      if (Math.random() < fireGlow * 0.9) respawnEmber(e);
      else { e.h = -10; e.life = 0; e.max = 0.001; continue; }
    }
    e.x += e.vx * dt + Math.sin(T * 2 + i) * 0.12 * dt;
    e.h += e.vy * dt; e.z += e.vz * dt;
    if (e.h > 4.5) e.life = e.max + 1;
  }

  // fireflies
  for (const f of fireflies) {
    f.a += f.sp * dt;
    const r = f.r + Math.sin(T * 0.5 + f.ph) * 0.9;
    f.x = Math.cos(f.a) * r + Math.sin(T * 0.7 + f.ph) * 0.7;
    f.z = Math.sin(f.a) * r * 0.85 + Math.cos(T * 0.6 + f.ph) * 0.7;
  }

  // fog
  for (const f of fogs) {
    f.x += f.vx * dt;
    if (f.x > 1.35) f.x = -0.35;
  }

  // floating pickup texts
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i];
    f.life += dt; f.h += dt * 0.85;
    if (f.life >= f.max) floats.splice(i, 1);
  }

  // DOM overlays
  el.vignette.style.opacity = (0.22 + curNf * 0.13).toFixed(2);
  const cold = (G.state === 'playing' && G.phase === 'night' && !G.inRing) ? 1 : 0;
  el.coldVeil.style.opacity = cold ? (0.34 + 0.08 * Math.sin(T * 3)).toFixed(2) : '0';
  if (hurtT > 0) { hurtT = Math.max(0, hurtT - dt * 1.9); el.hurt.style.opacity = (hurtT * 0.85).toFixed(2); }
  else if (el.hurt.style.opacity !== '0') el.hurt.style.opacity = '0';

  // wind ambience level
  if (A.windGain && A.ctx) {
    const target = (G.state === 'playing' || G.state === 'title') ? 0.018 + curNf * 0.065 * (0.8 + 0.2 * Math.sin(T * 0.4)) : 0;
    try { A.windGain.gain.setTargetAtTime(target, A.ctx.currentTime, 0.4); } catch (e) {}
  }
}

/* ============================================================
   RENDER — ground
   ============================================================ */
function drawGround(ctx) {
  const U = view.PX, SY = view.SY, W = view.W, H = view.H;
  ctx.fillStyle = '#16241a';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.translate(W * 0.5 + cam.sx, H * 0.5 + cam.sy);
  ctx.scale(1, SY);
  ctx.rotate(cam.yaw);
  ctx.scale(U / GPX, U / GPX);
  ctx.translate(-cam.x * GPX, -cam.z * GPX);
  ctx.drawImage(groundCanvas, -GROUND_R * GPX, -GROUND_R * GPX);
  ctx.restore();
}

function drawGroundLights(ctx) {
  const U = view.PX, SY = view.SY;
  const fx = projX(0, 0), fy = projY(0, 0);
  const glowRaw = fireGlow;

  // warm fire pool
  const poolR = ringRShown * U * 1.14;
  drawGlowEll(ctx, glowWarm, fx, fy, poolR, poolR * SY, (0.08 + 0.20 * glowRaw) * (0.45 + 0.55 * curNf) * (0.9 + 0.1 * Math.sin(T * 8.3)));

  // safe ring
  if ((G.fuel > 0.3 || G.state === 'title') && glowRaw > 0.03) {
    const pulse = G.ringPulse * G.ringPulse;
    const rr = ringRShown * (1 + pulse * 0.1);
    const R = rr * U;
    const a = (G.state === 'title' ? 1 : clamp(G.fuel / 22, 0.35, 1)) * (0.62 + 0.14 * Math.sin(T * 2.4)) + pulse * 0.4;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.scale(1, SY);
    const grad = ctx.createRadialGradient(0, 0, R * 0.78, 0, 0, R);
    grad.addColorStop(0, 'rgba(255,170,80,0)');
    grad.addColorStop(0.72, 'rgba(255,186,96,' + (0.06 * a).toFixed(3) + ')');
    grad.addColorStop(0.92, 'rgba(255,200,115,' + (0.22 * a).toFixed(3) + ')');
    grad.addColorStop(0.972, 'rgba(255,226,160,' + (0.85 * a).toFixed(3) + ')');
    grad.addColorStop(1, 'rgba(255,190,100,0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // flash ring (when the flashlight bursts)
  if (flashT > 0) {
    const k = 1 - flashT / FLASH_DUR;
    const fs = (0.6 + k * flashRange) * U;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(190,228,255,' + ((1 - k) * 0.85).toFixed(3) + ')';
    ctx.lineWidth = Math.max(2, 0.12 * U);
    ctx.beginPath(); ctx.ellipse(projX(flashX, flashZ), projY(flashX, flashZ), fs, fs * SY, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(210,238,255,' + ((1 - k) * 0.35).toFixed(3) + ')';
    ctx.lineWidth = Math.max(5, 0.4 * U);
    ctx.beginPath(); ctx.ellipse(projX(flashX, flashZ), projY(flashX, flashZ), fs, fs * SY, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  // focus ring under the current target
  if (curTarget && G.state === 'playing') {
    const o = curTarget.obj;
    const fs = curTarget.r * U * (1 + 0.05 * Math.sin(T * 6));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,226,160,' + (0.22 + 0.14 * Math.sin(T * 6)).toFixed(3) + ')';
    ctx.lineWidth = Math.max(4, 0.22 * U);
    ctx.beginPath(); ctx.ellipse(projX(o.x, o.z), projY(o.x, o.z), fs, fs * SY, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,232,175,' + (0.55 + 0.3 * Math.sin(T * 6)).toFixed(3) + ')';
    ctx.lineWidth = Math.max(1.6, 0.075 * U);
    ctx.beginPath(); ctx.ellipse(projX(o.x, o.z), projY(o.x, o.z), fs, fs * SY, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }
}

/* ---------- shadows ---------- */
function shadowOffset(wx, wz, h) {
  const U = view.PX, SY = view.SY;
  const c = Math.cos(cam.yaw), sn = Math.sin(cam.yaw);
  if (curNf > 0.4) {
    const d = Math.hypot(wx, wz) || 1;
    const k = lerp(0.36, 0.42, curNf) * h * U * 0.62;
    const ox = (wx / d) * k, oz = (wz / d) * k;
    return [ox * c - oz * sn, (ox * sn + oz * c) * SY];
  }
  const ox = 0.36 * h * U * 0.62, oz = 0.20 * h * U * 0.62;
  return [ox * c - oz * sn, (ox * sn + oz * c) * SY];
}
function drawShadow(ctx, wx, wz, rxWorld, hWorld, alpha) {
  const U = view.PX, SY = view.SY;
  const off = shadowOffset(wx, wz, hWorld);
  const x = projX(wx, wz) + off[0], y = projY(wx, wz) + off[1];
  const rx = rxWorld * U, ry = rxWorld * U * SY;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.drawImage(shadowSpr, x - rx, y - ry, rx * 2, ry * 2);
  ctx.restore();
}

/* ============================================================
   RENDER — entity sprites
   ============================================================ */
const TREE_COLS = [
  { mid: '#1c4433', light: '#2f684c', dark: '#0f2a1e', trunk: '#3f2e22' },
  { mid: '#1a4030', light: '#2b6046', dark: '#0d271c', trunk: '#463325' },
  { mid: '#1f4634', light: '#336f51', dark: '#112c20', trunk: '#392a1e' }
];
const OAK_COLS = [
  { mid: '#1f4a2b', light: '#387645', dark: '#0f2c18', trunk: '#3f2c1f' },
  { mid: '#244f2f', light: '#3f7f4d', dark: '#12301b', trunk: '#37261b' }
];
const BUSH_PAL = { dark: '#183721', mid: '#255430', light: '#3a7a43', hi: '#559e5c' };
const BG_TONES = [['#0a1a13', '#0d2218', '#102a1d'], ['#0b1c15', '#0e251a', '#112d20'], ['#091711', '#0c2016', '#0f2719']];

function drawPineShape(ctx, u, t) {
  const c = TREE_COLS[t.tone % 3];
  // trunk
  const tw = 0.30 * u, th = 1.80 * u;
  ctx.fillStyle = c.trunk;
  ctx.beginPath();
  ctx.moveTo(-tw * 1.45, 0.06 * u);
  ctx.quadraticCurveTo(-tw * 0.8, -th * 0.12, -tw * 0.52, -th * 0.30);
  ctx.lineTo(-tw * 0.44, -th);
  ctx.lineTo(tw * 0.44, -th);
  ctx.lineTo(tw * 0.52, -th * 0.30);
  ctx.quadraticCurveTo(tw * 0.8, -th * 0.12, tw * 1.45, 0.06 * u);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,220,170,0.12)';
  ctx.beginPath();
  ctx.moveTo(-tw * 1.1, 0); ctx.quadraticCurveTo(-tw * 0.6, -th * 0.12, -tw * 0.42, -th * 0.45);
  ctx.lineTo(-tw * 0.30, -th * 0.45); ctx.quadraticCurveTo(-tw * 0.48, -th * 0.10, -tw * 0.72, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.moveTo(tw * 0.9, 0); ctx.quadraticCurveTo(tw * 0.5, -th * 0.12, tw * 0.38, -th * 0.45);
  ctx.lineTo(tw * 0.46, -th * 0.45); ctx.quadraticCurveTo(tw * 0.6, -th * 0.1, tw * 1.2, 0);
  ctx.closePath(); ctx.fill();

  // tiers bottom → top: [baseY, topY, halfW] in world units
  const tiers = [
    [-1.22, -2.92, 1.36],
    [-2.10, -3.60, 1.05],
    [-2.95, -4.30, 0.70]
  ];
  for (let i = 0; i < 3; i++) {
    const by = tiers[i][0] * u, ty = tiers[i][1] * u, hw = tiers[i][2] * u;
    const sag = 0.27 * u;
    ctx.beginPath();
    ctx.moveTo(0, ty);
    ctx.quadraticCurveTo(hw * 0.58, ty + (by - ty) * 0.60, hw, by - 0.10 * u);
    ctx.quadraticCurveTo(hw * 0.56, by + 0.12 * u, 0, by + sag);
    ctx.quadraticCurveTo(-hw * 0.56, by + 0.12 * u, -hw, by - 0.10 * u);
    ctx.quadraticCurveTo(-hw * 0.58, ty + (by - ty) * 0.60, 0, ty);
    ctx.closePath();
    ctx.fillStyle = c.mid; ctx.fill();
    // right (shaded) facet
    ctx.beginPath();
    ctx.moveTo(0, ty);
    ctx.quadraticCurveTo(hw * 0.58, ty + (by - ty) * 0.60, hw, by - 0.10 * u);
    ctx.quadraticCurveTo(hw * 0.56, by + 0.12 * u, 0, by + sag);
    ctx.lineTo(0, ty);
    ctx.closePath();
    ctx.fillStyle = c.dark; ctx.fill();
    // left (lit) facet
    ctx.beginPath();
    ctx.moveTo(0, ty);
    ctx.quadraticCurveTo(-hw * 0.58, ty + (by - ty) * 0.60, -hw, by - 0.10 * u);
    ctx.quadraticCurveTo(-hw * 0.56, by + 0.12 * u, 0, by + sag);
    ctx.lineTo(0, ty);
    ctx.closePath();
    ctx.fillStyle = c.light; ctx.fill();
    // narrow highlight stripe on the lit facet
    ctx.beginPath();
    ctx.moveTo(-hw * 0.10, ty + (by - ty) * 0.16);
    ctx.quadraticCurveTo(-hw * 0.42, ty + (by - ty) * 0.68, -hw * 0.72, by - 0.02 * u);
    ctx.lineTo(-hw * 0.5, by + 0.04 * u);
    ctx.quadraticCurveTo(-hw * 0.26, ty + (by - ty) * 0.66, -hw * 0.02, ty + (by - ty) * 0.24);
    ctx.closePath();
    ctx.fillStyle = 'rgba(190,240,200,0.10)'; ctx.fill();
  }
}

function drawOakShape(ctx, u, t) {
  const c = OAK_COLS[t.tone % 2];
  const tw = 0.38 * u, th = 2.15 * u;
  ctx.fillStyle = c.trunk;
  ctx.beginPath();
  ctx.moveTo(-tw * 1.5, 0.06 * u);
  ctx.quadraticCurveTo(-tw * 0.75, -th * 0.14, -tw * 0.55, -th * 0.5);
  ctx.lineTo(-tw * 0.48, -th);
  ctx.lineTo(tw * 0.48, -th);
  ctx.lineTo(tw * 0.55, -th * 0.5);
  ctx.quadraticCurveTo(tw * 0.75, -th * 0.14, tw * 1.5, 0.06 * u);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,220,170,0.12)';
  ctx.beginPath();
  ctx.moveTo(-tw * 1.15, 0); ctx.quadraticCurveTo(-tw * 0.6, -th * 0.14, -tw * 0.42, -th * 0.5);
  ctx.lineTo(-tw * 0.31, -th * 0.5); ctx.quadraticCurveTo(-tw * 0.5, -th * 0.12, -tw * 0.72, 0);
  ctx.closePath(); ctx.fill();
  // branches
  ctx.strokeStyle = c.trunk; ctx.lineWidth = 0.14 * u; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -th * 0.72); ctx.lineTo(-0.6 * u, -th - 0.28 * u); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -th * 0.78); ctx.lineTo(0.62 * u, -th - 0.32 * u); ctx.stroke();
  // canopy clumps [cx, cy, r]
  const clumps = [[0, -3.62, 1.16], [-0.88, -3.10, 0.84], [0.9, -3.15, 0.82], [0.38, -4.2, 0.74], [-0.46, -4.1, 0.68]];
  for (const cl of clumps) {
    const x = cl[0] * u, y = cl[1] * u, R = cl[2] * u;
    ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fillStyle = c.mid; ctx.fill();
    ctx.beginPath(); ctx.arc(x - R * 0.14, y - R * 0.18, R * 0.82, 0, TAU); ctx.fillStyle = c.light; ctx.fill();
    ctx.beginPath(); ctx.arc(x - R * 0.12, y - R * 0.14, R * 0.56, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.clip();
    ctx.beginPath(); ctx.arc(x + R * 0.56, y + R * 0.62, R * 0.96, 0, TAU); ctx.fillStyle = c.dark; ctx.fill();
    ctx.restore();
  }
}

function drawTree(ctx, t) {
  const U = view.PX, SY = view.SY;
  const sx = projX(t.x, t.z), sy = projY(t.x, t.z);
  ctx.save();
  ctx.translate(sx, sy);
  let rot = 0;
  if (t.shake > 0) rot += Math.sin(T * 64 + t.phase) * 0.055 * (t.shake / 0.3);
  else rot += Math.sin(T * 1.25 + t.phase) * 0.012;
  let alpha = 1;
  if (t.falling > 0) {
    const k = Math.min(1, t.falling / 0.85);
    const _c = Math.cos(cam.yaw), _s = Math.sin(cam.yaw);
    const dxs = t.fallDir.x * _c - t.fallDir.z * _s, dys = (t.fallDir.x * _s + t.fallDir.z * _c) * SY;
    const dirA = Math.atan2(dxs, -dys);
    rot += dirA * Math.min(1, k * k * 1.22);
    if (t.falling > 1.12) alpha = 1 - clamp((t.falling - 1.12) / 0.55, 0, 1);
  }
  if (alpha <= 0.02) { ctx.restore(); return; }
  ctx.globalAlpha = alpha;
  ctx.rotate(rot);
  const u = U * t.s;
  if (t.oak) drawOakShape(ctx, u, t);
  else drawPineShape(ctx, u, t);
  ctx.restore();
}

function drawBgTree(ctx, t) {
  const U = view.PX;
  const sx = projX(t.x, t.z), sy = projY(t.x, t.z);
  const u = U * t.s;
  const c = BG_TONES[t.tone % 3];
  ctx.save(); ctx.translate(sx, sy);
  ctx.fillStyle = '#120d0a';
  rrPath(ctx, -0.3 * u, -1.6 * u, 0.6 * u, 1.65 * u, 0.05 * u); ctx.fill();
  ctx.fillStyle = c[0];
  ctx.beginPath(); ctx.moveTo(0, -3.1 * u); ctx.lineTo(1.36 * u, -1.2 * u); ctx.lineTo(-1.36 * u, -1.2 * u); ctx.closePath(); ctx.fill();
  ctx.fillStyle = c[1];
  ctx.beginPath(); ctx.moveTo(0, -3.95 * u); ctx.lineTo(1.02 * u, -1.95 * u); ctx.lineTo(-1.02 * u, -1.95 * u); ctx.closePath(); ctx.fill();
  ctx.fillStyle = c[2];
  ctx.beginPath(); ctx.moveTo(0, -4.65 * u); ctx.lineTo(0.64 * u, -2.75 * u); ctx.lineTo(-0.64 * u, -2.75 * u); ctx.closePath(); ctx.fill();
  ctx.restore();
}

/* ---------- camp props (decor) ---------- */
function drawCampProp(ctx, p) {
  const U = view.PX;
  const sx = projX(p.x, p.z), sy = projY(p.x, p.z);
  const u = U * p.s;
  ctx.save(); ctx.translate(sx, sy);
  if (p.kind === 'wood') {
    // 장작 더미: 통나무 단면이 보이는 피라미드 쌓기
    const rows = [[[-0.34, 0], [0, 0], [0.34, 0]], [[-0.17, 1], [0.17, 1]], [[0, 2]]];
    for (let r = 0; r < rows.length; r++) {
      for (let i = 0; i < rows[r].length; i++) {
        const lx = rows[r][i][0] * u, cy = (-0.17 - rows[r][i][1] * 0.27) * u;
        // bark body extends back (up-right) for depth
        ctx.fillStyle = '#3a2617';
        ctx.beginPath(); ctx.ellipse(lx + 0.26 * u, cy - 0.10 * u, 0.17 * u, 0.17 * u, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#3a2617'; ctx.lineWidth = 0.30 * u;
        ctx.beginPath(); ctx.moveTo(lx, cy); ctx.lineTo(lx + 0.26 * u, cy - 0.10 * u); ctx.stroke();
        ctx.fillStyle = '#8a5a30';
        ctx.beginPath(); ctx.arc(lx, cy, 0.17 * u, 0, TAU); ctx.fill();
        ctx.fillStyle = '#d39c5f';
        ctx.beginPath(); ctx.arc(lx, cy, 0.125 * u, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(110,66,30,0.7)'; ctx.lineWidth = 0.022 * u;
        ctx.beginPath(); ctx.arc(lx, cy, 0.085 * u, 0, TAU); ctx.stroke();
        ctx.fillStyle = '#f0c486';
        ctx.beginPath(); ctx.arc(lx - 0.01 * u, cy - 0.01 * u, 0.035 * u, 0, TAU); ctx.fill();
      }
    }
  } else {
    // 통나무 의자
    ctx.fillStyle = '#3a2617';
    rrPath(ctx, -0.62 * u, -0.36 * u, 1.24 * u, 0.34 * u, 0.14 * u); ctx.fill();
    ctx.fillStyle = '#5b3f28';
    rrPath(ctx, -0.62 * u, -0.36 * u, 1.24 * u, 0.16 * u, 0.08 * u); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,170,0.14)';
    rrPath(ctx, -0.56 * u, -0.35 * u, 0.9 * u, 0.06 * u, 0.03 * u); ctx.fill();
    // cut end
    ctx.fillStyle = '#c9925a'; ctx.beginPath(); ctx.ellipse(0.62 * u, -0.19 * u, 0.09 * u, 0.17 * u, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(110,66,30,0.7)'; ctx.lineWidth = 0.022 * u;
    ctx.beginPath(); ctx.ellipse(0.62 * u, -0.19 * u, 0.05 * u, 0.10 * u, 0, 0, TAU); ctx.stroke();
    // stub branch
    ctx.fillStyle = '#3a2617';
    rrPath(ctx, -0.30 * u, -0.52 * u, 0.12 * u, 0.20 * u, 0.05 * u); ctx.fill();
  }
  ctx.restore();
}

function drawRock(ctx, r) {
  const U = view.PX;
  const sx = projX(r.x, r.z), sy = projY(r.x, r.z);
  const u = U * r.s;
  const tones = [['#2e3338', '#4d535a', '#767d85'], ['#2c332e', '#454b46', '#666d64'], ['#30343a', '#51565d', '#7c838b']][r.tone % 3];
  const h = 0.42 * u, w = 0.40 * u;
  ctx.save(); ctx.translate(sx, sy);
  ctx.fillStyle = tones[0];
  ctx.beginPath();
  ctx.moveTo(-w, 0); ctx.lineTo(-w * 0.86, -h * 0.72); ctx.lineTo(-w * 0.28, -h * 1.05); ctx.lineTo(w * 0.36, -h * 0.95);
  ctx.lineTo(w * 0.92, -h * 0.5); ctx.lineTo(w, 0); ctx.lineTo(w * 0.4, 0.07 * u); ctx.lineTo(-w * 0.45, 0.07 * u);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = tones[1];
  ctx.beginPath();
  ctx.moveTo(-w * 0.86, -h * 0.72); ctx.lineTo(-w * 0.28, -h * 1.05); ctx.lineTo(w * 0.36, -h * 0.95); ctx.lineTo(w * 0.1, -h * 0.42);
  ctx.lineTo(-w * 0.4, -h * 0.34); ctx.lineTo(-w, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = tones[2];
  ctx.beginPath();
  ctx.moveTo(-w * 0.86, -h * 0.72); ctx.lineTo(-w * 0.28, -h * 1.05); ctx.lineTo(-w * 0.1, -h * 0.6); ctx.lineTo(-w * 0.48, -h * 0.42);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(60,110,60,0.35)';
  ctx.beginPath(); ctx.ellipse(w * 0.32, -h * 0.82, w * 0.3, h * 0.16, -0.2, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawBush(ctx, b) {
  const U = view.PX;
  const sx = projX(b.x, b.z), sy = projY(b.x, b.z);
  const u = U * b.s;
  ctx.save(); ctx.translate(sx, sy);
  ctx.rotate(Math.sin(T * 1.6 + b.phase) * 0.025);
  const blobs = [[-0.44, -0.34, 0.50], [0.44, -0.36, 0.46], [0.02, -0.62, 0.52], [0.04, -0.16, 0.44]];
  for (const bl of blobs) {
    const x = bl[0] * u, y = bl[1] * u, R = bl[2] * u;
    ctx.fillStyle = BUSH_PAL.mid; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
    ctx.fillStyle = BUSH_PAL.light; ctx.beginPath(); ctx.arc(x - R * 0.20, y - R * 0.24, R * 0.68, 0, TAU); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.clip();
    ctx.fillStyle = BUSH_PAL.dark; ctx.beginPath(); ctx.arc(x + R * 0.5, y + R * 0.72, R * 1.0, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.fillStyle = BUSH_PAL.hi; ctx.beginPath(); ctx.arc(x - R * 0.32, y - R * 0.38, R * 0.24, 0, TAU); ctx.fill();
  }
  if (b.hasBerries) {
    const pulse = 0.8 + 0.2 * Math.sin(T * 2.6 + b.phase);
    for (let i = 0; i < b.berryPts.length; i++) {
      const pt = b.berryPts[i];
      const x = pt[0] * u, y = pt[1] * u, r = 0.105 * u * (0.9 + 0.15 * (i % 3));
      drawGlowEll(ctx, glowRed, x, y, r * 3.2, r * 3.2, 0.34 * pulse);
      ctx.fillStyle = '#b3122a'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ff415c'; ctx.beginPath(); ctx.arc(x - r * 0.18, y - r * 0.2, r * 0.78, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,225,0.85)'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.38, r * 0.28, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

function drawScrap(ctx, s) {
  const U = view.PX;
  const sx = projX(s.x, s.z), sy = projY(s.x, s.z);
  const u = U;
  const bob = Math.sin(T * 2.1 + s.phase) * 0.02 * u;
  drawGlowEll(ctx, glowCyan, sx, sy, 0.72 * u, 0.72 * u * view.SY, 0.30 + 0.14 * Math.sin(T * 2.4 + s.phase));
  ctx.save(); ctx.translate(sx, sy - 0.24 * u + bob); ctx.rotate(s.rot * 0.3 + Math.sin(T * 0.7 + s.phase) * 0.03);
  ctx.fillStyle = '#6f7a86'; rrPath(ctx, -0.34 * u, -0.06 * u, 0.68 * u, 0.15 * u, 0.03 * u); ctx.fill();
  ctx.fillStyle = '#a9b6c3'; rrPath(ctx, -0.34 * u, -0.06 * u, 0.68 * u, 0.055 * u, 0.025 * u); ctx.fill();
  ctx.fillStyle = '#3d4751'; rrPath(ctx, -0.34 * u, 0.05 * u, 0.68 * u, 0.045 * u, 0.02 * u); ctx.fill();
  ctx.save(); ctx.translate(0.06 * u, -0.14 * u); ctx.rotate(-0.32);
  ctx.fillStyle = '#7d8a97'; rrPath(ctx, -0.24 * u, -0.08 * u, 0.48 * u, 0.15 * u, 0.03 * u); ctx.fill();
  ctx.fillStyle = '#c2cfdb'; rrPath(ctx, -0.24 * u, -0.08 * u, 0.48 * u, 0.055 * u, 0.025 * u); ctx.fill();
  ctx.restore();
  ctx.save(); ctx.translate(-0.18 * u, -0.16 * u); ctx.rotate(0.9);
  ctx.fillStyle = '#5a6672'; rrPath(ctx, -0.07 * u, -0.34 * u, 0.14 * u, 0.68 * u, 0.05 * u); ctx.fill();
  ctx.fillStyle = '#93a1b0'; rrPath(ctx, -0.07 * u, -0.34 * u, 0.05 * u, 0.68 * u, 0.025 * u); ctx.fill();
  ctx.restore();
  ctx.save(); ctx.translate(0.26 * u, -0.02 * u); ctx.rotate(T * 0.3 + s.phase);
  ctx.fillStyle = '#8b98a6';
  for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i / 8 * TAU); rrPath(ctx, -0.035 * u, -0.15 * u, 0.07 * u, 0.08 * u, 0.015 * u); ctx.fill(); ctx.restore(); }
  ctx.beginPath(); ctx.arc(0, 0, 0.11 * u, 0, TAU); ctx.fill();
  ctx.fillStyle = '#39424c'; ctx.beginPath(); ctx.arc(0, 0, 0.045 * u, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.restore();
  const tw = Math.max(0, Math.sin(T * 3.1 + s.phase * 2));
  if (tw > 0.55) drawSparkle(ctx, sx + 0.22 * u, sy - 0.54 * u, 0.22 * u * tw, 0.9 * tw, '#c8f2ff');
}

function drawDragItem(ctx) {
  if (!dragItem) return;
  const U = view.PX, dm = dragItemMeta(dragItem.type), a = player.facing;
  const sx = projX(player.x + Math.sin(a) * 0.52, player.z + Math.cos(a) * 0.52);
  const sy = projY(player.x + Math.sin(a) * 0.52, player.z + Math.cos(a) * 0.52) - (1.30 + Math.abs(Math.sin(T * 6)) * 0.05) * U;
  ctx.save(); ctx.translate(sx, sy);
  drawGlowEll(ctx, glowWarm, 0, 0, 0.55 * U, 0.55 * U, 0.32);
  ctx.font = (0.55 * U) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(dm[1], 0, 0);
  ctx.restore();
}
function drawPickup(ctx, p) {
  const U = view.PX;
  const bob = Math.sin(p.age * 3.2 + p.phase) * 0.08;
  const sx = projX(p.x, p.z), sy = projY(p.x, p.z) - (0.42 + bob) * U;
  if (p.type === 'wood') {
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(-0.2);
    ctx.fillStyle = '#8a5a30'; rrPath(ctx, -0.30 * U, -0.065 * U, 0.60 * U, 0.13 * U, 0.05 * U); ctx.fill();
    ctx.fillStyle = '#b77e4a'; rrPath(ctx, -0.30 * U, -0.065 * U, 0.60 * U, 0.05 * U, 0.025 * U); ctx.fill();
    ctx.fillStyle = '#e8b06a'; ctx.beginPath(); ctx.ellipse(0.28 * U, 0, 0.05 * U, 0.065 * U, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(0.03 * U, -0.10 * U); ctx.rotate(0.42);
    ctx.fillStyle = '#774b27'; rrPath(ctx, -0.27 * U, -0.06 * U, 0.54 * U, 0.12 * U, 0.05 * U); ctx.fill();
    ctx.fillStyle = '#a06c3d'; rrPath(ctx, -0.27 * U, -0.06 * U, 0.54 * U, 0.045 * U, 0.02 * U); ctx.fill();
    ctx.restore();
    ctx.restore();
  } else if (p.type === 'berry') {
    drawGlowEll(ctx, glowRed, sx, sy, 0.42 * U, 0.42 * U, 0.42);
    ctx.fillStyle = '#b3122a'; ctx.beginPath(); ctx.arc(sx, sy, 0.16 * U, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ff415c'; ctx.beginPath(); ctx.arc(sx - 0.025 * U, sy - 0.03 * U, 0.125 * U, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,225,230,0.9)'; ctx.beginPath(); ctx.arc(sx - 0.06 * U, sy - 0.07 * U, 0.04 * U, 0, TAU); ctx.fill();
  } else if (p.type==='iron'||p.type==='meat'||p.type==='pelt'||p.type==='foot'||p.type==='bandage') {
    ctx.save();ctx.font=(0.62*U)+'px sans-serif';ctx.textAlign='center';
    ctx.fillText(p.type==='iron'?'⛏️':p.type==='meat'?'🍖':p.type==='pelt'?'🐺':p.type==='bandage'?'🩹':'🐾',sx,sy+0.2*U);ctx.restore();
  } else {
    drawGlowEll(ctx, glowCyan, sx, sy, 0.44 * U, 0.44 * U, 0.45);
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.sin(T * 2 + p.phase) * 0.3);
    ctx.fillStyle = '#6f8597';
    ctx.beginPath(); ctx.moveTo(0, -0.24 * U); ctx.lineTo(0.16 * U, -0.04 * U); ctx.lineTo(0, 0.17 * U); ctx.lineTo(-0.16 * U, -0.04 * U); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#cad9e6';
    ctx.beginPath(); ctx.moveTo(0, -0.24 * U); ctx.lineTo(0.16 * U, -0.04 * U); ctx.lineTo(0, 0.02 * U); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#93a7b8';
    ctx.beginPath(); ctx.moveTo(0, -0.24 * U); ctx.lineTo(-0.16 * U, -0.04 * U); ctx.lineTo(0, 0.02 * U); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawShelter(ctx,sh){const U=view.PX*sh.s,sx=projX(sh.x,sh.z),sy=projY(sh.x,sh.z);
 drawShadow(ctx,sh.x,sh.z,1.7*sh.s,0.9*sh.s,0.45);
 ctx.save();ctx.translate(sx,sy);
 if(sh.kind==='cabin'){
  ctx.fillStyle='#5d3d22';rrPath(ctx,-1.55*U,-1.55*U,3.1*U,1.55*U,0.08*U);ctx.fill();
  ctx.fillStyle='#6e4a2a';for(let i=0;i<4;i++)ctx.fillRect(-1.55*U,(-1.35+i*0.38)*U,3.1*U,0.14*U);
  ctx.fillStyle='#3d2a18';ctx.beginPath();ctx.moveTo(-1.85*U,-1.5*U);ctx.lineTo(0,-2.65*U);ctx.lineTo(1.85*U,-1.5*U);ctx.lineTo(1.55*U,-1.32*U);ctx.lineTo(-1.55*U,-1.32*U);ctx.closePath();ctx.fill();
  ctx.fillStyle='#241708';rrPath(ctx,-0.42*U,-1.15*U,0.84*U,1.15*U,0.06*U);ctx.fill();
  ctx.fillStyle='#ffd98a';rrPath(ctx,0.75*U,-1.15*U,0.5*U,0.5*U,0.05*U);ctx.fill();rrPath(ctx,-1.25*U,-1.15*U,0.5*U,0.5*U,0.05*U);ctx.fill();
  ctx.font=(0.5*U)+'px sans-serif';ctx.textAlign='center';ctx.fillText('🏠',0,-2.8*U+Math.sin(T*3+sh.phase)*3);
 }else{
  ctx.fillStyle='#2e5a44';ctx.beginPath();ctx.moveTo(-1.6*U,0);ctx.lineTo(0,-2.1*U);ctx.lineTo(1.6*U,0);ctx.closePath();ctx.fill();
  ctx.fillStyle='#3a7054';ctx.beginPath();ctx.moveTo(0,-2.1*U);ctx.lineTo(1.6*U,0);ctx.lineTo(0.25*U,0);ctx.closePath();ctx.fill();
  ctx.fillStyle='#14231b';ctx.beginPath();ctx.moveTo(-0.45*U,0);ctx.lineTo(0,-1.25*U);ctx.lineTo(0.45*U,0);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#8a5f36';ctx.lineWidth=0.07*U;ctx.beginPath();ctx.moveTo(0,-2.1*U);ctx.lineTo(0,-2.45*U);ctx.stroke();
  ctx.fillStyle='#e5484d';ctx.beginPath();ctx.moveTo(0,-2.45*U);ctx.lineTo(0.45*U,-2.32*U);ctx.lineTo(0,-2.18*U);ctx.closePath();ctx.fill();
  ctx.font=(0.5*U)+'px sans-serif';ctx.textAlign='center';ctx.fillText('⛺',0,-2.65*U+Math.sin(T*3+sh.phase)*3);
 }
 ctx.restore();}
function drawChest(ctx,c){const U=view.PX,sx=projX(c.x, c.z),sy=projY(c.x, c.z);
 drawGlowEll(ctx,glowWarm,sx,sy-0.3*U,0.9*U,0.6*U,c.opened?0.05:0.35+0.15*Math.sin(T*3+c.phase));
 ctx.save();ctx.translate(sx,sy);
 ctx.fillStyle='#5d3d22';rrPath(ctx,-0.52*U,-0.52*U,1.04*U,0.52*U,0.08*U);ctx.fill();
 ctx.fillStyle=c.tier>1?'#8a5a1e':'#7a4e28';rrPath(ctx,-0.55*U,-0.78*U,1.1*U,0.34*U,0.1*U);ctx.fill();
 ctx.fillStyle=c.tier>1?'#ffd34d':'#c9a24d';ctx.fillRect(-0.07*U,-0.78*U,0.14*U,0.78*U);
 ctx.beginPath();ctx.arc(0,-0.42*U,0.13*U,0,TAU);ctx.fillStyle=c.opened?'#666':'#ffe28a';ctx.fill();
 if(!c.opened&&Math.sin(T*4+c.phase)>0.4)drawSparkle(ctx,0.4*U,-0.95*U,0.2*U,0.9,'#ffe9a8');ctx.restore();
 if(!c.opened){ctx.save();ctx.font='800 '+Math.max(11,U*0.34)+'px sans-serif';ctx.textAlign='center';
  ctx.fillStyle=c.tier>1?'#ffd34d':'#bfe3ff';ctx.fillText(c.tier>1?'💎 강력한 상자':'✨ 좋은 상자',sx,sy-1.05*U+Math.sin(T*3+c.phase)*3);ctx.restore();}}
function drawIron(ctx,o){const U=view.PX,sx=projX(o.x, o.z),sy=projY(o.x, o.z),u=U*o.s;ctx.save();ctx.translate(sx,sy);
 ctx.fillStyle='#4b4f57';ctx.beginPath();ctx.moveTo(-0.62*u,0);ctx.lineTo(-0.4*u,-0.62*u);ctx.lineTo(0.05*u,-0.86*u);ctx.lineTo(0.55*u,-0.5*u);ctx.lineTo(0.66*u,0);ctx.closePath();ctx.fill();
 ctx.fillStyle='#6d727c';ctx.beginPath();ctx.moveTo(-0.4*u,-0.62*u);ctx.lineTo(0.05*u,-0.86*u);ctx.lineTo(0.2*u,-0.3*u);ctx.lineTo(-0.25*u,-0.2*u);ctx.closePath();ctx.fill();
 ctx.fillStyle='#e8b06a';[[-0.25,-0.45],[0.18,-0.6],[0.35,-0.28],[-0.05,-0.25]].forEach(p=>{ctx.beginPath();ctx.arc(p[0]*u,p[1]*u,0.09*u,0,TAU);ctx.fill();});ctx.restore();}
function drawRabbit(ctx,r){const U=view.PX,sx=projX(r.x, r.z),sy=projY(r.x, r.z)-Math.abs(Math.sin(r.hop))*0.28*U;
 const f=Math.sin(r.dir-cam.yaw)>=0?1:-1;ctx.save();ctx.translate(sx,sy);ctx.scale(f,1);
 ctx.fillStyle='#e8e2d8';ctx.beginPath();ctx.ellipse(0,-0.28*U,0.34*U,0.26*U,0,0,TAU);ctx.fill();
 ctx.beginPath();ctx.arc(0.3*U,-0.48*U,0.2*U,0,TAU);ctx.fill();ctx.fillStyle='#f4c9d4';
 ctx.save();ctx.translate(0.22*U,-0.78*U);ctx.rotate(-0.25);ctx.beginPath();ctx.ellipse(0,0,0.07*U,0.26*U,0,0,TAU);ctx.fill();ctx.restore();
 ctx.save();ctx.translate(0.36*U,-0.78*U);ctx.rotate(0.2);ctx.beginPath();ctx.ellipse(0,0,0.07*U,0.26*U,0,0,TAU);ctx.fill();ctx.restore();
 ctx.fillStyle='#222';ctx.beginPath();ctx.arc(0.38*U,-0.5*U,0.035*U,0,TAU);ctx.fill();
 ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(-0.34*U,-0.34*U,0.11*U,0,TAU);ctx.fill();ctx.restore();}
function drawWolf(ctx,w){const U=view.PX*(w.kind==='bear'?1.55:w.kind==='alpha'?1.3:1),sx=projX(w.x, w.z),sy=projY(w.x, w.z);const f=Math.sin(w.dir-cam.yaw)>=0?1:-1,run=Math.sin(w.walk)*0.12*U;
 ctx.save();ctx.translate(sx,sy);ctx.scale(f,1);
 if(w.kind==='bear'){ctx.fillStyle=w.hurt>0?'#7a4a3a':'#5d4230';ctx.beginPath();ctx.ellipse(0,-0.62*U,0.62*U,0.4*U,0,0,TAU);ctx.fill();
  ctx.beginPath();ctx.arc(0.55*U,-0.85*U,0.34*U,0,TAU);ctx.fill();
  ctx.beginPath();ctx.arc(0.38*U,-1.14*U,0.13*U,0,TAU);ctx.arc(0.68*U,-1.14*U,0.13*U,0,TAU);ctx.fill();
  ctx.fillStyle='#8a6a4d';ctx.beginPath();ctx.ellipse(0.85*U,-0.75*U,0.2*U,0.14*U,0,0,TAU);ctx.fill();
  ctx.fillStyle='#111';ctx.beginPath();ctx.arc(1.02*U,-0.78*U,0.05*U,0,TAU);ctx.arc(0.6*U,-0.92*U,0.045*U,0,TAU);ctx.fill();
  ctx.strokeStyle='#4a3424';ctx.lineWidth=0.16*U;ctx.lineCap='round';
  [[-0.35,run],[0.32,-run]].forEach(l=>{ctx.beginPath();ctx.moveTo(l[0]*U,-0.4*U);ctx.lineTo((l[0]+l[1]/U)*U,0);ctx.stroke();});
  ctx.restore();
  ctx.save();ctx.font='800 '+Math.max(12,U*0.36)+'px sans-serif';ctx.textAlign='center';ctx.fillStyle='#ffb08a';
  ctx.fillText('🐻 곰',sx,sy-1.85*U);ctx.restore();
 } else {ctx.strokeStyle=w.hurt>0?'#a33':'#3d434d';ctx.lineWidth=0.13*U;ctx.lineCap='round';
 [[-0.32,run],[0.3,-run]].forEach(l=>{ctx.beginPath();ctx.moveTo(l[0]*U,-0.42*U);ctx.lineTo((l[0]+l[1]/U)*U,0);ctx.stroke();});
 ctx.fillStyle=w.hurt>0?'#7a3a3a':'#4a515c';ctx.beginPath();ctx.ellipse(0,-0.62*U,0.62*U,0.34*U,0,0,TAU);ctx.fill();
 ctx.fillStyle='#39404a';ctx.beginPath();ctx.moveTo(-0.58*U,-0.72*U);ctx.lineTo(-1.0*U,-0.45*U);ctx.lineTo(-0.55*U,-0.42*U);ctx.closePath();ctx.fill();
 ctx.fillStyle='#565f6b';ctx.beginPath();ctx.arc(0.62*U,-0.82*U,0.3*U,0,TAU);ctx.fill();
 ctx.beginPath();ctx.moveTo(0.45*U,-1.05*U);ctx.lineTo(0.52*U,-1.32*U);ctx.lineTo(0.68*U,-1.08*U);ctx.closePath();ctx.fill();
 ctx.fillStyle='#6b7480';ctx.beginPath();ctx.ellipse(0.92*U,-0.72*U,0.24*U,0.15*U,0,0,TAU);ctx.fill();
 ctx.fillStyle='#111';ctx.beginPath();ctx.arc(1.12*U,-0.76*U,0.05*U,0,TAU);ctx.fill();
 ctx.fillStyle=w.kind==='alpha'?'#ff5a5a':'#ffd34d';ctx.beginPath();ctx.arc(0.68*U,-0.88*U,0.045*U,0,TAU);ctx.fill();
 if(w.kind==='alpha'){ctx.font=(0.5*U)+'px sans-serif';ctx.fillText('👑',0.35*U,-1.35*U);}
 ctx.restore();
 if(w.kind==='alpha'){ctx.save();ctx.font='800 '+Math.max(12,U*0.36)+'px sans-serif';ctx.textAlign='center';ctx.fillStyle='#ffd34d';
  ctx.fillText('알파늑대',sx,sy-1.85*U);ctx.restore();}
 }
 if(w.hp<w.maxHp){ctx.fillStyle='rgba(0,0,0,.5)';rrPath(ctx,sx-0.5*U,sy-1.55*U,U,0.12*U,0.06*U);ctx.fill();
  ctx.fillStyle='#e5484d';rrPath(ctx,sx-0.5*U,sy-1.55*U,U*Math.max(0,w.hp/w.maxHp),0.12*U,0.06*U);ctx.fill();}}
function drawCultist(ctx,c){const U=view.PX,sx=projX(c.x, c.z),sy=projY(c.x, c.z),bob=Math.abs(Math.sin(c.walk))*0.08*U;
 drawGlowEll(ctx,glowRed,sx,sy-0.8*U,0.8*U,0.8*U,0.25);ctx.save();ctx.translate(sx,sy-bob);
 ctx.fillStyle=c.hurt>0?'#6e2430':'#2c2438';ctx.beginPath();ctx.moveTo(-0.42*U,0);ctx.lineTo(-0.3*U,-1.25*U);ctx.lineTo(0.3*U,-1.25*U);ctx.lineTo(0.42*U,0);ctx.closePath();ctx.fill();
 ctx.fillStyle='#171221';ctx.beginPath();ctx.arc(0,-1.38*U,0.34*U,0,TAU);ctx.fill();
 ctx.fillStyle='#e8d9c8';ctx.beginPath();ctx.ellipse(0,-1.34*U,0.2*U,0.24*U,0,0,TAU);ctx.fill();
 ctx.fillStyle='#c22';ctx.beginPath();ctx.arc(-0.07*U,-1.38*U,0.035*U,0,TAU);ctx.arc(0.07*U,-1.38*U,0.035*U,0,TAU);ctx.fill();
 ctx.strokeStyle='#241c30';ctx.lineWidth=0.16*U;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(0.3*U,-1.05*U);ctx.lineTo(0.62*U,-0.62*U);ctx.stroke();
 ctx.fillStyle='#ffb84d';ctx.beginPath();ctx.arc(0.66*U,-0.55*U,0.09*U,0,TAU);ctx.fill();ctx.restore();}
function drawChild(ctx){if(child.state==='none')return;const U=view.PX,sx=projX(child.x, child.z),sy=projY(child.x, child.z);
 const bob=child.state==='follow'?Math.abs(Math.sin(child.phase))*0.1*U:Math.sin(T*3)*0.04*U;
 ctx.save();ctx.translate(sx,sy-bob);ctx.fillStyle='#f2c94c';rrPath(ctx,-0.26*U,-0.85*U,0.52*U,0.55*U,0.14*U);ctx.fill();
 ctx.fillStyle='#f6cfae';ctx.beginPath();ctx.arc(0,-1.08*U,0.27*U,0,TAU);ctx.fill();
 ctx.fillStyle='#5a3a22';ctx.beginPath();ctx.arc(0,-1.2*U,0.28*U,Math.PI,TAU);ctx.fill();
 ctx.fillStyle='#222';ctx.beginPath();ctx.arc(-0.09*U,-1.06*U,0.035*U,0,TAU);ctx.arc(0.09*U,-1.06*U,0.035*U,0,TAU);ctx.fill();
 ctx.strokeStyle='#3a5a8a';ctx.lineWidth=0.15*U;ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(-0.14*U,-0.32*U);ctx.lineTo(-0.16*U,0);ctx.moveTo(0.14*U,-0.32*U);ctx.lineTo(0.16*U,0);ctx.stroke();ctx.restore();
 if(child.state==='cage'){ctx.save();ctx.translate(sx,sy);ctx.strokeStyle='#6b4a2a';ctx.lineWidth=0.09*U;
  for(let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(i*0.3*U,0);ctx.lineTo(i*0.3*U,-1.7*U);ctx.stroke();}
  ctx.beginPath();ctx.moveTo(-0.75*U,-1.7*U);ctx.lineTo(0.75*U,-1.7*U);ctx.moveTo(-0.75*U,-0.85*U);ctx.lineTo(0.75*U,-0.85*U);ctx.stroke();ctx.restore();
  ctx.save();ctx.font='800 '+Math.max(13,U*0.4)+'px sans-serif';ctx.textAlign='center';ctx.fillStyle='#ffe28a';
  ctx.fillText('🧒 구해줘!',sx,sy-2.05*U+Math.sin(T*4)*4);ctx.restore();}}
function drawFurniture(ctx){const U=view.PX;
 if(storedTotal()>0){const sx=projX(2.4,2.1),sy=projY(2.4,2.1);ctx.save();ctx.translate(sx,sy);
  ctx.fillStyle='rgba(0,0,0,0.28)';ctx.beginPath();ctx.ellipse(0,0.06*U,0.85*U,0.28*U,0,0,TAU);ctx.fill();
  ctx.fillStyle='#8a5f36';ctx.beginPath();ctx.moveTo(-0.72*U,-0.55*U);ctx.lineTo(0.72*U,-0.55*U);ctx.lineTo(0.52*U,0.02*U);ctx.lineTo(-0.52*U,0.02*U);ctx.closePath();ctx.fill();
  ctx.fillStyle='#a97847';ctx.fillRect(-0.76*U,-0.68*U,1.52*U,0.16*U);
  const icons=BAG_TYPES.filter(b=>storedOf(b[0])>0).map(b=>b[1]).slice(0,5).join('');
  ctx.font=(0.44*U)+'px sans-serif';ctx.textAlign='center';ctx.fillText(icons||'🧺',0,-0.72*U);
  ctx.font='800 '+Math.max(12,U*0.38)+'px sans-serif';ctx.fillStyle='#ffe2a0';
  ctx.fillText('🎒 보관 '+storedTotal()+'개',0,-1.3*U+Math.sin(T*4)*3);ctx.restore();}
 if(G.shelf){const sx=projX(-3.4, -1.6),sy=projY(-3.4, -1.6);ctx.save();ctx.translate(sx,sy);
  ctx.fillStyle='#6e4a2a';rrPath(ctx,-0.7*U,-1.5*U,1.4*U,1.5*U,0.06*U);ctx.fill();ctx.fillStyle='#8a5f36';
  [-1.45,-0.95,-0.45].forEach(y=>ctx.fillRect(-0.62*U,y*U,1.24*U,0.09*U));
  ctx.font=(0.42*U)+'px sans-serif';ctx.fillText('🪵🍓',-0.45*U,-1.02*U);ctx.fillText('⚙️🧺',-0.45*U,-0.52*U);ctx.restore();}
 if(G.bed){const sx=projX(3.5, -1.7),sy=projY(3.5, -1.7);ctx.save();ctx.translate(sx,sy);
  ctx.fillStyle='#5d3d22';rrPath(ctx,-1.0*U,-0.55*U,2.0*U,0.55*U,0.08*U);ctx.fill();
  ctx.fillStyle='#7fb2e5';rrPath(ctx,-0.95*U,-0.72*U,1.9*U,0.34*U,0.12*U);ctx.fill();
  ctx.fillStyle='#fff';rrPath(ctx,-0.9*U,-0.78*U,0.55*U,0.28*U,0.12*U);ctx.fill();
  ctx.fillStyle='#8a8f98';rrPath(ctx,-0.25*U,-0.7*U,1.15*U,0.3*U,0.1*U);ctx.fill();ctx.restore();}
 if(G.bench){const sx=projX(-3.2, 1.9),sy=projY(-3.2, 1.9);ctx.save();ctx.translate(sx,sy);
  ctx.fillStyle='#6e4a2a';rrPath(ctx,-0.85*U,-0.75*U,1.7*U,0.28*U,0.05*U);ctx.fill();
  ctx.fillRect(-0.75*U,-0.47*U,0.16*U,0.47*U);ctx.fillRect(0.6*U,-0.47*U,0.16*U,0.47*U);
  ctx.font=(0.5*U)+'px sans-serif';ctx.fillText('🔨',-0.25*U,-0.8*U);ctx.restore();}}
function drawShop(ctx){if(!shopHere())return;const U=view.PX,sx=projX(SHOP_POS.x, SHOP_POS.z),sy=projY(SHOP_POS.x, SHOP_POS.z);
 drawGlowEll(ctx,glowWarm,sx,sy-0.8*U,1.6*U,1.1*U,0.4+0.12*Math.sin(T*3));
 ctx.save();ctx.translate(sx,sy);
 ctx.fillStyle='#6e4a2a';rrPath(ctx,-1.1*U,-0.7*U,2.2*U,0.7*U,0.06*U);ctx.fill();
 ctx.fillStyle='#8a2f3a';ctx.beginPath();ctx.moveTo(-1.35*U,-1.55*U);ctx.lineTo(0,-2.15*U);ctx.lineTo(1.35*U,-1.55*U);ctx.lineTo(1.15*U,-1.35*U);ctx.lineTo(-1.15*U,-1.35*U);ctx.closePath();ctx.fill();
 ctx.fillStyle='#f2e3c8';for(let i=-2;i<=2;i++)ctx.fillRect(i*0.45*U-0.11*U,-1.62*U,0.22*U,0.3*U);
 ctx.font=(0.85*U)+'px sans-serif';ctx.textAlign='center';ctx.fillText('🦊',0,-0.72*U);
 ctx.font=(0.42*U)+'px sans-serif';ctx.fillText('🐾🐺🩹',0,-0.18*U);ctx.restore();
 ctx.save();ctx.font='800 '+Math.max(13,U*0.42)+'px sans-serif';ctx.textAlign='center';ctx.fillStyle='#ffe28a';
 ctx.fillText('🦊 모피상점',sx,sy-2.45*U+Math.sin(T*4)*4);ctx.restore();}
function drawGuideArrows(ctx){if(G.state!=='playing')return;const W=view.W,H=view.H;const marks=[];
 const dFire=Math.hypot(player.x,player.z);
 if(dFire>7)marks.push({x:0,z:0,ico:'🔥',col:'#ff9d3c',dist:Math.round(dFire)});   // 멀리서도 모닥불 방향 표시
 if(shopHere()&&Math.hypot(player.x-SHOP_POS.x,player.z-SHOP_POS.z)>9)marks.push({x:SHOP_POS.x,z:SHOP_POS.z,ico:'🦊',col:'#ffb0c8'});
 if(child.state==='cage')marks.push({x:child.x,z:child.z,ico:'🧒',col:'#ffd34d'});
 if(pbFriend.bellUntil>performance.now())marks.push({x:pbFriend.bellX,z:pbFriend.bellZ,ico:'🔔',col:'#ffd34d',dist:Math.round(Math.hypot(pbFriend.bellX-player.x,pbFriend.bellZ-player.z))});
 let bc=null,bd=1e9;for(const c of chests){if(c.opened)continue;const d=Math.hypot(c.x-player.x,c.z-player.z);if(d<bd){bd=d;bc=c;}}
 if(bc&&bd>14)marks.push({x:bc.x,z:bc.z,ico:'📦',col:'#ffb84d'});
 for(const m of marks){const sx=projX(m.x, m.z),sy=projY(m.x, m.z);if(sx>40&&sx<W-40&&sy>60&&sy<H-40)continue;
  const cx=clamp(sx,44,W-44),cy=clamp(sy,84,H-70),ang=Math.atan2(sy-H/2,sx-W/2);
  ctx.save();ctx.translate(cx,cy);ctx.rotate(ang);ctx.fillStyle=m.col;
  ctx.beginPath();ctx.moveTo(16,0);ctx.lineTo(-8,-10);ctx.lineTo(-8,10);ctx.closePath();ctx.fill();ctx.restore();
  ctx.save();ctx.font='800 20px sans-serif';ctx.textAlign='center';ctx.fillText(m.ico+(m.dist?' '+m.dist+'m':''),cx,cy-16);ctx.restore();}}

/* ---------- campfire ---------- */
function flameLayer(ctx, x, by, w, h, cols, ph) {
  const g = ctx.createRadialGradient(x, by - h * 0.30, Math.max(1, h * 0.04), x, by - h * 0.30, Math.max(2, h * 0.72));
  g.addColorStop(0, cols[0]); g.addColorStop(1, cols[1]);
  ctx.fillStyle = g;
  const tipX = x + Math.sin(T * 9 + ph) * w * 0.20;
  ctx.beginPath();
  ctx.moveTo(tipX, by - h);
  ctx.bezierCurveTo(x + w * 0.85, by - h * 0.55, x + w * 0.95, by - h * 0.10, x + w * 0.42, by);
  ctx.quadraticCurveTo(x, by + h * 0.10, x - w * 0.42, by);
  ctx.bezierCurveTo(x - w * 0.95, by - h * 0.10, x - w * 0.85, by - h * 0.55, tipX, by - h);
  ctx.closePath(); ctx.fill();
}

function drawCampfire(ctx) {
  const U = view.PX, SY = view.SY;
  const fx = projX(0, 0), fy = projY(0, 0);
  const lv = G.campLv;
  const glowRaw = fireGlow;
  const R = 0.98 + 0.05 * (lv - 1);
  const fl = (0.78 + 0.42 * glowRaw) * (1 + (lv - 1) * 0.08);

  // ash glow disc on the ground
  if (glowRaw > 0.05) drawGlowEll(ctx, glowEmber, fx, fy, 0.98 * U, 0.98 * U * SY, (0.22 + 0.46 * glowRaw) * (0.8 + 0.2 * Math.sin(T * 6.1)));

  // upgrade runes around the fire ring (Lv 2+)
  if (lv >= 2) {
    const nR = (lv - 1) * 3;
    for (let i = 0; i < nR; i++) {
      const a = (i / nR) * TAU + T * 0.15;
      const rx2 = (R + 0.34) * U;
      const x = fx + Math.cos(a) * rx2, y = fy + Math.sin(a) * rx2 * SY;
      const tw = 0.6 + 0.4 * Math.sin(T * 3.4 + i * 1.3);
      drawGlowEll(ctx, glowWarm, x, y, 0.34 * U, 0.34 * U * SY, 0.5 * tw);
      ctx.save(); ctx.translate(x, y); ctx.scale(1, SY); ctx.rotate(a + Math.PI / 4);
      ctx.fillStyle = 'rgba(255,214,140,' + (0.65 + 0.3 * tw).toFixed(2) + ')';
      const d = 0.10 * U;
      ctx.beginPath(); ctx.moveTo(0, -d); ctx.lineTo(d, 0); ctx.lineTo(0, d); ctx.lineTo(-d, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  const N = 9 + (lv - 1) * 2;
  for (let pass = 0; pass < 2; pass++) {
    if (pass === 1) {
      // teepee logs
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.3;
        const bx = fx + Math.cos(a) * 0.52 * U, by = fy + Math.sin(a) * 0.52 * U * SY;
        const tx = fx + Math.cos(a) * 0.10 * U, ty = fy - 0.62 * U;
        ctx.strokeStyle = i % 2 ? '#4a3222' : '#2e1e14';
        ctx.lineWidth = 0.15 * U;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,150,60,0.22)';
        ctx.lineWidth = 0.04 * U;
        ctx.beginPath(); ctx.moveTo(bx - 0.03 * U, by); ctx.lineTo(tx - 0.03 * U, ty); ctx.stroke();
      }
      ctx.restore();
      // ember bed
      if (glowRaw > 0.05) drawGlowEll(ctx, glowBright, fx, fy - 0.12 * U, 0.52 * U, 0.24 * U, 0.35 + 0.4 * glowRaw);
      // multi-layer flames
      if (glowRaw > 0.08) {
        const bx = fx, by = fy - 0.10 * U;
        const flickH = 0.86 + 0.20 * Math.sin(T * 12) + 0.06 * Math.sin(T * 31 + 0.7);
        const flickW = 0.92 + 0.08 * Math.sin(T * 7);
        const sway = 0.05 * Math.sin(T * 7.3) * U;
        flameLayer(ctx, bx + sway * 0.3, by, 0.64 * U * fl * flickW, 1.60 * U * fl * flickH, ['rgba(255,124,32,0.80)', 'rgba(255,64,8,0)'], 0.06);
        flameLayer(ctx, bx + sway * 0.6, by, 0.46 * U * fl * flickW, 1.24 * U * fl * flickH, ['rgba(255,182,72,0.92)', 'rgba(255,120,20,0)'], 0.05);
        flameLayer(ctx, bx + sway * 0.9, by, 0.29 * U * fl * flickW, 0.88 * U * fl * flickH, ['rgba(255,238,172,0.96)', 'rgba(255,190,70,0)'], 0.04);
        flameLayer(ctx, bx + sway * 1.1, by, 0.145 * U * fl * flickW, 0.52 * U * fl * flickH, ['rgba(255,252,235,0.98)', 'rgba(255,230,150,0)'], 0.0);
      }
    }
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU + 0.2;
      const wx = Math.cos(a) * R, wz = Math.sin(a) * R;
      if ((pass === 0) !== (wz <= 0)) continue;
      const sx = fx + wx * U, sy = fy + wz * U * SY;
      const sz = 0.85 + 0.3 * (((i * 37) % 10) / 10);
      ctx.fillStyle = '#3f454b';
      ctx.beginPath(); ctx.ellipse(sx, sy + 0.03 * U, 0.25 * U * sz, 0.17 * U * sz, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#6b7178';
      ctx.beginPath(); ctx.ellipse(sx - 0.03 * U, sy - 0.05 * U * sz, 0.20 * U * sz, 0.12 * U * sz, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,150,70,' + (0.16 + 0.32 * glowRaw).toFixed(2) + ')';
      ctx.beginPath(); ctx.ellipse(sx, sy - 0.08 * U * sz, 0.12 * U * sz, 0.06 * U * sz, 0, 0, TAU); ctx.fill();
    }
  }
}

/* ---------- 친구 캐릭터 ---------- */
function drawFriend(ctx){
  if(!pbFriend.connected) return;
  const U=view.PX, sx=projX(pbFriend.x, pbFriend.z), sy=projY(pbFriend.x, pbFriend.z);
  if(pbFriend.moving) pbFriend.walkT+=0.16;
  const fj = (pbFriend.jumpH || 0) * U, fsh = Math.max(0.45, 1 - (pbFriend.jumpH || 0) * 0.35);
  ctx.save(); ctx.beginPath(); ctx.ellipse(sx,sy,0.46*U*fsh,0.17*U*fsh,0,0,TAU); ctx.fillStyle='rgba(0,0,0,'+(0.36*fsh).toFixed(2)+')'; ctx.fill(); ctx.restore();
  const w=pbFriend.walkT, amp=pbFriend.moving?0.5:0;
  const pose={legL:Math.sin(w)*amp,legR:Math.sin(w+Math.PI)*amp,armL:Math.sin(w+Math.PI)*amp*0.7,armR:Math.sin(w)*amp*0.7,armLz:0.1,armRz:-0.1,eyeK:((T%3.7)<0.13)?0.12:1};
  const av=pbFriend.avatar||pbAvatar;
  const fYaw=pbFriend.facing-cam.yaw, fFace=Math.sin(fYaw)>=0?1:-1;
  const fBob=pbFriend.moving?Math.abs(Math.sin(w))*0.06*U:0, fTilt=pbFriend.moving?Math.sin(w)*0.04:0;
  if(window.PBAvatar&&av){
    if(!PBAvatar.drawChar3D(ctx,{id:av.char3d,x:sx,y:sy-fj,h:U*2.06,face:fFace,bob:fBob,tilt:fTilt})){
      PBAvatar.render(ctx,{avatar:av,x:sx,y:sy-fj,scale:U,yaw:fYaw,pitch:0.16,bob:fBob,pose:pose,idle:T,outline:'rgba(4,7,12,.55)',lineWidth:Math.max(0.7,U*0.017)});
    }
  }
  // nameplate + hp
  ctx.save(); ctx.font='700 '+Math.max(11,U*0.28)+'px sans-serif'; ctx.textAlign='center';
  const label=(pbFriend.down?'🩹 쓰러짐! ':'🤝 ')+pbFriend.name; const tw=ctx.measureText(label).width+14;
  ctx.fillStyle='rgba(0,0,0,.55)'; rrPath(ctx,sx-tw/2,sy-fj-2.25*U,tw,U*0.42,U*0.2); ctx.fill();
  ctx.fillStyle='#fff'; ctx.fillText(label,sx,sy-fj-1.95*U);
  ctx.fillStyle='rgba(255,255,255,.25)'; rrPath(ctx,sx-0.45*U,sy-fj-1.78*U,0.9*U,0.11*U,0.05*U); ctx.fill();
  ctx.fillStyle='#4ade80'; rrPath(ctx,sx-0.45*U,sy-fj-1.78*U,0.9*U*Math.max(0,Math.min(1,pbFriend.hp/100)),0.11*U,0.05*U); ctx.fill();
  ctx.restore();
}
/* ---------- player (짭블록스 공용 아바타) ---------- */
function drawPlayer(ctx) {
  const U = view.PX, SY = view.SY;
  const sx = projX(player.x, player.z), sy = projY(player.x, player.z);
  const P = player.pose;
  const jH = player.jumpH * U;
  lights.playerX = sx; lights.playerY = sy - jH - 0.92 * U;

  // ground contact shadow
  ctx.save();
  const shK = Math.max(0.45, 1 - player.jumpH * 0.35);
  ctx.beginPath(); ctx.ellipse(sx, sy, 0.46 * U * shK, 0.17 * U * shK, 0, 0, TAU);
  ctx.fillStyle = 'rgba(0,0,0,' + (0.36 * shK).toFixed(2) + ')'; ctx.fill();
  ctx.restore();

  const pose = {
    legL: (P.legL || 0) * 0.9, legR: (P.legR || 0) * 0.9,
    armL: P.armL || 0, armR: P.armR || 0, armLz: 0.10, armRz: -0.10
  };
  const pbA = pbAvatar || (window.PBAvatar ? PBAvatar.load() : null);
  const yawD = player.facing - cam.yaw;
  const faceD = Math.sin(yawD) >= 0 ? 1 : -1;
  const bobPx = (P.bob || 0) * U;
  const tiltD = (player.moving ? Math.sin(player.walkT) * 0.045 : Math.sin(T * 1.6) * 0.012) + (P.lean || 0) * 0.12;
  let spDrawn = false;
  if (window.PBAvatar && pbA) {
    /* 3D 스프라이트 캐릭터 — 좌우 반전 · 걷기 바운스 · 살짝 기울기 (안 오면 예전 블록으로) */
    spDrawn = PBAvatar.drawChar3D(ctx, { id: pbA.char3d, x: sx, y: sy - jH, h: U * 2.06, face: faceD, bob: bobPx, tilt: tiltD });
    if (!spDrawn) {
      pose.lean = P.lean || 0;
      pose.eyeK = ((T % 3.7 + (player.x + player.z) * 0.13) < 0.13) ? 0.12 : 1; /* 깜빡임 */
      PBAvatar.render(ctx, {
        avatar: pbA, x: sx, y: sy - jH, scale: U, yaw: yawD, pitch: 0.16,
        bob: bobPx, pose: pose, idle: T,
        outline: 'rgba(4,7,12,.55)', lineWidth: Math.max(0.7, U * 0.017)
      });
    }
  }

  // local character point -> screen (matches PBAvatar render yaw/pitch)
  const cyw = Math.cos(player.facing - cam.yaw), syw = Math.sin(player.facing - cam.yaw);
  const cp = Math.cos(0.16), sp = Math.sin(0.16);
  function localToScreen(lx, ly, lz) {
    const x1 = lx * cyw + lz * syw;
    const z1 = -lx * syw + lz * cyw;
    const y2 = ly * cp - z1 * sp;
    return { x: sx + x1 * U, y: sy - jH - y2 * U - (P.bob || 0) * U };
  }
  function handPos(side, ax, az) {
    const c = Math.cos(ax), s = Math.sin(ax);
    const offY = -0.66 * c, offZ = -0.66 * s;
    const xoff = Math.sin(az) * 0.66 * c;
    return localToScreen(side * 0.52 + xoff, 1.30 + Math.cos(az) * offY, offZ);
  }
  const sgn = faceD;
  /* 스프라이트를 그렸을 때: 손 위치를 그림의 미튼 손(±0.5U · 높이 0.68U)에 맞춘다 */
  function spriteHand(side) { return { x: sx + faceD * side * 0.52 * U, y: sy - jH - bobPx - 0.66 * U }; }

  // lantern (left hand)
  const lh = spDrawn ? spriteHand(-1) : handPos(-1, P.armL || 0, 0.10);
  const lit = (curNf > 0.3 || lanternBoost > 0);
  const lantX = lh.x, lantY = lh.y + 0.15 * U;
  lights.lanternX = lantX; lights.lanternY = lantY;
  ctx.save();
  ctx.translate(lantX, lantY);
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  rrPath(ctx, -0.12 * U, -0.14 * U, 0.24 * U, 0.34 * U, 0.05 * U); ctx.fill();
  ctx.strokeStyle = '#c8b28a'; ctx.lineWidth = Math.max(1, U * 0.035);
  ctx.beginPath(); ctx.moveTo(-0.07 * U, -0.24 * U); ctx.lineTo(-0.10 * U, -0.13 * U); ctx.moveTo(0.07 * U, -0.24 * U); ctx.lineTo(0.10 * U, -0.13 * U); ctx.stroke();
  ctx.strokeStyle = '#d6c39e'; ctx.lineWidth = Math.max(1.2, U * 0.045);
  rrPath(ctx, -0.12 * U, -0.13 * U, 0.24 * U, 0.33 * U, 0.045 * U); ctx.stroke();
  ctx.strokeStyle = 'rgba(240,225,195,.55)'; ctx.lineWidth = Math.max(0.8, U * 0.025);
  ctx.beginPath(); ctx.moveTo(-0.12 * U, 0.0); ctx.lineTo(0.12 * U, 0.0); ctx.moveTo(-0.12 * U, 0.11 * U); ctx.lineTo(0.12 * U, 0.11 * U); ctx.stroke();
  ctx.fillStyle = lit ? '#ffe2a2' : '#8b7a5e';
  rrPath(ctx, -0.065 * U, -0.05 * U, 0.13 * U, 0.20 * U, 0.035 * U); ctx.fill();
  if (lit) {
    ctx.fillStyle = 'rgba(255,248,220,.85)';
    ctx.beginPath(); ctx.moveTo(0, -0.02 * U); ctx.quadraticCurveTo(0.055 * U, 0.06 * U, 0, 0.11 * U); ctx.quadraticCurveTo(-0.055 * U, 0.06 * U, 0, -0.02 * U); ctx.fill();
  }
  ctx.restore();

  // weapon in right hand (하단 무기 목록에서 고른 무기)
  const rh = spDrawn ? spriteHand(1) : handPos(1, P.armR || 0, -0.10);
  ctx.save();
  ctx.translate(rh.x, rh.y);
  ctx.rotate((-(P.armR || 0) - 0.2) * 0.55 * sgn);
  const wpn = G.weapon;
  if (wpn === 'spear' || wpn === 'strongSpear') {
    const strong = wpn === 'strongSpear';
    ctx.fillStyle = strong ? '#7a4a1e' : '#6b4528';
    rrPath(ctx, -0.035 * U, -0.55 * U, 0.07 * U, 1.55 * U, 0.02 * U); ctx.fill();
    ctx.fillStyle = strong ? '#ffd35a' : '#d4dde7';
    ctx.beginPath();
    ctx.moveTo(-0.11 * U, 0.98 * U); ctx.lineTo(0, 1.38 * U); ctx.lineTo(0.11 * U, 0.98 * U); ctx.lineTo(0.04 * U, 0.90 * U); ctx.lineTo(-0.04 * U, 0.90 * U);
    ctx.closePath(); ctx.fill();
    if (strong) { ctx.fillStyle = 'rgba(255,211,90,.45)'; ctx.beginPath(); ctx.arc(0, 1.12 * U, 0.20 * U, 0, TAU); ctx.fill(); }
  } else if (wpn === 'pistol' || wpn === 'rifle' || wpn === 'strongGun') {
    const strong = wpn === 'strongGun', rifle = wpn === 'rifle';
    const len = strong ? 0.95 : rifle ? 1.05 : 0.52;
    ctx.rotate(1.15 * sgn);
    ctx.fillStyle = strong ? '#3a2a12' : '#2b2f38';
    rrPath(ctx, -0.05 * U, 0, 0.10 * U, len * U, 0.03 * U); ctx.fill();
    ctx.fillStyle = strong ? '#ffd35a' : '#596273';
    rrPath(ctx, -0.035 * U, (len - 0.10) * U, 0.07 * U, 0.14 * U, 0.02 * U); ctx.fill();
    ctx.fillStyle = '#4a3320';
    rrPath(ctx, -0.045 * U, -0.22 * U, 0.09 * U, 0.26 * U, 0.03 * U); ctx.fill();
    if (strong) { ctx.fillStyle = 'rgba(255,140,40,.55)'; ctx.beginPath(); ctx.arc(0, len * U, 0.16 * U, 0, TAU); ctx.fill(); }
  } else {
    ctx.fillStyle = '#6b4528';
    rrPath(ctx, -0.04 * U, -0.02 * U, 0.08 * U, 0.78 * U, 0.025 * U); ctx.fill();
    ctx.fillStyle = G.axeLv >= 3 ? '#ffd35a' : G.axeLv === 2 ? '#bfe3ff' : '#d4dde7';
    ctx.beginPath();
    ctx.moveTo(-0.05 * U, 0.66 * U); ctx.lineTo(0.26 * U, 0.60 * U); ctx.lineTo(0.32 * U, 0.88 * U); ctx.lineTo(0.20 * U, 1.00 * U); ctx.lineTo(-0.05 * U, 0.94 * U);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.40)';
    ctx.beginPath();
    ctx.moveTo(0.15 * U, 0.62 * U); ctx.lineTo(0.26 * U, 0.60 * U); ctx.lineTo(0.32 * U, 0.88 * U); ctx.lineTo(0.24 * U, 0.94 * U);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

/* ---------- shadow deer ---------- */
function drawStalker(ctx, s) {
  const U = view.PX, SY = view.SY;
  const sx = projX(s.x, s.z), sy = projY(s.x, s.z);
  const sc = smooth(s.spawnT) * (s.vanishing ? Math.max(0, s.fade) : 1);
  if (sc <= 0.015) return;
  const u = U;
  const sink = s.vanishing ? (1 - Math.max(0, s.fade)) * 1.2 * u : 0;
  const bob = 0.035 * u * Math.abs(Math.sin(s.walk * 1.15));
  const dirX = Math.sin(s.heading - cam.yaw), dirZ = Math.cos(s.heading - cam.yaw);
  const flip = dirX < -0.02 ? -1 : 1;
  const hunt = s.state === 'hunt';
  const amp = (s.state === 'hunt' || s.state === 'retreat' || s.state === 'title' || s.state === 'lurk') ? 0.40 : 0.06;

  ctx.save();
  ctx.translate(sx, sy + sink);
  ctx.scale(sc, sc);
  ctx.globalAlpha = clamp(sc, 0, 1);

  // dark mist aura
  drawGlowEll(ctx, glowBlueDark, 0, -0.95 * u, 2.0 * u, 1.55 * u, 0.30 + 0.08 * Math.sin(T * 2 + s.phase));

  ctx.save();
  ctx.scale(flip, 1);
  ctx.translate(0, -bob);

  // legs
  const legsX = [-0.42, -0.22, 0.26, 0.44];
  for (let i = 0; i < 4; i++) {
    const lx = legsX[i] * u, ph = i * 1.7 + s.phase;
    const ang = Math.sin(s.walk + ph) * amp * (i < 2 ? -1 : 1);
    ctx.save(); ctx.translate(lx, -1.02 * u); ctx.rotate(ang);
    ctx.fillStyle = '#07090f';
    rrPath(ctx, -0.075 * u, 0, 0.15 * u, 1.02 * u, 0.04 * u); ctx.fill();
    ctx.fillStyle = '#030408';
    rrPath(ctx, -0.09 * u, 0.90 * u, 0.18 * u, 0.13 * u, 0.04 * u); ctx.fill();
    ctx.restore();
  }

  // body
  ctx.fillStyle = '#0b0e15';
  ctx.beginPath(); ctx.ellipse(-0.05 * u, -1.28 * u, 0.60 * u, 0.33 * u, -0.05, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-0.48 * u, -1.26 * u, 0.32 * u, 0.36 * u, 0.15, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0.33 * u, -1.34 * u, 0.34 * u, 0.36 * u, -0.1, 0, TAU); ctx.fill();
  // rim light
  ctx.strokeStyle = hunt ? 'rgba(130,170,240,0.45)' : 'rgba(90,120,180,0.30)';
  ctx.lineWidth = 0.045 * u; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-0.68 * u, -1.42 * u); ctx.quadraticCurveTo(-0.1 * u, -1.62 * u, 0.42 * u, -1.58 * u); ctx.stroke();
  // tail
  ctx.fillStyle = '#080b11';
  ctx.beginPath(); ctx.moveTo(-0.72 * u, -1.3 * u); ctx.lineTo(-0.94 * u, -1.5 * u); ctx.lineTo(-0.78 * u, -1.16 * u); ctx.closePath(); ctx.fill();
  // neck
  ctx.fillStyle = '#0b0e15';
  ctx.save(); ctx.translate(0.44 * u, -1.5 * u); ctx.rotate(0.42 + dirX * 0.22);
  rrPath(ctx, -0.15 * u, -0.72 * u, 0.30 * u, 0.80 * u, 0.12 * u); ctx.fill();
  ctx.restore();

  // head
  const hx = (0.68 + dirX * 0.10) * u, hy = (-2.08 + dirZ * 0.03) * u;
  ctx.fillStyle = '#0b0e15';
  rrPath(ctx, hx - 0.20 * u, hy - 0.17 * u, 0.40 * u, 0.34 * u, 0.10 * u); ctx.fill();
  ctx.fillStyle = '#080b11';
  rrPath(ctx, hx + 0.14 * u, hy, 0.26 * u, 0.17 * u, 0.07 * u); ctx.fill();
  // ears
  ctx.beginPath(); ctx.moveTo(hx - 0.16 * u, hy - 0.12 * u); ctx.lineTo(hx - 0.34 * u, hy - 0.38 * u); ctx.lineTo(hx - 0.08 * u, hy - 0.2 * u); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx - 0.02 * u, hy - 0.16 * u); ctx.lineTo(hx - 0.02 * u, hy - 0.44 * u); ctx.lineTo(hx + 0.10 * u, hy - 0.18 * u); ctx.closePath(); ctx.fill();

  // antlers
  ctx.strokeStyle = '#2a3648'; ctx.lineCap = 'round';
  ctx.lineWidth = 0.050 * u;
  ctx.beginPath(); ctx.moveTo(hx + 0.06 * u, hy - 0.14 * u); ctx.lineTo(hx + 0.28 * u, hy - 0.62 * u); ctx.lineTo(hx + 0.32 * u, hy - 0.98 * u); ctx.stroke();
  ctx.lineWidth = 0.040 * u;
  ctx.beginPath(); ctx.moveTo(hx + 0.22 * u, hy - 0.50 * u); ctx.lineTo(hx + 0.05 * u, hy - 0.78 * u); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hx + 0.29 * u, hy - 0.72 * u); ctx.lineTo(hx + 0.50 * u, hy - 0.90 * u); ctx.stroke();
  ctx.lineWidth = 0.055 * u;
  ctx.beginPath(); ctx.moveTo(hx - 0.06 * u, hy - 0.14 * u); ctx.lineTo(hx - 0.12 * u, hy - 0.66 * u); ctx.lineTo(hx - 0.04 * u, hy - 1.08 * u); ctx.stroke();
  ctx.lineWidth = 0.045 * u;
  ctx.beginPath(); ctx.moveTo(hx - 0.11 * u, hy - 0.52 * u); ctx.lineTo(hx - 0.34 * u, hy - 0.78 * u); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hx - 0.10 * u, hy - 0.78 * u); ctx.lineTo(hx + 0.08 * u, hy - 1.02 * u); ctx.stroke();

  // eyes
  const ep = 0.72 + 0.28 * Math.sin(T * 5.1 + s.phase) + (hunt ? 0.2 : 0);
  const eyeA = clamp(ep, 0.3, 1) * clamp(s.spawnT * 1.4, 0, 1);
  const spread = (0.055 + 0.05 * Math.max(0, dirZ)) * u;
  const eyeX = hx + 0.14 * u + dirX * 0.08 * u;
  const eyeY = hy - 0.02 * u;
  ctx.fillStyle = '#e2f4ff';
  ctx.beginPath(); ctx.arc(eyeX - spread, eyeY, 0.052 * u, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(eyeX + spread, eyeY, 0.052 * u, 0, TAU); ctx.fill();
  // stage-space eye glow for the post-darkness bloom
  try {
    const m = ctx.getTransform(), d = view.dpr;
    const p1 = new DOMPoint(eyeX - spread, eyeY).matrixTransform(m);
    const p2 = new DOMPoint(eyeX + spread, eyeY).matrixTransform(m);
    eyeGlows.push({ x: p1.x / d, y: p1.y / d, a: eyeA }, { x: p2.x / d, y: p2.y / d, a: eyeA });
  } catch (e) {}

  ctx.restore(); // flip
  if (s.frozen > 0 && s.state !== 'retreat') {
    const fp = 0.5 + 0.5 * Math.sin(T * 14 + s.phase);
    ctx.save();
    ctx.strokeStyle = 'rgba(190,230,255,' + (0.5 + 0.4 * fp).toFixed(3) + ')'; ctx.lineWidth = 0.07 * u;
    ctx.beginPath(); ctx.ellipse(0, -1.05 * u, 1.0 * u, 0.30 * u, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(210,240,255,' + (0.55 + 0.35 * fp).toFixed(3) + ')';
    for (let i = 0; i < 3; i++) { const a = T * 2 + i * TAU / 3; ctx.beginPath(); ctx.arc(Math.cos(a) * 0.85 * u, -1.9 * u + Math.sin(a) * 0.22 * u, 0.055 * u, 0, TAU); ctx.fill(); }
    ctx.font = (0.62 * u) + 'px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('💡', 0, -2.8 * u - Math.sin(T * 8 + s.phase) * 0.05 * u);
    ctx.restore();
  }
  ctx.restore(); // translate/scale
}

/* ---------- burst particles ---------- */
function drawParticles(ctx) {
  const U = view.PX;
  for (const p of particles) {
    const k = clamp(1 - p.life / p.max, 0, 1);
    const sx = projX(p.x, p.z), sy = projY(p.x, p.z) - p.h * U;
    if (p.kind === 'wood') {
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(p.rot);
      ctx.fillStyle = '#c28a4c'; rrPath(ctx, -0.09 * U * k, -0.04 * U * k, 0.18 * U * k, 0.08 * U * k, 0.01 * U); ctx.fill();
      ctx.restore();
    } else if (p.kind === 'berry') {
      ctx.fillStyle = 'rgba(255,74,92,' + clamp(k + 0.2, 0, 1).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(sx, sy, 0.075 * U * Math.max(0.3, k), 0, TAU); ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = clamp(k + 0.15, 0, 1);
      ctx.fillStyle = '#a8e6ff';
      ctx.beginPath(); ctx.moveTo(sx, sy - 0.11 * U * k); ctx.lineTo(sx + 0.07 * U * k, sy); ctx.lineTo(sx, sy + 0.11 * U * k); ctx.lineTo(sx - 0.07 * U * k, sy); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(154,139,116,' + (0.55 * k).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(sx, sy, 0.12 * U * (1 + (1 - k) * 1.6), 0, TAU); ctx.fill();
    }
  }
}

/* ---------- tint + darkness + post light ---------- */
function drawTint(ctx) {
  const W = view.W, H = view.H;
  if (pal.mk > 0.005) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = pal.mk;
    ctx.fillStyle = 'rgb(' + Math.round(pal.mult[0]) + ',' + Math.round(pal.mult[1]) + ',' + Math.round(pal.mult[2]) + ')';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  if (pal.dk > 0.005) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = pal.dk;
    ctx.fillStyle = 'rgb(' + Math.round(pal.dusk[0]) + ',' + Math.round(pal.dusk[1]) + ',' + Math.round(pal.dusk[2]) + ')';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

function drawDarkness(ctx) {
  const W = view.W, H = view.H, U = view.PX, SY = view.SY;
  const a = curDarkA;
  if (a <= 0.01) return;
  const d = darkCtx;
  d.setTransform(view.dpr * DK_SCALE, 0, 0, view.dpr * DK_SCALE, 0, 0);
  d.globalCompositeOperation = 'source-over';
  d.globalAlpha = 1;
  d.clearRect(0, 0, W, H);
  d.fillStyle = 'rgba(' + Math.round(pal.dark[0]) + ',' + Math.round(pal.dark[1]) + ',' + Math.round(pal.dark[2]) + ',' + a.toFixed(3) + ')';
  d.fillRect(0, 0, W, H);
  d.globalCompositeOperation = 'destination-out';

  // --- campfire light carve (넓고 부드러운 가장자리로 주변 숲도 보이게) ---
  const fx = projX(0, 0), fy = projY(0, 0);
  const glowRaw = fireGlow;
  const R = ringRShown * U * (1.44 + 0.06 * (G.campLv - 1));
  const ca = clamp(0.30 + 0.70 * glowRaw, 0, 1);
  if (R > 2 && ca > 0.01) {
    d.save(); d.translate(fx, fy); d.scale(1, SY);
    const g = d.createRadialGradient(0, 0, R * 0.15, 0, 0, R);
    g.addColorStop(0, 'rgba(0,0,0,' + ca.toFixed(3) + ')');
    g.addColorStop(0.62, 'rgba(0,0,0,' + (ca * 0.97).toFixed(3) + ')');
    g.addColorStop(0.80, 'rgba(0,0,0,' + (ca * 0.70).toFixed(3) + ')');
    g.addColorStop(0.92, 'rgba(0,0,0,' + (ca * 0.32).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = g; d.beginPath(); d.arc(0, 0, R, 0, TAU); d.fill();
    d.restore();
  }

  // --- lantern glow + flashlight cone ---
  const nfk = clamp(curNf * 1.25, 0, 1);
  if (nfk > 0.02) {
    const lx = lights.lanternX || projX(player.x, player.z), ly = lights.lanternY || (projY(player.x, player.z) - 0.9 * U);
    const LR = (LANTERN_RANGE[G.lampLv - 1] || 7) * U * 1.04 * (1 + (lanternBoost > 0 ? 0.35 : 0));
    const la = Math.min(1, 0.80 * nfk + (lanternBoost > 0 ? 0.20 : 0));
    const g2 = d.createRadialGradient(lx, ly, LR * 0.08, lx, ly, LR);
    g2.addColorStop(0, 'rgba(0,0,0,' + la.toFixed(3) + ')');
    g2.addColorStop(0.5, 'rgba(0,0,0,' + (la * 0.82).toFixed(3) + ')');
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = g2; d.beginPath(); d.arc(lx, ly, LR, 0, TAU); d.fill();

    const fdx = Math.sin(player.facing - cam.yaw), fdz = Math.cos(player.facing - cam.yaw);
    const ang = Math.atan2(fdz * SY, fdx);
    const flK = flashOn ? 1 : 0.5;
    const len = LR * (1.42 + (lanternBoost > 0 ? 0.30 : 0)) * flK;
    const half = 0.46 + (lanternBoost > 0 ? 0.22 : 0) + 0.02 * Math.sin(T * 11);
    const ex = lx + Math.cos(ang) * len, ey = ly + Math.sin(ang) * len;
    const g3 = d.createLinearGradient(lx, ly, ex, ey);
    const la2 = Math.min(1, 0.90 * nfk * (flashOn ? 1 : 0.6) + (lanternBoost > 0 ? 0.10 : 0));
    g3.addColorStop(0, 'rgba(0,0,0,' + la2.toFixed(3) + ')');
    g3.addColorStop(0.55, 'rgba(0,0,0,' + (la2 * 0.72).toFixed(3) + ')');
    g3.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = g3;
    d.beginPath(); d.moveTo(lx, ly); d.arc(lx, ly, len, ang - half, ang + half); d.closePath(); d.fill();
  }

  // --- flash burst carve ---
  if (flashT > 0) {
    const k = 1 - flashT / FLASH_DUR;
    const fpx = projX(flashX, flashZ), fpy = projY(flashX, flashZ);
    const fs = (0.6 + k * flashRange) * U * 1.32;
    const fa = clamp((1 - k) * 0.92, 0, 1);
    if (fs > 2 && fa > 0.01) {
      const g4 = d.createRadialGradient(fpx, fpy, fs * 0.15, fpx, fpy, fs);
      g4.addColorStop(0, 'rgba(0,0,0,' + fa.toFixed(3) + ')');
      g4.addColorStop(0.7, 'rgba(0,0,0,' + (fa * 0.7).toFixed(3) + ')');
      g4.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = g4; d.beginPath(); d.arc(fpx, fpy, fs, 0, TAU); d.fill();
    }
  }

  // --- pickup glints carve small holes ---
  for (const p of pickups) {
    const px2 = projX(p.x, p.z), py2 = projY(p.x, p.z) - 0.42 * U;
    const pr = 1.0 * U;
    const gp = d.createRadialGradient(px2, py2, 1, px2, py2, pr);
    gp.addColorStop(0, 'rgba(0,0,0,0.62)');
    gp.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = gp; d.beginPath(); d.arc(px2, py2, pr, 0, TAU); d.fill();
  }

  d.globalCompositeOperation = 'source-over';
  ctx.drawImage(darkCanvas, 0, 0, W, H);
}

function drawPostLight(ctx) {
  const U = view.PX, SY = view.SY;
  const fx = projX(0, 0), fy = projY(0, 0);
  const glowRaw = fireGlow;
  const fdx = Math.sin(player.facing - cam.yaw), fdz = Math.cos(player.facing - cam.yaw);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // fire bloom (bleeds over the darkness edge)
  if (glowRaw > 0.05) {
    const flick = 0.9 + 0.08 * Math.sin(T * 9.7) + 0.06 * Math.sin(T * 17.3 + 2.1) + 0.035 * Math.sin(T * 29 + 0.7);
    const fl = (0.78 + 0.42 * glowRaw) * (1 + (G.campLv - 1) * 0.08);
    drawGlowEll(ctx, glowWarm, fx, fy - 0.75 * U, 2.9 * U * fl * flick, 2.2 * U * fl * flick, 0.14 + 0.16 * glowRaw);
    drawGlowEll(ctx, glowBright, fx, fy - 0.62 * U, 1.25 * U * fl * flick, 1.15 * U * fl * flick, 0.32 * glowRaw * flick);
  }

  // lantern + flashlight beam tint
  const nfk = clamp(curNf * 1.25, 0, 1);
  if (nfk > 0.02 || lanternBoost > 0) {
    const lx = lights.lanternX || projX(player.x, player.z), ly = lights.lanternY || (projY(player.x, player.z) - 0.9 * U);
    const boost = lanternBoost > 0 ? 1 : 0;
    const LR = (LANTERN_RANGE[G.lampLv - 1] || 7) * U * (1 + boost * 0.35);
    const ang = Math.atan2(fdz * SY, fdx);
    const flK2 = flashOn ? 1 : 0.5;
    const len = LR * (1.42 + boost * 0.30) * flK2;
    const half = 0.46 + boost * 0.22;
    const ex = lx + Math.cos(ang) * len, ey = ly + Math.sin(ang) * len;
    const g = ctx.createLinearGradient(lx, ly, ex, ey);
    const a0 = (0.10 + 0.20 * boost) * Math.max(nfk, boost ? 1 : 0) * (flashOn ? 1 : 0.55);
    g.addColorStop(0, 'rgba(255,222,164,' + a0.toFixed(3) + ')');
    g.addColorStop(0.55, 'rgba(255,214,150,' + (a0 * 0.55).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,210,140,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.arc(lx, ly, len, ang - half, ang + half); ctx.closePath(); ctx.fill();
    const ga = Math.min(1, 0.30 * nfk + 0.35 * boost);
    drawGlowEll(ctx, glowBright, lx, ly, (1.3 + boost * 1.1) * U, (1.3 + boost * 1.1) * U, ga);
  }

  // ambient embers
  for (let i = 0; i < EMBER_N; i++) {
    const e = emberData[i];
    if (e.h < 0) continue;
    const k = 1 - e.life / e.max;
    if (k <= 0) continue;
    const x = projX(e.x, e.z), y = projY(e.x, e.z) - e.h * U;
    const r = 0.15 * U * (0.7 + 0.3 * k);
    ctx.fillStyle = 'rgba(255,' + Math.round(150 + 70 * k) + ',70,' + ((0.35 + 0.65 * k) * (0.4 + 0.6 * glowRaw)).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }

  // fireflies (night)
  const ffk = sstep(0.22, 0.7, curNf);
  if (ffk > 0.02) {
    for (const f of fireflies) {
      const a = ffk * (0.25 + 0.75 * Math.max(0, Math.sin(T * 1.6 + f.ph)));
      if (a <= 0.03) continue;
      drawGlowEll(ctx, glowFirefly, projX(f.x, f.z), projY(f.x, f.z) - (0.3 + 0.15 * Math.sin(T * 0.9 + f.ph)) * U, 0.42 * U, 0.42 * U, 0.55 * a);
      ctx.fillStyle = 'rgba(235,255,170,' + (0.9 * a).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(projX(f.x, f.z), projY(f.x, f.z) - 0.3 * U, 0.045 * U, 0, TAU); ctx.fill();
    }
  }

  // shadow-deer eye bloom
  for (const g of eyeGlows) {
    drawGlowEll(ctx, glowBlue, g.x, g.y, 0.46 * U, 0.46 * U, 0.62 * g.a);
  }

  ctx.restore();
}

function drawFloats(ctx) {
  if (!floats.length) return;
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '800 13px Pretendard, system-ui, sans-serif';
  for (const f of floats) {
    const k = f.life / f.max;
    const a = clamp(1.35 - k * 1.35, 0, 1);
    const sx = projX(f.x, f.z) + (f.ox || 0), sy = projY(f.x, f.z) - f.h * view.PX;
    ctx.globalAlpha = a;
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.strokeText(f.text, sx, sy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, sx, sy);
  }
  ctx.restore();
}

function drawFog(ctx) {
  const W = view.W, H = view.H;
  const fa = pal.fog * 0.24;
  if (fa <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const f of fogs) {
    const x = f.x * W, y = (f.y + 0.02 * Math.sin(T * 0.3 + f.ph)) * H;
    const rx = f.rx * W, ry = f.ry * H;
    ctx.globalAlpha = fa * (0.65 + 0.35 * Math.sin(T * 0.25 + f.ph));
    ctx.drawImage(mistSpr, x - rx, y - ry, rx * 2, ry * 2);
  }
  ctx.restore();
}

/* ============================================================
   RENDER — assemble the frame
   ============================================================ */
const K_BGT = 1, K_ROCK = 2, K_TREE = 3, K_BUSH = 4, K_SCRAP = 5, K_PICK = 6, K_FIRE = 7, K_PLAYER = 8, K_STALKER = 9, K_CAMP = 10, K_FRIEND = 11, K_WILD = 12;
const drawList = [];
function pushDL(z, k, o) { drawList.push({ z, k, o }); }

function render() {
  const ctx = g2d, W = view.W, H = view.H, U = view.PX, SY = view.SY;
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, W, H);

  // 1) ground + ground-level lights
  drawGround(ctx);
  drawGroundLights(ctx);

  // 2) shadows
  for (const t of bgTrees) { /* far dark trees cast no visible shadow */ }
  for (const r of rocks) {
    const sx = projX(r.x, r.z), sy = projY(r.x, r.z);
    if (sx < -80 || sx > W + 80 || sy < -60 || sy > H + 60) continue;
    drawShadow(ctx, r.x, r.z, 0.42 * r.s, 0.4 * r.s, 0.42);
  }
  for (const t of trees) {
    if (t.falling > 0) continue;
    const sx = projX(t.x, t.z), sy = projY(t.x, t.z);
    if (sx < -200 || sx > W + 200 || sy < -380 || sy > H + 120) continue;
    drawShadow(ctx, t.x, t.z, 1.15 * t.s, 2.2 * t.s, 0.55);
  }
  for (const b of bushes) {
    const sx = projX(b.x, b.z), sy = projY(b.x, b.z);
    if (sx < -100 || sx > W + 100 || sy < -100 || sy > H + 80) continue;
    drawShadow(ctx, b.x, b.z, 0.76 * b.s, 0.7 * b.s, 0.48);
  }
  for (const s of scraps) {
    const sx = projX(s.x, s.z), sy = projY(s.x, s.z);
    if (sx < -100 || sx > W + 100 || sy < -100 || sy > H + 80) continue;
    drawShadow(ctx, s.x, s.z, 0.52, 0.42, 0.42);
  }
  for (const p of pickups) drawShadow(ctx, p.x, p.z, 0.26, 0.25, 0.36);
  for (const p of campProps) drawShadow(ctx, p.x, p.z, p.kind === 'wood' ? 0.56 : 0.72, 0.45, 0.45);
  for (const s of stalkers) {
    const sc = smooth(s.spawnT) * (s.vanishing ? Math.max(0, s.fade) : 1);
    if (sc > 0.05) drawShadow(ctx, s.x, s.z, 0.72 * sc, 1.3 * sc, 0.5 * clamp(sc, 0, 1));
  }
  drawShadow(ctx, player.x, player.z, 0.56, 1.1, 0.52);

  // 3) depth-sorted entities
  drawList.length = 0;
  for (const t of bgTrees) {
    const sx = projX(t.x, t.z), sy = projY(t.x, t.z);
    if (sx < -170 || sx > W + 170 || sy < -340 || sy > H + 60) continue;
    pushDL(depthOf(t.x, t.z), K_BGT, t);
  }
  for (const r of rocks) {
    const sx = projX(r.x, r.z), sy = projY(r.x, r.z);
    if (sx < -80 || sx > W + 80 || sy < -80 || sy > H + 60) continue;
    pushDL(depthOf(r.x, r.z), K_ROCK, r);
  }
  for (const t of trees) {
    const sx = projX(t.x, t.z), sy = projY(t.x, t.z);
    if (sx < -200 || sx > W + 200 || sy < -380 || sy > H + 120) continue;
    pushDL(depthOf(t.x, t.z), K_TREE, t);
  }
  for (const b of bushes) {
    const sx = projX(b.x, b.z), sy = projY(b.x, b.z);
    if (sx < -100 || sx > W + 100 || sy < -120 || sy > H + 80) continue;
    pushDL(depthOf(b.x, b.z), K_BUSH, b);
  }
  for (const s of scraps) {
    const sx = projX(s.x, s.z), sy = projY(s.x, s.z);
    if (sx < -100 || sx > W + 100 || sy < -100 || sy > H + 80) continue;
    pushDL(depthOf(s.x, s.z), K_SCRAP, s);
  }
  for (const p of pickups) pushDL(depthOf(p.x, p.z), K_PICK, p);
  for (const p of campProps) pushDL(depthOf(p.x, p.z), K_CAMP, p);
  pushDL(depthOf(0, 0), K_FIRE, null);
  pushDL(depthOf(player.x, player.z), K_PLAYER, null);
  if (pbFriend.connected) pushDL(depthOf(pbFriend.x, pbFriend.z), K_FRIEND, null);
  for (const s of stalkers) pushDL(depthOf(s.x, s.z), K_STALKER, s);
  for (const sh of shelters) pushDL(depthOf(sh.x, sh.z)-0.6, K_WILD, {f:drawShelter,o:sh});
  for (const c of chests) pushDL(depthOf(c.x, c.z), K_WILD, {f:drawChest,o:c});
  for (const o of irons) pushDL(depthOf(o.x, o.z), K_WILD, {f:drawIron,o});
  for (const r of rabbits) pushDL(depthOf(r.x, r.z), K_WILD, {f:drawRabbit,o:r});
  for (const w of wolves) pushDL(depthOf(w.x, w.z), K_WILD, {f:drawWolf,o:w});
  for (const c of cultists) pushDL(depthOf(c.x, c.z), K_WILD, {f:drawCultist,o:c});
  if (child.state!=='none') pushDL(depthOf(child.x, child.z), K_WILD, {f:(c)=>drawChild(c),o:null});
  pushDL(depthOf(0, -1.6), K_WILD, {f:(c)=>drawFurniture(c),o:null});
  if (shopHere()) pushDL(depthOf(SHOP_POS.x, SHOP_POS.z), K_WILD, {f:(c)=>drawShop(c),o:null});

  drawList.sort((a, b) => a.z - b.z);
  eyeGlows.length = 0;
  for (const e of drawList) {
    switch (e.k) {
      case K_BGT: drawBgTree(ctx, e.o); break;
      case K_ROCK: drawRock(ctx, e.o); break;
      case K_TREE: drawTree(ctx, e.o); break;
      case K_BUSH: drawBush(ctx, e.o); break;
      case K_SCRAP: drawScrap(ctx, e.o); break;
      case K_PICK: drawPickup(ctx, e.o); break;
      case K_CAMP: drawCampProp(ctx, e.o); break;
      case K_FIRE: drawCampfire(ctx); break;
      case K_PLAYER: drawPlayer(ctx); break;
      case K_FRIEND: drawFriend(ctx); break;
      case K_STALKER: drawStalker(ctx, e.o); break;
      case K_WILD: e.o.f(ctx, e.o.o); break;
    }
  }

  drawDragItem(ctx);
  // 4) burst particles + 총알 궤적
  drawParticles(ctx);
  for (let i=shots.length-1;i>=0;i--){const sh=shots[i];sh.life-=0.016;if(sh.life<=0){shots.splice(i,1);continue;}
    ctx.save();ctx.strokeStyle='rgba(255,230,150,'+(sh.life/0.14).toFixed(2)+')';ctx.lineWidth=3;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(projX(sh.x1, sh.z1),projY(sh.x1, sh.z1)-0.9*U);ctx.lineTo(projX(sh.x2, sh.z2),projY(sh.x2, sh.z2)-0.6*U);ctx.stroke();ctx.restore();}

  // 5) temperature tint (dusk / night multiply)
  drawTint(ctx);

  // 6) darkness with carved light
  drawDarkness(ctx);

  // 7) light blooms, eyes, fireflies, embers, floating text, fog
  drawPostLight(ctx);
  drawGuideArrows(ctx);
  if(pbFriend.bellUntil>performance.now()){const bx=projX(pbFriend.bellX,pbFriend.bellZ),by=projY(pbFriend.bellX,pbFriend.bellZ);
   ctx.save();ctx.strokeStyle='rgba(255,211,77,'+(0.55+0.4*Math.sin(T*6)).toFixed(2)+')';ctx.lineWidth=4;
   ctx.beginPath();ctx.ellipse(bx,by,(1.1+0.25*Math.sin(T*6))*U,(0.55+0.12*Math.sin(T*6))*U,0,0,TAU);ctx.stroke();
   ctx.font='800 30px sans-serif';ctx.textAlign='center';ctx.fillText('🔔',bx,by-2.3*U+Math.sin(T*7)*6);
   ctx.font='800 15px sans-serif';ctx.fillStyle='#ffe28a';ctx.fillText('친구 여기!',bx,by-1.85*U+Math.sin(T*7)*6);ctx.restore();}
  drawFloats(ctx);
  drawFog(ctx);
}

/* ============================================================
   MAIN LOOP
   ============================================================ */
let lastT = performance.now();
let _frameErrAt = 0;

/* 지도: 모닥불·아이·상자·상점·내 위치 */
(function(){
 const stageEl=document.getElementById('app')||document.body; /* 무대(#app) 안에 넣어 회전(가로/세로)해도 조작 버튼과 겹치지 않게 */
 const bell=document.createElement('button');bell.textContent='🔔 벨';bell.id='bellBtn';
 bell.style.cssText='position:absolute;left:16px;bottom:184px;z-index:61;border:0;border-radius:999px;background:rgba(180,120,10,.9);color:#fff;font-weight:900;padding:9px 14px;font-size:14px';
 stageEl.appendChild(bell);
 let bellCd=0;
 bell.onclick=()=>{const now=performance.now();if(now<bellCd)return;bellCd=now+2500;
  try{initAudio();sfx.bell();}catch(e){}
  if(pbFriend.connected){pbNetSend({type:'forest_bell',x:+player.x.toFixed(2),z:+player.z.toFixed(2)});
   showToast('🔔 벨 울렸다! 친구 화면에 내 위치 화살표가 떠','gold big',2600);}
  else showToast('🔔 친구랑 연결되면 벨로 내 위치를 알려줄 수 있어','warn big',2600);};
 const btn=document.createElement('button');btn.textContent='🗺️ 지도';
 btn.style.cssText='position:absolute;left:16px;bottom:138px;z-index:60;border:0;border-radius:999px;background:rgba(0,0,0,.65);color:#fff;font-weight:900;padding:9px 12px;font-size:14px';
 const cv=document.createElement('canvas');cv.width=220;cv.height=220;
 cv.style.cssText='position:absolute;left:14px;bottom:232px;z-index:60;width:150px;height:150px;border-radius:16px;background:rgba(8,20,14,.88);border:2px solid rgba(255,255,255,.35);display:none';
 stageEl.appendChild(btn);stageEl.appendChild(cv);
 btn.onclick=()=>{cv.style.display=cv.style.display==='none'?'block':'none';};
 setInterval(()=>{
   if(cv.style.display==='none')return;
   const c=cv.getContext('2d');c.clearRect(0,0,220,220);
   const m=(x,z)=>[110+x/WORLD_R*100,110+z/WORLD_R*100];
   c.strokeStyle='rgba(255,255,255,.35)';c.beginPath();c.arc(110,110,100,0,7);c.stroke();
   const dot=(x,z,ico)=>{const [a,b]=m(x,z);c.font='16px sans-serif';c.textAlign='center';c.fillText(ico,a,b+5);};
   shelters.forEach(o=>dot(o.x,o.z,o.kind==='cabin'?'🏠':'⛺'));
   chests.filter(o=>!o.opened).forEach(o=>dot(o.x,o.z,'📦'));
   if(child.state==='cage')dot(child.x,child.z,'🧒');
   if(shopHere())dot(SHOP_POS.x,SHOP_POS.z,'🦊');
   dot(0,0,'🔥');if(pbFriend.connected)dot(pbFriend.x,pbFriend.z,'🤝');
   if(pbFriend.bellUntil>performance.now())dot(pbFriend.bellX,pbFriend.bellZ,'🔔');
   dot(player.x,player.z,'🧑');
   c.fillStyle='#fff';c.font='bold 11px sans-serif';c.fillText('🔥모닥불 🏠오두막 ⛺텐트 📦상자 🔔벨',110,214);
 },300);
})();
function frame(now) {
  requestAnimationFrame(frame);
  if (pbPaused) { lastT = now; try { render(); } catch (e) {} return; }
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
    updateWild(dt);
    updateAmbient(dt);
    updateCamera(dt);
    render();
    if (G.state !== 'title') { updateHUD(); updateQuickPills(); }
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
  spawnStalker(0, 2, -1.25);
  spawnStalker(1, 2, -1.92);
  $('bestBadge').textContent = bestNight > 0 ? '최고 기록 · ' + bestNight + '일 생존' : '첫 도전';
  $('bestBadge').classList.toggle('fresh', bestNight > 0);
  $('muteBtn').textContent = muted ? '🔇' : '🔊';
  $('hud').classList.add('hide');
  $('endScreen').classList.remove('show');
  $('titleScreen').classList.add('show');
  player.x = 1.75; player.z = -2.7; player.facing = 0.04;
  G.state = 'title';
  resize();
  snapCamera();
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
  G, player, stalkers, wolves, cultists, trees, bushes, scraps, pickups, floats, rocks, bgTrees, orient: ORIENT, stagePoint, cam, input, spawnWolf, spawnCultist, damagePlayer, keepOutOfRing, ringRadius, doFlash, stalkerLitByFlashlight, quickHandlers, drag: () => dragItem, flashState: () => flashOn, toggleFlash, hotbarKeys, robloxSlotTap,
  pbSetPaused, pbExitToHub, paused: () => pbPaused, avatar: () => pbAvatar,
  inputState() { return { joySrc, joyId, actHeld: input.actHeld, mx: input.mx, mz: input.mz, joyActive: el.joy.classList.contains('active'), jumpH: player.jumpH, yaw: cam.yaw, hasJumpBtn: !!jumpBtnEl, hasActBtn: !!document.getElementById('actBtn'), hasBagDropBtn: !!document.getElementById('bagDropBtn') }; },
  doJump, swingAny, openChest, chests,
  corridorTrees() { return trees.filter(t => t.x > -4.4 && t.x < 4.6 && t.z > 5.0 && t.z < 13.0).length; },
  start: startGame,
  setTod(t) { G.cycleT = t; },
  addRes(w, b, s) { G.wood += w || 0; G.berry += b || 0; G.scrap += s || 0; },
  jumpTo(x, z) { player.x = x; player.z = z; player.vx = 0; player.vz = 0; snapCamera(); },
  nearestTree() { let best = null, bd = 1e9; for (const t of trees) { const d = Math.hypot(t.x - player.x, t.z - player.z); if (d < bd) { bd = d; best = t; } } return best; },
  nearestBush() { let best = null, bd = 1e9; for (const b of bushes) { if (!b.hasBerries) continue; const d = Math.hypot(b.x - player.x, b.z - player.z); if (d < bd) { bd = d; best = b; } } return best; },
  nearestScrap() { let best = null, bd = 1e9; for (const s of scraps) { const d = Math.hypot(s.x - player.x, s.z - player.z); if (d < bd) { bd = d; best = s; } } return best; },
  spawnStalkersNow() { const c = 1 + Math.floor(G.night / 5); for (let i = 0; i < c; i++) { const s = spawnStalker(i, c); s.x = Math.cos(s.orbitAngle) * 12; s.z = Math.sin(s.orbitAngle) * 12; } },
  info() {
    return {
      state: G.state, night: G.night, phase: G.phase, cycleT: +G.cycleT.toFixed(3), hp: +G.hp.toFixed(1), fuel: +G.fuel.toFixed(1),
      wood: G.wood, berry: G.berry, scrap: G.scrap, campLv: G.campLv, lampLv: G.lampLv,
      trees: trees.length, bushes: bushes.length, scraps: scraps.length, stalkers: stalkers.length, best: bestNight, iron:G.iron, storedIron:G.storedIron, hunger:Math.round(G.hunger), bandage:G.bandage, weapon:G.weapon, axeLv:G.axeLv, bagLv:G.bagLv, bag:carried()+'/'+bagCap(), stored:Object.assign({},G.stored,{iron:G.storedIron}), storedTotal:storedTotal(), shop:shopHere(), nextShop:nextShopItem(), guards:childGuardsLeft(), down:G.down, meat:G.meat, pelt:G.pelt, foot:G.foot, rescued:G.rescued, chests:chests.length,shelters:shelters.length,worldR:WORLD_R,bell:pbFriend.bellUntil>performance.now(), wolves:wolves.length, rabbits:rabbits.length, cultists:cultists.length, child:child.state, shelf:G.shelf, bed:G.bed,
      nf: +curNf.toFixed(2), darkA: +curDarkA.toFixed(2), ctx: g2d ? '2d' : 'none', W: view.W, H: view.H, px: +view.PX.toFixed(1),
      rot: ORIENT.rot, land: ORIENT.land, webgl: false, jumpH: +player.jumpH.toFixed(2), yaw: +cam.yaw.toFixed(2)
    };
  }
};
})();
