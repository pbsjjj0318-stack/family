# 테라 미토스 (TERRA MYTHOS) — 위성 지도 속 전설 탐험

실제 위성 항공사진(Esri World Imagery) 위를 누비며, 나라마다 숨겨진 전설의 존재를
가까이 다가가 찾아 도감에 담는 웹 게임입니다. (모바일 세로 화면 기준)

- 주소: https://pbsjjj0318-stack.github.io/family/geo-monsters/
- 로그인 없음 · 진행은 브라우저 `localStorage`(`terraMythos.save.v1`)에 저장
- 외부 라이브러리 없음 (바닐라 JS + 자체 타일 지도 엔진)

## 파일 구조

```
geo-monsters/
  index.html          화면 뼈대(홈 / 탐험 / 도감 / 모달 / 시트)
  style.css           스타일 (다크·어스 톤)
  js/config.js        ★ 조정 상수 — 타일 소스, 탐지·단서 반경, 줌, 저장 키
  js/data.js          나라 8개(경계·강조색) + 몬스터 49종(좌표·지명·전설·단서)
  js/art.js           도감 SVG 문장(몬스터 종류별 실루엣 35종)
  js/map.js           위성 타일 지도 엔진 (Web Mercator, 드래그·핀치·휠·버튼 줌)
  js/app.js           화면 전환·탐지기·단서·발견·도감·사운드
```

## 자주 조정할 상수 (`js/config.js`)

| 상수 | 기본값 | 뜻 |
|---|---|---|
| `TILE_CONFIG.url` | Esri World Imagery | 위성 타일 주소 (`{z}/{y}/{x}`) — 여기 한 곳만 바꾸면 전체 교체 |
| `RULES.CLUE_RADIUS_M` | 900 | 단서(그림자·발자국·소리)가 나타나는 반경 (지도 중심↔몬스터 실제 거리 m) |
| `RULES.CLUE_MIN_ZOOM` | 15 | 단서가 보이려면 필요한 최소 줌 |
| `RULES.CLUE_STRONG_RADIUS_M` | 300 | 단서 연출이 가장 진해지는 거리 (판정에는 영향 없음) |
| `RULES.TAP_RADIUS_PX` | 54 | 단서를 탭으로 인정하는 반경 (px) |
| `RULES.SIGNAL_RADIUS_M` | 60000 | 탐지기 1단계 '희미한 기운' 반경 |
| `RULES.NEAR_RADIUS_M` | 18000 | 탐지기 2단계 '가까워지고 있어요' 반경 |
| `RULES.HOT_RADIUS_M` | 4000 | 탐지기 3단계 '아주 가까워요' 반경 |
| `RULES.MAX_ZOOM` | 18 | 최대 줌 |
| `RULES.FIT_PADDING` | 0.92 | 나라 전체 보기 여백 |

## 위성 타일 라이선스 메모

- Esri World Imagery 타일은 **비수익·개인 테스트 용도**로만 무료 사용합니다.
  출시·수익화(광고·구독 등)를 하려면 라이선스 있는 타일 소스로 교체하거나 Esri와 별도 협의가 필요합니다.
- 출처 표기(화면 구석에 작게 표시):
  `Esri, DigitalGlobe, GeoEye, i-cubed, USDA FSA, USGS, AEX, Getmapping, Aerogrid, IGN, IGP, swisstopo, and the GIS User Community · Powered by Esri`
- 오프라인일 때는 안내 배너가 뜨고, 타일 실패 시 2회 재시도 후 배너의 `재시도`로 다시 불러옵니다.

## 데이터

- 나라 8개: 대한민국(7) · 일본(6) · 중국(6) · 이집트(6) · 그리스(6) · 프랑스(6) · 브라질(6) · 호주(6) = **49종**
- 좌표는 OpenStreetMap Nominatim 지오코딩으로 확인한 실제 지명 위치입니다.
  자세한 확인 내역은 `notes/geo-monsters-notes.md`(작업 노트) 참고.
