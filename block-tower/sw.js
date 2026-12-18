var CACHE = 'block-tower-v43';   // 2026-12-18 v43 — 남자 중학생 취향 5명(검은 기사·사이버 펑크 소년·축구 선수·스케이트보더·드래곤 라이더)+여자 중학생 취향 5명(아이돌 가수·마법소녀·카페 바리스타 소녀·사진작가 소녀·벚꽃 무녀) 추가, 고유 테마 진화 Lv.1~10·전용 특기·특수 조건 활성화, 그림 로더 ?v=18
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
