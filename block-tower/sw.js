var CACHE = 'block-tower-v24';   // 2026-12-18 v24 — 모바일·앱 스토어 UX 폴리싱: 게임오버 0.6초 재시작 잠금 · 자동 일시정지 + 3·2·1 카운트다운 재개 · 100dvh/DPR≤2/세이프 에어리어+배너 자리(--ad-banner-h) · 가로 회전 안내 · Lv.X 진화 배지→진화 도감 · 저장 스키마 버전(blockTower.saveVersion=2)과 기본값 병합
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
