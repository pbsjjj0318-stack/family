'use strict';
/* =====================================================================
   둘이서 협동 오비 — 2.5D 협동 퍼즐 플랫포머
   100% HTML5 Canvas 2D — 외부 라이브러리 없음 · 외부 요청 없음
   나(커스텀 아바타) + 짝꿍(버디) — ⇄ 교대로 둘을 바꿔 조종 · 따라오기 토글
   ===================================================================== */
(function(){
  // ===================================================================
  // 1. CONFIG
  // ===================================================================
  const CFG = {
    HW: 0.36, H: 1.52,               // 캐릭터 충돌 반폭 / 키 (m)
    GRAV: 30.0, MAX_FALL: 26.0,
    MOVE: 6.2, ACC_G: 70, ACC_A: 46, FRIC_G: 60, FRIC_A: 14,
    JUMP_V: 12.0, COYOTE: 0.09, JUMP_BUF: 0.14,
    FOLLOW_NEAR: 0.78, FOLLOW_SPEED: 0.94, AI_JUMP_CD: 0.42,
    FAIL_Y: -7.5, CLEAR_DELAY: 1.45,
    BRIDGE_TH: 0.40, GATE_OPEN_SPEED: 5.2, PLATE_H: 0.14
  };
  const KEYS = {
    best: 'pb_teamwork_best', stage: 'pb_teamwork_stage', muted: 'pb_teamwork_muted',
    orient: 'pb_orient', avatar: 'pb_avatar'
  };
  const store = {
    get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } },
    set(k, v){ try { localStorage.setItem(k, String(v)); } catch(e){} }
  };

  // ===================================================================
  // 2. UTIL
  // ===================================================================
  function clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t){ return a + (b - a) * t; }
  function smooth(t){ t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function fmtTime(ms){
    const t = Math.max(0, ms);
    const m = Math.floor(t / 60000), s = Math.floor((t % 60000) / 1000), d = Math.floor((t % 1000) / 100);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + d;
  }
  function hash(n){ const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
  function rng(seed){
    let a = seed >>> 0;
    return function(){
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hexRgb(h){
    if(typeof h !== 'string') return [128, 128, 128];
    h = h.replace('#', '');
    if(h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16);
    if(isNaN(n)) return [128, 128, 128];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function css(rgb, a){
    const r = Math.round(rgb[0]), g = Math.round(rgb[1]), b = Math.round(rgb[2]);
    return a === undefined ? 'rgb(' + r + ',' + g + ',' + b + ')' : 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }
  const _shadeCache = new Map();
  function shade(hex, amt){
    const key = hex + '|' + amt;
    let v = _shadeCache.get(key);
    if(v) return v;
    const c = hexRgb(hex);
    const t = amt < 0 ? 0 : 255, k = Math.abs(amt);
    v = 'rgb(' + Math.round(c[0] + (t - c[0]) * k) + ',' + Math.round(c[1] + (t - c[1]) * k) + ',' + Math.round(c[2] + (t - c[2]) * k) + ')';
    _shadeCache.set(key, v);
    return v;
  }
  function rgba(hex, a){ const c = hexRgb(hex); return css(c, a); }
  function overlap(ax0, ay0, ax1, ay1, bx0, by0, bx1, by1){
    return ax0 < bx1 && ax1 > bx0 && ay0 < by1 && ay1 > by0;
  }

  const $ = (id) => document.getElementById(id);
  const canvas = $('c');
  const ctx = canvas.getContext('2d');
  const fadeEl = $('fade');
  const hudEl = $('hud');
  const menuBtn = $('menuBtn');
  const titleEl = $('titleScreen');
  const pauseEl = $('pauseModal');
  const victoryEl = $('victoryModal');
  const clearPopEl = $('clearPop'), clearSubEl = $('clearSub'), clearNameEl = $('clearName'), clearTimeEl = $('clearTime');
  const toastEl = $('toast');
  const stageNumEl = $('stageNum'), zoneTagEl = $('zoneTag'), stageNameEl = $('stageName');
  const timeNumEl = $('timeNum'), bestNumEl = $('bestNum'), fallsNumEl = $('fallsNum');
  const progFillEl = $('progFill'), progDotsEl = $('progDots');
  const bestBadgeEl = $('bestBadge');
  const btnSound = $('btnSound');
  const btnStart = $('btnStart'), btnContinue = $('btnContinue');
  const btnResume = $('btnResume'), btnRestart = $('btnRestart'), btnExit = $('btnExit');
  const btnVictoryRetry = $('btnVictoryRetry'), btnVictoryTitle = $('btnVictoryTitle');
  const orientBtn = $('orientBtn');
  const pauseInfoEl = $('pauseInfo'), pauseStageEl = $('pauseStage'), pauseTimeEl = $('pauseTime'), pauseFallsEl = $('pauseFalls');
  const vTimeEl = $('vTime'), vStagesEl = $('vStages'), vFallsEl = $('vFalls'), vBestEl = $('vBest'), vNewEl = $('vNew');
  const joyZone = $('joyZone'), joyEl = $('joy'), knobEl = $('joyKnob');
  const jumpEl = $('jump'), swapEl = $('swap'), followEl = $('follow'), followStateEl = $('followState');

  // ===================================================================
  // 3. ORIENTATION — 자동 가로 무대 (세로 창이면 #app을 90° 회전)
  // ===================================================================
  let orientPref = null;
  try {
    if(window.__pbGameOrient === 'land' || window.__pbGameOrient === 'port') orientPref = window.__pbGameOrient;
    else { const o = localStorage.getItem(KEYS.orient); if(o === 'land' || o === 'port') orientPref = o; }
  } catch(e){}
  const ORIENT = { vw: 0, vh: 0, w: 0, h: 0, rot: 0, land: true };
  function applyOrientation(){
    const vw = Math.max(1, window.innerWidth), vh = Math.max(1, window.innerHeight);
    const vpLand = vw >= vh;
    const land = orientPref !== 'port';
    let rot = 0;
    if(land && !vpLand) rot = 90;
    else if(!land && vpLand) rot = -90;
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
  /* 클라이언트 좌표 → 무대(스테이지) 좌표 */
  function stagePoint(cx, cy){
    if(ORIENT.rot === 90) return { x: cy, y: ORIENT.vw - cx };
    if(ORIENT.rot === -90) return { x: ORIENT.vh - cy, y: cx };
    return { x: cx, y: cy };
  }
  const VIEW = { w: 0, h: 0, dpr: 1, S: 30, viewW: 25.6, viewH: 11.8 };
  function computeView(){
    const w = ORIENT.w, h = ORIENT.h;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let S;
    if(ORIENT.land){
      // 가로: 25.6m 폭이 화면에 들어오게 (높이는 11.8m 이상)
      S = Math.min(h / 11.8, w / 25.6);
    } else {
      // 세로: 13.5m 폭이 화면에 들어오게
      S = Math.min(h / 11.8, w / 13.5);
    }
    VIEW.w = w; VIEW.h = h; VIEW.dpr = dpr; VIEW.S = S; VIEW.viewW = w / S; VIEW.viewH = h / S;
  }

  // ===================================================================
  // 4. ERROR REPORTING / TAP BIND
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
      if(titleEl) titleEl.classList.add('hide');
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
  /* click + pointerup + touchend 를 250ms 중복 방지로 묶은 탭 핸들러 */
  function bindTap(el, fn){
    if(!el) return;
    let last = 0;
    function go(ev){
      const now = (window.performance && performance.now) ? performance.now() : Date.now();
      if(now - last < 250) return;
      last = now;
      try { fn(ev); } catch(err){ showErrToast('오류가 났어요: ' + String((err && err.message) || err).slice(0, 120)); }
    }
    el.addEventListener('click', go);
    el.addEventListener('pointerup', function(e){ if(e.pointerType === 'mouse' && e.button !== 0) return; go(e); });
    el.addEventListener('touchend', go, { passive: true });
  }
  let toastTimer = 0;
  function showToast(msg, warn, ms){
    try{
      if(!toastEl) return;
      toastEl.textContent = msg;
      toastEl.classList.toggle('warn', !!warn);
      toastEl.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function(){ toastEl.classList.remove('show'); }, ms || 1600);
    }catch(e){}
  }

  // ===================================================================
  // 5. SOUND — Web Audio (외부 파일 없음)
  // ===================================================================
  const Sound = (function(){
    let actx = null, master = null, muted = false, calls = 0;
    let audioState = 'unknown';
    function probeAudio(){
      try {
        if(navigator.mediaDevices && navigator.mediaDevices.enumerateDevices){
          navigator.mediaDevices.enumerateDevices().then(function(list){
            const n = (list || []).length;
            audioState = (n === 0 && navigator.webdriver) ? 'none' : 'ok';
          }).catch(function(){ audioState = 'ok'; });
          return;
        }
      } catch(e){}
      audioState = 'ok';
    }
    probeAudio();
    function ensure(){
      if(audioState === 'none') return null;
      if(audioState === 'unknown'){ probeAudio(); return null; }
      if(actx) return actx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if(!AC) return null;
      try { actx = new AC(); master = actx.createGain(); master.gain.value = 0.5; master.connect(actx.destination); } catch(e){ actx = null; }
      return actx;
    }
    function tone(o){
      calls++;
      if(muted) return; const c = ensure(); if(!c) return; if(c.state === 'suspended') c.resume();
      try{
        const t0 = c.currentTime + (o.delay || 0), dur = o.dur || 0.15;
        const os = c.createOscillator(), gn = c.createGain();
        os.type = o.type || 'sine'; os.frequency.setValueAtTime(o.freq || 440, t0);
        if(o.to) os.frequency.exponentialRampToValueAtTime(Math.max(o.to, 1), t0 + dur);
        gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(o.vol || 0.3, t0 + 0.006); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        os.connect(gn); gn.connect(master); os.start(t0); os.stop(t0 + dur + 0.05);
      }catch(e){}
    }
    function noise(o){
      calls++;
      if(muted) return; const c = ensure(); if(!c) return; if(c.state === 'suspended') c.resume();
      try{
        const t0 = c.currentTime + (o.delay || 0), dur = o.dur || 0.2;
        const len = Math.max(1, Math.floor(c.sampleRate * dur)); const buf = c.createBuffer(1, len, c.sampleRate); const d = buf.getChannelData(0);
        for(let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        const src = c.createBufferSource(); src.buffer = buf;
        const f = c.createBiquadFilter(); f.type = o.type || 'lowpass'; f.Q.value = o.q || 0.8;
        f.frequency.setValueAtTime(o.f0 || 800, t0); f.frequency.exponentialRampToValueAtTime(o.f1 || 200, t0 + dur);
        const gn = c.createGain(); gn.gain.setValueAtTime(o.vol || 0.3, t0); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(f); f.connect(gn); gn.connect(master); src.start(t0); src.stop(t0 + dur + 0.02);
      }catch(e){}
    }
    return {
      init(){ ensure(); if(actx && actx.state === 'suspended') { try{ actx.resume(); }catch(e){} } },
      isMuted(){ return muted; }, setMuted(m){ muted = !!m; },
      calls(){ return calls; },
      audioReady(){ return !!actx; },
      jump(){ tone({ freq: 430, to: 760, dur: 0.13, type: 'triangle', vol: 0.22 }); },
      land(){ noise({ dur: 0.06, vol: 0.08, type: 'lowpass', f0: 700, f1: 180 }); },
      swap(){ tone({ freq: 620, to: 920, dur: 0.08, type: 'sine', vol: 0.18 }); tone({ freq: 920, to: 620, dur: 0.08, type: 'sine', vol: 0.14, delay: 0.07 }); },
      follow(on){ tone({ freq: on ? 500 : 380, to: on ? 700 : 260, dur: 0.1, type: 'sine', vol: 0.14 }); },
      plate(){ tone({ freq: 520, to: 780, dur: 0.11, type: 'square', vol: 0.09 }); },
      latch(){ tone({ freq: 660, dur: 0.1, type: 'triangle', vol: 0.2 }); tone({ freq: 990, dur: 0.16, type: 'triangle', vol: 0.2, delay: 0.09 }); },
      bridge(){ tone({ freq: 300, to: 620, dur: 0.22, type: 'sawtooth', vol: 0.07 }); noise({ dur: 0.2, vol: 0.05, type: 'highpass', f0: 1800, f1: 3200 }); },
      gate(){ tone({ freq: 700, to: 360, dur: 0.2, type: 'sawtooth', vol: 0.07 }); },
      fail(){ tone({ freq: 380, to: 140, dur: 0.32, type: 'sawtooth', vol: 0.16 }); },
      clear(){ [523, 659, 784, 1046].forEach(function(f, i){ tone({ freq: f, dur: 0.22, type: 'triangle', vol: 0.2, delay: i * 0.085 }); }); noise({ dur: 0.35, vol: 0.05, type: 'highpass', f0: 4000, f1: 7000, delay: 0.22 }); },
      victory(){ [523, 659, 784, 1046, 1318, 1568].forEach(function(f, i){ tone({ freq: f, dur: 0.34, type: 'triangle', vol: 0.2, delay: i * 0.1 }); }); tone({ freq: 1046, dur: 0.9, type: 'sine', vol: 0.12, delay: 0.66 }); noise({ dur: 0.5, vol: 0.05, type: 'highpass', f0: 5000, f1: 7000, delay: 0.6 }); },
      ui(){ tone({ freq: 660, to: 880, dur: 0.07, type: 'sine', vol: 0.1 }); }
    };
  })();

  // ===================================================================
  // 6. AVATAR — pb_avatar 읽기 + 블록 캐릭터 (피클 블록스 아바타 규격)
  // ===================================================================
  const AV_DEF = {
    skin: '#f0c6a2', hair: 'short', hairColor: '#4a2f20', face: 'smile', acc: 'none', acc2: 'none',
    top: 'check', topColor: '#2f6f9e', bottom: 'jeans', bottomColor: '#33476b', shoes: 'sneakers', shoeColor: '#f1f3f6'
  };
  const AV_COLOR_KEYS = ['skin', 'hairColor', 'topColor', 'bottomColor', 'shoeColor'];
  const AV_STYLE_KEYS = ['hair', 'face', 'acc', 'acc2', 'top', 'bottom', 'shoes'];
  function isHex(v){ return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v); }
  function avNormalize(raw){
    const out = {}; for(const k in AV_DEF) out[k] = AV_DEF[k];
    if(!raw || typeof raw !== 'object') return out;
    for(let i = 0; i < AV_COLOR_KEYS.length; i++){ const k = AV_COLOR_KEYS[i]; if(isHex(raw[k])) out[k] = raw[k].toLowerCase(); }
    for(let i = 0; i < AV_STYLE_KEYS.length; i++){ const k = AV_STYLE_KEYS[i]; if(typeof raw[k] === 'string' && raw[k]) out[k] = raw[k]; }
    if(out.acc2 === out.acc) out.acc2 = 'none';
    return out;
  }
  function loadAvatar(){
    try { const s = store.get(KEYS.avatar); if(s) return avNormalize(JSON.parse(s)); } catch(e){}
    return avNormalize(null);
  }
  let avatar = loadAvatar();
  /* 짝꿍 — 청록 버디 룩 (짝꿍 별 안테나 + 가슴 별 배지) */
  const BUDDY_AV = avNormalize({
    skin: '#ffe0c4', hair: 'bob', hairColor: '#27bfb6', face: 'cute', acc: 'headphones', acc2: 'none',
    top: 'hoodie', topColor: '#2fc7bd', bottom: 'shorts', bottomColor: '#2b3f6e', shoes: 'sneakers', shoeColor: '#fff3c9'
  });

  window.addEventListener('message', function(ev){
    const d = ev && ev.data;
    if(!d || typeof d !== 'object') return;
    if(d.type === 'pb_avatar' && d.avatar){ avatar = avNormalize(d.avatar); }
    else if(d.type === 'pb_orient' && (d.mode === 'land' || d.mode === 'port')){ orientPref = d.mode; onResize(); }
  });

  /* ---------- 아바타 그리기: 원점 = 발 중앙, S = 1모델단위 px ---------- */
  function drawAvatarBody(ctx2, S, dir, pose, av){
    const dpx = 0.15 * S, dpy = -0.24 * S;
    const skin = av.skin, skinD = shade(skin, -0.17), skinL = shade(skin, 0.1);
    const hairC = av.hairColor, hairD = shade(hairC, -0.3), hairL = shade(hairC, 0.24);
    const topC = av.topColor, topD = shade(topC, -0.27), topL = shade(topC, 0.25);
    const botC = av.bottomColor, botD = shade(botC, -0.25), botL = shade(botC, 0.2);
    const shoeC = av.shoeColor;
    const eyeC = '#1a1418', mouthC = shade(skin, -0.5);
    const lineW = Math.max(1, 0.024 * S);
    const outline = 'rgba(8,10,24,0.45)';

    function lx2s(lx){ return (dir > 0 ? lx : -lx) * S; }
    function fr(lx0, ly0, lx1, ly1, col){
      const xa = lx2s(lx0), xb = lx2s(lx1);
      const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb);
      ctx2.fillStyle = col; ctx2.fillRect(x0, -ly1 * S, x1 - x0, (ly1 - ly0) * S);
    }
    function box(lx0, ly0, lx1, ly1, col, opt){
      const xa = lx2s(lx0), xb = lx2s(lx1);
      const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb);
      const yT = -ly1 * S, yB = -ly0 * S;
      const dd = (opt && opt.d !== undefined) ? opt.d : 1;
      const ox = dpx * dd, oy = dpy * dd;
      if(dd > 0.02){
        ctx2.fillStyle = shade(col, 0.22);
        ctx2.beginPath(); ctx2.moveTo(x0, yT); ctx2.lineTo(x1, yT); ctx2.lineTo(x1 + ox, yT + oy); ctx2.lineTo(x0 + ox, yT + oy); ctx2.closePath(); ctx2.fill();
        ctx2.fillStyle = shade(col, -0.32);
        ctx2.beginPath(); ctx2.moveTo(x1, yT); ctx2.lineTo(x1 + ox, yT + oy); ctx2.lineTo(x1 + ox, yB + oy); ctx2.lineTo(x1, yB); ctx2.closePath(); ctx2.fill();
      }
      ctx2.fillStyle = col; ctx2.fillRect(x0, yT, x1 - x0, yB - yT);
      ctx2.fillStyle = 'rgba(0,0,0,0.13)'; ctx2.fillRect(x0, yB - (yB - yT) * 0.18, x1 - x0, (yB - yT) * 0.18);
      ctx2.strokeStyle = outline; ctx2.lineWidth = lineW;
      ctx2.strokeRect(x0 + lineW * 0.5, yT + lineW * 0.5, x1 - x0 - lineW, yB - yT - lineW);
    }
    function tri(lx0, ly0, lx1, ly1, lx2, ly2, col){
      ctx2.fillStyle = col; ctx2.beginPath();
      ctx2.moveTo(lx2s(lx0), -ly0 * S); ctx2.lineTo(lx2s(lx1), -ly1 * S); ctx2.lineTo(lx2s(lx2), -ly2 * S); ctx2.closePath(); ctx2.fill();
    }
    function slash(lx0, ly0, lx1, ly1, w, col){
      ctx2.strokeStyle = col; ctx2.lineWidth = w * S; ctx2.lineCap = 'round';
      ctx2.beginPath(); ctx2.moveTo(lx2s(lx0), -ly0 * S); ctx2.lineTo(lx2s(lx1), -ly1 * S); ctx2.stroke();
      ctx2.lineCap = 'butt';
    }
    function dot(lx, ly, r, col){
      ctx2.fillStyle = col; ctx2.beginPath(); ctx2.arc(lx2s(lx), -ly * S, r * S, 0, 6.2832); ctx2.fill();
    }
    function limb(pvLx, pvLy, len, wid, ang, col, endCol, endFrac, det, isShoe){
      const sxp = lx2s(pvLx), syp = -pvLy * S;
      ctx2.save();
      ctx2.translate(sxp, syp);
      ctx2.rotate(-dir * ang);
      const w = wid * S, l = len * S;
      ctx2.fillStyle = col; ctx2.fillRect(-w / 2, 0, w, l);
      ctx2.fillStyle = 'rgba(0,0,0,0.2)'; ctx2.fillRect(dir > 0 ? w / 2 - w * 0.3 : -w / 2, 0, w * 0.3, l);
      ctx2.fillStyle = 'rgba(255,255,255,0.10)'; ctx2.fillRect(dir > 0 ? -w / 2 : w / 2 - w * 0.18, 0, w * 0.18, l);
      if(det === 'stripe'){ ctx2.fillStyle = '#f1e9d8'; ctx2.fillRect(dir > 0 ? -w / 2 : w / 2 - w * 0.3, l * 0.06, w * 0.3, l * endFrac); }
      else if(det === 'cargo'){ ctx2.fillStyle = shade(col, -0.22); ctx2.fillRect(w * 0.02, l * 0.3, w * 0.44, l * 0.24); ctx2.fillStyle = 'rgba(255,255,255,0.14)'; ctx2.fillRect(w * 0.02, l * 0.3, w * 0.44, l * 0.05); }
      else if(det === 'seam'){ ctx2.fillStyle = 'rgba(255,255,255,0.16)'; ctx2.fillRect(-w * 0.06, l * 0.05, w * 0.12, l * 0.9); }
      else if(det === 'crease'){ ctx2.fillStyle = 'rgba(255,255,255,0.2)'; ctx2.fillRect(-w * 0.05, l * 0.05, w * 0.1, l * 0.9); }
      if(endCol){
        const el = endFrac * S;
        ctx2.fillStyle = endCol; ctx2.fillRect(-w / 2 - 0.012 * S, l - el, w + 0.024 * S, el);
        if(isShoe){
          if(shoeStyle === 'sneakers'){
            ctx2.fillStyle = '#f2f3f5'; ctx2.fillRect(-w / 2 - 0.012 * S, l - el * 0.3, w + 0.024 * S, el * 0.3);
            ctx2.fillStyle = shade(shoeC, 0.5); ctx2.fillRect(-w / 2 + w * 0.12, l - el * 0.84, w * 0.4, el * 0.12);
          } else if(shoeStyle === 'ribbon_shoes'){
            ctx2.fillStyle = '#ffffff'; ctx2.fillRect(-w / 2 - 0.012 * S, l - el * 0.3, w + 0.024 * S, el * 0.3);
            ctx2.fillStyle = '#ff6b96'; ctx2.fillRect(-w * 0.38, l - el * 0.98, w * 0.76, el * 0.26);
            ctx2.fillStyle = '#ffb3cb'; ctx2.fillRect(-w * 0.09, l - el * 1.04, w * 0.18, el * 0.34);
          } else if(shoeStyle === 'combat_boots'){
            ctx2.fillStyle = shade(shoeC, 0.42); ctx2.fillRect(-w / 2 + w * 0.1, l - el * 0.95, w * 0.8, el * 0.07); ctx2.fillRect(-w / 2 + w * 0.1, l - el * 0.75, w * 0.8, el * 0.07); ctx2.fillRect(-w / 2 + w * 0.1, l - el * 0.55, w * 0.8, el * 0.07);
            ctx2.fillStyle = shade(col, -0.12); ctx2.fillRect(-w / 2 - 0.012 * S, l - el * 0.2, w + 0.024 * S, el * 0.2);
          } else if(shoeStyle === 'hightop'){
            ctx2.fillStyle = shade(shoeC, 0.55); ctx2.fillRect(-w / 2 - 0.012 * S, l - el * 0.52, w + 0.024 * S, el * 0.14);
            ctx2.fillStyle = '#ffffff'; ctx2.fillRect(-w / 2 - 0.012 * S, l - el * 0.26, w + 0.024 * S, el * 0.26);
            ctx2.fillStyle = shade(shoeC, -0.4); ctx2.fillRect(dir > 0 ? -w / 2 : w / 2 - w * 0.22, l - el, w * 0.22, el * 0.62);
          }
        }
      }
      ctx2.strokeStyle = outline; ctx2.lineWidth = lineW; ctx2.strokeRect(-w / 2 + lineW * 0.5, lineW * 0.5, w - lineW, l - lineW);
      ctx2.restore();
    }

    // ---- 자세 ----
    let legF = 0, legB = 0, armF = 0.07, armB = -0.07, bob = 0;
    const pm = pose.mode;
    if(pm === 'run'){
      const s = Math.sin(pose.run);
      legF = s * 0.72; legB = -s * 0.72; armF = -s * 0.66; armB = s * 0.66; bob = Math.abs(Math.cos(pose.run)) * 0.05;
    } else if(pm === 'air'){
      if(pose.vy > 1.2){ legF = 0.66; legB = -0.5; armF = -2.2; armB = -1.65; }
      else { legF = 0.34; legB = -0.44; armF = -2.5; armB = -2.05; }
    } else {
      const s = Math.sin((pose.t || 0) * 1.7) * 0.035;
      legF = s; legB = -s; armF = 0.07 + s * 1.3; armB = -0.07 - s * 1.3; bob = Math.sin((pose.t || 0) * 1.7) * 0.012 + 0.012;
    }

    ctx2.save();
    ctx2.translate(0, -bob * S);

    const hs = av.hair === 'long' ? 'wavy' : av.hair;
    const shoeStyle = av.shoes === 'running' ? 'hightop' : (av.shoes === 'boots' ? 'combat_boots' : (av.shoes === 'sandals' ? 'sneakers' : av.shoes));
    const shoeEnd = shoeStyle === 'combat_boots' ? 0.46 : (shoeStyle === 'hightop' ? 0.36 : 0.26);
    const topStyle = av.top, botStyle = av.bottom;

    function accBack(ac){
      if(ac === 'wings'){
        tri(-0.40, 1.3, -1.08, 1.72, -0.9, 1.16, '#eef3ff');
        tri(-0.40, 1.18, -0.94, 1.2, -0.62, 0.82, '#dbe6ff');
        tri(-0.4, 1.32, -0.62, 1.8, -0.74, 1.32, '#ffffff');
        slash(-0.44, 1.3, -1.02, 1.62, 0.02, '#b9c9ea');
        slash(-0.42, 1.12, -0.86, 1.1, 0.02, '#b9c9ea');
      } else if(ac === 'dragon_wings'){
        tri(-0.38, 1.32, -1.16, 1.86, -0.86, 1.2, '#5a2a8e');
        tri(-0.38, 1.2, -1.0, 1.36, -0.62, 0.84, '#47207a');
        tri(-0.4, 1.34, -0.66, 1.9, -0.78, 1.34, '#7a45c4');
        slash(-0.42, 1.28, -1.08, 1.74, 0.025, '#c79bff');
        slash(-0.42, 1.14, -0.9, 1.2, 0.022, '#ff9d5c');
      } else if(ac === 'backpack'){
        box(-0.66, 0.9, -0.42, 1.4, '#7a5a38', { d: 0.8 });
        box(-0.68, 1.3, -0.4, 1.46, '#8d6b45', { d: 0.8 });
      }
    }
    accBack(av.acc); if(av.acc2 && av.acc2 !== av.acc) accBack(av.acc2);

    // ---- 뒤 머리 ----
    if(hs === 'wavy'){ box(-0.38, 1.0, 0.38, 2.05, hairD, { d: 0.45 }); }
    else if(hs === 'twintail'){ box(-0.64, 1.32, -0.3, 1.84, hairC, { d: 0.6 }); box(-0.8, 1.1, -0.54, 1.44, hairD, { d: 0.6 }); }
    else if(hs === 'ponytail'){ box(-0.62, 1.5, -0.3, 1.9, hairC, { d: 0.6 }); box(-0.76, 1.34, -0.52, 1.6, hairD, { d: 0.6 }); }
    else if(hs !== 'beanie'){ box(-0.33, 1.62, 0.33, 2.04, hairD, { d: 0.42 }); }
    if(av.acc === 'scarf' || av.acc2 === 'scarf'){ box(-0.74, 0.92, -0.4, 1.08, '#c93838', { d: 0.6 }); }

    // ---- 다리 ----
    const legDet = botStyle === 'jeans' ? 'seam' : (botStyle === 'cargo' ? 'cargo' : (botStyle === 'slacks' ? 'crease' : (botStyle === 'training' ? 'stripe' : '')));
    function drawLeg(side, ang){
      const hx = 0.165 * side;
      if(botStyle === 'skirt'){
        limb(hx, 0.78, 0.66, 0.25, ang, skin, shoeC, shoeEnd, '', true);
      } else if(botStyle === 'shorts'){
        limb(hx, 0.74, 0.72, 0.275, ang, skin, shoeC, shoeEnd, '', true);
        limb(hx, 0.76, 0.4, 0.3, ang, botC, botL, 0.1, '', false);
      } else {
        limb(hx, 0.74, 0.72, 0.28, ang, botC, shoeC, shoeEnd, legDet, true);
      }
    }
    drawLeg(-1, legB);
    drawLeg(1, legF);

    // ---- 치마 / 튜닉 자락 ----
    if(botStyle === 'skirt'){
      box(-0.47, 0.62, 0.47, 1.0, botC, { d: 0.7 });
      fr(-0.47, 0.62, -0.39, 0.98, botD); fr(-0.16, 0.62, -0.08, 0.98, botD); fr(0.14, 0.62, 0.22, 0.98, botD);
      fr(-0.47, 0.94, 0.47, 1.0, botD);
    }
    if(topStyle === 'tunic'){ box(-0.48, 0.56, 0.48, 0.92, topC, { d: 0.7 }); fr(-0.48, 0.86, 0.48, 0.94, topD); }

    // ---- 몸통 ----
    box(-0.42, 0.76, 0.42, 1.42, topC);
    if(topStyle === 'check'){
      fr(-0.3, 0.78, -0.2, 1.41, topL); fr(0.08, 0.78, 0.18, 1.41, topL);
      fr(-0.42, 0.86, 0.42, 0.94, topL); fr(-0.42, 1.16, 0.42, 1.24, topL);
      fr(-0.2, 1.35, 0.2, 1.44, topD);
    } else if(topStyle === 'hoodie'){
      fr(-0.42, 0.76, 0.42, 0.83, topD);
      fr(-0.25, 0.84, 0.25, 1.02, topD);
      fr(-0.11, 1.1, -0.075, 1.36, '#f1ead9'); fr(0.045, 1.1, 0.08, 1.36, '#f1ead9');
      box(-0.37, 1.3, 0.37, 1.56, topD, { d: 0.9 });
    } else if(topStyle === 'rider'){
      fr(-0.025, 0.78, 0.025, 1.41, '#e8e0d0');
      fr(-0.31, 1.22, -0.05, 1.42, topD); fr(0.05, 1.22, 0.31, 1.42, topD);
      fr(-0.42, 0.76, 0.42, 0.83, topD);
      fr(-0.36, 0.98, -0.22, 1.06, topL); fr(0.22, 0.98, 0.36, 1.06, topL);
      dot(0.12, 1.26, 0.03, '#e0b860');
    } else if(topStyle === 'sailor'){
      fr(-0.34, 1.26, 0.34, 1.44, '#f4f6fb');
      fr(-0.3, 1.24, 0.3, 1.3, '#2a4b96');
      tri(-0.34, 1.28, -0.06, 1.42, -0.1, 1.2, '#f4f6fb');
      tri(0.34, 1.28, 0.06, 1.42, 0.1, 1.2, '#f4f6fb');
      fr(-0.1, 1.12, 0.1, 1.2, '#e2485c'); dot(0, 1.16, 0.04, '#e2485c');
      fr(-0.42, 0.76, 0.42, 0.84, topD);
    } else if(topStyle === 'armor'){
      fr(-0.34, 0.9, 0.34, 1.36, topL);
      fr(-0.42, 0.76, 0.42, 0.86, topD);
      fr(-0.34, 1.2, 0.34, 1.27, topD);
      fr(-0.055, 1.06, 0.055, 1.2, '#ffd98a');
      slash(-0.2, 0.96, 0.2, 1.16, 0.025, topD); slash(0.2, 0.96, -0.2, 1.16, 0.025, topD);
    } else if(topStyle === 'cardigan'){
      fr(-0.13, 0.76, 0.13, 1.42, '#f4efe4');
      fr(-0.13, 0.76, -0.07, 1.42, topD); fr(0.07, 0.76, 0.13, 1.42, topD);
      dot(0, 0.95, 0.025, '#3a3f55'); dot(0, 1.08, 0.025, '#3a3f55'); dot(0, 1.21, 0.025, '#3a3f55');
      fr(-0.42, 1.37, 0.42, 1.43, topD);
    } else if(topStyle === 'tunic'){
      fr(-0.42, 0.88, 0.42, 1.0, topD); fr(-0.06, 0.89, 0.06, 0.99, '#e9c566');
      fr(-0.36, 1.0, -0.28, 1.42, topL); fr(0.28, 1.0, 0.36, 1.42, topL);
    } else if(topStyle === 'tee'){
      fr(-0.13, 1.31, 0.13, 1.42, skin);
    }
    if(av.acc === 'backpack' || av.acc2 === 'backpack'){ fr(-0.3, 0.95, -0.24, 1.38, '#5b4228'); fr(0.18, 0.95, 0.24, 1.38, '#5b4228'); }

    // ---- 팔 ----
    function drawArm(side, ang){
      const px0 = 0.54 * side;
      const sleeveLen = (topStyle === 'tee' || topStyle === 'cardigan') ? 0.24 : (topStyle === 'armor' ? 0.32 : 0.46);
      limb(px0, 1.36, 0.64, 0.2, ang, skin, null, 0, '', false);
      limb(px0, 1.36, sleeveLen, 0.25, ang, topC, topD, 0.085, '', false);
      if(topStyle === 'armor'){
        ctx2.save(); ctx2.translate(lx2s(px0), -1.36 * S); ctx2.rotate(-dir * ang);
        ctx2.fillStyle = topL; ctx2.fillRect(-0.16 * S, -0.05 * S, 0.32 * S, 0.19 * S);
        ctx2.fillStyle = topD; ctx2.fillRect(-0.16 * S, 0.12 * S, 0.32 * S, 0.05 * S);
        ctx2.strokeStyle = outline; ctx2.lineWidth = lineW; ctx2.strokeRect(-0.16 * S + lineW * 0.5, -0.05 * S + lineW * 0.5, 0.32 * S - lineW, 0.19 * S - lineW);
        ctx2.restore();
      } else if(topStyle === 'sailor'){
        ctx2.save(); ctx2.translate(lx2s(px0), -1.36 * S); ctx2.rotate(-dir * ang);
        ctx2.fillStyle = '#f4f6fb'; ctx2.fillRect(-0.125 * S, 0.32 * S, 0.25 * S, 0.05 * S);
        ctx2.fillStyle = '#2a4b96'; ctx2.fillRect(-0.125 * S, 0.36 * S, 0.25 * S, 0.03 * S);
        ctx2.restore();
      }
    }
    drawArm(-1, armB);
    drawArm(1, armF);

    // ---- 목 / 머리 ----
    box(-0.11, 1.4, 0.11, 1.5, skinD, { d: 0.3 });
    box(-0.29, 1.47, 0.29, 2.04, skin);
    fr(-0.33, 1.71, -0.29, 1.85, skinD); fr(0.29, 1.71, 0.33, 1.85, skinD);
    fr(-0.2, 1.94, 0.2, 1.99, skinL);

    // ---- 얼굴 ----
    const fz = av.face;
    if(fz === 'wink'){
      fr(-0.16, 1.775, -0.06, 1.8, eyeC);
      fr(0.07, 1.745, 0.16, 1.85, eyeC); fr(0.075, 1.815, 0.105, 1.845, '#ffffff');
      fr(-0.06, 1.605, 0.067, 1.63, mouthC); fr(-0.08, 1.628, -0.055, 1.65, mouthC); fr(0.062, 1.628, 0.087, 1.65, mouthC);
    } else if(fz === 'confident'){
      fr(-0.155, 1.745, -0.065, 1.85, eyeC); fr(-0.14, 1.815, -0.11, 1.845, '#ffffff');
      fr(0.065, 1.745, 0.155, 1.85, eyeC); fr(0.08, 1.815, 0.11, 1.845, '#ffffff');
      slash(-0.19, 1.885, -0.05, 1.935, 0.032, hairD); slash(0.19, 1.885, 0.05, 1.935, 0.032, hairD);
      slash(-0.06, 1.64, 0.07, 1.6, 0.03, mouthC);
    } else if(fz === 'cool'){
      fr(-0.16, 1.775, -0.06, 1.82, eyeC); fr(0.06, 1.775, 0.16, 1.82, eyeC);
      fr(-0.17, 1.86, -0.05, 1.885, hairD); fr(0.05, 1.86, 0.17, 1.885, hairD);
      fr(-0.05, 1.6, 0.065, 1.625, mouthC);
    } else if(fz === 'sparkle' || fz === 'cute'){
      fr(-0.175, 1.73, -0.055, 1.865, eyeC); fr(0.055, 1.73, 0.175, 1.865, eyeC);
      dot(-0.135, 1.835, 0.026, '#ffffff'); dot(0.095, 1.835, 0.026, '#ffffff');
      dot(-0.105, 1.79, 0.016, '#bfe9ff'); dot(0.125, 1.79, 0.016, '#bfe9ff');
      dot(-0.23, 1.665, 0.05, 'rgba(244,128,150,0.5)'); dot(0.23, 1.665, 0.05, 'rgba(244,128,150,0.5)');
      fr(-0.05, 1.6, 0.05, 1.625, mouthC); fr(-0.07, 1.625, -0.045, 1.645, mouthC); fr(0.045, 1.625, 0.07, 1.645, mouthC);
      if(fz === 'sparkle'){ dot(-0.215, 1.93, 0.02, '#fff7c2'); dot(0.235, 1.9, 0.016, '#fff7c2'); }
    } else if(fz === 'heart'){
      fr(-0.17, 1.76, -0.105, 1.86, '#e2487a'); fr(-0.105, 1.79, -0.05, 1.86, '#e2487a'); fr(-0.15, 1.73, -0.07, 1.79, '#e2487a');
      fr(0.05, 1.79, 0.115, 1.86, '#e2487a'); fr(0.115, 1.76, 0.18, 1.86, '#e2487a'); fr(0.07, 1.73, 0.15, 1.79, '#e2487a');
      dot(-0.13, 1.83, 0.018, '#ffd0e0'); dot(0.1, 1.83, 0.018, '#ffd0e0');
      dot(-0.235, 1.65, 0.055, 'rgba(244,110,150,0.55)'); dot(0.235, 1.65, 0.055, 'rgba(244,110,150,0.55)');
      fr(-0.05, 1.6, 0.05, 1.625, mouthC); fr(-0.07, 1.625, -0.045, 1.645, mouthC); fr(0.045, 1.625, 0.07, 1.645, mouthC);
    } else if(fz === 'surprised'){
      fr(-0.175, 1.74, -0.055, 1.87, eyeC); fr(0.055, 1.74, 0.175, 1.87, eyeC);
      dot(-0.13, 1.83, 0.024, '#ffffff'); dot(0.1, 1.83, 0.024, '#ffffff');
      fr(-0.185, 1.905, -0.045, 1.93, hairD); fr(0.045, 1.905, 0.185, 1.93, hairD);
      dot(0, 1.61, 0.045, '#552d2d');
    } else {
      fr(-0.16, 1.745, -0.06, 1.85, eyeC); fr(-0.145, 1.815, -0.115, 1.845, '#ffffff');
      fr(0.06, 1.745, 0.16, 1.85, eyeC); fr(0.075, 1.815, 0.105, 1.845, '#ffffff');
      fr(-0.06, 1.6, 0.067, 1.625, mouthC); fr(-0.08, 1.625, -0.055, 1.65, mouthC); fr(0.062, 1.625, 0.087, 1.65, mouthC);
    }

    // ---- 앞머리 / 헤어 ----
    if(hs === 'spiky'){
      box(-0.32, 1.9, 0.32, 2.08, hairC);
      tri(-0.3, 2.06, -0.18, 2.3, -0.06, 2.06, hairC);
      tri(-0.14, 2.06, 0.0, 2.36, 0.12, 2.06, hairL);
      tri(0.04, 2.06, 0.2, 2.28, 0.32, 2.06, hairC);
      fr(-0.29, 1.84, -0.08, 1.93, hairC); fr(-0.29, 1.68, -0.23, 1.86, hairC);
      fr(0.08, 1.88, 0.29, 1.93, hairC);
    } else if(hs === 'wavy'){
      box(-0.32, 1.9, 0.32, 2.09, hairC);
      fr(-0.29, 1.84, 0.04, 1.92, hairC);
      fr(-0.38, 1.05, -0.29, 1.98, hairC); fr(0.29, 1.05, 0.38, 1.98, hairC);
      fr(-0.38, 1.05, 0.38, 1.2, hairD);
      fr(-0.36, 1.45, -0.29, 1.5, hairL); fr(0.29, 1.6, 0.36, 1.65, hairL);
      dot(0.2, 1.94, 0.03, '#ffe9a8');
    } else if(hs === 'twintail'){
      box(-0.32, 1.9, 0.32, 2.09, hairC);
      fr(-0.29, 1.8, 0.0, 1.93, hairC); fr(0.05, 1.86, 0.29, 1.93, hairC);
      fr(0.29, 1.32, 0.48, 1.9, hairC); fr(0.34, 1.05, 0.52, 1.4, hairD);
      dot(-0.3, 1.82, 0.045, '#ffe17a'); dot(0.33, 1.84, 0.04, '#ffe17a');
    } else if(hs === 'bob'){
      box(-0.34, 1.9, 0.34, 2.1, hairC);
      fr(-0.36, 1.5, 0.36, 1.93, hairC);
      fr(-0.36, 1.5, -0.24, 1.8, hairD); fr(0.02, 1.72, 0.14, 1.8, hairD);
      fr(-0.36, 1.5, 0.36, 1.56, hairD);
      fr(0.26, 1.58, 0.36, 1.62, hairL);
    } else if(hs === 'ponytail'){
      box(-0.32, 1.9, 0.32, 2.09, hairC);
      fr(-0.29, 1.86, -0.02, 1.93, hairC); fr(0.05, 1.9, 0.29, 1.93, hairC);
      dot(-0.3, 1.86, 0.035, '#e0b860');
    } else if(hs === 'parted'){
      box(-0.32, 1.9, 0.32, 2.09, hairC);
      fr(-0.3, 1.82, -0.03, 1.93, hairC); fr(0.06, 1.82, 0.3, 1.93, hairL);
      fr(-0.29, 1.66, -0.23, 1.86, hairC);
    } else if(hs === 'beanie'){
      box(-0.33, 1.88, 0.33, 2.17, hairC);
      fr(-0.33, 1.86, 0.33, 1.99, hairL);
      box(-0.08, 2.15, 0.08, 2.3, hairL, { d: 0.5 });
      fr(-0.29, 1.72, -0.24, 1.87, hairD);
    } else {
      box(-0.32, 1.9, 0.32, 2.09, hairC);
      fr(-0.29, 1.84, 0.1, 1.93, hairC);
      fr(-0.29, 1.68, -0.23, 1.86, hairC);
    }

    // ---- 머리 위 / 앞 악세사리 (acc + acc2) ----
    function accFront(ac){
      if(ac === 'crown'){
        box(-0.26, 2.02, 0.26, 2.13, '#ffcf4a', { d: 0.6 });
        tri(-0.26, 2.12, -0.17, 2.32, -0.08, 2.12, '#ffd95e');
        tri(-0.09, 2.12, 0.0, 2.38, 0.09, 2.12, '#ffe680');
        tri(0.08, 2.12, 0.17, 2.32, 0.26, 2.12, '#ffd95e');
        dot(0, 2.07, 0.035, '#e2483e'); dot(-0.17, 2.07, 0.024, '#4aa3ff'); dot(0.17, 2.07, 0.024, '#4aa3ff');
      } else if(ac === 'wizard'){
        box(-0.46, 1.99, 0.46, 2.07, '#4a3192', { d: 0.6 });
        box(-0.26, 2.07, 0.26, 2.25, '#5b3fa8');
        box(-0.18, 2.25, 0.18, 2.42, '#5b3fa8');
        box(-0.09, 2.42, 0.09, 2.58, '#6a4ec0');
        fr(-0.26, 2.07, 0.26, 2.12, '#ffd166');
        dot(0.0, 2.3, 0.035, '#ffe27a');
      } else if(ac === 'cap'){
        box(-0.31, 2.0, 0.31, 2.15, '#c9403a', { d: 0.8 });
        box(0.18, 1.985, 0.54, 2.045, '#a8322d', { d: 0.5 });
        dot(0, 2.125, 0.028, '#f4ecd8');
      } else if(ac === 'cat'){
        tri(-0.3, 2.02, -0.17, 2.3, -0.04, 2.04, hairC);
        tri(0.3, 2.02, 0.17, 2.3, 0.04, 2.04, hairC);
        tri(-0.25, 2.05, -0.17, 2.2, -0.09, 2.06, '#f0a8b0');
        tri(0.25, 2.05, 0.17, 2.2, 0.09, 2.06, '#f0a8b0');
      } else if(ac === 'sunglasses'){
        fr(-0.29, 1.72, 0.29, 1.86, '#141418');
        fr(-0.26, 1.8, -0.1, 1.84, 'rgba(255,255,255,0.3)');
        fr(-0.05, 1.78, 0.05, 1.8, '#141418');
      } else if(ac === 'heart_glasses'){
        fr(-0.28, 1.73, -0.05, 1.86, 'rgba(255,130,180,0.4)');
        fr(0.05, 1.73, 0.28, 1.86, 'rgba(255,130,180,0.4)');
        fr(-0.3, 1.84, -0.03, 1.88, '#ff6fa8'); fr(-0.3, 1.84, -0.25, 1.72, '#ff6fa8'); fr(-0.08, 1.84, -0.03, 1.72, '#ff6fa8'); fr(-0.25, 1.7, -0.08, 1.74, '#ff6fa8');
        fr(0.03, 1.84, 0.3, 1.88, '#ff6fa8'); fr(0.03, 1.84, 0.08, 1.72, '#ff6fa8'); fr(0.25, 1.84, 0.3, 1.72, '#ff6fa8'); fr(0.08, 1.7, 0.25, 1.74, '#ff6fa8');
        fr(-0.03, 1.8, 0.03, 1.82, '#ff6fa8');
      } else if(ac === 'headphones'){
        box(-0.36, 1.9, 0.36, 2.02, '#3a3f55', { d: 0.7 });
        fr(-0.45, 1.6, -0.3, 1.98, '#2c3148'); fr(0.3, 1.6, 0.45, 1.98, '#2c3148');
        dot(-0.375, 1.74, 0.075, '#58d6ff'); dot(0.375, 1.74, 0.075, '#9a80ff');
      } else if(ac === 'ribbon'){
        box(-0.08, 2.0, 0.08, 2.1, '#ff5c8a', { d: 0.6 });
        tri(-0.06, 2.06, -0.46, 2.36, -0.4, 1.98, '#ff6b96');
        tri(0.06, 2.06, 0.46, 2.36, 0.4, 1.98, '#ff6b96');
        tri(-0.07, 2.04, -0.32, 2.1, -0.28, 1.94, '#e2477a');
        tri(0.07, 2.04, 0.32, 2.1, 0.28, 1.94, '#e2477a');
        dot(0, 2.05, 0.05, '#ffd0e0');
      } else if(ac === 'scarf'){
        box(-0.35, 1.36, 0.35, 1.5, '#dc4040', { d: 0.8 });
        fr(-0.35, 1.36, 0.35, 1.4, '#b02e2e');
        fr(0.12, 1.08, 0.24, 1.38, '#c93838');
      }
    }
    accFront(av.acc); if(av.acc2 && av.acc2 !== av.acc) accFront(av.acc2);

    ctx2.restore();
  }

  // ===================================================================
  // 7. WORLD — 3구역 · 16개 수제 협동 스테이지
  //    하늘 정원(1~5) · 장난감 공장(6~10) · 별빛 성(11~16)
  // ===================================================================
  const ZONES = [
    { id: 0, tag: '1구역', name: '하늘 정원', theme: 'sky', sky: ['#4fb6ff', '#c9f0ff'], skyLo: '#bfe9ff', cloud: 'rgba(255,255,255,0.92)', far: '#8fd0ff', far2: '#b8e4ff' },
    { id: 1, tag: '2구역', name: '장난감 공장', theme: 'factory', sky: ['#2c3c5c', '#7d6a58'], skyLo: '#8f7a64', cloud: 'rgba(255,220,150,0.22)', far: '#3b4d6a', far2: '#54668a' },
    { id: 2, tag: '3구역', name: '별빛 성', theme: 'castle', sky: ['#1b1446', '#5a3c92'], skyLo: '#6a4aa6', cloud: 'rgba(200,180,255,0.35)', far: '#2a1f5c', far2: '#3d2d7a' }
  ];
  const PCOL = { pink: '#ff5fa8', cyan: '#35e0ff', lime: '#9df25a', gold: '#ffcc4d', violet: '#b07cff', orange: '#ff9a3d' };
  const THEME = {
    sky:     { top: '#9be883', topEdge: '#d8ffcf', front: '#c29067', frontLo: '#9a6f4d', side: '#775339', trim: '#63c95b', rivet: 'rgba(90,60,30,0.35)', platTop: '#b8f0a1', platFront: '#c29067' },
    factory: { top: '#9fb6c8', topEdge: '#e6f4ff', front: '#4d6076', frontLo: '#354556', side: '#2a3746', trim: '#ffb347', rivet: 'rgba(255,255,255,0.22)', platTop: '#c8d8e6', platFront: '#5d7188' },
    castle:  { top: '#a892e8', topEdge: '#e7dcff', front: '#4d3f84', frontLo: '#362b63', side: '#281f4e', trim: '#ffd76a', rivet: 'rgba(255,255,255,0.16)', platTop: '#c6b2ff', platFront: '#544596' }
  };

  const STAGE_DEFS = [
    // ---------------- 1구역 · 하늘 정원 ----------------
    {
      id: '1-1', name: '첫 만남', w: 26,
      hint: '무게 버튼을 밟으면 같은 색 다리가 펼쳐져!',
      start: [[0.9, 0], [1.8, 0]],
      solids: [[0, 5.4, 0, 3], [11.0, 26, 0, 3], [16.0, 18.4, 1.2, 1.2]],
      plates: [{ id: 'p1', x: 3.4, w: 1.7, color: 'pink' }, { id: 'p2', x: 12.0, w: 1.7, color: 'pink', latch: true }],
      bridges: [{ id: 'b1', x: 5.4, w: 5.6, y: 0, color: 'pink', plates: ['p1', 'p2'] }],
      finish: { x: 22.8, w: 3.2, y: 0 }
    },
    {
      id: '1-2', name: '색깔 문', w: 26,
      hint: '같은 색 버튼을 밟으면 같은 색 문이 열려!',
      start: [[0.9, 0], [1.8, 0]],
      solids: [[0, 26, 0, 3], [13.6, 15.8, 1.0, 1.0]],
      gates: [{ id: 'g1', x: 7.0, w: 0.55, y0: 0, y1: 4.4, color: 'pink', plates: ['p1', 'p2'] }],
      plates: [{ id: 'p1', x: 3.4, w: 1.7, color: 'pink' }, { id: 'p2', x: 9.6, w: 1.7, color: 'pink', latch: true }],
      finish: { x: 22.8, w: 3.2, y: 0 }
    },
    {
      id: '1-3', name: '머리 위로!', w: 26,
      hint: '짝꿍 머리 위에 올라 점프하면 높은 곳에 닿아!',
      start: [[0.9, 0], [1.8, 0]],
      solids: [[0, 11.0, 0, 3], [17.0, 26, 0, 3], [8.6, 15.0, 3.4, 0.5]],
      plates: [{ id: 'p1', x: 10.6, w: 1.8, y: 3.4, color: 'lime', latch: true }],
      bridges: [
        { id: 's1', x: 5.8, w: 1.8, y: 1.7, color: 'lime', plates: ['p1'], th: 0.35 },
        { id: 's2', x: 7.6, w: 1.0, y: 3.4, color: 'lime', plates: ['p1'], th: 0.35 }
      ],
      finish: { x: 22.8, w: 3.2, y: 0 }
    },
    {
      id: '1-4', name: '시소 발판', w: 26,
      hint: '한 명이 낮은 쪽에 서면 반대쪽이 올라가!',
      start: [[1.2, 0], [2.1, 0]],
      solids: [[0, 26, 0, 3], [11.6, 16.0, 3.95, 0.5], [21.2, 26, 3.95, 0.5]],
      seesaws: [{ id: 'sw1', cx: 6.6, cy: 1.5, hw: 2.8, drop: 0.9 }],
      plates: [{ id: 'p1', x: 12.9, w: 1.7, y: 3.95, color: 'lime', latch: true }],
      bridges: [
        { id: 's1', x: 9.6, w: 2.0, y: 1.95, color: 'lime', plates: ['p1'], th: 0.35 },
        { id: 'b1', x: 16.0, w: 5.2, y: 3.95, color: 'lime', plates: ['p1'], th: 0.35 }
      ],
      finish: { x: 23.6, w: 3.0, y: 3.95 }
    },
    {
      id: '1-5', name: '둘이 함께', w: 26,
      hint: '버튼을 누른 채 문과 다리를 함께 건너요!',
      start: [[0.6, 0], [1.3, 0]],
      solids: [[0, 12.0, 0, 3], [17.6, 26, 0, 3]],
      gates: [{ id: 'g1', x: 6.4, w: 0.55, y0: 0, y1: 4.4, color: 'cyan', plates: ['p1', 'p2'] }],
      bridges: [{ id: 'b1', x: 12.0, w: 5.6, y: 0, color: 'cyan', plates: ['p1', 'p2'] }],
      plates: [{ id: 'p1', x: 2.6, w: 1.6, color: 'cyan' }, { id: 'p2', x: 18.8, w: 1.6, color: 'cyan', latch: true }],
      finish: { x: 22.8, w: 3.2, y: 0 }
    },
    // ---------------- 2구역 · 장난감 공장 ----------------
    {
      id: '2-1', name: '크레인 건너기', w: 28,
      hint: '움직이는 크레인에 올라타고, 두 버튼을 동시에!',
      start: [[0.9, 0], [1.8, 0]],
      solids: [[0, 8.5, 0, 3], [20.0, 28, 0, 3]],
      movers: [{ id: 'm1', x0: 9.9, x1: 19.3, w: 2.6, y: 0, period: 7.0, phase: 0 }],
      gates: [{ id: 'g1', x: 24.6, w: 0.55, y0: 0, y1: 4.6, color: 'dual', plates: ['p1', 'p2'], latchOnAll: true }],
      plates: [{ id: 'p1', x: 21.3, w: 1.5, color: 'pink' }, { id: 'p2', x: 23.1, w: 1.5, color: 'gold' }],
      finish: { x: 26.6, w: 2.6, y: 0 }
    },
    {
      id: '2-2', name: '두 번의 무게 다리', w: 28,
      hint: '버튼을 밟은 채 짝꿍을 건너보내고, 건너편 버튼으로 잠가!',
      start: [[0.6, 0], [1.3, 0]],
      solids: [[0, 5.4, 0, 3], [11.0, 15.0, 0, 3], [20.6, 28, 0, 3]],
      bridges: [
        { id: 'b1', x: 5.4, w: 5.6, y: 0, color: 'pink', plates: ['p1', 'p2'] },
        { id: 'b2', x: 15.0, w: 5.6, y: 0, color: 'gold', plates: ['p3', 'p4'] }
      ],
      plates: [
        { id: 'p1', x: 2.6, w: 1.6, color: 'pink' }, { id: 'p2', x: 11.85, w: 1.5, color: 'pink', latch: true },
        { id: 'p3', x: 13.75, w: 1.5, color: 'gold' }, { id: 'p4', x: 21.6, w: 1.6, color: 'gold', latch: true }
      ],
      finish: { x: 25.5, w: 3.0, y: 0 }
    },
    {
      id: '2-3', name: '머리 위 고가 다리', w: 26,
      hint: '짝꿍 머리를 밟고 고가 다리로! 위의 버튼이 아래 다리를 열어.',
      start: [[0.9, 0], [1.8, 0]],
      solids: [[0, 10.0, 0, 3], [15.6, 26, 0, 3], [8.2, 15.8, 3.6, 0.5]],
      plates: [{ id: 'p1', x: 10.8, w: 1.7, y: 3.6, color: 'gold', latch: true }],
      bridges: [{ id: 'b1', x: 10.0, w: 5.6, y: 0, color: 'gold', plates: ['p1'] }],
      finish: { x: 22.8, w: 3.2, y: 0 }
    },
    {
      id: '2-4', name: '톱니 시소', w: 26,
      hint: '시소로 높은 발판에 오르고, 위의 버튼으로 문을 열어!',
      start: [[0.7, 0], [1.4, 0]],
      solids: [[0, 26, 0, 3], [10.6, 15.4, 4.05, 0.5]],
      seesaws: [{ id: 'sw1', cx: 5.6, cy: 1.5, hw: 2.8, drop: 0.9 }],
      gates: [{ id: 'g1', x: 17.0, w: 0.55, y0: 0, y1: 4.6, color: 'pink', plates: ['p1'] }],
      plates: [{ id: 'p1', x: 12.1, w: 1.7, y: 4.05, color: 'pink', latch: true }],
      bridges: [{ id: 's1', x: 8.8, w: 1.8, y: 2.0, color: 'pink', plates: ['p1'], th: 0.35 }],
      finish: { x: 21.6, w: 3.2, y: 0 }
    },
    {
      id: '2-5', name: '공장 대탈출', w: 28,
      hint: '크레인을 타고 건너가 두 버튼을 동시에 눌러!',
      start: [[0.9, 0], [1.8, 0]],
      solids: [[0, 9.0, 0, 3], [17.5, 28, 0, 3]],
      movers: [{ id: 'm1', x0: 10.5, x1: 16.4, w: 2.6, y: 0, period: 6.5, phase: 0 }],
      gates: [{ id: 'g1', x: 22.7, w: 0.55, y0: 0, y1: 4.6, color: 'dual', plates: ['p1', 'p2'], latchOnAll: true }],
      plates: [{ id: 'p1', x: 19.0, w: 1.5, color: 'pink' }, { id: 'p2', x: 20.9, w: 1.5, color: 'gold' }],
      finish: { x: 25.9, w: 2.8, y: 0 }
    },
    // ---------------- 3구역 · 별빛 성 ----------------
    {
      id: '3-1', name: '양쪽 스위치 문', w: 26,
      hint: '한 명이 버튼을 밟으면 문이 열려! 건너가서 반대쪽 버튼을 밟아 주면 돼.',
      start: [[0.9, 0], [1.8, 0]],
      solids: [[0, 26, 0, 3], [11.4, 13.4, 1.2, 1.2]],
      gates: [
        { id: 'g1', x: 7.0, w: 0.55, y0: 0, y1: 4.4, color: 'pink', plates: ['p1', 'p2'] },
        { id: 'g2', x: 17.4, w: 0.55, y0: 0, y1: 4.4, color: 'cyan', plates: ['p3', 'p4'] }
      ],
      plates: [
        { id: 'p1', x: 4.6, w: 1.5, color: 'pink' }, { id: 'p2', x: 8.6, w: 1.5, color: 'pink' },
        { id: 'p3', x: 14.9, w: 1.5, color: 'cyan' }, { id: 'p4', x: 19.2, w: 1.5, color: 'cyan' }
      ],
      finish: { x: 22.8, w: 3.2, y: 0 }
    },
    {
      id: '3-2', name: '밤하늘 엘리베이터', w: 26,
      hint: '리프트 위에 올라서면 위로 올라가! 위의 버튼을 누르면 리프트가 저절로 오가.',
      start: [[0.9, 0], [1.8, 0]],
      solids: [[0, 10.0, 0, 3], [16.4, 26, 0, 3], [12.5, 16.4, 4.0, 0.5]],
      lifts: [{ id: 'l1', x: 10.05, w: 2.4, yBottom: 0, yTop: 4.0, mode: 'self', autoPlate: 'p2', speed: 3.4, dwell: 1.0, period: 5.2 }],
      plates: [{ id: 'pLift', onLift: 'l1', w: 2.0, color: 'violet' }, { id: 'p2', x: 13.6, w: 1.7, y: 4.0, color: 'violet', latch: true }],
      finish: { x: 22.6, w: 3.2, y: 0 }
    },
    {
      id: '3-3', name: '머리 위 별탑', w: 27,
      hint: '높은 발판의 버튼과 바닥의 버튼을 동시에!',
      start: [[0.9, 0], [1.8, 0]],
      solids: [[0, 27, 0, 3], [7.4, 9.6, 3.7, 0.5]],
      gates: [{ id: 'g1', x: 10.4, w: 0.55, y0: 0, y1: 6.4, color: 'dual', plates: ['p1', 'p2'], latchOnAll: true }],
      plates: [{ id: 'p1', x: 5.6, w: 1.5, color: 'gold' }, { id: 'p2', x: 8.5, w: 1.5, y: 3.7, color: 'pink' }],
      finish: { x: 22.8, w: 3.2, y: 0 }
    },
    {
      id: '3-4', name: '시소와 크레인', w: 28,
      hint: '시소 → 위 버튼 → 다리 → 크레인 순서로 둘이서!',
      start: [[0.55, 0], [1.05, 0]],
      solids: [[0, 7.2, 0, 3], [12.8, 17.5, 0, 3], [23.1, 28, 0, 3], [7.1, 13.4, 4.05, 0.5]],
      seesaws: [{ id: 'sw1', cx: 4.3, cy: 1.5, hw: 2.8, drop: 0.9 }],
      plates: [{ id: 'p1', x: 9.6, w: 1.6, y: 4.05, color: 'lime', latch: true }],
      bridges: [
        { id: 'b1', x: 7.2, w: 5.6, y: 0, color: 'lime', plates: ['p1'] },
        { id: 's1', x: 14.12, w: 2.0, y: 2.0, color: 'lime', plates: ['p1'], th: 0.35 }
      ],
      movers: [{ id: 'm1', x0: 18.8, x1: 21.8, w: 2.2, y: 0, period: 5.2, phase: 0 }],
      finish: { x: 25.5, w: 3.0, y: 0 }
    },
    {
      id: '3-5', name: '시계탑의 비밀', w: 33,
      hint: '동시에 버튼 → 양쪽 문 → 머리 위 점프 → 별빛 다리!',
      start: [[0.7, 0], [1.4, 0]],
      solids: [[0, 33, 0, 3], [19.6, 23.4, 3.7, 0.5], [29.0, 33.0, 3.7, 0.5]],
      gates: [
        { id: 'g1', x: 6.0, w: 0.55, y0: 0, y1: 6.4, color: 'dual', plates: ['p1', 'p2'], latchOnAll: true },
        { id: 'g2', x: 14.6, w: 0.55, y0: 0, y1: 4.4, color: 'gold', plates: ['p3', 'p4'] }
      ],
      plates: [
        { id: 'p1', x: 2.6, w: 1.4, color: 'pink' }, { id: 'p2', x: 4.3, w: 1.4, color: 'cyan' },
        { id: 'p3', x: 12.0, w: 1.5, color: 'gold' }, { id: 'p4', x: 16.0, w: 1.5, color: 'gold' },
        { id: 'p5', x: 21.2, w: 1.6, y: 3.7, color: 'lime', latch: true }
      ],
      bridges: [
        { id: 's1', x: 17.2, w: 2.2, y: 1.85, color: 'lime', plates: ['p5'], th: 0.35 },
        { id: 'b1', x: 23.4, w: 5.6, y: 3.7, color: 'lime', plates: ['p5'], th: 0.4 }
      ],
      finish: { x: 31.0, w: 3.0, y: 3.7 }
    },
    {
      id: '3-6', name: '둘의 별빛 정상', w: 30,
      hint: '마지막! 동시에 버튼 → 머리 위 점프 → 별빛 다리 → 함께 결승으로!',
      start: [[0.7, 0], [1.4, 0]],
      solids: [[0, 15.0, 0, 3], [20.6, 30, 0, 3], [20.6, 25.4, 3.7, 0.5], [11.0, 15.0, 3.7, 0.5]],
      gates: [{ id: 'g1', x: 7.8, w: 0.55, y0: 0, y1: 6.4, color: 'dual', plates: ['p1', 'p2'], latchOnAll: true }],
      plates: [
        { id: 'p1', x: 4.9, w: 1.4, color: 'pink' }, { id: 'p2', x: 6.4, w: 1.4, color: 'cyan' },
        { id: 'p3', x: 12.6, w: 1.6, y: 3.7, color: 'gold', latch: true }
      ],
      bridges: [
        { id: 's1', x: 8.4, w: 1.8, y: 1.85, color: 'gold', plates: ['p3'], th: 0.35 },
        { id: 'b1', x: 15.0, w: 5.6, y: 3.7, color: 'gold', plates: ['p3'], th: 0.4 }
      ],
      finish: { x: 23.0, w: 3.0, y: 3.7 }
    }
  ];

  let STAGE = null;              // 현재 런타임 스테이지
  let stageIndex = 0;
  const CHAR_START = [[0, 0], [0, 0]];

  function buildStage(def, idx){
    const st = {
      index: idx, def: def, id: def.id, name: def.name, hint: def.hint || '', w: def.w, zone: def.zone,
      t: 0,
      solids: [], plates: [], bridges: [], gates: [], lifts: [], movers: [], seesaws: [], wires: [], wiresKey: '',
      finish: null, hintY: 6.9, viewMinY: -2.0, viewMaxY: 10.6, failY: CFG.FAIL_Y
    };
    (def.solids || []).forEach(function(s){
      st.solids.push({ x0: s[0], x1: s[1], top: s[2], h: s[3], bottom: s[2] - s[3], kind: 'solid' });
    });
    (def.movers || []).forEach(function(m){
      st.movers.push({ id: m.id, x0: m.x0, x1: m.x1, w: m.w, y: m.y, cx: (m.x0 + m.x1) / 2, prevX: (m.x0 + m.x1) / 2, dx: 0, period: m.period || 6, phase: m.phase || 0, kind: 'mover' });
    });
    (def.lifts || []).forEach(function(l){
      st.lifts.push({ id: l.id, x: l.x, w: l.w, yBottom: l.yBottom, yTop: l.yTop, y: l.yBottom, mode: l.mode || 'while', initMode: l.mode || 'while', autoPlate: l.autoPlate || null, plateIds: l.plates || [], speed: l.speed || 3.2, dwell: l.dwell || 1.0, period: l.period || 5.2, dir: 1, wait: 0, prevY: l.yBottom, dy: 0, up: 0, kind: 'lift' });
    });
    (def.seesaws || []).forEach(function(s){
      st.seesaws.push({ id: s.id, cx: s.cx, cy: s.cy, hw: s.hw, drop: s.drop, t: 0, prevT: 0, leftY: s.cy, rightY: s.cy, kind: 'seesaw' });
    });
    (def.bridges || []).forEach(function(b){
      st.bridges.push({ id: b.id, x0: b.x, x1: b.x + b.w, y: b.y, color: b.color, plateIds: b.plates.slice(), th: b.th || CFG.BRIDGE_TH, active: false, openT: 0, on: false, kind: 'bridge' });
    });
    (def.gates || []).forEach(function(g){
      st.gates.push({ id: g.id, x0: g.x, x1: g.x + g.w, y0: g.y0, y1: g.y1, color: g.color, plateIds: g.plates.slice(), latchOnAll: !!g.latchOnAll, latched: false, open: false, openT: 0, on: false, kind: 'gate' });
    });
    (def.plates || []).forEach(function(p){
      let cx = p.x;
      const liftId = p.onLift || null, lift = liftId ? st.lifts.filter(function(l){ return l.id === liftId; })[0] : null;
      if(lift) cx = lift.x + lift.w / 2;
      st.plates.push({
        id: p.id, x0: cx - p.w / 2, x1: cx + p.w / 2, w: p.w, y: p.y === undefined ? 0 : p.y, cx: cx,
        color: p.color, latch: !!p.latch, onLift: liftId, latched: false, pressedBy: -1, active: false, pulse: 0, wasActive: false
      });
    });
    if(def.finish){
      st.finish = { cx: def.finish.x, w: def.finish.w, x0: def.finish.x - def.finish.w / 2, x1: def.finish.x + def.finish.w / 2, y: def.finish.y, onA: false, onB: false, cleared: false, pulse: 0 };
      // 결승 패드가 화면 오른쪽 버튼들 밑에 깔리지 않도록, 무대 끝을 패드 너머로 살짝 늘린다
      const need = def.finish.x + def.finish.w / 2 + 5.2;
      if(need > st.w){
        const oldW = st.w; st.w = Math.round(need * 100) / 100;
        st.solids.forEach(function(s){ if(Math.abs(s.x1 - oldW) < 0.02) s.x1 = st.w; });
      }
    }
    // 색깔 전선: 버튼 → 연결된 다리/문/리프트
    const tmap = {};
    st.bridges.forEach(function(b){ b.plateIds.forEach(function(pid){ (tmap[pid] = tmap[pid] || []).push({ kind: 'bridge', id: b.id }); }); });
    st.gates.forEach(function(g){ g.plateIds.forEach(function(pid){ (tmap[pid] = tmap[pid] || []).push({ kind: 'gate', id: g.id }); }); });
    st.lifts.forEach(function(l){ l.plateIds.forEach(function(pid){ (tmap[pid] = tmap[pid] || []).push({ kind: 'lift', id: l.id }); }); });
    st.plates.forEach(function(p){
      (tmap[p.id] || []).forEach(function(t){ st.wires.push({ from: p.id, kind: t.kind, to: t.id, color: p.color }); });
      if(p.onLift){ st.wires.push({ from: p.id, kind: 'lift', to: p.onLift, color: p.color }); }
    });
    st.startPos = (def.start || [[1, 0], [2, 0]]).map(function(s){ return [s[0], s[1]]; });
    return st;
  }

  function resetStageDyn(st){
    st.t = 0;
    st.plates.forEach(function(p){ p.latched = false; p.pressedBy = -1; p.active = false; p.wasActive = false; p.pulse = 0; });
    st.bridges.forEach(function(b){ b.active = false; b.openT = 0; b.on = false; });
    st.gates.forEach(function(g){ g.latched = false; g.open = false; g.openT = 0; g.on = false; });
    st.lifts.forEach(function(l){ l.y = l.yBottom; l.prevY = l.yBottom; l.dy = 0; l.mode = l.initMode; l.dir = 1; l.wait = 0; l.up = 0; });
    st.movers.forEach(function(m){ m.cx = (m.x0 + m.x1) / 2; m.prevX = m.cx; m.dx = 0; });
    st.seesaws.forEach(function(s){ s.t = 0; s.prevT = 0; s.leftY = s.cy; s.rightY = s.cy; s.prevBoth = false; s.bothTarget = 0; });
    if(st.finish){ st.finish.onA = false; st.finish.onB = false; st.finish.cleared = false; st.finish.pulse = 0; }
  }

  function zoneOf(idx){ return ZONES[STAGE_DEFS[idx].zone]; }

  // ===================================================================
  // 8. GAME STATE / CHARACTERS / PARTICLES
  // ===================================================================
  const saved = { best: 0, furthest: 0, muted: false };
  function loadSaved(){
    const b = parseFloat(store.get(KEYS.best)); if(isFinite(b) && b > 0) saved.best = Math.round(b);
    const f = parseInt(store.get(KEYS.stage), 10); if(isFinite(f) && f >= 0) saved.furthest = clamp(f, 0, STAGE_DEFS.length - 1);
    saved.muted = store.get(KEYS.muted) === '1';
    Sound.setMuted(saved.muted);
  }

  const G = {
    state: 'title', paused: false, frozen: false,
    active: 0, follow: true,
    stageIndex: 0, stageTime: 0, totalTime: 0, falls: 0,
    clearing: false, clearT: 0, clearSeq: 0,
    victoryOpen: false, newBest: false, runFromStart: true,
    failFlash: 0
  };
  let worldT = 0;

  function newChar(i){
    return {
      idx: i, x: 1, y: 0, vx: 0, vy: 0, dir: 1, grounded: false, groundRef: null, headRef: -1,
      coyote: 0, jumpBuf: 0, run: 0, animT: 0, landT: 0, jumpPop: 0, aiJumpCd: 0, lastDx: 0, lastDy: 0, blink: 0
    };
  }
  const chars = [newChar(0), newChar(1)];
  const BUDDY = 1;

  // ---- 입력 상태 ----
  const input = { jx: 0, hasTest: false, testX: 0, jumpQueued: false, keys: {} };

  // ---- 파티클 ----
  const particles = [];
  function burstParticles(x, y, n, color, speed, life, kind){
    for(let i = 0; i < n; i++){
      if(particles.length > 260) break;
      const a = Math.random() * Math.PI * 2, sp = speed * (0.35 + Math.random() * 0.9);
      particles.push({
        x: x + (Math.random() - 0.5) * 0.3, y: y + Math.random() * 0.2,
        vx: Math.cos(a) * sp, vy: Math.abs(Math.sin(a)) * sp + (kind === 'confetti' ? 3.5 : 1.2),
        life: life * (0.7 + Math.random() * 0.6), max: life, color: color, size: 0.05 + Math.random() * 0.07,
        grav: kind === 'confetti' ? 7.5 : 3.0, kind: kind || 'spark', spin: (Math.random() - 0.5) * 10, rot: Math.random() * 6.28, drag: kind === 'confetti' ? 0.6 : 0.0
      });
    }
  }
  function confetti(x, y, n){
    const cols = ['#ff6eb4', '#ffd76a', '#6fe3ff', '#9df25a', '#c9a1ff', '#ffffff', '#ff9a5c'];
    for(let i = 0; i < n; i++){
      if(particles.length > 320) break;
      const a = Math.PI * (0.15 + Math.random() * 0.70);
      const sp = 5 + Math.random() * 7;
      particles.push({
        x: x + (Math.random() - 0.5) * 1.2, y: y + 0.2, vx: Math.cos(a) * sp * (Math.random() < 0.5 ? -1 : 1), vy: Math.sin(a) * sp + 2.5,
        life: 1.1 + Math.random() * 0.7, max: 1.7, color: cols[(Math.random() * cols.length) | 0], size: 0.07 + Math.random() * 0.08,
        grav: 8.5, kind: 'confetti', spin: (Math.random() - 0.5) * 14, rot: Math.random() * 6.28, drag: 0.5
      });
    }
  }
  function updateParticles(dt){
    for(let i = particles.length - 1; i >= 0; i--){
      const p = particles[i];
      p.life -= dt;
      if(p.life <= 0){ particles.splice(i, 1); continue; }
      p.vy -= p.grav * dt;
      if(p.drag){ p.vx *= (1 - p.drag * dt); p.vy *= (1 - p.drag * 0.5 * dt); }
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt;
    }
  }
  function clearParticles(){ particles.length = 0; }

  // ===================================================================
  // 8.5 NET — 친구와 실시간 2인 협동 (피클 블록스 PBNet ↔ postMessage 브리지)
  //   허브(pb-net.js)가 PBNet을 소유, 이 게임은 postMessage 로만 이야기한다.
  //     허브 → 게임 : {type:'pb_net_state', connected, role, partnerName}
  //                   {type:'pb_net_msg', msg}
  //     게임 → 허브 : {type:'pb_net_send', msg}
  //   호스트(role=host)는 '나'(chars[0]), 게스트(role=guest)는 '짝꿍'(chars[1])을 조종한다.
  //   ~20Hz 위치 동기화(tw_state) + 단발 이벤트(tw_stage · tw_clear · tw_reset · tw_sync_req · tw_victory).
  // ===================================================================
  const NET = {
    connected: false, role: '', partnerName: '', myIdx: 0, remoteIdx: 1,
    remote: null, lastRecv: 0, sendAcc: 0, badgeEl: null
  };
  function netIsHost(){ return NET.role !== 'guest'; }
  function netInFrame(){ try { return !!(window.parent && window.parent !== window); } catch(e){ return false; } }
  function netPost(msg){ try { if(netInFrame()) window.parent.postMessage(msg, '*'); } catch(e){} }
  function netSend(msg){
    if(!NET.connected || !msg) return false;
    netPost({ type: 'pb_net_send', msg: msg });
    return true;
  }
  function updateNetBadge(){
    if(NET.badgeEl){
      if(NET.connected){
        const txt = '🟢 친구와 실시간 연결됨 · ' + (NET.partnerName || '친구');
        if(NET.badgeEl._t !== txt){ NET.badgeEl._t = txt; NET.badgeEl.textContent = txt; }
        NET.badgeEl.classList.add('on');
      } else NET.badgeEl.classList.remove('on');
    }
    if(followEl) followEl.classList.toggle('netlock', NET.connected);
    if(swapEl) swapEl.classList.toggle('netlock', NET.connected);
  }
  function netSetState(d){
    const was = NET.connected;
    NET.connected = !!(d && d.connected);
    NET.role = NET.connected ? (d.role === 'guest' ? 'guest' : 'host') : '';
    NET.partnerName = NET.connected ? String(d.partnerName || '').slice(0, 12) : '';
    if(NET.connected){
      NET.myIdx = NET.role === 'guest' ? 1 : 0;
      NET.remoteIdx = 1 - NET.myIdx;
      if(G.state === 'playing' || G.state === 'clearing') G.active = NET.myIdx;
    }
    if(NET.connected && !was){
      NET.remote = null; NET.lastRecv = 0;
      showToast('🟢 ' + (NET.partnerName || '친구') + '와 실시간 연결됨 — ' + (netIsHost() ? '내가 나, 친구가 짝꿍!' : '친구가 나, 내가 짝꿍!'), false, 2400);
      if(G.state === 'playing' || G.state === 'clearing'){
        G.active = NET.myIdx;
        if(netIsHost()) netSend({ type: 'tw_stage', stage: G.stageIndex, t: STAGE ? STAGE.t : 0 });
        netSendState(true);
      }
    } else if(!NET.connected && was){
      NET.remote = null;
      showToast('친구 연결이 끊겼어요 — 혼자서 계속 플레이할 수 있어요', true, 2200);
    }
    updateNetBadge();
    updateFollowBtn();
  }
  function netSendState(force){
    if(!NET.connected || !STAGE) return;
    if(G.state !== 'playing' && G.state !== 'clearing') return;
    if(G.paused) return;
    if(!force && NET.sendAcc < 0.05) return;
    NET.sendAcc = 0;
    const c = chars[NET.myIdx];
    netSend({
      type: 'tw_state', x: Math.round(c.x * 1000) / 1000, y: Math.round(c.y * 1000) / 1000,
      vx: Math.round(c.vx * 100) / 100, vy: Math.round(c.vy * 100) / 100,
      facing: c.dir, grounded: !!c.grounded, stage: G.stageIndex, active: G.active,
      t: Math.round(STAGE.t * 100) / 100
    });
  }
  function netOnPeerMessage(msg){
    if(!NET.connected || !msg || typeof msg !== 'object') return;
    const t = msg.type;
    if(t === 'tw_state') netApplyState(msg);
    else if(t === 'tw_stage') netApplyStage(msg);
    else if(t === 'tw_clear') netApplyClear(msg);
    else if(t === 'tw_reset') netApplyReset(msg);
    else if(t === 'tw_victory') netApplyVictory(msg);
    else if(t === 'tw_sync_req' && netIsHost()){
      if(G.state === 'title') startRun(0, true);
      else if(G.state === 'playing' || G.state === 'clearing'){
        netSend({ type: 'tw_stage', stage: G.stageIndex, t: STAGE.t });
        netSendState(true);
      }
    }
  }
  function netApplyState(m){
    if(m.stage !== G.stageIndex) return;
    if(typeof m.x !== 'number' || typeof m.y !== 'number' || !isFinite(m.x) || !isFinite(m.y)) return;
    NET.remote = { x: m.x, y: m.y, vx: +m.vx || 0, vy: +m.vy || 0, dir: m.facing === -1 ? -1 : 1, grounded: !!m.grounded, t: +m.t || 0 };
    NET.lastRecv = nowMs();
  }
  function netApplyStage(m){
    if(typeof m.stage !== 'number') return;
    const idx = clamp(m.stage | 0, 0, STAGE_DEFS.length - 1);
    if(G.state === 'title'){ startRun(idx, true); NET.remote = null; return; }
    if(idx === G.stageIndex && G.state === 'playing') return;
    G.paused = false; pauseEl.classList.add('hidden');
    if(idx !== G.stageIndex) loadStage(idx);
    G.state = 'playing'; G.clearing = false; G.clearT = 0; G.failFlash = 0;
    document.body.dataset.state = 'playing';
    G.active = NET.myIdx; NET.remote = null;
    showToast('스테이지 ' + (G.stageIndex + 1) + ' · ' + STAGE.name, false, 1500);
    showBanner();
  }
  function netApplyClear(m){
    if(m.stage !== G.stageIndex) return;
    if(G.state !== 'playing' || G.clearing) return;
    clearStage(true);
  }
  function netApplyReset(m){
    if(G.state !== 'playing' && G.state !== 'clearing') return;
    G.paused = false; pauseEl.classList.add('hidden');
    if(typeof m.stage === 'number' && m.stage !== G.stageIndex) loadStage(clamp(m.stage | 0, 0, STAGE_DEFS.length - 1));
    G.state = 'playing'; G.clearing = false; G.clearT = 0; G.failFlash = 0.42;
    document.body.dataset.state = 'playing';
    if(m.reason !== 'restart') G.falls++;
    resetStageDyn(STAGE); placeCharsAtStart();
    G.active = NET.myIdx; NET.remote = null;
    input.jx = 0; input.hasTest = false; input.testX = 0;
    chars[0].jumpBuf = 0; chars[1].jumpBuf = 0;
    clearParticles(); updatePlatforms(0); updatePlates(); updateTargets(0);
    clearPopEl.classList.remove('show'); updateFollowBtn(); updateHud(true);
    showToast(m.reason === 'restart' ? '친구가 스테이지를 다시 시작했어요!' : '앗! 떨어졌어요 — 이 스테이지 처음부터 다시!', true, 1500);
  }
  function netApplyVictory(){
    if(G.state === 'victory') return;
    if(G.stageIndex < STAGE_DEFS.length - 1) return;
    clearPopEl.classList.remove('show');
    victory();
  }
  function netStepRemote(dt){
    const c = chars[NET.remoteIdx], r = NET.remote;
    if(!r || !c) return;
    const px = c.x, py = c.y;
    const k = Math.min(1, dt * 20);
    c.x += (r.x - c.x) * k;
    c.y += (r.y - c.y) * k;
    c.vx = (c.x - px) / Math.max(dt, 0.0001);
    c.vy = 0;
    c.dir = r.dir || 1;
    c.grounded = r.grounded;
    c.groundRef = null; c.headRef = -1;
    if(c.grounded && STAGE && STAGE.colliders){
      const cols = STAGE.colliders;
      for(let i2 = 0; i2 < cols.length; i2++){
        const col = cols[i2];
        if(c.x + CFG.HW > col.x0 && c.x - CFG.HW < col.x1 && Math.abs(c.y - col.top) < 0.09){ c.groundRef = col.entity || null; break; }
      }
    }
    c.animT += dt;
    if(c.grounded && Math.abs(c.vx) > 0.5) c.run += Math.abs(c.vx) * dt * 2.0; else c.run += dt * 0.6;
    c.landT = Math.max(0, c.landT - dt); c.jumpPop = Math.max(0, c.jumpPop - dt * 4.5);
    c.lastDx = c.x - px; c.lastDy = c.y - py;
  }
  window.addEventListener('message', function(e){
    const d = e.data;
    if(!d || typeof d !== 'object') return;
    if(d.type === 'pb_net_state') netSetState(d);
    else if(d.type === 'pb_net_msg') netOnPeerMessage(d.msg);
  });
  try {
    const nb = document.createElement('div');
    nb.id = 'netBadge'; nb.className = 'net-badge'; nb.setAttribute('role', 'status');
    const appEl = document.getElementById('app');
    if(appEl){ appEl.appendChild(nb); NET.badgeEl = nb; }
  } catch(e){}

  // ===================================================================
  // 9. SIMULATION — 플랫폼 · 캐릭터 · 버튼 · 문 · 결승
  // ===================================================================
  function approach(v, target, step){ if(v < target) return Math.min(target, v + step); if(v > target) return Math.max(target, v - step); return target; }
  function plateById(st, id){ for(let i = 0; i < st.plates.length; i++) if(st.plates[i].id === id) return st.plates[i]; return null; }
  function plateActive(st, id){ const p = plateById(st, id); return !!p && p.active; }
  function entityById(st, kind, id){
    const arr = kind === 'bridge' ? st.bridges : (kind === 'gate' ? st.gates : st.lifts);
    for(let i = 0; i < arr.length; i++) if(arr[i].id === id) return arr[i];
    return null;
  }
  function plateY(st, p){ if(p.onLift){ const l = entityById(st, 'lift', p.onLift); if(l) return l.y; } return p.y; }

  function updatePlatforms(dt){
    const st = STAGE;
    // ---- 크레인(무버) ----
    st.movers.forEach(function(m){
      const mid = (m.x0 + m.x1) / 2, amp = (m.x1 - m.x0) / 2;
      m.prevX = m.cx;
      m.cx = mid + amp * Math.sin((st.t / m.period) * Math.PI * 2 + m.phase);
      m.dx = m.cx - m.prevX;
      for(let i = 0; i < 2; i++){ const c = chars[i]; if(c.grounded && c.groundRef === m) c.x += m.dx; }
    });
    // ---- 리프트 ----
    st.lifts.forEach(function(l){
      l.prevY = l.y;
      if(l.mode === 'auto'){
        if(l.wait > 0){ l.wait -= dt; }
        else {
          const target = l.dir > 0 ? l.yTop : l.yBottom;
          l.y = approach(l.y, target, l.speed * dt);
          if(Math.abs(l.y - target) < 1e-4){ l.y = target; l.wait = l.dwell; l.dir = -l.dir; }
        }
      } else {
        let wantUp = false;
        if(l.mode === 'while') wantUp = l.plateIds.length > 0 && l.plateIds.every(function(id){ return plateActive(st, id); });
        else { const p = st.plates.filter(function(pp){ return pp.onLift === l.id; })[0]; wantUp = p ? p.active : false; }
        l.y = approach(l.y, wantUp ? l.yTop : l.yBottom, l.speed * dt);
      }
      l.dy = l.y - l.prevY;
      for(let i = 0; i < 2; i++){ const c = chars[i]; if(c.grounded && c.groundRef === l) c.y = l.y; }
    });
    // ---- 시소 ----
    st.seesaws.forEach(function(sw){
      let wl = false, wr = false;
      for(let i = 0; i < 2; i++){
        const c = chars[i];
        if(c.grounded && c.groundRef && c.groundRef.kind === 'seesaw' && c.groundRef.sw === sw){
          if(c.groundRef.half < 0) wl = true; else wr = true;
        }
      }
      let target = 0;
      const both = wl && wr;
      if(sw.prevBoth !== both){
        // 올라간 쪽에 무게가 새로 실리면 그쪽이 내려간다 (둘이 함께 서면 지금 기운 쪽 유지)
        sw.bothTarget = both ? (sw.t > 0.1 ? -1 : (sw.t < -0.1 ? 1 : 0)) : 0;
        sw.prevBoth = both;
      }
      if(wl && !wr) target = -1; else if(wr && !wl) target = 1; else if(both) target = sw.bothTarget;
      sw.prevT = sw.t;
      sw.t = approach(sw.t, target, dt * 2.6);
      const hd = sw.drop * 0.5;
      sw.leftY = sw.cy + sw.t * hd;
      sw.rightY = sw.cy - sw.t * hd;
      for(let i = 0; i < 2; i++){
        const c = chars[i];
        if(c.grounded && c.groundRef && c.groundRef.kind === 'seesaw' && c.groundRef.sw === sw){
          c.y = c.groundRef.half < 0 ? sw.leftY : sw.rightY;
        }
      }
    });
    // ---- 충돌체 목록 ----
    const cols = [];
    st.solids.forEach(function(s){ cols.push({ x0: s.x0, x1: s.x1, top: s.top, bottom: s.bottom, entity: s }); });
    st.bridges.forEach(function(b){ if(b.openT > 0.5) cols.push({ x0: b.x0, x1: b.x1, top: b.y, bottom: b.y - b.th, entity: b }); });
    st.gates.forEach(function(g){ if(g.openT < 0.5) cols.push({ x0: g.x0, x1: g.x1, top: g.y1, bottom: g.y0, entity: g }); });
    st.lifts.forEach(function(l){ cols.push({ x0: l.x, x1: l.x + l.w, top: l.y, bottom: l.y - 0.3, entity: l }); });
    st.movers.forEach(function(m){ cols.push({ x0: m.cx - m.w / 2, x1: m.cx + m.w / 2, top: m.y, bottom: m.y - 0.3, entity: m }); });
    st.seesaws.forEach(function(sw){
      sw.halfL.top = sw.leftY; sw.halfL.x0 = sw.cx - sw.hw; sw.halfL.x1 = sw.cx; sw.halfL.bottom = sw.leftY - 0.28;
      sw.halfR.top = sw.rightY; sw.halfR.x0 = sw.cx; sw.halfR.x1 = sw.cx + sw.hw; sw.halfR.bottom = sw.rightY - 0.28;
      cols.push(sw.halfL); cols.push(sw.halfR);
    });
    st.colliders = cols;
  }

  function colliderBlockedAt(px, y0, y1){
    const cols = STAGE.colliders;
    for(let k = 0; k < cols.length; k++){
      const col = cols[k];
      if(px > col.x0 && px < col.x1 && y1 > col.bottom && y0 < col.top) return true;
    }
    return false;
  }
  function groundTopIn(px, lo, hi){
    const cols = STAGE.colliders;
    let best = -Infinity;
    for(let k = 0; k < cols.length; k++){
      const col = cols[k];
      if(px > col.x0 && px < col.x1 && col.top >= lo && col.top <= hi){ if(col.top > best) best = col.top; }
    }
    return best;
  }
  function groundBelowAt(px, yNear){ return groundTopIn(px, yNear - 0.75, yNear + 0.06); }

  function aiInput(c, o, dt){
    const dx = o.x - c.x, dy = o.y - c.y;
    let move = 0;
    if(Math.abs(dx) > CFG.FOLLOW_NEAR) move = dx > 0 ? 1 : -1;
    let jump = false;
    if(c.grounded && c.aiJumpCd <= 0){
      if(dy > 0.75 && Math.abs(dx) < 3.4) jump = true;
      if(move !== 0){
        const aheadX = c.x + move * (CFG.HW + 0.34);
        if(colliderBlockedAt(aheadX, c.y + 0.3, c.y + CFG.H - 0.15)) jump = true;
        const probeX = c.x + move * 0.98;
        if(groundBelowAt(probeX, c.y) === -Infinity){
          // 앞이 구멍 — 건너편 착지 지점이 점프 사거리 안에 있을 때만 뛴다 (못 건너면 가장자리에서 기다림)
          let canJump = false;
          for(let d = 1.3; d <= 4.6; d += 0.35){
            if(groundTopIn(c.x + move * d, c.y - 2.0, c.y + 0.8) !== -Infinity){ canJump = true; break; }
          }
          if(canJump) jump = true; else move = 0;
        }
      } else if(Math.abs(dy) > 1.2 && Math.abs(dx) < 1.2) jump = true;
    }
    return { in: move, jump: jump, face: dx };
  }

  function getInput(i, dt){
    const c = chars[i];
    if(G.clearing || G.failFlash > 0.22) return { in: 0, jump: false };
    if(i === G.active){
      let inx = 0;
      if(input.hasTest) inx = input.testX;
      else {
        inx = input.jx;
        const k = input.keys;
        if(k['ArrowLeft'] || k['KeyA']) inx -= 1;
        if(k['ArrowRight'] || k['KeyD']) inx += 1;
        inx = clamp(inx, -1, 1);
      }
      return { in: inx, jump: false };
    }
    if(G.follow) return aiInput(c, chars[1 - i], dt);
    return { in: 0, jump: false };
  }

  function stepChar(i, dt){
    const c = chars[i], o = chars[1 - i];
    const startX = c.x, startY = c.y;
    // ---- 머리 위에 서 있으면 머리를 따라간다 ----
    if(c.headRef >= 0){
      const h = chars[c.headRef];
      if(h.headRef === i){ c.headRef = -1; c.grounded = false; }
      else { c.x += h.lastDx; c.y = h.y + CFG.H; }
    }
    const inp = getInput(i, dt);
    const isPlayer = i === G.active;
    const speedMul = isPlayer ? 1 : CFG.FOLLOW_SPEED;
    const inx = clamp(inp.in || 0, -1, 1);
    // ---- 수평 속도 ----
    if(Math.abs(inx) > 0.12){
      const tv = inx * CFG.MOVE * speedMul;
      const acc = (c.grounded ? CFG.ACC_G : CFG.ACC_A) * dt;
      if(c.vx < tv) c.vx = Math.min(tv, c.vx + acc);
      else if(c.vx > tv) c.vx = Math.max(tv, c.vx - acc);
    } else {
      const fr = (c.grounded ? CFG.FRIC_G : CFG.FRIC_A) * dt;
      if(c.vx > fr) c.vx -= fr; else if(c.vx < -fr) c.vx += fr; else c.vx = 0;
    }
    // ---- 점프 ----
    const wantJump = isPlayer ? (c.jumpBuf > 0) : !!inp.jump;
    if(wantJump && (c.grounded || c.coyote > 0)){
      c.vy = CFG.JUMP_V;
      c.grounded = false; c.groundRef = null; c.headRef = -1;
      c.coyote = 0; if(isPlayer) c.jumpBuf = 0;
      if(c.aiJumpCd !== undefined) c.aiJumpCd = CFG.AI_JUMP_CD;
      c.jumpPop = 1;
      Sound.jump();
      burstParticles(c.x, c.y, 5, 'rgba(255,255,255,0.9)', 1.5, 0.26, 'jump');
    } else if(inp.jump && c.aiJumpCd <= 0){
      c.aiJumpCd = 0.25;
    }
    if(c.aiJumpCd > 0) c.aiJumpCd = Math.max(0, c.aiJumpCd - dt);
    // ---- 중력 ----
    const vyBefore = c.vy;
    c.vy -= CFG.GRAV * dt;
    if(c.vy < -CFG.MAX_FALL) c.vy = -CFG.MAX_FALL;
    // ---- X 이동 + 충돌 ----
    const cols = STAGE.colliders;
    c.x += c.vx * dt;
    if(c.x < CFG.HW){ c.x = CFG.HW; if(c.vx < 0) c.vx = 0; }
    if(c.x > STAGE.w - CFG.HW){ c.x = STAGE.w - CFG.HW; if(c.vx > 0) c.vx = 0; }
    for(let k = 0; k < cols.length; k++){
      const col = cols[k];
      if(col.oneWay) continue;
      if(c.x + CFG.HW > col.x0 && c.x - CFG.HW < col.x1 && c.y < col.top - 0.002 && c.y + CFG.H > col.bottom + 0.002){
        if(c.vx > 0){ c.x = col.x0 - CFG.HW; c.vx = 0; }
        else if(c.vx < 0){ c.x = col.x1 + CFG.HW; c.vx = 0; }
      }
    }
    // ---- Y 이동 + 착지 ----
    const wasGrounded = c.grounded, wasHead = c.headRef;
    const prevY = c.y;
    c.y += c.vy * dt;
    let landed = false, landRef = null, landedHead = -1;
    for(let k = 0; k < cols.length; k++){
      const col = cols[k];
      if(c.x + CFG.HW > col.x0 && c.x - CFG.HW < col.x1 && c.y < col.top && c.y + CFG.H > col.bottom){
        if(col.oneWay){
          if(c.vy <= 0 && prevY >= col.top - 0.06){ c.y = col.top; c.vy = 0; landed = true; landRef = col.entity; break; }
          continue;
        }
        if(c.vy <= 0 && prevY >= col.top - 0.06){ c.y = col.top; c.vy = 0; landed = true; landRef = col.entity; break; }
        else if(c.vy > 0){ c.y = col.bottom - CFG.H; c.vy = 0; }
      }
    }
    // ---- 짝꿍 머리 위 착지 (위에서만 딛는다) ----
    if(!landed && o.headRef !== i){
      const ot = o.y + CFG.H;
      if(Math.abs(c.x - o.x) < CFG.HW * 2 - 0.06 && c.vy <= 0 && prevY >= ot - 0.07 && c.y < ot && c.y > ot - 0.7){
        c.y = ot; c.vy = 0; landed = true; landedHead = 1 - i;
        if(c.vy === 0 && wasHead !== 1 - i) burstParticles(c.x, c.y, 4, '#fff3b0', 1.3, 0.25, 'jump');
      }
    }
    c.grounded = landed;
    c.groundRef = landed ? landRef : null;
    c.headRef = landed ? landedHead : -1;
    if(landed){
      c.coyote = CFG.COYOTE;
      if(!wasGrounded){
        c.landT = 0.18;
        if(vyBefore < -4.5){ Sound.land(); burstParticles(c.x, c.y, 5, 'rgba(255,255,255,0.85)', 1.4, 2.1, 'dust'); }
      }
    } else {
      c.coyote = Math.max(0, c.coyote - dt);
    }
    if(isPlayer && c.jumpBuf > 0) c.jumpBuf = Math.max(0, c.jumpBuf - dt);
    // ---- 방향 / 애니메이션 ----
    if(Math.abs(c.vx) > 0.4) c.dir = c.vx > 0 ? 1 : -1;
    else if(!isPlayer && G.follow && Math.abs(o.x - c.x) > 0.3) c.dir = o.x > c.x ? 1 : -1;
    if(landed && Math.abs(c.vx) > 0.5) c.run += Math.abs(c.vx) * dt * 2.0; else c.run += dt * 0.6;
    c.animT += dt;
    c.landT = Math.max(0, c.landT - dt);
    c.jumpPop = Math.max(0, c.jumpPop - dt * 4.5);
    c.lastDx = c.x - startX;
    c.lastDy = c.y - startY;
  }

  function updatePlates(){
    const st = STAGE;
    st.plates.forEach(function(p){
      const py = plateY(st, p);
      p.curY = py;
      let by = -1;
      for(let i = 0; i < 2; i++){
        const c = chars[i];
        if(!c.grounded) continue;
        if(Math.abs(c.y - py) > 0.09) continue;
        if(c.x < p.x0 - 0.1 || c.x > p.x1 + 0.1) continue;
        if(p.onLift && !(c.groundRef === entityById(st, 'lift', p.onLift))) continue;
        by = i; break;
      }
      const pressed = by >= 0;
      if(pressed && p.latch && !p.latched) { p.latched = true; Sound.latch(); burstParticles((p.x0 + p.x1) / 2, py + 0.3, 14, p.color, 3.0, 0.6, 'spark'); }
      const active = pressed || p.latched;
      if(active && !p.wasActive && !p.latch) Sound.plate();
      if(active) p.pulse = Math.min(1, p.pulse + 0.12);
      p.pressedBy = by;
      p.active = active;
      p.wasActive = active;
    });
  }

  function updateTargets(dt){
    const st = STAGE;
    st.bridges.forEach(function(b){
      const any = b.plateIds.some(function(id){ return plateActive(st, id); });
      if(any && !b.active) Sound.bridge();
      b.active = any;
      b.openT = approach(b.openT, any ? 1 : 0, dt * CFG.GATE_OPEN_SPEED);
    });
    st.gates.forEach(function(g){
      const allA = g.plateIds.length > 0 && g.plateIds.every(function(id){ return plateActive(st, id); });
      const anyA = g.plateIds.some(function(id){ return plateActive(st, id); });
      if(g.latchOnAll){
        if(allA && !g.latched){ g.latched = true; Sound.latch(); burstParticles(g.x0 + 0.27, g.y0 + 1.6, 16, '#ffd76a', 3.2, 0.7, 'spark'); }
        g.open = g.latched || allA;
      } else {
        g.open = anyA;
      }
      if(g.open && !g.on) Sound.gate();
      g.on = g.open;
      g.openT = approach(g.openT, g.open ? 1 : 0, dt * CFG.GATE_OPEN_SPEED);
    });
    st.lifts.forEach(function(l){
      if(l.mode === 'self' && l.autoPlate && plateActive(st, l.autoPlate)){
        l.mode = 'auto';
        l.dir = l.y >= l.yTop - 0.05 ? -1 : 1;
        l.wait = 0.15;
      }
    });
  }

  function checkFinish(){
    const f = STAGE.finish;
    if(!f || f.cleared) return;
    function onPad(c){ return c.grounded && Math.abs(c.y - f.y) < 0.10 && c.x > f.x0 - 0.04 && c.x < f.x1 + 0.04; }
    f.onA = onPad(chars[0]);
    f.onB = onPad(chars[1]);
    if(f.onA && f.onB){ if(NET.connected && !netIsHost()) return; f.cleared = true; clearStage(); }
  }

  // ===================================================================
  // 10. STAGE FLOW — 시작 · 클리어 · 실패 · 승리 · 일시정지
  // ===================================================================
  let hudT = 0;
  function placeCharsAtStart(){
    const s = STAGE.startPos;
    for(let i = 0; i < 2; i++){
      const c = chars[i];
      c.x = s[i][0]; c.y = s[i][1];
      c.vx = 0; c.vy = 0; c.grounded = true; c.groundRef = null; c.headRef = -1; c.coyote = 0; c.jumpBuf = 0;
      c.dir = 1; c.run = 0; c.landT = 0; c.jumpPop = 0; c.aiJumpCd = 0; c.lastDx = 0; c.lastDy = 0;
    }
  }

  function loadStage(idx){
    const def = Object.assign({}, STAGE_DEFS[idx]);
    def.zone = idx < 5 ? 0 : (idx < 10 ? 1 : 2);
    stageIndex = idx; G.stageIndex = idx;
    STAGE = buildStage(def, idx);
    STAGE.seesaws.forEach(function(sw){
      sw.halfL = { kind: 'seesaw', sw: sw, half: -1, oneWay: true, x0: sw.cx - sw.hw, x1: sw.cx, top: sw.cy, bottom: sw.cy - 0.28 };
      sw.halfR = { kind: 'seesaw', sw: sw, half: 1, oneWay: true, x0: sw.cx, x1: sw.cx + sw.hw, top: sw.cy, bottom: sw.cy - 0.28 };
      sw.halfL.entity = sw.halfL; sw.halfR.entity = sw.halfR;
    });
    resetStageDyn(STAGE);
    placeCharsAtStart();
    G.active = 0; G.follow = true; input.jx = 0; input.hasTest = false; input.testX = 0;
    chars[0].jumpBuf = 0; chars[1].jumpBuf = 0;
    G.clearing = false; G.clearT = 0; G.stageTime = 0; G.failFlash = 0;
    NET.remote = null;
    if(NET.connected) G.active = NET.myIdx;
    clearParticles();
    updatePlatforms(0);
    updatePlates();
    updateTargets(0);
    clearPopEl.classList.remove('show');
    hideBanner();
    buildProgDots();
    updateFollowBtn();
    updateHud(true);
  }

  function startRun(startIdx, fromStart){
    Sound.init(); Sound.ui();
    G.state = 'playing'; G.paused = false; G.clearing = false; G.victoryOpen = false; G.newBest = false;
    G.totalTime = 0; G.falls = 0; G.runFromStart = !!fromStart;
    titleEl.classList.add('hide');
    victoryEl.classList.add('hidden');
    pauseEl.classList.add('hidden');
    hudEl.classList.remove('hidden');
    menuBtn.classList.remove('hidden');
    document.body.dataset.state = 'playing';
    loadStage(clamp(startIdx | 0, 0, STAGE_DEFS.length - 1));
    showToast('스테이지 ' + (G.stageIndex + 1) + ' · ' + STAGE.name, false, 1500);
    showBanner();
    if(NET.connected){
      if(netIsHost()) netSend({ type: 'tw_stage', stage: G.stageIndex, t: STAGE.t });
      else netSend({ type: 'tw_sync_req' });
      netSendState(true);
    }
  }

  function showBanner(){
    // 스테이지 입장 배너(힌트)는 캔버스 세계 안의 안내판으로 그린다
    bannerT = 3.2;
  }
  function hideBanner(){ bannerT = 0; }
  let bannerT = 0;

  function clearStage(fromNet){
    if(G.clearing) return;
    G.clearing = true; G.clearT = 0; G.state = 'clearing';
    document.body.dataset.state = 'clearing';
    Sound.clear();
    const f = STAGE.finish;
    confetti(f.cx, f.y + 0.6, 70);
    burstParticles(f.cx, f.y + 0.5, 20, '#ffd76a', 4.5, 0.9, 'spark');
    const isLast = G.stageIndex >= STAGE_DEFS.length - 1;
    clearSubEl.textContent = isLast ? '마지막 스테이지 클리어!' : '스테이지 클리어!';
    clearNameEl.textContent = STAGE.name;
    clearTimeEl.textContent = '이번 스테이지 ' + fmtTime(G.stageTime * 1000);
    clearPopEl.classList.remove('show');
    // 강제로 리플로우 → 다시 .show
    void clearPopEl.offsetWidth;
    clearPopEl.classList.add('show');
    const nextFurthest = Math.min(STAGE_DEFS.length - 1, G.stageIndex + 1);
    if(nextFurthest > saved.furthest){ saved.furthest = nextFurthest; store.set(KEYS.stage, saved.furthest); }
    updateHud(true);
    if(!fromNet && NET.connected && netIsHost()) netSend({ type: 'tw_clear', stage: G.stageIndex });
  }

  function finishClear(){
    clearPopEl.classList.remove('show');
    if(NET.connected && !netIsHost()) return;   // 게스트는 호스트의 tw_stage / tw_victory 안내를 기다린다
    if(G.stageIndex + 1 < STAGE_DEFS.length){
      G.state = 'playing';
      document.body.dataset.state = 'playing';
      loadStage(G.stageIndex + 1);
      showToast('스테이지 ' + (G.stageIndex + 1) + ' · ' + STAGE.name, false, 1500);
      showBanner();
      if(NET.connected) netSend({ type: 'tw_stage', stage: G.stageIndex, t: STAGE.t });
    } else {
      if(NET.connected) netSend({ type: 'tw_victory', stage: G.stageIndex });
      victory();
    }
  }

  function victory(){
    G.state = 'victory'; G.clearing = false; G.victoryOpen = true;
    document.body.dataset.state = 'victory';
    hudEl.classList.add('hidden');
    menuBtn.classList.add('hidden');
    G.newBest = false;
    const ms = Math.round(G.totalTime * 1000);
    if(G.runFromStart && (saved.best <= 0 || ms < saved.best)){
      saved.best = ms; G.newBest = true; store.set(KEYS.best, saved.best);
    }
    vTimeEl.textContent = fmtTime(ms);
    vStagesEl.textContent = STAGE_DEFS.length + '/' + STAGE_DEFS.length;
    vFallsEl.textContent = String(G.falls);
    vBestEl.textContent = saved.best > 0 ? fmtTime(saved.best) : '—';
    vNewEl.hidden = !G.newBest;
    victoryEl.classList.remove('hidden');
    Sound.victory();
    confetti(STAGE.w * 0.5, 8.0, 90);
  }

  function failStage(){
    if(G.state !== 'playing' || G.clearing) return;
    G.falls++;
    G.failFlash = 0.42;
    Sound.fail();
    showToast('앗! 떨어졌어요 — 이 스테이지 처음부터 다시!', true, 1500);
    resetStageDyn(STAGE);
    placeCharsAtStart();
    input.jx = 0; input.hasTest = false; input.testX = 0;
    chars[0].jumpBuf = 0; chars[1].jumpBuf = 0;
    clearParticles();
    updatePlatforms(0);
    updatePlates();
    updateTargets(0);
    updateFollowBtn();
    updateHud(true);
    if(NET.connected && netIsHost()) netSend({ type: 'tw_reset', stage: G.stageIndex, reason: 'fail' });
  }

  function restartStage(){
    if(G.state === 'victory' || G.state === 'title') return;
    G.paused = false; pauseEl.classList.add('hidden');
    G.state = 'playing'; G.clearing = false; G.clearT = 0;
    document.body.dataset.state = 'playing';
    resetStageDyn(STAGE);
    placeCharsAtStart();
    G.active = 0; G.follow = true; G.stageTime = 0; G.failFlash = 0;
    input.jx = 0; input.hasTest = false; input.testX = 0;
    chars[0].jumpBuf = 0; chars[1].jumpBuf = 0;
    clearParticles();
    updatePlatforms(0);
    updatePlates();
    updateTargets(0);
    clearPopEl.classList.remove('show');
    updateFollowBtn();
    updateHud(true);
    showToast('스테이지 다시 시작!', false, 1100);
    if(NET.connected) netSend({ type: 'tw_reset', stage: G.stageIndex, reason: 'restart' });
  }

  function openPause(){
    if(G.state !== 'playing' || G.paused) return;
    G.paused = true;
    Sound.ui();
    document.body.dataset.state = 'paused';
    pauseInfoEl.textContent = '스테이지 ' + (G.stageIndex + 1) + '/' + STAGE_DEFS.length + ' · ' + STAGE.name;
    pauseStageEl.textContent = (G.stageIndex + 1) + '/' + STAGE_DEFS.length;
    pauseTimeEl.textContent = fmtTime(G.totalTime * 1000);
    pauseFallsEl.textContent = String(G.falls);
    pauseEl.classList.remove('hidden');
    input.jx = 0; input.keys = {};
    joyReset(); jumpRelease();
  }
  function closePause(){
    if(!G.paused) return;
    G.paused = false;
    pauseEl.classList.add('hidden');
    document.body.dataset.state = G.clearing ? 'clearing' : (G.state === 'playing' ? 'playing' : G.state);
  }
  function exitGame(){
    Sound.ui();
    try { if(window.parent && window.parent !== window) window.parent.postMessage({ type: 'pb_exit' }, '*'); } catch(e){}
    G.paused = false; pauseEl.classList.add('hidden');
    toTitle();
  }
  function toTitle(){
    G.state = 'title'; G.paused = false; G.clearing = false; G.victoryOpen = false; G.failFlash = 0;
    pauseEl.classList.add('hidden'); victoryEl.classList.add('hidden'); clearPopEl.classList.remove('show');
    titleEl.classList.remove('hide');
    hudEl.classList.add('hidden'); menuBtn.classList.add('hidden');
    document.body.dataset.state = 'title';
    G.totalTime = 0; G.falls = 0;
    loadStage(0);
    hudEl.classList.add('hidden');
    updateTitleBits();
  }
  function updateTitleBits(){
    if(saved.best > 0){
      bestBadgeEl.hidden = false;
      bestBadgeEl.innerHTML = '🏆 최고 기록 <b>' + fmtTime(saved.best) + '</b>';
    } else bestBadgeEl.hidden = true;
    if(saved.furthest > 0){
      btnContinue.classList.remove('hidden');
      btnContinue.textContent = '이어하기 · 스테이지 ' + (saved.furthest + 1) + '부터';
    } else btnContinue.classList.add('hidden');
  }

  function toggleFollow(){
    if(NET.connected){ showToast('친구와 실시간 협동 중 — 짝꿍은 친구가 조종해요!', false, 1400); return; }
    G.follow = !G.follow;
    chars[0].aiJumpCd = 0.2; chars[1].aiJumpCd = 0.2;
    Sound.follow(G.follow);
    updateFollowBtn();
  }
  function updateFollowBtn(){
    if(!followEl) return;
    followEl.classList.toggle('on', G.follow);
    followEl.setAttribute('aria-pressed', G.follow ? 'true' : 'false');
    if(followStateEl) followStateEl.textContent = G.follow ? 'ON' : 'OFF';
  }
  function swapActive(){
    if(NET.connected){ showToast('친구와 실시간 협동 중 — 짝꿍은 친구가 조종해요!', false, 1400); return; }
    if(G.state !== 'playing' || G.paused || G.clearing) return;
    G.active = 1 - G.active;
    chars[0].jumpBuf = 0; chars[1].jumpBuf = 0;
    Sound.swap();
    for(let i = 0; i < 2; i++) burstParticles(chars[i].x, chars[i].y + 0.9, 8, i === G.active ? '#ffd76a' : '#8fe3ff', 2.2, 0.45, 'spark');
    updateFollowBtn();
  }
  function queueJump(){
    if(G.state !== 'playing' || G.paused || G.clearing) return;
    chars[G.active].jumpBuf = CFG.JUMP_BUF;
  }

  // ---- HUD ----
  function buildProgDots(){
    let html = '';
    for(let i = 0; i < STAGE_DEFS.length; i++){
      const z = i < 5 ? 0 : (i < 10 ? 1 : 2);
      html += '<i class="prog-dot z' + z + (i < G.stageIndex ? ' done' : (i === G.stageIndex ? ' on' : '')) + '"></i>';
    }
    progDotsEl.innerHTML = html;
  }
  function updateHud(force){
    const z = ZONES[STAGE.zone] || ZONES[0];
    const sNum = (G.stageIndex + 1) + '/' + STAGE_DEFS.length;
    if(force || stageNumEl.textContent !== sNum) stageNumEl.textContent = sNum;
    if(force || zoneTagEl.textContent !== z.name) zoneTagEl.textContent = z.name;
    if(force || stageNameEl.textContent !== STAGE.name) stageNameEl.textContent = STAGE.name;
    const tt = fmtTime(G.state === 'victory' ? G.totalTime * 1000 : G.totalTime * 1000);
    if(force || timeNumEl.textContent !== tt) timeNumEl.textContent = tt;
    const bt = saved.best > 0 ? fmtTime(saved.best) : '—';
    if(force || bestNumEl.textContent !== bt) bestNumEl.textContent = bt;
    const ft = String(G.falls);
    if(force || fallsNumEl.textContent !== ft) fallsNumEl.textContent = ft;
    if(force || progFillEl._w !== G.stageIndex){
      progFillEl._w = G.stageIndex;
      progFillEl.style.width = (STAGE_DEFS.length > 1 ? (G.stageIndex / (STAGE_DEFS.length - 1)) * 100 : 0) + '%';
      const dots = progDotsEl.children;
      for(let i = 0; i < dots.length; i++){
        dots[i].classList.toggle('done', i < G.stageIndex);
        dots[i].classList.toggle('on', i === G.stageIndex);
      }
    }
  }
  function updateSoundBtn(){
    if(btnSound) btnSound.classList.toggle('muted', Sound.isMuted());
  }

  // ---- 시뮬레이션 한 스텝 ----
  function simStep(dt){
    worldT += dt;
    G.failFlash = Math.max(0, G.failFlash - dt);
    if(bannerT > 0) bannerT = Math.max(0, bannerT - dt);
    if(G.state === 'clearing'){
      STAGE.t += dt; G.clearT += dt;
      updatePlatforms(dt);
      if(NET.connected){ stepChar(NET.myIdx, dt); netStepRemote(dt); }
      else { stepChar(0, dt); stepChar(1, dt); }
      updatePlates(); updateTargets(dt);
      updateParticles(dt);
      if(G.clearT >= CFG.CLEAR_DELAY) finishClear();
      NET.sendAcc += dt; netSendState(false);
    } else if(G.state === 'playing'){
      STAGE.t += dt; G.stageTime += dt; G.totalTime += dt;
      updatePlatforms(dt);
      if(NET.connected){ stepChar(NET.myIdx, dt); netStepRemote(dt); }
      else { stepChar(0, dt); stepChar(1, dt); }
      updatePlates(); updateTargets(dt);
      if(chars[0].y < STAGE.failY || chars[1].y < STAGE.failY){
        if(!NET.connected || netIsHost()) failStage();
      }
      else checkFinish();
      updateParticles(dt);
      NET.sendAcc += dt; netSendState(false);
    } else {
      updateParticles(dt);
    }
  }

  // ===================================================================
  // 11. RENDER — 2.5D 배경 · 블록 · 퍼즐 장치 · 캐릭터 · 파티클
  // ===================================================================
  const cam = { x: 0, y: 0 };
  const DEPTH_X = 0.34, DEPTH_Y = 0.26;

  function updateCamera(dt, snap){
    const st = STAGE; if(!st) return;
    const VW = VIEW.viewW, VH = VIEW.viewH;
    let tx;
    const camMinX = -(ORIENT.land ? 4.4 : 5.2);   // 왼쪽 조이스틱에 캐릭터가 가리지 않게 여백을 둔다
    const camMaxX = Math.max(camMinX, st.w - VW);
    if(st.w <= VW && camMaxX === camMinX) tx = (st.w - VW) / 2;
    else tx = clamp(chars[G.active].x - VW * (ORIENT.land ? 0.42 : 0.46), camMinX, camMaxX);
    let ty;
    if(VH >= (st.viewMaxY - st.viewMinY)) ty = (st.viewMinY + st.viewMaxY) / 2 - VH / 2;
    else ty = clamp(chars[G.active].y + 2.0 - VH * 0.55, st.viewMinY, st.viewMaxY - VH);
    if(snap){ cam.x = tx; cam.y = ty; }
    else {
      const k = 1 - Math.pow(0.0015, dt);
      cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
    }
  }

  function SX(wx){ return (wx - cam.x) * VIEW.S; }
  function SY(wy){ return VIEW.h - (wy - cam.y) * VIEW.S; }

  function roundRect(c, x, y, w, h, r){
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  function starPath(c, x, y, r, inner, n, rot){
    c.beginPath();
    for(let i = 0; i < n * 2; i++){
      const a = (rot || 0) + i * Math.PI / n;
      const rr = i % 2 === 0 ? r : r * inner;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if(i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
  }

  // ---------- 배경 ----------
  function drawBackground(c, W, H){
    const z = ZONES[STAGE ? STAGE.zone : 0] || ZONES[0];
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, z.sky[0]); g.addColorStop(0.62, z.sky[1]); g.addColorStop(1, z.skyLo);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const S = VIEW.S, par = cam.x * S;
    if(z.theme === 'sky') drawSkyBg(c, W, H, par, S);
    else if(z.theme === 'factory') drawFactoryBg(c, W, H, par, S);
    else drawCastleBg(c, W, H, par, S);
  }
  function cloudPuff(c, x, y, r, col){
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, r, 0, 6.283); c.arc(x + r * 0.9, y + r * 0.18, r * 0.78, 0, 6.283);
    c.arc(x - r * 0.95, y + r * 0.2, r * 0.7, 0, 6.283); c.arc(x + r * 0.15, y - r * 0.45, r * 0.72, 0, 6.283);
    c.fill();
  }
  function drawSkyBg(c, W, H, par, S){
    // 해
    const sunX = W * 0.82 - (par * 0.04) % 60, sunY = H * 0.17;
    const sg = c.createRadialGradient(sunX, sunY, 4, sunX, sunY, S * 5.5);
    sg.addColorStop(0, 'rgba(255,246,190,0.95)'); sg.addColorStop(0.25, 'rgba(255,236,150,0.55)'); sg.addColorStop(1, 'rgba(255,236,150,0)');
    c.fillStyle = sg; c.fillRect(sunX - S * 6, sunY - S * 6, S * 12, S * 12);
    c.fillStyle = '#fff6c8'; c.beginPath(); c.arc(sunX, sunY, S * 0.85, 0, 6.283); c.fill();
    // 먼 구름
    for(let i = 0; i < 7; i++){
      const wx = i * 6.2 + hash(i * 3.1) * 3.0;
      const x = ((wx * S * 0.22 - par * 0.16) % (W + 400) + (W + 400)) % (W + 400) - 200;
      const y = H * (0.12 + hash(i * 5.3) * 0.4);
      cloudPuff(c, x, y, S * (0.7 + hash(i * 7.7) * 0.5), 'rgba(255,255,255,0.82)');
    }
    // 멀리 떠 있는 섬 실루엣
    for(let i = 0; i < 5; i++){
      const wx = i * 9.5 + 2.0;
      const x = ((wx * S * 0.5 - par * 0.38) % (W + 500) + (W + 500)) % (W + 500) - 250;
      const y = H * (0.34 + hash(i * 2.7) * 0.26);
      const w = S * (1.6 + hash(i * 4.4) * 1.4);
      c.fillStyle = 'rgba(130,196,255,0.55)';
      c.beginPath(); c.ellipse(x, y, w, S * 0.26, 0, 0, 6.283); c.fill();
      c.fillStyle = 'rgba(110,176,240,0.5)';
      c.beginPath(); c.moveTo(x - w * 0.72, y + S * 0.12); c.lineTo(x + w * 0.72, y + S * 0.12); c.lineTo(x + w * 0.18, y + S * 0.95); c.closePath(); c.fill();
      c.fillStyle = 'rgba(150,224,150,0.7)';
      c.beginPath(); c.ellipse(x, y - S * 0.05, w * 0.96, S * 0.15, 0, 0, 6.283); c.fill();
    }
    // 아래 구름 바다
    const cg = c.createLinearGradient(0, H * 0.72, 0, H);
    cg.addColorStop(0, 'rgba(255,255,255,0)'); cg.addColorStop(1, 'rgba(255,255,255,0.55)');
    c.fillStyle = cg; c.fillRect(0, H * 0.72, W, H * 0.28);
  }
  function drawFactoryBg(c, W, H, par, S){
    // 창문 불빛
    for(let i = 0; i < 8; i++){
      const wx = i * 5.0 + 1.2;
      const x = ((wx * S * 0.3 - par * 0.18) % (W + 300) + (W + 300)) % (W + 300) - 150;
      const y = H * (0.16 + hash(i * 9.1) * 0.2);
      const ww = S * 1.4, wh = S * 1.6;
      c.fillStyle = 'rgba(255,196,110,0.20)';
      roundRect(c, x, y, ww, wh, S * 0.16); c.fill();
      c.fillStyle = 'rgba(255,214,140,0.30)';
      c.fillRect(x + ww * 0.44, y, ww * 0.05, wh); c.fillRect(x, y + wh * 0.46, ww, wh * 0.05);
    }
    // 톱니바퀴 실루엣 (천천히 회전)
    function gear(x, y, r, teeth, ang, col){
      c.save(); c.translate(x, y); c.rotate(ang);
      c.fillStyle = col;
      c.beginPath();
      for(let i = 0; i < teeth * 2; i++){
        const a = i * Math.PI / teeth;
        const rr = i % 2 === 0 ? r : r * 0.84;
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        if(i === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.closePath(); c.fill();
      c.globalCompositeOperation = 'destination-out';
      c.beginPath(); c.arc(0, 0, r * 0.34, 0, 6.283); c.fill();
      c.globalCompositeOperation = 'source-over';
      c.restore();
    }
    for(let i = 0; i < 5; i++){
      const wx = i * 8.5 + 3.0;
      const x = ((wx * S * 0.45 - par * 0.3) % (W + 600) + (W + 600)) % (W + 600) - 300;
      const y = H * (0.36 + hash(i * 6.2) * 0.28);
      const r = S * (1.5 + hash(i * 2.2) * 1.2);
      gear(x, y, r, 10, worldT * 0.25 * (i % 2 ? -1 : 1) + i, 'rgba(24,34,54,0.55)');
    }
    // 파이프 라인
    c.fillStyle = 'rgba(20,30,48,0.5)';
    c.fillRect(0, H * 0.1, W, S * 0.34);
    c.fillRect(0, H * 0.1 + S * 0.34, W, S * 0.05);
    for(let i = 0; i < 9; i++){
      const x = ((i * 4.4 * S * 0.5 - par * 0.42) % (W + 200) + (W + 200)) % (W + 200) - 100;
      c.fillRect(x, H * 0.1 - S * 0.06, S * 0.3, S * 0.5);
    }
    // 바닥 안개
    const fg = c.createLinearGradient(0, H * 0.7, 0, H);
    fg.addColorStop(0, 'rgba(20,26,44,0)'); fg.addColorStop(1, 'rgba(16,20,36,0.55)');
    c.fillStyle = fg; c.fillRect(0, H * 0.7, W, H * 0.3);
  }
  function drawCastleBg(c, W, H, par, S){
    // 별
    for(let i = 0; i < 46; i++){
      const x = ((hash(i * 1.7) * (W + 200) - par * 0.06) % (W + 200) + (W + 200)) % (W + 200) - 100;
      const y = hash(i * 3.9) * H * 0.62;
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(worldT * (0.8 + hash(i) * 1.6) + i));
      c.fillStyle = 'rgba(255,244,214,' + (0.35 + tw * 0.6).toFixed(2) + ')';
      const r = (0.6 + hash(i * 5.5) * 1.5) * Math.max(0.7, S / 32);
      c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill();
    }
    // 달
    const mx = W * 0.8 - (par * 0.03) % 80, my = H * 0.2;
    const mg = c.createRadialGradient(mx, my, 4, mx, my, S * 5.0);
    mg.addColorStop(0, 'rgba(255,240,200,0.5)'); mg.addColorStop(0.3, 'rgba(220,190,255,0.24)'); mg.addColorStop(1, 'rgba(200,170,255,0)');
    c.fillStyle = mg; c.fillRect(mx - S * 5.5, my - S * 5.5, S * 11, S * 11);
    c.fillStyle = '#fdf3d6'; c.beginPath(); c.arc(mx, my, S * 1.05, 0, 6.283); c.fill();
    c.fillStyle = 'rgba(214,196,170,0.55)';
    c.beginPath(); c.arc(mx - S * 0.3, my - S * 0.2, S * 0.2, 0, 6.283); c.fill();
    c.beginPath(); c.arc(mx + S * 0.34, my + S * 0.28, S * 0.14, 0, 6.283); c.fill();
    // 성 실루엣 (탑들)
    for(let i = 0; i < 6; i++){
      const wx = i * 9.0 + 1.5;
      const x = ((wx * S * 0.42 - par * 0.28) % (W + 700) + (W + 700)) % (W + 700) - 350;
      const baseY = H * 0.86;
      const tw = S * (1.1 + hash(i * 3.3) * 0.8), th = H * (0.3 + hash(i * 7.1) * 0.24);
      c.fillStyle = 'rgba(30,22,70,0.72)';
      c.fillRect(x, baseY - th, tw, th);
      c.beginPath(); c.moveTo(x - tw * 0.16, baseY - th); c.lineTo(x + tw * 0.5, baseY - th - tw * 1.2); c.lineTo(x + tw * 1.16, baseY - th); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,206,120,0.85)';
      const wy = baseY - th + th * 0.22;
      c.fillRect(x + tw * 0.38, wy, tw * 0.24, tw * 0.38);
      c.fillStyle = 'rgba(255,206,120,0.5)';
      c.fillRect(x + tw * 0.38 - tw * 0.1, wy - tw * 0.04, tw * 0.44, tw * 0.06);
    }
    // 구름다리 안개
    const fg = c.createLinearGradient(0, H * 0.72, 0, H);
    fg.addColorStop(0, 'rgba(18,12,48,0)'); fg.addColorStop(1, 'rgba(14,10,40,0.6)');
    c.fillStyle = fg; c.fillRect(0, H * 0.72, W, H * 0.28);
  }

  // ---------- 2.5D 블록 ----------
  function drawBlock(c, x0, x1, top, thick, th, theme, opt){
    const S = VIEW.S;
    const X0 = SX(x0), X1 = SX(x1), YT = SY(top), YB = SY(top - thick);
    const DX = DEPTH_X * S, DY = DEPTH_Y * S;
    const minThick = Math.max(YB - YT, 2);
    // 오른쪽 옆면
    c.fillStyle = th.side;
    c.beginPath(); c.moveTo(X1, YT); c.lineTo(X1 + DX, YT - DY); c.lineTo(X1 + DX, YT + minThick - DY); c.lineTo(X1, YT + minThick); c.closePath(); c.fill();
    // 윗면
    c.fillStyle = th.top;
    c.beginPath(); c.moveTo(X0, YT); c.lineTo(X1, YT); c.lineTo(X1 + DX, YT - DY); c.lineTo(X0 + DX, YT - DY); c.closePath(); c.fill();
    // 윗면 하이라이트 라인
    c.fillStyle = th.topEdge;
    c.fillRect(X0, YT - Math.max(1.5, 0.045 * S), X1 - X0, Math.max(1.5, 0.045 * S));
    // 앞면
    const fg = c.createLinearGradient(0, YT, 0, Math.min(YB, YT + 3.2 * S));
    fg.addColorStop(0, th.front); fg.addColorStop(1, th.frontLo);
    c.fillStyle = fg;
    c.fillRect(X0, YT, X1 - X0, Math.max(0, YB - YT));
    // 앞면 디테일
    const seed = x0 * 7.3 + top * 3.1;
    if(theme === 'sky'){
      // 잔디 띠
      c.fillStyle = th.trim; c.fillRect(X0, YT, X1 - X0, 0.17 * S);
      c.fillStyle = th.topEdge; c.fillRect(X0, YT, X1 - X0, 0.035 * S);
      // 잔디 술
      c.fillStyle = th.trim;
      const n = Math.max(2, Math.floor((x1 - x0) / 0.8));
      for(let i = 0; i < n; i++){
        const gx = X0 + (i + 0.5) * (X1 - X0) / n + (hash(seed + i) - 0.5) * 6;
        const gh = (0.10 + hash(seed + i * 2.1) * 0.12) * S;
        c.beginPath(); c.moveTo(gx - 0.07 * S, YT); c.lineTo(gx, YT - gh); c.lineTo(gx + 0.07 * S, YT); c.closePath(); c.fill();
      }
      // 흙 점박이
      c.fillStyle = 'rgba(70,40,20,0.22)';
      const m = Math.max(3, Math.floor((x1 - x0) * (thick > 1 ? 2.2 : 1)));
      for(let i = 0; i < m; i++){
        const px = X0 + hash(seed + i * 3.7) * (X1 - X0);
        const py = YT + 0.35 * S + hash(seed + i * 5.9) * Math.max(0, Math.min(YB - YT - 0.45 * S, 2.2 * S));
        c.beginPath(); c.ellipse(px, py, (0.06 + hash(seed + i) * 0.07) * S, 0.045 * S, 0, 0, 6.283); c.fill();
      }
    } else if(theme === 'factory'){
      // 금속 상단 띠 + 리벳
      c.fillStyle = th.top; c.fillRect(X0, YT, X1 - X0, 0.10 * S);
      c.fillStyle = th.trim; c.fillRect(X0, YT + 0.10 * S, X1 - X0, Math.max(1.5, 0.04 * S));
      c.fillStyle = th.rivet;
      const n = Math.max(2, Math.floor((x1 - x0) / 1.1));
      for(let i = 0; i < n; i++){
        const px = X0 + (i + 0.5) * (X1 - X0) / n;
        c.beginPath(); c.arc(px, YT + 0.3 * S, Math.max(1.2, 0.05 * S), 0, 6.283); c.fill();
      }
      if(thick > 1){
        c.strokeStyle = 'rgba(0,0,0,0.22)'; c.lineWidth = Math.max(1, 0.03 * S);
        const rows = Math.min(3, Math.floor(thick / 1.0));
        for(let r = 1; r <= rows; r++){ c.beginPath(); c.moveTo(X0, YT + r * 1.0 * S); c.lineTo(X1, YT + r * 1.0 * S); c.stroke(); }
        const cols = Math.max(1, Math.floor((x1 - x0) / 2.2));
        for(let i = 1; i < cols; i++){
          const px = X0 + i * (X1 - X0) / cols;
          c.beginPath(); c.moveTo(px, YT + 0.16 * S); c.lineTo(px, YB); c.stroke();
        }
      }
    } else {
      // 성 돌벽 + 금장 테두리
      c.fillStyle = th.top; c.fillRect(X0, YT, X1 - X0, 0.09 * S);
      c.fillStyle = th.trim; c.fillRect(X0, YT + 0.09 * S, X1 - X0, Math.max(1.5, 0.035 * S));
      c.strokeStyle = 'rgba(0,0,0,0.24)'; c.lineWidth = Math.max(1, 0.03 * S);
      const rows = Math.max(1, Math.floor(Math.min(thick, 3) / 0.6));
      for(let r = 1; r <= rows; r++){ c.beginPath(); c.moveTo(X0, YT + 0.16 * S + r * 0.6 * S); c.lineTo(X1, YT + 0.16 * S + r * 0.6 * S); c.stroke(); }
      for(let i = 0; i < 9; i++){
        const px = X0 + hash(seed + i * 2.3) * (X1 - X0);
        const py = YT + hash(seed + i * 4.1) * Math.max(0, Math.min(YB - YT, 2.4 * S));
        c.fillStyle = 'rgba(255,255,255,0.14)';
        c.beginPath(); c.arc(px, py, Math.max(1, 0.035 * S), 0, 6.283); c.fill();
      }
    }
    // 외곽선
    c.strokeStyle = 'rgba(8,12,34,0.35)'; c.lineWidth = Math.max(1, 0.03 * S);
    c.strokeRect(X0, YT, X1 - X0, Math.max(0, YB - YT));
  }

  // ---------- 색깔 전선 ----------
  function drawWires(c){
    const st = STAGE, S = VIEW.S;
    st.wires.forEach(function(w){
      const p = plateById(st, w.from); if(!p) return;
      const t = entityById(st, w.kind, w.to); if(!t) return;
      const active = p.active;
      const col = PCOL[w.color] || '#fff';
      let tx, ty;
      if(w.kind === 'bridge'){ tx = (t.x0 + t.x1) / 2; ty = t.y + 0.6; }
      else if(w.kind === 'gate'){ tx = (t.x0 + t.x1) / 2; ty = t.y1 - 0.5; }
      else { tx = t.x + t.w / 2; ty = t.y + 0.5; }
      const px = (p.x0 + p.x1) / 2, py = (p.curY !== undefined ? p.curY : p.y) + 0.25;
      const X0 = SX(px), Y0 = SY(py), X1 = SX(tx), Y1 = SY(ty);
      const midY = Math.min(Y0, Y1) - 0.9 * S;
      c.save();
      c.globalAlpha = active ? 0.85 : 0.32;
      c.strokeStyle = col; c.lineWidth = Math.max(1.4, (active ? 0.075 : 0.05) * S);
      c.lineCap = 'round'; c.lineJoin = 'round';
      if(active){ c.shadowColor = col; c.shadowBlur = 0.5 * S; }
      c.setLineDash(active ? [0.34 * S, 0.24 * S] : [0.12 * S, 0.3 * S]);
      c.lineDashOffset = active ? -worldT * 2.4 * S : 0;
      c.beginPath();
      c.moveTo(X0, Y0);
      c.bezierCurveTo(X0 + (X1 - X0) * 0.1, midY, X1 - (X1 - X0) * 0.1, midY, X1, Y1);
      c.stroke();
      c.restore();
    });
  }

  // ---------- 다리 (브리지) ----------
  function drawBridge(c, b){
    const S = VIEW.S;
    const th = THEME[STAGE.zone === 0 ? 'sky' : (STAGE.zone === 1 ? 'factory' : 'castle')];
    const col = PCOL[b.color] || '#ffd76a';
    const X0 = SX(b.x0), X1 = SX(b.x1), YT = SY(b.y);
    const DX = DEPTH_X * S, DY = DEPTH_Y * S, HT = Math.max(3, b.th * S);
    if(b.openT <= 0.02){
      // 나타날 자리 점선 미리보기
      c.save();
      c.globalAlpha = 0.42;
      c.strokeStyle = col; c.lineWidth = Math.max(1.4, 0.055 * S); c.setLineDash([0.3 * S, 0.26 * S]);
      c.lineDashOffset = -worldT * 0.5 * S;
      roundRect(c, X0, YT - HT * 0.5, X1 - X0, HT, HT * 0.4); c.stroke();
      c.fillStyle = rgba(col, 0.10); c.fill();
      c.restore();
      return;
    }
    const t = b.openT;
    const h = HT * Math.min(1, 0.4 + t * 0.6);
    c.save();
    // 발광
    c.globalAlpha = 0.35 * t;
    c.fillStyle = col;
    roundRect(c, X0 - 0.16 * S, YT - h - 0.16 * S, X1 - X0 + 0.32 * S, h + 0.32 * S, 0.2 * S); c.fill();
    c.globalAlpha = t;
    // 옆면(두께)
    c.fillStyle = shade(col, -0.35);
    c.beginPath(); c.moveTo(X1, YT); c.lineTo(X1 + DX, YT - DY); c.lineTo(X1 + DX, YT - DY + h); c.lineTo(X1, YT + h); c.closePath(); c.fill();
    // 윗면
    c.fillStyle = shade(col, 0.45);
    c.beginPath(); c.moveTo(X0, YT); c.lineTo(X1, YT); c.lineTo(X1 + DX, YT - DY); c.lineTo(X0 + DX, YT - DY); c.closePath(); c.fill();
    // 앞면
    const g = c.createLinearGradient(0, YT, 0, YT + h);
    g.addColorStop(0, shade(col, 0.1)); g.addColorStop(1, shade(col, -0.25));
    c.fillStyle = g; c.fillRect(X0, YT, X1 - X0, h);
    // plank 선
    c.strokeStyle = 'rgba(255,255,255,0.42)'; c.lineWidth = Math.max(1, 0.03 * S);
    const n = Math.max(1, Math.round((b.x1 - b.x0) / 0.9));
    for(let i = 1; i < n; i++){
      const px = X0 + i * (X1 - X0) / n;
      c.beginPath(); c.moveTo(px, YT + 2); c.lineTo(px, YT + h - 2); c.stroke();
    }
    // 흐르는 화살표
    c.fillStyle = 'rgba(255,255,255,0.75)';
    const dir = (Math.floor(worldT * 2) % 2 === 0) ? 1 : -1;
    for(let i = 0; i < Math.max(1, Math.floor((X1 - X0) / (S * 2.2))); i++){
      const ax = X0 + ((i * 2.2 * S + ((worldT * 1.6 * S * dir) % (2.2 * S))) % Math.max(1, X1 - X0));
      const ay = YT + h * 0.5;
      c.beginPath(); c.moveTo(ax, ay - 0.11 * S); c.lineTo(ax + 0.16 * S * dir, ay); c.lineTo(ax, ay + 0.11 * S); c.closePath(); c.fill();
    }
    // 윗면 하이라이트
    c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(X0, YT - Math.max(1.5, 0.04 * S), X1 - X0, Math.max(1.5, 0.04 * S));
    c.strokeStyle = 'rgba(8,10,30,0.35)'; c.lineWidth = Math.max(1, 0.028 * S);
    c.strokeRect(X0, YT, X1 - X0, h);
    // 양 끝 기둥 불빛
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.beginPath(); c.arc(X0, YT, 0.07 * S, 0, 6.283); c.fill();
    c.beginPath(); c.arc(X1, YT, 0.07 * S, 0, 6.283); c.fill();
    c.restore();
  }

  // ---------- 문 (게이트) ----------
  function gateColors(g){
    if(g.color === 'dual'){
      const p0 = plateById(STAGE, g.plateIds[0]), p1 = plateById(STAGE, g.plateIds[1]);
      return [PCOL[p0 ? p0.color : 'pink'] || '#ff5fa8', PCOL[p1 ? p1.color : 'gold'] || '#ffcc4d'];
    }
    return [PCOL[g.color] || '#ff5fa8'];
  }
  function drawGate(c, g){
    const S = VIEW.S;
    const cols = gateColors(g);
    const X0 = SX(g.x0), X1 = SX(g.x1), YT = SY(g.y1), YB = SY(g.y0);
    const open = g.openT;
    // 위쪽 이미터
    c.fillStyle = '#27304d';
    roundRect(c, X0 - 0.1 * S, YT - 0.3 * S, (X1 - X0) + 0.2 * S, 0.34 * S, 0.08 * S); c.fill();
    c.fillStyle = '#4a5a86';
    roundRect(c, X0 - 0.04 * S, YT - 0.26 * S, (X1 - X0) + 0.08 * S, 0.1 * S, 0.04 * S); c.fill();
    // 아래쪽 이미터
    c.fillStyle = '#27304d';
    roundRect(c, X0 - 0.12 * S, YB - 0.06 * S, (X1 - X0) + 0.24 * S, 0.2 * S, 0.06 * S); c.fill();
    // 레이저 장막 (openT 만큼 위로 말려 올라감)
    const fieldTop = YT, fieldBot = YB - open * (YB - YT);
    if(fieldBot - fieldTop > 2){
      c.save();
      const cA = cols[0], cB = cols[1] || cols[0];
      const grd = c.createLinearGradient(X0, 0, X1, 0);
      grd.addColorStop(0, cA); grd.addColorStop(0.5, cB); grd.addColorStop(1, cA);
      c.globalAlpha = 0.30 + 0.1 * Math.sin(worldT * 6);
      c.fillStyle = grd; c.fillRect(X0 - 0.22 * S, fieldTop, (X1 - X0) + 0.44 * S, fieldBot - fieldTop);
      c.globalAlpha = 0.95;
      c.shadowColor = cA; c.shadowBlur = 0.7 * S;
      c.fillStyle = grd; c.fillRect(X0, fieldTop, X1 - X0, fieldBot - fieldTop);
      c.shadowBlur = 0;
      // 스캔 라인
      c.globalAlpha = 0.55; c.strokeStyle = '#ffffff'; c.lineWidth = Math.max(1, 0.03 * S);
      const step = 0.55 * S, off = (worldT * 1.4 * S) % step;
      for(let y = fieldTop + off; y < fieldBot; y += step){
        c.beginPath(); c.moveTo(X0 + 2, y); c.lineTo(X1 - 2, y); c.stroke();
      }
      // 양쪽 레일
      c.globalAlpha = 1; c.fillStyle = '#ffffff';
      c.fillRect(X0 - 0.05 * S, fieldTop, Math.max(1.5, 0.05 * S), fieldBot - fieldTop);
      c.fillRect(X1, fieldTop, Math.max(1.5, 0.05 * S), fieldBot - fieldTop);
      // 말려 올라가는 끝단 불빛
      c.fillStyle = cB;
      roundRect(c, X0 - 0.1 * S, fieldBot - 0.07 * S, (X1 - X0) + 0.2 * S, 0.14 * S, 0.07 * S); c.fill();
      c.restore();
    } else if(open >= 1){
      // 열림 표시: 위쪽 이미터 불빛
      c.save(); c.globalAlpha = 0.9; c.fillStyle = cols[1] || cols[0];
      roundRect(c, X0, YT - 0.08 * S, X1 - X0, 0.08 * S, 0.04 * S); c.fill();
      c.globalAlpha = 0.35 + 0.25 * Math.sin(worldT * 5); c.fillStyle = cols[0];
      roundRect(c, X0 - 0.12 * S, YB - 0.06 * S, (X1 - X0) + 0.24 * S, 0.12 * S, 0.06 * S); c.fill();
      c.restore();
    }
    // 자물쇠 표시 (양쪽 동시 잠금형)
    if(g.latchOnAll && !g.latched){
      const cx = (X0 + X1) / 2, cy = (YT + YB) / 2;
      c.save();
      c.fillStyle = 'rgba(10,14,36,0.72)';
      roundRect(c, cx - 0.52 * S, cy - 0.3 * S, 1.04 * S, 0.6 * S, 0.2 * S); c.fill();
      c.fillStyle = '#ffe9a8'; c.font = '800 ' + (0.34 * S).toFixed(1) + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('🔒', cx, cy + 0.02 * S);
      c.restore();
    }
  }

  // ---------- 무게 버튼 (플레이트) ----------
  function drawPlate(c, p){
    const S = VIEW.S;
    const col = PCOL[p.color] || '#ffd76a';
    const py = p.curY !== undefined ? p.curY : p.y;
    const X0 = SX(p.x0), X1 = SX(p.x1), YT = SY(py);
    const h = 0.17 * S * (p.active ? 0.72 : 1);
    c.save();
    // 발광
    if(p.active || p.latched){
      c.globalAlpha = 0.35 + 0.15 * Math.sin(worldT * 6);
      c.fillStyle = col;
      roundRect(c, X0 - 0.16 * S, YT - 0.18 * S, X1 - X0 + 0.32 * S, h + 0.3 * S, 0.16 * S); c.fill();
      c.globalAlpha = 1;
    }
    // 받침
    c.fillStyle = shade(col, -0.45);
    roundRect(c, X0 - 0.06 * S, YT - 0.03 * S, X1 - X0 + 0.12 * S, h + 0.06 * S, 0.07 * S); c.fill();
    // 버튼 윗면
    const g = c.createLinearGradient(0, YT, 0, YT + h);
    g.addColorStop(0, shade(col, p.active ? 0.55 : 0.2)); g.addColorStop(1, shade(col, p.active ? 0.05 : -0.25));
    c.fillStyle = g;
    roundRect(c, X0, YT - 0.03 * S, X1 - X0, h, 0.06 * S); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = Math.max(1, 0.03 * S);
    c.beginPath(); c.moveTo(X0 + 0.08 * S, YT + 0.015 * S); c.lineTo(X1 - 0.08 * S, YT + 0.015 * S); c.stroke();
    c.strokeStyle = 'rgba(8,10,30,0.42)'; c.lineWidth = Math.max(1, 0.028 * S);
    roundRect(c, X0 - 0.06 * S, YT - 0.03 * S, X1 - X0 + 0.12 * S, h + 0.06 * S, 0.07 * S); c.stroke();
    // 표식: ▼ 또는 자물쇠/핀
    const cx = (X0 + X1) / 2, cy = YT + h * 0.48;
    c.fillStyle = p.active ? '#ffffff' : 'rgba(255,255,255,0.85)';
    c.font = '900 ' + (0.27 * S).toFixed(1) + 'px system-ui, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(p.latch ? (p.latched ? '★' : '✦') : (p.active ? '▼' : '▽'), cx, cy + 0.01 * S);
    // 래치 링 펄스
    if(p.latched){
      const pr = (worldT * 1.1) % 1;
      c.globalAlpha = (1 - pr) * 0.5;
      c.strokeStyle = col; c.lineWidth = Math.max(1.5, 0.06 * S);
      c.beginPath(); c.arc(cx, cy, (0.5 + pr * 1.1) * S, 0, 6.283); c.stroke();
    }
    c.restore();
  }

  // ---------- 리프트 ----------
  function drawLift(c, l){
    const S = VIEW.S, th = THEME[STAGE.zone === 0 ? 'sky' : (STAGE.zone === 1 ? 'factory' : 'castle')];
    const col = PCOL.violet || '#b07cff';
    const X0 = SX(l.x), X1 = SX(l.x + l.w);
    const YB = SY(l.yBottom), YT = SY(l.yTop), YP = SY(l.y);
    // 레일
    c.save();
    c.strokeStyle = 'rgba(190,160,255,0.4)'; c.lineWidth = Math.max(1.5, 0.05 * S); c.setLineDash([0.3 * S, 0.22 * S]);
    c.beginPath(); c.moveTo(X0 + 0.06 * S, YB + 0.1 * S); c.lineTo(X0 + 0.06 * S, YT - 0.1 * S); c.stroke();
    c.beginPath(); c.moveTo(X1 - 0.06 * S, YB + 0.1 * S); c.lineTo(X1 - 0.06 * S, YT - 0.1 * S); c.stroke();
    c.setLineDash([]);
    // 상단 도르래
    c.fillStyle = '#3a3560';
    roundRect(c, X0 - 0.1 * S, YT - 0.22 * S, (X1 - X0) + 0.2 * S, 0.22 * S, 0.07 * S); c.fill();
    c.fillStyle = col; c.beginPath(); c.arc((X0 + X1) / 2, YT - 0.1 * S, 0.07 * S, 0, 6.283); c.fill();
    // 케이블
    c.strokeStyle = 'rgba(230,220,255,0.6)'; c.lineWidth = Math.max(1.2, 0.035 * S);
    c.beginPath(); c.moveTo(X0 + 0.35 * S, YT - 0.08 * S); c.lineTo(X0 + 0.35 * S, YP); c.stroke();
    c.beginPath(); c.moveTo(X1 - 0.35 * S, YT - 0.08 * S); c.lineTo(X1 - 0.35 * S, YP); c.stroke();
    // 플랫폼 (2.5D)
    const DX = DEPTH_X * S, DY = DEPTH_Y * S, HT = 0.28 * S;
    c.fillStyle = shade('#8a6ad0', -0.4);
    c.beginPath(); c.moveTo(X1, YP); c.lineTo(X1 + DX, YP - DY); c.lineTo(X1 + DX, YP - DY + HT); c.lineTo(X1, YP + HT); c.closePath(); c.fill();
    c.fillStyle = shade(col, 0.55);
    c.beginPath(); c.moveTo(X0, YP); c.lineTo(X1, YP); c.lineTo(X1 + DX, YP - DY); c.lineTo(X0 + DX, YP - DY); c.closePath(); c.fill();
    const g = c.createLinearGradient(0, YP, 0, YP + HT);
    g.addColorStop(0, '#b896ff'); g.addColorStop(1, '#6a4cc0');
    c.fillStyle = g; c.fillRect(X0, YP, X1 - X0, HT);
    c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillRect(X0, YP - Math.max(1.5, 0.04 * S), X1 - X0, Math.max(1.5, 0.04 * S));
    c.strokeStyle = 'rgba(8,10,30,0.4)'; c.lineWidth = Math.max(1, 0.03 * S);
    c.strokeRect(X0, YP, X1 - X0, HT);
    // 위아래 화살표
    const bob = Math.sin(worldT * 5) * 0.06 * S;
    c.fillStyle = 'rgba(255,255,255,0.9)';
    const cx = (X0 + X1) / 2 + DX * 0.3;
    c.beginPath(); c.moveTo(cx, YP + 0.06 * S + bob); c.lineTo(cx - 0.13 * S, YP + 0.22 * S + bob); c.lineTo(cx + 0.13 * S, YP + 0.22 * S + bob); c.closePath(); c.fill();
    // 모드 표시
    c.fillStyle = '#fff'; c.font = '800 ' + (0.24 * S).toFixed(1) + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(l.mode === 'auto' ? '↕' : '▲', (X0 + X1) / 2, YP - 0.28 * S);
    c.restore();
  }

  // ---------- 크레인(무버) ----------
  function drawMover(c, m){
    const S = VIEW.S;
    const X0 = SX(m.cx - m.w / 2), X1 = SX(m.cx + m.w / 2), YP = SY(m.y);
    const DX = DEPTH_X * S, DY = DEPTH_Y * S, HT = 0.28 * S;
    c.save();
    // 케이블: 화면 위쪽에서 내려온다
    const topY = -20;
    c.strokeStyle = 'rgba(255,220,140,0.75)'; c.lineWidth = Math.max(1.6, 0.055 * S);
    const cx = (X0 + X1) / 2;
    c.beginPath(); c.moveTo(cx, topY); c.lineTo(cx, YP - 0.08 * S); c.stroke();
    c.strokeStyle = 'rgba(40,48,70,0.6)'; c.lineWidth = Math.max(1, 0.02 * S);
    c.beginPath(); c.moveTo(cx + 2, topY); c.lineTo(cx + 2, YP - 0.08 * S); c.stroke();
    // 고리
    c.fillStyle = '#ffcf4d'; c.beginPath(); c.arc(cx, YP - 0.08 * S, 0.11 * S, 0, 6.283); c.fill();
    c.fillStyle = '#3a3140'; c.beginPath(); c.arc(cx, YP - 0.08 * S, 0.05 * S, 0, 6.283); c.fill();
    // 플랫폼
    c.fillStyle = '#8a6a2c';
    c.beginPath(); c.moveTo(X1, YP); c.lineTo(X1 + DX, YP - DY); c.lineTo(X1 + DX, YP - DY + HT); c.lineTo(X1, YP + HT); c.closePath(); c.fill();
    c.fillStyle = '#ffe2a0';
    c.beginPath(); c.moveTo(X0, YP); c.lineTo(X1, YP); c.lineTo(X1 + DX, YP - DY); c.lineTo(X0 + DX, YP - DY); c.closePath(); c.fill();
    const g = c.createLinearGradient(0, YP, 0, YP + HT);
    g.addColorStop(0, '#ffc24d'); g.addColorStop(1, '#a86c1c');
    c.fillStyle = g; c.fillRect(X0, YP, X1 - X0, HT);
    // 위험 줄무늬
    c.save();
    c.beginPath(); c.rect(X0, YP + HT * 0.45, X1 - X0, HT * 0.32); c.clip();
    c.fillStyle = '#3a2a10';
    for(let x = X0 - HT; x < X1 + HT; x += 0.36 * S){ c.beginPath(); c.moveTo(x, YP + HT); c.lineTo(x + 0.18 * S, YP + HT); c.lineTo(x + 0.18 * S + HT, YP + HT * 0.45); c.lineTo(x + HT, YP + HT * 0.45); c.closePath(); c.fill(); }
    c.restore();
    c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillRect(X0, YP - Math.max(1.5, 0.04 * S), X1 - X0, Math.max(1.5, 0.04 * S));
    c.strokeStyle = 'rgba(8,10,30,0.45)'; c.lineWidth = Math.max(1, 0.03 * S);
    c.strokeRect(X0, YP, X1 - X0, HT);
    c.restore();
  }

  // ---------- 시소 ----------
  function drawSeesaw(c, sw){
    const S = VIEW.S;
    const maxAngle = Math.asin(clamp(sw.drop / sw.hw, 0, 0.9));
    const CX = SX(sw.cx), CY = SY(sw.cy);
    // 받침대
    c.save();
    c.fillStyle = '#5a4a3a';
    c.beginPath();
    c.moveTo(CX - 0.5 * S, SY(0)); c.lineTo(CX + 0.5 * S, SY(0)); c.lineTo(CX + 0.12 * S, CY + 0.12 * S); c.lineTo(CX - 0.12 * S, CY + 0.12 * S); c.closePath(); c.fill();
    c.fillStyle = '#7a6550';
    c.beginPath(); c.moveTo(CX - 0.5 * S, SY(0)); c.lineTo(CX - 0.1 * S, CY + 0.12 * S); c.lineTo(CX - 0.12 * S, CY + 0.12 * S); c.closePath(); c.fill();
    c.fillStyle = '#ffd76a'; c.beginPath(); c.arc(CX, CY + 0.1 * S, 0.12 * S, 0, 6.283); c.fill();
    c.fillStyle = '#5a4a3a'; c.beginPath(); c.arc(CX, CY + 0.1 * S, 0.05 * S, 0, 6.283); c.fill();
    // 판자
    c.translate(CX, CY);
    c.rotate(sw.t * maxAngle);
    const HW = sw.hw * S, TH = 0.26 * S;
    const g = c.createLinearGradient(0, 0, 0, TH);
    g.addColorStop(0, '#ffe6a8'); g.addColorStop(1, '#c9833a');
    c.fillStyle = g;
    roundRect(c, -HW, 0, HW * 2, TH, TH * 0.42); c.fill();
    c.strokeStyle = 'rgba(70,40,10,0.55)'; c.lineWidth = Math.max(1.2, 0.035 * S);
    roundRect(c, -HW, 0, HW * 2, TH, TH * 0.42); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(-HW + TH * 0.4, 0, HW * 2 - TH * 0.8, Math.max(1.4, 0.035 * S));
    // 양 끝 표시
    c.fillStyle = '#ff5fa8'; c.beginPath(); c.arc(-HW + TH * 0.55, TH * 0.5, TH * 0.26, 0, 6.283); c.fill();
    c.fillStyle = '#35e0ff'; c.beginPath(); c.arc(HW - TH * 0.55, TH * 0.5, TH * 0.26, 0, 6.283); c.fill();
    const ay = TH * 0.5;
    c.fillStyle = 'rgba(60,36,10,0.5)';
    [-1, 1].forEach(function(sd){
      const ax = sd * HW * 0.45;
      c.beginPath(); c.moveTo(ax, ay - 0.09 * S); c.lineTo(ax + 0.1 * S, ay); c.lineTo(ax, ay + 0.09 * S); c.lineTo(ax - 0.1 * S, ay); c.closePath(); c.fill();
    });
    // 판자 옆면 두께
    c.fillStyle = 'rgba(90,50,20,0.45)';
    c.fillRect(-HW + TH * 0.3, TH, HW * 2 - TH * 0.6, Math.max(2, 0.08 * S));
    c.restore();
  }

  // ---------- 결승 패드 ----------
  function drawFinish(c, f){
    const S = VIEW.S;
    const X0 = SX(f.x0), X1 = SX(f.x1), YT = SY(f.y);
    const both = f.onA && f.onB;
    c.save();
    // 발광
    c.globalAlpha = 0.30 + 0.12 * Math.sin(worldT * 4);
    c.fillStyle = '#ffd76a';
    roundRect(c, X0 - 0.25 * S, YT - 0.4 * S, X1 - X0 + 0.5 * S, 0.75 * S, 0.24 * S); c.fill();
    c.globalAlpha = 1;
    // 받침
    const g = c.createLinearGradient(0, YT, 0, YT + 0.22 * S);
    g.addColorStop(0, '#fff0b0'); g.addColorStop(1, '#e0a02c');
    c.fillStyle = g;
    roundRect(c, X0, YT - 0.06 * S, X1 - X0, 0.24 * S, 0.08 * S); c.fill();
    c.strokeStyle = 'rgba(110,60,0,0.55)'; c.lineWidth = Math.max(1.2, 0.035 * S);
    roundRect(c, X0, YT - 0.06 * S, X1 - X0, 0.24 * S, 0.08 * S); c.stroke();
    // 두 자리 슬롯 (나·짝꿍)
    const cy = YT - 0.5 * S;
    const slots = [
      { x: SX(f.cx - Math.min(0.85, f.w * 0.24)), on: f.onA, col: '#ff5fa8' },
      { x: SX(f.cx + Math.min(0.85, f.w * 0.24)), on: f.onB, col: '#2fc7bd' }
    ];
    slots.forEach(function(s){
      c.globalAlpha = s.on ? 1 : 0.55;
      c.strokeStyle = s.col; c.lineWidth = Math.max(1.6, 0.07 * S); c.setLineDash(s.on ? [] : [0.14 * S, 0.12 * S]);
      c.beginPath(); c.arc(s.x, cy, 0.34 * S, 0, 6.283); c.stroke();
      c.setLineDash([]);
      if(s.on){ c.fillStyle = s.col; c.globalAlpha = 0.55 + 0.2 * Math.sin(worldT * 8); c.beginPath(); c.arc(s.x, cy, 0.3 * S, 0, 6.283); c.fill(); }
      c.globalAlpha = 1;
      c.fillStyle = '#fff'; c.beginPath(); c.arc(s.x, cy, 0.07 * S, 0, 6.283); c.fill();
    });
    // 가운데 별
    const sx0 = SX(f.cx), sy0 = cy - (both ? 0.1 * S : 0);
    c.fillStyle = both ? '#ffffff' : '#ffe9a8';
    starPath(c, sx0, sy0, (both ? 0.30 : 0.22) * S, 0.5, 5, -Math.PI / 2 + Math.sin(worldT * 2) * 0.2); c.fill();
    c.strokeStyle = 'rgba(120,70,0,0.5)'; c.lineWidth = Math.max(1, 0.03 * S); c.stroke();
    // '결승' 라벨
    c.fillStyle = 'rgba(80,44,0,0.85)'; c.font = '900 ' + (0.24 * S).toFixed(1) + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('결승', sx0, YT + 0.10 * S);
    c.restore();
  }

  // ---------- 안내판(힌트) ----------
  function drawHint(c){
    if(!STAGE || !STAGE.hint) return;
    if(G.state !== 'playing' && G.state !== 'clearing') return;
    const W = VIEW.w, S = VIEW.S;
    const strong = bannerT > 0 ? 1 : 0.9;
    const pop = bannerT > 0 ? Math.min(1, (3.2 - bannerT) * 6) : 1;
    c.save();
    c.globalAlpha = strong;
    c.font = '800 ' + Math.max(11, Math.min(14, 0.4 * S)).toFixed(1) + 'px system-ui, sans-serif';
    const txt = '💡 ' + STAGE.hint;
    const tw = Math.min(W - 90, c.measureText(txt).width + 52);
    const hh = Math.max(30, 0.92 * S);
    const x = (W - tw) / 2, y = (ORIENT.land ? 62 : 126) - (1 - pop) * 6;
    c.fillStyle = 'rgba(12,20,48,0.78)';
    roundRect(c, x, y, tw, hh, hh / 2); c.fill();
    c.strokeStyle = 'rgba(255,214,120,' + (bannerT > 0 ? 0.85 : 0.35) + ')'; c.lineWidth = 1.5;
    roundRect(c, x, y, tw, hh, hh / 2); c.stroke();
    c.fillStyle = '#fff7e0'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(txt, W / 2, y + hh / 2 + 1, tw - 24);
    c.restore();
  }

  // ---------- 캐릭터 ----------
  let buddyTagT = 0;
  function drawChar(c, ch, i){
    const S = VIEW.S;
    const X = SX(ch.x), Y = SY(ch.y);
    const isBuddy = i === BUDDY;
    const drawS = S * (CFG.H / 2.1) * (isBuddy ? 0.955 : 1.0);
    const isActive = i === G.active && G.state !== 'title';
    // 그림자
    c.save();
    c.fillStyle = 'rgba(10,18,46,0.26)';
    c.beginPath(); c.ellipse(X, Y + 0.03 * S, 0.44 * S, 0.13 * S, 0, 0, 6.283); c.fill();
    // 활성 캐릭터 발밑 링
    if(isActive){
      const pr = (worldT * 1.3) % 1;
      c.strokeStyle = 'rgba(255,215,106,' + (0.85 * (1 - pr)).toFixed(2) + ')'; c.lineWidth = Math.max(1.5, 0.06 * S);
      c.beginPath(); c.ellipse(X, Y + 0.03 * S, (0.45 + pr * 0.5) * S, (0.13 + pr * 0.15) * S, 0, 0, 6.283); c.stroke();
      c.strokeStyle = 'rgba(255,215,106,0.75)'; c.lineWidth = Math.max(1.5, 0.05 * S);
      c.beginPath(); c.ellipse(X, Y + 0.03 * S, 0.5 * S, 0.16 * S, 0, 0, 6.283); c.stroke();
    }
    c.restore();
    // 몸
    let pose;
    if(!ch.grounded) pose = { mode: 'air', vy: ch.vy };
    else if(Math.abs(ch.vx) > 0.6) pose = { mode: 'run', run: ch.run };
    else pose = { mode: 'idle', t: worldT + i * 1.7 };
    c.save();
    c.translate(X, Y);
    if(ch.landT > 0){ const k = ch.landT / 0.18; c.scale(1 + 0.10 * k, 1 - 0.12 * k); }
    if(ch.jumpPop > 0){ c.scale(1 - 0.05 * ch.jumpPop, 1 + 0.08 * ch.jumpPop); }
    drawAvatarBody(c, drawS, ch.dir, pose, isBuddy ? BUDDY_AV : avatar);
    // 짝꿍 전용: 별 안테나 + 가슴 별 배지
    if(isBuddy){
      const bobA = Math.sin(worldT * 3.2) * 0.05;
      c.strokeStyle = '#f6e7b0'; c.lineWidth = Math.max(1.5, 0.045 * drawS);
      c.beginPath(); c.moveTo(0, -2.06 * drawS); c.lineTo(0.06 * drawS, -(2.42 + bobA) * drawS); c.stroke();
      c.fillStyle = '#ffe066';
      c.shadowColor = 'rgba(255,220,90,0.9)'; c.shadowBlur = 0.5 * drawS;
      starPath(c, 0.06 * drawS, -(2.52 + bobA) * drawS, 0.19 * drawS, 0.46, 5, -Math.PI / 2 + worldT * 1.2); c.fill();
      c.shadowBlur = 0;
      c.strokeStyle = 'rgba(120,80,0,0.5)'; c.lineWidth = Math.max(1, 0.022 * drawS); c.stroke();
      // 가슴 별 배지
      c.fillStyle = '#fff7cf';
      starPath(c, 0, -1.13 * drawS, 0.115 * drawS, 0.46, 5, -Math.PI / 2); c.fill();
    }
    c.restore();

    // 이름표
    const topPx = Y - 2.1 * drawS - (isBuddy ? 0.5 * drawS : 0.05 * drawS) - 8;
    const label = isBuddy ? '짝꿍' : '나';
    const chipCol = isBuddy ? '39,191,182' : '255,95,168';
    c.save();
    c.font = '800 ' + Math.max(10, Math.min(13, 0.36 * S)).toFixed(1) + 'px system-ui, sans-serif';
    const tw = c.measureText(label).width + (isActive ? 22 : 14);
    const th = Math.max(17, 0.56 * S);
    const bx = X - tw / 2, by = topPx - th;
    c.globalAlpha = isActive ? 1 : 0.9;
    c.fillStyle = 'rgba(' + chipCol + ',' + (isActive ? 0.96 : 0.78) + ')';
    roundRect(c, bx, by, tw, th, th / 2); c.fill();
    if(isActive){
      c.strokeStyle = '#ffe066'; c.lineWidth = Math.max(1.5, 0.05 * S);
      roundRect(c, bx, by, tw, th, th / 2); c.stroke();
      // 꼬리
      c.fillStyle = 'rgba(' + chipCol + ',0.96)';
      c.beginPath(); c.moveTo(X - 5, by + th - 1); c.lineTo(X, by + th + 5); c.lineTo(X + 5, by + th - 1); c.closePath(); c.fill();
      // ▼ 바운스
      const bb = Math.sin(worldT * 7) * 3;
      c.fillStyle = '#ffe066';
      c.beginPath(); c.moveTo(X - 6, by - 9 + bb); c.lineTo(X + 6, by - 9 + bb); c.lineTo(X, by - 1 + bb); c.closePath(); c.fill();
    } else if(G.follow && G.state !== 'title'){
      c.fillStyle = '#fff'; c.font = '700 ' + Math.max(9, Math.min(11, 0.3 * S)).toFixed(1) + 'px system-ui, sans-serif';
      c.fillText('🔗', bx + 5, by + th * 0.72);
    }
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(label, X + (isActive ? 0 : (G.follow && G.state !== 'title' ? 5 : 0)), by + th / 2 + 0.5);
    c.restore();
  }

  function drawParticles(c){
    const S = VIEW.S;
    particles.forEach(function(p){
      const a = clamp(p.life / p.max, 0, 1);
      const X = SX(p.x), Y = SY(p.y);
      c.save();
      c.globalAlpha = Math.min(1, a * 1.6);
      c.translate(X, Y); c.rotate(p.rot);
      c.fillStyle = p.color;
      const sz = p.size * S;
      if(p.kind === 'confetti') c.fillRect(-sz, -sz * 0.55, sz * 2, sz * 1.1);
      else { c.beginPath(); c.arc(0, 0, sz * 0.7, 0, 6.283); c.fill(); }
      c.restore();
    });
  }

  // ---------- 한 프레임 그리기 ----------
  function render(){
    const c = ctx, W = VIEW.w, H = VIEW.h, S = VIEW.S;
    c.setTransform(VIEW.dpr, 0, 0, VIEW.dpr, 0, 0);
    if(!STAGE){ c.fillStyle = '#0c1430'; c.fillRect(0, 0, W, H); return; }
    drawBackground(c, W, H);
    const theme = STAGE.zone === 0 ? 'sky' : (STAGE.zone === 1 ? 'factory' : 'castle');
    const th = THEME[theme];
    // 세로 무대에서는 아래쪽에 구름/안개 띠
    drawWires(c);
    // 고체 블록
    STAGE.solids.forEach(function(s){
      drawBlock(c, s.x0, s.x1, s.top, s.h, th, theme);
    });
    // 리프트 · 크레인 · 시소
    STAGE.seesaws.forEach(function(sw){ drawSeesaw(c, sw); });
    STAGE.lifts.forEach(function(l){ drawLift(c, l); });
    STAGE.movers.forEach(function(m){ drawMover(c, m); });
    // 다리 · 문
    STAGE.bridges.forEach(function(b){ drawBridge(c, b); });
    STAGE.gates.forEach(function(g){ drawGate(c, g); });
    // 버튼 (리프트 위 버튼은 리프트 위에)
    STAGE.plates.forEach(function(p){ if(!p.onLift) drawPlate(c, p); });
    STAGE.lifts.forEach(function(l){
      STAGE.plates.forEach(function(p){ if(p.onLift === l.id) drawPlate(c, p); });
    });
    // 결승 패드
    if(STAGE.finish) drawFinish(c, STAGE.finish);
    // 캐릭터 (활성 캐릭터를 위에)
    if(G.active === 0){ drawChar(c, chars[1], 1); drawChar(c, chars[0], 0); }
    else { drawChar(c, chars[0], 0); drawChar(c, chars[1], 1); }
    drawParticles(c);
    // 안내판
    drawHint(c);
    // 화면 효과: 떨어짐 플래시
    if(G.failFlash > 0.01){
      c.fillStyle = 'rgba(255,255,255,' + (G.failFlash * 1.4).toFixed(2) + ')';
      c.fillRect(0, 0, W, H);
    }
    // 스테이지 클리어 골든 비네트
    if(G.state === 'clearing'){
      const a = Math.min(0.25, G.clearT * 0.4);
      const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.72);
      vg.addColorStop(0, 'rgba(255,215,106,0)'); vg.addColorStop(1, 'rgba(255,200,80,' + a.toFixed(2) + ')');
      c.fillStyle = vg; c.fillRect(0, 0, W, H);
    }
  }

  // ===================================================================
  // 12. INPUT — Touch Events + Pointer Events 이중 바인딩 (+ click 폴백)
  // -------------------------------------------------------------------
  // Android Pickle WebView(특히 CSS rot90 회전 화면)에서는 setPointerCapture 가
  // 좌표를 잘못 잡거나 pointermove/pointerup 이 도중에 끊기는 경우가 있어
  // 조이스틱·점프 버튼 모두 '터치 이벤트'와 '포인터 이벤트'를 함께 듣고,
  // move/up 은 capture 없이 window 에서 받는다.
  // ===================================================================
  function touchById(list, id){
    if(!list) return null;
    for(let i = 0; i < list.length; i++){ if(list[i].identifier === id) return list[i]; }
    return null;
  }
  function nonPassive(el, type, fn){ if(el) el.addEventListener(type, fn, { passive: false }); }
  function nowMs(){ return (window.performance && performance.now) ? performance.now() : Date.now(); }

  let joyPtrId = null, joyTouchId = null, joyCX = 0, joyCY = 0;
  const JOY_R = 46;
  function joyActive(){ return joyPtrId !== null || joyTouchId !== null; }
  function joyAnchor(){
    const r = joyEl.getBoundingClientRect();
    const c = stagePoint(r.left + r.width / 2, r.top + r.height / 2);
    joyCX = c.x; joyCY = c.y;
  }
  function joyBegin(){
    if(!joyActive()) joyAnchor();
    joyEl.classList.add('active');
  }
  function joyApply(clientX, clientY){
    if(!joyActive()) return;
    const p = stagePoint(clientX, clientY);
    let dx = p.x - joyCX; const dy = p.y - joyCY; const l = Math.hypot(dx, dy);
    if(l > JOY_R){ dx = dx / l * JOY_R; }
    knobEl.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + (Math.max(-JOY_R, Math.min(JOY_R, dy)) * 0.5).toFixed(1) + 'px)';
    input.jx = clamp(dx / JOY_R, -1, 1);
  }
  function joyReset(){
    joyPtrId = null; joyTouchId = null;
    if(joyEl) joyEl.classList.remove('active');
    if(knobEl) knobEl.style.transform = 'translate(0px,0px)';
    input.jx = 0;
  }
  // 포인터 계열 — capture 없이: 시작은 joyZone, 이동/끝은 window
  joyZone.addEventListener('pointerdown', function(e){
    if(e.pointerType === 'mouse' && e.button !== 0) return;
    if(joyPtrId !== null) return;
    joyBegin(); joyPtrId = e.pointerId;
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
    if(joyTouchId === null) joyReset();
  });
  // 터치 계열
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

  // ---- 점프 버튼 #jump ----
  let jumpPtrId = null, jumpTouchId = null, jumpHeld = false, jumpGestureAt = 0, jumpClickTimer = 0;
  function jumpPress(){
    if(jumpHeld) return;
    jumpHeld = true; jumpGestureAt = nowMs();
    jumpEl.classList.add('pressed');
    queueJump();
  }
  function jumpRelease(){
    jumpHeld = false; jumpPtrId = null; jumpTouchId = null; jumpGestureAt = nowMs();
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
    if(jumpHeld){ jumpRelease(); return; }
    if(nowMs() - jumpGestureAt < 250) return;
    jumpPress();
    clearTimeout(jumpClickTimer);
    jumpClickTimer = setTimeout(jumpRelease, 120);
  });

  // ---- 교대(⇄) · 따라오기 토글: 즉시 반응 버튼 (pointerdown/touchstart + click 폴백 250ms 중복 방지) ----
  function bindPress(el, fn, cls){
    if(!el) return;
    let last = 0, ptrId = null, touchId = null;
    function go(ev){
      const now = nowMs();
      if(now - last < 250) return;
      last = now;
      try { fn(ev); } catch(err){ showErrToast('오류가 났어요: ' + String((err && err.message) || err).slice(0, 120)); }
    }
    function down(){ if(cls) el.classList.add('pressed'); }
    function up(){ if(cls) el.classList.remove('pressed'); }
    el.addEventListener('pointerdown', function(e){
      if(e.pointerType === 'mouse' && e.button !== 0) return;
      ptrId = e.pointerId; down(); go(e);
      if(e.cancelable) e.preventDefault();
    });
    window.addEventListener('pointerup', function(e){ if(ptrId !== null && e.pointerId === ptrId){ ptrId = null; up(); } });
    window.addEventListener('pointercancel', function(){ ptrId = null; up(); });
    nonPassive(el, 'touchstart', function(e){
      const t = e.changedTouches && e.changedTouches[0];
      if(t){ touchId = t.identifier; down(); go(e); }
      e.preventDefault();
    });
    window.addEventListener('touchend', function(e){ if(touchId !== null && touchById(e.changedTouches, touchId)){ touchId = null; up(); } }, { passive: true });
    window.addEventListener('touchcancel', function(){ touchId = null; up(); }, { passive: true });
    el.addEventListener('click', function(e){
      e.preventDefault(); up(); go(e);
    });
  }
  bindPress(swapEl, function(){ swapActive(); }, true);
  bindPress(followEl, function(){ toggleFollow(); }, true);

  // ---- 키보드 ----
  window.addEventListener('keydown', function(e){
    if(e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW'){
      e.preventDefault();
      if(!e.repeat) queueJump();
    }
    if(e.repeat) return;
    input.keys[e.code] = true;
    if(e.code === 'KeyQ' || e.code === 'Tab'){ e.preventDefault(); swapActive(); }
    if(e.code === 'KeyF'){ toggleFollow(); }
    if(e.code === 'KeyR' && (G.state === 'playing' || G.paused)){ closePause(); restartStage(); }
    if(e.code === 'KeyP' || e.code === 'Escape'){
      if(G.state === 'playing'){ if(G.paused) closePause(); else openPause(); }
    }
  });
  window.addEventListener('keyup', function(e){ input.keys[e.code] = false; });
  window.addEventListener('blur', function(){ input.keys = {}; joyReset(); jumpRelease(); });
  document.addEventListener('contextmenu', function(e){ e.preventDefault(); });

  // ===================================================================
  // 13. BUTTON WIRING
  // ===================================================================
  bindTap(menuBtn, function(){ openPause(); });
  bindTap(btnResume, function(){ Sound.ui(); closePause(); });
  bindTap(btnRestart, function(){ Sound.ui(); restartStage(); });
  bindTap(btnExit, function(){ exitGame(); });
  bindTap(btnStart, function(){
    if(!booted){ showFatal('게임을 준비하지 못했어요.'); return; }
    startRun(0, true);
  });
  bindTap(btnContinue, function(){
    if(!booted){ showFatal('게임을 준비하지 못했어요.'); return; }
    startRun(saved.furthest, false);
  });
  bindTap(btnVictoryRetry, function(){ startRun(0, true); });
  bindTap(btnVictoryTitle, function(){ Sound.ui(); toTitle(); });
  bindTap(btnSound, function(){ Sound.init(); saved.muted = !saved.muted; Sound.setMuted(saved.muted); store.set(KEYS.muted, saved.muted ? '1' : '0'); updateSoundBtn(); });
  bindTap(orientBtn, function(){
    orientPref = ORIENT.land ? 'port' : 'land';
    store.set(KEYS.orient, orientPref);
    Sound.init(); Sound.ui();
    onResize();
    try { if(window.parent && window.parent !== window) window.parent.postMessage({ type: 'pb_orient', mode: orientPref }, '*'); } catch(e){}
  });

  // ===================================================================
  // 14. LOOP / RESIZE / DEBUG API / BOOT
  // ===================================================================
  let lastNow = 0, hudAcc = 0;
  function tick(dt){
    if(G.state === 'title'){ worldT += dt; }
    else if(G.paused){ worldT += dt * 0.15; }
    else if(G.state === 'victory'){ worldT += dt * 0.4; updateParticles(dt); }
    else if(!G.frozen){ simStep(dt); }
    updateCamera(dt, false);
    hudAcc += dt;
    if(hudAcc >= 0.07){ hudAcc = 0; updateHud(false); }
    render();
  }
  function frame(now){
    requestAnimationFrame(frame);
    if(!lastNow) lastNow = now;
    let dt = (now - lastNow) / 1000; lastNow = now;
    if(dt > 0.05) dt = 0.05; if(dt < 0) dt = 0;
    try { tick(dt); } catch(err){ showErrToast('오류가 났어요: ' + String((err && err.message) || err).slice(0, 120)); }
  }
  function onResize(){
    applyOrientation();
    computeView();
    canvas.width = Math.max(1, Math.round(VIEW.w * VIEW.dpr));
    canvas.height = Math.max(1, Math.round(VIEW.h * VIEW.dpr));
    const cw = VIEW.w + 'px', ch = VIEW.h + 'px';
    if(canvas.style.width !== cw) canvas.style.width = cw;
    if(canvas.style.height !== ch) canvas.style.height = ch;
    try { joyReset(); } catch(e){}
    if(STAGE) updateCamera(0, true);
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', function(){ setTimeout(onResize, 80); setTimeout(onResize, 320); });
  document.addEventListener('visibilitychange', function(){
    if(document.hidden && G.state === 'playing' && !G.paused && booted) openPause();
  });

  // ---- 디버그 / QA API ----
  function charInfo(c){
    return {
      x: c.x, y: c.y, vx: c.vx, vy: c.vy, dir: c.dir, grounded: c.grounded, headRef: c.headRef,
      onHead: c.headRef >= 0, groundKind: c.groundRef ? c.groundRef.kind : null,
      run: c.run, jumpBuf: c.jumpBuf, coyote: c.coyote
    };
  }
  function stageInfo(st){
    return {
      index: st.index, id: st.id, name: st.name, zone: st.zone, zoneName: (ZONES[st.zone] || ZONES[0]).name, w: st.w, hint: st.hint,
      t: st.t,
      solids: st.solids.map(function(s){ return { x0: s.x0, x1: s.x1, top: s.top, bottom: s.bottom }; }),
      plates: st.plates.map(function(p){ return { id: p.id, x0: p.x0, x1: p.x1, cx: (p.x0 + p.x1) / 2, y: p.curY !== undefined ? p.curY : p.y, color: p.color, latch: p.latch, latched: p.latched, active: p.active, pressedBy: p.pressedBy, onLift: p.onLift || null }; }),
      bridges: st.bridges.map(function(b){ return { id: b.id, x0: b.x0, x1: b.x1, y: b.y, color: b.color, plates: b.plateIds.slice(), active: b.active, openT: b.openT, solid: b.openT > 0.5 }; }),
      gates: st.gates.map(function(g){ return { id: g.id, x0: g.x0, x1: g.x1, y0: g.y0, y1: g.y1, color: g.color, plates: g.plateIds.slice(), latchOnAll: g.latchOnAll, latched: g.latched, open: g.open, openT: g.openT, solid: g.openT < 0.5 }; }),
      lifts: st.lifts.map(function(l){ return { id: l.id, x: l.x, w: l.w, y: l.y, yBottom: l.yBottom, yTop: l.yTop, mode: l.mode, autoPlate: l.autoPlate, dy: l.dy }; }),
      movers: st.movers.map(function(m){ return { id: m.id, cx: m.cx, x0: m.x0, x1: m.x1, w: m.w, y: m.y, period: m.period }; }),
      seesaws: st.seesaws.map(function(s){ return { id: s.id, cx: s.cx, cy: s.cy, hw: s.hw, drop: s.drop, t: s.t, leftY: s.leftY, rightY: s.rightY }; }),
      finish: st.finish ? { cx: st.finish.cx, x0: st.finish.x0, x1: st.finish.x1, w: st.finish.w, y: st.finish.y, onA: st.finish.onA, onB: st.finish.onB, cleared: st.finish.cleared } : null
    };
  }
  window.__teamwork = {
    info: function(){
      return {
        state: G.state, paused: G.paused, frozen: G.frozen, clearing: G.clearing, victoryOpen: G.victoryOpen,
        stageIndex: G.stageIndex, stageCount: STAGE_DEFS.length, stageId: STAGE ? STAGE.id : null, stageName: STAGE ? STAGE.name : null,
        zone: STAGE ? STAGE.zone : 0, zoneName: STAGE ? (ZONES[STAGE.zone] || ZONES[0]).name : '',
        active: G.active, follow: G.follow,
        time: G.totalTime, stageTime: G.stageTime, falls: G.falls, best: saved.best, furthest: saved.furthest, newBest: G.newBest,
        chars: [charInfo(chars[0]), charInfo(chars[1])],
        plates: STAGE ? STAGE.plates.map(function(p){ return { id: p.id, active: p.active, latched: p.latched, pressedBy: p.pressedBy }; }) : [],
        bridges: STAGE ? STAGE.bridges.map(function(b){ return { id: b.id, active: b.active, openT: b.openT, solid: b.openT > 0.5 }; }) : [],
        gates: STAGE ? STAGE.gates.map(function(g){ return { id: g.id, open: g.open, openT: g.openT, latched: g.latched, solid: g.openT < 0.5 }; }) : [],
        lifts: STAGE ? STAGE.lifts.map(function(l){ return { id: l.id, y: l.y, mode: l.mode }; }) : [],
        movers: STAGE ? STAGE.movers.map(function(m){ return { id: m.id, cx: m.cx, y: m.y }; }) : [],
        seesaws: STAGE ? STAGE.seesaws.map(function(s){ return { id: s.id, t: s.t, leftY: s.leftY, rightY: s.rightY }; }) : [],
        finish: STAGE && STAGE.finish ? { cx: STAGE.finish.cx, w: STAGE.finish.w, y: STAGE.finish.y, onA: STAGE.finish.onA, onB: STAGE.finish.onB, cleared: STAGE.finish.cleared } : null,
        muted: Sound.isMuted(), sfxCalls: Sound.calls(), audioReady: Sound.audioReady(),
        avatar: Object.assign({}, avatar), buddyAvatar: Object.assign({}, BUDDY_AV),
        orient: { land: ORIENT.land, rot: ORIENT.rot, w: ORIENT.w, h: ORIENT.h, vw: ORIENT.vw, vh: ORIENT.vh },
        view: { S: VIEW.S, w: VIEW.w, h: VIEW.h, viewW: VIEW.viewW, viewH: VIEW.viewH, dpr: VIEW.dpr },
        cam: { x: cam.x, y: cam.y },
        worldT: worldT, particles: particles.length,
        hud: { stageNum: stageNumEl.textContent, zone: zoneTagEl.textContent, stageName: stageNameEl.textContent, time: timeNumEl.textContent, best: bestNumEl.textContent, falls: fallsNumEl.textContent },
        bannerT: bannerT,
        clearPop: clearPopEl.classList.contains('show') ? { sub: clearSubEl.textContent, name: clearNameEl.textContent, time: clearTimeEl.textContent } : null,
        toast: toastEl.classList.contains('show') ? toastEl.textContent : null,
        title: { hidden: titleEl.classList.contains('hide'), bestBadge: bestBadgeEl.hidden ? '' : bestBadgeEl.textContent, contHidden: btnContinue.classList.contains('hidden'), contText: btnContinue.textContent },
        victory: { time: vTimeEl.textContent, stages: vStagesEl.textContent, falls: vFallsEl.textContent, best: vBestEl.textContent, newBest: !vNewEl.hidden },
        failFlash: G.failFlash,
        booted: booted, renderer: 'canvas2d', webgl: false, three: null
      };
    },
    stage: function(){ return STAGE ? stageInfo(STAGE) : null; },
    colliders: function(){ return STAGE && STAGE.colliders ? STAGE.colliders.map(function(c){ return { x0: c.x0, x1: c.x1, top: c.top, bottom: c.bottom, kind: c.entity ? c.entity.kind : (c.kind || '?'), id: c.entity ? c.entity.id : null }; }) : []; },
    stages: function(){ return STAGE_DEFS.map(function(d, i){ return { index: i, id: d.id, name: d.name, w: d.w, zone: i < 5 ? 0 : (i < 10 ? 1 : 2), hint: d.hint }; }); },
    advance: function(sec, fps){
      const h = 1 / (fps || 60); const n = Math.max(1, Math.round(sec / h));
      for(let i = 0; i < n; i++){ if(G.state === 'title' || G.paused || G.state === 'victory') break; simStep(h); }
      for(let k = 0; k < 30; k++) updateCamera(0.06, false);
      updateHud(true);
      render();
    },
    render: render,
    snap: function(){ updateCamera(0, true); render(); },
    setFrozen: function(f){ G.frozen = !!f; lastNow = 0; },
    start: function(idx, fromStart){ startRun(idx === undefined ? 0 : idx, fromStart === undefined ? (idx === undefined || idx === 0) : !!fromStart); },
    continueRun: function(){ startRun(saved.furthest, false); },
    nextStage: function(){ if(G.stageIndex + 1 < STAGE_DEFS.length){ loadStage(G.stageIndex + 1); G.state = 'playing'; G.paused = false; G.clearing = false; document.body.dataset.state = 'playing'; } },
    restartStage: restartStage,
    forceClear: function(){ if(G.state === 'playing') clearStage(); },
    toTitle: toTitle, openPause: openPause, closePause: closePause, exit: exitGame,
    swap: swapActive, setActive: function(i){ if(i === 0 || i === 1){ G.active = i; chars[0].jumpBuf = 0; chars[1].jumpBuf = 0; } },
    setFollow: function(b){ if(G.follow !== !!b){ G.follow = !!b; updateFollowBtn(); } },
    toggleFollow: toggleFollow,
    teleport: function(i, x, y, vx, vy){
      const c = chars[i]; if(!c) return;
      c.x = x; c.y = (y === undefined ? 0 : y); c.vx = vx || 0; c.vy = vy || 0;
      c.grounded = false; c.groundRef = null; c.headRef = -1; c.coyote = 0; c.jumpBuf = 0; c.lastDx = 0; c.lastDy = 0;
    },
    place: function(i, x, y){
      const c = chars[i]; if(!c) return;
      c.x = x; c.y = (y === undefined ? 0 : y); c.vx = 0; c.vy = 0; c.grounded = true; c.groundRef = null; c.headRef = -1; c.coyote = 0; c.jumpBuf = 0;
    },
    forceInput: function(x){ input.hasTest = true; input.testX = x; },
    clearInput: function(){ input.hasTest = false; input.testX = 0; input.jx = 0; input.keys = {}; },
    jump: function(){ queueJump(); },
    setAvatar: function(a){ avatar = avNormalize(a); },
    setMuted: function(m){ saved.muted = !!m; Sound.setMuted(saved.muted); store.set(KEYS.muted, m ? '1' : '0'); updateSoundBtn(); },
    resetSaved: function(){ saved.best = 0; saved.furthest = 0; try { localStorage.removeItem(KEYS.best); localStorage.removeItem(KEYS.stage); } catch(e){} updateTitleBits(); updateHud(true); },
    net: function(){ return { connected: NET.connected, role: NET.role, myIdx: NET.myIdx, remoteIdx: NET.remoteIdx, partnerName: NET.partnerName, remote: NET.remote ? Object.assign({}, NET.remote) : null, lastRecv: NET.lastRecv, inFrame: netInFrame() }; },
    netState: function(d){ netSetState(d || {}); },
    netMsg: function(m){ netOnPeerMessage(m); },
    G: G, chars: chars, view: VIEW, orient: ORIENT, cam: cam, cfg: CFG, sound: Sound
  };

  try {
    loadSaved();
    updateSoundBtn();
    onResize();
    toTitle();
    booted = true;
    requestAnimationFrame(frame);
    try { if(window.parent && window.parent !== window) window.parent.postMessage({ type: 'pb_ready' }, '*'); } catch(e){}
  } catch(err){
    booted = false;
    showFatal('게임을 준비하지 못했어요: ' + String((err && err.message) || err).slice(0, 90));
  }
})();
