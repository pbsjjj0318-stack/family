'use strict';
/* =====================================================================
   스카이 오비 — 무한 타워 (SKY OBBY · INFINITE TOWER)
   100% HTML5 Canvas 2D(getContext('2d')) 소프트웨어 렌더러.
   WebGL 없음 · Three.js 없음 · 외부 요청 없음 (완전 오프라인).
   절차적 무한 층 생성 + 9가지 테마 + 9종 장치(발판) 순환.
   ===================================================================== */
(function(){
  // ===================================================================
  // 1. CONFIG
  // ===================================================================
  const PHYS = {
    MOVE_SPEED: 7.0,     // units / s
    JUMP_VEL: 11.2,      // units / s — 짧고 또렷한 점프 (구 11.5)
    GRAVITY: 42.0,       // units / s^2 — 체공 시간을 줄인 빠른 낙하 (구 30.0)
    SPRING_VEL: 22.0,    // spring pad launch velocity (구 19.0)
    JUMP_CUT: 0.66,      // 점프 버튼을 일찍 떼면 남은 상승 속도에 곱하는 배수 (가변 점프 — 슥 떼면 짧은 홉, 꾹 누르면 기본 점프)
    JUMP_CUT_MIN_VY: 2.0,// 이보다 느리면 컷해도 티가 안 나므로 그냥 둔다
    RADIUS: 0.36,        // player cylinder radius
    HEIGHT: 1.78,        // player collider height
    COYOTE: 0.12,        // coyote time (s)
    BUFFER: 0.12,        // jump buffer (s)
    ICE_ACCEL: 22.0,     // 얼음 발판 가속 (u/s^2)
    ICE_DECEL: 8.5       // 얼음 발판 감속 (u/s^2)
  };
  PHYS.JUMP_HEIGHT   = (PHYS.JUMP_VEL * PHYS.JUMP_VEL) / (2 * PHYS.GRAVITY);
  PHYS.JUMP_TIME     = (2 * PHYS.JUMP_VEL) / PHYS.GRAVITY;
  PHYS.JUMP_DIST     = PHYS.MOVE_SPEED * PHYS.JUMP_TIME;
  PHYS.SPRING_HEIGHT = (PHYS.SPRING_VEL * PHYS.SPRING_VEL) / (2 * PHYS.GRAVITY);
  PHYS.SPRING_TIME   = (2 * PHYS.SPRING_VEL) / PHYS.GRAVITY;
  PHYS.SPRING_DIST   = PHYS.MOVE_SPEED * PHYS.SPRING_TIME;

  function jumpReachNormal(dh){
    if(dh > PHYS.JUMP_HEIGHT) return -1;
    const v = PHYS.JUMP_VEL, g = PHYS.GRAVITY;
    return PHYS.MOVE_SPEED * (v + Math.sqrt(Math.max(0, v * v - 2 * g * dh))) / g;
  }
  function jumpReachSpring(dh){
    if(dh > PHYS.SPRING_HEIGHT) return -1;
    const v = PHYS.SPRING_VEL, g = PHYS.GRAVITY;
    return PHYS.MOVE_SPEED * (v + Math.sqrt(Math.max(0, v * v - 2 * g * dh))) / g;
  }

  const STORE_KEYS = { infBest: 'obby_inf_best', muted: 'obby_muted' };
  const store = {
    get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } },
    set(k, v){ try { localStorage.setItem(k, String(v)); } catch(e){} }
  };

  // ===================================================================
  // 2. UTILITIES
  // ===================================================================
  function clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
  function smoothstep(a, b, x){ const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function rng(seed){
    let a = seed >>> 0;
    return function(){
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hexRgb(hex){ const n = parseInt(hex.slice(1), 16); return [ (n >> 16) & 255, (n >> 8) & 255, n & 255 ]; }
  function rgba(hex, a){ const c = hexRgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function mixc(a, b, t){ return [ a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t ]; }
  function mulc(a, f){ return [ a[0] * f, a[1] * f, a[2] * f ]; }
  function cssArr(c, a){
    const r = c[0] < 0 ? 0 : (c[0] > 255 ? 255 : c[0] | 0);
    const g = c[1] < 0 ? 0 : (c[1] > 255 ? 255 : c[1] | 0);
    const b = c[2] < 0 ? 0 : (c[2] > 255 ? 255 : c[2] | 0);
    return a === undefined ? 'rgb(' + r + ',' + g + ',' + b + ')' : 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }
  function lerpAngle(a, b, t){
    let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    return a + d * t;
  }
  function fmtTime(ms){
    const t = Math.max(0, ms);
    const m = Math.floor(t / 60000), s = Math.floor((t % 60000) / 1000), d = Math.floor((t % 1000) / 100);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + d;
  }

  const $ = (id) => document.getElementById(id);
  const canvas = $('c');
  const g2d = canvas.getContext('2d');
  const fadeEl = $('fade');
  const hudEl = $('hud');
  const titleEl = $('titleScreen');
  const timerEl = $('timer');
  const floorNumEl = $('floorNum');
  const stageNameEl = $('stageName');
  const cpFillEl = $('cpFill');
  const cpLabelEl = $('cpLabel');
  const bestNumEl = $('bestNum');
  const deathNumEl = $('deathNum');
  const bestChipEl = $('bestChip');
  const zoneBannerEl = $('zoneBanner');
  const bestBadgeEl = $('bestBadge');
  const btnSound = $('btnSound');
  const btnReset = $('btnReset');
  const btnStart = $('btnStart');
  const orientBtn = $('orientBtn');

  // ===================================================================
  // 2.5 ORIENTATION: 자동 가로 무대 (세로 창이면 #app을 90° 회전)
  // ===================================================================
  const K_ORIENT = 'obby_orient';      // 'land' | 'port' — 기본(없음)은 가로
  let orientPref = null;
  try {
    const forced = window.__pbGameOrient;
    const o = localStorage.getItem(K_ORIENT);
    if(forced === 'land' || forced === 'port') orientPref = forced;
    else if(o === 'land' || o === 'port') orientPref = o;
  } catch(e){}
  const ORIENT = { vw: 0, vh: 0, w: 0, h: 0, rot: 0, land: true };
  function applyOrientation(){
    const vw = Math.max(1, window.innerWidth), vh = Math.max(1, window.innerHeight);
    const vpLand = vw >= vh;
    const land = orientPref !== 'port';
    let rot = 0;
    if(land && !vpLand) rot = 90;            // 세로 창 → 무대를 시계 방향 90° 회전
    else if(!land && vpLand) rot = -90;      // 가로 창에서 세로 선택 → 반시계 방향 90°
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
    if(orientBtn){
      const label = land ? '세로' : '가로';
      if(orientBtn.textContent !== label) orientBtn.textContent = label;
      orientBtn.setAttribute('aria-label', land ? '세로 화면으로 전환' : '가로 화면으로 전환');
    }
    return ORIENT;
  }
  function stagePoint(cx, cy){
    if(ORIENT.rot === 90) return { x: cy, y: ORIENT.vw - cx };
    if(ORIENT.rot === -90) return { x: ORIENT.vh - cy, y: cx };
    return { x: cx, y: cy };
  }
  function stageAspect(){ return (ORIENT.w > 0 && ORIENT.h > 0) ? ORIENT.w / ORIENT.h : (window.innerWidth / Math.max(1, window.innerHeight)); }
  function fovFor(aspect){ return aspect < 0.72 ? 60 : (aspect >= 1.85 ? 53 : 50); }

  /* ---------- 짭블록스 공용 아바타 (pb_avatar) ---------- */
  let pbAvatar = (window.PBAvatar ? window.PBAvatar.load() : null);
  function pbApplyAvatar(a){
    if(!window.PBAvatar) return;
    pbAvatar = window.PBAvatar.normalize(a);
    if(pbPaused) pbDrawMiniAvatar();
  }
  window.addEventListener('message', function(e){
    const d = e && e.data; if(!d || typeof d !== 'object') return;
    if(d.type === 'pb_avatar') pbApplyAvatar(d.avatar);
    else if(d.type === 'pb_orient' && (d.mode === 'land' || d.mode === 'port')){ orientPref = d.mode; try { onResize(); } catch(err){} }
  });
  window.addEventListener('storage', function(e){ if(e.key === 'pb_avatar' && window.PBAvatar) pbApplyAvatar(PBAvatar.load()); });

  // ===================================================================
  // 2.6 ERROR REPORTING / EARLY TAP BINDING
  // ===================================================================
  let booted = false, fatalMsg = '';
  function showErrToast(msg){
    try{
      let t = document.getElementById('errToast');
      if(!t){ t = document.createElement('div'); t.id = 'errToast'; t.setAttribute('role', 'status'); (document.getElementById('app') || document.body).appendChild(t); }
      t.textContent = msg; t.classList.add('show');
      clearTimeout(t._h); t._h = setTimeout(function(){ t.classList.remove('show'); }, 5000);
    }catch(e){}
  }
  function showFatal(msg){
    if(msg) fatalMsg = msg;
    try{
      let b = document.getElementById('fatalBanner');
      if(!b){ b = document.createElement('div'); b.id = 'fatalBanner'; b.setAttribute('role', 'alert'); (document.getElementById('app') || document.body).appendChild(b); }
      b.innerHTML = '';
      const main = document.createElement('div'); main.textContent = fatalMsg || '게임을 시작하지 못했어요.';
      const sub = document.createElement('small'); sub.textContent = '앱을 완전히 껐다가 다시 열어 주세요.';
      b.appendChild(main); b.appendChild(sub); b.classList.add('show');
      titleEl.classList.add('hide');
    }catch(e){}
  }
  window.addEventListener('error', function(ev){
    try{
      const m = (ev && (ev.message || (ev.error && ev.error.message))) || '알 수 없는 오류';
      showErrToast('오류가 났어요: ' + String(m).slice(0, 120));
    }catch(e){}
  });
  window.addEventListener('unhandledrejection', function(ev){
    try{
      const r = ev && ev.reason; const m = (r && (r.message || r)) || '알 수 없는 오류';
      showErrToast('오류가 났어요: ' + String(m).slice(0, 120));
    }catch(e){}
  });
  /* click + pointerup + touchend 를 350ms 중복 방지로 묶은 탭 핸들러 */
  function bindTap(el, fn){
    if(!el) return;
    let last = 0;
    function go(ev){
      const now = (window.performance && performance.now) ? performance.now() : Date.now();
      if(now - last < 350) return;
      last = now;
      try { fn(ev); } catch(err){ showErrToast('오류가 났어요: ' + String((err && err.message) || err).slice(0, 120)); }
    }
    el.addEventListener('click', go);
    el.addEventListener('pointerup', function(e){ if(e.pointerType === 'mouse' && e.button !== 0) return; go(e); });
    el.addEventListener('touchend', go, { passive: true });
  }

  bindTap(btnStart, function(){
    if(!booted){ showFatal(fatalMsg || '게임을 준비하지 못했어요.'); return; }
    startRun();
  });
  bindTap(btnReset, function(){ if(booted && state.name === 'playing' && !state.dead){ try{ Sound.init(); }catch(e){} killPlayer('reset'); } });
  bindTap(btnSound, function(){
    if(!booted) return;
    try { Sound.init(); } catch(e){}
    saved.muted = !saved.muted; Sound.setMuted(saved.muted);
    store.set(STORE_KEYS.muted, saved.muted ? '1' : '0');
    updateSoundBtn();
    if(!saved.muted) Sound.ui();
  });
  bindTap(orientBtn, function(){
    orientPref = ORIENT.land ? 'port' : 'land';
    try { localStorage.setItem(K_ORIENT, orientPref); } catch(e){}
    try { if(booted){ Sound.init(); Sound.ui(); } } catch(e){}
    onResize();
  });

  /* ============================================================
     짭블록스 — 로블록스식 인게임 메뉴(≡) · 일시정지 · 나가기
     ============================================================ */
  let pbPaused = false;
  function pbDrawMiniAvatar(){
    const cv = document.getElementById('pbPauseAvatar'); if(!cv || !window.PBAvatar) return;
    const w = cv.clientWidth || 58, h = cv.clientHeight || 58;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.round(w * dpr), ch = Math.round(h * dpr);
    if(cv.width !== cw || cv.height !== ch){ cv.width = cw; cv.height = ch; }
    const x = cv.getContext('2d'); if(!x) return;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.clearRect(0, 0, w, h);
    const sc = Math.min(w / 2.5, h / 2.15);
    const feet = h * 0.965;
    const avt = pbAvatar || (window.PBAvatar ? PBAvatar.load() : null);
    if (avt && PBAvatar.drawChar3DHead(x, avt.char3d, w * 0.5, h * 0.54, Math.min(w, h) * 1.06)) return;
    PBAvatar.render(x, { avatar: avt, x: w * 0.5, y: feet, scale: sc, yaw: 0.38, pitch: 0.10, outline: 'rgba(4,5,9,.40)', lineWidth: 0.65 });
  }
  function pbSetPaused(on){
    on = !!on;
    if(pbPaused === on) return;
    pbPaused = on;
    const overlay = document.getElementById('pbPause');
    const btn = document.getElementById('pbMenuBtn');
    if(overlay){ overlay.classList.toggle('show', on); overlay.setAttribute('aria-hidden', on ? 'false' : 'true'); }
    if(btn){ btn.classList.toggle('open', on); btn.setAttribute('aria-expanded', on ? 'true' : 'false'); btn.setAttribute('aria-label', on ? '게임 메뉴 닫기' : '게임 메뉴 열기'); }
    if(on){
      try { joyReset(); input.keys = {}; jumpQueued = false; jumpHeld = false; jumpEl.classList.remove('pressed'); } catch(e){}
      const pe = document.getElementById('pbPausePlayer');
      if(pe){ let n = '플레이어'; try { n = (localStorage.getItem('pb_nickname') || '').trim() || '플레이어'; } catch(e){} pe.textContent = n; }
      pbDrawMiniAvatar();
    }
  }
  function pbExitToHub(){
    try { joyReset(); input.keys = {}; } catch(e){}
    pbPaused = false;
    const overlay = document.getElementById('pbPause'); if(overlay){ overlay.classList.remove('show'); overlay.setAttribute('aria-hidden', 'true'); }
    if(window.parent && window.parent !== window){
      try {
        window.parent.postMessage({ type: 'pb_exit' }, (location.origin && location.origin !== 'null') ? location.origin : '*');
      } catch(e){ try { window.parent.postMessage({ type: 'pb_exit' }, '*'); } catch(e2){} }
    } else {
      try { showErrToast('짭블록스 허브에서 열어 주세요.'); } catch(e){}
    }
  }
  bindTap(document.getElementById('pbMenuBtn'), function(){ pbSetPaused(!pbPaused); });
  bindTap(document.getElementById('pbExitBtn'), pbExitToHub);
  bindTap(document.getElementById('pbResumeBtn'), function(){ pbSetPaused(false); });
  bindTap(document.getElementById('pbRestartBtn'), function(){
    pbSetPaused(false);
    try { Sound.init(); Sound.ui(); } catch(e){}
    if(booted) startRun();
  });
  bindTap(document.getElementById('pbLeaveBtn'), pbExitToHub);
  window.addEventListener('keydown', function(e){
    if(e.code === 'Escape'){
      e.preventDefault();
      if(pbPaused) pbSetPaused(false);
      else if(state.name === 'playing') pbSetPaused(true);
    }
  });
  window.addEventListener('resize', function(){ if(pbPaused) pbDrawMiniAvatar(); });

  // ===================================================================
  // 3. THEMES (9종) — 팔레트 · 타일 · 하늘
  // ===================================================================
  const THEMES = [
    { name: '구름 초원',       short: '구름 초원',       tile: 'stone',   accent: '#ffb066', side: '#8a6040', bricks: true,
      scr: ['#2a62b6', '#4a8ed6', '#84c0ec', '#cfe8f6', '#efd9b8'], fog: '#cfe4f2', fogD: 0.0105,
      star: 0.0, aurora: 0.0, sun: 0.75, moon: 0.0, cloud: 0, light: 0 },
    { name: '목조 협곡',       short: '목조 협곡',       tile: 'wood',    accent: '#7deba8', side: '#7a4c26', bricks: true,
      scr: ['#173d3c', '#27695a', '#5aa07c', '#bcd08e', '#66553a'], fog: '#9cc490', fogD: 0.0115,
      star: 0.15, aurora: 0.0, sun: 0.45, moon: 0.0, cloud: 1, light: 0 },
    { name: '용암 공장',       short: '용암 공장',       tile: 'basalt',  accent: '#ff6228', side: '#2c2636', bricks: true,
      scr: ['#140a0e', '#2b1014', '#4e191a', '#862c17', '#c94e1c'], fog: '#7a2c1c', fogD: 0.0140,
      star: 0.45, aurora: 0.0, sun: 0.0, moon: 0.35, cloud: 2, light: 0 },
    { name: '얼음 수정동굴',   short: '얼음 수정동굴',   tile: 'crystal', accent: '#63dcff', side: '#5a90ca', bricks: true,
      scr: ['#082844', '#124a76', '#2c7cb0', '#7cc6e8', '#c6efff'], fog: '#9ad6f0', fogD: 0.0120,
      star: 0.5, aurora: 0.12, sun: 0.0, moon: 0.7, cloud: 0, light: 0 },
    { name: '사이버 네온',     short: '사이버 네온',     tile: 'neon',    accent: '#ff4fd8', side: '#2a1650', bricks: false,
      scr: ['#080320', '#190a40', '#3c0f66', '#8a1e86', '#ff3884'], fog: '#4e1874', fogD: 0.0125,
      star: 0.95, aurora: 0.3, sun: 0.0, moon: 0.3, cloud: 1, light: 0 },
    { name: '황혼 성채',       short: '황혼 성채',       tile: 'citadel', accent: '#ffb86a', side: '#3a2a66', bricks: true,
      scr: ['#1c123a', '#3a2268', '#763a7c', '#dc7650', '#ffb96c'], fog: '#a05a6c', fogD: 0.0110,
      star: 0.55, aurora: 0.1, sun: 0.6, moon: 0.2, cloud: 0, light: 0 },
    { name: '오로라 심연',     short: '오로라 심연',     tile: 'aurora',  accent: '#a37cff', side: '#221e54', bricks: true,
      scr: ['#02051a', '#071239', '#0f245c', '#193a7c', '#0a1840'], fog: '#1b3a6c', fogD: 0.0130,
      star: 1.0, aurora: 1.0, sun: 0.0, moon: 0.9, cloud: 2, light: 0 },
    { name: '폭풍 하늘',       short: '폭풍 하늘',       tile: 'storm',   accent: '#8fd0ff', side: '#3a4664', bricks: false,
      scr: ['#10162a', '#1e2844', '#36425f', '#56647f', '#283048'], fog: '#566480', fogD: 0.0150,
      star: 0.15, aurora: 0.0, sun: 0.0, moon: 0.3, cloud: 2, light: 1 },
    { name: '황금 천공',       short: '황금 천공',       tile: 'gold',    accent: '#ffd060', side: '#8a5a24', bricks: false,
      scr: ['#6a3210', '#b05e16', '#e8982c', '#ffcc68', '#ffefbc'], fog: '#ffc25a', fogD: 0.0105,
      star: 0.05, aurora: 0.25, sun: 1.0, moon: 0.0, cloud: 0, light: 0 }
  ];
  THEMES.forEach(function(t){
    t.scrRGB = t.scr.map(hexRgb); t.fogRGB = hexRgb(t.fog); t.accentRGB = hexRgb(t.accent); t.sideRGB = hexRgb(t.side);
  });

  // ===================================================================
  // 3.5 SOFTWARE 3D VIEW + TEXTURE TILES / SPRITES
  // ===================================================================
  const VIEW = {
    px: 0, py: 0, pz: 0, fx: 0, fy: 0, fz: 1, rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0,
    focal: 400, cx: 210, cy: 195, w: 420, h: 390, dpr: 1, aspect: 1, fov: 53,
    fogR: 232, fogG: 136, fogB: 106, fogD: 0.011,
    starOp: 0, aop: 0, sunVis: 1, moonVis: 0, cloudIdx: 0, lightning: 0
  };
  const LIGHT = (function(){ const l = { x: -0.26, y: 0.86, z: 0.44 }; const m = Math.hypot(l.x, l.y, l.z); l.x /= m; l.y /= m; l.z /= m; return l; })();

  const SKYV = { scr: [hexRgb('#2a62b6'), hexRgb('#4a8ed6'), hexRgb('#84c0ec'), hexRgb('#cfe8f6'), hexRgb('#efd9b8')] };

  const TS = 192;   // tile size (px in texture canvas)
  const TILES = { theme: [], lava: [], ice: null, spring: null };
  const CLOUD_SPR = [];
  let AURORA_SPR = null;

  function mkCanvas(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function rrPath(g, x, y, w, h, r){
    g.beginPath(); g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function tileGlowFrame(g, glowHex, innerHex){
    const m = TS * 0.075, r = TS * 0.10, S1 = TS - 2 * m;
    g.save();
    g.lineJoin = 'round';
    g.strokeStyle = rgba(glowHex, 0.28); g.lineWidth = TS * 0.085; rrPath(g, m, m, S1, S1, r); g.stroke();
    g.strokeStyle = rgba(glowHex, 0.55); g.lineWidth = TS * 0.055; rrPath(g, m, m, S1, S1, r); g.stroke();
    g.strokeStyle = rgba(glowHex, 1); g.lineWidth = TS * 0.030; rrPath(g, m, m, S1, S1, r); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.82)'; g.lineWidth = TS * 0.012;
    rrPath(g, m + TS * 0.034, m + TS * 0.034, S1 - TS * 0.068, S1 - TS * 0.068, r * 0.8); g.stroke();
    if(innerHex){
      g.strokeStyle = rgba(innerHex, 0.6); g.lineWidth = TS * 0.014;
      rrPath(g, m + TS * 0.062, m + TS * 0.062, S1 - TS * 0.124, S1 - TS * 0.124, r * 0.7); g.stroke();
    }
    g.restore();
  }
  function tileStone(){
    const c = mkCanvas(TS, TS), g = c.getContext('2d'), r = rng(101);
    const bg = g.createLinearGradient(0, 0, TS, TS);
    bg.addColorStop(0, '#f7cd9c'); bg.addColorStop(0.55, '#e0aa76'); bg.addColorStop(1, '#c9925e');
    g.fillStyle = bg; g.fillRect(0, 0, TS, TS);
    const rows = 6, rh = TS / rows, bw = TS / 3;
    for(let j = 0; j < rows; j++){
      const off = (j % 2) * (bw / 2) - bw / 2;
      for(let i = 0; i < 4; i++){
        const x = off + i * bw, y = j * rh;
        g.fillStyle = r() > 0.5 ? 'rgba(255,240,210,' + (0.06 + r() * 0.12).toFixed(3) + ')' : 'rgba(120,70,30,' + (0.04 + r() * 0.1).toFixed(3) + ')';
        g.fillRect(x + 1, y + 1, bw - 2, rh - 2);
        g.fillStyle = 'rgba(120,74,40,0.42)'; g.fillRect(x, y, 1.5, rh);
        g.fillStyle = 'rgba(255,245,225,0.30)'; g.fillRect(x + 1.5, y + 1, bw - 2.5, 1.5);
      }
      g.fillStyle = 'rgba(110,66,36,0.5)'; g.fillRect(0, j * rh, TS, 1.5);
    }
    tileGlowFrame(g, '#fff0cf', '#ffb066');
    return c;
  }
  function tileWood(){
    const c = mkCanvas(TS, TS), g = c.getContext('2d'), r = rng(202);
    const bg = g.createLinearGradient(0, 0, 0, TS);
    bg.addColorStop(0, '#c08a55'); bg.addColorStop(0.5, '#a56f3e'); bg.addColorStop(1, '#8a582d');
    g.fillStyle = bg; g.fillRect(0, 0, TS, TS);
    const planks = 5, pw = TS / planks;
    for(let i = 0; i < planks; i++){
      const x = i * pw;
      g.fillStyle = i % 2 ? 'rgba(255,220,170,0.07)' : 'rgba(60,30,10,0.08)';
      g.fillRect(x, 0, pw, TS);
      g.fillStyle = 'rgba(74,42,18,0.55)'; g.fillRect(x, 0, 1.6, TS);
      g.fillStyle = 'rgba(255,228,190,0.22)'; g.fillRect(x + 1.6, 0, 1.2, TS);
      g.strokeStyle = 'rgba(80,44,18,0.22)'; g.lineWidth = 1;
      for(let k = 0; k < 3; k++){
        g.beginPath();
        let gx = x + 6 + r() * (pw - 12);
        g.moveTo(gx, 0);
        for(let y = 16; y <= TS; y += 16){ gx += (r() - 0.5) * 6; g.lineTo(gx, y); }
        g.stroke();
      }
    }
    tileGlowFrame(g, '#d4ffe8', '#7deba8');
    return c;
  }
  function tileBasalt(){
    const c = mkCanvas(TS, TS), g = c.getContext('2d'), r = rng(303);
    const bg = g.createLinearGradient(0, 0, TS, TS);
    bg.addColorStop(0, '#3a3346'); bg.addColorStop(0.5, '#221d2d'); bg.addColorStop(1, '#120f1a');
    g.fillStyle = bg; g.fillRect(0, 0, TS, TS);
    for(let i = 0; i < 26; i++){
      g.fillStyle = r() > 0.5 ? 'rgba(90,80,110,0.12)' : 'rgba(0,0,0,0.18)';
      g.beginPath(); g.ellipse(r() * TS, r() * TS, 10 + r() * 26, 6 + r() * 16, r() * 3, 0, 6.2832); g.fill();
    }
    g.lineCap = 'round'; g.lineJoin = 'round';
    for(let i = 0; i < 5; i++){
      const pts = []; let x = 20 + r() * (TS - 40), y = 20 + r() * (TS - 40);
      pts.push([x, y]);
      const dir = r() * 6.283;
      for(let k = 0; k < 4; k++){ x += Math.cos(dir + (r() - 0.5) * 1.8) * (20 + r() * 24); y += Math.sin(dir + (r() - 0.5) * 1.8) * (20 + r() * 24); pts.push([x, y]); }
      const pass = [[9, 'rgba(255,98,40,0.20)'], [4, 'rgba(255,120,50,0.55)'], [1.8, 'rgba(255,214,150,0.95)']];
      for(let p = 0; p < pass.length; p++){
        g.strokeStyle = pass[p][1]; g.lineWidth = pass[p][0];
        g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
        for(let k = 1; k < pts.length; k++) g.lineTo(pts[k][0], pts[k][1]);
        g.stroke();
      }
    }
    tileGlowFrame(g, '#ff9a55', '#ff6228');
    return c;
  }
  function tileCrystal(){
    const c = mkCanvas(TS, TS), g = c.getContext('2d'), r = rng(404);
    const bg = g.createLinearGradient(0, 0, TS, TS);
    bg.addColorStop(0, '#e4f5ff'); bg.addColorStop(0.45, '#a9d4f8'); bg.addColorStop(1, '#6ea7e0');
    g.fillStyle = bg; g.fillRect(0, 0, TS, TS);
    const pts = [];
    for(let i = 0; i < 11; i++) pts.push([r() * TS, r() * TS]);
    for(let i = 0; i < pts.length - 2; i++){
      g.beginPath(); g.moveTo(pts[i][0], pts[i][1]); g.lineTo(pts[i + 1][0], pts[i + 1][1]); g.lineTo(pts[i + 2][0], pts[i + 2][1]); g.closePath();
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.16)' : 'rgba(40,100,180,0.16)'; g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1; g.stroke();
    }
    for(let i = 0; i < 6; i++){
      g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1.4;
      const x = 30 + r() * (TS - 60), y = 30 + r() * (TS - 60);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 14 + r() * 20, y - 10 - r() * 14); g.stroke();
    }
    tileGlowFrame(g, '#b9f3ff', '#63dcff');
    return c;
  }
  function tileNeon(){
    const c = mkCanvas(TS, TS), g = c.getContext('2d'), r = rng(5051);
    const bg = g.createLinearGradient(0, 0, TS, TS);
    bg.addColorStop(0, '#2a1058'); bg.addColorStop(0.5, '#160a36'); bg.addColorStop(1, '#0b0520');
    g.fillStyle = bg; g.fillRect(0, 0, TS, TS);
    g.strokeStyle = 'rgba(80,240,255,0.42)'; g.lineWidth = 1.6;
    for(let i = 1; i < 6; i++){
      const p = i * TS / 6;
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, TS); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(TS, p); g.stroke();
    }
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,70,210,0.40)'; g.lineWidth = 2.6;
    for(let i = 0; i < 5; i++){
      const x = r() * TS, y = r() * TS;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 90, y + (r() - 0.5) * 90); g.stroke();
    }
    g.fillStyle = 'rgba(255,120,230,0.55)'; g.beginPath(); g.arc(TS * 0.5, TS * 0.5, 14, 0, 6.2832); g.fill();
    g.fillStyle = 'rgba(160,250,255,0.88)'; g.beginPath(); g.arc(TS * 0.5, TS * 0.5, 6, 0, 6.2832); g.fill();
    tileGlowFrame(g, '#ff6ae0', '#5ff2ff');
    return c;
  }
  function tileCitadel(){
    const c = mkCanvas(TS, TS), g = c.getContext('2d'), r = rng(6061);
    const bg = g.createLinearGradient(0, 0, TS, TS);
    bg.addColorStop(0, '#6a58a8'); bg.addColorStop(0.55, '#4a3a80'); bg.addColorStop(1, '#33265e');
    g.fillStyle = bg; g.fillRect(0, 0, TS, TS);
    const rows = 5, rh = TS / rows, bw = TS / 3;
    for(let j = 0; j < rows; j++){
      const off = (j % 2) * (bw / 2) - bw / 2;
      for(let i = 0; i < 4; i++){
        const x = off + i * bw, y = j * rh;
        g.fillStyle = r() > 0.5 ? 'rgba(255,240,220,' + (0.05 + r() * 0.1).toFixed(3) + ')' : 'rgba(20,10,50,' + (0.05 + r() * 0.12).toFixed(3) + ')';
        g.fillRect(x + 1, y + 1, bw - 2, rh - 2);
        g.fillStyle = 'rgba(255,208,120,0.5)'; g.fillRect(x, y, bw, 1.8);
        g.fillStyle = 'rgba(170,140,255,0.45)'; g.fillRect(x, y, 1.6, rh);
      }
    }
    for(let i = 0; i < 4; i++){
      const x = 36 + r() * (TS - 72), y = 36 + r() * (TS - 72), s = 8 + r() * 6;
      g.fillStyle = 'rgba(255,214,110,0.88)';
      g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.closePath(); g.fill();
    }
    tileGlowFrame(g, '#ffe2a0', '#ffb04a');
    return c;
  }
  function tileAurora(){
    const c = mkCanvas(TS, TS), g = c.getContext('2d'), r = rng(505);
    const bg = g.createLinearGradient(0, 0, TS, TS);
    bg.addColorStop(0, '#2a2662'); bg.addColorStop(0.5, '#1a1748'); bg.addColorStop(1, '#0f0d2e');
    g.fillStyle = bg; g.fillRect(0, 0, TS, TS);
    for(let i = 0; i < 40; i++){ g.fillStyle = 'rgba(230,240,255,' + (0.2 + r() * 0.55).toFixed(2) + ')'; const s = 0.8 + r() * 1.5; g.fillRect(r() * TS, r() * TS, s, s); }
    g.lineCap = 'round';
    for(let i = 0; i < 4; i++){
      const y0 = 28 + i * 36 + r() * 14, amp = 8 + r() * 12, f = 0.035 + r() * 0.025, ph = r() * 6;
      const gr = g.createLinearGradient(0, 0, TS, 0);
      gr.addColorStop(0, 'rgba(90,245,200,0.75)'); gr.addColorStop(0.5, 'rgba(95,150,255,0.8)'); gr.addColorStop(1, 'rgba(180,125,255,0.75)');
      const passes = [[7, 'rgba(120,160,255,0.16)'], [2.2, gr]];
      for(let p = 0; p < passes.length; p++){
        g.strokeStyle = passes[p][1]; g.lineWidth = passes[p][0];
        g.beginPath();
        for(let x = 0; x <= TS; x += 8){ const y = y0 + Math.sin(x * f + ph) * amp + Math.sin(x * f * 2.3 + ph * 1.7) * amp * 0.35; if(x === 0) g.moveTo(x, y); else g.lineTo(x, y); }
        g.stroke();
      }
    }
    tileGlowFrame(g, '#c3b0ff', '#a37cff');
    return c;
  }
  function tileStorm(){
    const c = mkCanvas(TS, TS), g = c.getContext('2d'), r = rng(7071);
    const bg = g.createLinearGradient(0, 0, TS, TS);
    bg.addColorStop(0, '#8ea4c8'); bg.addColorStop(0.5, '#5a6e96'); bg.addColorStop(1, '#38466a');
    g.fillStyle = bg; g.fillRect(0, 0, TS, TS);
    g.strokeStyle = 'rgba(20,28,52,0.55)'; g.lineWidth = 2.2;
    g.strokeRect(TS * 0.14, TS * 0.14, TS * 0.72, TS * 0.72);
    g.beginPath(); g.moveTo(TS * 0.5, TS * 0.14); g.lineTo(TS * 0.5, TS * 0.86); g.stroke();
    for(let i = 0; i < 8; i++){
      const x = (i % 2 ? 0.70 : 0.30) * TS, y = (0.18 + Math.floor(i / 2) * 0.215) * TS;
      g.fillStyle = 'rgba(210,228,255,0.7)'; g.beginPath(); g.arc(x, y, 2.6, 0, 6.2832); g.fill();
    }
    g.lineCap = 'round'; g.lineJoin = 'round';
    for(let i = 0; i < 3; i++){
      let x = 30 + r() * (TS - 60), y = 20 + r() * 30;
      g.beginPath(); g.moveTo(x, y);
      for(let k = 0; k < 5; k++){ x += (r() - 0.5) * 44; y += 18 + r() * 16; g.lineTo(x, y); }
      g.strokeStyle = 'rgba(150,220,255,0.35)'; g.lineWidth = 7; g.stroke();
      g.strokeStyle = 'rgba(235,248,255,0.95)'; g.lineWidth = 2; g.stroke();
    }
    tileGlowFrame(g, '#cfeaff', '#8fd0ff');
    return c;
  }
  function tileGold(){
    const c = mkCanvas(TS, TS), g = c.getContext('2d'), r = rng(8081);
    const bg = g.createLinearGradient(0, 0, TS, TS);
    bg.addColorStop(0, '#fff0b0'); bg.addColorStop(0.45, '#ffcf5a'); bg.addColorStop(1, '#e09a22');
    g.fillStyle = bg; g.fillRect(0, 0, TS, TS);
    g.save(); g.translate(TS / 2, TS / 2);
    for(let i = 0; i < 12; i++){
      g.rotate(Math.PI / 6);
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.16)' : 'rgba(180,100,10,0.12)';
      g.beginPath(); g.moveTo(0, 0); g.lineTo(TS, -TS * 0.12); g.lineTo(TS, TS * 0.12); g.closePath(); g.fill();
    }
    g.restore();
    for(let i = 0; i < 8; i++){ const x = 20 + r() * (TS - 40), y = 20 + r() * (TS - 40); g.fillStyle = 'rgba(255,255,240,0.85)'; g.fillRect(x, y, 2.5, 2.5); }
    tileGlowFrame(g, '#fff6c8', '#ffb020');
    return c;
  }
  function tileIce(){
    const c = mkCanvas(TS, TS), g = c.getContext('2d'), r = rng(9091);
    const bg = g.createLinearGradient(0, 0, TS, TS);
    bg.addColorStop(0, '#eafcff'); bg.addColorStop(0.42, '#93e0f6'); bg.addColorStop(1, '#3f9fd8');
    g.fillStyle = bg; g.fillRect(0, 0, TS, TS);
    g.save(); g.globalAlpha = 0.5;
    for(let i = -2; i < 6; i++){
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.14)';
      g.beginPath(); g.moveTo(i * 40, 0); g.lineTo(i * 40 + 22, 0); g.lineTo(i * 40 - 30, TS); g.lineTo(i * 40 - 52, TS); g.closePath(); g.fill();
    }
    g.restore();
    for(let i = 0; i < 14; i++){
      const x = r() * TS, y = r() * TS, s = 2 + r() * 3;
      g.fillStyle = 'rgba(255,255,255,0.9)';
      g.fillRect(x - s * 0.25, y - s, s * 0.5, s * 2); g.fillRect(x - s, y - s * 0.25, s * 2, s * 0.5);
    }
    g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 1.4; g.lineCap = 'round';
    for(let i = 0; i < 4; i++){
      let x = r() * TS, y = r() * TS; g.beginPath(); g.moveTo(x, y);
      for(let k = 0; k < 3; k++){ x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; g.lineTo(x, y); }
      g.stroke();
    }
    tileGlowFrame(g, '#ffffff', '#4fd0ff');
    return c;
  }
  function tileLava(seed){
    const c = mkCanvas(TS, TS), g = c.getContext('2d'), r = rng(seed);
    const bg = g.createLinearGradient(0, 0, TS, TS);
    bg.addColorStop(0, '#ffb04a'); bg.addColorStop(0.5, '#ff6a2a'); bg.addColorStop(1, '#e2461c');
    g.fillStyle = bg; g.fillRect(0, 0, TS, TS);
    for(let i = 0; i < 16; i++){
      const x = r() * TS, y = r() * TS, rad = 12 + r() * 26;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(255,232,140,0.75)'); gr.addColorStop(1, 'rgba(255,180,70,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 6.2832); g.fill();
    }
    for(let i = 0; i < 24; i++){
      const x = r() * TS, y = r() * TS, rad = 5 + r() * 15;
      g.fillStyle = 'rgba(128,28,16,' + (0.55 + r() * 0.3).toFixed(2) + ')';
      g.beginPath(); g.ellipse(x, y, rad, rad * (0.5 + r() * 0.5), r() * 3, 0, 6.2832); g.fill();
      g.fillStyle = 'rgba(70,12,8,0.5)';
      g.beginPath(); g.ellipse(x + (r() - 0.5) * 6, y + (r() - 0.5) * 6, rad * 0.45, rad * 0.3, r() * 3, 0, 6.2832); g.fill();
    }
    g.lineCap = 'round'; g.lineJoin = 'round';
    for(let i = 0; i < 5; i++){
      const pts = []; let x = 15 + r() * (TS - 30), y = 15 + r() * (TS - 30); pts.push([x, y]);
      const dir = r() * 6.283;
      for(let k = 0; k < 4; k++){ x += Math.cos(dir + (r() - 0.5) * 2) * (18 + r() * 22); y += Math.sin(dir + (r() - 0.5) * 2) * (18 + r() * 22); pts.push([x, y]); }
      const pass = [[8, 'rgba(255,220,120,0.28)'], [2.6, 'rgba(255,240,170,0.9)']];
      for(let p = 0; p < pass.length; p++){
        g.strokeStyle = pass[p][1]; g.lineWidth = pass[p][0];
        g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for(let k = 1; k < pts.length; k++) g.lineTo(pts[k][0], pts[k][1]); g.stroke();
      }
    }
    return c;
  }
  function tileSpring(){
    const c = mkCanvas(TS, TS), g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, TS, TS);
    bg.addColorStop(0, '#1c4288'); bg.addColorStop(0.5, '#10265c'); bg.addColorStop(1, '#0a183e');
    g.fillStyle = bg; g.fillRect(0, 0, TS, TS);
    const cx = TS / 2, cy = TS / 2;
    for(let i = 0; i < 4; i++){
      const rad = TS * (0.40 - i * 0.085);
      g.strokeStyle = 'rgba(125,243,255,0.22)'; g.lineWidth = 10; g.beginPath(); g.arc(cx, cy, rad, 0, 6.2832); g.stroke();
      g.strokeStyle = 'rgba(160,248,255,0.95)'; g.lineWidth = 3.2; g.beginPath(); g.arc(cx, cy, rad, 0, 6.2832); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, rad - 2.5, 0, 6.2832); g.stroke();
    }
    g.fillStyle = 'rgba(150,242,255,0.75)'; g.beginPath(); g.arc(cx, cy, TS * 0.07, 0, 6.2832); g.fill();
    tileGlowFrame(g, '#9ff5ff', '#63dcff');
    return c;
  }
  function cloudSprite(colHex){
    const sz = 96, c = mkCanvas(sz, sz), g = c.getContext('2d');
    const base = hexRgb(colHex);
    const hi = mixc(base, [255, 255, 255], 0.55);
    const lo = mulc(base, 0.76);
    const gr = g.createRadialGradient(sz * 0.40, sz * 0.34, sz * 0.02, sz * 0.5, sz * 0.52, sz * 0.5);
    gr.addColorStop(0, cssArr(hi, 1));
    gr.addColorStop(0.40, cssArr(base, 1));
    gr.addColorStop(0.74, cssArr(mixc(base, lo, 0.45), 1));
    gr.addColorStop(0.90, cssArr(lo, 0.9));
    gr.addColorStop(1, cssArr(lo, 0));
    g.fillStyle = gr; g.fillRect(0, 0, sz, sz);
    return c;
  }
  function auroraSprite(){
    const w = 320, h = 128, c = mkCanvas(w, h), g = c.getContext('2d');
    const lg = g.createLinearGradient(0, h, 0, 0);
    lg.addColorStop(0, 'rgba(130,86,255,0.0)');
    lg.addColorStop(0.20, 'rgba(126,96,255,0.9)');
    lg.addColorStop(0.50, 'rgba(70,160,255,0.95)');
    lg.addColorStop(0.80, 'rgba(70,240,185,0.95)');
    lg.addColorStop(1, 'rgba(140,255,225,0.0)');
    g.fillStyle = lg; g.fillRect(0, 0, w, h);
    const m = mkCanvas(w, h), mg = m.getContext('2d');
    for(let x = 0; x < w; x += 2){
      const a = 0.16 + 0.54 * Math.max(0, Math.sin(x * 0.33 + 0.6)) + 0.30 * Math.max(0, Math.sin(x * 0.83 + 2.1));
      mg.fillStyle = 'rgba(0,0,0,' + Math.max(0.12, Math.min(1, a)).toFixed(3) + ')';
      mg.fillRect(x, 0, 2, h);
    }
    mg.globalCompositeOperation = 'destination-in';
    const hg = mg.createLinearGradient(0, 0, w, 0);
    hg.addColorStop(0, 'rgba(0,0,0,0)'); hg.addColorStop(0.16, 'rgba(0,0,0,1)'); hg.addColorStop(0.84, 'rgba(0,0,0,1)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
    mg.fillStyle = hg; mg.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(m, 0, 0);
    g.globalCompositeOperation = 'source-over';
    return c;
  }

  const TILE_BUILDERS = {
    stone: tileStone, wood: tileWood, basalt: tileBasalt, crystal: tileCrystal, neon: tileNeon,
    citadel: tileCitadel, aurora: tileAurora, storm: tileStorm, gold: tileGold
  };
  const STYLES = { theme: [], beamStyle: [], spring: null, ice: null, lavaA: [], lavaWarn: null, lavaSafe: null, hub: [] };

  function buildTextures(){
    for(let i = 0; i < THEMES.length; i++){
      const th = THEMES[i];
      const fn = TILE_BUILDERS[th.tile] || tileStone;
      TILES.theme[i] = fn();
      STYLES.theme[i] = { tile: TILES.theme[i], side: th.sideRGB, edge: cssArr(mulc(th.sideRGB, 0.78)), bricks: th.bricks !== false };
      STYLES.beamStyle[i] = { top: mixc(th.accentRGB, [255, 255, 255], 0.18), side: mulc(th.sideRGB, 0.92), stripe: true, stripeCol: mixc(th.accentRGB, [255, 255, 255], 0.45) };
      STYLES.hub[i] = mulc(th.accentRGB, 0.45);
    }
    TILES.lava[0] = tileLava(601); TILES.lava[1] = tileLava(602); TILES.lava[2] = tileLava(603);
    TILES.spring = tileSpring();
    TILES.ice = tileIce();
    STYLES.spring = { tile: TILES.spring, side: hexRgb('#1b3a78'), edge: 'rgb(14,32,74)', bricks: false };
    STYLES.ice = { tile: TILES.ice, side: hexRgb('#3f8fc8'), edge: 'rgb(52,120,170)', bricks: false };
    for(let i = 0; i < 3; i++) STYLES.lavaA[i] = { tile: TILES.lava[i], side: hexRgb('#c23a1c'), edge: 'rgb(200,60,24)', bricks: false };
    STYLES.lavaWarn = { tile: TILES.lava[1], side: hexRgb('#a8481c'), edge: 'rgb(180,80,24)', bricks: false };
    STYLES.lavaSafe = { tile: TILES.theme[2], side: hexRgb('#3a3048'), edge: 'rgb(36,28,48)', bricks: false };
    CLOUD_SPR[0] = cloudSprite('#ffffff');
    CLOUD_SPR[1] = cloudSprite('#d8d4f0');
    CLOUD_SPR[2] = cloudSprite('#6a6f9e');
    AURORA_SPR = auroraSprite();
  }

  // stars & celestial
  const SUN_DIR = (function(){ const v = { x: -0.16, y: 0.055, z: 0.985 }; const m = Math.hypot(v.x, v.y, v.z); v.x /= m; v.y /= m; v.z /= m; return v; })();
  const MOON_DIR = (function(){ const v = { x: 0.30, y: 0.06, z: 0.952 }; const m = Math.hypot(v.x, v.y, v.z); v.x /= m; v.y /= m; v.z /= m; return v; })();
  const STARS = [];
  (function(){
    const r = rng(4242);
    for(let i = 0; i < 460; i++){
      const th = Math.acos(1 - r() * 0.985), phi = r() * Math.PI * 2;
      STARS.push({ x: Math.sin(th) * Math.cos(phi), y: Math.cos(th), z: Math.sin(th) * Math.sin(phi), tw: r() * 6.283, sz: 0.8 + r() * 1.6 });
    }
  })();
  const AURORA = [
    { x: 0.00, y: -0.05, w: 0.95, h: 0.52, ph: 0.0, ry: -0.03 },
    { x: -0.34, y: -0.02, w: 0.62, h: 0.42, ph: 1.7, ry: 0.05 },
    { x: 0.38, y: 0.00, w: 0.66, h: 0.46, ph: 3.1, ry: -0.06 },
    { x: 0.10, y: -0.10, w: 1.10, h: 0.56, ph: 4.6, ry: 0.02 }
  ];

  // ===================================================================
  // 4. GAME STATE OBJECTS (플랫폼은 고정 크기 링을 재사용 — 메모리 일정)
  // ===================================================================
  const RING_N = 96;
  const ring = new Array(RING_N).fill(null);
  let ringCursor = 0;

  const DECOR_N = 60;
  const decor = [];
  for(let i = 0; i < DECOR_N; i++) decor.push({ type: 'cloud', active: false, x: 0, y: 0, z: 0, w: 2, h: 3, r: 0.4, ph: 0, glow: null, col: null, blobs: null });
  let decorCursor = 0;

  const player = {
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, onGround: false, groundObj: null,
    coyote: 0, buffer: 0, invuln: 0, squash: 0, walkPhase: 0, facing: 0, lastGroundTop: 0,
    knockT: 0, kvx: 0, kvz: 0, onIce: false, jumpHold: 0
  };
  const state = { name: 'title', dead: false, deathT: 0, teleported: false, deathReason: '' };
  const run = { time: 0, deaths: 0, cpIdx: 0, maxRow: 0, theme: 0, themeShown: -1, landRow: -1, landCount: 0 };
  const blobRd = { show: false, top: 0, plat: null, op: 0, sc: 1 };
  let worldT = 0, titleT = 0, camShake = 0, emberT = 0, zoneBannerTimer = 0, bestBumpT = 0;

  const saved = { infBest: 0, muted: false };
  function loadSaved(){
    const b = parseInt(store.get(STORE_KEYS.infBest), 10); if(!isNaN(b) && b > 0) saved.infBest = b;
    saved.muted = store.get(STORE_KEYS.muted) === '1';
    Sound.setMuted(saved.muted);
    updateSoundBtn();
  }
  function updateSoundBtn(){ btnSound.classList.toggle('muted', Sound.isMuted()); }

  // ===================================================================
  // 5. PROCEDURAL INFINITE TOWER GENERATOR (pure — no DOM, no world)
  // ===================================================================
  const WORLD_SEED = 20261226;
  const ROW_THEME_LEN = 12, CP_EVERY = 10;
  const GEN = { LOOKAHEAD: 24, KEEP_BEHIND: 12 };

  function themeOrderForCycle(cycle){
    const base = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    if(cycle <= 0) return base;
    const r = rng(77011 + cycle * 7919);
    for(let i = base.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); const t = base[i]; base[i] = base[j]; base[j] = t; }
    if(base[0] === 8){ const t = base[0]; base[0] = base[1]; base[1] = t; }   // 첫 사이클 마지막 테마가 바로 이어지지 않게
    return base;
  }
  const _themeOrder = {};
  function themeForRow(row){
    const per = ROW_THEME_LEN * THEMES.length;
    const cycle = Math.floor(row / per);
    const idx = Math.floor((row % per) / ROW_THEME_LEN);
    let ord = _themeOrder[cycle];
    if(!ord){ ord = themeOrderForCycle(cycle); _themeOrder[cycle] = ord; }
    return ord[idx];
  }
  function themeStartRow(row){ return Math.floor(row / ROW_THEME_LEN) * ROW_THEME_LEN; }
  function tierOf(row){ return row <= 10 ? 0 : (row <= 25 ? 1 : 2); }

  // ---- geometry helpers (rect = { x, z, w, d, yaw }) ----
  const RECT_SAMPLES = [[-1,-1],[1,-1],[1,1],[-1,1],[-1/3,-1],[1/3,-1],[1,-1/3],[1,1/3],[1/3,1],[-1/3,1],[-1,1/3],[-1,-1/3]];
  const _gA = new Float64Array(24), _gB = new Float64Array(24);
  function rectPts(p, out){
    const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), hx = p.w / 2, hz = p.d / 2;
    for(let i = 0; i < 12; i++){
      const lx = RECT_SAMPLES[i][0] * hx, lz = RECT_SAMPLES[i][1] * hz;
      out[i * 2] = p.x + cs * lx + sn * lz;
      out[i * 2 + 1] = p.z - sn * lx + cs * lz;
    }
    return out;
  }
  function rectGap(a, b){
    const A = rectPts(a, _gA), B = rectPts(b, _gB);
    let best = 1e18;
    for(let i = 0; i < 12; i++){
      const ax = A[i * 2], az = A[i * 2 + 1];
      for(let j = 0; j < 12; j++){
        const dx = ax - B[j * 2], dz = az - B[j * 2 + 1]; const d = dx * dx + dz * dz;
        if(d < best) best = d;
      }
    }
    return Math.sqrt(best);
  }
  function extAlong(p, ux, uz){
    const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw);
    return (p.w / 2) * Math.abs(ux * cs - uz * sn) + (p.d / 2) * Math.abs(ux * sn + uz * cs);
  }
  function obbSeparated(a, b, margin){
    const axes = [
      [Math.cos(a.yaw), -Math.sin(a.yaw)], [Math.sin(a.yaw), Math.cos(a.yaw)],
      [Math.cos(b.yaw), -Math.sin(b.yaw)], [Math.sin(b.yaw), Math.cos(b.yaw)]
    ];
    const dx = b.x - a.x, dz = b.z - a.z;
    for(let i = 0; i < 4; i++){
      const ux = axes[i][0], uz = axes[i][1];
      const dist = Math.abs(dx * ux + dz * uz);
      if(dist > extAlong(a, ux, uz) + extAlong(b, ux, uz) + margin) return true;
    }
    return false;
  }

  function reachOf(prevDef, dh){
    const maxH = prevDef.spring ? PHYS.SPRING_HEIGHT : PHYS.JUMP_HEIGHT;
    if(dh > maxH - 0.01) return -1;
    return prevDef.spring ? jumpReachSpring(dh) : jumpReachNormal(dh);
  }
  /* prev → next 로 건너갈 때 '필요한 수평 이동 / 최대 도달거리' 비율.
     이동 발판(목적지)은 가장 가까이 왔을 때를 기준으로 계산한다. */
  function transRatio(prevDef, nextDef){
    let nx = nextDef.x, nz = nextDef.z, ny = nextDef.y;
    if(nextDef.move){
      const dx = prevDef.x - nextDef.x, dz = prevDef.z - nextDef.z; const l = Math.hypot(dx, dz) || 1;
      const ux = dx / l, uz = dz / l;
      const along = Math.abs(nextDef.move.ax * ux) + Math.abs(nextDef.move.az * uz);
      nx = nextDef.x + ux * along; nz = nextDef.z + uz * along;
      ny = nextDef.y - (nextDef.move.ay || 0);
    }
    let prevY = prevDef.y;
    if(prevDef.move && prevDef.move.ay){
      prevY += (ny >= prevY ? 1 : -1) * prevDef.move.ay;
    }
    const dh = ny - prevY;
    const reach = reachOf(prevDef, dh);
    if(reach < 0) return 99;
    const probe = { x: nx, z: nz, w: nextDef.w, d: nextDef.d, yaw: nextDef.yaw };
    const gap = rectGap(prevDef, probe);
    const need = Math.max(0, gap - 2 * PHYS.RADIUS);
    return need / reach;
  }

  function defBase(row, x, y, z, w, d, yaw){
    return {
      row: row, floor: row + 1, theme: themeForRow(row), x: x, y: y, z: z, w: w, d: d, h: 0.8, yaw: yaw || 0,
      kind: 'solid', spring: false, ice: false, cp: false, alt: false,
      crumble: null, blink: null, move: null, sweep: null, lavaPulse: null
    };
  }

  function makeGen(seed){
    const g = {
      seed: seed >>> 0, rnd: rng(seed), row: 1,
      prevList: [], prev: null, lastKind: '', springChain: 0, prevWaitSafe: true,
      zig: null, _zigNext: null, recent: [], kindLog: {}
    };
    const spawn = defBase(0, 0, 0, 0, 6.4, 6.4, 0);
    spawn.h = 1.8; spawn.kind = 'cp'; spawn.cp = true;
    g.spawn = spawn;
    g.prevList = [spawn]; g.prev = spawn; g.recent.push(spawn); g.kindLog[0] = 'cp';
    return g;
  }

  function pickLat(g){
    const px = g.prev.x;
    if(px > 3.0) return -(0.35 + g.rnd() * 0.65);
    if(px < -3.0) return (0.35 + g.rnd() * 0.65);
    return g.rnd() * 2 - 1;
  }
  function placeDef(g, def, prevRef, dh, ratio, extraGap){
    const lat = def._lat;
    const ux = Math.sin(lat * 0.55), uz = Math.cos(lat * 0.55);
    const reach = reachOf(prevRef, dh);
    if(reach < 0) return false;
    const gap = Math.max(0.35, ratio * reach) + (extraGap || 0);
    const dist = extAlong(prevRef, ux, uz) + gap + extAlong(def, ux, uz);
    def.x = prevRef.x + ux * dist;
    def.z = prevRef.z + uz * dist;
    def.y = prevRef.y + dh;
    return true;
  }

  function buildSingle(g, kind, tier){
    const rnd = g.rnd, prev = g.prev;
    const springPrev = !!prev.spring;
    const dhMin = springPrev ? -0.6 : -0.9;
    const dhMax = springPrev ? Math.min(PHYS.SPRING_HEIGHT * 0.62, 2.2 + 0.7 * tier) : (0.32 + 0.19 * tier);
    const dhPick = function(lo, hi){ const a = Math.max(dhMin, lo), b = Math.min(dhMax, hi); return a + rnd() * Math.max(0, b - a); };

    if(kind === 'beam'){
      const w = tier === 2 ? 0.78 + rnd() * 0.2 : (tier === 1 ? 0.9 + rnd() * 0.22 : 1.0 + rnd() * 0.28);
      const d = 4.6 + rnd() * 2.2 + tier * 0.6;
      const lat = pickLat(g);
      const def = defBase(g.row, 0, 0, 0, w, d, lat * 0.55); def.kind = 'beam'; def._lat = lat;
      const ratio = (tier === 0 ? 0.42 : tier === 1 ? 0.5 : 0.56) + rnd() * 0.18;
      if(!placeDef(g, def, prev, dhPick(-0.4, dhMax), ratio)) return null;
      return [def];
    }
    if(kind === 'mover'){
      const size = 2.6 + rnd() * 0.6;
      const lat = pickLat(g);
      const def = defBase(g.row, 0, 0, 0, size, size, 0); def.kind = 'mover'; def._lat = lat;
      const ux = Math.sin(lat * 0.55), uz = Math.cos(lat * 0.55);
      let mv;
      const roll = rnd();
      if(tier === 0){
        if(roll < 0.4) mv = { ax: 1.1 + rnd() * 0.7, az: 0, ay: 0, period: 3.2 + rnd() * 0.9, phase: rnd() * 6.283 };
        else if(roll < 0.7) mv = { ax: 0, az: 0.9 + rnd() * 0.6, ay: 0, period: 3.0 + rnd() * 0.8, phase: rnd() * 6.283 };
        else mv = { ax: 0, az: 0, ay: 0.42 + rnd() * 0.3, period: 2.6 + rnd() * 0.8, phase: rnd() * 6.283 };
      } else {
        if(roll < 0.3) mv = { ax: 1.5 + rnd() * 0.8, az: 0, ay: 0, period: 2.5 + rnd() * 0.8, phase: rnd() * 6.283 };
        else if(roll < 0.55) mv = { ax: 0, az: 1.1 + rnd() * 0.7, ay: 0, period: 2.3 + rnd() * 0.7, phase: rnd() * 6.283 };
        else if(roll < 0.78) mv = { ax: 0, az: 0, ay: 0.55 + rnd() * 0.4, period: 2.3 + rnd() * 0.7, phase: rnd() * 6.283 };
        else { const a = 1.0 + rnd() * 0.5 + tier * 0.12; mv = { ax: a, az: a, ay: 0, period: 2.6 + rnd() * 0.8, phase: rnd() * 6.283 }; }
      }
      def.move = mv;
      const ampU = Math.abs(mv.ax * ux) + Math.abs(mv.az * uz);
      const ratio = 0.30 + rnd() * 0.22;
      if(!placeDef(g, def, prev, dhPick(-0.5, 0.3 + 0.15 * tier), ratio, Math.max(0.2, ampU))) return null;
      return [def];
    }
    if(kind === 'crumble'){
      const size = (tier === 2 ? 2.0 : 2.3) + rnd() * 0.6;
      const lat = pickLat(g);
      const def = defBase(g.row, 0, 0, 0, size, size * (0.9 + rnd() * 0.2), 0); def.kind = 'crumble'; def._lat = lat;
      def.crumble = { shake: tier === 0 ? 0.6 : (tier === 1 ? 0.5 : 0.42), respawn: 2.0 - tier * 0.25 };
      const ratio = (tier === 0 ? 0.44 : tier === 1 ? 0.5 : 0.55) + rnd() * 0.18;
      if(!placeDef(g, def, prev, dhPick(-0.6, dhMax), ratio)) return null;
      return [def];
    }
    if(kind === 'blink'){
      const size = 2.5 + rnd() * 0.6;
      const lat = pickLat(g);
      const def = defBase(g.row, 0, 0, 0, size, size, 0); def.kind = 'blink'; def._lat = lat;
      const on = 2.5 - tier * 0.25, warn = 0.75, off = 0.95 + tier * 0.2;
      def.blink = { on: on, warn: warn, off: off, offset: rnd() * (on + warn + off) };
      const ratio = (tier === 0 ? 0.44 : tier === 1 ? 0.5 : 0.55) + rnd() * 0.18;
      if(!placeDef(g, def, prev, dhPick(-0.5, dhMax), ratio)) return null;
      return [def];
    }
    if(kind === 'sweeper'){
      const size = 4.8 + (tier === 2 ? 0.6 : 0);
      const lat = pickLat(g);
      const def = defBase(g.row, 0, 0, 0, size, size, 0); def.kind = 'sweeper'; def._lat = lat;
      def.sweep = {
        len: (tier === 0 ? 5.4 : tier === 1 ? 6.4 : 7.0) + rnd() * 1.0,
        speed: (tier === 0 ? 0.95 : tier === 1 ? 1.3 : 1.65) + rnd() * 0.35,
        phase: rnd() * 6.283,
        double: tier >= 1 && rnd() < (tier === 2 ? 0.55 : 0.4)
      };
      const ratio = (tier === 0 ? 0.42 : 0.48) + rnd() * 0.18;
      if(!placeDef(g, def, prev, dhPick(-0.5, dhMax), ratio)) return null;
      return [def];
    }
    if(kind === 'ice'){
      const lat = pickLat(g);
      const strip = tier >= 1 && rnd() < 0.4;
      let w, d, yaw;
      if(strip){ w = (tier === 2 ? 1.7 : 2.0) + rnd() * 0.4; d = 4.4 + rnd() * 1.8; yaw = lat * 0.55; }
      else { w = (tier === 2 ? 2.6 : 3.0) + rnd() * 0.8; d = w * (0.9 + rnd() * 0.2); yaw = 0; }
      const def = defBase(g.row, 0, 0, 0, w, d, yaw); def.kind = 'ice'; def.ice = true; def._lat = lat;
      const ratio = (tier === 0 ? 0.42 : tier === 1 ? 0.48 : 0.54) + rnd() * 0.16;
      if(!placeDef(g, def, prev, dhPick(-0.7, Math.min(dhMax, 0.3)), ratio)) return null;
      return [def];
    }
    if(kind === 'lava'){
      const size = (tier === 2 ? 2.8 : 3.1) + rnd() * 0.6;
      const lat = pickLat(g);
      const def = defBase(g.row, 0, 0, 0, size, size, 0); def.kind = 'lava'; def._lat = lat;
      const safe = 2.4 - tier * 0.25, warn = 0.8, active = 1.0 + tier * 0.15;
      def.lavaPulse = { safe: safe, warn: warn, active: active, offset: rnd() * (safe + warn + active) };
      const ratio = (tier === 0 ? 0.44 : tier === 1 ? 0.5 : 0.55) + rnd() * 0.18;
      if(!placeDef(g, def, prev, dhPick(-0.5, dhMax), ratio)) return null;
      return [def];
    }
    if(kind === 'spring'){
      const size = 2.8 + rnd() * 0.6;
      const lat = pickLat(g);
      const def = defBase(g.row, 0, 0, 0, size, size, 0); def.kind = 'spring'; def.spring = true; def._lat = lat;
      const ratio = 0.42 + rnd() * 0.2;
      if(!placeDef(g, def, prev, dhPick(-0.6, dhMax), ratio)) return null;
      return [def];
    }
    // 'solid'
    const size = 2.8 + rnd() * 0.8;
    const lat = pickLat(g);
    const def = defBase(g.row, 0, 0, 0, size, size, 0); def.kind = 'solid'; def._lat = lat;
    const ratio = (tier === 0 ? 0.4 : tier === 1 ? 0.46 : 0.52) + rnd() * 0.18;
    if(!placeDef(g, def, prev, dhPick(-0.7, dhMax), ratio)) return null;
    return [def];
  }

  function buildCP(g){
    const prev = g.prev, rnd = g.rnd;
    const springPrev = !!prev.spring;
    const size = 4.6 + rnd() * 0.8;
    const lat = pickLat(g);
    const def = defBase(g.row, 0, 0, 0, size, size, 0); def.kind = 'cp'; def.cp = true; def._lat = lat;
    const dhMax = springPrev ? Math.min(PHYS.SPRING_HEIGHT * 0.6, 2.2) : 0.5;
    const dh = -0.6 + rnd() * (dhMax + 0.6);
    const ratio = 0.42 + rnd() * 0.14;
    if(!placeDef(g, def, prev, dh, ratio)) return null;
    return [def];
  }

  function buildZig(g, tier){
    const rnd = g.rnd, prev = g.prev;
    if(g.zig && g.zig.left > 0){
      const side = g.zig.side;
      const w = g.zig.size;
      const lat = side * (0.55 + rnd() * 0.25);
      const def = defBase(g.row, 0, 0, 0, w, w, 0); def.kind = 'zigzag'; def._lat = lat;
      const dhMax = 0.3 + 0.15 * tier;
      const dh = -0.25 + rnd() * (dhMax + 0.25);
      const ratio = 0.46 + rnd() * 0.18;
      if(!placeDef(g, def, prev, dh, ratio)) return null;
      g._zigNext = (g.zig.left - 1 > 0) ? { left: g.zig.left - 1, side: -side, size: w } : null;
      return [def];
    }
    const nextCP = g.row + ((CP_EVERY - 1 - (g.row % CP_EVERY) + CP_EVERY) % CP_EVERY);
    let k = tier === 0 ? 2 + (rnd() < 0.55 ? 1 : 0) : (tier === 1 ? 3 : 3 + (rnd() < 0.4 ? 1 : 0));
    k = Math.min(k, Math.max(1, nextCP - g.row));
    if(k < 2) return null;
    const side = prev.x > 2.5 ? -1 : (prev.x < -2.5 ? 1 : (rnd() < 0.5 ? -1 : 1));
    const size = (tier === 2 ? 1.55 : 1.75) + rnd() * 0.35;
    const lat = side * (0.58 + rnd() * 0.22);
    const def = defBase(g.row, 0, 0, 0, size, size, 0); def.kind = 'zigzag'; def._lat = lat;
    const dh = -0.2 + rnd() * (0.45 + tier * 0.1);
    const ratio = 0.40 + rnd() * 0.16;
    if(!placeDef(g, def, prev, dh, ratio)) return null;
    g._zigNext = (k - 1 > 0) ? { left: k - 1, side: -side, size: size } : null;
    return [def];
  }

  function buildFork(g, tier){
    const rnd = g.rnd, prev = g.prev;
    const mainW = 2.9 + rnd() * 0.5;
    const lat = pickLat(g);
    const mainDef = defBase(g.row, 0, 0, 0, mainW, mainW, 0); mainDef.kind = 'fork'; mainDef._lat = lat;
    const dhMax = 0.32 + 0.19 * tier;
    const dh = -0.5 + rnd() * (dhMax + 0.5);
    const ratio = 0.42 + rnd() * 0.16;
    if(!placeDef(g, mainDef, prev, dh, ratio)) return null;
    const altSize = (tier === 2 ? 1.4 : 1.6) + rnd() * 0.3;
    const sgn = lat >= 0 ? 1 : -1;
    let latAlt = lat - sgn * (1.15 + rnd() * 0.35);
    latAlt = clamp(latAlt, -1.25, 1.25);
    if(Math.abs(latAlt - lat) < 0.75) latAlt = clamp(lat - sgn * 1.1, -1.25, 1.25);
    const altDef = defBase(g.row, 0, 0, 0, altSize, altSize, 0); altDef.kind = 'forkAlt'; altDef.alt = true; altDef._lat = latAlt;
    const ratioAlt = tier === 0 ? 0.66 + rnd() * 0.1 : (tier === 1 ? 0.70 + rnd() * 0.09 : 0.73 + rnd() * 0.09);
    const dhAlt = -0.4 + rnd() * (dhMax + 0.4);
    if(!placeDef(g, altDef, prev, dhAlt, ratioAlt)) return null;
    return [mainDef, altDef];
  }

  function candidateOK(g, cand){
    for(let i = 0; i < cand.length; i++){
      const d = cand[i];
      for(let j = 0; j < g.prevList.length; j++){
        const pv = g.prevList[j];
        if(transRatio(pv, d) > 0.84) return false;
        if(rectGap(pv, d) < 0.3) return false;
      }
      for(let j = 0; j < g.recent.length; j++){
        const rc = g.recent[j];
        if(rc === d || rc.row === d.row) continue;
        if(Math.abs(rc.x - d.x) > 16 || Math.abs(rc.z - d.z) > 16) continue;
        if(!obbSeparated(rc, d, 0.35)) return false;
      }
    }
    if(cand.length > 1 && !obbSeparated(cand[0], cand[1], 0.4)) return false;
    return true;
  }

  /* 10층 창마다 새 장치 종류 ≥ 4 를 보장하기 위한 '지금 새 종류를 골라야 하나' 판정 */
  function mustBeNewKind(g, row){
    for(let s = Math.max(0, row - 9); s <= row; s++){
      const seen = {};
      let n = 0;
      for(let r = s; r < row; r++){ const k = g.kindLog[r]; if(k && k !== 'cp' && k !== 'solid' && !seen[k]){ seen[k] = 1; n++; } }
      let slots = 0;
      for(let r = row + 1; r <= s + 9; r++){ if(r % CP_EVERY !== CP_EVERY - 1) slots++; }
      if(4 - n >= slots) return true;
    }
    return false;
  }

  function chooseKind(g, tier, exclude){
    const row = g.row, rnd = g.rnd, prev = g.prev;
    const prevSpring = !!prev.spring;
    const excl = exclude || {};
    if(prevSpring && g.springChain < 2 && !excl.spring && rnd() < (tier === 0 ? 0.22 : 0.34)) return 'spring';
    const w = {
      beam: 2.0,
      mover: tier === 0 ? 2.2 : 1.9,
      crumble: 1.9,
      spring: tier === 0 ? 1.4 : 1.0,
      zigzag: tier === 0 ? 1.15 : 0.9,
      ice: row >= 4 ? (tier === 0 ? 1.4 : 1.7) : 0,
      blink: row >= 5 ? (tier === 0 ? 1.3 : 1.9) : 0,
      sweeper: row >= 6 ? (tier === 0 ? 1.2 : 1.7) : 0,
      lava: row >= 8 ? (tier === 0 ? 1.0 : 1.8) : 0,
      fork: row >= 6 ? (tier === 0 ? 1.1 : 1.6) : 0
    };
    if(!g.prevWaitSafe){ w.blink = 0; w.crumble = 0; w.lava = 0; w.fork = 0; w.sweeper = 0; }
    if(prevSpring){ w.blink = 0; w.lava = 0; w.sweeper = 0; w.crumble = 0; w.fork = 0; if(g.springChain >= 2) w.spring = 0; }
    if(g.lastKind === 'blink' || g.lastKind === 'lava' || g.lastKind === 'sweeper' || g.lastKind === 'fork' || g.lastKind === 'zigzag') w[g.lastKind] = 0;
    if(g.lastKind === 'spring' && g.springChain >= 2) w.spring = 0;
    for(const k in excl){ if(excl[k]) w[k] = 0; }

    if(mustBeNewKind(g, row)){
      const seen = {};
      for(let r = Math.max(0, row - 9); r < row; r++){ const k = g.kindLog[r]; if(k) seen[k] = 1; }
      let any = false;
      for(const k in w){ if(w[k] > 0 && !seen[k] && !excl[k]) any = true; }
      if(any){ for(const k in w){ if(seen[k]) w[k] = 0; } }
    }
    let sum = 0; const keys = [];
    for(const k in w){ if(w[k] > 0){ sum += w[k]; keys.push(k); } }
    if(!keys.length) return null;
    let r = rnd() * sum;
    for(let i = 0; i < keys.length; i++){ r -= w[keys[i]]; if(r <= 0) return keys[i]; }
    return keys[keys.length - 1];
  }

  function nudgeCandidate(g, cand){
    if(g.prevList.length < 2) return;
    for(let it = 0; it < 18; it++){
      let bad = null;
      for(let i = 0; i < cand.length && !bad; i++){
        for(let j = 0; j < g.prevList.length; j++){
          if(transRatio(g.prevList[j], cand[i]) > 0.84){ bad = g.prevList[j]; break; }
        }
      }
      if(!bad) return;
      const dx = bad.x - cand[0].x, dz = bad.z - cand[0].z; const l = Math.hypot(dx, dz) || 1;
      for(let i = 0; i < cand.length; i++){ cand[i].x += dx / l * 0.24; cand[i].z += dz / l * 0.24; }
    }
  }

  function attemptKind(g, k, tier, tries){
    for(let a = 0; a < tries; a++){
      let cand = null;
      if(k === 'cp') cand = buildCP(g);
      else if(k === 'zigzag') cand = buildZig(g, tier);
      else if(k === 'fork') cand = buildFork(g, tier);
      else cand = buildSingle(g, k, tier);
      if(!cand) continue;
      nudgeCandidate(g, cand);
      if(candidateOK(g, cand)) return cand;
    }
    return null;
  }

  function genNext(g){
    const row = g.row, tier = tierOf(row);
    let prefer;
    let contZig = !!(g.zig && g.zig.left > 0);
    if(row % CP_EVERY === CP_EVERY - 1) prefer = 'cp';
    else {
      if(contZig && mustBeNewKind(g, row)){ g.zig = null; g._zigNext = null; contZig = false; }   // 다양성 쿼터를 위해 체인 조기 종료
      if(contZig) prefer = 'zigzag';
      else prefer = chooseKind(g, tier) || 'solid';
    }
    if(prefer !== 'zigzag') g._zigNext = null;

    let defs = null, kind = prefer;
    if(prefer === 'cp'){
      defs = attemptKind(g, 'cp', tier, 6);
    } else if(contZig){
      defs = attemptKind(g, 'zigzag', tier, 6);
      if(!defs){ g.zig = null; g._zigNext = null; kind = chooseKind(g, tier) || 'solid'; }
    }
    if(!defs){
      const tried = {};
      if(prefer !== 'zigzag' || !contZig) tried[prefer] = 1;
      let k = kind;
      for(let round = 0; round < 6 && !defs; round++){
        if(k === 'zigzag' && g.zig && g.zig.left > 0) k = 'solid';
        defs = attemptKind(g, k, tier, 6);
        if(defs){ kind = k; break; }
        tried[k] = 1;
        k = chooseKind(g, tier, tried);
        if(!k) break;
      }
    }
    if(!defs){
      kind = 'solid'; g._zigNext = null;
      for(let a = 0; a < 24 && !defs; a++){
        const lat = pickLat(g);
        const def = defBase(row, 0, 0, 0, 3.2, 3.2, 0); def.kind = 'solid'; def._lat = lat;
        placeDef(g, def, g.prev, 0, 0.30 + 0.02 * a, 0);
        nudgeCandidate(g, [def]);
        if(candidateOK(g, [def])) defs = [def];
      }
      if(!defs){
        const def = defBase(row, 0, 0, 0, 3.2, 3.2, 0); def.kind = 'solid'; def._lat = pickLat(g);
        placeDef(g, def, g.prev, 0, 0.35, 0);
        defs = [def];
      }
    }

    const tag = kind === 'cp' ? 'cp' : ((kind === 'fork' || kind === 'forkAlt') ? 'fork' : kind);
    g.kindLog[row] = tag;
    if(kind === 'zigzag') g.zig = g._zigNext || null; else g.zig = null;
    if(kind === 'spring') g.springChain = (g.lastKind === 'spring' ? g.springChain + 1 : 1); else g.springChain = 0;
    g.lastKind = kind;
    g.prevList = defs; g.prev = defs[0];
    g.prevWaitSafe = true;
    for(let i = 0; i < defs.length; i++){
      const d = defs[i];
      if(d.crumble || d.blink || d.lavaPulse || d.spring) g.prevWaitSafe = false;
      g.recent.push(d);
    }
    if(g.recent.length > 14) g.recent.splice(0, g.recent.length - 14);
    g.row = row + 1;
    return defs;
  }

  /* 200+ 층 생성 검증기 (QA·디버그용) */
  function validateFloors(nRows, seed){
    if(!nRows) nRows = 200;
    const g = makeGen(seed === undefined ? WORLD_SEED : seed);
    const rows = [[g.spawn]];
    for(let r = 1; r <= nRows; r++) rows.push(genNext(g));
    const res = { rows: rows.length, platforms: 0, transitions: 0, bad: [], overlaps: 0, maxRatio: 0, sumRatio: 0, kinds: [], kindCounts: {}, windows: 0, windowBad: [], tiers: [] };
    const all = [];
    for(let r = 0; r < rows.length; r++) for(const d of rows[r]) all.push(d);
    res.platforms = all.length;
    function tag(d){ if(d.cp) return 'cp'; if(d.kind === 'fork' || d.kind === 'forkAlt') return 'fork'; return d.kind; }
    for(let r = 0; r < rows.length; r++){ const t = tag(rows[r][0]); res.kinds.push(t); res.kindCounts[t] = (res.kindCounts[t] || 0) + 1; }
    for(let r = 1; r < rows.length; r++){
      for(const pv of rows[r - 1]){
        for(const nx of rows[r]){
          res.transitions++;
          const ratio = transRatio(pv, nx);
          res.sumRatio += ratio;
          if(ratio > res.maxRatio) res.maxRatio = ratio;
          if(!(ratio <= 0.85)) res.bad.push({ row: r, kind: nx.kind, prev: pv.kind, ratio: +ratio.toFixed(3) });
          const gap = rectGap(pv, nx);
          if(gap < 0.3) res.bad.push({ row: r, kind: nx.kind, gap: +gap.toFixed(3), why: 'too-close' });
        }
      }
    }
    for(let i = 0; i < all.length; i++){
      for(let j = i + 1; j < all.length; j++){
        if(Math.abs(all[i].row - all[j].row) > 2) continue;
        if(Math.abs(all[i].x - all[j].x) > 16 || Math.abs(all[i].z - all[j].z) > 16) continue;
        if(!obbSeparated(all[i], all[j], 0.25)) res.overlaps++;
      }
    }
    for(let s = 0; s + 10 <= rows.length; s++){
      const set = {};
      for(let r = s; r < s + 10; r++){ const k = res.kinds[r]; if(k !== 'cp' && k !== 'solid') set[k] = 1; }
      res.windows++;
      if(Object.keys(set).length < 4) res.windowBad.push({ start: s, kinds: Object.keys(set) });
    }
    const tierDefs = [{ name: '1-10층', lo: 0, hi: 9 }, { name: '11-25층', lo: 10, hi: 24 }, { name: '26층+', lo: 25, hi: nRows }];
    for(const td of tierDefs){
      let cnt = 0, sum = 0, mx = 0, hard = 0, tot = 0;
      for(let r = Math.max(1, td.lo); r <= Math.min(td.hi, nRows); r++){
        for(const pv of rows[r - 1]) for(const nx of rows[r]){
          const rt = transRatio(pv, nx); cnt++; sum += rt; if(rt > mx) mx = rt;
        }
        tot++;
        if(['beam', 'blink', 'crumble', 'mover', 'sweeper', 'ice', 'lava', 'fork', 'zigzag', 'spring'].indexOf(res.kinds[r]) >= 0) hard++;
      }
      res.tiers.push({ tier: td.name, transitions: cnt, avgRatio: cnt ? +(sum / cnt).toFixed(3) : 0, maxRatio: +mx.toFixed(3), gimmickShare: tot ? +(hard / tot).toFixed(2) : 0 });
    }
    res.maxRatio = +res.maxRatio.toFixed(3);
    res.avgRatio = res.transitions ? +(res.sumRatio / res.transitions).toFixed(3) : 0;
    res.ok = res.bad.length === 0 && res.overlaps === 0 && res.windowBad.length === 0;
    return res;
  }

  // ===================================================================
  // 5.5 LIVE WORLD — ring recycling, decor, checkpoints
  // ===================================================================
  let genG = makeGen(WORLD_SEED);
  let genNextRow = 0;
  let cpList = [];

  function makePlatformObj(){
    return {
      row: -1, floor: 0, theme: 0, kind: 'solid', x: 0, y: 0, z: 0, baseX: 0, baseY: 0, baseZ: 0, rx: 0, ry: 0, rz: 0,
      w: 1, d: 1, h: 0.8, yaw: 0, vis: 1, alpha: 1,
      spring: false, ice: false, cp: false, alt: false,
      crumble: null, blink: null, move: null, sweep: null, lavaPulse: null,
      crumbleState: 'idle', crumbleT: 0, fallVy: 0, padPulse: 0, cpState: null,
      blinkOn: true, blinkWarn: false, lavaState: 'safe',
      collider: { x: 0, z: 0, top: 0, bottom: 0, hx: 0, hz: 0, yaw: 0, cos: 1, sin: 0, active: true, kind: 'solid', plat: null, dx: 0, dz: 0, dy: 0 }
    };
  }

  function resetPlatform(p, d){
    p.row = d.row; p.floor = d.row + 1; p.theme = d.theme; p.kind = d.kind;
    p.x = p.baseX = p.rx = d.x; p.y = p.baseY = p.ry = d.y; p.z = p.baseZ = p.rz = d.z;
    p.w = d.w; p.d = d.d; p.h = d.h || 0.8; p.yaw = d.yaw || 0; p.vis = 1; p.alpha = 1;
    p.spring = !!d.spring; p.ice = !!d.ice; p.cp = !!d.cp; p.alt = !!d.alt;
    p.crumble = d.crumble || null;
    p.blink = d.blink || null;
    p.move = d.move ? { ax: d.move.ax || 0, az: d.move.az || 0, ay: d.move.ay || 0, period: d.move.period, phase: d.move.phase || 0 } : null;
    p.sweep = d.sweep ? { len: d.sweep.len, speed: d.sweep.speed, phase: d.sweep.phase || 0, double: !!d.sweep.double, angle: d.sweep.phase || 0 } : null;
    p.lavaPulse = d.lavaPulse ? { safe: d.lavaPulse.safe, warn: d.lavaPulse.warn, active: d.lavaPulse.active, period: d.lavaPulse.safe + d.lavaPulse.warn + d.lavaPulse.active, offset: d.lavaPulse.offset || 0 } : null;
    p.crumbleState = 'idle'; p.crumbleT = 0; p.fallVy = 0; p.padPulse = 0;
    p.blinkOn = true; p.blinkWarn = false; p.lavaState = 'safe';
    p.cpState = d.cp ? { active: false, pulse: 0, op: 0 } : null;
    const c2 = p.collider;
    const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw);
    c2.x = p.x; c2.z = p.z; c2.top = p.y; c2.bottom = p.y - p.h; c2.hx = p.w / 2; c2.hz = p.d / 2;
    c2.yaw = p.yaw; c2.cos = cs; c2.sin = sn; c2.active = true; c2.kind = 'solid'; c2.plat = p; c2.dx = 0; c2.dz = 0; c2.dy = 0;
  }

  function slotSafe(i){ const o = ring[i]; return !o || o.row < 0 || o.row < run.maxRow - GEN.KEEP_BEHIND; }

  function addDecor(o){
    const d = decor[decorCursor]; decorCursor = (decorCursor + 1) % DECOR_N;
    d.type = o.type; d.x = o.x; d.y = o.y; d.z = o.z; d.w = o.w || 2; d.h = o.h || 3; d.r = o.r || 0.4; d.ph = o.ph || 0;
    d.glow = o.glow || null; d.col = o.col || null; d.blobs = o.blobs || null; d.active = true;
  }
  function decorateRow(row, def){
    const r = rng(90001 + row * 131);
    const th = THEMES[def.theme];
    if(row % 2 === 0 || r() < 0.35){
      const side = r() < 0.5 ? -1 : 1;
      const size = 2.0 + r() * 1.8;
      const n = 3 + Math.floor(r() * 3), blobs = [];
      const bx = side * (12 + r() * 14), bz = def.z + (r() - 0.2) * 10, by = def.y + 2.6 + r() * 7;
      for(let k = 0; k < n; k++){
        const sc = size * (0.55 + r() * 0.6);
        blobs.push({ x: bx + (r() - 0.5) * size * 2.4, y: by + (r() - 0.5) * size * 0.5, z: bz + (r() - 0.5) * size * 1.8, rx: sc * (1.22 + r() * 0.5), ry: sc * (0.64 + r() * 0.2) });
      }
      addDecor({ type: 'cloud', x: bx, y: by, z: bz, blobs: blobs });
    }
    if(row % 3 === 0){
      const side = r() < 0.5 ? -1 : 1;
      const w = 3.6 + r() * 2.6;
      addDecor({ type: 'rock', x: side * (11 + r() * 11), y: def.y - 2 + r() * 3, z: def.z + (r() - 0.5) * 10, w: w, h: w * 1.35, ph: r() * 6.283, glow: th.accentRGB });
    }
    if(row % 4 === 0){
      const side = r() < 0.5 ? -1 : 1;
      addDecor({ type: 'crystal', x: side * (3.4 + r() * 3.6), y: def.y + 0.4 + r() * 1.8, z: def.z + (r() - 0.5) * 4, r: 0.36 + r() * 0.3, ph: r() * 6.283, col: r() < 0.5 ? [110, 225, 255] : th.accentRGB });
    }
  }

  function spawnDef(d){
    const slot = ringCursor;
    const old = ring[slot];
    if(old && old.row >= 0 && old.row > run.maxRow - GEN.KEEP_BEHIND) return false;
    const p = old || (ring[slot] = makePlatformObj());
    resetPlatform(p, d);
    if(d.cp){
      const idx = Math.round(d.row / CP_EVERY);
      cpList[idx] = { row: d.row, x: d.x, y: d.y, z: d.z, active: idx <= run.cpIdx };
      if(idx <= run.cpIdx) p.cpState.active = true;
    }
    ringCursor = (ringCursor + 1) % RING_N;
    decorateRow(d.row, d);
    return true;
  }

  function ensureRows(target){
    let guard = 0;
    while(genNextRow <= target && guard++ < 160){
      if(!slotSafe(ringCursor) || !slotSafe((ringCursor + 1) % RING_N)) break;
      const defs = genNext(genG);
      for(let i = 0; i < defs.length; i++) spawnDef(defs[i]);
      genNextRow++;
    }
  }
  function resetWorld(){
    genG = makeGen(WORLD_SEED);
    genNextRow = 0; ringCursor = 0; cpList = [];
    for(let i = 0; i < RING_N; i++){ if(ring[i]) ring[i].row = -1; }
    for(let i = 0; i < DECOR_N; i++) decor[i].active = false;
    decorCursor = 0;
    run.maxRow = 0; run.cpIdx = 0; run.theme = themeForRow(0);
    spawnDef(genG.spawn);
    genNextRow = 1;
    ensureRows(GEN.LOOKAHEAD);
  }
  function findMainByRow(row){
    for(let i = 0; i < RING_N; i++){ const p = ring[i]; if(p && p.row === row && !p.alt) return p; }
    return null;
  }
  function ringCount(){
    let n = 0, minRow = 1e9, maxRow = -1;
    for(let i = 0; i < RING_N; i++){ const p = ring[i]; if(p && p.row >= 0){ n++; if(p.row < minRow) minRow = p.row; if(p.row > maxRow) maxRow = p.row; } }
    return { active: n, minRow: minRow, maxRow: maxRow, capacity: RING_N, generated: genNextRow };
  }

  // ===================================================================
  // 6. AVATAR STATE (blocky Roblox-style, numeric angles only)
  // ===================================================================
  const av = { legL: 0, legR: 0, armL: 0, armR: 0, armLz: 0.07, armRz: -0.07, bob: 0, t: 0, tail: 0.15, visible: true, ry: 0, bodyX: 1, bodyY: 1 };
  let avFace = 1;
  const AV_COL = {
    skin: hexRgb('#f2c39b'), shirt: hexRgb('#2c4a7a'), shirtD: hexRgb('#1e355c'), pants: hexRgb('#252a3c'),
    shoe: hexRgb('#f0ede6'), hair: hexRgb('#2a1c1a'), scarf: hexRgb('#ff8f5e'), eye: hexRgb('#1b1830'), emblem: hexRgb('#ffb066')
  };

  // ===================================================================
  // 7. PARTICLES (data only; drawn on the 2D canvas)
  // ===================================================================
  const PMAX = 520;
  const parts = [];
  for(let i = 0; i < PMAX; i++) parts.push({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, grav: 0, drag: 0, size: 1, cr: 1, cg: 1, cb: 1, fin: 1, alpha: 0 });
  let pCursor = 0;
  function spawnP(o){
    const p = parts[pCursor]; pCursor = (pCursor + 1) % PMAX;
    p.life = p.max = o.life || 0.8; p.x = o.x; p.y = o.y; p.z = o.z;
    p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0;
    p.grav = o.grav || 0; p.drag = o.drag || 0; p.size = o.size || 0.4;
    p.cr = o.cr === undefined ? 1 : o.cr; p.cg = o.cg === undefined ? 1 : o.cg; p.cb = o.cb === undefined ? 1 : o.cb;
    p.fin = o.fin === undefined ? 1 : o.fin;
  }
  function updateParticles(dt){
    for(let i = 0; i < PMAX; i++){
      const p = parts[i];
      if(p.life <= 0){ p.alpha = 0; continue; }
      p.life -= dt;
      if(p.life <= 0){ p.alpha = 0; continue; }
      p.vy -= p.grav * dt;
      if(p.drag){ const dd = Math.exp(-p.drag * dt); p.vx *= dd; p.vz *= dd; p.vy *= dd; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const lf = p.life / p.max;
      p.alpha = p.fin * Math.min(1, lf * 2.4) * Math.min(1, (1 - lf) * 20);
    }
  }
  function landPuff(x, y, z, power, countScale){
    const n = Math.max(2, Math.round(7 * (countScale || 1)));
    for(let i = 0; i < n; i++){
      const a = Math.random() * 6.283, sp = (0.6 + Math.random() * 1.1) * (0.6 + power * 0.6);
      spawnP({ x: x + Math.cos(a) * 0.25, y: y + 0.05, z: z + Math.sin(a) * 0.25, vx: Math.cos(a) * sp, vy: 0.5 + Math.random() * 1.1, vz: Math.sin(a) * sp, grav: 1.2, drag: 2.4, life: 0.34 + Math.random() * 0.25, size: 0.2 + Math.random() * 0.22, cr: 1, cg: 0.93, cb: 0.84, fin: 0.55 });
    }
  }
  function burstCheckpoint(x, y, z){
    for(let i = 0; i < 40; i++){
      const a = Math.random() * 6.283, rr = Math.random(); const white = i % 3 === 0;
      spawnP({ x: x, y: y + (Math.random() - 0.5) * 0.6, z: z, vx: Math.cos(a) * rr * 3.6, vy: 1.2 + Math.random() * 4.8, vz: Math.sin(a) * rr * 3.6, grav: 4.5, drag: 1.2, life: 0.7 + Math.random() * 0.6, size: 0.24 + Math.random() * 0.3, cr: white ? 1 : 0.35, cg: white ? 1 : 1, cb: white ? 1 : 0.74, fin: 0.95 });
    }
    for(let i = 0; i < 18; i++){ const a = i / 18 * 6.283; spawnP({ x: x, y: y - 2.0, z: z, vx: Math.cos(a) * 4.2, vy: 0.4, vz: Math.sin(a) * 4.2, grav: 0, drag: 2.6, life: 0.55, size: 0.3, cr: 0.4, cg: 1, cb: 0.8, fin: 0.8 }); }
  }
  function deathBurst(x, y, z, reason){
    for(let i = 0; i < 24; i++){
      const a = Math.random() * 6.283, rr = Math.random(); const lv = reason === 'lava';
      spawnP({ x: x + (Math.random() - 0.5) * 0.4, y: y + (Math.random() - 0.5) * 1.2, z: z + (Math.random() - 0.5) * 0.4, vx: Math.cos(a) * rr * 3.4, vy: 0.8 + Math.random() * 3.2, vz: Math.sin(a) * rr * 3.4, grav: 2.5, drag: 1.8, life: 0.5 + Math.random() * 0.35, size: 0.26 + Math.random() * 0.3, cr: lv ? 1 : 0.85, cg: lv ? 0.5 : 0.88, cb: lv ? 0.15 : 1, fin: 0.9 });
    }
  }
  function spawnSpringRing(x, y, z){
    for(let i = 0; i < 16; i++){ const a = i / 16 * 6.283; spawnP({ x: x + Math.cos(a) * 0.4, y: y, z: z + Math.sin(a) * 0.4, vx: Math.cos(a) * 3.6, vy: 1.2, vz: Math.sin(a) * 3.6, grav: 0.5, drag: 2.2, life: 0.45, size: 0.28, cr: 0.55, cg: 0.95, cb: 1, fin: 0.9 }); }
  }

  // ===================================================================
  // 8. AUDIO (procedural Web Audio, AudioContext guarded)
  // ===================================================================
  const Sound = (function(){
    let ctx = null, master = null, muted = false;
    function ensure(){
      if(ctx) return ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if(!AC) return null;
      try { ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination); } catch(e){ ctx = null; }
      return ctx;
    }
    function tone(o){
      if(muted) return; const c = ensure(); if(!c) return; if(c.state === 'suspended') c.resume();
      const t0 = c.currentTime + (o.delay || 0), dur = o.dur || 0.15;
      const os = c.createOscillator(), gn = c.createGain();
      os.type = o.type || 'sine'; os.frequency.setValueAtTime(o.freq || 440, t0);
      if(o.to) os.frequency.exponentialRampToValueAtTime(Math.max(o.to, 1), t0 + dur);
      gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(o.vol || 0.3, t0 + 0.006); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      os.connect(gn); gn.connect(master); os.start(t0); os.stop(t0 + dur + 0.05);
    }
    function noise(o){
      if(muted) return; const c = ensure(); if(!c) return; if(c.state === 'suspended') c.resume();
      const t0 = c.currentTime + (o.delay || 0), dur = o.dur || 0.2;
      const len = Math.max(1, Math.floor(c.sampleRate * dur)); const buf = c.createBuffer(1, len, c.sampleRate); const d = buf.getChannelData(0);
      for(let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource(); src.buffer = buf;
      const f = c.createBiquadFilter(); f.type = o.type || 'lowpass'; f.Q.value = o.q || 0.8;
      f.frequency.setValueAtTime(o.f0 || 800, t0); f.frequency.exponentialRampToValueAtTime(o.f1 || 200, t0 + dur);
      const gn = c.createGain(); gn.gain.setValueAtTime(o.vol || 0.3, t0); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(gn); gn.connect(master); src.start(t0); src.stop(t0 + dur + 0.02);
    }
    return {
      init(){ ensure(); if(ctx && ctx.state === 'suspended') ctx.resume(); },
      isMuted(){ return muted; }, setMuted(m){ muted = !!m; },
      jump(){ tone({ freq: 300, to: 580, dur: 0.12, type: 'triangle', vol: 0.22 }); },
      land(){ tone({ freq: 130, to: 58, dur: 0.09, type: 'sine', vol: 0.3 }); noise({ dur: 0.07, vol: 0.1, f0: 520, f1: 180 }); },
      spring(){ tone({ freq: 240, to: 880, dur: 0.3, type: 'triangle', vol: 0.3 }); tone({ freq: 480, to: 1400, dur: 0.22, type: 'sine', vol: 0.12, delay: 0.02 }); },
      checkpoint(){ [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone({ freq: f, dur: 0.55, type: 'sine', vol: 0.2, delay: i * 0.075 })); tone({ freq: 1568, dur: 0.6, type: 'triangle', vol: 0.07, delay: 0.24 }); },
      fail(){ noise({ dur: 0.35, vol: 0.25, type: 'bandpass', f0: 1400, f1: 220, q: 0.6 }); tone({ freq: 220, to: 70, dur: 0.3, type: 'sawtooth', vol: 0.1 }); },
      fall(){ tone({ freq: 420, to: 110, dur: 0.28, type: 'sine', vol: 0.18 }); },
      knock(){ tone({ freq: 180, to: 70, dur: 0.14, type: 'square', vol: 0.2 }); noise({ dur: 0.1, vol: 0.2, f0: 900, f1: 200 }); },
      zone(){ tone({ freq: 392, dur: 0.35, type: 'triangle', vol: 0.14 }); tone({ freq: 587.33, dur: 0.45, type: 'sine', vol: 0.12, delay: 0.09 }); },
      ui(){ tone({ freq: 660, to: 880, dur: 0.08, type: 'sine', vol: 0.12 }); }
    };
  })();

  // ===================================================================
  // 9. CAMERA
  // ===================================================================
  // 시점 조작은 360° 자유 요(yaw 클램프 없음) + 넉넉한 상하 각도.
  // pitch<0 은 '하늘 올려다보기' — 렌즈는 발판 위에 붙여 두고 시선만 위로 들어 올린다.
  const CAM = {
    SENS_YAW: 0.0090,    // rad / px (구 0.0062)
    SENS_PITCH: 0.0060,  // rad / px (구 0.0038)
    PITCH_MIN: -0.50,    // 약 -29° (하늘·오로라 올려다보기; 구 +0.08)
    PITCH_MAX: 1.40,     // 약 +80° (머리 위에서 내려다보기; 구 1.05)
    LOOK_LIFT: 2.6,      // pitch<0 일 때 시선 목표를 이 배수만큼 위로 들어 올린다
    CAM_FLOOR: 0.18      // pitch<0 일 때 렌즈 최저 높이(발판 윗면에서 player.y + 0.18)
  };
  const cam = { yaw: 0, pitch: 0.36, dist: 9.4, cur: { x: 0, y: 0, z: 0 }, look: { x: 0, y: 0, z: 0 }, snap: true };
  const tmpA = { x: 0, y: 0, z: 0 }, tmpB = { x: 0, y: 0, z: 0 };
  function lerpV(o, t, k){ o.x += (t.x - o.x) * k; o.y += (t.y - o.y) * k; o.z += (t.z - o.z) * k; }
  function defaultDist(){ const a = stageAspect(); return a < 0.72 ? 11.6 : (a >= 1.85 ? 9.2 : 8.8); }
  function updateCamera(dt){
    const aspect = stageAspect();
    VIEW.fov = fovFor(aspect);
    if(state.name === 'title'){
      titleT += dt;
      const ang = Math.PI + Math.sin(titleT * 0.1) * 0.42;
      const wide = aspect >= 0.72;
      const r = wide ? 15.5 : 26.5;
      tmpA.x = Math.sin(ang) * r; tmpA.y = 2.2 + (wide ? 5.4 : 10.2); tmpA.z = 3.0 + Math.cos(ang) * r;
      tmpB.x = 0.0; tmpB.y = wide ? 3.3 : 4.3; tmpB.z = 5.0;
      const kk = cam.snap ? 1 : 1 - Math.exp(-dt * 2.5);
      lerpV(cam.cur, tmpA, kk); lerpV(cam.look, tmpB, kk); cam.snap = false;
      return;
    }
    const shx = camShake > 0 ? (Math.random() - 0.5) * camShake * 0.45 : 0;
    const shy = camShake > 0 ? (Math.random() - 0.5) * camShake * 0.45 : 0;
    const tx = player.x, ty = player.y + 1.35, tz = player.z;
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const horiz = cp * cam.dist;
    let camY = ty + sp * cam.dist, lookLift = 0, camPitch = cam.pitch;
    if(camPitch < 0){
      camY = Math.max(camY, player.y + CAM.CAM_FLOOR);   // 발판 아래로 파고들지 않게
      lookLift = -camPitch * CAM.LOOK_LIFT;             // 시선을 하늘 쪽으로 들어 올린다
    }
    tmpA.x = tx + Math.sin(cam.yaw) * horiz + shx; tmpA.y = camY + shy; tmpA.z = tz - Math.cos(cam.yaw) * horiz;
    const dragging = camPtrId !== null || camTouchId !== null;
    const kk = cam.snap ? 1 : 1 - Math.exp(-dt * (dragging ? 20 : 11));
    lerpV(cam.cur, tmpA, kk);
    tmpB.x = tx; tmpB.y = ty + 0.12 + lookLift; tmpB.z = tz;
    lerpV(cam.look, tmpB, cam.snap ? 1 : 1 - Math.exp(-dt * 16));
    cam.snap = false;
  }

  // ===================================================================
  // 10. INPUT — Pointer Events + Touch Events 이중 바인딩
  // -------------------------------------------------------------------
  // Android Pickle WebView(특히 CSS rot90 회전 화면)에서는 setPointerCapture 가
  // 좌표를 잘못 잡거나 pointermove/pointerup 이 도중에 끊기는 경우가 있어서,
  // 조이스틱·점프 버튼·시점 드래그 모두 '터치 이벤트'와 '포인터 이벤트'를 함께
  // 듣는다. 같은 손가락이면 두 계열이 같은 좌표를 알려오므로(조이스틱·드래그는
  // 절대 좌표/직전 좌표 차이, 점프는 1회 누름 가드) 두 번 적용되지 않는다.
  // move/up 은 capture 없이 window 에서 받는다.
  // ===================================================================
  const input = { jx: 0, jy: 0, keys: {}, testX: 0, testY: 0, hasTest: false };
  let jumpQueued = false;
  function queueJump(){ jumpQueued = true; }

  function touchById(list, id){
    if(!list) return null;
    for(let i = 0; i < list.length; i++){ if(list[i].identifier === id) return list[i]; }
    return null;
  }
  function nonPassive(el, type, fn){ if(el) el.addEventListener(type, fn, { passive: false }); }

  // ---- (A) 조이스틱 #joyZone ----
  const joyZone = $('joyZone'), joyEl = $('joy'), knobEl = $('joyKnob');
  let joyPtrId = null, joyTouchId = null, joyCX = 0, joyCY = 0;
  const JOY_R = 50;
  function joyActive(){ return joyPtrId !== null || joyTouchId !== null; }
  function joyAnchor(){
    const r = joyEl.getBoundingClientRect();
    const c = stagePoint(r.left + r.width / 2, r.top + r.height / 2);
    joyCX = c.x; joyCY = c.y;
  }
  function joyBegin(){
    if(joyPtrId === null && joyTouchId === null) joyAnchor();
    joyEl.classList.add('active');
  }
  function joyApply(clientX, clientY){
    if(!joyActive()) return;
    const p = stagePoint(clientX, clientY);
    let dx = p.x - joyCX, dy = p.y - joyCY; const l = Math.hypot(dx, dy);
    if(l > JOY_R){ dx = dx / l * JOY_R; dy = dy / l * JOY_R; }
    knobEl.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
    input.jx = dx / JOY_R; input.jy = -dy / JOY_R;
  }
  function joyReset(){
    joyPtrId = null; joyTouchId = null; joyEl.classList.remove('active');
    knobEl.style.transform = 'translate(0px,0px)';
    input.jx = 0; input.jy = 0;
  }

  // 포인터 계열 — capture 를 쓰지 않고, 시작은 joyZone 에서, 이동/끝은 window 에서 받는다
  joyZone.addEventListener('pointerdown', function(e){
    if(e.pointerType === 'mouse' && e.button !== 0) return;
    if(joyPtrId !== null) return;
    joyBegin();                    // 앵커는 id 를 넣기 전에 (joyActive() 가 false 일 때) 잡는다
    joyPtrId = e.pointerId;
    joyApply(e.clientX, e.clientY);
    e.preventDefault();
  });
  window.addEventListener('pointermove', function(e){
    if(joyPtrId === null || e.pointerId !== joyPtrId) return;
    joyApply(e.clientX, e.clientY);
    if(e.cancelable) e.preventDefault();
  });
  window.addEventListener('pointerup', function(e){
    if(joyPtrId !== null && e.pointerId === joyPtrId) joyReset();
  });
  window.addEventListener('pointercancel', function(e){
    if(joyPtrId === null || e.pointerId !== joyPtrId) return;
    joyPtrId = null;
    if(joyTouchId === null) joyReset();   // 터치 추적이 살아 있으면 터치 쪽이 끝을 맡는다
  });

  // 터치 계열 — touch.identifier 로 추적
  nonPassive(joyZone, 'touchstart', function(e){
    const t = e.changedTouches && e.changedTouches[0];
    if(t){
      if(joyTouchId === null){ joyBegin(); joyTouchId = t.identifier; }
      if(t.identifier === joyTouchId) joyApply(t.clientX, t.clientY);
    }
    e.preventDefault();
  });
  window.addEventListener('touchmove', function(e){
    if(joyTouchId === null) return;
    const t = touchById(e.changedTouches, joyTouchId);
    if(!t) return;
    joyApply(t.clientX, t.clientY);
    if(e.cancelable) e.preventDefault();
  }, { passive: false });
  function joyTouchEnd(e){
    if(joyTouchId === null) return;
    if(!touchById(e.changedTouches, joyTouchId)) return;
    joyReset();
  }
  window.addEventListener('touchend', joyTouchEnd, { passive: true });
  window.addEventListener('touchcancel', joyTouchEnd, { passive: true });

  // ---- (B) 점프 버튼 #jump ----
  const jumpEl = $('jump');
  let jumpPtrId = null, jumpTouchId = null, jumpHeld = false, jumpGestureAt = 0, jumpClickTimer = 0;
  let jumpSeq = 0, jumpKeyDown = false;
  function jumpNow(){ return (window.performance && performance.now) ? performance.now() : Date.now(); }
  /* 가변 점프: 이 점프를 띄운 누름이 아직 상승 중일 때 떼면 남은 상승 속도를 줄여 짧은 홉이 된다.
     꾹 누르면(또는 끝까지 누르면) 기본 점프 높이 그대로 — 생성기 도달 거리는 기본 점프 기준. */
  function maybeJumpCut(){
    if(state.name !== 'playing' || state.dead || player.onGround) return;
    if(player.jumpHold !== jumpSeq || jumpSeq === 0) return;   // 이 점프를 띄운 누름이 아니면 건드리지 않는다
    if(player.vy > PHYS.JUMP_CUT_MIN_VY){ player.vy *= PHYS.JUMP_CUT; player.squash = Math.min(player.squash, -0.15); }
    player.jumpHold = 0;
  }
  function jumpPress(){
    if(jumpHeld) return;            // 같은 누름이 pointerdown + touchstart 로 두 번 와도 점프는 1회
    jumpHeld = true; jumpGestureAt = jumpNow();
    jumpEl.classList.add('pressed');
    jumpSeq++; queueJump();
  }
  function jumpRelease(cut){
    if(cut !== false) maybeJumpCut();
    jumpHeld = false; jumpPtrId = null; jumpTouchId = null; jumpGestureAt = jumpNow();
    jumpEl.classList.remove('pressed');
  }
  jumpEl.addEventListener('pointerdown', function(e){
    if(e.pointerType === 'mouse' && e.button !== 0) return;
    if(jumpPtrId !== null && jumpPtrId !== e.pointerId) return;
    jumpPtrId = e.pointerId;
    jumpPress();
    e.preventDefault();
  });
  window.addEventListener('pointerup', function(e){
    if(jumpPtrId !== null && e.pointerId === jumpPtrId) jumpRelease();
  });
  window.addEventListener('pointercancel', function(e){
    if(jumpPtrId !== null && e.pointerId === jumpPtrId && jumpTouchId === null) jumpRelease();
  });
  jumpEl.addEventListener('pointerleave', function(e){
    if(jumpPtrId !== null && e.pointerId === jumpPtrId) jumpRelease();
  });
  nonPassive(jumpEl, 'touchstart', function(e){
    const t = e.changedTouches && e.changedTouches[0];
    if(t){
      if(jumpTouchId === null) jumpTouchId = t.identifier;
      if(t.identifier === jumpTouchId) jumpPress();
    }
    e.preventDefault();
  });
  function jumpTouchEnd(e){
    if(jumpTouchId === null) return;
    if(!touchById(e.changedTouches, jumpTouchId)) return;
    jumpRelease();
  }
  window.addEventListener('touchend', jumpTouchEnd, { passive: true });
  window.addEventListener('touchcancel', jumpTouchEnd, { passive: true });
  // click 폴백 — 터치/포인터가 아예 안 오는 WebView 환경에서도 한 번은 점프한다.
  // 같은 탭에서 터치/포인터가 이미 처리했으면(누름·뗌 후 250ms 안) click 은 건넌다.
  jumpEl.addEventListener('click', function(e){
    if(e && e.preventDefault) e.preventDefault();
    if(jumpHeld){ jumpRelease(false); return; }   // 이미 처리된 누름의 click — 중복 점프 없이 눌림만 해제
    if(jumpNow() - jumpGestureAt < 250) return;  // 방금 터치/포인터로 처리한 탭의 click 은 건넌다
    jumpPress();
    clearTimeout(jumpClickTimer);
    jumpClickTimer = setTimeout(function(){ jumpRelease(false); }, 120);   // 자동 해제는 컷하지 않는다
  });

  window.addEventListener('keydown', function(e){
    if(e.code === 'Space'){ e.preventDefault(); if(!e.repeat){ jumpKeyDown = true; jumpSeq++; queueJump(); } }
    if(e.repeat) return;
    input.keys[e.code] = true;
    if(e.code === 'KeyR' && state.name === 'playing' && !state.dead) killPlayer('reset');
  });
  window.addEventListener('keyup', function(e){
    input.keys[e.code] = false;
    if(e.code === 'Space' && jumpKeyDown){ jumpKeyDown = false; maybeJumpCut(); }
  });
  window.addEventListener('blur', function(){ input.keys = {}; jumpKeyDown = false; joyReset(); jumpRelease(false); camDragReset(); });

  // ---- (C) 시점 드래그 — 조이스틱·점프·HUD 버튼을 뺀 화면 어디서든 한 손가락으로 ----
  // 회전은 360° 자유(요 클램프 없음), 상하는 CAM.PITCH_MIN~PITCH_MAX. 조이스틱/점프와 동시에
  // 다른 손가락으로 돌려도 된다. pointer 계열과 touch 계열을 함께 듣는다(같은 좌표라 중복 적용 없음).
  const dragRoot = $('app') || document.body;
  const CAM_DRAG_EXCLUDE = '#joyZone, #jump, #hud, #orientBtn, #titleScreen, button';
  let camPtrId = null, camTouchId = null, camLastX = 0, camLastY = 0;
  function camDragAllowed(target){
    if(!target || !target.closest) return true;
    return !target.closest(CAM_DRAG_EXCLUDE);
  }
  function camDragBegin(clientX, clientY){
    const p = stagePoint(clientX, clientY); camLastX = p.x; camLastY = p.y;
  }
  function camDragTo(clientX, clientY){
    const p = stagePoint(clientX, clientY);
    const dx = p.x - camLastX, dy = p.y - camLastY; camLastX = p.x; camLastY = p.y;
    if(state.name !== 'title' && (dx || dy)){
      cam.yaw -= dx * CAM.SENS_YAW;                                       // 360° 자유 — 클램프 없음
      cam.pitch = clamp(cam.pitch - dy * CAM.SENS_PITCH, CAM.PITCH_MIN, CAM.PITCH_MAX);
    }
  }
  function camDragReset(){ camPtrId = null; camTouchId = null; }

  dragRoot.addEventListener('pointerdown', function(e){
    if(e.pointerType === 'mouse' && e.button !== 0) return;
    if(camPtrId !== null) return;
    if(!camDragAllowed(e.target)) return;
    camPtrId = e.pointerId;
    if(camTouchId === null) camDragBegin(e.clientX, e.clientY);
  });
  window.addEventListener('pointermove', function(e){
    if(camPtrId === null || e.pointerId !== camPtrId) return;
    camDragTo(e.clientX, e.clientY);
  });
  window.addEventListener('pointerup', function(e){
    if(camPtrId !== null && e.pointerId === camPtrId) camDragReset();
  });
  window.addEventListener('pointercancel', function(e){
    if(camPtrId === null || e.pointerId !== camPtrId) return;
    camPtrId = null;
    if(camTouchId === null) camDragReset();
  });
  // 터치는 조이스틱·점프·HUD 버튼을 뺀 자리(캔버스 포함)에서 시작한 것만 받는다.
  nonPassive(dragRoot, 'touchstart', function(e){
    if(camTouchId !== null) return;
    const t = e.changedTouches && e.changedTouches[0];
    if(!t) return;
    if(!camDragAllowed(e.target || t.target)) return;
    camTouchId = t.identifier;
    if(camPtrId === null) camDragBegin(t.clientX, t.clientY);
  });
  window.addEventListener('touchmove', function(e){
    if(camTouchId === null) return;
    const t = touchById(e.changedTouches, camTouchId);
    if(!t) return;
    camDragTo(t.clientX, t.clientY);
    if(e.cancelable) e.preventDefault();
  }, { passive: false });
  function camTouchEnd(e){
    if(camTouchId === null) return;
    if(!touchById(e.changedTouches, camTouchId)) return;
    camDragReset();
  }
  window.addEventListener('touchend', camTouchEnd, { passive: true });
  window.addEventListener('touchcancel', camTouchEnd, { passive: true });

  canvas.addEventListener('wheel', function(e){ if(state.name !== 'title'){ cam.dist = clamp(cam.dist + e.deltaY * 0.008, 6.5, 13.5); e.preventDefault(); } }, { passive: false });
  canvas.addEventListener('contextmenu', function(e){ e.preventDefault(); });

  function getInput(){
    let x = input.jx, y = input.jy;
    if(input.hasTest){ x = input.testX; y = input.testY; }
    const k = input.keys; let kx = 0, ky = 0;
    if(k.KeyA || k.ArrowLeft) kx -= 1;
    if(k.KeyD || k.ArrowRight) kx += 1;
    if(k.KeyW || k.ArrowUp) ky += 1;
    if(k.KeyS || k.ArrowDown) ky -= 1;
    x += kx; y += ky;
    const l = Math.hypot(x, y); if(l > 1){ x /= l; y /= l; }
    return { x: x, y: y };
  }

  // ===================================================================
  // 11. COLLISION HELPERS (yaw-only OBB + player circle)
  // ===================================================================
  function circleOverlaps(c, x, z, r){
    const dx = x - c.x, dz = z - c.z;
    const lx = c.cos * dx - c.sin * dz, lz = c.sin * dx + c.cos * dz;
    const ex = lx - clamp(lx, -c.hx, c.hx), ez = lz - clamp(lz, -c.hz, c.hz);
    return ex * ex + ez * ez <= r * r;
  }
  const SWEEP_COL = { x: 0, z: 0, top: 0, bottom: 0, hx: 0, hz: 0, yaw: 0, cos: 1, sin: 0, active: true, kind: 'beam', plat: null };

  // ===================================================================
  // 12. GAME FLOW — 시작/타이틀/죽음/체크포인트/층 기록
  // ===================================================================
  function hideZoneBanner(){ if(zoneBannerEl) zoneBannerEl.classList.remove('show'); zoneBannerTimer = 0; }
  function showZoneBanner(name, floor){
    if(!zoneBannerEl) return;
    zoneBannerEl.textContent = '';
    const t = document.createElement('div'); t.textContent = name; zoneBannerEl.appendChild(t);
    const s = document.createElement('small'); s.textContent = floor + '층 · 새 구역'; zoneBannerEl.appendChild(s);
    zoneBannerEl.classList.add('show');
    zoneBannerTimer = 2.2;
    try { Sound.zone(); } catch(e){}
  }

  function reachCheckpoint(p){
    const idx = Math.round(p.row / CP_EVERY);
    if(idx <= run.cpIdx) return;
    for(let i = run.cpIdx + 1; i <= idx; i++){ if(cpList[i]) cpList[i].active = true; }
    run.cpIdx = idx;
    if(p.cpState){ p.cpState.active = true; p.cpState.pulse = 1; }
    Sound.checkpoint();
    burstCheckpoint(p.x, p.y + 2.2, p.z);
    updateHud(true);
  }

  function resetCrumbleRing(){
    for(let i = 0; i < RING_N; i++){
      const p = ring[i]; if(!p || p.row < 0 || !p.crumble) continue;
      p.crumbleState = 'idle'; p.crumbleT = 0; p.collider.active = true; p.vis = 1; p.fallVy = 0;
      p.rx = p.baseX; p.rz = p.baseZ; p.ry = p.baseY;
    }
  }

  function respawnAtCheckpoint(snapCam){
    const cp = cpList[run.cpIdx] || cpList[0];
    const pl = findMainByRow(cp.row);
    player.x = cp.x; player.y = cp.y; player.z = cp.z; player.vx = player.vy = player.vz = 0;
    player.onGround = true; player.groundObj = pl ? pl.collider : null; player.coyote = PHYS.COYOTE; player.buffer = 0; player.invuln = 0;
    player.lastGroundTop = cp.y; player.facing = 0; player.squash = 0; player.knockT = 0; player.onIce = false; player.jumpHold = 0;
    if(snapCam) cam.snap = true;
  }

  function startRun(){
    try { Sound.init(); } catch(e){}
    state.name = 'playing'; state.dead = false; state.deathT = 0; state.teleported = false;
    document.body.dataset.state = 'playing';
    worldT = 0; camShake = 0;
    run.time = 0; run.deaths = 0; run.cpIdx = 0; run.themeShown = -1; run.landRow = -1; run.landCount = 0;
    resetWorld();
    titleEl.classList.add('hide');
    hudEl.classList.remove('hidden');
    respawnAtCheckpoint(true);
    cam.yaw = 0; cam.pitch = 0.36; cam.dist = defaultDist(); cam.snap = true;
    fadeEl.style.opacity = '0';
    SKYSTATE.inited = false;
    run.themeShown = themeForRow(0);
    showZoneBanner(THEMES[themeForRow(0)].name, 1);
    updateHud(true);
    try { joyReset(); } catch(e){}
    try { Sound.ui(); } catch(e){}
  }
  function toTitle(){
    state.name = 'title'; state.dead = false; state.deathT = 0; state.teleported = false;
    document.body.dataset.state = 'title';
    titleEl.classList.remove('hide');
    hudEl.classList.add('hidden');
    hideZoneBanner();
    worldT = 0; camShake = 0;
    run.time = 0; run.deaths = 0; run.cpIdx = 0;
    resetWorld();
    respawnAtCheckpoint(true);
    titleT = 0; cam.snap = true;
    SKYSTATE.inited = false;
    refreshTitleBadge();
    fadeEl.style.opacity = '0';
    try { joyReset(); } catch(e){}
  }
  function refreshTitleBadge(){
    if(saved.infBest > 0){
      bestBadgeEl.innerHTML = '최고 기록 <b>' + saved.infBest + '층</b>';
      bestBadgeEl.hidden = false;
    } else {
      bestBadgeEl.innerHTML = '끝없이 오르는 <b>무한 타워</b> · 체크포인트 10층마다';
      bestBadgeEl.hidden = false;
    }
  }

  function onNewFloor(p){
    if(p.row <= run.maxRow && run.maxRow !== 0) { /* record only grows */ }
    if(p.row > run.maxRow) run.maxRow = p.row;
    run.theme = themeForRow(p.row);
    const floor = run.maxRow + 1;
    if(floor > saved.infBest){
      saved.infBest = floor;
      store.set(STORE_KEYS.infBest, String(floor));
      bestBumpT = 1.4;
    }
    if(run.theme !== run.themeShown){
      run.themeShown = run.theme;
      showZoneBanner(THEMES[run.theme].name, floor);
    }
    ensureRows(run.maxRow + GEN.LOOKAHEAD);
    updateHud(true);
  }

  function killPlayer(reason){
    if(state.name !== 'playing' || state.dead) return;
    state.dead = true; state.deathT = 0; state.teleported = false; state.deathReason = reason;
    run.deaths++;
    player.vx = 0; player.vy = 0; player.vz = 0; player.knockT = 0; player.jumpHold = 0;
    if(reason === 'lava') Sound.fail(); else Sound.fall();
    deathBurst(player.x, player.y + 0.9, player.z, reason);
    camShake = reason === 'lava' ? 0.7 : 0.3;
    fadeEl.style.transitionDuration = '0.1s'; fadeEl.style.opacity = '1';
  }
  function onLavaHit(){ killPlayer('lava'); }
  function onSpringHit(p, impact){
    run.landRow = p.row; run.landCount = (run.landCount || 0) + 1;
    player.squash = -0.6;
    p.padPulse = 1;
    Sound.spring();
    spawnSpringRing(player.x, p.y + 0.25, player.z);
    if(p.row > run.maxRow) onNewFloor(p);
    if(p.cp) reachCheckpoint(p);
  }
  function onLand(c, impact){
    const p = c.plat; if(!p) return;
    run.landRow = p.row; run.landCount = (run.landCount || 0) + 1;
    if(impact > 3.2){ player.squash = clamp(impact / 16, 0.15, 1); Sound.land(); }
    if(impact > 5.5) landPuff(player.x, c.top + 0.05, player.z, clamp(impact / 13, 0.4, 1.2), 1.2);
    if(p.row > run.maxRow) onNewFloor(p);
    if(p.crumble) startCrumble(p);
    if(p.cp) reachCheckpoint(p);
  }
  function knockBySweep(pp, th, speed){
    const rx = player.x - pp.x, rz = player.z - pp.z;
    let vx = speed * rz, vz = -speed * rx; const l = Math.hypot(vx, vz) || 1; vx /= l; vz /= l;
    const rl = Math.hypot(rx, rz) || 1;
    player.kvx = vx * 11.5 + rx / rl * 2.0; player.kvz = vz * 11.5 + rz / rl * 2.0; player.knockT = 0.32;
    player.vy = 5.6; player.onGround = false; player.groundObj = null; player.coyote = 0; player.invuln = 0.45; player.jumpHold = 0;
    player.squash = 0.8;
    Sound.knock();
    landPuff(player.x, player.y + 0.6, player.z, 0.9, 1.5);
    camShake = Math.max(camShake, 0.55);
  }

  // ===================================================================
  // 13. GIMMICK UPDATES — crumble / blink / lava pulse / mover / sweeper
  // ===================================================================
  function startCrumble(p){ if(p.crumbleState !== 'idle') return; p.crumbleState = 'shake'; p.crumbleT = 0; }
  function updateCrumble(p, dt){
    if(p.crumbleState === 'idle'){
      if(p.vis < 1) p.vis = Math.min(1, p.vis + dt * 3.2);
      p.rx = p.baseX; p.rz = p.baseZ; p.ry = p.baseY;
      return;
    }
    p.crumbleT += dt;
    if(p.crumbleState === 'shake'){
      const shakeT = (p.crumble && p.crumble.shake) || 0.55;
      const k = Math.min(1, p.crumbleT / shakeT);
      p.rx = p.baseX + Math.sin(p.crumbleT * 70) * 0.06 * k;
      p.rz = p.baseZ + Math.cos(p.crumbleT * 63) * 0.06 * k;
      p.ry = p.baseY - k * 0.08;
      if(p.crumbleT >= shakeT){
        p.crumbleState = 'fall'; p.crumbleT = 0; p.collider.active = false; p.fallVy = 0;
        if(player.groundObj === p.collider){ player.onGround = false; player.groundObj = null; }
      }
    } else if(p.crumbleState === 'fall'){
      p.fallVy -= 26 * dt; p.ry += p.fallVy * dt;
      if(p.crumbleT > 1.2){ p.crumbleState = 'gone'; p.crumbleT = 0; p.vis = 0; }
    } else if(p.crumbleState === 'gone'){
      const respawn = (p.crumble && p.crumble.respawn) || 1.8;
      if(p.crumbleT > respawn){
        p.crumbleState = 'idle'; p.crumbleT = 0; p.collider.active = true;
        p.rx = p.baseX; p.rz = p.baseZ; p.ry = p.baseY; p.vis = 0.5;
      }
    }
  }
  function blinkPhase(p){
    const b = p.blink; const T = b.on + b.warn + b.off;
    const ph = ((worldT + b.offset) % T + T) % T;
    return ph;
  }
  function updateBlink(p, dt){
    const b = p.blink; const ph = blinkPhase(p);
    if(ph < b.on){
      p.blinkOn = true; p.blinkWarn = false; p.collider.active = true;
      p.alpha += (1 - p.alpha) * Math.min(1, dt * 12);
    } else if(ph < b.on + b.warn){
      p.blinkOn = true; p.blinkWarn = true; p.collider.active = true;
      p.alpha = 0.55 + 0.45 * Math.abs(Math.sin((ph - b.on) * Math.PI * 4));
    } else {
      p.blinkOn = false; p.blinkWarn = false; p.collider.active = false;
      p.alpha += (0.2 - p.alpha) * Math.min(1, dt * 12);
      if(player.groundObj === p.collider){ player.onGround = false; player.groundObj = null; }
    }
  }
  function updateLavaPulse(p, dt){
    const lp = p.lavaPulse; const ph = ((worldT + lp.offset) % lp.period + lp.period) % lp.period;
    const prevState = p.lavaState;
    if(ph < lp.safe) p.lavaState = 'safe';
    else if(ph < lp.safe + lp.warn) p.lavaState = 'warn';
    else p.lavaState = 'active';
    p.collider.kind = p.lavaState === 'active' ? 'lava' : 'solid';
    p.collider.active = true;
    if(p.lavaState === 'active' && prevState !== 'active' && player.groundObj === p.collider && state.name === 'playing' && !state.dead){
      killPlayer('lava');
    }
  }

  // ===================================================================
  // 14. PLAYER PHYSICS
  // ===================================================================
  function stepPhysics(dt){
    const inp = getInput();
    const fwdX = -Math.sin(cam.yaw), fwdZ = Math.cos(cam.yaw);
    const rightX = Math.cos(cam.yaw), rightZ = Math.sin(cam.yaw);
    let mx = fwdX * inp.y + rightX * inp.x, mz = fwdZ * inp.y + rightZ * inp.x;
    const ml = Math.hypot(mx, mz); if(ml > 1){ mx /= ml; mz /= ml; }
    const tvx = mx * PHYS.MOVE_SPEED, tvz = mz * PHYS.MOVE_SPEED;
    const gp = player.onGround && player.groundObj ? player.groundObj.plat : null;
    const onIce = !!(gp && gp.ice && player.groundObj.active);
    player.onIce = onIce;
    if(onIce){
      const acc = (mx * mx + mz * mz > 0.0025 ? PHYS.ICE_ACCEL : PHYS.ICE_DECEL) * dt;
      const dvx = tvx - player.vx, dvz = tvz - player.vz; const dl = Math.hypot(dvx, dvz);
      if(dl <= acc || dl < 1e-6){ player.vx = tvx; player.vz = tvz; }
      else { player.vx += dvx / dl * acc; player.vz += dvz / dl * acc; }
    } else {
      player.vx = tvx; player.vz = tvz;
    }
    if(player.knockT > 0){ player.knockT -= dt; player.vx = player.kvx + player.vx * 0.15; player.vz = player.kvz + player.vz * 0.15; }

    if(player.coyote > 0) player.coyote -= dt;
    if(player.buffer > 0) player.buffer -= dt;
    if(player.invuln > 0) player.invuln -= dt;

    if(player.buffer > 0 && (player.onGround || player.coyote > 0)){
      player.vy = PHYS.JUMP_VEL; player.onGround = false; player.groundObj = null; player.coyote = 0; player.buffer = 0;
      player.jumpHold = jumpSeq;            // 이 누름을 일찍 떼면 가변 점프로 짧게
      player.squash = -0.45;
      Sound.jump();
      landPuff(player.x, player.y + 0.05, player.z, 0.3, 0.6);
    }
    player.vy -= PHYS.GRAVITY * dt;
    if(player.vy < -34) player.vy = -34;

    const feetPrev = player.y;
    let nx = player.x + player.vx * dt, nz = player.z + player.vz * dt;

    for(let it = 0; it < 2; it++){
      for(let ci = 0; ci < RING_N; ci++){
        const pp = ring[ci]; if(!pp || pp.row < 0) continue;
        const c = pp.collider; if(!c.active) continue;
        if(feetPrev >= c.top - 0.04) continue;
        if(feetPrev + PHYS.HEIGHT <= c.bottom + 0.02) continue;
        const dx = nx - c.x, dz = nz - c.z;
        const lx = c.cos * dx - c.sin * dz, lz = c.sin * dx + c.cos * dz;
        const qx = clamp(lx, -c.hx, c.hx), qz = clamp(lz, -c.hz, c.hz);
        const ex = lx - qx, ez = lz - qz; const d2 = ex * ex + ez * ez;
        if(d2 >= PHYS.RADIUS * PHYS.RADIUS) continue;
        let plx = 0, plz = 0;
        if(d2 > 1e-8){
          const d = Math.sqrt(d2); const pen = PHYS.RADIUS - d;
          plx = ex / d * pen; plz = ez / d * pen;
        } else {
          const pl = lx + c.hx + PHYS.RADIUS, pr = c.hx - lx + PHYS.RADIUS, pn = lz + c.hz + PHYS.RADIUS, pf = c.hz - lz + PHYS.RADIUS;
          const m = Math.min(pl, pr, pn, pf);
          if(m === pl) plx = -pl; else if(m === pr) plx = pr; else if(m === pn) plz = -pn; else plz = pf;
        }
        nx += c.cos * plx + c.sin * plz;
        nz += -c.sin * plx + c.cos * plz;
      }
    }
    player.x = nx; player.z = nz;

    let ny = player.y + player.vy * dt;
    const wasGround = player.onGround, prevGround = player.groundObj;

    if(player.vy <= 0){
      let landedOn = null;
      for(let ci = 0; ci < RING_N; ci++){
        const pp = ring[ci]; if(!pp || pp.row < 0) continue;
        const c = pp.collider; if(!c.active) continue;
        if(c.top > feetPrev + 0.08) continue;
        if(c.top < ny - 0.002) continue;
        if(!circleOverlaps(c, player.x, player.z, PHYS.RADIUS)) continue;
        if(!landedOn || c.top > landedOn.top) landedOn = c;
      }
      if(landedOn){
        const c = landedOn;
        if(c.kind === 'lava'){ player.y = c.top; onLavaHit(); return; }
        const impact = -player.vy;
        ny = c.top; player.y = c.top; player.vy = 0;
        const p = c.plat;
        if(p && p.spring){
          player.vy = PHYS.SPRING_VEL; player.onGround = false; player.groundObj = null; player.coyote = 0; player.lastGroundTop = c.top; player.jumpHold = 0;
          onSpringHit(p, impact);
          return;
        }
        player.onGround = true; player.groundObj = c; player.coyote = PHYS.COYOTE; player.lastGroundTop = c.top; player.jumpHold = 0;
        if(!wasGround || prevGround !== c) onLand(c, impact);
      } else {
        player.onGround = false; player.groundObj = null;
      }
    } else {
      const headPrev = feetPrev + PHYS.HEIGHT, headNew = ny + PHYS.HEIGHT;
      for(let ci = 0; ci < RING_N; ci++){
        const pp = ring[ci]; if(!pp || pp.row < 0) continue;
        const c = pp.collider; if(!c.active) continue;
        if(c.bottom < headPrev - 0.05) continue;
        if(c.bottom > headNew + 0.001) continue;
        if(circleOverlaps(c, player.x, player.z, PHYS.RADIUS - 0.05)){ ny = c.bottom - PHYS.HEIGHT; player.vy = 0; break; }
      }
      player.onGround = false; player.groundObj = null;
    }
    player.y = ny;
    if(player.onGround && player.groundObj) player.lastGroundTop = player.groundObj.top;

    if(player.invuln <= 0){
      let hit = false;
      for(let si = 0; si < RING_N && !hit; si++){
        const pp = ring[si]; if(!pp || pp.row < 0 || !pp.sweep) continue;
        const sc = pp.sweep;
        const bars = sc.double ? 2 : 1;
        for(let b = 0; b < bars; b++){
          const th = sc.angle + b * Math.PI;
          const c = SWEEP_COL;
          c.x = pp.x; c.z = pp.z; c.top = pp.y + 0.5; c.bottom = pp.y + 0.04; c.hx = sc.len / 2; c.hz = 0.15;
          c.yaw = th; c.cos = Math.cos(th); c.sin = Math.sin(th); c.active = true; c.plat = pp;
          if(player.y >= c.top - 0.04) continue;
          if(player.y + PHYS.HEIGHT <= c.bottom + 0.04) continue;
          if(circleOverlaps(c, player.x, player.z, PHYS.RADIUS)){ knockBySweep(pp, th, sc.speed); hit = true; break; }
        }
      }
    }
    if(player.y < player.lastGroundTop - 3.2){ killPlayer('fall'); return; }
  }
  function updatePlayer(dt){
    if(jumpQueued){ player.buffer = PHYS.BUFFER; jumpQueued = false; }
    const n = Math.max(1, Math.min(6, Math.ceil(dt / (1 / 120))));
    const h = dt / n;
    for(let i = 0; i < n; i++){ stepPhysics(h); if(state.dead || state.name !== 'playing') break; }
  }

  // ===================================================================
  // 15. WORLD / SKY / AVATAR / BLOB UPDATES
  // ===================================================================
  function updateWorld(dt){
    for(let i = 0; i < RING_N; i++){
      const p = ring[i]; if(!p || p.row < 0) continue;
      if(p.move){
        const m = p.move; const a = worldT * Math.PI * 2 / m.period + m.phase;
        const nx = p.baseX + (m.ax ? Math.sin(a) * m.ax : 0);
        const nz = p.baseZ + (m.az ? Math.cos(a) * m.az : 0);
        const ny = p.baseY + (m.ay ? Math.sin(a) * m.ay : 0);
        const ddx = nx - p.x, ddz = nz - p.z, ddy = ny - p.y;
        p.x = nx; p.z = nz; p.y = ny; p.rx = nx; p.rz = nz; p.ry = ny;
        const c = p.collider; c.x = nx; c.z = nz; c.top = ny; c.bottom = ny - p.h; c.dx = ddx; c.dz = ddz; c.dy = ddy;
        if(state.name === 'playing' && !state.dead && player.groundObj === c){
          player.x += ddx; player.z += ddz; player.y += ddy; player.lastGroundTop = c.top;
        }
      } else if(!p.crumble){
        p.rx = p.baseX; p.rz = p.baseZ; p.ry = p.baseY;
      }
      if(p.crumble) updateCrumble(p, dt);
      if(p.sweep) p.sweep.angle = worldT * p.sweep.speed + p.sweep.phase;
      if(p.blink) updateBlink(p, dt);
      if(p.lavaPulse) updateLavaPulse(p, dt);
      if(p.spring && p.padPulse > 0) p.padPulse = Math.max(0, p.padPulse - dt * 3.2);
      if(p.cpState){
        const o = p.cpState;
        if(o.active) o.op += (0.3 + Math.sin(worldT * 2.4) * 0.05 - o.op) * Math.min(1, dt * 5);
        else o.op += (0 - o.op) * Math.min(1, dt * 5);
        if(o.pulse > 0) o.pulse = Math.max(0, o.pulse - dt * 2.4);
      }
    }
    // lava embers (활성 용암 발판 근처)
    emberT += dt;
    if(state.name === 'playing' && emberT > 0.11){
      emberT = 0;
      for(let i = 0; i < RING_N; i++){
        const p = ring[i]; if(!p || p.row < 0 || !p.lavaPulse || p.lavaState !== 'active') continue;
        if(Math.abs(p.z - player.z) > 28) continue;
        spawnP({ x: p.rx + (Math.random() - 0.5) * p.w * 0.8, y: p.ry + 0.15, z: p.rz + (Math.random() - 0.5) * p.d * 0.8, vx: (Math.random() - 0.5) * 0.6, vy: 1.2 + Math.random() * 2.0, vz: (Math.random() - 0.5) * 0.6, grav: -0.3, drag: 0.2, life: 1.2 + Math.random(), size: 0.13 + Math.random() * 0.14, cr: 1, cg: 0.45, cb: 0.12, fin: 0.9 });
        break;
      }
    }
    if(camShake > 0) camShake = Math.max(0, camShake - dt * 2.8);
  }

  const SKYSTATE = { scr: [], fog: [0, 0, 0], fogD: 0.011, star: 0, aurora: 0, sun: 1, moon: 0, cloud: 0, light: 0, inited: false };
  function updateSky(dt){
    const row = state.name === 'title' ? 0 : run.maxRow;
    const ti = themeForRow(row);
    const start = themeStartRow(row);
    const within = row - start;
    const prevTi = start > 0 ? themeForRow(start - 1) : ti;
    const k = smoothstep(0, 3, within);   // 구역 진입 후 3층에 걸쳐 하늘이 이전 구역 → 새 구역으로 서서히
    const A = THEMES[prevTi], B = THEMES[ti];
    const tgtScr = [], tgtFog = mixc(A.fogRGB, B.fogRGB, k);
    for(let i = 0; i < 5; i++) tgtScr.push(mixc(A.scrRGB[i], B.scrRGB[i], k));
    const tgt = {
      fogD: A.fogD + (B.fogD - A.fogD) * k, star: A.star + (B.star - A.star) * k, aurora: A.aurora + (B.aurora - A.aurora) * k,
      sun: A.sun + (B.sun - A.sun) * k, moon: A.moon + (B.moon - A.moon) * k, cloud: k < 0.5 ? A.cloud : B.cloud, light: k < 0.5 ? A.light : B.light
    };
    if(!SKYSTATE.inited){
      SKYSTATE.scr = tgtScr; SKYSTATE.fog = tgtFog;
      SKYSTATE.fogD = tgt.fogD; SKYSTATE.star = tgt.star; SKYSTATE.aurora = tgt.aurora; SKYSTATE.sun = tgt.sun; SKYSTATE.moon = tgt.moon; SKYSTATE.cloud = tgt.cloud; SKYSTATE.light = tgt.light;
      SKYSTATE.inited = true;
    } else {
      const f = dt > 0 ? 1 - Math.exp(-dt * 2.4) : 0;
      if(f > 0){
        for(let i = 0; i < 5; i++) SKYSTATE.scr[i] = mixc(SKYSTATE.scr[i], tgtScr[i], f);
        SKYSTATE.fog = mixc(SKYSTATE.fog, tgtFog, f);
        SKYSTATE.fogD += (tgt.fogD - SKYSTATE.fogD) * f;
        SKYSTATE.star += (tgt.star - SKYSTATE.star) * f; SKYSTATE.aurora += (tgt.aurora - SKYSTATE.aurora) * f;
        SKYSTATE.sun += (tgt.sun - SKYSTATE.sun) * f; SKYSTATE.moon += (tgt.moon - SKYSTATE.moon) * f;
        SKYSTATE.cloud = tgt.cloud; SKYSTATE.light = tgt.light;
      }
    }
    SKYV.scr = SKYSTATE.scr;
    VIEW.fogR = SKYSTATE.fog[0]; VIEW.fogG = SKYSTATE.fog[1]; VIEW.fogB = SKYSTATE.fog[2];
    VIEW.fogD = SKYSTATE.fogD;
    VIEW.starOp = SKYSTATE.star; VIEW.aop = SKYSTATE.aurora;
    VIEW.sunVis = SKYSTATE.sun; VIEW.moonVis = SKYSTATE.moon;
    VIEW.cloudIdx = SKYSTATE.cloud | 0; VIEW.lightning = SKYSTATE.light;
  }

  function updateBlob(){
    let top = -Infinity, best = null;
    for(let ci = 0; ci < RING_N; ci++){
      const pp = ring[ci]; if(!pp || pp.row < 0) continue;
      const c = pp.collider; if(!c.active) continue;
      if(c.top > player.y + 0.2) continue;
      if(c.top <= top) continue;
      if(circleOverlaps(c, player.x, player.z, PHYS.RADIUS + 0.08)){ top = c.top; best = c; }
    }
    if(best === null || player.y - top > 14 || state.dead){ blobRd.show = false; blobRd.op = 0; return; }
    const d = Math.max(0, player.y - top);
    blobRd.show = true; blobRd.top = top; blobRd.plat = best.plat;
    blobRd.sc = 0.9 + d * 0.055;
    blobRd.op = clamp(0.62 - d * 0.05, 0.12, 0.62);
  }

  function updateAvatar(dt){
    if(state.name === 'title'){
      av.t += dt;
      const sw = Math.sin(av.t * 1.6) * 0.06;
      av.armL = sw; av.armR = -sw; av.armLz = 0.07; av.armRz = -0.07;
      av.legL = 0; av.legR = 0; av.bob = 0;
      av.bodyY = 1 + Math.sin(av.t * 1.8) * 0.012; av.bodyX = 1;
      av.ry = Math.atan2(cam.cur.x - player.x, cam.cur.z - player.z);
      av.visible = true;
      av.tail = 0.15 + Math.sin(worldT * 4) * 0.1;
      return;
    }
    const speed = Math.hypot(player.vx, player.vz);
    const k = 1 - Math.exp(-dt * 16);
    av.t += dt;
    av.bodyX = 1; av.bodyY = 1;
    if(player.onGround && !state.dead){
      if(speed > 0.4) player.walkPhase += dt * (4.2 + speed * 1.15);
      const amp = Math.min(1, speed / PHYS.MOVE_SPEED) * 0.85;
      const s = Math.sin(player.walkPhase) * amp;
      av.legL += (s - av.legL) * k;
      av.legR += (-s - av.legR) * k;
      av.armL += (-s * 0.9 - av.armL) * k;
      av.armR += (s * 0.9 - av.armR) * k;
      av.armLz += (0.07 - av.armLz) * k;
      av.armRz += (-0.07 - av.armRz) * k;
      av.bob = Math.abs(Math.sin(player.walkPhase)) * 0.05 * amp;
      if(speed < 0.4){
        av.bob = 0;
        av.armL += (Math.sin(av.t * 1.7) * 0.04 - av.armL) * k;
        av.armR += (-Math.sin(av.t * 1.7) * 0.04 - av.armR) * k;
      }
    } else {
      const rising = player.vy > 1.5;
      av.legL += ((rising ? -0.55 : 0.35) - av.legL) * k;
      av.legR += ((rising ? 0.5 : -0.45) - av.legR) * k;
      av.armL += ((rising ? -2.5 : -1.6) - av.armL) * k;
      av.armR += ((rising ? -2.3 : -1.5) - av.armR) * k;
      av.armLz += (0.35 - av.armLz) * k;
      av.armRz += (-0.35 - av.armRz) * k;
      av.bob = 0;
    }
    if(player.squash > 0) player.squash = Math.max(0, player.squash - dt * 5.5);
    else if(player.squash < 0) player.squash = Math.min(0, player.squash + dt * 4.5);
    const sq = player.squash;
    av.bodyX = 1 + sq * 0.09; av.bodyY = 1 - sq * 0.18;
    if(speed > 0.6){ const target = Math.atan2(player.vx, player.vz); player.facing = lerpAngle(player.facing, target, 1 - Math.exp(-dt * 14)); }
    av.ry = player.facing;
    av.visible = !state.dead;
    av.tail = 0.15 + Math.sin(worldT * (4 + speed * 0.8)) * 0.12 + (player.onGround ? 0 : 0.32);
  }

  // ===================================================================
  // 16. HUD
  // ===================================================================
  const hudCache = { floor: '', name: '', timer: '', best: '', deaths: '', cpLabel: '', cpW: -1 };
  function updateHud(force){
    const floor = run.maxRow + 1;
    const th = THEMES[themeForRow(run.maxRow)];
    const fs = String(floor);
    if(force || hudCache.floor !== fs){ floorNumEl.textContent = fs; hudCache.floor = fs; }
    if(force || hudCache.name !== th.name){ stageNameEl.textContent = th.short || th.name; hudCache.name = th.name; }
    const tt = fmtTime(Math.round(run.time * 1000));
    if(force || hudCache.timer !== tt){ timerEl.textContent = tt; hudCache.timer = tt; }
    const bs = String(Math.max(saved.infBest || 0, floor));
    if(force || hudCache.best !== bs){ bestNumEl.textContent = bs; hudCache.best = bs; }
    const ds = String(run.deaths);
    if(force || hudCache.deaths !== ds){ deathNumEl.textContent = ds; hudCache.deaths = ds; }
    const inSec = (floor - 1) % CP_EVERY;
    const w = Math.round((inSec / (CP_EVERY - 1)) * 100);
    if(force || hudCache.cpW !== w){ cpFillEl.style.width = w + '%'; hudCache.cpW = w; }
    let nextCp = (Math.floor((floor - 1) / CP_EVERY) + 1) * CP_EVERY;
    if(nextCp === floor) nextCp += CP_EVERY;
    const lbl = '체크포인트 ' + nextCp + '층';
    if(force || hudCache.cpLabel !== lbl){ cpLabelEl.textContent = lbl; hudCache.cpLabel = lbl; }
  }

  // ===================================================================
  // 17. SOFTWARE 3D RENDERER (Canvas 2D)
  // ===================================================================
  let drawnPolys = 0;
  const items = [];
  const CULL_DIST = 96;
  function pushItem(z, fn){ items.push({ z: z, fn: fn }); }
  const _p0 = { x: 0, y: 0, z: 0 }, _p1 = { x: 0, y: 0, z: 0 }, _p2 = { x: 0, y: 0, z: 0 }, _p3 = { x: 0, y: 0, z: 0 }, _pj = { x: 0, y: 0, z: 0 };

  function depthOf(x, y, z){
    return (x - VIEW.px) * VIEW.fx + (y - VIEW.py) * VIEW.fy + (z - VIEW.pz) * VIEW.fz;
  }
  function project(x, y, z, out){
    const dx = x - VIEW.px, dy = y - VIEW.py, dz = z - VIEW.pz;
    const cz = dx * VIEW.fx + dy * VIEW.fy + dz * VIEW.fz;
    if(cz < 0.22) return false;
    const s = VIEW.focal / cz;
    out.x = VIEW.cx + (dx * VIEW.rx + dy * VIEW.ry + dz * VIEW.rz) * s;
    out.y = VIEW.cy - (dx * VIEW.ux + dy * VIEW.uy + dz * VIEW.uz) * s;
    out.z = cz;
    return true;
  }
  function fogAt(dist){
    const k = VIEW.fogD * dist;
    const f = 1 - Math.exp(-k * k);
    return f > 0.92 ? 0.92 : f;
  }

  function setViewBasis(){
    VIEW.px = cam.cur.x; VIEW.py = cam.cur.y; VIEW.pz = cam.cur.z;
    let fx = cam.look.x - VIEW.px, fy = cam.look.y - VIEW.py, fz = cam.look.z - VIEW.pz;
    let m = Math.hypot(fx, fy, fz) || 1; fx /= m; fy /= m; fz /= m;
    let rx = fz, rz = -fx; m = Math.hypot(rx, rz) || 1; rx /= m; rz /= m;
    VIEW.fx = fx; VIEW.fy = fy; VIEW.fz = fz;
    VIEW.rx = rx; VIEW.ry = 0; VIEW.rz = rz;
    VIEW.ux = fy * rz - fz * VIEW.ry; VIEW.uy = fz * rx - fx * rz; VIEW.uz = fx * VIEW.ry - fy * rx;
    VIEW.focal = (VIEW.h * 0.5) / Math.tan(VIEW.fov * Math.PI / 360);
    VIEW.cx = VIEW.w * 0.5; VIEW.cy = VIEW.h * 0.5;
  }

  // ---------- sky ----------
  function skyProject(dir, out){
    const p = clamp(cam.pitch * 0.42, -0.30, 0.66), yaw = cam.yaw;
    const cp = Math.cos(p), sp = Math.sin(p), sy = Math.sin(yaw), cy = Math.cos(yaw);
    const fx = -sy * cp, fy = -sp, fz = cy * cp;
    const rx = cy, rz = sy;
    const ux = fy * rz, uy = fz * rx - fx * rz, uz = -fy * rx;
    const cz = dir.x * fx + dir.y * fy + dir.z * fz;
    if(cz <= 0.08) return false;
    const s = VIEW.focal / cz;
    out.x = VIEW.cx + (dir.x * rx + dir.z * rz) * s;
    out.y = VIEW.cy - (dir.x * ux + dir.y * uy + dir.z * uz) * s;
    out.z = cz;
    return true;
  }

  function drawSky(ctx){
    const w = VIEW.w, h = VIEW.h;
    const sc = SKYV.scr;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, cssArr(sc[0]));
    g.addColorStop(0.30, cssArr(sc[1]));
    g.addColorStop(0.62, cssArr(sc[2]));
    g.addColorStop(0.86, cssArr(sc[3]));
    g.addColorStop(1, cssArr(sc[4]));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    // sun glow
    const sv = VIEW.sunVis;
    if(sv > 0.02 && skyProject(SUN_DIR, _pj)){
      const sx = _pj.x, sy = _pj.y, R = h * 0.62;
      const gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, R);
      gr.addColorStop(0, cssArr([255, 246, 214], 0.95 * sv));
      gr.addColorStop(0.07, cssArr([255, 228, 170], 0.78 * sv));
      gr.addColorStop(0.26, cssArr([255, 186, 130], 0.32 * sv));
      gr.addColorStop(1, cssArr([255, 150, 110], 0));
      ctx.fillStyle = gr; ctx.fillRect(sx - R, sy - R, R * 2, R * 2);
    }
    // moon glow
    const mv = VIEW.moonVis;
    if(mv > 0.02 && skyProject(MOON_DIR, _pj)){
      const sx = _pj.x, sy = _pj.y, R = h * 0.34, mr = h * 0.026;
      const gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, R);
      gr.addColorStop(0, cssArr([235, 244, 255], 0.85 * mv));
      gr.addColorStop(0.16, cssArr([186, 212, 255], 0.42 * mv));
      gr.addColorStop(1, cssArr([140, 170, 255], 0));
      ctx.fillStyle = gr; ctx.fillRect(sx - R, sy - R, R * 2, R * 2);
      ctx.fillStyle = cssArr([248, 252, 255], 0.95 * mv);
      ctx.beginPath(); ctx.arc(sx, sy, mr, 0, 6.2832); ctx.fill();
    }
    // stars
    const so = VIEW.starOp;
    if(so > 0.02){
      for(let i = 0; i < STARS.length; i++){
        const st = STARS[i];
        if(!skyProject(st, _pj)) continue;
        if(_pj.x < -4 || _pj.x > w + 4 || _pj.y < -4 || _pj.y > h * 0.8) continue;
        const tw = 0.55 + 0.45 * Math.sin(worldT * 1.8 + st.tw);
        ctx.fillStyle = 'rgba(232,240,255,' + (so * tw).toFixed(3) + ')';
        ctx.fillRect(_pj.x - st.sz * 0.5, _pj.y - st.sz * 0.5, st.sz, st.sz);
      }
    }
    // aurora
    const aop = VIEW.aop;
    if(aop > 0.02){
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for(let i = 0; i < AURORA.length; i++){
        const a = AURORA[i];
        const cw = w * a.w * 0.94, ch = h * a.h * 0.84;
        const cx = w * (0.5 + a.x) + Math.sin(worldT * 0.16 + a.ph) * w * 0.035 - cam.yaw * 46;
        const cyy = ch * 0.46 + h * a.y * 0.5;
        ctx.save();
        ctx.translate(cx, cyy);
        ctx.rotate(a.ry + Math.sin(worldT * 0.21 + a.ph) * 0.03);
        ctx.globalAlpha = Math.min(0.92, aop * (0.74 + 0.14 * Math.sin(worldT * 0.5 + a.ph)));
        ctx.drawImage(AURORA_SPR, -cw * 0.5, -ch * 0.5, cw, ch);
        ctx.restore();
      }
      ctx.restore();
    }
    // storm lightning
    if(VIEW.lightning > 0.5){
      const wv = Math.sin(worldT * 9.7) * Math.sin(worldT * 3.3 + 1.3) + Math.sin(worldT * 23.1) * 0.25;
      const lf = Math.max(0, (wv - 0.78) / 0.22);
      if(lf > 0.01){ ctx.fillStyle = 'rgba(205,230,255,' + (0.34 * lf).toFixed(3) + ')'; ctx.fillRect(0, 0, w, h); }
    }
  }

  // ---------- textured quad (piecewise-affine, 2 triangles) ----------
  function texQuad(x0, y0, x1, y1, x2, y2, x3, y3, img){
    const ctx = g2d, dpr = VIEW.dpr, S = TS;
    let a = (x1 - x0) / S, b = (y1 - y0) / S, c = (x3 - x0) / S, d = (y3 - y0) / S, e = x0, f = y0;
    ctx.save();
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x3, y3); ctx.closePath(); ctx.clip();
    ctx.setTransform(dpr * a, dpr * b, dpr * c, dpr * d, dpr * e, dpr * f);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
    a = (x2 - x3) / S; c = -(x1 - x2) / S; e = x3 + x1 - x2;
    b = (y2 - y3) / S; d = -(y1 - y2) / S; f = y3 + y1 - y2;
    ctx.save();
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath(); ctx.clip();
    ctx.setTransform(dpr * a, dpr * b, dpr * c, dpr * d, dpr * e, dpr * f);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }

  // ---------- oriented box (8 corners, visible faces only) ----------
  const BW = new Float64Array(24), BS = new Float64Array(16), BV = new Uint8Array(8);
  const F_TOP = [2, 6, 7, 3], F_NZ = [0, 4, 6, 2], F_PZ = [1, 5, 7, 3], F_PX = [4, 5, 7, 6], F_NX = [0, 1, 3, 2];

  function drawBox(cx, cy, cz, axx, axy, axz, ayx, ayy, ayz, azx, azy, azz, hx, hy, hz, st){
    for(let i = 0; i < 8; i++){
      const sx = (i & 4) ? hx : -hx, sy = (i & 2) ? hy : -hy, sz = (i & 1) ? hz : -hz;
      BW[i * 3] = cx + axx * sx + ayx * sy + azx * sz;
      BW[i * 3 + 1] = cy + axy * sx + ayy * sy + azy * sz;
      BW[i * 3 + 2] = cz + axz * sx + ayz * sy + azz * sz;
      BV[i] = project(BW[i * 3], BW[i * 3 + 1], BW[i * 3 + 2], _p0) ? 1 : 0;
      BS[i * 2] = _p0.x; BS[i * 2 + 1] = _p0.y;
    }
    let m = Math.hypot(axx, axy, axz) || 1; const nx0 = axx / m, ny0 = axy / m, nz0 = axz / m;
    m = Math.hypot(ayx, ayy, ayz) || 1; const nx1 = ayx / m, ny1 = ayy / m, nz1 = ayz / m;
    m = Math.hypot(azx, azy, azz) || 1; const nx2 = azx / m, ny2 = azy / m, nz2 = azz / m;
    const ctx = g2d;
    const sideBase = st.side;
    const fogR = VIEW.fogR, fogG = VIEW.fogG, fogB = VIEW.fogB;

    const sideFace = function(ci, nx, ny, nz){
      const i0 = ci[0], i1 = ci[1], i2 = ci[2], i3 = ci[3];
      if(!BV[i0] || !BV[i1] || !BV[i2] || !BV[i3]) return;
      const fx = (BW[i0 * 3] + BW[i1 * 3] + BW[i2 * 3] + BW[i3 * 3]) * 0.25;
      const fy = (BW[i0 * 3 + 1] + BW[i1 * 3 + 1] + BW[i2 * 3 + 1] + BW[i3 * 3 + 1]) * 0.25;
      const fz = (BW[i0 * 3 + 2] + BW[i1 * 3 + 2] + BW[i2 * 3 + 2] + BW[i3 * 3 + 2]) * 0.25;
      if(nx * (VIEW.px - fx) + ny * (VIEW.py - fy) + nz * (VIEW.pz - fz) <= 0) return;
      const dist = Math.sqrt((fx - VIEW.px) * (fx - VIEW.px) + (fy - VIEW.py) * (fy - VIEW.py) + (fz - VIEW.pz) * (fz - VIEW.pz));
      const f = fogAt(dist);
      const dot = nx * LIGHT.x + ny * LIGHT.y + nz * LIGHT.z;
      const sh = 0.58 + 0.42 * (0.5 + 0.5 * dot);
      let r = sideBase[0] * sh, g = sideBase[1] * sh, b = sideBase[2] * sh;
      r += (fogR - r) * f; g += (fogG - g) * f; b += (fogB - b) * f;
      ctx.beginPath();
      ctx.moveTo(BS[i0 * 2], BS[i0 * 2 + 1]); ctx.lineTo(BS[i1 * 2], BS[i1 * 2 + 1]);
      ctx.lineTo(BS[i2 * 2], BS[i2 * 2 + 1]); ctx.lineTo(BS[i3 * 2], BS[i3 * 2 + 1]); ctx.closePath();
      ctx.fillStyle = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
      ctx.fill();
      ctx.strokeStyle = 'rgba(8,4,22,0.34)'; ctx.lineWidth = 1; ctx.lineJoin = 'round';
      ctx.stroke();
      drawnPolys++;
      if(st.bricks){
        ctx.strokeStyle = 'rgba(0,0,0,0.17)'; ctx.lineWidth = 1;
        for(let t = 0.34; t < 0.9; t += 0.34){
          ctx.beginPath();
          ctx.moveTo(BS[i0 * 2] + (BS[i3 * 2] - BS[i0 * 2]) * t, BS[i0 * 2 + 1] + (BS[i3 * 2 + 1] - BS[i0 * 2 + 1]) * t);
          ctx.lineTo(BS[i1 * 2] + (BS[i2 * 2] - BS[i1 * 2]) * t, BS[i1 * 2 + 1] + (BS[i2 * 2 + 1] - BS[i1 * 2 + 1]) * t);
          ctx.stroke();
        }
      }
      if(st.stripe){
        const sc = st.stripeCol;
        ctx.strokeStyle = 'rgba(' + (sc[0] | 0) + ',' + (sc[1] | 0) + ',' + (sc[2] | 0) + ',0.9)';
        ctx.lineWidth = Math.max(1, Math.min(3.5, Math.abs(BS[i2 * 2 + 1] - BS[i1 * 2 + 1]) * 0.16));
        for(let t = 0.3; t < 0.8; t += 0.42){
          ctx.beginPath();
          ctx.moveTo(BS[i0 * 2] + (BS[i3 * 2] - BS[i0 * 2]) * t, BS[i0 * 2 + 1] + (BS[i3 * 2 + 1] - BS[i0 * 2 + 1]) * t);
          ctx.lineTo(BS[i1 * 2] + (BS[i2 * 2] - BS[i1 * 2]) * t, BS[i1 * 2 + 1] + (BS[i2 * 2 + 1] - BS[i1 * 2 + 1]) * t);
          ctx.stroke();
        }
      }
    };

    sideFace(F_NZ, -nx2, -ny2, -nz2);
    sideFace(F_PZ, nx2, ny2, nz2);
    sideFace(F_PX, nx0, ny0, nz0);
    sideFace(F_NX, -nx0, -ny0, -nz0);

    // top face
    {
      const i0 = F_TOP[0], i1 = F_TOP[1], i2 = F_TOP[2], i3 = F_TOP[3];
      if(BV[i0] && BV[i1] && BV[i2] && BV[i3]){
        const fx = (BW[i0 * 3] + BW[i1 * 3] + BW[i2 * 3] + BW[i3 * 3]) * 0.25;
        const fy = (BW[i0 * 3 + 1] + BW[i1 * 3 + 1] + BW[i2 * 3 + 1] + BW[i3 * 3 + 1]) * 0.25;
        const fz = (BW[i0 * 3 + 2] + BW[i1 * 3 + 2] + BW[i2 * 3 + 2] + BW[i3 * 3 + 2]) * 0.25;
        if(nx1 * (VIEW.px - fx) + ny1 * (VIEW.py - fy) + nz1 * (VIEW.pz - fz) > 0){
          const dist = Math.sqrt((fx - VIEW.px) * (fx - VIEW.px) + (fy - VIEW.py) * (fy - VIEW.py) + (fz - VIEW.pz) * (fz - VIEW.pz));
          const f = fogAt(dist);
          const x0 = BS[i0 * 2], y0 = BS[i0 * 2 + 1], x1 = BS[i1 * 2], y1 = BS[i1 * 2 + 1];
          const x2 = BS[i2 * 2], y2 = BS[i2 * 2 + 1], x3 = BS[i3 * 2], y3 = BS[i3 * 2 + 1];
          if(st.tile){
            ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath();
            ctx.fillStyle = st.edge; ctx.fill();
            texQuad(x0, y0, x1, y1, x2, y2, x3, y3, st.tile);
            if(st.stripe){
              const sc = st.stripeCol;
              ctx.strokeStyle = 'rgba(' + (sc[0] | 0) + ',' + (sc[1] | 0) + ',' + (sc[2] | 0) + ',0.85)';
              ctx.lineWidth = Math.max(1, Math.min(3.5, Math.hypot(x3 - x0, y3 - y0) * 0.14));
              for(let k = 1; k <= 2; k++){
                const t = k / 3;
                ctx.beginPath();
                ctx.moveTo(x0 + (x3 - x0) * t, y0 + (y3 - y0) * t); ctx.lineTo(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t);
                ctx.stroke();
              }
            }
            if(f > 0.02){
              ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath();
              ctx.fillStyle = 'rgba(' + (fogR | 0) + ',' + (fogG | 0) + ',' + (fogB | 0) + ',' + f.toFixed(3) + ')'; ctx.fill();
            }
          } else {
            const base = st.top || st.side;
            const dot = nx1 * LIGHT.x + ny1 * LIGHT.y + nz1 * LIGHT.z;
            const sh = 0.62 + 0.42 * (0.5 + 0.5 * dot);
            let r = base[0] * sh, g = base[1] * sh, b = base[2] * sh;
            r += (fogR - r) * f; g += (fogG - g) * f; b += (fogB - b) * f;
            ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath();
            ctx.fillStyle = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')'; ctx.fill();
            ctx.strokeStyle = 'rgba(8,4,22,0.34)'; ctx.lineWidth = 1; ctx.lineJoin = 'round'; ctx.stroke();
          }
          drawnPolys++;
        }
      }
    }
  }

  // ---------- additive helpers ----------
  function addGlow(ctx, x, y, z, rad, col, alpha){
    if(!project(x, y, z, _p0)) return;
    const R = rad * VIEW.focal / _p0.z;
    if(R < 1) return;
    const gr = ctx.createRadialGradient(_p0.x, _p0.y, 0, _p0.x, _p0.y, R);
    gr.addColorStop(0, cssArr(col, alpha)); gr.addColorStop(0.4, cssArr(col, alpha * 0.45)); gr.addColorStop(1, cssArr(col, 0));
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = gr; ctx.fillRect(_p0.x - R, _p0.y - R, R * 2, R * 2);
    ctx.restore();
  }

  function drawDisc(cx, cy, cz, r, col, alpha){
    if(!project(cx, cy, cz, _p0)) return;
    if(!project(cx + r, cy, cz, _p1)) return;
    if(!project(cx, cy, cz + r, _p2)) return;
    const rx = Math.max(0.5, Math.abs(_p1.x - _p0.x)), ry = Math.max(0.35, Math.abs(_p2.y - _p0.y));
    const ctx = g2d;
    ctx.beginPath(); ctx.ellipse(_p0.x, _p0.y, rx, ry, 0, 0, 6.2832);
    ctx.fillStyle = cssArr(col, alpha); ctx.fill();
    ctx.strokeStyle = 'rgba(8,4,22,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    drawnPolys++;
  }

  // triangle with back-face culling, lambert shading & fog
  function drawTri3(ax, ay, az, bx, by, bz, cx, cy, cz, col, alpha, noFog){
    if(!project(ax, ay, az, _p0) || !project(bx, by, bz, _p1) || !project(cx, cy, cz, _p2)) return;
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3, mz = (az + bz + cz) / 3;
    if(nx * (VIEW.px - mx) + ny * (VIEW.py - my) + nz * (VIEW.pz - mz) <= 0) return;
    const lam = Math.max(0, nx * LIGHT.x + ny * LIGHT.y + nz * LIGHT.z);
    const f = 0.68 + 0.46 * lam;
    let r = col[0] * f, g = col[1] * f, b = col[2] * f;
    if(!noFog){
      const dist = Math.sqrt((mx - VIEW.px) * (mx - VIEW.px) + (my - VIEW.py) * (my - VIEW.py) + (mz - VIEW.pz) * (mz - VIEW.pz));
      const fg = fogAt(dist);
      r += (VIEW.fogR - r) * fg; g += (VIEW.fogG - g) * fg; b += (VIEW.fogB - b) * fg;
    }
    const ctx = g2d;
    ctx.beginPath(); ctx.moveTo(_p0.x, _p0.y); ctx.lineTo(_p1.x, _p1.y); ctx.lineTo(_p2.x, _p2.y); ctx.closePath();
    ctx.fillStyle = cssArr([r, g, b], alpha === undefined ? 1 : alpha); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 0.8; ctx.lineJoin = 'round'; ctx.stroke();
    drawnPolys++;
  }

  // octahedron crystal
  function drawCrystal(cx, cy, cz, R, yScale, rot, col, alpha, glow){
    if(glow !== false){
      if(project(cx, cy, cz, _p0) && R * 3.2 * VIEW.focal / _p0.z > 11) addGlow(g2d, cx, cy, cz, R * 3.2, col, 0.22 * (alpha === undefined ? 1 : alpha));
    }
    const top = cy + R * yScale, bot = cy - R * yScale;
    const ex = [], ez = [];
    for(let k = 0; k < 4; k++){ const a = rot + k * Math.PI * 0.5; ex.push(cx + Math.cos(a) * R); ez.push(cz + Math.sin(a) * R); }
    for(let k = 0; k < 4; k++){
      const k2 = (k + 1) & 3;
      drawTri3(ex[k], cy, ez[k], cx, top, cz, ex[k2], cy, ez[k2], col, alpha, true);
      drawTri3(ex[k], cy, ez[k], ex[k2], cy, ez[k2], cx, bot, cz, col, alpha, true);
    }
  }

  function drawPillar(x, y0, z0, h, rBot, rTop, col, alpha){
    if(alpha <= 0.01) return;
    if(!project(x, y0, z0, _p0)) return;
    if(!project(x, y0 + h, z0, _p1)) return;
    const wb = rBot * VIEW.focal / _p0.z, wt = rTop * VIEW.focal / _p1.z;
    const ctx = g2d;
    const g = ctx.createLinearGradient(0, _p0.y, 0, _p1.y);
    g.addColorStop(0, cssArr(col, alpha)); g.addColorStop(0.5, cssArr(col, alpha * 0.45)); g.addColorStop(1, cssArr(col, 0));
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(_p0.x - wb, _p0.y); ctx.lineTo(_p0.x + wb, _p0.y); ctx.lineTo(_p1.x + wt, _p1.y); ctx.lineTo(_p1.x - wt, _p1.y); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // ---------- world items: platforms / pads / sweepers / checkpoints ----------
  function platformDepth(p){
    if(player.groundObj === p.collider) return depthOf(player.x, player.y + 0.9, player.z) + 1.2;
    return depthOf(p.rx, p.ry, p.rz);
  }
  function styleForPlatform(p){
    if(p.kind === 'lava'){
      if(p.lavaState === 'active') return STYLES.lavaA[((worldT * 8) | 0) % 3];
      if(p.lavaState === 'warn') return STYLES.lavaWarn;
      return STYLES.lavaSafe;
    }
    if(p.ice) return STYLES.ice;
    if(p.kind === 'beam') return STYLES.beamStyle[p.theme];
    return STYLES.theme[p.theme];
  }
  function drawPlatform(p){
    const vis = p.vis === undefined ? 1 : p.vis;
    if(vis <= 0.02) return;
    const al = p.alpha === undefined ? 1 : p.alpha;
    if(al <= 0.02) return;
    const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw);
    const hx = p.w * 0.5 * vis, hz = p.d * 0.5 * vis, hy = p.h * 0.5 * vis;
    const cy = p.ry - p.h * 0.5 * vis;
    const st = styleForPlatform(p);
    const ctx = g2d;
    if(al < 0.995) ctx.save();
    if(al < 0.995) ctx.globalAlpha = al;
    drawBox(p.rx, cy, p.rz, cs, 0, -sn, 0, 1, 0, sn, 0, cs, hx, hy, hz, st);
    if(p.kind === 'lava' && p.lavaState === 'active') addGlow(ctx, p.rx, p.ry + 0.12, p.rz, p.w * 1.05, [255, 132, 44], 0.32 + 0.08 * Math.sin(worldT * 6));
    else if(p.kind === 'lava' && p.lavaState === 'warn') addGlow(ctx, p.rx, p.ry + 0.12, p.rz, p.w * 0.9, [255, 176, 66], 0.14 + 0.13 * Math.abs(Math.sin(worldT * 14)));
    if(p.crumble && p.crumbleState === 'shake') addGlow(ctx, p.rx, p.ry + 0.18, p.rz, p.w * 0.78, [255, 120, 90], 0.2);
    if(al < 0.995) ctx.restore();
  }
  function drawSpringPad(p){
    const sq = p.padPulse > 0 ? Math.sin(p.padPulse * Math.PI) : 0;
    const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw);
    const hx = (p.w - 0.36) * 0.5 * (1 + 0.1 * sq), hz = (p.d - 0.36) * 0.5 * (1 + 0.1 * sq);
    const hy = 0.11 * (1 - 0.5 * sq);
    const cy = p.ry + 0.11 - 0.06 * sq;
    drawBox(p.rx, cy, p.rz, cs, 0, -sn, 0, 1, 0, sn, 0, cs, hx, hy, hz, STYLES.spring);
  }
  function drawSweeper(p){
    const sc = p.sweep;
    drawDisc(p.x, p.y + 0.085, p.z, 0.70, STYLES.hub[p.theme], 0.95);
    const bars = sc.double ? 2 : 1;
    for(let b = 0; b < bars; b++){
      const a = sc.angle + b * Math.PI;
      const cs = Math.cos(a), sn = Math.sin(a);
      drawBox(p.x, p.y + 0.26, p.z, cs, 0, -sn, 0, 1, 0, sn, 0, cs, sc.len * 0.5, 0.22, 0.15, STYLES.beamStyle[p.theme]);
    }
    drawBox(p.rx, p.ry + 0.28, p.rz, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0.24, 0.30, 0.24, STYLES.beamStyle[p.theme]);
  }
  function drawCheckpoint(p){
    const o = p.cpState, ctx = g2d;
    if(!o) return;
    const rad = 1.28 * (1 + Math.sin(o.pulse * Math.PI) * 0.16);
    const yR = p.y + 0.045;
    if(project(p.x, yR, p.z, _p0) && project(p.x + rad, yR, p.z, _p1) && project(p.x, yR, p.z + rad, _p2)){
      const rx = Math.max(1, Math.abs(_p1.x - _p0.x)), ry = Math.max(0.8, Math.abs(_p2.y - _p0.y));
      const ringC = o.active ? [70, 245, 190] : [206, 214, 255];
      ctx.beginPath(); ctx.ellipse(_p0.x, _p0.y, rx * 0.82, ry * 0.82, 0, 0, 6.2832);
      ctx.fillStyle = o.active ? 'rgba(10,56,50,0.72)' : 'rgba(18,16,44,0.80)'; ctx.fill();
      ctx.lineWidth = Math.max(1.2, rx * 0.13); ctx.strokeStyle = cssArr(ringC, o.active ? 0.95 : 0.85);
      ctx.beginPath(); ctx.ellipse(_p0.x, _p0.y, rx, ry, 0, 0, 6.2832); ctx.stroke();
      ctx.lineWidth = Math.max(0.8, rx * 0.055); ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath(); ctx.ellipse(_p0.x, _p0.y, rx * 0.88, ry * 0.88, 0, 0, 6.2832); ctx.stroke();
      ctx.lineWidth = Math.max(0.8, rx * 0.05); ctx.strokeStyle = cssArr(ringC, 0.7);
      ctx.beginPath(); ctx.ellipse(_p0.x, _p0.y, rx * 0.52, ry * 0.52, 0, 0, 6.2832); ctx.stroke();
      if(o.active){
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(60,255,190,' + (0.26 + 0.12 * Math.sin(worldT * 3.2)).toFixed(3) + ')';
        ctx.lineWidth = Math.max(2, rx * 0.30);
        ctx.beginPath(); ctx.ellipse(_p0.x, _p0.y, rx, ry, 0, 0, 6.2832); ctx.stroke();
        ctx.restore();
      }
      drawnPolys++;
    }
    const cy = p.y + 2.3 + Math.sin(worldT * 1.8 + p.row * 0.7) * 0.12;
    drawCrystal(p.x, cy, p.z, 0.36, 1, worldT * 1.4 + p.row, o.active ? [70, 245, 190] : [196, 200, 250], 0.92);
    if(o.op > 0.02) drawPillar(p.x, p.y, p.z, 8.0, 0.62, 0.26, [53, 242, 180], o.op * (0.34 + Math.sin(worldT * 2.4) * 0.06));
  }

  // ---------- clouds ----------
  function drawCloud(c){
    const ctx = g2d;
    const spr = CLOUD_SPR[VIEW.cloudIdx] || CLOUD_SPR[0];
    const list = c.blobs;
    if(!list || !list.length) return;
    for(let i = 0; i < list.length; i++){ list[i].cz = depthOf(list[i].x, list[i].y, list[i].z); }
    const sorted = list.slice().sort(function(a, b){ return b.cz - a.cz; });
    for(let i = 0; i < sorted.length; i++){
      const b = sorted[i];
      if(!project(b.x, b.y, b.z, _p0)) continue;
      if(_p0.z < 5.5) continue;
      const s = VIEW.focal / _p0.z;
      const rx = b.rx * s, ry = b.ry * s;
      if(rx < 1 || rx > VIEW.h * 1.15) continue;
      ctx.globalAlpha = 0.95;
      ctx.drawImage(spr, _p0.x - rx, _p0.y - ry, rx * 2, ry * 2);
    }
    ctx.globalAlpha = 1;
  }

  // ---------- floating rock islands ----------
  function drawRockIsland(rk){
    const w = rk.w, h = rk.h;
    const R = w * 0.52;
    drawBox(rk.x, rk.y + 0.28, rk.z, 1, 0, 0, 0, 1, 0, 0, 0, 1, w * 0.5, 0.275, w * 0.43, { side: STYLES_ROCK.side, top: STYLES_ROCK.top });
    const bx = [], bz = [];
    for(let k = 0; k < 6; k++){ const a = rk.ph + k * Math.PI / 3; bx.push(rk.x + Math.cos(a) * R); bz.push(rk.z + Math.sin(a) * R); }
    for(let k = 0; k < 6; k++){
      const k2 = (k + 1) % 6;
      drawTri3(bx[k], rk.y - 0.02, bz[k], bx[k2], rk.y - 0.02, bz[k2], rk.x, rk.y - h, rk.z, STYLES_ROCK.under, 1);
    }
    const ccs = Math.cos(0.25), csn = Math.sin(0.25);
    drawBox(rk.x + w * 0.08, rk.y + 0.72, rk.z - w * 0.05, ccs, 0, -csn, 0, 1, 0, csn, 0, ccs, w * 0.25, 0.25, w * 0.21, { side: STYLES_ROCK.side, top: STYLES_ROCK.top });
    drawCrystal(rk.x + w * 0.08, rk.y + 1.28, rk.z - w * 0.05, w * 0.15, 1.25, worldT * 0.4 + rk.ph, rk.glow || [140, 140, 220], 0.95);
  }
  const STYLES_ROCK = { side: hexRgb('#4a3d7e'), top: hexRgb('#6a5aa8'), under: hexRgb('#3c3272') };

  // ---------- avatar ----------
  function rotX(a){ const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }
  function rotZ(a){ const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; }
  function m3mul(a, b){
    const o = new Array(9);
    for(let r = 0; r < 3; r++) for(let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
    return o;
  }
  function m3v(m, v){ return [ m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2] ]; }

  function avatarParts(){
    const L = [];
    const legR = rotX(av.legL), legRR = rotX(av.legR);
    L.push({ pv: [-0.19, 0.64, 0], R: legR, c: [0, -0.28, 0], h: [0.15, 0.28, 0.17], col: AV_COL.pants });
    L.push({ pv: [-0.19, 0.64, 0], R: legR, c: [0, -0.575, 0.03], h: [0.165, 0.075, 0.21], col: AV_COL.shoe });
    L.push({ pv: [0.19, 0.64, 0], R: legRR, c: [0, -0.28, 0], h: [0.15, 0.28, 0.17], col: AV_COL.pants });
    L.push({ pv: [0.19, 0.64, 0], R: legRR, c: [0, -0.575, 0.03], h: [0.165, 0.075, 0.21], col: AV_COL.shoe });
    L.push({ pv: null, c: [0, 1.0, 0], h: [0.39, 0.36, 0.22], col: AV_COL.shirt });
    L.push({ pv: null, c: [0, 0.67, 0], h: [0.40, 0.05, 0.23], col: AV_COL.shirtD });
    L.push({ pv: null, c: [0, 1.12, 0.225], h: [0.15, 0.05, 0.015], col: AV_COL.emblem });
    L.push({ pv: null, c: [0, 1.34, 0], h: [0.26, 0.065, 0.26], col: AV_COL.scarf });
    const armL = m3mul(rotZ(av.armLz), rotX(av.armL)), armR = m3mul(rotZ(av.armRz), rotX(av.armR));
    L.push({ pv: [-0.52, 1.30, 0], R: armL, c: [0, -0.25, 0], h: [0.12, 0.25, 0.15], col: AV_COL.shirt });
    L.push({ pv: [-0.52, 1.30, 0], R: armL, c: [0, -0.50, 0], h: [0.125, 0.05, 0.155], col: AV_COL.shirtD });
    L.push({ pv: [-0.52, 1.30, 0], R: armL, c: [0, -0.63, 0], h: [0.11, 0.08, 0.13], col: AV_COL.skin });
    L.push({ pv: [0.52, 1.30, 0], R: armR, c: [0, -0.25, 0], h: [0.12, 0.25, 0.15], col: AV_COL.shirt });
    L.push({ pv: [0.52, 1.30, 0], R: armR, c: [0, -0.50, 0], h: [0.125, 0.05, 0.155], col: AV_COL.shirtD });
    L.push({ pv: [0.52, 1.30, 0], R: armR, c: [0, -0.63, 0], h: [0.11, 0.08, 0.13], col: AV_COL.skin });
    L.push({ pv: null, c: [0, 1.60, 0], h: [0.24, 0.23, 0.23], col: AV_COL.skin });
    L.push({ pv: null, c: [0, 1.85, -0.01], h: [0.26, 0.075, 0.25], col: AV_COL.hair });
    L.push({ pv: null, c: [0, 1.65, -0.2], h: [0.26, 0.20, 0.06], col: AV_COL.hair });
    L.push({ pv: null, c: [-0.11, 1.61, 0.232], h: [0.0375, 0.05, 0.015], col: AV_COL.eye });
    L.push({ pv: null, c: [0.11, 1.61, 0.232], h: [0.0375, 0.05, 0.015], col: AV_COL.eye });
    L.push({ pv: null, R: rotX(av.tail), c: [0.3, 1.1, 0.25], h: [0.08, 0.21, 0.04], col: AV_COL.scarf });
    return L;
  }
  function drawAvatar(){
    // 3D 캐릭터 스프라이트 — 카메라를 향한 빌보드 (발 위치·키는 3D 투영으로 맞춘다)
    if(window.PBAvatar && PBAvatar.spriteReady && PBAvatar.spriteReady()){
      const avt = pbAvatar || PBAvatar.load();
      if(avt && project(player.x, player.y, player.z, _p0) && project(player.x, player.y + 2.0, player.z, _p1)){
        const hPx = Math.hypot(_p1.x - _p0.x, _p1.y - _p0.y);
        const lat = Math.sin(av.ry) * VIEW.rx + Math.cos(av.ry) * VIEW.rz;
        if(Math.abs(lat) > 0.06) avFace = lat >= 0 ? 1 : -1;
        PBAvatar.drawChar3D(g2d, { id: avt.char3d, x: _p0.x, y: _p0.y + hPx * 0.012, h: hPx, face: avFace });
        return;
      }
    }
    // 짭블록스 공용 아바타(pb_avatar)의 블록 부품을 그대로 3D 상자로 그린다 (스프라이트 로딩 전에만 잠깐)
    if(window.PBAvatar){
      const avt = pbAvatar || PBAvatar.load();
      if(avt){
        const pose = { legL: av.legL, legR: av.legR, armL: av.armL, armR: av.armR, armLz: av.armLz, armRz: av.armRz };
        const raw = PBAvatar.boxes(avt, pose);
        const ry = av.ry, cr = Math.cos(ry), sr = Math.sin(ry);
        const sx = av.bodyX, sy = av.bodyY;
        const Mb = [ cr * sx, 0, sr * sx, 0, sy, 0, -sr * sx, 0, cr * sx ];
        const ox = player.x, oy = player.y + av.bob, oz = player.z;
        const list = [];
        for(let i = 0; i < raw.length; i++){
          const p = raw[i];
          const wc = m3v(Mb, p.c);
          const wx = ox + wc[0], wy = oy + wc[1], wz = oz + wc[2];
          const ax = m3v(Mb, p.ax), ay = m3v(Mb, p.ay), az = m3v(Mb, p.az);
          list.push({ z: depthOf(wx, wy, wz), wx: wx, wy: wy, wz: wz, ax: ax, ay: ay, az: az, h: p.h, col: p.col });
        }
        list.sort(function(a, b){ return b.z - a.z; });
        for(let i = 0; i < list.length; i++){
          const q = list[i];
          const col = hexRgb(q.col);
          drawBox(q.wx, q.wy, q.wz, q.ax[0], q.ax[1], q.ax[2], q.ay[0], q.ay[1], q.ay[2], q.az[0], q.az[1], q.az[2], q.h[0], q.h[1], q.h[2], { side: col, top: col });
        }
        return;
      }
    }
    const PARTS = avatarParts();
    const ry = av.ry, cr = Math.cos(ry), sr = Math.sin(ry);
    const sx = av.bodyX, sy = av.bodyY;
    const Mb = [ cr * sx, 0, sr * sx, 0, sy, 0, -sr * sx, 0, cr * sx ];
    const ox = player.x, oy = player.y + av.bob, oz = player.z;
    const list = [];
    for(let i = 0; i < PARTS.length; i++){
      const p = PARTS[i];
      const R = p.R || null;
      let lx, ly, lz, colAxes;
      if(p.pv){
        const off = R ? m3v(R, p.c) : p.c;
        lx = p.pv[0] + off[0]; ly = p.pv[1] + off[1]; lz = p.pv[2] + off[2];
        if(R){ colAxes = [ m3v(R, [1, 0, 0]), m3v(R, [0, 1, 0]), m3v(R, [0, 0, 1]) ]; }
      } else if(R){
        lx = p.c[0]; ly = p.c[1]; lz = p.c[2];
        colAxes = [ m3v(R, [1, 0, 0]), m3v(R, [0, 1, 0]), m3v(R, [0, 0, 1]) ];
      } else { lx = p.c[0]; ly = p.c[1]; lz = p.c[2]; }
      const wc = m3v(Mb, [lx, ly, lz]);
      const wx = ox + wc[0], wy = oy + wc[1], wz = oz + wc[2];
      const ax = colAxes ? m3v(Mb, colAxes[0]) : [Mb[0], Mb[3], Mb[6]];
      const ay = colAxes ? m3v(Mb, colAxes[1]) : [Mb[1], Mb[4], Mb[7]];
      const az = colAxes ? m3v(Mb, colAxes[2]) : [Mb[2], Mb[5], Mb[8]];
      list.push({ z: depthOf(wx, wy, wz), wx: wx, wy: wy, wz: wz, ax: ax, ay: ay, az: az, h: p.h, col: p.col });
    }
    list.sort(function(a, b){ return b.z - a.z; });
    for(let i = 0; i < list.length; i++){
      const q = list[i];
      drawBox(q.wx, q.wy, q.wz, q.ax[0], q.ax[1], q.ax[2], q.ay[0], q.ay[1], q.ay[2], q.az[0], q.az[1], q.az[2], q.h[0], q.h[1], q.h[2], { side: q.col, top: q.col });
    }
  }

  function drawBlobShadow(){
    if(!blobRd.show || blobRd.op <= 0.01) return;
    const ctx = g2d;
    const r = 0.78 * blobRd.sc;
    const y = blobRd.top + 0.045;
    if(!project(player.x, y, player.z, _p0)) return;
    if(!project(player.x + r, y, player.z, _p1)) return;
    if(!project(player.x, y, player.z + r, _p2)) return;
    const rx = Math.max(1, Math.abs(_p1.x - _p0.x)), ry = Math.max(0.6, Math.abs(_p2.y - _p0.y));
    ctx.save();
    ctx.translate(_p0.x, _p0.y); ctx.scale(1, ry / rx);
    const gr = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
    gr.addColorStop(0, 'rgba(5,3,15,' + (blobRd.op * 1.15).toFixed(3) + ')');
    gr.addColorStop(0.62, 'rgba(5,3,15,' + (blobRd.op * 0.85).toFixed(3) + ')');
    gr.addColorStop(1, 'rgba(5,3,15,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, rx, 0, 6.2832); ctx.fill();
    ctx.restore();
  }

  function drawParticles(ctx){
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for(let i = 0; i < PMAX; i++){
      const p = parts[i];
      if(p.life <= 0 || p.alpha <= 0.01) continue;
      if(!project(p.x, p.y, p.z, _p0)) continue;
      const r = Math.max(0.7, p.size * VIEW.focal / _p0.z * 0.42);
      if(_p0.x < -r * 2 || _p0.x > VIEW.w + r * 2 || _p0.y < -r * 2 || _p0.y > VIEW.h + r * 2) continue;
      ctx.fillStyle = 'rgba(' + ((p.cr * 255) | 0) + ',' + ((p.cg * 255) | 0) + ',' + ((p.cb * 255) | 0) + ',' + p.alpha.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(_p0.x, _p0.y, r, 0, 6.2832); ctx.fill();
    }
    ctx.restore();
  }

  function pushWorldItems(){
    // platforms + gimmick decor on top
    const lowRow = run.maxRow - 10;
    for(let i = 0; i < RING_N; i++){
      const p = ring[i]; if(!p || p.row < 0) continue;
      if(state.name !== 'title' && p.row < lowRow && player.groundObj !== p.collider) continue;
      const d = platformDepth(p);
      if(d > CULL_DIST || d < -8) continue;
      pushItem(d, function(){ drawPlatform(p); });
      if(p.spring) pushItem(d - 0.10, function(){ drawSpringPad(p); });
      if(p.sweep) pushItem(d - 0.22, function(){ drawSweeper(p); });
      if(p.cp) pushItem(d - 0.14, function(){ drawCheckpoint(p); });
    }
    // procedural decor (clouds / rock islands / crystals)
    for(let i = 0; i < DECOR_N; i++){
      const c = decor[i]; if(!c.active) continue;
      const d = depthOf(c.x, c.y, c.z);
      if(d < 1) continue;
      const dcull = c.type === 'cloud' ? 70 : (c.type === 'rock' ? 76 : 54);
      if(d > dcull) continue;
      if(c.type === 'cloud') pushItem(d, function(){ drawCloud(c); });
      else if(c.type === 'rock') pushItem(d, function(){ drawRockIsland(c); });
      else if(c.type === 'crystal'){
        const y = c.y + Math.sin(worldT * 1.3 + c.ph) * 0.25;
        pushItem(d, function(){ drawCrystal(c.x, y, c.z, c.r, 1.55, worldT * 0.55 + c.ph, c.col, 0.92); });
      }
    }
    if(blobRd.show){
      const d = blobRd.plat ? platformDepth(blobRd.plat) - 0.2 : depthOf(player.x, blobRd.top, player.z) - 0.2;
      pushItem(d, drawBlobShadow);
    }
    if(av.visible){
      const d = depthOf(player.x, player.y + 0.9, player.z) - 0.04;
      pushItem(d, drawAvatar);
    }
  }

  function renderScene(){
    const ctx = g2d;
    if(!ctx || VIEW.w < 2 || VIEW.h < 2) return;
    setViewBasis();
    ctx.setTransform(VIEW.dpr, 0, 0, VIEW.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.lineJoin = 'round';
    drawnPolys = 0;
    drawSky(ctx);
    items.length = 0;
    pushWorldItems();
    items.sort(function(a, b){ return b.z - a.z; });
    for(let i = 0; i < items.length; i++){
      if(items[i].z < 0.2) continue;
      items[i].fn();
    }
    drawParticles(ctx);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  // ===================================================================
  // 18. MAIN LOOP
  // ===================================================================
  function step(dt){
    worldT += dt;
    updateWorld(dt);
    updateParticles(dt);

    if(state.name === 'playing'){
      if(state.dead){
        state.deathT += dt;
        if(!state.teleported && state.deathT >= 0.11){
          state.teleported = true;
          resetCrumbleRing();
          respawnAtCheckpoint(true);
          fadeEl.style.transitionDuration = '0.18s'; fadeEl.style.opacity = '0';
          player.squash = 0.9;
          updateHud(true);
        }
        if(state.deathT >= 0.3){ state.dead = false; state.teleported = false; }
      } else {
        run.time += dt;
        updatePlayer(dt);
        if(state.name === 'playing' && !state.dead) ensureRows(run.maxRow + GEN.LOOKAHEAD);
      }
    }

    if(zoneBannerTimer > 0){
      zoneBannerTimer -= dt;
      if(zoneBannerTimer <= 0) hideZoneBanner();
    }
    if(bestBumpT > 0){
      bestBumpT -= dt;
      if(bestBumpT <= 0) bestChipEl.classList.remove('bump');
      else bestChipEl.classList.add('bump');
    }

    updateAvatar(dt);
    updateBlob();
    updateSky(dt);
    updateCamera(dt);
    updateHud(false);
  }

  let lastNow = 0;
  function frame(now){
    requestAnimationFrame(frame);
    if(pbPaused){ lastNow = now; renderScene(); return; }
    if(!lastNow) lastNow = now;
    let dt = (now - lastNow) / 1000; lastNow = now;
    if(dt > 0.05) dt = 0.05; if(dt < 0) dt = 0;
    step(dt);
    renderScene();
  }

  // ===================================================================
  // 19. RESIZE / DEBUG API / INIT
  // ===================================================================
  function onResize(){
    const o = applyOrientation();
    VIEW.w = o.w; VIEW.h = o.h; VIEW.aspect = o.w / o.h;
    VIEW.dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(o.w * VIEW.dpr));
    canvas.height = Math.max(1, Math.round(o.h * VIEW.dpr));
    const cw = o.w + 'px', ch = o.h + 'px';
    if(canvas.style.width !== cw) canvas.style.width = cw;
    if(canvas.style.height !== ch) canvas.style.height = ch;
    try { joyReset(); } catch(e){}
    cam.snap = true;
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', function(){ setTimeout(onResize, 80); setTimeout(onResize, 320); });

  function teleportRow(row, dx, dz){
    if(row > run.maxRow) run.maxRow = row;
    ensureRows(row + GEN.LOOKAHEAD);
    const p = findMainByRow(row);
    if(!p) return null;
    player.x = p.x + (dx || 0); player.y = p.y; player.z = p.z + (dz || 0);
    player.vx = 0; player.vy = 0; player.vz = 0; player.onGround = true; player.groundObj = p.collider;
    player.lastGroundTop = p.y; player.facing = 0; player.knockT = 0; player.invuln = 0; player.jumpHold = 0; cam.snap = true;
    run.theme = themeForRow(row);
    if(p.crumble) startCrumble(p);
    if(p.cp) reachCheckpoint(p);
    const floor = run.maxRow + 1;
    if(floor > saved.infBest){ saved.infBest = floor; store.set(STORE_KEYS.infBest, String(floor)); bestBumpT = 1.4; }
    ensureRows(run.maxRow + GEN.LOOKAHEAD);
    updateHud(true);
    return p.row;
  }

  function platformAt(row){
    const p = findMainByRow(row);
    if(!p) return null;
    return {
      row: p.row, floor: p.floor, kind: p.kind, theme: p.theme, x: p.x, y: p.y, z: p.z, w: p.w, d: p.d, h: p.h, yaw: p.yaw,
      spring: p.spring, ice: p.ice, cp: p.cp, alt: p.alt,
      crumble: p.crumble ? { shake: p.crumble.shake, respawn: p.crumble.respawn, state: p.crumbleState } : null,
      blink: p.blink ? { on: p.blink.on, warn: p.blink.warn, off: p.blink.off, onNow: p.blinkOn, warnNow: p.blinkWarn, active: p.collider.active } : null,
      move: p.move ? { ax: p.move.ax, az: p.move.az, ay: p.move.ay, period: p.move.period, phase: p.move.phase } : null,
      sweep: p.sweep ? { len: p.sweep.len, speed: p.sweep.speed, double: p.sweep.double, angle: p.sweep.angle } : null,
      lava: p.lavaPulse ? { safe: p.lavaPulse.safe, warn: p.lavaPulse.warn, active: p.lavaPulse.active, state: p.lavaState, colliderKind: p.collider.kind } : null,
      colliderActive: p.collider.active
    };
  }
  function rowsByKind(kind, from, count){
    const out = [];
    for(let i = 0; i < RING_N; i++){
      const p = ring[i]; if(!p || p.row < 0 || p.alt) continue;
      if(from !== undefined && p.row < from) continue;
      if(p.kind === kind || (kind === 'fork' && (p.kind === 'fork' || p.kind === 'forkAlt'))) out.push(p.row);
    }
    out.sort(function(a, b){ return a - b; });
    return count ? out.slice(0, count) : out;
  }
  function bench(frames){
    const n = frames || 120;
    const now = function(){ return (window.performance && performance.now) ? performance.now() : Date.now(); };
    const t0 = now();
    for(let i = 0; i < n; i++){ step(1 / 60); renderScene(); }
    const t1 = now();
    return { frames: n, msPerFrame: +((t1 - t0) / n).toFixed(3), polys: drawnPolys, items: items.length };
  }

  function profile(n){
    n = n || 30;
    const now = function(){ return (window.performance && performance.now) ? performance.now() : Date.now(); };
    let tSky = 0, tItems = 0, tPart = 0, tStep = 0, nCloud = 0, nPlat = 0, nDecor = 0;
    for(let k = 0; k < n; k++){
      const t0 = now(); step(1 / 60); const t1 = now();
      setViewBasis();
      g2d.setTransform(VIEW.dpr, 0, 0, VIEW.dpr, 0, 0); g2d.globalAlpha = 1; g2d.globalCompositeOperation = 'source-over';
      const t2 = now(); drawSky(g2d); const t3 = now();
      items.length = 0; pushWorldItems(); items.sort(function(a, b){ return b.z - a.z; });
      nCloud = 0; nPlat = 0; nDecor = 0;
      for(let i = 0; i < items.length; i++){ if(items[i].z >= 0.2) items[i].fn(); }
      for(let i = 0; i < decor.length; i++){ if(decor[i].active){ nDecor++; if(decor[i].type === 'cloud') nCloud++; } }
      for(let i = 0; i < RING_N; i++){ if(ring[i] && ring[i].row >= 0) nPlat++; }
      const t4 = now(); drawParticles(g2d); const t5 = now();
      tStep += t1 - t0; tSky += t3 - t2; tItems += t4 - t3; tPart += t5 - t4;
    }
    return { n: n, step: +(tStep / n).toFixed(2), sky: +(tSky / n).toFixed(2), items: +(tItems / n).toFixed(2), particles: +(tPart / n).toFixed(2), count: items.length, cloudsActive: nCloud, decorActive: nDecor, platforms: nPlat };
  }

  window.__skyObby = {
    PHYS: PHYS,
    CAM: CAM,
    profile: profile,
    jumpReach: function(dh, spring){ return spring ? jumpReachSpring(dh) : jumpReachNormal(dh); },
    validateFloors: validateFloors,
    themeForRow: themeForRow,
    cpHolder: function(){ return cpList.map(function(c){ return c ? { row: c.row, x: c.x, y: c.y, z: c.z, active: c.active } : null; }); },
    info: function(){
      const gp = player.groundObj && player.groundObj.plat ? player.groundObj.plat : null;
      return {
        state: state.name, dead: state.dead, time: run.time, deaths: run.deaths, cpIdx: run.cpIdx, maxRow: run.maxRow, floor: run.maxRow + 1,
        theme: themeForRow(run.maxRow), themeName: THEMES[themeForRow(run.maxRow)].name,
        x: player.x, y: player.y, z: player.z, vx: player.vx, vy: player.vy, vz: player.vz, onGround: player.onGround, onIce: player.onIce,
        groundRow: gp ? gp.row : null, groundKind: gp ? gp.kind : null,
        saved: { infBest: saved.infBest, muted: saved.muted }, muted: Sound.isMuted(),
        calls: drawnPolys, tris: items.length, dpr: VIEW.dpr, three: null, renderer: 'canvas2d', webgl: false,
        jx: input.jx, jy: input.jy, worldT: worldT,
        orient: { land: ORIENT.land, rot: ORIENT.rot, w: ORIENT.w, h: ORIENT.h, vw: ORIENT.vw, vh: ORIENT.vh },
        booted: booted, ring: ringCount(), lsBest: store.get(STORE_KEYS.infBest)
      };
    },
    orient: ORIENT, applyOrientation: applyOrientation, stagePoint: stagePoint, onResize: onResize, toast: showErrToast, showFatal: showFatal,
    teleport: function(x, y, z){ player.x = x; player.y = y; player.z = z; player.vx = 0; player.vy = 0; player.vz = 0; player.onGround = false; player.groundObj = null; player.lastGroundTop = y; cam.snap = true; },
    teleportRow: teleportRow,
    platformAt: platformAt,
    rowsByKind: rowsByKind,
    ringStats: ringCount,
    setCam: function(yaw, pitch, dist){ if(yaw !== undefined) cam.yaw = yaw; if(pitch !== undefined) cam.pitch = pitch; if(dist !== undefined) cam.dist = dist; cam.snap = true; },
    forceInput: function(x, y){ input.hasTest = true; input.testX = x; input.testY = y; },
    clearInput: function(){ input.hasTest = false; input.testX = 0; input.testY = 0; },
    jump: function(){ jumpQueued = true; },
    pbSetPaused: pbSetPaused, pbExitToHub: pbExitToHub, paused: function(){ return pbPaused; }, avatar: function(){ return pbAvatar; },
    start: function(){ startRun(); },
    toTitle: function(){ toTitle(); },
    kill: function(r){ killPlayer(r || 'reset'); },
    advance: function(sec, fps){ const h = 1 / (fps || 60); const n = Math.max(1, Math.round(sec / h)); for(let i = 0; i < n; i++) step(h); },
    bench: bench,
    renderNow: function(){ renderScene(); },
    cam: cam, state: state, player: player, run: run, view: VIEW, saved: saved, ring: ring, tiles: TILES, av: av,
    sprites: function(){ return { aurora: AURORA_SPR, cloud: CLOUD_SPR }; }
  };

  // ===================================================================
  // 20. BOOT
  // ===================================================================
  try {
    buildTextures();
    loadSaved();
    onResize();
    resetWorld();
    respawnAtCheckpoint(true);
    document.body.dataset.state = 'title';
    refreshTitleBadge();
    updateHud(true);
    updateSky(0);
    booted = true;
    requestAnimationFrame(frame);
    try { if(window.parent && window.parent !== window) window.parent.postMessage({ type: 'pb_ready' }, '*'); } catch(e){}
  } catch(err){
    booted = false;
    showFatal('게임을 준비하지 못했어요: ' + String((err && err.message) || err).slice(0, 90));
  }
})();
