var CACHE = 'block-tower-v65';   // 2026-12-19 v65 — 메인 화면 단순화(제목·캐릭터·시작 + 아래 아이콘 바) · HUD 다이어트 · 상단 칩/예고 배너/방해 카드 글자 잘림 수정 · 3D 색종이 폭죽 · 3D 코인·보석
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
