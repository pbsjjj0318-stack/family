var CACHE = 'block-tower-v44';   // 2026-12-18 v44 — 세대별 캐릭터 25명 추가(10대 게임 스트리머·힙합 댄서·스니커즈 컬렉터·웹툰 작가·e스포츠 선수, 20대 카페 사장·여행 유튜버·헬스 트레이너·개발자·밴드 보컬, 30대 커피 장인·캠핑족·영화감독·요리 셰프·자전거 라이더, 40대 낚시꾼·골프 선수·등산가·목수 장인·버스 기사, 50대 이상 텃밭 농부·서예가·바둑 기사·트로트 가수·한복 장인), 완전 창작 일반 명칭, 고유 테마 진화 Lv.1~10·전용 특기·특수 조건 활성화, 그림 로더 ?v=19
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
