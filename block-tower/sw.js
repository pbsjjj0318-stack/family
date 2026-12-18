var CACHE = 'block-tower-v41';   // 2026-12-18 v40 — 나머지 기본 캐릭터 7명(우주인·마카롱·도넛·곰·몽실이·여우·숲도깨비) 개편 + 특수 조건 활성화 시스템(찐빵 기본, 나머지 조건 달성 시 활성화), 그림 로더 ?v=15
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
