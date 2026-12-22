var CACHE = 'block-tower-v107';   // 2026-12-22 v107 — 게임 스킬 기준 점검: 버튼 44px(오프닝 건너뛰기·상단 아이콘·전쟁터 ⏸·캐릭터 변경 등)·진동 짧게 한 번·전쟁터 HUD 글자·숫자 확대 / (v106) 4·5단계 순서 교체(4단계 공성전·5단계 수성전 · 제목·단계 번호 그대로) · 전쟁터 ⏸ 일시정지(진행·웨이브·음악 정지) · 챙챙 금속 타격음 재제작 · 원거리 무기 활(자동 조준·화살 3발·근접 절반 피해) · 보스 결투·전쟁터 근접 칼 스윙 세련되게
// v100 — 미리 받기 없음(지연 로딩). 필요한 그림만 그때 받는다
var PRECACHE = [];
self.addEventListener('install', function(e){
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function(c){
    return Promise.all(PRECACHE.map(function(u){ return c.add(u).catch(function(){}); }));
  }).catch(function(){}));
});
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
