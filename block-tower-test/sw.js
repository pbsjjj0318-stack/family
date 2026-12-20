/* 톡톡타워 5단계 방탈출 테스트판 전용 서비스워커.
   라이브(block-tower/)와 캐시를 섞지 않도록 캐시 이름·범위를 block-tower-test 로만 분리한다.
   네트워크 우선: 열 때마다 새 파일을 받고, 인터넷이 없을 때만 저장해 둔 것을 씁니다. */
var CACHE = 'block-tower-test-v3';
var SCOPE = './';

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.add(new Request('index.html', { cache: 'reload' })).catch(function () {});
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) {
      if (k === CACHE) return null;
      // 이 테스트판의 옛 캐시만 지운다. 라이브(block-tower-v*·dj-family-*) 캐시는 건드리지 않는다.
      if (k.indexOf('block-tower-test') !== 0 && k.indexOf('dj-family-stair-test') !== 0) return null;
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
  // 이 테스트판 폴더 안의 파일만 다룬다(../block-tower/ 자산은 브라우저 기본 캐시에 맡긴다)
  if (url.pathname.indexOf('/block-tower-test/') < 0) return;
  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) { return hit || caches.match('index.html'); });
    })
  );
});
