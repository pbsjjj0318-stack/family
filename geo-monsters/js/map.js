/* ============================================================
   TERRA MYTHOS · 위성 타일 지도 엔진 (외부 라이브러리 없음)
   - Web Mercator(x = (lng+180)/360, y = ln(tan+sec)) 변환
   - Esri World Imagery 타일을 <img> 로 붙여 드래그·핀치·휠·버튼 줌
   - 나라 경계(bounds) 안으로 중심을 제한, 타일 실패 시 재시도
   ============================================================ */
(function () {
  var R = GEO.RULES;
  var TC = GEO.TILE_CONFIG;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function TileMap(container, opts) {
    opts = opts || {};
    this.el = container;
    this.tileLayer = container.querySelector('.tile-layer');
    this.cfg = TC;
    this.rules = R;

    this.vw = 0; this.vh = 0;
    this.center = { lat: 36, lng: 128 };
    this.zoom = 5;
    this.bounds = null;
    this.minZoom = 2;
    this.maxZoom = R.MAX_ZOOM;

    this.tiles = new Map();
    this.tz = null;
    this._failRun = 0;
    this._state = 'idle';

    this.pointers = new Map();
    this.drag = null;
    this.pinch = null;

    this.onView = opts.onView || null;
    this.onTap = opts.onTap || null;
    this.onTileStatus = opts.onTileStatus || null;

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
    var spanX = Math.abs(se.x - nw.x);   // project(z=0) 결과가 이미 픽셀 단위(256px 세계)
    var spanY = Math.abs(se.y - nw.y);
    var pad = R.FIT_PADDING;
    var zx = Math.log2((this.vw * pad) / spanX);
    var zy = Math.log2((this.vh * pad) / spanY);
    return Math.min(zx, zy);
  };

  TileMap.prototype.resize = function () {
    var rect = this.el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.vw = rect.width; this.vh = rect.height;
    if (this.bounds) {
      var fz = this.fitZoom(this.bounds);
      this.minZoom = Math.min(R.MAX_ZOOM, fz - R.MIN_ZOOM_EXTRA);
      if (this.zoom < this.minZoom) this.zoom = this.minZoom;
    }
    this.render();
  };

  TileMap.prototype.setCountry = function (bounds, center) {
    this.bounds = bounds;
    this._state = 'idle';
    this._failRun = 0;
    this.minZoom = Math.min(R.MAX_ZOOM, this.fitZoom(bounds) - R.MIN_ZOOM_EXTRA);
    this.center = { lat: center.lat, lng: center.lng };
    this.zoom = clamp(this.fitZoom(bounds), this.minZoom, this.maxZoom);
    this._clampCenter();
    this.render();
  };

  TileMap.prototype._clampCenter = function () {
    if (!this.bounds) return;
    var b = this.bounds;
    this.center.lat = clamp(this.center.lat, b.s, b.n);
    this.center.lng = clamp(this.center.lng, b.w, b.e);
  };

  TileMap.prototype.setView = function (lat, lng, zoom) {
    this.center = { lat: lat, lng: lng };
    this.zoom = clamp(zoom, this.minZoom, this.maxZoom);
    this._clampCenter();
    this.render();
  };

  TileMap.prototype.zoomAt = function (newZoom, ax, ay) {
    var anchor = this.screenToLatLng(ax, ay);
    var z = clamp(newZoom, this.minZoom, this.maxZoom);
    var w = this.project(anchor.lat, anchor.lng, z);
    var c = { x: w.x - (ax - this.vw / 2), y: w.y - (ay - this.vh / 2) };
    this.zoom = z;
    this.center = this.unproject(c.x, c.y, z);
    this._clampCenter();
    this.render();
  };
  TileMap.prototype.zoomBy = function (delta) {
    this.zoomAt(this.zoom + delta, this.vw / 2, this.vh / 2);
  };
  TileMap.prototype.panBy = function (dx, dy) {
    var c = this.project(this.center.lat, this.center.lng, this.zoom);
    this.center = this.unproject(c.x - dx, c.y - dy, this.zoom);
    this._clampCenter();
    this.render();
  };

  /* ---------- 타일 ---------- */
  TileMap.prototype.tileUrl = function (z, x, y) {
    return TC.url.replace('{z}', z).replace('{x}', x).replace('{y}', y);
  };

  TileMap.prototype.render = function () {
    if (!this.vw || !this.vh) return;
    var z = this.zoom;
    var tz = clamp(Math.round(z), TC.minNativeZoom, TC.maxNativeZoom);
    if (tz !== this.tz) {
      this.tz = tz;
      this.tileLayer.innerHTML = '';
      this.tiles.clear();
      this._failRun = 0;
      this._state = 'idle';
    }
    var scale = Math.pow(2, z - tz);
    var c = this.project(this.center.lat, this.center.lng, tz);
    var tx = this.vw / 2 - c.x * scale;
    var ty = this.vh / 2 - c.y * scale;
    this.tileLayer.style.transform = 'translate3d(' + tx + 'px,' + ty + 'px,0) scale(' + scale + ')';

    var n = Math.pow(2, tz);
    var left = (0 - tx) / scale, top = (0 - ty) / scale;
    var right = (this.vw - tx) / scale, bottom = (this.vh - ty) / scale;
    var minX = Math.floor(left / 256) - 1, maxX = Math.floor(right / 256) + 1;
    var minY = Math.floor(top / 256) - 1, maxY = Math.floor(bottom / 256) + 1;

    var wanted = new Set();
    for (var x = minX; x <= maxX; x++) {
      for (var y = minY; y <= maxY; y++) {
        if (y < 0 || y >= n) continue;
        var wx = ((x % n) + n) % n;
        var key = tz + '/' + wx + '/' + y;
        wanted.add(key);
        this._ensureTile(tz, wx, y, x, key);
      }
    }
    // 화면 밖으로 나간 타일 정리 (여유 1타일)
    var self = this;
    this.tiles.forEach(function (rec, key) {
      if (!wanted.has(key)) {
        if (rec.img && rec.img.parentNode) rec.img.parentNode.removeChild(rec.img);
        self.tiles.delete(key);
      }
    });
    if (this.onView) this.onView(this);
  };

  TileMap.prototype._ensureTile = function (tz, wx, y, dx, key) {
    if (this.tiles.has(key)) return;
    var img = document.createElement('img');
    img.className = 'tile';
    img.alt = '';
    img.draggable = false;
    img.decoding = 'async';
    img.style.transform = 'translate(' + (dx * 256) + 'px,' + (y * 256) + 'px)';
    var rec = { img: img, tries: 0, baseUrl: this.tileUrl(tz, wx, y), failed: false };
    var self = this;
    img.addEventListener('load', function () {
      img.classList.add('on');
      self._noteTile(true);
    });
    img.addEventListener('error', function () {
      if (rec.tries < TC.tileRetries) {
        rec.tries++;
        setTimeout(function () {
          img.src = rec.baseUrl + (rec.baseUrl.indexOf('?') >= 0 ? '&' : '?') + 'r=' + rec.tries;
        }, TC.retryDelayMs * rec.tries);
      } else if (!rec.failed) {
        rec.failed = true;
        img.classList.add('err');
        self._noteTile(false);
      }
    });
    img.src = rec.baseUrl;
    this.tileLayer.appendChild(img);
    this.tiles.set(key, rec);
    if (img.complete && img.naturalWidth > 0) img.classList.add('on');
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
    try { this.el.setPointerCapture(e.pointerId); } catch (err) {}
    var p = this._rel(e);
    this.pointers.set(e.pointerId, p);
    this.el.classList.add('dragging');
    if (this.pointers.size === 1) {
      this.pinch = null;
      this.drag = { sx: p.x, sy: p.y, lx: p.x, ly: p.y, moved: false, t: Date.now() };
    } else if (this.pointers.size === 2) {
      var pts = Array.from(this.pointers.values());
      var a = pts[0], b = pts[1];
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      this.pinch = {
        d0: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)),
        z0: this.zoom,
        midLatLng: this.screenToLatLng(mx, my)
      };
      if (this.drag) this.drag.moved = true;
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
      var nz = clamp(this.pinch.z0 + Math.log2(d / this.pinch.d0), this.minZoom, this.maxZoom);
      var w = this.project(this.pinch.midLatLng.lat, this.pinch.midLatLng.lng, nz);
      var c = { x: w.x - (mx - this.vw / 2), y: w.y - (my - this.vh / 2) };
      this.zoom = nz;
      this.center = this.unproject(c.x, c.y, nz);
      this._clampCenter();
      this.render();
      return;
    }
    if (this.pointers.size === 1 && this.drag) {
      var dx = p.x - this.drag.lx, dy = p.y - this.drag.ly;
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
    if (wasSingle && this.drag) {
      var d = this.drag; this.drag = null;
      if (!d.moved && Date.now() - d.t < 700 && this.onTap) {
        this.onTap(p.x, p.y);
      }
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
