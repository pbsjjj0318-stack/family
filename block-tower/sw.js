var CACHE = 'block-tower-v97';   // 2026-12-21 v97 — 캐릭터 오픈 구조 정비(일반 85종 1~5단계 미션·코인 해금 / 비밀 40종 👑 프리미엄 배지·🧪 테스트 무료 체험·PAID_SECRET_LOCK)
// v95 — 2·3단계 신규 보스 7종 미리 받기(오프라인·첫 결투 로딩 대비)
var PRECACHE = [
  './_boss3d/boss_s2_50.png', './_boss3d/boss_s2_100.png', './_boss3d/boss_s2_150.png',
  './_boss3d/boss_s3_50.png', './_boss3d/boss_s3_100.png', './_boss3d/boss_s3_150.png', './_boss3d/boss_s3_200.png'
];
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
