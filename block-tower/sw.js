var CACHE = 'block-tower-v110';   // 2026-12-24 v110 — 캐릭터 로딩 속도 개선: 오프닝 중 선로딩 · 지금 단계 최우선 · 비밀 썸네일 제한 큐 · ?v= 버전 붙은 그림은 cache-first(재방문·오프닝 직후 즉시 표시)
// v100 — 미리 받기 없음(지연 로딩). 필요한 그림만 그때 받는다. 단, 기본 캐릭터 Lv.1 한 장만 미리 둔다
var PRECACHE = ['secret/bun_lv1.webp?v=100'];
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
  var url;
  try { url = new URL(e.request.url); } catch(err){ url = null; }
  // v110 — 버전 쿼리(?v=100 등)가 붙은 같은 사이트 그림은 cache-first.
  //  · 한 번 받은 그림은 다음 방문·오프닝 직후에 네트워크 없이 바로 뜬다
  //  · 그림을 바꾸면 ?v= 숫자가 바뀌므로 주소 전체가 달라져 새로 받는다(캐시 키 = 주소 전체)
  var img = !!(url && url.origin === self.location.origin && /\.(webp|png|jpe?g|gif|svg)$/i.test(url.pathname) && /(?:^|[?&])v=\d+(?:&|$)/.test(url.search));
  if (img){
    e.respondWith(caches.match(e.request).then(function(hit){
      if (hit) return hit;
      return fetch(e.request).then(function(res){
        if (res && (res.ok || res.type === 'opaque')){
          var copy = res.clone();
          caches.open(CACHE).then(function(c){ c.put(e.request, copy); }).catch(function(){});
        }
        return res;
      });
    }));
    return;
  }
  // 나머지(index.html·sw.js·스크립트 등)는 network-first — 업데이트가 바로 반영된다
  e.respondWith(fetch(e.request).then(function(res){
    var copy = res.clone();
    caches.open(CACHE).then(function(c){ c.put(e.request, copy); }).catch(function(){});
    return res;
  }).catch(function(){ return caches.match(e.request); }));
});
