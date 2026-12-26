'use strict';
/* =====================================================================
   벽점프 타워 (WALL-HOP TOWER) — 2.5D 수직 벽차기 등반
   100% HTML5 Canvas 2D — WebGL 없음 · Three.js 없음 · 외부 요청 없음
   ===================================================================== */
(function(){
  // ===================================================================
  // 1. CONFIG
  // ===================================================================
  const CFG = {
    HW: 0.40, H: 1.80,              // 플레이어 충돌 반폭 / 키 (m)
    GRAV: 25.0, MAX_FALL: 22.0,
    SLIDE_MAX: 2.8, GLASS_SLIDE: 4.7,
    MOVE: 7.4, JUMP_V: 11.6,
    KICK_VY: 11.0, KICK_VX: 12.0,
    BOUNCE_VY: 16.4, BOUNCE_VX: 13.2,
    AIR_ACC: 46, AIR_MAX: 12.8,
    WALL_COYOTE: 0.14, GROUND_COYOTE: 0.09, JUMP_BUF: 0.17,
    COMBO_WINDOW: 3.0,
    SUMMIT: 100, ZONE_H: 20, FALL_MARGIN: 7,
    BRICK_W: 1.75, BRICK_SHAKE: 0.5, BRICK_BREAK: 0.62, BRICK_RESPAWN: 2.8,
    CHECKPOINT_LEDGE_W: 2.7, SUMMIT_LEDGE_W: 4.2
  };
  const KEYS = { best: 'pb_wallhop_best', muted: 'pb_wallhop_muted', orient: 'pb_orient', avatar: 'pb_avatar' };
  const store = {
    get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } },
    set(k, v){ try { localStorage.setItem(k, String(v)); } catch(e){} }
  };

  // ===================================================================
  // 2. UTIL
  // ===================================================================
  function clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t){ return a + (b - a) * t; }
  function mod(a, n){ return ((a % n) + n) % n; }
  function smooth(t){ t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function fmtTime(ms){
    const t = Math.max(0, ms);
    const m = Math.floor(t / 60000), s = Math.floor((t % 60000) / 1000), d = Math.floor((t % 1000) / 100);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + d;
  }
  function fmtM(v){ v = Math.max(0, v); return v.toFixed(1) + 'm'; }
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
  function mixRgb(a, b, t){ return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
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

  const $ = (id) => document.getElementById(id);
  const canvas = $('c');
  const ctx = canvas.getContext('2d');
  const fadeEl = $('fade');
  const hudEl = $('hud');
  const menuBtn = $('menuBtn');
  const titleEl = $('titleScreen');
  const pauseEl = $('pauseModal');
  const summitEl = $('summitModal');
  const bannerEl = $('banner');
  const bannerTagEl = $('bannerTag'), bannerNameEl = $('bannerName'), bannerSubEl = $('bannerSub');
  const heightNumEl = $('heightNum'), bestNumEl = $('bestNum');
  const zoneTagEl = $('zoneTag'), zoneNameEl = $('zoneName');
  const comboNumEl = $('comboNum'), comboChipEl = $('comboChip');
  const fallsNumEl = $('fallsNum'), fallsChipEl = $('fallsChip');
  const progFillEl = $('progFill'), progMarkerEl = $('progMarker'), progDotsEl = $('progDots');
  const comboPopEl = $('comboPop');
  const bestBadgeEl = $('bestBadge');
  const btnSound = $('btnSound');
  const btnStart = $('btnStart');
  const btnResume = $('btnResume'), btnRestart = $('btnRestart'), btnExit = $('btnExit');
  const btnEndless = $('btnEndless'), btnSummitRetry = $('btnSummitRetry'), btnSummitTitle = $('btnSummitTitle');
  const orientBtn = $('orientBtn');
  const pauseInfoEl = $('pauseInfo'), pauseHeightEl = $('pauseHeight'), pauseComboEl = $('pauseCombo'), pauseFallsEl = $('pauseFalls'), pauseBestEl = $('pauseBest');
  const sTimeEl = $('sTime'), sComboEl = $('sCombo'), sFallsEl = $('sFalls'), sBestEl = $('sBest'), sNewEl = $('sNew');
  const joyZone = $('joyZone'), joyEl = $('joy'), knobEl = $('joyKnob'), jumpEl = $('jump');

  // ===================================================================
  // 3. ORIENTATION — 자동 가로 무대 (세로 창이면 #app을 90° 회전)
  // ===================================================================
  let orientPref = null;
  try { const o = localStorage.getItem(KEYS.orient); if(o === 'land' || o === 'port') orientPref = o; } catch(e){}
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
  const VIEW = { w: 0, h: 0, dpr: 1, S: 30, ox: 0, viewH: 12.4 };
  function computeView(){
    const w = ORIENT.w, h = ORIENT.h;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const S = Math.min(h / 12.4, w / 13.4);
    VIEW.w = w; VIEW.h = h; VIEW.dpr = dpr; VIEW.S = S; VIEW.ox = w / 2; VIEW.viewH = h / S;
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
      kick(combo){ const b = 250 + Math.min(combo || 1, 14) * 20; tone({ freq: b, to: b * 2.05, dur: 0.1, type: 'triangle', vol: 0.2 }); noise({ dur: 0.07, vol: 0.07, type: 'highpass', f0: 2600, f1: 900 }); },
      bounce(){ tone({ freq: 200, to: 1000, dur: 0.28, type: 'triangle', vol: 0.28 }); tone({ freq: 420, to: 1560, dur: 0.2, type: 'sine', vol: 0.1, delay: 0.02 }); },
      slide(){ noise({ dur: 0.16, vol: 0.055, type: 'bandpass', f0: 1900, f1: 700, q: 0.9 }); },
      jump(){ tone({ freq: 320, to: 580, dur: 0.11, type: 'triangle', vol: 0.18 }); },
      land(){ tone({ freq: 125, to: 56, dur: 0.08, type: 'sine', vol: 0.22 }); noise({ dur: 0.05, vol: 0.06, f0: 520, f1: 180 }); },
      checkpoint(){ [523.25, 659.25, 783.99].forEach(function(f, i){ tone({ freq: f, dur: 0.28, type: 'sine', vol: 0.16, delay: i * 0.06 }); }); },
      zoneUp(){ [392, 523.25, 659.25, 783.99, 1046.5].forEach(function(f, i){ tone({ freq: f, dur: 0.4, type: 'triangle', vol: 0.17, delay: i * 0.075 }); }); },
      combo(c){
        const base = 523.25 * Math.pow(2, Math.min(12, Math.floor((c || 5) / 5) * 2) / 12);
        tone({ freq: base, dur: 0.14, type: 'triangle', vol: 0.16 });
        tone({ freq: base * 1.25, dur: 0.16, type: 'triangle', vol: 0.16, delay: 0.06 });
        tone({ freq: base * 1.5, dur: 0.26, type: 'sine', vol: 0.16, delay: 0.12 });
      },
      zap(){ noise({ dur: 0.26, vol: 0.24, type: 'bandpass', f0: 2400, f1: 300, q: 0.9 }); tone({ freq: 220, to: 70, dur: 0.26, type: 'sawtooth', vol: 0.12 }); },
      fall(){ tone({ freq: 560, to: 110, dur: 0.32, type: 'sine', vol: 0.15 }); },
      crack(){ noise({ dur: 0.09, vol: 0.12, f0: 1500, f1: 500 }); },
      crumble(){ noise({ dur: 0.22, vol: 0.16, f0: 1100, f1: 180 }); tone({ freq: 120, to: 60, dur: 0.16, type: 'square', vol: 0.08 }); },
      summit(){
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
        notes.forEach(function(f, i){ tone({ freq: f, dur: 0.42, type: 'triangle', vol: 0.18, delay: i * 0.1 }); tone({ freq: f * 2, dur: 0.24, type: 'sine', vol: 0.05, delay: i * 0.1 }); });
        [1046.5, 1318.5, 1568, 2093].forEach(function(f, i){ tone({ freq: f, dur: 0.8, type: 'sine', vol: 0.1, delay: 0.66 + i * 0.035 }); });
        noise({ dur: 0.5, vol: 0.05, type: 'highpass', f0: 5000, f1: 7000, delay: 0.6 });
      },
      ui(){ tone({ freq: 660, to: 880, dur: 0.07, type: 'sine', vol: 0.1 }); }
    };
  })();

  // ===================================================================
  // 6. AVATAR — pb_avatar 읽기 + 블록 캐릭터 (허브 꾸미기 전 품목 지원)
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
    } else if(pm === 'slide'){
      const s = Math.sin(worldT * 15) * 0.04;
      legF = 0.42 + s; legB = -0.2; armF = 2.0; armB = 1.25;
    } else if(pm === 'kick'){
      legF = 0.5; legB = -0.6; armF = -2.0; armB = -1.45;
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
  // 7. WORLD — 5구역(20m씩) + 천공 정상(100m) + 무한 등반(절차 생성)
  // ===================================================================
  const ZONES = [
    { id: 0, tag: '1구역', name: '네온 수직 샤프트', short: '네온 샤프트', sky: ['#1b2470', '#080b20'], wall: '#141b3a', bevel: '#222f61', edge: '#3fe6ff', edge2: '#a678ff', grip: ['#3fe6ff', '#a678ff'] },
    { id: 1, tag: '2구역', name: '슬라이딩 유리 벽', short: '유리 벽', sky: ['#1d5e7e', '#0a1f2e'], wall: '#143648', bevel: '#20566f', edge: '#8ff1ff', edge2: '#e0fdff', grip: ['#8ff1ff', '#ffffff'], glass: true },
    { id: 2, tag: '3구역', name: '가시·레이저 벽면', short: '가시·레이저', sky: ['#41102a', '#160613'], wall: '#2a121b', bevel: '#491b2c', edge: '#ff4666', edge2: '#ffb347', grip: ['#ff4666', '#ffb347'] },
    { id: 3, tag: '4구역', name: '부서지는 벽돌 & 바운스 월', short: '벽돌·바운스', sky: ['#402e17', '#160f09'], wall: '#2f2117', bevel: '#4f3722', edge: '#ffb24a', edge2: '#9dff6a', grip: ['#ffb24a', '#9dff6a'] },
    { id: 4, tag: '5구역', name: '천공 정상 & 무한 콤보', short: '천공 정상', sky: ['#2668c4', '#4e9be4'], wall: '#243050', bevel: '#3a4b76', edge: '#ffd76a', edge2: '#8fe3ff', grip: ['#ffd76a', '#ffffff'] }
  ];
  const ZCOL = ZONES.map(function(z){
    return {
      sky: [hexRgb(z.sky[0]), hexRgb(z.sky[1])], wall: hexRgb(z.wall), bevel: hexRgb(z.bevel),
      edge: hexRgb(z.edge), edge2: hexRgb(z.edge2), grip: [hexRgb(z.grip[0]), hexRgb(z.grip[1])]
    };
  });
  const _palCache = new Map();
  function palAt(y){
    const key = Math.round(y * 3);
    let p = _palCache.get(key);
    if(p) return p;
    const zf = clamp(y / CFG.ZONE_H, 0, 4);
    const i = Math.min(4, Math.floor(zf)), j = Math.min(4, i + 1);
    let t = clamp((zf - i - 0.88) / 0.2, 0, 1); t = t * t * (3 - 2 * t);
    const A = ZCOL[i], B = ZCOL[j];
    const skyTop = mixRgb(A.sky[0], B.sky[0], t), skyBot = mixRgb(A.sky[1], B.sky[1], t);
    const wall = mixRgb(A.wall, B.wall, t), bevel = mixRgb(A.bevel, B.bevel, t);
    const edge = mixRgb(A.edge, B.edge, t), edge2 = mixRgb(A.edge2, B.edge2, t);
    const g0 = mixRgb(A.grip[0], B.grip[0], t), g1 = mixRgb(A.grip[1], B.grip[1], t);
    p = { skyTop: css(skyTop), skyBot: css(skyBot), wall: css(wall), wallLo: css(mixRgb(wall, [0, 0, 0], 0.35)), bevel: css(bevel), edge: css(edge), edge2: css(edge2), edgeRgb: edge, edge2Rgb: edge2, grip: [css(g0), css(g1)], gripRgb: [g0, g1] };
    if(_palCache.size > 4000) _palCache.clear();
    _palCache.set(key, p);
    return p;
  }
  function zoneIndexAt(y){ return clamp(Math.floor(Math.max(0, y) / CFG.ZONE_H), 0, 4); }

  const WORLD = { zones: ZONES, cps: [], hazards: [], bricks: [], bounces: [], slabs: [], dynChunks: 0 };

  function addStrip(side, y0, y1){ WORLD.hazards.push({ kind: 'strip', side: side, y0: y0, y1: y1, protrude: 0.42 }); }
  function addLaser(y, o){ WORLD.hazards.push(Object.assign({ kind: 'laser', y: y, period: 2.6, on: 1.05, warn: 0.4, phase: 0 }, o || {})); }
  function addBrick(side, top){ WORLD.bricks.push({ side: side, top: top, w: CFG.BRICK_W, state: 'idle', t: 0, cool: 0 }); }
  function addBounce(side, y0, len){ WORLD.bounces.push({ side: side, y0: y0, y1: y0 + (len || 1.7), cool: 0 }); }
  function addSlab(side, y0, y1, amp, period, phase){ WORLD.slabs.push({ side: side, y0: y0, y1: y1, amp: amp, period: period, phase: phase, w: Math.PI * 2 / period }); }

  function buildWorld(){
    WORLD.cps.length = 0; WORLD.hazards.length = 0; WORLD.bricks.length = 0; WORLD.bounces.length = 0; WORLD.slabs.length = 0; WORLD.dynChunks = 0;
    // 체크포인트: 0, 20, 40, 60, 80, 100(정상)
    for(let i = 0; i <= 5; i++){
      WORLD.cps.push({ index: i, y: i * 20, zone: Math.min(4, i), summit: i === 5, ledgeW: i === 5 ? CFG.SUMMIT_LEDGE_W : CFG.CHECKPOINT_LEDGE_W, active: i === 0, flag: i === 0 ? 1 : 0 });
    }
    // ---- 2구역 (20~40m) 슬라이딩 유리 벽: 밀려 들어오는 유리 슬래브 ----
    addSlab(-1, 23.0, 27.6, 0.85, 4.2, 0.0);
    addSlab(1, 29.2, 33.6, 0.85, 3.8, 1.3);
    addSlab(-1, 34.6, 38.8, 0.75, 3.4, 2.4);
    // ---- 3구역 (40~60m) 가시 스트립 + 켜졌다 꺼지는 레이저 ----
    //  가시는 다리 높이만 살짝 견인한다(걸치면 추락) — 좌우 교대, 레이저는 충분히 긴 OFF 창(≈1.9s)
    addStrip(-1, 42.6, 43.1); addStrip(1, 48.6, 49.1); addStrip(-1, 53.0, 53.5); addStrip(1, 58.3, 58.8);
    addLaser(46.2, { period: 3.2, on: 0.85, warn: 0.45, phase: 0.0 });
    addLaser(50.8, { period: 3.2, on: 0.85, warn: 0.45, phase: 1.1 });
    addLaser(55.4, { period: 3.2, on: 0.85, warn: 0.45, phase: 2.0 });
    // ---- 4구역 (60~80m) 부서지는 벽돌 + 바운스 월 ----
    addBrick(1, 62.4);
    addBounce(1, 64.2, 1.7);
    addBrick(-1, 68.2);
    addBounce(-1, 70.4, 1.7);
    addBrick(1, 74.0);
    addBrick(-1, 76.4);
    addBounce(1, 78.0, 1.7);
  }

  let dynSeed = 0x51f3a7b1;
  function ensureDyn(upToY){
    if(upToY <= 104) return;
    const CH = 6;
    const endChunk = Math.floor((upToY - 100) / CH) + 1;
    while(WORLD.dynChunks <= endChunk){
      const i = WORLD.dynChunks++;
      const base = 100 + i * CH;
      // 20m마다 무한 등반 체크포인트
      const cpY = Math.floor(base / 20) * 20;
      const prevBase = base - CH;
      if(i > 0 && cpY > 100 && cpY > prevBase && !WORLD.cps.some(function(c){ return Math.abs(c.y - cpY) < 0.1; })){
        WORLD.cps.push({ index: WORLD.cps.length, y: cpY, zone: 4, summit: false, ledgeW: CFG.CHECKPOINT_LEDGE_W, active: false, flag: 0, dyn: true });
      }
      const r = rng((dynSeed ^ Math.imul(i + 1, 2654435761)) >>> 0);
      const a = r();
      if(a < 0.28) addBounce(i % 2 === 0 ? 1 : -1, base + 0.8 + r() * 1.0, 1.7);
      else if(a < 0.6){ const y0 = base + 1.2 + r() * 2.0; addStrip(i % 2 === 0 ? -1 : 1, y0, y0 + 0.5); }
      else if(a < 0.86) addBrick(i % 2 === 0 ? 1 : -1, base + 1.4 + r() * 2.2);
      else addLaser(base + 2.2 + r() * 1.4, { period: 3.0, on: 0.85, warn: 0.45, phase: r() * 2 });
      const b = r();
      if(b < 0.2) addLaser(base + 3.9 + r() * 1.2, { period: 3.0, on: 0.85, warn: 0.45, phase: r() * 3 });
      else if(b < 0.48) addBrick(i % 2 === 0 ? -1 : 1, base + 3.4 + r() * 1.6);
      else if(b < 0.72){ const y0 = base + 3.4 + r() * 1.2; addStrip(i % 2 === 0 ? 1 : -1, y0, y0 + 0.5); }
      if(r() < 0.28) addSlab(r() < 0.5 ? -1 : 1, base + 0.4, base + 5.6, 0.5 + r() * 0.35, 3.6 + r() * 1.6, r() * 6);
    }
  }

  /* 기본 반폭: 구역별로 좁아졌다 넓어지는 수직 협곡 + 정상 위로는 숨쉬듯 출렁임 */
  const HALF_KEYS = [[0, 4.4], [20, 3.6], [40, 3.5], [60, 3.3], [80, 3.6], [100, 4.2]];
  function baseHalf(y){
    if(y <= 0) return HALF_KEYS[0][1];
    if(y < 100){
      for(let i = 0; i < HALF_KEYS.length - 1; i++){
        const a = HALF_KEYS[i], b = HALF_KEYS[i + 1];
        if(y <= b[0]) return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]);
      }
    }
    return 4.2 + 0.45 * Math.sin((y - 100) * 0.14 + 0.4);
  }
  function wallGeom(y){
    let h = baseHalf(y), left = -h, right = h;
    for(let i = 0; i < WORLD.slabs.length; i++){
      const s = WORLD.slabs[i];
      if(y >= s.y0 && y <= s.y1){
        const off = s.amp * (0.5 + 0.5 * Math.sin(worldT * s.w + s.phase));
        if(s.side < 0) left += off; else right -= off;
      }
    }
    return { left: left, right: right };
  }
  function wallGeomAt(y0, y1){
    let l = -1e9, r = 1e9;
    for(let k = 0; k <= 2; k++){
      const g = wallGeom(lerp(y0, y1, k / 2));
      if(g.left > l) l = g.left;
      if(g.right < r) r = g.right;
    }
    return { left: l, right: r };
  }
  function slideCapAt(y){
    // 유리 벽 구역(20~40m)은 더 미끄럽다
    const t = clamp((y - 19.2) / 1.2, 0, 1) * clamp((40.8 - y) / 1.2, 0, 1);
    return lerp(CFG.SLIDE_MAX, CFG.GLASS_SLIDE, t);
  }
  function laserState(l){
    const t = mod(worldT + l.phase, l.period);
    if(t < l.on) return 1;
    if(t > l.period - l.warn) return -1;
    return 0;
  }

  // ===================================================================
  // 8. STATE
  // ===================================================================
  const state = { name: 'title', summitOpen: false };
  let paused = false, frozen = false;
  let worldT = 0, ambientT = 0, runPhase = 0;
  const run = { time: 0, falls: 0, combo: 0, maxCombo: 0, cpIndex: 0, cpY: 0, zone: 0, summit: false, summitTime: 0, endless: false, newBest: false, bestBefore: 0, kicks: 0, jumps: 0 };
  const player = { x: 0, y: 0, vx: 0, vy: 0, grounded: true, groundRef: null, facing: 1, sliding: false, slideSide: 0, kickAnim: 0, squash: 0, invuln: 0, touch: 0 };
  let lastTouchSide = 0, wallCoyote = 0, groundCoyote = 0, jumpBuf = 0, lastKickSide = 0, lastKickTime = -99, slideSparkT = 0;
  const saved = { best: 0, muted: false };
  const cam = { y: 0, shake: 0 };
  const fx = { hitFlash: 0, checkFlash: 0, comboBurst: 0 };

  function loadSaved(){
    const b = parseFloat(store.get(KEYS.best)); saved.best = isFinite(b) && b > 0 ? b : 0;
    saved.muted = store.get(KEYS.muted) === '1';
    Sound.setMuted(saved.muted);
  }
  function saveBest(){ store.set(KEYS.best, saved.best.toFixed(1)); }

  function refreshTitleBadge(){
    if(saved.best > 0.05){
      bestBadgeEl.hidden = false;
      bestBadgeEl.innerHTML = '<span aria-hidden="true">🏅</span>최고 높이 <b>' + fmtM(saved.best) + '</b>';
    } else {
      bestBadgeEl.hidden = true; bestBadgeEl.textContent = '';
    }
  }

  // ===================================================================
  // 9. PARTICLES / POPUPS
  // ===================================================================
  const particles = [];
  function spawnP(o){ if(particles.length > 320) particles.splice(0, particles.length - 319); o.max = o.life; particles.push(o); }
  function updateParticles(dt){
    for(let i = particles.length - 1; i >= 0; i--){
      const p = particles[i]; p.life -= dt;
      if(p.life <= 0){ particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if(p.g) p.vy -= p.g * dt;
      if(p.drag){ p.vx *= (1 - p.drag * dt); p.vy *= (1 - p.drag * dt); }
    }
  }
  function spawnAmbient(){
    const y = cam.y + Math.random() * VIEW.viewH;
    const g = wallGeom(y);
    const x = lerp(g.left + 0.3, g.right - 0.3, Math.random());
    const pal = palAt(y);
    spawnP({ type: 'ember', x: x, y: y - 0.2, vx: (Math.random() - 0.5) * 0.5, vy: 0.5 + Math.random() * 1.1, life: 2.2 + Math.random() * 2.2, size: 0.035 + Math.random() * 0.05, color: css(Math.random() < 0.5 ? pal.edgeRgb : pal.gripRgb[1]), drag: 0.2 });
  }
  function spawnKickFx(side){
    const g = wallGeomAt(player.y + 0.1, player.y + CFG.H);
    const wx = side < 0 ? g.left : g.right;
    const wy = player.y + CFG.H * 0.55;
    const pal = palAt(player.y);
    spawnP({ type: 'ring', x: wx + (-side) * 0.3, y: wy, vx: -side * 1.0, vy: 0, life: 0.32, size: 0.22, grow: 2.4, color: pal.edge });
    for(let i = 0; i < 8; i++){
      const a = (Math.random() - 0.5) * 1.9;
      const sp = 2.2 + Math.random() * 4.2;
      spawnP({ type: 'dust', x: wx + (-side) * 0.18, y: wy + (Math.random() - 0.5) * 0.5, vx: -side * Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7 - 0.6, life: 0.32 + Math.random() * 0.2, size: 0.14 + Math.random() * 0.12, grow: 1.6, color: css(pal.edgeRgb, 0.8), drag: 2.2 });
    }
    for(let i = 0; i < 6; i++){
      spawnP({ type: 'spark', x: wx + (-side) * 0.1, y: wy + (Math.random() - 0.5) * 0.6, vx: -side * (2 + Math.random() * 5), vy: 1 + Math.random() * 5, life: 0.24 + Math.random() * 0.18, size: 0.05, color: '#ffffff', g: 6 });
    }
  }
  function spawnSlideSpark(side){
    const g = wallGeomAt(player.y + 0.1, player.y + CFG.H);
    const wx = side < 0 ? g.left : g.right;
    const pal = palAt(player.y);
    spawnP({ type: 'spark', x: wx - side * 0.02, y: player.y + 0.2 + Math.random() * 1.3, vx: -side * (0.6 + Math.random() * 1.6), vy: 1.2 + Math.random() * 2.4, life: 0.2 + Math.random() * 0.16, size: 0.045, color: Math.random() < 0.4 ? '#ffffff' : pal.edge, g: 5 });
  }
  function spawnHitBurst(x, y){
    for(let i = 0; i < 16; i++){
      const a = Math.random() * 6.2832, sp = 2 + Math.random() * 6;
      spawnP({ type: 'spark', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.3 + Math.random() * 0.25, size: 0.06, color: i % 3 === 0 ? '#ffffff' : '#ff5a78', g: 8, drag: 1.5 });
    }
    spawnP({ type: 'ring', x: x, y: y, vx: 0, vy: 0, life: 0.4, size: 0.3, grow: 3.5, color: '#ff5a78' });
  }
  function spawnCheckpointFx(c){
    if(c.y <= 0) return;
    const g = wallGeom(c.y);
    const lx = g.left + 0.35, ly = c.y + 1.55;
    const zc = ZONES[c.zone || 0];
    spawnP({ type: 'ring', x: lx, y: ly - 0.7, vx: 0, vy: 0.6, life: 0.6, size: 0.35, grow: 3.2, color: zc.edge });
    for(let i = 0; i < 12; i++){
      const a = Math.random() * 6.2832, sp = 1 + Math.random() * 3;
      spawnP({ type: 'star', x: lx, y: ly, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 1, life: 0.5 + Math.random() * 0.4, size: 0.09 + Math.random() * 0.06, color: i % 2 ? '#fff3c4' : zc.edge, g: 3, drag: 1.4 });
    }
  }
  function spawnComboBurst(){
    const pal = palAt(player.y);
    spawnP({ type: 'ring', x: player.x, y: player.y + CFG.H * 0.55, vx: 0, vy: 1.2, life: 0.42, size: 0.4, grow: 3.4, color: '#ffd76a' });
    for(let i = 0; i < 14; i++){
      const a = Math.random() * 6.2832, sp = 1.5 + Math.random() * 4;
      spawnP({ type: 'star', x: player.x, y: player.y + CFG.H * 0.55, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 1.5, life: 0.45 + Math.random() * 0.35, size: 0.08 + Math.random() * 0.07, color: i % 3 === 0 ? '#ffffff' : (i % 3 === 1 ? '#ffd76a' : pal.edge), g: 4, drag: 1.6 });
    }
  }
  function spawnSummitFx(){
    for(let i = 0; i < 46; i++){
      const a = Math.random() * 6.2832, sp = 2 + Math.random() * 7;
      spawnP({ type: 'star', x: player.x, y: player.y + 1, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 3, life: 0.8 + Math.random() * 0.8, size: 0.1 + Math.random() * 0.09, color: ['#ffd76a', '#fff3c4', '#8fe3ff', '#ff9bb8', '#ffffff'][i % 5], g: 6, drag: 1.1 });
    }
    spawnP({ type: 'ring', x: player.x, y: player.y + 0.9, vx: 0, vy: 1, life: 0.8, size: 0.5, grow: 5, color: '#ffd76a' });
  }

  const popups = [];
  function addPopup(text, x, y, color){ if(popups.length > 12) popups.shift(); popups.push({ text: text, x: x, y: y, color: color || '#fff', t: 0, life: 1.15 }); }
  function updatePopups(dt){
    for(let i = popups.length - 1; i >= 0; i--){
      const p = popups[i]; p.t += dt; p.y += dt * 1.0;
      if(p.t >= p.life) popups.splice(i, 1);
    }
  }

  // ===================================================================
  // 10. GAME FLOW (title / run / pause / summit / exit)
  // ===================================================================
  let bannerTimer = 0;
  function showBanner(tag, name, sub, cls){
    bannerTagEl.textContent = tag; bannerNameEl.textContent = name; bannerSubEl.textContent = sub;
    bannerEl.className = 'banner show' + (cls ? ' ' + cls : '');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function(){ bannerEl.classList.remove('show'); }, 2500);
  }
  function hideBanner(){ bannerEl.classList.remove('show'); }

  let comboPopTimer = 0;
  function showComboPop(text, sub){
    comboPopEl.innerHTML = '';
    comboPopEl.appendChild(document.createTextNode(text));
    if(sub){ const s = document.createElement('small'); s.textContent = sub; comboPopEl.appendChild(s); }
    comboPopEl.classList.remove('show');
    void comboPopEl.offsetWidth;
    comboPopEl.classList.add('show');
    clearTimeout(comboPopTimer);
    comboPopTimer = setTimeout(function(){ comboPopEl.classList.remove('show'); }, 1300);
  }

  function updateSoundBtn(){ btnSound.classList.toggle('muted', saved.muted); }

  function toTitle(){
    if(saved.best > 0.05) saveBest();
    state.name = 'title'; state.summitOpen = false; paused = false;
    pauseEl.classList.add('hidden'); summitEl.classList.add('hidden');
    document.body.dataset.state = 'title';
    titleEl.classList.remove('hide');
    hudEl.classList.add('hidden'); menuBtn.classList.add('hidden');
    comboPopEl.classList.remove('show');
    buildWorld(); resetRuntime();
    player.x = -2.7; player.y = 0; player.vx = 0; player.vy = 0; player.facing = 1; player.grounded = true; player.groundRef = null; player.sliding = false; player.kickAnim = 0; player.squash = 0;
    run.combo = 0; run.falls = 0; run.time = 0; run.cpIndex = 0; run.cpY = 0; run.zone = 0; run.summit = false; run.endless = false;
    cam.y = -1.55; cam.shake = 0; particles.length = 0; popups.length = 0;
    lastComboShown = -1; lastFallShown = -1; lastZoneShown = -1;
    hideBanner(); refreshTitleBadge(); refreshProgDotsClasses(); updateProgDots(); updateHud(true); updateProg();
  }
  function resetRuntime(){
    lastTouchSide = 0; wallCoyote = 0; groundCoyote = 0; jumpBuf = 0; lastKickSide = 0; lastKickTime = -99; slideSparkT = 0;
    fx.hitFlash = 0; fx.comboBurst = 0;
  }

  function startRun(){
    paused = false; state.name = 'playing'; state.summitOpen = false;
    pauseEl.classList.add('hidden'); summitEl.classList.add('hidden');
    buildWorld(); resetRuntime();
    run.time = 0; run.falls = 0; run.combo = 0; run.maxCombo = 0; run.cpIndex = 0; run.cpY = 0; run.zone = 0;
    run.summit = false; run.summitTime = 0; run.endless = false; run.newBest = false; run.bestBefore = saved.best; run.kicks = 0; run.jumps = 0;
    player.x = 0; player.y = 0; player.vx = 0; player.vy = 0; player.grounded = true; player.groundRef = null; player.facing = 1; player.sliding = false; player.kickAnim = 0; player.squash = 0; player.invuln = 0;
    cam.y = -0.5; cam.shake = 0; particles.length = 0; popups.length = 0;
    document.body.dataset.state = 'playing';
    titleEl.classList.add('hide'); hudEl.classList.remove('hidden'); menuBtn.classList.remove('hidden');
    comboPopEl.classList.remove('show');
    lastComboShown = -1; lastFallShown = -1; lastZoneShown = -1;
    refreshProgDotsClasses();
    updateSoundBtn(); updateHud(true); updateProg(); updateProgDots();
    showBanner('1구역', '네온 수직 샤프트', '벽에 붙어 점프로 차고 오르기!', 'zone z0');
    lastNow = 0;
  }

  function openPause(){
    if(state.name !== 'playing' || paused) return;
    paused = true; document.body.dataset.state = 'paused';
    updatePauseStats(); pauseEl.classList.remove('hidden'); Sound.ui();
  }
  function closePause(){
    if(state.name !== 'playing') return;
    paused = false; pauseEl.classList.add('hidden'); document.body.dataset.state = 'playing'; lastNow = 0;
  }
  function updatePauseStats(){
    const zi = zoneIndexAt(player.y);
    pauseInfoEl.textContent = ZONES[zi].tag + ' · ' + ZONES[zi].name;
    pauseHeightEl.textContent = fmtM(player.y);
    pauseComboEl.textContent = 'x' + run.maxCombo;
    pauseFallsEl.textContent = String(run.falls);
    pauseBestEl.textContent = saved.best > 0.05 ? fmtM(saved.best) : '—';
  }

  function reachedSummit(){
    if(run.summit) return;
    run.summit = true; run.summitTime = run.time;
    if(player.y > saved.best) saved.best = player.y;
    // 정상 앵커 체크포인트 활성 (무한 등반 재개·재도전 시 여기서 출발)
    run.cpIndex = 5; run.cpY = CFG.SUMMIT;
    for(let k = 0; k <= 5 && k < WORLD.cps.length; k++){ WORLD.cps[k].active = true; WORLD.cps[k].flag = 1; }
    updateProgDots();
    run.newBest = saved.best > run.bestBefore + 0.05;
    saveBest(); Sound.summit(); spawnSummitFx(); cam.shake = 0.45;
    paused = true; state.summitOpen = true; document.body.dataset.state = 'summit';
    sTimeEl.textContent = fmtTime(run.summitTime * 1000);
    sComboEl.textContent = 'x' + run.maxCombo;
    sFallsEl.textContent = String(run.falls);
    sBestEl.textContent = fmtM(saved.best);
    sNewEl.hidden = !run.newBest;
    summitEl.classList.remove('hidden');
  }
  function continueEndless(){
    if(state.name !== 'playing') return;
    summitEl.classList.add('hidden'); paused = false; state.summitOpen = false;
    document.body.dataset.state = 'playing';
    run.endless = true;
    // 정상 발판 위에서 무한 등반 시작
    run.cpIndex = 5; run.cpY = CFG.SUMMIT;
    for(let k = 0; k <= 5 && k < WORLD.cps.length; k++){ WORLD.cps[k].active = true; WORLD.cps[k].flag = 1; }
    const c = WORLD.cps[5]; if(c){ c.active = true; c.flag = 1; }
    updateProgDots();
    const g = wallGeom(CFG.SUMMIT);
    player.x = g.left + 1.4; player.y = CFG.SUMMIT; player.vx = 0; player.vy = 0; player.grounded = true; player.groundRef = null; player.invuln = 0.7;
    run.combo = 0; lastKickSide = 0; lastTouchSide = 0; jumpBuf = 0; cam.y = player.y - VIEW.viewH * 0.34;
    Sound.zoneUp();
    showBanner('∞', '무한 등반 시작!', '정상 위에서 벽점프 콤보를 이어가라', 'zone z4');
    lastNow = 0;
  }

  function exitGame(){
    try { if(window.parent) window.parent.postMessage({ type: 'pb_exit' }, '*'); } catch(e){}
    pauseEl.classList.add('hidden'); summitEl.classList.add('hidden'); paused = false;
    toTitle();
  }

  function respawnAtCp(){
    ensureDyn(run.cpY + 30);
    let c = WORLD.cps[Math.min(run.cpIndex, WORLD.cps.length - 1)];
    if(!c) c = WORLD.cps[0];
    let sx = 0;
    if(c.y > 0.01){ const g = wallGeom(c.y); sx = g.left + Math.min(1.35, c.ledgeW * 0.5); }
    player.x = sx; player.y = c.y; player.vx = 0; player.vy = 0;
    player.grounded = true; player.groundRef = null; player.sliding = false; player.kickAnim = 0; player.squash = 0; player.facing = 1;
    player.invuln = 0.7;
    jumpBuf = 0; wallCoyote = 0; groundCoyote = 0; lastTouchSide = 0; slideSparkT = 0;
    cam.y = Math.max(-0.6, player.y - VIEW.viewH * 0.34);
    try { fadeEl.style.opacity = '0.85'; setTimeout(function(){ fadeEl.style.opacity = '0'; }, 50); } catch(e){}
  }

  function kickCombo(side){
    if(lastKickSide !== 0 && lastKickSide !== side && (run.time - lastKickTime) <= CFG.COMBO_WINDOW) run.combo++;
    else run.combo = 1;
    lastKickSide = side; lastKickTime = run.time;
    if(run.combo > run.maxCombo) run.maxCombo = run.combo;
    const c = run.combo;
    let text = '', sub = '';
    if(c === 5){ text = 'x5!'; sub = '벽 타기 달인'; }
    else if(c === 10){ text = 'x10!'; sub = '벽점프 고수'; }
    else if(c === 15){ text = 'x15!'; sub = '벽을 걷는 자'; }
    else if(c === 20){ text = 'x20!'; sub = '하늘 정복'; }
    else if(c > 20 && c % 10 === 0){ text = 'x' + c + '!!'; sub = '끝없는 벽점프'; }
    if(text){ showComboPop(text, sub); Sound.combo(c); spawnComboBurst(); fx.comboBurst = 1; }
  }

  function doGroundJump(dir){
    run.jumps++;
    player.vy = CFG.JUMP_V;
    player.vx += dir * 1.6;
    player.grounded = false; player.groundRef = null; groundCoyote = 0; jumpBuf = 0;
    player.squash = -0.5;
    Sound.jump();
    const g = wallGeom(player.y + 0.1);
    for(let i = 0; i < 5; i++) spawnP({ type: 'dust', x: player.x + (Math.random() - 0.5) * 0.6, y: player.y + 0.05, vx: (Math.random() - 0.5) * 2.2, vy: 0.6 + Math.random() * 1.4, life: 0.3 + Math.random() * 0.16, size: 0.12, grow: 1.6, color: css(palAt(player.y).edgeRgb, 0.7), drag: 2 });
  }
  function doWallKick(side, dir){
    run.kicks++;
    kickCombo(side);
    let kvx = -side * CFG.KICK_VX;
    // 입력이 반대 벽(차고 나갈 방향)을 향하면 조금 더 빠르게 — 벽 쪽 입력은 페널티 없음(터치 느낌 우선)
    const dirS = dir > 0.25 ? 1 : (dir < -0.25 ? -1 : 0);
    if(dirS === -side) kvx = -side * (CFG.KICK_VX + 1.2);
    player.vx = kvx;
    player.vy = CFG.KICK_VY;
    player.grounded = false; player.groundRef = null; groundCoyote = 0; wallCoyote = 0; jumpBuf = 0;
    player.facing = -side; player.kickAnim = 0.16; player.sliding = false;
    spawnKickFx(side);
    Sound.kick(run.combo);
    cam.shake = Math.max(cam.shake, 0.1 + Math.min(0.12, run.combo * 0.008));
  }
  function doBounce(bp, side){
    run.kicks++;
    bp.cool = 0.55;
    kickCombo(side);
    player.vy = CFG.BOUNCE_VY; player.vx = -side * CFG.BOUNCE_VX;
    player.grounded = false; player.groundRef = null; groundCoyote = 0; wallCoyote = 0; jumpBuf = 0;
    player.facing = -side; player.kickAnim = 0.2; player.sliding = false;
    const g = wallGeom(bp.y0 + 0.3);
    const wx = side < 0 ? g.left : g.right;
    const wy = player.y + CFG.H * 0.5;
    spawnP({ type: 'ring', x: wx - side * 0.25, y: wy, vx: 0, vy: 1, life: 0.4, size: 0.3, grow: 3.2, color: '#9dff6a' });
    for(let i = 0; i < 10; i++){
      spawnP({ type: 'spark', x: wx - side * 0.2, y: wy + (Math.random() - 0.5) * 0.8, vx: -side * (3 + Math.random() * 5), vy: 2 + Math.random() * 6, life: 0.28 + Math.random() * 0.2, size: 0.055, color: i % 2 ? '#d6ffb8' : '#9dff6a', g: 5 });
    }
    addPopup('바운스!', player.x, player.y + 2.3, '#9dff6a');
    Sound.bounce();
    cam.shake = Math.max(cam.shake, 0.24);
  }
  function hit(kind, text){
    if(player.invuln > 0) return;
    run.falls++; run.combo = 0; lastKickSide = 0;
    fx.hitFlash = 1; cam.shake = 0.55;
    spawnHitBurst(player.x, player.y + CFG.H * 0.5);
    addPopup(text, player.x, player.y + 2.3, '#ff7d92');
    if(kind === 'laser' || kind === 'strip') Sound.zap(); else Sound.fall();
    respawnAtCp();
  }
  function onLand(wasGrounded, y){
    if(wasGrounded) return;
    player.squash = 0.7;
    Sound.land();
    for(let i = 0; i < 5; i++) spawnP({ type: 'dust', x: player.x + (Math.random() - 0.5) * 0.7, y: y + 0.04, vx: (Math.random() - 0.5) * 2.4, vy: 0.4 + Math.random() * 1.1, life: 0.28 + Math.random() * 0.14, size: 0.12, grow: 1.7, color: 'rgba(230,240,255,0.7)', drag: 2.2 });
    if(run.combo >= 3) addPopup('콤보 종료', player.x, y + 2.0, '#cfe3ff');
    run.combo = 0; lastKickSide = 0;
  }

  // ---- 체크포인트 / 구역 배너 ----
  function activateCp(i){
    const c = WORLD.cps[i];
    for(let k = 0; k <= i && k < WORLD.cps.length; k++){ WORLD.cps[k].active = true; WORLD.cps[k].flag = 1; }
    c.active = true; c.flag = 1;
    run.cpIndex = i; run.cpY = Math.max(run.cpY, c.y);
    run.zone = zoneIndexAt(c.y);
    spawnCheckpointFx(c);
    refreshProgDotsClasses(); updateProgDots();
    if(c.summit){ Sound.zoneUp(); return; } // 정상은 정상 모달이 대신한다
    Sound.checkpoint();
    if(c.y > CFG.SUMMIT + 0.1){
      showBanner('체크포인트', '무한 등반 ' + Math.round(c.y) + 'm', '여기서부터 다시 시작', 'zone z4');
    } else {
      const z = ZONES[c.zone];
      showBanner('체크포인트', z.tag + ' · ' + z.name, '여기서부터 다시 시작', 'zone z' + c.zone);
    }
  }

  // ===================================================================
  // 11. SIMULATION
  // ===================================================================
  const input = { jx: 0, keys: {}, testX: 0, hasTest: false };
  function getDir(){
    let x = input.jx;
    if(input.hasTest) x = input.testX;
    const k = input.keys;
    if(k.KeyA || k.ArrowLeft) x -= 1;
    if(k.KeyD || k.ArrowRight) x += 1;
    if(x > 1) x = 1; else if(x < -1) x = -1;
    if(state.name !== 'playing' || paused) x = 0;
    return x;
  }
  function queueJump(){ if(state.name !== 'playing' || paused) return; jumpBuf = CFG.JUMP_BUF; }

  function tryLand(prevY, wasGrounded){
    const HW = CFG.HW * 0.72;
    // 바닥
    if(player.y <= 0 && player.vy <= 0){
      player.y = 0; player.vy = 0; player.grounded = true; player.groundRef = null;
      onLand(wasGrounded, 0);
      return;
    }
    if(player.vy > 0) return;
    // 체크포인트 발판 (한 방향: 위에서만)
    for(let i = 1; i < WORLD.cps.length; i++){
      const c = WORLD.cps[i];
      if(c.y > prevY + 0.03 || c.y < player.y - 0.03) continue;
      if(prevY >= c.y - 0.02 && player.y <= c.y){
        const g = wallGeom(c.y);
        const x0 = g.left, x1 = g.left + c.ledgeW;
        if(player.x + HW > x0 && player.x - HW < x1){
          player.y = c.y; player.vy = 0; player.grounded = true; player.groundRef = null;
          onLand(wasGrounded, c.y);
          return;
        }
      }
    }
    // 부서지는 벽돌 (위에서만)
    for(let i = 0; i < WORLD.bricks.length; i++){
      const b = WORLD.bricks[i];
      if(b.state === 'broken') continue;
      if(prevY >= b.top - 0.02 && player.y <= b.top){
        const g = wallGeom(b.top);
        const x0 = b.side < 0 ? g.left : g.right - b.w;
        const x1 = b.side < 0 ? g.left + b.w : g.right;
        if(player.x + HW > x0 && player.x - HW < x1){
          player.y = b.top; player.vy = 0; player.grounded = true; player.groundRef = b;
          if(b.state === 'idle'){ b.state = 'shake'; b.t = 0; Sound.crack(); }
          onLand(wasGrounded, b.top);
          return;
        }
      }
    }
  }
  function updateBricks(dt){
    for(let i = 0; i < WORLD.bricks.length; i++){
      const b = WORLD.bricks[i];
      if(b.state === 'shake'){
        b.t += dt;
        if(b.t >= CFG.BRICK_BREAK){
          b.state = 'broken'; b.t = 0; b.cool = CFG.BRICK_RESPAWN;
          if(player.groundRef === b){ player.grounded = false; player.groundRef = null; groundCoyote = 0; }
          const g = wallGeom(b.top);
          const cx = b.side < 0 ? g.left + b.w * 0.5 : g.right - b.w * 0.5;
          for(let k = 0; k < 10; k++) spawnP({ type: 'dust', x: cx + (Math.random() - 0.5) * b.w, y: b.top - 0.2 - Math.random() * 0.3, vx: (Math.random() - 0.5) * 3, vy: -0.5 + Math.random() * 1.5, life: 0.5 + Math.random() * 0.3, size: 0.14 + Math.random() * 0.1, grow: 1.2, color: '#c98b5c', g: 14, drag: 0.6 });
          addPopup('와르르!', cx, b.top + 0.7, '#ffcf9a');
          Sound.crumble();
        }
      } else if(b.state === 'broken'){
        b.t += dt; b.cool -= dt;
        if(b.cool <= 0){ b.state = 'idle'; b.t = 0; }
      }
    }
  }

  function checkHazards(g){
    if(player.invuln > 0) return;
    const py0 = player.y + 0.06, py1 = player.y + CFG.H - 0.06;
    const sy0 = player.y + 0.05, sy1 = player.y + 0.95;   // 가시(발목 높이)는 다리 부분에만 걸린다
    for(let i = 0; i < WORLD.hazards.length; i++){
      const h = WORLD.hazards[i];
      if(h.kind === 'strip'){
        if(h.y1 < sy0 || h.y0 > sy1) continue;
        if(h.side < 0){ if(player.x - CFG.HW < g.left + h.protrude - 0.02){ hit('strip', '🔺 가시 함정!'); return; } }
        else { if(player.x + CFG.HW > g.right - h.protrude + 0.02){ hit('strip', '🔺 가시 함정!'); return; } }
      } else if(h.kind === 'laser'){
        if(h.y + 0.13 > py0 && h.y - 0.13 < py1 && laserState(h) === 1){ hit('laser', '⚡ 레이저!'); return; }
      }
    }
  }

  function simulate(dt){
    if(state.name === 'title'){
      worldT += dt;
      updateParticles(dt);
      ambientT -= dt; if(ambientT <= 0){ ambientT = 0.11; spawnAmbient(); }
      cam.y += (-1.55 - cam.y) * Math.min(1, 3 * dt);
      fx.hitFlash = Math.max(0, fx.hitFlash - dt * 3);
      updatePopups(dt);
      updateHud(false);
      return;
    }
    if(paused) return;
    worldT += dt; run.time += dt;
    // 타이머류
    if(jumpBuf > 0) jumpBuf = Math.max(0, jumpBuf - dt);
    if(wallCoyote > 0) wallCoyote = Math.max(0, wallCoyote - dt);
    if(groundCoyote > 0) groundCoyote = Math.max(0, groundCoyote - dt);
    if(player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);
    if(player.kickAnim > 0) player.kickAnim = Math.max(0, player.kickAnim - dt);
    if(player.squash !== 0) player.squash *= Math.max(0, 1 - 10 * dt);
    if(Math.abs(player.squash) < 0.01) player.squash = 0;
    fx.hitFlash = Math.max(0, fx.hitFlash - dt * 3.5);
    if(cam.shake > 0) cam.shake = Math.max(0, cam.shake - dt * 2.2);
    for(let i = 0; i < WORLD.bounces.length; i++){ if(WORLD.bounces[i].cool > 0) WORLD.bounces[i].cool = Math.max(0, WORLD.bounces[i].cool - dt); }

    ensureDyn(player.y + 26);
    const dir = getDir();
    const p = player;

    // ---- 수평 제어 ----
    if(p.grounded){
      p.vx += (dir * CFG.MOVE - p.vx) * Math.min(1, 18 * dt);
      if(dir === 0) p.vx *= Math.max(0, 1 - 16 * dt);
      if(Math.abs(p.vx) > 0.3) runPhase += Math.abs(p.vx) * dt * 1.5;
    } else if(dir !== 0){
      p.vx = clamp(p.vx + dir * CFG.AIR_ACC * dt, -CFG.AIR_MAX, CFG.AIR_MAX);
    } else {
      p.vx *= Math.max(0, 1 - 0.7 * dt);
    }

    // ---- 중력 & 적분 ----
    p.vy -= CFG.GRAV * dt;
    if(p.vy < -CFG.MAX_FALL) p.vy = -CFG.MAX_FALL;
    p.x += p.vx * dt;
    const prevY = p.y;
    p.y += p.vy * dt;

    // ---- 착지 ----
    const wasGrounded = p.grounded;
    p.grounded = false; p.groundRef = null;
    tryLand(prevY, wasGrounded);
    if(wasGrounded && !p.grounded) groundCoyote = CFG.GROUND_COYOTE;
    if(p.grounded) groundCoyote = 0;

    // ---- 벽 ----
    const g = wallGeomAt(p.y + 0.05, p.y + CFG.H - 0.05);
    let touch = 0;
    if(p.x - CFG.HW <= g.left + 0.001){ p.x = g.left + CFG.HW; if(p.vx < 0) p.vx = 0; touch = -1; }
    else if(p.x + CFG.HW >= g.right - 0.001){ p.x = g.right - CFG.HW; if(p.vx > 0) p.vx = 0; touch = 1; }
    if(touch !== 0){ lastTouchSide = touch; wallCoyote = CFG.WALL_COYOTE; }
    p.touch = touch;

    // ---- 벽 붙기(슬라이드) ----
    const wasSliding = p.sliding;
    let slidingNow = false;
    if(touch !== 0 && !p.grounded && p.vy < 0.8){
      const cap = slideCapAt(p.y);
      if(p.vy < -cap) p.vy = -cap;
      slidingNow = true;
    }
    p.sliding = slidingNow; if(slidingNow) p.slideSide = touch;
    if(slidingNow){
      if(!wasSliding) Sound.slide();
      slideSparkT -= dt;
      if(slideSparkT <= 0){ slideSparkT = 0.045; spawnSlideSpark(touch); }
    }

    // ---- 바운스 월 (닿으면 자동 발사) ----
    if(touch !== 0 && !p.grounded){
      for(let i = 0; i < WORLD.bounces.length; i++){
        const bp = WORLD.bounces[i];
        if(bp.side !== touch || bp.cool > 0) continue;
        if(p.y + CFG.H > bp.y0 + 0.08 && p.y < bp.y1 - 0.06 && p.vy < 12.5){ doBounce(bp, touch); break; }
      }
    }

    // ---- 점프 / 벽차기 (버퍼) ----
    if(jumpBuf > 0 && !paused){
      if(p.grounded || groundCoyote > 0){
        doGroundJump(dir);
      } else if(touch !== 0 || wallCoyote > 0){
        doWallKick(touch !== 0 ? touch : lastTouchSide, dir);
      }
    }

    // ---- 위험 요소 ----
    updateBricks(dt);
    checkHazards(wallGeomAt(p.y + 0.05, p.y + CFG.H - 0.05));

    // ---- 체크포인트 (정상 발판은 reachedSummit 에서만 활성) ----
    let guard = 0;
    while(run.cpIndex + 1 < WORLD.cps.length && guard++ < 6){
      const c = WORLD.cps[run.cpIndex + 1];
      if(c.summit) break;
      if(c.y <= run.cpY + 0.01){ run.cpIndex++; continue; }
      if(p.y + CFG.H * 0.55 >= c.y - 0.2){ activateCp(run.cpIndex + 1); } else break;
    }

    // ---- 천공 정상 ----
    if(!run.summit && p.y >= CFG.SUMMIT - 0.15) reachedSummit();

    // ---- 추락 ----
    if(p.y < run.cpY - CFG.FALL_MARGIN){
      run.falls++; run.combo = 0; lastKickSide = 0;
      addPopup('추락!', p.x, p.y + 1.6, '#ffb3c0');
      Sound.fall(); cam.shake = 0.35;
      respawnAtCp();
    }
    if(p.y < -4) respawnAtCp();

    // ---- 최고 기록 ----
    if(p.y > saved.best + 0.049){
      saved.best = p.y; run.newBest = saved.best > run.bestBefore + 0.05;
      const fl = Math.floor(saved.best);
      if(fl !== saved._fl){ saved._fl = fl; saveBest(); }
    }

    // ---- 카메라 ----
    const targetY = Math.max(-0.6, p.y - VIEW.viewH * 0.34);
    cam.y += (targetY - cam.y) * Math.min(1, 8.5 * dt);
    if(Math.abs(targetY - cam.y) > 8) cam.y = targetY;

    // ---- 파티클/팝업 ----
    updateParticles(dt);
    ambientT -= dt; if(ambientT <= 0){ ambientT = 0.1; spawnAmbient(); }
    updatePopups(dt);

    updateHud(false); updateProg(); refreshProgDotsClasses(); updateProgDots();
  }

  function step(dt){
    if(frozen) return;
    simulate(dt);
  }

  // ===================================================================
  // 12. HUD
  // ===================================================================
  let lastComboShown = -1, lastFallShown = -1, lastZoneShown = -1;
  let comboChipTimer = 0, fallsChipTimer = 0;
  function updateHud(force){
    const h = state.name === 'playing' ? Math.max(0, player.y) : Math.max(0, player.y);
    const bestV = Math.max(saved.best, state.name === 'playing' ? player.y : 0);
    heightNumEl.textContent = fmtM(h);
    bestNumEl.textContent = fmtM(state.name === 'playing' ? bestV : saved.best);
    const c = state.name === 'playing' ? run.combo : 0;
    if(force || c !== lastComboShown){
      comboNumEl.textContent = String(c);
      comboChipEl.classList.toggle('hot', c >= 5);
      if(!force && c > lastComboShown){ comboChipEl.classList.remove('bump'); void comboChipEl.offsetWidth; comboChipEl.classList.add('bump'); }
      lastComboShown = c;
    }
    if(force || run.falls !== lastFallShown){
      fallsNumEl.textContent = String(run.falls);
      if(!force && run.falls !== lastFallShown){ fallsChipEl.classList.remove('bump'); void fallsChipEl.offsetWidth; fallsChipEl.classList.add('bump'); }
      lastFallShown = run.falls;
    }
    const zi = zoneIndexAt(state.name === 'playing' ? Math.max(0, player.y) : 0);
    const endlessNow = state.name === 'playing' && run.endless && player.y >= CFG.SUMMIT - 0.5;
    const ziKey = zi + (endlessNow ? 100 : 0);
    if(force || ziKey !== lastZoneShown){
      if(endlessNow){ zoneTagEl.textContent = '∞'; zoneNameEl.textContent = '무한 등반'; }
      else { zoneTagEl.textContent = ZONES[zi].tag; zoneNameEl.textContent = ZONES[zi].name; }
      lastZoneShown = ziKey;
    }
  }
  function updateProg(){
    const pct = clamp(Math.max(0, player.y) / CFG.SUMMIT, 0, 1) * 100;
    progFillEl.style.width = pct.toFixed(1) + '%';
    progMarkerEl.style.left = pct.toFixed(1) + '%';
  }
  function updateProgDots(){
    if(!progDotsEl) return;
    const kids = progDotsEl.children;
    for(let i = 0; i < kids.length; i++){
      const on = i < WORLD.cps.length ? WORLD.cps[i].active : false;
      kids[i].classList.toggle('on', !!on);
    }
  }

  // ===================================================================
  // 13. RENDER
  // ===================================================================
  function drawCloud(c, x, y, r, alpha, col){
    c.fillStyle = col || '#ffffff';
    c.globalAlpha = alpha;
    c.beginPath();
    c.arc(x, y, r, 0, 6.2832);
    c.arc(x + r * 0.95, y + r * 0.14, r * 0.76, 0, 6.2832);
    c.arc(x - r * 0.95, y + r * 0.2, r * 0.68, 0, 6.2832);
    c.arc(x + r * 0.18, y - r * 0.42, r * 0.66, 0, 6.2832);
    c.fill();
    c.globalAlpha = 1;
  }
  const CLOUDS = (function(){
    const arr = [];
    for(let i = 0; i < 30; i++) arr.push({ x: hash(i * 3.7), y: -6 + i * 7.4 + hash(i * 9.1) * 4, s: 0.6 + hash(i * 5.3) * 1.5, a: 0.10 + hash(i * 2.9) * 0.2, v: 0.4 + hash(i * 8.3) * 1.2 });
    return arr;
  })();
  const STARS = (function(){
    const arr = [];
    for(let i = 0; i < 64; i++) arr.push({ x: hash(i * 4.3), y: hash(i * 6.1), r: 0.5 + hash(i * 7.9) * 1.3, ph: hash(i * 2.3) * 6.28, sp: 1 + hash(i * 1.7) * 2 });
    return arr;
  })();

  function drawSky(c, W, H, shx, shy){
    const S = VIEW.S;
    const pTop = palAt(cam.y + VIEW.viewH), pBot = palAt(cam.y);
    const gr = c.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, pTop.skyTop); gr.addColorStop(1, pBot.skyBot);
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
    // 별 (낮은 구역에서 뚜렷, 천공에선 옅게)
    const starFade = 1 - 0.75 * clamp((cam.y - 55) / 40, 0, 1);
    for(let i = 0; i < STARS.length; i++){
      const s = STARS[i];
      const sx = mod(s.x * W + shx * 0.3, W);
      const sy = mod(s.y * H - cam.y * S * 0.16 + 2000, H + 20) - 10;
      const tw = 0.45 + 0.55 * Math.sin(worldT * s.sp + s.ph);
      c.globalAlpha = (0.25 + 0.45 * tw) * starFade;
      c.fillStyle = i % 5 === 0 ? '#bfe9ff' : '#ffffff';
      c.beginPath(); c.arc(sx, sy, s.r, 0, 6.2832); c.fill();
    }
    c.globalAlpha = 1;
    // 고도가 높아지면 눈부신 태양 광휘
    const sunT = clamp((cam.y - 58) / 40, 0, 1);
    if(sunT > 0.01){
      const rg = c.createRadialGradient(W * 0.5, H * 0.2, 4, W * 0.5, H * 0.2, W * 0.42);
      rg.addColorStop(0, 'rgba(255,246,214,' + (0.5 * sunT) + ')');
      rg.addColorStop(0.3, 'rgba(255,230,170,' + (0.2 * sunT) + ')');
      rg.addColorStop(1, 'rgba(255,230,170,0)');
      c.fillStyle = rg; c.fillRect(0, 0, W, H);
    }
    // 구름 (패럴랙스)
    for(let i = 0; i < CLOUDS.length; i++){
      const cl = CLOUDS[i];
      const py = H - ((cl.y - cam.y * 0.42) * S * 0.72);
      if(py < -140 || py > H + 140) continue;
      const px = mod(cl.x * (W + 260) + worldT * cl.v * 7 + 2000, W + 260) - 130;
      const bright = clamp((cl.y - 60) / 40, 0, 1);
      drawCloud(c, px + shx * 0.2, py, (16 + 26 * cl.s) * (S / 31), cl.a * (0.55 + 0.6 * bright), bright > 0.5 ? '#ffffff' : '#cfe4ff');
    }
  }

  function drawFarLayer(c, yBot, yTop){
    // 먼 탑 실루엣 (시차 0.65) — 낮은 구역에서만 뚜렷하고 천공에선 사라진다
    const fade = 1 - clamp((cam.y - 62) / 22, 0, 1);
    if(fade <= 0.01) return;
    c.save();
    c.translate(0, cam.y * 0.35);
    const sp = [[-2.7, 0.9, 138], [0.1, 0.62, 152], [2.5, 1.0, 132]];
    for(let i = 0; i < sp.length; i++){
      const bx = sp[i][0], w = sp[i][1], top = sp[i][2];
      c.fillStyle = 'rgba(8,12,34,' + (0.3 * fade) + ')';
      c.fillRect(bx - w / 2, -30, w, top + 30);
      c.beginPath(); c.moveTo(bx - w / 2, top); c.lineTo(bx, top + w * 1.1); c.lineTo(bx + w / 2, top); c.closePath(); c.fill();
      for(let k = 0; k < 8; k++){
        const wy = 14 + k * 22 + hash(i * 7 + k) * 8;
        if(wy > top) break;
        c.fillStyle = (k + i) % 3 === 0 ? 'rgba(140,225,255,' + (0.2 * fade) + ')' : 'rgba(255,210,130,' + (0.15 * fade) + ')';
        c.fillRect(bx - w * 0.22, wy, w * 0.16, 0.5);
        c.fillRect(bx + w * 0.06, wy + 2, w * 0.16, 0.5);
      }
    }
    c.restore();
  }

  function drawWalls(c, yBot, yTop){
    const step = 0.4;
    // 표본
    const sy = [], sl = [], sr = [];
    let y = yBot;
    while(y < yTop + step){ const gg = wallGeom(y); sy.push(y); sl.push(gg.left); sr.push(gg.right); y += step; }
    const n = sy.length;
    // 벽 색 그라디언트 (화면 전체 높이에 대해)
    function vgrad(key){
      const gr = c.createLinearGradient(0, yTop, 0, yBot);
      for(let k = 0; k <= 8; k++){
        const yy = yTop + (yBot - yTop) * k / 8;
        gr.addColorStop(k / 8, palAt(yy)[key]);
      }
      return gr;
    }
    // ---------- 왼쪽 벽 ----------
    c.beginPath();
    c.moveTo(-80, yBot);
    for(let i = 0; i < n; i++) c.lineTo(sl[i], sy[i]);
    c.lineTo(-80, yTop);
    c.closePath();
    c.fillStyle = vgrad('wall'); c.fill();
    // ---------- 오른쪽 벽 ----------
    c.beginPath();
    c.moveTo(80, yBot);
    for(let i = 0; i < n; i++) c.lineTo(sr[i], sy[i]);
    c.lineTo(80, yTop);
    c.closePath();
    c.fillStyle = vgrad('wall'); c.fill();

    // ---------- 안쪽 베벨 면 ----------
    const BEV = 0.46;
    c.beginPath();
    c.moveTo(sl[0], sy[0]);
    for(let i = 0; i < n; i++) c.lineTo(sl[i], sy[i]);
    for(let i = n - 1; i >= 0; i--) c.lineTo(sl[i] + BEV, sy[i]);
    c.closePath();
    c.fillStyle = vgrad('bevel'); c.fill();
    c.beginPath();
    c.moveTo(sr[0], sy[0]);
    for(let i = 0; i < n; i++) c.lineTo(sr[i], sy[i]);
    for(let i = n - 1; i >= 0; i--) c.lineTo(sr[i] - BEV, sy[i]);
    c.closePath();
    c.fillStyle = vgrad('bevel'); c.fill();

    // ---------- 벽면 이음선 / 기둥선 (얕은 디테일) ----------
    c.lineWidth = 0.05;
    const seam0 = Math.floor(yBot / 2.4) * 2.4;
    for(let yy = seam0; yy < yTop; yy += 2.4){
      c.strokeStyle = 'rgba(255,255,255,0.055)';
      c.beginPath(); c.moveTo(-40, yy); c.lineTo(wallGeom(yy).left - 0.1, yy); c.stroke();
      c.beginPath(); c.moveTo(40, yy); c.lineTo(wallGeom(yy).right + 0.1, yy); c.stroke();
    }
    for(let k = 0; k < 3; k++){
      const off = 1.3 + k * 2.2;
      c.strokeStyle = 'rgba(0,0,0,0.16)';
      for(let i = 0; i + 1 < n; i += 4){
        c.beginPath(); c.moveTo(sl[i] - off, sy[i]); c.lineTo(sl[i + 1] - off, sy[i + 1]); c.stroke();
        c.beginPath(); c.moveTo(sr[i] + off, sy[i]); c.lineTo(sr[i + 1] + off, sy[i + 1]); c.stroke();
      }
    }

    // ---------- 구역별 벽면 질감 ----------
    // (3구역 벽돌 질감 / 4구역 벽돌 / 2구역 유리 이음)
    const y0z = Math.max(yBot, 20), y1z = Math.min(yTop, 60);
    if(y1z > y0z){
      // 유리 벽: 세로 패널 선 + 대각 반사
      c.strokeStyle = 'rgba(200,250,255,0.10)'; c.lineWidth = 0.05;
      const gx0 = Math.floor(y0z / 3.2) * 3.2;
      for(let yy = gx0; yy < y1z; yy += 3.2){
        c.beginPath(); c.moveTo(-9, yy); c.lineTo(wallGeom(yy).left, yy + 1.6); c.stroke();
        c.beginPath(); c.moveTo(9, yy); c.lineTo(wallGeom(yy).right, yy + 1.6); c.stroke();
      }
    }
    const y0c = Math.max(yBot, 60), y1c = Math.min(yTop, 80);
    if(y1c > y0c){
      c.lineWidth = 0.04;
      const row0 = Math.floor(y0c / 0.5) * 0.5;
      let row = 0;
      for(let yy = row0; yy < y1c; yy += 0.5, row++){
        c.strokeStyle = 'rgba(0,0,0,0.2)';
        c.beginPath(); c.moveTo(wallGeom(yy).left - 2.6, yy); c.lineTo(wallGeom(yy).left, yy); c.stroke();
        c.beginPath(); c.moveTo(wallGeom(yy).right + 2.6, yy); c.lineTo(wallGeom(yy).right, yy); c.stroke();
        for(let vx = 0.3; vx < 2.6; vx += 0.62){
          const vxx = vx + (row % 2) * 0.31;
          c.beginPath(); c.moveTo(wallGeom(yy).left - vxx, yy); c.lineTo(wallGeom(yy).left - vxx, yy + 0.5); c.stroke();
          c.beginPath(); c.moveTo(wallGeom(yy).right + vxx, yy); c.lineTo(wallGeom(yy).right + vxx, yy + 0.5); c.stroke();
        }
      }
    }

    // ---------- 네온 그립 (발판 손잡이) ----------
    const gripStep = 1.15;
    const gStart = Math.ceil(yBot / gripStep) * gripStep;
    for(let yy = gStart; yy < yTop; yy += gripStep){
      const gg = wallGeom(yy);
      const pal = palAt(yy);
      const idx = Math.round(yy / gripStep);
      const len = 0.36 + hash(idx * 3.3) * 0.34;
      const col = pal.grip[idx & 1];
      // 왼쪽
      c.fillStyle = col;
      c.fillRect(gg.left + 0.09, yy - 0.055, len, 0.11);
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.fillRect(gg.left + 0.09, yy + 0.02, len, 0.035);
      // 오른쪽
      c.fillStyle = col;
      c.fillRect(gg.right - 0.09 - len, yy - 0.055, len, 0.11);
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.fillRect(gg.right - 0.09 - len, yy + 0.02, len, 0.035);
    }
    // 그립 글로우 (가산)
    c.save();
    c.globalCompositeOperation = 'lighter';
    for(let yy = gStart; yy < yTop; yy += gripStep){
      const gg = wallGeom(yy), pal = palAt(yy);
      const idx = Math.round(yy / gripStep);
      const len = 0.36 + hash(idx * 3.3) * 0.34;
      const gr = pal.gripRgb[idx & 1];
      c.fillStyle = css(gr, 0.16);
      c.fillRect(gg.left + 0.02, yy - 0.16, len + 0.14, 0.32);
      c.fillRect(gg.right - 0.02 - len - 0.14, yy - 0.16, len + 0.14, 0.32);
    }
    c.restore();

    // ---------- 벽 안쪽 모서리 네온 라인 + 글로우 ----------
    function edgePath(arr, dx){
      c.beginPath();
      c.moveTo(arr[0] + dx, sy[0]);
      for(let i = 1; i < n; i++) c.lineTo(arr[i] + dx, sy[i]);
    }
    c.lineJoin = 'round';
    edgePath(sl, 0); c.strokeStyle = vgrad('edge'); c.lineWidth = 0.085; c.stroke();
    edgePath(sr, 0); c.stroke();
    c.save();
    c.globalCompositeOperation = 'lighter';
    edgePath(sl, 0); c.strokeStyle = css(palAt(cam.y + VIEW.viewH * 0.5).edgeRgb, 0.13); c.lineWidth = 0.5; c.stroke();
    edgePath(sr, 0); c.stroke();
    c.restore();
  }

  // ---- 기능 요소 ----
  function drawSlab(c, s, yBot, yTop){
    if(s.y1 < yBot || s.y0 > yTop) return;
    const ym = (s.y0 + s.y1) / 2;
    const base = baseHalf(ym);
    const off = s.amp * (0.5 + 0.5 * Math.sin(worldT * s.w + s.phase));
    const oy = s.y0 - 0.25, oy2 = s.y1 + 0.25;
    const x0 = s.side < 0 ? -base : base - off;
    const x1 = s.side < 0 ? -base + off : base;
    // 유리판
    c.fillStyle = 'rgba(150,240,255,0.24)';
    c.fillRect(x0, s.y0, x1 - x0, s.y1 - s.y0);
    // 대각 반사
    c.save();
    c.beginPath(); c.rect(x0, s.y0, x1 - x0, s.y1 - s.y0); c.clip();
    c.strokeStyle = 'rgba(230,252,255,0.22)'; c.lineWidth = 0.14;
    for(let yy = s.y0 - 1; yy < s.y1 + 1; yy += 1.7){
      c.beginPath(); c.moveTo(x0 - 0.2, yy); c.lineTo(x1 + 0.2, yy + (x1 - x0)); c.stroke();
    }
    c.restore();
    // 안쪽 유리 모서리
    const ex = s.side < 0 ? x1 : x0;
    c.fillStyle = '#bdf7ff'; c.fillRect(ex - 0.06, s.y0, 0.12, s.y1 - s.y0);
    c.save(); c.globalCompositeOperation = 'lighter';
    c.fillStyle = 'rgba(140,240,255,0.22)'; c.fillRect(ex - 0.25, s.y0, 0.5, s.y1 - s.y0);
    c.restore();
    // 상하 프레임
    c.fillStyle = '#4b8ba6'; c.fillRect(x0, s.y0 - 0.16, x1 - x0, 0.16); c.fillRect(x0, s.y1, x1 - x0, 0.16);
    // 볼트
    c.fillStyle = '#d8fbff';
    for(let yy = s.y0 + 0.5; yy < s.y1; yy += 1.6){ c.beginPath(); c.arc(ex + (s.side < 0 ? -0.32 : 0.32), yy, 0.07, 0, 6.2832); c.fill(); }
  }

  function drawBounce(c, bp, yBot, yTop){
    if(bp.y1 < yBot || bp.y0 > yTop) return;
    const gg = wallGeom(bp.y0 + 0.2);
    const edge = bp.side < 0 ? gg.left : gg.right;
    const dir = -bp.side;
    const th = 0.28;
    const x0 = bp.side < 0 ? edge - 0.02 : edge - th + 0.02;
    const x1 = bp.side < 0 ? edge + th - 0.02 : edge + 0.02;
    const cool = bp.cool > 0;
    const pulse = 0.5 + 0.5 * Math.sin(worldT * 6.5 + bp.y0);
    const g = c.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, cool ? '#2a6a3e' : '#39b85e'); g.addColorStop(1, cool ? '#7adf8e' : '#b6ff8c');
    c.globalAlpha = cool ? 0.55 : 1;
    c.fillStyle = g; c.fillRect(x0, bp.y0, x1 - x0, bp.y1 - bp.y0);
    // 프레임
    c.fillStyle = '#12341f'; c.fillRect(x0, bp.y0 - 0.1, x1 - x0, 0.1); c.fillRect(x0, bp.y1, x1 - x0, 0.1);
    // 쉐브런(발사 방향)
    const cxs = edge + dir * 0.16;
    c.lineCap = 'round'; c.lineJoin = 'round';
    for(let k = 0; k < 4; k++){
      const yy = bp.y0 + 0.28 + k * (bp.y1 - bp.y0 - 0.56) / 3;
      const a = (cool ? 0.5 : 0.95) * (0.55 + 0.45 * pulse);
      c.strokeStyle = 'rgba(240,255,230,' + a + ')'; c.lineWidth = 0.1;
      c.beginPath();
      c.moveTo(cxs + dir * 0.02, yy + 0.24); c.lineTo(cxs + dir * 0.36, yy); c.lineTo(cxs + dir * 0.02, yy - 0.24);
      c.stroke();
    }
    c.lineCap = 'butt'; c.lineJoin = 'miter';
    c.globalAlpha = 1;
    // 글로우
    c.save(); c.globalCompositeOperation = 'lighter';
    c.fillStyle = 'rgba(120,255,120,' + (cool ? 0.05 : 0.12 + 0.1 * pulse) + ')';
    const gx = bp.side < 0 ? edge - 0.08 : edge - 0.62;
    c.fillRect(gx, bp.y0 - 0.12, 0.7, bp.y1 - bp.y0 + 0.24);
    c.restore();
  }

  function drawBrick(c, b, yBot, yTop){
    if(b.top < yBot - 0.6 || b.top > yTop + 0.6) return;
    if(b.state === 'broken') return;
    const gg = wallGeom(b.top);
    let x0 = b.side < 0 ? gg.left : gg.right - b.w;
    const shake = b.state === 'shake';
    const jx = shake ? Math.sin(b.t * 75) * 0.05 : 0;
    x0 += jx;
    const bh = 0.4;
    const bw = b.w / 3;
    for(let k = 0; k < 3; k++){
      const bx = x0 + k * bw + 0.02, bww = bw - 0.04;
      const g = c.createLinearGradient(0, b.top, 0, b.top - bh);
      g.addColorStop(0, shake ? '#e09a62' : '#c98250'); g.addColorStop(1, '#8a4f2c');
      c.fillStyle = g; c.fillRect(bx, b.top - bh, bww, bh);
      c.fillStyle = shake ? 'rgba(255,220,170,0.85)' : 'rgba(255,220,170,0.5)';
      c.fillRect(bx, b.top - 0.06, bww, 0.06);
      c.strokeStyle = 'rgba(60,26,10,0.5)'; c.lineWidth = 0.03; c.strokeRect(bx, b.top - bh, bww, bh);
      if(shake){
        c.strokeStyle = 'rgba(40,14,4,0.85)'; c.lineWidth = 0.045;
        c.beginPath(); c.moveTo(bx + bww * 0.2, b.top - 0.07); c.lineTo(bx + bww * 0.45, b.top - bh * 0.55); c.lineTo(bx + bww * 0.35, b.top - bh * 0.8); c.stroke();
        c.beginPath(); c.moveTo(bx + bww * 0.72, b.top - 0.08); c.lineTo(bx + bww * 0.6, b.top - bh * 0.6); c.stroke();
      }
    }
    if(shake){
      const k = clamp(b.t / CFG.BRICK_BREAK, 0, 1);
      c.save(); c.globalCompositeOperation = 'lighter';
      c.fillStyle = 'rgba(255,120,60,' + (0.14 + 0.3 * k) + ')';
      c.fillRect(x0, b.top - bh - 0.1, b.w, bh + 0.2);
      c.restore();
    }
  }

  function drawStrip(c, h, yBot, yTop){
    if(h.y1 < yBot || h.y0 > yTop) return;
    const gg = wallGeom((h.y0 + h.y1) / 2);
    const edge = h.side < 0 ? gg.left : gg.right;
    const dir = -h.side;
    const n = Math.max(4, Math.round((h.y1 - h.y0) / 0.09));
    const st = (h.y1 - h.y0) / n;
    const pulse = 0.5 + 0.5 * Math.sin(worldT * 5 + h.y0 * 1.7);
    // 베이스 바
    const x0 = h.side < 0 ? edge : edge - 0.16;
    c.fillStyle = '#5a1020'; c.fillRect(x0, h.y0, 0.16, h.y1 - h.y0);
    // 가시 삼각형들
    for(let k = 0; k < n; k++){
      const y0 = h.y0 + k * st + 0.015, y1 = y0 + st - 0.03, ym = (y0 + y1) / 2;
      const tip = edge + dir * (h.protrude + 0.04 + 0.05 * Math.sin(worldT * 7 + k));
      const gr = c.createLinearGradient(edge, 0, tip, 0);
      gr.addColorStop(0, '#9c1730'); gr.addColorStop(0.55, '#ff3b5c'); gr.addColorStop(1, '#ffd0d8');
      c.fillStyle = gr;
      c.beginPath(); c.moveTo(edge, y0); c.lineTo(tip, ym); c.lineTo(edge, y1); c.closePath(); c.fill();
    }
    // 경고 글로우
    c.save(); c.globalCompositeOperation = 'lighter';
    c.fillStyle = 'rgba(255,60,90,' + (0.08 + 0.1 * pulse) + ')';
    c.fillRect(h.side < 0 ? edge : edge - 0.8, h.y0, 0.8, h.y1 - h.y0);
    c.restore();
  }

  function drawLaser(c, l, yBot, yTop){
    if(l.y < yBot - 0.8 || l.y > yTop + 0.8) return;
    const gg = wallGeom(l.y);
    const w = gg.right - gg.left;
    const stt = laserState(l);
    // 이미터
    c.fillStyle = '#2a0c16'; c.fillRect(gg.left, l.y - 0.3, 0.34, 0.6); c.fillRect(gg.right - 0.34, l.y - 0.3, 0.34, 0.6);
    c.fillStyle = stt === 1 ? '#ff5a78' : (stt === -1 ? (Math.sin(worldT * 30) > 0 ? '#ffd0d8' : '#ff8a5c') : '#6a2434');
    c.beginPath(); c.arc(gg.left + 0.2, l.y, 0.1, 0, 6.2832); c.fill();
    c.beginPath(); c.arc(gg.right - 0.2, l.y, 0.1, 0, 6.2832); c.fill();
    if(stt === 1){
      const th = 0.055 + 0.012 * Math.sin(worldT * 42);
      c.save(); c.globalCompositeOperation = 'lighter';
      c.fillStyle = 'rgba(255,50,90,0.2)'; c.fillRect(gg.left + 0.3, l.y - 0.34, w - 0.6, 0.68);
      c.fillStyle = 'rgba(255,80,110,0.35)'; c.fillRect(gg.left + 0.3, l.y - 0.16, w - 0.6, 0.32);
      c.restore();
      c.fillStyle = 'rgba(255,60,95,0.9)'; c.fillRect(gg.left + 0.3, l.y - th * 1.6, w - 0.6, th * 3.2);
      c.fillStyle = '#fff2f4'; c.fillRect(gg.left + 0.3, l.y - th, w - 0.6, th * 2);
    } else if(stt === -1){
      const a = 0.3 + 0.35 * Math.abs(Math.sin(worldT * 26));
      c.fillStyle = 'rgba(255,110,130,' + a + ')';
      for(let x = gg.left + 0.35; x < gg.right - 0.4; x += 0.42) c.fillRect(x, l.y - 0.03, 0.2, 0.06);
    } else {
      c.fillStyle = 'rgba(120,30,50,0.28)'; c.fillRect(gg.left + 0.3, l.y - 0.02, w - 0.6, 0.04);
    }
  }

  function drawLedge(c, cp, yBot, yTop){
    if(cp.y <= 0.01) return;
    if(cp.y < yBot - 3 || cp.y > yTop + 1.5) return;
    const gg = wallGeom(cp.y);
    const x0 = gg.left, x1 = gg.left + cp.ledgeW, y = cp.y;
    const zc = ZONES[cp.zone === undefined ? 0 : cp.zone];
    // 지지 브래킷
    c.fillStyle = 'rgba(8,12,28,0.6)';
    c.beginPath(); c.moveTo(x0, y - 0.34); c.lineTo(x0, y - 1.15); c.lineTo(x0 + 0.95, y - 0.34); c.closePath(); c.fill();
    // 슬래브
    const gr = c.createLinearGradient(0, y, 0, y - 0.36);
    gr.addColorStop(0, '#3a4a78'); gr.addColorStop(1, '#141b34');
    c.fillStyle = gr; c.fillRect(x0 - 0.05, y - 0.36, cp.ledgeW + 0.05, 0.36);
    c.fillStyle = zc.edge; c.fillRect(x0 - 0.05, y - 0.07, cp.ledgeW + 0.05, 0.08);
    c.save(); c.globalCompositeOperation = 'lighter';
    c.fillStyle = css(hexRgb(zc.edge), 0.2); c.fillRect(x0 - 0.05, y - 0.2, cp.ledgeW + 0.05, 0.3);
    c.restore();
    // 체크포인트 램프
    const lx = x0 + 0.35, ly = y + 1.55;
    c.fillStyle = '#20294a'; c.fillRect(lx - 0.045, y, 0.09, 1.45);
    const on = !!cp.active;
    const gc = on ? (cp.zone === 4 ? '#ffd76a' : zc.edge) : '#4a567a';
    c.save();
    c.beginPath(); c.moveTo(lx, ly + 0.26); c.lineTo(lx + 0.22, ly); c.lineTo(lx, ly - 0.26); c.lineTo(lx - 0.22, ly); c.closePath();
    c.fillStyle = gc; c.fill();
    c.restore();
    if(on){
      c.save(); c.globalCompositeOperation = 'lighter';
      const rg = c.createRadialGradient(lx, ly, 0.05, lx, ly, 1.2);
      rg.addColorStop(0, css(hexRgb(gc), 0.5)); rg.addColorStop(1, css(hexRgb(gc), 0));
      c.fillStyle = rg; c.beginPath(); c.arc(lx, ly, 1.2, 0, 6.2832); c.fill();
      // 위로 솟는 빛줄기
      const lg = c.createLinearGradient(0, ly, 0, ly + 2.4);
      lg.addColorStop(0, css(hexRgb(gc), 0.22)); lg.addColorStop(1, css(hexRgb(gc), 0));
      c.fillStyle = lg; c.fillRect(lx - 0.2, ly, 0.4, 2.4);
      c.restore();
    }
  }

  function drawTrophy(c, yBot, yTop){
    const cp = WORLD.cps[5]; if(!cp) return;
    if(cp.y < yBot - 4 || cp.y > yTop + 2) return;
    const gg = wallGeom(cp.y);
    const tx = gg.left + cp.ledgeW - 1.0, ty = cp.y;
    c.save();
    c.globalCompositeOperation = 'lighter';
    const rg = c.createRadialGradient(tx, ty + 1.1, 0.1, tx, ty + 1.1, 2.4);
    rg.addColorStop(0, 'rgba(255,220,120,0.55)'); rg.addColorStop(1, 'rgba(255,220,120,0)');
    c.fillStyle = rg; c.beginPath(); c.arc(tx, ty + 1.1, 2.4, 0, 6.2832); c.fill();
    c.restore();
    // 받침
    c.fillStyle = '#8a6620'; c.fillRect(tx - 0.42, ty, 0.84, 0.22);
    c.fillStyle = '#ffd76a'; c.fillRect(tx - 0.42, ty + 0.16, 0.84, 0.07);
    // 기둥
    c.fillStyle = '#c99a2e'; c.fillRect(tx - 0.08, ty + 0.22, 0.16, 0.34);
    // 잔
    const gr = c.createLinearGradient(tx - 0.42, 0, tx + 0.42, 0);
    gr.addColorStop(0, '#c99a2e'); gr.addColorStop(0.45, '#fff0b0'); gr.addColorStop(1, '#e0a83c');
    c.fillStyle = gr;
    c.beginPath(); c.moveTo(tx - 0.42, ty + 1.06); c.lineTo(tx + 0.42, ty + 1.06); c.lineTo(tx + 0.2, ty + 0.56); c.lineTo(tx - 0.2, ty + 0.56); c.closePath(); c.fill();
    // 손잡이
    c.strokeStyle = '#ffd76a'; c.lineWidth = 0.09;
    c.beginPath(); c.arc(tx - 0.44, ty + 0.88, 0.2, Math.PI * 0.5, Math.PI * 1.5, false); c.stroke();
    c.beginPath(); c.arc(tx + 0.44, ty + 0.88, 0.2, Math.PI * 1.5, Math.PI * 0.5, false); c.stroke();
    // 반짝임
    const tw = 0.5 + 0.5 * Math.sin(worldT * 4);
    c.fillStyle = 'rgba(255,255,240,' + (0.55 + 0.45 * tw) + ')';
    c.beginPath(); c.moveTo(tx - 0.04, ty + 1.24 + 0.1 * tw); c.lineTo(tx, ty + 1.14); c.lineTo(tx + 0.04, ty + 1.24 + 0.1 * tw); c.lineTo(tx, ty + 1.34 + 0.1 * tw); c.closePath(); c.fill();
  }

  function drawStartFloor(c, yBot, yTop){
    if(yBot > 1.5) return;
    const gg = wallGeom(0);
    const gr = c.createLinearGradient(0, 0, 0, -0.8);
    gr.addColorStop(0, '#2a3a6e'); gr.addColorStop(1, '#0c1228');
    c.fillStyle = gr; c.fillRect(gg.left - 0.1, -0.8, gg.right - gg.left + 0.2, 0.8);
    c.fillStyle = '#3fe6ff'; c.fillRect(gg.left - 0.1, -0.07, gg.right - gg.left + 0.2, 0.08);
    c.save(); c.globalCompositeOperation = 'lighter';
    c.fillStyle = 'rgba(63,230,255,0.18)'; c.fillRect(gg.left - 0.1, -0.22, gg.right - gg.left + 0.2, 0.3);
    c.restore();
  }

  function drawFeatures(c, yBot, yTop){
    drawStartFloor(c, yBot, yTop);
    for(let i = 0; i < WORLD.slabs.length; i++) drawSlab(c, WORLD.slabs[i], yBot, yTop);
    for(let i = 1; i < WORLD.cps.length; i++) drawLedge(c, WORLD.cps[i], yBot, yTop);
    drawTrophy(c, yBot, yTop);
    for(let i = 0; i < WORLD.bricks.length; i++) drawBrick(c, WORLD.bricks[i], yBot, yTop);
    for(let i = 0; i < WORLD.bounces.length; i++) drawBounce(c, WORLD.bounces[i], yBot, yTop);
    for(let i = 0; i < WORLD.hazards.length; i++){ const h = WORLD.hazards[i]; if(h.kind === 'strip') drawStrip(c, h, yBot, yTop); }
    for(let i = 0; i < WORLD.hazards.length; i++){ const h = WORLD.hazards[i]; if(h.kind === 'laser') drawLaser(c, h, yBot, yTop); }
  }

  function drawParticlesWorld(c){
    for(let i = 0; i < particles.length; i++){
      const p = particles[i];
      const k = clamp(p.life / p.max, 0, 1);
      if(p.type === 'spark'){
        c.globalAlpha = k; c.strokeStyle = p.color; c.lineWidth = p.size; c.lineCap = 'round';
        c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); c.stroke();
      } else if(p.type === 'dust'){
        const r = p.size * (1 + (1 - k) * (p.grow || 1));
        c.globalAlpha = k * 0.7; c.fillStyle = p.color;
        c.beginPath(); c.arc(p.x, p.y, r, 0, 6.2832); c.fill();
      } else if(p.type === 'ring'){
        const r = p.size * (1 + (1 - k) * (p.grow || 2));
        c.globalAlpha = k; c.strokeStyle = p.color; c.lineWidth = 0.05 + 0.1 * k;
        c.beginPath(); c.arc(p.x, p.y, r, 0, 6.2832); c.stroke();
      } else if(p.type === 'star'){
        c.globalAlpha = k; c.fillStyle = p.color;
        const r = p.size * (0.6 + 0.6 * k);
        c.beginPath(); c.moveTo(p.x, p.y + r * 1.4); c.lineTo(p.x + r * 0.5, p.y); c.lineTo(p.x, p.y - r * 1.4); c.lineTo(p.x - r * 0.5, p.y); c.closePath(); c.fill();
      } else {
        c.globalAlpha = k * 0.75; c.fillStyle = p.color;
        c.beginPath(); c.arc(p.x, p.y, p.size, 0, 6.2832); c.fill();
      }
    }
    c.globalAlpha = 1; c.lineCap = 'butt';
  }

  function drawPlayerScreen(c){
    const S = VIEW.S, p = player;
    const sx = VIEW.ox + p.x * S;
    const sy = VIEW.h - (p.y - cam.y) * S;
    const dir = p.facing;
    const pal = palAt(p.y);
    // 캐릭터 뒤 은은한 빛무리
    c.save();
    c.globalCompositeOperation = 'lighter';
    const rg = c.createRadialGradient(sx, sy - S * 0.95, 2, sx, sy - S * 0.95, S * 2.1);
    rg.addColorStop(0, css(pal.edgeRgb, p.sliding ? 0.3 : 0.14));
    rg.addColorStop(1, css(pal.edgeRgb, 0));
    c.fillStyle = rg; c.beginPath(); c.arc(sx, sy - S * 0.95, S * 2.1, 0, 6.2832); c.fill();
    c.restore();
    // 그림자
    if(p.grounded){
      c.save(); c.globalAlpha = 0.3; c.fillStyle = '#02040c';
      c.beginPath(); c.ellipse(sx, sy + 2, S * 0.52, S * 0.13, 0, 0, 6.2832); c.fill();
      c.restore();
    }
    // 벽에 붙었을 때 접촉 마찰 광선
    if(p.sliding){
      const g = wallGeomAt(p.y + 0.05, p.y + CFG.H - 0.05);
      const ex = VIEW.ox + (p.slideSide < 0 ? g.left : g.right) * S;
      c.save(); c.globalCompositeOperation = 'lighter';
      const lg = c.createLinearGradient(0, sy, 0, sy - S * 1.9);
      lg.addColorStop(0, css(pal.edgeRgb, 0.0)); lg.addColorStop(0.75, css(pal.edgeRgb, 0.34)); lg.addColorStop(1, css(pal.edgeRgb, 0));
      c.fillStyle = lg; c.fillRect(ex - 3, sy - S * 1.9, 6, S * 1.9);
      c.restore();
    }
    c.save();
    c.translate(sx, sy);
    if(p.sliding) c.rotate(dir * 0.16);
    else if(p.kickAnim > 0) c.rotate(-dir * 0.1 * (p.kickAnim / 0.16));
    // 스쿼시 & 스트레치
    let scx = 1, scy = 1;
    if(p.grounded){ scx = 1 + p.squash * 0.12; scy = 1 - p.squash * 0.14; }
    else { const st = clamp(p.vy / 18, -0.5, 0.5); scx = 1 - st * 0.07; scy = 1 + st * 0.1; }
    c.scale(scx, scy);
    let mode = 'idle';
    if(p.sliding) mode = 'slide';
    else if(p.kickAnim > 0) mode = 'kick';
    else if(!p.grounded) mode = 'air';
    else if(Math.abs(p.vx) > 0.6) mode = 'run';
    const pose = { mode: mode, t: worldT, run: runPhase, vy: p.vy };
    drawAvatarBody(c, S * 0.9, dir, pose, avatar);
    c.restore();
  }

  function drawPopups(c){
    if(!popups.length) return;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const fs = Math.max(13, Math.round(VIEW.h * 0.045));
    c.font = '900 ' + fs + 'px Pretendard, -apple-system, "Apple SD Gothic Neo", sans-serif';
    for(let i = 0; i < popups.length; i++){
      const p = popups[i];
      const k = 1 - p.t / p.life; if(k <= 0) continue;
      const sx = VIEW.ox + p.x * VIEW.S, sy = VIEW.h - (p.y - cam.y) * VIEW.S;
      c.globalAlpha = Math.min(1, k * 2.2);
      c.lineWidth = 4; c.strokeStyle = 'rgba(4,8,24,0.8)'; c.strokeText(p.text, sx, sy);
      c.fillStyle = p.color; c.fillText(p.text, sx, sy);
    }
    c.globalAlpha = 1;
  }

  function render(){
    const c = ctx; if(!c) return;
    const W = VIEW.w, H = VIEW.h, S = VIEW.S, dpr = VIEW.dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    const sh = cam.shake;
    let shx = 0, shy = 0;
    if(sh > 0.002){
      shx = (Math.sin(worldT * 91.3) * 0.6 + Math.sin(worldT * 53.7) * 0.4) * 11 * sh;
      shy = (Math.cos(worldT * 77.1) * 0.6 + Math.sin(worldT * 41.9) * 0.4) * 9 * sh;
    }
    drawSky(c, W, H, shx, shy);
    c.save();
    c.translate(shx, shy);
    c.save();
    c.translate(VIEW.ox, H); c.scale(S, -S); c.translate(0, -cam.y);
    const yBot = cam.y - 0.6, yTop = cam.y + VIEW.viewH + 0.6;
    if(state.name === 'playing') drawFarLayer(c, yBot, yTop);
    drawWalls(c, yBot, yTop);
    drawFeatures(c, yBot, yTop);
    drawParticlesWorld(c);
    c.restore();
    drawPlayerScreen(c);
    drawPopups(c);
    // 피격 붉은 플래시
    if(fx.hitFlash > 0.01){
      c.fillStyle = 'rgba(255,60,95,' + (fx.hitFlash * 0.24) + ')';
      c.fillRect(0, 0, W, H);
    }
    c.restore();
  }

  // ===================================================================
  // 14. INPUT — Touch Events + Pointer Events 이중 바인딩 (+ click 폴백)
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

  let joyPtrId = null, joyTouchId = null, joyCX = 0, joyCY = 0;
  const JOY_R = 50;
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
    let dx = p.x - joyCX, dy = p.y - joyCY; const l = Math.hypot(dx, dy);
    if(l > JOY_R){ dx = dx / l * JOY_R; dy = dy / l * JOY_R; }
    knobEl.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
    input.jx = dx / JOY_R;
  }
  function joyReset(){
    joyPtrId = null; joyTouchId = null; joyEl.classList.remove('active');
    knobEl.style.transform = 'translate(0px,0px)';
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
  function jumpNow(){ return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function jumpPress(){
    if(jumpHeld) return;
    jumpHeld = true; jumpGestureAt = jumpNow();
    jumpEl.classList.add('pressed');
    queueJump();
  }
  function jumpRelease(){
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
    if(jumpHeld){ jumpRelease(); return; }
    if(jumpNow() - jumpGestureAt < 250) return;
    jumpPress();
    clearTimeout(jumpClickTimer);
    jumpClickTimer = setTimeout(jumpRelease, 120);
  });

  window.addEventListener('keydown', function(e){
    if(e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW'){
      e.preventDefault();
      if(!e.repeat && state.name === 'playing' && !paused) queueJump();
    }
    if(e.repeat) return;
    input.keys[e.code] = true;
    if(e.code === 'KeyR' && state.name === 'playing' && !paused){ respawnAtCp(); }
    if(e.code === 'KeyP' || e.code === 'Escape'){ if(state.name === 'playing'){ if(paused){ if(state.summitOpen) continueEndless(); else closePause(); } else openPause(); } }
  });
  window.addEventListener('keyup', function(e){ input.keys[e.code] = false; });
  window.addEventListener('blur', function(){ input.keys = {}; joyReset(); jumpRelease(); });
  document.addEventListener('contextmenu', function(e){ e.preventDefault(); });

  // ===================================================================
  // 15. BUTTON WIRING
  // ===================================================================
  bindTap(menuBtn, function(){ Sound.init(); Sound.ui(); openPause(); });
  bindTap(btnResume, function(){ Sound.init(); Sound.ui(); closePause(); });
  bindTap(btnRestart, function(){ Sound.init(); Sound.ui(); startRun(); });
  bindTap(btnExit, function(){ Sound.ui(); exitGame(); });
  bindTap(btnStart, function(){ if(!booted){ showFatal('게임을 준비하지 못했어요.'); return; } Sound.init(); Sound.ui(); startRun(); });
  bindTap(btnEndless, function(){ Sound.init(); Sound.ui(); continueEndless(); });
  bindTap(btnSummitRetry, function(){ Sound.init(); Sound.ui(); startRun(); });
  bindTap(btnSummitTitle, function(){ Sound.ui(); toTitle(); });
  bindTap(btnSound, function(){ Sound.init(); saved.muted = !saved.muted; Sound.setMuted(saved.muted); store.set(KEYS.muted, saved.muted ? '1' : '0'); updateSoundBtn(); });
  bindTap(orientBtn, function(){
    orientPref = ORIENT.land ? 'port' : 'land';
    store.set(KEYS.orient, orientPref);
    Sound.init(); Sound.ui();
    onResize();
    try { if(window.parent && window.parent !== window) window.parent.postMessage({ type: 'pb_orient', mode: orientPref }, '*'); } catch(e){}
  });

  // ===================================================================
  // 16. LOOP / RESIZE / DEBUG API / BOOT
  // ===================================================================
  let lastNow = 0;
  function frame(now){
    requestAnimationFrame(frame);
    if(!lastNow) lastNow = now;
    let dt = (now - lastNow) / 1000; lastNow = now;
    if(dt > 0.05) dt = 0.05; if(dt < 0) dt = 0;
    step(dt);
    render();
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
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', function(){ setTimeout(onResize, 80); setTimeout(onResize, 320); });
  document.addEventListener('visibilitychange', function(){ if(document.hidden && state.name === 'playing' && !paused && booted) openPause(); });

  function initProgDots(){
    let html = '';
    for(let i = 0; i < WORLD.cps.length; i++){
      const c = WORLD.cps[i];
      html += '<i class="prog-dot cp' + (i >= 1 ? ' z' + c.zone : '') + (c.summit ? ' summit' : '') + (i === 0 ? ' on' : '') + '"></i>';
    }
    progDotsEl.innerHTML = html;
  }
  function refreshProgDotsClasses(){
    // 동적 체크포인트가 늘면 점도 다시 그린다
    if(progDotsEl.children.length !== WORLD.cps.length) initProgDots();
  }

  window.__wallhop = {
    info: function(){
      return {
        state: state.name, paused: paused, summitOpen: state.summitOpen, frozen: frozen,
        time: run.time, height: player.y, best: saved.best, combo: run.combo, maxCombo: run.maxCombo, falls: run.falls, kicks: run.kicks, jumps: run.jumps, jumpBuf: jumpBuf, wallCoyote: wallCoyote, groundCoyote: groundCoyote,
        cpIndex: run.cpIndex, cpY: run.cpY, zone: zoneIndexAt(player.y), endless: run.endless, summit: run.summit,
        x: player.x, y: player.y, vx: player.vx, vy: player.vy, grounded: player.grounded, sliding: player.sliding, slideSide: player.slideSide, touch: player.touch, wallSide: lastTouchSide,
        invuln: player.invuln, muted: Sound.isMuted(), sfxCalls: Sound.calls(), audioReady: Sound.audioReady(),
        avatar: Object.assign({}, avatar),
        orient: { land: ORIENT.land, rot: ORIENT.rot, w: ORIENT.w, h: ORIENT.h, vw: ORIENT.vw, vh: ORIENT.vh },
        view: { S: VIEW.S, ox: VIEW.ox, dpr: VIEW.dpr, w: VIEW.w, h: VIEW.h, viewH: VIEW.viewH },
        camY: cam.y, worldT: worldT, newBest: run.newBest, summitTime: run.summitTime,
        comboPop: comboPopEl.classList.contains('show') ? comboPopEl.textContent : '',
        banner: bannerEl.classList.contains('show') ? { tag: bannerTagEl.textContent, name: bannerNameEl.textContent, sub: bannerSubEl.textContent } : null,
        hud: { height: heightNumEl.textContent, best: bestNumEl.textContent, combo: comboNumEl.textContent, falls: fallsNumEl.textContent, zoneTag: zoneTagEl.textContent, zoneName: zoneNameEl.textContent },
        booted: booted, renderer: 'canvas2d', webgl: false, three: null
      };
    },
    world: function(){
      return {
        zones: ZONES.map(function(z){ return { id: z.id, tag: z.tag, name: z.name }; }),
        cps: WORLD.cps.map(function(c){ return { index: c.index, y: c.y, zone: c.zone, summit: !!c.summit, active: !!c.active, ledgeW: c.ledgeW }; }),
        hazards: WORLD.hazards.map(function(h){ return Object.assign({}, h); }),
        bricks: WORLD.bricks.map(function(b){ return { side: b.side, top: b.top, w: b.w, state: b.state }; }),
        bounces: WORLD.bounces.map(function(b){ return { side: b.side, y0: b.y0, y1: b.y1, cool: b.cool }; }),
        slabs: WORLD.slabs.map(function(s){ return { side: s.side, y0: s.y0, y1: s.y1, amp: s.amp, period: s.period, phase: s.phase }; }),
        dynChunks: WORLD.dynChunks
      };
    },
    geomAt: function(y){ const g = wallGeom(y); return { left: g.left, right: g.right, half: baseHalf(y), slideCap: slideCapAt(y) }; },
    laserState: function(i){ const h = WORLD.hazards.filter(function(x){ return x.kind === 'laser'; })[i]; return h ? laserState(h) : null; },
    advance: function(sec, fps){ const h = 1 / (fps || 60); const n = Math.max(1, Math.round(sec / h)); for(let i = 0; i < n; i++) simulate(h); refreshProgDotsClasses(); render(); },
    render: render,
    teleport: function(x, y, vx, vy){
      ensureDyn((y || 0) + 30);
      player.x = x; player.y = (y === undefined ? 0 : y);
      player.vx = vx || 0; player.vy = vy || 0; player.grounded = false; player.groundRef = null; player.sliding = false; player.kickAnim = 0;
      cam.y = Math.max(-0.6, player.y - VIEW.viewH * 0.34);
    },
    teleportCp: function(i){
      ensureDyn((i || 0) * 20 + 30);
      i = clamp(i | 0, 0, WORLD.cps.length - 1);
      const c = WORLD.cps[i];
      for(let k = 0; k < WORLD.cps.length; k++){ WORLD.cps[k].active = k <= i; WORLD.cps[k].flag = k <= i ? 1 : 0; }
      run.cpIndex = i; run.cpY = c.y;
      const g = wallGeom(c.y);
      player.x = c.y > 0.01 ? g.left + Math.min(1.35, c.ledgeW * 0.5) : 0; player.y = c.y;
      player.vx = 0; player.vy = 0; player.grounded = true; player.groundRef = null; player.invuln = 0.7;
      cam.y = Math.max(-0.6, c.y - VIEW.viewH * 0.34); lastKickSide = 0; run.combo = 0;
    },
    forceInput: function(x){ input.hasTest = true; input.testX = x; },
    clearInput: function(){ input.hasTest = false; input.testX = 0; },
    jump: function(){ if(state.name === 'playing' && !paused) jumpBuf = CFG.JUMP_BUF; },
    start: function(){ startRun(); },
    toTitle: function(){ toTitle(); },
    openPause: openPause, closePause: closePause, exit: exitGame,
    continueEndless: continueEndless,
    kill: function(){ hit('test', '테스트!'); },
    setFrozen: function(f){ frozen = !!f; lastNow = 0; },
    clearInvuln: function(){ player.invuln = 0; },
    setInvuln: function(s){ player.invuln = s; },
    setAvatar: function(a){ avatar = avNormalize(a); },
    setMuted: function(m){ saved.muted = !!m; Sound.setMuted(saved.muted); store.set(KEYS.muted, m ? '1' : '0'); updateSoundBtn(); },
    state: state, run: run, player: player, orient: ORIENT, view: VIEW, cam: cam, worldData: WORLD, cfg: CFG
  };

  try {
    loadSaved();
    buildWorld();
    initProgDots();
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
