/* 우리 가족 — 오프라인에서도 열리도록 최소 파일만 캐시합니다. (네트워크 우선) */
var CACHE = 'dj-family-v54';
var ASSETS = ['./', 'index.html', 'app.css?v=45', 'app.js?v=43', 'hanja.js?v=2', 'words.js?v=1', 'store.js?v=5', 'seed.js?v=2',
  'photos.js?v=2', 'drive.js?v=1', 'drive-config.js?v=1',
  'script-photos.js?v=2', 'album-config.js?v=1',
  'firebase-config.js', 'manifest.json',
  'icons/yeju-face.jpg?v=2',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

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
    return Promise.all(keys.map(function (k) { if (k !== CACHE) return caches.delete(k); }));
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
        if (hit) return hit;
        if (req.mode === 'navigate') {
          return caches.match('index.html').then(function (idx) {
            if (idx) return idx;
            return new Response('오프라인입니다. 인터넷에 연결한 뒤 다시 열어 주세요.',
              { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
          });
        }
        return new Response('', { status: 504 });
      });
    })
  );
});

/* 새 가족 채팅 알림을 눌렀을 때 — 앱 창이 있으면 그 창을 열어 채팅 탭으로,
   없으면 앱을 새로 엽니다. (app.js 의 폰 알림에서 띄운 알림이 여기로 옵니다.) */
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || 'index.html#chat';
  var scope = self.registration.scope;
  var target = new URL(url, scope).href;

  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (c.url.indexOf(scope) !== 0) continue;
        /* 앱 창을 앞으로 올리고, 채팅 탭(#chat)으로 옮깁니다. */
        var focus = ('focus' in c) ? c.focus() : null;
        if (c.navigate) {
          return (focus && focus.then ? focus : Promise.resolve(c)).then(function () {
            return c.navigate(target);
          }).catch(function () { return c; });
        }
        return focus || c;
      }
      if (self.clients.openWindow) return self.clients.openWindow(target);
    })
  );
});
