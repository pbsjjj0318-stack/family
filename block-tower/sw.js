var CACHE = 'block-tower-v102';   // 2026-12-21 v102 — 게임 중(1~5단계) 🪙 코인 · 💎 보석 보유량 표시(전쟁터 HUD 배지 · 보스 결투 중 코인 · 옛 CSS/중복 보석 정리)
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
