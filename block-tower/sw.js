var CACHE = 'block-tower-v37';   // 2026-12-18 v37 — 울보요정 개편: Lv.1~10 새 진화 그림(서 있는 모습·받침대 없음)·눈물/보호막 충전 축 단계별 특기·능력치 막대 연동·crybaby 전용 코인 문턱·READY_CHARS에 crybaby 추가, 그림 로더 ?v=12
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
