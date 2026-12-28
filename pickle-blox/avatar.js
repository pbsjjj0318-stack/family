/* =====================================================================
   짭블록스 — PBAvatar (공용 캐릭터 꾸미기 · 순수 Canvas 2D 블록 아바타)
   허브 미리보기 · 숲속 99밤 · 스카이 오비가 같은 pb_avatar 를 그린다.
   WebGL · Three.js · 외부 요청 없음.
   ===================================================================== */
(function (global) {
  'use strict';

  var KEY = 'pb_avatar';

  var SKINS = [
    { id: '#f7dcc3', name: '밝은 살구' },
    { id: '#f0c6a2', name: '따뜻한 베이지' },
    { id: '#dfa97e', name: '골드 탠' },
    { id: '#c58a61', name: '허니 브라운' },
    { id: '#9b6845', name: '카라멜' },
    { id: '#70492f', name: '딥 코코아' }
  ];
  var HAIRS = [
    { id: 'short', name: '기본 숏컷' },
    { id: 'spiky', name: '스파이키' },
    { id: 'ponytail', name: '포니테일' },
    { id: 'twintail', name: '트윈테일' },
    { id: 'wavy', name: '긴 웨이브' },
    { id: 'bob', name: '보브 단발' },
    { id: 'parted', name: '가르마' },
    { id: 'beanie', name: '비니' },
    { id: 'bun', name: '뮤즈 똥머리' }
  ];
  var HAIR_COLORS = [
    { id: '#261b16', name: '블랙 브라운' },
    { id: '#4a2f20', name: '다크 브라운' },
    { id: '#7a4b2d', name: '체스트넛' },
    { id: '#b67a42', name: '허니 블론드' },
    { id: '#e4c26c', name: '골드 블론드' },
    { id: '#d7dbe6', name: '실버 화이트' },
    { id: '#a63b32', name: '루비 레드' },
    { id: '#4759b8', name: '미드나잇 블루' },
    { id: '#ef8fb8', name: '코튼 핑크' },
    { id: '#e35b9e', name: '베리 핑크' },
    { id: '#6fe0c4', name: '민트 글로우' }
  ];
  var FACES = [
    { id: 'smile', name: '기본 미소' },
    { id: 'sparkle', name: '반짝 눈' },
    { id: 'wink', name: '윙크' },
    { id: 'confident', name: '당당한 표정' },
    { id: 'cool', name: '시크 쿨' },
    { id: 'heart', name: '볼터치 하트' },
    { id: 'muse', name: '뮤즈 볼터치' }
  ];
  var ACCS = [
    { id: 'none', name: '없음' },
    { id: 'scarf', name: '레드 스카프' },
    { id: 'ribbon', name: '대형 리본' },
    { id: 'cat', name: '고양이 귀' },
    { id: 'heart_glasses', name: '하트 안경' },
    { id: 'sunglasses', name: '블랙 선글라스' },
    { id: 'crown', name: '황금 왕관' },
    { id: 'wings', name: '천사 날개' },
    { id: 'dragon_wings', name: '드래곤 날개' },
    { id: 'headphones', name: '헤드폰' },
    { id: 'wizard', name: '마법사 모자' },
    { id: 'cap', name: '야구모자' },
    { id: 'backpack', name: '등가방' },
    { id: 'turtle', name: '행운거북이 등껍질' },
    { id: 'sprout', name: '새싹 핀' },
    { id: 'star_pin', name: '별 핀' },
    { id: 'bunny', name: '토끼 귀' },
    { id: 'flower', name: '꽃 핀' }
  ];
  var TOPS = [
    { id: 'hoodie', name: '후드티' },
    { id: 'check', name: '체크 셔츠' },
    { id: 'rider', name: '라이더 재킷' },
    { id: 'sailor', name: '세일러 스쿨' },
    { id: 'armor', name: '아머 갑옷' },
    { id: 'cardigan', name: '가디건' },
    { id: 'tunic', name: '엔젤 튜닉' },
    { id: 'muse', name: '뮤즈 민트 후드' },
    { id: 'tee', name: '별 반팔 티' },
    { id: 'ribbon_shirt', name: '리본 블라우스' },
    { id: 'jersey', name: '스포츠 저지' }
  ];
  var TOP_COLORS = [
    { id: '#2f6f9e', name: '딥 오션' },
    { id: '#1f8a7a', name: '에메랄드' },
    { id: '#7a3f93', name: '로열 퍼플' },
    { id: '#b83d4a', name: '크림슨' },
    { id: '#c4762c', name: '앰버' },
    { id: '#3b4768', name: '미드나이트' },
    { id: '#2c2f3c', name: '차콜' },
    { id: '#e7e1d3', name: '아이보리' },
    { id: '#f2a3c4', name: '파스텔 핑크' },
    { id: '#8ecdf2', name: '스카이 블루' },
    { id: '#9be86a', name: '네온 라임' }
  ];
  var BOTTOMS = [
    { id: 'jeans', name: '청바지' },
    { id: 'skirt', name: '플리츠 스커트' },
    { id: 'cargo', name: '카고팬츠' },
    { id: 'shorts', name: '반바지' },
    { id: 'slacks', name: '슬랙스' },
    { id: 'training', name: '트레이닝' },
    { id: 'joggers', name: '스포티 조거' },
    { id: 'overall', name: '멜빵 바지' }
  ];
  var BOTTOM_COLORS = [
    { id: '#33476b', name: '딥 데님' },
    { id: '#2a2d3a', name: '차콜' },
    { id: '#586a40', name: '올리브' },
    { id: '#7b5b3e', name: '카키 브라운' },
    { id: '#3f4370', name: '인디고' },
    { id: '#777c88', name: '스톤 그레이' },
    { id: '#7d3341', name: '와인' },
    { id: '#d7d0bf', name: '샌드' },
    { id: '#f2a3c4', name: '파스텔 핑크' },
    { id: '#f7e2ec', name: '블러시 화이트' },
    { id: '#1b1c22', name: '제트 블랙' }
  ];
  var SHOES = [
    { id: 'sneakers', name: '스니커즈' },
    { id: 'ribbon_shoes', name: '리본 구두' },
    { id: 'combat_boots', name: '전투 부츠' },
    { id: 'hightop', name: '하이탑' }
  ];
  var SHOE_COLORS = [
    { id: '#f1f3f6', name: '클라우드 화이트' },
    { id: '#262a34', name: '블랙' },
    { id: '#b53b42', name: '레드' },
    { id: '#2e69b5', name: '블루' },
    { id: '#c58a3a', name: '골든 탠' },
    { id: '#4f8d68', name: '포레스트' },
    { id: '#f2a3c4', name: '파스텔 핑크' }
  ];

  var CATS = [
    { key: 'skin', label: '피부', glyph: '◐', colorKey: null, items: SKINS },
    { key: 'hair', label: '헤어', glyph: '✦', colorKey: 'hairColor', colors: HAIR_COLORS, colorLabel: '머리색', items: HAIRS },
    { key: 'face', label: '표정', glyph: '☺', colorKey: null, items: FACES },
    { key: 'acc', label: '악세사리', glyph: '♛', colorKey: null, items: ACCS },
    { key: 'top', label: '상의', glyph: '◈', colorKey: 'topColor', colors: TOP_COLORS, colorLabel: '옷 색상', items: TOPS },
    { key: 'bottom', label: '하의', glyph: '▤', colorKey: 'bottomColor', colors: BOTTOM_COLORS, colorLabel: '바지 색상', items: BOTTOMS },
    { key: 'shoes', label: '신발', glyph: '⬟', colorKey: 'shoeColor', colors: SHOE_COLORS, colorLabel: '신발 색상', items: SHOES }
  ];

  var DEFAULTS = {
    skin: '#f0c6a2',
    hair: 'short',
    hairColor: '#4a2f20',
    face: 'smile',
    acc: 'none',
    acc2: 'none',
    top: 'check',
    topColor: '#2f6f9e',
    bottom: 'jeans',
    bottomColor: '#33476b',
    shoes: 'sneakers',
    shoeColor: '#f1f3f6',
    char3d: 'girl1'
  };

  /* ---------- 3D 캐릭터 6종 (남자 3 · 여자 3) — 스프라이트 시트 sprites/chars3d.webp (3열×2행, 칸 320×400) ---------- */
  var CHAR3D = [
    { id: 'boy1',  name: '레드 야구점퍼',   sub: '브라운 헤어 · 민트 헤드폰',   sex: 'boy',  col: 0, row: 0 },
    { id: 'boy2',  name: '블루 스트릿',     sub: '화이트 캡 · 코발트 후드',     sex: 'boy',  col: 1, row: 0 },
    { id: 'boy3',  name: '골드 모험가',     sub: '체스트넛 헤어 · 스카이 재킷', sex: 'boy',  col: 2, row: 0 },
    { id: 'girl1', name: '라벤더 트윈테일', sub: '민트 크롭후드',               sex: 'girl', col: 0, row: 1 },
    { id: 'girl2', name: '핑크 캣 헤드폰',  sub: '갈색 단발 · 핑크 야구점퍼',   sex: 'girl', col: 1, row: 1 },
    { id: 'girl3', name: '스카이 세일러',   sub: '롱 헤어 · 옐로 스타 리본',    sex: 'girl', col: 2, row: 1 }
  ];
  var C3_W = 320, C3_H = 400;          /* 시트 한 칸 크기 */
  var C3_ART_H = 366, C3_BASE_Y = 392; /* 그림 키 · 발바닥 기준선(칸 안 좌표) */
  var C3_URL = 'sprites/chars3d.webp?v=20261228a';
  var c3 = { img: null, state: 'idle', wait: [] };   /* idle → loading → ready | error */
  function loadSprite(cb) {
    if (c3.state === 'ready' || c3.state === 'error') { if (cb) cb(c3.state === 'ready'); return; }
    if (cb) c3.wait.push(cb);
    if (c3.state === 'loading' || !global.Image) return;
    c3.state = 'loading';
    var img = new global.Image();
    function done(ok) {
      c3.state = ok ? 'ready' : 'error'; if (ok) c3.img = img;
      var w = c3.wait; c3.wait = [];
      for (var i = 0; i < w.length; i++) { try { w[i](ok); } catch (e) {} }
    }
    img.onload = function () { done((img.naturalWidth || img.width) > 0); };
    img.onerror = function () { done(false); };
    img.src = C3_URL;
  }
  function spriteReady() { return c3.state === 'ready' && !!c3.img; }
  function char3dCell(id) {
    for (var i = 0; i < CHAR3D.length; i++) if (CHAR3D[i].id === id) return CHAR3D[i];
    return CHAR3D[3];
  }
  function hasChar3d(id) { return typeof id === 'string' && hasChar3d.list.indexOf(id) >= 0; }
  hasChar3d.list = (function () { var a = []; for (var i = 0; i < CHAR3D.length; i++) a.push(CHAR3D[i].id); return a; })();

  /* 3D 스프라이트 캐릭터 — o: { id, x, y(발 위치), h(캐릭터 키 px), face(1 오른쪽 | -1 왼쪽), bob(px, 위로), tilt(rad), alpha }
     그림이 아직 안 왔거나 실패했으면 false (부르는 쪽에서 기존 블록 render 로 넘어가면 된다). */
  function drawChar3D(ctx, o) {
    if (!ctx || !spriteReady()) return false;
    var c = char3dCell(o.id);
    var h = Math.max(4, o.h || 64), sc = h / C3_ART_H;
    var face = o.face < 0 ? -1 : 1;
    var alpha = o.alpha === undefined ? 1 : o.alpha;
    var bob = o.bob || 0, tilt = o.tilt || 0;
    if (alpha <= 0) return true;
    ctx.save();
    if (alpha < 1) ctx.globalAlpha *= alpha;
    ctx.translate(o.x, o.y - bob);
    if (tilt) ctx.rotate(tilt);
    ctx.scale(face, 1);
    ctx.imageSmoothingEnabled = true;
    try { ctx.imageSmoothingQuality = 'high'; } catch (e) {}
    ctx.drawImage(c3.img, c.col * C3_W, c.row * C3_H, C3_W, C3_H,
      -C3_W * 0.5 * sc, -C3_BASE_Y * sc, C3_W * sc, C3_H * sc);
    ctx.restore();
    return true;
  }
  /* 동그란 미니 아바타용 — 얼굴·상반신만 네모로 잘라 (cx,cy) 가운데 size 크기로 */
  function drawChar3DHead(ctx, id, cx, cy, size) {
    if (!ctx || !spriteReady()) return false;
    var c = char3dCell(id), s = 240;
    ctx.imageSmoothingEnabled = true;
    try { ctx.imageSmoothingQuality = 'high'; } catch (e) {}
    ctx.drawImage(c3.img, c.col * C3_W + 40, c.row * C3_H + 18, s, s, cx - size / 2, cy - size / 2, size, size);
    return true;
  }

  /* 인기 프리셋 — 한 번에 전체 코디 적용 (전부 무료) */
  var PRESETS = [
    { id: 'muse_turtle', name: '뮤즈 행운거북이', emoji: '🐢', avatar: {
      skin: '#f7dcc3', hair: 'bun', hairColor: '#4a2f20', face: 'muse', acc: 'turtle', acc2: 'sprout',
      top: 'muse', topColor: '#6fe0c4', bottom: 'skirt', bottomColor: '#f7e2ec', shoes: 'sneakers', shoeColor: '#f1f3f6'
    } },
    { id: 'muse_cute', name: '뮤즈 큐트', emoji: '🎀', avatar: {
      skin: '#f7dcc3', hair: 'twintail', hairColor: '#e35b9e', face: 'muse', acc: 'ribbon', acc2: 'star_pin',
      top: 'muse', topColor: '#f2a3c4', bottom: 'skirt', bottomColor: '#ffffff', shoes: 'ribbon_shoes', shoeColor: '#f2a3c4'
    } },
    { id: 'muse_star', name: '뮤즈 스타', emoji: '⭐', avatar: {
      skin: '#f7dcc3', hair: 'wavy', hairColor: '#4759b8', face: 'muse', acc: 'star_pin', acc2: 'wings',
      top: 'muse', topColor: '#8ecdf2', bottom: 'shorts', bottomColor: '#33476b', shoes: 'hightop', shoeColor: '#f1f3f6'
    } },
    { id: 'muse_bunny', name: '뮤즈 토끼', emoji: '🐰', avatar: {
      skin: '#f7dcc3', hair: 'bob', hairColor: '#ef8fb8', face: 'muse', acc: 'bunny', acc2: 'flower',
      top: 'muse', topColor: '#ffffff', bottom: 'skirt', bottomColor: '#f2a3c4', shoes: 'ribbon_shoes', shoeColor: '#f1f3f6'
    } },
    { id: 'cute_pink', name: '큐트 핑크', emoji: '🎀', avatar: {
      skin: '#f7dcc3', hair: 'twintail', hairColor: '#e35b9e', face: 'sparkle', acc: 'ribbon', acc2: 'none',
      top: 'hoodie', topColor: '#f2a3c4', bottom: 'skirt', bottomColor: '#f7e2ec', shoes: 'ribbon_shoes', shoeColor: '#f1f3f6'
    } },
    { id: 'sky_angel', name: '스카이 엔젤', emoji: '👼', avatar: {
      skin: '#f7dcc3', hair: 'wavy', hairColor: '#e4c26c', face: 'sparkle', acc: 'wings', acc2: 'none',
      top: 'tunic', topColor: '#e7e1d3', bottom: 'skirt', bottomColor: '#bcd9ff', shoes: 'sneakers', shoeColor: '#f1f3f6'
    } },
    { id: 'cat_girl', name: '고양이 소녀', emoji: '🐱', avatar: {
      skin: '#f7dcc3', hair: 'bob', hairColor: '#261b16', face: 'heart', acc: 'cat', acc2: 'heart_glasses',
      top: 'cardigan', topColor: '#f2a3c4', bottom: 'skirt', bottomColor: '#33476b', shoes: 'ribbon_shoes', shoeColor: '#262a34'
    } },
    { id: 'street_cool', name: '스트릿 쿨', emoji: '🧢', avatar: {
      skin: '#dfa97e', hair: 'spiky', hairColor: '#261b16', face: 'cool', acc: 'cap', acc2: 'sunglasses',
      top: 'hoodie', topColor: '#2c2f3c', bottom: 'cargo', bottomColor: '#586a40', shoes: 'hightop', shoeColor: '#f1f3f6'
    } },
    { id: 'dark_knight', name: '다크 나이트', emoji: '⚔️', avatar: {
      skin: '#f0c6a2', hair: 'parted', hairColor: '#261b16', face: 'confident', acc: 'crown', acc2: 'none',
      top: 'armor', topColor: '#2c2f3c', bottom: 'slacks', bottomColor: '#1b1c22', shoes: 'combat_boots', shoeColor: '#262a34'
    } },
    { id: 'neon_gamer', name: '네온 게이머', emoji: '🎧', avatar: {
      skin: '#f0c6a2', hair: 'beanie', hairColor: '#9be86a', face: 'cool', acc: 'headphones', acc2: 'none',
      top: 'rider', topColor: '#7a3f93', bottom: 'training', bottomColor: '#1b1c22', shoes: 'hightop', shoeColor: '#9be86a'
    } }
  ];

  function isHex(v) { return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v); }
  function hasId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return true; return false; }

  function normalize(raw) {
    var out = {};
    for (var k in DEFAULTS) out[k] = DEFAULTS[k];
    if (!raw || typeof raw !== 'object') return out;
    if (hasChar3d(raw.char3d)) out.char3d = raw.char3d;
    if (isHex(raw.skin)) out.skin = raw.skin;
    if (isHex(raw.hairColor)) out.hairColor = raw.hairColor;
    if (isHex(raw.topColor)) out.topColor = raw.topColor;
    if (isHex(raw.bottomColor)) out.bottomColor = raw.bottomColor;
    if (isHex(raw.shoeColor)) out.shoeColor = raw.shoeColor;
    if (hasId(HAIRS, raw.hair)) out.hair = raw.hair;
    if (hasId(FACES, raw.face)) out.face = raw.face;
    if (hasId(ACCS, raw.acc)) out.acc = raw.acc;
    if (hasId(ACCS, raw.acc2)) out.acc2 = raw.acc2;
    if (out.acc2 === out.acc) out.acc2 = 'none';
    if (hasId(TOPS, raw.top)) out.top = raw.top;
    if (hasId(BOTTOMS, raw.bottom)) out.bottom = raw.bottom;
    if (hasId(SHOES, raw.shoes)) out.shoes = raw.shoes;
    return out;
  }

  function load() {
    try {
      var raw = global.localStorage ? global.localStorage.getItem(KEY) : null;
      return normalize(raw ? JSON.parse(raw) : null);
    } catch (e) { return normalize(null); }
  }

  function save(avatar) {
    var a = normalize(avatar);
    try { if (global.localStorage) global.localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) {}
    return a;
  }

  function pick(list) { return list[(Math.random() * list.length) | 0].id; }
  function random() {
    return {
      skin: pick(SKINS),
      hair: pick(HAIRS),
      hairColor: pick(HAIR_COLORS),
      face: pick(FACES),
      acc: pick(ACCS),
      acc2: 'none',
      top: pick(TOPS),
      topColor: pick(TOP_COLORS),
      bottom: pick(BOTTOMS),
      bottomColor: pick(BOTTOM_COLORS),
      shoes: pick(SHOES),
      shoeColor: pick(SHOE_COLORS),
      char3d: pick(CHAR3D)
    };
  }

  /* ---------- colour helpers ---------- */
  function hexRgb(hex) {
    if (typeof hex !== 'string') return [120, 120, 130];
    var h = hex.charAt(0) === '#' ? hex.slice(1) : hex;
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    var n = parseInt(h, 16);
    if (isNaN(n)) return [120, 120, 130];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbCss(c) {
    return 'rgb(' + Math.max(0, Math.min(255, c[0] | 0)) + ',' + Math.max(0, Math.min(255, c[1] | 0)) + ',' + Math.max(0, Math.min(255, c[2] | 0)) + ')';
  }
  function shade(hex, amt) {
    var c = hexRgb(hex);
    var t = amt < 0 ? 0 : 255, k = Math.abs(amt);
    var out = [c[0] + (t - c[0]) * k, c[1] + (t - c[1]) * k, c[2] + (t - c[2]) * k];
    function hh(v) { var s = Math.max(0, Math.min(255, Math.round(v))).toString(16); return s.length < 2 ? '0' + s : s; }
    return '#' + hh(out[0]) + hh(out[1]) + hh(out[2]);
  }
  function blend(hexA, hexB, t) {
    var a = hexRgb(hexA), b = hexRgb(hexB);
    function hh(v) { var q = Math.max(0, Math.min(255, Math.round(v))).toString(16); return q.length < 2 ? '0' + q : q; }
    return '#' + hh(a[0] + (b[0] - a[0]) * t) + hh(a[1] + (b[1] - a[1]) * t) + hh(a[2] + (b[2] - a[2]) * t);
  }

  /* ---------- 3x3 rotations (row-major) ---------- */
  var I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  function rotX(a) { var c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }
  function rotZ(a) { var c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; }
  function mul(a, b) {
    var o = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) {
      o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
    }
    return o;
  }
  function mv(m, v) {
    return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
            m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
            m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
  }

  /* ---------- box model builder ---------- */
  function boxes(avatar, pose) {
    var av = normalize(avatar);
    pose = pose || {};
    var legL = pose.legL || 0, legR = pose.legR || 0;
    var armL = pose.armL || 0, armR = pose.armR || 0;
    var armLz = pose.armLz === undefined ? 0.07 : pose.armLz;
    var armRz = pose.armRz === undefined ? -0.07 : pose.armRz;

    var skin = av.skin, skinD = shade(skin, -0.14), skinL = shade(skin, 0.12);
    var hair = av.hairColor, hairD = shade(hair, -0.24), hairL = shade(hair, 0.2);
    var top = av.topColor, topD = shade(top, -0.24), topL = shade(top, 0.22);
    var bottom = av.bottomColor, bottomD = shade(bottom, -0.22), bottomL = shade(bottom, 0.18);
    var shoe = av.shoeColor, shoeD = shade(shoe, -0.24), shoeL = shade(shoe, 0.2);
    var eye = '#19151d';
    var mouth = shade(skin, -0.46);
    var eyeK = pose.eyeK === undefined ? 1 : Math.max(0.08, Math.min(1, pose.eyeK)); /* 눈 깜빡임(1=뜸, 작을수록 감음) */
    var blush = blend(skin, '#ff5f86', 0.42); /* 볼터치 */

    var list = [];

    function pushR(pv, R, c0, h, col) {
      var Rm = R || I3;
      var off = mv(Rm, c0);
      list.push({
        c: [pv[0] + off[0], pv[1] + off[1], pv[2] + off[2]],
        h: h, col: col,
        ax: mv(Rm, [1, 0, 0]), ay: mv(Rm, [0, 1, 0]), az: mv(Rm, [0, 0, 1])
      });
    }
    function push(c, h, col) { pushR([0, 0, 0], I3, c, h, col); }
    function pushRotZ(c, h, a, col) { pushR(c, rotZ(a), [0, 0, 0], h, col); }

    /* ----- legs & shoes ----- */
    function addLeg(sx, angle) {
      var pv = [sx * 0.19, 0.64, 0], R = rotX(angle);
      var style = av.bottom;
      if (style === 'skirt') {
        pushR(pv, R, [0, -0.41, 0], [0.132, 0.17, 0.155], skin);
        pushR(pv, R, [0, -0.30, 0], [0.138, 0.035, 0.16], skinL);
      } else if (style === 'shorts') {
        pushR(pv, R, [0, -0.14, 0], [0.156, 0.175, 0.18], bottom);
        pushR(pv, R, [0, -0.185, 0.004], [0.16, 0.03, 0.185], bottomL);
        pushR(pv, R, [0, -0.41, 0], [0.132, 0.16, 0.155], skin);
      } else {
        pushR(pv, R, [0, -0.28, 0], [0.15, 0.28, 0.17], bottom);
        if (style === 'jeans') {
          pushR(pv, R, [0, -0.28, 0.173], [0.032, 0.25, 0.012], bottomL);
          pushR(pv, R, [sx * 0.152, -0.27, 0.0], [0.025, 0.23, 0.155], bottomD);
        } else if (style === 'cargo') {
          pushR(pv, R, [sx * 0.153, -0.30, 0.01], [0.034, 0.13, 0.115], bottomD);
          pushR(pv, R, [sx * 0.157, -0.255, 0.01], [0.042, 0.035, 0.125], bottomL);
        } else if (style === 'slacks') {
          pushR(pv, R, [0, -0.50, 0.0], [0.158, 0.05, 0.178], bottomL);
          pushR(pv, R, [0, -0.28, 0.173], [0.022, 0.25, 0.012], bottomD);
        } else if (style === 'training') {
          pushR(pv, R, [sx * 0.153, -0.29, 0], [0.028, 0.24, 0.06], '#f1e9d8');
          pushR(pv, R, [0, -0.28, 0.173], [0.02, 0.25, 0.012], '#f1e9d8');
        } else if (style === 'joggers') {
          pushR(pv, R, [sx * 0.154, -0.30, 0], [0.03, 0.22, 0.16], topL);
          pushR(pv, R, [0, -0.515, 0], [0.16, 0.05, 0.18], '#f4f5f7');
          pushR(pv, R, [0, -0.44, 0], [0.154, 0.024, 0.174], bottomD);
        }
      }

      var sh = av.shoes;
      if (sh === 'ribbon_shoes') {
        pushR(pv, R, [0, -0.585, 0.045], [0.168, 0.06, 0.215], shoe);
        pushR(pv, R, [0, -0.648, 0.04], [0.176, 0.022, 0.225], shoeD);
        pushR(pv, R, [0, -0.535, 0.105], [0.145, 0.032, 0.06], shoeL);
        pushRotZ([pv[0] - 0.07, pv[1] - 0.532, pv[2] + 0.165], [0.055, 0.035, 0.028], 0.45, shoeL);
        pushRotZ([pv[0] + 0.07, pv[1] - 0.532, pv[2] + 0.165], [0.055, 0.035, 0.028], -0.45, shoeL);
        push([pv[0], pv[1] - 0.535, pv[2] + 0.175], [0.032, 0.032, 0.03], '#ffffff');
      } else if (sh === 'combat_boots') {
        pushR(pv, R, [0, -0.42, 0], [0.162, 0.21, 0.18], shoe);
        pushR(pv, R, [0, -0.235, 0], [0.172, 0.04, 0.19], shoeL);
        pushR(pv, R, [0, -0.44, 0.184], [0.118, 0.15, 0.02], shoeD);
        pushR(pv, R, [0, -0.345, 0.205], [0.13, 0.014, 0.01], '#d8d2c4');
        pushR(pv, R, [0, -0.405, 0.205], [0.13, 0.014, 0.01], '#d8d2c4');
        pushR(pv, R, [0, -0.465, 0.205], [0.13, 0.014, 0.01], '#d8d2c4');
        pushR(pv, R, [0, -0.59, 0.04], [0.178, 0.075, 0.225], shoe);
        pushR(pv, R, [0, -0.663, 0.04], [0.185, 0.026, 0.232], shoeD);
        pushR(pv, R, [0, -0.55, 0.13], [0.15, 0.03, 0.10], shoeL);
      } else if (sh === 'hightop') {
        pushR(pv, R, [0, -0.47, 0], [0.16, 0.16, 0.18], shoe);
        pushR(pv, R, [0, -0.325, 0], [0.172, 0.04, 0.19], shoeL);
        pushR(pv, R, [0, -0.575, 0.04], [0.17, 0.07, 0.22], shoe);
        pushR(pv, R, [0, -0.648, 0.04], [0.178, 0.03, 0.23], '#f4f5f7');
        pushR(pv, R, [0, -0.59, 0.185], [0.13, 0.052, 0.045], '#f4f5f7');
        pushR(pv, R, [0, -0.45, 0.186], [0.10, 0.03, 0.018], '#f4f5f7');
        pushR(pv, R, [sx * 0.155, -0.49, 0], [0.022, 0.12, 0.135], shoeL);
      } else {
        pushR(pv, R, [0, -0.575, 0.04], [0.168, 0.07, 0.215], shoe);
        pushR(pv, R, [0, -0.642, 0.04], [0.178, 0.028, 0.23], '#f2f3f5');
        pushR(pv, R, [0, -0.55, 0.118], [0.145, 0.022, 0.07], shoeL);
        pushR(pv, R, [0, -0.585, 0.205], [0.115, 0.038, 0.036], '#f2f3f5');
        pushR(pv, R, [sx * 0.154, -0.575, 0.0], [0.02, 0.06, 0.13], shoeL);
      }
    }
    addLeg(-1, legL);
    addLeg(1, legR);

    /* ----- pleated skirt (keeps its shape on the hips) ----- */
    if (av.bottom === 'skirt') {
      push([0, 0.69, 0], [0.385, 0.055, 0.235], bottomD);
      push([0, 0.54, 0], [0.43, 0.175, 0.29], bottom);
      push([0, 0.395, 0], [0.462, 0.062, 0.312], bottomL);
      var pleatX = [-0.32, -0.16, 0, 0.16, 0.32];
      for (var pi2 = 0; pi2 < pleatX.length; pi2++) {
        push([pleatX[pi2], 0.54, 0.297], [0.027, 0.16, 0.012], pi2 % 2 ? bottomD : bottomL);
        push([pleatX[pi2], 0.54, -0.297], [0.027, 0.16, 0.012], pi2 % 2 ? bottomD : bottomL);
      }
      push([-0.435, 0.54, 0], [0.012, 0.165, 0.25], bottomD);
      push([0.435, 0.54, 0], [0.012, 0.165, 0.25], bottomD);
    }

    /* ----- back accessories (wings / dragon wings / backpack) — acc & acc2 ----- */
    var accList = [av.acc, av.acc2];
    for (var ai = 0; ai < accList.length; ai++) {
      var backAcc = accList[ai];
      if (backAcc === 'wings') {
        for (var ws = -1; ws <= 1; ws += 2) {
          pushRotZ([ws * 0.56, 1.25, -0.28], [0.30, 0.085, 0.055], ws * 0.44, '#f2f6ff');
          pushRotZ([ws * 0.67, 1.09, -0.28], [0.32, 0.08, 0.05], ws * 0.24, '#e0eaff');
          pushRotZ([ws * 0.58, 0.93, -0.28], [0.24, 0.07, 0.045], -ws * 0.10, '#cfdcff');
          pushRotZ([ws * 0.37, 1.31, -0.27], [0.12, 0.10, 0.05], ws * 0.78, '#ffffff');
          pushRotZ([ws * 0.74, 1.24, -0.27], [0.16, 0.06, 0.045], ws * 0.55, '#f8fbff');
        }
      } else if (backAcc === 'dragon_wings') {
        for (var dw = -1; dw <= 1; dw += 2) {
          pushRotZ([dw * 0.52, 1.28, -0.29], [0.28, 0.085, 0.06], dw * 0.52, '#7a2038');
          pushRotZ([dw * 0.63, 1.10, -0.29], [0.30, 0.08, 0.055], dw * 0.30, '#a12a48');
          pushRotZ([dw * 0.53, 0.92, -0.29], [0.23, 0.07, 0.05], -dw * 0.06, '#5c1830');
          pushRotZ([dw * 0.36, 1.33, -0.28], [0.12, 0.10, 0.05], dw * 0.86, '#d94a5c');
          pushRotZ([dw * 0.80, 1.22, -0.29], [0.105, 0.048, 0.045], dw * 0.96, '#ffb35a');
          pushRotZ([dw * 0.85, 1.06, -0.29], [0.09, 0.042, 0.04], dw * 0.76, '#ffb35a');
          push([dw * 0.30, 1.19, -0.25], [0.05, 0.15, 0.05], '#3c1224');
          pushRotZ([dw * 0.56, 1.16, -0.34], [0.18, 0.028, 0.028], dw * 0.38, '#e0636b');
        }
      } else if (backAcc === 'backpack') {
        push([0, 1.04, -0.34], [0.28, 0.31, 0.12], '#6b4b2d');
        push([0, 1.27, -0.37], [0.29, 0.09, 0.13], '#8a6844');
        push([0, 1.02, -0.467], [0.18, 0.12, 0.022], '#85623d');
        push([0, 1.34, -0.31], [0.085, 0.035, 0.03], '#4a3320');
        push([0, 1.25, -0.495], [0.035, 0.045, 0.015], '#d9b36a');
      } else if (backAcc === 'turtle') {
        push([0, 1.04, -0.33], [0.30, 0.32, 0.13], '#4e9e63');
        push([0, 1.04, -0.45], [0.23, 0.24, 0.045], '#67bd7d');
        push([0, 1.04, -0.49], [0.13, 0.14, 0.02], '#8fd8a8');
        push([-0.16, 1.20, -0.47], [0.07, 0.07, 0.02], '#5aa873');
        push([0.16, 1.20, -0.47], [0.07, 0.07, 0.02], '#5aa873');
        push([-0.16, 0.88, -0.47], [0.07, 0.07, 0.02], '#5aa873');
        push([0.16, 0.88, -0.47], [0.07, 0.07, 0.02], '#5aa873');
        push([0, 1.38, -0.30], [0.09, 0.05, 0.06], '#f7e2a8');
      }
    }

    /* ----- torso (top style) ----- */
    var topStyle = av.top;
    push([0, 1.0, 0], [0.39, 0.36, 0.22], top);

    if (topStyle === 'check') {
      push([-0.14, 1.0, 0.228], [0.045, 0.33, 0.009], topL);
      push([0.14, 1.0, 0.228], [0.045, 0.33, 0.009], topL);
      push([0, 0.87, 0.228], [0.37, 0.038, 0.009], topL);
      push([0, 1.13, 0.228], [0.37, 0.038, 0.009], topL);
      push([0, 1.34, 0.225], [0.17, 0.038, 0.02], topD);
      push([-0.24, 1.34, 0.10], [0.075, 0.038, 0.12], topD);
      push([0.24, 1.34, 0.10], [0.075, 0.038, 0.12], topD);
      // back pattern
      push([-0.14, 1.0, -0.228], [0.045, 0.33, 0.009], topL);
      push([0.14, 1.0, -0.228], [0.045, 0.33, 0.009], topL);
      push([0, 1.0, -0.228], [0.37, 0.038, 0.009], topL);
    } else if (topStyle === 'hoodie') {
      push([0, 1.31, -0.15], [0.28, 0.125, 0.15], topD);
      push([0, 0.79, 0.229], [0.245, 0.12, 0.018], topD);
      push([-0.245, 0.80, 0.235], [0.055, 0.09, 0.014], topL);
      push([0.245, 0.80, 0.235], [0.055, 0.09, 0.014], topL);
      push([-0.07, 1.12, 0.238], [0.017, 0.145, 0.01], '#f4efe2');
      push([0.07, 1.12, 0.238], [0.017, 0.145, 0.01], '#f4efe2');
      push([0, 0.66, 0], [0.40, 0.048, 0.23], topD);
      push([0, 1.34, 0.02], [0.31, 0.055, 0.25], topL);
    } else if (topStyle === 'rider') {
      push([0, 1.0, 0.229], [0.021, 0.33, 0.012], '#e6dfd0');
      push([-0.105, 1.28, 0.231], [0.085, 0.055, 0.016], topD);
      push([0.105, 1.28, 0.231], [0.085, 0.055, 0.016], topD);
      push([0, 0.68, 0], [0.405, 0.055, 0.232], topD);
      push([-0.23, 0.98, 0.231], [0.075, 0.06, 0.014], topL);
      push([0.23, 0.98, 0.231], [0.075, 0.06, 0.014], topL);
      push([0.0, 1.19, 0.235], [0.03, 0.03, 0.014], '#d6b05d');
    } else if (topStyle === 'sailor') {
      push([0, 1.31, 0.0], [0.335, 0.10, 0.245], '#2b3558');
      push([-0.205, 1.245, 0.232], [0.115, 0.11, 0.02], '#2b3558');
      push([0.205, 1.245, 0.232], [0.115, 0.11, 0.02], '#2b3558');
      push([0, 1.30, 0.246], [0.085, 0.075, 0.018], '#f4f0e4');
      push([0, 1.155, 0.246], [0.032, 0.16, 0.026], '#d84a4c');
      pushRotZ([-0.06, 1.23, 0.25], [0.065, 0.036, 0.022], 0.38, '#e45b5c');
      pushRotZ([0.06, 1.23, 0.25], [0.065, 0.036, 0.022], -0.38, '#e45b5c');
      push([0, 1.035, 0.234], [0.15, 0.02, 0.018], '#f4f0e4');
      push([0, 0.72, 0], [0.405, 0.052, 0.232], '#2b3558');
      push([-0.165, 1.08, 0.234], [0.022, 0.022, 0.014], '#e8c45c');
      push([0.165, 1.08, 0.234], [0.022, 0.022, 0.014], '#e8c45c');
    } else if (topStyle === 'cardigan') {
      push([0, 1.0, 0.231], [0.115, 0.335, 0.018], '#f5f0e6');
      push([0, 1.305, 0.238], [0.11, 0.052, 0.02], '#e2dccf');
      push([-0.105, 1.0, 0.244], [0.016, 0.33, 0.014], topD);
      push([0.105, 1.0, 0.244], [0.016, 0.33, 0.014], topD);
      push([0.045, 1.15, 0.253], [0.022, 0.022, 0.014], '#d1b16b');
      push([0.045, 0.99, 0.253], [0.022, 0.022, 0.014], '#d1b16b');
      push([0.045, 0.83, 0.253], [0.022, 0.022, 0.014], '#d1b16b');
      push([0, 0.665, 0], [0.405, 0.05, 0.232], topD);
      push([-0.245, 0.86, 0.234], [0.085, 0.08, 0.018], topD);
      push([0.245, 0.86, 0.234], [0.085, 0.08, 0.018], topD);
      push([-0.20, 0.83, 0.253], [0.02, 0.02, 0.014], topL);
      push([0.20, 0.83, 0.253], [0.02, 0.02, 0.014], topL);
    } else if (topStyle === 'armor') {
      push([0, 1.05, 0.236], [0.32, 0.255, 0.03], topL);
      push([0, 1.24, 0.246], [0.28, 0.045, 0.026], topD);
      push([0, 1.07, 0.267], [0.058, 0.075, 0.014], '#ffdc86');
      push([0, 0.68, 0], [0.415, 0.06, 0.238], topD);
      push([0, 0.68, 0.24], [0.065, 0.055, 0.016], '#ffdc86');
      push([-0.22, 0.94, 0.246], [0.085, 0.06, 0.02], topD);
      push([0.22, 0.94, 0.246], [0.085, 0.06, 0.02], topD);
    } else if (topStyle === 'tunic') {
      push([0, 0.60, 0], [0.425, 0.18, 0.245], top);
      push([0, 0.70, 0.248], [0.40, 0.04, 0.016], topL);
      push([0, 0.78, 0], [0.43, 0.05, 0.25], topD);
      push([0, 0.78, 0.253], [0.06, 0.055, 0.016], '#e9c566');
      push([0, 1.30, 0], [0.47, 0.085, 0.27], topD);
      pushRotZ([0.16, 1.06, 0.234], [0.07, 0.26, 0.014], -0.36, topL);
      push([-0.3, 1.0, 0.228], [0.045, 0.31, 0.012], topD);
    }

    if (topStyle === 'muse') {
      push([0, 1.31, -0.15], [0.28, 0.125, 0.15], topD);
      push([0, 0.92, 0.229], [0.20, 0.22, 0.018], '#fff7e8');
      push([0, 0.92, 0.242], [0.13, 0.15, 0.010], '#8fd8a8');
      push([0, 0.97, 0.250], [0.055, 0.045, 0.008], '#5aa873');
      push([-0.07, 1.12, 0.238], [0.017, 0.145, 0.01], '#ffffff');
      push([0.07, 1.12, 0.238], [0.017, 0.145, 0.01], '#ffffff');
      push([0, 0.66, 0], [0.40, 0.048, 0.23], topD);
      push([0, 1.34, 0.02], [0.31, 0.055, 0.25], topL);
    }

    if (topStyle === 'tee') {
      push([0, 1.06, 0.232], [0.20, 0.15, 0.014], topL);
      pushRotZ([0, 1.06, 0.243], [0.075, 0.075, 0.010], 0.78, '#fff3c4');
      push([0, 1.06, 0.249], [0.04, 0.04, 0.008], '#ffd35a');
      push([0, 1.355, 0.215], [0.16, 0.035, 0.03], topD);
    } else if (topStyle === 'ribbon_shirt') {
      push([0, 1.30, 0.228], [0.20, 0.075, 0.02], '#ffffff');
      push([-0.095, 1.26, 0.236], [0.085, 0.055, 0.018], '#f4f0e4');
      push([0.095, 1.26, 0.236], [0.085, 0.055, 0.018], '#f4f0e4');
      push([0, 1.16, 0.238], [0.055, 0.045, 0.018], '#e84973');
      pushRotZ([-0.085, 1.17, 0.236], [0.075, 0.045, 0.02], 0.35, '#f5668b');
      pushRotZ([0.085, 1.17, 0.236], [0.075, 0.045, 0.02], -0.35, '#f5668b');
      push([-0.045, 1.08, 0.24], [0.035, 0.075, 0.016], '#d93b65');
      push([0.045, 1.08, 0.24], [0.035, 0.075, 0.016], '#d93b65');
      push([0, 0.74, 0], [0.395, 0.04, 0.225], topD);
      push([0, 0.72, 0.232], [0.39, 0.022, 0.012], '#ffffff');
    } else if (topStyle === 'jersey') {
      push([0, 1.16, 0.229], [0.385, 0.05, 0.016], topL);
      push([0, 0.88, 0.229], [0.385, 0.05, 0.016], topL);
      push([0, 1.02, 0.234], [0.15, 0.13, 0.016], '#ffffff');
      push([0, 1.02, 0.243], [0.10, 0.08, 0.010], topD);
      push([0, 1.30, 0], [0.10, 0.06, 0.24], topD);
      push([0, 0.66, 0], [0.40, 0.045, 0.23], topD);
    }

    /* ----- overall (멜빵 바지): 앞 가슴판 + 멜빵끈 ----- */
    if (av.bottom === 'overall') {
      push([0, 1.02, 0.232], [0.255, 0.23, 0.022], bottom);
      push([0, 1.02, 0.246], [0.12, 0.11, 0.012], bottomL);
      push([-0.17, 1.25, 0.233], [0.055, 0.20, 0.02], bottom);
      push([0.17, 1.25, 0.233], [0.055, 0.20, 0.02], bottom);
      push([-0.17, 1.345, 0.236], [0.075, 0.03, 0.022], bottomL);
      push([0.17, 1.345, 0.236], [0.075, 0.03, 0.022], bottomL);
      push([-0.13, 1.10, 0.248], [0.028, 0.028, 0.010], '#ffd35a');
      push([0.13, 1.10, 0.248], [0.028, 0.028, 0.010], '#ffd35a');
      push([-0.17, 1.25, -0.233], [0.055, 0.20, 0.02], bottom);
      push([0.17, 1.25, -0.233], [0.055, 0.20, 0.02], bottom);
    }

    /* ----- front straps for backpack (acc or acc2) ----- */
    if (av.acc === 'backpack' || av.acc2 === 'backpack') {
      push([-0.21, 1.02, 0.229], [0.036, 0.29, 0.014], '#4a3320');
      push([0.21, 1.02, 0.229], [0.036, 0.29, 0.014], '#4a3320');
    }

    /* ----- arms ----- */
    function addArm(sx, angleX, angleZ) {
      var pv = [sx * 0.52, 1.30, 0], R = mul(rotZ(angleZ), rotX(angleX));
      if (topStyle === 'tee' || topStyle === 'jersey') {
        pushR(pv, R, [0, -0.13, 0], [0.122, 0.145, 0.15], top);
        pushR(pv, R, [0, -0.285, 0], [0.125, 0.03, 0.155], topD);
        pushR(pv, R, [0, -0.39, 0], [0.105, 0.17, 0.13], skin);
      } else if (topStyle === 'ribbon_shirt') {
        pushR(pv, R, [0, -0.12, 0], [0.152, 0.16, 0.175], top);
        pushR(pv, R, [0, -0.265, 0], [0.132, 0.03, 0.157], '#ffffff');
        pushR(pv, R, [0, -0.40, 0], [0.106, 0.185, 0.132], skin);
      } else if (topStyle === 'sailor') {
        pushR(pv, R, [0, -0.25, 0], [0.122, 0.255, 0.15], top);
        pushR(pv, R, [0, -0.40, 0], [0.13, 0.028, 0.16], '#f4f0e4');
        pushR(pv, R, [0, -0.475, 0], [0.132, 0.07, 0.162], '#2b3558');
      } else if (topStyle === 'cardigan') {
        pushR(pv, R, [0, -0.25, 0], [0.122, 0.255, 0.15], top);
        pushR(pv, R, [0, -0.455, 0], [0.13, 0.075, 0.16], topD);
        pushR(pv, R, [0, -0.385, 0], [0.132, 0.022, 0.162], topL);
      } else if (topStyle === 'armor') {
        pushR(pv, R, [0, -0.06, 0], [0.175, 0.105, 0.185], topL);
        pushR(pv, R, [0, -0.15, 0], [0.18, 0.035, 0.19], topD);
        pushR(pv, R, [0, -0.27, 0], [0.122, 0.21, 0.15], top);
        pushR(pv, R, [0, -0.47, 0], [0.128, 0.075, 0.157], topL);
      } else if (topStyle === 'tunic') {
        pushR(pv, R, [0, -0.25, 0], [0.122, 0.255, 0.15], top);
        pushR(pv, R, [0, -0.44, 0], [0.127, 0.07, 0.157], topD);
      } else {
        pushR(pv, R, [0, -0.25, 0], [0.122, 0.255, 0.15], top);
        pushR(pv, R, [0, -0.495, 0], [0.127, 0.05, 0.157], topD);
      }
      pushR(pv, R, [0, -0.63, 0], [0.11, 0.085, 0.13], skin);
      // cuff/hand highlight
      pushR(pv, R, [0, -0.575, 0.095], [0.09, 0.035, 0.045], skinL);
    }
    addArm(-1, armL, armLz);
    addArm(1, armR, armRz);

    /* ----- neck & head ----- */
    push([0, 1.385, 0], [0.115, 0.06, 0.11], skinD);
    push([0, 1.61, 0], [0.285, 0.29, 0.265], skin);
    push([-0.296, 1.60, 0], [0.034, 0.07, 0.065], skinD);
    push([0.296, 1.60, 0], [0.034, 0.07, 0.065], skinD);
    // soft face highlight on forehead/cheek plane
    push([0, 1.78, 0.255], [0.25, 0.03, 0.02], skinL);

    /* ----- face expression ----- */
    var fz = 0.274;
    function eyeBox(x, y, w, h) {
      var hh2 = h * eyeK;
      push([x, y, fz], [w, hh2, 0.012], eye);
      push([x - w * 0.28, y + hh2 * 0.28, fz + 0.008], [w * 0.28, hh2 * 0.30, 0.006], '#ffffff');
      if (eyeK > 0.45) push([x + w * 0.30, y - hh2 * 0.30, fz + 0.008], [w * 0.14, hh2 * 0.14, 0.006], '#dff4ff'); /* 반짝 두번째 하이라이트 */
    }
    if (av.face !== 'sparkle' && av.face !== 'muse' && av.face !== 'heart' && av.face !== 'surprised') {
      push([-0.20, 1.545, fz - 0.004], [0.042, 0.024, 0.010], blush);
      push([0.20, 1.545, fz - 0.004], [0.042, 0.024, 0.010], blush);
    }
    if (av.face === 'wink') {
      push([-0.10, 1.63, fz], [0.058, 0.014, 0.012], eye);
      push([-0.11, 1.645, fz + 0.006], [0.025, 0.02, 0.006], eye);
      eyeBox(0.10, 1.63, 0.042, 0.055);
      push([0.012, 1.52, fz], [0.07, 0.015, 0.011], mouth);
      push([-0.062, 1.535, fz], [0.02, 0.015, 0.009], mouth);
      push([0.075, 1.535, fz], [0.02, 0.015, 0.009], mouth);
    } else if (av.face === 'confident') {
      eyeBox(-0.10, 1.625, 0.042, 0.052);
      eyeBox(0.10, 1.625, 0.042, 0.052);
      pushRotZ([-0.10, 1.705, fz], [0.065, 0.016, 0.012], 0.22, hairD);
      pushRotZ([0.10, 1.705, fz], [0.065, 0.016, 0.012], -0.22, hairD);
      pushRotZ([0.028, 1.52, fz], [0.068, 0.015, 0.011], -0.10, mouth);
    } else if (av.face === 'cool') {
      push([-0.10, 1.63, fz], [0.05, 0.027, 0.012], eye);
      push([0.10, 1.63, fz], [0.05, 0.027, 0.012], eye);
      push([-0.10, 1.67, fz + 0.004], [0.06, 0.012, 0.01], skinD);
      push([0.10, 1.67, fz + 0.004], [0.06, 0.012, 0.01], skinD);
      push([0, 1.71, fz], [0.16, 0.013, 0.01], hairD);
      push([0.0, 1.515, fz], [0.055, 0.013, 0.011], mouth);
    } else if (av.face === 'sparkle') {
      eyeBox(-0.105, 1.625, 0.070, 0.082);
      eyeBox(0.105, 1.625, 0.070, 0.082);
      push([-0.128, 1.645, fz + 0.010], [0.019, 0.019, 0.006], '#ffffff');
      push([0.082, 1.645, fz + 0.010], [0.019, 0.019, 0.006], '#ffffff');
      push([-0.148, 1.612, fz + 0.010], [0.010, 0.010, 0.006], '#c9f4ff');
      push([0.062, 1.612, fz + 0.010], [0.010, 0.010, 0.006], '#c9f4ff');
      push([-0.20, 1.525, fz - 0.003], [0.046, 0.027, 0.010], '#ef8b93');
      push([0.20, 1.525, fz - 0.003], [0.046, 0.027, 0.010], '#ef8b93');
      push([0, 1.512, fz], [0.034, 0.02, 0.011], '#b85d6b');
      push([-0.036, 1.524, fz], [0.016, 0.014, 0.01], '#b85d6b');
      push([0.036, 1.524, fz], [0.016, 0.014, 0.01], '#b85d6b');
    } else if (av.face === 'muse') {
      eyeBox(-0.105, 1.625, 0.078, 0.095);
      eyeBox(0.105, 1.625, 0.078, 0.095);
      push([-0.132, 1.652, fz + 0.010], [0.022, 0.022, 0.006], '#ffffff');
      push([0.078, 1.652, fz + 0.010], [0.022, 0.022, 0.006], '#ffffff');
      push([-0.205, 1.52, fz - 0.003], [0.055, 0.032, 0.010], '#f49ac1');
      push([0.205, 1.52, fz - 0.003], [0.055, 0.032, 0.010], '#f49ac1');
      push([0, 1.508, fz], [0.036, 0.022, 0.011], '#c25a72');
      push([-0.038, 1.521, fz], [0.016, 0.014, 0.01], '#c25a72');
      push([0.038, 1.521, fz], [0.016, 0.014, 0.01], '#c25a72');
    } else if (av.face === 'heart') {
      eyeBox(-0.10, 1.625, 0.060, 0.072);
      eyeBox(0.10, 1.625, 0.060, 0.072);
      push([-0.20, 1.535, fz - 0.002], [0.040, 0.026, 0.010], '#f08a9e');
      push([0.20, 1.535, fz - 0.002], [0.040, 0.026, 0.010], '#f08a9e');
      for (var hb = -1; hb <= 1; hb += 2) {
        pushRotZ([hb * 0.232, 1.542, fz + 0.004], [0.021, 0.021, 0.011], 0.78, '#e85474');
        pushRotZ([hb * 0.170, 1.542, fz + 0.004], [0.021, 0.021, 0.011], -0.78, '#e85474');
        pushRotZ([hb * 0.201, 1.506, fz + 0.004], [0.021, 0.021, 0.011], 0.78, '#e85474');
      }
      push([0, 1.512, fz], [0.030, 0.019, 0.011], '#b85d6b');
      push([-0.032, 1.523, fz], [0.015, 0.013, 0.01], '#b85d6b');
      push([0.032, 1.523, fz], [0.015, 0.013, 0.01], '#b85d6b');
    } else if (av.face === 'surprised') {
      eyeBox(-0.10, 1.632, 0.062, 0.073);
      eyeBox(0.10, 1.632, 0.062, 0.073);
      push([-0.10, 1.735, fz], [0.07, 0.016, 0.011], hairD);
      push([0.10, 1.735, fz], [0.07, 0.016, 0.011], hairD);
      push([0, 1.505, fz], [0.048, 0.046, 0.012], '#552d2d');
      push([0, 1.495, fz + 0.006], [0.024, 0.016, 0.007], '#bd6d6d');
    } else {
      eyeBox(-0.10, 1.63, 0.042, 0.055);
      eyeBox(0.10, 1.63, 0.042, 0.055);
      push([0, 1.52, fz], [0.065, 0.016, 0.011], mouth);
      push([-0.058, 1.535, fz], [0.02, 0.015, 0.009], mouth);
      push([0.058, 1.535, fz], [0.02, 0.015, 0.009], mouth);
    }

    /* ----- hair styles ----- */
    var hs = av.hair;
    if (hs === 'spiky') {
      push([0, 1.865, 0], [0.295, 0.085, 0.285], hair);
      push([0, 1.70, -0.245], [0.29, 0.17, 0.06], hair);
      push([-0.28, 1.75, -0.02], [0.032, 0.12, 0.18], hairD);
      push([0.28, 1.75, -0.02], [0.032, 0.12, 0.18], hairD);
      pushRotZ([-0.22, 1.955, 0], [0.055, 0.115, 0.105], 0.28, hair);
      pushRotZ([-0.11, 1.995, 0], [0.06, 0.13, 0.11], 0.14, hairL);
      pushRotZ([0.0, 2.02, 0], [0.065, 0.145, 0.115], 0, hair);
      pushRotZ([0.11, 1.995, 0], [0.06, 0.13, 0.11], -0.14, hairL);
      pushRotZ([0.22, 1.955, 0], [0.055, 0.115, 0.105], -0.28, hair);
      pushRotZ([-0.10, 1.80, 0.235], [0.075, 0.085, 0.055], 0.24, hair);
      pushRotZ([0.08, 1.81, 0.235], [0.075, 0.08, 0.055], -0.20, hairL);
    } else if (hs === 'wavy') {
      push([0, 1.88, 0], [0.31, 0.095, 0.29], hair);
      push([0, 1.54, -0.27], [0.30, 0.33, 0.075], hair);
      pushRotZ([-0.07, 1.30, -0.27], [0.17, 0.16, 0.07], 0.18, hairD);
      pushRotZ([0.08, 1.26, -0.27], [0.16, 0.15, 0.065], -0.12, hair);
      push([-0.285, 1.55, -0.02], [0.065, 0.30, 0.17], hair);
      push([0.285, 1.55, -0.02], [0.065, 0.30, 0.17], hair);
      pushRotZ([-0.30, 1.31, -0.01], [0.085, 0.12, 0.18], 0.35, hairL);
      pushRotZ([0.30, 1.27, -0.01], [0.08, 0.13, 0.18], -0.32, hair);
      push([0, 1.81, 0.238], [0.29, 0.06, 0.055], hair);
      pushRotZ([-0.12, 1.775, 0.242], [0.095, 0.11, 0.055], 0.12, hair);
      pushRotZ([0.11, 1.785, 0.242], [0.085, 0.085, 0.055], -0.12, hairL);
    } else if (hs === 'twintail') {
      push([0, 1.88, 0], [0.305, 0.095, 0.29], hair);
      push([0, 1.70, -0.245], [0.29, 0.17, 0.06], hair);
      push([-0.285, 1.74, -0.02], [0.032, 0.12, 0.17], hairD);
      push([0.285, 1.74, -0.02], [0.032, 0.12, 0.17], hairD);
      for (var tw = -1; tw <= 1; tw += 2) {
        push([tw * 0.345, 1.795, -0.05], [0.075, 0.075, 0.09], hairD);
        pushRotZ([tw * 0.475, 1.665, -0.06], [0.095, 0.16, 0.10], tw * 0.24, hair);
        pushRotZ([tw * 0.565, 1.435, -0.06], [0.12, 0.17, 0.105], tw * 0.10, hairL);
        pushRotZ([tw * 0.545, 1.215, -0.06], [0.10, 0.13, 0.095], -tw * 0.15, hairD);
        push([tw * 0.348, 1.805, 0.03], [0.024, 0.055, 0.08], '#ef5d7a');
      }
      push([0, 1.805, 0.235], [0.28, 0.065, 0.055], hair);
      push([-0.105, 1.77, 0.24], [0.09, 0.10, 0.052], hair);
      push([0.105, 1.78, 0.24], [0.09, 0.085, 0.052], hairL);
    } else if (hs === 'bob') {
      push([0, 1.88, 0], [0.315, 0.10, 0.295], hair);
      push([0, 1.66, -0.25], [0.305, 0.22, 0.07], hair);
      push([-0.30, 1.63, -0.01], [0.065, 0.24, 0.22], hair);
      push([0.30, 1.63, -0.01], [0.065, 0.24, 0.22], hair);
      push([-0.265, 1.45, -0.01], [0.07, 0.07, 0.20], hairD);
      push([0.265, 1.45, -0.01], [0.07, 0.07, 0.20], hairD);
      push([0, 1.80, 0.238], [0.30, 0.085, 0.06], hair);
      pushRotZ([-0.12, 1.77, 0.245], [0.085, 0.095, 0.055], 0.10, hair);
      pushRotZ([0.10, 1.775, 0.245], [0.09, 0.09, 0.055], -0.08, hairL);
      push([-0.16, 1.90, 0.16], [0.08, 0.05, 0.08], hairL);
    } else if (hs === 'ponytail') {
      push([0, 1.875, 0], [0.30, 0.095, 0.285], hair);
      push([0, 1.70, -0.245], [0.29, 0.17, 0.06], hair);
      push([-0.28, 1.74, -0.02], [0.032, 0.12, 0.17], hairD);
      push([0.28, 1.74, -0.02], [0.032, 0.12, 0.17], hairD);
      push([0, 1.73, -0.34], [0.055, 0.06, 0.06], '#f0c35c');
      push([0, 1.53, -0.39], [0.105, 0.26, 0.09], hair);
      push([0.025, 1.27, -0.40], [0.07, 0.11, 0.07], hairD);
      push([0, 1.80, 0.235], [0.27, 0.065, 0.055], hair);
      push([-0.1, 1.77, 0.238], [0.09, 0.1, 0.052], hair);
      push([0.12, 1.78, 0.238], [0.08, 0.085, 0.052], hairL);
    } else if (hs === 'parted') {
      push([0, 1.88, 0], [0.305, 0.09, 0.29], hair);
      push([0, 1.70, -0.245], [0.295, 0.17, 0.06], hair);
      push([-0.28, 1.73, -0.01], [0.032, 0.125, 0.175], hairD);
      push([0.28, 1.73, -0.01], [0.032, 0.125, 0.175], hairD);
      pushRotZ([-0.115, 1.80, 0.24], [0.17, 0.075, 0.055], 0.13, hairL);
      pushRotZ([-0.17, 1.735, 0.245], [0.08, 0.095, 0.052], 0.05, hair);
      pushRotZ([0.145, 1.82, 0.24], [0.10, 0.055, 0.055], -0.16, hair);
      push([0.02, 1.865, 0.275], [0.015, 0.075, 0.028], skinD);
    } else if (hs === 'bun') {
      push([0, 1.88, 0], [0.305, 0.095, 0.29], hair);
      push([0, 1.70, -0.245], [0.295, 0.17, 0.06], hair);
      push([-0.285, 1.74, -0.02], [0.032, 0.12, 0.17], hairD);
      push([0.285, 1.74, -0.02], [0.032, 0.12, 0.17], hairD);
      push([0, 2.04, -0.04], [0.115, 0.105, 0.115], hair);
      push([-0.05, 2.10, 0.03], [0.055, 0.045, 0.05], hairL);
      push([0, 1.965, -0.04], [0.125, 0.032, 0.125], '#f49ac1');
      push([0, 1.805, 0.235], [0.28, 0.065, 0.055], hair);
      push([-0.105, 1.77, 0.24], [0.09, 0.10, 0.052], hair);
      push([0.105, 1.78, 0.24], [0.09, 0.085, 0.052], hairL);
    } else if (hs === 'beanie') {
      push([0, 1.70, -0.245], [0.29, 0.14, 0.06], hairD);
      push([-0.28, 1.70, -0.02], [0.032, 0.105, 0.14], hairD);
      push([0.28, 1.70, -0.02], [0.032, 0.105, 0.14], hairD);
      push([0, 1.875, 0], [0.315, 0.125, 0.30], hair);
      push([0, 1.79, 0], [0.332, 0.057, 0.317], hairL);
      push([0, 1.79, 0.32], [0.04, 0.057, 0.012], hairD);
      push([-0.18, 1.79, 0.32], [0.03, 0.05, 0.012], hairD);
      push([0.18, 1.79, 0.32], [0.03, 0.05, 0.012], hairD);
      push([0, 2.03, 0], [0.072, 0.072, 0.072], hairL);
    } else {
      push([0, 1.875, 0], [0.30, 0.095, 0.285], hair);
      push([0, 1.69, -0.245], [0.295, 0.18, 0.06], hair);
      push([-0.28, 1.755, -0.025], [0.032, 0.125, 0.19], hairD);
      push([0.28, 1.755, -0.025], [0.032, 0.125, 0.19], hairD);
      push([0, 1.805, 0.235], [0.275, 0.06, 0.055], hair);
      push([-0.10, 1.77, 0.24], [0.08, 0.09, 0.052], hair);
      push([0.10, 1.785, 0.24], [0.08, 0.075, 0.052], hairL);
    }

    /* ----- accessories (head / neck) — acc & acc2 ----- */
    function addHeadAcc(ac) {
      if (!ac || ac === 'none') return;
      if (ac === 'scarf') {
        push([0, 1.375, 0], [0.315, 0.07, 0.295], '#d64131');
        push([0, 1.405, 0.275], [0.30, 0.026, 0.03], '#f06a55');
        pushRotZ([0.19, 1.15, 0.245], [0.075, 0.20, 0.04], -0.10, '#c33528');
        pushRotZ([0.215, 0.98, 0.25], [0.07, 0.065, 0.038], -0.10, '#e25342');
        push([-0.17, 1.27, -0.26], [0.065, 0.14, 0.04], '#b92f24');
      } else if (ac === 'ribbon') {
        push([0, 1.995, 0.035], [0.085, 0.06, 0.105], '#e84973');
        pushRotZ([-0.18, 2.025, 0.04], [0.155, 0.095, 0.075], 0.30, '#f5668b');
        pushRotZ([0.18, 2.025, 0.04], [0.155, 0.095, 0.075], -0.30, '#f5668b');
        push([-0.20, 2.045, 0.095], [0.075, 0.028, 0.03], '#ffd0de');
        push([0.20, 2.045, 0.095], [0.075, 0.028, 0.03], '#ffd0de');
        pushRotZ([-0.07, 1.915, -0.02], [0.042, 0.125, 0.065], 0.22, '#d93b65');
        pushRotZ([0.07, 1.915, -0.02], [0.042, 0.125, 0.065], -0.22, '#d93b65');
        push([-0.07, 1.83, -0.02], [0.052, 0.03, 0.07], '#f5668b');
        push([0.07, 1.83, -0.02], [0.052, 0.03, 0.07], '#f5668b');
      } else if (ac === 'heart_glasses') {
        for (var hg = -1; hg <= 1; hg += 2) {
          push([hg * 0.108, 1.632, 0.282], [0.112, 0.074, 0.018], '#ff5a82');
          push([hg * 0.108, 1.632, 0.298], [0.078, 0.048, 0.012], '#59203a');
          push([hg * 0.108 - 0.025, 1.652, 0.310], [0.022, 0.012, 0.006], '#ffd4e2');
          pushRotZ([hg * 0.155, 1.703, 0.288], [0.040, 0.040, 0.016], hg * 0.78, '#ff7d9c');
          pushRotZ([hg * 0.072, 1.703, 0.288], [0.040, 0.040, 0.016], -hg * 0.78, '#ff7d9c');
          push([hg * 0.288, 1.635, 0.08], [0.02, 0.024, 0.22], '#ff5a82');
        }
        push([0, 1.65, 0.29], [0.028, 0.018, 0.016], '#ff7d9c');
      } else if (ac === 'sunglasses') {
        push([-0.108, 1.632, 0.282], [0.105, 0.06, 0.018], '#14141d');
        push([0.108, 1.632, 0.282], [0.105, 0.06, 0.018], '#14141d');
        push([0, 1.642, 0.286], [0.03, 0.016, 0.016], '#14141d');
        push([-0.288, 1.635, 0.08], [0.02, 0.026, 0.22], '#14141d');
        push([0.288, 1.635, 0.08], [0.02, 0.026, 0.22], '#14141d');
        push([-0.15, 1.662, 0.302], [0.045, 0.012, 0.006], '#6c7ea8');
        push([0.065, 1.662, 0.302], [0.045, 0.012, 0.006], '#6c7ea8');
      } else if (ac === 'crown') {
        push([0, 1.94, 0], [0.245, 0.045, 0.245], '#c98a2b');
        push([0, 1.975, 0], [0.25, 0.045, 0.25], '#ffd35a');
        push([-0.19, 2.055, 0.19], [0.045, 0.085, 0.055], '#ffd35a');
        push([-0.095, 2.075, 0.20], [0.045, 0.105, 0.055], '#ffe184');
        push([0, 2.095, 0.205], [0.052, 0.13, 0.06], '#ffd35a');
        push([0.095, 2.075, 0.20], [0.045, 0.105, 0.055], '#ffe184');
        push([0.19, 2.055, 0.19], [0.045, 0.085, 0.055], '#ffd35a');
        push([-0.19, 2.055, -0.19], [0.045, 0.08, 0.055], '#f0bd43');
        push([0, 2.08, -0.205], [0.052, 0.11, 0.06], '#ffd35a');
        push([0.19, 2.055, -0.19], [0.045, 0.08, 0.055], '#f0bd43');
        push([0, 1.975, 0.253], [0.032, 0.032, 0.016], '#e74a62');
        push([-0.16, 1.975, 0.248], [0.02, 0.02, 0.014], '#62d6ff');
        push([0.16, 1.975, 0.248], [0.02, 0.02, 0.014], '#62d6ff');
      } else if (ac === 'wizard') {
        push([0, 1.90, 0], [0.375, 0.035, 0.375], '#33236e');
        push([0, 1.975, 0], [0.24, 0.085, 0.24], '#3c2a82');
        push([0, 2.095, 0], [0.17, 0.08, 0.17], '#46349a');
        push([0.02, 2.205, 0], [0.105, 0.075, 0.105], '#3c2a82');
        push([0.05, 2.285, 0], [0.05, 0.045, 0.055], '#4d3ba6');
        push([0, 1.95, 0], [0.246, 0.034, 0.246], '#f3c651');
        push([0.07, 2.04, 0.205], [0.032, 0.032, 0.016], '#ffe68e');
        push([-0.05, 2.13, 0.16], [0.022, 0.022, 0.014], '#ffe68e');
        push([0.03, 2.255, 0], [0.036, 0.036, 0.036], '#ffe68e');
      } else if (ac === 'cap') {
        push([0, 1.88, 0], [0.305, 0.105, 0.295], '#c53b4b');
        push([0, 1.925, 0], [0.31, 0.055, 0.30], '#d04a59');
        push([0, 1.825, 0.345], [0.265, 0.032, 0.205], '#a52f3e');
        push([0, 1.992, 0], [0.036, 0.025, 0.036], '#e85d6b');
        push([0, 1.885, 0.30], [0.06, 0.045, 0.014], '#f7e7c6');
        push([0.10, 1.895, 0.30], [0.022, 0.022, 0.014], '#f7e7c6');
        push([0, 1.79, 0.30], [0.305, 0.022, 0.03], '#8f2634');
      } else if (ac === 'cat') {
        for (var cs = -1; cs <= 1; cs += 2) {
          push([cs * 0.19, 1.985, 0], [0.105, 0.09, 0.095], hair);
          push([cs * 0.19, 2.07, 0], [0.06, 0.06, 0.065], hair);
          push([cs * 0.19, 2.02, 0.06], [0.055, 0.055, 0.018], '#f4a5b4');
          push([cs * 0.265, 1.955, 0], [0.035, 0.055, 0.08], hairD);
        }
        push([0, 1.94, 0.24], [0.15, 0.04, 0.05], hair);
      } else if (ac === 'sprout') {
        push([0.06, 2.00, 0.05], [0.018, 0.09, 0.018], '#4e9e63');
        pushRotZ([-0.015, 2.07, 0.05], [0.075, 0.04, 0.03], 0.5, '#67bd7d');
        pushRotZ([0.135, 2.07, 0.05], [0.075, 0.04, 0.03], -0.5, '#8fd8a8');
        push([0.06, 1.955, 0.10], [0.045, 0.03, 0.03], '#f49ac1');
      } else if (ac === 'star_pin') {
        pushRotZ([0.21, 1.86, 0.24], [0.075, 0.075, 0.03], 0.78, '#ffd35a');
        push([0.21, 1.86, 0.25], [0.05, 0.05, 0.03], '#ffe184');
        push([0.21, 1.86, 0.27], [0.022, 0.022, 0.015], '#fff3c4');
      } else if (ac === 'flower') {
        push([-0.22, 1.88, 0.20], [0.04, 0.04, 0.03], '#ffd35a');
        push([-0.22, 1.95, 0.20], [0.045, 0.04, 0.028], '#f49ac1');
        push([-0.22, 1.81, 0.20], [0.045, 0.04, 0.028], '#f49ac1');
        push([-0.29, 1.88, 0.20], [0.04, 0.045, 0.028], '#f7b8d0');
        push([-0.15, 1.88, 0.20], [0.04, 0.045, 0.028], '#f7b8d0');
      } else if (ac === 'bunny') {
        for (var bn = -1; bn <= 1; bn += 2) {
          pushRotZ([bn * 0.16, 2.12, 0], [0.065, 0.20, 0.045], bn * 0.14, '#ffffff');
          pushRotZ([bn * 0.16, 2.12, 0.035], [0.035, 0.15, 0.02], bn * 0.14, '#f7b8d0');
        }
        push([0, 1.94, 0.24], [0.15, 0.04, 0.05], '#f7b8d0');
      } else if (ac === 'headphones') {
        push([0, 2.005, -0.035], [0.315, 0.048, 0.10], '#252932');
        push([-0.335, 1.80, -0.02], [0.045, 0.23, 0.09], '#252932');
        push([0.335, 1.80, -0.02], [0.045, 0.23, 0.09], '#252932');
        for (var hp = -1; hp <= 1; hp += 2) {
          push([hp * 0.35, 1.615, 0], [0.08, 0.135, 0.15], '#1B1E25');
          push([hp * 0.395, 1.615, 0.025], [0.026, 0.078, 0.08], '#00D68A');
          push([hp * 0.365, 1.50, 0], [0.055, 0.02, 0.105], '#3B414B');
          push([hp * 0.365, 1.73, 0], [0.055, 0.02, 0.105], '#3B414B');
        }
      }
    }
    addHeadAcc(av.acc);
    addHeadAcc(av.acc2);

    return list;
  }

  /* ---------- pure Canvas 2D 3D-block renderer ---------- */
  var LIGHT = (function () {
    var l = [-0.34, 0.78, 0.56], m = Math.sqrt(l[0] * l[0] + l[1] * l[1] + l[2] * l[2]);
    return [l[0] / m, l[1] / m, l[2] / m];
  })();
  var BOX_FACES = [
    { n: [0, 0, 1], v: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], boost: 0 },
    { n: [0, 0, -1], v: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], boost: -0.05 },
    { n: [1, 0, 0], v: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], boost: -0.03 },
    { n: [-1, 0, 0], v: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], boost: -0.03 },
    { n: [0, 1, 0], v: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], boost: 0.07 },
    { n: [0, -1, 0], v: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], boost: -0.14 }
  ];

  function hasFlair(av) {
    var accs = [av.acc, av.acc2];
    for (var i = 0; i < accs.length; i++) {
      if (['crown', 'wings', 'dragon_wings', 'bunny', 'ribbon', 'star_pin', 'flower', 'headphones', 'sprout', 'cat'].indexOf(accs[i]) >= 0) return true;
    }
    return av.top === 'tunic' || av.top === 'armor' || av.top === 'muse' || av.top === 'ribbon_shirt' || av.top === 'jersey';
  }
  function render(ctx, opts) {
    if (!ctx) return;
    var av = normalize(opts.avatar);
    var poseIn = opts.pose || {};
    var list = boxes(av, poseIn);
    var yaw = opts.yaw || 0, pitch = opts.pitch === undefined ? 0.12 : opts.pitch;
    var sc = opts.scale || 50, cx = opts.x || 0, cy = opts.y || 0;
    var bob = opts.bob || 0;
    var tNow = (typeof opts.idle === 'number') ? opts.idle : null;
    if (tNow !== null) bob += Math.sin(tNow * 2.1) * sc * 0.012; /* 조용한 숨쉬기 */
    var tilt = opts.tilt !== undefined ? opts.tilt : (poseIn.lean || 0);
    var flair = hasFlair(av);
    var cyw = Math.cos(yaw), syw = Math.sin(yaw);
    var cp = Math.cos(pitch), sp = Math.sin(pitch);
    var outline = opts.outline === undefined ? 'rgba(8,6,20,0.42)' : opts.outline;
    var lw = opts.lineWidth === undefined ? Math.max(0.65, sc * 0.014) : opts.lineWidth;
    var sxBase = opts.squashX || 1, syBase = opts.squashY || 1;

    function tx(v) {
      // Ry(yaw) → Rx(pitch)
      var x1 = v[0] * cyw + v[2] * syw;
      var z1 = -v[0] * syw + v[2] * cyw;
      var y2 = v[1] * cp - z1 * sp;
      var z2 = v[1] * sp + z1 * cp;
      return [x1, y2, z2];
    }

    var prepared = [];
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      var c = tx(b.c);
      var ax = tx(b.ax), ay = tx(b.ay), az = tx(b.az);
      prepared.push({ c: c, ax: ax, ay: ay, az: az, h: b.h, col: b.col });
    }
    prepared.sort(function (a, b) { return a.c[2] - b.c[2]; });

    ctx.save();
    ctx.lineJoin = 'round';
    if (tilt) { ctx.translate(cx, cy - bob); ctx.rotate(tilt); ctx.translate(-cx, -(cy - bob)); }
    if (opts.aura !== false) {
      var ay = cy - 1.05 * sc * syBase - bob, ar = sc * (flair ? 2.15 : 1.8), a0 = flair ? 0.28 : 0.14;
      var ag = ctx.createRadialGradient(cx, ay, sc * 0.12, cx, ay, ar);
      ag.addColorStop(0, 'rgba(255,238,176,' + a0.toFixed(3) + ')');
      ag.addColorStop(0.55, 'rgba(255,196,232,' + (a0 * 0.55).toFixed(3) + ')');
      ag.addColorStop(1, 'rgba(160,210,255,0)');
      var prevOp = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(cx, ay, ar, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = prevOp;
    }
    for (var k = 0; k < prepared.length; k++) {
      var q = prepared[k];
      var rgb = hexRgb(q.col);
      for (var f = 0; f < BOX_FACES.length; f++) {
        var fc = BOX_FACES[f];
        var n0 = fc.n;
        // transformed face normal
        var nx = q.ax[0] * n0[0] + q.ay[0] * n0[1] + q.az[0] * n0[2];
        var ny = q.ax[1] * n0[0] + q.ay[1] * n0[1] + q.az[1] * n0[2];
        var nz = q.ax[2] * n0[0] + q.ay[2] * n0[1] + q.az[2] * n0[2];
        if (nz <= 0.015) continue;
        var fcCenter = [
          q.c[0] + q.ax[0] * n0[0] * q.h[0] + q.ay[0] * n0[1] * q.h[1] + q.az[0] * n0[2] * q.h[2],
          q.c[1] + q.ax[1] * n0[0] * q.h[0] + q.ay[1] * n0[1] * q.h[1] + q.az[1] * n0[2] * q.h[2],
          q.c[2] + q.ax[2] * n0[0] * q.h[0] + q.ay[2] * n0[1] * q.h[1] + q.az[2] * n0[2] * q.h[2]
        ];
        var dot = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
        var lit = 0.62 + 0.44 * Math.max(0, dot) + fc.boost - Math.max(0, -dot) * 0.18;
        if (lit < 0.38) lit = 0.38;
        var colCss = rgbCss([rgb[0] * lit, rgb[1] * lit, rgb[2] * lit]);
        ctx.beginPath();
        for (var vi = 0; vi < 4; vi++) {
          var vv = fc.v[vi];
          var lx = vv[0] * q.h[0], ly = vv[1] * q.h[1], lz = vv[2] * q.h[2];
          var corner = [
            q.c[0] + q.ax[0] * (vv[0] * q.h[0]) + q.ay[0] * (vv[1] * q.h[1]) + q.az[0] * (vv[2] * q.h[2]),
            q.c[1] + q.ax[1] * (vv[0] * q.h[0]) + q.ay[1] * (vv[1] * q.h[1]) + q.az[1] * (vv[2] * q.h[2]),
            q.c[2] + q.ax[2] * (vv[0] * q.h[0]) + q.ay[2] * (vv[1] * q.h[1]) + q.az[2] * (vv[2] * q.h[2])
          ];
          var sx = cx + corner[0] * sc * sxBase;
          var sy = cy - corner[1] * sc * syBase - bob;
          if (vi === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fillStyle = colCss;
        ctx.fill();
        if (outline) {
          ctx.strokeStyle = outline;
          ctx.lineWidth = lw;
          ctx.stroke();
        }
        // 부드러운 림 하이라이트: 빛을 등진 앞면 가장자리에 옅은 하늘빛 한 줄
        if (dot < 0.02 && nz > 0.25 && !opts.noRim) {
          ctx.strokeStyle = 'rgba(190,225,255,0.22)';
          ctx.lineWidth = lw * 0.8;
          ctx.stroke();
        }
      }
    }
    if (flair && opts.sparkle !== false) {
      var tt = tNow === null ? 0 : tNow;
      var pts = [[-0.90, 1.95], [0.94, 1.62], [-0.64, 0.62], [0.76, 2.30], [0.10, 2.64], [-0.18, 0.98]];
      for (var si = 0; si < pts.length; si++) {
        var ph = tt * 2.4 + si * 1.9, tw = 0.5 + 0.5 * Math.sin(ph);
        if (tNow !== null && tw < 0.22) continue;
        var sxp = cx + pts[si][0] * sc * sxBase + (tNow !== null ? Math.sin(ph * 0.7) * sc * 0.04 : 0);
        var syp = cy - pts[si][1] * sc * syBase - bob;
        var sr = sc * (0.055 + 0.05 * tw);
        ctx.save(); ctx.translate(sxp, syp);
        ctx.globalAlpha = 0.32 + 0.55 * tw;
        ctx.fillStyle = si % 2 ? '#fff6c9' : '#ffe9f6';
        ctx.beginPath();
        for (var q4 = 0; q4 < 8; q4++) {
          var an = q4 * Math.PI / 4, rq = q4 % 2 ? sr * 0.34 : sr;
          if (q4 === 0) ctx.moveTo(Math.cos(an) * rq, Math.sin(an) * rq); else ctx.lineTo(Math.cos(an) * rq, Math.sin(an) * rq);
        }
        ctx.closePath(); ctx.fill(); ctx.restore();
      }
    }
    ctx.restore();
  }

  var PBAvatar = {
    KEY: KEY,
    CATS: CATS,
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    CHAR3D: CHAR3D,
    SKINS: SKINS, HAIRS: HAIRS, HAIR_COLORS: HAIR_COLORS, FACES: FACES, ACCS: ACCS,
    TOPS: TOPS, TOP_COLORS: TOP_COLORS, BOTTOMS: BOTTOMS, BOTTOM_COLORS: BOTTOM_COLORS,
    SHOES: SHOES, SHOE_COLORS: SHOE_COLORS,
    normalize: normalize,
    load: load,
    save: save,
    random: random,
    boxes: boxes,
    render: render,
    hexRgb: hexRgb,
    shade: shade,
    blend: blend,
    char3dCell: char3dCell,
    loadSprite: loadSprite,
    spriteReady: spriteReady,
    drawChar3D: drawChar3D,
    drawChar3DHead: drawChar3DHead
  };

  global.PBAvatar = PBAvatar;
  loadSprite();
})(window);
