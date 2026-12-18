var CACHE = 'block-tower-v25';   // 2026-12-18 v25 — 캐릭터 선택 잠금: READY_CHARS(지금은 찐빵 bun만)에 없는 캐릭터는 '🔒 준비 중'으로 잠금 · 잠긴 카드 탭 시 짧은 안내 토스트만(선택 불가) · 저장값이 잠긴 캐릭터면 찐빵으로 자동 대체 · 예주 이름 예외(모든 캐릭터 선택·📊 자세히 전 단계) · 잠금 사유 ready/locked 구분(출시 때 비밀 친구 유료 해금 대비)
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
