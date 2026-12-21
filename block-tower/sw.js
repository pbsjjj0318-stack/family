var CACHE = 'block-tower-v96';   // 2026-12-21 v96 — Lv.5~10 코인·보석 직접 진화·칭호(신화·전설·성좌·차원·태초형)·외형·결투 무대 아래로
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
