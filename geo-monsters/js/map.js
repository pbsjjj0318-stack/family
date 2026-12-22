/* ============================================================
   TERRA MYTHOS · 위성 타일 지도 엔진 (외부 라이브러리 없음)
   - Web Mercator(x = (lng+180)/360, y = ln(tan+sec)) 변환
   - Esri World Imagery 타일을 <img> 로 붙여 드래그·핀치·휠·버튼 줌
   - 타일을 '화면 기준 상대 좌표(작은 값)'로 배치 → 고줌에서도 좌표 정밀도 유지
   - 'Map data not yet available' 회색 타일을 픽셀 분석(off-screen canvas)으로 감지해
     같은 자리의 하위 줌 타일로 대체
   - 저줌(나라 전체 등)에서는 화면에 보이는 타일을 모두 요청하고, 고줌(도시 등)에서는 영역
     경계 밖으로 여백 타일까지 넉넉히 허용해 지도에 직각 네모 경계가 생기지 않게 함
   - 배경 캔버스는 현재 타일 줌(tz)의 같은 이미지(probeCache 공유)로 먼저 깔고, 줌 단계(tz)가
     바뀔 때는 이전 줌 배경 위에 새 타일이 준비되면 한 번에 페이드인해 로딩·줌 전환 중에도
     색·해상도 이음매나 네모 경계가 보이지 않음
   - 지역별 실사 상한(imageryCap)을 넘으면 마지막 실사 타일을 CSS 배율로만 늘려 보여 줌
   ============================================================ */
(function () {
  var R = GEO.RULES;
  var TC = GEO.TILE_CONFIG;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function now() { return Date.now(); }

  function TileMap(container, opts) {
    opts = opts || {};
    this.el = container;
    this.tileLayer = container.querySelector('.tile-layer');
    var bc = container.querySelector('.base-canvas');
    if (!bc) {
      bc = document.createElement('canvas');
      bc.className = 'base-canvas';
      container.insertBefore(bc, this.tileLayer);
    }
    this.baseCanvas = bc;
    this.baseCtx = bc.getContext('2d');
    this.cfg = TC;
    this.rules = R;

    this.vw = 0; this.vh = 0; this.dpr = 1;
    this.center = { lat: 36, lng: 128 };
    this.zoom = 5;
    this.bounds = null;
    this.minZoom = 2;
    this.maxZoom = R.MAX_ZOOM;
    this.imageryCap = TC.maxNativeZoom;

    this.tiles = new Map();
    this.tz = null;
    this._baseTz = null;         /* 배경 캔버스에 깔고 있는 줌 — tz 교체 중에는 이전 줌을 유지 */
    this._swapTimer = null;
    this._failRun = 0;
    this._state = 'idle';

    /* 빈 타일 감지·저줌 대체용 캐시 */
    this.probeCache = new Map();     // z/x/y → { state, img, url, promise }
    this.resCache = new Map();       // z/x/y → { promise, result }
    this.corsOff = false;
    this.probeDisabled = false;
    this._probeCanvas = document.createElement('canvas');
    var ps = TC.blankProbe ? TC.blankProbe.sample : 16;
    this._probeCanvas.width = ps; this._probeCanvas.height = ps;
    this._probeCtx = this._probeCanvas.getContext('2d', { willReadFrequently: true });

    this._baseTimer = null;
    this._baseRetry = null;
    this._limitAt = 0;
    this._gapAt = 0;

    this.pointers = new Map();
    this.drag = null;
    this.pinch = null;

    this.onView = opts.onView || null;
    this.onTap = opts.onTap || null;
    this.onTileStatus = opts.onTileStatus || null;
    this.onImageryGap = opts.onImageryGap || null;
    this.onZoomLimit = opts.onZoomLimit || null;

    this._bound = {
      down: this._onDown.bind(this),
      move: this._onMove.bind(this),
      up: this._onUp.bind(this),
      cancel: this._onUp.bind(this),
      wheel: this._onWheel.bind(this),
      dbl: this._onDblClick.bind(this),
      resize: this.resize.bind(this)
    };
    this.el.addEventListener('pointerdown', this._bound.down);
    this.el.addEventListener('pointermove', this._bound.move);
    this.el.addEventListener('pointerup', this._bound.up);
    this.el.addEventListener('pointercancel', this._bound.cancel);
    this.el.addEventListener('wheel', this._bound.wheel, { passive: false });
    this.el.addEventListener('dblclick', this._bound.dbl);
    window.addEventListener('resize', this._bound.resize);
    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(this._bound.resize);
      this._ro.observe(this.el);
    }
    this.resize();
  }

  /* ---------- 좌표 변환 (Web Mercator) ---------- */
  TileMap.prototype.project = function (lat, lng, z) {
    var size = 256 * Math.pow(2, z);
    var s = Math.sin(clamp(lat, -85.05, 85.05) * Math.PI / 180);
    return {
      x: (lng + 180) / 360 * size,
      y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size
    };
  };
  TileMap.prototype.unproject = function (x, y, z) {
    var size = 256 * Math.pow(2, z);
    var lng = x / size * 360 - 180;
    var n = Math.PI - 2 * Math.PI * y / size;
    var lat = 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
    return { lat: lat, lng: lng };
  };
  TileMap.prototype.screenToLatLng = function (px, py) {
    var c = this.project(this.center.lat, this.center.lng, this.zoom);
    return this.unproject(c.x + (px - this.vw / 2), c.y + (py - this.vh / 2), this.zoom);
  };
  TileMap.prototype.latLngToScreen = function (lat, lng) {
    var c = this.project(this.center.lat, this.center.lng, this.zoom);
    var p = this.project(lat, lng, this.zoom);
    return { x: p.x - c.x + this.vw / 2, y: p.y - c.y + this.vh / 2 };
  };
  TileMap.prototype.getCenter = function () { return { lat: this.center.lat, lng: this.center.lng }; };

  TileMap.prototype.fitZoom = function (b) {
    var nw = this.project(b.n, b.w, 0);
    var se = this.project(b.s, b.e, 0);
    var spanX = Math.abs(se.x - nw.x);
    var spanY = Math.abs(se.y - nw.y);
    var pad = R.FIT_PADDING;
    var zx = Math.log2((this.vw * pad) / spanX);
    var zy = Math.log2((this.vh * pad) / spanY);
    return Math.min(zx, zy);
  };

  /* 중심 위치의 실사 상한에 맞춰 최대 줌 갱신 */
  TileMap.prototype._refreshCaps = function () {
    var cap = TC.maxNativeZoom;
    if (GEO.imageryCapAt) {
      cap = GEO.imageryCapAt(this.center.lat, this.center.lng);
    }
    cap = clamp(cap, TC.minNativeZoom, TC.maxNativeZoom);
    this.imageryCap = cap;
    this.maxZoom = Math.min(R.MAX_ZOOM, cap + (R.OVERZOOM || 0));
    if (this.zoom > this.maxZoom) this.zoom = this.maxZoom;
    if (this.bounds) {
      var fz = this.fitZoom(this.bounds);
      this.minZoom = Math.min(this.maxZoom, Math.max(0, fz - R.MIN_ZOOM_EXTRA));
      if (this.zoom < this.minZoom) this.zoom = this.minZoom;
    }
  };

  TileMap.prototype.resize = function () {
    var rect = this.el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.vw = rect.width; this.vh = rect.height;
    this.dpr = Math.min(3, window.devicePixelRatio || 1);
    this.baseCanvas.width = Math.round(this.vw * this.dpr);
    this.baseCanvas.height = Math.round(this.vh * this.dpr);
    this.baseCanvas.style.width = this.vw + 'px';
    this.baseCanvas.style.height = this.vh + 'px';
    if (this.bounds) {
      this._refreshCaps();
    }
    this.render();
  };

  /* 영역(나라/도시) 설정. opts.startZoom 이 있으면 그 줌에서 시작 */
  TileMap.prototype.setArea = function (bounds, center, opts) {
    opts = opts || {};
    if (this._stopInertia) this._stopInertia();
    this.bounds = bounds;
    this._state = 'idle';
    this._failRun = 0;
    this.center = { lat: center.lat, lng: center.lng };
    var fz = this.fitZoom(bounds);
    this.zoom = fz;
    this._refreshCaps();
    this.minZoom = Math.min(this.maxZoom, Math.max(0, fz - R.MIN_ZOOM_EXTRA));
    var start = (opts.startZoom != null) ? opts.startZoom : fz;
    this.zoom = clamp(start, this.minZoom, this.maxZoom);
    this._clampCenter();
    this.render();
  };
  /* 기존 호출 호환 */
  TileMap.prototype.setCountry = function (bounds, center) {
    this.setArea(bounds, center, {});
  };

  TileMap.prototype._clampCenter = function () {
    if (!this.bounds) return;
    var b = this.bounds;
    this.center.lat = clamp(this.center.lat, b.s, b.n);
    this.center.lng = clamp(this.center.lng, b.w, b.e);
  };

  TileMap.prototype.setView = function (lat, lng, zoom) {
    this.center = { lat: lat, lng: lng };
    this._clampCenter();
    this._refreshCaps();
    this.zoom = clamp(zoom, this.minZoom, this.maxZoom);
    this.render();
  };

  TileMap.prototype._noteLimit = function () {
    var t = now();
    if (t - this._limitAt < 2200) return;
    this._limitAt = t;
    if (this.onZoomLimit) this.onZoomLimit({ cap: this.imageryCap, maxZoom: this.maxZoom });
  };

  TileMap.prototype.zoomAt = function (newZoom, ax, ay) {
    if (this._stopInertia) this._stopInertia();
    this._refreshCaps();
    if (newZoom > this.maxZoom + 0.02) this._noteLimit();
    var anchor = this.screenToLatLng(ax, ay);
    var z = clamp(newZoom, this.minZoom, this.maxZoom);
    var w = this.project(anchor.lat, anchor.lng, z);
    var c = { x: w.x - (ax - this.vw / 2), y: w.y - (ay - this.vh / 2) };
    this.zoom = z;
    this.center = this.unproject(c.x, c.y, z);
    this._clampCenter();
    this._refreshCaps();
    this.render();
  };
  TileMap.prototype.zoomBy = function (delta) {
    this.zoomAt(this.zoom + delta, this.vw / 2, this.vh / 2);
  };
  TileMap.prototype.panBy = function (dx, dy) {
    var c = this.project(this.center.lat, this.center.lng, this.zoom);
    this.center = this.unproject(c.x - dx, c.y - dy, this.zoom);
    this._clampCenter();
    this._refreshCaps();
    this.render();
  };

  /* ---------- 드래그 관성: 손을 떼도 약하게 감속하며 미끄러진다 ---------- */
  TileMap.prototype._stopInertia = function () {
    if (this._inertiaRaf) {
      cancelAnimationFrame(this._inertiaRaf);
      this._inertiaRaf = null;
    }
  };
  TileMap.prototype._startInertia = function (d) {
    if (!d || !d.lt) return;
    if (performance.now() - d.lt > 90) return;         /* 손을 대고 멈춰 있었다면 관성 없음 */
    var vx = d.vx || 0, vy = d.vy || 0;
    var speed = Math.hypot(vx, vy);
    if (speed < 0.12) return;                         /* 너무 느린 손놀림은 관성 없음 */
    if (speed > 1.2) { vx = vx / speed * 1.2; vy = vy / speed * 1.2; }   /* 관성 상한(px/ms) */
    var self = this;
    var last = performance.now();
    this._stopInertia();
    var step = function (t) {
      var dt = Math.min(32, Math.max(1, t - last));
      last = t;
      var c0 = self.getCenter();
      self.panBy(vx * dt, vy * dt);
      var c1 = self.getCenter();
      if (c0.lat === c1.lat && c0.lng === c1.lng) { self._inertiaRaf = null; return; }  /* 경계에 막힘 */
      var decay = Math.pow(0.87, dt / 16.67);
      vx *= decay; vy *= decay;
      if (Math.hypot(vx, vy) < 0.03) { self._inertiaRaf = null; return; }
      self._inertiaRaf = requestAnimationFrame(step);
    };
    this._inertiaRaf = requestAnimationFrame(step);
  };

  /* ---------- 타일 ---------- */
  TileMap.prototype.tileUrl = function (z, x, y) {
    return TC.url.replace('{z}', z).replace('{x}', x).replace('{y}', y);
  };

  /* 이 타일을 요청해도 되는가
     - v1.6.2: 저줌(나라 전체·광역 보기, fullAllowMaxZoom 이하)에서는 화면에 보이는 타일을
       전부 허용한다 → 바다·접경에서 경계 밖이 저줌 배경으로만 보이던 직각 네모 경계 제거
     - 고줌(도시 탐험 등)에서는 영역 경계 밖으로 여백 타일(boundsMarginTiles)까지 허용해
       화면 안에 경계가 보이지 않게 한다 */
  TileMap.prototype._tileAllowed = function (x, y, tz) {
    if (!this.bounds) return true;
    var full = (TC.fullAllowMaxZoom != null) ? TC.fullAllowMaxZoom : 10;
    if (tz <= full) return true;
    var b = this.bounds;
    var n = Math.pow(2, tz);
    var m = TC.boundsMarginTiles || 0;
    var tileLng = 360 / n;
    var lngW = (x / n) * 360 - 180;
    var lngE = ((x + 1) / n) * 360 - 180;
    var latN = this.unproject(0, y * 256, tz).lat;
    var latS = this.unproject(0, (y + 1) * 256, tz).lat;
    var padX = tileLng * m;
    var padY = Math.abs(latN - latS) * m;
    if (lngE < b.w - padX || lngW > b.e + padX) return false;
    if (latS > b.n + padY || latN < b.s - padY) return false;
    return true;
  };

  TileMap.prototype.render = function () {
    if (!this.vw || !this.vh) return;
    this._refreshCaps();
    var z = this.zoom;
    var cap = this.imageryCap;
    var tz = clamp(Math.round(z), TC.minNativeZoom, Math.min(TC.maxNativeZoom, cap));
    if (tz !== this.tz) {
      var prevTz = this.tz;
      this.tz = tz;
      this.tileLayer.innerHTML = '';
      this.tiles.clear();
      this._failRun = 0;
      this._state = 'idle';
      /* v1.6.2: 타일을 지우니 이전 줌 그림을 배경에 깔아 두고, 새 tz 타일이 다 올 때까지
         타일 레이어를 숨긴 뒤 한 번에 페이드인한다(줌 단계마다 바다 색이 달라도
         타일 하나씩 나타나 네모가 섞이는 현상이 없다).
         한 번에 여러 단계를 건너뛰는 이동(도시↔나라 등)은 이전 줌 배경이 화면을
         제대로 덮지 못하므로 바로 현재 줌 배경을 깔고 타일을 그대로 보여 준다. */
      if (prevTz != null && Math.abs(prevTz - tz) === 1) {
        var wasSwapping = this.tileLayer.classList.contains('swap-hidden');
        if (!wasSwapping || this._baseTz == null) this._baseTz = prevTz;
        this._beginSwap();
      } else {
        if (this._swapTimer) { clearTimeout(this._swapTimer); this._swapTimer = null; }
        this.tileLayer.classList.remove('swap-hidden');
        this._baseTz = tz;
      }
    }
    if (this._baseTz == null) this._baseTz = tz;
    var scale = Math.pow(2, z - tz);
    var c = this.project(this.center.lat, this.center.lng, tz);
    var n = Math.pow(2, tz);
    var size = 256 * scale;

    var left = c.x - (this.vw / 2) / scale;
    var right = c.x + (this.vw / 2) / scale;
    var top = c.y - (this.vh / 2) / scale;
    var bottom = c.y + (this.vh / 2) / scale;
    var minX = Math.floor(left / 256) - 1, maxX = Math.floor(right / 256) + 1;
    var minY = Math.floor(top / 256) - 1, maxY = Math.floor(bottom / 256) + 1;

    var wanted = new Set();
    for (var x = minX; x <= maxX; x++) {
      for (var y = minY; y <= maxY; y++) {
        if (y < 0 || y >= n) continue;
        if (!this._tileAllowed(x, y, tz)) continue;
        var wx = ((x % n) + n) % n;
        var key = tz + '/' + wx + '/' + y;
        wanted.add(key);
        var rec = this.tiles.get(key);
        if (!rec) rec = this._createTile(tz, wx, y, key);
        /* 화면 기준 상대 좌표 — 값이 화면 크기 근처라 고줌에서도 정밀도 손실이 없다 */
        var sx = this.vw / 2 + (x * 256 - c.x) * scale;
        var sy = this.vh / 2 + (y * 256 - c.y) * scale;
        rec.cell.style.transform = 'translate3d(' + sx.toFixed(2) + 'px,' + sy.toFixed(2) + 'px,0)';
        rec.cell.style.width = size.toFixed(2) + 'px';
        rec.cell.style.height = size.toFixed(2) + 'px';
      }
    }
    /* 화면 밖/경계 밖으로 나간 고줌 타일 정리 */
    var self = this;
    this.tiles.forEach(function (rec, key) {
      if (!wanted.has(key)) {
        if (rec.cell && rec.cell.parentNode) rec.cell.parentNode.removeChild(rec.cell);
        if (rec.img) { rec.img.onload = null; rec.img.onerror = null; }
        self.tiles.delete(key);
      }
    });
    this._checkSwap();
    this._scheduleBase();
    if (this.onView) this.onView(this);
  };

  /* ---------- 줌 단계(tz) 교체 전환 ----------
     새 tz 타일이 화면에 필요한 만큼 다 준비되면(또는 2.6초가 지나면) 타일 레이어를
     페이드인하고 배경도 새 tz 로 바꿘다. */
  TileMap.prototype._beginSwap = function () {
    var self = this;
    this.tileLayer.classList.add('swap-hidden');
    if (this._swapTimer) clearTimeout(this._swapTimer);
    this._swapTimer = setTimeout(function () {
      self._swapTimer = null;
      if (self.tileLayer.classList.contains('swap-hidden')) self._finishSwap();
    }, 2600);
  };
  TileMap.prototype._finishSwap = function () {
    if (this._swapTimer) { clearTimeout(this._swapTimer); this._swapTimer = null; }
    this.tileLayer.classList.remove('swap-hidden');
    if (this.tz != null) this._baseTz = this.tz;
    this._scheduleBase();
  };
  TileMap.prototype._checkSwap = function () {
    if (!this.tileLayer.classList.contains('swap-hidden')) return;
    if (!this.tiles.size) return;
    var done = true;
    this.tiles.forEach(function (rec) { if (!(rec.real || rec.blank || rec.failed)) done = false; });
    if (done) this._finishSwap();
  };

  TileMap.prototype._createTile = function (tz, wx, y, key) {
    var cell = document.createElement('div');
    cell.className = 'tile-cell';
    var img = document.createElement('img');
    img.className = 'tile';
    img.alt = '';
    img.draggable = false;
    img.decoding = 'async';
    var useProbe = TC.blankProbe && TC.blankProbe.enabled && !this.corsOff && !this.probeDisabled;
    if (useProbe) img.crossOrigin = 'anonymous';
    cell.appendChild(img);
    var rec = {
      cell: cell, img: img, tries: 0,
      baseUrl: this.tileUrl(tz, wx, y), failed: false, blank: false,
      key: key, tz: tz, wx: wx, y: y
    };
    var self = this;
    img.addEventListener('load', function () {
      if (self.probeDisabled || !TC.blankProbe || !TC.blankProbe.enabled) {
        img.classList.add('on');
        self.probeCache.set(key, { state: 'ok', img: img, url: rec.baseUrl, info: null });
        self._noteTile(true);
        self._scheduleBase();
        self._checkSwap();
        return;
      }
      var st = null;
      if (img.crossOrigin) st = self._analyze(img);
      if (st && st.blank) {
        rec.blank = true;
        img.classList.add('blank');
        /* 빈 타일도 캐시에 남겨 하위 줌 대체(_resolveTile)가 같은 판정을 재사용하게 한다 */
        self.probeCache.set(key, { state: 'blank', img: img, url: rec.baseUrl, info: st });
        self._noteBlank();
        self._fillFallback(rec, tz, wx, y);
      } else {
        rec.real = true;
        img.classList.add('on');
        /* 배경 캔버스·하위 대체가 같은 이미 object를 재사용하도록 캐시에 남긴다 */
        self.probeCache.set(key, { state: 'ok', img: img, url: rec.baseUrl, info: st });
        self._noteTile(true);
      }
      /* 이 타일이 준비되면 배경 캔버스를 다시 그려 같은 줌 이미지로 덮게 한다 */
      self._scheduleBase();
      self._checkSwap();
    });
    img.addEventListener('error', function () {
      /* 서버가 CORS 헤더를 주지 않으면 crossOrigin 을 떼고 한 번 더 시도 (오프라인일 때는 하지 않음) */
      if (img.crossOrigin && !self.corsOff && !rec.corsRetried && navigator.onLine !== false) {
        rec.corsRetried = true;
        self._corsFails = (self._corsFails || 0) + 1;
        if (self._corsFails >= 3) { self.corsOff = true; self.probeDisabled = true; }
        img.removeAttribute('crossorigin');
        img.src = rec.baseUrl + (rec.baseUrl.indexOf('?') >= 0 ? '&' : '?') + 'nc=1';
        return;
      }
      if (rec.tries < TC.tileRetries) {
        rec.tries++;
        setTimeout(function () {
          img.src = rec.baseUrl + (rec.baseUrl.indexOf('?') >= 0 ? '&' : '?') + 'r=' + rec.tries;
        }, TC.retryDelayMs * rec.tries);
      } else if (!rec.failed) {
        rec.failed = true;
        img.classList.add('err');
        self._noteTile(false);
        self._checkSwap();
      }
    });
    img.src = rec.baseUrl;
    this.tileLayer.appendChild(cell);
    this.tiles.set(key, rec);
    return rec;
  };

  /* ---------- 빈 타일('Map data not yet available') 픽셀 판별 ---------- */
  TileMap.prototype._analyze = function (img) {
    var P = TC.blankProbe;
    try {
      var cv = this._probeCanvas, ctx = this._probeCtx;
      var s = cv.width;
      ctx.clearRect(0, 0, s, s);
      ctx.drawImage(img, 0, 0, s, s);
      var d = ctx.getImageData(0, 0, s, s).data;
      var n = d.length / 4, sr = 0, sg = 0, sb = 0, i;
      for (i = 0; i < d.length; i += 4) { sr += d[i]; sg += d[i + 1]; sb += d[i + 2]; }
      var mr = sr / n, mg = sg / n, mb = sb / n;
      var mean = (mr + mg + mb) / 3;
      var spread = Math.max(mr, mg, mb) - Math.min(mr, mg, mb);
      var lumMean = mr * 0.299 + mg * 0.587 + mb * 0.114;
      var vr = 0;
      for (i = 0; i < d.length; i += 8) {   /* 4px 씩 건너뛰어도 충분 */
        var lum = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
        var dl = lum - lumMean;
        vr += dl * dl;
      }
      var std = Math.sqrt(vr / (n / 2));
      /* v1.6.2: 예전 lowDetail(거의 단색인 짙은 바다 타일을 더 낮은 줌으로 강등) 판정은
         Esri 바다 색이 줌마다 달라(z6~8 밝은 청록 / z9+ 짙은 남색) 같은 화면 안에
         밝은 네모·어두운 네모가 섞이는 원인이었다 → 제거하고 빈 타일만 걸러 낸다. */
      return {
        mean: mean, spread: spread, std: std,
        blank: (mean >= P.minMean && mean <= P.maxMean && spread <= P.maxSpread && std <= P.maxStd)
      };
    } catch (e) {
      /* 캔버스 오염 등 → 이후 픽셀 판별을 끈다 (지역 상한·저줌 배경으로 계속 동작) */
      this.probeDisabled = true;
      return null;
    }
  };

  TileMap.prototype._noteBlank = function () {
    var t = now();
    if (t - this._gapAt < 4000) return;
    this._gapAt = t;
    if (this.onImageryGap) this.onImageryGap({ zoom: this.zoom, tz: this.tz, cap: this.imageryCap });
  };

  /* 빈 타일 자리에 하위 줌 타일을 배경으로 깔아 대체 */
  TileMap.prototype._fillFallback = function (rec, tz, wx, y) {
    var self = this;
    if (tz <= TC.minNativeZoom) return;
    this._resolveTile(tz - 1, wx >> 1, y >> 1).then(function (res) {
      if (!res || res.state !== 'ok') return;
      if (self.tiles.get(rec.key) !== rec) return;
      var k = tz - res.levelZ;
      if (k < 1 || k > 5) return;   /* 너무 낮은 줌(바다 등)은 배경 캔버스가 맡는다 */
      var frac = Math.pow(2, k);
      var ox = wx - (res.levelX << k);
      var oy = y - (res.levelY << k);
      var col = (frac > 1) ? ox / (frac - 1) * 100 : 0;
      var row = (frac > 1) ? oy / (frac - 1) * 100 : 0;
      rec.cell.style.backgroundImage = 'url("' + res.url + '")';
      rec.cell.style.backgroundSize = (frac * 100) + '% ' + (frac * 100) + '%';
      rec.cell.style.backgroundPosition = col.toFixed(2) + '% ' + row.toFixed(2) + '%';
      rec.fallbackZoom = res.levelZ;
      rec.cell.classList.add('has-fallback');
    });
  };

  /* 원본 타일이 비었으면 부모 줌으로 거슬러 올라가 '가장 가까운 실사 타일'을 찾는다 */
  TileMap.prototype._resolveTile = function (z, x, y) {
    var key = z + '/' + x + '/' + y;
    var c = this.resCache.get(key);
    if (c) return c.promise;
    var self = this;
    var entry = { promise: null, result: null };
    entry.promise = this._probeTile(z, x, y).then(function (ent) {
      /* v1.6.2: lowDetail 강등 제거 — ok(비어 있지 않은) 타일은 같은 줌 그대로 쓴다 */
      if (ent.state === 'ok') {
        entry.result = { state: 'ok', img: ent.img, url: ent.url, levelZ: z, levelX: x, levelY: y };
        return entry.result;
      }
      if (ent.state === 'error' || z <= TC.minNativeZoom) {
        entry.result = { state: 'error' };
        return entry.result;
      }
      return self._resolveTile(z - 1, x >> 1, y >> 1).then(function (up) {
        if (up.state !== 'ok') { entry.result = { state: 'error' }; return entry.result; }
        entry.result = { state: 'ok', img: up.img, url: up.url, levelZ: up.levelZ, levelX: up.levelX, levelY: up.levelY };
        return entry.result;
      });
    });
    this.resCache.set(key, entry);
    if (this.resCache.size > 500) {
      var k0 = this.resCache.keys().next().value;
      this.resCache.delete(k0);
    }
    return entry.promise;
  };

  /* 저줌 타일 이미지 하나 로드(+ 픽셀 판별). 캐시 공유 */
  TileMap.prototype._probeTile = function (z, x, y) {
    var key = z + '/' + x + '/' + y;
    var ent = this.probeCache.get(key);
    if (ent && ent.promise) return ent.promise;
    if (ent && ent.state) {
      /* 이미 판별까지 끝난 캐시(주 타일 캐시 포함) */
      return Promise.resolve(ent);
    }
    var self = this;
    var url = this.tileUrl(z, x, y);
    var img = new Image();
    if (!this.corsOff && !this.probeDisabled) img.crossOrigin = 'anonymous';
    ent = { state: 'loading', img: img, url: url, promise: null };
    ent.promise = new Promise(function (resolve) {
      img.onload = function () {
        var st = null;
        if (img.crossOrigin && !self.probeDisabled) st = self._analyze(img);
        ent.info = st;
        ent.state = (st && st.blank) ? 'blank' : 'ok';
        resolve(ent);
      };
      img.onerror = function () {
        if (img.crossOrigin && !self.corsOff && !ent.corsRetried && navigator.onLine !== false) {
          ent.corsRetried = true;
          self._corsFails = (self._corsFails || 0) + 1;
          if (self._corsFails >= 3) { self.corsOff = true; self.probeDisabled = true; }
          img.removeAttribute('crossorigin');
          img.src = url;
          return;
        }
        ent.state = 'error';
        resolve(ent);
      };
      img.src = url;
    });
    this.probeCache.set(key, ent);
    if (this.probeCache.size > 600) {
      var k0 = this.probeCache.keys().next().value;
      var e0 = this.probeCache.get(k0);
      this.probeCache.delete(k0);
      if (e0 && e0.state === 'loading' && e0.promise) this.probeCache.set(k0, e0); // 로딩 중은 유지
    }
    return ent.promise;
  };

  /* ---------- 배경 캔버스 그리기 예약 ---------- */
  TileMap.prototype._scheduleBase = function () {
    var self = this;
    if (this._baseTimer) return;
    this._baseTimer = setTimeout(function () {
      self._baseTimer = null;
      self._drawBase();
    }, 45);
  };

  /* ---------- 배경 캔버스 (타일 로딩 중·빈 타일 밑바탕)
     v1.6.2: 기본은 현재 타일 줌(tz)의 같은 이미지(probeCache 공유)로 그려 타일과 이음매가
     없고, 줌 단계(tz)가 막 바뀐 전환 중에는 이전 줌(_baseTz) 그림을 깔아 둔다. ---------- */
  TileMap.prototype._drawBase = function () {
    var ctx = this.baseCtx;
    if (!ctx || !this.vw || !this.vh) return;
    var z = this.zoom;
    var tz = clamp(Math.round(z), TC.minNativeZoom, Math.min(TC.maxNativeZoom, this.imageryCap));
    var baseTz = (this._baseTz != null) ? this._baseTz : tz;
    /* 배경 캔버스도 화면에 들어오는 타일 수가 폭주하지 않도록 tz±1 로만 제한 */
    baseTz = clamp(baseTz, tz - 1, tz + 1);
    var bz = clamp(baseTz, TC.minNativeZoom, TC.maxNativeZoom);
    var scale = Math.pow(2, z - bz);
    var c = this.project(this.center.lat, this.center.lng, bz);
    var left = c.x - (this.vw / 2) / scale;
    var right = c.x + (this.vw / 2) / scale;
    var top = c.y - (this.vh / 2) / scale;
    var bottom = c.y + (this.vh / 2) / scale;
    var minX = Math.floor(left / 256) - 1, maxX = Math.floor(right / 256) + 1;
    var minY = Math.floor(top / 256) - 1, maxY = Math.floor(bottom / 256) + 1;
    var n = Math.pow(2, bz);

    var self = this;
    var items = [], pending = 0;
    for (var x = minX; x <= maxX; x++) {
      for (var y = minY; y <= maxY; y++) {
        if (y < 0 || y >= n) continue;
        var wx = ((x % n) + n) % n;
        var ent = this.resCache.get(bz + '/' + wx + '/' + y);
        if (!ent || !ent.result) {
          pending++;
          this._resolveTile(bz, wx, y).then(function () { self._scheduleBase(); });
          continue;
        }
        var res = ent.result;
        if (res.state !== 'ok') continue;
        var k = bz - res.levelZ;
        var f = Math.pow(2, k);
        items.push({
          img: res.img,
          sx: this.vw / 2 + (res.levelX * 256 * f - c.x) * scale,
          sy: this.vh / 2 + (res.levelY * 256 * f - c.y) * scale,
          sw: 256 * f * scale
        });
      }
    }
    if (!items.length && pending) {
      /* 아직 하나도 준비 안 됨 → 이전 배경을 유지하고 잠시 뒤 다시 */
      if (!this._baseRetry) {
        this._baseRetry = setTimeout(function () { self._baseRetry = null; self._drawBase(); }, 140);
      }
      return;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.baseCanvas.width, this.baseCanvas.height);
    var g = ctx.createLinearGradient(0, 0, 0, this.baseCanvas.height);
    g.addColorStop(0, '#0d171d');
    g.addColorStop(1, '#0a1116');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.baseCanvas.width, this.baseCanvas.height);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      /* 0.5px 겹쳐 그려 캔버스 타일 사이 1px 이음을 없앤다 */
      try { ctx.drawImage(it.img, it.sx, it.sy, it.sw + 0.5, it.sw + 0.5); } catch (e) {}
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (pending && !this._baseRetry) {
      this._baseRetry = setTimeout(function () { self._baseRetry = null; self._drawBase(); }, 160);
    }
  };

  TileMap.prototype._noteTile = function (ok) {
    var prev = this._state;
    if (ok) {
      this._failRun = 0;
      if (prev !== 'ok') this._state = 'ok';
    } else {
      this._failRun++;
      if (this._failRun >= TC.offlineErrorThreshold) this._state = 'error';
    }
    if (this._state !== prev && this.onTileStatus) this.onTileStatus(this._state);
  };

  /* ---------- 입력 ---------- */
  TileMap.prototype._rel = function (e) {
    var r = this.el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  TileMap.prototype._onDown = function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this._stopInertia();
    try { this.el.setPointerCapture(e.pointerId); } catch (err) {}
    var p = this._rel(e);
    this.pointers.set(e.pointerId, p);
    this.el.classList.add('dragging');
    if (this.pointers.size === 1) {
      this.pinch = null;
      this.drag = { sx: p.x, sy: p.y, lx: p.x, ly: p.y, moved: false, t: Date.now(), lt: performance.now(), vx: 0, vy: 0 };
    } else if (this.pointers.size === 2) {
      var pts = Array.from(this.pointers.values());
      var a = pts[0], b = pts[1];
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      this.pinch = {
        d0: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)),
        z0: this.zoom,
        midLatLng: this.screenToLatLng(mx, my)
      };
      if (this.drag) { this.drag.moved = true; this.drag.vx = 0; this.drag.vy = 0; }
    }
  };

  TileMap.prototype._onMove = function (e) {
    if (!this.pointers.has(e.pointerId)) return;
    var p = this._rel(e);
    this.pointers.set(e.pointerId, p);
    if (this.pointers.size >= 2 && this.pinch) {
      var pts = Array.from(this.pointers.values());
      var a = pts[0], b = pts[1];
      var d = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      this._refreshCaps();
      var raw = this.pinch.z0 + Math.log2(d / this.pinch.d0);
      if (raw > this.maxZoom + 0.05) this._noteLimit();
      var nz = clamp(raw, this.minZoom, this.maxZoom);
      var w = this.project(this.pinch.midLatLng.lat, this.pinch.midLatLng.lng, nz);
      var c = { x: w.x - (mx - this.vw / 2), y: w.y - (my - this.vh / 2) };
      this.zoom = nz;
      this.center = this.unproject(c.x, c.y, nz);
      this._clampCenter();
      this._refreshCaps();
      this.render();
      return;
    }
    if (this.pointers.size === 1 && this.drag) {
      var dx = p.x - this.drag.lx, dy = p.y - this.drag.ly;
      var nowT = performance.now();
      var dtm = nowT - (this.drag.lt || nowT);
      if (dtm > 0 && (dx || dy)) {
        /* 짧게 평활한 속도(px/ms) — 손을 뗄 때 관성에 쓴다 */
        var ivx = dx / dtm, ivy = dy / dtm;
        this.drag.vx = (this.drag.vx || 0) * 0.6 + ivx * 0.4;
        this.drag.vy = (this.drag.vy || 0) * 0.6 + ivy * 0.4;
      }
      this.drag.lt = nowT;
      this.drag.lx = p.x; this.drag.ly = p.y;
      if (!this.drag.moved && Math.hypot(p.x - this.drag.sx, p.y - this.drag.sy) > R.DRAG_THRESHOLD_PX) {
        this.drag.moved = true;
      }
      if (dx || dy) this.panBy(dx, dy);
    }
  };

  TileMap.prototype._onUp = function (e) {
    if (!this.pointers.has(e.pointerId)) return;
    var wasSingle = this.pointers.size === 1;
    var p = this.pointers.get(e.pointerId);
    this.pointers.delete(e.pointerId);
    try { this.el.releasePointerCapture(e.pointerId); } catch (err) {}
    if (this.pointers.size < 2) this.pinch = null;
    if (wasSingle && this.drag && this.pointers.size === 0) {
      var d = this.drag; this.drag = null;
      if (!d.moved && Date.now() - d.t < 700 && this.onTap) {
        this.onTap(p.x, p.y);
      } else if (d.moved) {
        this._startInertia(d);
      }
    }
    if (this.pointers.size === 1) {
      /* 핀치에서 손가락 하나만 뗀 경우: 남은 손가락 위치로 드래그 기준을 다시 맞춰
         다음 move 에서 이전 핀치 위치와의 차이만큼 화면이 튀는 것을 막는다 */
      var rest = this.pointers.values().next().value;
      this.drag = { sx: rest.x, sy: rest.y, lx: rest.x, ly: rest.y, moved: true, t: Date.now(), lt: performance.now(), vx: 0, vy: 0 };
    }
    if (this.pointers.size === 0) {
      this.el.classList.remove('dragging');
      this.drag = null;
    }
  };

  TileMap.prototype._onWheel = function (e) {
    e.preventDefault();
    var p = this._rel(e);
    var dz = -e.deltaY * R.WHEEL_ZOOM_SPEED;
    if (!dz) return;
    this.zoomAt(this.zoom + dz, p.x, p.y);
  };

  TileMap.prototype._onDblClick = function (e) {
    var p = this._rel(e);
    this.zoomAt(this.zoom + R.DBL_CLICK_ZOOM, p.x, p.y);
  };

  GEO.TileMap = TileMap;
  GEO.geo = {
    haversine: function (aLat, aLng, bLat, bLng) {
      var R0 = 6371000;
      var toRad = Math.PI / 180;
      var dLat = (bLat - aLat) * toRad;
      var dLng = (bLng - aLng) * toRad;
      var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(aLat * toRad) * Math.cos(bLat * toRad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
      return 2 * R0 * Math.asin(Math.min(1, Math.sqrt(s)));
    },
    bearing: function (aLat, aLng, bLat, bLng) {
      var toRad = Math.PI / 180;
      var y = Math.sin((bLng - aLng) * toRad) * Math.cos(bLat * toRad);
      var x = Math.cos(aLat * toRad) * Math.sin(bLat * toRad) -
        Math.sin(aLat * toRad) * Math.cos(bLat * toRad) * Math.cos((bLng - aLng) * toRad);
      return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    }
  };
})();
