var CACHE = 'block-tower-v42';   // 2026-12-18 v42 — 남자아이 취향 5명(공룡·상어·닌자·해적·소방차 로봇)+여자아이 취향 5명(발레리나·인어공주·꽃요정·컵케이크 요정·백조) 추가, 고유 테마 진화 Lv.1~10·전용 특기·특수 조건 활성화, 그림 로더 ?v=17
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
