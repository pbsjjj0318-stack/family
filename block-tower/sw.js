var CACHE = 'block-tower-v48';   // 2026-12-18 v48 — 직업 친구 5명 추가(의사·경찰·소방관·우체부·선생님): 완전 창작 일반 명칭, 고유 테마 진화 Lv.1~10, 전용 특기, 특수 조건 활성화, 그림 로더 ?v=22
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
