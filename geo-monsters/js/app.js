/* ============================================================
   TERRA MYTHOS · 앱 로직
   - 홈(나라 선택) / 탐험(위성 지도 + 탐지기 + 단서) / 도감 / 상세 모달
   - 저장: localStorage  { found: {monsterId: ts}, sound: bool }
   ============================================================ */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var R = GEO.RULES;
  var TC = GEO.TILE_CONFIG;

  /* ---------------- 아이콘 (미니멀 SVG) ---------------- */
  var I = {
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 5.5c2.8-.9 5.3-.7 7.5.7 2.2-1.4 4.7-1.6 7.5-.7v12.3c-2.8-.9-5.3-.7-7.5.7-2.2-1.4-4.7-1.6-7.5-.7V5.5z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 6.2v12.3" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
    soundOn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9c1.2 1.4 1.2 4.6 0 6M18 6.5c2.4 2.8 2.4 8.2 0 11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9.5l5 5M20.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    arrowR: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s6.5-5.4 6.5-10.6A6.5 6.5 0 0 0 5.5 10.4C5.5 15.6 12 21 12 21z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="10.4" r="2.2" fill="currentColor"/></svg>',
    notes: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.5h9l3.5 3.5v11.5H6z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M9 11h6M9 14.5h6M9 17.5h3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    q: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.6 3.2"/><path d="M9.4 9.6a2.7 2.7 0 1 1 3.9 2.4c-.9.5-1.3 1-1.3 2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="12" cy="16.8" r="1" fill="currentColor"/></svg>',
    wifiOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4l16 16M8 12.5a6 6 0 0 1 3.5-1.4M5 9.5a10 10 0 0 1 4-2.2M15.5 9.2A10 10 0 0 1 19 11M10.5 15.5a2.2 2.2 0 0 1 3 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="12" cy="18.6" r="1.1" fill="currentColor"/></svg>',
    globe: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3.5 12h17M12 3.5c2.6 2.3 3.9 5.2 3.9 8.5s-1.3 6.2-3.9 8.5c-2.6-2.3-3.9-5.2-3.9-8.5S9.4 5.8 12 3.5z" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>'
  };

  /* ---------------- 저장 ---------------- */
  function loadStore() {
    var s = { found: {}, sound: true };
    try {
      var raw = JSON.parse(localStorage.getItem(GEO.STORAGE_KEY) || 'null');
      if (raw && typeof raw === 'object') {
        if (raw.found && typeof raw.found === 'object') {
          Object.keys(raw.found).forEach(function (id) {
            if (GEO.MONSTER_BY_ID[id]) s.found[id] = raw.found[id] || 1;
          });
        }
        if (typeof raw.sound === 'boolean') s.sound = raw.sound;
      }
    } catch (e) {}
    return s;
  }
  function saveStore() {
    try { localStorage.setItem(GEO.STORAGE_KEY, JSON.stringify(store)); } catch (e) {}
  }
  var store = loadStore();

  var state = {
    map: null,
    country: null,
    clue: null,
    cluePos: null,
    prevClueId: null,
    clueTimer: null,
    dexFrom: 'home',
    dexFilter: 'all',
    loadingHide: null,
    pendingComplete: null,
    modalOpen: false
  };

  /* ---------------- 사운드 (WebAudio 합성) ---------------- */
  var Sound = {
    ctx: null, master: null,
    ensure: function () {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return this.ctx; }
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.55;
        this.master.connect(this.ctx.destination);
      } catch (e) { this.ctx = null; }
      return this.ctx;
    },
    tone: function (freq, start, dur, type, peak, glide) {
      if (!store.sound) return;
      var ctx = this.ensure(); if (!ctx) return;
      var t0 = ctx.currentTime + (start || 0);
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (glide) o.frequency.exponentialRampToValueAtTime(glide, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak || 0.12), t0 + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(this.master);
      o.start(t0); o.stop(t0 + dur + 0.08);
    },
    chime: function () {
      var notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      for (var i = 0; i < notes.length; i++) this.tone(notes[i], i * 0.085, 1.0, 'sine', 0.15);
      this.tone(261.63, 0, 1.5, 'triangle', 0.07);
      this.tone(130.81, 0, 1.7, 'sine', 0.06);
      this.tone(2093, 0.42, 0.55, 'sine', 0.045);
      this.tone(2637, 0.56, 0.6, 'sine', 0.035);
    },
    clueThrob: function () {
      this.tone(98, 0, 0.9, 'sine', 0.045, 80);
      this.tone(196, 0.06, 0.65, 'sine', 0.022, 162);
    },
    tap: function () { this.tone(680, 0, 0.06, 'triangle', 0.04); }
  };
  function vibrate(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

  /* ---------------- 공통 UI ---------------- */
  function showScreen(name) {
    ['home', 'explore', 'dex'].forEach(function (s) {
      var el = document.getElementById('screen-' + s);
      el.classList.toggle('active', s === name);
    });
    document.body.dataset.screen = name;
  }
  var toastTimer = null;
  function showToast(text) {
    var t = $('#toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  function countFound() {
    var n = 0;
    GEO.MONSTERS.forEach(function (m) { if (store.found[m.id]) n++; });
    return n;
  }
  function updateAttr() {
    var a = TC.attribution + ' · ' + TC.attributionShort;
    $('#attrFoot').textContent = TC.attribution;
    $('#attribution').textContent = a;
  }
  function updateSoundButtons() {
    var on = store.sound;
    [$('#homeSound'), $('#exSound')].forEach(function (b) {
      if (!b) return;
      b.innerHTML = on ? I.soundOn : I.soundOff;
      b.setAttribute('aria-label', on ? '소리 끄기' : '소리 켜기');
      b.classList.toggle('off', !on);
    });
  }
  function toggleSound() {
    store.sound = !store.sound;
    saveStore();
    updateSoundButtons();
    if (store.sound) { Sound.ensure(); Sound.tap(); }
  }

  /* ---------------- 타일 URL / 카드 썸네일 ---------------- */
  function tileUrl(z, x, y) {
    return TC.url.replace('{z}', z).replace('{x}', x).replace('{y}', y);
  }
  function cardTileUrls(c) {
    var spanLng = c.bounds.e - c.bounds.w;
    var z = Math.max(3, Math.min(6, Math.floor(Math.log2(720 / spanLng))));
    var lng0 = (c.bounds.w + c.bounds.e) / 2, lat0 = (c.bounds.n + c.bounds.s) / 2;
    var size = Math.pow(2, z);
    var tx = (lng0 + 180) / 360 * size;
    var s = Math.sin(lat0 * Math.PI / 180);
    var ty = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size;
    var x0 = Math.floor(tx - 0.5), y0 = Math.floor(ty - 0.5);
    var urls = [];
    for (var dy = 0; dy < 2; dy++) {
      for (var dx = 0; dx < 2; dx++) {
        var x = Math.max(0, Math.min(size - 1, x0 + dx));
        var y = Math.max(0, Math.min(size - 1, y0 + dy));
        urls.push(tileUrl(z, x, y));
      }
    }
    return urls;
  }

  /* ---------------- 홈 ---------------- */
  function renderHome() {
    var total = GEO.MONSTERS.length;
    var found = countFound();
    var pct = total ? found / total : 0;
    $('#overallFound').textContent = found;
    $('#overallTotal').textContent = total;
    $('#overallPct').textContent = Math.round(pct * 100) + '%';
    var ring = $('#overallRing');
    var CIRC = 2 * Math.PI * 18;
    ring.style.strokeDasharray = CIRC.toFixed(1);
    ring.style.strokeDashoffset = (CIRC * (1 - pct)).toFixed(1);
    var started = GEO.COUNTRIES.filter(function (c) {
      return GEO.monstersOf(c.id).some(function (m) { return store.found[m.id]; });
    }).length;
    $('#overallCountries').textContent = started;

    var html = GEO.COUNTRIES.map(function (c) {
      var ms = GEO.monstersOf(c.id);
      var f = ms.filter(function (m) { return store.found[m.id]; }).length;
      var done = f === ms.length;
      var tiles = cardTileUrls(c);
      return '<button class="country-card' + (done ? ' done' : '') + '" data-country="' + c.id + '" style="--accent:' + c.accent + '">' +
        '<div class="cc-media">' +
        tiles.map(function (u, i) { return '<img src="' + u + '" alt="" draggable="false"' + (i ? ' loading="lazy"' : '') + '>'; }).join('') +
        '<span class="cc-shade"></span></div>' +
        '<div class="cc-body">' +
        '<div class="cc-kicker"><span>' + c.num + '</span><i></i><span>' + c.en + '</span></div>' +
        '<div class="cc-row"><h3>' + c.name + '</h3><div class="cc-count"><strong>' + f + '</strong><span>/' + ms.length + '</span></div></div>' +
        '<div class="cc-bar"><i style="width:' + (f / ms.length * 100).toFixed(1) + '%"></i></div>' +
        '<div class="cc-foot"><span class="cc-cta">탐험하기 ' + I.arrowR + '</span>' + (done ? '<span class="cc-done">모두 발견</span>' : '') + '</div>' +
        '</div>' +
        '</button>';
    }).join('');
    $('#countryList').innerHTML = html;
  }

  /* ---------------- 탐험 ---------------- */
  function openExplore(countryId) {
    var c = GEO.COUNTRY_BY_ID[countryId];
    if (!c) return;
    state.country = c;
    state.clue = null; state.cluePos = null; state.prevClueId = null;
    showScreen('explore');
    if (!state.map) {
      state.map = new GEO.TileMap($('#map'), {
        onView: function () { updateExplore(); },
        onTap: onMapTap,
        onTileStatus: onTileStatus
      });
    }
    $('#exEn').textContent = c.en;
    $('#exName').textContent = c.name;
    $('#screen-explore').style.setProperty('--accent', c.accent);
    hideNetBanner();
    showTileLoading();
    state.map.resize();
    state.map.setCountry(c.bounds, c.center);
    updateExploreHud();
    updateExplore();
  }

  function updateExploreHud() {
    if (!state.country) return;
    var ms = GEO.monstersOf(state.country.id);
    var f = ms.filter(function (m) { return store.found[m.id]; }).length;
    $('#exCount').innerHTML = '<strong>' + f + '</strong> / ' + ms.length;
  }

  function onTileStatus(st) {
    if (st === 'ok') {
      hideTileLoading();
      if (navigator.onLine !== false) hideNetBanner();
    } else if (st === 'error') {
      hideTileLoading();
      showNetBanner('위성 지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.');
    }
  }
  function showTileLoading() {
    var el = $('#tileLoading');
    el.classList.remove('hide');
    clearTimeout(state.loadingHide);
    state.loadingHide = setTimeout(hideTileLoading, 7000);
  }
  function hideTileLoading() {
    clearTimeout(state.loadingHide);
    $('#tileLoading').classList.add('hide');
  }
  function showNetBanner(text) {
    var b = $('#netBanner');
    b.querySelector('span').textContent = text;
    b.hidden = false;
  }
  function hideNetBanner() { $('#netBanner').hidden = true; }

  function updateExplore() {
    if (!state.country || !state.map) return;
    var map = state.map;
    var center = map.getCenter();
    var best = null, bestD = Infinity;
    GEO.monstersOf(state.country.id).forEach(function (m) {
      if (store.found[m.id]) return;
      var d = GEO.geo.haversine(center.lat, center.lng, m.lat, m.lng);
      if (d < bestD) { bestD = d; best = m; }
    });

    var tier = 'silent';
    if (best) {
      if (bestD <= R.CLUE_RADIUS_M && map.zoom >= R.CLUE_MIN_ZOOM) tier = 'clue';
      else if (bestD <= R.HOT_RADIUS_M) tier = 'hot';
      else if (bestD <= R.NEAR_RADIUS_M) tier = 'near';
      else if (bestD <= R.SIGNAL_RADIUS_M) tier = 'signal';
    } else {
      tier = 'done';
    }

    state.clue = (tier === 'clue') ? best : null;
    var clueEl = $('#clue');
    var clueOff = false;
    if (state.clue) {
      var pos = map.latLngToScreen(best.lat, best.lng);
      state.cluePos = pos;
      var t = Math.max(0, Math.min(1, (R.CLUE_RADIUS_M - bestD) / Math.max(1, R.CLUE_RADIUS_M - R.CLUE_STRONG_RADIUS_M)));
      clueEl.hidden = false;
      clueEl.style.left = pos.x.toFixed(1) + 'px';
      clueEl.style.top = pos.y.toFixed(1) + 'px';
      clueEl.style.setProperty('--near', t.toFixed(3));
      clueOff = pos.x < -60 || pos.y < -60 || pos.x > map.vw + 60 || pos.y > map.vh + 60;
      clueEl.style.visibility = clueOff ? 'hidden' : 'visible';
    } else {
      state.cluePos = null;
      clueEl.hidden = true;
    }

    var det = $('#detector');
    det.dataset.tier = tier;
    var txt = '', arrow = false, bearing = 0;
    if (tier === 'done') {
      txt = state.country.name + '의 전설을 모두 찾았어요';
    } else if (tier === 'silent') {
      txt = '기운이 느껴지지 않아요 · 단서 노트를 열어 보세요';
    } else if (tier === 'clue') {
      txt = clueOff ? '단서가 코앞이에요 — 화살표 쪽으로 이동하세요' : '단서가 보여요 — 화면을 탭하세요';
      if (clueOff) { arrow = true; bearing = GEO.geo.bearing(center.lat, center.lng, best.lat, best.lng); }
    } else {
      arrow = true;
      bearing = GEO.geo.bearing(center.lat, center.lng, best.lat, best.lng);
      if (tier === 'hot') txt = map.zoom < R.CLUE_MIN_ZOOM ? '아주 가까워요 — 더 확대해 보세요' : '아주 가까워요 — 주변을 살펴보세요';
      else if (tier === 'near') txt = '가까워지고 있어요 — 계속 다가가세요';
      else txt = '어딘가에서 희미한 기운이…';
    }
    $('#detText').textContent = txt;
    det.classList.toggle('has-arrow', arrow);
    if (arrow) det.style.setProperty('--bearing', bearing.toFixed(0) + 'deg');

    /* 단서 소리: 단서가 새로 보일 때 한 번 + 유지 중엔 주기적으로 */
    var clueId = state.clue ? state.clue.id : null;
    if (clueId !== state.prevClueId) {
      state.prevClueId = clueId;
      if (clueId) { Sound.clueThrob(); vibrate(12); }
      syncClueSoundLoop(!!clueId);
    }
  }

  function syncClueSoundLoop(on) {
    if (state.clueTimer) { clearInterval(state.clueTimer); state.clueTimer = null; }
    if (!on) return;
    state.clueTimer = setInterval(function () {
      if (state.clue && store.sound && document.body.dataset.screen === 'explore') Sound.clueThrob();
    }, R.CLUE_SOUND_INTERVAL_MS);
  }

  function onMapTap(px, py) {
    if (state.modalOpen) return;
    if (state.clue && state.cluePos) {
      var d = Math.hypot(px - state.cluePos.x, py - state.cluePos.y);
      if (d <= R.TAP_RADIUS_PX) {
        captureMonster(state.clue);
      }
    }
  }

  function captureMonster(m) {
    if (store.found[m.id]) return;
    store.found[m.id] = Date.now();
    saveStore();
    Sound.ensure();
    Sound.chime();
    vibrate([24, 40, 80]);
    updateExploreHud();
    updateExplore();
    var allFound = GEO.monstersOf(m.c).every(function (x) { return store.found[x.id]; });
    state.pendingComplete = allFound ? m.c : null;
    showMonsterModal(m, { isNew: true, complete: allFound });
    renderHome();
  }

  /* ---------------- 몬스터 상세 모달 ---------------- */
  function showMonsterModal(m, opts) {
    opts = opts || {};
    var c = GEO.COUNTRY_BY_ID[m.c];
    var found = !!store.found[m.id];
    var full = found && !!opts.isNew;   // 방금 발견
    var particles = '';
    if (opts.isNew) {
      var arr = [];
      for (var i = 0; i < 18; i++) {
        var a = (Math.PI * 2 * i) / 18 + (i % 2 ? 0.2 : 0);
        var dist = 90 + (i * 37) % 110;
        arr.push('<i style="--a:' + a.toFixed(2) + 'rad;--d:' + dist + 'px;--s:' + (3 + i % 4) + 'px;--dl:' + (i % 5) * 40 + 'ms"></i>');
      }
      particles = '<div class="burst" aria-hidden="true">' + arr.join('') + '</div>';
    }
    var html =
      '<div class="modal-card-inner' + (opts.isNew ? ' is-new' : '') + '" style="--accent:' + c.accent + ';--accent-dark:' + c.accentDark + '">' +
      '<button class="icon-btn modal-x" data-act="close" aria-label="닫기">' + I.close + '</button>' +
      particles +
      '<div class="modal-art">' + GEO.artSvg(m, { silhouette: !found }) + '</div>' +
      (opts.isNew ? '<span class="ribbon">새로운 전설 발견</span>' : '') +
      '<span class="m-country">' + c.name + (found ? ' · ' + c.en : '') + '</span>' +
      '<h2 class="m-name">' + (found ? m.name : '미발견 전설') + (found ? '<span class="m-roman">' + m.roman + '</span>' : '') + '</h2>' +
      '<p class="m-place">' + I.pin + '<span>' + (found ? m.place : '아직 발견하지 못한 전설') + '</span></p>' +
      (found
        ? '<p class="m-desc">' + m.desc + '</p><div class="m-origin">유래 · ' + m.origin + '</div>'
        : '<div class="m-hint"><span>단서</span><p>' + m.hint + '</p></div>') +
      (opts.complete ? '<p class="m-complete">' + c.name + '의 전설을 모두 찾았어요!</p>' : '') +
      '<div class="modal-actions"><button class="btn-gold" data-act="close">' + (opts.isNew ? '계속 탐험' : '닫기') + '</button></div>' +
      '</div>';
    var modal = $('#modal');
    $('#modalCard').innerHTML = html;
    modal.hidden = false;
    requestAnimationFrame(function () { modal.classList.add('open'); });
    state.modalOpen = true;
  }
  function closeModal() {
    var modal = $('#modal');
    modal.classList.remove('open');
    state.modalOpen = false;
    setTimeout(function () { if (!state.modalOpen) { modal.hidden = true; $('#modalCard').innerHTML = ''; } }, 220);
    if (state.pendingComplete) {
      var cid = state.pendingComplete; state.pendingComplete = null;
      var c = GEO.COUNTRY_BY_ID[cid];
      setTimeout(function () { showToast(c.name + ' 전설 완성! 모두 찾았어요'); }, 260);
    }
  }

  /* ---------------- 단서 노트 시트 ---------------- */
  function openNotes() {
    if (!state.country) return;
    var c = state.country;
    var ms = GEO.monstersOf(c.id);
    $('#sheetTitle').textContent = c.name + ' · 단서 노트';
    $('#sheetBody').innerHTML =
      '<p class="sheet-lede">아직 찾지 못한 전설의 흔적이에요. 지명으로 이동한 뒤 충분히 확대하고, 탐지기 신호를 따라가 보세요.</p>' +
      ms.map(function (m, i) {
        var f = !!store.found[m.id];
        return '<div class="note-row' + (f ? ' found' : '') + '" style="--accent:' + c.accent + '">' +
          '<span class="note-no">' + String(i + 1).padStart(2, '0') + '</span>' +
          '<div class="note-main">' +
          '<div class="note-head"><strong>' + (f ? m.name : '미발견 전설') + '</strong>' + (f ? '<span class="note-place">' + m.place + '</span>' : '') + '</div>' +
          '<p class="note-hint">' + (f ? m.desc : m.hint) + '</p>' +
          '</div>' +
          '<span class="note-state">' + (f ? I.check : I.q) + '</span>' +
          '</div>';
      }).join('');
    var s = $('#sheet');
    s.hidden = false;
    requestAnimationFrame(function () { s.classList.add('open'); });
  }
  function closeSheet() {
    var s = $('#sheet');
    s.classList.remove('open');
    setTimeout(function () { s.hidden = true; }, 220);
  }

  /* ---------------- 도감 ---------------- */
  function openDex(from) {
    state.dexFrom = from || 'home';
    if (from === 'explore' && state.country) state.dexFilter = state.country.id;
    else state.dexFilter = 'all';
    renderDex();
    showScreen('dex');
  }
  function renderDex() {
    var total = GEO.MONSTERS.length, found = countFound();
    $('#dexFound').textContent = found;
    $('#dexTotal').textContent = total;
    $('#dexBar').style.width = (found / total * 100).toFixed(1) + '%';

    var chips = ['<button class="chip' + (state.dexFilter === 'all' ? ' active' : '') + '" data-f="all">전체<b>' + found + '/' + total + '</b></button>'];
    GEO.COUNTRIES.forEach(function (c) {
      var ms = GEO.monstersOf(c.id);
      var f = ms.filter(function (m) { return store.found[m.id]; }).length;
      chips.push('<button class="chip' + (state.dexFilter === c.id ? ' active' : '') + '" data-f="' + c.id + '" style="--accent:' + c.accent + '">' + c.name + '<b>' + f + '/' + ms.length + '</b></button>');
    });
    $('#dexChips').innerHTML = chips.join('');

    var list = state.dexFilter === 'all' ? GEO.MONSTERS.slice() : GEO.monstersOf(state.dexFilter);
    $('#dexGrid').innerHTML = list.map(function (m) {
      var c = GEO.COUNTRY_BY_ID[m.c];
      var f = !!store.found[m.id];
      return '<button class="dex-card' + (f ? ' found' : '') + '" data-mid="' + m.id + '" style="--accent:' + c.accent + ';--accent-dark:' + c.accentDark + '">' +
        '<div class="dex-art">' + GEO.artSvg(m, { silhouette: !f }) + '</div>' +
        '<div class="dex-info">' +
        '<span class="dex-country">' + c.name + '</span>' +
        '<strong class="dex-name">' + (f ? m.name : '？？？') + '</strong>' +
        '<span class="dex-place">' + (f ? m.place : '아직 발견하지 못했어요') + '</span>' +
        '</div>' +
        '</button>';
    }).join('');
  }

  /* ---------------- 이벤트 연결 ---------------- */
  function bindEvents() {
    document.addEventListener('pointerdown', function () { if (store.sound) Sound.ensure(); }, { passive: true });

    $('#homeSound').addEventListener('click', toggleSound);
    $('#exSound').addEventListener('click', toggleSound);
    $('#homeDexBtn').addEventListener('click', function () { openDex('home'); });
    $('#exDex').addEventListener('click', function () { openDex('explore'); });
    $('#dexBack').addEventListener('click', function () {
      if (state.dexFrom === 'explore' && state.country) {
        showScreen('explore');
        requestAnimationFrame(function () { state.map && state.map.resize(); });
      } else {
        renderHome();
        showScreen('home');
      }
    });
    $('#exBack').addEventListener('click', function () {
      renderHome();
      showScreen('home');
    });

    $('#countryList').addEventListener('click', function (e) {
      var card = e.target.closest('.country-card');
      if (!card) return;
      Sound.ensure(); Sound.tap();
      openExplore(card.dataset.country);
    });

    $('#dexChips').addEventListener('click', function (e) {
      var chip = e.target.closest('.chip');
      if (!chip) return;
      state.dexFilter = chip.dataset.f;
      renderDex();
    });
    $('#dexGrid').addEventListener('click', function (e) {
      var card = e.target.closest('.dex-card');
      if (!card) return;
      var m = GEO.MONSTER_BY_ID[card.dataset.mid];
      if (m) showMonsterModal(m, {});
    });

    $('#zoomIn').addEventListener('click', function () { Sound.tap(); state.map && state.map.zoomBy(R.ZOOM_BUTTON_STEP); });
    $('#zoomOut').addEventListener('click', function () { Sound.tap(); state.map && state.map.zoomBy(-R.ZOOM_BUTTON_STEP); });
    $('#notesBtn').addEventListener('click', function () { Sound.tap(); openNotes(); });
    $('#sheetClose').addEventListener('click', closeSheet);
    $('#sheet').addEventListener('click', function (e) { if (e.target.classList.contains('sheet-scrim')) closeSheet(); });

    $('#netRetry').addEventListener('click', function () {
      if (!state.map) return;
      state.map._failRun = 0;
      state.map.tiles.forEach(function (rec) {
        if (rec.failed) { rec.failed = false; rec.tries = 0; rec.img.classList.remove('err'); rec.img.src = rec.baseUrl; }
      });
      hideNetBanner();
      showTileLoading();
    });

    $('#modal').addEventListener('click', function (e) {
      if (e.target.id === 'modal' || e.target.classList.contains('modal-scrim')) { closeModal(); return; }
      if (e.target.closest('[data-act="close"]')) closeModal();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (state.modalOpen) closeModal();
        else if (!$('#sheet').hidden) closeSheet();
      }
    });

    window.addEventListener('offline', function () {
      if (document.body.dataset.screen === 'explore') showNetBanner('오프라인 상태예요. 위성 지도는 인터넷 연결이 필요합니다.');
    });
    window.addEventListener('online', function () {
      hideNetBanner();
      if (state.map) state.map.render();
    });
  }

  /* ---------------- 시작 ---------------- */
  function init() {
    updateAttr();
    updateSoundButtons();
    bindEvents();
    renderHome();
    showScreen('home');
    /* QA·디버그용 훅 (읽기/이동만) */
    GEO.app = {
      map: function () { return state.map; },
      state: state,
      store: store
    };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
