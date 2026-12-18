var CACHE = 'block-tower-v54';   // 2026-12-19 v54 — 메인 화면 글씨 한 단계 확대(제목 27 · 이름 23 · 시연 캡션 13 · 최고기록 17/20 · 시작 27 · 보조줄 14 · 별명/접힘 14) + 보조 줄 3+2 배치, 360×640 스크롤 0 유지
self.addEventListener('install', function(e){ self.skipWaiting(); });
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.map(function(k){ if (k !== CACHE) return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener('fetch', function(e){
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(function(res){
    var copy = res.clone();
    caches.open(CACHE).then(function(c){ c.put(e.request, copy); }).catch(function(){});
    return res;
  }).catch(function(){ return caches.match(e.request); }));
});
