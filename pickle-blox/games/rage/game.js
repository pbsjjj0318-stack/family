'use strict';
/* =====================================================================
   함정 지옥 타워 (RAGE TRAP TOWER) — 100% HTML5 Canvas 2D (getContext('2d'))
   24개 층 수제 함정 오비 타워 · WebGL 없음 · Three.js 없음 · 외부 요청 없음
   피클 블록스 허브(pb_avatar / pb_exit / pb_orient) 호환
   ===================================================================== */
(function(){
  // ===================================================================
  // 1. CONFIG / CONSTANTS
  // ===================================================================
  const CFG = {
    FLOOR_H: 300, N_FLOORS: 24, SUMMIT: 23,
    VIEW_H: 440, MIN_VIEW_W: 560, WALL: 280,
    MOVE: 260, ACCEL: 3200, FRICTION: 3400, AIR_ACCEL: 2600, AIR_DRAG: 520,
    ICE_ACCEL: 780, ICE_FRICTION: 360,
    GRAV: 1900, JUMP_V: 660, MAX_FALL: 1350,
    COYOTE: 0.10, BUFFER: 0.12,
    PW: 24, PH: 42, HW: 12,
    KILL_DROP: 165, STEP: 1 / 120,
    DEATH_TIME: 0.55
  };
  const TITLE_CAM_Y = -(5 * CFG.FLOOR_H) - 150;          // 타이틀 쇼케이스(6층 회전 바)
  const TOP_CAM_Y = -(CFG.SUMMIT * CFG.FLOOR_H) - 170;
  const BOT_CAM_Y = 70;
  const SHOWCASE = { x: -60, y: -(5 * CFG.FLOOR_H) - 85 }; // 6층 s1 발판 위

  const K_BEST = 'pb_rage_best', K_MODE = 'pb_rage_mode', K_MUTED = 'pb_rage_muted', K_ORIENT = 'rage_orient', K_AVATAR = 'pb_avatar';
  const MODES = ['easy', 'challenge', 'hell'];
  const CP_CHALLENGE = [0, 4, 9, 14, 19, 23];            // 1·5·10·15·20·24층
  const MODE_LABEL = { easy: '쉬움', challenge: '도전', hell: '지옥' };
  const MODE_DESC = {
    easy: '매 층 체크포인트 — 떨어져도 그 층에서 다시!',
    challenge: '체크포인트는 5·10·15·20층 — 배짱으로 버텨라!',
    hell: '💀 체크포인트 없음 — 떨어지면 1층부터 다시!'
  };

  // ===================================================================
  // 2. UTILITIES
  // ===================================================================
  function clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t){ return a + (b - a) * t; }
  function easeOutBack(t){ const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  function hash(n){ const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function pick(arr, seed){ const r = (seed === undefined) ? Math.random() : hash(seed); return arr[Math.floor(r * arr.length) % arr.length]; }
  function fmtTime(ms){
    if (ms == null || !isFinite(ms)) return '--:--.-';
    const t = Math.max(0, ms);
    const m = Math.floor(t / 60000), s = Math.floor((t % 60000) / 1000), d = Math.floor((t % 1000) / 100);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + d;
  }
  function mkCanvas(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function rrPath(g, x, y, w, h, r){
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function hexRgb(hex){
    if (typeof hex !== 'string') return [120, 120, 130];
    let h = hex.charAt(0) === '#' ? hex.slice(1) : hex;
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16);
    if (isNaN(n)) return [120, 120, 130];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function shadeHex(hex, amt){
    const c = hexRgb(hex);
    const t = amt < 0 ? 0 : 255, k = Math.abs(amt);
    const o = [c[0] + (t - c[0]) * k, c[1] + (t - c[1]) * k, c[2] + (t - c[2]) * k];
    function hh(v){ const s = clamp(Math.round(v), 0, 255).toString(16); return s.length < 2 ? '0' + s : s; }
    return '#' + hh(o[0]) + hh(o[1]) + hh(o[2]);
  }
  function rgba(hex, a){ const c = hexRgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  const $ = (id) => document.getElementById(id);
  const canvas = $('c');
  const g = canvas.getContext('2d');

  // ===================================================================
  // 3. AVATAR (pb_avatar 공용 규격 — 같은 id/색상 체계, 누락 필드는 기본값)
  // ===================================================================
  const AV_HAIRS = ['short', 'spiky', 'long', 'ponytail', 'parted', 'beanie'];
  const AV_FACES = ['smile', 'wink', 'confident', 'cool', 'cute', 'surprised'];
  const AV_ACCS = ['none', 'scarf', 'sunglasses', 'crown', 'wizard', 'cap', 'cat', 'wings', 'backpack'];
  const AV_TOPS = ['check', 'hoodie', 'rider', 'tee', 'armor', 'tunic'];
  const AV_BOTTOMS = ['jeans', 'cargo', 'shorts', 'slacks', 'training'];
  const AV_SHOES = ['sneakers', 'boots', 'running', 'sandals'];
  const AV_DEFAULT = {
    skin: '#f0c6a2', hair: 'short', hairColor: '#4a2f20', face: 'smile', acc: 'none',
    top: 'check', topColor: '#2f6f9e', bottom: 'jeans', bottomColor: '#33476b', shoes: 'sneakers', shoeColor: '#f1f3f6'
  };
  function normHex(v, def){
    if (typeof v !== 'string') return def;
    let h = v.trim();
    if (/^#[0-9a-fA-F]{3}$/.test(h)) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
    if (/^#[0-9a-fA-F]{6}$/.test(h)) return h.toLowerCase();
    return def;
  }
  function normAvatar(raw){
    const r = (raw && typeof raw === 'object') ? raw : {};
    return {
      skin: normHex(r.skin, AV_DEFAULT.skin),
      hairColor: normHex(r.hairColor, AV_DEFAULT.hairColor),
      topColor: normHex(r.topColor, AV_DEFAULT.topColor),
      bottomColor: normHex(r.bottomColor, AV_DEFAULT.bottomColor),
      shoeColor: normHex(r.shoeColor, AV_DEFAULT.shoeColor),
      hair: AV_HAIRS.indexOf(r.hair) >= 0 ? r.hair : AV_DEFAULT.hair,
      face: AV_FACES.indexOf(r.face) >= 0 ? r.face : AV_DEFAULT.face,
      acc: AV_ACCS.indexOf(r.acc) >= 0 ? r.acc : AV_DEFAULT.acc,
      top: AV_TOPS.indexOf(r.top) >= 0 ? r.top : AV_DEFAULT.top,
      bottom: AV_BOTTOMS.indexOf(r.bottom) >= 0 ? r.bottom : AV_DEFAULT.bottom,
      shoes: AV_SHOES.indexOf(r.shoes) >= 0 ? r.shoes : AV_DEFAULT.shoes
    };
  }
  function loadAvatar(){
    try { const raw = localStorage.getItem(K_AVATAR); return normAvatar(raw ? JSON.parse(raw) : null); }
    catch (e) { return normAvatar(null); }
  }
  let avatar = loadAvatar();

  /* 블록 아바타 그리기 — 발밑 (x, y) 기준, 위쪽이 -y, 총 높이 약 46 유닛 (월드 단위) */
  function drawAvatar(ctx, av, x, y, facing, pose){
    pose = pose || {};
    const t = pose.t || 0;
    const walk = pose.walk || 0, moving = !!pose.moving, onG = pose.onGround !== false;
    const vy = pose.vy || 0;
    const skin = av.skin, skinD = shadeHex(skin, -0.16), skinL = shadeHex(skin, 0.12);
    const hair = av.hairColor, hairD = shadeHex(hair, -0.24), hairL = shadeHex(hair, 0.2);
    const top = av.topColor, topD = shadeHex(top, -0.26), topL = shadeHex(top, 0.2);
    const bot = av.bottomColor, botD = shadeHex(bot, -0.24), botL = shadeHex(bot, 0.18);
    const shoe = av.shoeColor, shoeD = shadeHex(shoe, -0.26), shoeL = shadeHex(shoe, 0.2);
    const eye = '#1c141d';
    const R = (x0, y0, w, h, r, fill) => {
      rrPath(ctx, x0, y0, w, h, r);
      ctx.fillStyle = fill; ctx.fill();
    };

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    const sq = pose.squash || 0;
    if (sq) ctx.scale(1 + sq * 0.16, 1 - sq * 0.16);
    if (pose.tumble){ ctx.translate(0, -22); ctx.rotate(pose.tumble); ctx.translate(0, 22); }

    // ---------- 뒤쪽: 날개 / 가방 / 뒷머리 ----------
    if (av.acc === 'wings'){
      const flap = Math.sin(t * 5) * 0.22;
      for (let i = 0; i < 3; i++){
        ctx.save();
        ctx.translate(-6.5, -28 + i * 4.2);
        ctx.rotate(-0.7 - i * 0.42 + flap * (1 - i * 0.25));
        ctx.fillStyle = i === 0 ? '#ffffff' : (i === 1 ? '#e3edff' : '#cbd9fa');
        rrPath(ctx, -20 + i * 1.5, -3.2, 20 - i * 1.5, 6.6 - i * 0.7, 3.1);
        ctx.fill();
        ctx.restore();
      }
    }
    if (av.acc === 'backpack'){
      R(-19.6, -27, 10, 15, 3, '#6b4b2d');
      R(-19.2, -26.6, 9.4, 4.4, 2, '#8a6844');
      R(-18.6, -20.6, 7, 5.6, 1.6, '#85623d');
      R(-15.6, -29.6, 3.2, 3.4, 1.2, '#4a3320');
      R(-18.2, -17.6, 5.5, 1.6, 0.8, '#4a3320');
      R(-12.6, -18.6, 1.4, 1.8, 0.6, '#d9b36a');
    }
    if (av.hair === 'long'){ R(-13.6, -45, 5.4, 20, 2.4, hairD); }
    if (av.hair === 'ponytail'){
      const sw = Math.sin(t * 4 + (moving ? walk * 2 : 0)) * 1.7;
      ctx.fillStyle = hairD;
      ctx.beginPath();
      ctx.moveTo(-8.6, -42.5);
      ctx.quadraticCurveTo(-17.5 + sw, -39, -15.2 + sw * 1.7, -25.5);
      ctx.quadraticCurveTo(-11.6 + sw, -30, -9.2, -36.5);
      ctx.closePath(); ctx.fill();
      R(-12.4, -42.6, 4.0, 2.8, 1.2, '#e6c15a');
    }

    // ---------- 다리 / 신발 ----------
    function drawLeg(side, ang){
      ctx.save();
      ctx.translate(side * 4.4, -13);
      ctx.rotate(ang);
      const lx = -3.9, lw = 7.8;
      if (av.bottom === 'shorts'){
        R(lx, 0, lw, 6.8, 1.6, bot);
        ctx.fillStyle = botL; ctx.fillRect(lx, 5.3, lw, 1.5);
        R(lx + 0.5, 6.8, lw - 1, 3.6, 1, skin);
      } else {
        R(lx, 0, lw, 10.6, 1.8, bot);
        ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(lx + lw - 2, 1, 2, 9);
        ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.fillRect(lx + 0.8, 1, 1.6, 8.8);
        if (av.bottom === 'jeans'){
          ctx.fillStyle = botL; ctx.fillRect(-0.45, 0.4, 0.9, 9);
          ctx.fillStyle = botD; ctx.fillRect(lx + 0.2, 9.2, lw - 0.4, 1.2);
        } else if (av.bottom === 'cargo'){
          const px = side > 0 ? lx + lw - 3.3 : lx + 0.3;
          R(px, 4.4, 3, 3.9, 0.8, botD);
          ctx.fillStyle = botL; ctx.fillRect(px, 4.4, 3, 0.9);
        } else if (av.bottom === 'slacks'){
          ctx.fillStyle = botL; ctx.fillRect(-0.4, 0.5, 0.8, 9);
          ctx.fillStyle = botD; ctx.fillRect(lx, 9.4, lw, 1.3);
        } else if (av.bottom === 'training'){
          ctx.fillStyle = '#f1e9d8'; ctx.fillRect(side > 0 ? lx + lw - 1.9 : lx + 0.4, 0.5, 1.5, 9.8);
        }
      }
      const sh = av.shoes;
      if (sh === 'boots'){
        R(lx - 0.4, 3.2, lw + 0.8, 8.6, 1.4, shoe);
        ctx.fillStyle = shoeL; ctx.fillRect(lx - 0.4, 3.2, lw + 0.8, 1.3);
        R(lx - 0.7, 10.4, lw + 2.3, 2.8, 1.2, shoeD);
      } else if (sh === 'sandals'){
        R(lx + 0.1, 8.8, lw + 1.4, 3.8, 1.2, skin);
        ctx.fillStyle = shoe; ctx.fillRect(lx - 0.3, 12.1, lw + 2.1, 1.6);
        ctx.fillRect(lx - 0.3, 9.3, lw + 1.8, 1.4);
      } else {
        R(lx - 0.3, 9.2, lw + 1.7, 3.5, 1.3, shoe);
        ctx.fillStyle = shoeL; ctx.fillRect(lx, 9.2, lw + 0.6, 0.9);
        ctx.fillStyle = sh === 'running' ? '#f4f1e8' : '#f2f3f5';
        ctx.fillRect(lx - 0.3, 11.9, lw + 1.8, 1.1);
        if (sh === 'running'){ ctx.fillStyle = '#ffffff'; ctx.fillRect(side > 0 ? lx + lw - 2.8 : lx + 0.7, 9.8, 1.6, 2.0); }
        if (sh === 'sneakers'){ ctx.fillStyle = shoeD; ctx.fillRect(lx + lw * 0.42, 10.3, 0.8, 1.6); }
      }
      ctx.restore();
    }
    let legB = 0, legF = 0, armB = 0, armF = 0;
    if (!onG){
      if (vy < 0){ legB = 0.45; legF = -0.55; armB = 2.25; armF = -2.25; }
      else { const fl = Math.sin(t * 16) * 0.18; legB = 0.28 + fl; legF = -0.24 - fl; armB = 2.7 + fl; armF = -2.7 + fl; }
    } else if (moving){
      const s = Math.sin(walk);
      legB = s * 0.5; legF = -s * 0.5; armB = -s * 0.55; armF = s * 0.55;
    } else {
      legB = 0.03; legF = -0.03; armB = 0.1; armF = -0.1;
      armB += Math.sin(t * 2.2) * 0.03; armF -= Math.sin(t * 2.2) * 0.03;
    }
    drawLeg(-1, legB);
    drawLeg(1, legF);

    // ---------- 튜닉 치마(다리 위 덮개) ----------
    if (av.top === 'tunic'){
      ctx.beginPath(); ctx.moveTo(-10, -14.5); ctx.lineTo(-13.2, -4.6); ctx.lineTo(13.2, -4.6); ctx.lineTo(10, -14.5); ctx.closePath();
      ctx.fillStyle = top; ctx.fill();
      ctx.fillStyle = topD; ctx.fillRect(-13.2, -6.3, 26.4, 1.7);
    }

    // ---------- 몸통 ----------
    if (av.top === 'hoodie'){ R(-9.2, -31.8, 18.4, 7.4, 3, topD); }
    R(-10, -28, 20, 15, 2.2, top);
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(-9, -27.2, 5.6, 13.4);
    ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(6.2, -27.2, 3.2, 13.4);
    if (av.top === 'check'){
      ctx.fillStyle = topL;
      ctx.fillRect(-4.8, -27.6, 1.7, 14.2); ctx.fillRect(3.1, -27.6, 1.7, 14.2);
      ctx.fillRect(-9.6, -22.4, 19.2, 1.5); ctx.fillRect(-9.6, -17.4, 19.2, 1.5);
      ctx.fillStyle = topD; ctx.beginPath(); ctx.moveTo(-3.6, -28); ctx.lineTo(0, -24.6); ctx.lineTo(3.6, -28); ctx.closePath(); ctx.fill();
    } else if (av.top === 'hoodie'){
      R(-6.4, -20.4, 12.8, 6.2, 1.6, topD);
      ctx.fillStyle = '#f4efe2'; ctx.fillRect(-3.0, -27.4, 0.9, 6.4); ctx.fillRect(2.1, -27.4, 0.9, 6.4);
      ctx.fillStyle = topD; ctx.fillRect(-10, -15.2, 20, 2.2);
      ctx.fillStyle = topL; ctx.fillRect(-9.6, -28, 19.2, 1.2);
    } else if (av.top === 'rider'){
      ctx.fillStyle = '#e6dfd0'; ctx.fillRect(-0.45, -27.6, 0.9, 14.4);
      ctx.fillStyle = topD;
      ctx.beginPath(); ctx.moveTo(-10, -28); ctx.lineTo(-3.2, -28); ctx.lineTo(-8.4, -23.4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(10, -28); ctx.lineTo(3.2, -28); ctx.lineTo(8.4, -23.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = topD; ctx.fillRect(-10, -15.4, 20, 2.4);
      ctx.fillStyle = '#d6b05d'; ctx.fillRect(-1.2, -14.8, 2.4, 1.6);
      ctx.fillStyle = topL; ctx.fillRect(-9.2, -21.8, 3.2, 2.2); ctx.fillRect(6.0, -21.8, 3.2, 2.2);
    } else if (av.top === 'tee'){
      ctx.fillStyle = topD; ctx.beginPath(); ctx.moveTo(-3.4, -28); ctx.lineTo(0, -24.8); ctx.lineTo(3.4, -28); ctx.closePath(); ctx.fill();
      ctx.fillStyle = topL; ctx.fillRect(-3.6, -20.4, 7.2, 4.4); ctx.fillStyle = top; ctx.fillRect(-2.2, -19.2, 4.4, 2.0);
    } else if (av.top === 'armor'){
      R(-8.6, -26.8, 17.2, 10.2, 2, topL);
      ctx.fillStyle = topD; ctx.fillRect(-8.6, -18.2, 17.2, 1.5);
      ctx.fillStyle = '#ffdc86';
      ctx.beginPath(); ctx.moveTo(0, -25.4); ctx.lineTo(2.6, -21.6); ctx.lineTo(0, -17.8); ctx.lineTo(-2.6, -21.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = topD; ctx.fillRect(-10.2, -15.6, 20.4, 2.8);
      ctx.fillStyle = '#ffdc86'; ctx.fillRect(-1.4, -15.2, 2.8, 2.0);
    } else if (av.top === 'tunic'){
      ctx.fillStyle = topD; ctx.fillRect(-10.1, -19.6, 20.2, 2.4);
      ctx.fillStyle = '#e9c566'; ctx.fillRect(-1.5, -19.6, 3.0, 2.4);
      ctx.fillStyle = topL; ctx.beginPath(); ctx.moveTo(-4, -28); ctx.lineTo(0, -24); ctx.lineTo(4, -28); ctx.closePath(); ctx.fill();
    }
    if (av.acc === 'backpack'){
      ctx.fillStyle = '#4a3320'; ctx.fillRect(-7.2, -27.6, 1.6, 13.2); ctx.fillRect(5.6, -27.6, 1.6, 13.2);
    }

    // ---------- 팔 ----------
    function drawArm(side, ang){
      ctx.save();
      ctx.translate(side * 12.3, -26.5);
      ctx.rotate(ang);
      const w = 5.6, ax = -w / 2;
      if (av.top === 'tee'){
        R(ax, 0, w, 5.4, 1.6, top);
        ctx.fillStyle = topD; ctx.fillRect(ax, 4.4, w, 1.1);
        R(ax + 0.5, 5.4, w - 1, 6.6, 1.4, skin);
        R(ax + 0.6, 10.2, w - 1.2, 2.8, 1.2, skinL);
      } else if (av.top === 'armor'){
        R(ax - 0.9, -1.4, w + 1.8, 5.2, 2.0, topL);
        R(ax, 3.2, w, 7.6, 1.4, top);
        ctx.fillStyle = topD; ctx.fillRect(ax, 9.4, w, 1.2);
        R(ax + 0.4, 10.4, w - 0.8, 2.8, 1.2, topL);
      } else {
        R(ax, 0, w, 10.4, 1.7, top);
        ctx.fillStyle = topD; ctx.fillRect(ax, 9.2, w, 1.3);
        R(ax + 0.6, 10.4, w - 1.2, 2.9, 1.2, skin);
        if (av.top === 'tunic'){ ctx.fillStyle = topD; ctx.fillRect(ax, 8.0, w, 1.2); }
      }
      ctx.restore();
    }
    drawArm(-1, armB);
    drawArm(1, armF);

    // ---------- 머리 ----------
    R(-9.6, -45.2, 19.2, 17.2, 3.2, skin);
    R(-11.2, -38.6, 1.8, 4.2, 0.9, skinD); R(9.4, -38.6, 1.8, 4.2, 0.9, skinD);
    ctx.fillStyle = 'rgba(0,0,0,.07)'; ctx.fillRect(-8.6, -30.2, 17.2, 1.9);
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(-8.6, -44.4, 17.2, 1.6);

    // ---------- 표정 ----------
    const ey = -38.6, ex = 4.4;
    const blink = !!pose.blink;
    function eyeRect(x, w, h, yy){
      R(x - w / 2, yy - h / 2, w, h, 1.0, eye);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x - w * 0.2, yy - h * 0.22, Math.min(w, h) * 0.19, 0, Math.PI * 2); ctx.fill();
    }
    function smilePath(w, y, d){ ctx.strokeStyle = eye; ctx.lineWidth = 1.15; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-w, y); ctx.quadraticCurveTo(0, y + d, w, y); ctx.stroke(); }
    if (av.face === 'wink'){
      ctx.strokeStyle = eye; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-ex - 1.7, ey); ctx.lineTo(-ex + 1.7, ey); ctx.stroke();
      if (!blink) eyeRect(ex, 2.8, 3.8, ey);
      smilePath(2.9, -33.2, 2.3);
    } else if (av.face === 'confident'){
      if (blink){ ctx.strokeStyle = eye; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-ex - 1.6, ey); ctx.lineTo(-ex + 1.6, ey); ctx.moveTo(ex - 1.6, ey); ctx.lineTo(ex + 1.6, ey); ctx.stroke(); }
      else { eyeRect(-ex, 2.8, 3.8, ey); eyeRect(ex, 2.8, 3.8, ey); }
      ctx.strokeStyle = eye; ctx.lineWidth = 1.25; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-ex - 2.4, ey - 3.5); ctx.lineTo(-ex + 2.0, ey - 2.3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ex + 2.4, ey - 3.5); ctx.lineTo(ex - 2.0, ey - 2.3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-1.8, -32.4); ctx.quadraticCurveTo(1.4, -31.0, 3.4, -33.4); ctx.stroke();
    } else if (av.face === 'cool'){
      if (blink){ ctx.strokeStyle = eye; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-ex - 1.6, ey); ctx.lineTo(-ex + 1.6, ey); ctx.moveTo(ex - 1.6, ey); ctx.lineTo(ex + 1.6, ey); ctx.stroke(); }
      else { eyeRect(-ex, 2.8, 2.3, ey + 0.6); eyeRect(ex, 2.8, 2.3, ey + 0.6); }
      ctx.strokeStyle = eye; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-2.2, -32.2); ctx.lineTo(2.2, -32.2); ctx.stroke();
    } else if (av.face === 'cute'){
      if (blink){ ctx.strokeStyle = eye; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-ex - 1.6, ey); ctx.lineTo(-ex + 1.6, ey); ctx.moveTo(ex - 1.6, ey); ctx.lineTo(ex + 1.6, ey); ctx.stroke(); }
      else {
        R(-ex - 1.7, ey - 2.3, 3.4, 4.5, 1.4, eye); R(ex - 1.7, ey - 2.3, 3.4, 4.5, 1.4, eye);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(-ex - 0.5, ey - 1.0, 0.95, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-ex + 0.6, ey + 0.8, 0.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(ex - 0.5, ey - 1.0, 0.95, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(ex + 0.6, ey + 0.8, 0.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,110,130,.35)';
      ctx.beginPath(); ctx.ellipse(-7.2, -33.4, 2.0, 1.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(7.2, -33.4, 2.0, 1.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = eye; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-2.4, -33.0); ctx.quadraticCurveTo(-1.2, -31.4, 0, -33.0); ctx.quadraticCurveTo(1.2, -31.4, 2.4, -33.0); ctx.stroke();
    } else if (av.face === 'surprised'){
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(-ex, ey, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ex, ey, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = eye;
      ctx.beginPath(); ctx.arc(-ex, ey + 0.2, 1.25, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ex, ey + 0.2, 1.25, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4a2328';
      ctx.beginPath(); ctx.ellipse(0, -32.2, 1.9, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    } else { // smile
      if (blink){
        ctx.strokeStyle = eye; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-ex - 1.6, ey); ctx.lineTo(-ex + 1.6, ey); ctx.moveTo(ex - 1.6, ey); ctx.lineTo(ex + 1.6, ey); ctx.stroke();
      } else { eyeRect(-ex, 2.8, 3.8, ey); eyeRect(ex, 2.8, 3.8, ey); }
      smilePath(2.9, -33.2, 2.3);
    }

    // ---------- 머리카락 ----------
    function hairCap(){
      ctx.beginPath();
      ctx.moveTo(-10.5, -36.2);
      ctx.quadraticCurveTo(-11.6, -48.0, 0, -48.6);
      ctx.quadraticCurveTo(11.6, -48.0, 10.5, -36.2);
      ctx.lineTo(10.5, -41.2);
      ctx.quadraticCurveTo(5.2, -43.0, 0, -41.8);
      ctx.quadraticCurveTo(-5.2, -43.0, -10.5, -41.2);
      ctx.closePath();
      ctx.fillStyle = hair; ctx.fill();
      ctx.strokeStyle = hairL; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-6, -46.6); ctx.quadraticCurveTo(0, -48.8, 6.2, -46.2); ctx.stroke();
    }
    if (av.hair === 'beanie'){
      ctx.beginPath();
      ctx.moveTo(-11.0, -39.8);
      ctx.quadraticCurveTo(-11.4, -50.6, 0, -51.0);
      ctx.quadraticCurveTo(11.4, -50.6, 11.0, -39.8);
      ctx.closePath(); ctx.fillStyle = hair; ctx.fill();
      R(-11.6, -41.6, 23.2, 4.8, 2.2, hairL);
      ctx.fillStyle = hairD;
      for (let i = 0; i < 6; i++) ctx.fillRect(-9.6 + i * 3.6, -41.2, 1.2, 4.0);
      ctx.fillStyle = hairL; ctx.beginPath(); ctx.arc(0, -52.2, 2.9, 0, Math.PI * 2); ctx.fill();
      R(-10.4, -38.2, 2.2, 3.2, 1, hairD); R(8.2, -38.2, 2.2, 3.2, 1, hairD);
    } else if (av.hair === 'spiky'){
      hairCap();
      ctx.fillStyle = hair;
      for (let i = 0; i < 5; i++){
        const bx = -8.4 + i * 4.1, hgt = 5.6 + ((i * 7) % 3) * 1.6;
        ctx.beginPath(); ctx.moveTo(bx - 3.0, -46.4); ctx.lineTo(bx + (i % 2 ? 2.4 : 1.0), -46.4 - hgt); ctx.lineTo(bx + 3.0, -46.4); ctx.closePath(); ctx.fill();
      }
      R(-10.7, -41.4, 2.0, 5.2, 1, hairD); R(8.7, -41.4, 2.0, 5.2, 1, hairD);
    } else if (av.hair === 'long'){
      hairCap();
      R(-11.4, -43.4, 3.4, 18.4, 1.7, hair); R(8.0, -43.4, 3.4, 18.4, 1.7, hair);
      ctx.fillStyle = hairL; ctx.fillRect(-10.8, -41.0, 1.2, 12.0);
    } else if (av.hair === 'ponytail'){
      hairCap();
      R(-10.7, -41.4, 2.0, 4.6, 1, hairD); R(8.7, -41.4, 2.0, 4.6, 1, hairD);
      ctx.fillStyle = hairL; ctx.beginPath(); ctx.moveTo(2, -46.6); ctx.quadraticCurveTo(7.6, -46.2, 9.6, -42.6); ctx.quadraticCurveTo(6, -44.4, 2, -44.6); ctx.closePath(); ctx.fill();
    } else if (av.hair === 'parted'){
      hairCap();
      ctx.fillStyle = hairD; ctx.fillRect(-2.6, -48.2, 1.4, 3.4);
      ctx.fillStyle = hair;
      ctx.beginPath(); ctx.moveTo(-2.0, -46.6); ctx.quadraticCurveTo(6.2, -47.6, 10.4, -41.0); ctx.quadraticCurveTo(4.8, -43.6, -2.0, -42.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = hairL; ctx.beginPath(); ctx.moveTo(-3.0, -46.8); ctx.quadraticCurveTo(-8.4, -46.4, -10.2, -41.6); ctx.quadraticCurveTo(-6.6, -43.8, -3.0, -43.0); ctx.closePath(); ctx.fill();
      R(-10.7, -41.4, 2.0, 4.8, 1, hairD); R(8.7, -41.4, 2.0, 4.8, 1, hairD);
    } else { // short
      hairCap();
      R(-10.7, -41.4, 2.0, 5.0, 1, hairD); R(8.7, -41.4, 2.0, 5.0, 1, hairD);
    }

    // ---------- 악세사리(얼굴/머리 위) ----------
    const acc = av.acc;
    if (acc === 'sunglasses'){
      R(-8.4, -40.2, 7.2, 4.0, 1.4, '#141018'); R(1.2, -40.2, 7.2, 4.0, 1.4, '#141018');
      ctx.fillStyle = '#141018'; ctx.fillRect(-1.4, -39.0, 2.8, 1.1);
      ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(-7.2, -39.6, 2.0, 0.8); ctx.fillRect(2.4, -39.6, 2.0, 0.8);
    } else if (acc === 'crown'){
      ctx.fillStyle = '#ffd35a';
      ctx.beginPath();
      ctx.moveTo(-7.6, -47.0); ctx.lineTo(-8.8, -54.6); ctx.lineTo(-4.6, -50.6); ctx.lineTo(0, -56.4);
      ctx.lineTo(4.6, -50.6); ctx.lineTo(8.8, -54.6); ctx.lineTo(7.6, -47.0); ctx.closePath(); ctx.fill();
      R(-7.8, -48.6, 15.6, 3.4, 1.2, '#ffb930');
      ctx.fillStyle = '#ff5a6a'; ctx.beginPath(); ctx.arc(0, -49.4, 1.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6fd6ff'; ctx.beginPath(); ctx.arc(-4.4, -49.4, 0.85, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(4.4, -49.4, 0.85, 0, Math.PI * 2); ctx.fill();
    } else if (acc === 'wizard'){
      ctx.fillStyle = '#4f3390';
      ctx.beginPath(); ctx.ellipse(0, -45.4, 13.6, 3.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6d49b8';
      ctx.beginPath(); ctx.moveTo(-7.8, -45.8); ctx.quadraticCurveTo(-1.6, -55, 2.2, -64.0); ctx.quadraticCurveTo(4.4, -53.4, 7.8, -45.8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c08cff'; ctx.fillRect(-7.0, -48.2, 14.0, 2.4);
      ctx.fillStyle = '#ffe36b';
      ctx.beginPath(); ctx.arc(0.4, -54.6, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd35a'; ctx.fillRect(-1.4, -46.4, 2.8, 1.8);
    } else if (acc === 'cap'){
      const capC = top, capD2 = topD;
      ctx.fillStyle = capC;
      ctx.beginPath(); ctx.moveTo(-11.0, -42.8); ctx.quadraticCurveTo(-11.0, -51.6, 0, -52.0); ctx.quadraticCurveTo(11.0, -51.6, 11.0, -42.8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = capD2; ctx.fillRect(-11.0, -44.6, 22.0, 2.2);
      R(6.0, -45.0, 14.4, 3.0, 1.5, capD2);
      ctx.fillStyle = capC; ctx.beginPath(); ctx.arc(0, -52.2, 1.7, 0, Math.PI * 2); ctx.fill();
    } else if (acc === 'cat'){
      ctx.fillStyle = hair;
      ctx.beginPath(); ctx.moveTo(-9.0, -45.6); ctx.lineTo(-6.6, -55.2); ctx.lineTo(-1.2, -47.2); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(1.2, -47.2); ctx.lineTo(6.6, -55.2); ctx.lineTo(9.0, -45.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff9ab8';
      ctx.beginPath(); ctx.moveTo(-7.0, -47.0); ctx.lineTo(-6.2, -52.2); ctx.lineTo(-3.4, -47.8); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(3.4, -47.8); ctx.lineTo(6.2, -52.2); ctx.lineTo(7.0, -47.0); ctx.closePath(); ctx.fill();
    }
    if (acc === 'scarf'){
      R(-10.6, -29.8, 21.2, 4.8, 2.2, '#d93a3a');
      ctx.fillStyle = '#f06a5a'; ctx.fillRect(-10.2, -29.1, 20.4, 1.2);
      const sw = Math.sin(t * 5 + (moving ? walk * 2 : 0)) * 1.3;
      R(-14.2 + sw * 0.4, -27.2, 5.2, 13.2, 2.0, '#c22f2f');
      ctx.fillStyle = '#f06a5a'; ctx.fillRect(-14.0 + sw * 0.4, -24.6, 4.8, 1.1);
    }
    if (acc === 'wings' || acc === 'backpack'){ /* 뒤쪽에서 이미 그림 */ }

    ctx.restore();
  }

  // ===================================================================
  // 4. FLOORS — 24개 수제 함정 층 (index 0 = 1층 … index 23 = 24층 정상)
  //    좌표: x = 왼쪽 끝(월드 x, 탑 중심 0, 벽면 ±280), dy = 그 층 바닥선 위쪽 높이
  //    플랫폼 종류: stone / fake / fall / invis / bait / ice / fakeFinish
  //    base = 그 층의 시작 발판(다음 층으로 올라가는 착지점) [x, w] at dy 0
  // ===================================================================
  const FLOORS = [
    { // 1층
      name: '첫 발걸음', hint: '발판에 금이 가면… 가짜일지도?',
      base: [-270, 470],
      plats: [[-270, 85, 90, 'stone'], [-120, 170, 90, 'stone'], [30, 215, 85, 'stone'], [-30, 250, 95, 'fake']]
    },
    { // 2층
      name: '가짜 안전 발판', hint: '금 간 발판을 밟지 마!',
      base: [60, 210],
      plats: [[170, 85, 80, 'stone'], [50, 170, 85, 'fake'], [-25, 160, 80, 'stone'], [-150, 235, 85, 'stone']]
    },
    { // 3층
      name: '펀치 벽', hint: '주먹이 들어오면… 피해!',
      base: [-270, 210],
      plats: [[-170, 85, 95, 'stone'], [-30, 165, 95, 'stone'], [110, 240, 105, 'stone']],
      pistons: [[1, 188, 250, 1.5, 0, 0.24], [-1, 118, 185, 1.35, 0.45, 0.24]]
    },
    { // 4층
      name: '투명 발판 퀴즈', hint: '희미한 반짝임이 진짜! 빛나는 쪽은 함정!',
      base: [150, 120],
      plats: [[130, 85, 85, 'invis'], [10, 165, 85, 'invis'], [-110, 235, 85, 'invis'], [140, 185, 95, 'bait'], [10, 260, 85, 'bait']]
    },
    { // 5층 (체크포인트)
      name: '스프링 함정', hint: '이 스프링… 방향을 잘 보라고!',
      base: [-270, 135],
      plats: [[-110, 80, 95, 'stone'], [40, 150, 100, 'stone'], [-120, 225, 95, 'stone']],
      springs: [[112, 150, 46, 1, 'bad']]
    },
    { // 6층
      name: '회전 바', hint: '바가 수직일 때를 노려!',
      base: [-270, 130],
      plats: [[-110, 85, 100, 'stone'], [40, 160, 170, 'stone'], [-125, 230, 95, 'stone']],
      bars: [{ hx: 125, cyDy: 186, len: 78, speed: 4.4, rev: 1, a0: 0.6 }]
    },
    { // 7층
      name: '무너지는 다리', hint: '멈추면 무너진다! 쉬지 말고 뛰어!',
      base: [-270, 150],
      plats: [[-60, 90, 62, 'fall'], [30, 120, 62, 'fall'], [120, 150, 62, 'fall'], [30, 180, 62, 'fall'], [-60, 210, 62, 'fall'], [-150, 240, 62, 'fall']]
    },
    { // 8층
      name: '깜빡이 레이저', hint: '꺼지는 순간을 노려!',
      base: [-270, 130],
      plats: [[-100, 90, 110, 'stone'], [80, 165, 120, 'stone'], [-110, 230, 100, 'stone']],
      lasers: [
        { x1: -20, dy1: 130, x2: 90, dy2: 130, on: 0.55, off: 0.75, phase: 0 },
        { x1: 140, dy1: 165, x2: 140, dy2: 235, on: 0.5, off: 0.7, phase: 0.33 }
      ],
      turbo: { after: 4.2, mul: 1.8, box: [-280, 280, 0, 240] }
    },
    { // 9층
      name: '양쪽 펀치 벽', hint: '왼쪽! 오른쪽! 리듬을 읽어라!',
      base: [50, 130],
      plats: [[-60, 85, 110, 'stone'], [-200, 165, 110, 'stone'], [-70, 240, 105, 'stone']],
      pistons: [[1, 112, 280, 1.5, 0, 0.24], [-1, 188, 215, 1.5, 0.5, 0.24], [1, 262, 320, 1.5, 0.2, 0.22]]
    },
    { // 10층 (체크포인트)
      name: '투명 발판 미로', hint: '빛나는 발판은 미끼! 희미한 게 진짜!',
      base: [20, 140],
      plats: [[-90, 85, 85, 'invis'], [-210, 155, 85, 'invis'], [-80, 225, 85, 'invis'], [10, 165, 90, 'bait'], [-10, 265, 90, 'bait']]
    },
    { // 11층
      name: '가속 회전 바', hint: '갑자기 빨라진다… 타이밍 주의!',
      base: [-270, 150],
      plats: [[-60, 80, 110, 'stone'], [100, 150, 150, 'stone'], [-50, 235, 100, 'stone']],
      bars: [{ hx: 175, cyDy: 176, len: 70, speed: 2.3, rev: 1, a0: 0.5, autoTurbo: true }],
      turbo: { after: 0.45, mul: 2.35, box: [100, 250, 140, 225] }
    },
    { // 12층
      name: '연쇄 붕괴 다리', hint: '한 번 발을 디디면 끝! 계속 달려!',
      base: [-270, 140],
      plats: [[-65, 80, 60, 'fall'], [15, 115, 60, 'fall'], [95, 150, 60, 'fall'], [175, 185, 60, 'fall'], [95, 220, 60, 'fall']]
    },
    { // 13층
      name: '스프링 + 펀치 콤보', hint: '스프링 방향… 그리고 주먹!',
      base: [-20, 160],
      plats: [[-150, 85, 95, 'stone'], [-250, 160, 120, 'stone'], [-110, 235, 100, 'stone']],
      springs: [[-28, 235, 46, 1, 'bad']],
      pistons: [[-1, 195, 175, 1.3, 0.15, 0.24]]
    },
    { // 14층
      name: '가짜 체크포인트', hint: '체크포인트라고? …믿지 마!',
      base: [10, 150],
      plats: [[0, 85, 120, 'stone'], [150, 160, 95, 'stone'], [20, 235, 110, 'stone']],
      fakeCp: { x: 70, dy: 85 }
    },
    { // 15층 (체크포인트)
      name: '얼음 발판', hint: '미끄러워… 멈추질 않아!',
      base: [-150, 150],
      plats: [[-250, 85, 110, 'ice'], [-110, 160, 130, 'ice'], [100, 220, 120, 'ice']]
    },
    { // 16층
      name: '이동 발판 반전', hint: '발판이 갑자기 방향을 바꾼다?!',
      base: [150, 120],
      plats: [[-250, 175, 110, 'stone']],
      movers: [
        { cx0: 210, dy0: 95, cx1: 0, dy1: 95, w: 100, period: 3.8, phase: 0, rideTurbo: true },
        { cx0: -195, dy0: 230, cx1: -195, dy1: 282, w: 100, period: 2.8, phase: 0 }
      ],
      turbo: { after: 0.45, mul: 1.6, rideMover: true }
    },
    { // 17층
      name: '레이저 그리드', hint: '겹치지 않는 순간을 찾아!',
      base: [-270, 130],
      plats: [[-110, 85, 120, 'stone'], [60, 165, 120, 'stone'], [-90, 240, 110, 'stone']],
      lasers: [
        { x1: 0, dy1: 120, x2: 70, dy2: 120, on: 0.45, off: 0.55, phase: 0 },
        { x1: 120, dy1: 165, x2: 120, dy2: 235, on: 0.45, off: 0.55, phase: 0.5 },
        { x1: 10, dy1: 205, x2: 70, dy2: 205, on: 0.45, off: 0.55, phase: 0.25 }
      ],
      turbo: { after: 3.4, mul: 1.6, box: [-280, 280, 0, 250] }
    },
    { // 18층
      name: '투명 발판 + 레이저', hint: '안 보이는 발판… 그리고 깜빡임!',
      base: [-270, 140],
      plats: [[-80, 85, 90, 'invis'], [70, 160, 90, 'invis'], [-60, 230, 90, 'invis'], [-80, 180, 95, 'bait'], [60, 250, 95, 'bait']],
      lasers: [
        { x1: 5, dy1: 115, x2: 70, dy2: 115, on: 0.5, off: 0.6, phase: 0 },
        { x1: 30, dy1: 195, x2: 75, dy2: 195, on: 0.5, off: 0.6, phase: 0.5 }
      ],
      turbo: { after: 4.0, mul: 1.5, box: [-280, 280, 0, 240] }
    },
    { // 19층
      name: '가짜 발판 계단', hint: '둘 중 하나는 가짜! 금 간 쪽을 피해!',
      base: [-270, 150],
      plats: [[-175, 85, 85, 'fake'], [-70, 85, 85, 'stone'], [-170, 160, 85, 'stone'], [20, 160, 85, 'fake'], [-200, 235, 85, 'fake'], [-70, 235, 85, 'stone']]
    },
    { // 20층 (체크포인트)
      name: '고속 회전 바 + 스프링', hint: '빠르다! 바를 넘어라!',
      base: [-270, 140],
      plats: [[-50, 85, 140, 'stone'], [110, 160, 140, 'stone'], [-120, 235, 120, 'stone']],
      springs: [[66, 85, 46, 1, 'bad']],
      bars: [{ hx: 180, cyDy: 186, len: 64, speed: 4.6, rev: 1, a0: 0.4 }]
    },
    { // 21층
      name: '펀치 벽 터널', hint: '주먹 사이를 지나가라!',
      base: [-270, 140],
      plats: [[-120, 80, 100, 'stone'], [-170, 155, 100, 'stone'], [-20, 230, 100, 'stone']],
      pistons: [[-1, 120, 195, 1.2, 0.2, 0.22], [-1, 180, 140, 1.3, 0.55, 0.24], [1, 255, 300, 1.6, 0.35, 0.22]]
    },
    { // 22층
      name: '최종 함정 미로', hint: '가짜! 투명! 레이저! 회전 바! 전부 나온다!',
      base: [40, 220],
      plats: [[-100, 85, 85, 'stone'], [10, 155, 85, 'fake'], [-70, 160, 85, 'invis'], [30, 230, 100, 'stone']],
      lasers: [{ x1: -100, dy1: 122, x2: 15, dy2: 122, on: 0.45, off: 0.55, phase: 0 }],
      bars: [{ hx: 80, cyDy: 256, len: 46, speed: 4.8, rev: -1, a0: 0.2 }],
      pistons: [[1, 118, 310, 1.2, 0.2, 0.22]],
      turbo: { after: 3.5, mul: 1.5, box: [-280, 280, 0, 240] }
    },
    { // 23층 — 가짜 결승선
      name: '가짜 결승선', hint: '드디어 정상…?',
      base: [180, 90],
      plats: [[60, 90, 110, 'stone'], [-90, 175, 120, 'stone'], [-40, 250, 180, 'fakeFinish']],
      fakeFinish: true
    },
    { // 24층 — 진짜 정상
      name: '진짜 황금 트로피', hint: '진짜 황금 트로피!',
      base: [10, 130],
      plats: [],
      trophy: true
    }
  ];

  function bY(f){ return -f * CFG.FLOOR_H; }

  function mkPlat(f, x, dy, w, kind, opt){
    const y = bY(f) - dy;
    return {
      f, x, y, w, kind, opt: opt || {}, isBase: false, th: 15,
      state: 'idle', t: 0, ox: 0, oy: 0, vy: 0, rot: 0, spin: 0, alpha: 1,
      mv: null, ice: kind === 'ice',
      seed: (((f * 131 + Math.round(x) * 17 + Math.round(dy) * 7) % 997) + 997) % 997
    };
  }

  const world = {
    plats: [], floors: [], baseByFloor: [], pistons: [], bars: [], lasers: [], springs: [],
    fakeCp: null, ff: null, bigSpring: null, trophy: null
  };

  function buildWorld(){
    FLOORS.forEach((F, f) => {
      const fl = { f, plats: [], pistons: [], bars: [], lasers: [], springs: [],
        state: { turboOn: false, turboT: 0 }, turbo: null, iceHint: false };
      world.floors[f] = fl;

      // 시작 발판 (base, dy 0)
      const base = mkPlat(f, F.base[0], 0, F.base[1], 'base');
      base.isBase = true;
      addPlat(fl, base);
      world.baseByFloor[f] = base;

      (F.plats || []).forEach(a => addPlat(fl, mkPlat(f, a[0], a[1], a[2], a[3], a[4])));

      (F.movers || []).forEach(m => {
        const p = mkPlat(f, m.cx0 - m.w / 2, m.dy0, m.w, 'mover');
        p.mv = {
          cx0: m.cx0, dy0: m.dy0, cx1: m.cx1, dy1: m.dy1, w: m.w,
          period: m.period, clock: (m.phase || 0) * m.period, rideTurbo: !!m.rideTurbo,
          prevX: p.x, prevY: p.y, dx: 0, dy: 0
        };
        addPlat(fl, p);
      });

      (F.pistons || []).forEach(a => {
        const ps = {
          f, side: a[0], cy: bY(f) - a[1], reach: a[2], period: a[3], hold: a[5] || 0.24, h: 34,
          t: (a[4] || 0) * a[3], hitLock: false
        };
        world.pistons.push(ps); fl.pistons.push(ps);
      });

      (F.bars || []).forEach(b => {
        const bar = {
          f, hx: b.hx, cy: bY(f) - b.cyDy, len: b.len, speed: b.speed, rev: b.rev || 1,
          a: b.a0 || 0, a0: b.a0 || 0, autoTurbo: !!b.autoTurbo, wSpd: b.speed
        };
        world.bars.push(bar); fl.bars.push(bar);
      });

      (F.lasers || []).forEach(l => {
        const wx1 = l.x1, wy1 = bY(f) - l.dy1, wx2 = l.x2, wy2 = bY(f) - l.dy2;
        const lz = {
          f, on: l.on, off: l.off, phase: l.phase || 0, t: 0,
          axis: (Math.abs(wy1 - wy2) < 0.01) ? 'h' : 'v',
          x1: Math.min(wx1, wx2), x2: Math.max(wx1, wx2), y: wy1,
          x: wx1, y1: Math.min(wy1, wy2), y2: Math.max(wy1, wy2)
        };
        world.lasers.push(lz); fl.lasers.push(lz);
      });

      (F.springs || []).forEach(s => {
        const sp = {
          f, x: s[0], w: s[2], dir: s[3], kind: s[4],
          baseTop: bY(f) - s[1], top: bY(f) - s[1] - 14, t: 0, cool: 0, sq: 0
        };
        world.springs.push(sp); fl.springs.push(sp);
      });

      if (F.turbo){
        fl.turbo = { after: F.turbo.after, mul: F.turbo.mul, box: F.turbo.box || null, rideMover: !!F.turbo.rideMover };
      }
      if (F.fakeCp){
        const plat = fl.plats.find(p => p.kind === 'stone' && Math.abs(p.x - 0) < 0.01 && Math.abs(p.y - (bY(f) - F.fakeCp.dy)) < 0.01) || fl.plats[1];
        world.fakeCp = { f, x: F.fakeCp.x, baseTop: bY(f) - F.fakeCp.dy, plat, state: 'idle', t: 0 };
      }
      if (F.fakeFinish){
        world.ff = fl.plats.find(p => p.kind === 'fakeFinish');
        world.bigSpring = { x: 75, y: bY(22), w: 150, active: false, sq: 0 };
      }
      if (F.trophy){
        world.trophy = { x: 75, y: bY(f) };
      }
    });
    // 플랫폼 좌표(현재 위치)는 x, y 필드를 그대로 쓴다 (무버는 매 스텝 갱신)
  }

  function addPlat(fl, p){
    p.f = fl.f;
    fl.plats.push(p);
    world.plats.push(p);
  }

  // 체크포인트 규칙
  function isCpFloor(n, mode){
    if (mode === 'hell') return n === 0;
    if (mode === 'easy') return true;
    return CP_CHALLENGE.indexOf(n) >= 0;
  }

  // ===================================================================
  // 5. STATE
  // ===================================================================
  const app = { screen: 'title', paused: false, booted: false };
  const run = {
    state: 'playing', mode: 'easy', time: 0, deaths: 0, deathsAtMark: 0,
    floor: 0, maxFloor: 0, cp: 0, clearMs: null,
    deadT: 0, tf: 0, tfPhase: 0, victoryT: 0, victoryShown: false, newBest: false
  };
  const P = {
    x: 0, y: 0, vx: 0, vy: 0, onGround: null, face: 1,
    coyote: 0, jumpBuf: 0, invuln: 0, burn: 0, stun: 0, tumble: 0,
    walkT: 0, squash: 0, moving: false, jumps: 0
  };
  const cam = { x: 0, y: TITLE_CAM_Y, zoom: 0.88, shakeT: 0, shakeDur: 0, shakeMag: 0, shakeX: 0, shakeY: 0 };
  const input = { jx: 0, keys: {}, jumpQueued: false, jumpHeld: false };
  let WT = 0;                       // 애니메이션 시계 (일시정지 중에는 멈춤)
  let flashT = 0, flashDur = 1, flashColor = '#fff';
  let saveBestT = 0;

  // ===================================================================
  // 6. POPUPS / PARTICLES / FX
  // ===================================================================
  const popups = [];
  const popupLog = [];
  const particles = [];
  const embers = [];
  const MAX_POPUPS = 5;

  function popup(text, x, y, opts){
    opts = opts || {};
    const q = {
      text, x, y,
      color: opts.color || '#ffe36b',
      size: opts.size || 25,
      life: opts.life || 1.3,
      t: 0,
      tilt: (Math.random() - 0.5) * 0.12,
      big: !!opts.big
    };
    popups.push(q);
    if (popups.length > MAX_POPUPS) popups.shift();
    popupLog.push({ text, floor: run.floor + 1, t: Math.round(run.time * 100) / 100 });
    if (popupLog.length > 120) popupLog.shift();
    return q;
  }
  function updatePopups(dt){
    for (let i = popups.length - 1; i >= 0; i--){
      popups[i].t += dt;
      if (popups[i].t >= popups[i].life) popups.splice(i, 1);
    }
  }

  function addParticle(o){ if (particles.length < 260) particles.push(o); }
  function spawnPuff(x, y, n){
    for (let i = 0; i < n; i++){
      addParticle({ type: 'puff', x: x + (Math.random() - 0.5) * 16, y: y - 2 + (Math.random() - 0.5) * 4,
        vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 40, t: 0, life: 0.35 + Math.random() * 0.2,
        r: 4 + Math.random() * 5, color: '#e9d5c8' });
    }
  }
  function spawnChips(gp, n){
    for (let i = 0; i < n; i++){
      addParticle({ type: 'chip', x: gp.x + Math.random() * gp.w, y: gp.y + 3 + Math.random() * 10,
        vx: (Math.random() - 0.5) * 190, vy: -60 - Math.random() * 170, t: 0, life: 0.9 + Math.random() * 0.4,
        s: 3 + Math.random() * 4, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12,
        color: gp.kind === 'ice' ? '#bfeaff' : (gp.kind === 'fakeFinish' ? '#ffd66b' : '#6b5a6e') });
    }
  }
  function spawnConfetti(x, y, n){
    const cols = ['#ffd66b', '#ff8a3c', '#ff3b5c', '#3ee6a8', '#6fd6ff', '#c08cff', '#ffffff'];
    for (let i = 0; i < n; i++){
      const a = Math.random() * Math.PI * 2, sp = 80 + Math.random() * 260;
      addParticle({ type: 'confetti', x: x + (Math.random() - 0.5) * 30, y: y + (Math.random() - 0.5) * 20,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, t: 0, life: 1.1 + Math.random() * 0.7,
        s: 3 + Math.random() * 3.5, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 16,
        color: cols[i % cols.length], ph: Math.random() * 6 });
    }
  }
  function spawnSparkle(x, y, n, color){
    for (let i = 0; i < n; i++){
      addParticle({ type: 'spark', x: x + (Math.random() - 0.5) * 40, y: y + (Math.random() - 0.5) * 16,
        vx: (Math.random() - 0.5) * 26, vy: -14 - Math.random() * 30, t: 0, life: 0.6 + Math.random() * 0.5,
        s: 3 + Math.random() * 4, color: color || '#ffe58a' });
    }
  }
  function spawnRing(x, y, color){
    addParticle({ type: 'ring', x, y, vx: 0, vy: 0, t: 0, life: 0.45, r: 10, color: color || '#ffd166' });
  }
  function updateParticles(dt){
    for (let i = particles.length - 1; i >= 0; i--){
      const q = particles[i];
      q.t += dt;
      if (q.t >= q.life){ particles.splice(i, 1); continue; }
      if (q.type === 'chip' || q.type === 'confetti'){ q.vy += (q.type === 'confetti' ? 420 : 1500) * dt; q.vx *= (1 - dt * 0.6); q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt; }
      else if (q.type === 'puff'){ q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= (1 - dt * 3); }
      else if (q.type === 'spark'){ q.x += q.vx * dt; q.y += q.vy * dt; }
      else if (q.type === 'ring'){ q.r += dt * 260; }
      else if (q.type === 'ember'){ /* embers 따로 갱신 */ }
    }
  }
  function initEmbers(){
    embers.length = 0;
    for (let i = 0; i < 34; i++){
      embers.push({ rx: (hash(i * 3.7) - 0.5) * 900, ry: TITLE_CAM_Y + (hash(i * 9.1) - 0.5) * 460,
        sp: 18 + hash(i * 5.3) * 34, sw: 0.6 + hash(i * 2.2) * 1.4, ph: hash(i * 7.7) * 6.28, s: 1.2 + hash(i * 4.4) * 2.2 });
    }
  }
  function updateAmbient(dt){
    const halfH = CFG.VIEW_H / 2 + 30;
    for (const e of embers){
      e.ry -= e.sp * dt;
      e.rx += Math.sin(WT * e.sw + e.ph) * 14 * dt;
      if (e.ry < cam.y - halfH){ e.ry = cam.y + halfH + hash(e.ph + WT) * 40; e.rx = (hash(e.ph * 3.1 + WT * 0.7) - 0.5) * 900; }
    }
  }
  function shakeCam(mag, dur){
    cam.shakeMag = Math.max(cam.shakeMag, mag);
    cam.shakeDur = Math.max(cam.shakeDur, dur);
    cam.shakeT = cam.shakeDur;
  }
  function flashFx(color, dur){ flashColor = color; flashDur = dur; flashT = dur; }

  // ===================================================================
  // 7. WORLD UPDATES (함정 애니메이션 · 타이머)
  // ===================================================================
  function updatePlats(dt){
    for (const gp of world.plats){
      if (gp.state === 'shake'){
        gp.t += dt;
        const dur = gp.kind === 'fall' ? (gp.opt.delay || 0.36) : (gp.kind === 'bait' ? 0.07 : (gp.kind === 'fakeFinish' ? 0.30 : 0.14));
        gp.ox = Math.sin(gp.t * 95) * 1.7; gp.oy = Math.sin(gp.t * 77) * 0.9;
        if (gp.t >= dur){
          gp.state = 'fall'; gp.t = 0; gp.vy = 30; gp.ox = 0; gp.oy = 0;
          gp.spin = ((gp.seed % 2) ? 1 : -1) * (gp.kind === 'fakeFinish' ? 0.9 : 2.4);
          if (P.onGround === gp){ P.onGround = null; P.coyote = 0; }
          spawnChips(gp, gp.kind === 'fakeFinish' ? 14 : 7);
          Sfx.crumble();
        }
      } else if (gp.state === 'fall'){
        gp.t += dt; gp.vy += 2200 * dt; gp.oy += gp.vy * dt;
        gp.rot += gp.spin * dt;
        gp.alpha = Math.max(0, 1 - Math.max(0, gp.t - 0.9) / 0.5);
        if (gp.t > 1.4 || gp.y + gp.oy > bY(gp.f) + 560){ gp.state = 'gone'; gp.t = 0; gp.alpha = 0; }
      } else if (gp.state === 'gone'){
        gp.t += dt;
        if (gp.t > 2.1 && gp.kind !== 'fakeFinish'){
          gp.state = 'idle'; gp.t = 0; gp.ox = 0; gp.oy = 0; gp.rot = 0; gp.vy = 0; gp.alpha = 1;
          spawnSparkle(gp.x + gp.w / 2, gp.y, 3, '#ffd9a6');
          Sfx.pop();
        }
      }
    }
  }

  function updateMovers(dt){
    for (const gp of world.plats){
      if (!gp.mv) continue;
      const fl = world.floors[gp.f];
      const mul = (fl.state.turboOn && fl.turbo && fl.turbo.rideMover) ? fl.turbo.mul : 1;
      gp.mv.clock += dt * mul;
      const frac = 0.5 - 0.5 * Math.cos(Math.PI * 2 * gp.mv.clock / gp.mv.period);
      const cx = lerp(gp.mv.cx0, gp.mv.cx1, frac), dy = lerp(gp.mv.dy0, gp.mv.dy1, frac);
      const nx = cx - gp.w / 2, ny = bY(gp.f) - dy;
      gp.mv.dx = nx - gp.x; gp.mv.dy = ny - gp.y;
      gp.x = nx; gp.y = ny;
    }
  }

  function updateBars(dt){
    for (const b of world.bars){
      const fl = world.floors[b.f];
      let sp = b.speed;
      if (b.autoTurbo && fl.state.turboOn && fl.turbo) sp *= fl.turbo.mul;
      b.wSpd = sp;
      b.a += sp * b.rev * dt;
      if (b.a > Math.PI * 2) b.a -= Math.PI * 2;
      if (b.a < 0) b.a += Math.PI * 2;
    }
  }

  function pistonParts(ps){
    const extD = 0.09, retD = 0.32, warnD = 0.12, seg = extD + ps.hold + retD;
    return { extD, retD, warnD, seg, t0: ps.period - seg - warnD };
  }
  function pistonExt(ps){
    const q = pistonParts(ps); const u = ps.t - q.t0 - q.warnD;
    if (u < 0) return 0;
    if (u < q.extD) return u / q.extD;
    if (u < q.extD + ps.hold) return 1;
    if (u < q.extD + ps.hold + q.retD) return 1 - (u - q.extD - ps.hold) / q.retD;
    return 0;
  }
  function pistonWarn(ps){ const q = pistonParts(ps); return ps.t >= q.t0 && ps.t < q.t0 + q.warnD + q.extD; }
  function updatePistons(dt){
    for (const ps of world.pistons){
      ps.t += dt;
      if (ps.t >= ps.period) ps.t -= ps.period;
      if (pistonExt(ps) < 0.2) ps.hitLock = false;
    }
  }

  function laserMult(l){
    const fl = world.floors[l.f];
    return (fl.state.turboOn && fl.turbo) ? fl.turbo.mul : 1;
  }
  function laserPhase(l){
    const m = laserMult(l); const cyc = (l.on + l.off) / m; const onT = l.on / m;
    let ph = (l.t + l.phase * cyc) % cyc; if (ph < 0) ph += cyc;
    return { on: ph < onT, ph, onT, cyc };
  }
  function laserActive(l){ return laserPhase(l).on; }
  function laserWarn(l){ const s = laserPhase(l); return !s.on && (s.cyc - s.ph) < 0.14; }
  function updateLasers(dt){ for (const l of world.lasers) l.t += dt; }

  function updateSprings(dt){
    for (const s of world.springs){ s.t += dt; if (s.cool > 0) s.cool = Math.max(0, s.cool - dt); if (s.sq > 0) s.sq = Math.max(0, s.sq - dt * 4); }
    if (world.bigSpring && world.bigSpring.sq > 0) world.bigSpring.sq = Math.max(0, world.bigSpring.sq - dt * 2.5);
  }

  // ===================================================================
  // 8. TRAP TRIGGERS
  // ===================================================================
  const FAKE_LINES = ['속았지~! 😜', '속았지~! ㅋㅋㅋ', '가짜 발판! 속았지~! 😂'];
  function triggerFake(gp){
    if (gp.state !== 'idle') return;
    gp.state = 'shake'; gp.t = 0;
    if (gp.kind === 'bait'){
      popup(pick(['반짝이에 속았지~! ✨', '빛난다고 다 진짜가 아니지~! 😝']), gp.x + gp.w / 2, gp.y - 34, { color: '#ffd0f4', size: 24 });
    } else {
      popup(pick(FAKE_LINES), P.x, gp.y - 46, { color: '#ffe36b', size: 26 });
    }
    Sfx.fake(); shakeCam(4, 0.14);
  }
  function triggerFall(gp){
    if (gp.state !== 'idle') return;
    gp.state = 'shake'; gp.t = 0;
    popup(pick(['무너진다~! 🧱', '와르르~! 🧱']), gp.x + gp.w / 2, gp.y - 34, { color: '#ffb08a', size: 22 });
    Sfx.crack();
  }
  function triggerFakeFinish(gp){
    if (gp.state !== 'idle' || run.state !== 'playing') return;
    gp.state = 'shake'; gp.t = 0;
    run.state = 'trollfall'; run.tf = 0; run.tfPhase = 0;
    P.vx = 0; P.vy = 0; P.x = clamp(P.x, gp.x + 16, gp.x + gp.w - 16); P.onGround = gp;
    popup('가짜 결승선! 속았지~! 😜', 75, gp.y - 128, { color: '#ffe36b', size: 28, life: 1.8, big: true });
    Sfx.fake(); Sfx.sad(); spawnConfetti(75, gp.y - 60, 34); spawnRing(75, gp.y - 16, '#ffd66b'); shakeCam(10, 0.4);
  }

  function updateFakeCp(dt){
    const fc = world.fakeCp; if (!fc) return;
    if (fc.state === 'idle'){
      if (app.screen === 'game' && run.state === 'playing' && Math.abs(P.x - fc.x) < 24 && Math.abs(P.y - fc.baseTop) < 30){
        fc.state = 'trig'; fc.t = 0;
        popup('가짜 체크포인트! 속았지~! 🤡', fc.x, fc.baseTop - 74, { color: '#ffe36b', size: 26, life: 1.5 });
        Sfx.fake(); spawnConfetti(fc.x, fc.baseTop - 40, 28); shakeCam(8, 0.3);
        if (fc.plat) triggerFake(fc.plat);
      }
    } else {
      fc.t += dt;
      if (fc.t > 2.9){
        fc.state = 'idle'; fc.t = 0;
        if (fc.plat){
          fc.plat.state = 'idle'; fc.plat.t = 0; fc.plat.ox = 0; fc.plat.oy = 0; fc.plat.rot = 0; fc.plat.vy = 0; fc.plat.alpha = 1;
          if (P.onGround === fc.plat && run.state === 'playing') { /* 그대로 서 있음 */ }
        }
      }
    }
  }

  // ===================================================================
  // 9. PLAYER PHYSICS & COLLISIONS
  // ===================================================================
  function onLand(gp, impact){
    P.squash = clamp(impact / 900, 0.12, 0.9);
    if (impact > 180){ spawnPuff(P.x, P.y, 3); Sfx.land(impact); }
    if (gp.isBase){
      if (run.state === 'playing') arriveFloor(gp.f);
      return;
    }
    if (gp.kind === 'fake' || gp.kind === 'bait') triggerFake(gp);
    else if (gp.kind === 'fall') triggerFall(gp);
    else if (gp.kind === 'fakeFinish') triggerFakeFinish(gp);
    else if (gp.ice && !world.floors[gp.f].iceHint){
      world.floors[gp.f].iceHint = true;
      popup('미끄~릭! ❄️', P.x, P.y - 56, { color: '#bfeaff', size: 24 });
    }
  }

  function landScan(prevFeet){
    let best = null, bestT = Infinity;
    for (const gp of world.plats){
      if (gp.state === 'gone' || gp.state === 'fall') continue;
      const T = gp.y;
      if (T < prevFeet - 2 || T > P.y) continue;
      if (P.x + CFG.HW <= gp.x || P.x - CFG.HW >= gp.x + gp.w) continue;
      if (T < bestT){ bestT = T; best = gp; }
    }
    if (best){ P.y = bestT; P.onGround = best; P.vy = 0; }
    return best;
  }

  function updatePlayer(dt){
    const p = P;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.burn > 0) p.burn = Math.max(0, p.burn - dt);
    if (p.stun > 0) p.stun = Math.max(0, p.stun - dt);
    if (p.tumble > 0) p.tumble = Math.max(0, p.tumble - dt);
    if (p.coyote > 0) p.coyote = Math.max(0, p.coyote - dt);
    if (p.jumpBuf > 0) p.jumpBuf = Math.max(0, p.jumpBuf - dt);
    if (p.squash !== 0) p.squash = p.squash > 0 ? Math.max(0, p.squash - dt * 6) : Math.min(0, p.squash + dt * 6);

    // 좌우 입력 (조이스틱 x + 키보드)
    let ax = clamp(input.jx + ((input.keys.Right ? 1 : 0) - (input.keys.Left ? 1 : 0)), -1, 1);
    if (Math.abs(ax) < 0.16) ax = 0;
    if (p.stun > 0) ax *= 0.2;
    const onIce = p.onGround && p.onGround.ice;
    const accel = p.onGround ? (onIce ? CFG.ICE_ACCEL : CFG.ACCEL) : CFG.AIR_ACCEL;
    const decel = p.onGround ? (onIce ? CFG.ICE_FRICTION : CFG.FRICTION) : CFG.AIR_DRAG;
    if (ax !== 0){
      const target = ax * CFG.MOVE;
      if (p.vx < target) p.vx = Math.min(target, p.vx + accel * dt);
      else if (p.vx > target) p.vx = Math.max(target, p.vx - accel * dt);
      if (Math.abs(ax) > 0.2) p.face = ax > 0 ? 1 : -1;
    } else {
      if (p.vx > 0) p.vx = Math.max(0, p.vx - decel * dt);
      else if (p.vx < 0) p.vx = Math.min(0, p.vx + decel * dt);
    }
    p.moving = Math.abs(p.vx) > 30 && !!p.onGround;
    if (p.moving) p.walkT += dt * (4 + Math.abs(p.vx) / CFG.MOVE * 6);

    // 점프 (점프 버퍼 + 코요테)
    if (input.jumpQueued){ input.jumpQueued = false; p.jumpBuf = CFG.BUFFER; }
    if (p.jumpBuf > 0 && (p.onGround || p.coyote > 0)){
      p.vy = -CFG.JUMP_V; p.onGround = null; p.coyote = 0; p.jumpBuf = 0; p.squash = -0.8; p.stun = 0; p.jumps++;
      Sfx.jump(); spawnPuff(p.x, p.y, 4);
    }

    // 이동 발판 타기 — 발판이 움직인 만큼 같이 이동
    if (p.onGround && p.onGround.mv){ p.x += p.onGround.mv.dx; p.y += p.onGround.mv.dy; }

    // 중력 + 좌우 이동
    p.vy = Math.min(CFG.MAX_FALL, p.vy + CFG.GRAV * dt);
    p.x += p.vx * dt;
    if (p.x < -CFG.WALL + CFG.HW){ p.x = -CFG.WALL + CFG.HW; if (p.vx < 0) p.vx = 0; }
    if (p.x > CFG.WALL - CFG.HW){ p.x = CFG.WALL - CFG.HW; if (p.vx > 0) p.vx = 0; }

    // 서 있던 발판 유지 확인
    if (p.onGround){
      const gp = p.onGround;
      if (gp.state === 'gone' || gp.state === 'fall'){ p.onGround = null; p.coyote = CFG.COYOTE; }
      else if (p.x + CFG.HW <= gp.x || p.x - CFG.HW >= gp.x + gp.w){ p.onGround = null; p.coyote = CFG.COYOTE; }
      else { p.y = gp.y; p.vy = 0; p.coyote = CFG.COYOTE; }
    }
    // 낙하 착지 판정 (위에서 내려올 때만 — 아래로 뚫고 올라갈 수 있는 원웨이 발판)
    if (!p.onGround){
      const prevFeet = p.y;
      p.y += p.vy * dt;
      if (p.vy >= 0){
        const impact = p.vy;
        const gp = landScan(prevFeet);
        if (gp) onLand(gp, impact);
      }
    }

    if (run.state !== 'playing') return;

    // 낙하 한계선 — 현재 층 바닥선보다 KILL_DROP 아래로 내려가면 분노(낙하)!
    const bYf = bY(run.floor);
    if (p.y > bYf + CFG.KILL_DROP) killPlayer('fall');
  }

  // ---------- 함정 충돌 ----------
  function hitSprings(){
    if (run.state !== 'playing' || P.invuln > 0.0001) { /* springs still ok with invuln? skip */ }
    for (const s of world.springs){
      if (s.cool > 0) continue;
      if (Math.abs(P.x - s.x) > s.w / 2 + 10) continue;
      if (P.y < s.top - 14 || P.y > s.top + 16) continue;
      if (P.vy < -40) continue;
      s.cool = 0.45; s.sq = 1;
      P.onGround = null; P.coyote = 0; P.stun = 0.25;
      if (s.kind === 'bad'){
        P.vx = s.dir * 470; P.vy = -540;
        popup(pick(['보잉~! 옆으로! 🌀', '스프링인 척~! 🌀']), P.x, P.y - 56, { color: '#ffd166', size: 25 });
        Sfx.boing();
      } else {
        P.vx = 0; P.vy = -1180;
        popup('보잉~! 🌀', P.x, P.y - 56, { color: '#ffd166', size: 25 });
        Sfx.boing();
      }
      shakeCam(5, 0.16);
    }
  }

  function hitPistons(){
    if (run.state !== 'playing' || P.invuln > 0) return;
    for (const ps of world.pistons){
      if (ps.hitLock) continue;
      const e = pistonExt(ps);
      if (e < 0.55) continue;
      const wallX = ps.side > 0 ? CFG.WALL : -CFG.WALL;
      const tip = wallX - ps.side * ps.reach * e;
      const x0 = Math.min(wallX, tip), x1 = Math.max(wallX, tip);
      const y0 = ps.cy - ps.h / 2, y1 = ps.cy + ps.h / 2;
      if (P.x + CFG.HW < x0 || P.x - CFG.HW > x1) continue;
      if (P.y < y0 || P.y - CFG.PH > y1) continue;
      ps.hitLock = true;
      P.vx = -ps.side * 560; P.vy = -310; P.onGround = null; P.invuln = 0.45; P.stun = 0.3;
      popup(pick(['뿌우~ 펀치! 👊', '콰직! 👊']), P.x, P.y - 56, { color: '#ffb3a7', size: 25 });
      Sfx.punch(); shakeCam(7, 0.22); spawnPuff(P.x, P.y - 20, 4);
    }
  }

  function hitBars(){
    if (run.state !== 'playing' || P.invuln > 0) return;
    const px = P.x, py = P.y - CFG.PH / 2;
    for (const b of world.bars){
      const dx = Math.cos(b.a), dy = Math.sin(b.a);
      const rx = px - b.hx, ry = py - b.cy;
      const proj = clamp(rx * dx + ry * dy, -b.len, b.len);
      const cx = b.hx + dx * proj, cy = b.cy + dy * proj;
      if (Math.hypot(px - cx, py - cy) >= 17) continue;
      const dir = rx === 0 ? (dx >= 0 ? 1 : -1) : (rx > 0 ? 1 : -1);
      P.vx = dir * 470; P.vy = -330; P.onGround = null; P.invuln = 0.5; P.stun = 0.35; P.tumble = 0.5;
      popup(pick(['휙~! 🌀', '데굴데굴~! 🌀']), P.x, P.y - 56, { color: '#ffd166', size: 25 });
      Sfx.bonk(); shakeCam(6, 0.2); spawnSparkle(px, py, 4, '#ffd166');
    }
  }

  function hitLasers(){
    if (run.state !== 'playing' || P.invuln > 0) return;
    const px0 = P.x - CFG.HW, px1 = P.x + CFG.HW, py0 = P.y - CFG.PH, py1 = P.y;
    for (const l of world.lasers){
      if (!laserActive(l)) continue;
      let hit = false;
      if (l.axis === 'h'){
        if (px1 >= l.x1 && px0 <= l.x2 && py1 >= l.y - 6 && py0 <= l.y + 6){
          hit = true; P.vy = -430; P.vx += (P.x < (l.x1 + l.x2) / 2 ? -60 : 60);
        }
      } else {
        if (py1 >= l.y1 && py0 <= l.y2 && px1 >= l.x - 6 && px0 <= l.x + 6){
          hit = true; P.vx = (P.x < l.x ? -1 : 1) * 420; P.vy = -280;
        }
      }
      if (!hit) continue;
      P.onGround = null; P.burn = 0.55; P.invuln = 0.75; P.stun = 0.22;
      popup(pick(['앗 뜨거! 🔥', '앗 뜨거! 🔥🔥']), P.x, P.y - 56, { color: '#ff8f6b', size: 26 });
      Sfx.burn(); shakeCam(5, 0.18); flashFx('#ff5a3c', 0.16); spawnSparkle(P.x, P.y - 20, 5, '#ffb347');
    }
  }

  function updateFloorTurbo(dt){
    for (let f = 0; f < FLOORS.length; f++){
      const fl = world.floors[f]; if (!fl.turbo) continue;
      const st = fl.state; if (st.turboOn) continue;
      let inside = false;
      if (fl.turbo.rideMover) inside = !!(P.onGround && P.onGround.mv && P.onGround.f === f);
      else if (fl.turbo.box){
        const b = fl.turbo.box; const dyL = bY(f) - P.y;
        inside = (P.x >= b[0] && P.x <= b[1] && dyL >= b[2] && dyL <= b[3]);
      }
      if (inside){
        st.turboT += dt;
        if (st.turboT >= fl.turbo.after){
          st.turboOn = true;
          const msg = fl.turbo.rideMover ? '어라? 빨라졌다! ⚡' : (f === 10 ? '빨라진다?! ⚡' : '빡빡빡! ⚡');
          popup(msg, P.x, P.y - 66, { color: '#ffe36b', size: 25 });
          Sfx.turbo(); shakeCam(4, 0.15);
        }
      } else st.turboT = Math.max(0, st.turboT - dt * 0.6);
    }
  }

  // ---------- 가짜 결승선 트롤 시퀀스 ----------
  function updateTrollfall(dt){
    const p = P, sp = world.bigSpring;
    run.tf += dt;
    if (run.tfPhase === 0){
      p.vx = 0; p.vy = 0;
      if (run.tf >= 0.30){
        run.tfPhase = 1; p.onGround = null; p.vy = 80; p.x = 75;
        popup('으악 함정! 😱', 75, -6690, { color: '#ff9d7a', size: 24, life: 0.9 });
        Sfx.death(); shakeCam(8, 0.25);
      }
      return;
    }
    if (run.tfPhase === 1){
      p.x += (75 - p.x) * Math.min(1, dt * 6);
      p.vy = Math.min(1500, p.vy + CFG.GRAV * dt);
      p.y += p.vy * dt;
      if (p.y > sp.y - 170) sp.active = true;
      if (p.y >= sp.y){
        p.y = sp.y; p.vy = -1220; p.vx = 0; p.x = 75; p.onGround = null; p.squash = 0.9;
        run.tfPhase = 2; sp.sq = 1;
        popup('보잉~!! 🌀', 75, sp.y - 54, { color: '#ffd166', size: 30, life: 1.4, big: true });
        Sfx.boing(); shakeCam(13, 0.36); spawnRing(75, sp.y - 8, '#ffd166'); spawnPuff(75, sp.y, 6);
      }
      return;
    }
    // phase 2 — 엄청난 반동으로 진짜 정상까지 직상승
    p.vy = Math.min(CFG.MAX_FALL, p.vy + CFG.GRAV * dt);
    p.x += (75 - p.x) * Math.min(1, dt * 8);
    const prevFeet = p.y;
    p.y += p.vy * dt;
    if (p.vy >= 0){
      const gp = landScan(prevFeet);
      if (gp){
        run.state = 'playing'; run.tfPhase = 0; p.squash = 0.85; p.vx = 0;
        spawnPuff(p.x, p.y, 6); Sfx.land(600);
        if (gp.isBase) arriveFloor(gp.f); else onLand(gp, 500);
      }
    }
  }

  // ===================================================================
  // 10. RUN FLOW (시작 · 층 도착 · 분노 · 부활 · 승리)
  // ===================================================================
  function resetAllTraps(){
    for (const gp of world.plats){
      gp.state = 'idle'; gp.t = 0; gp.ox = 0; gp.oy = 0; gp.vy = 0; gp.rot = 0; gp.spin = 0; gp.alpha = 1;
      if (gp.mv){ gp.mv.clock = 0; gp.mv.dx = 0; gp.mv.dy = 0; gp.x = gp.mv.cx0 - gp.w / 2; gp.y = bY(gp.f) - gp.mv.dy0; gp.mv.prevX = gp.x; gp.mv.prevY = gp.y; }
    }
    for (const b of world.bars) b.a = b.a0;
    for (const ps of world.pistons) ps.hitLock = false;
    for (const l of world.lasers) l.t = 0;
    for (const s of world.springs){ s.t = 0; s.cool = 0; s.sq = 0; }
    for (const fl of world.floors){ fl.state.turboOn = false; fl.state.turboT = 0; }
    if (world.fakeCp){ world.fakeCp.state = 'idle'; world.fakeCp.t = 0; }
    if (world.bigSpring){ world.bigSpring.active = false; world.bigSpring.sq = 0; }
    particles.length = 0; popups.length = 0;
  }

  function killPlayer(reason){
    if (run.state !== 'playing') return;
    run.deaths++;
    run.state = 'dead'; run.deadT = 0;
    const line = reason === 'fall' ? pick(['으악 함정! 😱', '으악 함정! 💀', '으악 함정! 😭 또 떨어졌다~!']) : '으악 함정! 😱';
    popup(line, P.x, Math.min(P.y, cam.y + 150) - 20, { color: '#ff9d7a', size: 30, life: 1.05, big: true });
    Sfx.death(); shakeCam(11, 0.34); flashFx('#ff3b5c', 0.28); spawnRing(P.x, cam.y + 40, '#ff6a5a');
    saveBestFloor();
  }

  function respawn(){
    const cf = run.cp;
    resetAllTraps();
    const b = world.baseByFloor[cf];
    P.x = b.x + Math.min(b.w / 2, 120); P.y = b.y; P.vx = 0; P.vy = 0; P.onGround = b;
    P.invuln = 0.9; P.burn = 0; P.stun = 0; P.tumble = 0; P.jumpBuf = 0; P.coyote = CFG.COYOTE; P.squash = 0;
    run.floor = cf; run.state = 'playing';
    cam.y = P.y - 70; cam.shakeT = 0; cam.shakeX = 0; cam.shakeY = 0;
    flashFx('#ffffff', 0.2);
    showFloorBanner(cf, false);
  }

  function arriveFloor(n){
    if (run.state !== 'playing') return;
    const prev = run.floor;
    run.floor = n;
    if (n > run.maxFloor){ run.maxFloor = n; saveBestFloor(); }
    const cpFl = isCpFloor(n, run.mode);
    if (cpFl && n > run.cp){
      run.cp = n;
      if (n > 0){
        const cb = world.baseByFloor[n];
        popup('체크포인트! 🚩', P.x, P.y - 62, { color: '#8dffd0', size: 23, life: 1.25 });
        Sfx.chime(); spawnSparkle(cb.x + 24, cb.y - 34, 8, '#8dffd0');
      }
    }
    if (CP_CHALLENGE.indexOf(n) >= 0 && n > 0 && n < CFG.SUMMIT){
      if (run.deaths === run.deathsAtMark){
        popup('역시 고수! 😎', P.x, P.y - 98, { color: '#ffe36b', size: 25, life: 1.4 });
        Sfx.chime();
      }
      run.deathsAtMark = run.deaths;
    }
    if (n !== prev || n === 0) showFloorBanner(n, n === prev);
    if (n === CFG.SUMMIT) victory();
  }

  function victory(){
    if (run.state === 'victory') return;
    run.state = 'victory'; run.victoryT = 0; run.victoryShown = false;
    run.clearMs = Math.round(run.time * 1000);
    recordVictory();
    Sfx.fanfare();
    spawnConfetti(world.trophy.x, world.trophy.y - 46, 70);
    spawnRing(world.trophy.x, world.trophy.y - 34, '#ffd66b');
    popup('진짜 정상! 🏆', world.trophy.x, world.trophy.y - 100, { color: '#ffe08a', size: 32, life: 2.2, big: true });
    setBodyState('victory');
  }

  // ===================================================================
  // 11. STEP (고정 스텝 물리)
  // ===================================================================
  function step(dt){
    if (!app.paused){
      WT += dt;
      updatePlats(dt);
      updateMovers(dt);
      updateBars(dt);
      updatePistons(dt);
      updateLasers(dt);
      updateSprings(dt);
      updateFakeCp(dt);
      updateAmbient(dt);
      updateParticles(dt);
      updatePopups(dt);
      if (flashT > 0) flashT = Math.max(0, flashT - dt);
      updateCam(dt);
    }
    if (app.screen !== 'game' || app.paused) return;
    if (run.state === 'playing'){
      run.time += dt;
      updatePlayer(dt);
      if (run.state === 'playing'){
        updateFloorTurbo(dt);
        hitSprings();
        hitPistons();
        hitBars();
        hitLasers();
      }
    } else if (run.state === 'dead'){
      run.deadT += dt;
      P.vy = Math.min(CFG.MAX_FALL, P.vy + CFG.GRAV * dt); P.y += P.vy * dt;
      if (run.deadT >= CFG.DEATH_TIME) respawn();
    } else if (run.state === 'trollfall'){
      run.time += dt;
      updateTrollfall(dt);
    } else if (run.state === 'victory'){
      run.victoryT += dt;
      if (run.victoryT >= 0.85 && !run.victoryShown) showVictoryModal();
    }
  }

  function updateCam(dt){
    if (app.screen === 'title'){ cam.x = titleCamX(); cam.y = TITLE_CAM_Y; cam.shakeX = 0; cam.shakeY = 0; return; }
    let ty = P.y - 70;
    if (run.state === 'trollfall') ty = (run.tfPhase < 2) ? -6812 : (P.y - 58);
    if (run.state === 'victory') ty = P.y - 60;
    ty = clamp(ty, TOP_CAM_Y, BOT_CAM_Y);
    cam.y += (ty - cam.y) * Math.min(1, dt * 6.5);
    if (Math.abs(ty - cam.y) < 0.15) cam.y = ty;
    cam.x = 0;
    if (cam.shakeT > 0){
      cam.shakeT = Math.max(0, cam.shakeT - dt);
      const k = cam.shakeDur > 0 ? cam.shakeT / cam.shakeDur : 0;
      cam.shakeX = (Math.random() * 2 - 1) * cam.shakeMag * k;
      cam.shakeY = (Math.random() * 2 - 1) * cam.shakeMag * k;
    } else { cam.shakeX = 0; cam.shakeY = 0; cam.shakeMag = 0; }
  }

  // ===================================================================
  // 12. SAVE / RECORDS  (localStorage['pb_rage_best'])
  // ===================================================================
  function numOrNull(v){ return (typeof v === 'number' && isFinite(v) && v >= 0) ? v : null; }
  function intOr0(v){ return (typeof v === 'number' && isFinite(v) && v > 0) ? Math.floor(v) : 0; }
  function loadBest(){
    let b = null;
    try { b = JSON.parse(localStorage.getItem(K_BEST) || 'null'); } catch (e){}
    if (!b || typeof b !== 'object') b = {};
    const out = { v: 1, bestMs: numOrNull(b.bestMs), bestFloor: intOr0(b.bestFloor), minDeaths: numOrNull(b.minDeaths), clears: intOr0(b.clears), byMode: {} };
    for (const m of MODES){
      const x = (b.byMode && b.byMode[m]) || {};
      out.byMode[m] = { bestMs: numOrNull(x.bestMs), bestFloor: intOr0(x.bestFloor), minDeaths: numOrNull(x.minDeaths), clears: intOr0(x.clears) };
    }
    return out;
  }
  let best = loadBest();
  function writeBest(){ try { localStorage.setItem(K_BEST, JSON.stringify(best)); } catch (e){} }
  function saveBestFloor(){
    const m = best.byMode[run.mode];
    let changed = false;
    if (run.maxFloor > best.bestFloor){ best.bestFloor = run.maxFloor; changed = true; }
    if (run.maxFloor > m.bestFloor){ m.bestFloor = run.maxFloor; changed = true; }
    if (changed){ writeBest(); refreshTitleUI(); }
  }
  function recordVictory(){
    const m = best.byMode[run.mode];
    run.newBest = false;
    if (best.bestMs === null || run.clearMs < best.bestMs){ best.bestMs = run.clearMs; run.newBest = true; }
    if (m.bestMs === null || run.clearMs < m.bestMs){ m.bestMs = run.clearMs; run.newBest = true; }
    if (m.minDeaths === null || run.deaths < m.minDeaths) m.minDeaths = run.deaths;
    if (best.minDeaths === null || run.deaths < best.minDeaths) best.minDeaths = run.deaths;
    best.clears = (best.clears || 0) + 1;
    m.clears = (m.clears || 0) + 1;
    if (best.bestFloor < CFG.SUMMIT) best.bestFloor = CFG.SUMMIT;
    if (m.bestFloor < CFG.SUMMIT) m.bestFloor = CFG.SUMMIT;
    writeBest();
    refreshTitleUI();
  }
  function loadMode(){
    try { const m = localStorage.getItem(K_MODE); if (MODES.indexOf(m) >= 0) return m; } catch (e){}
    return 'easy';
  }
  function saveMode(){ try { localStorage.setItem(K_MODE, run.mode); } catch (e){} }

  // ===================================================================
  // 13. RENDER — 스프라이트 / 패턴 / 2.5D 그리기
  // ===================================================================
  const stage = { w: 844, h: 390, dpr: 1 };
  const SPR = { glowWarm: null, glowRed: null, glowCyan: null, glowGold: null, glowViolet: null, spark: null };
  let shaftPat = null, outerPat = null;

  function makeGlowSpr(cr, cg, cb){
    const c = mkCanvas(128, 128), x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(' + cr + ',' + cg + ',' + cb + ',0.95)');
    gr.addColorStop(0.32, 'rgba(' + cr + ',' + cg + ',' + cb + ',0.42)');
    gr.addColorStop(0.7, 'rgba(' + cr + ',' + cg + ',' + cb + ',0.1)');
    gr.addColorStop(1, 'rgba(' + cr + ',' + cg + ',' + cb + ',0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    return c;
  }
  function makeSparkSpr(){
    const c = mkCanvas(32, 32), x = c.getContext('2d');
    const gr = x.createRadialGradient(16, 16, 0, 16, 16, 15);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,240,200,.8)'); gr.addColorStop(1, 'rgba(255,220,160,0)');
    x.fillStyle = gr;
    x.beginPath();
    x.moveTo(16, 1); x.quadraticCurveTo(18.5, 13.5, 31, 16); x.quadraticCurveTo(18.5, 18.5, 16, 31);
    x.quadraticCurveTo(13.5, 18.5, 1, 16); x.quadraticCurveTo(13.5, 13.5, 16, 1); x.closePath(); x.fill();
    return c;
  }
  function makeBrickCanvas(c1, c2, c3, mortar, hi){
    const W = 160, H = 80;
    const c = mkCanvas(W, H), x = c.getContext('2d');
    x.fillStyle = mortar; x.fillRect(0, 0, W, H);
    const bh = 40, bw = 80;
    for (let r = 0; r < 2; r++){
      const off = r % 2 ? 40 : 0;
      for (let i = -1; i < 3; i++){
        const bx = i * bw + off, by = r * bh;
        const gr = x.createLinearGradient(bx, by, bx + bw, by + bh);
        gr.addColorStop(0, c1); gr.addColorStop(0.55, c2); gr.addColorStop(1, c3);
        x.fillStyle = gr;
        rrPath(x, bx + 2, by + 2, bw - 4, bh - 4, 5); x.fill();
        x.strokeStyle = hi; x.lineWidth = 1.4;
        x.beginPath(); x.moveTo(bx + 6, by + 4.4); x.lineTo(bx + bw - 8, by + 4.4); x.stroke();
        x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(bx + 5, by + bh - 8, bw - 10, 3);
        if ((i + r * 3 + 9) % 3 === 0){
          x.strokeStyle = 'rgba(0,0,0,.34)'; x.lineWidth = 1.2;
          x.beginPath(); x.moveTo(bx + 22, by + 12); x.lineTo(bx + 30, by + 19); x.lineTo(bx + 26, by + 27); x.stroke();
        }
        if ((i * 5 + r * 2 + 3) % 4 === 0){
          x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = 1.1;
          x.beginPath(); x.moveTo(bx + 52, by + 26); x.lineTo(bx + 60, by + 32); x.lineTo(bx + 58, by + 36); x.stroke();
        }
      }
    }
    return c;
  }
  function initSprites(){
    SPR.glowWarm = makeGlowSpr(255, 160, 90);
    SPR.glowRed = makeGlowSpr(255, 84, 58);
    SPR.glowCyan = makeGlowSpr(110, 225, 255);
    SPR.glowGold = makeGlowSpr(255, 214, 106);
    SPR.glowViolet = makeGlowSpr(176, 123, 255);
    SPR.spark = makeSparkSpr();
    const shaftC = makeBrickCanvas('#33203a', '#28182c', '#1d1122', '#150a13', 'rgba(255,190,140,.10)');
    const outerC = makeBrickCanvas('#241220', '#1a0c18', '#120811', '#0c040b', 'rgba(255,170,110,.05)');
    shaftPat = g.createPattern(shaftC, 'repeat');
    outerPat = g.createPattern(outerC, 'repeat');
  }
  function drawGlowSprite(spr, x, y, size, alpha){
    const prev = g.globalCompositeOperation, pa = g.globalAlpha;
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = pa * clamp(alpha, 0, 1);
    g.drawImage(spr, x - size / 2, y - size / 2, size, size);
    g.globalCompositeOperation = prev; g.globalAlpha = pa;
  }
  function drawSpark(x, y, size, alpha){
    const pa = g.globalAlpha, pc = g.globalCompositeOperation;
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = pa * clamp(alpha, 0, 1);
    g.drawImage(SPR.spark, x - size, y - size, size * 2, size * 2);
    g.globalCompositeOperation = pc; g.globalAlpha = pa;
  }

  // ---------- 배경 ----------
  const SUMMIT_SKY_Y = -6972;   // 이 위는 탑 꼭대기 너머 하늘
  function visibleFloorRange(v){
    const nS = Math.max(0, Math.floor(-(v.y1 + 40) / CFG.FLOOR_H));
    const nE = Math.min(FLOORS.length - 1, Math.ceil(-(v.y0 - 20) / CFG.FLOOR_H));
    return [nS, nE];
  }
  function drawShaft(v){
    // 바깥(탑 외벽) — 어두운 벽돌
    g.fillStyle = outerPat;
    g.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
    // 꼭대기 하늘
    if (v.y0 < SUMMIT_SKY_Y){
      const skyB = Math.min(v.y1, SUMMIT_SKY_Y);
      const sg = g.createLinearGradient(0, Math.max(v.y0, -7600), 0, skyB);
      sg.addColorStop(0, '#070418'); sg.addColorStop(0.6, '#1a0d3a'); sg.addColorStop(1, '#3a1a4e');
      g.fillStyle = sg; g.fillRect(v.x0, v.y0, v.x1 - v.x0, skyB - v.y0);
      for (let i = 0; i < 46; i++){
        const sx = (hash(i * 2.3) - 0.5) * 900, sy = -7090 - hash(i * 5.1) * 480;
        if (sy < v.y0 - 10 || sy > skyB) continue;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(WT * (0.8 + hash(i) * 1.6) + i));
        g.fillStyle = 'rgba(255,240,220,' + (0.75 * tw) + ')';
        g.beginPath(); g.arc(sx, sy, 1.2 + hash(i * 9.7) * 1.4, 0, Math.PI * 2); g.fill();
      }
      drawGlowSprite(SPR.glowGold, 75, SUMMIT_SKY_Y - 10, 620, 0.42);
    }
    // 탑 내부(수갱) 벽돌
    const yTop = Math.max(v.y0, SUMMIT_SKY_Y);
    if (v.y1 > yTop){
      g.save();
      g.beginPath(); g.rect(-CFG.WALL, yTop, CFG.WALL * 2, v.y1 - yTop); g.clip();
      g.fillStyle = shaftPat; g.fillRect(-CFG.WALL, yTop, CFG.WALL * 2, v.y1 - yTop);
      const tg = g.createLinearGradient(0, -7100, 0, 60);
      tg.addColorStop(0, 'rgba(8,4,20,.86)'); tg.addColorStop(0.45, 'rgba(26,10,28,.55)');
      tg.addColorStop(0.8, 'rgba(64,18,22,.32)'); tg.addColorStop(1, 'rgba(150,44,14,.30)');
      g.fillStyle = tg; g.fillRect(-CFG.WALL, yTop, CFG.WALL * 2, v.y1 - yTop);
      const eg = g.createLinearGradient(-CFG.WALL, 0, CFG.WALL, 0);
      eg.addColorStop(0, 'rgba(0,0,0,.55)'); eg.addColorStop(0.16, 'rgba(0,0,0,.12)');
      eg.addColorStop(0.84, 'rgba(0,0,0,.12)'); eg.addColorStop(1, 'rgba(0,0,0,.55)');
      g.fillStyle = eg; g.fillRect(-CFG.WALL, yTop, CFG.WALL * 2, v.y1 - yTop);
      g.restore();
    }
    // 좌우 벽 기둥
    const colTop = Math.max(v.y0, SUMMIT_SKY_Y);
    if (v.y1 > colTop){
      for (const sx of [-1, 1]){
        const x0 = sx < 0 ? -CFG.WALL - 46 : CFG.WALL, w = 46;
        g.fillStyle = '#1c0f1c'; g.fillRect(x0, colTop, w, v.y1 - colTop);
        g.fillStyle = sx < 0 ? '#3a2238' : '#2a182c'; g.fillRect(sx < 0 ? x0 + w - 6 : x0, colTop, 6, v.y1 - colTop);
        const ex = sx < 0 ? -CFG.WALL : CFG.WALL - 3;
        const ng = g.createLinearGradient(0, Math.min(v.y0, -3000), 0, v.y1);
        ng.addColorStop(0, 'rgba(255,150,80,.22)'); ng.addColorStop(1, 'rgba(255,150,80,.62)');
        g.fillStyle = ng; g.fillRect(ex, colTop, 3, v.y1 - colTop);
      }
    }
    // 꼭대기 성벽 턱 (탑이 열린 곳)
    if (v.y0 < SUMMIT_SKY_Y + 20 && v.y1 > SUMMIT_SKY_Y - 20){
      g.fillStyle = '#2a1830'; g.fillRect(-CFG.WALL - 46, SUMMIT_SKY_Y - 10, 46, 14); g.fillRect(CFG.WALL, SUMMIT_SKY_Y - 10, 46, 14);
      g.fillStyle = 'rgba(255,190,130,.35)'; g.fillRect(-CFG.WALL - 46, SUMMIT_SKY_Y - 10, 46, 2.5); g.fillRect(CFG.WALL, SUMMIT_SKY_Y - 10, 46, 2.5);
    }
  }
  function drawTorch(x, y, seed){
    const fl = 0.72 + 0.28 * Math.abs(Math.sin(WT * 7.3 + seed * 1.7) * Math.sin(WT * 4.1 + seed));
    drawGlowSprite(SPR.glowWarm, x, y - 8, 156 * (0.9 + 0.1 * fl), 0.5 * fl);
    g.fillStyle = '#1c1622'; rrPath(g, x - 4, y + 2, 8, 16, 2); g.fill();
    g.fillStyle = '#43394e'; rrPath(g, x - 7, y - 2, 14, 5, 2); g.fill();
    const fh = 18 + 5 * fl;
    g.fillStyle = '#ff7a2a';
    g.beginPath(); g.moveTo(x - 7, y); g.quadraticCurveTo(x - 8, y - fh * 0.6, x + Math.sin(WT * 7 + seed) * 2, y - fh);
    g.quadraticCurveTo(x + 8, y - fh * 0.6, x + 7, y); g.closePath(); g.fill();
    g.fillStyle = '#ffd166';
    g.beginPath(); g.moveTo(x - 3.6, y); g.quadraticCurveTo(x - 4, y - fh * 0.45, x + Math.sin(WT * 9 + seed) * 1.5, y - fh * 0.66);
    g.quadraticCurveTo(x + 4, y - fh * 0.4, x + 3.6, y); g.closePath(); g.fill();
  }
  function drawDecor(v){
    const [nS, nE] = visibleFloorRange(v);
    for (let n = nS; n <= nE; n++){
      const y = bY(n);
      g.save();
      g.font = "900 132px 'Pretendard','Noto Sans KR','Noto Sans CJK KR',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(255,150,90,.06)';
      g.fillText(String(n + 1).padStart(2, '0'), 0, y - 142);
      g.restore();
      g.fillStyle = '#150d18'; g.fillRect(-CFG.WALL, y - 4, CFG.WALL * 2, 8);
      g.fillStyle = 'rgba(255,170,110,.22)'; g.fillRect(-CFG.WALL, y - 4, CFG.WALL * 2, 1.6);
      g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(-CFG.WALL, y + 2.4, CFG.WALL * 2, 1.6);
      g.fillStyle = 'rgba(255,200,150,.28)';
      for (let bx = -260; bx <= 260; bx += 52){ g.beginPath(); g.arc(bx, y, 1.6, 0, Math.PI * 2); g.fill(); }
      g.font = "800 15px 'Pretendard','Noto Sans KR','Noto Sans CJK KR',sans-serif"; g.textBaseline = 'alphabetic';
      g.fillStyle = 'rgba(255,196,150,.72)';
      g.textAlign = 'left'; g.fillText((n + 1) + '층', -CFG.WALL + 10, y - 12);
      g.textAlign = 'right'; g.fillText((n + 1) + '층', CFG.WALL - 10, y - 12);
      drawTorch(-CFG.WALL + 16, y - 162, n * 2 + 1);
      drawTorch(CFG.WALL - 16, y - 162, n * 2 + 2);
    }
  }
  function drawLava(v){
    if (v.y1 < 64) return;
    const top = 66;
    const lg = g.createLinearGradient(0, top, 0, Math.min(v.y1, top + 170));
    lg.addColorStop(0, '#ffe27a'); lg.addColorStop(0.12, '#ffb347'); lg.addColorStop(0.45, '#ff6a1c'); lg.addColorStop(1, '#7a1a0a');
    g.fillStyle = lg; g.fillRect(-CFG.WALL - 46, top, CFG.WALL * 2 + 92, v.y1 - top + 10);
    g.save(); g.globalCompositeOperation = 'lighter';
    g.strokeStyle = 'rgba(255,245,200,.85)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(-CFG.WALL, top);
    for (let x = -CFG.WALL; x <= CFG.WALL; x += 28) g.lineTo(x, top + Math.sin(x * 0.05 + WT * 3) * 2.4);
    g.stroke();
    for (let i = 0; i < 9; i++){
      const ph = (WT * 0.5 + i * 0.37) % 1;
      const bx = -240 + i * 60 + Math.sin(WT + i) * 14;
      const by = top + 8 + (1 - ph) * 70;
      g.fillStyle = 'rgba(255,230,150,' + (0.5 * (1 - ph)) + ')';
      g.beginPath(); g.arc(bx, by, 3 + 5 * ph, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    drawGlowSprite(SPR.glowWarm, 0, top, 720, 0.5);
  }

  // ---------- 체크포인트 깃발 ----------
  function drawFlags(v){
    if (run.mode === 'hell'){
      // 지옥 모드: 1층에 해골 표지판만
      const b = world.baseByFloor[0];
      if (!(b.y < v.y0 - 80 || b.y > v.y1 + 80)){
        const x = b.x + 26, y = b.y;
        g.fillStyle = '#3a3034'; g.fillRect(x - 2, y - 42, 4, 42);
        g.fillStyle = '#1c1418'; rrPath(g, x - 20, y - 68, 40, 28, 6); g.fill();
        g.strokeStyle = '#6a4a4e'; g.lineWidth = 1.4; g.stroke();
        g.font = '16px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('💀', x, y - 53.5);
        return;
      }
      return;
    }
    for (let n = 0; n < FLOORS.length; n++){
      if (!isCpFloor(n, run.mode)) continue;
      const b = world.baseByFloor[n];
      if (b.y < v.y0 - 80 || b.y > v.y1 + 80) continue;
      const x = b.x + 24, y = b.y;
      const active = app.screen === 'title' ? true : (n <= run.cp);
      // 깃대
      g.fillStyle = active ? '#d9d4e6' : '#5c5668'; g.fillRect(x - 1.6, y - 40, 3.2, 40);
      g.fillStyle = active ? '#ffe9a6' : '#6a6478'; g.beginPath(); g.arc(x, y - 42, 4, 0, Math.PI * 2); g.fill();
      // 깃발
      const wav = Math.sin(WT * 4.5 + n) * 2.4;
      const c1 = active ? '#5cf2b8' : '#5a5666', c2 = active ? '#159a6c' : '#3a3644';
      const fg = g.createLinearGradient(x, y - 40, x + 24, y - 24);
      fg.addColorStop(0, c1); fg.addColorStop(1, c2);
      g.beginPath(); g.moveTo(x + 1.6, y - 39);
      g.quadraticCurveTo(x + 13, y - 39 + wav, x + 24, y - 33);
      g.quadraticCurveTo(x + 13, y - 26 + wav, x + 1.6, y - 24);
      g.closePath(); g.fillStyle = fg; g.fill();
      if (active){
        g.strokeStyle = 'rgba(214,255,238,.8)'; g.lineWidth = 1.1; g.stroke();
        g.fillStyle = '#0c3a2a'; g.font = "900 10px 'Pretendard','Noto Sans KR',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('★', x + 11, y - 32);
        if (n === run.cp && app.screen === 'game') drawGlowSprite(SPR.glowCyan, x + 4, y - 34, 66, 0.42 + 0.14 * Math.sin(WT * 4));
      }
    }
  }

  // ---------- 플랫폼 ----------
  function drawInvisPlat(gp, x, y, w){
    const near = app.screen === 'game' && Math.abs(P.x - (x + w / 2)) < 120 && Math.abs(P.y - y) < 150;
    const on = app.screen === 'game' && P.onGround === gp;
    const pulse = 0.5 + 0.5 * Math.sin(WT * 2.4 + gp.seed);
    const a = Math.min(0.8, 0.13 + 0.12 * pulse + (near ? 0.24 : 0) + (on ? 0.3 : 0));
    const D = 10, DEP = 10;
    g.save();
    g.globalAlpha = a;
    const tg = g.createLinearGradient(x, y - DEP, x + w, y);
    tg.addColorStop(0, '#a8e2ff'); tg.addColorStop(1, '#5a9fd0');
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + D, y - DEP); g.lineTo(x + w + D, y - DEP); g.lineTo(x + w, y); g.closePath();
    g.fillStyle = tg; g.fill();
    g.fillStyle = 'rgba(120,200,255,.7)'; g.fillRect(x, y, w, 8);
    g.strokeStyle = 'rgba(190,238,255,1)'; g.lineWidth = 1.5; g.setLineDash([6, 5]); g.lineDashOffset = -WT * 22;
    g.strokeRect(x, y - DEP + 0.5, w, DEP + 8);
    g.setLineDash([]);
    const gx = x + ((WT * 46 + gp.seed * 7) % (w + 30)) - 15;
    const gl = g.createRadialGradient(gx, y - 2, 0, gx, y - 2, 22);
    gl.addColorStop(0, 'rgba(225,248,255,.95)'); gl.addColorStop(1, 'rgba(160,225,255,0)');
    g.fillStyle = gl; g.fillRect(x - 4, y - 24, w + 8, 44);
    g.restore();
  }
  function drawBaitPlat(gp, x, y, w){
    const pulse = 0.5 + 0.5 * Math.sin(WT * 4 + gp.seed);
    const hue = (WT * 50 + gp.seed * 40) % 360;
    const D = 10, DEP = 10;
    g.save();
    drawGlowSprite(SPR.glowGold, x + w / 2, y - 4, w * 1.7 + 60, 0.32 + 0.22 * pulse);
    drawGlowSprite(SPR.glowCyan, x + w / 2, y - 4, w * 1.2 + 30, 0.22 + 0.18 * pulse);
    const tg = g.createLinearGradient(x, y - DEP, x + w, y);
    tg.addColorStop(0, 'hsl(' + hue + ',100%,82%)'); tg.addColorStop(1, 'hsl(' + ((hue + 70) % 360) + ',100%,64%)');
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + D, y - DEP); g.lineTo(x + w + D, y - DEP); g.lineTo(x + w, y); g.closePath();
    g.fillStyle = tg; g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.stroke();
    g.fillStyle = 'hsl(' + ((hue + 30) % 360) + ',100%,92%)'; g.fillRect(x, y, w, 11);
    g.fillStyle = 'rgba(60,20,80,.45)'; g.fillRect(x, y + 11, w, 3);
    for (let i = 0; i < 4; i++){
      const sx = x + w * ((i * 0.29 + 0.12 + 0.08 * Math.sin(WT * 3 + i)) % 1);
      const sy = y - 10 - 16 * ((WT * 0.6 + i * 0.37) % 1);
      drawSpark(sx, sy, 5 + 3 * Math.sin(WT * 6 + i), 0.9);
    }
    g.restore();
  }
  function drawPlat(gp, y){
    const x = gp.x + gp.ox, w = gp.w, kind = gp.kind;
    if (kind === 'invis' && gp.state === 'idle'){ drawInvisPlat(gp, x, y, w); return; }
    if (kind === 'bait' && gp.state === 'idle'){ drawBaitPlat(gp, x, y, w); return; }
    g.save();
    if (gp.rot){ const cx = x + w / 2, cy = y + 7; g.translate(cx, cy); g.rotate(gp.rot); g.translate(-cx, -cy); }
    g.globalAlpha = gp.alpha;
    let topA = '#93809c', topB = '#6a5a76', frontA = '#4a3d57', frontB = '#2a2136', edge = '#d6c2e0', rim = 'rgba(255,158,86,.7)';
    if (kind === 'ice'){ topA = '#d9f6ff'; topB = '#93cfee'; frontA = '#4f86ad'; frontB = '#2a4f6b'; edge = '#ffffff'; rim = 'rgba(190,242,255,.85)'; }
    if (kind === 'fakeFinish'){ topA = '#fff0b0'; topB = '#f2b23a'; frontA = '#9a641c'; frontB = '#5a380f'; edge = '#fff6d8'; rim = 'rgba(255,220,120,.95)'; }
    if (gp.isBase){ topA = '#a17b8a'; topB = '#75546a'; frontA = '#523a52'; frontB = '#2e1e30'; edge = '#e6c2a8'; rim = 'rgba(255,166,96,.72)'; }
    if (kind === 'mover'){ topA = '#9aa6c6'; topB = '#6a76a0'; frontA = '#48527a'; frontB = '#28304f'; edge = '#dbe4ff'; rim = 'rgba(130,200,255,.85)'; }
    if (kind === 'fake' && gp.state === 'shake'){ topA = '#8a6a80'; }
    const D = 10, DEP = 10, th = gp.th;
    // 무버 궤적
    if (gp.mv){
      g.save(); g.setLineDash([5, 7]); g.strokeStyle = 'rgba(150,200,255,.28)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(gp.mv.cx0, bY(gp.f) - gp.mv.dy0 + 8); g.lineTo(gp.mv.cx1, bY(gp.f) - gp.mv.dy1 + 8); g.stroke();
      g.setLineDash([]); g.restore();
    }
    // 그림자
    g.fillStyle = 'rgba(0,0,0,.34)'; rrPath(g, x + 2, y + th - 3, w, 8, 4); g.fill();
    // 윗면
    const tg = g.createLinearGradient(x, y - DEP, x + w, y);
    tg.addColorStop(0, topA); tg.addColorStop(1, topB);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + D, y - DEP); g.lineTo(x + w + D, y - DEP); g.lineTo(x + w, y); g.closePath();
    g.fillStyle = tg; g.fill();
    g.strokeStyle = edge; g.lineWidth = 1.1; g.globalAlpha = gp.alpha * 0.45; g.stroke(); g.globalAlpha = gp.alpha;
    // 네온 림
    g.strokeStyle = rim; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x + D + 1, y - DEP); g.lineTo(x + w + D - 1, y - DEP); g.stroke();
    // 앞면
    const fg = g.createLinearGradient(0, y, 0, y + th);
    fg.addColorStop(0, frontA); fg.addColorStop(1, frontB);
    g.fillStyle = fg; g.fillRect(x, y, w, th);
    g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x, y, w, 1.6);
    // 오른쪽 옆면
    g.beginPath(); g.moveTo(x + w, y); g.lineTo(x + w + D, y - DEP); g.lineTo(x + w + D, y - DEP + th); g.lineTo(x + w, y + th); g.closePath();
    g.fillStyle = frontB; g.fill();
    // ---- 종류별 디테일 ----
    const sd = gp.seed;
    if (kind === 'ice'){
      g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 1.6;
      for (let i = 0; i < 3; i++){
        const sx = x + w * (0.16 + i * 0.3 + (sd % 5) * 0.01);
        g.beginPath(); g.moveTo(sx, y - 2); g.lineTo(sx + 12, y - DEP + 1); g.stroke();
      }
      g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x + w * 0.5, y + 4, w * 0.34, 1.4);
      drawSpark(x + w * ((WT * 0.25 + sd * 0.13) % 1), y - 8, 4.5, 0.75);
    } else if (kind === 'fakeFinish'){
      g.fillStyle = '#3ac0ff';
      for (let i = 0; i < 4; i++){ g.beginPath(); g.arc(x + 18 + i * (w - 36) / 3, y + 7, 2.6, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,.32)'; g.fillRect(x + 4, y + 2, w - 8, 1.6);
      const sw = x + w * ((WT * 0.4 + 0.2) % 1);
      drawGlowSprite(SPR.glowGold, sw, y - 4, 70, 0.5);
    } else if (kind === 'fake' || kind === 'fall'){
      // 금 가는 흔적(날카로운 눈은 알아챈다)
      g.strokeStyle = kind === 'fall' ? 'rgba(16,8,12,.85)' : 'rgba(22,12,18,.68)';
      g.lineWidth = 1.25; g.lineJoin = 'round';
      const cr = (ox, len, ang) => {
        g.save(); g.translate(x + w * ox, y - 2); g.rotate(ang);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.35, -3.4); g.lineTo(len * 0.62, 0.6); g.lineTo(len, -2.6); g.stroke();
        g.restore();
      };
      cr(0.18 + (sd % 7) * 0.02, 16 + (sd % 5) * 1.5, -0.12);
      cr(0.52 + (sd % 4) * 0.03, 13 + (sd % 3) * 1.8, 0.16);
      // 앞면 아래로 이어지는 균열
      g.strokeStyle = 'rgba(16,8,12,.6)'; g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(x + w * 0.3, y + 1); g.lineTo(x + w * 0.33, y + 6); g.lineTo(x + w * 0.29, y + 11); g.stroke();
      // 이 빠진 모서리
      g.fillStyle = 'rgba(14,8,14,.55)';
      g.beginPath(); g.moveTo(x + w - 12, y); g.lineTo(x + w - 7, y); g.lineTo(x + w - 9, y + 3.6); g.closePath(); g.fill();
      if (kind === 'fall'){
        g.strokeStyle = 'rgba(255,190,140,.35)'; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(x + 4, y + th); g.lineTo(x + 4, y + th + 5); g.moveTo(x + w - 4, y + th); g.lineTo(x + w - 4, y + th + 5); g.stroke();
      }
    } else if (kind === 'stone' || kind === 'base'){
      g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(x + w * 0.34, y); g.lineTo(x + w * 0.34 + D, y - DEP); g.stroke();
      g.beginPath(); g.moveTo(x + w * 0.68, y); g.lineTo(x + w * 0.68 + D, y - DEP); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x + 3, y + 3.6, w * 0.28, 1.6);
      if ((sd % 3) === 0){ g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.arc(x + w * 0.5, y + 8, 2.4, 0, Math.PI * 2); g.fill(); }
    } else if (kind === 'mover'){
      g.fillStyle = 'rgba(160,220,255,.75)'; g.fillRect(x + 6, y + 5, w - 12, 1.8);
      g.fillStyle = '#8fd6ff'; g.beginPath(); g.arc(x + 12, y + 9.4, 2.1, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(x + w - 12, y + 9.4, 2.1, 0, Math.PI * 2); g.fill();
      // 아래 분사 불꽃
      const fl = 0.7 + 0.3 * Math.sin(WT * 14 + sd);
      drawGlowSprite(SPR.glowCyan, x + w * 0.3, y + th + 5, 34 * fl, 0.5);
      drawGlowSprite(SPR.glowCyan, x + w * 0.7, y + th + 5, 34 * fl, 0.5);
    }
    if (gp.isBase){
      // 층 표찰
      g.fillStyle = 'rgba(16,8,16,.55)'; rrPath(g, x + 6, y + 2, 40, 11, 3); g.fill();
      g.fillStyle = '#ffd58a'; g.font = "900 9.5px 'Pretendard','Noto Sans KR',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText((gp.f + 1) + '층', x + 26, y + 8.2);
      // 도착 표시 점선
      g.strokeStyle = 'rgba(255,214,120,.28)'; g.lineWidth = 1.2; g.setLineDash([4, 6]);
      g.beginPath(); g.moveTo(x + w + D - 6, y - DEP + 2); g.lineTo(x + w + D - 6, y + th - 2); g.stroke(); g.setLineDash([]);
    }
    g.restore();
  }
  function drawPlats(v){
    for (const gp of world.plats){
      const y = gp.y + gp.oy;
      if (y < v.y0 - 70 || y > v.y1 + 70) continue;
      if (gp.state === 'gone') continue;
      drawPlat(gp, y);
    }
  }

  // ---------- 가짜 결승선 아치 / 진짜 트로피 ----------
  function drawFakeFinishDecor(v){
    const ff = world.ff; if (!ff) return;
    const y = ff.y; if (y < v.y0 - 160 || y > v.y1 + 160) return;
    const cx = 75, top = y - 92, postW = 9, ph = 86;
    if (ff.state === 'idle') drawGlowSprite(SPR.glowGold, cx, top + 34, 280, 0.5 + 0.12 * Math.sin(WT * 2.4));
    for (const px of [cx - 62, cx + 62]){
      const pgr = g.createLinearGradient(px, 0, px + postW, 0);
      pgr.addColorStop(0, '#ffe9a0'); pgr.addColorStop(0.5, '#f2b23a'); pgr.addColorStop(1, '#a06a1a');
      g.fillStyle = pgr; rrPath(g, px, top, postW, ph, 3); g.fill();
      g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(px + postW / 2, top - 6, 7, 0, Math.PI * 2); g.fill();
    }
    const bw = 150, bh = 34, bx = cx - bw / 2, by = top - 4;
    const bg = g.createLinearGradient(0, by, 0, by + bh);
    bg.addColorStop(0, '#fff1b8'); bg.addColorStop(0.55, '#ffc84a'); bg.addColorStop(1, '#e08a1e');
    rrPath(g, bx, by, bw, bh, 9); g.fillStyle = bg; g.fill();
    g.strokeStyle = '#fff8dc'; g.lineWidth = 2.2; g.stroke();
    for (let i = 0; i < 8; i++){ g.fillStyle = i % 2 ? '#3a1c08' : '#fff3c4'; g.fillRect(bx + 6 + i * 5, by + 5, 5, 5); g.fillRect(bx + 6 + i * 5, by + bh - 10, 5, 5); }
    g.fillStyle = '#4a2206'; g.font = "900 20px 'Pretendard','Noto Sans KR','Noto Sans CJK KR',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('FINISH', cx, by + bh / 2 + 1);
    drawSpark(cx - 56, by + bh / 2, 8, 0.9 + 0.1 * Math.sin(WT * 5));
    drawSpark(cx + 56, by + bh / 2, 8, 0.9 + 0.1 * Math.sin(WT * 5 + 1));
  }
  function drawTrophy(v){
    const tr = world.trophy; if (!tr) return;
    if (tr.y < v.y0 - 170 || tr.y > v.y1 + 170) return;
    const cx = tr.x, by = tr.y;
    drawGlowSprite(SPR.glowGold, cx, by - 44, 250, 0.55 + 0.12 * Math.sin(WT * 2.2));
    // 회전 빛줄기
    g.save(); g.translate(cx, by - 44); g.rotate(WT * 0.22); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++){
      g.rotate(Math.PI / 4);
      const rg = g.createLinearGradient(0, 0, 0, -160);
      rg.addColorStop(0, 'rgba(255,220,120,.34)'); rg.addColorStop(1, 'rgba(255,220,120,0)');
      g.fillStyle = rg; g.beginPath(); g.moveTo(-11, 0); g.lineTo(0, -160); g.lineTo(11, 0); g.closePath(); g.fill();
    }
    g.restore();
    // 받침대
    g.fillStyle = '#6b4a2a'; rrPath(g, cx - 26, by - 14, 52, 14, 3); g.fill();
    g.fillStyle = '#8a6438'; g.fillRect(cx - 22, by - 18, 44, 6);
    g.fillStyle = '#ffd66b'; g.fillRect(cx - 18, by - 15, 36, 3);
    // 컵
    const cupG = g.createLinearGradient(cx - 24, 0, cx + 24, 0);
    cupG.addColorStop(0, '#fff3c4'); cupG.addColorStop(0.4, '#ffcf52'); cupG.addColorStop(0.75, '#e29a1e'); cupG.addColorStop(1, '#a86a10');
    g.fillStyle = cupG;
    g.beginPath();
    g.moveTo(cx - 6, by - 18); g.lineTo(cx + 6, by - 18);
    g.lineTo(cx + 7, by - 30); g.lineTo(cx + 21, by - 34);
    g.quadraticCurveTo(cx + 25, by - 58, cx + 15, by - 70);
    g.lineTo(cx - 15, by - 70);
    g.quadraticCurveTo(cx - 25, by - 58, cx - 21, by - 34);
    g.lineTo(cx - 7, by - 30); g.closePath(); g.fill();
    g.strokeStyle = '#ffcf52'; g.lineWidth = 4.5; g.lineCap = 'round';
    g.beginPath(); g.arc(cx - 24, by - 56, 10, Math.PI * 0.45, Math.PI * 1.55); g.stroke();
    g.beginPath(); g.arc(cx + 24, by - 56, 10, -Math.PI * 0.55, Math.PI * 0.55); g.stroke();
    g.fillStyle = '#fff6d8'; rrPath(g, cx - 18, by - 74, 36, 7, 3); g.fill();
    drawSpark(cx, by - 54, 15, 0.95 + 0.05 * Math.sin(WT * 4));
    for (let i = 0; i < 3; i++){
      const sx = cx + Math.sin(WT * 1.7 + i * 2.1) * 42, sy = by - 62 - 18 * Math.abs(Math.sin(WT * 1.1 + i));
      drawSpark(sx, sy, 6 + 3 * Math.sin(WT * 5 + i), 0.75);
    }
    g.fillStyle = 'rgba(20,8,16,.78)'; rrPath(g, cx - 46, by - 108, 92, 22, 8); g.fill();
    g.strokeStyle = 'rgba(255,214,106,.6)'; g.lineWidth = 1.2; g.stroke();
    g.fillStyle = '#ffe08a'; g.font = "900 14px 'Pretendard','Noto Sans KR','Noto Sans CJK KR',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('진짜 정상', cx, by - 96.5);
  }

  // ---------- 스프링 ----------
  function drawSprings(v){
    for (const s of world.springs){
      if (s.baseTop < v.y0 - 80 || s.baseTop > v.y1 + 80) continue;
      const x = s.x, top = s.top, w = s.w, sq = s.sq;
      const padH = 9, comp = sq * 6;
      drawGlowSprite(SPR.glowWarm, x, top - 4, 112, 0.3);
      g.fillStyle = '#2c2733'; rrPath(g, x - w / 2 - 3, s.baseTop - 4, w + 6, 5, 2); g.fill();
      g.strokeStyle = '#d9d2c2'; g.lineWidth = 2.6; g.lineJoin = 'round';
      const coilTop = top - padH + 5 + comp, coilBot = s.baseTop - 3;
      g.beginPath();
      for (let i = 0; i <= 4; i++){
        const yy = lerp(coilTop, coilBot, i / 4);
        const xx = x + ((i % 2 === 0) ? -w * 0.28 : w * 0.28);
        if (i === 0) g.moveTo(xx, yy); else g.lineTo(xx, yy);
      }
      g.stroke();
      const padG = g.createLinearGradient(0, coilTop - padH, 0, coilTop + 3);
      padG.addColorStop(0, '#fff2c4'); padG.addColorStop(1, '#ff9a3c');
      rrPath(g, x - w / 2, coilTop - padH, w, padH + 3, 3.5); g.fillStyle = padG; g.fill();
      g.strokeStyle = '#fff8dc'; g.lineWidth = 1.4; g.stroke();
      g.fillStyle = '#5a1c06'; g.font = "900 12px 'Pretendard','Noto Sans KR',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(s.dir > 0 ? '▶' : '◀', x, coilTop - padH / 2 + 1.5);
    }
    // 가짜 결승선 아래 거대 스프링 (트롤 시퀀스에서만 짠! 하고 등장)
    const bs = world.bigSpring;
    if (bs && bs.active && !(bs.y < v.y0 - 140 || bs.y > v.y1 + 140)){
      const x = bs.x, top = bs.y - 18 - bs.sq * 8, w = bs.w;
      drawGlowSprite(SPR.glowGold, x, top, 280, 0.55);
      g.fillStyle = '#2c2733'; rrPath(g, x - w / 2 - 6, bs.y - 8, w + 12, 9, 3); g.fill();
      g.strokeStyle = '#ffe2a0'; g.lineWidth = 5; g.lineJoin = 'round';
      g.beginPath();
      for (let i = 0; i <= 5; i++){
        const yy = lerp(top + 12, bs.y - 6, i / 5);
        const xx = x + ((i % 2 === 0) ? -w * 0.38 : w * 0.38);
        if (i === 0) g.moveTo(xx, yy); else g.lineTo(xx, yy);
      }
      g.stroke();
      const pg = g.createLinearGradient(0, top - 4, 0, top + 16);
      pg.addColorStop(0, '#fff6d0'); pg.addColorStop(1, '#ff7a2a');
      rrPath(g, x - w / 2, top, w, 16, 6); g.fillStyle = pg; g.fill();
      g.strokeStyle = '#fff8dc'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#4a1504'; g.font = "900 15px 'Pretendard','Noto Sans KR',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('보잉 패드', x, top + 9);
    }
  }

  // ---------- 레이저 ----------
  function drawEmitter(x, y, on){
    g.fillStyle = '#2f2b38'; rrPath(g, x - 8, y - 8, 16, 16, 3.5); g.fill();
    g.fillStyle = '#4a4658'; g.fillRect(x - 6, y - 6, 12, 3);
    g.fillStyle = on ? '#ff5a6e' : '#7a2a36';
    g.beginPath(); g.arc(x, y, 4.6, 0, Math.PI * 2); g.fill();
    if (on){ g.fillStyle = '#ffe0e4'; g.beginPath(); g.arc(x, y, 2.0, 0, Math.PI * 2); g.fill(); }
  }
  function drawLaserBeam(x1, y1, x2, y2, on, warn, seed){
    if (on){
      const fl = 0.8 + 0.2 * Math.sin(WT * 40 + seed);
      g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
      g.strokeStyle = 'rgba(255,60,90,' + (0.26 * fl) + ')'; g.lineWidth = 16;
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      g.strokeStyle = 'rgba(255,90,120,' + (0.78 * fl) + ')'; g.lineWidth = 6;
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      g.restore();
      g.strokeStyle = '#fff0f2'; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    } else {
      g.strokeStyle = warn ? 'rgba(255,120,140,.65)' : 'rgba(255,100,120,.22)';
      g.lineWidth = 1.6; g.setLineDash(warn ? [3, 4] : [7, 8]);
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      g.setLineDash([]);
    }
  }
  function drawLasers(v){
    for (const l of world.lasers){
      const ly = l.axis === 'h' ? l.y : (l.y1 + l.y2) / 2;
      if (ly < v.y0 - 80 || ly > v.y1 + 80) continue;
      const on = laserActive(l), warn = laserWarn(l);
      if (l.axis === 'h'){
        drawEmitter(l.x1, l.y, on); drawEmitter(l.x2, l.y, on);
        drawLaserBeam(l.x1, l.y, l.x2, l.y, on, warn, l.phase * 10);
      } else {
        drawEmitter(l.x, l.y1, on); drawEmitter(l.x, l.y2, on);
        drawLaserBeam(l.x, l.y1, l.x, l.y2, on, warn, l.phase * 10);
      }
    }
  }

  // ---------- 펀치 벽 ----------
  function drawPistons(v){
    for (const ps of world.pistons){
      if (ps.cy < v.y0 - 100 || ps.cy > v.y1 + 100) continue;
      const e = pistonExt(ps), warn = pistonWarn(ps);
      const wallX = ps.side > 0 ? CFG.WALL : -CFG.WALL;
      const dir = -ps.side;
      const h = ps.h, hh = h / 2;
      const tipX = wallX + dir * (14 + ps.reach * e);
      // 하우징
      const hx0 = Math.min(wallX - dir * 8, wallX + dir * 18), hx1 = Math.max(wallX - dir * 8, wallX + dir * 18);
      g.fillStyle = '#241f2c'; rrPath(g, hx0, ps.cy - hh - 7, hx1 - hx0, h + 14, 4); g.fill();
      g.fillStyle = '#3a3444'; g.fillRect(hx0 + 2, ps.cy - hh - 5, hx1 - hx0 - 4, 4);
      g.fillStyle = '#15111b';
      for (let i = 0; i < 2; i++){ g.beginPath(); g.arc(hx0 + 6, ps.cy - hh + i * (h + 4), 1.6, 0, Math.PI * 2); g.fill(); }
      // 경고등
      const lx = wallX + dir * 9;
      g.fillStyle = warn ? '#ff5a5f' : '#5a2a30'; g.beginPath(); g.arc(lx, ps.cy, 3.6, 0, Math.PI * 2); g.fill();
      if (warn) drawGlowSprite(SPR.glowRed, lx, ps.cy, 62 + 10 * Math.sin(WT * 40), 0.62);
      // 로드
      const rodA = wallX + dir * 18, rodB = tipX - dir * 20;
      if ((rodB - rodA) * dir > 0){
        const rx = Math.min(rodA, rodB);
        const rg = g.createLinearGradient(0, ps.cy - 6, 0, ps.cy + 6);
        rg.addColorStop(0, '#d3ccd8'); rg.addColorStop(0.5, '#8c8498'); rg.addColorStop(1, '#4a4458');
        g.fillStyle = rg; g.fillRect(rx, ps.cy - 6, Math.abs(rodB - rodA), 12);
      }
      // 헤드 (위험 줄무늬)
      const hdx = Math.min(tipX - dir * 20, tipX);
      g.save();
      rrPath(g, hdx, ps.cy - hh, 20, h, 3.5); g.clip();
      g.fillStyle = '#ffcc33'; g.fillRect(hdx, ps.cy - hh, 20, h);
      g.fillStyle = '#1c1820';
      for (let i = -2; i < 4; i++){
        g.beginPath(); g.moveTo(hdx + i * 10, ps.cy + hh); g.lineTo(hdx + i * 10 + 6, ps.cy + hh);
        g.lineTo(hdx + i * 10 + 6 + h, ps.cy - hh); g.lineTo(hdx + i * 10 + h, ps.cy - hh); g.closePath(); g.fill();
      }
      g.restore();
      g.strokeStyle = '#ffe9a6'; g.lineWidth = 1.4; rrPath(g, hdx, ps.cy - hh, 20, h, 3.5); g.stroke();
      // 펀치 면 발광
      g.fillStyle = e > 0.5 ? '#ff5a4a' : '#8a3a34';
      g.fillRect(Math.min(tipX, tipX + dir * 4), ps.cy - hh, 4, h);
      // 돌진 속도선
      if (e > 0.05 && e < 0.98){
        g.strokeStyle = 'rgba(255,220,160,.5)'; g.lineWidth = 2;
        for (let i = 0; i < 3; i++){
          const yy = ps.cy - hh + 6 + i * (h - 12) / 2;
          g.beginPath(); g.moveTo(tipX - dir * 22, yy); g.lineTo(tipX - dir * 46, yy); g.stroke();
        }
      }
    }
  }

  // ---------- 회전 바 ----------
  function drawBars(v){
    for (const b of world.bars){
      if (b.cy < v.y0 - 130 || b.cy > v.y1 + 130) continue;
      const turbo = world.floors[b.f].state.turboOn && b.autoTurbo;
      const a = b.a;
      g.save(); g.globalCompositeOperation = 'lighter';
      g.strokeStyle = turbo ? 'rgba(255,90,60,.22)' : 'rgba(255,180,90,.15)';
      g.lineWidth = 10; g.lineCap = 'round';
      g.beginPath(); g.arc(b.hx, b.cy, b.len, a - Math.sign(b.rev) * 0.9, a); g.stroke();
      g.restore();
      g.save();
      g.translate(b.hx, b.cy); g.rotate(a);
      const L = b.len, t = 5;
      const bg = g.createLinearGradient(0, -t, 0, t);
      bg.addColorStop(0, turbo ? '#ffb09a' : '#ffe2b0'); bg.addColorStop(0.5, turbo ? '#ff5a3c' : '#ff9a3c'); bg.addColorStop(1, '#6b2410');
      rrPath(g, -L, -t, L * 2, t * 2, t); g.fillStyle = bg; g.fill();
      g.strokeStyle = 'rgba(255,240,220,.75)'; g.lineWidth = 1.2; rrPath(g, -L, -t, L * 2, t * 2, t); g.stroke();
      g.fillStyle = 'rgba(30,10,8,.6)';
      for (let i = -3; i <= 3; i++){ if (i === 0) continue; g.fillRect(i * (L / 3.6) - 2, -t + 1, 4, t * 2 - 2); }
      g.restore();
      g.fillStyle = '#2c2634'; g.beginPath(); g.arc(b.hx, b.cy, 13, 0, Math.PI * 2); g.fill();
      g.fillStyle = turbo ? '#ff6a4a' : '#ffb347'; g.beginPath(); g.arc(b.hx, b.cy, 6.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff2d8'; g.beginPath(); g.arc(b.hx - 2, b.cy - 2, 2.2, 0, Math.PI * 2); g.fill();
    }
  }

  // ---------- 가짜 체크포인트 깃발 ----------
  function drawFakeCp(v){
    const fc = world.fakeCp; if (!fc) return;
    if (fc.baseTop < v.y0 - 90 || fc.baseTop > v.y1 + 90) return;
    if (fc.state !== 'idle') return;
    const bx = fc.x, by = fc.baseTop;
    g.fillStyle = '#c9c2d6'; g.fillRect(bx - 2, by - 46, 4, 46);
    g.fillStyle = '#fff0c0'; g.beginPath(); g.arc(bx, by - 48, 5, 0, Math.PI * 2); g.fill();
    const wav = Math.sin(WT * 4) * 3;
    const fg = g.createLinearGradient(bx, by - 46, bx + 30, by - 26);
    fg.addColorStop(0, '#fff3b0'); fg.addColorStop(0.5, '#ffc84a'); fg.addColorStop(1, '#e08a1e');
    g.beginPath(); g.moveTo(bx + 2, by - 44);
    g.quadraticCurveTo(bx + 16, by - 44 + wav, bx + 30, by - 38);
    g.quadraticCurveTo(bx + 16, by - 30 + wav, bx + 2, by - 26); g.closePath();
    g.fillStyle = fg; g.fill();
    g.strokeStyle = '#fff8dc'; g.lineWidth = 1.3; g.stroke();
    g.fillStyle = '#5a2a06'; g.font = "900 11px 'Pretendard','Noto Sans KR',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('★', bx + 14, by - 35);
    g.save(); g.globalCompositeOperation = 'lighter';
    drawGlowSprite(SPR.glowGold, bx + 8, by - 36, 70, 0.4 + 0.15 * Math.sin(WT * 5));
    g.restore();
    drawSpark(bx - 10 + 6 * Math.sin(WT * 3), by - 62 + 4 * Math.cos(WT * 2.3), 7, 0.9);
  }

  // ---------- 파티클 / 불씨 ----------
  function drawParticles(){
    for (const q of particles){
      const k = q.t / q.life;
      if (q.type === 'chip'){
        g.save(); g.globalAlpha = Math.max(0, 1 - k * k);
        g.translate(q.x, q.y); g.rotate(q.rot);
        g.fillStyle = q.color; g.fillRect(-q.s / 2, -q.s / 2, q.s, q.s * 0.8);
        g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(-q.s / 2, -q.s / 2, q.s, 1.2);
        g.restore();
      } else if (q.type === 'confetti'){
        g.save(); g.globalAlpha = Math.max(0, 1 - k * k * k);
        g.translate(q.x, q.y); g.rotate(q.rot); g.scale(1, 0.4 + 0.6 * Math.abs(Math.sin(q.t * 9 + q.ph)));
        g.fillStyle = q.color; g.fillRect(-q.s, -q.s * 0.6, q.s * 2, q.s * 1.2);
        g.restore();
      } else if (q.type === 'puff'){
        g.save(); g.globalAlpha = Math.max(0, (1 - k) * 0.5);
        g.fillStyle = q.color; g.beginPath(); g.arc(q.x, q.y, q.r * (1 + k * 1.4), 0, Math.PI * 2); g.fill();
        g.restore();
      } else if (q.type === 'spark'){
        drawSpark(q.x, q.y, q.s * (1 - k * 0.5), 1 - k);
      } else if (q.type === 'ring'){
        g.save(); g.globalAlpha = Math.max(0, 1 - k); g.strokeStyle = q.color; g.lineWidth = 3 * (1 - k) + 0.6;
        g.beginPath(); g.arc(q.x, q.y, q.r, 0, Math.PI * 2); g.stroke(); g.restore();
      }
    }
  }
  function drawEmbers(){
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const e of embers){
      const wx = cam.x + e.rx, wy = e.ry;
      const tw = 0.55 + 0.45 * Math.sin(WT * 3 + e.ph);
      g.globalAlpha = 0.5 * tw; g.fillStyle = '#ffb060';
      g.beginPath(); g.arc(wx, wy, e.s, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 0.15 * tw;
      g.beginPath(); g.arc(wx, wy, e.s * 3.2, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }

  // ---------- 플레이어 ----------
  function drawPlayerWorld(v){
    if (app.screen === 'title'){
      drawAvatar(g, avatar, SHOWCASE.x, SHOWCASE.y, 1, { t: WT, walk: 0, moving: false, onGround: true, vy: 0, blink: ((WT % 3.6) < 0.11) });
      return;
    }
    if (P.x < v.x0 - 70 || P.x > v.x1 + 70 || P.y < v.y0 - 110 || P.y > v.y1 + 110) return;
    const pose = {
      t: WT, walk: P.walkT, moving: P.moving, onGround: !!P.onGround, vy: P.vy,
      squash: P.squash, blink: ((WT % 3.6) < 0.11),
      tumble: P.tumble > 0 ? Math.sin(WT * 26) * 0.55 * (P.tumble / 0.5) : 0
    };
    if (P.onGround && run.state === 'playing'){
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.beginPath(); g.ellipse(P.x, P.y + 1.5, 14, 3.4, 0, 0, Math.PI * 2); g.fill();
    }
    const pa = g.globalAlpha;
    if (P.invuln > 0 && run.state === 'playing') g.globalAlpha = 0.74 + 0.26 * Math.sin(WT * 40);
    drawAvatar(g, avatar, P.x, P.y, P.face, pose);
    g.globalAlpha = pa;
    if (P.burn > 0){
      drawGlowSprite(SPR.glowRed, P.x, P.y - 22, 92, 0.55 * Math.min(1, P.burn * 3));
    }
    if (run.state === 'dead'){
      g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(255,150,150,.5)'; g.lineWidth = 2;
      for (let i = 0; i < 5; i++){ const x = P.x - 30 + i * 15; const y = P.y - 60 - ((WT * 300 + i * 37) % 90); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 18); g.stroke(); }
      g.restore();
    }
  }

  // ---------- 스크린 공간 ----------
  function drawSpeedLines(W, H){
    const k = clamp((P.vy - 620) / 700, 0, 1);
    if (k <= 0) return;
    g.save(); g.strokeStyle = 'rgba(255,225,200,' + (0.2 * k).toFixed(3) + ')'; g.lineWidth = 2;
    for (let i = 0; i < 16; i++){
      const x = hash(i * 3.1) * W;
      const len = 60 + hash(i * 7.3) * 120;
      const y = ((hash(i * 5.7) * (H + 200)) + WT * (900 + hash(i) * 500) * k) % (H + 200) - 100;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + len); g.stroke();
    }
    g.restore();
  }
  function drawPopupsScreen(W, H, z){
    if (!popups.length) return;
    g.save();
    g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const q of popups){
      const k = q.t / q.life;
      if (k >= 1) continue;
      const sx = W / 2 + (q.x - cam.x) * z + cam.shakeX;
      const syRaw = H / 2 + (q.y - cam.y) * z + cam.shakeY;
      const sy = clamp(syRaw, 84, H - 18);
      const sc = q.t < 0.15 ? easeOutBack(q.t / 0.15) : 1;
      const fade = k > 0.72 ? 1 - (k - 0.72) / 0.28 : 1;
      const rise = q.t * 26;
      const fs = q.size * (0.72 + 0.28 * z);
      g.save();
      g.globalAlpha = Math.max(0, fade);
      g.translate(sx, sy - rise);
      g.rotate(q.tilt);
      g.scale(sc, sc);
      g.font = "900 " + fs.toFixed(1) + "px 'Pretendard','Noto Sans KR','Noto Sans CJK KR','Apple SD Gothic Neo',sans-serif";
      g.lineWidth = fs * 0.28; g.strokeStyle = 'rgba(22,8,18,.94)';
      g.strokeText(q.text, 0, 0);
      g.fillStyle = q.color;
      g.fillText(q.text, 0, 0);
      if (q.big){
        g.globalAlpha = Math.max(0, fade) * 0.5;
        g.lineWidth = fs * 0.06; g.strokeStyle = '#fff6d8';
        g.strokeText(q.text, 0, 0);
      }
      g.restore();
    }
    g.restore();
  }

  // ---------- 메인 렌더 ----------
  function titleCamX(){ return (stage.w >= stage.h) ? -205 : 0; }
  function render(){
    const W = stage.w, H = stage.h, z = cam.zoom || 0.88;
    g.setTransform(stage.dpr, 0, 0, stage.dpr, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#0c050b'; g.fillRect(0, 0, W, H);
    const halfW = W / (2 * z), halfH = H / (2 * z);
    const v = { x0: cam.x - halfW, x1: cam.x + halfW, y0: cam.y - halfH, y1: cam.y + halfH };
    g.save();
    g.translate(W / 2 + cam.shakeX, H / 2 + cam.shakeY);
    g.scale(z, z);
    g.translate(-cam.x, -cam.y);
    drawShaft(v);
    drawDecor(v);
    drawLava(v);
    drawFlags(v);
    drawPlats(v);
    drawFakeFinishDecor(v);
    drawTrophy(v);
    drawSprings(v);
    drawLasers(v);
    drawPistons(v);
    drawBars(v);
    drawFakeCp(v);
    drawParticles();
    drawEmbers();
    drawPlayerWorld(v);
    g.restore();
    if (app.screen === 'game' && run.state === 'playing') drawSpeedLines(W, H);
    drawPopupsScreen(W, H, z);
    // 화면 플래시
    if (flashT > 0){
      flashEl.style.background = flashColor;
      flashEl.style.opacity = (0.5 * (flashT / flashDur)).toFixed(3);
    } else if (flashEl._on !== false){ flashEl.style.opacity = '0'; }
    flashEl._on = flashT > 0;
    updateHudDom();
  }

  // ===================================================================
  // 14. DOM REFS / ORIENTATION / ERROR UI
  // ===================================================================
  const flashEl = $('flash');
  const hudEl = $('hud');
  const titleEl = $('titleScreen');
  const pauseEl = $('pauseModal');
  const victoryEl = $('victoryModal');
  const timerEl = $('timer');
  const floorNumEl = $('floorNum');
  const floorNameEl = $('floorName');
  const rageNumEl = $('rageNum');
  const cpFillEl = $('cpFill');
  const cpDotsEl = $('cpDots');
  const fbEl = $('floorBanner'), fbTitleEl = $('fbTitle'), fbHintEl = $('fbHint');
  const bestBadgeEl = $('bestBadge');
  const modeDescEl = $('modeDesc');
  const modeBtns = Array.prototype.slice.call(document.querySelectorAll('.mode-btn'));
  const btnStart = $('btnStart'), btnRetry = $('btnRetry'), btnTitle = $('btnTitle');
  const menuBtn = $('menuBtn'), btnResume = $('btnResume'), btnRestart = $('btnRestart'), btnExit = $('btnExit');
  const muteBtn = $('muteBtn'), orientBtn = $('orientBtn');
  const pmFloorEl = $('pmFloor'), pmStatsEl = $('pmStats');
  const vModeEl = $('vMode'), vTimeEl = $('vTime'), vDeathsEl = $('vDeaths'), vBestEl = $('vBest'), vNewEl = $('vNew');
  const errToastEl = $('errToast'), fatalEl = $('fatalBanner');
  const joyZone = $('joyZone'), joyEl = $('joy'), knobEl = $('joyKnob'), jumpEl = $('jump');

  let toastAt = 0;
  function showErrToast(msg){
    try {
      const now = Date.now();
      if (now - toastAt < 2500) return;
      toastAt = now;
      errToastEl.textContent = '⚠️ ' + String(msg).slice(0, 140);
      errToastEl.classList.add('show');
      clearTimeout(showErrToast._h);
      showErrToast._h = setTimeout(function(){ errToastEl.classList.remove('show'); }, 4500);
    } catch (e){}
  }
  window.addEventListener('error', function(ev){
    try { showErrToast((ev && (ev.message || (ev.error && ev.error.message))) || '알 수 없는 오류'); } catch (e){}
  });
  window.addEventListener('unhandledrejection', function(ev){
    try { const r = ev && ev.reason; showErrToast((r && (r.message || r)) || 'Promise 오류'); } catch (e){}
  });

  // ---------- 방향 (자동 가로 무대 + 세로/가로 토글) ----------
  const ORIENT = { vw: 0, vh: 0, w: 0, h: 0, rot: 0, land: true };
  let orientPref = null;
  try { const o = localStorage.getItem(K_ORIENT); if (o === 'land' || o === 'port') orientPref = o; } catch (e){}
  try { const q = (location.search.match(/[?&]o=(land|port)/) || [])[1]; if (q) orientPref = q; } catch (e){}
  function applyOrientation(){
    const vw = Math.max(1, window.innerWidth), vh = Math.max(1, window.innerHeight);
    const vpLand = vw >= vh;
    const land = orientPref !== 'port';
    let rot = 0;
    if (land && !vpLand) rot = 90;
    else if (!land && vpLand) rot = -90;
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
    if (orientBtn){
      const label = land ? '세로' : '가로';
      if (orientBtn.textContent !== label) orientBtn.textContent = label;
      orientBtn.setAttribute('aria-label', land ? '세로 화면으로 전환' : '가로 화면으로 전환');
    }
    return ORIENT;
  }
  function stagePoint(cx, cy){
    if (ORIENT.rot === 90) return { x: cy, y: ORIENT.vw - cx };
    if (ORIENT.rot === -90) return { x: ORIENT.vh - cy, y: cx };
    return { x: cx, y: cy };
  }
  function onResize(){
    applyOrientation();
    stage.w = ORIENT.w; stage.h = ORIENT.h;
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    stage.dpr = dpr;
    canvas.width = Math.max(1, Math.round(stage.w * dpr));
    canvas.height = Math.max(1, Math.round(stage.h * dpr));
    cam.zoom = Math.min(stage.h / CFG.VIEW_H, stage.w / CFG.MIN_VIEW_W);
    hudCache.dots = ''; hudCache.floor = -1;
  }

  // ===================================================================
  // 15. SOUND (Web Audio — 귀여운 보잉/뿅/팡파르)
  // ===================================================================
  const Sfx = {
    ctx: null, master: null, muted: false, calls: 0,
    init(){
      if (this.ctx) { if (this.ctx.state === 'suspended'){ try { this.ctx.resume(); } catch (e){} } return; }
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.5;
        this.master.connect(this.ctx.destination);
      } catch (e){ this.ctx = null; }
    },
    setMuted(m){
      this.muted = !!m;
      if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
      if (muteBtn){ muteBtn.classList.toggle('muted', this.muted); muteBtn.setAttribute('aria-pressed', this.muted ? 'true' : 'false'); }
    },
    tone(f0, dur, type, vol, f1, delay){
      this.calls++;
      if (this.muted) return;
      try {
        this.init(); const c = this.ctx; if (!c || !this.master) return;
        const t0 = c.currentTime + (delay || 0);
        const o = c.createOscillator(), gn = c.createGain();
        o.type = type || 'square';
        o.frequency.setValueAtTime(Math.max(20, f0), t0);
        if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
        gn.gain.setValueAtTime(0.0001, t0);
        gn.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.15), t0 + 0.012);
        gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.connect(gn); gn.connect(this.master); o.start(t0); o.stop(t0 + dur + 0.04);
      } catch (e){}
    },
    noise(dur, vol, freq, delay){
      this.calls++;
      if (this.muted) return;
      try {
        this.init(); const c = this.ctx; if (!c || !this.master) return;
        const t0 = c.currentTime + (delay || 0);
        const len = Math.max(1, Math.floor(c.sampleRate * dur));
        const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = c.createBufferSource(); src.buffer = buf;
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 1200;
        const gn = c.createGain(); gn.gain.value = vol || 0.15;
        src.connect(f); f.connect(gn); gn.connect(this.master); src.start(t0);
      } catch (e){}
    },
    ui(){ this.tone(560, 0.05, 'triangle', 0.1); },
    pop(){ this.tone(680, 0.06, 'triangle', 0.1, 1100); },
    jump(){ this.tone(320, 0.1, 'square', 0.13, 660); },
    land(v){ this.noise(0.07, 0.06 + Math.min(0.12, v * 0.00008), 480); this.tone(120, 0.06, 'sine', 0.1, 70); },
    fake(){ this.tone(520, 0.15, 'triangle', 0.2, 250); this.tone(330, 0.24, 'triangle', 0.2, 150, 0.13); },
    crack(){ this.tone(260, 0.05, 'square', 0.08); this.noise(0.06, 0.1, 1500); },
    crumble(){ this.noise(0.24, 0.2, 900); this.tone(140, 0.14, 'square', 0.1, 70); },
    boing(){ this.tone(170, 0.34, 'sine', 0.3, 780); this.tone(780, 0.2, 'sine', 0.16, 300, 0.28); this.tone(300, 0.22, 'sine', 0.12, 520, 0.44); },
    punch(){ this.noise(0.12, 0.28, 700); this.tone(110, 0.16, 'square', 0.28, 55); },
    bonk(){ this.tone(190, 0.13, 'square', 0.22, 90); },
    burn(){ this.noise(0.3, 0.2, 2600); this.tone(900, 0.14, 'sawtooth', 0.08, 280); },
    death(){ this.tone(640, 0.5, 'sawtooth', 0.15, 80); this.noise(0.16, 0.14, 500, 0.42); },
    chime(){ this.tone(880, 0.12, 'triangle', 0.2); this.tone(1320, 0.22, 'triangle', 0.2, null, 0.1); },
    turbo(){ this.tone(440, 0.08, 'square', 0.15); this.tone(660, 0.08, 'square', 0.15, null, 0.09); this.tone(880, 0.16, 'square', 0.16, null, 0.18); },
    sad(){ this.tone(300, 0.26, 'sawtooth', 0.15, 270); this.tone(270, 0.26, 'sawtooth', 0.15, 225, 0.26); this.tone(225, 0.55, 'sawtooth', 0.16, 110, 0.52); },
    fanfare(){
      const notes = [523, 659, 784, 1047, 1319, 1047, 1568];
      for (let i = 0; i < notes.length; i++) this.tone(notes[i], i === notes.length - 1 ? 0.5 : 0.16, 'triangle', 0.22, null, i * 0.11);
      this.tone(262, 0.8, 'sawtooth', 0.08, null, 0.33);
    }
  };
  try { Sfx.setMuted(localStorage.getItem(K_MUTED) === '1'); } catch (e){}
  function wireFirstGestureSound(){
    try {
      window.addEventListener('pointerdown', function once(){ Sound_init_once(); }, { once: true, passive: true });
      window.addEventListener('touchstart', function once(){ Sound_init_once(); }, { once: true, passive: true });
    } catch (e){}
  }
  function Sound_init_once(){ if (!Sfx.muted) { try { Sfx.init(); } catch (e){} } }

  // ===================================================================
  // 16. HUD / TITLE UI
  // ===================================================================
  let hudCache = { floor: -1, timer: '', rage: -1, fill: -1, dots: '', mode: '' };
  const MILESTONES = [0, 4, 9, 14, 19, 23];
  function buildCpDots(){
    cpDotsEl.innerHTML = '';
    for (let i = 0; i < MILESTONES.length; i++){
      const sp = document.createElement('span');
      sp.className = 'cp-dot' + (run.mode === 'hell' ? ' hell' : '');
      sp.dataset.f = String(MILESTONES[i]);
      cpDotsEl.appendChild(sp);
    }
    hudCache.dots = '';
  }
  function updateHudDom(){
    if (app.screen !== 'game') return;
    if (hudCache.floor !== run.floor || hudCache.mode !== run.mode){
      hudCache.floor = run.floor; hudCache.mode = run.mode;
      floorNumEl.textContent = String(run.floor + 1);
      floorNameEl.textContent = FLOORS[run.floor].name;
    }
    const ts = fmtTime(run.time * 1000);
    if (hudCache.timer !== ts){ hudCache.timer = ts; timerEl.textContent = ts; }
    if (hudCache.rage !== run.deaths){ hudCache.rage = run.deaths; rageNumEl.textContent = String(run.deaths); }
    const fill = Math.round(clamp(run.maxFloor / CFG.SUMMIT, 0, 1) * 100);
    if (hudCache.fill !== fill){ hudCache.fill = fill; cpFillEl.style.width = fill + '%'; }
    const dotKey = run.maxFloor + '|' + run.mode;
    if (hudCache.dots !== dotKey){
      hudCache.dots = dotKey;
      const kids = cpDotsEl.children;
      for (let i = 0; i < kids.length; i++){
        kids[i].classList.toggle('on', run.maxFloor >= MILESTONES[i]);
        kids[i].classList.toggle('hell', run.mode === 'hell');
      }
    }
  }
  let fbTimer = 0;
  function showFloorBanner(n, quiet){
    const F = FLOORS[n]; if (!F) return;
    fbTitleEl.textContent = (n + 1) + '층 · ' + F.name;
    fbHintEl.textContent = F.hint || '';
    fbEl.classList.add('show');
    clearTimeout(fbTimer);
    fbTimer = setTimeout(function(){ fbEl.classList.remove('show'); }, quiet ? 1700 : 2500);
  }
  function refreshTitleUI(){
    for (const b of modeBtns){
      const on = b.dataset.mode === run.mode;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    }
    modeDescEl.textContent = MODE_DESC[run.mode] || '';
    const m = best.byMode[run.mode];
    if (m.bestFloor > 0 || m.bestMs !== null){
      let s = '🏆 ' + MODE_LABEL[run.mode] + ' 최고 ' + Math.max(1, m.bestFloor + 1) + '층';
      if (m.bestMs !== null) s += ' · 클리어 ' + fmtTime(m.bestMs);
      if (m.clears > 0) s += ' · 완주 ' + m.clears + '회';
      bestBadgeEl.textContent = s;
    } else if (best.bestFloor > 0 || best.bestMs !== null){
      bestBadgeEl.textContent = '🎖 ' + MODE_LABEL[run.mode] + ' 기록은 아직 없어요';
    } else {
      bestBadgeEl.textContent = '아직 기록이 없어요 · 첫 도전!';
    }
    btnStart.textContent = run.mode === 'hell' ? '💀 지옥 도전 시작' : (run.mode === 'challenge' ? '😤 도전 시작' : '🔥 도전 시작');
  }
  function hideModals(){ pauseEl.classList.add('hidden'); victoryEl.classList.add('hidden'); }
  function setBodyState(s){ document.body.dataset.state = s; }

  function startRun(mode){
    if (mode && MODES.indexOf(mode) >= 0) run.mode = mode;
    saveMode();
    run.state = 'playing'; run.time = 0; run.deaths = 0; run.deathsAtMark = 0;
    run.floor = 0; run.maxFloor = 0; run.cp = 0; run.clearMs = null;
    run.deadT = 0; run.tf = 0; run.tfPhase = 0; run.victoryT = 0; run.victoryShown = false; run.newBest = false;
    resetAllTraps();
    buildCpDots();
    hudCache = { floor: -1, timer: '', rage: -1, fill: -1, dots: '', mode: '' };
    const b = world.baseByFloor[0];
    P.x = b.x + b.w / 2; P.y = b.y; P.vx = 0; P.vy = 0; P.onGround = b; P.face = 1;
    P.walkT = 0; P.squash = 0; P.invuln = 0.6; P.burn = 0; P.stun = 0; P.tumble = 0; P.jumpBuf = 0; P.coyote = CFG.COYOTE; P.moving = false;
    input.jx = 0; input.jumpQueued = false; input.jumpHeld = false;
    cam.y = P.y - 70; cam.shakeT = 0; cam.shakeX = 0; cam.shakeY = 0;
    app.screen = 'game'; app.paused = false;
    hideModals();
    titleEl.classList.add('hidden');
    hudEl.classList.remove('hidden');
    setBodyState('playing');
    showFloorBanner(0, false);
    try { Sfx.init(); } catch (e){}
    Sfx.ui();
  }
  function toTitle(){
    app.screen = 'title'; app.paused = false; run.state = 'playing';
    hideModals();
    hudEl.classList.add('hidden');
    titleEl.classList.remove('hidden');
    setBodyState('title');
    resetAllTraps();
    cam.y = TITLE_CAM_Y; cam.x = titleCamX(); cam.shakeT = 0; cam.shakeX = 0; cam.shakeY = 0;
    fbEl.classList.remove('show');
    refreshTitleUI();
    Sfx.ui();
  }
  function pauseGame(){
    if (app.screen !== 'game' || app.paused) return;
    if (run.state === 'victory') return;
    app.paused = true;
    input.jx = 0; joyReset(); jumpRelease();
    pmFloorEl.textContent = (run.floor + 1) + '층 · ' + FLOORS[run.floor].name;
    pmStatsEl.textContent = '시간 ' + fmtTime(run.time * 1000) + ' · 분노 ' + run.deaths + ' · 최고 ' + (run.maxFloor + 1) + '층';
    pauseEl.classList.remove('hidden');
    setBodyState('paused');
    Sfx.ui();
  }
  function resumeGame(){
    if (!app.paused) return;
    app.paused = false;
    pauseEl.classList.add('hidden');
    setBodyState('playing');
    Sfx.ui();
  }
  function showVictoryModal(){
    run.victoryShown = true;
    const m = best.byMode[run.mode];
    vModeEl.textContent = MODE_LABEL[run.mode];
    vTimeEl.textContent = fmtTime(run.clearMs);
    vDeathsEl.textContent = run.deaths + '회';
    vBestEl.textContent = fmtTime(m.bestMs);
    vNewEl.hidden = !run.newBest;
    victoryEl.classList.remove('hidden');
    refreshTitleUI();
  }
  function exitToHub(){
    try { window.parent.postMessage({ type: 'pb_exit' }, '*'); } catch (e){}
    if (window.parent === window){
      pauseEl.classList.add('hidden');
      app.paused = false;
      toTitle();
    }
  }
  function resetToCheckpoint(){
    if (app.screen !== 'game' || app.paused || run.state !== 'playing') return;
    respawn();
    popup('되돌아가기 ↩', P.x, P.y - 58, { color: '#cfd6e6', size: 20, life: 1.0 });
  }

  // ===================================================================
  // 17. INPUT (3중 입력: touchstart/move/end/cancel + pointer + click 폴백)
  // ===================================================================
  function touchById(list, id){
    if (!list) return null;
    for (let i = 0; i < list.length; i++){ if (list[i].identifier === id) return list[i]; }
    return null;
  }
  function jumpNow(){ return (window.performance && performance.now) ? performance.now() : Date.now(); }

  // ---- (A) 조이스틱 #joyZone ----
  let joyPtrId = null, joyTouchId = null, joyCX = 0, joyCY = 0;
  const JOY_R = 44;
  function joyActive(){ return joyPtrId !== null || joyTouchId !== null; }
  function joyAnchor(){
    const r = joyEl.getBoundingClientRect();
    const c = stagePoint(r.left + r.width / 2, r.top + r.height / 2);
    joyCX = c.x; joyCY = c.y;
  }
  function joyBegin(){ if (joyPtrId === null && joyTouchId === null) joyAnchor(); joyEl.classList.add('active'); }
  function joyApply(clientX, clientY){
    if (!joyActive()) return;
    const p = stagePoint(clientX, clientY);
    let dx = p.x - joyCX, dy = p.y - joyCY; const l = Math.hypot(dx, dy);
    if (l > JOY_R){ dx = dx / l * JOY_R; dy = dy / l * JOY_R; }
    knobEl.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
    input.jx = dx / JOY_R;
    if (Math.abs(input.jx) < 0.02) input.jx = 0;
  }
  function joyReset(){
    joyPtrId = null; joyTouchId = null; joyEl.classList.remove('active');
    knobEl.style.transform = 'translate(0px,0px)';
    input.jx = 0;
  }
  // 포인터 계열 — setPointerCapture 를 쓰지 않는다. 시작은 joyZone, 이동/끝은 window.
  joyZone.addEventListener('pointerdown', function(e){
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (joyPtrId !== null) return;
    joyBegin(); joyPtrId = e.pointerId; joyApply(e.clientX, e.clientY);
    e.preventDefault();
  });
  window.addEventListener('pointermove', function(e){
    if (joyPtrId === null || e.pointerId !== joyPtrId) return;
    joyApply(e.clientX, e.clientY);
    if (e.cancelable) e.preventDefault();
  });
  window.addEventListener('pointerup', function(e){ if (joyPtrId !== null && e.pointerId === joyPtrId) joyReset(); });
  window.addEventListener('pointercancel', function(e){
    if (joyPtrId === null || e.pointerId !== joyPtrId) return;
    joyPtrId = null;
    if (joyTouchId === null) joyReset();
  });
  // 터치 계열 — touch.identifier 로 추적
  joyZone.addEventListener('touchstart', function(e){
    const t = e.changedTouches && e.changedTouches[0];
    if (t){
      if (joyTouchId === null){ joyBegin(); joyTouchId = t.identifier; }
      if (t.identifier === joyTouchId) joyApply(t.clientX, t.clientY);
    }
    e.preventDefault();
  }, { passive: false });
  window.addEventListener('touchmove', function(e){
    if (joyTouchId === null) return;
    const t = touchById(e.changedTouches, joyTouchId);
    if (!t) return;
    joyApply(t.clientX, t.clientY);
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  function joyTouchEnd(e){
    if (joyTouchId === null) return;
    if (!touchById(e.changedTouches, joyTouchId)) return;
    joyReset();
  }
  window.addEventListener('touchend', joyTouchEnd, { passive: true });
  window.addEventListener('touchcancel', joyTouchEnd, { passive: true });

  // ---- (B) 점프 버튼 #jump ----
  let jumpPtrId = null, jumpTouchId = null, jumpHeld = false, jumpGestureAt = -99999, jumpClickTimer = 0;
  function jumpPress(){
    if (jumpHeld) return;
    jumpHeld = true; jumpGestureAt = jumpNow(); input.jumpHeld = true;
    jumpEl.classList.add('pressed');
    input.jumpQueued = true;
    try { if (!Sfx.muted) Sfx.init(); } catch (e){}
  }
  function jumpRelease(){
    jumpHeld = false; jumpPtrId = null; jumpTouchId = null; jumpGestureAt = jumpNow(); input.jumpHeld = false;
    jumpEl.classList.remove('pressed');
  }
  jumpEl.addEventListener('pointerdown', function(e){
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (jumpPtrId !== null && jumpPtrId !== e.pointerId) return;
    jumpPtrId = e.pointerId;
    jumpPress();
    e.preventDefault();
  });
  window.addEventListener('pointerup', function(e){ if (jumpPtrId !== null && e.pointerId === jumpPtrId) jumpRelease(); });
  window.addEventListener('pointercancel', function(e){ if (jumpPtrId !== null && e.pointerId === jumpPtrId && jumpTouchId === null) jumpRelease(); });
  jumpEl.addEventListener('pointerleave', function(e){ if (jumpPtrId !== null && e.pointerId === jumpPtrId) jumpRelease(); });
  jumpEl.addEventListener('touchstart', function(e){
    const t = e.changedTouches && e.changedTouches[0];
    if (t){
      if (jumpTouchId === null) jumpTouchId = t.identifier;
      if (t.identifier === jumpTouchId) jumpPress();
    }
    e.preventDefault();
  }, { passive: false });
  function jumpTouchEnd(e){
    if (jumpTouchId === null) return;
    if (!touchById(e.changedTouches, jumpTouchId)) return;
    jumpRelease();
  }
  window.addEventListener('touchend', jumpTouchEnd, { passive: true });
  window.addEventListener('touchcancel', jumpTouchEnd, { passive: true });
  // click 폴백 — 터치/포인터가 아예 안 오는 WebView 에서도 한 번은 점프. 250ms 중복 방지.
  jumpEl.addEventListener('click', function(e){
    if (e && e.preventDefault) e.preventDefault();
    if (jumpHeld){ jumpRelease(); return; }
    if (jumpNow() - jumpGestureAt < 250) return;
    jumpPress();
    clearTimeout(jumpClickTimer);
    jumpClickTimer = setTimeout(jumpRelease, 120);
  });

  // ---- (C) 키보드 ----
  window.addEventListener('keydown', function(e){
    const code = e.code;
    if (code === 'ArrowLeft' || code === 'KeyA'){ input.keys.Left = true; e.preventDefault(); }
    else if (code === 'ArrowRight' || code === 'KeyD'){ input.keys.Right = true; e.preventDefault(); }
    else if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW'){
      if (!e.repeat){ input.jumpQueued = true; input.jumpHeld = true; }
      if (code === 'Space') e.preventDefault();
    } else if (code === 'KeyR'){
      if (!e.repeat) resetToCheckpoint();
    } else if (code === 'Escape' || code === 'KeyP'){
      if (!e.repeat){ if (app.paused) resumeGame(); else if (app.screen === 'game') pauseGame(); }
    } else if (code === 'Enter'){
      if (app.screen === 'title' && !e.repeat) startRun(run.mode);
    }
  });
  window.addEventListener('keyup', function(e){
    const code = e.code;
    if (code === 'ArrowLeft' || code === 'KeyA') input.keys.Left = false;
    else if (code === 'ArrowRight' || code === 'KeyD') input.keys.Right = false;
    else if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') input.jumpHeld = false;
  });
  window.addEventListener('blur', function(){ input.keys = {}; input.jumpHeld = false; if (joyActive()) joyReset(); if (jumpHeld) jumpRelease(); });

  // ===================================================================
  // 18. UI WIRING
  // ===================================================================
  function bindTap(el, fn){
    if (!el) return;
    let last = 0;
    function go(ev){
      const now = jumpNow();
      if (now - last < 350) return;
      last = now;
      try { fn(ev); } catch (err){ showErrToast((err && err.message) || err); }
    }
    el.addEventListener('click', go);
    el.addEventListener('pointerup', function(e){ if (e.pointerType === 'mouse' && e.button !== 0) return; go(e); });
    el.addEventListener('touchend', go, { passive: true });
  }
  function wireUi(){
    bindTap(btnStart, function(){ startRun(run.mode); });
    bindTap(btnRetry, function(){ startRun(run.mode); });
    bindTap(btnTitle, function(){ toTitle(); });
    bindTap(menuBtn, function(){ pauseGame(); });
    bindTap(btnResume, function(){ resumeGame(); });
    bindTap(btnRestart, function(){ startRun(run.mode); });
    bindTap(btnExit, function(){ exitToHub(); });
    bindTap(muteBtn, function(){
      Sfx.init();
      Sfx.setMuted(!Sfx.muted);
      try { localStorage.setItem(K_MUTED, Sfx.muted ? '1' : '0'); } catch (e){}
      if (!Sfx.muted) Sfx.ui();
    });
    bindTap(orientBtn, function(){
      orientPref = ORIENT.land ? 'port' : 'land';
      try { localStorage.setItem(K_ORIENT, orientPref); } catch (e){}
      Sfx.ui();
      onResize();
    });
    for (const b of modeBtns){
      bindTap(b, function(){
        if (app.screen !== 'title') return;
        run.mode = b.dataset.mode;
        if (MODES.indexOf(run.mode) < 0) run.mode = 'easy';
        saveMode();
        refreshTitleUI();
        buildCpDots();
        Sfx.ui();
      });
    }
    // 허브(pb_avatar / pb_orient) 메시지
    window.addEventListener('message', function(e){
      const d = e && e.data; if (!d || typeof d !== 'object') return;
      if (d.type === 'pb_avatar' && d.avatar !== undefined){ avatar = normAvatar(d.avatar); }
      else if (d.type === 'pb_orient' && (d.mode === 'land' || d.mode === 'port')){
        if (orientPref !== d.mode){ orientPref = d.mode; try { localStorage.setItem(K_ORIENT, d.mode); } catch (err){} onResize(); }
      }
    });
  }

  // ===================================================================
  // 19. BOOT + LOOP + DEBUG API
  // ===================================================================
  let booted = false;
  let lastT = 0, acc = 0, frozen = false;
  function advance(sec, hz){
    const dt = 1 / (hz || 120);
    const n = Math.max(0, Math.round(sec / dt));
    for (let i = 0; i < n; i++) step(dt);
    try { render(); } catch (e){ showErrToast(e && e.message); }
  }
  function frame(t){
    requestAnimationFrame(frame);
    if (frozen) return;
    if (!lastT) lastT = t;
    let dt = (t - lastT) / 1000; lastT = t;
    if (!(dt > 0)) dt = 0;
    if (dt > 0.1) dt = 0.1;
    acc += dt;
    let guard = 0;
    try {
      while (acc >= CFG.STEP && guard < 30){ step(CFG.STEP); acc -= CFG.STEP; guard++; }
      if (guard >= 30) acc = 0;
    } catch (e){ acc = 0; showErrToast(e && e.message); }
    try { render(); } catch (e){ showErrToast(e && e.message); }
  }

  function boot(){
    buildWorld();
    initSprites();
    initEmbers();
    run.mode = loadMode();
    wireFirstGestureSound();
    wireUi();
    onResize();
    buildCpDots();
    refreshTitleUI();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', function(){ setTimeout(onResize, 80); setTimeout(onResize, 320); });
    app.screen = 'title'; app.paused = false; run.state = 'playing';
    setBodyState('title');
    hudEl.classList.add('hidden');
    titleEl.classList.remove('hidden');
    cam.y = TITLE_CAM_Y; cam.x = titleCamX();
    booted = true; app.booted = true;
    try { if (window.parent && window.parent !== window) window.parent.postMessage({ type: 'pb_ready' }, '*'); } catch (e){}
    lastT = 0; acc = 0;
    requestAnimationFrame(frame);
  }

  // ---------- QA / 디버그 훅 ----------
  window.__rage = {
    get booted(){ return booted; },
    orient: ORIENT,
    popupLog: popupLog,
    startRun: startRun, toTitle: toTitle, pauseGame: pauseGame, resumeGame: resumeGame,
    exitToHub: exitToHub, resetToCheckpoint: resetToCheckpoint,
    advance: advance,
    advanceUntil: function(predStr, maxSec, stepSec){
      const fn = new Function('R', 'return (' + predStr + ')(R);');
      const dt = stepSec || 0.02; let t = 0;
      while (t < maxSec){ step(dt); t += dt; if (fn(window.__rage)){ render(); return Math.round(t * 1000) / 1000; } }
      render(); return -1;
    },
    popupHas: function(sub){ return popupLog.some(function(p){ return p.text.indexOf(sub) >= 0; }); },
    clearLog: function(){ popupLog.length = 0; },
    setFrozen: function(v){ frozen = !!v; lastT = 0; acc = 0; },
    setMode: function(m){ if (MODES.indexOf(m) >= 0){ run.mode = m; saveMode(); refreshTitleUI(); buildCpDots(); } },
    spawnAt: function(floor, lx, ldy, vx, vy){
      const y = bY(floor) - (ldy || 0);
      P.x = lx; P.y = y; P.vx = vx || 0; P.vy = vy || 0; P.onGround = null; P.coyote = 0; P.jumpBuf = 0;
      P.invuln = 0; P.burn = 0; P.stun = 0; P.tumble = 0; P.squash = 0; P.walkT = 0; P.face = 1;
      run.floor = floor; run.state = 'playing'; run.deadT = 0; run.tf = 0; run.tfPhase = 0;
      cam.y = y - 70; cam.shakeT = 0; cam.shakeX = 0; cam.shakeY = 0;
      return { x: P.x, y: P.y };
    },
    spawnWorld: function(x, y, vx, vy){ P.x = x; P.y = y; P.vx = vx || 0; P.vy = vy || 0; P.onGround = null; P.coyote = 0; cam.y = y - 70; return { x: P.x, y: P.y }; },
    setJoy: function(x){ input.jx = x; },
    setKey: function(k, on){ input.keys[k] = !!on; },
    jump: function(){ input.jumpQueued = true; },
    releaseJump: function(){ input.jumpHeld = false; },
    traps: function(f){
      const fl = world.floors[f]; if (!fl) return null;
      return {
        plats: fl.plats.filter(function(p){ return !p.isBase; }).map(function(p){ return { kind: p.kind, x: p.x, y: p.y, w: p.w, dy: bY(f) - p.y, state: p.state, ox: p.ox, oy: p.oy, rot: p.rot, isMover: !!p.mv }; }),
        base: { x: world.baseByFloor[f].x, y: world.baseByFloor[f].y, w: world.baseByFloor[f].w },
        pistons: fl.pistons.map(function(ps){ return { side: ps.side, cy: ps.cy, cyDy: bY(f) - ps.cy, reach: ps.reach, ext: pistonExt(ps), t: ps.t, period: ps.period, warn: pistonWarn(ps) }; }),
        bars: fl.bars.map(function(b){ return { hx: b.hx, cy: b.cy, cyDy: bY(f) - b.cy, len: b.len, a: b.a, wSpd: b.wSpd }; }),
        lasers: fl.lasers.map(function(l){ return { axis: l.axis, x1: l.x1, x2: l.x2, y: l.y, x: l.x, y1: l.y1, y2: l.y2, on: laserActive(l), t: l.t, phase: l.phase }; }),
        springs: fl.springs.map(function(s){ return { x: s.x, top: s.top, baseTop: s.baseTop, w: s.w, dir: s.dir, kind: s.kind, cool: s.cool }; }),
        turboOn: fl.state.turboOn
      };
    },
    avatar: function(){ return Object.assign({}, avatar); },
    setAvatar: function(a){ avatar = normAvatar(a); },
    reloadAvatar: function(){ avatar = loadAvatar(); return Object.assign({}, avatar); },
    floors: function(){ return FLOORS.map(function(F, i){ return { i: i, name: F.name, hint: F.hint, base: F.base, plats: F.plats || [], movers: F.movers || [], springs: F.springs || [], pistons: F.pistons || [], lasers: F.lasers || [], bars: F.bars || [], hasTurbo: !!F.turbo, fakeFinish: !!F.fakeFinish, fakeCp: F.fakeCp || null }; }); },
    info: function(){
      return {
        booted: booted, screen: app.screen, paused: app.paused, state: run.state, mode: run.mode,
        floor: run.floor, floorNum: run.floor + 1, floorName: FLOORS[run.floor].name,
        maxFloor: run.maxFloor, maxFloorNum: run.maxFloor + 1, cp: run.cp, cpFloorNum: run.cp + 1,
        deaths: run.deaths, time: Math.round(run.time * 1000) / 1000,
        renderer: 'canvas2d', webgl: false,
        orient: { vw: ORIENT.vw, vh: ORIENT.vh, w: ORIENT.w, h: ORIENT.h, rot: ORIENT.rot, land: ORIENT.land },
        stage: { w: stage.w, h: stage.h, dpr: stage.dpr }, zoom: Math.round(cam.zoom * 1000) / 1000,
        cam: { x: cam.x, y: Math.round(cam.y * 10) / 10 },
        player: { x: Math.round(P.x * 100) / 100, y: Math.round(P.y * 100) / 100, vx: Math.round(P.vx), vy: Math.round(P.vy),
          onGround: !!P.onGround, onGroundKind: P.onGround ? P.onGround.kind : null, invuln: Math.round(P.invuln * 100) / 100, burn: Math.round(P.burn * 100) / 100, jumps: P.jumps },
        avatar: Object.assign({}, avatar),
        popups: popups.map(function(q){ return q.text; }),
        lastPopup: popupLog.length ? popupLog[popupLog.length - 1].text : null,
        popupCount: popupLog.length,
        best: JSON.parse(JSON.stringify(best)),
        muted: Sfx.muted, sfxCalls: Sfx.calls, audioReady: !!Sfx.ctx,
        victoryShown: run.victoryShown, clearMs: run.clearMs
      };
    },
    // 테스트 보조
    get P(){ return P; },
    get input(){ return input; },
    get run(){ return run; },
    get cam(){ return cam; },
    get world(){ return world; },
    resetAllTraps: resetAllTraps, respawn: respawn, killPlayer: killPlayer,
    laserActive: laserActive, pistonExt: pistonExt,
    flushPopups: function(){ popups.length = 0; }
  };

  try { boot(); } catch (e){
    try {
      fatalEl.hidden = false;
      fatalEl.innerHTML = '<div>게임을 시작하지 못했어요.</div><small>' + String((e && e.message) || e).slice(0, 120) + '</small>';
      titleEl.classList.add('hidden');
    } catch (e2){}
  }
})();
