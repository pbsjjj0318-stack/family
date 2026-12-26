'use strict';
/* =====================================================================
   코디 런웨이 타워 (CODI RUNWAY TOWER) — 20층 부티크 등반 + 런웨이 피날레
   100% HTML5 Canvas 2D — WebGL 없음 · Three.js 없음 · 외부 요청 없음
   ===================================================================== */
(function(){
  // ===================================================================
  // 1. CONFIG
  // ===================================================================
  const CFG = {
    ARENA_HALF: 9.0,
    FLOORS: 20, FLOOR_H: 3.2,
    HW: 0.28, H: 1.55,
    MOVE: 6.9, ACC_G: 60, ACC_A: 46, FRICTION: 15, AIR_DRAG: 5.5,
    GRAV: 34, JUMP_V: 12.6, MAX_FALL: 24,
    COYOTE: 0.10, JUMP_BUF: 0.15,
    BOUNCE_V: 17.6,
    RUNWAY_Y: 20 * 3.2,       // 64.0 — 그랜드 런웨이 캣워크 높이
    FALL_DROP: 4.4,
    GRADE_S: 16, GRADE_A: 9,
    PICK_BASE: 5, PICK_MATCH: 10
  };
  const KEYS = {
    best: 'pb_fashion_best', muted: 'pb_fashion_muted', orient: 'pb_orient', avatar: 'pb_avatar'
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
  function mod(a, n){ return ((a % n) + n) % n; }
  function smooth(t){ t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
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
  function mixHex(a, b, t){ return css(mixRgb(hexRgb(a), hexRgb(b), clamp(t, 0, 1))); }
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
  function isHex(v){ return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v); }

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
  const floorNumEl = $('floorNum'), bestNumEl = $('bestNum');
  const themeEmojiEl = $('themeEmoji'), themeNameEl = $('themeName');
  const scoreNumEl = $('scoreNum'), scoreChipEl = $('scoreChip');
  const progFillEl = $('progFill'), progMarkerEl = $('progMarker'), progDotsEl = $('progDots');
  const scorePopEl = $('scorePop');
  const bestBadgeEl = $('bestBadge');
  const btnSound = $('btnSound');
  const btnStart = $('btnStart');
  const btnResume = $('btnResume'), btnRestart = $('btnRestart'), btnExit = $('btnExit');
  const orientBtn = $('orientBtn');
  const pauseInfoEl = $('pauseInfo'), pauseFloorEl = $('pauseFloor'), pauseScoreEl = $('pauseScore'), pauseMatchEl = $('pauseMatch'), pauseBestEl = $('pauseBest');
  const gradeRingEl = $('gradeRing'), gradeLetterEl = $('gradeLetter'), gradeSubEl = $('gradeSub'), vThemeEl = $('vTheme'), vNewEl = $('vNew');
  const vScoreEl = $('vScore'), vMatchEl = $('vMatch'), vItemsEl = $('vItems'), vBestEl = $('vBest'), vOutfitEl = $('vOutfit');
  const btnSaveAvatar = $('btnSaveAvatar'), btnRetry = $('btnRetry'), btnTitle = $('btnTitle');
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
  const VIEW = { w: 0, h: 0, dpr: 1, S: 40, viewH: 9, viewW: 19.5 };
  function computeView(){
    const w = ORIENT.w, h = ORIENT.h;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const S = Math.min(h / 9.0, w / 11.8);
    VIEW.w = w; VIEW.h = h; VIEW.dpr = dpr; VIEW.S = S; VIEW.viewH = h / S; VIEW.viewW = w / S;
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
      if(typeof tapGuardUntil === 'number' && now < tapGuardUntil) return;   // 방향 토글 직후 뒤따르는 합성 click 무시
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
      jump(){ tone({ freq: 420, to: 760, dur: 0.12, type: 'triangle', vol: 0.16 }); tone({ freq: 840, to: 1520, dur: 0.08, type: 'sine', vol: 0.05, delay: 0.01 }); },
      land(){ tone({ freq: 180, to: 90, dur: 0.07, type: 'sine', vol: 0.16 }); },
      pickup(){ [783.99, 987.77, 1174.66].forEach(function(f, i){ tone({ freq: f, dur: 0.16, type: 'sine', vol: 0.15, delay: i * 0.055 }); }); noise({ dur: 0.12, vol: 0.035, type: 'highpass', f0: 5200, f1: 7000, delay: 0.05 }); },
      match(){
        [880, 1108.73, 1318.51, 1760, 2217.46].forEach(function(f, i){ tone({ freq: f, dur: 0.26, type: 'triangle', vol: 0.16, delay: i * 0.055 }); tone({ freq: f * 2, dur: 0.16, type: 'sine', vol: 0.05, delay: i * 0.055 }); });
        noise({ dur: 0.3, vol: 0.055, type: 'highpass', f0: 5600, f1: 8200, delay: 0.08 });
      },
      bounce(){ tone({ freq: 170, to: 880, dur: 0.14, type: 'sine', vol: 0.24 }); tone({ freq: 880, to: 330, dur: 0.2, type: 'triangle', vol: 0.14, delay: 0.1 }); },
      crack(){ noise({ dur: 0.16, vol: 0.1, type: 'highpass', f0: 4200, f1: 1500 }); tone({ freq: 1900, to: 820, dur: 0.12, type: 'sine', vol: 0.06 }); },
      fall(){ tone({ freq: 540, to: 150, dur: 0.28, type: 'sine', vol: 0.13 }); },
      shutter(){ noise({ dur: 0.045, vol: 0.12, type: 'highpass', f0: 5600, f1: 2100 }); tone({ freq: 1500, to: 700, dur: 0.035, type: 'square', vol: 0.05 }); },
      ui(){ tone({ freq: 720, to: 980, dur: 0.07, type: 'sine', vol: 0.1 }); },
      fanfare(){
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
        notes.forEach(function(f, i){ tone({ freq: f, dur: 0.34, type: 'triangle', vol: 0.17, delay: i * 0.09 }); tone({ freq: f * 2, dur: 0.2, type: 'sine', vol: 0.05, delay: i * 0.09 }); });
        noise({ dur: 0.5, vol: 0.045, type: 'highpass', f0: 5200, f1: 8000, delay: 0.42 });
      },
      gradeReveal(){
        [523.25, 659.25, 783.99, 1046.5, 1318.51, 1568, 2093].forEach(function(f, i){ tone({ freq: f, dur: 0.55, type: 'triangle', vol: 0.14, delay: i * 0.05 }); });
        noise({ dur: 0.8, vol: 0.07, type: 'highpass', f0: 5000, f1: 9000, delay: 0.1 });
        tone({ freq: 130.8, dur: 0.7, type: 'sine', vol: 0.16, delay: 0.05 });
      },
      victory(){
        const seq = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51, 1568];
        seq.forEach(function(f, i){ tone({ freq: f, dur: 0.32, type: 'triangle', vol: 0.15, delay: i * 0.11 }); });
        [1046.5, 1318.51, 1568, 2093].forEach(function(f, i){ tone({ freq: f, dur: 0.9, type: 'sine', vol: 0.08, delay: 0.92 + i * 0.04 }); });
      }
    };
  })();

  // ===================================================================
  // 6. AVATAR — pb_avatar 읽기 · 저장 · 옷 입히기 (허브 아바타 호환)
  // ===================================================================
  const AV_DEF = {
    skin: '#f0c6a2', hair: 'short', hairColor: '#4a2f20', face: 'smile', acc: 'none', acc2: 'none',
    top: 'check', topColor: '#2f6f9e', bottom: 'jeans', bottomColor: '#33476b', shoes: 'sneakers', shoeColor: '#f1f3f6', accColor: ''
  };
  const AV_COLOR_KEYS = ['skin', 'hairColor', 'topColor', 'bottomColor', 'shoeColor'];
  const AV_STYLE_KEYS = ['hair', 'face', 'acc', 'acc2', 'top', 'bottom', 'shoes'];
  const AV_HAIRS = { short:1, spiky:1, ponytail:1, twintail:1, wavy:1, bob:1, parted:1, beanie:1 };
  const AV_FACES = { smile:1, sparkle:1, wink:1, confident:1, cool:1, heart:1 };
  const AV_ACCS = { none:1, scarf:1, ribbon:1, cat:1, heart_glasses:1, sunglasses:1, crown:1, wings:1, dragon_wings:1, headphones:1, wizard:1, cap:1, backpack:1 };
  const AV_TOPS = { hoodie:1, check:1, rider:1, sailor:1, armor:1, cardigan:1, tunic:1 };
  const AV_BOTTOMS = { jeans:1, skirt:1, cargo:1, shorts:1, slacks:1, training:1 };
  const AV_SHOES = { sneakers:1, ribbon_shoes:1, combat_boots:1, hightop:1 };
  function avNormalize(raw){
    const out = {}; for(const k in AV_DEF) out[k] = AV_DEF[k];
    if(!raw || typeof raw !== 'object') return out;
    for(let i = 0; i < AV_COLOR_KEYS.length; i++){ const k = AV_COLOR_KEYS[i]; if(isHex(raw[k])) out[k] = raw[k].toLowerCase(); }
    if(typeof raw.hair === 'string' && AV_HAIRS[raw.hair]) out.hair = raw.hair;
    if(typeof raw.face === 'string' && AV_FACES[raw.face]) out.face = raw.face;
    if(typeof raw.acc === 'string' && AV_ACCS[raw.acc]) out.acc = raw.acc;
    if(typeof raw.acc2 === 'string' && AV_ACCS[raw.acc2]) out.acc2 = raw.acc2;
    if(out.acc2 === out.acc) out.acc2 = 'none';
    if(typeof raw.top === 'string' && AV_TOPS[raw.top]) out.top = raw.top;
    if(typeof raw.bottom === 'string' && AV_BOTTOMS[raw.bottom]) out.bottom = raw.bottom;
    if(typeof raw.shoes === 'string' && AV_SHOES[raw.shoes]) out.shoes = raw.shoes;
    if(isHex(raw.accColor)) out.accColor = raw.accColor.toLowerCase();
    return out;
  }
  function loadAvatarFromStore(){
    try { const s = store.get(KEYS.avatar); if(s) return avNormalize(JSON.parse(s)); } catch(e){}
    return avNormalize(null);
  }
  let baseAvatar = loadAvatarFromStore();
  let avatar = avNormalize(baseAvatar);

  function applyItemToAvatar(av, item){
    const a = Object.assign({}, av);
    if(item && item.apply){
      for(const k in item.apply) a[k] = item.apply[k];
      // 스페셜(날개·리본·왕관·헤드셋)은 일반 악세사리가 이미 있으면 acc2 슬롯에 함께 착용한다
      if(item.cat === 'special' && item.apply.acc){
        const hasOther = av.acc && av.acc !== 'none' && av.acc !== item.apply.acc;
        if(hasOther){ a.acc = av.acc; a.acc2 = item.apply.acc; }
      }
    }
    return avNormalize(a);
  }

  // ===================================================================
  // 7. THEMES & OUTFIT ITEMS — 오늘의 코디 테마 5종 × 6부위
  // ===================================================================
  const CATS = ['hair', 'acc', 'top', 'bottom', 'shoes', 'special'];
  const CAT_LABEL = { hair: '헤어', acc: '악세사리', top: '상의', bottom: '하의', shoes: '신발', special: '스페셜' };
  const CAT_ICON = { hair: '✦', acc: '♛', top: '◈', bottom: '▤', shoes: '⬟', special: '❖' };

  const THEMES = [
    { id: 'cute', name: '큐트 파스텔', emoji: '🎀', pill: 't-cute', accent: '#ff9ecb', accent2: '#c9a7ff', items: {
      hair:    { name: '캔디 트윈테일', apply: { hair: 'twintail', hairColor: '#f29ac2' } },
      acc:     { name: '냥냥 캣 이어', apply: { acc: 'cat', accColor: '#ff9ecb' } },
      top:     { name: '피치 리본 후드', apply: { top: 'hoodie', topColor: '#f7b6d2' } },
      bottom:  { name: '밀크 플리츠 스커트', apply: { bottom: 'skirt', bottomColor: '#ffe1ef' } },
      shoes:   { name: '리본 발레 슈즈', apply: { shoes: 'ribbon_shoes', shoeColor: '#fff1f7' } },
      special: { name: '버블 리본', apply: { acc: 'ribbon', accColor: '#ff9ecb' } }
    } },
    { id: 'royal', name: '로열 프린세스', emoji: '👑', pill: 't-royal', accent: '#ffd98a', accent2: '#b58cff', items: {
      hair:    { name: '골드 웨이브', apply: { hair: 'wavy', hairColor: '#e4c26c' } },
      acc:     { name: '로열 하트 렌즈', apply: { acc: 'heart_glasses', accColor: '#ff8fb8' } },
      top:     { name: '아이보리 로열 튜닉', apply: { top: 'tunic', topColor: '#e7e1d3' } },
      bottom:  { name: '라벤더 볼룸 스커트', apply: { bottom: 'skirt', bottomColor: '#cdb9ff' } },
      shoes:   { name: '크리스탈 리본 슈즈', apply: { shoes: 'ribbon_shoes', shoeColor: '#fff6e0' } },
      special: { name: '로열 골드 크라운', apply: { acc: 'crown', accColor: '#ffd98a' } }
    } },
    { id: 'street', name: '힙합 스트릿', emoji: '😎', pill: 't-street', accent: '#9db8ff', accent2: '#ff8f6b', items: {
      hair:    { name: '스파이키 블랙', apply: { hair: 'spiky', hairColor: '#261b16' } },
      acc:     { name: '스트릿 셰이드', apply: { acc: 'sunglasses', accColor: '#2c2f3c' } },
      top:     { name: '차콜 라이더 재킷', apply: { top: 'rider', topColor: '#3a3f52' } },
      bottom:  { name: '올리브 카고 팬츠', apply: { bottom: 'cargo', bottomColor: '#586a40' } },
      shoes:   { name: '하이탑 스니커즈', apply: { shoes: 'hightop', shoeColor: '#f1f3f6' } },
      special: { name: '스트릿 드래곤 윙', apply: { acc: 'dragon_wings', accColor: '#8f7bff' } }
    } },
    { id: 'neon', name: '네온 아이돌', emoji: '✨', pill: 't-neon', accent: '#7ff0dc', accent2: '#ff8fe0', items: {
      hair:    { name: '민트 보브 컷', apply: { hair: 'bob', hairColor: '#6fe0c4' } },
      acc:     { name: '네온 헤드셋', apply: { acc: 'headphones', accColor: '#7ff0dc' } },
      top:     { name: '스타라이트 재킷', apply: { top: 'rider', topColor: '#7a3f93' } },
      bottom:  { name: '네온 트레이닝 팬츠', apply: { bottom: 'training', bottomColor: '#1b1c22' } },
      shoes:   { name: '라임 하이탑', apply: { shoes: 'hightop', shoeColor: '#9be86a' } },
      special: { name: '스타라이트 윙', apply: { acc: 'wings', accColor: '#9ef0ff' } }
    } },
    { id: 'sky', name: '스카이 엔젤', emoji: '🦋', pill: 't-sky', accent: '#bfe4ff', accent2: '#ffffff', items: {
      hair:    { name: '실버 포니테일', apply: { hair: 'ponytail', hairColor: '#d7dbe6' } },
      acc:     { name: '구름 숄 스카프', apply: { acc: 'scarf', accColor: '#bfe4ff' } },
      top:     { name: '스카이 엔젤 튜닉', apply: { top: 'tunic', topColor: '#bcd9ff' } },
      bottom:  { name: '클라우드 스커트', apply: { bottom: 'skirt', bottomColor: '#eef4ff' } },
      shoes:   { name: '페더 스니커즈', apply: { shoes: 'sneakers', shoeColor: '#ffffff' } },
      special: { name: '엔젤 페더 윙', apply: { acc: 'wings', accColor: '#ffffff' } }
    } }
  ];
  function themeById(id){ for(let i = 0; i < THEMES.length; i++) if(THEMES[i].id === id) return THEMES[i]; return null; }

  // ===================================================================
  // 8. WORLD — 20층 부티크 타워 · 부티크 스탠드 · 기믹 발판 · 그랜드 런웨이
  // ===================================================================
  const WORLD = { plats: [], pedestals: [], pickups: [], catwalk: null };
  function buildWorld(theme, seed){
    const rnd = rng((seed >>> 0) || 1);
    const P = WORLD.plats;
    P.length = 0; WORLD.pedestals.length = 0; WORLD.pickups.length = 0; WORLD.catwalk = null;
    function add(o){
      o.id = P.length; o.cx = o.x; o.prevCx = o.x; o.dx = 0; o.squash = 0;
      if(o.side === undefined) o.side = o.x < 0 ? -1 : (o.x > 0 ? 1 : 0);
      P.push(o);
      if(o.kind === 'pedestal' && o.item) WORLD.pedestals.push(o);
      return o;
    }
    // 1층 백스테이지 (y=0)
    add({ kind: 'ground', x: 0, y: 0, w: 18.4, h: 0.62, floor: 0 });

    const others = THEMES.filter(function(t){ return t.id !== theme.id; });
    for(let f = 0; f < CFG.FLOORS; f++){
      const yF = f * CFG.FLOOR_H;
      const cat = CATS[f % CATS.length];
      const matchLeft = rnd() < 0.5;
      const offTheme = others[Math.floor(rnd() * others.length) % others.length];
      const defMatch = theme.items[cat], defOff = offTheme.items[cat];
      const sides = [
        matchLeft ? { t: theme, d: defMatch, match: true } : { t: offTheme, d: defOff, match: false },
        matchLeft ? { t: offTheme, d: defOff, match: false } : { t: theme, d: defMatch, match: true }
      ];
      for(let s = 0; s < 2; s++){
        const side = s === 0 ? -1 : 1;
        const d = sides[s];
        const py = f === 0 ? 0.30 : yF;
        const item = {
          floor: f, side: side, cat: cat, themeId: d.t.id, themeName: d.t.name, name: d.d.name, apply: d.d.apply,
          match: d.match, used: false, phase: rnd() * 6.2832, plat: -1, bubbleX: side * 5.7, bubbleY: py + 1.18
        };
        const plat = add({ kind: 'pedestal', x: side * 5.7, y: py, w: 3.5, h: 0.46, floor: f, side: side, item: item });
        item.plat = plat.id;
        WORLD.pickups.push(item);
      }
      if(f >= 1) add({ kind: 'bridge', x: 0, y: yF, w: 3.3, h: 0.42, floor: f });
    }

    // 층 사이 기믹: 0=스텝 · 1=무빙 런웨이 스트립 · 2=사라지는 미러 타일 · 3=벨벳 바운스 쿠션
    for(let t = 1; t < CFG.FLOORS; t++){
      const ym = (t - 0.5) * CFG.FLOOR_H;
      const type = (t - 1) % 4;
      if(type === 0){
        add({ kind: 'step', x: -3.3, y: ym, w: 2.7, h: 0.36, floor: t });
        add({ kind: 'step', x: 3.3, y: ym, w: 2.7, h: 0.36, floor: t });
      } else if(type === 1){
        add({ kind: 'moving', x: 0, y: ym, w: 3.0, h: 0.38, floor: t, amp: 2.55, period: 4.4, phase: (t * 1.3) % 6.2832 });
      } else if(type === 2){
        add({ kind: 'mirror', x: -3.4, y: ym, w: 2.7, h: 0.34, floor: t, period: 3.2, vis: 1.85, phase: 0 });
        add({ kind: 'mirror', x: 3.4, y: ym, w: 2.7, h: 0.34, floor: t, period: 3.2, vis: 1.85, phase: 1.6 });
      } else {
        add({ kind: 'cushion', x: 0, y: ym, w: 2.9, h: 0.52, floor: t });
      }
    }

    // 그랜드 런웨이 입구 골든 라이저 + 캣워크
    const yR = (CFG.FLOORS - 0.5) * CFG.FLOOR_H;   // 62.4
    add({ kind: 'riser', x: -3.3, y: yR, w: 2.7, h: 0.36, floor: CFG.FLOORS });
    add({ kind: 'riser', x: 3.3, y: yR, w: 2.7, h: 0.36, floor: CFG.FLOORS });
    WORLD.catwalk = add({ kind: 'catwalk', x: 0, y: CFG.RUNWAY_Y, w: 14.6, h: 0.62, floor: CFG.FLOORS });
    return WORLD;
  }
  function platSolid(p, t){
    if(!p) return false;
    if(p.kind !== 'mirror') return true;
    return mod(t + p.phase, p.period) < p.vis;
  }
  function mirrorWarn(p, t){
    if(p.kind !== 'mirror') return 0;
    const left = p.vis - mod(t + p.phase, p.period);
    return left < 0.38 ? clamp(1 - left / 0.38, 0, 1) : 0;
  }
  function updatePlats(){
    for(let i = 0; i < WORLD.plats.length; i++){
      const p = WORLD.plats[i];
      p.prevCx = p.cx;
      if(p.kind === 'moving') p.cx = p.x + p.amp * Math.sin(worldT * (6.2832 / p.period) + p.phase);
      p.dx = p.cx - p.prevCx;
      if(p.squash > 0) p.squash = Math.max(0, p.squash - 0.06);
    }
  }

  // ===================================================================
  // 9. STATE
  // ===================================================================
  const state = { name: 'title' };
  let paused = false, frozen = false;
  let worldT = 0, ambientT = 0, titleFlashT = 0;
  const saved = { best: { score: 0, matches: 0, grade: '', theme: '', picked: 0 }, muted: false };
  const run = { theme: THEMES[0], seed: 1, score: 0, matches: 0, picked: 0, floor: 1, newBest: false, bestBefore: 0, grade: 'B', gradeSub: '', items: {}, time: 0, falls: 0, jumps: 0, savedAvatar: false };
  const player = { x: 0, y: 0, vx: 0, vy: 0, grounded: true, groundRef: null, facing: 1, squash: 0, invuln: 0, walkPhase: 0 };
  const cam = { x: 0, y: -2.1 };
  const lastSafe = { x: 0, y: 0, plat: null };
  const fx = { equipFlash: 0 };
  let coyote = 0, jumpBuf = 0;
  const input = { jx: 0, keys: {}, hasTest: false, testX: 0 };
  const particles = [];
  const popups = window.__fashPopups = [];
  const flashes = window.__fashFlashes = [];
  const runway = { active: false, t: 0, phase: 'walk', startX: 0, targetX: 0, walkDur: 1, flashT: 0, confT: 0 };

  function loadSaved(){
    try{
      const raw = store.get(KEYS.best);
      if(raw){ const b = JSON.parse(raw); if(b && typeof b.score === 'number'){ saved.best = b; } }
    }catch(e){}
    saved.muted = store.get(KEYS.muted) === '1';
    Sound.setMuted(saved.muted);
  }
  function saveBest(){ try{ store.set(KEYS.best, JSON.stringify(saved.best)); }catch(e){} }
  function refreshTitleBadge(){
    if(saved.best && saved.best.score > 0){
      bestBadgeEl.hidden = false;
      bestBadgeEl.innerHTML = '<span aria-hidden="true">🏅</span>최고 기록 <b>' + saved.best.score + '점' + (saved.best.grade ? ' · ' + saved.best.grade + '등급' : '') + '</b>';
    } else {
      bestBadgeEl.hidden = true; bestBadgeEl.textContent = '';
    }
  }
  function updateSoundBtn(){ btnSound.classList.toggle('muted', saved.muted); }
  function floorAt(y){ return clamp(Math.floor(Math.max(0, y + 0.7) / CFG.FLOOR_H) + 1, 1, CFG.FLOORS); }

  // ===================================================================
  // 10. PARTICLES / POPUPS / FLASHES
  // ===================================================================
  function spawnP(o){ if(particles.length > 360) particles.splice(0, particles.length - 359); o.max = o.life; particles.push(o); }
  function updateParticles(dt){
    for(let i = particles.length - 1; i >= 0; i--){
      const p = particles[i]; p.life -= dt;
      if(p.life <= 0){ particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if(p.g) p.vy -= p.g * dt;
      if(p.drag){ p.vx *= (1 - p.drag * dt); p.vy *= (1 - p.drag * dt); }
      if(p.rot !== undefined) p.rot += (p.vr || 0) * dt;
    }
  }
  function updateFlashes(dt){
    for(let i = flashes.length - 1; i >= 0; i--){ flashes[i].life -= dt; if(flashes[i].life <= 0) flashes.splice(i, 1); }
  }
  function addPopup(text, x, y, color){ if(popups.length > 14) popups.shift(); popups.push({ text: text, x: x, y: y, color: color || '#fff', t: 0, life: 1.2 }); }
  function updatePopups(dt){
    for(let i = popups.length - 1; i >= 0; i--){ const p = popups[i]; p.t += dt; p.y += dt * 0.95; if(p.t >= p.life) popups.splice(i, 1); }
  }
  function spawnAmbientSparkle(){
    const x = cam.x + (Math.random() - 0.5) * VIEW.viewW * 0.96;
    const y = cam.y + Math.random() * VIEW.viewH;
    const r = Math.random();
    spawnP({ type: 'spark', x: x, y: y, vx: (Math.random() - 0.5) * 0.3, vy: 0.2 + Math.random() * 0.5, life: 1.8 + Math.random() * 1.6, size: 0.045 + Math.random() * 0.05, color: r < 0.45 ? '#ffe6f4' : (r < 0.75 ? '#ffd98a' : '#d9c6ff'), drag: 0.15 });
  }
  function itemColor(item){
    const a = item.apply || {};
    return a.accColor || a.hairColor || a.topColor || a.bottomColor || a.shoeColor || run.theme.accent || '#ff9ecb';
  }
  function spawnEquipFx(x, y, item){
    const col = itemColor(item);
    const cols = item.match ? ['#ffe6a8', '#ffd98a', '#ffffff', col] : ['#ffffff', '#e2d6ff', col];
    spawnP({ type: 'ring', x: x, y: y, vx: 0, vy: 0.4, life: 0.5, size: 0.34, grow: 3.4, color: item.match ? '#ffe2a0' : '#e2d6ff' });
    for(let i = 0; i < 18; i++){
      const a = Math.random() * 6.2832, sp = 1.2 + Math.random() * 4.4;
      spawnP({ type: 'star', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 1.4, life: 0.55 + Math.random() * 0.5, size: 0.07 + Math.random() * 0.06, color: cols[i % cols.length], g: 4.5, drag: 1.5, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 8 });
    }
    for(let i = 0; i < 10; i++){
      const a = Math.random() * 6.2832, sp = 0.8 + Math.random() * 2.8;
      spawnP({ type: 'confetti', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 1.0, life: 0.9 + Math.random() * 0.6, size: 0.07 + Math.random() * 0.05, color: cols[i % cols.length], rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 10, g: 3.2, drag: 1.2 });
    }
    for(let i = 0; i < 8; i++){
      const a = Math.random() * 6.2832, sp = 0.6 + Math.random() * 2.2;
      spawnP({ type: 'spark', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 0.6, life: 0.5 + Math.random() * 0.4, size: 0.08 + Math.random() * 0.06, color: '#ffffff', drag: 1.6 });
    }
  }
  function spawnBounceFx(x, y){
    for(let i = 0; i < 10; i++){
      const a = Math.random() * 6.2832, sp = 1.4 + Math.random() * 3.6;
      spawnP({ type: 'spark', x: x + (Math.random() - 0.5) * 1.6, y: y + 0.1, vx: Math.cos(a) * sp, vy: Math.abs(Math.sin(a)) * sp + 1.2, life: 0.35 + Math.random() * 0.3, size: 0.06 + Math.random() * 0.05, color: i % 2 ? '#ffc2dd' : '#fff2f8', g: 5, drag: 1.5 });
    }
    spawnP({ type: 'ring', x: x, y: y + 0.1, vx: 0, vy: 0, life: 0.35, size: 0.4, grow: 2.8, color: '#ffb6d6' });
  }
  function spawnCrackFx(x, y, w){
    for(let i = 0; i < 8; i++){
      spawnP({ type: 'spark', x: x + (Math.random() - 0.5) * w, y: y, vx: (Math.random() - 0.5) * 3, vy: 1 + Math.random() * 2.6, life: 0.4 + Math.random() * 0.3, size: 0.05 + Math.random() * 0.05, color: i % 2 ? '#dff2ff' : '#ffffff', g: 7, drag: 1 });
    }
  }
  function spawnConfettiBurst(n){
    const cols = ['#ff9ecb', '#ffd98a', '#c0a4ff', '#9fd8ff', '#ffffff', '#ffb27a'];
    for(let i = 0; i < n; i++){
      spawnP({ type: 'confetti', x: cam.x + (Math.random() - 0.5) * VIEW.viewW, y: cam.y + VIEW.viewH + 0.4 + Math.random() * 0.8,
        vx: (Math.random() - 0.5) * 2.4, vy: -(1.0 + Math.random() * 2.2), life: 2.6 + Math.random() * 1.6, size: 0.10 + Math.random() * 0.09,
        color: cols[(Math.random() * cols.length) | 0], rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 9, g: 1.8, drag: 1.0 });
    }
  }
  function spawnFlash(){
    const W = VIEW.w, H = VIEW.h;
    flashes.push({ x: W * (0.06 + Math.random() * 0.88), y: H * (0.12 + Math.random() * 0.58), r: 30 + Math.random() * 56, life: 0.42, max: 0.42, rot: Math.random() * 3.14 });
    if(flashes.length > 26) flashes.shift();
  }
  function spawnRunwayPowder(){
    const px = player.x, py = player.y + 0.9;
    spawnP({ type: 'ring', x: px, y: py, vx: 0, vy: 0.6, life: 0.7, size: 0.5, grow: 5.2, color: '#ffe2a0' });
    for(let i = 0; i < 34; i++){
      const a = Math.random() * 6.2832, sp = 1.5 + Math.random() * 5.4;
      spawnP({ type: 'star', x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 2.2, life: 0.7 + Math.random() * 0.7, size: 0.08 + Math.random() * 0.07, color: ['#ffd98a', '#fff3c4', '#ff9ecb', '#c0a4ff', '#ffffff'][i % 5], g: 5, drag: 1.1, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 8 });
    }
  }

  // ===================================================================
  // 11. BANNER / SCORE POP
  // ===================================================================
  let bannerTimer = 0;
  function showBanner(tag, name, sub, cls){
    bannerTagEl.textContent = tag; bannerNameEl.textContent = name; bannerSubEl.textContent = sub;
    bannerEl.className = 'banner show' + (cls ? ' ' + cls : '');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function(){ bannerEl.classList.remove('show'); }, 2600);
  }
  function hideBanner(){ bannerEl.classList.remove('show'); }
  let scorePopTimer = 0;
  function showScorePop(text, sub){
    scorePopEl.innerHTML = '';
    scorePopEl.appendChild(document.createTextNode(text));
    if(sub){ const s = document.createElement('small'); s.textContent = sub; scorePopEl.appendChild(s); }
    scorePopEl.classList.remove('show');
    void scorePopEl.offsetWidth;
    scorePopEl.classList.add('show');
    clearTimeout(scorePopTimer);
    scorePopTimer = setTimeout(function(){ scorePopEl.classList.remove('show'); }, 1300);
  }
  let scoreHotTimer = 0;
  function bumpScoreChip(){
    scoreChipEl.classList.remove('bump'); void scoreChipEl.offsetWidth; scoreChipEl.classList.add('bump');
    scoreChipEl.classList.add('hot');
    clearTimeout(scoreHotTimer);
    scoreHotTimer = setTimeout(function(){ scoreChipEl.classList.remove('hot'); }, 600);
  }

  // ===================================================================
  // 12. HUD / PROGRESS
  // ===================================================================
  function updateHud(){
    const fin = state.name === 'runway' || state.name === 'victory';
    const fl = fin ? 'FIN' : String(run.floor);
    if(floorNumEl.textContent !== fl) floorNumEl.textContent = fl;
    const bestTxt = saved.best && saved.best.score > 0 ? (saved.best.score + '점') : '—';
    if(bestNumEl.textContent !== bestTxt) bestNumEl.textContent = bestTxt;
    const sc = String(run.score);
    if(scoreNumEl.textContent !== sc) scoreNumEl.textContent = sc;
  }
  function initProgDots(){
    let html = '';
    for(let i = 0; i < CFG.FLOORS; i++) html += '<i class="prog-dot"></i>';
    html += '<i class="prog-dot runway"></i>';
    progDotsEl.innerHTML = html;
  }
  function updateProg(){
    const pct = clamp(player.y / CFG.RUNWAY_Y, 0, 1) * 100;
    progFillEl.style.width = pct.toFixed(1) + '%';
    progMarkerEl.style.left = pct.toFixed(1) + '%';
    const dots = progDotsEl.children;
    const cur = (state.name === 'runway' || state.name === 'victory') ? CFG.FLOORS : (run.floor - 1);
    for(let i = 0; i < dots.length; i++) dots[i].classList.toggle('on', i <= cur);
  }

  // ===================================================================
  // 13. GAME FLOW (title / run / pause / runway / victory / exit)
  // ===================================================================
  function resetRuntime(){
    coyote = 0; jumpBuf = 0; fx.equipFlash = 0;
    fx.equipFlash = 0;
    input.hasTest = false; input.testX = 0; input.jx = 0;
  }
  function toTitle(){
    state.name = 'title'; paused = false;
    pauseEl.classList.add('hidden'); victoryEl.classList.add('hidden');
    document.body.dataset.state = 'title';
    titleEl.classList.remove('hide');
    hudEl.classList.add('hidden'); menuBtn.classList.add('hidden');
    scorePopEl.classList.remove('show'); hideBanner();
    const th = THEMES[Math.floor(Math.random() * THEMES.length)];
    run.theme = th;
    run.score = 0; run.matches = 0; run.picked = 0; run.items = {}; run.floor = 1; run.grade = 'B';
    buildWorld(th, (Math.random() * 1e9) | 0);
    avatar = avNormalize(baseAvatar);
    player.x = 0; player.y = 0; player.vx = 0; player.vy = 0; player.grounded = true; player.groundRef = WORLD.plats[0];
    player.facing = 1; player.squash = 0; player.invuln = 0; player.walkPhase = 0;
    lastSafe.x = 0; lastSafe.y = 0; lastSafe.plat = WORLD.plats[0];
    cam.x = 0; cam.y = -2.1;
    particles.length = 0; popups.length = 0; flashes.length = 0;
    runway.active = false; runway.t = 0; runway.phase = 'walk';
    resetRuntime();
    refreshTitleBadge(); updateSoundBtn(); initProgDots(); updateProg(); updateHud();
  }
  function startRun(themeForce){
    paused = false; state.name = 'playing';
    pauseEl.classList.add('hidden'); victoryEl.classList.add('hidden');
    const th = (typeof themeForce === 'string' && themeById(themeForce)) || THEMES[Math.floor(Math.random() * THEMES.length)];
    run.theme = th; run.seed = (Math.random() * 1e9) | 0;
    run.score = 0; run.matches = 0; run.picked = 0; run.items = {}; run.floor = 1; run.grade = 'B'; run.gradeSub = '';
    run.newBest = false; run.bestBefore = (saved.best && saved.best.score) || 0; run.time = 0; run.falls = 0; run.jumps = 0; run.savedAvatar = false;
    avatar = avNormalize(baseAvatar);
    buildWorld(th, run.seed);
    resetRuntime();
    player.x = 0; player.y = 0; player.vx = 0; player.vy = 0; player.grounded = true; player.groundRef = WORLD.plats[0];
    player.facing = 1; player.squash = 0; player.invuln = 0; player.walkPhase = 0;
    lastSafe.x = 0; lastSafe.y = 0; lastSafe.plat = WORLD.plats[0];
    cam.x = 0; cam.y = -1.7;
    particles.length = 0; popups.length = 0; flashes.length = 0;
    runway.active = false; runway.t = 0; runway.phase = 'walk';
    document.body.dataset.state = 'playing';
    titleEl.classList.add('hide'); hudEl.classList.remove('hidden'); menuBtn.classList.remove('hidden');
    scorePopEl.classList.remove('show');
    themeEmojiEl.textContent = th.emoji; themeNameEl.textContent = th.name;
    initProgDots(); updateSoundBtn(); updateHud(); updateProg();
    showBanner(th.emoji + ' 테마', th.name, '왼쪽·오른쪽 중 테마에 맞는 코디를 골라 +스타일!', 'zone');
    lastNow = 0;
  }
  function openPause(){
    if(state.name !== 'playing' || paused) return;
    paused = true; document.body.dataset.state = 'paused';
    updatePauseStats(); pauseEl.classList.remove('hidden'); Sound.ui();
  }
  function closePause(){
    if(state.name !== 'playing' || !paused) return;
    paused = false; pauseEl.classList.add('hidden'); document.body.dataset.state = 'playing'; lastNow = 0;
  }
  function updatePauseStats(){
    pauseInfoEl.textContent = run.floor + '층 · ' + run.theme.emoji + ' ' + run.theme.name;
    pauseFloorEl.textContent = run.floor + '층';
    pauseScoreEl.textContent = String(run.score);
    pauseMatchEl.textContent = run.matches + ' / ' + CFG.FLOORS;
    pauseBestEl.textContent = saved.best && saved.best.score > 0 ? saved.best.score + '점' : '—';
  }
  function exitGame(){
    try { if(window.parent) window.parent.postMessage({ type: 'pb_exit' }, '*'); } catch(e){}
    pauseEl.classList.add('hidden'); victoryEl.classList.add('hidden'); paused = false;
    toTitle();
  }
  function respawnAtSafe(){
    run.falls++;
    const pl = player;
    if(lastSafe.plat){
      pl.x = lastSafe.x; pl.y = lastSafe.y; pl.vx = 0; pl.vy = 0; pl.grounded = true; pl.groundRef = lastSafe.plat; pl.invuln = 0.8;
    } else {
      pl.x = 0; pl.y = 0; pl.vx = 0; pl.vy = 0; pl.grounded = true; pl.groundRef = WORLD.plats[0]; pl.invuln = 0.8;
    }
    jumpBuf = 0; coyote = 0; pl.squash = 0;
    cam.y = Math.max(camMinY(), pl.y - VIEW.viewH * camRatio());
    try { fadeEl.style.opacity = '0.65'; setTimeout(function(){ fadeEl.style.opacity = '0'; }, 70); }catch(e){}
    Sound.fall();
    addPopup('앗! 다시 올라가자', pl.x, pl.y + 1.9, '#ffd6e8');
  }
  function equipItem(item, px, py){
    if(!item || item.used) return;
    item.used = true;
    const plat = WORLD.plats[item.plat];
    if(plat) plat.used = true;
    avatar = applyItemToAvatar(avatar, item);
    run.picked++;
    run.items[item.cat] = { name: item.name, match: item.match, themeId: item.themeId, cat: item.cat };
    let gained = CFG.PICK_BASE;
    if(item.match){ gained += CFG.PICK_MATCH; run.matches++; }
    run.score += gained;
    spawnEquipFx(px, py, item);
    if(item.match){
      Sound.match();
      showScorePop('+스타일!', '+' + gained + ' · ' + item.name);
    } else {
      Sound.pickup();
      addPopup('+' + gained + ' · ' + item.name, px, py + 0.9, '#f2e8ff');
    }
    bumpScoreChip();
    fx.equipFlash = 0.3;
    player.squash = Math.max(player.squash, 0.55);
    updateHud(); updateProg();
  }
  function computeGrade(){
    const m = run.matches;
    run.grade = m >= CFG.GRADE_S ? 'S' : (m >= CFG.GRADE_A ? 'A' : 'B');
    run.gradeSub = run.grade === 'S' ? '완벽한 런웨이 스타!' : (run.grade === 'A' ? '센스 넘치는 코디!' : '귀여운 도전 성공!');
    return run.grade;
  }
  function startRunway(){
    if(state.name !== 'playing') return;
    state.name = 'runway';
    document.body.dataset.state = 'runway';
    computeGrade();
    runway.active = true; runway.t = 0; runway.phase = 'walk';
    runway.startX = player.x; runway.targetX = player.x < 0 ? 4.5 : -4.5;
    runway.walkDur = Math.max(0.7, Math.abs(runway.targetX - runway.startX) / 2.6);
    runway.flashT = 0.12; runway.confT = 0.05;
    player.y = CFG.RUNWAY_Y; player.vx = 0; player.vy = 0; player.grounded = true; player.groundRef = WORLD.catwalk;
    player.walkPhase = 0;
    Sound.fanfare();
    scorePopEl.classList.remove('show');
    showBanner('FINALE', '그랜드 런웨이!', '심사위원이 최종 코디를 채점해요', 'gold');
    spawnRunwayPowder();
    updateHud(); updateProg();
  }
  function updateRunway(dt){
    runway.t += dt;
    if(runway.phase === 'walk'){
      const delay = 0.35;
      if(runway.t > delay){
        const dx = runway.targetX - player.x;
        const dirTo = dx >= 0 ? 1 : -1;
        if(Math.abs(dx) > 0.05){
          const stepLen = Math.min(2.6 * dt, Math.abs(dx));
          player.x += dirTo * stepLen;
          player.facing = dirTo;
          player.walkPhase += dt * 9.5;
        }
        if(Math.abs(runway.targetX - player.x) <= 0.05 || runway.t > delay + runway.walkDur + 0.45){
          player.x = runway.targetX;
          runway.phase = 'grade'; runway.t = 0;
          Sound.gradeReveal();
        }
      }
      runway.flashT -= dt;
      if(runway.flashT <= 0){ runway.flashT = 0.1 + Math.random() * 0.13; spawnFlash(); Sound.shutter(); }
      runway.confT -= dt;
      if(runway.confT <= 0){ runway.confT = 0.08; spawnConfettiBurst(2); }
    } else if(runway.phase === 'grade'){
      runway.flashT -= dt;
      if(runway.flashT <= 0){ runway.flashT = 0.16 + Math.random() * 0.16; spawnFlash(); }
      runway.confT -= dt;
      if(runway.confT <= 0){ runway.confT = 0.13; spawnConfettiBurst(1); }
      if(runway.t > 1.35){ showVictory(); }
    }
  }
  function updateAmbientFinale(dt){
    runway.flashT -= dt; runway.confT -= dt;
    if(runway.flashT <= 0){ runway.flashT = 0.4 + Math.random() * 0.5; spawnFlash(); }
    if(runway.confT <= 0){ runway.confT = 0.22; spawnConfettiBurst(1); }
  }
  function showVictory(){
    if(state.name === 'victory') return;
    state.name = 'victory'; document.body.dataset.state = 'victory';
    computeGrade();
    const bestBefore = (saved.best && saved.best.score) || 0;
    run.newBest = run.score > bestBefore;
    if(run.newBest){
      saved.best = { score: run.score, matches: run.matches, grade: run.grade, theme: run.theme.id, picked: run.picked, at: Date.now() };
      saveBest();
    }
    gradeRingEl.className = 'grade-ring grade-' + run.grade;
    gradeLetterEl.textContent = run.grade;
    gradeSubEl.textContent = run.gradeSub;
    vThemeEl.textContent = run.theme.emoji + ' ' + run.theme.name + ' 테마';
    vScoreEl.textContent = String(run.score);
    vMatchEl.textContent = run.matches + ' / ' + CFG.FLOORS;
    vItemsEl.textContent = run.picked + '개';
    vBestEl.textContent = saved.best && saved.best.score > 0 ? saved.best.score + '점' : '—';
    vNewEl.hidden = !run.newBest;
    let oh = '';
    for(let i = 0; i < CATS.length; i++){
      const c = CATS[i], it = run.items[c];
      if(!it) continue;
      oh += '<span class="oc' + (it.match ? ' match' : '') + '"><i>' + CAT_ICON[c] + '</i>' + it.name + (it.match ? ' ✨' : '') + '</span>';
    }
    vOutfitEl.innerHTML = oh || '<span class="oc"><i>✦</i>기본 코디</span>';
    btnSaveAvatar.textContent = '허브 아바타로 저장';
    btnSaveAvatar.classList.remove('saved'); btnSaveAvatar.disabled = false;
    run.savedAvatar = false;
    victoryEl.classList.remove('hidden');
    Sound.victory();
    runway.flashT = 0.5; runway.confT = 0.3;
    updateHud(); updateProg();
  }
  function saveAvatarToHub(){
    if(run.savedAvatar) return;
    const avCopy = avNormalize(avatar);
    try { store.set(KEYS.avatar, JSON.stringify(avCopy)); } catch(e){}
    try { if(window.parent) window.parent.postMessage({ type: 'pb_save_avatar', avatar: avCopy }, '*'); } catch(e){}
    baseAvatar = avCopy;
    run.savedAvatar = true;
    btnSaveAvatar.textContent = '허브 아바타 저장됨 ✓';
    btnSaveAvatar.classList.add('saved');
    btnSaveAvatar.disabled = true;
    Sound.ui();
  }

  // ===================================================================
  // 14. CAMERA
  // ===================================================================
  function camRatio(){ return ORIENT.land ? 0.42 : 0.34; }
  function camMinY(){ return ORIENT.land ? -1.7 : -VIEW.viewH * 0.22; }
  function camMaxOff(){ return Math.max(0, CFG.ARENA_HALF + 0.6 - VIEW.viewW / 2); }
  function updateCamera(dt, snap){
    let ty, tx;
    if(state.name === 'title'){ ty = ORIENT.land ? -2.9 : -VIEW.viewH * 0.30; tx = 0; }
    else if(state.name === 'runway' || state.name === 'victory'){ ty = CFG.RUNWAY_Y - VIEW.viewH * 0.34; tx = 0; }
    else {
      ty = Math.max(camMinY(), player.y - VIEW.viewH * camRatio());
      const maxOff = camMaxOff();
      tx = clamp(player.x, -maxOff, maxOff);
    }
    if(snap){ cam.x = tx; cam.y = ty; return; }
    const k = 1 - Math.exp(-dt * 7.5);
    cam.x += (tx - cam.x) * k;
    cam.y += (ty - cam.y) * k;
  }
  function w2s(wx, wy){ return { x: (wx - cam.x) * VIEW.S + VIEW.w / 2, y: VIEW.h - (wy - cam.y) * VIEW.S }; }

  // ===================================================================
  // 15. PLAYER PHYSICS
  // ===================================================================
  function getMove(){
    if(input.hasTest) return clamp(input.testX, -1, 1);
    let m = input.jx;
    if(input.keys.ArrowLeft || input.keys.KeyA) m -= 1;
    if(input.keys.ArrowRight || input.keys.KeyD) m += 1;
    return clamp(m, -1, 1);
  }
  function queueJump(){ if(state.name !== 'playing' || paused) return; jumpBuf = CFG.JUMP_BUF; }

  function landOn(p){
    const pl = player;
    if(p.kind === 'cushion'){
      pl.y = p.y; pl.vy = CFG.BOUNCE_V; pl.grounded = false; pl.groundRef = null;
      p.squash = 1; pl.squash = -0.6;
      Sound.bounce();
      spawnBounceFx(p.cx, p.y);
      addPopup('통통!', p.cx, p.y + 1.0, '#ffd0e4');
      return;
    }
    pl.y = p.y; pl.vy = 0; pl.grounded = true; pl.groundRef = p;
    pl.squash = 0.7;
    Sound.land();
    if(p.kind === 'ground' || p.kind === 'pedestal' || p.kind === 'bridge' || p.kind === 'step' || p.kind === 'riser' || p.kind === 'catwalk'){
      lastSafe.x = clamp(pl.x, p.cx - p.w * 0.32, p.cx + p.w * 0.32);
      lastSafe.y = p.y; lastSafe.plat = p;
    }
    if(p.kind === 'pedestal' && p.item && !p.item.used){
      equipItem(p.item, p.cx, p.y + 1.18);
    }
    if(p.kind === 'catwalk'){
      startRunway();
    }
  }

  function simulatePlayer(dt){
    const pl = player;
    // 지지 발판 유지/이탈 체크 (무빙 발판 따라가기 · 사라지는 미러 타일)
    if(pl.grounded && pl.groundRef){
      const g = pl.groundRef;
      if(g.kind === 'moving') pl.x += g.dx;
      const half = g.w / 2 + 0.08;
      const ok = platSolid(g, worldT) && pl.x > g.cx - half && pl.x < g.cx + half;
      if(!ok){
        if(g.kind === 'mirror' && !platSolid(g, worldT)){ Sound.crack(); spawnCrackFx(g.cx, g.y, g.w * 0.8); }
        pl.grounded = false; pl.groundRef = null;
      }
      else { pl.y = g.y; pl.vy = 0; }
    }
    if(pl.invuln > 0) pl.invuln -= dt;

    // 이동 입력
    const move = getMove();
    const targetVx = move * CFG.MOVE;
    const acc = pl.grounded ? CFG.ACC_G : CFG.ACC_A;
    if(Math.abs(move) > 0.05){
      pl.vx += clamp(targetVx - pl.vx, -acc * dt, acc * dt);
      if(move > 0.15) pl.facing = 1; else if(move < -0.15) pl.facing = -1;
    } else if(pl.grounded){
      pl.vx -= pl.vx * Math.min(1, CFG.FRICTION * dt);
      if(Math.abs(pl.vx) < 0.06) pl.vx = 0;
    } else {
      // 공중에서 입력을 놓으면 약한 공기 저항으로 착지 지점을 잡을 수 있게
      pl.vx -= pl.vx * Math.min(1, CFG.AIR_DRAG * dt);
      if(Math.abs(pl.vx) < 0.06) pl.vx = 0;
    }
    pl.vx = clamp(pl.vx, -CFG.MOVE, CFG.MOVE);

    // 코요테 타임 · 점프 버퍼
    if(pl.grounded) coyote = CFG.COYOTE;
    else if(coyote > 0) coyote -= dt;
    if(jumpBuf > 0) jumpBuf -= dt;
    if(jumpBuf > 0 && (pl.grounded || coyote > 0)){
      pl.vy = CFG.JUMP_V; pl.grounded = false; pl.groundRef = null;
      jumpBuf = 0; coyote = 0; pl.squash = -0.55;
      run.jumps++; Sound.jump();
    }

    const lim = CFG.ARENA_HALF - 0.32;
    if(!pl.grounded){
      pl.vy -= CFG.GRAV * dt;
      if(pl.vy < -CFG.MAX_FALL) pl.vy = -CFG.MAX_FALL;
      const prevY = pl.y;
      pl.x += pl.vx * dt;
      pl.y += pl.vy * dt;
      if(pl.x < -lim){ pl.x = -lim; if(pl.vx < 0) pl.vx = 0; }
      if(pl.x > lim){ pl.x = lim; if(pl.vx > 0) pl.vx = 0; }
      // 착지 판정 (위에서 내려올 때만 · 아래로 통과 가능한 원웨이 발판)
      if(pl.vy <= 0){
        let best = null;
        for(let i = 0; i < WORLD.plats.length; i++){
          const p = WORLD.plats[i];
          if(!platSolid(p, worldT)) continue;
          if(pl.x < p.cx - p.w / 2 - 0.14 || pl.x > p.cx + p.w / 2 + 0.14) continue;
          if(prevY >= p.y - 0.001 && pl.y <= p.y + 0.001){
            if(!best || p.y > best.y) best = p;
          }
        }
        if(best) landOn(best);
      }
    } else {
      pl.x += pl.vx * dt;
      if(pl.x < -lim){ pl.x = -lim; if(pl.vx < 0) pl.vx = 0; }
      if(pl.x > lim){ pl.x = lim; if(pl.vx > 0) pl.vx = 0; }
      if(pl.groundRef && (pl.x < pl.groundRef.cx - pl.groundRef.w / 2 - 0.08 || pl.x > pl.groundRef.cx + pl.groundRef.w / 2 + 0.08)){ pl.grounded = false; pl.groundRef = null; }
    }

    if(pl.grounded && Math.abs(pl.vx) > 0.5) pl.walkPhase += dt * (4.5 + Math.abs(pl.vx) * 1.05);
    else if(pl.grounded) pl.walkPhase = 0;

    // 떠 있는 옷가방(아이템 버블)에 닿으면 즉시 착용
    for(let i = 0; i < WORLD.pickups.length; i++){
      const it = WORLD.pickups[i];
      if(it.used) continue;
      const p = WORLD.plats[it.plat];
      const bx = p.cx, by = p.y + 1.18;
      if(Math.abs(pl.x - bx) < 0.62 && pl.y + 1.32 > by - 0.5 && pl.y < by + 0.5){
        equipItem(it, bx, by);
      }
    }

    // 층 표시 갱신
    const fl = floorAt(pl.y);
    if(fl !== run.floor) run.floor = fl;

    // 추락 → 마지막 안전 발판으로
    if(pl.y < lastSafe.y - CFG.FALL_DROP || pl.y < -2.2){
      respawnAtSafe();
    }
  }

  // ===================================================================
  // 16. STEP (fixed update tick)
  // ===================================================================
  function tick(dt){
    if(!booted) return;
    worldT += dt;
    updatePlats();
    updateParticles(dt);
    updatePopups(dt);
    updateFlashes(dt);
    if(player.squash !== 0) player.squash -= player.squash * Math.min(1, dt * 9);
    if(fx.equipFlash > 0) fx.equipFlash = Math.max(0, fx.equipFlash - dt);

    if(state.name === 'title'){
      ambientT -= dt;
      if(ambientT <= 0){ ambientT = 0.32; spawnAmbientSparkle(); }
      titleFlashT -= dt;
      if(titleFlashT <= 0){ titleFlashT = 1.5 + Math.random() * 1.9; spawnFlash(); }
      updateCamera(dt, false);
      return;
    }
    if(paused) return;
    if(state.name === 'playing'){
      run.time += dt;
      simulatePlayer(dt);
      ambientT -= dt;
      if(ambientT <= 0){ ambientT = 0.34; spawnAmbientSparkle(); }
    } else if(state.name === 'runway'){
      run.time += dt;
      updateRunway(dt);
    } else if(state.name === 'victory'){
      updateAmbientFinale(dt);
    }
    updateCamera(dt, false);
    updateHud();
    updateProg();
  }
  function step(dt){
    if(!booted || frozen) return;
    tick(dt);
  }

  // ===================================================================
  // 17. CHARACTER — 코디 아바타 벡터 드로잉 (y-up · 발 중앙 원점)
  // ===================================================================
  function drawSparkle(c, x, y, r, color, alpha, rot){
    c.save(); c.translate(x, y); c.rotate(rot || 0);
    if(alpha !== undefined) c.globalAlpha = alpha;
    c.fillStyle = color;
    c.beginPath();
    for(let i = 0; i < 8; i++){
      const a = i * Math.PI / 4, rr2 = (i % 2 === 0) ? r : r * 0.3;
      const px = Math.cos(a) * rr2, py = Math.sin(a) * rr2;
      if(i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath(); c.fill();
    c.restore();
  }
  function starShape(c, x, y, r, rot){
    c.beginPath();
    for(let i = 0; i < 10; i++){
      const a = (rot || 0) - Math.PI / 2 + i * Math.PI / 5, rr2 = (i % 2 === 0) ? r : r * 0.45;
      const px = x + Math.cos(a) * rr2, py = y + Math.sin(a) * rr2;
      if(i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
  }
  function heartShape(c, x, y, r, col){
    c.save(); c.translate(x, y);
    c.beginPath();
    c.moveTo(0, -r);
    c.bezierCurveTo(-r * 1.3, -r * 0.15, -r * 0.95, r * 0.9, 0, r * 0.15);
    c.bezierCurveTo(r * 0.95, r * 0.9, r * 1.3, -r * 0.15, 0, -r);
    c.closePath();
    if(col){ c.fillStyle = col; c.fill(); }
    c.restore();
  }
  function heartOutline(c, x, y, r, col){
    c.save(); c.translate(x, y);
    c.beginPath();
    c.moveTo(0, -r);
    c.bezierCurveTo(-r * 1.3, -r * 0.15, -r * 0.95, r * 0.9, 0, r * 0.15);
    c.bezierCurveTo(r * 0.95, r * 0.9, r * 1.3, -r * 0.15, 0, -r);
    c.closePath();
    c.strokeStyle = col; c.lineWidth = 0.018; c.stroke();
    c.restore();
  }

  function drawCharacter(c, x, y, scale, dir, pose, av, opts){
    opts = opts || {}; pose = pose || {};
    const mode = pose.mode || 'idle';
    const t = pose.t || 0;
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    if(!opts.preview && pose.grounded !== false){
      c.fillStyle = 'rgba(26,8,42,.26)';
      c.beginPath(); c.ellipse(0, -0.02, 0.36, 0.075, 0, 0, 6.2832); c.fill();
    }
    const sq = clamp(pose.squash || 0, -0.7, 0.9);
    if(sq !== 0) c.scale(1 + sq * 0.10, 1 - sq * 0.12);

    const skin = av.skin, skinD = shade(skin, -0.16), skinL = shade(skin, 0.14);
    const hairC = av.hairColor || '#4a2f20', hairD = shade(hairC, -0.28), hairL = shade(hairC, 0.28);
    const topC = av.topColor || '#2f6f9e', topD = shade(topC, -0.26), topL = shade(topC, 0.24);
    const botC = av.bottomColor || '#33476b', botD = shade(botC, -0.24), botL = shade(botC, 0.22);
    const shoeC = av.shoeColor || '#f1f3f6';
    const accColor = isHex(av.accColor) ? av.accColor : '';
    const outline = 'rgba(34,14,48,.42)';

    let legA = 0, armA = 0.17, bob = 0, lean = 0;
    if(mode === 'run'){
      legA = Math.sin(pose.run || 0) * 0.62;
      armA = 0.32 + Math.sin(pose.run || 0) * 0.42;
      bob = Math.abs(Math.cos(pose.run || 0)) * 0.05;
      lean = 0.05;
    } else if(mode === 'walk'){
      legA = Math.sin(pose.run || 0) * 0.46;
      armA = 0.26 + Math.sin(pose.run || 0) * 0.34;
      bob = Math.abs(Math.cos(pose.run || 0)) * 0.035;
    } else if(mode === 'jump'){
      legA = 0.34; armA = 1.75;
    } else if(mode === 'fall'){
      legA = -0.22; armA = 1.3;
    } else {
      bob = Math.sin(t * 1.9) * 0.012 + 0.012;
      armA = 0.17 + Math.sin(t * 1.9) * 0.05;
    }
    c.translate(0, bob);
    if(lean) c.rotate(-dir * lean * 0.5);

    function rr(x0, y0, w, h, r, fill, stroke, lw){
      const rad = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
      c.beginPath();
      c.moveTo(x0 + rad, y0);
      c.lineTo(x0 + w - rad, y0);
      c.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + rad);
      c.lineTo(x0 + w, y0 + h - rad);
      c.quadraticCurveTo(x0 + w, y0 + h, x0 + w - rad, y0 + h);
      c.lineTo(x0 + rad, y0 + h);
      c.quadraticCurveTo(x0, y0 + h, x0, y0 + h - rad);
      c.lineTo(x0, y0 + rad);
      c.quadraticCurveTo(x0, y0, x0 + rad, y0);
      c.closePath();
      if(fill){ c.fillStyle = fill; c.fill(); }
      if(stroke){ c.strokeStyle = stroke; c.lineWidth = lw || 0.018; c.stroke(); }
    }
    function ell(ex, ey, rx, ry, fill, rot){
      c.beginPath(); c.ellipse(ex, ey, rx, ry, rot || 0, 0, 6.2832);
      if(fill){ c.fillStyle = fill; c.fill(); }
    }
    function cap(x0, y0, x1, y1, w, col, capType){
      c.strokeStyle = col; c.lineWidth = w; c.lineCap = capType || 'round';
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      c.lineCap = 'butt';
    }
    function tri(x0, y0, x1, y1, x2, y2, fill){
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineTo(x2, y2); c.closePath(); c.fillStyle = fill; c.fill();
    }
    function vGrad(y0, y1, c0, c1, c2){
      const g = c.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, c0);
      if(c2){ g.addColorStop(0.55, c1); g.addColorStop(1, c2); } else g.addColorStop(1, c1);
      return g;
    }

    // ---------- 뒤쪽 악세사리 (날개 · 백팩) ----------
    function accBack(id){
      if(id === 'wings' || id === 'dragon_wings'){
        const isDragon = id === 'dragon_wings';
        const main = isDragon ? (accColor || '#6b4c9e') : (accColor || '#ffffff');
        for(let s = -1; s <= 1; s += 2){
          c.save(); c.scale(s, 1);
          c.beginPath();
          if(isDragon){
            c.moveTo(0.08, 0.86);
            c.quadraticCurveTo(0.42, 1.34, 0.94, 1.30);
            c.quadraticCurveTo(0.74, 1.12, 0.86, 0.98);
            c.quadraticCurveTo(0.64, 0.98, 0.72, 0.80);
            c.quadraticCurveTo(0.50, 0.84, 0.52, 0.64);
            c.quadraticCurveTo(0.32, 0.72, 0.08, 0.86);
          } else {
            c.moveTo(0.08, 0.88);
            c.bezierCurveTo(0.30, 1.26, 0.66, 1.42, 0.90, 1.32);
            c.bezierCurveTo(0.80, 1.20, 0.74, 1.10, 0.74, 1.02);
            c.bezierCurveTo(0.86, 1.04, 0.92, 0.98, 0.92, 0.90);
            c.bezierCurveTo(0.78, 0.92, 0.70, 0.86, 0.70, 0.78);
            c.bezierCurveTo(0.56, 0.84, 0.44, 0.76, 0.40, 0.66);
            c.bezierCurveTo(0.28, 0.74, 0.18, 0.82, 0.08, 0.88);
          }
          c.closePath();
          const wg = c.createLinearGradient(0.1, 1.3, 0.8, 0.7);
          wg.addColorStop(0, shade(main, 0.35)); wg.addColorStop(0.55, main); wg.addColorStop(1, shade(main, isDragon ? -0.35 : -0.12));
          c.fillStyle = wg; c.fill();
          c.strokeStyle = isDragon ? rgba(shade(main, -0.45), 0.9) : 'rgba(255,255,255,.85)';
          c.lineWidth = 0.022; c.stroke();
          if(!isDragon){
            c.strokeStyle = rgba(shade(main, -0.22), 0.65); c.lineWidth = 0.016;
            c.beginPath(); c.moveTo(0.16, 0.94); c.quadraticCurveTo(0.42, 1.18, 0.78, 1.26); c.stroke();
            c.beginPath(); c.moveTo(0.18, 0.88); c.quadraticCurveTo(0.44, 1.06, 0.82, 1.0); c.stroke();
            c.beginPath(); c.moveTo(0.22, 0.8); c.quadraticCurveTo(0.44, 0.92, 0.66, 0.84); c.stroke();
          } else {
            c.strokeStyle = rgba(shade(main, 0.5), 0.6); c.lineWidth = 0.018;
            c.beginPath(); c.moveTo(0.4, 1.16); c.lineTo(0.62, 1.0); c.moveTo(0.32, 0.96); c.lineTo(0.5, 0.84); c.stroke();
          }
          c.restore();
        }
      } else if(id === 'backpack'){
        const bc = accColor || '#b0703f';
        rr(-0.2, 0.62, 0.4, 0.44, 0.1, vGrad(1.06, 0.62, shade(bc, 0.25), bc, shade(bc, -0.3)), outline, 0.02);
      }
    }
    accBack(av.acc);
    if(av.acc2 !== av.acc) accBack(av.acc2);

    // ---------- 뒷머리 ----------
    (function hairBack(){
      const st = av.hair;
      if(st === 'ponytail'){
        const px = dir >= 0 ? -0.17 : 0.17;
        c.beginPath();
        c.moveTo(px, 1.37);
        c.bezierCurveTo(px - 0.16 * dir, 1.28, px - 0.3 * dir, 1.04, px - 0.24 * dir, 0.72);
        c.bezierCurveTo(px - 0.1 * dir, 0.8, px + 0.03 * dir, 1.02, px + 0.06 * dir, 1.3);
        c.closePath();
        c.fillStyle = vGrad(1.37, 0.7, hairL, hairC, hairD); c.fill();
      } else if(st === 'twintail'){
        for(let s = -1; s <= 1; s += 2){
          c.save(); c.translate(s * 0.21, 1.32); c.rotate(s * 0.22);
          c.beginPath();
          c.moveTo(-0.06, 0.02);
          c.bezierCurveTo(-0.15, -0.25, -0.11, -0.52, 0.02, -0.66);
          c.bezierCurveTo(0.13, -0.5, 0.16, -0.22, 0.08, 0.02);
          c.closePath();
          c.fillStyle = vGrad(0.02, -0.66, hairL, hairC, hairD); c.fill();
          c.restore();
        }
      } else if(st === 'wavy'){
        c.beginPath();
        c.moveTo(-0.2, 1.38);
        c.bezierCurveTo(-0.33, 1.1, -0.34, 0.86, -0.4, 0.62);
        c.quadraticCurveTo(-0.3, 0.5, -0.22, 0.6);
        c.quadraticCurveTo(-0.12, 0.5, -0.02, 0.6);
        c.quadraticCurveTo(0.1, 0.5, 0.2, 0.6);
        c.quadraticCurveTo(0.3, 0.5, 0.4, 0.62);
        c.bezierCurveTo(0.34, 0.86, 0.33, 1.1, 0.2, 1.38);
        c.closePath();
        c.fillStyle = vGrad(1.4, 0.52, hairL, hairC, hairD); c.fill();
      } else if(st === 'bob'){
        c.beginPath();
        c.moveTo(-0.21, 1.36);
        c.bezierCurveTo(-0.27, 1.18, -0.26, 1.05, -0.2, 0.97);
        c.lineTo(0.2, 0.97);
        c.bezierCurveTo(0.26, 1.05, 0.27, 1.18, 0.21, 1.36);
        c.closePath();
        c.fillStyle = vGrad(1.36, 0.97, hairL, hairC, hairD); c.fill();
      } else {
        ell(0, 1.24, 0.185, 0.14, hairD);
      }
    })();

    // ---------- 다리 & 신발 ----------
    const hipY = 0.68, legLen = 0.56;
    const bot = av.bottom;
    const pantFull = (bot === 'jeans' || bot === 'slacks' || bot === 'cargo' || bot === 'training');
    function shoe(style, col, isBack){
      const d = dir >= 0 ? 1 : -1;
      const main = isBack ? shade(col, -0.16) : col;
      const x0 = d > 0 ? -0.07 : -0.19;
      if(style === 'combat_boots'){
        rr(-0.065, 0.0, 0.13, 0.2, 0.045, shade(main, -0.12), outline, 0.016);
        rr(x0, -0.05, 0.26, 0.115, 0.05, main, outline, 0.016);
        c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 0.014;
        for(let i = 0; i < 3; i++){ c.beginPath(); c.moveTo(-0.045, 0.05 + i * 0.045); c.lineTo(0.045, 0.06 + i * 0.045); c.stroke(); }
        rr(x0, -0.062, 0.27, 0.035, 0.015, shade(main, -0.5));
      } else if(style === 'hightop'){
        rr(-0.065, 0.0, 0.13, 0.13, 0.04, main, outline, 0.016);
        rr(x0, -0.05, 0.26, 0.11, 0.05, main, outline, 0.016);
        rr(d > 0 ? 0.08 : -0.16, -0.052, 0.08, 0.06, 0.03, '#ffffff');
        rr(-0.066, 0.06, 0.132, 0.03, 0.012, shade(main, 0.5));
        rr(x0, -0.062, 0.27, 0.03, 0.012, '#ffffff');
      } else if(style === 'ribbon_shoes'){
        rr(d > 0 ? -0.075 : -0.165, -0.045, 0.24, 0.085, 0.042, main, outline, 0.015);
        ell(d * 0.04, 0.03, 0.05, 0.03, shade(main, 0.4));
        const bx = d * 0.055, by = 0.05;
        ell(bx - 0.035, by, 0.042, 0.024, accColor || '#ff8fb8', -0.5);
        ell(bx + 0.035, by, 0.042, 0.024, accColor || '#ff8fb8', 0.5);
        ell(bx, by, 0.018, 0.018, shade(accColor || '#ff8fb8', 0.4));
        rr(x0, -0.058, 0.25, 0.022, 0.01, shade(main, -0.35));
      } else {
        rr(x0, -0.05, 0.26, 0.105, 0.048, main, outline, 0.016);
        rr(d > 0 ? 0.06 : -0.17, 0.0, 0.1, 0.04, 0.02, shade(main, 0.42));
        rr(x0, -0.062, 0.27, 0.03, 0.012, '#ffffff');
        c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 0.014;
        c.beginPath(); c.moveTo(-0.02, 0.035); c.lineTo(0.05, 0.02); c.stroke();
      }
    }
    function drawLeg(side, ang, isBack){
      const lx = side * 0.085;
      const fx = lx + Math.sin(ang) * legLen;
      const fy = hipY - Math.cos(ang) * legLen;
      if(pantFull){
        const w = bot === 'cargo' ? 0.15 : bot === 'training' ? 0.14 : bot === 'jeans' ? 0.125 : 0.112;
        const col = isBack ? botD : botC;
        cap(lx, hipY, fx, fy + 0.02, w, col);
        if(bot === 'jeans') cap(lx + side * 0.025, hipY, fx + side * 0.025, fy + 0.08, 0.016, 'rgba(255,255,255,.3)');
        if(bot === 'training') cap(lx + side * 0.05, hipY, fx + side * 0.05, fy + 0.05, 0.028, shade(botC, 0.5));
        if(bot === 'cargo') rr(lx + side * 0.02 - 0.065, hipY - 0.36, 0.13, 0.14, 0.025, isBack ? botD : shade(botC, 0.12), 'rgba(0,0,0,.25)', 0.014);
        if(bot === 'slacks') cap(lx, hipY - 0.02, fx, fy + 0.06, 0.016, 'rgba(0,0,0,.18)');
      } else {
        const sk = isBack ? skinD : skin;
        cap(lx, hipY, fx, fy, 0.095, sk);
        if(bot === 'shorts'){
          cap(lx, hipY, lx + Math.sin(ang) * 0.26, hipY - Math.cos(ang) * 0.26, 0.135, isBack ? botD : botC);
        } else if(bot === 'skirt'){
          const sx0 = lx + Math.sin(ang) * 0.34, sy0 = hipY - Math.cos(ang) * 0.34;
          cap(sx0, sy0, fx, fy + 0.04, 0.102, isBack ? '#efdbe6' : '#fff4fa');
        }
      }
      c.save();
      c.translate(fx, fy);
      c.rotate(ang);
      shoe(av.shoes, shoeC, isBack);
      c.restore();
    }
    const aL = -legA, aR = legA;
    const fL = hipY - Math.cos(aL) * legLen, fR = hipY - Math.cos(aR) * legLen;
    if(fL < fR){ drawLeg(-1, aL, false); drawLeg(1, aR, true); }
    else { drawLeg(1, aR, false); drawLeg(-1, aL, true); }

    if(pantFull || bot === 'shorts'){
      rr(-0.16, 0.6, 0.32, 0.17, 0.06, vGrad(0.77, 0.6, botL, botC, botD));
    }
    if(bot === 'skirt'){
      const yT = 0.74, yB = 0.40, wT = 0.30, wB = 0.58;
      c.beginPath();
      c.moveTo(-wT / 2, yT); c.lineTo(wT / 2, yT);
      c.lineTo(wB / 2, yB);
      c.quadraticCurveTo(wB * 0.3, yB - 0.055, wB * 0.12, yB);
      c.quadraticCurveTo(0, yB - 0.05, -wB * 0.12, yB);
      c.quadraticCurveTo(-wB * 0.3, yB - 0.055, -wB / 2, yB);
      c.closePath();
      c.fillStyle = vGrad(yT, yB, botL, botC, botD); c.fill();
      c.strokeStyle = outline; c.lineWidth = 0.016; c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 0.014;
      for(let i = -2; i <= 2; i++){ c.beginPath(); c.moveTo(i * 0.055, yT - 0.02); c.lineTo(i * 0.115, yB + 0.02); c.stroke(); }
      cap(-wB / 2 + 0.03, yB + 0.04, wB / 2 - 0.03, yB + 0.04, 0.018, 'rgba(255,255,255,.5)');
    }

    // ---------- 팔 ----------
    const topSt = av.top;
    const backSide = dir >= 0 ? -1 : 1;
    function drawArm(side, isBack){
      const sx = side * 0.165, sy = 1.0;
      const a = Math.max(-0.12, Math.min(2.3, armA));
      const ex = sx + side * Math.sin(a) * 0.42;
      const ey = sy - Math.cos(a) * 0.42;
      if(topSt !== 'tunic'){
        cap(sx, sy, ex, ey, 0.088, isBack ? topD : topC);
        if(topSt === 'sailor' || topSt === 'armor' || topSt === 'rider'){
          cap(sx + (ex - sx) * 0.72, sy + (ey - sy) * 0.72, ex, ey, 0.094, topSt === 'armor' ? shade(topC, 0.3) : '#fff6fb');
        }
      } else {
        cap(sx, sy, ex, ey, 0.072, isBack ? skinD : skin);
        cap(sx + (ex - sx) * 0.1, sy + (ey - sy) * 0.1, sx + (ex - sx) * 0.2, sy + (ey - sy) * 0.2, 0.09, '#ffd98a');
      }
      ell(ex, ey + 0.01, 0.052, 0.052, isBack ? skinD : skin);
      if(topSt === 'armor') ell(sx, sy + 0.01, 0.085, 0.06, shade(topC, 0.25));
    }
    drawArm(backSide, true);

    // ---------- 상의 ----------
    if(topSt === 'hoodie') ell(0, 1.055, 0.17, 0.085, topD);
    function torsoPath(){
      c.beginPath();
      c.moveTo(-0.165, 1.035);
      c.quadraticCurveTo(-0.195, 0.86, -0.155, 0.66);
      c.lineTo(0.155, 0.66);
      c.quadraticCurveTo(0.195, 0.86, 0.165, 1.035);
      c.quadraticCurveTo(0, 1.095, -0.165, 1.035);
      c.closePath();
    }
    torsoPath();
    c.fillStyle = vGrad(1.07, 0.64, topL, topC, topD); c.fill();
    c.strokeStyle = outline; c.lineWidth = 0.016; c.stroke();

    if(topSt === 'hoodie'){
      rr(-0.085, 0.7, 0.17, 0.085, 0.035, topD, 'rgba(0,0,0,.2)', 0.012);
      cap(-0.045, 1.0, -0.05, 0.88, 0.016, '#fff6fb'); cap(0.045, 1.0, 0.05, 0.88, 0.016, '#fff6fb');
      ell(-0.05, 0.875, 0.016, 0.016, '#fff6fb'); ell(0.05, 0.875, 0.016, 0.016, '#fff6fb');
    } else if(topSt === 'check'){
      c.save(); torsoPath(); c.clip();
      c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 0.022;
      for(let i = -2; i <= 2; i++){ c.beginPath(); c.moveTo(i * 0.075, 1.06); c.lineTo(i * 0.075, 0.64); c.stroke(); }
      for(let j = 0; j < 3; j++){ c.beginPath(); c.moveTo(-0.2, 0.72 + j * 0.12); c.lineTo(0.2, 0.72 + j * 0.12); c.stroke(); }
      c.restore();
      tri(-0.085, 1.045, -0.01, 0.97, -0.1, 0.95, '#fff6fb'); tri(0.085, 1.045, 0.01, 0.97, 0.1, 0.95, '#fff6fb');
    } else if(topSt === 'rider'){
      cap(0, 0.68, 0, 1.02, 0.016, '#ffd98a');
      tri(-0.16, 1.03, -0.02, 1.0, -0.12, 0.86, topD);
      tri(0.16, 1.03, 0.02, 1.0, 0.12, 0.86, topD);
      rr(-0.16, 0.66, 0.32, 0.065, 0.02, shade(topC, -0.35));
      ell(0, 0.94, 0.012, 0.012, '#ffd98a');
    } else if(topSt === 'sailor'){
      c.beginPath(); c.moveTo(-0.15, 1.04); c.lineTo(0, 0.92); c.lineTo(0.15, 1.04); c.closePath(); c.fillStyle = '#fff6fb'; c.fill();
      c.strokeStyle = '#3d5aa8'; c.lineWidth = 0.02; c.stroke();
      tri(0, 0.93, -0.06, 0.89, -0.06, 0.965, '#ff7a9c'); tri(0, 0.93, 0.06, 0.89, 0.06, 0.965, '#ff7a9c'); ell(0, 0.93, 0.02, 0.02, '#ffb6c9');
    } else if(topSt === 'armor'){
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 0.02;
      c.beginPath(); c.moveTo(-0.14, 0.88); c.quadraticCurveTo(0, 0.8, 0.14, 0.88); c.stroke();
      c.beginPath(); c.moveTo(-0.13, 0.76); c.quadraticCurveTo(0, 0.68, 0.13, 0.76); c.stroke();
      tri(0, 0.95, 0.05, 0.90, 0, 0.85, '#ffd98a'); tri(0, 0.95, -0.05, 0.90, 0, 0.85, '#ffd98a');
      rr(-0.16, 0.66, 0.32, 0.06, 0.02, shade(topC, -0.35));
    } else if(topSt === 'cardigan'){
      tri(-0.06, 1.03, 0.06, 1.03, 0, 0.82, '#fff6fb');
      cap(0.02, 0.98, 0.02, 0.68, 0.014, 'rgba(0,0,0,.25)');
      ell(0.0, 0.9, 0.014, 0.014, '#ffd98a'); ell(0.0, 0.82, 0.014, 0.014, '#ffd98a'); ell(0.0, 0.74, 0.014, 0.014, '#ffd98a');
    } else if(topSt === 'tunic'){
      c.beginPath();
      c.moveTo(-0.155, 0.72); c.lineTo(0.155, 0.72);
      c.quadraticCurveTo(0.28, 0.56, 0.3, 0.44);
      c.quadraticCurveTo(0.16, 0.38, 0, 0.42);
      c.quadraticCurveTo(-0.16, 0.38, -0.3, 0.44);
      c.quadraticCurveTo(-0.28, 0.56, -0.155, 0.72);
      c.closePath();
      c.fillStyle = vGrad(0.72, 0.4, topL, topC, topD); c.fill();
      c.strokeStyle = outline; c.lineWidth = 0.016; c.stroke();
      cap(-0.16, 0.715, 0.16, 0.715, 0.05, '#ffd98a');
      tri(0, 0.745, 0.035, 0.715, 0, 0.685, '#fff6e4'); tri(0, 0.745, -0.035, 0.715, 0, 0.685, '#fff6e4');
      cap(-0.27, 0.455, 0.27, 0.455, 0.022, 'rgba(255,255,255,.55)');
    }
    drawArm(-backSide, false);

    // ---------- 목 · 얼굴 ----------
    rr(-0.045, 1.02, 0.09, 0.1, 0.03, skinD);
    ell(dir * 0.18, 1.30, 0.035, 0.05, skinD);
    const fg = c.createRadialGradient(-0.06, 1.37, 0.02, 0, 1.30, 0.26);
    fg.addColorStop(0, skinL); fg.addColorStop(0.55, skin); fg.addColorStop(1, skinD);
    c.fillStyle = fg; c.beginPath(); c.ellipse(0, 1.30, 0.185, 0.19, 0, 0, 6.2832); c.fill();

    const ox = dir * 0.03;
    const eyeC = '#3a2438', lashC = '#2c182c';
    const face = av.face || 'smile';
    ell(-0.105 + ox, 1.245, 0.036, 0.022, 'rgba(255,120,160,.36)');
    ell(0.105 + ox, 1.245, 0.036, 0.022, 'rgba(255,120,160,.36)');
    function eye(ex, ey, mode2){
      if(mode2 === 'closed'){
        c.strokeStyle = lashC; c.lineWidth = 0.014; c.lineCap = 'round';
        c.beginPath(); c.moveTo(ex - 0.035, ey); c.quadraticCurveTo(ex, ey - 0.028, ex + 0.035, ey); c.stroke(); c.lineCap = 'butt';
        return;
      }
      if(mode2 === 'heart'){ heartShape(c, ex, ey, 0.05, '#ff6f9c'); return; }
      const ry = mode2 === 'cool' ? 0.036 : 0.052;
      ell(ex, ey, 0.034, ry, eyeC);
      ell(ex + 0.01, ey + 0.018, 0.012, 0.016, '#ffffff');
      if(face === 'sparkle') ell(ex - 0.012, ey + 0.005, 0.008, 0.01, '#ffe6f5');
      ell(ex - 0.012, ey - 0.02, 0.007, 0.008, 'rgba(255,160,205,.95)');
      cap(ex - 0.04, ey + ry + 0.01, ex + 0.04, ey + ry + 0.005, 0.014, lashC);
      if(mode2 === 'cool') cap(ex - 0.042, ey + 0.03, ex + 0.042, ey + 0.028, 0.022, '#6a5a78');
    }
    if(face === 'wink'){ eye(-0.07 + ox, 1.305, 'open'); eye(0.07 + ox, 1.305, 'closed'); }
    else if(face === 'cool'){ eye(-0.07 + ox, 1.30, 'cool'); eye(0.07 + ox, 1.30, 'cool'); }
    else if(face === 'heart'){ eye(-0.07 + ox, 1.305, 'heart'); eye(0.07 + ox, 1.305, 'heart'); }
    else { eye(-0.07 + ox, 1.305, 'open'); eye(0.07 + ox, 1.305, 'open'); }
    c.strokeStyle = hairD; c.lineWidth = 0.014; c.lineCap = 'round';
    if(face === 'confident'){
      c.beginPath(); c.moveTo(-0.105 + ox, 1.375); c.lineTo(-0.04 + ox, 1.355); c.stroke();
      c.beginPath(); c.moveTo(0.105 + ox, 1.375); c.lineTo(0.04 + ox, 1.355); c.stroke();
    } else {
      c.beginPath(); c.moveTo(-0.1 + ox, 1.372); c.quadraticCurveTo(-0.07 + ox, 1.385, -0.042 + ox, 1.37); c.stroke();
      c.beginPath(); c.moveTo(0.1 + ox, 1.372); c.quadraticCurveTo(0.07 + ox, 1.385, 0.042 + ox, 1.37); c.stroke();
    }
    c.strokeStyle = '#b0476a'; c.lineWidth = 0.016; c.lineCap = 'round';
    if(face === 'confident'){ c.beginPath(); c.moveTo(-0.02 + ox, 1.225); c.quadraticCurveTo(0.02 + ox, 1.21, 0.045 + ox, 1.235); c.stroke(); }
    else if(face === 'cool'){ c.beginPath(); c.moveTo(-0.03 + ox, 1.225); c.lineTo(0.035 + ox, 1.222); c.stroke(); }
    else { c.beginPath(); c.moveTo(-0.032 + ox, 1.235); c.quadraticCurveTo(0, 1.21, 0.032 + ox, 1.235); c.stroke(); }
    c.lineCap = 'butt';

    // ---------- 앞머리 ----------
    (function hairFront(){
      const st = av.hair;
      const hg = vGrad(1.56, 1.2, hairL, hairC, hairD);
      if(st !== 'beanie'){
        c.beginPath();
        c.moveTo(-0.205, 1.30);
        c.bezierCurveTo(-0.235, 1.44, -0.16, 1.545, 0, 1.545);
        c.bezierCurveTo(0.16, 1.545, 0.235, 1.44, 0.205, 1.30);
        if(st === 'parted'){
          c.quadraticCurveTo(0.12, 1.40, 0.02, 1.40);
          c.quadraticCurveTo(-0.14, 1.42, -0.205, 1.30);
        } else if(st === 'bob'){
          c.quadraticCurveTo(0.14, 1.33, 0.02, 1.345);
          c.quadraticCurveTo(-0.14, 1.33, -0.205, 1.30);
        } else {
          c.quadraticCurveTo(0.12, 1.395, 0.02, 1.405);
          c.quadraticCurveTo(-0.12, 1.395, -0.205, 1.30);
        }
        c.closePath();
        c.fillStyle = hg; c.fill();
        c.strokeStyle = 'rgba(30,10,40,.25)'; c.lineWidth = 0.014; c.stroke();
        c.strokeStyle = 'rgba(255,255,255,.42)'; c.lineWidth = 0.028; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-0.12, 1.46); c.quadraticCurveTo(-0.03, 1.505, 0.07, 1.485); c.stroke();
        c.lineCap = 'butt';
      }
      if(st === 'spiky'){
        const spikes = [[-0.15, 1.47, -0.2, 1.6], [-0.07, 1.515, -0.07, 1.64], [0.03, 1.53, 0.07, 1.65], [0.12, 1.495, 0.2, 1.59]];
        for(let i = 0; i < spikes.length; i++){
          const s = spikes[i];
          tri(s[0] - 0.055, s[1] - 0.03, s[2], s[3], s[0] + 0.055, s[1] - 0.025, i % 2 ? hairC : hairL);
        }
      } else if(st === 'ponytail'){
        ell(dir >= 0 ? -0.17 : 0.17, 1.36, 0.04, 0.055, '#ffd98a');
      } else if(st === 'twintail'){
        for(let s = -1; s <= 1; s += 2){
          ell(s * 0.22, 1.34, 0.045, 0.035, '#ff9ecb', s * 0.3);
          ell(s * 0.26, 1.34, 0.03, 0.03, '#ffd0e4');
        }
      } else if(st === 'wavy'){
        for(let s = -1; s <= 1; s += 2){
          c.beginPath();
          c.moveTo(s * 0.205, 1.36);
          c.bezierCurveTo(s * 0.27, 1.2, s * 0.25, 1.02, s * 0.3, 0.86);
          c.bezierCurveTo(s * 0.22, 0.82, s * 0.2, 0.95, s * 0.17, 1.1);
          c.closePath();
          c.fillStyle = vGrad(1.36, 0.84, hairL, hairC, hairD); c.fill();
        }
      } else if(st === 'bob'){
        c.beginPath();
        c.moveTo(-0.17, 1.36); c.quadraticCurveTo(-0.16, 1.25, -0.2, 1.12);
        c.lineTo(-0.12, 1.16); c.quadraticCurveTo(-0.14, 1.26, -0.1, 1.36); c.closePath(); c.fillStyle = hairC; c.fill();
        c.beginPath();
        c.moveTo(0.17, 1.36); c.quadraticCurveTo(0.16, 1.25, 0.2, 1.12);
        c.lineTo(0.12, 1.16); c.quadraticCurveTo(0.14, 1.26, 0.1, 1.36); c.closePath(); c.fillStyle = hairC; c.fill();
      } else if(st === 'parted'){
        c.beginPath();
        c.moveTo(0, 1.54);
        c.quadraticCurveTo(0.16, 1.5, 0.2, 1.34);
        c.quadraticCurveTo(0.1, 1.42, 0.0, 1.44);
        c.closePath(); c.fillStyle = hairL; c.fill();
      } else if(st === 'short'){
        tri(-0.2, 1.36, -0.17, 1.2, -0.1, 1.34, hairC);
        tri(0.2, 1.36, 0.17, 1.2, 0.1, 1.34, hairC);
      } else if(st === 'beanie'){
        c.beginPath();
        c.moveTo(-0.21, 1.38);
        c.bezierCurveTo(-0.22, 1.55, -0.1, 1.62, 0, 1.62);
        c.bezierCurveTo(0.1, 1.62, 0.22, 1.55, 0.21, 1.38);
        c.closePath(); c.fillStyle = vGrad(1.62, 1.36, hairL, hairC, hairD); c.fill();
        rr(-0.225, 1.33, 0.45, 0.085, 0.04, vGrad(1.42, 1.33, shade(hairC, 0.15), hairC, hairD), 'rgba(30,10,40,.25)', 0.014);
        tri(-0.12, 1.33, -0.03, 1.33, -0.075, 1.25, hairC); tri(0.12, 1.33, 0.03, 1.33, 0.075, 1.25, hairC);
        ell(0, 1.64, 0.055, 0.055, hairL);
      }
    })();

    // ---------- 앞쪽 악세사리 (왕관 · 리본 · 안경 · 헤드셋 등) ----------
    function accFront(id){
      const col = accColor;
      if(id === 'crown'){
        const cc = col || '#ffd98a';
        const by = 1.5;
        c.beginPath();
        c.moveTo(-0.16, by); c.lineTo(-0.19, by + 0.15); c.lineTo(-0.095, by + 0.075);
        c.lineTo(0, by + 0.2); c.lineTo(0.095, by + 0.075); c.lineTo(0.19, by + 0.15); c.lineTo(0.16, by);
        c.closePath();
        c.fillStyle = vGrad(by + 0.2, by, shade(cc, 0.45), cc, shade(cc, -0.25)); c.fill();
        c.strokeStyle = 'rgba(70,40,10,.5)'; c.lineWidth = 0.016; c.stroke();
        rr(-0.165, by - 0.035, 0.33, 0.05, 0.02, cc, 'rgba(70,40,10,.4)', 0.012);
        ell(-0.09, by + 0.005, 0.02, 0.02, '#ff7ea8'); ell(0, by + 0.005, 0.023, 0.023, '#7fd4ff'); ell(0.09, by + 0.005, 0.02, 0.02, '#ff7ea8');
        ell(-0.19, by + 0.15, 0.025, 0.025, '#fff6d8'); ell(0, by + 0.2, 0.03, 0.03, '#fff6d8'); ell(0.19, by + 0.15, 0.025, 0.025, '#fff6d8');
      } else if(id === 'ribbon'){
        const rc = col || '#ff8fb8';
        const bx = 0.1, by = 1.56;
        ell(bx - 0.085, by, 0.085, 0.055, rc, -0.45);
        ell(bx + 0.085, by, 0.085, 0.055, rc, 0.45);
        ell(bx - 0.085, by, 0.045, 0.028, shade(rc, 0.35), -0.45);
        ell(bx + 0.085, by, 0.045, 0.028, shade(rc, 0.35), 0.45);
        ell(bx, by, 0.04, 0.04, shade(rc, 0.25));
        tri(bx - 0.02, by - 0.03, bx - 0.09, by - 0.14, bx - 0.01, by - 0.09, shade(rc, -0.1));
        tri(bx + 0.02, by - 0.03, bx + 0.09, by - 0.14, bx + 0.01, by - 0.09, shade(rc, -0.1));
      } else if(id === 'cat'){
        const ec = hairC;
        tri(-0.19, 1.42, -0.2, 1.6, -0.075, 1.48, ec); tri(-0.17, 1.5, -0.13, 1.55, -0.09, 1.49, col || '#ffb0cc');
        tri(0.19, 1.42, 0.2, 1.6, 0.075, 1.48, ec); tri(0.17, 1.5, 0.13, 1.55, 0.09, 1.49, col || '#ffb0cc');
      } else if(id === 'heart_glasses'){
        const fc = col || '#ff7fa8';
        c.strokeStyle = fc; c.lineWidth = 0.02;
        c.beginPath(); c.moveTo(-0.1 + ox, 1.315); c.lineTo(0.1 + ox, 1.315); c.stroke();
        heartShape(c, -0.072 + ox, 1.30, 0.05, rgba(fc, 0.32)); heartShape(c, 0.072 + ox, 1.30, 0.05, rgba(fc, 0.32));
        heartOutline(c, -0.072 + ox, 1.30, 0.062, fc); heartOutline(c, 0.072 + ox, 1.30, 0.062, fc);
      } else if(id === 'sunglasses'){
        const sc = col || '#2a2536';
        rr(-0.135 + ox, 1.27, 0.115, 0.07, 0.025, sc, 'rgba(255,255,255,.4)', 0.014);
        rr(0.02 + ox, 1.27, 0.115, 0.07, 0.025, sc, 'rgba(255,255,255,.4)', 0.014);
        cap(-0.02 + ox, 1.31, 0.02 + ox, 1.315, 0.02, sc);
        cap(-0.135 + ox, 1.305, -0.18 + ox, 1.32, 0.016, sc); cap(0.135 + ox, 1.305, 0.18 + ox, 1.32, 0.016, sc);
        cap(-0.115 + ox, 1.32, -0.06 + ox, 1.32, 0.016, 'rgba(255,255,255,.4)');
        cap(0.04 + ox, 1.32, 0.095 + ox, 1.32, 0.016, 'rgba(255,255,255,.4)');
      } else if(id === 'headphones'){
        const hc = col || '#ff8fc0';
        c.strokeStyle = hc; c.lineWidth = 0.05;
        c.beginPath(); c.arc(0, 1.32, 0.245, Math.PI * 0.12, Math.PI * 0.88); c.stroke();
        rr(-0.28, 1.20, 0.09, 0.19, 0.05, hc, 'rgba(20,8,36,.35)', 0.016);
        rr(0.19, 1.20, 0.09, 0.19, 0.05, hc, 'rgba(20,8,36,.35)', 0.016);
        ell(-0.235, 1.295, 0.035, 0.06, shade(hc, 0.5)); ell(0.235, 1.295, 0.035, 0.06, shade(hc, 0.5));
      } else if(id === 'scarf'){
        const sc = col || '#ff7a86';
        rr(-0.14, 1.03, 0.28, 0.115, 0.055, vGrad(1.15, 1.03, shade(sc, 0.22), sc, shade(sc, -0.22)), outline, 0.016);
        rr(dir >= 0 ? 0.05 : -0.17, 0.82, 0.12, 0.26, 0.04, vGrad(1.08, 0.82, sc, shade(sc, -0.15), shade(sc, -0.3)), outline, 0.014);
        cap(-0.13, 1.075, 0.13, 1.06, 0.016, 'rgba(255,255,255,.4)');
      } else if(id === 'cap'){
        const cc2 = col || '#8ecdf2';
        c.beginPath(); c.arc(0, 1.40, 0.215, 0, Math.PI, false); c.closePath();
        c.fillStyle = vGrad(1.62, 1.4, shade(cc2, 0.3), cc2, shade(cc2, -0.2)); c.fill();
        rr(-0.2, 1.37, 0.4, 0.05, 0.02, shade(cc2, -0.2));
        ell(dir * 0.16, 1.38, 0.17, 0.045, shade(cc2, -0.3));
        ell(0, 1.615, 0.03, 0.025, shade(cc2, 0.45));
      } else if(id === 'wizard'){
        const wc = col || '#7a4fd0';
        tri(-0.3, 1.46, 0.3, 1.46, dir * 0.08, 1.95, wc);
        rr(-0.31, 1.44, 0.62, 0.05, 0.025, shade(wc, -0.2));
        drawSparkle(c, dir * 0.05, 1.62, 0.045, '#ffe9a8', 1, 0);
      }
    }
    function drawAccAny(id){
      if(!id || id === 'none') return;
      if(id === 'wings' || id === 'dragon_wings' || id === 'backpack') return;
      accFront(id);
    }
    drawAccAny(av.acc);
    if(av.acc2 !== av.acc) drawAccAny(av.acc2);

    c.restore();
  }

  // ===================================================================
  // 18. RENDER — 배경 (파스텔 선셋 · 별밤 런웨이)
  // ===================================================================
  const STARS = [];
  (function(){
    const r = rng(20261226);
    for(let i = 0; i < 96; i++) STARS.push({ x: r(), y: r(), s: 0.5 + r() * 1.5, tw: r() * 6.2832, sp: 0.6 + r() * 1.9 });
  })();
  const BOKEH = [];
  (function(){
    const r = rng(77031);
    for(let i = 0; i < 12; i++) BOKEH.push({ x: r(), y: r(), r: 0.04 + r() * 0.07, ph: r() * 6.2832, sp: 0.25 + r() * 0.4, a: 0.05 + r() * 0.06 });
  })();

  function drawBackdrop(c, W, H){
    const alt = state.name === 'title' ? 0 : clamp(player.y / CFG.RUNWAY_Y, 0, 1);
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, mixHex('#8f83e6', '#7278e2', alt));
    g.addColorStop(0.30, mixHex('#a996ec', '#8a8ae8', alt));
    g.addColorStop(0.52, mixHex('#d69bd8', '#a590e4', alt));
    g.addColorStop(0.70, mixHex('#f4a7c2', '#cf98d6', alt));
    g.addColorStop(0.86, mixHex('#ffd0a8', '#f6bdb4', alt));
    g.addColorStop(1, mixHex('#b892e0', '#987fdc', alt));
    c.fillStyle = g; c.fillRect(0, 0, W, H);

    // 별
    const sx = cam.x * VIEW.S * 0.05, sy = cam.y * VIEW.S * 0.06;
    const starMax = Math.floor(26 + alt * 64);
    const bandH = H * 0.68;
    for(let i = 0; i < STARS.length && i < starMax; i++){
      const s = STARS[i];
      const px = (((s.x * W - sx) % W) + W) % W;
      const py = (((s.y * bandH + sy) % bandH) + bandH) % bandH;
      const tw = 0.55 + 0.45 * Math.sin(worldT * s.sp + s.tw);
      c.globalAlpha = (0.16 + alt * 0.34) * tw;
      c.fillStyle = i % 5 === 0 ? '#ffe9c4' : (i % 7 === 0 ? '#d9c8ff' : '#fff3fb');
      c.beginPath(); c.arc(px, py, s.s, 0, 6.2832); c.fill();
    }
    c.globalAlpha = 1;

    // 글램 문
    const mx = W * 0.80, my = H * 0.20, mr = Math.min(W, H) * 0.082;
    const halo = c.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 3.6);
    halo.addColorStop(0, 'rgba(255,226,240,.42)'); halo.addColorStop(0.4, 'rgba(255,180,220,.16)'); halo.addColorStop(1, 'rgba(255,180,220,0)');
    c.fillStyle = halo; c.beginPath(); c.arc(mx, my, mr * 3.6, 0, 6.2832); c.fill();
    const mg = c.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
    mg.addColorStop(0, '#fffafd'); mg.addColorStop(0.55, '#ffdcec'); mg.addColorStop(1, '#dcb0ef');
    c.fillStyle = mg; c.beginPath(); c.arc(mx, my, mr, 0, 6.2832); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)';
    c.beginPath(); c.arc(mx - mr * 0.3, my + mr * 0.25, mr * 0.18, 0, 6.2832); c.fill();
    c.beginPath(); c.arc(mx + mr * 0.25, my - mr * 0.3, mr * 0.11, 0, 6.2832); c.fill();

    // 스포트라이트 빔
    c.save();
    c.globalCompositeOperation = 'lighter';
    for(let i = 0; i < 3; i++){
      const bx = W * (0.14 + i * 0.36);
      const ang = Math.sin(worldT * 0.22 + i * 2.1) * 0.34;
      const len = H * 1.2, spread = W * 0.1;
      c.save(); c.translate(bx, -H * 0.05); c.rotate(ang);
      const bg = c.createLinearGradient(0, 0, 0, len);
      bg.addColorStop(0, 'rgba(255,250,236,.15)'); bg.addColorStop(1, 'rgba(255,250,236,0)');
      c.fillStyle = bg;
      c.beginPath(); c.moveTo(-5, 0); c.lineTo(5, 0); c.lineTo(spread, len); c.lineTo(-spread, len); c.closePath(); c.fill();
      c.restore();
    }
    c.restore();

    // 꿈결 구름
    for(let i = 0; i < 8; i++){
      const cy = ((((i * 0.19 + 0.12) * H + cam.y * VIEW.S * 0.14) % H) + H) % H;
      const cxp = (((i * 0.37 % 1) + worldT * 0.004 * (i % 2 ? 1 : -1)) % 1 + 1) % 1 * (W + 200) - 100;
      const cr = H * (0.07 + (i % 3) * 0.025);
      const cg = c.createRadialGradient(cxp, cy, 0, cxp, cy, cr * 2.4);
      cg.addColorStop(0, 'rgba(255,250,255,.24)'); cg.addColorStop(1, 'rgba(255,250,255,0)');
      c.save(); c.translate(cxp, cy); c.scale(1.9, 0.65); c.translate(-cxp, -cy);
      c.fillStyle = cg; c.beginPath(); c.arc(cxp, cy, cr * 2.4, 0, 6.2832); c.fill();
      c.restore();
    }
    // 보케
    for(let i = 0; i < BOKEH.length; i++){
      const b = BOKEH[i];
      const bx = (((b.x + Math.sin(worldT * b.sp * 0.4 + b.ph) * 0.04) % 1) + 1) % 1 * W;
      const by = H - ((((b.y * H + cam.y * VIEW.S * 0.22) % H) + H) % H);
      const br = b.r * Math.min(W, H);
      const bg2 = c.createRadialGradient(bx, by, 0, bx, by, br);
      bg2.addColorStop(0, 'rgba(255,214,240,' + b.a + ')'); bg2.addColorStop(0.7, 'rgba(200,170,255,' + (b.a * 0.5) + ')'); bg2.addColorStop(1, 'rgba(200,170,255,0)');
      c.fillStyle = bg2; c.beginPath(); c.arc(bx, by, br, 0, 6.2832); c.fill();
    }

    // 지상 하늘(가까운 층) 실루엣 스카이라인
    const skyA = clamp(1 - alt * 2.4, 0, 1);
    if(skyA > 0.02){
      c.save(); c.globalAlpha = skyA;
      const baseY = H * 0.985;
      const n = 26, cw = W / n;
      for(let i = 0; i < n; i++){
        const bw = cw * (0.82 + hash(i * 7.3) * 0.7);
        const bh = H * (0.07 + hash(i * 3.1) * 0.15);
        const bx = i * cw - cw * 0.1;
        c.fillStyle = 'rgba(126,96,182,.40)';
        c.fillRect(bx, baseY - bh, bw, bh + 60);
        c.fillStyle = 'rgba(255,249,216,.82)';
        for(let wx = 0; wx < 3; wx++){
          for(let wy = 0; wy < 3; wy++){
            if(hash(i * 13.7 + wx * 3.3 + wy * 5.1) > 0.52) c.fillRect(bx + bw * (0.16 + wx * 0.27), baseY - bh + 6 + wy * (bh * 0.22), bw * 0.13, Math.max(2, bh * 0.09));
          }
        }
      }
      c.restore();
    }
  }

  // ===================================================================
  // 19. WORLD DRAW
  // ===================================================================
  function rrPath(c, x, y, w, h, r){
    const rad = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
    c.beginPath();
    c.moveTo(x + rad, y);
    c.lineTo(x + w - rad, y);
    c.quadraticCurveTo(x + w, y, x + w, y + rad);
    c.lineTo(x + w, y + h - rad);
    c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    c.lineTo(x + rad, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - rad);
    c.lineTo(x, y + rad);
    c.quadraticCurveTo(x, y, x + rad, y);
    c.closePath();
  }

  function drawFloorArches(c, yBot, yTop){
    for(let f = 0; f < CFG.FLOORS; f++){
      const y0 = f * CFG.FLOOR_H + 0.4;
      const top = y0 + 2.4;
      if(top < yBot - 0.5 || y0 > yTop + 0.5) continue;
      const xl = -8.05, xr = 8.05, r = 0.7;
      c.beginPath();
      c.moveTo(xl, y0); c.lineTo(xl, top - r);
      c.quadraticCurveTo(xl, top, xl + r, top);
      c.lineTo(xr - r, top);
      c.quadraticCurveTo(xr, top, xr, top - r);
      c.lineTo(xr, y0);
      const ag = c.createLinearGradient(0, top, 0, y0);
      ag.addColorStop(0, 'rgba(255,214,240,.11)'); ag.addColorStop(1, 'rgba(180,150,255,.02)');
      c.strokeStyle = ag; c.lineWidth = 0.07; c.stroke();
      for(let k = -3; k <= 3; k++){
        const bx = k * 2.05;
        const tw = 0.6 + 0.4 * Math.sin(worldT * 2 + k * 1.7 + f);
        c.fillStyle = 'rgba(255,230,180,' + (0.34 * tw).toFixed(2) + ')';
        c.beginPath(); c.arc(bx, top + 0.16, 0.055, 0, 6.2832); c.fill();
      }
      c.save();
      c.translate(xl + 0.18, top - 0.62);
      c.scale(1 / VIEW.S, -1 / VIEW.S);
      c.font = '900 26px Pretendard, sans-serif';
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      c.fillStyle = 'rgba(255,236,248,.14)';
      c.fillText(String(f + 1).padStart(2, '0'), 0, 0);
      c.restore();
    }
  }

  function drawMarblePlat(c, p, tint){
    const pal = run.theme;
    const x0 = p.cx - p.w / 2, x1 = p.cx + p.w / 2, y1 = p.y, y0 = p.y - p.h;
    const r = Math.min(0.2, p.h * 0.5);
    const sh = c.createLinearGradient(0, y0, 0, y0 - 0.55);
    sh.addColorStop(0, 'rgba(20,6,36,.34)'); sh.addColorStop(1, 'rgba(20,6,36,0)');
    c.fillStyle = sh; c.fillRect(x0 + 0.2, y0 - 0.55, p.w - 0.4, 0.55);
    rrPath(c, x0, y0, p.w, p.h, r);
    const g = c.createLinearGradient(0, y1, 0, y0);
    if(tint === 'gold'){
      g.addColorStop(0, '#fff9e8'); g.addColorStop(0.45, '#ffe7bc'); g.addColorStop(0.8, '#e3b16c'); g.addColorStop(1, '#a8713c');
    } else {
      g.addColorStop(0, '#fff9fd'); g.addColorStop(0.45, '#f7dfee'); g.addColorStop(0.8, '#e0a6c0'); g.addColorStop(1, '#b96f97');
    }
    c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(255,226,160,.9)'; c.lineWidth = 0.045; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 0.035;
    c.beginPath(); c.moveTo(x0 + r + 0.05, y1 - 0.035); c.lineTo(x1 - r - 0.05, y1 - 0.035); c.stroke();
    c.fillStyle = tint === 'gold' ? 'rgba(150,90,50,.5)' : 'rgba(184,104,142,.55)';
    c.fillRect(x0 + r * 0.85, y0 + 0.035, p.w - r * 1.7, 0.05);
    const n = Math.max(2, Math.round(p.w / 0.62));
    for(let i = 0; i < n; i++){
      const lx = x0 + (i + 0.5) * (p.w / n);
      const tw = 0.7 + 0.3 * Math.sin(worldT * 3 + i * 1.3 + p.id);
      c.fillStyle = rgba(pal.accent, 0.45 + 0.4 * tw);
      c.beginPath(); c.arc(lx, y0 - 0.035, 0.045, 0, 6.2832); c.fill();
      c.fillStyle = rgba(pal.accent, 0.15 * tw);
      c.beginPath(); c.arc(lx, y0 - 0.035, 0.13, 0, 6.2832); c.fill();
    }
  }

  function drawPedestal(c, p){
    drawMarblePlat(c, p);
    const x0 = p.cx - p.w / 2, y1 = p.y;
    rrPath(c, x0 + 0.22, y1, p.w - 0.44, 0.085, 0.04);
    const pg = c.createLinearGradient(0, y1 + 0.085, 0, y1);
    pg.addColorStop(0, '#ffd9ea'); pg.addColorStop(1, '#f09cc2');
    c.fillStyle = pg; c.fill();
    c.strokeStyle = 'rgba(255,232,178,.95)'; c.lineWidth = 0.02; c.stroke();
    if(p.item && !p.item.used){
      const beamH = 1.9;
      const bg = c.createLinearGradient(0, y1 + 0.09, 0, y1 + 0.09 + beamH);
      const col = p.item.match ? '255,220,150' : '210,190,255';
      bg.addColorStop(0, 'rgba(' + col + ',.22)'); bg.addColorStop(1, 'rgba(' + col + ',0)');
      c.fillStyle = bg;
      c.beginPath();
      c.moveTo(p.cx - p.w * 0.32, y1 + 0.09); c.lineTo(p.cx + p.w * 0.32, y1 + 0.09);
      c.lineTo(p.cx + p.w * 0.42, y1 + 0.09 + beamH); c.lineTo(p.cx - p.w * 0.42, y1 + 0.09 + beamH);
      c.closePath(); c.fill();
      c.strokeStyle = p.item.match ? 'rgba(255,226,160,.85)' : 'rgba(230,220,255,.6)';
      c.lineWidth = 0.04; c.beginPath(); c.ellipse(p.cx, y1 + 0.1, p.w * 0.36, 0.09, 0, 0, 6.2832); c.stroke();
    } else {
      c.fillStyle = 'rgba(255,255,255,.6)';
      c.beginPath(); c.arc(p.cx, y1 + 0.2, 0.085, 0, 6.2832); c.fill();
      c.strokeStyle = '#c86a9a'; c.lineWidth = 0.032; c.lineCap = 'round';
      c.beginPath(); c.moveTo(p.cx - 0.035, y1 + 0.2); c.lineTo(p.cx - 0.005, y1 + 0.165); c.lineTo(p.cx + 0.045, y1 + 0.245); c.stroke();
      c.lineCap = 'butt';
    }
  }

  function drawCushion(c, p){
    const x0 = p.cx - p.w / 2, y1 = p.y, y0 = p.y - p.h;
    const sq = p.squash || 0;
    c.save();
    c.translate(p.cx, y0);
    c.scale(1 + sq * 0.16, 1 - sq * 0.34);
    c.translate(-p.cx, -y0);
    c.fillStyle = 'rgba(30,6,44,.3)';
    c.beginPath(); c.ellipse(p.cx, y0 - 0.02, p.w * 0.46, 0.1, 0, 0, 6.2832); c.fill();
    rrPath(c, x0, y0, p.w, p.h + 0.06, 0.2);
    const g = c.createLinearGradient(0, y1 + 0.06, 0, y0);
    g.addColorStop(0, '#ffd6e6'); g.addColorStop(0.35, '#ff8fb8'); g.addColorStop(0.75, '#d54f86'); g.addColorStop(1, '#9c2c60');
    c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(255,224,170,.95)'; c.lineWidth = 0.045; c.stroke();
    for(let i = -1; i <= 1; i++){
      const bx = p.cx + i * p.w * 0.26;
      c.fillStyle = 'rgba(255,236,244,.8)'; c.beginPath(); c.arc(bx, y1 - 0.02, 0.045, 0, 6.2832); c.fill();
      c.fillStyle = 'rgba(120,26,74,.5)'; c.beginPath(); c.arc(bx, y1 - 0.02, 0.022, 0, 6.2832); c.fill();
    }
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 0.05; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x0 + 0.25, y1 - 0.02); c.quadraticCurveTo(p.cx, y1 + 0.03, p.cx + p.w * 0.2, y1); c.stroke();
    c.strokeStyle = 'rgba(255,240,200,.9)'; c.lineWidth = 0.045;
    for(let k = 0; k < 2; k++){
      const cy = y1 - 0.12 - k * 0.13;
      c.beginPath(); c.moveTo(p.cx - 0.11, cy - 0.06); c.lineTo(p.cx, cy + 0.05); c.lineTo(p.cx + 0.11, cy - 0.06); c.stroke();
    }
    c.lineCap = 'butt';
    c.restore();
  }

  function drawMirror(c, p){
    const x0 = p.cx - p.w / 2, x1 = p.cx + p.w / 2, y1 = p.y, y0 = p.y - p.h;
    const solid = platSolid(p, worldT);
    const warn = mirrorWarn(p, worldT);
    if(!solid){
      rrPath(c, x0, y0, p.w, p.h, 0.1);
      c.strokeStyle = 'rgba(220,232,255,.28)'; c.lineWidth = 0.035; c.setLineDash([0.16, 0.14]); c.stroke(); c.setLineDash([]);
      return;
    }
    c.save();
    if(warn > 0) c.globalAlpha = 0.72 + 0.28 * Math.sin(worldT * 36);
    rrPath(c, x0, y0, p.w, p.h, 0.1);
    const g = c.createLinearGradient(x0, y1, x0 + p.w, y0);
    g.addColorStop(0, 'rgba(244,250,255,.92)'); g.addColorStop(0.45, 'rgba(196,214,255,.82)'); g.addColorStop(1, 'rgba(160,130,240,.85)');
    c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 0.04; c.stroke();
    c.save(); rrPath(c, x0, y0, p.w, p.h, 0.1); c.clip();
    c.fillStyle = 'rgba(255,255,255,.5)';
    c.beginPath(); c.moveTo(x0 + 0.2, y1); c.lineTo(x0 + 0.55, y1); c.lineTo(x0 + 0.15, y0); c.lineTo(x0 - 0.2, y0); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(x0 + 0.85, y1); c.lineTo(x0 + 1.0, y1); c.lineTo(x0 + 0.6, y0); c.lineTo(x0 + 0.45, y0); c.closePath(); c.fill();
    c.restore();
    drawSparkle(c, x1 - 0.2, y1 - 0.08, 0.09, '#ffffff', 0.85, worldT * 1.5);
    if(warn > 0){
      const left = p.vis - mod(worldT + p.phase, p.period);
      c.strokeStyle = 'rgba(255,140,170,' + (0.5 + 0.5 * warn).toFixed(2) + ')'; c.lineWidth = 0.055;
      c.beginPath(); c.arc(p.cx, p.y - p.h - 0.18, 0.15, Math.PI / 2, Math.PI / 2 - (left / p.vis) * 6.2832, true); c.stroke();
    }
    c.restore();
  }

  function drawMoving(c, p){
    drawMarblePlat(c, p);
    const x0 = p.cx - p.w / 2, x1 = p.cx + p.w / 2, ym = p.y - p.h / 2;
    const acc = run.theme.accent;
    const glow = c.createLinearGradient(x0 - 0.3, 0, x0 + 0.25, 0);
    glow.addColorStop(0, rgba(acc, 0)); glow.addColorStop(0.5, rgba(acc, 0.55)); glow.addColorStop(1, rgba(acc, 0));
    c.fillStyle = glow; c.fillRect(x0 - 0.3, p.y - p.h * 0.85, 0.55, p.h * 0.7);
    c.fillRect(x1 - 0.25, p.y - p.h * 0.85, 0.55, p.h * 0.7);
    const dir = Math.cos(worldT * (6.2832 / p.period) + p.phase) >= 0 ? 1 : -1;
    c.fillStyle = 'rgba(255,255,255,.9)';
    for(let k = 0; k < 2; k++){
      const ax = p.cx + dir * (k * 0.26 - 0.12);
      c.beginPath(); c.moveTo(ax - dir * 0.09, ym + 0.07); c.lineTo(ax + dir * 0.06, ym); c.lineTo(ax - dir * 0.09, ym - 0.07); c.closePath(); c.fill();
    }
  }

  function drawCatwalk(c, p){
    const x0 = p.cx - p.w / 2, x1 = p.cx + p.w / 2, y1 = p.y, y0 = p.y - p.h;
    c.fillStyle = 'rgba(24,6,44,.4)';
    c.beginPath(); c.ellipse(p.cx, y0 - 0.1, p.w * 0.52, 0.35, 0, 0, 6.2832); c.fill();
    rrPath(c, x0, y0, p.w, p.h, 0.22);
    const g = c.createLinearGradient(0, y1, 0, y0);
    g.addColorStop(0, '#fffafd'); g.addColorStop(0.4, '#f6d5ea'); g.addColorStop(0.78, '#c887b0'); g.addColorStop(1, '#8a4b7c');
    c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(255,224,158,.95)'; c.lineWidth = 0.06; c.stroke();
    c.fillStyle = 'rgba(255,224,158,.8)'; c.fillRect(x0 + 0.3, y1 - 0.2, p.w - 0.6, 0.045);
    c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(x0 + 0.3, y0 + 0.12, p.w - 0.6, 0.04);
    for(let i = -1; i <= 1; i++){
      const lx = p.cx + i * 4.2;
      c.save(); c.translate(lx, y1); c.scale(1, 0.3); c.translate(-lx, -y1);
      const pool = c.createRadialGradient(lx, y1, 0.1, lx, y1, 2.2);
      pool.addColorStop(0, 'rgba(255,246,212,.55)'); pool.addColorStop(0.5, 'rgba(255,210,236,.2)'); pool.addColorStop(1, 'rgba(255,210,236,0)');
      c.fillStyle = pool; c.beginPath(); c.arc(lx, y1, 2.2, 0, 6.2832); c.fill();
      c.restore();
    }
    for(let i = 0; i < 15; i++){
      const lx = x0 + 0.5 + i * ((p.w - 1.0) / 14);
      const tw = 0.5 + 0.5 * Math.sin(worldT * 3.2 + i * 0.9);
      c.fillStyle = 'rgba(255,236,180,' + (0.5 + 0.45 * tw).toFixed(2) + ')';
      c.beginPath(); c.arc(lx, y0 - 0.06, 0.07, 0, 6.2832); c.fill();
    }
  }

  function drawRunwayScenery(c, yBot, yTop){
    const yR = CFG.RUNWAY_Y;
    if(yR + 0.5 < yBot - 5 || yR - 5 > yTop + 4) return;
    for(let s = -1; s <= 1; s += 2){
      const px = s * 8.2;
      const pg = c.createLinearGradient(px - 0.3, 0, px + 0.3, 0);
      pg.addColorStop(0, '#ffe6ae'); pg.addColorStop(0.5, '#ffd08a'); pg.addColorStop(1, '#b97a44');
      rrPath(c, px - 0.26, yR, 0.52, 3.2, 0.12); c.fillStyle = pg; c.fill();
      c.strokeStyle = 'rgba(255,246,214,.9)'; c.lineWidth = 0.04; c.stroke();
      for(let k = 0; k < 4; k++){
        const ly = yR + 0.5 + k * 0.72;
        const tw = 0.6 + 0.4 * Math.sin(worldT * 2.6 + k + s);
        c.fillStyle = 'rgba(255,240,190,' + (0.3 + 0.55 * tw).toFixed(2) + ')';
        c.beginPath(); c.arc(px, ly, 0.1, 0, 6.2832); c.fill();
      }
      drawSparkle(c, px, yR + 3.4, 0.22, '#ffe9b0', 0.9, worldT * 0.8 + s);
    }
    if(state.name === 'runway' && runway.phase === 'grade') return;   // 등급 공개 중에는 마퀴를 가려 글자가 또렷하게
    c.save();
    c.translate(0, yR + 2.95);
    c.scale(1 / VIEW.S, -1 / VIEW.S);
    c.font = '900 30px Pretendard, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const tg = c.createLinearGradient(0, -20, 0, 20);
    tg.addColorStop(0, '#fff8dc'); tg.addColorStop(0.5, '#ffd98a'); tg.addColorStop(1, '#ff9ecb');
    c.fillStyle = tg;
    c.shadowColor = 'rgba(255,180,120,.85)'; c.shadowBlur = 16;
    c.fillText('✦ GRAND RUNWAY ✦', 0, 0);
    c.shadowBlur = 0;
    c.restore();
  }

  function drawPickup(c, it, p){
    const bob = Math.sin(worldT * 2.2 + it.phase) * 0.06;
    const bx = p.cx, by = p.y + 1.18 + bob;
    it.bubbleX = bx; it.bubbleY = by;
    const R = 0.5;
    const halo = c.createRadialGradient(bx, by, R * 0.5, bx, by, R * 2.2);
    if(it.match){
      halo.addColorStop(0, 'rgba(255,220,150,.55)'); halo.addColorStop(0.5, 'rgba(255,170,214,.24)'); halo.addColorStop(1, 'rgba(255,170,214,0)');
    } else {
      halo.addColorStop(0, 'rgba(196,180,255,.46)'); halo.addColorStop(0.5, 'rgba(160,140,250,.18)'); halo.addColorStop(1, 'rgba(160,140,250,0)');
    }
    c.fillStyle = halo; c.beginPath(); c.arc(bx, by, R * 2.2, 0, 6.2832); c.fill();
    const gl = c.createRadialGradient(bx - 0.16, by + 0.18, 0.04, bx, by, R);
    gl.addColorStop(0, 'rgba(255,255,255,.96)');
    gl.addColorStop(0.36, it.match ? 'rgba(255,238,212,.78)' : 'rgba(232,224,255,.78)');
    gl.addColorStop(1, it.match ? 'rgba(255,168,118,.5)' : 'rgba(138,118,240,.5)');
    c.fillStyle = gl; c.beginPath(); c.arc(bx, by, R, 0, 6.2832); c.fill();
    c.strokeStyle = it.match ? '#ffe2a0' : 'rgba(232,222,255,.92)';
    c.lineWidth = it.match ? 0.06 : 0.045;
    c.beginPath(); c.arc(bx, by, R, 0, 6.2832); c.stroke();
    c.save();
    c.beginPath(); c.arc(bx, by, R - 0.035, 0, 6.2832); c.clip();
    const prev = applyItemToAvatar(avatar, it);
    drawCharacter(c, bx, by - 0.37, 0.46, 1, { mode: 'idle', t: worldT * 0.9 + it.phase, grounded: false }, prev, { preview: true });
    c.restore();
    for(let i = 0; i < 3; i++){
      const a = worldT * 1.5 + i * 2.0944 + it.phase;
      drawSparkle(c, bx + Math.cos(a) * R * 1.25, by + Math.sin(a) * R * 1.25, 0.085, it.match ? '#fff0c0' : '#f1e9ff', 0.9, a);
    }
    if(it.match) drawSparkle(c, bx + R * 0.78, by + R * 0.78, 0.12, '#ffe08a', 1, worldT * 0.6);
  }

  function drawParticlesWorld(c){
    for(let i = 0; i < particles.length; i++){
      const p = particles[i];
      const k = clamp(p.life / p.max, 0, 1);
      if(p.type === 'spark'){
        drawSparkle(c, p.x, p.y, p.size * (0.6 + 0.4 * k), p.color, k, p.rot || 0);
      } else if(p.type === 'star'){
        c.save(); c.globalAlpha = k; c.fillStyle = p.color;
        starShape(c, p.x, p.y, p.size * (0.7 + 0.3 * k), p.rot || 0); c.fill();
        c.restore();
      } else if(p.type === 'ring'){
        const rr2 = p.size * (1 + (1 - k) * p.grow);
        c.save(); c.globalAlpha = k * 0.9; c.strokeStyle = p.color; c.lineWidth = 0.06 * (0.5 + k);
        c.beginPath(); c.arc(p.x, p.y, rr2, 0, 6.2832); c.stroke(); c.restore();
      } else if(p.type === 'confetti'){
        c.save(); c.globalAlpha = Math.min(1, k * 1.6); c.translate(p.x, p.y); c.rotate(p.rot || 0);
        c.fillStyle = p.color; c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        c.restore();
      } else if(p.type === 'dot'){
        c.save(); c.globalAlpha = k; c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.size, 0, 6.2832); c.fill(); c.restore();
      }
    }
  }

  function drawPlayerWorld(c){
    const pl = player;
    let mode = 'idle', runPhase = 0;
    if(state.name === 'runway' || state.name === 'victory'){
      if(state.name === 'runway' && runway.phase === 'walk' && runway.t > 0.35){ mode = 'walk'; runPhase = pl.walkPhase; }
    } else if(state.name === 'playing'){
      if(!pl.grounded) mode = pl.vy > 0.5 ? 'jump' : 'fall';
      else if(Math.abs(pl.vx) > 0.6){ mode = 'run'; runPhase = pl.walkPhase; }
    }
    const pose = { mode: mode, run: runPhase, t: worldT, grounded: pl.grounded, squash: pl.squash };
    if((state.name === 'runway' || state.name === 'victory') && pl.grounded){
      c.save();
      c.globalAlpha = 0.16;
      c.translate(0, 2 * (pl.y + 0.01));
      c.scale(1, -1);
      drawCharacter(c, pl.x, pl.y, 1, pl.facing, pose, avatar, { preview: true });
      c.restore();
    }
    drawCharacter(c, pl.x, pl.y, 1, pl.facing, pose, avatar, {});
    if(fx.equipFlash > 0 && state.name === 'playing'){
      const k = fx.equipFlash / 0.3;
      c.save(); c.globalAlpha = k * 0.8; c.strokeStyle = '#ffe6ae'; c.lineWidth = 0.06;
      c.beginPath(); c.arc(pl.x, pl.y + 0.8, 0.62 + (1 - k) * 0.5, 0, 6.2832); c.stroke(); c.restore();
    }
  }

  function drawWorld(c){
    const yBot = cam.y - 0.8, yTop = cam.y + VIEW.viewH + 0.8;
    drawFloorArches(c, yBot, yTop);
    drawRunwayScenery(c, yBot, yTop);
    for(let i = 0; i < WORLD.plats.length; i++){
      const p = WORLD.plats[i];
      if(p.y + 0.5 < yBot || p.y - 1.3 > yTop) continue;
      switch(p.kind){
        case 'pedestal': drawPedestal(c, p); break;
        case 'cushion': drawCushion(c, p); break;
        case 'mirror': drawMirror(c, p); break;
        case 'moving': drawMoving(c, p); break;
        case 'catwalk': drawCatwalk(c, p); break;
        case 'riser': drawMarblePlat(c, p, 'gold'); break;
        default: drawMarblePlat(c, p);
      }
    }
    for(let i = 0; i < WORLD.pickups.length; i++){
      const it = WORLD.pickups[i];
      if(it.used) continue;
      const p = WORLD.plats[it.plat];
      const by = p.y + 1.18;
      if(by + 1.3 < yBot || by - 1.5 > yTop) continue;
      drawPickup(c, it, p);
    }
    drawParticlesWorld(c);
    drawPlayerWorld(c);
  }

  // ===================================================================
  // 20. SCREEN OVERLAYS (labels · popups · flashes · grade splash)
  // ===================================================================
  function drawPickupLabels(c){
    if(state.name === 'title') return;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for(let i = 0; i < WORLD.pickups.length; i++){
      const it = WORLD.pickups[i];
      if(it.used) continue;
      const p = WORLD.plats[it.plat];
      const s = w2s(p.cx, p.y + 1.18);
      if(s.y < -40 || s.y > VIEW.h + 60) continue;
      const text = (it.match ? '✨ ' : '') + it.name;
      c.font = '800 11.5px Pretendard, -apple-system, sans-serif';
      const tw = c.measureText(text).width;
      const bx = s.x - tw / 2 - 8, by = s.y + VIEW.S * 0.5 + 5, bw = tw + 16, bh = 19;
      rrPath(c, bx, by, bw, bh, 9.5);
      c.fillStyle = it.match ? 'rgba(84,40,66,.86)' : 'rgba(34,18,62,.82)';
      c.fill();
      c.strokeStyle = it.match ? 'rgba(255,222,146,.9)' : 'rgba(216,204,255,.45)'; c.lineWidth = 1; c.stroke();
      c.fillStyle = it.match ? '#fff0c8' : '#ece4ff';
      c.fillText(text, s.x, by + bh / 2 + 0.6);
    }
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  }

  function drawPopupsScreen(c){
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for(let i = 0; i < popups.length; i++){
      const p = popups[i];
      const k = clamp(p.t / p.life, 0, 1);
      const s = w2s(p.x, p.y);
      const alpha = k < 0.15 ? k / 0.15 : clamp(1 - (k - 0.8) / 0.2, 0, 1);
      const sc = k < 0.12 ? 0.7 + k / 0.12 * 0.3 : 1;
      const fs = Math.max(12, VIEW.S * 0.38);
      c.save();
      c.globalAlpha = alpha;
      c.translate(s.x, s.y);
      c.scale(sc, sc);
      c.font = '900 ' + fs.toFixed(1) + 'px Pretendard, -apple-system, sans-serif';
      c.lineWidth = Math.max(3, fs * 0.22); c.strokeStyle = 'rgba(34,10,50,.8)'; c.lineJoin = 'round';
      c.strokeText(p.text, 0, 0);
      c.fillStyle = p.color; c.fillText(p.text, 0, 0);
      c.restore();
    }
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  }

  function drawFlashesScreen(c, W, H){
    if(!flashes.length) return;
    c.save();
    c.globalCompositeOperation = 'lighter';
    for(let i = 0; i < flashes.length; i++){
      const f = flashes[i];
      const k = clamp(f.life / f.max, 0, 1);
      const a = Math.pow(k, 1.4);
      const r = f.r * (1.25 - k * 0.25);
      const g = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, r * 1.8);
      g.addColorStop(0, 'rgba(255,255,255,' + (0.85 * a).toFixed(3) + ')');
      g.addColorStop(0.28, 'rgba(255,240,250,' + (0.45 * a).toFixed(3) + ')');
      g.addColorStop(0.6, 'rgba(255,206,236,' + (0.18 * a).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,206,236,0)');
      c.fillStyle = g; c.beginPath(); c.arc(f.x, f.y, r * 1.8, 0, 6.2832); c.fill();
      c.strokeStyle = 'rgba(255,255,255,' + (0.7 * a).toFixed(3) + ')';
      c.lineWidth = 2.2; c.lineCap = 'round';
      for(let j = 0; j < 4; j++){
        const ang = f.rot + j * Math.PI / 2;
        c.beginPath();
        c.moveTo(f.x + Math.cos(ang) * r * 0.5, f.y + Math.sin(ang) * r * 0.5);
        c.lineTo(f.x + Math.cos(ang) * r * 1.7, f.y + Math.sin(ang) * r * 1.7);
        c.stroke();
      }
      c.lineCap = 'butt';
    }
    c.restore();
  }

  function drawGradeSplash(c, W, H){
    if(state.name !== 'runway' || runway.phase !== 'grade') return;
    const t = runway.t;
    const k = clamp(t / 1.35, 0, 1);
    const pop = k < 0.18 ? 0.4 + (k / 0.18) * 0.75 : 1.0 + (k - 0.18) * 0.05;
    const cx = W / 2, cy = H * 0.50;
    const R0 = Math.max(W, H);
    c.save();
    c.translate(cx, cy);
    c.save();
    c.rotate(worldT * 0.45);
    for(let i = 0; i < 18; i++){
      c.save(); c.rotate(i * 6.2832 / 18);
      const rg = c.createLinearGradient(0, 0, R0 * 0.58, 0);
      rg.addColorStop(0, 'rgba(255,230,170,.32)'); rg.addColorStop(1, 'rgba(255,210,240,0)');
      c.fillStyle = rg;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(R0 * 0.64, -R0 * 0.032); c.lineTo(R0 * 0.64, R0 * 0.032); c.closePath(); c.fill();
      c.restore();
    }
    c.restore();
    const gg = c.createRadialGradient(0, 0, 4, 0, 0, H * 0.44);
    gg.addColorStop(0, 'rgba(255,235,200,.5)'); gg.addColorStop(0.5, 'rgba(255,170,215,.22)'); gg.addColorStop(1, 'rgba(255,170,215,0)');
    c.fillStyle = gg; c.beginPath(); c.arc(0, 0, H * 0.44, 0, 6.2832); c.fill();
    c.scale(pop, pop);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 ' + Math.round(H * 0.085) + 'px Pretendard, sans-serif';
    c.lineWidth = Math.max(3, H * 0.02); c.strokeStyle = 'rgba(58,18,64,.8)'; c.lineJoin = 'round';
    c.strokeText('등급 공개!', 0, -H * 0.215);
    c.fillStyle = '#fff2f8'; c.fillText('등급 공개!', 0, -H * 0.215);
    const letter = run.grade;
    const fs = Math.round(H * 0.36);
    c.font = '900 ' + fs + 'px Pretendard, sans-serif';
    c.lineWidth = Math.max(4, fs * 0.07); c.strokeStyle = 'rgba(58,18,64,.85)';
    c.strokeText(letter, 0, 0);
    const lg = c.createLinearGradient(0, -fs * 0.45, 0, fs * 0.45);
    if(letter === 'S'){ lg.addColorStop(0, '#fffbe6'); lg.addColorStop(0.45, '#ffd98a'); lg.addColorStop(1, '#ff8fae'); }
    else if(letter === 'A'){ lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.5, '#ffc0e0'); lg.addColorStop(1, '#b99aff'); }
    else { lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.55, '#f2dcf2'); lg.addColorStop(1, '#bfa0d6'); }
    c.fillStyle = lg; c.fillText(letter, 0, 0);
    c.font = '800 ' + Math.round(H * 0.052) + 'px Pretendard, sans-serif';
    c.lineWidth = Math.max(3, H * 0.016); c.strokeStyle = 'rgba(58,18,64,.8)';
    c.strokeText(run.gradeSub, 0, H * 0.265);
    c.fillStyle = '#fff2f8'; c.fillText(run.gradeSub, 0, H * 0.265);
    c.restore();
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  }

  // ===================================================================
  // 21. RENDER MAIN
  // ===================================================================
  function render(){
    const W = VIEW.w, H = VIEW.h, S = VIEW.S;
    const c = ctx;
    c.setTransform(VIEW.dpr, 0, 0, VIEW.dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    drawBackdrop(c, W, H);
    c.save();
    c.translate(W / 2, H);
    c.scale(S, -S);
    c.translate(-cam.x, -cam.y);
    drawWorld(c);
    c.restore();
    drawPickupLabels(c);
    drawPopupsScreen(c);
    drawFlashesScreen(c, W, H);
    drawGradeSplash(c, W, H);
    if(fx.equipFlash > 0 && state.name === 'playing'){
      c.fillStyle = 'rgba(255,236,240,' + (fx.equipFlash * 0.5).toFixed(3) + ')';
      c.fillRect(0, 0, W, H);
    }
  }

  // ===================================================================
  // 22. INPUT — Touch Events + Pointer Events 이중 바인딩 (+ click 폴백)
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
    input.jx = clamp(dx / JOY_R, -1, 1);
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
  let jumpPtrId = null, jumpTouchId = null, jumpHeld = false, jumpGestureAt = -9999, jumpClickTimer = 0;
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
  // 23. BUTTON WIRING
  // ===================================================================
  let tapGuardUntil = 0;
  bindTap(menuBtn, function(){ Sound.init(); Sound.ui(); openPause(); });
  bindTap(btnResume, function(){ Sound.init(); Sound.ui(); closePause(); });
  bindTap(btnRestart, function(){ Sound.init(); Sound.ui(); startRun(); });
  bindTap(btnExit, function(){ Sound.ui(); exitGame(); });
  bindTap(btnStart, function(){ if(!booted){ showFatal('게임을 준비하지 못했어요.'); return; } Sound.init(); Sound.ui(); startRun(); });
  bindTap(btnRetry, function(){ Sound.init(); Sound.ui(); startRun(); });
  bindTap(btnTitle, function(){ Sound.ui(); toTitle(); });
  bindTap(btnSaveAvatar, function(){ saveAvatarToHub(); });
  bindTap(btnSound, function(){ Sound.init(); saved.muted = !saved.muted; Sound.setMuted(saved.muted); store.set(KEYS.muted, saved.muted ? '1' : '0'); updateSoundBtn(); });
  bindTap(orientBtn, function(){
    orientPref = ORIENT.land ? 'port' : 'land';
    store.set(KEYS.orient, orientPref);
    Sound.init(); Sound.ui();
    onResize();
    // 무대가 회전하면 손룢 뒤에 따라오는 합성 click 이 다른 버튼(≡ 등)에 닿으므로 잠시 막는다
    tapGuardUntil = jumpNow() + 380;
    try { if(window.parent) window.parent.postMessage({ type: 'pb_orient', mode: orientPref }, '*'); } catch(e){}
  });

  window.addEventListener('message', function(ev){
    const d = ev && ev.data;
    if(!d || typeof d !== 'object') return;
    if(d.type === 'pb_avatar' && d.avatar){
      baseAvatar = avNormalize(d.avatar);
      if(state.name === 'title') avatar = avNormalize(baseAvatar);
    } else if(d.type === 'pb_orient' && (d.mode === 'land' || d.mode === 'port')){
      orientPref = d.mode; onResize();
    }
  });

  // ===================================================================
  // 24. LOOP / RESIZE / DEBUG API / BOOT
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
    try { joyReset(); jumpRelease(); } catch(e){}
    updateCamera(0, true);
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', function(){ setTimeout(onResize, 80); setTimeout(onResize, 320); });
  document.addEventListener('visibilitychange', function(){ if(document.hidden && state.name === 'playing' && !paused && booted) openPause(); });

  window.__fashion = {
    info: function(){
      const dots = progDotsEl.children;
      let dotsOn = 0;
      for(let i = 0; i < dots.length; i++) if(dots[i].classList.contains('on')) dotsOn++;
      return {
        state: state.name, paused: paused, frozen: frozen, time: run.time, worldT: worldT,
        score: run.score, matches: run.matches, picked: run.picked, floor: run.floor, grade: run.grade, gradeSub: run.gradeSub,
        newBest: run.newBest, savedAvatar: run.savedAvatar, falls: run.falls, jumps: run.jumps,
        theme: { id: run.theme.id, name: run.theme.name, emoji: run.theme.emoji },
        avatar: Object.assign({}, avatar), baseAvatar: Object.assign({}, baseAvatar),
        player: { x: player.x, y: player.y, vx: player.vx, vy: player.vy, grounded: player.grounded, facing: player.facing,
          groundKind: player.groundRef ? player.groundRef.kind : null, squash: player.squash, invuln: player.invuln, walkPhase: player.walkPhase },
        lastSafe: { x: lastSafe.x, y: lastSafe.y, platKind: lastSafe.plat ? lastSafe.plat.kind : null },
        input: { jx: input.jx, testX: input.hasTest ? input.testX : null, jumpBuf: jumpBuf, coyote: coyote },
        cam: { x: cam.x, y: cam.y },
        orient: { land: ORIENT.land, rot: ORIENT.rot, w: ORIENT.w, h: ORIENT.h, vw: ORIENT.vw, vh: ORIENT.vh },
        view: { S: VIEW.S, w: VIEW.w, h: VIEW.h, viewH: VIEW.viewH, viewW: VIEW.viewW, dpr: VIEW.dpr },
        hud: { floor: floorNumEl.textContent, best: bestNumEl.textContent, themeEmoji: themeEmojiEl.textContent, themeName: themeNameEl.textContent, score: scoreNumEl.textContent, prog: progFillEl.style.width, dotsOn: dotsOn },
        banner: bannerEl.classList.contains('show') ? { tag: bannerTagEl.textContent, name: bannerNameEl.textContent, sub: bannerSubEl.textContent } : null,
        scorePop: scorePopEl.classList.contains('show') ? scorePopEl.textContent : '',
        popups: popups.map(function(p){ return p.text; }),
        flashes: flashes.length, particles: particles.length,
        runway: { active: runway.active, phase: runway.phase, t: runway.t, targetX: runway.targetX, walkDur: runway.walkDur },
        victoryOpen: !victoryEl.classList.contains('hidden'),
        victory: { grade: gradeLetterEl.textContent, sub: gradeSubEl.textContent, theme: vThemeEl.textContent, score: vScoreEl.textContent, match: vMatchEl.textContent, items: vItemsEl.textContent, best: vBestEl.textContent, newBest: !vNewEl.hidden, outfit: vOutfitEl.textContent, saveLabel: btnSaveAvatar.textContent, savedClass: btnSaveAvatar.classList.contains('saved') },
        pauseOpen: !pauseEl.classList.contains('hidden'),
        best: Object.assign({}, saved.best), bestStored: store.get(KEYS.best), avatarStored: store.get(KEYS.avatar),
        muted: Sound.isMuted(), sfxCalls: Sound.calls(), audioReady: Sound.audioReady(),
        booted: booted, renderer: 'canvas2d', webgl: false, three: null
      };
    },
    world: function(){
      return {
        themes: THEMES.map(function(t){ return { id: t.id, name: t.name, emoji: t.emoji, items: Object.keys(t.items).map(function(k){ return { cat: k, name: t.items[k].name }; }) }; }),
        plats: WORLD.plats.map(function(p){ return { id: p.id, kind: p.kind, x: p.x, cx: p.cx, y: p.y, w: p.w, h: p.h, floor: p.floor, side: p.side || 0, solid: platSolid(p, worldT), solidLeft: p.kind === 'mirror' ? Math.max(0, p.vis - mod(worldT + p.phase, p.period)) : 999, vel: p.kind === 'moving' ? p.amp * (6.2832 / p.period) * Math.cos(worldT * (6.2832 / p.period) + p.phase) : 0, hasItem: !!p.item, itemUsed: p.item ? !!p.item.used : false }; }),
        pickups: WORLD.pickups.map(function(it){ return { floor: it.floor, side: it.side, cat: it.cat, name: it.name, themeId: it.themeId, match: it.match, used: it.used, x: WORLD.plats[it.plat].cx, y: WORLD.plats[it.plat].y + 1.18, platId: it.plat }; }),
        catwalkY: CFG.RUNWAY_Y
      };
    },
    platAt: function(kind, floor){ for(let i = 0; i < WORLD.plats.length; i++){ const p = WORLD.plats[i]; if(p.kind === kind && p.floor === floor) return { id: p.id, kind: p.kind, cx: p.cx, x: p.x, y: p.y, w: p.w, h: p.h }; } return null; },
    advance: function(sec, fps){ const h = 1 / (fps || 60); const n = Math.max(1, Math.round(sec / h)); for(let i = 0; i < n; i++) tick(h); render(); },
    render: render,
    teleport: function(x, y, vx, vy){
      player.x = x; player.y = (y === undefined ? 0 : y); player.vx = vx || 0; player.vy = vy || 0;
      player.grounded = false; player.groundRef = null; player.squash = 0;
      cam.y = Math.max(camMinY(), player.y - VIEW.viewH * camRatio());
    },
    standOn: function(floor, side){
      const f = clamp((floor | 0) - 1, 0, CFG.FLOORS - 1);
      const sd = (side === 'R' || side === 1 || side === 'right') ? 1 : -1;
      let p = null;
      for(let i = 0; i < WORLD.plats.length; i++){ const q = WORLD.plats[i]; if(q.kind === 'pedestal' && q.floor === f && q.side === sd){ p = q; break; } }
      if(!p) return null;
      player.x = p.cx; player.y = p.y + 0.18; player.vx = 0; player.vy = -1.5; player.grounded = false; player.groundRef = null; player.squash = 0;
      cam.y = Math.max(camMinY(), player.y - VIEW.viewH * camRatio());
      updateCamera(0, true);
      return { x: p.cx, y: p.y };
    },
    forceInput: function(x){ input.hasTest = true; input.testX = x; },
    clearInput: function(){ input.hasTest = false; input.testX = 0; input.jx = 0; },
    jump: function(){ queueJump(); },
    start: function(themeId){ startRun(themeId); },
    toTitle: toTitle,
    openPause: openPause, closePause: closePause, exit: exitGame,
    gotoRunway: function(){
      if(state.name !== 'playing') return state.name;
      player.x = clamp(player.x, -6, 6); player.y = CFG.RUNWAY_Y + 0.25; player.vx = 0; player.vy = -2;
      player.grounded = false; player.groundRef = null;
      lastSafe.x = player.x; lastSafe.y = CFG.RUNWAY_Y; lastSafe.plat = WORLD.catwalk;
      cam.y = CFG.RUNWAY_Y - VIEW.viewH * 0.34; cam.x = 0;
      for(let i = 0; i < 40 && state.name === 'playing'; i++) tick(1 / 60);
      render();
      return state.name;
    },
    skipRunway: function(){
      let guard = 0;
      while(state.name === 'runway' && guard++ < 800){ updateRunway(1 / 30); }
      updateCamera(0, true); updateHud(); updateProg(); render();
      return state.name;
    },
    equip: function(floor, side){
      const f = clamp((floor | 0) - 1, 0, CFG.FLOORS - 1);
      const sd = (side === 'R' || side === 1) ? 1 : -1;
      for(let i = 0; i < WORLD.pickups.length; i++){
        const it = WORLD.pickups[i];
        if(it.floor === f && it.side === sd && !it.used){
          const p = WORLD.plats[it.plat];
          equipItem(it, p.cx, p.y + 1.18);
          updateCamera(0, true); render();
          return it.name;
        }
      }
      return null;
    },
    setAvatar: function(a){ baseAvatar = avNormalize(a); avatar = avNormalize(baseAvatar); render(); },
    setMuted: function(m){ saved.muted = !!m; Sound.setMuted(saved.muted); store.set(KEYS.muted, m ? '1' : '0'); updateSoundBtn(); },
    setFrozen: function(f){ frozen = !!f; lastNow = 0; },
    clearBest: function(){ saved.best = { score: 0, matches: 0, grade: '', theme: '', picked: 0 }; saveBest(); refreshTitleBadge(); updateHud(); },
    state: state, run: run, player: player, orient: ORIENT, view: VIEW, cam: cam, worldData: WORLD, cfg: CFG, runway: runway, themes: THEMES, saved: saved
  };

  try {
    loadSaved();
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
