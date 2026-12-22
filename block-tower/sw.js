var CACHE = 'block-tower-v109';   // 2026-12-23 v109 — 친구 순위표 겹침 수정: 2위 '내 기록' 배지가 기록 글자와 겹치고 이름이 사라지던 문제(줄바꿈 flex 배치) · 내 순위 요약 카드 두 줄 정리 · 게임오버 내 기록 안내 두 줄 정리 / (v108) 캐릭터 중앙 배치 수정(비밀 40종·진화 그림 가운데 정렬)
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
