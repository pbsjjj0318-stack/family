var CACHE = 'block-tower-v56';   // 2026-12-19 v56 — 막대사탕을 💎 반짝이는 보석으로(그림·표기), 메인 '바꾸기 ›'→'캐릭터 변경 ›', 메인 외 전체(팝업·HUD·모달) 글씨 크기 한 단계 확대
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
