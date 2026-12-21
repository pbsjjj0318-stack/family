var CACHE = 'block-tower-v103';   // 2026-12-21 v103 — 드래곤 라이더 해금 조건 3단계 클리어(중간키 획득) · 공룡·유니콘 해금 조건 3단계 이상 + 코인 1,000개 + 보석 100개 보유
// v100 — 미리 받기 없음(지연 로딩). 필요한 그림만 그때 받는다
var PRECACHE = [];
self.addEventListener('install', function(e){
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function(c){
    return Promise.all(PRECACHE.map(function(u){ return c.add(u).catch(function(){}); }));
  }).catch(function(){}));
});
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
