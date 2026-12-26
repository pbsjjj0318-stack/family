'use strict';
/* =====================================================================
   키캡 탈출 런 (KEYCAP ESCAPE RUN) — 2.5D RGB 키캡 스피드런 오비
   100% HTML5 Canvas 2D — WebGL 없음 · Three.js 없음 · 외부 요청 없음
   ===================================================================== */
(function(){
  // ===================================================================
  // 1. CONFIG
  // ===================================================================
  const CFG = {
    HW: 0.36, H: 1.82,                  // 플레이어 충돌 반폭 / 키 (m)
    GRAV: 36.0, MAX_FALL: 26.0,
    MOVE: 6.4, ACC_GROUND: 60, ACC_AIR: 44, FRIC_GROUND: 55, FRIC_AIR: 7,
    JUMP_V: 12.0, COYOTE: 0.10, JUMP_BUF: 0.14,
    TURBO_MULT: 1.5, TURBO_TIME: 1.7, TURBO_JUMP: 0.72,   // 터보 = 빠르고 낮은 연속 점프 (수평 도달거리는 일반 점프와 비슷)
    SPACE_VY: 20.5, SPACE_VX: 8.5, SPACE_VX_MIN: 6.2, SPACE_VX_MAX: 14.5,
    VX_CAP: 18, FALL_DEPTH: 9.5,
    KEY_H: 1.5, KEY_DEPTH: 0.42,
    TRAVEL_NORMAL: 0.16, TRAVEL_SPACE: 0.34, TRAVEL_SHIFT: 0.18, TRAVEL_ENTER: 0.30, TRAVEL_ARROW: 0.12, TRAVEL_START: 0.14,
    CRUMBLE_SHAKE: 0.42, CRUMBLE_RESPAWN: 2.3,
    DANGER: { safe: 1.7, blink: 0.55, zap: 0.72, cool: 0.95 },
    COMBO_WINDOW: 3.2, COMBO_PER: 0.006, COMBO_MAX: 0.12,   // 콤보 배속 최대 +12% (점프 거리가 무너지지 않게)
    CONV_SPEED: 3.1,
    RESPAWN_INVULN: 1.0, START_INVULN: 0.6
  };
  const KEYS = { best: 'pb_keyboard_best', muted: 'pb_keyboard_muted', orient: 'pb_orient', avatar: 'pb_avatar' };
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
  function pad2(n){ return (n < 10 ? '0' : '') + n; }
  function fmtTime(s){
    s = Math.max(0, s);
    const m = Math.floor(s / 60), sec = Math.floor(s % 60), cs = Math.floor((s * 100) % 100);
    return pad2(m) + ':' + pad2(sec) + '.' + pad2(cs);
  }
  function hash(n){ const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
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
  function rgba(hex, a){ return css(hexRgb(hex), a); }
  const _shadeCache = new Map();
  function shade(hex, amt){
    const key = hex + '|' + amt;
    let v = _shadeCache.get(key);
    if(v) return v;
    const c = hexRgb(hex);
    const t = amt < 0 ? 0 : 255, k = Math.abs(amt);
    v = 'rgb(' + Math.round(c[0] + (t - c[0]) * k) + ',' + Math.round(c[1] + (t - c[1]) * k) + ',' + Math.round(c[2] + (t - c[2]) * k) + ')';
    if(_shadeCache.size > 1400) _shadeCache.clear();
    _shadeCache.set(key, v);
    return v;
  }
  function hslHex(h, s, l){
    h = mod(h, 360) / 360; s = clamp(s, 0, 100) / 100; l = clamp(l, 0, 100) / 100;
    function hue2rgb(p, q, t){ if(t < 0) t += 1; if(t > 1) t -= 1; if(t < 1/6) return p + (q - p) * 6 * t; if(t < 1/2) return q; if(t < 2/3) return p + (q - p) * (2/3 - t) * 6; return p; }
    let r = l, g = l, b = l;
    if(s !== 0){ const q = l < 0.5 ? l * (1 + s) : l + s - l * s; const p = 2 * l - q; r = hue2rgb(p, q, h + 1/3); g = hue2rgb(p, q, h); b = hue2rgb(p, q, h - 1/3); }
    function h2(x){ const v = Math.round(x * 255).toString(16); return v.length < 2 ? '0' + v : v; }
    return '#' + h2(r) + h2(g) + h2(b);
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
  const bannerEl = $('banner');
  const bannerTagEl = $('bannerTag'), bannerNameEl = $('bannerName'), bannerSubEl = $('bannerSub');
  const timerNumEl = $('timerNum'), bestNumEl = $('bestNum');
  const stageTagEl = $('stageTag'), stageNumEl = $('stageNum'), stageNameEl = $('stageName');
  const comboNumEl = $('comboNum'), comboChipEl = $('comboChip'), comboBonusEl = $('comboBonus');
  const mistakesNumEl = $('mistakesNum');
  const progFillEl = $('progFill'), progMarkerEl = $('progMarker'), progDotsEl = $('progDots');
  const comboPopEl = $('comboPop');
  const bestBadgeEl = $('bestBadge'), titleBestEl = $('titleBest');
  const btnSound = $('btnSound');
  const btnStart = $('btnStart');
  const btnResume = $('btnResume'), btnRestart = $('btnRestart'), btnExit = $('btnExit');
  const btnRetry = $('btnRetry'), btnToTitle = $('btnToTitle');
  const orientBtn = $('orientBtn');
  const pauseInfoEl = $('pauseInfo'), pauseTimeEl = $('pauseTime'), pauseComboEl = $('pauseCombo'), pauseMistakesEl = $('pauseMistakes'), pauseBestEl = $('pauseBest');
  const vTimeEl = $('vTime'), vBestEl = $('vBest'), vComboEl = $('vCombo'), vMistakesEl = $('vMistakes'), vNewEl = $('vNew');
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
  const VIEW = { w: 0, h: 0, dpr: 1, S: 30, viewW: 16, viewH: 8 };
  function computeView(){
    const w = ORIENT.w, h = ORIENT.h;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const S = ORIENT.land ? Math.min(h / 7.4, w / 16.2) : Math.min(w / 10.6, h / 9.0);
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
  // 5. SOUND — Web Audio 기계식 키캡 클릭클랙 (외부 파일 없음)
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
    /* 기계식 키캡 "thock" + "click" — 누를 때 */
    function keyPress(pitch){
      const p = pitch || 1;
      tone({ freq: 150 * p, to: 54 * p, dur: 0.095, type: 'sine', vol: 0.30 });                     // thock 바디
      noise({ dur: 0.055, vol: 0.17, type: 'bandpass', f0: 1250 * p, f1: 320 * p, q: 1.0 });      // switch 스냅
      tone({ freq: 2500 * p, to: 1150 * p, dur: 0.016, type: 'triangle', vol: 0.075 });             // click
      noise({ dur: 0.014, vol: 0.09, type: 'highpass', f0: 4200, f1: 2600 });                      // click 소스
    }
    function keyRelease(){
      tone({ freq: 430, to: 185, dur: 0.06, type: 'triangle', vol: 0.07 });
      noise({ dur: 0.032, vol: 0.05, type: 'highpass', f0: 2300, f1: 950 });
    }
    return {
      init(){ ensure(); if(actx && actx.state === 'suspended') { try{ actx.resume(); }catch(e){} } },
      isMuted(){ return muted; }, setMuted(m){ muted = !!m; },
      calls(){ return calls; },
      audioReady(){ return !!actx; },
      thock(k){ const pitch = 0.92 + (k ? (k.id % 7) * 0.03 : 0); keyPress(pitch); },
      clack(){ keyRelease(); },
      jump(){ tone({ freq: 900, to: 480, dur: 0.03, type: 'square', vol: 0.05 }); noise({ dur: 0.04, vol: 0.07, type: 'highpass', f0: 3000, f1: 1200 }); tone({ freq: 320, to: 640, dur: 0.1, type: 'triangle', vol: 0.16 }); },
      land(){ tone({ freq: 130, to: 60, dur: 0.07, type: 'sine', vol: 0.2 }); noise({ dur: 0.045, vol: 0.06, f0: 620, f1: 220 }); },
      spaceLaunch(){ tone({ freq: 160, to: 1150, dur: 0.28, type: 'sine', vol: 0.26 }); tone({ freq: 185, to: 1500, dur: 0.22, type: 'triangle', vol: 0.1, delay: 0.015 }); noise({ dur: 0.16, vol: 0.12, type: 'bandpass', f0: 1300, f1: 280, q: 0.9 }); keyPress(0.8); },
      turbo(){ tone({ freq: 420, to: 1450, dur: 0.22, type: 'sawtooth', vol: 0.11 }); tone({ freq: 840, to: 2900, dur: 0.18, type: 'sine', vol: 0.09, delay: 0.02 }); noise({ dur: 0.22, vol: 0.08, type: 'bandpass', f0: 900, f1: 4200, q: 1.2 }); },
      zap(){ noise({ dur: 0.3, vol: 0.26, type: 'bandpass', f0: 3200, f1: 320, q: 0.9 }); tone({ freq: 240, to: 58, dur: 0.28, type: 'sawtooth', vol: 0.14 }); },
      zapKey(){ noise({ dur: 0.16, vol: 0.14, type: 'bandpass', f0: 2600, f1: 500, q: 1.1 }); tone({ freq: 190, to: 90, dur: 0.14, type: 'square', vol: 0.06 }); },
      fall(){ tone({ freq: 600, to: 110, dur: 0.32, type: 'sine', vol: 0.15 }); },
      crack(){ noise({ dur: 0.09, vol: 0.12, f0: 1600, f1: 600 }); tone({ freq: 520, to: 320, dur: 0.04, type: 'square', vol: 0.05 }); },
      crumble(){ noise({ dur: 0.24, vol: 0.16, f0: 1000, f1: 170 }); tone({ freq: 115, to: 50, dur: 0.17, type: 'square', vol: 0.08 }); },
      checkpoint(){ [523.25, 659.25, 783.99].forEach(function(f, i){ tone({ freq: f, dur: 0.28, type: 'sine', vol: 0.16, delay: i * 0.06 }); }); noise({ dur: 0.03, vol: 0.06, type: 'highpass', f0: 3600, f1: 1800, delay: 0.02 }); },
      zoneUp(){ [392, 523.25, 659.25, 783.99, 1046.5].forEach(function(f, i){ tone({ freq: f, dur: 0.4, type: 'triangle', vol: 0.17, delay: i * 0.075 }); }); },
      stageTick(){ tone({ freq: 740, to: 900, dur: 0.06, type: 'triangle', vol: 0.09 }); },
      combo(c){
        const base = 523.25 * Math.pow(2, Math.min(12, Math.floor((c || 5) / 5) * 2) / 12);
        tone({ freq: base, dur: 0.14, type: 'triangle', vol: 0.15 });
        tone({ freq: base * 1.25, dur: 0.16, type: 'triangle', vol: 0.15, delay: 0.06 });
        tone({ freq: base * 1.5, dur: 0.26, type: 'sine', vol: 0.15, delay: 0.12 });
      },
      comboPop(c){ const p = 1 + Math.min(0.6, (c || 1) * 0.02); tone({ freq: 820 * p, to: 1180 * p, dur: 0.045, type: 'triangle', vol: 0.06 }); noise({ dur: 0.014, vol: 0.05, type: 'highpass', f0: 3800, f1: 2400 }); },
      enter(){
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
        notes.forEach(function(f, i){ tone({ freq: f, dur: 0.42, type: 'triangle', vol: 0.18, delay: i * 0.1 }); tone({ freq: f * 2, dur: 0.24, type: 'sine', vol: 0.05, delay: i * 0.1 }); });
        [1046.5, 1318.5, 1568, 2093].forEach(function(f, i){ tone({ freq: f, dur: 0.8, type: 'sine', vol: 0.1, delay: 0.66 + i * 0.035 }); });
        for(let i = 0; i < 8; i++) keyPress(0.85 + i * 0.05);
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
  // 7. WORLD — 4개 테마 키보드 · 24스테이지 · 117키캡
  // ===================================================================
  const ZONE_BG = [
    { top: '#070a1e', mid: '#0f1438', bot: '#05060f', glowA: '#3fe6ff', glowB: '#ff3ea5', accent: '#3fe6ff' },
    { top: '#090521', mid: '#1b1044', bot: '#05040f', glowA: '#8b6cff', glowB: '#3fa9ff', accent: '#a98bff' },
    { top: '#190508', mid: '#320b12', bot: '#070204', glowA: '#ff4455', glowB: '#ff9a3d', accent: '#ff6274' },
    { top: '#0e0903', mid: '#2a1806', bot: '#050307', glowA: '#ffd24a', glowB: '#ff7ad9', accent: '#ffd76a' }
  ];
  const ZONES = [
    { tag: '1구역', name: 'RGB 게이밍 키보드' },
    { tag: '2구역', name: '스페이스바 점프 존' },
    { tag: '3구역', name: '함정 키 & 삭제 구역' },
    { tag: '4구역', name: '엔터키 피날레' }
  ];
  /* [kind, label, x, y(top), w] — kind: key | start | space | shift | danger | crumble | arrowR | arrowL | enter */
  const STAGE_DEFS = [
    // ---------- 1구역 : RGB 게이밍 키보드 ----------
    { zone: 0, name: 'W A S D 첫 발걸음', keys: [
      ['start', 'START', 0, 0, 5.4], ['key', 'W', 4.55, 0, 3.2], ['key', 'A', 8.75, 0, 3.2], ['key', 'S', 12.95, 0, 3.2], ['key', 'D', 17.75, 0, 3.2] ] },
    { zone: 0, name: '계단 Q E R', keys: [
      ['key', 'Q', 21.7, 0.7, 3.0], ['key', 'E', 25.5, 1.4, 3.0], ['key', 'R', 29.3, 2.1, 3.0], ['key', 'T', 33.5, 2.1, 3.2], ['key', 'Y', 38.0, 2.8, 3.2] ] },
    { zone: 0, name: '사이좋은 S D F', keys: [
      ['key', 'S', 41.3, 2.8, 3.2], ['key', 'D', 45.9, 2.8, 3.2], ['key', 'F', 50.7, 2.1, 3.2], ['key', 'G', 55.3, 2.1, 3.2], ['key', 'H', 60.1, 1.4, 3.2] ] },
    { zone: 0, name: 'A S D 러시', keys: [
      ['key', 'A', 63.3, 1.4, 3.0], ['key', 'S', 68.1, 1.4, 3.0], ['key', 'D', 73.1, 1.4, 3.0], ['key', 'W', 78.3, 2.1, 3.0], ['key', 'E', 83.3, 2.1, 3.0] ] },
    { zone: 0, name: 'W A S D 지그재그', keys: [
      ['key', 'W', 86.4, 2.8, 3.0], ['key', 'A', 91.0, 2.1, 3.0], ['key', 'S', 95.8, 2.8, 3.0], ['key', 'D', 100.6, 2.1, 3.0], ['key', 'Q', 105.6, 2.8, 3.0] ] },
    { zone: 0, name: 'RGB 런 피날레', keys: [
      ['key', 'R', 108.9, 2.8, 3.0], ['key', 'G', 113.9, 3.5, 3.0], ['key', 'B', 119.1, 3.5, 3.0], ['key', 'W', 124.3, 2.8, 3.4], ['key', 'D', 129.7, 2.8, 3.4] ] },
    // ---------- 2구역 : 스페이스바 점프 존 ----------
    { zone: 1, name: 'SPACE 점프', keys: [
      ['key', 'F', 133.2, 2.8, 3.0], ['space', 'SPACE', 138.5, 2.8, 5.6], ['key', 'A', 150.5, 3.5, 3.2], ['key', 'S', 155.0, 3.5, 3.2] ] },
    { zone: 1, name: 'SHIFT 터보', keys: [
      ['shift', 'SHIFT', 159.4, 2.8, 4.2], ['key', 'W', 163.3, 2.8, 3.0], ['key', 'A', 166.6, 2.8, 3.0], ['key', 'S', 169.9, 2.8, 3.0], ['key', 'D', 173.4, 3.5, 3.2], ['key', 'E', 177.1, 3.5, 3.2], ['key', 'R', 180.9, 3.5, 3.2] ] },
    { zone: 1, name: '더블 SPACE', keys: [
      ['space', 'SPACE', 186.5, 3.5, 5.6], ['key', 'E', 197.0, 4.9, 3.2], ['space', 'SPACE', 203.3, 4.9, 5.6], ['key', 'R', 214.0, 5.6, 3.2], ['key', 'T', 219.0, 5.6, 3.2] ] },
    { zone: 1, name: '터보 질주', keys: [
      ['shift', 'SHIFT', 223.5, 5.6, 4.2], ['key', 'Q', 227.3, 5.6, 3.0], ['key', 'W', 230.7, 5.6, 3.0], ['key', 'E', 234.1, 5.6, 3.0], ['key', 'R', 237.7, 6.3, 3.2], ['key', 'T', 241.4, 6.3, 3.2], ['key', 'Y', 245.2, 6.3, 3.2] ] },
    { zone: 1, name: '계단 SPACE', keys: [
      ['space', 'SPACE', 251.3, 5.6, 5.6], ['key', 'A', 261.4, 7.0, 3.2], ['space', 'SPACE', 267.6, 7.0, 5.6], ['key', 'S', 277.7, 8.4, 3.2], ['key', 'D', 282.5, 8.4, 3.2] ] },
    { zone: 1, name: 'SPACE 피날레', keys: [
      ['shift', 'SHIFT', 287.0, 8.4, 4.2], ['key', 'W', 292.2, 8.4, 3.2], ['space', 'SPACE', 298.6, 8.4, 5.6], ['key', 'E', 310.8, 9.1, 3.2], ['key', 'R', 315.8, 9.1, 3.2] ] },
    // ---------- 3구역 : 함정 키 & 삭제 구역 ----------
    { zone: 2, name: 'ESC 경고등', keys: [
      ['key', 'D', 320.3, 9.1, 3.2], ['danger', 'ESC', 325.5, 9.1, 2.8], ['key', 'A', 330.7, 9.1, 3.2], ['danger', 'DEL', 335.7, 9.1, 2.8], ['key', 'S', 340.9, 8.4, 3.2] ] },
    { zone: 2, name: '화살표 컨베이어', keys: [
      ['arrowR', '→', 345.9, 8.4, 3.4], ['key', 'W', 351.6, 8.4, 3.2], ['arrowL', '←', 356.4, 8.4, 3.4], ['key', 'E', 362.0, 8.4, 3.2], ['key', 'R', 366.6, 7.7, 3.2] ] },
    { zone: 2, name: 'BACKSPACE 다리', keys: [
      ['crumble', 'BACKSPACE', 370.9, 7.7, 4.6], ['crumble', 'BACKSPACE', 376.9, 7.7, 4.6], ['crumble', 'BACKSPACE', 382.9, 7.7, 4.6], ['key', 'T', 388.3, 7.7, 3.2], ['key', 'Y', 392.9, 7.0, 3.2] ] },
    { zone: 2, name: '함정 지그재그', keys: [
      ['key', 'D', 396.2, 7.0, 3.0], ['danger', 'ESC', 401.0, 7.0, 2.8], ['key', 'S', 404.7, 7.7, 2.8], ['danger', 'DEL', 409.3, 7.7, 2.8], ['key', 'A', 413.1, 7.0, 2.8], ['key', 'F', 417.7, 7.0, 2.8] ] },
    { zone: 2, name: '삭제 러시', keys: [
      ['arrowR', '→', 421.2, 7.0, 3.4], ['crumble', 'BACKSPACE', 427.4, 7.0, 4.6], ['crumble', 'BACKSPACE', 433.4, 7.7, 4.6], ['danger', 'DEL', 438.2, 7.7, 2.8], ['key', 'G', 442.5, 7.7, 3.2] ] },
    { zone: 2, name: '함정 피날레', keys: [
      ['key', 'H', 446.0, 7.7, 3.0], ['danger', 'ESC', 450.5, 7.7, 2.8], ['arrowL', '←', 454.9, 7.7, 3.4], ['crumble', 'BACKSPACE', 461.0, 7.7, 4.6], ['danger', 'DEL', 466.5, 8.4, 2.8], ['key', 'D', 471.2, 8.4, 3.2] ] },
    // ---------- 4구역 : 엔터키 피날레 ----------
    { zone: 3, name: '레이저 커서', keys: [
      ['key', 'W', 475.3, 8.4, 3.4], ['key', 'E', 481.0, 8.4, 6.4], ['key', 'R', 487.6, 8.4, 3.2], ['key', 'T', 492.4, 9.1, 3.2], ['key', 'Y', 497.0, 9.1, 3.2] ] },
    { zone: 3, name: '더블 레이저', keys: [
      ['key', 'U', 500.1, 9.1, 3.0], ['key', 'I', 506.1, 9.1, 9.0], ['key', 'O', 513.2, 9.8, 3.2], ['key', 'P', 517.6, 9.8, 3.2] ] },
    { zone: 3, name: '넓은 키 레이저', keys: [
      ['key', 'A', 521.2, 9.8, 3.0], ['key', 'S', 526.4, 9.8, 7.0], ['key', 'D', 532.4, 9.8, 3.2], ['key', 'F', 537.0, 10.5, 3.2] ] },
    { zone: 3, name: '터보 + 레이저', keys: [
      ['shift', 'SHIFT', 541.5, 10.5, 4.2], ['key', 'Q', 548.0, 10.5, 6.4], ['key', 'W', 554.4, 10.5, 3.2], ['key', 'E', 559.0, 11.2, 3.2] ] },
    { zone: 3, name: 'SPACE 건너 레이저', keys: [
      ['key', 'R', 562.3, 11.2, 3.0], ['space', 'SPACE', 567.7, 11.2, 5.6], ['key', 'T', 577.9, 11.9, 3.2], ['key', 'Y', 582.5, 11.9, 3.2], ['key', 'U', 587.1, 11.2, 3.2] ] },
    { zone: 3, name: 'ENTER 피날레', keys: [
      ['key', 'I', 590.5, 11.2, 3.2], ['key', 'O', 596.0, 11.2, 6.0], ['key', 'P', 602.4, 11.2, 3.2], ['enter', 'ENTER ↵', 609.6, 11.2, 6.6] ] }
  ];
  /* sweeping & blinking laser cursor beams: cx ± amp, sweep period/phase, vertical span [yBase, yBase+height],
     on/off = 커서 빔이 켜져 있는 시간(치명적) / 꺼져 있는 시간(안전) — 꺼졌을 때 건너간다 */
  const LASER_DEFS = [
    { stage: 18, cx: 481.0, amp: 1.0, period: 2.4, phase: 0.0, yBase: 8.4, height: 3.6, on: 0.95, off: 1.05, onPhase: 0.5 },
    { stage: 19, cx: 504.4, amp: 0.9, period: 2.6, phase: 0.0, yBase: 9.1, height: 3.6, on: 0.90, off: 1.10, onPhase: 0.0 },
    { stage: 19, cx: 508.3, amp: 0.8, period: 2.6, phase: 0.9, yBase: 9.1, height: 3.6, on: 0.90, off: 1.10, onPhase: 0.55 },
    { stage: 20, cx: 526.4, amp: 1.0, period: 2.6, phase: 0.6, yBase: 9.8, height: 3.6, on: 1.00, off: 1.00, onPhase: 0.3 },
    { stage: 21, cx: 548.0, amp: 1.0, period: 2.4, phase: 1.1, yBase: 10.5, height: 3.6, on: 0.90, off: 1.10, onPhase: 0.8 },
    { stage: 22, cx: 573.5, amp: 0.8, period: 2.0, phase: 0.0, yBase: 11.2, height: 2.2, on: 30, off: 0.001, onPhase: 0.0 },
    { stage: 23, cx: 596.0, amp: 1.0, period: 2.4, phase: 0.4, yBase: 11.2, height: 3.6, on: 0.95, off: 1.05, onPhase: 0.2 }
  ];
  const CP_STAGES = [0, 6, 12, 18];    // 각 구역의 첫 스테이지 → 체크포인트
  const WORLD = { keys: [], stages: [], lasers: [], cps: [], trackStart: 0, trackEnd: 1 };

  function travelMaxOf(kind){
    if(kind === 'space') return CFG.TRAVEL_SPACE;
    if(kind === 'shift') return CFG.TRAVEL_SHIFT;
    if(kind === 'enter') return CFG.TRAVEL_ENTER;
    if(kind === 'arrowR' || kind === 'arrowL') return CFG.TRAVEL_ARROW;
    if(kind === 'start') return CFG.TRAVEL_START;
    if(kind === 'danger' || kind === 'crumble') return 0;
    return CFG.TRAVEL_NORMAL;
  }
  function buildWorld(){
    WORLD.keys.length = 0; WORLD.stages.length = 0; WORLD.lasers.length = 0; WORLD.cps.length = 0;
    let gid = 0;
    STAGE_DEFS.forEach(function(sd, si){
      const st = { index: si, zone: sd.zone, name: sd.name, keys: [], x0: 0, x1: 0 };
      sd.keys.forEach(function(row){
        const kind = row[0], label = row[1], x = row[2], y = row[3], w = row[4];
        const k = {
          id: gid, stage: si, zone: sd.zone, kind: kind, label: label,
          x: x, y: y, w: w, h: CFG.KEY_H, left: x - w / 2, right: x + w / 2,
          press: 0, travel: 0, travelMax: travelMaxOf(kind), hold: 0, sink: 0,
          t: 0, t0: 0, dur: kind === 'danger' ? CFG.DANGER : null, zapFx: false,
          state: 'idle', conv: kind === 'arrowR' ? CFG.CONV_SPEED : (kind === 'arrowL' ? -CFG.CONV_SPEED : 0),
          cpIndex: -1, isCp: false, prev: null, next: null,
          col: '#7fd8ff', glow: '#7fd8ff', rainbow: false, rainbowHue: 0, hue: 0
        };
        if(kind === 'danger'){
          const cyc = CFG.DANGER.safe + CFG.DANGER.blink + CFG.DANGER.zap + CFG.DANGER.cool;
          k.t0 = ((gid * 7) % 13) / 13 * cyc;      // 함정 키마다 위상 어긋나게
          k.t = k.t0;
        }
        // 색 배정
        if(kind === 'start'){ k.col = '#243a58'; }
        else if(kind === 'space'){ k.col = '#23c7a8'; }
        else if(kind === 'shift'){ k.col = '#f0b62c'; }
        else if(kind === 'danger'){ k.col = '#d23148'; }
        else if(kind === 'crumble'){ k.col = '#c08a2c'; }
        else if(kind === 'arrowR' || kind === 'arrowL'){ k.col = '#1f9fc4'; }
        else if(kind === 'enter'){ k.col = '#f2b62b'; k.glow = '#ffd76a'; }
        else if(sd.zone === 0){ k.hue = (gid * 53 + 185) % 360; k.col = hslHex(k.hue, 86, 56); }
        else if(sd.zone === 1){ k.hue = 238 + ((gid * 29) % 52); k.col = hslHex(k.hue, 72, 60); }
        else if(sd.zone === 2){ k.hue = 348 + ((gid * 17) % 22); k.col = hslHex(k.hue, 56, 44); }
        else { k.rainbow = true; k.rainbowHue = (x * 17) % 360; k.col = hslHex(k.rainbowHue, 88, 56); }
        if(kind !== 'enter') k.glow = k.col;
        WORLD.keys.push(k); st.keys.push(k); gid++;
      });
      st.x0 = st.keys[0].left - 0.5;
      st.x1 = st.keys[st.keys.length - 1].right + 0.5;
      WORLD.stages.push(st);
    });
    for(let i = 0; i < WORLD.keys.length; i++){
      WORLD.keys[i].prev = i > 0 ? WORLD.keys[i - 1] : null;
      WORLD.keys[i].next = i < WORLD.keys.length - 1 ? WORLD.keys[i + 1] : null;
    }
    CP_STAGES.forEach(function(si, ci){
      const k = WORLD.stages[si].keys[0];
      k.cpIndex = ci; k.isCp = true;
      WORLD.cps.push({ index: ci, key: k, x: k.x, y: k.y, active: ci === 0 });
    });
    LASER_DEFS.forEach(function(ld, i){
      WORLD.lasers.push({ id: i, stage: ld.stage, cx: ld.cx, amp: ld.amp, period: ld.period, phase: ld.phase, yBase: ld.yBase, height: ld.height, on: ld.on, off: ld.off, onPhase: ld.onPhase || 0 });
    });
    WORLD.trackStart = WORLD.stages[0].keys[0].left + 0.5;
    const lastStage = WORLD.stages[WORLD.stages.length - 1];
    WORLD.trackEnd = lastStage.keys[lastStage.keys.length - 1].right - 0.5;
  }
  function keyColorNow(k, time){
    if(k.rainbow) return hslHex(k.rainbowHue + time * 90, 88, 56);
    return k.col;
  }
  function keyTopNow(k){
    return k.y - k.travel - (k.kind === 'danger' ? k.sink * 1.7 : 0);
  }
  function laserTime(){ return state.name === 'playing' ? run.simT : animT; }
  function laserX(l, t){ return l.cx + l.amp * Math.sin(t * 6.283185307 / l.period + l.phase); }
  function laserState(l, t){
    const cyc = l.on + l.off;
    const ph = mod(t + l.onPhase, cyc);
    if(ph < l.off) return { on: false, ph: ph, warn: (l.off - ph) < 0.30, dark: true };
    return { on: true, ph: ph, warn: false, dark: false };
  }
  function dangerPhase(k){
    const d = k.dur || CFG.DANGER;
    const cyc = d.safe + d.blink + d.zap + d.cool;
    const t = mod(k.t, cyc);
    if(t < d.safe) return { phase: 'safe', t: t, rem: d.safe - t };
    if(t < d.safe + d.blink) return { phase: 'blink', t: t - d.safe, rem: d.safe + d.blink - t };
    if(t < d.safe + d.blink + d.zap) return { phase: 'zap', t: t - d.safe - d.blink, rem: d.safe + d.blink + d.zap - t };
    return { phase: 'cool', t: t - d.safe - d.blink - d.zap, rem: cyc - t };
  }
  function keyIsSolid(k){
    if(k.kind === 'crumble') return k.state === 'idle' || k.state === 'shake';
    if(k.kind === 'danger'){ const ph = dangerPhase(k); return (ph.phase === 'safe' || ph.phase === 'blink') && k.sink < 0.4; }
    return true;
  }
  function zoneOfX(x){
    for(let i = 0; i < WORLD.stages.length; i++){ const st = WORLD.stages[i]; if(x >= st.x0 && x <= st.x1 + 30) return st.zone; }
    if(x < WORLD.stages[0].x0) return 0;
    return WORLD.stages[WORLD.stages.length - 1].zone;
  }
  function zoneOfCam(){
    const cx = cam.x + VIEW.viewW * 0.45;
    let z = 0;
    for(let i = 0; i < WORLD.stages.length; i++){ if(cx >= WORLD.stages[i].x0) z = WORLD.stages[i].zone; else break; }
    return z;
  }

  // ===================================================================
  // 8. STATE
  // ===================================================================
  const state = { name: 'title', victoryOpen: false };
  let paused = false, frozen = false, noHazard = false;   // noHazard: QA 봇 전용(점프 도달성만 볼 때 피격 무시)
  const saved = { best: 0, muted: false };
  const player = { x: 0, y: 0, vx: 0, vy: 0, facing: 1, groundedKey: null, invuln: 0, squash: 0, runPhase: 0, rocket: false };
  const run = { time: 0, simT: 0, stage: 0, combo: 0, maxCombo: 0, mistakes: 0, jumps: 0, launches: 0, turbo: 0, comboResetT: 0, cpIndex: 0, newBest: false, lastKey: null };
  const cam = { x: 0, y: 0, shake: 0 };
  const fx = { hitFlash: 0, turboAcc: 0 };
  const input = { jx: 0, keys: {}, testX: 0, hasTest: false };
  let jumpBuf = 0, groundCoyote = 0;
  let worldT = 0, animT = 0;
  const parts = [], popups = [];
  let lastNow = 0, bannerTimer = 0;

  function loadSaved(){
    const b = parseFloat(store.get(KEYS.best) || '0');
    saved.best = isFinite(b) && b > 0 ? b : 0;
    saved.muted = store.get(KEYS.muted) === '1';
    Sound.setMuted(saved.muted);
    updateSoundBtn();
  }
  function updateSoundBtn(){ if(btnSound) btnSound.classList.toggle('muted', saved.muted); }
  function updateBestBadge(){
    const has = saved.best > 0;
    bestBadgeEl.hidden = !has;
    if(has && titleBestEl) titleBestEl.textContent = fmtTime(saved.best);
    if(bestNumEl) bestNumEl.textContent = has ? fmtTime(saved.best) : '—';
  }
  let _txtCache = new WeakMap();
  function setText(el, v){ if(!el) return; if(el.__v !== v){ el.__v = v; el.textContent = v; } }

  // ===================================================================
  // 9. PARTICLES / POPUPS
  // ===================================================================
  function spawnP(o){
    o.maxLife = o.maxLife || o.life || 0.4;
    if(parts.length > 320) parts.splice(0, parts.length - 320);
    parts.push(o);
  }
  function spawnDust(x, y, n, color){
    for(let i = 0; i < n; i++) spawnP({ type: 'dust', x: x + (Math.random() - 0.5) * 0.7, y: y + 0.05, vx: (Math.random() - 0.5) * 2.6, vy: 0.5 + Math.random() * 1.3, life: 0.28 + Math.random() * 0.16, size: 0.12, grow: 1.6, color: color || 'rgba(220,235,255,0.8)', drag: 2.2, g: 0 });
  }
  function spawnPressSparks(k){
    const col = keyColorNow(k, worldT);
    for(let i = 0; i < 7; i++) spawnP({ type: 'spark', x: k.x + (Math.random() - 0.5) * k.w * 0.8, y: k.y + 0.05, vx: (Math.random() - 0.5) * 4.5, vy: 1.5 + Math.random() * 3.5, life: 0.22 + Math.random() * 0.18, size: 0.055, color: col, drag: 1.5, g: 12 });
  }
  function spawnBurst(x, y, color, n){
    for(let i = 0; i < n; i++){ const a = Math.random() * 6.2832, sp = 1.5 + Math.random() * 5.5; spawnP({ type: 'spark', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.abs(Math.sin(a)) * sp + 1.5, life: 0.25 + Math.random() * 0.25, size: 0.06, color: color, drag: 1.5, g: 11 }); }
  }
  function spawnRing(x, y, color){ spawnP({ type: 'ring', x: x, y: y, vx: 0, vy: 0, life: 0.45, maxLife: 0.45, size: 0.35, grow: 2.6, color: color }); }
  function spawnComboBurst(){
    for(let i = 0; i < 14; i++) spawnP({ type: 'spark', x: player.x + (Math.random() - 0.5) * 1.2, y: player.y + 1.2 + (Math.random() - 0.5) * 0.8, vx: (Math.random() - 0.5) * 6, vy: 2 + Math.random() * 5, life: 0.35 + Math.random() * 0.3, size: 0.06, color: i % 2 ? '#ffe27a' : '#8ff6ff', drag: 1.2, g: 10 });
  }
  function spawnHitBurst(x, y){
    for(let i = 0; i < 18; i++) spawnP({ type: 'spark', x: x + (Math.random() - 0.5) * 0.6, y: y + (Math.random() - 0.5) * 1.2, vx: (Math.random() - 0.5) * 8, vy: (Math.random() - 0.2) * 7, life: 0.3 + Math.random() * 0.3, size: 0.07, color: i % 2 ? '#ff5a72' : '#ffffff', drag: 1.4, g: 14 });
  }
  function spawnConfetti(x, y, n){
    const cols = ['#ffd76a', '#ff7ad9', '#3fe6ff', '#7dff8a', '#a98bff', '#ff9a3d', '#ffffff'];
    for(let i = 0; i < n; i++) spawnP({ type: 'confetti', x: x + (Math.random() - 0.5) * 3, y: y + Math.random() * 1.5, vx: (Math.random() - 0.5) * 9, vy: 4 + Math.random() * 12, life: 1.8 + Math.random() * 1.4, size: 0.09 + Math.random() * 0.05, color: cols[i % cols.length], rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 14, drag: 0.9, g: 14 });
  }
  function spawnChunks(k){
    for(let i = 0; i < 9; i++) spawnP({ type: 'chunk', x: k.x + (Math.random() - 0.5) * k.w * 0.7, y: k.y - 0.5 - Math.random() * 0.4, vx: (Math.random() - 0.5) * 3, vy: -0.5 + Math.random() * 1.8, life: 0.5 + Math.random() * 0.3, size: 0.12 + Math.random() * 0.1, color: i % 2 ? '#c08a2c' : '#7d5a1c', rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 10, drag: 0.6, g: 16 });
  }
  function addPopup(text, x, y, color){
    popups.push({ text: text, x: x, y: y, color: color || '#ffffff', t: 0, life: 0.95 });
    if(popups.length > 6) popups.shift();
  }
  function updateFx(dt){
    fx.hitFlash = Math.max(0, fx.hitFlash - dt * 2.4);
    for(let i = parts.length - 1; i >= 0; i--){
      const p = parts[i]; p.life -= dt;
      if(p.life <= 0){ parts.splice(i, 1); continue; }
      if(p.vx !== undefined){
        p.x += p.vx * dt; p.y += p.vy * dt;
        if(p.g) p.vy -= p.g * dt;
        if(p.drag){ const f = Math.max(0, 1 - p.drag * dt); p.vx *= f; if(p.type === 'confetti' || p.type === 'chunk') p.vy *= f; }
      }
      if(p.vr) p.rot += p.vr * dt;
    }
    for(let i = popups.length - 1; i >= 0; i--){ const q = popups[i]; q.t += dt; if(q.t >= q.life) popups.splice(i, 1); }
  }

  // ===================================================================
  // 10. SIMULATION
  // ===================================================================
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
  function queueJump(){ if(state.name === 'playing' && !paused) jumpBuf = CFG.JUMP_BUF; }
  function unground(){ player.groundedKey = null; groundCoyote = CFG.COYOTE; }

  function resetKeys(){
    for(const k of WORLD.keys){
      k.press = 0; k.travel = 0; k.hold = 0; k.sink = 0; k.zapFx = false;
      if(k.kind === 'danger'){ k.t = k.t0; }
      if(k.kind === 'crumble'){ k.state = 'idle'; k.t = 0; }
    }
  }
  function simulate(dt){
    run.time += dt; run.simT += dt;
    if(run.turbo > 0) run.turbo = Math.max(0, run.turbo - dt);
    if(player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);
    if(jumpBuf > 0) jumpBuf = Math.max(0, jumpBuf - dt);
    if(groundCoyote > 0) groundCoyote = Math.max(0, groundCoyote - dt);
    if(run.comboResetT > 0){
      run.comboResetT -= dt;
      if(run.comboResetT <= 0 && run.combo > 0){ run.combo = 0; run.lastKey = null; }
    }
    updateKeys(dt);
    const dir = getDir();
    const combMul = 1 + Math.min(CFG.COMBO_MAX, run.combo * CFG.COMBO_PER);
    const turboMul = run.turbo > 0 ? CFG.TURBO_MULT : 1;
    const maxSpd = CFG.MOVE * combMul * turboMul;

    if(jumpBuf > 0 && (player.groundedKey || groundCoyote > 0)) doJump(dir);

    if(dir !== 0 && Math.abs(dir) > 0.12){
      player.facing = dir > 0 ? 1 : -1;
      const acc = (player.groundedKey ? CFG.ACC_GROUND : CFG.ACC_AIR) * (run.turbo > 0 ? 1.3 : 1);
      const target = dir * maxSpd;
      // 입력 방향과 같은 쪽으로 이미 더 빠르면(SPACE 발사 등) 감속시키지 않고 속도를 살린다
      if(dir > 0 && player.vx < target) player.vx = Math.min(target, player.vx + acc * dt);
      else if(dir < 0 && player.vx > target) player.vx = Math.max(target, player.vx - acc * dt);
    } else if(!player.rocket){
      // SPACE 발사 직후(rocket)에는 손을 떼도 조준된 궤도를 유지한다
      const fr = player.groundedKey ? CFG.FRIC_GROUND : CFG.FRIC_AIR;
      player.vx = player.vx > 0 ? Math.max(0, player.vx - fr * dt) : Math.min(0, player.vx + fr * dt);
    }
    player.vx = clamp(player.vx, -CFG.VX_CAP, CFG.VX_CAP);

    // ---- 지면(키캡) 위에 있을 때: 키캡 표면 따라가기 ----
    if(player.groundedKey){
      const k = player.groundedKey;
      if(!keyIsSolid(k) || player.x < k.left - 0.18 || player.x > k.right + 0.18){
        unground();
      } else {
        player.x += player.vx * dt;
        if(k.kind === 'arrowR' || k.kind === 'arrowL') player.x += k.conv * dt;
        if(player.x < k.left - 0.18 || player.x > k.right + 0.18){
          unground();
        } else {
          player.y = keyTopNow(k); player.vy = 0; groundCoyote = CFG.COYOTE;
        }
      }
    }
    // ---- 공중: 중력 + 낙하 + 한방향 착지 ----
    if(!player.groundedKey){
      const prevY = player.y;
      player.vy -= CFG.GRAV * dt; if(player.vy < -CFG.MAX_FALL) player.vy = -CFG.MAX_FALL;
      player.x += player.vx * dt;
      player.y += player.vy * dt;
      if(player.vy <= 0){
        let best = null, bestTop = -Infinity;
        for(let i = 0; i < WORLD.keys.length; i++){
          const k = WORLD.keys[i];
          if(!keyIsSolid(k)) continue;
          if(player.x < k.left - 0.2 || player.x > k.right + 0.2) continue;
          const top = keyTopNow(k);
          if(prevY >= top - 0.03 && player.y <= top && top > bestTop){ best = k; bestTop = top; }
        }
        if(best) land(best, bestTop);
      }
    }

    checkHazards();

    const cp = WORLD.cps[run.cpIndex] || WORLD.cps[0];
    if(player.y < cp.key.y - CFG.FALL_DEPTH) hit('fall');

    updateProgress();

    if(player.groundedKey){
      if(Math.abs(player.vx) > 0.6 || player.groundedKey.conv !== 0) player.runPhase += dt * (6 + Math.abs(player.vx) * 1.15);
      player.squash += (0 - player.squash) * Math.min(1, dt * 12);
    }
    if(run.turbo > 0){
      fx.turboAcc += dt;
      while(fx.turboAcc > 0.024){
        fx.turboAcc -= 0.024;
        spawnP({ type: 'spark', x: player.x - player.facing * 0.35 + (Math.random() - 0.5) * 0.3, y: player.y + 0.25 + Math.random() * 1.2, vx: -player.facing * (1.5 + Math.random() * 2.5), vy: 0.4 + Math.random() * 1.6, life: 0.22 + Math.random() * 0.18, size: 0.06, color: Math.random() < 0.5 ? '#ffe066' : '#8ff6ff', drag: 1.2, g: 2 });
      }
    }
  }

  function updateKeys(dt){
    for(let i = 0; i < WORLD.keys.length; i++){
      const k = WORLD.keys[i];
      if(k.kind === 'danger'){
        k.t += dt;
        const ph = dangerPhase(k);
        const target = (ph.phase === 'zap' || (ph.phase === 'cool' && ph.rem > 0.26)) ? 1 : 0;
        const rate = target > k.sink ? 14 : 5.5;
        k.sink += clamp(target - k.sink, -rate * dt, rate * dt);
        if(ph.phase === 'zap' && !k.zapFx){
          k.zapFx = true; Sound.zapKey();
          for(let n = 0; n < 5; n++) spawnP({ type: 'spark', x: k.x + (Math.random() - 0.5) * k.w, y: k.y + Math.random() * 0.5, vx: (Math.random() - 0.5) * 7, vy: 2 + Math.random() * 6, life: 0.22 + Math.random() * 0.2, size: 0.06, color: n % 2 ? '#ff8a9a' : '#fff2a8', drag: 1.6, g: 10 });
        } else if(ph.phase !== 'zap'){ k.zapFx = false; }
        continue;
      }
      if(k.kind === 'crumble'){
        if(k.state === 'shake'){
          k.t += dt;
          if(k.t >= CFG.CRUMBLE_SHAKE){
            k.state = 'broken'; k.t = 0;
            if(player.groundedKey === k) unground();
            spawnChunks(k); Sound.crumble(); addPopup('와르르!', k.x, k.y + 0.9, '#ffcf9a');
          }
        } else if(k.state === 'broken'){
          k.t += dt;
          if(k.t >= CFG.CRUMBLE_RESPAWN){ k.state = 'idle'; k.t = 0; }
        }
        continue;
      }
      if(k.hold > 0){ k.hold -= dt; k.press = 1; }
      else {
        const pressed = (player.groundedKey === k) && state.name === 'playing';
        const tgt = pressed ? 1 : 0;
        const rate = pressed ? (k.kind === 'space' ? 24 : 16) : (k.kind === 'space' ? 5.2 : 8.5);
        k.press += clamp(tgt - k.press, -rate * dt, rate * dt);
      }
      k.travel = k.press * k.travelMax;
    }
  }

  function doJump(dir){
    run.jumps++;
    player.vy = CFG.JUMP_V * (run.turbo > 0 ? CFG.TURBO_JUMP : 1);
    player.groundedKey = null; groundCoyote = 0; jumpBuf = 0; player.rocket = false;
    player.squash = -0.4;
    Sound.jump();
    spawnDust(player.x, player.y, 5, '#9fe6ff');
  }

  function land(k, top){
    player.y = top; player.vy = 0; player.groundedKey = k; groundCoyote = CFG.COYOTE; player.squash = 0.8; player.rocket = false;
    Sound.land();
    spawnDust(player.x, top, 4, '#cfe9ff');
    if(k.kind === 'space'){ launchSpace(k); return; }
    if(k.kind === 'enter'){ reachEnter(k); return; }
    if(k !== run.lastKey){ addCombo(k); run.lastKey = k; }
    if(k.kind === 'shift'){ startTurbo(k); }
    else if(k.kind === 'crumble'){
      if(k.state === 'idle'){ k.state = 'shake'; k.t = 0; Sound.crack(); addPopup('백스페이스!', k.x, top + 2.1, '#ffd08a'); }
    } else if(k.kind === 'danger'){
      Sound.thock(k); spawnPressSparks(k);
    } else {
      Sound.thock(k); spawnPressSparks(k);
    }
  }

  function addCombo(k){
    run.combo++;
    if(run.combo > run.maxCombo) run.maxCombo = run.combo;
    run.comboResetT = CFG.COMBO_WINDOW;
    const c = run.combo;
    Sound.comboPop(c);
    if(c === 5){ showComboPop('x5!', '키캡 러시'); Sound.combo(c); spawnComboBurst(); }
    else if(c === 10){ showComboPop('x10!', '손가락 질주'); Sound.combo(c); spawnComboBurst(); }
    else if(c === 15){ showComboPop('x15!', '키보드 지배자'); Sound.combo(c); spawnComboBurst(); }
    else if(c === 20){ showComboPop('x20!', '최고 속도!'); Sound.combo(c); spawnComboBurst(); }
    else if(c > 20 && c % 10 === 0){ showComboPop('x' + c + '!!', '멈출 수 없다'); Sound.combo(c); spawnComboBurst(); }
  }
  function showComboPop(text, sub){
    comboPopEl.innerHTML = text + '<small>' + sub + '</small>';
    comboPopEl.classList.remove('show');
    void comboPopEl.offsetWidth;
    comboPopEl.classList.add('show');
    clearTimeout(comboPopEl._h);
    comboPopEl._h = setTimeout(function(){ comboPopEl.classList.remove('show'); }, 950);
  }

  function startTurbo(k){
    run.turbo = CFG.TURBO_TIME;
    Sound.turbo();
    addPopup('터보!', k.x, k.y + 2.4, '#ffe066');
    spawnBurst(k.x, k.y + 0.4, '#ffd24a', 14);
    cam.shake = Math.max(cam.shake, 0.18);
  }

  function launchSpace(k){
    k.press = 1; k.hold = 0.3;
    if(k !== run.lastKey){ addCombo(k); run.lastKey = k; }
    const nk = k.next;
    let vy = CFG.SPACE_VY, vx = CFG.SPACE_VX;
    if(nk){
      const dy = nk.y - player.y;
      const disc = vy * vy - 2 * CFG.GRAV * dy;
      if(disc > 0){
        const t = (vy + Math.sqrt(disc)) / CFG.GRAV;
        vx = clamp((nk.x - player.x) / t, CFG.SPACE_VX_MIN, CFG.SPACE_VX_MAX);
      }
    }
    player.vy = vy; player.vx = vx; player.facing = 1; player.rocket = true;
    player.groundedKey = null; groundCoyote = 0; jumpBuf = 0; player.squash = -0.7;
    run.launches++; run.jumps++;
    Sound.spaceLaunch();
    cam.shake = Math.max(cam.shake, 0.24);
    addPopup('SPACE! 🚀', k.x, k.y + 2.6, '#5dffd0');
    spawnBurst(k.x, k.y + 0.3, '#4dffc8', 18);
    spawnRing(k.x, k.y + 0.05, '#4dffc8');
  }

  function checkHazards(){
    if(player.invuln > 0 || noHazard) return;
    const t = run.simT;
    for(let i = 0; i < WORLD.lasers.length; i++){
      const l = WORLD.lasers[i];
      if(!laserState(l, t).on) continue;                 // 꺼진 커서 빔은 안전
      const lx = laserX(l, t);
      if(lx > player.x - CFG.HW - 0.16 && lx < player.x + CFG.HW + 0.16 && player.y + CFG.H > l.yBase && player.y < l.yBase + l.height){
        hit('laser'); return;
      }
    }
    for(let i = 0; i < WORLD.keys.length; i++){
      const k = WORLD.keys[i];
      if(k.kind !== 'danger') continue;
      if(Math.abs(k.x - player.x) > k.w / 2 + 2) continue;
      const ph = dangerPhase(k);
      if(ph.phase === 'zap'){
        if(player.x > k.left - 0.15 && player.x < k.right + 0.15 && player.y < k.y + 3.0 && player.y + CFG.H > k.y - 1.0){
          hit('zap'); return;
        }
      }
    }
  }

  function hit(kind){
    if(player.invuln > 0) return;
    run.mistakes++; run.combo = 0; run.lastKey = null; run.turbo = 0; run.comboResetT = 0;
    fx.hitFlash = 1; cam.shake = 0.6;
    const txt = kind === 'laser' ? '커서에 걸렸다!' : (kind === 'zap' ? '삭제됐다!' : '추락!');
    addPopup(txt, player.x, player.y + 2.4, '#ff8a9b');
    if(kind === 'fall') Sound.fall(); else Sound.zap();
    spawnHitBurst(player.x, player.y + 1.0);
    respawnAtCp();
  }
  function respawnAtCp(){
    const cp = WORLD.cps[run.cpIndex] || WORLD.cps[0];
    const k = cp.key;
    k.press = 0; k.travel = 0; k.hold = 0;
    player.x = k.x; player.y = keyTopNow(k); player.vx = 0; player.vy = 0;
    player.groundedKey = k; player.invuln = CFG.RESPAWN_INVULN; player.facing = 1; player.squash = 0; player.rocket = false;
    jumpBuf = 0; groundCoyote = CFG.COYOTE; run.turbo = 0; run.lastKey = null;
    snapCam();
    try { fadeEl.style.opacity = '0.8'; setTimeout(function(){ fadeEl.style.opacity = '0'; }, 40); } catch(e){}
  }

  function activateCp(i){
    if(i <= run.cpIndex) return;
    run.cpIndex = i;
    for(let k = 0; k <= i; k++) WORLD.cps[k].active = true;
    Sound.checkpoint();
    spawnRing(WORLD.cps[i].x, WORLD.cps[i].y + 0.2, ZONE_BG[WORLD.cps[i].key.zone].accent);
    addPopup('체크포인트!', WORLD.cps[i].x, WORLD.cps[i].y + 2.4, '#9ff3ff');
    updateProgDots();
  }

  function updateProgress(){
    for(let i = WORLD.cps.length - 1; i > run.cpIndex; i--){
      if(player.x >= WORLD.cps[i].x - 1.4){ activateCp(i); break; }
    }
    let si = 0;
    for(let i = 0; i < WORLD.stages.length; i++){ if(player.x >= WORLD.stages[i].x0) si = i; else break; }
    if(si !== run.stage){
      const prevZone = WORLD.stages[run.stage].zone;
      run.stage = si;
      const st = WORLD.stages[si];
      if(si === 0 || st.zone !== prevZone){
        Sound.zoneUp();
        showBanner(ZONES[st.zone].tag, ZONES[st.zone].name, (si === 0 ? '' : '체크포인트 저장 · ') + '스테이지 ' + (si + 1) + ' · ' + st.name, 'zone z' + st.zone);
      } else {
        Sound.stageTick();
        showBanner('스테이지 ' + (si + 1), st.name, ZONES[st.zone].tag, 'stage z' + st.zone);
      }
      if(si === 18) addPopup('커서 빔이 꺼지면 건너가!', player.x + 1.8, player.y + 2.8, '#ffe9a8');   // 첫 레이저 무대 안내
      updateProgDots();
    }
  }

  function reachEnter(k){
    if(state.name !== 'playing') return;
    k.press = 1; k.hold = 0.8;
    player.vx = 0; player.vy = 0;
    Sound.enter(); cam.shake = 0.55;
    addPopup('ENTER! 🎉', k.x, k.y + 2.9, '#ffe27a');
    spawnConfetti(k.x, k.y + 1.6, 96);
    spawnRing(k.x, k.y + 0.1, '#ffd76a');
    const t = run.time;
    run.newBest = !(saved.best > 0) || t < saved.best;
    if(run.newBest){ saved.best = t; store.set(KEYS.best, t.toFixed(3)); }
    state.name = 'victory'; state.victoryOpen = true; paused = true;
    document.body.dataset.state = 'victory';
    vTimeEl.textContent = fmtTime(t);
    vBestEl.textContent = fmtTime(saved.best);
    vComboEl.textContent = 'x' + run.maxCombo;
    vMistakesEl.textContent = String(run.mistakes);
    vNewEl.hidden = !run.newBest;
    victoryEl.classList.remove('hidden');
    updateBestBadge();
  }

  // ===================================================================
  // 11. CAMERA / HUD / BANNER
  // ===================================================================
  function camTarget(){
    const vw = VIEW.viewW, vh = VIEW.viewH;
    const look = clamp(player.vx * 0.2, -1.6, 2.4);
    // SPACE 발사·점프 중에는 위/아래를 미리 내다본다
    const leadY = player.groundedKey ? 0 : clamp(player.vy * 0.16, -1.8, 3.3);
    const tx = player.x - vw * 0.36 + look;
    const ty = player.y + leadY - vh * 0.42;
    return { x: tx, y: ty };
  }
  function snapCam(){ const t = camTarget(); cam.x = t.x; cam.y = t.y; }
  function updateCam(dt){
    const t = camTarget();
    const k = 1 - Math.exp(-8.5 * dt);
    const ky = 1 - Math.exp(-12 * dt);
    cam.x += (t.x - cam.x) * k; cam.y += (t.y - cam.y) * ky;
    if(cam.shake > 0.001) cam.shake = Math.max(0, cam.shake - dt * 2.2);
  }
  function showBanner(tag, name, sub, cls){
    bannerTagEl.textContent = tag; bannerNameEl.textContent = name; bannerSubEl.textContent = sub || '';
    bannerSubEl.style.display = sub ? '' : 'none';
    bannerEl.className = 'banner ' + (cls || '');
    void bannerEl.offsetWidth;
    bannerEl.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function(){ bannerEl.classList.remove('show'); }, 1750);
  }
  function initProgDots(){
    let html = '';
    for(const st of WORLD.stages){
      const cp = st.keys[0].isCp ? ' cp' : '';
      const fin = st.keys[st.keys.length - 1].kind === 'enter' ? ' fin' : '';
      html += '<i class="prog-dot z' + st.zone + cp + fin + '"></i>';
    }
    progDotsEl.innerHTML = html;
    updateProgDots();
  }
  function updateProgDots(){
    const dots = progDotsEl.children;
    for(let i = 0; i < dots.length; i++) dots[i].classList.toggle('on', i <= run.stage);
  }
  function updateHud(){
    if(state.name === 'title') return;
    setText(timerNumEl, fmtTime(run.time));
    setText(bestNumEl, saved.best > 0 ? fmtTime(saved.best) : '—');
    const st = WORLD.stages[run.stage] || WORLD.stages[0];
    setText(stageTagEl, ZONES[st.zone].tag);
    setText(stageNumEl, pad2(run.stage + 1));
    setText(stageNameEl, st.name);
    setText(comboNumEl, String(run.combo));
    const bonus = Math.round(Math.min(CFG.COMBO_MAX, run.combo * CFG.COMBO_PER) * 100);
    setText(comboBonusEl, '+' + bonus + '%');
    const hot = run.combo >= 5 || run.turbo > 0;
    if(comboChipEl.__hot !== hot){ comboChipEl.__hot = hot; comboChipEl.classList.toggle('hot', hot); }
    setText(mistakesNumEl, String(run.mistakes));
    const pr = clamp((player.x - WORLD.trackStart) / (WORLD.trackEnd - WORLD.trackStart), 0, 1);
    const pct = (pr * 100).toFixed(2) + '%';
    if(progFillEl.__pct !== pct){ progFillEl.__pct = pct; progFillEl.style.width = pct; progMarkerEl.style.left = pct; }
  }

  // ===================================================================
  // 12. RENDERING
  // ===================================================================
  function worldText(c, text, x, y, sizeW, color, weight){
    const S = VIEW.S;
    const px = Math.max(1, sizeW * S);
    c.save();
    c.translate(x, y);
    c.scale(1 / S, -1 / S);
    c.font = (weight || 900) + ' ' + px.toFixed(1) + 'px "Pretendard", -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(text, 0, 0);
    c.restore();
  }
  function roundRectPath(c, x, y, w, h, r){
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  function drawBolt(c, x0, y0, x1, y1, segs, amp, seed, color, width){
    c.strokeStyle = color; c.lineWidth = width; c.lineJoin = 'round'; c.lineCap = 'round';
    c.beginPath();
    for(let i = 0; i <= segs; i++){
      const t = i / segs;
      let px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t;
      if(i > 0 && i < segs){ px += (hash(seed + i * 3.7) - 0.5) * amp * 2; py += (hash(seed + i * 5.1 + 9) - 0.5) * amp * 0.6; }
      if(i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.stroke();
    c.lineCap = 'butt';
  }

  function drawBackdrop(c, W, H, zone){
    const pal = ZONE_BG[zone];
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, pal.top); g.addColorStop(0.55, pal.mid); g.addColorStop(1, pal.bot);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // 느리게 떠도는 RGB 광원
    c.save(); c.globalCompositeOperation = 'lighter';
    for(let i = 0; i < 3; i++){
      const bx = W * (0.2 + 0.3 * i) + Math.sin(animT * 0.25 + i * 2.1) * W * 0.12;
      const by = H * (0.25 + 0.2 * ((i * 7) % 3)) + Math.cos(animT * 0.2 + i) * H * 0.08;
      const r = Math.max(W, H) * (0.32 + 0.06 * i);
      const col = i % 2 ? pal.glowA : pal.glowB;
      const rg = c.createRadialGradient(bx, by, 0, bx, by, r);
      rg.addColorStop(0, rgba(col, 0.16)); rg.addColorStop(1, rgba(col, 0));
      c.fillStyle = rg; c.fillRect(bx - r, by - r, r * 2, r * 2);
    }
    c.restore();
    // 패럴랙스 유령 키캡
    const par = cam.x * VIEW.S * 0.28;
    for(let i = 0; i < 9; i++){
      const bx = mod(i * 240 + 60 - par, W + 480) - 240;
      const by = H * 0.14 + ((i * 53) % 42) / 100 * H * 0.5 + Math.sin(animT * 0.6 + i) * 6;
      const bw = 110 + ((i * 37) % 70), bh = 62 + ((i * 17) % 26);
      c.fillStyle = 'rgba(255,255,255,0.028)';
      roundRectPath(c, bx, by, bw, bh, 12); c.fill();
      c.strokeStyle = rgba(pal.glowA, 0.07); c.lineWidth = 2; c.stroke();
    }
    if(zone === 1){
      for(let i = 0; i < 64; i++){
        const sx = mod(hash(i * 3.1) * 2400 - cam.x * VIEW.S * 0.12, W + 20) - 10;
        const sy = hash(i * 7.7) * H * 0.72;
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(animT * 1.4 + i));
        const r = 0.8 + hash(i * 5.3) * 1.7;
        c.fillStyle = 'rgba(220,225,255,' + (0.65 * tw).toFixed(3) + ')';
        c.beginPath(); c.arc(sx, sy, r, 0, 6.2832); c.fill();
      }
    } else if(zone === 2){
      c.save(); c.globalAlpha = 0.11; c.fillStyle = '#ff4455';
      const off = (animT * 30) % 48;
      for(let x = -40 - off; x < W + 40; x += 48){
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 22, 0); c.lineTo(x + 22 - 30, 16); c.lineTo(x - 30, 16); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(x, H); c.lineTo(x + 22, H); c.lineTo(x + 22 + 30, H - 16); c.lineTo(x + 30, H - 16); c.closePath(); c.fill();
      }
      c.restore();
    } else if(zone === 3){
      c.save(); c.globalCompositeOperation = 'lighter';
      for(let i = 0; i < 4; i++){
        const hue = (animT * 60 + i * 80) % 360;
        const y = H * (0.16 + i * 0.15) + Math.sin(animT * 0.8 + i) * 10;
        const col = hslHex(hue, 100, 60);
        const lg = c.createLinearGradient(0, y - 26, 0, y + 26);
        lg.addColorStop(0, rgba(col, 0)); lg.addColorStop(0.5, rgba(col, 0.10)); lg.addColorStop(1, rgba(col, 0));
        c.fillStyle = lg; c.fillRect(0, y - 26, W, 52);
      }
      c.restore();
    } else {
      c.save(); c.globalCompositeOperation = 'lighter';
      const n = 26, bw = W / n;
      for(let i = 0; i < n; i++){
        const hgt = (0.08 + 0.15 * Math.abs(Math.sin(animT * 2 + i * 0.7))) * H;
        const col = hslHex(i * 14 + animT * 40, 90, 60);
        c.fillStyle = rgba(col, 0.11);
        c.fillRect(i * bw + 3, H - hgt, bw - 6, hgt);
      }
      c.restore();
    }
    const dg = c.createLinearGradient(0, H * 0.76, 0, H);
    dg.addColorStop(0, 'rgba(2,3,10,0)'); dg.addColorStop(1, 'rgba(2,3,10,0.72)');
    c.fillStyle = dg; c.fillRect(0, H * 0.76, W, H * 0.24);
  }

  function drawHazardStripes(c, x, y, w, h, alpha){
    if(alpha <= 0.01) return;
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.fillStyle = 'rgba(12,6,10,' + alpha.toFixed(3) + ')';
    for(let sx = x - h - 0.5; sx < x + w + h; sx += 0.5){
      c.beginPath(); c.moveTo(sx, y); c.lineTo(sx + 0.22, y); c.lineTo(sx + 0.22 + h, y + h); c.lineTo(sx + h, y + h); c.closePath(); c.fill();
    }
    c.restore();
  }

  /* 키캡 본체(2.5D) — top = 윗면 높이 */
  function drawKeyBody(c, top, left, right, col, glow, label, opts){
    opts = opts || {};
    const bottom = top - CFG.KEY_H;
    const depth = CFG.KEY_DEPTH;
    const lip = top - depth;
    // 1. 네온 언더글로우
    c.save();
    c.globalCompositeOperation = 'lighter';
    const gx = (left + right) / 2, gy = bottom - 0.12;
    const grx = Math.max(1.5, (right - left) * 0.85);
    const gr = c.createRadialGradient(gx, gy, 0.1, gx, gy, grx);
    gr.addColorStop(0, rgba(glow, opts.glowA !== undefined ? opts.glowA : 0.5));
    gr.addColorStop(0.5, rgba(glow, 0.18));
    gr.addColorStop(1, rgba(glow, 0));
    c.fillStyle = gr;
    c.beginPath(); c.ellipse(gx, gy, grx, 1.15, 0, 0, 6.2832); c.fill();
    c.restore();
    // 2. 스위치 스템(어두운 받침)
    c.fillStyle = '#0b0d16';
    c.fillRect(left + 0.3, bottom - 0.16, Math.max(0.1, (right - left) - 0.6), 0.2);
    // 3. 오른쪽 측면(깊이)
    const dx = 0.18;
    c.fillStyle = shade(col, -0.62);
    c.beginPath();
    c.moveTo(right, lip); c.lineTo(right + dx, lip + 0.22); c.lineTo(right + dx, bottom + 0.22); c.lineTo(right, bottom);
    c.closePath(); c.fill();
    // 4. 앞면
    const fg = c.createLinearGradient(0, lip, 0, bottom);
    fg.addColorStop(0, shade(col, 0.05));
    fg.addColorStop(0.16, col);
    fg.addColorStop(1, shade(col, -0.45));
    c.fillStyle = fg;
    c.fillRect(left, bottom, right - left, lip - bottom);
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(left, bottom, 0.07, lip - bottom);
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(right - 0.10, bottom, 0.10, lip - bottom);
    c.fillStyle = 'rgba(0,0,0,0.30)'; c.fillRect(left, bottom, right - left, 0.16);
    // 5. 윗면(먼 쪽이 좁은 사다리꼴)
    const farL = left + 0.22, farR = right - 0.22;
    const tg = c.createLinearGradient(0, top, 0, lip);
    tg.addColorStop(0, shade(col, 0.42));
    tg.addColorStop(1, shade(col, 0.12));
    c.fillStyle = tg;
    c.beginPath();
    c.moveTo(farL, top); c.lineTo(farR, top); c.lineTo(right, lip); c.lineTo(left, lip); c.closePath(); c.fill();
    // 6. 네온 림
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = rgba(glow, 0.9); c.lineWidth = 0.07;
    c.beginPath(); c.moveTo(farL, top); c.lineTo(farR, top); c.stroke();
    c.strokeStyle = rgba(glow, 0.42); c.lineWidth = 0.045;
    c.beginPath(); c.moveTo(left, lip); c.lineTo(right, lip); c.stroke();
    c.restore();
    // 7. 범례(윗면, 똑바른 글자)
    if(label){
      const cy = top - depth * 0.5;
      const cx = (left + right) / 2;
      const len = Math.max(1, label.length);
      let size = Math.min(opts.legendMax || 0.62, ((right - left) - 0.36) / (0.66 * len));
      size = Math.max(0.24, size);
      if(opts.legendGlow){
        c.save(); c.globalCompositeOperation = 'lighter';
        worldText(c, label, cx, cy, size * 1.04, rgba(opts.legendGlow, 0.35), 900);
        c.restore();
      }
      worldText(c, label, cx, cy, size, opts.legendColor || 'rgba(255,255,255,0.96)', 900);
    }
  }

  function drawSpaceSpring(c, k, top){
    const bottom = top - CFG.KEY_H;
    const comp = clamp(k.press, 0, 1);
    const y0 = bottom - 0.12, hgt = 0.34 * (1 - comp * 0.72);
    c.save();
    c.globalCompositeOperation = 'lighter';
    // 스프링 바
    c.fillStyle = rgba('#38ffc8', 0.55 + comp * 0.4);
    c.fillRect(k.left + 0.5, y0 - 0.10, k.w - 1.0, 0.12);
    // 스프링 코일 2개
    for(let s = 0; s < 2; s++){
      const cx = k.left + k.w * (s === 0 ? 0.24 : 0.76);
      c.strokeStyle = rgba('#7dffe0', 0.9); c.lineWidth = 0.07; c.lineJoin = 'round';
      c.beginPath();
      const segs = 6;
      for(let i = 0; i <= segs; i++){
        const t = i / segs;
        const px = cx + (i % 2 === 0 ? -0.16 : 0.16);
        const py = y0 + t * hgt;
        if(i === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.stroke();
    }
    c.restore();
  }
  function drawShiftBolt(c, k, top){
    const lip = top - CFG.KEY_DEPTH;
    const bx = k.right - 0.72, by = top - 0.22;
    c.save();
    c.fillStyle = 'rgba(255,255,255,0.92)';
    c.beginPath();
    c.moveTo(bx + 0.14, by + 0.24); c.lineTo(bx - 0.10, by - 0.02); c.lineTo(bx + 0.06, by - 0.02);
    c.lineTo(bx - 0.08, by - 0.28); c.lineTo(bx + 0.20, by + 0.04); c.lineTo(bx + 0.04, by + 0.04);
    c.closePath(); c.fill();
    c.restore();
    // 앞면 터보 셰브론
    c.save();
    c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 0.08; c.lineJoin = 'miter';
    for(let i = 0; i < 3; i++){
      const ax = k.left + 0.6 + mod(animT * 3.2 * 1.4 + i * 0.55, (k.w - 1.2));
      c.beginPath(); c.moveTo(ax, lip - 0.28); c.lineTo(ax + 0.22, lip - 0.52); c.lineTo(ax, lip - 0.76); c.stroke();
    }
    c.restore();
  }
  function drawArrowChevrons(c, k, top){
    const lip = top - CFG.KEY_DEPTH;
    const dir = k.conv >= 0 ? 1 : -1;
    c.save();
    c.strokeStyle = 'rgba(255,255,255,0.62)'; c.lineWidth = 0.09; c.lineJoin = 'miter';
    for(let i = 0; i < 4; i++){
      const span = k.w + 0.6;
      let ax = k.left - 0.3 + mod(animT * Math.abs(k.conv) * 0.9 + i * span / 4, span);
      const ay = lip - 0.36;
      c.beginPath();
      c.moveTo(ax - dir * 0.14, ay + 0.24); c.lineTo(ax + dir * 0.12, ay); c.lineTo(ax - dir * 0.14, ay - 0.24);
      c.stroke();
    }
    c.restore();
  }
  function drawCracks(c, top, left, right, seed){
    const lip = top - CFG.KEY_DEPTH, bottom = top - CFG.KEY_H;
    c.save();
    c.strokeStyle = 'rgba(10,8,6,0.7)'; c.lineWidth = 0.055; c.lineJoin = 'round';
    for(let n = 0; n < 3; n++){
      const sx = left + 0.5 + hash(seed + n * 3.1) * (right - left - 1.0);
      let px = sx, py = lip - 0.05;
      c.beginPath(); c.moveTo(px, py);
      for(let i = 0; i < 4; i++){
        px += (hash(seed + n * 5.3 + i) - 0.5) * 0.7;
        py -= (lip - bottom) * (0.14 + hash(seed + i * 2.7) * 0.12);
        c.lineTo(px, py);
      }
      c.stroke();
    }
    c.restore();
  }

  function drawDangerKey(c, k, ph){
    const top = k.y - k.sink * 1.7;
    if(k.sink < 0.92){
      let col = '#d23148', glow = '#ff3355', legendCol = '#fff2f4';
      let blinkA = 0;
      if(ph.phase === 'blink'){
        const a = 0.5 + 0.5 * Math.sin(ph.t * 46 + k.id * 1.7);
        blinkA = a;
        col = a > 0.5 ? '#ff5f72' : '#9c1c30';
        glow = a > 0.5 ? '#ff8898' : '#ff3355';
      } else if(ph.phase === 'cool'){
        col = '#7a1a28'; glow = '#c22a40'; legendCol = 'rgba(255,220,225,0.45)';
      }
      drawKeyBody(c, top, k.left, k.right, col, glow, k.label, { legendColor: legendCol, legendMax: 0.62, glowA: ph.phase === 'blink' ? 0.7 : 0.45, legendGlow: '#ff3355' });
      drawHazardStripes(c, k.left + 0.04, top - CFG.KEY_H + 0.16, k.w - 0.08, 0.36, 0.30 + blinkA * 0.22);
      if(ph.phase === 'blink'){
        const al = 0.4 + 0.6 * Math.abs(Math.sin(ph.t * 20));
        worldText(c, '!', k.x, top + 1.3, 1.05, 'rgba(255,90,110,' + al.toFixed(2) + ')', 900);
        worldText(c, '!', k.x, top + 1.3, 1.0, 'rgba(255,235,235,' + (al * 0.55).toFixed(2) + ')', 900);
      }
    }
    if(ph.phase === 'zap'){
      c.save();
      c.globalCompositeOperation = 'lighter';
      const a = 0.26 + 0.16 * Math.sin(worldT * 42 + k.id);
      const fg = c.createLinearGradient(0, k.y - 0.4, 0, k.y + 2.6);
      fg.addColorStop(0, 'rgba(255,70,95,' + (a + 0.26).toFixed(3) + ')');
      fg.addColorStop(1, 'rgba(255,70,95,0)');
      c.fillStyle = fg; c.fillRect(k.left, k.y - 0.4, k.w, 3.0);
      const tick = Math.floor(worldT * 26);
      for(let i = 0; i < 3; i++){
        const seed = k.id * 13 + i * 7 + tick * 3;
        const x0 = k.left + 0.4 + (k.w - 0.8) * hash(seed * 1.7);
        const x1 = clamp(x0 + (hash(seed * 2.3) - 0.5) * 1.8, k.left + 0.1, k.right - 0.1);
        const yTop = k.y + 1.35 + hash(seed * 3.1) * 1.2;
        drawBolt(c, x0, k.y - 0.1, x1, yTop, 6, 0.30, seed, '#ff8a9a', 0.075);
        drawBolt(c, x0, k.y - 0.1, x1, yTop, 6, 0.24, seed + 1, 'rgba(255,255,255,0.9)', 0.032);
      }
      for(let i = 0; i < 6; i++){
        const sx = k.left + hash(k.id * 3 + i + tick) * k.w;
        const sy = k.y + hash(k.id * 5 + i + tick * 2) * 2.2;
        c.fillStyle = 'rgba(255,200,120,0.85)'; c.fillRect(sx, sy, 0.09, 0.09);
      }
      c.restore();
    }
  }

  function drawBrokenSpot(c, k){
    const r = k.t / CFG.CRUMBLE_RESPAWN;
    c.save();
    c.globalCompositeOperation = 'lighter';
    const y = k.y - CFG.KEY_H + 0.2;
    const al = 0.16 + 0.12 * Math.abs(Math.sin(worldT * 6 + k.id));
    const gr = c.createRadialGradient(k.x, y, 0.05, k.x, y, k.w * 0.6);
    gr.addColorStop(0, rgba('#ffb347', al)); gr.addColorStop(1, rgba('#ffb347', 0));
    c.fillStyle = gr; c.beginPath(); c.ellipse(k.x, y, k.w * 0.6, 0.7, 0, 0, 6.2832); c.fill();
    c.restore();
    // 되살아나는 게이지
    c.save();
    c.strokeStyle = rgba('#ffcf7a', 0.75); c.lineWidth = 0.08;
    c.beginPath(); c.arc(k.x, y, 0.46, -1.5708, -1.5708 + 6.2832 * r); c.stroke();
    c.restore();
  }

  function drawKeys(c, vx0, vx1){
    const time = worldT;
    for(let i = 0; i < WORLD.keys.length; i++){
      const k = WORLD.keys[i];
      if(k.right + 1.5 < vx0 || k.left - 1.5 > vx1) continue;
      if(k.kind === 'danger'){ drawDangerKey(c, k, dangerPhase(k)); continue; }
      if(k.kind === 'crumble' && k.state === 'broken'){ drawBrokenSpot(c, k); continue; }
      let top = keyTopNow(k);
      let jx = 0;
      if(k.kind === 'crumble' && k.state === 'shake'){
        jx = Math.sin(time * 70 + k.id) * 0.035;
        top += Math.abs(Math.sin(time * 55 + k.id)) * 0.02;
      }
      const left = k.left + jx, right = k.right + jx;
      let col = keyColorNow(k, time);
      let glow = (k.kind === 'enter') ? '#ffd76a' : col;
      const opts = {};
      let label = k.label;
      if(k.kind === 'start'){ opts.legendMax = 0.86; opts.legendColor = '#e8fbff'; opts.legendGlow = '#3fe6ff'; glow = '#3fe6ff'; }
      else if(k.kind === 'space'){ opts.legendMax = 0.86; opts.legendColor = '#f2fffb'; opts.legendGlow = '#38ffc8'; glow = '#38ffc8'; }
      else if(k.kind === 'shift'){ opts.legendMax = 0.78; opts.legendColor = '#2a1c02'; opts.legendGlow = '#ffe27a'; glow = '#ffd24a'; }
      else if(k.kind === 'crumble'){ opts.legendMax = 0.56; opts.legendColor = '#241602'; opts.legendGlow = '#ffcf7a'; glow = '#ffb347'; if(k.state === 'shake') col = hslHex(38, 70, 44 + 10 * Math.abs(Math.sin(time * 40))); }
      else if(k.kind === 'arrowR' || k.kind === 'arrowL'){ opts.legendMax = 1.05; opts.legendColor = '#f0fdff'; opts.legendGlow = '#39e0ff'; glow = '#39e0ff'; }
      else if(k.kind === 'enter'){ opts.legendMax = 0.95; opts.legendColor = '#2c1d02'; opts.legendGlow = '#fff0a0'; glow = '#ffd76a'; }
      else {
        const len = Math.max(1, label.length);
        opts.legendMax = 0.74;
        opts.legendGlow = col;
      }
      if(k.kind === 'enter'){
        // 황금빛 오라
        c.save(); c.globalCompositeOperation = 'lighter';
        const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);
        const gr = c.createRadialGradient(k.x, top - 0.4, 0.3, k.x, top - 0.4, k.w * 0.78);
        gr.addColorStop(0, 'rgba(255,215,120,' + (0.30 + pulse * 0.16).toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(255,215,120,0)');
        c.fillStyle = gr; c.beginPath(); c.ellipse(k.x, top - 0.4, k.w * 0.78, 2.2, 0, 0, 6.2832); c.fill();
        c.restore();
      }
      drawKeyBody(c, top, left, right, col, glow, label, opts);
      // 별도 장식
      if(k.kind === 'space') drawSpaceSpring(c, k, top);
      else if(k.kind === 'shift') drawShiftBolt(c, k, top);
      else if(k.kind === 'arrowR' || k.kind === 'arrowL') drawArrowChevrons(c, k, top);
      else if(k.kind === 'crumble' && k.state === 'shake') drawCracks(c, top, left, right, k.id * 1.7);
      else if(k.kind === 'enter'){
        // 반짝이
        c.save(); c.globalCompositeOperation = 'lighter';
        for(let s = 0; s < 5; s++){
          const tw = 0.5 + 0.5 * Math.sin(time * 4 + s * 1.9);
          const sx = k.left + 0.6 + hash(s * 3.3 + k.id) * (k.w - 1.2);
          const sy = top + 0.35 + hash(s * 5.1) * 1.8;
          c.fillStyle = 'rgba(255,240,170,' + (0.35 + tw * 0.5).toFixed(3) + ')';
          const r = 0.06 + tw * 0.07;
          c.beginPath(); c.moveTo(sx, sy + r * 1.8); c.lineTo(sx + r * 0.5, sy + r * 0.5); c.lineTo(sx + r * 1.8, sy); c.lineTo(sx + r * 0.5, sy - r * 0.5); c.lineTo(sx, sy - r * 1.8); c.lineTo(sx - r * 0.5, sy - r * 0.5); c.lineTo(sx - r * 1.8, sy); c.lineTo(sx - r * 0.5, sy + r * 0.5); c.closePath(); c.fill();
        }
        c.restore();
      }
    }
  }

  function drawCheckpoints(c, vx0, vx1){
    for(let i = 0; i < WORLD.cps.length; i++){
      const cp = WORLD.cps[i], k = cp.key;
      if(k.right < vx0 || k.left > vx1) continue;
      const px = k.left + 0.32, py = k.y;
      const hgt = 1.75;
      const zacc = ZONE_BG[k.zone].accent;
      c.strokeStyle = '#cdd9f2'; c.lineWidth = 0.06;
      c.beginPath(); c.moveTo(px, py); c.lineTo(px, py + hgt); c.stroke();
      c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(px, py + hgt + 0.08, 0.09, 0, 6.2832); c.fill();
      const wave = Math.sin(worldT * 6 + i) * 0.10;
      const active = cp.active;
      if(active){
        c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.35; c.fillStyle = zacc;
        c.beginPath(); c.moveTo(px, py + hgt); c.lineTo(px + 1.35, py + hgt - 0.30 + wave); c.lineTo(px, py + hgt - 0.64); c.closePath(); c.fill();
        c.restore();
      }
      c.fillStyle = active ? zacc : 'rgba(180,195,225,0.35)';
      c.beginPath(); c.moveTo(px, py + hgt); c.lineTo(px + 1.05, py + hgt - 0.28 + wave); c.lineTo(px, py + hgt - 0.58); c.closePath(); c.fill();
      if(active) worldText(c, 'CP', px + 0.36, py + hgt - 0.31 + wave * 0.5, 0.27, '#07101f', 900);
    }
  }

  function drawLasers(c, vx0, vx1){
    const t = laserTime();
    for(let i = 0; i < WORLD.lasers.length; i++){
      const l = WORLD.lasers[i];
      const lx = laserX(l, t);
      if(lx + 2 < vx0 || lx - 2 > vx1) continue;
      const y0 = l.yBase, y1 = l.yBase + l.height;
      const hue = (l.id * 70 + worldT * 130) % 360;
      const col = hslHex(hue, 100, 62);
      const st = laserState(l, t);
      // 스윕 가이드
      c.save();
      c.strokeStyle = rgba(col, st.on ? 0.3 : 0.18); c.lineWidth = 0.05;
      c.setLineDash([0.22, 0.18]);
      c.beginPath(); c.moveTo(l.cx - l.amp, y0 + 0.03); c.lineTo(l.cx + l.amp, y0 + 0.03); c.stroke();
      c.setLineDash([]);
      c.restore();
      if(!st.on){
        // 꺼진 커서 빔: 희미한 잔상 + 다시 켜지기 직전 깜빡 경고
        const warnA = st.warn ? (0.35 + 0.5 * Math.abs(Math.sin(worldT * 34))) : 0.16;
        c.save();
        c.globalAlpha = warnA;
        c.fillStyle = rgba(col, 0.35); c.fillRect(lx - 0.045, y0, 0.09, l.height);
        c.beginPath(); c.moveTo(lx - 0.3, y0 + 0.14); c.lineTo(lx + 0.3, y0 + 0.14); c.lineTo(lx, y0 + 0.72); c.closePath(); c.fill();
        c.fillStyle = rgba(col, 0.5); c.fillRect(lx - 0.22, y1 - 0.12, 0.44, 0.24);
        c.restore();
        if(st.warn){
          worldText(c, '!', lx, y0 + 1.25 + l.height * 0.0, 0.62, 'rgba(255,255,255,' + (0.4 + 0.5 * Math.abs(Math.sin(worldT * 34))).toFixed(2) + ')', 900);
        }
        continue;
      }
      c.save();
      c.globalCompositeOperation = 'lighter';
      const gr = c.createLinearGradient(lx - 0.55, 0, lx + 0.55, 0);
      gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(0.5, rgba(col, 0.55)); gr.addColorStop(1, rgba(col, 0));
      c.fillStyle = gr; c.fillRect(lx - 0.55, y0, 1.1, l.height);
      c.fillStyle = 'rgba(255,255,255,0.95)'; c.fillRect(lx - 0.05, y0, 0.1, l.height);
      // 지지직 스파크
      const tick = Math.floor(worldT * 20);
      for(let s = 0; s < 5; s++){
        const yy = y0 + 0.2 + hash(l.id * 31 + s + tick * 7) * (l.height - 0.5);
        const ww = 0.12 + hash(s + tick + l.id) * 0.26;
        const dir = (s % 2) ? 1 : -1;
        c.fillStyle = rgba(col, 0.6);
        c.fillRect(lx + dir * ww, yy, dir * 0.32, 0.05);
      }
      // 바닥 커서 화살표
      c.fillStyle = col;
      c.beginPath(); c.moveTo(lx - 0.34, y0 + 0.14); c.lineTo(lx + 0.34, y0 + 0.14); c.lineTo(lx, y0 + 0.86); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.85)';
      c.beginPath(); c.moveTo(lx - 0.16, y0 + 0.2); c.lineTo(lx + 0.16, y0 + 0.2); c.lineTo(lx, y0 + 0.56); c.closePath(); c.fill();
      // 천장 이미터
      c.fillStyle = col; c.fillRect(lx - 0.26, y1 - 0.14, 0.52, 0.28);
      c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillRect(lx - 0.08, y1 - 0.14, 0.16, 0.28);
      c.restore();
    }
  }

  function drawParticles(c){
    for(let i = 0; i < parts.length; i++){
      const p = parts[i];
      const a = clamp(p.life / p.maxLife, 0, 1);
      if(p.type === 'ring'){
        c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = p.color; c.globalAlpha = a; c.lineWidth = 0.09;
        const rr = p.size + (1 - a) * p.grow;
        c.beginPath(); c.ellipse(p.x, p.y, rr, rr * 0.55, 0, 0, 6.2832); c.stroke();
        c.restore();
      } else if(p.type === 'confetti' || p.type === 'chunk'){
        c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.globalAlpha = Math.min(1, a * 2.4); c.fillStyle = p.color;
        c.fillRect(-p.size, -p.size * (p.type === 'chunk' ? 0.6 : 0.5), p.size * 2, p.size * (p.type === 'chunk' ? 1.2 : 1));
        c.restore();
      } else if(p.type === 'dust'){
        c.save(); c.globalAlpha = a * 0.6; c.fillStyle = p.color;
        c.beginPath(); c.arc(p.x, p.y, p.size * (1 + (1 - a) * p.grow), 0, 6.2832); c.fill();
        c.restore();
      } else {
        c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, a * 1.6); c.fillStyle = p.color;
        c.fillRect(p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
        c.restore();
      }
    }
  }

  function drawPlayerScreen(c, S){
    const p = player;
    const sx = (p.x - cam.x) * S, sy = VIEW.h - (p.y - cam.y) * S;
    if(p.groundedKey){
      c.save(); c.globalAlpha = 0.32; c.fillStyle = '#02040c';
      c.beginPath(); c.ellipse(sx, sy + 2, S * 0.5, S * 0.13, 0, 0, 6.2832); c.fill(); c.restore();
    }
    if(run.turbo > 0){
      c.save(); c.globalCompositeOperation = 'lighter';
      const tg = c.createRadialGradient(sx, sy - S * 0.8, S * 0.1, sx, sy - S * 0.8, S * 1.6);
      tg.addColorStop(0, 'rgba(255,240,150,' + (0.22 + 0.12 * Math.sin(worldT * 22)).toFixed(3) + ')');
      tg.addColorStop(1, 'rgba(255,240,150,0)');
      c.fillStyle = tg; c.fillRect(sx - S * 1.6, sy - S * 2.4, S * 3.2, S * 3.2);
      c.restore();
    }
    const blink = p.invuln > 0 && Math.floor(worldT * 18) % 2 === 0;
    c.save();
    if(blink) c.globalAlpha = 0.45;
    c.translate(sx, sy);
    let scx = 1, scy = 1;
    if(p.groundedKey){ scx = 1 + Math.max(0, p.squash) * 0.12; scy = 1 - Math.max(0, p.squash) * 0.14; }
    else { const st = clamp(p.vy / 18, -0.5, 0.5); scx = 1 - st * 0.07; scy = 1 + st * 0.1; }
    c.scale(scx, scy);
    let mode = 'idle';
    if(!p.groundedKey) mode = 'air';
    else if(Math.abs(p.vx) > 0.6 || (p.groundedKey && p.groundedKey.conv !== 0)) mode = 'run';
    const pose = { mode: mode, t: worldT, run: p.runPhase, vy: p.vy };
    drawAvatarBody(c, S * 0.88, p.facing, pose, avatar);
    c.restore();
    // 스피드라인(터보)
    if(run.turbo > 0 && Math.abs(p.vx) > 6){
      c.save(); c.globalCompositeOperation = 'lighter';
      for(let i = 0; i < 4; i++){
        const ly = sy - S * (0.35 + i * 0.36);
        const lx0 = sx - p.facing * (S * (0.5 + (i % 2) * 0.2));
        const lg = c.createLinearGradient(lx0, 0, lx0 - p.facing * S * (1.4 + i * 0.3), 0);
        lg.addColorStop(0, 'rgba(255,230,120,0.55)'); lg.addColorStop(1, 'rgba(255,230,120,0)');
        c.strokeStyle = lg; c.lineWidth = Math.max(1.5, S * 0.05); c.beginPath();
        c.moveTo(lx0, ly); c.lineTo(lx0 - p.facing * S * (1.4 + i * 0.3), ly); c.stroke();
      }
      c.restore();
    }
  }

  function drawPopups(c){
    if(!popups.length) return;
    const S = VIEW.S;
    const fs = Math.max(15, Math.round(VIEW.h * 0.048));
    c.save();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 ' + fs + 'px "Pretendard", -apple-system, "Apple SD Gothic Neo", sans-serif';
    for(let i = 0; i < popups.length; i++){
      const q = popups[i];
      const k = 1 - q.t / q.life; if(k <= 0) continue;
      const sx = (q.x - cam.x) * S;
      const sy = VIEW.h - (q.y - cam.y) * S - q.t * 46;
      c.globalAlpha = Math.min(1, k * 2.4);
      c.lineWidth = 4; c.strokeStyle = 'rgba(4,6,20,0.82)'; c.strokeText(q.text, sx, sy);
      c.fillStyle = q.color; c.fillText(q.text, sx, sy);
    }
    c.restore();
  }

  function render(){
    const c = ctx; if(!c) return;
    const W = VIEW.w, H = VIEW.h, S = VIEW.S, dpr = VIEW.dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    const sh = cam.shake;
    let shx = 0, shy = 0;
    if(sh > 0.002){
      shx = (Math.sin(worldT * 91.3) * 0.6 + Math.sin(worldT * 53.7) * 0.4) * 12 * sh;
      shy = (Math.cos(worldT * 77.1) * 0.6 + Math.sin(worldT * 41.9) * 0.4) * 9 * sh;
    }
    drawBackdrop(c, W, H, zoneOfCam());
    c.save();
    c.translate(shx, shy);
    c.save();
    c.translate(0, H); c.scale(S, -S); c.translate(-cam.x, -cam.y);
    const vx0 = cam.x - 3.5, vx1 = cam.x + VIEW.viewW + 3.5;
    drawKeys(c, vx0, vx1);
    drawCheckpoints(c, vx0, vx1);
    drawParticles(c);
    c.restore();
    drawPlayerScreen(c, S);
    // 레이저는 캐릭터 앞쪽에 그려 겹쳐 보이게
    c.save();
    c.translate(0, H); c.scale(S, -S); c.translate(-cam.x, -cam.y);
    drawLasers(c, vx0, vx1);
    c.restore();
    drawPopups(c);
    c.restore();
    if(fx.hitFlash > 0.01){
      c.fillStyle = 'rgba(255,60,95,' + (fx.hitFlash * 0.26).toFixed(3) + ')';
      c.fillRect(0, 0, W, H);
    }
  }

  // ===================================================================
  // 13. INPUT — Touch Events + Pointer Events 이중 바인딩 (+ click 폴백)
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
    if(e.code === 'KeyP' || e.code === 'Escape'){
      if(state.name === 'playing'){ if(paused) closePause(); else openPause(); }
    }
  });
  window.addEventListener('keyup', function(e){ input.keys[e.code] = false; });
  window.addEventListener('blur', function(){ input.keys = {}; joyReset(); jumpRelease(); });
  document.addEventListener('contextmenu', function(e){ e.preventDefault(); });

  // ===================================================================
  // 14. BUTTON WIRING
  // ===================================================================
  bindTap(menuBtn, function(){ Sound.init(); Sound.ui(); openPause(); });
  bindTap(btnResume, function(){ Sound.init(); Sound.ui(); closePause(); });
  bindTap(btnRestart, function(){ Sound.init(); Sound.ui(); startRun(); });
  bindTap(btnExit, function(){ Sound.ui(); exitGame(); });
  bindTap(btnStart, function(){ if(!booted){ showFatal('게임을 준비하지 못했어요.'); return; } Sound.init(); Sound.ui(); startRun(); });
  bindTap(btnRetry, function(){ Sound.init(); Sound.ui(); startRun(); });
  bindTap(btnToTitle, function(){ Sound.ui(); toTitle(); });
  bindTap(btnSound, function(){ Sound.init(); saved.muted = !saved.muted; Sound.setMuted(saved.muted); store.set(KEYS.muted, saved.muted ? '1' : '0'); updateSoundBtn(); });
  bindTap(orientBtn, function(){
    orientPref = ORIENT.land ? 'port' : 'land';
    store.set(KEYS.orient, orientPref);
    Sound.init(); Sound.ui();
    onResize();
    try { if(window.parent && window.parent !== window) window.parent.postMessage({ type: 'pb_orient', mode: orientPref }, '*'); } catch(e){}
  });

  // ===================================================================
  // 15. STATE TRANSITIONS
  // ===================================================================
  function resetRunState(){
    resetKeys();
    run.time = 0; run.simT = 0; run.stage = 0; run.combo = 0; run.maxCombo = 0; run.mistakes = 0; run.jumps = 0; run.launches = 0; run.turbo = 0; run.comboResetT = 0; run.cpIndex = 0; run.newBest = false; run.lastKey = null;
    parts.length = 0; popups.length = 0; fx.hitFlash = 0; fx.turboAcc = 0;
    jumpBuf = 0; groundCoyote = CFG.COYOTE;
    const cp0 = WORLD.cps[0];
    player.x = cp0.x; player.y = cp0.y; player.vx = 0; player.vy = 0; player.groundedKey = cp0.key; player.facing = 1; player.invuln = CFG.START_INVULN; player.squash = 0; player.runPhase = 0; player.rocket = false;
    for(const c of WORLD.cps) c.active = c.index === 0;
  }
  function startRun(){
    if(!booted) return;
    pauseEl.classList.add('hidden'); victoryEl.classList.add('hidden'); state.victoryOpen = false;
    resetRunState();
    state.name = 'playing'; paused = false; document.body.dataset.state = 'playing';
    titleEl.classList.add('hide'); hudEl.classList.remove('hidden'); menuBtn.classList.remove('hidden');
    comboPopEl.classList.remove('show');
    snapCam();
    updateProgDots(); updateHud();
    const st = WORLD.stages[0];
    showBanner('1구역', ZONES[0].name, '스테이지 1 · ' + st.name, 'zone z0');
    lastNow = 0;
    Sound.zoneUp();
  }
  function toTitle(){
    pauseEl.classList.add('hidden'); victoryEl.classList.add('hidden');
    state.name = 'title'; state.victoryOpen = false; paused = false; document.body.dataset.state = 'title';
    titleEl.classList.remove('hide'); hudEl.classList.add('hidden'); menuBtn.classList.add('hidden');
    bannerEl.classList.remove('show'); comboPopEl.classList.remove('show');
    resetRunState(); player.invuln = 0;
    updateBestBadge(); snapCam();
    lastNow = 0;
  }
  function openPause(){
    if(state.name !== 'playing' || paused) return;
    paused = true; document.body.dataset.state = 'paused';
    const st = WORLD.stages[run.stage] || WORLD.stages[0];
    pauseInfoEl.textContent = ZONES[st.zone].tag + ' · 스테이지 ' + (run.stage + 1) + '/24';
    pauseTimeEl.textContent = fmtTime(run.time);
    pauseComboEl.textContent = 'x' + run.maxCombo;
    pauseMistakesEl.textContent = String(run.mistakes);
    pauseBestEl.textContent = saved.best > 0 ? fmtTime(saved.best) : '—';
    pauseEl.classList.remove('hidden');
    lastNow = 0;
  }
  function closePause(){
    if(state.name !== 'playing' || !paused) return;
    paused = false; pauseEl.classList.add('hidden'); document.body.dataset.state = 'playing';
    lastNow = 0;
  }
  function exitGame(){
    try { if(window.parent) window.parent.postMessage({ type: 'pb_exit' }, '*'); } catch(e){}
    pauseEl.classList.add('hidden'); victoryEl.classList.add('hidden'); paused = false; state.victoryOpen = false;
    toTitle();
  }

  // ===================================================================
  // 16. LOOP / RESIZE / DEBUG API / BOOT
  // ===================================================================
  function tick(dt){
    animT += dt; worldT += dt;
    if(state.name === 'playing' && !paused){
      simulate(dt);
    } else if(state.name === 'title'){
      const k0 = WORLD.cps[0].key;
      player.y = keyTopNow(k0); player.vx = 0;
    }
    if(!(state.name === 'playing' && paused)) updateFx(dt);
    updateCam(dt);
    updateHud();
  }
  function frame(now){
    requestAnimationFrame(frame);
    if(!lastNow) lastNow = now;
    let dt = (now - lastNow) / 1000; lastNow = now;
    if(dt > 0.05) dt = 0.05; if(dt < 0) dt = 0;
    if(!frozen) tick(dt);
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
    try { snapCam(); } catch(e){}
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', function(){ setTimeout(onResize, 80); setTimeout(onResize, 320); });
  document.addEventListener('visibilitychange', function(){ if(document.hidden && state.name === 'playing' && !paused && booted) openPause(); });

  function keyInfo(k){
    return { id: k.id, stage: k.stage, zone: k.zone, kind: k.kind, label: k.label, x: k.x, y: k.y, w: k.w, h: k.h, left: k.left, right: k.right, top: keyTopNow(k), press: k.press, travel: k.travel, sink: k.sink, state: k.state, cpIndex: k.cpIndex, isCp: !!k.isCp, conv: k.conv, phase: k.kind === 'danger' ? dangerPhase(k).phase : null };
  }
  window.__keyboard = {
    info: function(){
      const gk = player.groundedKey;
      const st = WORLD.stages[run.stage] || WORLD.stages[0];
      const bonus = Math.round(Math.min(CFG.COMBO_MAX, run.combo * CFG.COMBO_PER) * 100);
      return {
        state: state.name, paused: paused, victoryOpen: state.victoryOpen, frozen: frozen,
        time: run.time, simT: run.simT, best: saved.best, stage: run.stage, stageNum: run.stage + 1, stageName: st.name, zone: st.zone,
        combo: run.combo, maxCombo: run.maxCombo, bonusPct: bonus, mistakes: run.mistakes, jumps: run.jumps, launches: run.launches, turbo: run.turbo,
        cpIndex: run.cpIndex, cpX: WORLD.cps[run.cpIndex].x, cpY: WORLD.cps[run.cpIndex].y,
        x: player.x, y: player.y, vx: player.vx, vy: player.vy, facing: player.facing, grounded: !!gk,
        groundedKey: gk ? { id: gk.id, label: gk.label, kind: gk.kind } : null, invuln: player.invuln,
        muted: Sound.isMuted(), sfxCalls: Sound.calls(), audioReady: Sound.audioReady(),
        avatar: Object.assign({}, avatar),
        orient: { land: ORIENT.land, rot: ORIENT.rot, w: ORIENT.w, h: ORIENT.h, vw: ORIENT.vw, vh: ORIENT.vh },
        view: { S: VIEW.S, dpr: VIEW.dpr, w: VIEW.w, h: VIEW.h, viewW: VIEW.viewW, viewH: VIEW.viewH },
        camX: cam.x, camY: cam.y, worldT: worldT, animT: animT, newBest: run.newBest,
        comboPop: comboPopEl.classList.contains('show') ? comboPopEl.textContent : '',
        popups: popups.map(function(q){ return q.text; }),
        banner: bannerEl.classList.contains('show') ? { tag: bannerTagEl.textContent, name: bannerNameEl.textContent, sub: bannerSubEl.textContent } : null,
        hud: { timer: timerNumEl.textContent, best: bestNumEl.textContent, stageTag: stageTagEl.textContent, stageNum: stageNumEl.textContent, stageName: stageNameEl.textContent, combo: comboNumEl.textContent, bonus: comboBonusEl.textContent, mistakes: mistakesNumEl.textContent },
        joy: input.jx, testX: input.hasTest ? input.testX : null,
        booted: booted, renderer: 'canvas2d', webgl: false, three: null
      };
    },
    world: function(){
      return {
        zones: ZONES.map(function(z){ return { tag: z.tag, name: z.name }; }),
        stages: WORLD.stages.map(function(s){ return { index: s.index, zone: s.zone, name: s.name, x0: s.x0, x1: s.x1, firstKey: s.keys[0].id, lastKey: s.keys[s.keys.length - 1].id, keyCount: s.keys.length }; }),
        keys: WORLD.keys.map(keyInfo),
        lasers: WORLD.lasers.map(function(l){ return { id: l.id, stage: l.stage, cx: l.cx, amp: l.amp, period: l.period, phase: l.phase, yBase: l.yBase, height: l.height, on: l.on, off: l.off, onPhase: l.onPhase, x: laserX(l, laserTime()), active: laserState(l, laserTime()).on }; }),
        cps: WORLD.cps.map(function(c){ return { index: c.index, key: c.key.id, x: c.x, y: c.y, active: !!c.active }; }),
        trackStart: WORLD.trackStart, trackEnd: WORLD.trackEnd
      };
    },
    key: function(id){ const k = WORLD.keys[id]; return k ? keyInfo(k) : null; },
    findKey: function(stage, label, nth){ let n = 0; for(let i = 0; i < WORLD.keys.length; i++){ const k = WORLD.keys[i]; if(k.stage === stage && (label === undefined || label === null || k.label === label)){ if(n === (nth || 0)) return k.id; n++; } } return -1; },
    advance: function(sec, fps, noRender){ const h = 1 / (fps || 60); const n = Math.max(1, Math.round(sec / h)); for(let i = 0; i < n; i++) tick(h); if(!noRender) render(); },
    render: render,
    teleport: function(x, y, vx, vy){ player.x = x; player.y = (y === undefined ? 0 : y); player.vx = vx || 0; player.vy = vy || 0; player.groundedKey = null; groundCoyote = 0; jumpBuf = 0; player.rocket = false; },
    placeKey: function(id, dx, invuln){ const k = WORLD.keys[id]; if(!k) return; player.x = k.x + (dx || 0); player.y = keyTopNow(k); player.vx = 0; player.vy = 0; player.groundedKey = k; player.invuln = invuln || 0; groundCoyote = CFG.COYOTE; jumpBuf = 0; player.rocket = false; snapCam(); },
    teleportCp: function(i){
      i = clamp(i | 0, 0, WORLD.cps.length - 1);
      run.cpIndex = i;
      for(const c of WORLD.cps) c.active = c.index <= i;
      const k = WORLD.cps[i].key;
      k.press = 0; k.travel = 0; k.hold = 0;
      player.x = k.x; player.y = keyTopNow(k); player.vx = 0; player.vy = 0; player.groundedKey = k; player.invuln = 0.5; player.facing = 1; player.rocket = false;
      groundCoyote = CFG.COYOTE; jumpBuf = 0; run.combo = 0; run.lastKey = null; run.turbo = 0;
      snapCam(); updateProgDots();
    },
    forceInput: function(x){ input.hasTest = true; input.testX = x; },
    clearInput: function(){ input.hasTest = false; input.testX = 0; },
    jump: function(){ if(state.name === 'playing' && !paused) jumpBuf = CFG.JUMP_BUF; },
    start: startRun, toTitle: toTitle, openPause: openPause, closePause: closePause, exit: exitGame,
    setFrozen: function(f){ frozen = !!f; lastNow = 0; },
    setNoHazard: function(v){ noHazard = !!v; },
    clearInvuln: function(){ player.invuln = 0; }, setInvuln: function(s){ player.invuln = s; },
    setKeyPhase: function(id, phase){
      const k = WORLD.keys[id]; if(!k || k.kind !== 'danger') return;
      const d = k.dur; let t = 0;
      if(phase === 'blink') t = d.safe + 0.02;
      else if(phase === 'zap') t = d.safe + d.blink + 0.02;
      else if(phase === 'cool') t = d.safe + d.blink + d.zap + 0.02;
      k.t = t; k.zapFx = phase !== 'zap';
    },
    setKeyT: function(id, t){ const k = WORLD.keys[id]; if(k) k.t = t; },
    resetCrumble: function(id){ const k = WORLD.keys[id]; if(k && k.kind === 'crumble'){ k.state = 'idle'; k.t = 0; } },
    setAvatar: function(a){ avatar = avNormalize(a); },
    setMuted: function(m){ saved.muted = !!m; Sound.setMuted(saved.muted); store.set(KEYS.muted, m ? '1' : '0'); updateSoundBtn(); },
    laserX: function(i){ const l = WORLD.lasers[i]; return l ? laserX(l, laserTime()) : null; },
    laserState: function(i){ const l = WORLD.lasers[i]; return l ? laserState(l, laserTime()) : null; },
    zoneOfCam: function(){ return zoneOfCam(); },
    setSimT: function(t){ run.simT = t; },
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
