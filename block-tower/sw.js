var CACHE = 'block-tower-v33';   // 2026-12-18 v33 — 누적 진화 그림: 찐빵·솜뭉치 정령·고양이·토끼 Lv.1~10 장식이 하나씩 쌓이는 진화 시트로 교체(서 있는 모습·받침대 없음), 그림 로더 ?v=8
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
