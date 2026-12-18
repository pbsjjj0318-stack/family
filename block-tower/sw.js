var CACHE = 'block-tower-v30';   // 2026-12-18 v30 — 토끼(rabbit) 개편: Lv.1~10 서 있는 진화 그림·점프/체공/아이템 수집 축 특기·능력치 막대 연동·rabbit 전용 코인 문턱·READY_CHARS에 rabbit 추가 + 찐빵·솜뭉치 정령·고양이도 받침대/쿠션/구름 없이 전부 서 있는 그림으로 교체, 그림 로더 ?v=5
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
