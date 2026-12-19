var CACHE = 'block-tower-v57';   // 2026-12-19 v57 — 캐릭터 해금 조건 다양화(charEvo·charFloor·charDuel·unlockedCount · noReviveFloor·perfectDuel·closeDuelLose·goldFeverRun·fastFloor · loginDays·totalRuns·nightPlay·lobbyTap·quickFall) + 코인으로 바로 열기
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
