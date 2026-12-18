var CACHE = 'block-tower-v34';   // 2026-12-18 v32 — 진화 모습 단계 구분 강화: 찐빵·솜뭉치 정령·고양이·토끼 Lv.1~10 시트 새로 그림(맨몸→장식→복장 교체→왕관·망토→날개→별빛 최종), 전부 서 있는 모습·받침대 없음, 그림 로더 ?v=7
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
