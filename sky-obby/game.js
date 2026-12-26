'use strict';
/* =====================================================================
   스카이 오비 (SKY OBBY) — 3D 하늘 섬 점프맵
   Single-file Three.js engine, fully offline (no external requests).
   ===================================================================== */
(function(){
  const T = window.THREE;
  if(!T){
    document.body.innerHTML = '<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:24px;color:#fff;font:700 15px/1.6 Pretendard,sans-serif;text-align:center;word-break:keep-all">3D 엔진을 불러오지 못했어요.<br>앱을 완전히 껐다가 다시 열어 주세요.</div>';
    return;
  }

  // ===================================================================
  // 1. CONFIG
  // ===================================================================
  const PHYS = {
    MOVE_SPEED: 7.0,     // units / s
    JUMP_VEL: 11.5,      // units / s
    GRAVITY: 30.0,       // units / s^2
    SPRING_VEL: 19.0,    // spring pad launch velocity
    RADIUS: 0.36,        // player cylinder radius
    HEIGHT: 1.78,        // player collider height
    COYOTE: 0.12,        // coyote time (s)
    BUFFER: 0.12         // jump buffer (s)
  };
  PHYS.JUMP_HEIGHT   = (PHYS.JUMP_VEL * PHYS.JUMP_VEL) / (2 * PHYS.GRAVITY);          // 2.204
  PHYS.JUMP_TIME     = (2 * PHYS.JUMP_VEL) / PHYS.GRAVITY;                             // 0.767
  PHYS.JUMP_DIST     = PHYS.MOVE_SPEED * PHYS.JUMP_TIME;                               // 5.367
  PHYS.SPRING_HEIGHT = (PHYS.SPRING_VEL * PHYS.SPRING_VEL) / (2 * PHYS.GRAVITY);      // 6.017
  PHYS.SPRING_TIME   = (2 * PHYS.SPRING_VEL) / PHYS.GRAVITY;                           // 1.267
  PHYS.SPRING_DIST   = PHYS.MOVE_SPEED * PHYS.SPRING_TIME;                             // 8.867

  function jumpReachNormal(dh){
    if(dh > PHYS.JUMP_HEIGHT) return -1;
    const v = PHYS.JUMP_VEL, g = PHYS.GRAVITY;
    return PHYS.MOVE_SPEED * (v + Math.sqrt(v * v - 2 * g * dh)) / g;
  }
  function jumpReachSpring(dh){
    if(dh > PHYS.SPRING_HEIGHT) return -1;
    const v = PHYS.SPRING_VEL, g = PHYS.GRAVITY;
    return PHYS.MOVE_SPEED * (v + Math.sqrt(v * v - 2 * g * dh)) / g;
  }

  const ZONES = [
    { name: '구름 초원',        short: '구름 초원',        style: 'stone',   accent: '#ffb066', accentHex: 0xffb066, palette: { a: '#c4936a', b: '#8a6040', dark: '#452f1f' } },
    { name: '회전 목조 다리',    short: '목조 다리',        style: 'wood',    accent: '#7deba8', accentHex: 0x7deba8, palette: { a: '#976436', b: '#68401f', dark: '#301d0d' } },
    { name: '용암 협곡',        short: '용암 협곡',        style: 'basalt',  accent: '#ff6228', accentHex: 0xff6228, palette: { a: '#38323f', b: '#1b1823', dark: '#08060d' } },
    { name: '크리스탈 점프 패드', short: '크리스탈 패드',    style: 'crystal', accent: '#63dcff', accentHex: 0x63dcff, palette: { a: '#a4d6f8', b: '#5a97cf', dark: '#28507c' } },
    { name: '오로라 정상 성채',  short: '오로라 성채',      style: 'aurora',  accent: '#a37cff', accentHex: 0xa37cff, palette: { a: '#27245a', b: '#12102e', dark: '#05040f' } }
  ];

  const STORE_KEYS = { best: 'obby_best_ms', last: 'obby_last_stage', deathsBest: 'obby_deaths_best', muted: 'obby_muted' };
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
  function shade(hex, d){ const c = hexRgb(hex); const f = v => Math.max(0, Math.min(255, Math.round(v + d))); return 'rgb(' + f(c[0]) + ',' + f(c[1]) + ',' + f(c[2]) + ')'; }
  function rgba(hex, a){ const c = hexRgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function lerpAngle(a, b, t){
    let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    return a + d * t;
  }
  function fmtTime(ms){
    const t = Math.max(0, ms);
    const m = Math.floor(t / 60000), s = Math.floor((t % 60000) / 1000), d = Math.floor((t % 1000) / 100);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + d;
  }
  function lerp3(out, a, b, c, t){
    if(t < 0.5) out.copy(a).lerp(b, t * 2); else out.copy(b).lerp(c, (t - 0.5) * 2);
    return out;
  }

  const $ = (id) => document.getElementById(id);
  const canvas = $('c');
  const fadeEl = $('fade');
  const hudEl = $('hud');
  const titleEl = $('titleScreen');
  const modalEl = $('victoryModal');
  const timerEl = $('timer');
  const stageNumEl = $('stageNum');
  const stageNameEl = $('stageName');
  const cpFillEl = $('cpFill');
  const cpDotsEl = $('cpDots');
  const bestBadgeEl = $('bestBadge');
  const btnSound = $('btnSound');
  const btnReset = $('btnReset');
  const btnStart = $('btnStart');
  const btnRetry = $('btnRetry');
  const btnTitle = $('btnTitle');
  const orientBtn = $('orientBtn');

  // ===================================================================
  // 2.5 ORIENTATION: 자동 가로 무대 (세로 창이면 #app을 90° 회전)
  //   기본은 가로(land). 이미 가로 창이면 회전 없음. 토글을 탭할 때만 obby_orient에 저장.
  // ===================================================================
  const K_ORIENT = 'obby_orient';      // 'land' | 'port' — 기본(없음)은 가로
  let orientPref = null;
  try { const o = localStorage.getItem(K_ORIENT); if(o === 'land' || o === 'port') orientPref = o; } catch(e){}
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
  /* 화면(client) 좌표 → 무대(로컬) 좌표.
     rot90:  (u,v) → (vw - v, u) 이므로 u = clientY, v = vw - clientX  → dx=dy_client, dy=-dx_client
     rot270: (u,v) → (v, vh - u) 이므로 u = vh - clientY, v = clientX  → dx=-dy_client, dy=dx_client */
  function stagePoint(cx, cy){
    if(ORIENT.rot === 90) return { x: cy, y: ORIENT.vw - cx };
    if(ORIENT.rot === -90) return { x: ORIENT.vh - cy, y: cx };
    return { x: cx, y: cy };
  }
  function stageAspect(){ return (ORIENT.w > 0 && ORIENT.h > 0) ? ORIENT.w / ORIENT.h : (window.innerWidth / Math.max(1, window.innerHeight)); }
  function fovFor(aspect){ return aspect < 0.72 ? 60 : (aspect >= 1.85 ? 53 : 50); }

  // ===================================================================
  // 2.6 ERROR REPORTING / EARLY TAP BINDING
  //   WebGL 초기화나 월드 구성이 실패해도 '게임 시작' 탭이 최소한 안내를 보여 주도록,
  //   버튼 핸들러는 렌더러를 만들기 전에 먼저 붙인다.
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
      const sub = document.createElement('small'); sub.textContent = '앱을 완전히 껐다가 다시 열거나, 다른 브라우저에서 열어 주세요.';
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
  /* click + pointerup + touchend 를 350ms 중복 방지로 묶은 탭 핸들러 (Android WebView에서 click이 빠져도 동작) */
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
  bindTap(btnRetry, function(){ if(booted) startRun(); });
  bindTap(btnTitle, function(){ if(booted) toTitle(); });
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

  // ===================================================================
  // 3. RENDERER / SCENE / CAMERA / LIGHTS
  // ===================================================================
  let renderer = null;
  try { renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch(e1){
    try { renderer = new T.WebGLRenderer({ canvas: canvas, antialias: false }); }
    catch(e2){ renderer = null; }
  }
  if(!renderer){
    showFatal('3D 그래픽(WebGL)을 시작하지 못했어요.');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  if('outputEncoding' in renderer && T.sRGBEncoding !== undefined) renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;

  const scene = new T.Scene();
  const fog = new T.FogExp2(0xe8886a, 0.0044);
  scene.fog = fog;

  const camera = new T.PerspectiveCamera(60, 1, 0.1, 700);

  const hemi = new T.HemisphereLight(0xffd6b4, 0x40264f, 0.62);
  scene.add(hemi);

  const sunLight = new T.DirectionalLight(0xffc98f, 1.7);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -22; sunLight.shadow.camera.right = 22;
  sunLight.shadow.camera.top = 22; sunLight.shadow.camera.bottom = -22;
  sunLight.shadow.camera.near = 1; sunLight.shadow.camera.far = 110;
  sunLight.shadow.bias = -0.0006;
  sunLight.shadow.normalBias = 0.045;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // temp vectors
  const tmpV = new T.Vector3(), tmpV2 = new T.Vector3();
  const tmpC = new T.Color(), tmpC2 = new T.Color();

  // ===================================================================
  // 4. PROCEDURAL TEXTURES (canvas)
  // ===================================================================
  function canvasTex(size, draw){
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'); draw(g, size);
    const tex = new T.CanvasTexture(c);
    if(T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }
  function roundRect(g, x, y, w, h, r){ g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  function drawBorder(g, s, accent, inset, lw){
    g.save();
    g.strokeStyle = accent; g.lineWidth = lw; g.shadowColor = accent; g.shadowBlur = 22;
    roundRect(g, inset, inset, s - inset * 2, s - inset * 2, 18); g.stroke(); g.stroke();
    g.shadowBlur = 0; g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1.6;
    roundRect(g, inset + 5, inset + 5, s - (inset + 5) * 2, s - (inset + 5) * 2, 14); g.stroke();
    g.restore();
  }

  function drawStone(g, s, pal, r){
    const grd = g.createLinearGradient(0, 0, s, s); grd.addColorStop(0, pal.a); grd.addColorStop(1, pal.b);
    g.fillStyle = grd; g.fillRect(0, 0, s, s);
    const rows = 6, bh = s / rows, bw = s / 4;
    for(let row = 0; row < rows; row++){
      const off = (row % 2) ? -bw / 2 : 0;
      for(let col = 0; col < 5; col++){
        const x = col * bw + off, y = row * bh, w = bw, h = bh;
        const d = (r() - 0.5) * 34;
        g.fillStyle = shade(pal.a, d - 20);
        g.fillRect(x + 3, y + 3, w - 6, h - 6);
        g.fillStyle = 'rgba(255,255,255,0.11)'; g.fillRect(x + 3, y + 3, w - 6, 3);
        g.fillStyle = 'rgba(0,0,0,0.17)'; g.fillRect(x + 3, y + h - 6, w - 6, 3);
        if(r() < 0.5){
          g.strokeStyle = 'rgba(70,42,24,0.28)'; g.lineWidth = 1.4; g.beginPath();
          const sx = x + 8 + r() * (w - 16), sy = y + 8 + r() * (h - 16);
          g.moveTo(sx, sy); g.lineTo(sx + (r() - 0.5) * 20, sy + (r() - 0.5) * 16); g.stroke();
        }
      }
    }
    for(let i = 0; i < 800; i++){ g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)'; g.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2); }
  }

  function drawWood(g, s, pal, r){
    const grd = g.createLinearGradient(0, 0, s, 0); grd.addColorStop(0, pal.a); grd.addColorStop(0.5, pal.b); grd.addColorStop(1, pal.a);
    g.fillStyle = grd; g.fillRect(0, 0, s, s);
    const planks = 4, pw = s / planks;
    for(let i = 0; i < planks; i++){
      const x = i * pw;
      g.fillStyle = shade(pal.a, (r() - 0.5) * 30 - 8); g.fillRect(x + 1, 0, pw - 2, s);
      g.fillStyle = 'rgba(18,9,4,0.6)'; g.fillRect(x, 0, 2.5, s);
      for(let k = 0; k < 5; k++){
        g.strokeStyle = 'rgba(48,26,10,' + (0.10 + r() * 0.17) + ')'; g.lineWidth = 1 + r() * 1.4;
        const gx = x + 8 + r() * (pw - 16); g.beginPath(); g.moveTo(gx, 0);
        g.bezierCurveTo(gx + (r() - 0.5) * 12, s * 0.33, gx + (r() - 0.5) * 12, s * 0.66, gx + (r() - 0.5) * 8, s); g.stroke();
      }
      g.fillStyle = 'rgba(24,17,12,0.78)'; g.beginPath(); g.arc(x + pw / 2, 11, 2.4, 0, 6.3); g.arc(x + pw / 2, s - 11, 2.4, 0, 6.3); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.09)'; g.fillRect(x + pw - 4, 0, 2, s);
    }
    g.fillStyle = 'rgba(18,9,4,0.45)'; g.fillRect(0, s * 0.5 - 1.5, s, 3);
    for(let i = 0; i < 260; i++){ g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(r() * s, r() * s, 1 + r() * 2, 1); }
  }

  function drawBasalt(g, s, pal, r){
    const grd = g.createLinearGradient(0, 0, s, s); grd.addColorStop(0, pal.a); grd.addColorStop(1, pal.b);
    g.fillStyle = grd; g.fillRect(0, 0, s, s);
    for(let i = 0; i < 46; i++){
      const x = r() * s, y = r() * s, w = 30 + r() * 70, h = 24 + r() * 54;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + (r() - 0.5) * 20); g.lineTo(x + w * (0.4 + r() * 0.5), y + h); g.lineTo(x - w * 0.15, y + h * (0.5 + r() * 0.4)); g.closePath();
      g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.24)'; g.fill();
    }
    for(let i = 0; i < 8; i++){
      let x = r() * s, y = r() * s; g.beginPath(); g.moveTo(x, y);
      g.strokeStyle = 'rgba(8,6,14,0.85)'; g.lineWidth = 2.4 + r() * 2;
      for(let k = 0; k < 5; k++){ x += (r() - 0.5) * 70; y += (r() - 0.5) * 70; g.lineTo(x, y); } g.stroke();
    }
    for(let i = 0; i < 80; i++){ g.fillStyle = rgba('#ff7a30', 0.14 + r() * 0.4); g.fillRect(r() * s, r() * s, 1.5 + r() * 2, 1.5 + r() * 2); }
    for(let i = 0; i < 500; i++){ g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.16)'; g.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2); }
  }

  function drawCrystal(g, s, pal, r){
    const grd = g.createLinearGradient(0, 0, s, s); grd.addColorStop(0, pal.a); grd.addColorStop(0.55, pal.b); grd.addColorStop(1, pal.dark);
    g.fillStyle = grd; g.fillRect(0, 0, s, s);
    for(let i = 0; i < 22; i++){
      const x = r() * s, y = r() * s, w = 40 + r() * 90;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + (r() - 0.5) * 40); g.lineTo(x + w * (0.3 + r() * 0.6), y + w * (0.5 + r() * 0.6)); g.closePath();
      g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.24)' : 'rgba(110,190,255,0.18)'; g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.36)'; g.lineWidth = 1.3; g.stroke();
    }
    for(let i = 0; i < 6; i++){
      g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.6; let x = r() * s, y = r() * s; g.beginPath(); g.moveTo(x, y);
      for(let k = 0; k < 3; k++){ x += (r() - 0.5) * 80; y += (r() - 0.5) * 80; g.lineTo(x, y); } g.stroke();
    }
    for(let i = 0; i < 240; i++){ g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.4)' : 'rgba(120,200,255,0.25)'; g.beginPath(); g.arc(r() * s, r() * s, 1 + r() * 2.2, 0, 6.3); g.fill(); }
  }

  function drawAurora(g, s, pal, r){
    const grd = g.createLinearGradient(0, 0, s, s); grd.addColorStop(0, pal.a); grd.addColorStop(1, pal.dark);
    g.fillStyle = grd; g.fillRect(0, 0, s, s);
    const cols = ['#6a4fd8', '#3fc9ff', '#b07cff', '#35e6b0'];
    for(let i = 0; i < 9; i++){
      const x = r() * s, y = r() * s, rad = 50 + r() * 110;
      const rg = g.createRadialGradient(x, y, 0, x, y, rad); const c = cols[i % cols.length];
      rg.addColorStop(0, rgba(c, 0.32)); rg.addColorStop(1, rgba(c, 0)); g.fillStyle = rg; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for(let i = 0; i < 7; i++){
      g.strokeStyle = rgba(i % 2 ? '#9d86ff' : '#63d9ff', 0.4); g.lineWidth = 1.4 + r() * 1.8; g.beginPath();
      let x = r() * s, y = 0; g.moveTo(x, y);
      for(let k = 0; k < 4; k++){ x += (r() - 0.5) * 70; y += s / 4; g.quadraticCurveTo(x - 30, y - 30, x, y); } g.stroke();
    }
    for(let i = 0; i < 150; i++){ g.fillStyle = rgba('#ffffff', 0.15 + r() * 0.7); g.fillRect(r() * s, r() * s, 1 + r() * 1.6, 1 + r() * 1.6); }
    const stars = [[64, 34], [190, 90], [140, 210], [40, 180]];
    stars.forEach(p => { g.fillStyle = rgba('#e8e4ff', 0.9); g.beginPath(); g.arc(p[0], p[1], 2.2, 0, 6.3); g.fill(); g.fillStyle = rgba('#b9a8ff', 0.25); g.beginPath(); g.arc(p[0], p[1], 7, 0, 6.3); g.fill(); });
  }

  function drawPattern(g, s, zone, mode){
    const r = rng(1000 + zone.style.length * 17 + (mode === 'top' ? 1 : 2));
    const pal = zone.palette;
    if(zone.style === 'stone') drawStone(g, s, pal, r);
    else if(zone.style === 'wood') drawWood(g, s, pal, r);
    else if(zone.style === 'basalt') drawBasalt(g, s, pal, r);
    else if(zone.style === 'crystal') drawCrystal(g, s, pal, r);
    else drawAurora(g, s, pal, r);
    if(mode === 'top') drawBorder(g, s, zone.accent, 12, 12);
    else { g.fillStyle = 'rgba(10,6,26,0.36)'; g.fillRect(0, 0, s, s); }
  }

  function drawGlowMap(g, s, zone){
    g.fillStyle = '#000'; g.fillRect(0, 0, s, s);
    g.save();
    const accent = zone.accent;
    g.strokeStyle = accent; g.lineWidth = 13; g.shadowColor = accent; g.shadowBlur = 24;
    roundRect(g, 14, 14, s - 28, s - 28, 18); g.stroke(); g.stroke();
    g.shadowBlur = 0; g.strokeStyle = '#ffffff'; g.globalAlpha = 0.9; g.lineWidth = 2.5;
    roundRect(g, 22, 22, s - 44, s - 44, 14); g.stroke();
    g.globalAlpha = 1;
    const r = rng(77 + zone.style.length);
    if(zone.style === 'basalt'){
      g.strokeStyle = accent; g.lineWidth = 2.2; g.shadowColor = accent; g.shadowBlur = 10;
      for(let i = 0; i < 7; i++){
        let x = 30 + r() * (s - 60), y = 30 + r() * (s - 60); g.beginPath(); g.moveTo(x, y);
        for(let k = 0; k < 5; k++){ x += (r() - 0.5) * 70; y += (r() - 0.5) * 70; x = clamp(x, 24, s - 24); y = clamp(y, 24, s - 24); g.lineTo(x, y); }
        g.stroke();
      }
    } else if(zone.style === 'crystal'){
      g.strokeStyle = '#bff4ff'; g.lineWidth = 2; g.shadowColor = accent; g.shadowBlur = 12;
      for(let i = 0; i < 5; i++){
        let x = 30 + r() * (s - 60), y = 30 + r() * (s - 60); g.beginPath(); g.moveTo(x, y);
        for(let k = 0; k < 4; k++){ x += (r() - 0.5) * 90; y += (r() - 0.5) * 90; x = clamp(x, 24, s - 24); y = clamp(y, 24, s - 24); g.lineTo(x, y); }
        g.stroke();
      }
    } else if(zone.style === 'aurora'){
      g.strokeStyle = '#c9b3ff'; g.lineWidth = 2; g.shadowColor = accent; g.shadowBlur = 12;
      for(let i = 0; i < 4; i++){
        g.beginPath(); let x = 24, y = 40 + r() * (s - 80); g.moveTo(x, y);
        for(let k = 1; k <= 5; k++){ x = 24 + (s - 48) * k / 5; g.quadraticCurveTo(x - 30, y + (r() - 0.5) * 90, x, y + (r() - 0.5) * 50); }
        g.stroke();
      }
    }
    g.restore();
  }

  function drawLava(g, s, r){
    const grd = g.createLinearGradient(0, 0, s, s); grd.addColorStop(0, '#ff8a2e'); grd.addColorStop(0.4, '#ff5a16'); grd.addColorStop(0.75, '#d1300a'); grd.addColorStop(1, '#ff7a22');
    g.fillStyle = grd; g.fillRect(0, 0, s, s);
    for(let i = 0; i < 46; i++){ const x = r() * s, y = r() * s, rad = 10 + r() * 26; g.fillStyle = rgba('#3a0c04', 0.55 + r() * 0.35); g.beginPath(); g.ellipse(x, y, rad, rad * (0.5 + r() * 0.6), r() * 3.14, 0, 6.3); g.fill(); }
    g.shadowColor = '#ffb347'; g.shadowBlur = 6;
    for(let i = 0; i < 22; i++){
      g.strokeStyle = rgba('#ffcf6a', 0.45 + r() * 0.35); g.lineWidth = 1 + r() * 2;
      let x = r() * s, y = r() * s; g.beginPath(); g.moveTo(x, y);
      for(let k = 0; k < 4; k++){ x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; g.lineTo(x, y); } g.stroke();
    }
    g.shadowBlur = 0;
    for(let i = 0; i < 110; i++){ g.fillStyle = rgba('#ffe6a0', 0.25 + r() * 0.45); g.fillRect(r() * s, r() * s, 1.5 + r() * 2.2, 1.5 + r() * 2.2); }
  }

  function drawRing(g, s){
    g.fillStyle = '#0d0b20'; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.shadowColor = '#fff'; g.shadowBlur = 14;
    g.beginPath(); g.arc(s / 2, s / 2, s * 0.42, 0, 6.3); g.stroke();
    g.lineWidth = 3; g.shadowBlur = 8; g.beginPath(); g.arc(s / 2, s / 2, s * 0.31, 0, 6.3); g.stroke();
    g.shadowBlur = 0; g.lineWidth = 2; g.globalAlpha = 0.85;
    for(let i = 0; i < 4; i++){ const a = i * Math.PI / 2 + Math.PI / 4; g.beginPath(); g.arc(s / 2 + Math.cos(a) * s * 0.365, s / 2 + Math.sin(a) * s * 0.365, 4, 0, 6.3); g.fill(); }
    g.globalAlpha = 1; g.beginPath(); g.moveTo(s / 2, s / 2 - 13); g.lineTo(s / 2 + 10, s / 2); g.lineTo(s / 2, s / 2 + 13); g.lineTo(s / 2 - 10, s / 2); g.closePath(); g.fill();
  }

  function drawSpring(g, s){
    const grd = g.createLinearGradient(0, 0, s, s); grd.addColorStop(0, '#0a2c46'); grd.addColorStop(1, '#06192c');
    g.fillStyle = grd; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#7fdcff'; g.lineWidth = 5; g.shadowColor = '#3fc8ff'; g.shadowBlur = 10;
    for(let i = 0; i < 3; i++){ g.beginPath(); g.arc(s / 2, s / 2, 24 + i * 26, 0, 6.3); g.stroke(); }
    g.shadowBlur = 0; g.strokeStyle = '#d8f6ff'; g.lineWidth = 4;
    for(let i = 0; i < 2; i++){ const y = s * 0.42 + i * 24; g.beginPath(); g.moveTo(s / 2 - 20, y + 9); g.lineTo(s / 2, y - 8); g.lineTo(s / 2 + 20, y + 9); g.stroke(); }
  }

  function drawBeamMap(g, s, zone){
    const grd = g.createLinearGradient(0, 0, 0, s); grd.addColorStop(0, '#3a3348'); grd.addColorStop(0.5, '#221d30'); grd.addColorStop(1, '#3a3348');
    g.fillStyle = grd; g.fillRect(0, 0, s, s);
    g.save(); g.globalAlpha = 0.55; g.strokeStyle = zone.accent; g.lineWidth = 10;
    for(let x = -s; x < s * 2; x += 44){ g.beginPath(); g.moveTo(x, s); g.lineTo(x + s * 0.5, 0); g.stroke(); }
    g.restore();
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(0, 0, s, 10); g.fillRect(0, s - 10, s, 10);
  }
  function drawBeamGlow(g, s, zone){
    g.fillStyle = '#000'; g.fillRect(0, 0, s, s);
    g.save(); g.globalAlpha = 0.85; g.strokeStyle = zone.accent; g.lineWidth = 8; g.shadowColor = zone.accent; g.shadowBlur = 16;
    for(let x = -s; x < s * 2; x += 44){ g.beginPath(); g.moveTo(x, s); g.lineTo(x + s * 0.5, 0); g.stroke(); }
    g.restore();
    g.fillStyle = zone.accent; g.shadowColor = zone.accent; g.shadowBlur = 14; g.fillRect(0, 0, s, 6); g.fillRect(0, s - 6, s, 6);
  }

  function getPillarTex(){
    if(pillarTexCache) return pillarTexCache;
    const c = document.createElement('canvas'); c.width = 64; c.height = 256;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 256, 0, 0);
    grd.addColorStop(0, 'rgba(255,255,255,0.5)'); grd.addColorStop(0.25, 'rgba(255,255,255,0.24)'); grd.addColorStop(0.7, 'rgba(255,255,255,0.07)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 256);
    // horizon falloff to soften cylinder seams
    const hg = g.createLinearGradient(0, 0, 64, 0);
    hg.addColorStop(0, 'rgba(0,0,0,0.35)'); hg.addColorStop(0.25, 'rgba(0,0,0,0)'); hg.addColorStop(0.75, 'rgba(0,0,0,0)'); hg.addColorStop(1, 'rgba(0,0,0,0.35)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = hg; g.fillRect(0, 0, 64, 256);
    const tex = new T.CanvasTexture(c); tex.encoding = T.sRGBEncoding; tex.wrapS = T.RepeatWrapping;
    pillarTexCache = tex; return tex;
  }
  function getRingTex(){ if(!ringTexCache) ringTexCache = canvasTex(256, drawRing); return ringTexCache; }
  function getBlobTex(){
    if(blobTexCache) return blobTexCache;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    rg.addColorStop(0, 'rgba(255,255,255,0.95)'); rg.addColorStop(0.5, 'rgba(255,255,255,0.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
    blobTexCache = new T.CanvasTexture(c); return blobTexCache;
  }

  // caches
  let pillarTexCache = null, ringTexCache = null, blobTexCache = null;
  const zoneMats = [], beamMatsCache = [], capMats = [];
  let lavaTex = null, lavaMat = null, lavaMatsCache = null, springMatCache = null;

  function getZoneMats(zi){
    if(zoneMats[zi]) return zoneMats[zi];
    const z = ZONES[zi];
    const topTex = canvasTex(256, (g, s) => drawPattern(g, s, z, 'top'));
    const sideTex = canvasTex(256, (g, s) => drawPattern(g, s, z, 'side'));
    const glowTex = canvasTex(256, (g, s) => drawGlowMap(g, s, z));
    const topMat = new T.MeshStandardMaterial({
      map: topTex, emissiveMap: glowTex, emissive: new T.Color(z.accentHex), emissiveIntensity: 0.8,
      roughness: z.style === 'crystal' ? 0.22 : (z.style === 'stone' ? 0.86 : 0.74),
      metalness: z.style === 'crystal' ? 0.18 : 0.04
    });
    if(z.style === 'crystal'){ topMat.transparent = true; topMat.opacity = 0.93; }
    const sideMat = new T.MeshStandardMaterial({ map: sideTex, roughness: 0.88, metalness: 0.03 });
    if(z.style === 'crystal'){ sideMat.transparent = true; sideMat.opacity = 0.9; }
    const botMat = new T.MeshStandardMaterial({ color: new T.Color(z.palette.dark), roughness: 0.95 });
    zoneMats[zi] = { arr: [sideMat, sideMat, topMat, botMat, sideMat, sideMat], topMat: topMat, sideMat: sideMat };
    return zoneMats[zi];
  }
  function getLavaMats(){
    if(lavaMatsCache) return lavaMatsCache;
    lavaTex = canvasTex(256, (g, s) => drawLava(g, s, rng(555)));
    lavaTex.wrapS = lavaTex.wrapT = T.RepeatWrapping;
    lavaTex.repeat.set(2, 4);
    lavaMat = new T.MeshStandardMaterial({ map: lavaTex, emissiveMap: lavaTex, emissive: new T.Color('#ff5a1a'), emissiveIntensity: 0.95, roughness: 0.55, metalness: 0.05 });
    const side = new T.MeshStandardMaterial({ color: new T.Color('#1a1420'), roughness: 0.9 });
    lavaMatsCache = [side, side, lavaMat, side, side, side];
    return lavaMatsCache;
  }
  function getSpringMat(){
    if(springMatCache) return springMatCache;
    const tex = canvasTex(128, (g, s) => drawSpring(g, s));
    springMatCache = new T.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new T.Color('#3fc8ff'), emissiveIntensity: 0.72, roughness: 0.35, metalness: 0.2 });
    return springMatCache;
  }
  function getBeamMats(zi){
    if(beamMatsCache[zi]) return beamMatsCache[zi];
    const z = ZONES[zi];
    const map = canvasTex(256, (g, s) => drawBeamMap(g, s, z));
    const glow = canvasTex(256, (g, s) => drawBeamGlow(g, s, z));
    beamMatsCache[zi] = new T.MeshStandardMaterial({ map: map, emissiveMap: glow, emissive: new T.Color(z.accentHex), emissiveIntensity: 0.9, roughness: 0.45, metalness: 0.35 });
    return beamMatsCache[zi];
  }
  function getCapMat(zi){
    if(capMats[zi]) return capMats[zi];
    capMats[zi] = new T.MeshStandardMaterial({ color: new T.Color('#2a2438'), roughness: 0.4, metalness: 0.55, emissive: new T.Color(ZONES[zi].accentHex), emissiveIntensity: 0.28 });
    return capMats[zi];
  }

  // ===================================================================
  // 5. SKY DOME, STARS, AURORA
  // ===================================================================
  const skyU = {
    uHor: { value: new T.Color('#ff9a58') },
    uMid: { value: new T.Color('#b0447a') },
    uTop: { value: new T.Color('#2a1d68') },
    uSunDir: { value: new T.Vector3(-0.14, 0.13, 0.98).normalize() },
    uMoonDir: { value: new T.Vector3(0.35, 0.42, 0.84).normalize() },
    uTime: { value: 0 },
    uT: { value: 0 }
  };
  const skyGroup = new T.Group();
  scene.add(skyGroup);
  {
    const skyMat = new T.ShaderMaterial({
      uniforms: skyU, side: T.BackSide, depthWrite: false, depthTest: false, fog: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform vec3 uHor, uMid, uTop, uSunDir, uMoonDir; uniform float uTime, uT; varying vec3 vDir;',
        'void main(){',
        '  vec3 d = normalize(vDir);',
        '  float h = clamp(d.y, 0.0, 1.0);',
        '  vec3 col = mix(uHor, uMid, smoothstep(0.0, 0.30, h));',
        '  col = mix(col, uTop, smoothstep(0.20, 0.9, h));',
        '  if(d.y < 0.0) col = mix(uHor, uHor * 0.5, clamp(-d.y * 3.0, 0.0, 1.0));',
        '  col += uHor * 0.10 * exp(-abs(d.y - 0.01) * 16.0);',
        '  float sd = max(dot(d, uSunDir), 0.0);',
        '  float sunVis = 1.0 - smoothstep(0.1, 0.55, uT);',
        '  col += vec3(1.0, 0.86, 0.55) * (pow(sd, 1300.0) * 1.5 + pow(sd, 90.0) * 0.2 + pow(sd, 9.0) * 0.05) * sunVis;',
        '  float md = max(dot(d, uMoonDir), 0.0);',
        '  float moonVis = smoothstep(0.35, 0.78, uT);',
        '  col += vec3(0.72, 0.82, 1.0) * (pow(md, 2400.0) * 3.2 + pow(md, 140.0) * 0.22 + pow(md, 14.0) * 0.05) * moonVis;',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n')
    });
    const skyMesh = new T.Mesh(new T.SphereGeometry(1, 40, 20), skyMat);
    skyMesh.scale.setScalar(360); skyMesh.renderOrder = -10; skyMesh.frustumCulled = false;
    skyGroup.add(skyMesh);
  }
  // stars
  let starMat;
  {
    const N = 650, pos = new Float32Array(N * 3), r = rng(4242);
    for(let i = 0; i < N; i++){
      const theta = Math.acos(1 - r() * 0.98), phi = r() * Math.PI * 2;
      const rad = 330;
      pos[i * 3] = Math.sin(theta) * Math.cos(phi) * rad;
      pos[i * 3 + 1] = Math.cos(theta) * rad;
      pos[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * rad;
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
    starMat = new T.PointsMaterial({ color: 0xe6edff, size: 2.0, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, fog: false });
    const pts = new T.Points(g, starMat); pts.frustumCulled = false; pts.renderOrder = -9;
    skyGroup.add(pts);
  }
  // aurora ribbons
  const auroraMats = [];
  {
    const defs = [
      { x: 0, y: 40, z: 256, ry: 0.0, w: 150, h: 30, ph: 0.0 },
      { x: -54, y: 43, z: 268, ry: 0.3, w: 140, h: 28, ph: 1.7 },
      { x: 56, y: 46, z: 274, ry: -0.28, w: 140, h: 28, ph: 3.1 },
      { x: 8, y: 50, z: 288, ry: 0.04, w: 170, h: 30, ph: 4.6 }
    ];
    const geo = new T.PlaneGeometry(1, 1, 48, 1);
    const vs = 'uniform float uTime, uPhase; varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; float k = uv.y; p.x += sin(k * 2.6 + uTime * 0.3 + uPhase) * 0.045 + sin(p.x * 0.03 + uTime * 0.18 + uPhase) * 0.02 * k; p.z += cos(k * 2.2 + uTime * 0.24 + uPhase * 1.7) * 0.035; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }';
    const fs = [
      'uniform float uTime, uOp, uPhase, uHue; varying vec2 vUv;',
      'void main(){',
      '  float rays = 0.55 + 0.45 * sin(vUv.x * 72.0 + sin(vUv.x * 11.0 + uTime * 0.5 + uPhase) * 4.5);',
      '  rays *= 0.72 + 0.28 * sin(vUv.x * 130.0 - uTime * 0.8 + uPhase * 2.0);',
      '  float vert = smoothstep(0.0, 0.82, vUv.y) * (1.0 - 0.65 * smoothstep(0.92, 1.0, vUv.y));',
      '  float hw = 0.5 + 0.5 * sin(vUv.x * 9.0 + uTime * 0.22 + uPhase + uHue);',
      '  float alpha = vert * rays * (0.35 + 0.65 * hw) * uOp * 0.62;',
      '  vec3 c1 = vec3(0.15, 0.85, 0.58); vec3 c2 = vec3(0.16, 0.55, 0.95); vec3 c3 = vec3(0.48, 0.30, 0.92);',
      '  vec3 col = mix(c3, c2, smoothstep(0.0, 0.5, vUv.y + (uHue - 0.5) * 0.4));',
      '  col = mix(col, c1, smoothstep(0.45, 1.0, vUv.y));',
      '  gl_FragColor = vec4(col * (0.42 + 0.55 * rays), alpha);',
      '}'
    ].join('\n');
    defs.forEach((d, i) => {
      const mat = new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false,
        uniforms: { uTime: { value: 0 }, uOp: { value: 0 }, uPhase: { value: d.ph }, uHue: { value: i / 4 } },
        vertexShader: vs, fragmentShader: fs
      });
      const m = new T.Mesh(geo, mat);
      m.position.set(d.x, d.y, d.z); m.rotation.y = d.ry; m.scale.set(d.w, d.h, 1);
      m.frustumCulled = false; m.renderOrder = 2;
      scene.add(m); auroraMats.push(mat);
    });
  }

  // ===================================================================
  // 6. GAME STATE OBJECTS (declared before level builders use them)
  // ===================================================================
  const colliders = [];
  const platforms = [];
  const path = [];
  const beams = [];
  const cps = [];
  const decorCrystals = [];
  const crumbles = [];
  let crown = null, crownHalo = null, summitPlatform = null;
  let lavaLight = null;

  const player = {
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, onGround: false, groundObj: null,
    coyote: 0, buffer: 0, invuln: 0, squash: 0, walkPhase: 0, facing: 0, lastGroundTop: 0,
    knockT: 0, kvx: 0, kvz: 0
  };
  const state = { name: 'title', dead: false, deathT: 0, teleported: false, deathReason: '', victoryT: 0, modalShown: false, result: null, fireworks: [], confettiT: 0 };
  const run = { time: 0, deaths: 0, cpIdx: 0, zone: 0 };
  let worldT = 0, titleT = 0, camShake = 0, emberT = 0, skyT = 0;

  // ===================================================================
  // 7. LEVEL BUILDERS
  // ===================================================================
  function addPlatform(o){
    const p = Object.assign({ h: 0.8, yaw: 0, zone: 0, cp: false, spring: false, crumble: false, beam: null, move: null, path: true, lava: false, disc: false, summit: false, bridge: false }, o);
    const mats = p.lava ? getLavaMats() : getZoneMats(p.zone).arr;
    const mesh = new T.Mesh(new T.BoxGeometry(p.w, p.h, p.d), mats);
    mesh.castShadow = !p.lava; mesh.receiveShadow = !p.lava;
    mesh.position.set(p.x, p.y - p.h / 2, p.z);
    mesh.rotation.y = p.yaw;
    scene.add(mesh);
    p.mesh = mesh; p.baseX = p.x; p.baseZ = p.z;
    if(p.path){ p.pi = path.length; path.push(p); }
    const c = { x: p.x, z: p.z, top: p.y, bottom: p.y - p.h, hx: p.w / 2, hz: p.d / 2, yaw: p.yaw, cos: Math.cos(p.yaw), sin: Math.sin(p.yaw), active: true, kind: p.lava ? 'lava' : 'solid', plat: p, dx: 0, dz: 0 };
    p.collider = c;
    colliders.push(c);
    platforms.push(p);
    if(p.beam){
      const g = new T.Group(); g.position.set(p.x, p.y + 0.26, p.z);
      const bm = new T.Mesh(new T.BoxGeometry(p.beam.len, 0.44, 0.3), getBeamMats(p.zone));
      bm.castShadow = true; bm.receiveShadow = true; g.add(bm);
      const hub = new T.Mesh(new T.CylinderGeometry(0.66, 0.78, 0.16, 24), getCapMat(p.zone));
      hub.position.y = -0.18; hub.receiveShadow = true; g.add(hub);
      g.rotation.y = p.beam.phase;
      scene.add(g);
      p.beamObj = g;
      const bc = { x: p.x, z: p.z, top: p.y + 0.5, bottom: p.y + 0.04, hx: p.beam.len / 2, hz: 0.15, yaw: p.beam.phase, cos: Math.cos(p.beam.phase), sin: Math.sin(p.beam.phase), active: true, kind: 'beam', plat: p };
      p.beamCollider = bc;
      beams.push({ plat: p, group: g, collider: bc, speed: p.beam.speed, phase: p.beam.phase });
    }
    if(p.spring){
      const pad = new T.Mesh(new T.BoxGeometry(p.w - 0.36, 0.22, p.d - 0.36), getSpringMat());
      pad.position.set(p.x, p.y + 0.11, p.z); pad.castShadow = true; pad.receiveShadow = true;
      scene.add(pad); p.padMesh = pad; p.padPulse = 0;
    }
    if(p.crumble){ p.crumbleState = 'idle'; p.crumbleT = 0; crumbles.push(p); }
    if(p.cp) buildCheckpoint(p);
    if(p.summit) summitPlatform = p;
    return p;
  }

  function buildCheckpoint(p){
    p.cpIndex = cps.length; cps.push(p);
    const ringMat = new T.MeshStandardMaterial({ map: getRingTex(), emissiveMap: getRingTex(), emissive: new T.Color(0x6a5cc4), emissiveIntensity: 0.45, roughness: 0.55, metalness: 0.2, color: 0xffffff });
    const ring = new T.Mesh(new T.CylinderGeometry(1.28, 1.28, 0.06, 40), ringMat);
    ring.position.set(p.x, p.y + 0.035, p.z); ring.receiveShadow = true; scene.add(ring);
    const crysMat = new T.MeshStandardMaterial({ color: 0xb9c2ee, emissive: new T.Color(0x8a7cff), emissiveIntensity: 0.55, roughness: 0.25, metalness: 0.35, flatShading: true });
    const crystal = new T.Mesh(new T.OctahedronGeometry(0.36, 0), crysMat);
    crystal.position.set(p.x, p.y + 2.3, p.z); crystal.castShadow = true; scene.add(crystal);
    const beamMat = new T.MeshBasicMaterial({ map: getPillarTex(), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, color: new T.Color(0x35f2b4), fog: false });
    const pillar = new T.Mesh(new T.CylinderGeometry(0.26, 0.62, 8.0, 16, 1, true), beamMat);
    pillar.position.set(p.x, p.y + 4.05, p.z); pillar.renderOrder = 3; scene.add(pillar);
    if(p.summit) crystal.visible = false;
    p.cpObj = { ring: ring, ringMat: ringMat, crystal: crystal, crysMat: crysMat, pillar: pillar, beamMat: beamMat, active: false, pulse: 0 };
  }

  // ---------------- PATH LAYOUT ----------------
  // ZONE 1: 구름 초원 (sunset stone islands, easy jumps)
  addPlatform({ x: 0, y: 0, z: 0, w: 6.4, d: 6.4, h: 1.8, zone: 0, cp: true });                                        // 0 spawn
  addPlatform({ x: 0, y: 0, z: 7.2, w: 3.8, d: 3.8, zone: 0 });                                                       // 1
  addPlatform({ x: 2.8, y: 0.5, z: 11.8, w: 3.4, d: 3.4, zone: 0 });                                                  // 2
  addPlatform({ x: 2.8, y: 1.0, z: 16.6, w: 3.2, d: 3.2, zone: 0 });                                                  // 3
  addPlatform({ x: -1.4, y: 1.6, z: 21.0, w: 3.4, d: 3.4, zone: 0 });                                                 // 4
  addPlatform({ x: -1.4, y: 2.2, z: 25.8, w: 3.4, d: 3.4, zone: 0 });                                                 // 5
  addPlatform({ x: 1.4, y: 2.8, z: 30.8, w: 4.0, d: 4.0, zone: 0, cp: true });                                        // 6  CP 1
  // ZONE 2: 회전 목조 다리 (moving wooden platforms + spinning sweeper beams)
  addPlatform({ x: 1.4, y: 3.2, z: 36.6, w: 3.4, d: 3.4, zone: 1, move: { axis: 'x', amp: 1.5, period: 3.4, phase: 0 } });  // 7
  addPlatform({ x: 3.2, y: 3.6, z: 42.6, w: 3.6, d: 3.6, zone: 1 });                                                  // 8
  addPlatform({ x: 3.2, y: 4.0, z: 49.2, w: 5.0, d: 5.0, zone: 1, disc: true, beam: { len: 7.4, speed: 1.05, phase: 0.6 } }); // 9 sweeper 1
  addPlatform({ x: 0.4, y: 4.4, z: 55.6, w: 3.2, d: 3.2, zone: 1 });                                                  // 10
  addPlatform({ x: 0.4, y: 4.8, z: 61.2, w: 3.2, d: 3.2, zone: 1, move: { axis: 'x', amp: 1.5, period: 3.0, phase: 1.2 } }); // 11
  addPlatform({ x: 0.4, y: 5.2, z: 67.4, w: 5.0, d: 5.0, zone: 1, disc: true, beam: { len: 7.8, speed: 1.4, phase: 2.4 } }); // 12 sweeper 2
  addPlatform({ x: -2.6, y: 5.8, z: 73.4, w: 4.2, d: 4.2, zone: 1, cp: true });                                       // 13 CP 2
  // ZONE 3: 용암 협곡 (glowing lava pool + crumbling basalt)
  addPlatform({ x: -2.6, y: 6.3, z: 78.8, w: 2.8, d: 2.8, zone: 2 });                                                 // 14
  addPlatform({ x: -2.6, y: 6.55, z: 86.4, w: 5.4, d: 11.2, h: 0.8, zone: 2, path: false, lava: true });              // lava pool (kill)
  addPlatform({ x: -2.6, y: 6.9, z: 83.4, w: 2.4, d: 2.4, zone: 2 });                                                 // 15
  addPlatform({ x: -2.6, y: 7.0, z: 89.4, w: 2.4, d: 2.4, zone: 2 });                                                 // 16
  addPlatform({ x: -1.2, y: 7.5, z: 94.8, w: 3.2, d: 3.2, zone: 2 });                                                 // 17
  addPlatform({ x: -1.2, y: 8.0, z: 100.0, w: 2.6, d: 2.6, zone: 2, crumble: true });                                // 18
  addPlatform({ x: -1.2, y: 8.4, z: 105.0, w: 2.6, d: 2.6, zone: 2, crumble: true });                                // 19
  addPlatform({ x: -1.2, y: 8.8, z: 110.0, w: 2.6, d: 2.6, zone: 2, crumble: true });                                // 20
  addPlatform({ x: -1.2, y: 9.4, z: 115.2, w: 4.0, d: 4.0, zone: 2, cp: true });                                     // 21 CP 3
  // ZONE 4: 크리스탈 점프 패드 (spring pads, narrow angled ice bridge, vertical steps)
  addPlatform({ x: -1.2, y: 9.8, z: 120.4, w: 3.4, d: 3.4, zone: 3, spring: true });                                 // 22 spring 1
  addPlatform({ x: -1.2, y: 14.2, z: 132.6, w: 1.5, d: 14.0, h: 0.6, zone: 3, yaw: 0.22, bridge: true });            // 23 ice bridge
  addPlatform({ x: -1.2, y: 14.6, z: 142.8, w: 2.8, d: 2.8, zone: 3 });                                              // 24
  addPlatform({ x: -1.2, y: 14.8, z: 148.0, w: 3.4, d: 3.4, zone: 3, spring: true });                                // 25 spring 2
  addPlatform({ x: -3.6, y: 17.4, z: 151.8, w: 2.4, d: 2.4, zone: 3 });                                              // 26 step a
  addPlatform({ x: -1.2, y: 18.6, z: 155.2, w: 2.2, d: 2.2, zone: 3 });                                              // 27 step b
  addPlatform({ x: -3.6, y: 19.6, z: 158.6, w: 2.2, d: 2.2, zone: 3 });                                              // 28 step c
  addPlatform({ x: -1.2, y: 20.6, z: 162.8, w: 3.8, d: 3.8, zone: 3, cp: true });                                    // 29 CP 4
  // ZONE 5: 오로라 정상 성채 (fast final gauntlet → crown)
  addPlatform({ x: -1.2, y: 21.0, z: 167.8, w: 2.8, d: 2.8, zone: 4, move: { axis: 'x', amp: 1.8, period: 2.6, phase: 0 } }); // 30
  addPlatform({ x: -1.2, y: 21.4, z: 173.2, w: 4.4, d: 4.4, zone: 4, disc: true, beam: { len: 7.4, speed: 1.8, phase: 0 } });  // 31 sweeper 3
  addPlatform({ x: -3.6, y: 21.8, z: 178.2, w: 2.2, d: 2.2, zone: 4 });                                              // 32
  addPlatform({ x: -3.6, y: 22.3, z: 183.6, w: 2.8, d: 2.8, zone: 4, move: { axis: 'z', amp: 1.2, period: 2.4, phase: 0.5 } }); // 33
  addPlatform({ x: -1.4, y: 23.0, z: 188.4, w: 2.6, d: 2.6, zone: 4 });                                              // 34
  addPlatform({ x: -1.4, y: 23.6, z: 193.2, w: 2.6, d: 2.6, zone: 4 });                                              // 35
  addPlatform({ x: -1.4, y: 24.4, z: 198.6, w: 5.2, d: 5.2, zone: 4, cp: true, summit: true });                      // 36 summit / CP 5

  // ===================================================================
  // 8. DECORATIONS (no collision): clouds, floating rocks, crystals, crown
  // ===================================================================
  const cloudMat = new T.MeshStandardMaterial({ color: new T.Color('#ffe4cf'), roughness: 1, metalness: 0, emissive: new T.Color('#3a2a3a'), emissiveIntensity: 1 });
  {
    const cloudDefs = [
      [-15, -6.5, 2, 2.6], [15, -5.5, 10, 2.2], [-15, -2.5, 22, 3.0], [16, 1.0, 34, 2.4],
      [-17, 4.0, 51, 3.2], [18, 6.0, 66, 2.6], [-16, 9.0, 93, 2.8], [16, 11.5, 112, 2.4],
      [-15, 14.5, 136, 3.0], [15, 17.0, 152, 2.6], [-17, 20.0, 172, 3.0], [17, 22.0, 186, 2.4],
      [-11, 27.5, 206, 2.8], [12, 15.5, 214, 2.6], [0, 33, 230, 3.4], [-20, 12.5, 120, 3.4], [20, 9.0, 78, 3.2],
      [-12, -8.5, 44, 3.4], [14, -7.5, 96, 3.2], [-18, 30, 150, 3.4], [19, 31, 200, 3.0]
    ];
    const sph = new T.SphereGeometry(1, 10, 7);
    cloudDefs.forEach((d, i) => {
      const r = rng(900 + i * 13);
      const grp = new T.Group(); grp.position.set(d[0], d[1], d[2]);
      const n = 3 + Math.floor(r() * 3);
      for(let k = 0; k < n; k++){
        const m = new T.Mesh(sph, cloudMat);
        const sc = d[3] * (0.55 + r() * 0.6);
        m.scale.set(sc * (1.15 + r() * 0.5), sc * (0.5 + r() * 0.2), sc * (0.95 + r() * 0.4));
        m.position.set((r() - 0.5) * d[3] * 2.4, (r() - 0.5) * d[3] * 0.5, (r() - 0.5) * d[3] * 1.8);
        grp.add(m);
      }
      scene.add(grp);
    });
  }
  // distant floating rock islands (decor)
  {
    const rockMat = new T.MeshStandardMaterial({ color: new T.Color('#463a74'), roughness: 0.95, metalness: 0.02 });
    const rockMat2 = new T.MeshStandardMaterial({ color: new T.Color('#2f2758'), roughness: 0.95, metalness: 0.02 });
    const rockDefs = [
      [-17, 1, 12, 5], [16, 3.5, 26, 4.2], [-15, 6.5, 46, 5.4], [17, 9, 60, 4.6], [-17, 12.5, 86, 5.0],
      [14, 15.5, 106, 4.4], [-16, 19, 130, 5.2], [14, 22.5, 150, 4.2], [-19, 26.5, 176, 5.6], [17, 30, 202, 4.8],
      [22, 34, 236, 6.5], [-24, 36, 244, 7.2]
    ];
    rockDefs.forEach((d, i) => {
      const grp = new T.Group(); grp.position.set(d[0], d[1], d[2]);
      const w = d[3], h = w * 1.35;
      const top = new T.Mesh(new T.BoxGeometry(w, 0.55, w * 0.86), rockMat); top.position.y = 0.28; grp.add(top);
      const under = new T.Mesh(new T.ConeGeometry(w * 0.52, h, 6), rockMat2);
      under.rotation.x = Math.PI; under.rotation.y = i * 0.6; under.position.y = -h / 2; grp.add(under);
      const cap = new T.Mesh(new T.BoxGeometry(w * 0.5, 0.5, w * 0.42), rockMat); cap.position.set(w * 0.08, 0.72, -w * 0.05); cap.rotation.y = 0.25; grp.add(cap);
      const glint = new T.Mesh(new T.OctahedronGeometry(w * 0.15, 0), new T.MeshBasicMaterial({ color: new T.Color(ZONES[i % 5].accentHex), fog: true }));
      glint.position.set(w * 0.08, 1.25, -w * 0.05); grp.add(glint);
      scene.add(grp);
    });
  }
  // zone 4 floating crystals & zone 5 spires (decor)
  {
    const crysDefs = [
      [-4.6, 15.6, 129, 0.55], [2.4, 16.4, 136.5, 0.7], [-4.3, 18.6, 153.5, 0.5], [1.6, 20.2, 159.5, 0.6],
      [4.6, 22.5, 170, 0.65], [-5.2, 23.2, 175, 0.55], [3.2, 24.4, 191, 0.6]
    ];
    crysDefs.forEach((d, i) => {
      const mat = new T.MeshStandardMaterial({ color: new T.Color('#aef0ff'), emissive: new T.Color(i < 5 ? 0x4edcff : 0xa17bff), emissiveIntensity: 1.2, roughness: 0.15, metalness: 0.25, flatShading: true, transparent: true, opacity: 0.92 });
      const m = new T.Mesh(new T.OctahedronGeometry(d[3], 0), mat);
      m.position.set(d[0], d[1], d[2]); m.scale.y = 1.55; m.userData.baseY = d[1]; m.userData.ph = i * 1.3;
      scene.add(m); decorCrystals.push(m);
    });
    // summit obelisks
    const obMat = new T.MeshStandardMaterial({ color: new T.Color('#221c4e'), roughness: 0.5, metalness: 0.3, emissive: new T.Color('#3a2a86'), emissiveIntensity: 0.35 });
    const tipMat = new T.MeshStandardMaterial({ color: new T.Color('#d9c4ff'), emissive: new T.Color('#b083ff'), emissiveIntensity: 1.6, roughness: 0.2, metalness: 0.3 });
    const sx = summitPlatform.x, sy = summitPlatform.y, sz = summitPlatform.z;
    [[-2.05, -2.05], [2.05, -2.05], [-2.05, 2.05], [2.05, 2.05]].forEach((o, i) => {
      const ob = new T.Mesh(new T.BoxGeometry(0.5, 3.3, 0.5), obMat);
      ob.position.set(sx + o[0], sy + 1.65, sz + o[1]); ob.castShadow = true; ob.receiveShadow = true; scene.add(ob);
      const tip = new T.Mesh(new T.OctahedronGeometry(0.26, 0), tipMat);
      tip.position.set(sx + o[0], sy + 3.55, sz + o[1]); scene.add(tip);
      decorCrystals.push(tip); tip.userData.baseY = sy + 3.55; tip.userData.ph = i * 1.7;
      const mat = new T.MeshStandardMaterial({ color: new T.Color('#3d3480'), roughness: 0.85 }); // reserve
      void mat;
    });
  }
  // lava glow light
  {
    lavaLight = new T.PointLight(0xff7a30, 1.1, 18, 2);
    lavaLight.position.set(-2.6, 8.4, 86.4);
    scene.add(lavaLight);
  }
  // crown on summit
  function buildCrown(){
    const p = summitPlatform;
    const g = new T.Group(); g.position.set(p.x, p.y + 2.15, p.z); g.summitY = p.y;
    const gold = new T.MeshStandardMaterial({ color: new T.Color('#ffc84a'), metalness: 0.9, roughness: 0.25, emissive: new T.Color('#ff9a1e'), emissiveIntensity: 0.4 });
    const gem = new T.MeshStandardMaterial({ color: new T.Color('#8ff6ff'), metalness: 0.2, roughness: 0.1, emissive: new T.Color('#3fe6ff'), emissiveIntensity: 1.5 });
    const ring = new T.Mesh(new T.TorusGeometry(0.62, 0.14, 10, 24), gold); ring.rotation.x = Math.PI / 2; g.add(ring);
    for(let i = 0; i < 6; i++){
      const a = i / 6 * Math.PI * 2;
      const spike = new T.Mesh(new T.ConeGeometry(0.14, 0.62, 6), gold); spike.position.set(Math.cos(a) * 0.62, 0.36, Math.sin(a) * 0.62); g.add(spike);
      const tip = new T.Mesh(new T.SphereGeometry(0.085, 8, 6), gem); tip.position.set(Math.cos(a) * 0.62, 0.7, Math.sin(a) * 0.62); g.add(tip);
    }
    const haloMat = new T.MeshBasicMaterial({ color: new T.Color('#9fe8ff'), transparent: true, opacity: 0.32, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
    const halo = new T.Mesh(new T.RingGeometry(0.75, 1.3, 32), haloMat); halo.rotation.x = -Math.PI / 2; halo.position.y = -0.25; g.add(halo);
    const pm = new T.MeshBasicMaterial({ map: getPillarTex(), transparent: true, opacity: 0.11, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, color: new T.Color('#ffd98a'), fog: false });
    const pillar = new T.Mesh(new T.CylinderGeometry(0.35, 1.1, 10, 20, 1, true), pm); pillar.position.y = 4.2; g.add(pillar);
    scene.add(g);
    crown = g; crownHalo = halo;
  }
  buildCrown();

  // ===================================================================
  // 9. AVATAR (blocky Roblox-style)
  // ===================================================================
  const avatar = new T.Group();
  scene.add(avatar);
  const av = { body: null, legL: null, legR: null, armL: null, armR: null, head: null, scarfTail: null, bob: 0, t: 0 };
  {
    const mat = (c, rough, metal, em) => new T.MeshStandardMaterial({ color: new T.Color(c), roughness: rough === undefined ? 0.72 : rough, metalness: metal || 0.02, emissive: new T.Color(em || 0x000000), emissiveIntensity: em ? 0.55 : 0 });
    const skin = mat('#f2c39b', 0.68), shirt = mat('#2c4a7a', 0.78), shirtDark = mat('#1e355c', 0.8), pants = mat('#252a3c', 0.85), shoe = mat('#f0ede6', 0.6), hair = mat('#2a1c1a', 0.85), scarf = mat('#ff8f5e', 0.65, 0.05, 0x7a2c10), eye = mat('#1b1830', 0.4);
    const add = (parent, w, h, d, x, y, z, m) => { const me = new T.Mesh(new T.BoxGeometry(w, h, d), m); me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; parent.add(me); return me; };
    const body = new T.Group(); avatar.add(body); av.body = body;
    const hipY = 0.64;
    function makeLeg(sx){
      const lg = new T.Group(); lg.position.set(sx, hipY, 0); body.add(lg);
      add(lg, 0.3, 0.56, 0.34, 0, -0.28, 0, pants);
      add(lg, 0.33, 0.15, 0.42, 0, -0.575, 0.03, shoe);
      return lg;
    }
    av.legL = makeLeg(-0.19); av.legR = makeLeg(0.19);
    add(body, 0.78, 0.72, 0.44, 0, 1.0, 0, shirt);
    add(body, 0.8, 0.1, 0.46, 0, 0.67, 0, shirtDark);
    add(body, 0.3, 0.1, 0.03, 0, 1.12, 0.225, mat('#ffb066', 0.5, 0.1, 0x7a4210));
    add(body, 0.52, 0.13, 0.52, 0, 1.34, 0, scarf);
    function makeArm(sx){
      const am = new T.Group(); am.position.set(sx, 1.30, 0); body.add(am);
      add(am, 0.24, 0.5, 0.3, 0, -0.25, 0, shirt);
      add(am, 0.25, 0.1, 0.31, 0, -0.5, 0, shirtDark);
      add(am, 0.22, 0.16, 0.26, 0, -0.63, 0, skin);
      return am;
    }
    av.armL = makeArm(-0.52); av.armR = makeArm(0.52);
    const head = new T.Group(); head.position.set(0, 1.36, 0); body.add(head); av.head = head;
    add(head, 0.48, 0.46, 0.46, 0, 0.24, 0, skin);
    add(head, 0.52, 0.15, 0.5, 0, 0.49, -0.01, hair);
    add(head, 0.52, 0.4, 0.12, 0, 0.29, -0.2, hair);
    add(head, 0.075, 0.1, 0.03, -0.11, 0.25, 0.232, eye);
    add(head, 0.075, 0.1, 0.03, 0.11, 0.25, 0.232, eye);
    const tail = new T.Mesh(new T.BoxGeometry(0.16, 0.42, 0.08), scarf); tail.position.set(0.3, 1.1, 0.25); tail.castShadow = true; tail.rotation.z = 0.14; body.add(tail); av.scarfTail = tail;
    avatar.traverse(o => { if(o.isMesh){ o.castShadow = true; } });
  }

  // blob shadow under player
  const blobShadow = new T.Mesh(new T.CircleGeometry(0.78, 24), new T.MeshBasicMaterial({ map: getBlobTex(), color: new T.Color(0x05030f), transparent: true, opacity: 0, depthWrite: false, fog: false }));
  blobShadow.rotation.x = -Math.PI / 2; blobShadow.renderOrder = 1;
  scene.add(blobShadow);

  // ===================================================================
  // 10. PARTICLES (pooled Points shader)
  // ===================================================================
  const PMAX = 520;
  const pGeo = new T.BufferGeometry();
  const pPos = new Float32Array(PMAX * 3), pCol = new Float32Array(PMAX * 3), pSiz = new Float32Array(PMAX), pAlp = new Float32Array(PMAX);
  pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3));
  pGeo.setAttribute('aColor', new T.BufferAttribute(pCol, 3));
  pGeo.setAttribute('aSize', new T.BufferAttribute(pSiz, 1));
  pGeo.setAttribute('aAlpha', new T.BufferAttribute(pAlp, 1));
  const pMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false,
    vertexShader: 'attribute vec3 aColor; attribute float aSize; attribute float aAlpha; varying vec3 vC; varying float vA; void main(){ vC = aColor; vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * (300.0 / max(1.0, -mv.z)); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vC; varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float d = length(q); if(d > 0.5) discard; float a = smoothstep(0.5, 0.08, d); gl_FragColor = vec4(vC * (0.8 + 0.5 * a), a * vA); }'
  });
  const pPoints = new T.Points(pGeo, pMat); pPoints.frustumCulled = false; scene.add(pPoints);
  const parts = [];
  for(let i = 0; i < PMAX; i++) parts.push({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, grav: 0, drag: 0, size: 1, cr: 1, cg: 1, cb: 1, fin: 1 });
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
      const p = parts[i]; const o = i * 3;
      if(p.life <= 0){ if(pAlp[i] !== 0) pAlp[i] = 0; continue; }
      p.life -= dt;
      if(p.life <= 0){ pAlp[i] = 0; continue; }
      p.vy -= p.grav * dt;
      if(p.drag){ const dd = Math.exp(-p.drag * dt); p.vx *= dd; p.vz *= dd; p.vy *= dd; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      pPos[o] = p.x; pPos[o + 1] = p.y; pPos[o + 2] = p.z;
      pCol[o] = p.cr; pCol[o + 1] = p.cg; pCol[o + 2] = p.cb;
      pSiz[i] = p.size;
      const lf = p.life / p.max;
      pAlp[i] = p.fin * Math.min(1, lf * 2.4) * Math.min(1, (1 - lf) * 20);
    }
    pGeo.attributes.position.needsUpdate = true;
    pGeo.attributes.aColor.needsUpdate = true;
    pGeo.attributes.aSize.needsUpdate = true;
    pGeo.attributes.aAlpha.needsUpdate = true;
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
  function spawnConfetti(cx, cy, cz, count){
    const cols = [[1, 0.42, 0.48], [1, 0.78, 0.32], [0.45, 0.95, 0.72], [0.4, 0.78, 1], [0.72, 0.52, 1], [1, 1, 1]];
    for(let i = 0; i < count; i++){
      const c = cols[(Math.random() * cols.length) | 0];
      spawnP({ x: cx + (Math.random() - 0.5) * 15, y: cy + Math.random() * 7, z: cz + (Math.random() - 0.5) * 15, vx: (Math.random() - 0.5) * 2.2, vy: -0.4 - Math.random() * 1.6, vz: (Math.random() - 0.5) * 2.2, grav: 1.8, drag: 0.5, life: 2.6 + Math.random() * 1.2, size: 0.3 + Math.random() * 0.3, cr: c[0], cg: c[1], cb: c[2], fin: 1 });
    }
  }
  function fireworkBurst(x, y, z, col){
    Sound.firework();
    for(let i = 0; i < 46; i++){
      const th = Math.random() * 6.283, ph = Math.acos(2 * Math.random() - 1), sp = 3.5 + Math.random() * 4.5;
      spawnP({ x: x, y: y, z: z, vx: Math.sin(ph) * Math.cos(th) * sp, vy: Math.cos(ph) * sp, vz: Math.sin(ph) * Math.sin(th) * sp, grav: 3.2, drag: 1.4, life: 0.9 + Math.random() * 0.7, size: 0.3 + Math.random() * 0.26, cr: col[0], cg: col[1], cb: col[2], fin: 1 });
    }
  }

  // ===================================================================
  // 11. AUDIO (procedural Web Audio, AudioContext guarded)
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
      firework(){ noise({ dur: 0.32, vol: 0.14, type: 'lowpass', f0: 1800, f1: 180 }); tone({ freq: 180, to: 60, dur: 0.25, type: 'sine', vol: 0.12 }); },
      victory(){ const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568]; notes.forEach((f, i) => { tone({ freq: f, dur: 0.5, type: 'triangle', vol: 0.2, delay: i * 0.11 }); tone({ freq: f * 2, dur: 0.3, type: 'sine', vol: 0.06, delay: i * 0.11 }); }); [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone({ freq: f, dur: 0.9, type: 'sine', vol: 0.11, delay: 0.75 + i * 0.035 })); noise({ dur: 0.5, vol: 0.05, type: 'highpass', f0: 5000, f1: 7000, delay: 0.66 }); },
      ui(){ tone({ freq: 660, to: 880, dur: 0.08, type: 'sine', vol: 0.12 }); }
    };
  })();

  // ===================================================================
  // 12. SAVED DATA
  // ===================================================================
  const saved = { bestMs: null, lastStage: 0, deathsBest: 0, muted: false };
  function loadSaved(){
    const b = parseInt(store.get(STORE_KEYS.best), 10); if(!isNaN(b) && b > 0) saved.bestMs = b;
    const l = parseInt(store.get(STORE_KEYS.last), 10); if(!isNaN(l) && l > 0) saved.lastStage = l;
    const d = parseInt(store.get(STORE_KEYS.deathsBest), 10); if(!isNaN(d) && d >= 0) saved.deathsBest = d;
    saved.muted = store.get(STORE_KEYS.muted) === '1';
    Sound.setMuted(saved.muted);
    updateSoundBtn();
  }
  function updateSoundBtn(){ btnSound.classList.toggle('muted', Sound.isMuted()); }

  // ===================================================================
  // 13. CAMERA
  // ===================================================================
  const cam = { yaw: 0, pitch: 0.36, dist: 9.4, cur: new T.Vector3(), look: new T.Vector3(), snap: true };
  function defaultDist(){ const a = stageAspect(); return a < 0.72 ? 11.6 : (a >= 1.85 ? 9.2 : 8.8); }
  function updateCamera(dt){
    const aspect = stageAspect();
    const baseFov = fovFor(aspect);
    if(state.name === 'title'){
      titleT += dt;
      const ang = Math.PI + Math.sin(titleT * 0.1) * 0.42;
      const wide = aspect >= 0.72;
      const r = wide ? 15.5 : 26.5;
      tmpV.set(Math.sin(ang) * r, 2.2 + (wide ? 5.4 : 10.2), 3.0 + Math.cos(ang) * r);
      tmpV2.set(0.0, wide ? 3.3 : 4.3, wide ? 5.0 : 5.0);
      const kk = cam.snap ? 1 : 1 - Math.exp(-dt * 2.5);
      cam.cur.lerp(tmpV, kk); cam.look.lerp(tmpV2, kk); cam.snap = false;
      camera.position.copy(cam.cur); camera.lookAt(cam.look);
      if(Math.abs(camera.fov - baseFov) > 0.01){ camera.fov = baseFov; camera.updateProjectionMatrix(); }
      avatar.rotation.y = Math.atan2(camera.position.x - avatar.position.x, camera.position.z - avatar.position.z);
      return;
    }
    const shx = camShake > 0 ? (Math.random() - 0.5) * camShake * 0.45 : 0;
    const shy = camShake > 0 ? (Math.random() - 0.5) * camShake * 0.45 : 0;
    const tx = player.x, ty = player.y + 1.35, tz = player.z;
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    tmpV.set(tx + Math.sin(cam.yaw) * cp * cam.dist + shx, ty + sp * cam.dist + shy, tz - Math.cos(cam.yaw) * cp * cam.dist);
    const kk = cam.snap ? 1 : 1 - Math.exp(-dt * 11);
    cam.cur.lerp(tmpV, kk);
    tmpV2.set(tx, ty + 0.12, tz);
    cam.look.lerp(tmpV2, cam.snap ? 1 : 1 - Math.exp(-dt * 16));
    cam.snap = false;
    camera.position.copy(cam.cur); camera.lookAt(cam.look);
    if(Math.abs(camera.fov - baseFov) > 0.01){ camera.fov = baseFov; camera.updateProjectionMatrix(); }
  }

  // ===================================================================
  // 14. INPUT
  // ===================================================================
  const input = { jx: 0, jy: 0, keys: {}, testX: 0, testY: 0, hasTest: false };
  let jumpQueued = false;
  function queueJump(){ jumpQueued = true; }

  const joyZone = $('joyZone'), joyEl = $('joy'), knobEl = $('joyKnob');
  let joyId = null, joyCX = 0, joyCY = 0;
  const JOY_R = 50;
  function joyStart(e){
    if(joyId !== null) return;
    joyId = e.pointerId;
    // 무대 회전(rot90/rot270)까지 반영된 무대 좌표로 조이스틱 중심을 잡는다
    const r = joyEl.getBoundingClientRect();
    const c = stagePoint(r.left + r.width / 2, r.top + r.height / 2);
    joyCX = c.x; joyCY = c.y;
    joyEl.classList.add('active');
    try { joyEl.setPointerCapture(e.pointerId); } catch(_){}
    joyMove(e); e.preventDefault();
  }
  function joyMove(e){
    if(e.pointerId !== joyId) return;
    const p = stagePoint(e.clientX, e.clientY);
    let dx = p.x - joyCX, dy = p.y - joyCY; const l = Math.hypot(dx, dy);
    if(l > JOY_R){ dx = dx / l * JOY_R; dy = dy / l * JOY_R; }
    knobEl.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
    input.jx = dx / JOY_R; input.jy = -dy / JOY_R;
    e.preventDefault();
  }
  function joyReset(){
    joyId = null; joyEl.classList.remove('active');
    knobEl.style.transform = 'translate(0px,0px)';
    input.jx = 0; input.jy = 0;
  }
  function joyEnd(e){
    if(e.pointerId !== joyId) return;
    joyReset();
  }
  joyZone.addEventListener('pointerdown', joyStart);
  joyZone.addEventListener('pointermove', joyMove);
  joyZone.addEventListener('pointerup', joyEnd);
  joyZone.addEventListener('pointercancel', joyEnd);
  joyZone.addEventListener('lostpointercapture', joyEnd);

  const jumpEl = $('jump');
  jumpEl.addEventListener('pointerdown', function(e){ e.preventDefault(); jumpEl.classList.add('pressed'); queueJump(); });
  const jup = function(){ jumpEl.classList.remove('pressed'); };
  jumpEl.addEventListener('pointerup', jup); jumpEl.addEventListener('pointercancel', jup); jumpEl.addEventListener('pointerleave', jup);

  window.addEventListener('keydown', function(e){
    if(e.code === 'Space'){ e.preventDefault(); if(!e.repeat) queueJump(); }
    if(e.repeat) return;
    input.keys[e.code] = true;
    if(e.code === 'KeyR' && state.name === 'playing' && !state.dead) killPlayer('reset');
  });
  window.addEventListener('keyup', function(e){ input.keys[e.code] = false; });
  window.addEventListener('blur', function(){ input.keys = {}; joyReset(); });

  // camera drag on canvas (무대 회전을 반영한 무대 좌표로 계산)
  let camDragId = null, camLastX = 0, camLastY = 0;
  canvas.addEventListener('pointerdown', function(e){
    if(camDragId !== null) return;
    camDragId = e.pointerId;
    const p = stagePoint(e.clientX, e.clientY); camLastX = p.x; camLastY = p.y;
    try { canvas.setPointerCapture(e.pointerId); } catch(_){}
  });
  canvas.addEventListener('pointermove', function(e){
    if(e.pointerId !== camDragId) return;
    const p = stagePoint(e.clientX, e.clientY);
    const dx = p.x - camLastX, dy = p.y - camLastY; camLastX = p.x; camLastY = p.y;
    if(state.name !== 'title'){ cam.yaw -= dx * 0.0062; cam.pitch = clamp(cam.pitch - dy * 0.0038, 0.08, 1.05); }
  });
  function camDragEnd(e){ if(e.pointerId === camDragId) camDragId = null; }
  canvas.addEventListener('pointerup', camDragEnd);
  canvas.addEventListener('pointercancel', camDragEnd);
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
  // 15. COLLISION HELPERS (yaw-only OBB + player circle)
  // ===================================================================
  function circleOverlaps(c, x, z, r){
    const dx = x - c.x, dz = z - c.z;
    const lx = c.cos * dx - c.sin * dz, lz = c.sin * dx + c.cos * dz;
    const ex = lx - clamp(lx, -c.hx, c.hx), ez = lz - clamp(lz, -c.hz, c.hz);
    return ex * ex + ez * ez <= r * r;
  }

  // ===================================================================
  // 16. GAME FLOW
  // ===================================================================
  function resetCheckpoints(){
    for(let i = 0; i < cps.length; i++){
      const o = cps[i].cpObj; if(!o) continue;
      o.active = false; o.pulse = 0;
      o.ringMat.emissive.set(0x6a5cc4); o.ringMat.emissiveIntensity = 0.45; o.ring.scale.setScalar(1);
      o.crysMat.emissive.set(0x8a7cff); o.crysMat.emissiveIntensity = 0.55;
      o.beamMat.opacity = 0;
    }
    updateCpDots();
  }
  function activateCheckpoint(p, opts){
    const o = p.cpObj; if(!o || o.active) return;
    o.active = true; o.pulse = 1;
    o.ringMat.emissive.set(0x22e0a0); o.ringMat.emissiveIntensity = 1.15;
    o.crysMat.emissive.set(0x22e0a0); o.crysMat.emissiveIntensity = 1.3;
    if(!opts || !opts.silent){
      Sound.checkpoint();
      burstCheckpoint(p.x, p.y + 2.2, p.z);
    }
    updateCpDots();
  }
  function updateCpDots(){
    let lit = 0;
    for(let i = 1; i < cps.length; i++){ const on = cps[i].cpObj.active; if(cpDotEls[i - 1]) cpDotEls[i - 1].classList.toggle('on', on); if(on) lit++; }
    cpFillEl.style.width = (lit / Math.max(1, cps.length - 1) * 100) + '%';
  }
  function reachCheckpoint(p){
    if(p.cpIndex === undefined) return;
    if(p.cpIndex > run.cpIdx){
      run.cpIdx = p.cpIndex;
      for(let i = 0; i <= p.cpIndex; i++) activateCheckpoint(cps[i], i < p.cpIndex ? { silent: true } : undefined);
      if(p.zone > run.zone) run.zone = p.zone;
      store.set(STORE_KEYS.last, String(p.zone + 1));
    }
  }
  const cpDotEls = [];
  for(let i = 1; i < cps.length; i++){ const d = document.createElement('span'); d.className = 'cp-dot'; cpDotsEl.appendChild(d); cpDotEls.push(d); }

  function respawnAt(p, snapCam){
    player.x = p.x; player.y = p.y; player.z = p.z; player.vx = player.vy = player.vz = 0;
    player.onGround = true; player.groundObj = p.collider; player.coyote = PHYS.COYOTE; player.buffer = 0; player.invuln = 0;
    player.lastGroundTop = p.y; player.facing = 0; player.squash = 0; player.knockT = 0;
    avatar.position.set(player.x, player.y, player.z); avatar.rotation.y = 0;
    if(snapCam) cam.snap = true;
  }
  function startRun(){
    try { Sound.init(); } catch(e){}
    state.name = 'playing'; state.dead = false; state.deathT = 0; state.teleported = false; state.victoryT = 0; state.modalShown = false; state.result = null; state.fireworks = [];
    document.body.dataset.state = 'playing';
    resetCheckpoints(); resetCrumbles();
    run.time = 0; run.deaths = 0; run.cpIdx = 0; run.zone = 0;
    activateCheckpoint(cps[0], { silent: true });
    hideModal();
    titleEl.classList.add('hide');
    hudEl.classList.remove('hidden');
    respawnAt(cps[0], true);
    cam.yaw = 0; cam.pitch = 0.36; cam.dist = defaultDist(); cam.snap = true;
    camShake = 0;
    fadeEl.style.opacity = '0';
    updateHud(true);
    try { joyReset(); } catch(e){}
    try { Sound.ui(); } catch(e){}
  }
  function toTitle(){
    state.name = 'title'; state.dead = false; state.deathT = 0; state.teleported = false; state.modalShown = false;
    document.body.dataset.state = 'title';
    titleEl.classList.remove('hide');
    hudEl.classList.add('hidden');
    hideModal();
    resetCheckpoints(); resetCrumbles();
    respawnAt(cps[0], true);
    titleT = 0; cam.snap = true;
    refreshTitleBadge();
    fadeEl.style.opacity = '0';
    try { joyReset(); } catch(e){}
  }
  function refreshTitleBadge(){
    if(saved.bestMs !== null){
      bestBadgeEl.innerHTML = '최고 기록 <b>' + fmtTime(saved.bestMs) + '</b> · 떨어진 횟수 ' + saved.deathsBest + '회';
      bestBadgeEl.hidden = false;
    } else if(saved.lastStage > 0){
      bestBadgeEl.innerHTML = '지난번 <b>' + saved.lastStage + '/5</b>단계까지 도달';
      bestBadgeEl.hidden = false;
    } else {
      bestBadgeEl.hidden = true;
    }
  }
  function showVictoryModal(){
    const r = state.result;
    $('vTime').textContent = fmtTime(r.ms);
    $('vDeaths').textContent = r.deaths + '회';
    $('vBest').textContent = fmtTime(r.best);
    $('vNew').hidden = !r.isNew;
    modalEl.classList.remove('hidden');
  }
  function hideModal(){ modalEl.classList.add('hidden'); }

  function killPlayer(reason){
    if(state.name !== 'playing' || state.dead) return;
    state.dead = true; state.deathT = 0; state.teleported = false; state.deathReason = reason;
    run.deaths++;
    player.vx = 0; player.vy = 0; player.vz = 0; player.knockT = 0;
    if(reason === 'lava') Sound.fail(); else Sound.fall();
    deathBurst(player.x, player.y + 0.9, player.z, reason);
    camShake = reason === 'lava' ? 0.7 : 0.3;
    fadeEl.style.transitionDuration = '0.1s'; fadeEl.style.opacity = '1';
  }
  function onLavaHit(){ killPlayer('lava'); }
  function onSpringHit(p, impact){
    player.squash = -0.6;
    p.padPulse = 1;
    Sound.spring();
    spawnSpringRing(player.x, p.y + 0.25, player.z);
    if(p.zone > run.zone) run.zone = p.zone;
    if(p.cp) reachCheckpoint(p);
  }
  function onLand(c, impact){
    const p = c.plat; if(!p) return;
    if(p.zone > run.zone) run.zone = p.zone;
    if(impact > 3.2){ player.squash = clamp(impact / 16, 0.15, 1); Sound.land(); }
    if(impact > 5.5) landPuff(player.x, c.top + 0.05, player.z, clamp(impact / 13, 0.4, 1.2), 1.2);
    if(p.crumble) startCrumble(p);
    if(p.cp) reachCheckpoint(p);
  }
  function knockByBeam(b){
    const c = b.collider;
    const rx = player.x - c.x, rz = player.z - c.z;
    let vx = b.speed * rz, vz = -b.speed * rx; const l = Math.hypot(vx, vz) || 1; vx /= l; vz /= l;
    const rl = Math.hypot(rx, rz) || 1;
    player.kvx = vx * 11.5 + rx / rl * 2.0; player.kvz = vz * 11.5 + rz / rl * 2.0; player.knockT = 0.32;
    player.vy = 5.6; player.onGround = false; player.groundObj = null; player.coyote = 0; player.invuln = 0.45;
    player.squash = 0.8;
    Sound.knock();
    landPuff(player.x, player.y + 0.6, player.z, 0.9, 1.5);
    camShake = Math.max(camShake, 0.55);
  }
  function triggerVictory(){
    if(state.name !== 'playing' || state.dead) return;
    state.name = 'victory'; state.victoryT = 0; state.modalShown = false; state.confettiT = 0;
    document.body.dataset.state = 'victory';
    const ms = Math.round(run.time * 1000);
    const isNew = saved.bestMs === null || ms < saved.bestMs;
    if(isNew){ saved.bestMs = ms; saved.deathsBest = run.deaths; store.set(STORE_KEYS.best, String(ms)); store.set(STORE_KEYS.deathsBest, String(run.deaths)); }
    saved.lastStage = 5; store.set(STORE_KEYS.last, '5');
    state.result = { ms: ms, deaths: run.deaths, isNew: isNew, best: saved.bestMs };
    Sound.victory();
    player.vx = 0; player.vz = 0;
    const cols = [[1, 0.78, 0.4], [0.45, 0.95, 0.75], [0.45, 0.78, 1], [0.78, 0.55, 1], [1, 0.5, 0.6]];
    state.fireworks = [];
    for(let i = 0; i < 7; i++) state.fireworks.push({ t: 0.1 + i * 0.34, x: crown.position.x + (Math.random() - 0.5) * 10, y: crown.position.y + 3.5 + Math.random() * 4.5, z: crown.position.z + (Math.random() - 0.5) * 8, col: cols[i % cols.length] });
    spawnConfetti(crown.position.x, player.y + 6.5, crown.position.z - 2, 110);
    updateHud(true);
  }

  // ===================================================================
  // 17. CRUMBLE PLATFORMS
  // ===================================================================
  function startCrumble(p){ if(p.crumbleState !== 'idle') return; p.crumbleState = 'shake'; p.crumbleT = 0; }
  function updateCrumble(p, dt){
    if(p.crumbleState === 'idle'){
      if(p.mesh.scale.x < 1){ const s = Math.min(1, p.mesh.scale.x + dt * 3.2); p.mesh.scale.set(s, s, s); }
      return;
    }
    p.crumbleT += dt;
    if(p.crumbleState === 'shake'){
      const k = Math.min(1, p.crumbleT / 0.55);
      p.mesh.position.x = p.baseX + Math.sin(p.crumbleT * 70) * 0.06 * k;
      p.mesh.position.z = p.baseZ + Math.cos(p.crumbleT * 63) * 0.06 * k;
      p.mesh.position.y = p.y - p.h / 2 - k * 0.08;
      p.mesh.rotation.z = Math.sin(p.crumbleT * 55) * 0.045 * k;
      if(p.crumbleT >= 0.55){ p.crumbleState = 'fall'; p.crumbleT = 0; p.collider.active = false; p.fallVy = 0; }
    } else if(p.crumbleState === 'fall'){
      p.fallVy -= 26 * dt;
      p.mesh.position.y += p.fallVy * dt;
      p.mesh.rotation.x += dt * 1.4;
      if(p.crumbleT > 1.5){ p.crumbleState = 'gone'; p.mesh.visible = false; p.crumbleT = 0; }
    } else if(p.crumbleState === 'gone'){
      if(p.crumbleT > 1.7){
        p.crumbleState = 'idle'; p.crumbleT = 0; p.collider.active = true; p.mesh.visible = true;
        p.mesh.position.set(p.x, p.y - p.h / 2, p.z); p.mesh.rotation.set(0, p.yaw, 0); p.mesh.scale.set(0.5, 0.5, 0.5);
      }
    }
  }
  function resetCrumbles(){
    for(let i = 0; i < crumbles.length; i++){
      const p = crumbles[i];
      p.crumbleState = 'idle'; p.crumbleT = 0; p.collider.active = true; p.mesh.visible = true;
      p.mesh.position.set(p.x, p.y - p.h / 2, p.z); p.mesh.rotation.set(0, p.yaw, 0); p.mesh.scale.set(1, 1, 1);
    }
  }

  // ===================================================================
  // 18. PLAYER PHYSICS
  // ===================================================================
  function stepPhysics(dt){
    const inp = getInput();
    const fwdX = -Math.sin(cam.yaw), fwdZ = Math.cos(cam.yaw);
    const rightX = Math.cos(cam.yaw), rightZ = Math.sin(cam.yaw);
    let mx = fwdX * inp.y + rightX * inp.x, mz = fwdZ * inp.y + rightZ * inp.x;
    const ml = Math.hypot(mx, mz); if(ml > 1){ mx /= ml; mz /= ml; }
    player.vx = mx * PHYS.MOVE_SPEED; player.vz = mz * PHYS.MOVE_SPEED;
    if(player.knockT > 0){ player.knockT -= dt; player.vx = player.kvx + player.vx * 0.15; player.vz = player.kvz + player.vz * 0.15; }

    if(player.coyote > 0) player.coyote -= dt;
    if(player.buffer > 0) player.buffer -= dt;
    if(player.invuln > 0) player.invuln -= dt;

    if(player.buffer > 0 && (player.onGround || player.coyote > 0)){
      player.vy = PHYS.JUMP_VEL; player.onGround = false; player.groundObj = null; player.coyote = 0; player.buffer = 0;
      player.squash = -0.45;
      Sound.jump();
      landPuff(player.x, player.y + 0.05, player.z, 0.3, 0.6);
    }
    player.vy -= PHYS.GRAVITY * dt;
    if(player.vy < -34) player.vy = -34;

    const feetPrev = player.y;
    let nx = player.x + player.vx * dt, nz = player.z + player.vz * dt;

    // horizontal push-out (solid sides)
    for(let it = 0; it < 2; it++){
      for(let ci = 0; ci < colliders.length; ci++){
        const c = colliders[ci]; if(!c.active) continue;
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
      for(let ci = 0; ci < colliders.length; ci++){
        const c = colliders[ci]; if(!c.active) continue;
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
          player.vy = PHYS.SPRING_VEL; player.onGround = false; player.groundObj = null; player.coyote = 0; player.lastGroundTop = c.top;
          onSpringHit(p, impact);
          return;
        }
        player.onGround = true; player.groundObj = c; player.coyote = PHYS.COYOTE; player.lastGroundTop = c.top;
        if(!wasGround || prevGround !== c) onLand(c, impact);
      } else {
        player.onGround = false; player.groundObj = null;
      }
    } else {
      const headPrev = feetPrev + PHYS.HEIGHT, headNew = ny + PHYS.HEIGHT;
      for(let ci = 0; ci < colliders.length; ci++){
        const c = colliders[ci]; if(!c.active) continue;
        if(c.bottom < headPrev - 0.05) continue;
        if(c.bottom > headNew + 0.001) continue;
        if(circleOverlaps(c, player.x, player.z, PHYS.RADIUS - 0.05)){ ny = c.bottom - PHYS.HEIGHT; player.vy = 0; break; }
      }
      player.onGround = false; player.groundObj = null;
    }
    player.y = ny;

    // sweeper beam hit
    if(player.invuln <= 0){
      for(let bi = 0; bi < beams.length; bi++){
        const b = beams[bi]; const c = b.collider;
        if(!c.active) continue;
        if(player.y >= c.top - 0.04) continue;
        if(player.y + PHYS.HEIGHT <= c.bottom + 0.04) continue;
        if(circleOverlaps(c, player.x, player.z, PHYS.RADIUS)){ knockByBeam(b); break; }
      }
    }
    // fall out → reset to checkpoint
    if(player.y < player.lastGroundTop - 3.2){ killPlayer('fall'); return; }
  }
  function updatePlayer(dt){
    if(jumpQueued){ player.buffer = PHYS.BUFFER; jumpQueued = false; }
    const n = Math.max(1, Math.min(6, Math.ceil(dt / (1 / 120))));
    const h = dt / n;
    for(let i = 0; i < n; i++){ stepPhysics(h); if(state.dead || state.name !== 'playing') break; }
  }

  // ===================================================================
  // 19. WORLD / SKY UPDATES
  // ===================================================================
  const SKYC = {
    hor: [new T.Color('#ff9a58'), new T.Color('#6f5aa8'), new T.Color('#1b3358')],
    mid: [new T.Color('#b0447a'), new T.Color('#2e2f78'), new T.Color('#0c1434')],
    top: [new T.Color('#2a1d68'), new T.Color('#10143e'), new T.Color('#03041a')],
    fog: [new T.Color('#e8886a'), new T.Color('#5f5094'), new T.Color('#0d1532')],
    sun: [new T.Color('#ffc98f'), new T.Color('#ff96b2'), new T.Color('#8fa4ff')],
    hemiS: [new T.Color('#ffd6b4'), new T.Color('#9a86e0'), new T.Color('#4c60b4')],
    hemiG: [new T.Color('#40264f'), new T.Color('#2a2456'), new T.Color('#101632')],
    cloud: [new T.Color('#ffe4cf'), new T.Color('#a89adc'), new T.Color('#4a4f96')]
  };

  function updateWorld(dt){
    // moving platforms
    for(let i = 0; i < platforms.length; i++){
      const p = platforms[i]; if(!p.move) continue;
      const m = p.move; const off = Math.sin(worldT * Math.PI * 2 / m.period + m.phase) * m.amp;
      const nx = m.axis === 'x' ? p.baseX + off : p.baseX;
      const nz = m.axis === 'z' ? p.baseZ + off : p.baseZ;
      const ddx = nx - p.x, ddz = nz - p.z;
      p.x = nx; p.z = nz;
      p.mesh.position.set(nx, p.y - p.h / 2, nz);
      p.collider.x = nx; p.collider.z = nz; p.collider.dx = ddx; p.collider.dz = ddz;
      if(!state.dead && player.groundObj === p.collider){ player.x += ddx; player.z += ddz; }
    }
    // sweeper beams
    for(let i = 0; i < beams.length; i++){
      const b = beams[i]; const th = worldT * b.speed + b.phase;
      b.group.rotation.y = th;
      b.collider.yaw = th; b.collider.cos = Math.cos(th); b.collider.sin = Math.sin(th);
    }
    // crumble + spring pads
    for(let i = 0; i < platforms.length; i++){
      const p = platforms[i];
      if(p.crumble) updateCrumble(p, dt);
      if(p.spring && p.padPulse > 0){
        p.padPulse = Math.max(0, p.padPulse - dt * 3.2);
        const sq = Math.sin(p.padPulse * Math.PI);
        p.padMesh.position.y = p.y + 0.11 - 0.06 * sq; p.padMesh.scale.y = 1 - 0.5 * sq; p.padMesh.scale.x = p.padMesh.scale.z = 1 + 0.1 * sq;
      }
    }
    // checkpoints
    for(let i = 0; i < cps.length; i++){
      const p = cps[i], o = p.cpObj; if(!o) continue;
      if(o.crystal.visible){ o.crystal.rotation.y += dt * 1.4; o.crystal.position.y = p.y + 2.3 + Math.sin(worldT * 1.8 + p.pi * 0.7) * 0.12; }
      if(o.active){
        o.ringMat.emissiveIntensity = 1.15 + Math.sin(worldT * 3.2) * 0.18;
        o.beamMat.opacity += (0.3 + Math.sin(worldT * 2.4) * 0.05 - o.beamMat.opacity) * Math.min(1, dt * 5);
      } else {
        o.beamMat.opacity += (0 - o.beamMat.opacity) * Math.min(1, dt * 5);
      }
      if(o.pulse > 0){ o.pulse = Math.max(0, o.pulse - dt * 2.4); o.ring.scale.setScalar(1 + Math.sin(o.pulse * Math.PI) * 0.16); }
    }
    // lava
    if(lavaTex && lavaMat){
      lavaTex.offset.x = Math.sin(worldT * 0.12) * 0.05; lavaTex.offset.y = (worldT * 0.025) % 1;
      lavaMat.emissiveIntensity = 0.78 + Math.sin(worldT * 2.6) * 0.14;
    }
    if(lavaLight) lavaLight.intensity = 1.1 + Math.sin(worldT * 2.6) * 0.3;
    // embers near lava
    emberT += dt;
    if(state.name !== 'title' && Math.abs(player.z - 86.4) < 34){
      if(emberT > 0.09){
        emberT = 0;
        spawnP({ x: -2.6 + (Math.random() - 0.5) * 4.6, y: 6.85, z: 86.4 + (Math.random() - 0.5) * 10, vx: (Math.random() - 0.5) * 0.6, vy: 1.2 + Math.random() * 2.2, vz: (Math.random() - 0.5) * 0.6, grav: -0.3, drag: 0.2, life: 1.6 + Math.random(), size: 0.14 + Math.random() * 0.16, cr: 1, cg: 0.45, cb: 0.12, fin: 0.9 });
      }
    } else { emberT = 0; }
    // crown + crystals
    if(crown){
      crown.rotation.y += dt * (state.name === 'victory' ? 1.8 : 0.75);
      const rise = state.name === 'victory' ? Math.min(1.5, state.victoryT * 1.4) : 0;
      crown.position.y = crown.summitY + 2.15 + Math.sin(worldT * 1.6) * 0.12 + rise;
      if(crownHalo){ crownHalo.rotation.z += dt * 0.8; const hs = 1 + Math.sin(worldT * 2.2) * 0.08; crownHalo.scale.set(hs, hs, 1); }
    }
    for(let i = 0; i < decorCrystals.length; i++){ const c = decorCrystals[i]; c.rotation.y += dt * 0.55; c.position.y = c.userData.baseY + Math.sin(worldT * 1.3 + c.userData.ph) * 0.25; }
    // sun light follows player (shadow window ahead of player)
    const fx = state.name === 'title' ? 0 : player.x, fz = state.name === 'title' ? 8 : player.z, fy = state.name === 'title' ? 0 : player.y;
    sunLight.target.position.set(fx + 2, fy, fz + 9);
    sunLight.position.set(fx + 2 - 17, fy + 28, fz + 9 + 24);
    sunLight.target.updateMatrixWorld();
    // aurora
    for(let i = 0; i < auroraMats.length; i++){ auroraMats[i].uniforms.uTime.value = worldT; }
    if(camShake > 0) camShake = Math.max(0, camShake - dt * 2.8);
  }

  function updateSky(dt){
    const target = state.name === 'title' ? 0 : clamp((player.y - 1.5) / 20, 0, 1);
    skyT += (target - skyT) * (1 - Math.exp(-dt * 1.2));
    const t = clamp(skyT, 0, 1);
    lerp3(skyU.uHor.value, SKYC.hor[0], SKYC.hor[1], SKYC.hor[2], t);
    lerp3(skyU.uMid.value, SKYC.mid[0], SKYC.mid[1], SKYC.mid[2], t);
    lerp3(skyU.uTop.value, SKYC.top[0], SKYC.top[1], SKYC.top[2], t);
    skyU.uTime.value = worldT; skyU.uT.value = t;
    lerp3(fog.color, SKYC.fog[0], SKYC.fog[1], SKYC.fog[2], t);
    fog.density = 0.0044 + t * 0.0022;
    lerp3(sunLight.color, SKYC.sun[0], SKYC.sun[1], SKYC.sun[2], t);
    sunLight.intensity = 1.75 - t * 0.55;
    lerp3(hemi.color, SKYC.hemiS[0], SKYC.hemiS[1], SKYC.hemiS[2], t);
    lerp3(hemi.groundColor, SKYC.hemiG[0], SKYC.hemiG[1], SKYC.hemiG[2], t);
    hemi.intensity = 0.62 - t * 0.05;
    starMat.opacity = smoothstep(0.28, 0.72, t);
    const aop = smoothstep(0.5, 0.86, t);
    for(let i = 0; i < auroraMats.length; i++) auroraMats[i].uniforms.uOp.value = aop;
    lerp3(cloudMat.color, SKYC.cloud[0], SKYC.cloud[1], SKYC.cloud[2], t);
    cloudMat.emissive.copy(cloudMat.color).multiplyScalar(0.12);
  }

  function updateBlob(){
    let top = -Infinity;
    for(let ci = 0; ci < colliders.length; ci++){
      const c = colliders[ci]; if(!c.active) continue;
      if(c.top > player.y + 0.2) continue;
      if(c.top <= top) continue;
      if(circleOverlaps(c, player.x, player.z, PHYS.RADIUS + 0.08)) top = c.top;
    }
    if(top === -Infinity || player.y - top > 14 || state.dead){ blobShadow.material.opacity = 0; return; }
    const d = Math.max(0, player.y - top);
    blobShadow.position.set(player.x, top + 0.045, player.z);
    const sc = 0.9 + d * 0.055;
    blobShadow.scale.set(sc, sc, sc);
    blobShadow.material.opacity = clamp(0.62 - d * 0.05, 0.12, 0.62);
  }

  function updateAvatar(dt){
    if(state.name === 'title'){
      av.t += dt;
      av.body.scale.set(1, 1 + Math.sin(av.t * 1.8) * 0.012, 1);
      const sw = Math.sin(av.t * 1.6) * 0.06;
      av.armL.rotation.x = sw; av.armR.rotation.x = -sw; av.armL.rotation.z = 0.07; av.armR.rotation.z = -0.07;
      av.legL.rotation.x = 0; av.legR.rotation.x = 0;
      avatar.position.set(player.x, player.y, player.z);
      avatar.visible = true;
      return;
    }
    const speed = Math.hypot(player.vx, player.vz);
    const k = 1 - Math.exp(-dt * 16);
    av.t += dt;
    if(player.onGround && !state.dead){
      if(speed > 0.4) player.walkPhase += dt * (4.2 + speed * 1.15);
      const amp = Math.min(1, speed / PHYS.MOVE_SPEED) * 0.85;
      const s = Math.sin(player.walkPhase) * amp;
      av.legL.rotation.x += (s - av.legL.rotation.x) * k;
      av.legR.rotation.x += (-s - av.legR.rotation.x) * k;
      av.armL.rotation.x += (-s * 0.9 - av.armL.rotation.x) * k;
      av.armR.rotation.x += (s * 0.9 - av.armR.rotation.x) * k;
      av.armL.rotation.z += (0.07 - av.armL.rotation.z) * k;
      av.armR.rotation.z += (-0.07 - av.armR.rotation.z) * k;
      av.bob = Math.abs(Math.sin(player.walkPhase)) * 0.05 * amp;
      if(speed < 0.4){
        av.bob = 0;
        av.armL.rotation.x += (Math.sin(av.t * 1.7) * 0.04 - av.armL.rotation.x) * k;
        av.armR.rotation.x += (-Math.sin(av.t * 1.7) * 0.04 - av.armR.rotation.x) * k;
      }
    } else {
      const rising = player.vy > 1.5;
      av.legL.rotation.x += ((rising ? -0.55 : 0.35) - av.legL.rotation.x) * k;
      av.legR.rotation.x += ((rising ? 0.5 : -0.45) - av.legR.rotation.x) * k;
      av.armL.rotation.x += ((rising ? -2.5 : -1.6) - av.armL.rotation.x) * k;
      av.armR.rotation.x += ((rising ? -2.3 : -1.5) - av.armR.rotation.x) * k;
      av.armL.rotation.z += (0.35 - av.armL.rotation.z) * k;
      av.armR.rotation.z += (-0.35 - av.armR.rotation.z) * k;
      av.bob = 0;
    }
    if(player.squash > 0) player.squash = Math.max(0, player.squash - dt * 5.5);
    else if(player.squash < 0) player.squash = Math.min(0, player.squash + dt * 4.5);
    const sq = player.squash;
    av.body.scale.set(1 + sq * 0.09, 1 - sq * 0.18, 1 + sq * 0.09);
    if(speed > 0.6){ const target = Math.atan2(player.vx, player.vz); player.facing = lerpAngle(player.facing, target, 1 - Math.exp(-dt * 14)); }
    avatar.rotation.y = player.facing;
    avatar.position.set(player.x, player.y + av.bob, player.z);
    avatar.visible = !state.dead;
    if(av.scarfTail){ av.scarfTail.rotation.x = 0.15 + Math.sin(worldT * (4 + speed * 0.8)) * 0.12 + (player.onGround ? 0 : 0.32); }
  }

  // ===================================================================
  // 20. HUD
  // ===================================================================
  const hudCache = { stageNum: '', stageName: '', timer: '', dots: -1 };
  function updateHud(force){
    const z = ZONES[run.zone] || ZONES[0];
    const sn = (run.zone + 1) + '/5';
    if(force || hudCache.stageNum !== sn){ stageNumEl.textContent = sn; hudCache.stageNum = sn; }
    if(force || hudCache.stageName !== z.name){ stageNameEl.textContent = z.short || z.name; hudCache.stageName = z.name; }
    const tt = fmtTime(Math.round(run.time * 1000));
    if(force || hudCache.timer !== tt){ timerEl.textContent = tt; hudCache.timer = tt; }
  }

  // ===================================================================
  // 21. MAIN LOOP
  // ===================================================================
  let victorySfxDone = false;
  function step(dt){
    worldT += dt;
    updateWorld(dt);
    updateParticles(dt);

    if(state.name === 'playing'){
      if(state.dead){
        state.deathT += dt;
        if(!state.teleported && state.deathT >= 0.11){
          state.teleported = true;
          const p = cps[run.cpIdx] || cps[0];
          respawnAt(p, true);
          run.zone = p.zone;
          fadeEl.style.transitionDuration = '0.18s'; fadeEl.style.opacity = '0';
          player.squash = 0.9;
          updateHud(true);
        }
        if(state.deathT >= 0.3){ state.dead = false; state.teleported = false; }
      } else {
        run.time += dt;
        updatePlayer(dt);
        if(state.name === 'playing' && !state.dead && crown){
          const dx = player.x - crown.position.x, dz = player.z - crown.position.z;
          if(dx * dx + dz * dz < 1.6 * 1.6 && Math.abs(player.y - crown.summitY) < 0.7) triggerVictory();
        }
      }
    } else if(state.name === 'victory'){
      state.victoryT += dt;
      for(let i = 0; i < state.fireworks.length; i++){
        const fw = state.fireworks[i];
        if(!fw.done && state.victoryT >= fw.t){ fw.done = true; fireworkBurst(fw.x, fw.y, fw.z, fw.col); }
      }
      state.confettiT += dt;
      if(state.confettiT > 0.22 && state.victoryT < 4.2){ state.confettiT = 0; spawnConfetti(crown.position.x, player.y + 7, crown.position.z - 2, 16); }
      if(!state.modalShown && state.victoryT >= 0.65){ state.modalShown = true; showVictoryModal(); }
      victorySfxDone = true;
    }

    updateAvatar(dt);
    updateBlob();
    updateSky(dt);
    updateCamera(dt);
    updateHud(false);
    skyGroup.position.copy(camera.position);
  }

  let lastNow = 0;
  function frame(now){
    requestAnimationFrame(frame);
    if(!lastNow) lastNow = now;
    let dt = (now - lastNow) / 1000; lastNow = now;
    if(dt > 0.05) dt = 0.05; if(dt < 0) dt = 0;
    step(dt);
    renderer.render(scene, camera);
  }

  // ===================================================================
  // 22. RESIZE / BUTTONS / INIT
  // ===================================================================
  function onResize(){
    const o = applyOrientation();
    if(renderer){
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(o.w, o.h, false);
      camera.aspect = o.w / o.h;
      camera.updateProjectionMatrix();
    }
    try { joyReset(); } catch(e){}
    cam.snap = true;
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', function(){ setTimeout(onResize, 80); setTimeout(onResize, 320); });

  // 버튼 탭 핸들러는 2.6에서 렌더러 생성 전에 이미 붙였다(bindTap).

  // ===================================================================
  // 23. DEBUG / TEST API
  // ===================================================================
  window.__skyObby = {
    PHYS: PHYS,
    jumpReach: function(dh, spring){ return spring ? jumpReachSpring(dh) : jumpReachNormal(dh); },
    pathInfo: function(){
      return path.map(function(p){ return { pi: p.pi, x: p.baseX, y: p.y, z: p.baseZ, w: p.w, d: p.d, h: p.h, yaw: p.yaw, zone: p.zone, cp: !!p.cp, spring: !!p.spring, crumble: !!p.crumble, summit: !!p.summit, bridge: !!p.bridge, move: p.move ? { axis: p.move.axis, amp: p.move.amp, period: p.move.period } : null, beam: p.beam ? { len: p.beam.len, speed: p.beam.speed } : null }; });
    },
    cpsInfo: function(){ return cps.map(function(p){ return { pi: p.pi, zone: p.zone, x: p.x, y: p.y, z: p.z, summit: !!p.summit }; }); },
    info: function(){
      return { state: state.name, dead: state.dead, time: run.time, deaths: run.deaths, cpIdx: run.cpIdx, zone: run.zone, x: player.x, y: player.y, z: player.z, vx: player.vx, vy: player.vy, vz: player.vz, onGround: player.onGround, groundPi: player.groundObj && player.groundObj.plat ? player.groundObj.plat.pi : null, saved: { bestMs: saved.bestMs, lastStage: saved.lastStage, deathsBest: saved.deathsBest, muted: saved.muted }, muted: Sound.isMuted(), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, dpr: renderer.getPixelRatio(), three: T.REVISION, jx: input.jx, jy: input.jy, orient: { land: ORIENT.land, rot: ORIENT.rot, w: ORIENT.w, h: ORIENT.h, vw: ORIENT.vw, vh: ORIENT.vh }, booted: booted };
    },
    orient: ORIENT, applyOrientation: applyOrientation, stagePoint: stagePoint, onResize: onResize, toast: showErrToast, showFatal: showFatal,
    teleport: function(x, y, z){ player.x = x; player.y = y; player.z = z; player.vx = 0; player.vy = 0; player.vz = 0; player.onGround = false; player.groundObj = null; player.lastGroundTop = y; cam.snap = true; },
    teleportPlatform: function(pi, dx, dz){ const p = path[pi]; player.x = p.x + (dx || 0); player.y = p.y; player.z = p.z + (dz || 0); player.vx = 0; player.vy = 0; player.vz = 0; player.onGround = true; player.groundObj = p.collider; player.lastGroundTop = p.y; player.facing = 0; cam.snap = true; if(run.zone !== p.zone && state.name === 'playing'){ run.zone = p.zone; updateHud(true); } },
    setCam: function(yaw, pitch, dist){ if(yaw !== undefined) cam.yaw = yaw; if(pitch !== undefined) cam.pitch = pitch; if(dist !== undefined) cam.dist = dist; cam.snap = true; },
    forceInput: function(x, y){ input.hasTest = true; input.testX = x; input.testY = y; },
    clearInput: function(){ input.hasTest = false; input.testX = 0; input.testY = 0; },
    jump: function(){ jumpQueued = true; },
    start: function(){ startRun(); },
    toTitle: function(){ toTitle(); },
    kill: function(r){ killPlayer(r || 'reset'); },
    advance: function(sec, fps){ const h = 1 / (fps || 60); const n = Math.max(1, Math.round(sec / h)); for(let i = 0; i < n; i++) step(h); },
    setBeams: function(on){ for(let i = 0; i < beams.length; i++) beams[i].collider.active = !!on; },
    cam: cam,
    state: state, player: player, run: run, cps: cps, path: path, scene: scene, camera: camera, crown: crown
  };

  // ===================================================================
  // 24. BOOT
  // ===================================================================
  try {
    loadSaved();
    refreshTitleBadge();
    onResize();
    respawnAt(cps[0], true);
    document.body.dataset.state = 'title';
    updateCpDots();
    booted = true;
    requestAnimationFrame(frame);
  } catch(err){
    booted = false;
    showFatal('게임을 준비하지 못했어요: ' + String((err && err.message) || err).slice(0, 90));
  }
})();
