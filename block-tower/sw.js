var CACHE = 'block-tower-v47';   // 2026-12-18 v47 — 아기 동물·카피바라 캐릭터 6명 추가(아기 코끼리·아기 사자·아기 판다·아기 기린·아기 하마·카피바라): 완전 창작 일반 명칭, 고유 테마 진화 Lv.1~10, 전용 특기, 특수 조건 활성화, 그림 로더 ?v=21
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
