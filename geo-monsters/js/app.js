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
    globe: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3.5 12h17M12 3.5c2.6 2.3 3.9 5.2 3.9 8.5s-1.3 6.2-3.9 8.5c-2.6-2.3-3.9-5.2-3.9-8.5S9.4 5.8 12 3.5z" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
    city: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V9.5l5-3v13.5M9 20V4.5l7 3V20M16 20v-8l4 2v6M2.5 20h19" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    walk: '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="7.2" cy="16.4" rx="2.3" ry="3.7" transform="rotate(-20 7.2 16.4)" fill="currentColor"/><ellipse cx="11.4" cy="12.6" rx="2.3" ry="3.7" transform="rotate(-20 11.4 12.6)" fill="currentColor"/><ellipse cx="15.2" cy="8.2" rx="2.3" ry="3.7" transform="rotate(-20 15.2 8.2)" fill="currentColor"/></svg>'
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
        if (raw.guideSeen) s.guideSeen = true;   /* v1.4: 첫 도시 탐험 '찾는 법' 안내를 한 번만 */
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
    mode: 'country',        // 'country'(나라 전체 전설) | 'city'(도시 탐험)
    city: null,
    rules: R,
    monsters: [],
    citySheetCountry: null,
    clue: null,
    cluePos: null,
    prevClueId: null,
    prevTier: null,
    seenTier: false,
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
    tap: function () { this.tone(680, 0, 0.06, 'triangle', 0.04); },
    /* 단서 적중에 못 미친 탭: 낮고 짧은 '톡' — 발견 차임과 귀가 분명히 다르다 */
    miss: function () { this.tone(300, 0, 0.07, 'triangle', 0.028, 250); },
    /* 탐지기 단계가 올라갈 때: 1단계 낮은 음 → 2단계 → 3단계 높은 음 */
    tier: function (level) {
      var base = [0, 392, 523.25, 659.25][level] || 523.25;
      this.tone(base, 0, 0.16, 'sine', 0.055);
      this.tone(base * 1.5, 0.075, 0.2, 'sine', 0.045);
    },
    /* 완성 축하: 상승 3음 아르페지오 (발견 차임과 다른 패턴) */
    complete: function () {
      var notes = [659.25, 830.61, 987.77, 1318.51];
      for (var i = 0; i < notes.length; i++) this.tone(notes[i], i * 0.1, 0.5, 'triangle', 0.12, notes[i] * 1.01);
      this.tone(329.63, 0, 0.9, 'sine', 0.06);
    },
    /* 거리 지점 이동: 발걸음 두 번 */
    step: function () {
      this.tone(170, 0, 0.07, 'triangle', 0.05, 120);
      this.tone(140, 0.09, 0.08, 'triangle', 0.04, 110);
    }
  };
  function vibrate(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

  /* ---------------- 공통 UI ---------------- */
  function showScreen(name) {
    ['home', 'explore', 'street', 'dex'].forEach(function (s) {
      var el = document.getElementById('screen-' + s);
      el.classList.toggle('active', s === name);
    });
    document.body.dataset.screen = name;
  }
  var toastTimer = null;
  function showToast(text, kind) {
    var t = $('#toast');
    var complete = kind === 'complete';
    t.className = 'toast' + (complete ? ' complete' : '');
    if (complete) {
      t.innerHTML = I.check + '<span></span>';
      t.querySelector('span').textContent = text;
    } else {
      t.textContent = text;
    }
    void t.offsetWidth;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, complete ? 3200 : 2600);
  }
  var tapRingTimer = null;
  function flashTap(px, py, kind) {
    var el = $('#tapRing');
    if (!el) return;
    el.style.left = px.toFixed(1) + 'px';
    el.style.top = py.toFixed(1) + 'px';
    el.className = 'tap-ring ' + (kind === 'hit' ? 'hit' : 'miss');
    void el.offsetWidth;
    el.classList.add('go');
    clearTimeout(tapRingTimer);
    tapRingTimer = setTimeout(function () { el.classList.remove('go'); }, 480);
  }
  function countFound() {
    var n = 0;
    GEO.ALL_MONSTERS.forEach(function (m) { if (store.found[m.id]) n++; });
    return n;
  }
  function updateAttr() {
    var a = TC.attribution + ' · ' + TC.attributionShort;
    $('#attrFoot').textContent = TC.attribution;
    $('#attribution').textContent = a;
  }
  function updateSoundButtons() {
    var on = store.sound;
    [$('#homeSound'), $('#exSound'), $('#stSound')].forEach(function (b) {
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
  /* 도시 선택 시트 썸네일: 도시 중심의 위성 타일 한 장 */
  function cityTileUrl(ct) {
    var z = 13;
    var size = Math.pow(2, z);
    var tx = (ct.center.lng + 180) / 360 * size;
    var s = Math.sin(ct.center.lat * Math.PI / 180);
    var ty = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size;
    var x = Math.max(0, Math.min(size - 1, Math.floor(tx)));
    var y = Math.max(0, Math.min(size - 1, Math.floor(ty)));
    return tileUrl(z, x, y);
  }

  /* ---------------- 홈 ---------------- */
  function renderHome() {
    var total = GEO.ALL_MONSTERS.length;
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
      return GEO.allMonstersOfCountry(c.id).some(function (m) { return store.found[m.id]; });
    }).length;
    $('#overallCountries').textContent = started;

    var html = GEO.COUNTRIES.map(function (c) {
      var ms = GEO.monstersOf(c.id);
      var f = ms.filter(function (m) { return store.found[m.id]; }).length;
      var done = f === ms.length;
      var cities = GEO.citiesOf(c.id);
      var cms = GEO.cityMonstersOfCountry(c.id);
      var cf = cms.filter(function (m) { return store.found[m.id]; }).length;
      var tiles = cardTileUrls(c);
      return '<div class="country-card' + (done ? ' done' : '') + '" data-country="' + c.id + '" role="button" tabindex="0" style="--accent:' + c.accent + '">' +
        '<div class="cc-media">' +
        /* 첫 화면에 보이는 카드만 먼저 받는다 — 나머지는 스크롤로 가까워지면 IntersectionObserver 가 채운다 */
        tiles.map(function (u, i) { return '<img data-src="' + u + '" alt="" draggable="false" decoding="async">'; }).join('') +
        '<span class="cc-shade"></span></div>' +
        '<div class="cc-body">' +
        '<div class="cc-kicker"><span>' + c.num + '</span><i></i><span>' + c.en + '</span></div>' +
        '<div class="cc-row"><h3>' + c.name + '</h3><div class="cc-count"><strong>' + f + '</strong><span>/' + ms.length + '</span></div></div>' +
        '<div class="cc-bar"><i style="width:' + (f / ms.length * 100).toFixed(1) + '%"></i></div>' +
        '<div class="cc-foot">' +
          '<button class="cc-city-btn" data-city-open="' + c.id + '" aria-label="' + c.name + ' 도시 탐험">' + I.city + '<span>도시 탐험</span><b>' + cf + '/' + cms.length + '</b></button>' +
          '<span class="cc-cta">나라 탐험 ' + I.arrowR + '</span>' +
          (done ? '<span class="cc-done">모두 발견</span>' : '') +
        '</div>' +
        '</div>' +
        '</div>';
    }).join('');
    $('#countryList').innerHTML = html;
    setupLazyTiles();
  }

  /* 홈 나라 카드 위성 썸네일을 화면에 가까워질 때만 요청 (첫 화면 비용 절감) */
  var homeTileIO = null;
  function setupLazyTiles() {
    var media = document.querySelectorAll('#countryList .cc-media');
    var load = function (el) {
      var imgs = el.querySelectorAll('img[data-src]');
      for (var i = 0; i < imgs.length; i++) {
        imgs[i].src = imgs[i].getAttribute('data-src');
        imgs[i].removeAttribute('data-src');
      }
    };
    if (typeof IntersectionObserver === 'undefined') {
      for (var i = 0; i < media.length; i++) load(media[i]);
      return;
    }
    if (homeTileIO) homeTileIO.disconnect();
    homeTileIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { load(en.target); homeTileIO.unobserve(en.target); }
      });
    }, { root: $('.home-scroll') || null, rootMargin: '60px 0px' });
    for (var j = 0; j < media.length; j++) homeTileIO.observe(media[j]);
  }

  /* ---------------- 탐험 ---------------- */
  function activeRules() {
    if (state.mode === 'city') {
      var C = R.CITY;
      /* 입문 도시(양산·각 나라 첫 도시)는 단서 조건을 한 단계 더 완화 */
      var easy = !!(state.city && C.EASY_CITY_IDS && C.EASY_CITY_IDS.indexOf(state.city.id) >= 0);
      var pick = function (k) { return easy && C.EASY && C.EASY[k] != null ? C.EASY[k] : C[k]; };
      return {
        SIGNAL_RADIUS_M: C.SIGNAL_RADIUS_M, NEAR_RADIUS_M: C.NEAR_RADIUS_M, HOT_RADIUS_M: pick('HOT_RADIUS_M'),
        CLUE_RADIUS_M: pick('CLUE_RADIUS_M'), CLUE_MIN_ZOOM: pick('CLUE_MIN_ZOOM'), CLUE_STRONG_RADIUS_M: pick('CLUE_STRONG_RADIUS_M'),
        TAP_RADIUS_PX: R.TAP_RADIUS_PX, CLUE_SOUND_INTERVAL_MS: R.CLUE_SOUND_INTERVAL_MS,
        KOREAPP_RATIO: R.KOREAPP_RATIO, EASY: easy
      };
    }
    return R;
  }

  /* ---------------- 방향·거리 안내 (v1.4) ---------------- */
  function radiusLabel(m) {
    if (m >= 1000) { var km = m / 1000; return (km % 1 === 0 ? km.toFixed(0) : km.toFixed(1)) + 'km'; }
    return Math.round(m) + 'm';
  }
  function fmtDistance(d) {
    if (d < 1000) {
      var m = Math.max(10, Math.round(d / 10) * 10);
      return m >= 1000 ? '약 1km' : '약 ' + m + 'm';
    }
    if (d < 10000) {
      var km = Math.round(d / 100) / 10;
      return '약 ' + (km % 1 === 0 ? km.toFixed(0) : km.toFixed(1)) + 'km';
    }
    return '약 ' + Math.round(d / 1000) + 'km';
  }
  function dirLabel8(bearing) {
    var names = ['위', '오른쪽 위', '오른쪽', '오른쪽 아래', '아래', '왼쪽 아래', '왼쪽', '왼쪽 위'];
    var i = Math.round((((bearing % 360) + 360) % 360) / 45) % 8;
    return names[i];
  }
  function distGuideText(d, RL, bearing) {
    var ratio = RL.KOREAPP_RATIO != null ? RL.KOREAPP_RATIO : R.KOREAPP_RATIO;
    var koreapp = Math.max(15, RL.CLUE_RADIUS_M * ratio);
    if (d <= koreapp) return '코앞 · ' + dirLabel8(bearing);
    return fmtDistance(d) + ' · ' + dirLabel8(bearing);
  }

  function ensureMap() {
    if (state.map) return;
    state.map = new GEO.TileMap($('#map'), {
      onView: function () { updateExplore(); },
      onTap: onMapTap,
      onTileStatus: onTileStatus,
      onImageryGap: function () { showZoomNotice(null); },
      onZoomLimit: function (info) { showZoomNotice(info); }
    });
  }

  function showZoomNotice(info) {
    var cap = info && info.cap != null ? info.cap : (state.map ? state.map.imageryCap : null);
    var txt = (cap != null && cap < R.MAX_ZOOM)
      ? '이 지역은 위성 사진이 아직 없어요 · 여기까지 확대할 수 있어요'
      : '최대 확대예요';
    showToast(txt);
  }

  function openExplore(countryId) {
    var c = GEO.COUNTRY_BY_ID[countryId];
    if (!c) return;
    state.mode = 'country';
    state.country = c;
    state.city = null;
    state.rules = activeRules();
    state.monsters = GEO.monstersOf(c.id);
    state.clue = null; state.cluePos = null; state.prevClueId = null;
    state.prevTier = null; state.seenTier = false;
    showScreen('explore');
    ensureMap();
    $('#exEn').textContent = c.en;
    $('#exName').textContent = c.name;
    $('#screen-explore').style.setProperty('--accent', c.accent);
    $('#screen-explore').classList.remove('city-mode');
    hideNetBanner();
    showTileLoading();
    state.map.resize();
    state.map.setCountry(c.bounds, c.center);
    updateExploreHud();
    updateExplore();
  }

  /* 도시 탐험: 도시 전경(줌 13~14)에서 시작, 도시용 탐지기·단서 규칙 사용 */
  function openExploreCity(cityId) {
    var ct = GEO.CITY_BY_ID[cityId];
    if (!ct) return;
    var c = GEO.COUNTRY_BY_ID[ct.c];
    state.mode = 'city';
    state.country = c;
    state.city = ct;
    state.rules = activeRules();
    state.monsters = GEO.cityMonstersOf(ct.id);
    state.clue = null; state.cluePos = null; state.prevClueId = null;
    state.prevTier = null; state.seenTier = false;
    showScreen('explore');
    ensureMap();
    $('#exEn').textContent = ct.en + ' · 도시 탐험';
    $('#exName').textContent = ct.name;
    $('#screen-explore').style.setProperty('--accent', c.accent);
    $('#screen-explore').classList.add('city-mode');
    hideNetBanner();
    showTileLoading();
    state.map.resize();
    state.map.setArea(ct.bounds, ct.center, { startZoom: R.CITY.START_ZOOM });
    updateExploreHud();
    updateExplore();
    maybeShowCityGuide();
  }

  function updateExploreHud() {
    if (!state.country) return;
    var ms = state.monsters || [];
    var f = ms.filter(function (m) { return store.found[m.id]; }).length;
    $('#exCount').innerHTML = '<strong>' + f + '</strong> / ' + ms.length;
  }

  /* ---------------- 도시 선택 시트 ---------------- */
  function renderCitySheet(countryId) {
    var c = GEO.COUNTRY_BY_ID[countryId];
    if (!c) return;
    state.citySheetCountry = c.id;
    var list = GEO.citiesOf(c.id);
    $('#citySheetTabs').innerHTML = GEO.COUNTRIES.map(function (co) {
      var n = GEO.citiesOf(co.id).length;
      return '<button class="sheet-tab' + (co.id === c.id ? ' active' : '') + '" role="tab" aria-selected="' + (co.id === c.id ? 'true' : 'false') + '" data-city-tab="' + co.id + '">' + co.name + '<b>' + n + '</b></button>';
    }).join('');
    var activeTab = $('#citySheetTabs .sheet-tab.active');
    if (activeTab && activeTab.scrollIntoView) {
      try { activeTab.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) {}
    }
    $('#citySheetBody').innerHTML =
      '<p class="sheet-lede">도시를 고르면 그 도시 위성이 가까이 열려요. 골목·공원·시장에 숨은 도시 전설을 찾아보세요.</p>' +
      '<div class="city-list" style="--accent:' + c.accent + '">' +
      list.map(function (ct) {
        var ms = GEO.cityMonstersOf(ct.id);
        var f = ms.filter(function (m) { return store.found[m.id]; }).length;
        var done = f === ms.length;
        return '<button class="city-row' + (done ? ' done' : '') + '" data-city="' + ct.id + '" aria-label="' + ct.name + ' 도시 탐험, 도시 전설 ' + f + ' / ' + ms.length + '">' +
          '<span class="city-thumb"><img src="' + cityTileUrl(ct) + '" alt="" draggable="false" decoding="async"></span>' +
          '<span class="city-info"><span class="city-en">' + ct.en + '</span><span class="city-name">' + ct.name + '</span>' +
          '<span class="city-meta">도시 전설 ' + f + ' / ' + ms.length + (done ? ' · 모두 발견' : '') + '</span></span>' +
          '<span class="city-go">' + (done ? I.check : I.arrowR) + '</span>' +
          '</button>';
      }).join('') +
      '</div>';
    var body = $('#citySheetBody');
    if (body) body.scrollTop = 0;
  }
  function openCitySheet(countryId) {
    if (!GEO.COUNTRY_BY_ID[countryId]) countryId = state.citySheetCountry || 'kr';
    renderCitySheet(countryId);
    var s = $('#citySheet');
    if (s.hidden) {
      s.hidden = false;
      requestAnimationFrame(function () { s.classList.add('open'); });
    } else {
      s.classList.add('open');
    }
  }
  function closeCitySheet() {
    var s = $('#citySheet');
    s.classList.remove('open');
    setTimeout(function () { s.hidden = true; }, 220);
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
    var RL = state.rules || R;
    var center = map.getCenter();
    var best = null, bestD = Infinity;
    (state.monsters || []).forEach(function (m) {
      if (store.found[m.id]) return;
      var d = GEO.geo.haversine(center.lat, center.lng, m.lat, m.lng);
      if (d < bestD) { bestD = d; best = m; }
    });

    var tier = 'silent';
    if (best) {
      if (bestD <= RL.CLUE_RADIUS_M && map.zoom >= RL.CLUE_MIN_ZOOM) tier = 'clue';
      else if (bestD <= RL.HOT_RADIUS_M) tier = 'hot';
      else if (bestD <= RL.NEAR_RADIUS_M) tier = 'near';
      else if (bestD <= RL.SIGNAL_RADIUS_M) tier = 'signal';
    } else {
      tier = 'done';
    }

    state.clue = (tier === 'clue') ? best : null;
    var clueEl = $('#clue');
    var clueOff = false;
    if (state.clue) {
      var pos = map.latLngToScreen(best.lat, best.lng);
      state.cluePos = pos;
      var t = Math.max(0, Math.min(1, (RL.CLUE_RADIUS_M - bestD) / Math.max(1, RL.CLUE_RADIUS_M - RL.CLUE_STRONG_RADIUS_M)));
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
    var txt = '', arrow = false;
    var bearing = best ? GEO.geo.bearing(center.lat, center.lng, best.lat, best.lng) : 0;
    var areaName = state.mode === 'city' && state.city ? state.city.name : state.country.name;
    var radiusTxt = radiusLabel(RL.CLUE_RADIUS_M);
    if (tier === 'done') {
      txt = state.mode === 'city' ? areaName + '의 도시 전설을 모두 찾았어요' : areaName + '의 전설을 모두 찾았어요';
    } else if (tier === 'silent') {
      txt = '기운이 느껴지지 않아요 — 단서 노트 확인';
    } else if (tier === 'clue') {
      arrow = clueOff;
      txt = clueOff ? '단서가 코앞이에요 — 화살표를 따라가세요' : '금빛 흔적을 탭해서 발견하세요';
    } else if (tier === 'hot') {
      arrow = true;
      txt = map.zoom < RL.CLUE_MIN_ZOOM
        ? '확대해서 ' + radiusTxt + ' 안을 찾아보세요'
        : '화살표 쪽 ' + radiusTxt + ' 안으로 이동하세요';
    } else if (tier === 'near') {
      arrow = true;
      txt = '가까워지고 있어요 — 화살표를 따라가세요';
    } else {
      arrow = true;
      txt = '어딘가에서 희미한 기운이…';
    }
    $('#detText').textContent = txt;
    var distEl = $('#detDist');
    if (distEl) {
      var showDist = !!best && (tier === 'near' || tier === 'hot' || tier === 'clue');
      if (showDist) { distEl.textContent = distGuideText(bestD, RL, bearing); distEl.hidden = false; }
      else { distEl.textContent = ''; distEl.hidden = true; }
    }
    det.classList.toggle('has-arrow', arrow);
    if (arrow) det.style.setProperty('--bearing', bearing.toFixed(0) + 'deg');
    updateStreetEntry(tier);

    /* 탐지기 신호가 한 단계 올라가는 순간: 모양(막대)·색에 더해 소리로도 알린다 */
    var RANK = { silent: 0, signal: 1, near: 2, hot: 3, clue: 4, done: 5 };
    if (state.seenTier && tier !== state.prevTier && RANK[tier] > (RANK[state.prevTier] || 0) && RANK[tier] >= 1 && RANK[tier] <= 3) {
      Sound.tier(RANK[tier]);
    }
    state.prevTier = tier;
    state.seenTier = true;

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
    var RL = state.rules || R;
    if (state.clue && state.cluePos) {
      var d = Math.hypot(px - state.cluePos.x, py - state.cluePos.y);
      if (d <= RL.TAP_RADIUS_PX) {
        flashTap(px, py, 'hit');
        captureMonster(state.clue);
        return;
      }
    }
    /* 단서를 빗맞힘: 금빛 폭발 대신 회색 고리 + 낮은 톡 (색·모양·소리로 성공과 구분) */
    flashTap(px, py, 'miss');
    Sound.miss();
  }

  function captureMonster(m) {
    if (store.found[m.id]) return;
    store.found[m.id] = Date.now();
    saveStore();
    Sound.ensure();
    Sound.chime();
    vibrate(24);   /* 짧게 핵심 순간에만 — 연속 진동 없음 */
    updateExploreHud();
    updateExplore();
    var done = null;
    if (m.city) {
      var ct = GEO.CITY_BY_ID[m.city];
      var allFound = GEO.cityMonstersOf(ct.id).every(function (x) { return store.found[x.id]; });
      if (allFound) done = { kind: 'city', name: ct.name, completeText: ct.name + '의 도시 전설을 모두 찾았어요!', toast: ct.name + ' 도시 전설 완성! 모두 찾았어요' };
    } else {
      var c = GEO.COUNTRY_BY_ID[m.c];
      var allFound2 = GEO.monstersOf(c.id).every(function (x) { return store.found[x.id]; });
      if (allFound2) done = { kind: 'country', name: c.name, completeText: c.name + '의 전설을 모두 찾았어요!', toast: c.name + ' 전설 완성! 모두 찾았어요' };
    }
    state.pendingComplete = done;
    showMonsterModal(m, { isNew: true, complete: !!done, completeText: done ? done.completeText : '' });
    renderHome();
    refreshStreetAfterCapture();
  }

  /* ---------------- 몬스터 그림 (v1.5: 실사 사진풍) ----------------
     - GEO.MONSTER_PHOTOS 에 있으면 사진( small: 도감·카드 / large: 발견 모달 )을,
       없으면 기존 SVG 문장으로 그린다. 미발견은 사진을 어둡게 눌러 실루엣처럼 보여 준다. */
  function escAttr(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
  function monsterArt(m, opts) {
    opts = opts || {};
    var has = !!(GEO.MONSTER_PHOTOS && GEO.MONSTER_PHOTOS[m.id]);
    if (!has) return GEO.artSvg(m, { silhouette: !!opts.silhouette });
    var sil = !!opts.silhouette;
    if (opts.variant === 'modal') {
      return '<img class="art-photo modal-photo' + (sil ? ' sil-photo' : '') + '" src="monsters/l/' + m.id + '.webp" alt="' + (sil ? '' : escAttr(m.name)) + '" decoding="async">' +
        (sil ? '<span class="photo-q" aria-hidden="true">?</span>' : '');
    }
    return '<img class="art-photo dex-photo' + (sil ? ' sil-photo' : '') + '" src="monsters/s/' + m.id + '.webp" srcset="monsters/s/' + m.id + '.webp 300w, monsters/l/' + m.id + '.webp 540w" sizes="(max-width: 560px) 44vw, 240px" loading="lazy" decoding="async" alt="' + (sil ? '' : escAttr(m.name)) + '">' +
      (sil ? '<span class="photo-q" aria-hidden="true">?</span>' : '');
  }

  /* ---------------- 몬스터 상세 모달 ---------------- */
  function showMonsterModal(m, opts) {
    opts = opts || {};
    var c = GEO.COUNTRY_BY_ID[m.c];
    var ct = m.city ? GEO.CITY_BY_ID[m.city] : null;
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
    var kicker = ct ? (ct.name + ' · ' + c.name) : (c.name + (found ? ' · ' + c.en : ''));
    var html =
      '<div class="modal-card-inner' + (opts.isNew ? ' is-new' : '') + '" style="--accent:' + c.accent + ';--accent-dark:' + c.accentDark + '">' +
      '<button class="icon-btn modal-x" data-act="close" aria-label="닫기">' + I.close + '</button>' +
      particles +
      '<div class="modal-art' + ((GEO.MONSTER_PHOTOS && GEO.MONSTER_PHOTOS[m.id]) ? ' has-photo' : '') + '">' + monsterArt(m, { silhouette: !found, variant: 'modal' }) + '</div>' +
      (opts.isNew ? '<span class="ribbon">' + (ct ? '새로운 도시 전설 발견' : '새로운 전설 발견') + '</span>' : '') +
      '<span class="m-country">' + kicker + (ct ? ' <em class="m-citybadge">도시</em>' : '') + '</span>' +
      '<h2 class="m-name">' + (found ? m.name : '미발견 전설') + (found ? '<span class="m-roman">' + m.roman + '</span>' : '') + '</h2>' +
      '<p class="m-place">' + I.pin + '<span>' + (found ? m.place : '아직 발견하지 못한 전설') + '</span></p>' +
      (found
        ? '<p class="m-desc">' + m.desc + '</p><div class="m-origin">유래 · ' + m.origin + '</div>'
        : '<div class="m-hint"><span>단서</span><p>' + m.hint + '</p></div>') +
      (opts.complete ? '<p class="m-complete">' + (opts.completeText || (c.name + '의 전설을 모두 찾았어요!')) + '</p>' : '') +
      '<div class="modal-actions"><button class="btn-gold" data-act="close">' + (opts.isNew ? '계속 탐험' : '닫기') + '</button></div>' +
      '</div>';
    var modal = $('#modal');
    $('#modalCard').innerHTML = html;
    modal.hidden = false;
    requestAnimationFrame(function () { modal.classList.add('open'); });
    state.modalOpen = true;
    state.modalOpenedAt = Date.now();
  }
  function closeModal() {
    var modal = $('#modal');
    modal.classList.remove('open');
    state.modalOpen = false;
    setTimeout(function () { if (!state.modalOpen) { modal.hidden = true; $('#modalCard').innerHTML = ''; } }, 220);
    refreshStreetAfterCapture();
    if (state.pendingComplete) {
      var done = state.pendingComplete; state.pendingComplete = null;
      setTimeout(function () {
        showToast(done.toast || (done.name + ' 전설 완성! 모두 찾았어요'), 'complete');
        Sound.complete();
        vibrate(20);
      }, 260);
    }
  }

  /* ---------------- 단서 노트 시트 ---------------- */
  function openNotes() {
    if (!state.country) return;
    var c = state.country;
    var isCity = state.mode === 'city' && state.city;
    var ms = state.monsters || GEO.monstersOf(c.id);
    $('#sheetTitle').textContent = isCity ? (state.city.name + ' · 단서 노트') : (c.name + ' · 단서 노트');
    var lede = isCity
      ? '아직 찾지 못한 도시 전설의 흔적이에요. 힌트 속 골목·공원·시장으로 이동한 뒤 충분히 확대(줌 17 이상)하고, 탐지기 신호를 따라가 보세요.'
      : '아직 찾지 못한 전설의 흔적이에요. 지명으로 이동한 뒤 충분히 확대하고, 탐지기 신호를 따라가 보세요.';
    $('#sheetBody').innerHTML =
      '<p class="sheet-lede">' + lede + '</p>' +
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

  /* ---------------- '전설 찾는 법' 안내 (v1.4) ----------------
     - 도시 탐험을 처음 시작할 때 1회 자동으로, 이후엔 '찾는 법' 버튼으로 다시 본다.
     - 3줄 초간단 설명: 탐지기 → 방향·거리·확대 → 금빛 흔적 탭 / 로드뷰. */
  function guideHtml() {
    var RL = state.rules || R;
    var isCity = state.mode === 'city';
    var rTxt = radiusLabel(RL.CLUE_RADIUS_M);
    var ex = isCity ? '약 180m · 왼쪽 위' : '약 800m · 왼쪽 위';
    return '<div class="modal-card-inner guide-inner">' +
      '<button class="icon-btn modal-x" data-act="close" aria-label="닫기">' + I.close + '</button>' +
      '<span class="eyebrow">HOW TO FIND</span>' +
      '<h2 class="guide-title">전설 찾는 법</h2>' +
      '<ol class="guide-list">' +
      '<li><span class="guide-no">1</span><p>지도를 움직여 탐지기 <b>막대 3칸</b>을 채우세요.</p></li>' +
      '<li><span class="guide-no">2</span><p><b>화살표와 거리</b>를 따라가며 <b>＋</b>로 확대하세요.<small>예: ' + ex + ' → ' + rTxt + ' 안에서 금빛 흔적</small></p></li>' +
      '<li><span class="guide-no">3</span><p><b>금빛 흔적</b>이 보이면 탭해서 발견! 어려우면 ' + (isCity ? '「로드뷰」 버튼을' : '단서 노트를') + ' 이용하세요.</p></li>' +
      '</ol>' +
      '<div class="modal-actions"><button class="btn-gold" data-act="close">알겠어요</button></div>' +
      '</div>';
  }
  function showFindGuide() {
    var modal = $('#modal');
    $('#modalCard').innerHTML = guideHtml();
    modal.hidden = false;
    requestAnimationFrame(function () { modal.classList.add('open'); });
    state.modalOpen = true;
    state.modalOpenedAt = Date.now();
  }
  function maybeShowCityGuide() {
    if (store.guideSeen) return;
    store.guideSeen = true;
    saveStore();
    setTimeout(function () {
      if (document.body.dataset.screen === 'explore' && state.mode === 'city' && !state.modalOpen) showFindGuide();
    }, 320);
  }

  /* ---------------- 거리 탐험 (로드뷰) ----------------
     - 도시 탐험(거리 장면이 있는 도시)에서는 탐지기 단계와 관계없이 항상 버튼으로 열 수 있고,
       탐지기 '아주 가까워요'·'단서'에서만 버튼을 금색으로 강조한다.
     - 기본: 키 없이 동작하는 내장 360° 파노라마 2지점(도시별).
     - js/config.js 에 카카오 JavaScript 키가 있으면 실제 카카오 로드뷰로 자동 전환.
  ---------------------------------------------------- */
  var SV = GEO.STREETVIEW || {};
  var ST = GEO.STREET || { nodes: {} };
  var street = {
    active: false, provider: 'pano', city: null, nodes: [], nodeIdx: 0,
    yaw: 0, tilt: 0, maxTilt: 60, ppd: 5, fovDeg: 75, vw: 0, vh: 0, panoH: 0, w360: 0,
    clueEls: [], pointers: new Map(), drag: null, raf: 0, tween: 0,
    kakaoRv: null, kakaoClient: null, kakaoTimer: null, loadTimer: null
  };
  function norm360(d) { d = d % 360; return d < 0 ? d + 360 : d; }
  function norm180(d) { d = norm360(d); return d > 180 ? d - 360 : d; }
  function kakaoKey() { return String(SV.kakaoJavaScriptKey || '').trim(); }
  /* v1.6.2: 하단 출처 문구 — 실제 카카오 로드뷰면 카카오 표기, 내장 장면이면 내장 문구 */
  function setStreetAttr(isKakao) {
    var el = $('#streetAttr');
    if (!el) return;
    el.textContent = isKakao ? '실제 로드뷰 · Kakao Map' : (ST.credit || '내장 거리 장면 · 생성형 참고 파노라마');
  }

  function buildStreetRoute(city) {
    var nodes = (ST.nodes && ST.nodes[city.id]) || null;
    if (!nodes || !nodes.length) return null;
    var ms = GEO.cityMonstersOf(city.id);
    var out = nodes.map(function (n) { return { img: n.img, name: n.name, lat: n.lat, lng: n.lng, clues: [] }; });
    ms.forEach(function (m) {
      var best = 0, bd = Infinity;
      for (var i = 0; i < out.length; i++) {
        var d = GEO.geo.haversine(out[i].lat, out[i].lng, m.lat, m.lng);
        if (d < bd) { bd = d; best = i; }
      }
      out[best].clues.push({ m: m, bearing: norm360(GEO.geo.bearing(out[best].lat, out[best].lng, m.lat, m.lng)) });
    });
    return out;
  }
  function streetStartYaw(node) {
    var ac = node.clues.filter(function (c) { return !store.found[c.m.id]; });
    if (ac.length) return norm360(ac[0].bearing + 68);   /* 단서가 화면 밖에서 시작 → 둘러보며 찾게 */
    return (node.yaw0 || 0);
  }

  /* v1.6.1: 거리 장면이 있는 도시 탐험에서는 탐지기 단계와 관계없이 버튼을 항상 보여 준다.
     - hot / clue(아주 가까워요·단서)에서만 금색 강조+펄스, 그 외에는 차분한 .is-calm.
     - 나라 전체 지도(state.mode === 'country')에서는 계속 숨김(거리 장면은 도시 33곳에만). */
  function updateStreetEntry(tier) {
    var btn = $('#streetBtn');
    if (!btn) return;
    var hasScene = !!(state.mode === 'city' && state.city && ST.nodes && ST.nodes[state.city.id] && ST.nodes[state.city.id].length);
    if (!hasScene) {
      if (!btn.hidden) btn.hidden = true;
      if (btn.classList.contains('is-calm')) btn.classList.remove('is-calm');
      return;
    }
    var hot = (tier === 'hot' || tier === 'clue');
    btn.classList.toggle('is-calm', !hot);
    var label = $('#streetBtnLabel');
    if (label) label.textContent = hot ? '로드뷰로 찾기' : '로드뷰 보기';
    var sub = $('#streetBtnSub');
    if (sub) sub.textContent = hot ? '360° 둘러보기' : '360° 거리';
    if (btn.hidden) btn.hidden = false;
  }

  function openStreetView() {
    if (!state.city) return;
    var city = state.city;
    var route = buildStreetRoute(city);
    if (!route) { showToast('이 도시에는 거리 장면이 아직 없어요'); return; }
    street.active = true;
    street.city = city;
    street.nodes = route;
    street.clueEls = [];
    street.drag = null;
    street.pointers.clear();
    street.nodeIdx = 0;
    var center = state.map ? state.map.getCenter() : null;
    if (center) {
      var bd = Infinity;
      route.forEach(function (n, i) {
        n.clues.forEach(function (c) {
          if (store.found[c.m.id]) return;
          var d = GEO.geo.haversine(center.lat, center.lng, c.m.lat, c.m.lng);
          if (d < bd) { bd = d; street.nodeIdx = i; }
        });
      });
    }
    $('#stEn').textContent = city.en + ' · 거리 탐험';
    $('#stName').textContent = city.name;
    setStreetAttr(false);
    showScreen('street');
    Sound.ensure();
    updateStreetHud();
    if (kakaoKey()) startKakaoStreet(); else startPanoStreet();
  }

  function closeStreetView() {
    street.active = false;
    stopStreetAnim();
    clearTimeout(street.kakaoTimer);
    showScreen('explore');
    requestAnimationFrame(function () {
      if (state.map) state.map.resize();
      updateExplore();
    });
  }

  function measureStreet() {
    var stage = $('#streetStage');
    if (!stage) return;
    var r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    street.vw = r.width; street.vh = r.height;
    if (street.provider === 'kakao' || street.provider === 'kakao-loading') {
      street.fovDeg = SV.kakaoFovDeg || 90;
      street.ppd = street.vw / street.fovDeg;
      street.maxTilt = 0;
    } else {
      street.panoH = Math.round(r.height * 1.12);
      street.w360 = street.panoH * 2;
      street.ppd = street.w360 / 360;
      street.fovDeg = street.vw / street.ppd;
      street.maxTilt = Math.max(30, Math.round((street.panoH - street.vh) / 2) - 8);
    }
  }

  function startPanoStreet() {
    street.provider = 'pano';
    setStreetAttr(false);
    $('#streetKakao').hidden = true;
    $('#streetPano').hidden = false;
    measureStreet();
    setStreetNode(street.nodeIdx, { announce: true });
  }

  function showStreetLoading(on, text) {
    var el = $('#streetLoading');
    if (!el) return;
    el.hidden = !on;
    if (text) { var s = el.querySelector('span:last-child'); if (s) s.textContent = text; }
  }
  function hideStreetLoading() {
    clearTimeout(street.loadTimer);
    var el = $('#streetLoading'); if (el) el.hidden = true;
  }

  function setStreetNode(idx, opts) {
    opts = opts || {};
    if (idx < 0 || idx >= street.nodes.length) return;
    street.nodeIdx = idx;
    var node = street.nodes[idx];
    street.yaw = streetStartYaw(node);
    street.tilt = 0;
    if (street.provider === 'kakao') {
      street.ppd = street.vw / (SV.kakaoFovDeg || 90);
      showStreetLoading(true, '로드뷰 불러오는 중…');
      try {
        street.kakaoClient.getNearestPanoId(new window.kakao.maps.LatLng(node.lat, node.lng), SV.kakaoSearchRadiusM || 300, function (panoId) {
          if (!street.active || street.provider !== 'kakao') return;
          if (!panoId) { fallbackKakao('이 지점 근처에 로드뷰가 없어요'); return; }
          try {
            street.kakaoRv.setPanoId(panoId, new window.kakao.maps.LatLng(node.lat, node.lng));
            street.kakaoRv.setViewpoint({ pan: street.yaw, tilt: 0, zoom: 0 });
          } catch (e) {}
          hideStreetLoading();
        });
      } catch (e) { fallbackKakao('로드뷰를 열지 못했어요'); return; }
    } else {
      var el = $('#streetPano');
      el.classList.remove('stepping');
      showStreetLoading(true, '거리 장면 불러오는 중…');
      el.style.backgroundImage = 'url("' + node.img + '")';
      var pre = new Image();
      var preloadRest = function () {
        /* 현재 장면이 뜬 뒤 다른 지점 이미지를 미리 받아 두어 '앞으로 가기'가 즉시 반응하게 */
        street.nodes.forEach(function (n, i) { if (i !== idx) { var im = new Image(); im.src = n.img; } });
      };
      pre.onload = function () { if (street.active && street.nodeIdx === idx) { hideStreetLoading(); preloadRest(); } };
      pre.onerror = function () { if (street.active && street.nodeIdx === idx) { hideStreetLoading(); preloadRest(); } };
      pre.src = node.img;
      if (pre.complete) { hideStreetLoading(); preloadRest(); }
      clearTimeout(street.loadTimer);
      street.loadTimer = setTimeout(function () { hideStreetLoading(); }, 4000);
      applyPano();
    }
    rebuildStreetClues();
    updateStreetHud();
    updateStreetPlace();
    updateStreetGuide();
    var hasClue = node.clues.some(function (c) { return !store.found[c.m.id]; });
    if (hasClue && opts.announce) { Sound.clueThrob(); vibrate(12); }
  }

  function stepStreet(delta) {
    var ni = street.nodeIdx + delta;
    if (ni < 0 || ni >= street.nodes.length) return;
    Sound.step();
    if (street.provider === 'pano') {
      var el = $('#streetPano');
      el.classList.remove('stepping');
      void el.offsetWidth;
      el.classList.add('stepping');
    }
    setStreetNode(ni, { announce: true });
  }

  function updateStreetHud() {
    if (!street.city) return;
    var ms = GEO.cityMonstersOf(street.city.id);
    var f = ms.filter(function (m) { return store.found[m.id]; }).length;
    $('#stFound').innerHTML = '<strong>' + f + '</strong> / ' + ms.length;
  }
  function updateStreetPlace() {
    var node = street.nodes[street.nodeIdx];
    if (!node) return;
    var el = $('#stPlace');
    el.innerHTML = '<b>' + node.name + '</b> · 거리 지점 ' + (street.nodeIdx + 1) + ' / ' + street.nodes.length;
  }

  function rebuildStreetClues() {
    var layer = $('#streetClues');
    layer.innerHTML = '';
    street.clueEls = [];
    var node = street.nodes[street.nodeIdx];
    if (!node) return;
    node.clues.forEach(function (c) {
      if (store.found[c.m.id]) return;
      var el = document.createElement('div');
      el.className = 'sclue';
      el.innerHTML = '<span class="sclue-ripple"></span><span class="sclue-glow"></span><span class="sclue-ico">' + I.walk + '</span>';
      layer.appendChild(el);
      street.clueEls.push({ c: c, el: el, x: 0, y: 0, rel: 0 });
    });
    layoutStreetClues();
  }
  function layoutStreetClues() {
    var vw = street.vw, vh = street.vh;
    var half = street.fovDeg / 2 + 8;
    for (var i = 0; i < street.clueEls.length; i++) {
      var it = street.clueEls[i];
      var rel = norm180(it.c.bearing - street.yaw);
      it.rel = rel;
      it.x = vw / 2 + rel * street.ppd;
      it.y = vh * 0.44;
      if (Math.abs(rel) <= half) {
        it.el.style.display = '';
        it.el.style.left = it.x.toFixed(1) + 'px';
        it.el.style.top = it.y.toFixed(1) + 'px';
        it.el.style.setProperty('--vis', Math.max(0.3, 1 - Math.abs(rel) / (half + 6)).toFixed(2));
      } else {
        it.el.style.display = 'none';
      }
    }
  }

  function updateStreetGuide() {
    if (!street.active || !street.city) return;
    var node = street.nodes[street.nodeIdx];
    if (!node) return;
    var guide = $('#streetGuide'), txtEl = $('#streetText'), compass = $('#streetCompass');
    guide.classList.remove('is-clue');
    guide.classList.remove('has-arrow');
    var ms = state.monsters || GEO.cityMonstersOf(street.city.id);
    var foundAll = ms.length > 0 && ms.every(function (m) { return store.found[m.id]; });
    var nextBtn = $('#stNext'), prevBtn = $('#stPrev');
    nextBtn.disabled = street.nodeIdx >= street.nodes.length - 1;
    prevBtn.disabled = street.nodeIdx <= 0;
    nextBtn.classList.remove('hint');
    prevBtn.classList.remove('hint');
    if (foundAll) {
      compass.style.display = 'none';
      txtEl.textContent = '도시 전설을 모두 찾았어요! 지도로 돌아가 다른 도시도 탐험해 보세요';
      return;
    }
    var active = street.clueEls.filter(function (it) { return !store.found[it.c.m.id]; });
    if (active.length) {
      guide.classList.add('is-clue');
      var best = active[0], bd = 999;
      active.forEach(function (it) { var r = Math.abs(norm180(it.c.bearing - street.yaw)); if (r < bd) { bd = r; best = it; } });
      var rel = norm180(best.c.bearing - street.yaw);
      compass.style.display = '';
      guide.classList.add('has-arrow');
      compass.style.setProperty('--bearing', rel.toFixed(0) + 'deg');
      if (Math.abs(rel) <= street.fovDeg / 2 - 4) {
        txtEl.textContent = '전설의 기운이 코앞이에요 — 반짝이는 흔적을 탭하세요';
      } else {
        txtEl.textContent = (rel > 0 ? '오른쪽' : '왼쪽') + '을 둘러보세요 — 이 거리에 전설이 숨어 있어요';
      }
      return;
    }
    var other = -1;
    for (var i = 0; i < street.nodes.length; i++) {
      if (i === street.nodeIdx) continue;
      if (street.nodes[i].clues.some(function (c) { return !store.found[c.m.id]; })) { other = i; break; }
    }
    if (other >= 0) {
      var on = street.nodes[other];
      var bear = norm360(GEO.geo.bearing(node.lat, node.lng, on.lat, on.lng));
      compass.style.display = '';
      guide.classList.add('has-arrow');
      compass.style.setProperty('--bearing', norm180(bear - street.yaw).toFixed(0) + 'deg');
      var forward = other > street.nodeIdx;
      (forward ? nextBtn : prevBtn).classList.add('hint');
      txtEl.textContent = '전설의 기운은 ' + (forward ? '앞' : '뒤') + '쪽 거리 지점에 있어요 — ' + (forward ? '「앞으로 가기」' : '「뒤로」') + '를 눌러 보세요';
      return;
    }
    compass.style.display = 'none';
    txtEl.textContent = '이 거리의 전설은 모두 찾았어요 — 다른 지점도 둘러보세요';
  }

  function applyPano() {
    var el = $('#streetPano');
    el.style.backgroundPositionX = (-(norm360(street.yaw)) * street.ppd).toFixed(1) + 'px';
    el.style.transform = 'translateY(calc(-50% + ' + street.tilt.toFixed(1) + 'px))';
  }
  function stopStreetAnim() {
    if (street.raf) { cancelAnimationFrame(street.raf); street.raf = 0; }
    if (street.tween) { cancelAnimationFrame(street.tween); street.tween = 0; }
  }
  function kakaoSetPan(pan) {
    if (street.provider !== 'kakao' || !street.kakaoRv) return;
    try {
      var vp = street.kakaoRv.getViewpoint();
      street.kakaoRv.setViewpoint({ pan: norm360(pan), tilt: vp.tilt || 0, zoom: vp.zoom || 0 });
    } catch (e) {}
  }
  function turnStreet(deltaDeg) {
    if (!street.active) return;
    stopStreetAnim();
    Sound.tap();
    var start = street.yaw, t0 = performance.now(), dur = 220;
    var step = function (t) {
      var k = Math.min(1, (t - t0) / dur);
      var e = 1 - Math.pow(1 - k, 3);
      street.yaw = norm360(start + deltaDeg * e);
      if (street.provider === 'pano') applyPano(); else kakaoSetPan(street.yaw);
      layoutStreetClues();
      updateStreetGuide();
      if (k < 1) street.tween = requestAnimationFrame(step); else street.tween = 0;
    };
    street.tween = requestAnimationFrame(step);
  }
  function streetTap(px, py) {
    if (state.modalOpen) return;
    var best = null, bd = 64;
    street.clueEls.forEach(function (it) {
      if (store.found[it.c.m.id] || it.el.style.display === 'none') return;
      var d = Math.hypot(px - it.x, py - it.y);
      if (d < bd) { bd = d; best = it; }
    });
    if (best) {
      flashStreetTap(px, py, 'hit');
      captureMonster(best.c.m);
      return;
    }
    flashStreetTap(px, py, 'miss');
    Sound.miss();
  }
  var streetRingTimer = null;
  function flashStreetTap(px, py, kind) {
    var el = $('#streetRing');
    if (!el) return;
    el.style.left = px.toFixed(1) + 'px';
    el.style.top = py.toFixed(1) + 'px';
    el.className = 'tap-ring ' + (kind === 'hit' ? 'hit' : 'miss');
    void el.offsetWidth;
    el.classList.add('go');
    clearTimeout(streetRingTimer);
    streetRingTimer = setTimeout(function () { el.classList.remove('go'); }, 480);
  }
  function streetGlide(d) {
    if (!street.provider || performance.now() - (d.lt || 0) > 90) return;
    var vy = d.vyaw || 0, vt = d.vtilt || 0;
    var sp = Math.hypot(vy, vt);
    if (sp < 0.02) return;
    if (sp > 0.5) { vy = vy / sp * 0.5; vt = vt / sp * 0.5; }
    var last = performance.now();
    stopStreetAnim();
    var step = function (t) {
      var dt = Math.min(32, Math.max(1, t - last)); last = t;
      street.yaw = norm360(street.yaw + vy * dt);
      street.tilt = Math.max(-street.maxTilt, Math.min(street.maxTilt, street.tilt + vt * dt));
      if (street.provider === 'pano') applyPano(); else kakaoSetPan(street.yaw);
      layoutStreetClues(); updateStreetGuide();
      var dec = Math.pow(0.88, dt / 16.67);
      vy *= dec; vt *= dec;
      if (Math.hypot(vy, vt) < 0.004) { street.raf = 0; return; }
      street.raf = requestAnimationFrame(step);
    };
    street.raf = requestAnimationFrame(step);
  }

  /* 카카오 로드뷰 (키가 있을 때만) */
  function startKakaoStreet() {
    street.provider = 'kakao-loading';
    showStreetLoading(true, '카카오 로드뷰 불러오는 중…');
    measureStreet();
    if (window.kakao && window.kakao.maps && window.kakao.maps.Roadview) { initKakaoStreet(); return; }
    var s = document.createElement('script');
    s.src = 'https://dapi.kakao.com/v2/maps/sdk.js?appkey=' + encodeURIComponent(kakaoKey()) + '&autoload=false';
    s.onload = function () {
      if (!street.active) return;
      try { window.kakao.maps.load(function () { if (street.active) initKakaoStreet(); }); }
      catch (e) { fallbackKakao('초기화하지 못했어요'); }
    };
    s.onerror = function () { fallbackKakao('연결하지 못했어요'); };
    document.head.appendChild(s);
    clearTimeout(street.kakaoTimer);
    street.kakaoTimer = setTimeout(function () { if (street.active && street.provider === 'kakao-loading') fallbackKakao('응답이 없어요'); }, 6000);
  }
  function initKakaoStreet() {
    try {
      clearTimeout(street.kakaoTimer);
      $('#streetPano').hidden = true;
      $('#streetKakao').hidden = false;
      if (!street.kakaoRv) {
        street.kakaoRv = new window.kakao.maps.Roadview($('#streetKakao'));
        street.kakaoClient = new window.kakao.maps.RoadviewClient();
        window.kakao.maps.event.addListener(street.kakaoRv, 'viewpoint_changed', function () {
          try {
            var vp = street.kakaoRv.getViewpoint();
            if (vp && typeof vp.pan === 'number') {
              street.yaw = norm360(vp.pan);
              layoutStreetClues();
              updateStreetGuide();
            }
          } catch (e) {}
        });
      }
      street.provider = 'kakao';
      setStreetAttr(true);
      measureStreet();
      setStreetNode(street.nodeIdx, { announce: true });
    } catch (e) { fallbackKakao('시작하지 못했어요'); }
  }
  function fallbackKakao(reason) {
    clearTimeout(street.kakaoTimer);
    if (!street.active) return;
    $('#streetKakao').hidden = true;
    $('#streetPano').hidden = false;
    street.provider = 'pano';
    setStreetAttr(false);
    showToast('카카오 로드뷰를 불러오지 못해 내장 거리 장면으로 보여 드려요');
    measureStreet();
    setStreetNode(street.nodeIdx, { announce: true });
  }
  function refreshStreetAfterCapture() {
    if (!street.active) return;
    rebuildStreetClues();
    updateStreetHud();
    updateStreetGuide();
  }

  /* ---------------- 도감 ---------------- */
  function openDex(from) {
    state.dexFrom = from || 'home';
    if ((from === 'explore' || from === 'street') && state.country) state.dexFilter = state.country.id;
    else state.dexFilter = 'all';
    renderDex();
    showScreen('dex');
  }
  function renderDex() {
    var total = GEO.ALL_MONSTERS.length, found = countFound();
    $('#dexFound').textContent = found;
    $('#dexTotal').textContent = total;
    $('#dexBar').style.width = (found / total * 100).toFixed(1) + '%';

    var chips = ['<button class="chip' + (state.dexFilter === 'all' ? ' active' : '') + '" data-f="all">전체<b>' + found + '/' + total + '</b></button>'];
    GEO.COUNTRIES.forEach(function (c) {
      var ms = GEO.allMonstersOfCountry(c.id);
      var f = ms.filter(function (m) { return store.found[m.id]; }).length;
      chips.push('<button class="chip' + (state.dexFilter === c.id ? ' active' : '') + '" data-f="' + c.id + '" style="--accent:' + c.accent + '">' + c.name + '<b>' + f + '/' + ms.length + '</b></button>');
    });
    $('#dexChips').innerHTML = chips.join('');

    var list = state.dexFilter === 'all' ? GEO.ALL_MONSTERS.slice() : GEO.allMonstersOfCountry(state.dexFilter);
    $('#dexGrid').innerHTML = list.map(function (m) {
      var c = GEO.COUNTRY_BY_ID[m.c];
      var ct = m.city ? GEO.CITY_BY_ID[m.city] : null;
      var f = !!store.found[m.id];
      var photo = !!(GEO.MONSTER_PHOTOS && GEO.MONSTER_PHOTOS[m.id]);
      return '<button class="dex-card' + (f ? ' found' : '') + (ct ? ' city' : '') + '" data-mid="' + m.id + '" style="--accent:' + c.accent + ';--accent-dark:' + c.accentDark + '">' +
        '<div class="dex-art' + (photo ? ' has-photo' : '') + '">' + monsterArt(m, { silhouette: !f }) + '</div>' +
        '<div class="dex-info">' +
        '<span class="dex-country">' + (ct ? ct.name + ' <em class="dex-citybadge">도시</em>' : c.name) + '</span>' +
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
    $('#homeCityBtn').addEventListener('click', function () {
      Sound.ensure(); Sound.tap();
      openCitySheet(state.citySheetCountry || 'kr');
    });
    $('#homeDexBtn').addEventListener('click', function () { openDex('home'); });
    $('#exDex').addEventListener('click', function () { openDex('explore'); });
    $('#dexBack').addEventListener('click', function () {
      if (state.dexFrom === 'street' && street.active) {
        showScreen('street');
        measureStreet();
        if (street.provider === 'pano') applyPano();
        layoutStreetClues();
        updateStreetGuide();
        updateStreetHud();
      } else if (state.dexFrom === 'explore' && state.country) {
        showScreen('explore');
        requestAnimationFrame(function () { state.map && state.map.resize(); });
      } else {
        renderHome();
        showScreen('home');
      }
    });
    $('#exBack').addEventListener('click', function () {
      if (state.mode === 'city' && state.city) {
        var cid = state.city.c;
        renderHome();
        showScreen('home');
        openCitySheet(cid);
      } else {
        renderHome();
        showScreen('home');
      }
    });

    $('#countryList').addEventListener('click', function (e) {
      var cityBtn = e.target.closest('.cc-city-btn');
      if (cityBtn) {
        Sound.ensure(); Sound.tap();
        openCitySheet(cityBtn.dataset.cityOpen);
        return;
      }
      var card = e.target.closest('.country-card');
      if (!card) return;
      Sound.ensure(); Sound.tap();
      openExplore(card.dataset.country);
    });
    $('#countryList').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (e.target.closest('.cc-city-btn')) return;
      var card = e.target.closest('.country-card');
      if (!card) return;
      e.preventDefault();
      Sound.ensure(); Sound.tap();
      openExplore(card.dataset.country);
    });

    /* 도시 선택 시트 */
    $('#citySheetClose').addEventListener('click', closeCitySheet);
    $('#citySheet').addEventListener('click', function (e) {
      if (e.target.classList.contains('sheet-scrim')) closeCitySheet();
    });
    $('#citySheetTabs').addEventListener('click', function (e) {
      var tab = e.target.closest('.sheet-tab');
      if (!tab) return;
      Sound.tap();
      renderCitySheet(tab.dataset.cityTab);
    });
    $('#citySheetBody').addEventListener('click', function (e) {
      var row = e.target.closest('.city-row');
      if (!row) return;
      Sound.ensure(); Sound.tap();
      closeCitySheet();
      openExploreCity(row.dataset.city);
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
    $('#guideBtn').addEventListener('click', function () { Sound.tap(); showFindGuide(); });
    $('#sheetClose').addEventListener('click', closeSheet);
    $('#sheet').addEventListener('click', function (e) { if (e.target.classList.contains('sheet-scrim')) closeSheet(); });

    /* 거리 탐험 (로드뷰) */
    $('#streetBtn').addEventListener('click', function () { Sound.ensure(); Sound.tap(); openStreetView(); });
    $('#stBack').addEventListener('click', function () { Sound.tap(); closeStreetView(); });
    $('#stSound').addEventListener('click', toggleSound);
    $('#stDex').addEventListener('click', function () { openDex('street'); });
    $('#stLookL').addEventListener('click', function () { turnStreet(-30); });
    $('#stLookR').addEventListener('click', function () { turnStreet(30); });
    $('#stPrev').addEventListener('click', function () { stepStreet(-1); });
    $('#stNext').addEventListener('click', function () { stepStreet(1); });
    bindStreetPointer();
    window.addEventListener('resize', function () {
      if (!street.active) return;
      measureStreet();
      if (street.provider === 'pano') applyPano();
      layoutStreetClues();
      updateStreetGuide();
    });

    $('#netRetry').addEventListener('click', function () {
      if (!state.map) return;
      state.map._failRun = 0;
      state.map._corsFails = 0;
      state.map.corsOff = false;
      state.map.probeDisabled = false;
      state.map.tiles.forEach(function (rec) {
        if (rec.failed) { rec.failed = false; rec.tries = 0; rec.corsRetried = false; rec.img.classList.remove('err'); rec.img.src = rec.baseUrl; }
      });
      hideNetBanner();
      showTileLoading();
    });

    $('#modal').addEventListener('click', function (e) {
      if (e.target.id === 'modal' || e.target.classList.contains('modal-scrim')) {
        /* 방금 열린 모달이 두 번째 탭(더블탭·연타)에 바로 닫히지 않게 */
        if (Date.now() - (state.modalOpenedAt || 0) < 320) return;
        closeModal(); return;
      }
      if (e.target.closest('[data-act="close"]')) closeModal();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (state.modalOpen) closeModal();
        else if (!$('#citySheet').hidden) closeCitySheet();
        else if (!$('#sheet').hidden) closeSheet();
        else if (street.active && document.body.dataset.screen === 'street') closeStreetView();
        return;
      }
      if (!street.active || state.modalOpen || document.body.dataset.screen !== 'street') return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); turnStreet(-25); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); turnStreet(25); }
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); stepStreet(1); }
      else if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); stepStreet(-1); }
    });

    window.addEventListener('offline', function () {
      if (document.body.dataset.screen === 'explore') showNetBanner('오프라인 상태예요. 위성 지도는 인터넷 연결이 필요합니다.');
    });
    window.addEventListener('online', function () {
      hideNetBanner();
      if (state.map) state.map.render();
    });
  }

  /* 카카오 로드뷰 모드에서의 단서 탭 — 화면 돌리기·이동·로드뷰 화살표는 카카오 SDK가
     직접 처리하도록 건드리지 않고, 짧게 탭한 자리에 단서 흔적이 있을 때만 줍는다. */
  function streetTapKakao(px, py) {
    if (state.modalOpen) return;
    var best = null, bd = 56;
    street.clueEls.forEach(function (it) {
      if (store.found[it.c.m.id] || it.el.style.display === 'none') return;
      var d = Math.hypot(px - it.x, py - it.y);
      if (d < bd) { bd = d; best = it; }
    });
    if (best) {
      flashStreetTap(px, py, 'hit');
      captureMonster(best.c.m);
    }
  }
  function bindStreetPointer() {
    var stage = $('#streetStage');
    if (!stage) return;
    function rel(e) { var r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    stage.addEventListener('pointerdown', function (e) {
      if (!street.active) return;
      var isPano = street.provider === 'pano';
      var isKakao = street.provider === 'kakao';
      if (!isPano && !isKakao) return;
      var p = rel(e);
      if (isPano) {
        try { stage.setPointerCapture(e.pointerId); } catch (err) {}
        stopStreetAnim();
        street.pointers.set(e.pointerId, p);
        stage.classList.add('dragging');
        if (street.pointers.size === 1) {
          street.drag = { sx: p.x, sy: p.y, lx: p.x, ly: p.y, moved: false, t: Date.now(), lt: performance.now(), vyaw: 0, vtilt: 0 };
        }
      } else {
        /* 카카오 로드뷰: 캡처·기본동작을 건드리지 않고 탭 여부만 지켜본다 */
        street.pointers.set(e.pointerId, p);
        if (street.pointers.size === 1) {
          street.drag = { sx: p.x, sy: p.y, lx: p.x, ly: p.y, moved: false, t: Date.now(), lt: performance.now(), vyaw: 0, vtilt: 0 };
        } else if (street.drag) {
          street.drag.moved = true;   /* 두 손가락(핀치·확대)은 탭이 아니다 */
        }
      }
    });
    stage.addEventListener('pointermove', function (e) {
      if (!street.active || !street.drag || !street.pointers.has(e.pointerId)) return;
      var p = rel(e);
      street.pointers.set(e.pointerId, p);
      if (street.provider !== 'pano') {
        if (Math.hypot(p.x - street.drag.sx, p.y - street.drag.sy) > 8) street.drag.moved = true;
        return;
      }
      var d = street.drag;
      var dx = p.x - d.lx, dy = p.y - d.ly;
      var now = performance.now(), dtm = now - (d.lt || now);
      if (dtm > 0 && (dx || dy)) {
        d.vyaw = d.vyaw * 0.6 + (-dx / dtm / street.ppd) * 0.4;
        d.vtilt = d.vtilt * 0.6 + (dy / dtm) * 0.4;
      }
      d.lt = now; d.lx = p.x; d.ly = p.y;
      if (!d.moved && Math.hypot(p.x - d.sx, p.y - d.sy) > 6) d.moved = true;
      if (d.moved) {
        street.yaw = norm360(street.yaw - dx / street.ppd);
        street.tilt = Math.max(-street.maxTilt, Math.min(street.maxTilt, street.tilt + dy));
        applyPano();
        layoutStreetClues();
        updateStreetGuide();
      }
    });
    function up(e) {
      if (!street.pointers.has(e.pointerId)) return;
      var p = rel(e);
      street.pointers.delete(e.pointerId);
      var isPano = (street.provider === 'pano');
      if (isPano) { try { stage.releasePointerCapture(e.pointerId); } catch (err) {} }
      if (street.pointers.size === 0) {
        if (isPano) stage.classList.remove('dragging');
        var d = street.drag; street.drag = null;
        if (!d) return;
        var far = Math.hypot(p.x - d.sx, p.y - d.sy) > (isPano ? 6 : 10);
        var tap = !d.moved && !far && Date.now() - d.t < 700;
        if (tap) {
          if (isPano) streetTap(p.x, p.y); else streetTapKakao(p.x, p.y);
        } else if (d.moved && isPano) {
          streetGlide(d);
        }
      }
    }
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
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
      store: store,
      openCity: openExploreCity
    };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
