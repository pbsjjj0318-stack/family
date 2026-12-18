var CACHE = 'block-tower-v26';   // 2026-12-18 v26 — 솜뭉치 정령(mochi) 개편: 이름·Lv.1~10 새 진화 그림 10장(고정 몸통 비율)·산타모자 제외·단계별 능력치/막대 연동·mochi 전용 누적 코인 해금 문턱·READY_CHARS=['bun','mochi'] 잠금 해제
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
