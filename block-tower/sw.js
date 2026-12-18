var CACHE = 'block-tower-v31';   // 2026-12-18 v31 — 캐릭터 사이즈 비율 맞춤: 찐빵·솜뭉치 정령·고양이·토끼 Lv.1~10 본체 높이 기준(약 255px)으로 그림 스케일 조정, 표시 배율(sprScale) 정렬, 그림 로더 ?v=6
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
