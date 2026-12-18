var CACHE = 'block-tower-v45';   // 2026-12-18 v45 — 캐릭터 선택 화면 버그 수정: 개편 캐릭터 산타모자·옛 파츠·결투 사지 제거(READY_CHARS 판정으로 통일), 그림 로딩 전 예전 동물 그림 대신 자리 표시·같은 친구 다른 단계 그림 사용·Lv.1 먼저 로딩, 썸네일 크게, 상단 잠금 숫자(준비 중/특수 조건/비밀) 분리 계산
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
