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
------------------------------------------------------------ */
GEO.TILE_CONFIG = {
  url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  attribution: 'Esri, DigitalGlobe, GeoEye, i-cubed, USDA FSA, USGS, AEX, Getmapping, Aerogrid, IGN, IGP, swisstopo, and the GIS User Community',
  attributionShort: 'Powered by Esri',
  tileSize: 256,
  minNativeZoom: 0,
  maxNativeZoom: 18,
  tileRetries: 2,           // 타일 로딩 실패 시 재시도 횟수
  retryDelayMs: 700,        // 재시도 전 대기(ms) × 시도 횟수
  offlineErrorThreshold: 4  // 연속 실패 타일이 이 수 이상이면 연결 안내 배너
};

/* ------------------------------------------------------------
   2) 탐험 · 단서 규칙  (★ 찾기 난이도 조절은 여기 값만 바꾼다)
   ------------------------------------------------------------ */
GEO.RULES = {
  MAX_ZOOM: 18,               // 최대 확대 (타일 원본 줌과 같음)
  MIN_ZOOM_EXTRA: 0.02,       // 나라 전체 보기(fit) 아래로 살짝 여유
  FIT_PADDING: 0.92,          // 나라 전체 보기 시 화면 여백 비율

  /* 탐지기 신호 단계 — 화면 중심에서 가장 가까운 '미발견' 몬스터까지의 실제 거리(m) */
  SIGNAL_RADIUS_M: 60000,     // 1단계 '희미한 기운'
  NEAR_RADIUS_M: 18000,       // 2단계 '가까워지고 있어요'
  HOT_RADIUS_M: 4000,         // 3단계 '아주 가까워요'

  /* 단서 등장 조건 — 아래 두 조건을 모두 만족해야 그림자·발자국·소리가 나타난다 */
  CLUE_RADIUS_M: 900,         // 단서 반경: 지도 중심 → 몬스터 실제 거리(m)
  CLUE_MIN_ZOOM: 15,          // 단서 최소 줌 (이보다 멀리서는 보이지 않음)
  CLUE_STRONG_RADIUS_M: 300,  // 연출이 가장 진해지는 거리(m) — 판정에는 영향 없음
  TAP_RADIUS_PX: 54,          // 단서 위치를 탭으로 인정하는 반경(px)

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
GEO.VERSION = '1.0.0';
