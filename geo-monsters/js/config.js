/* ============================================================
   TERRA MYTHOS · 설정 파일
   - 지도 타일 소스 / 탐험·단서 규칙 / 저장 키를 모두 여기서 조정한다.
   ============================================================ */
window.GEO = window.GEO || {};

/* ------------------------------------------------------------
   1) 위성 타일 소스  (★ 소스를 바꿀 때는 이 블록만 고치면 된다)
   ------------------------------------------------------------
   ※ 라이선스 메모
   - Esri World Imagery 타일은 비수익·개인 테스트 용도로만 무료 사용.
     출시·수익화(광고·구독 등) 시 라이선스 있는 타일 소스로 교체하거나
     Esri와 별도 협의가 필요하다.
   - 화면 구석에 아래 attribution 을 작게 표시한다.
   ※ 실사 상한 메모 (2026-12-22 직접 타일 확인)
   - 도시 지역(서울·부산·양산·교토·파리·시드니 등)은 z19까지 실사가 있다.
   - 산·외곽은 z18, 호주 내륙·아마존·판타나우 같은 오지는 z17이 한계.
   - z20은 어디서나 'Map data not yet available' 회색 타일(2521바이트 고정).
   - 바다도 z14 이상은 같은 회색 타일이다.
   → 최대 원본 줌은 19로 두고, 지역별 실사 상한은 data.js 의 GEO.IMAGERY 와
     도시(CITIES[].imageryZoom)로 정한다. 빈 타일은 픽셀 분석으로도 걸러
     하위 줌 타일로 대체한다.
------------------------------------------------------------ */
GEO.TILE_CONFIG = {
  url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  attribution: 'Esri, DigitalGlobe, GeoEye, i-cubed, USDA FSA, USGS, AEX, Getmapping, Aerogrid, IGN, IGP, swisstopo, and the GIS User Community',
  attributionShort: 'Powered by Esri',
  tileSize: 256,
  minNativeZoom: 0,
  maxNativeZoom: 19,
  /* v1.6.2: 경계 밖 네모 경계 수정
     - fullAllowMaxZoom 이하(나라 전체·광역 저줌)에서는 화면에 보이는 타일을 전부 허용한다.
     - 그보다 고줌(도시 탐험 등)에서는 영역 경계 밖으로 이만큼(타일 수) 여유를 두고 허용한다.
       화면 세로(844px)가 최대 4.7타일이므로 반폭 3타일이면 경계가 화면에 보이지 않는다. */
  fullAllowMaxZoom: 10,       // 이 타일 줌 이하에서는 경계와 관계없이 화면의 타일을 모두 요청
  boundsMarginTiles: 3,       // 영역 경계 밖으로 허용할 고줌 타일 여백(타일 수)
  tileRetries: 2,             // 타일 로딩 실패 시 재시도 횟수
  retryDelayMs: 700,          // 재시도 전 대기(ms) × 시도 횟수
  offlineErrorThreshold: 4,   // 연속 실패 타일이 이 수 이상이면 연결 안내 배너

  /* 'Map data not yet available' 회색 빈 타일 판별 기준
     (실사 타일을 16×16으로 줄여 평균 밝기·채널 편차·표준편차를 본다.
      회색 빈 타일: 밝기 204.7, 채널 편차 0, 표준편차 ~2.8) */
  blankProbe: {
    enabled: true,
    sample: 16,
    minMean: 188,
    maxMean: 226,
    maxSpread: 8,
    maxStd: 8
  }
};

/* ------------------------------------------------------------
   2) 탐험 · 단서 규칙  (★ 찾기 난이도 조절은 여기 값만 바꾼다)
   ------------------------------------------------------------ */
GEO.RULES = {
  MAX_ZOOM: 19,               // 최대 확대 (도시 실사 타일 원본 줌)
  OVERZOOM: 1,                // 지역 실사 상한을 넘어 더 늘려 볼 수 있는 최대 줌 차 (타일은 상한 줌 재사용)
  MIN_ZOOM_EXTRA: 0.02,       // 나라 전체 보기(fit) 아래로 살짝 여유
  FIT_PADDING: 0.92,          // 나라 전체 보기 시 화면 여백 비율

  /* 나라 전체 보기 — 탐지기 신호 단계 (화면 중심에서 가장 가까운 '미발견' 몬스터까지의 실제 거리 m) */
  SIGNAL_RADIUS_M: 60000,     // 1단계 '희미한 기운'
  NEAR_RADIUS_M: 18000,       // 2단계 '가까워지고 있어요'
  HOT_RADIUS_M: 4000,         // 3단계 '아주 가까워요'

  /* 나라 전체 보기 — 단서 등장 조건
     v1.4: 900m·줌15 → 1200m·줌14.5 로 조금 완화 (도시 완화와 같은 결) */
  CLUE_RADIUS_M: 1200,        // 단서 반경: 지도 중심 → 몬스터 실제 거리(m)
  CLUE_MIN_ZOOM: 14.5,        // 단서 최소 줌 (이보다 멀리서는 보이지 않음)
  CLUE_STRONG_RADIUS_M: 400,  // 연출이 가장 진해지는 거리(m) — 판정에는 영향 없음

  /* 도시 탐험 — 도시 규모에 맞춘 탐지기·단서 단계 (별도 상수)
     v1.4: 단서 90m·줌17 → 150m·줌16.5 (입문 도시는 한 번 더 완화) */
  CITY: {
    START_ZOOM: 13.5,         // 도시 진입 첫 화면 줌(도시 전경, 13~14)
    SIGNAL_RADIUS_M: 3000,    // 1단계 '희미한 기운'
    NEAR_RADIUS_M: 1000,      // 2단계 '가까워지고 있어요'
    HOT_RADIUS_M: 250,        // 3단계 '아주 가까워요'
    CLUE_RADIUS_M: 150,       // 단서 반경(m) — 90 → 150
    CLUE_MIN_ZOOM: 16.5,      // 도시 단서 최소 줌 — 17 → 16.5
    CLUE_STRONG_RADIUS_M: 50, // 연출 최대 거리(m) — 30 → 50

    /* 입문 도시: 처음 해 보기 쉬운 곳(양산·각 나라 첫 도시)은 한 단계 더 쉽게 */
    EASY_CITY_IDS: ['kr-yangsan', 'kr-seoul', 'jp-tokyo', 'cn-beijing', 'eg-cairo', 'gr-athens', 'fr-paris', 'br-rio', 'au-sydney'],
    EASY: {
      HOT_RADIUS_M: 300,        // 250 → 300
      CLUE_RADIUS_M: 220,       // 150 → 220
      CLUE_MIN_ZOOM: 16,        // 16.5 → 16
      CLUE_STRONG_RADIUS_M: 70  // 50 → 70
    }
  },

  /* 방향·거리 안내 (v1.4) — 단서 반경의 이 비율 안이면 거리 표시가 '코앞'이 된다 */
  KOREAPP_RATIO: 0.2,

  TAP_RADIUS_PX: 54,          // 단서 위치를 탭으로 인정하는 반경(px) — 나라·도시 공통

  /* 조작 */
  DRAG_THRESHOLD_PX: 8,       // 이보다 적게 움직이면 '탭'으로 본다
  WHEEL_ZOOM_SPEED: 0.0022,
  DBL_CLICK_ZOOM: 1.5,
  ZOOM_BUTTON_STEP: 1,
  CLUE_SOUND_INTERVAL_MS: 2600
};

/* ------------------------------------------------------------
   3) 저장
   ------------------------------------------------------------ */
GEO.STORAGE_KEY = 'terraMythos.save.v1';   // { found: {monsterId: timestamp}, sound: bool }
GEO.VERSION = '1.6.2';

/* ------------------------------------------------------------
   4) 거리 탐험 (로드뷰) — 실제 거리 사진 소스
   ------------------------------------------------------------
   [기본값: 키 없이 동작] 도시마다 대표 거리 2곳의 360° 등장방형 파노라마를
   직접 넣어 두었다(js/street-data.js · street/*.webp, 생성형 실사풍 참고 장면).
   외부 키·가입·과금 없이 바로 동작한다.

   [실제 로드뷰: 카카오 로드뷰 — 키 1개만 넣으면 자동 전환]
   한국 커버리지가 가장 좋은 무료 무료 소스는 카카오맵 JS SDK의 로드뷰다.
   (반면 KartaView는 국내 사진 0건, Mapillary는 토큰 필요, 네이버는 공개 API 없음,
    Google 스트리트뷰는 API 키·과금 필요 + 국내는 서울·부산 일부만 커버)
   쓰는 법 (1단계):
     1) https://developers.kakao.com → 내 애플리케이션 → 앱 생성
     2) [앱 설정] → [플랫폼] → Web → 사이트 도메인에
        https://pbsjjj0318-stack.github.io  (로컬 시험용 http://127.0.0.1 포함 가능) 등록
     3) [카카오맵] 사용 설정 ON  (지도 Web SDK 무료 쿼터: 하루 300,000건, 개발자 계정 첫 앱)
     4) 발급된 JavaScript 키를 아래 kakaoJavaScriptKey 에 붙여넣기
   키가 비어 있거나 불러오지 못하면 자동으로 내장 파노라마로 되돌아간다.
------------------------------------------------------------ */
GEO.STREETVIEW = {
  kakaoJavaScriptKey: '4196ed0fdca21968effd44c31f98d543',      // ← 카카오 JavaScript 키 (v1.6.2 연결) · 비워 두면 내장 파노라마 사용
  kakaoSearchRadiusM: 300,     // 이 좌표 반경에서 가장 가까운 카카오 로드뷰 탐색 반경(m)
  kakaoFovDeg: 90              // 카카오 로드뷰 화면에 보이는 수평 화각(단서 위치 계산용)
};
