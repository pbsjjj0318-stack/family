var CACHE = 'block-tower-v108';   // 2026-12-23 v108 — 캐릭터 중앙 배치 수정: 비밀 40종(sec40) 그림 중심 어긋남(-7~-36px) 수정·진화 그림 내용 기준 가로 중앙 정렬(찐빵·고양이·토끼·우주인 등)·고르기 창 비밀 40종 칸 정사각(좌우 잘림 수정) / (v107) 버튼 44px·진동 짧게 한 번·전쟁터 HUD 글자·숫자 확대 / (v106) 4·5단계 순서 교체·전쟁터 ⏸ 일시정지·활·칼 스윙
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
