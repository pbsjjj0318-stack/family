/* 블록타워 테스트판(레벨 끝 결투 모드) — 라이브(dj-family-v81)와 캐시가 섞이지 않도록 따로 둡니다.
   네트워크 우선: 열 때마다 새 파일을 받고, 인터넷이 없을 때만 저장해 둔 것을 씁니다. */
var CACHE = 'dj-family-stair-test-7';            // 2026-12-14: 레벨 끝 결투 모드
var ASSETS = ['./', 'index.html', 'sw.js'];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(ASSETS.map(function (u) {
      return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
    }));
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) {
      if (k === CACHE) return null;
      if (k.indexOf('dj-family-stair-test') !== 0) return null;   // 라이브 캐시는 건드리지 않는다
      return caches.delete(k);
    }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;

  e.respondWith(
    fetch(req, { cache: 'no-store' }).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
      }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (hit) {
        return hit || new Response('', { status: 504 });
      });
    })
  );
});
