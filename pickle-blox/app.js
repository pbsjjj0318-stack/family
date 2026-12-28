/* =====================================================================
   짭블록스 — 로블록스 스타일 통합 게임 허브 (순수 Canvas 2D · 외부 요청 0)
   WebGL · Three.js 없음. 허브 화면·아바타·게임 카드 아트 모두 2D 캔버스.
   ===================================================================== */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var PBAvatar = window.PBAvatar;
  var CATS = PBAvatar.CATS;
  var CAT_MAP = {};
  for (var ci = 0; ci < CATS.length; ci++) CAT_MAP[CATS[ci].key] = CATS[ci];
  var PRESETS = PBAvatar.PRESETS || [];
  var TAU = Math.PI * 2;

  var GAMES = {
    forest: {
      id: 'forest', title: '숲속 99밤', emoji: '🌲', genre: '생존', genreLabel: '2.5D 생존 게임',
      rating: '👍 98%', difficulty: '보통', art: 'forest',
      descShort: '불빛을 지키고 숲의 그림자를 버텨라',
      desc: '불을 지피고 나무를 모아 숲의 그림자가 삼켜 버리지 못하게 99밤을 버텨야 해요. 밤이 깊어질수록 어둠이 다가옵니다.'
    },
    schooltower: { id:'schooltower', title:'난이도별 학교 타워', emoji:'🏫', genre:'타워·오비', genreLabel:'4구역 난이도별 학교 오비', rating:'👍 97%', difficulty:'보통', art:'schooltower', descShort:'쉬움→보통→어려움→지옥, 4구역 학교 타워 정상까지', desc:'낮 햇살 아래 학교 타워를 오르는 4구역 오비. 쉬움(복도·책상) → 보통(칠판·체육관) → 어려움(과학실·계단) → 지옥(옥상·바람)으로 갈수록 발판이 좁아지고 움직이고 부서집니다. 구역마다 체크포인트가 있어요.' },
    rival: { id:'rival', title:'아레나 라이벌 1:1', emoji:'⚔️', genre:'미니', genreLabel:'1:1 아레나 배틀', rating:'👍 97%', difficulty:'보통', art:'rival', descShort:'하늘 아레나에서 라이벌과 3판 2선승 1:1 대전', desc:'하늘 위 원형 아레나에서 라이벌과 펼치는 빠른 1:1 대전. 조이스틱으로 움직이고 발사 버튼(쿨다운 표시)으로 빔을 쏘며, 점프로 상대 탄을 피하세요. 3판 2선승, 친구와 방을 같이하면 친구와 진짜 1:1 대결!' },
    noobtower: { id:'noobtower', title:'초보를 위한 타워', emoji:'🌈', genre:'타워·오비', genreLabel:'초보 환영 파스텔 무지개 타워', rating:'👍 98%', difficulty:'쉬움', art:'noobtower', descShort:'넓은 발판·자동 체크포인트로 편안한 무지개 타워 등반', desc:'처음 오비를 해 봐도 괜찮아요! 넓고 착한 발판, 넉넉한 점프, 2층마다 자동 체크포인트, 통통 튀는 마시멜로 발판이 있는 파스텔 무지개 타워. 응원 메시지와 함께 편안히 정상까지 올라가 보세요.' },
    ingingtower: { id:'ingingtower', title:'잉잉(inging) 타워', emoji:'💫', genre:'타워·오비', genreLabel:'박자 맞춰 콤보 쌓는 리듬 타워', rating:'👍 97%', difficulty:'보통', art:'ingingtower', descShort:'박자에 맞춰 착지해 콤보를 쌓고 꼭대기 왕관까지', desc:'파스텔 핑크·라벤더·민트 무대 위에서 박자에 맞춰 통통 튀고 도는 발판을 건너는 리듬 타워. 박자에 맞춰 착지하면 콤보와 점수가 쌓이고, 스프링 발판은 맞춰 밟으면 더 높이 날아올라요!' },
    obby: {
      id: 'obby', title: '스카이 오비', emoji: '☁️', genre: '타워·오비', genreLabel: '무한 타워 오비 3D',
      rating: '👍 97%', difficulty: '어려움', art: 'obby',
      descShort: '끝없이 솟는 하늘 타워를 자유 시점으로 올라라',
      desc: '짧고 또렷한 점프와 가변 점프 높이, 드래그로 360° 자유 시점 회전! 10가지 장치와 9가지 테마가 10층마다 체크포인트와 함께 끝없이 이어집니다.'
    },
    prison: {
      id: 'prison', title: '보안관 감옥 탈출', emoji: '🚨', genre: '탈출', genreLabel: '2.5D 탈출 액션',
      rating: '👍 96%', difficulty: '보통', art: 'prison',
      descShort: '감방을 뚫고 5구역을 지나 헬기장까지 질주하라',
      desc: '수갑을 푼 그 순간 사이렌이 울립니다. 감방 복도·보안 환풍구·경비실 주방·용암 보일러실·옥상 헬기장 5구역 25스테이지를 뚫고 탈출하세요.'
    },
    rage: {
      id: 'rage', title: '함정 지옥 타워', emoji: '😈', genre: '함정', genreLabel: '2.5D 함정 오비 타워',
      rating: '👍 95%', difficulty: '어려움', art: 'rage',
      descShort: '속지 마라… 24층 황금 트로피는 진짜다!',
      desc: '가짜 결승선과 무너지는 발판, 레이저와 발사 함정이 기다리는 24층 타워. 쉬움·도전·지옥 3가지 모드로 진짜 황금 트로피에 도전하세요.'
    },
    wallhop: {
      id: 'wallhop', title: '벽점프 타워', emoji: '🧗', genre: '타워·오비', genreLabel: '2.5D 벽점프 등반',
      rating: '👍 96%', difficulty: '보통', art: 'wallhop',
      descShort: '벽을 차고 하늘 끝 100m 천공 정상으로!',
      desc: '좌우 벽을 번갈아 차고 오르는 벽점프 등반. 슬라이딩 유리 벽, 가시·레이저 벽면, 부서지는 벽돌을 지나 100m 정상 너머 무한 콤보 등반에 도전하세요.'
    },
    teamwork: {
      id: 'teamwork', title: '둘이서 협동 오비', emoji: '🤝', genre: '협동', genreLabel: '2인 협동 퍼즐 오비',
      rating: '👍 98%', difficulty: '보통', art: 'teamwork',
      descShort: '둘이 손잡고 장치를 풀며 16개 스테이지!',
      desc: '무게 버튼·크레인·시소·양쪽 스위치 문… 둘이 힘을 합쳐야 열리는 16개 협동 스테이지를 공략하세요. 친구와 실시간 2인 협동도 됩니다!'
    },
    keyboard: {
      id: 'keyboard', title: '키캡 탈출 런', emoji: '⌨️', genre: '탈출', genreLabel: '2.5D 키캡 스피드런',
      rating: '👍 97%', difficulty: '보통', art: 'keyboard',
      descShort: 'RGB 키캡을 밟고 달려 엔터를 눌러라!',
      desc: '거대한 RGB 키보드 위를 질주하며 키캡 사이를 건너뛰세요. 4개 구역 24스테이지, 함정 키와 삭제 구역을 지나 엔터키 피날레까지 스피드런!'
    },
    fashion: {
      id: 'fashion', title: '코디 런웨이 타워', emoji: '👗', genre: '코디', genreLabel: '2.5D 코디 런웨이',
      rating: '👍 98%', difficulty: '보통', art: 'fashion',
      descShort: '20층 부티크를 오르며 코디하고 런웨이로!',
      desc: '오늘의 테마에 맞는 옷을 골라 입고 20층 부티크 타워를 올라 그랜드 런웨이 피날레까지! 꾸민 코디는 허브 아바타로도 저장할 수 있어요.'
    },
    treasure: { id:'treasure', title:'보물섬 대모험', emoji:'🏝️', genre:'미니', genreLabel:'보물 수집 액션', rating:'👍 97%', difficulty:'보통', art:'treasure',
      descShort:'보석을 모으고 게를 피해라', desc:'보물섬에서 보석과 별을 모으는 대모험. 화난 게들이 쫓아오니 대시로 빠져나가세요.' },
    haunted: { id:'haunted', title:'유령 저택 탈출', emoji:'👻', genre:'미니', genreLabel:'어둠 속 열쇠 수집', rating:'👍 96%', difficulty:'어려움', art:'haunted',
      descShort:'열쇠를 모아 저택을 탈출하라', desc:'어두운 저택에서 열쇠를 모으는 탈출 게임. 손전등 불빛 밖은 보이지 않아요.' },
    snowball: { id:'snowball', title:'눈싸움 아레나', emoji:'⛄', genre:'미니', genreLabel:'눈덩이 배틀 아레나', rating:'👍 98%', difficulty:'보통', art:'snowball',
      descShort:'선물을 모으고 눈사람을 맞춰라', desc:'눈밭 아레나에서 선물을 모으고, 쫓아오는 눈사람에게 눈덩이를 던져 얼리세요.' },
    racing: { id:'racing', title:'블록 카트 레이싱', emoji:'🏎️', genre:'미니', genreLabel:'3차선 카트 레이싱', rating:'👍 97%', difficulty:'보통', art:'racing',
      descShort:'장애물을 피해 질주하라', desc:'3차선 도로를 질주하는 카트 레이싱. 차선을 바꾸고 코인을 모으세요.' },
    pizza: { id:'pizza', title:'피자 가게 타이쿤', emoji:'🍕', genre:'미니', genreLabel:'주문 완성 타이쿤', rating:'👍 98%', difficulty:'보통', art:'pizza',
      descShort:'주문 순서대로 피자를 완성하라', desc:'손님 주문 순서대로 재료를 눌러 피자를 완성하는 가게 타이쿤.' },
    fishing: { id:'fishing', title:'황혼 호수 낚시', emoji:'🎣', genre:'미니', genreLabel:'타이밍 낚시', rating:'👍 96%', difficulty:'쉬움', art:'fishing',
      descShort:'노을 호수에서 큰 물고기를 낚아라', desc:'노을 지는 호수에서 타이밍으로 던지고 입질에 맞춰 낚는 낚시 게임.' }
,
    zombie: { id:'zombie', title:'네온 좀비 웨이브', emoji:'🧟', genre:'미니', genreLabel:'자동 발사 웨이브 슈팅', rating:'👍 97%', difficulty:'어려움', art:'zombie', descShort:'몰려오는 좀비를 자동 사격으로 막아라', desc:'네온 골목에서 몰려오는 좀비 웨이브를 버티는 슈팅. 움직이기만 하면 가장 가까운 좀비를 자동으로 쏩니다.' },
    mine: { id:'mine', title:'황금 광산 파기', emoji:'⛏️', genre:'미니', genreLabel:'블록 캐기 보물 탐험', rating:'👍 97%', difficulty:'보통', art:'mine', descShort:'블록을 캐서 보석과 금을 찾아라', desc:'광산 블록을 눌러 캐는 보물 탐험. 보석과 금덩이를 찾되 용암 블록은 조심하세요.' },
    rhythm: { id:'rhythm', title:'네온 비트 스테이지', emoji:'🎵', genre:'미니', genreLabel:'4레인 리듬 탭', rating:'👍 97%', difficulty:'보통', art:'rhythm', descShort:'비트에 맞춰 노트를 정확히 눌러라', desc:'떨어지는 노트가 동그라미에 닿을 때 레인을 누르는 리듬 게임. 콤보를 이어 퍼펙트를 노리세요.' },
    soccer: { id:'soccer', title:'챔피언 축구 슛', emoji:'⚽', genre:'미니', genreLabel:'드리블 골 챌린지', rating:'👍 97%', difficulty:'보통', art:'soccer', descShort:'수비를 제치고 골을 넣어라', desc:'공을 몰고 수비를 피해 골대에 넣는 축구 챌린지. 수비에게 닿으면 공을 뺏깁니다.' },
    defense: { id:'defense', title:'크리스탈 타워 디펜스', emoji:'🏰', genre:'미니', genreLabel:'포탑 설치 디펜스', rating:'👍 97%', difficulty:'어려움', art:'defense', descShort:'포탑을 세워 크리스탈을 지켜라', desc:'길을 따라 오는 몬스터를 포탑으로 막는 타워 디펜스. 빈 곳을 눌러 포탑을 설치하세요.' },
    meteor: { id:'meteor', title:'운석 폭풍 서바이벌', emoji:'☄️', genre:'미니', genreLabel:'운석 피하기 서바이벌', rating:'👍 97%', difficulty:'어려움', art:'meteor', descShort:'운석을 피하고 별을 모아라', desc:'쏟아지는 운석을 피하며 별을 모으는 서바이벌. 대시 버튼으로 순간 이동하세요.' },
    burger: { id:'burger', title:'스카이 버거 타워', emoji:'🍔', genre:'미니', genreLabel:'타이밍 쌓기 타워', rating:'👍 97%', difficulty:'보통', art:'burger', descShort:'떨어뜨려서 버거 타워를 쌓아라', desc:'좌우로 움직이는 재료를 정확한 순간에 떨어뜨려 쌓는 타이밍 게임. 퍼펙트면 보너스!' },
    archery: { id:'archery', title:'명궁 양궁 챌린지', emoji:'🏹', genre:'미니', genreLabel:'바람 읽는 양궁', rating:'👍 97%', difficulty:'보통', art:'archery', descShort:'바람을 읽고 정중앙을 맞혀라', desc:'흔들리는 조준점과 바람을 읽어 과녁 정중앙을 맞히는 양궁 챌린지.' },
    lighthouse: { id:'lighthouse', title:'폭풍우 등대 지키기', emoji:'🗼', genre:'미니', genreLabel:'폭풍 속 등대 디펜스', rating:'👍 97%', difficulty:'어려움', art:'lighthouse', descShort:'연료를 채우고 그림자를 빛으로 소멸시켜라', desc:'폭풍우 치는 밤, 등대 불빛을 지켜라. 기름통을 모아 연료를 채우고, 몰려오는 그림자가 등대에 닿기 전에 빛 폭발로 소멸시키세요. 바람이 몸을 밀어냅니다.' },
    icerace: { id:'icerace', title:'얼음 호수 스피드 레이싱', emoji:'⛸️', genre:'미니', genreLabel:'미끄러운 빙판 체크포인트 레이싱', rating:'👍 97%', difficulty:'어려움', art:'icerace', descShort:'게이트를 순서대로, 균열은 점프로 넘어라', desc:'오로라 아래 얼음 호수를 스케이트로 질주하는 레이싱. 빙판이라 잘 멈추지 않으니 브레이크와 점프로 균열을 넘고, 1번부터 6번 게이트를 순서대로 통과해 바퀴를 완성하세요.' },
    subway: { id:'subway', title:'심야 지하철 막차 러너', emoji:'🚇', genre:'미니', genreLabel:'열차 지붕 점프·슬라이드 러너', rating:'👍 98%', difficulty:'어려움', art:'subway', descShort:'장애물은 점프, 막차 간판은 슬라이드', desc:'심야 막차 지붕 위를 달리는 러너. 공사 장애물은 점프로 넘고, 낮게 걸린 막차 간판은 슬라이드로 빠져나가세요. 속도는 계속 빨라집니다.' },
    busdrive: { id:'busdrive', title:'심야 버스 막차 운전', emoji:'🚌', genre:'미니', genreLabel:'정류장·신호 속도 조절 운전', rating:'👍 97%', difficulty:'어려움', art:'busdrive', descShort:'정류장마다 천천히 붙어 승객을 태워라', desc:'심야 막차 버스 운전. 정류장에선 30km 아래로 감속해 오른쪽 차선에 붙어 서야 승객이 탑니다. 빨간 신호를 빠르게 넘으면 시간 벌점, 앞차는 경적으로 비켜 세우고, 급커브에서 차선을 벗어나지 마세요.' },
    subescape: { id:'subescape', title:'심해 잠수함 탈출', emoji:'🛟', genre:'미니', genreLabel:'산소 관리·누수 봉합 생존', rating:'👍 97%', difficulty:'어려움', art:'subescape', descShort:'산소가 닳기 전에 누수를 막아라', desc:'수압에 선체가 터지는 심해 잠수함. 누수가 늘수록 산소가 빨리 닳습니다. 누수 지점에 붙어 수리 버튼을 연타해 봉합하고, 산소통을 모아 버티세요. 물이 차오르기 전에 막아야 합니다.' },
    crane: { id:'crane', title:'고층 공사장 크레인', emoji:'🏗️', genre:'미니', genreLabel:'진자 흔들림 철골 적재', rating:'👍 97%', difficulty:'어려움', art:'crane', descShort:'흔들리는 철골을 목표 구간에 정확히 놓아라', desc:'밤 공사장 타워크레인. 조이스틱으로 트롤리를 움직이면 철골이 진자처럼 흔들립니다. 돌풍까지 부는 가운데 흔들림이 멎는 순간 목표 구간에 철골을 쌓으세요. 빗나가면 철골이 떨어집니다.' },
    desert: { id:'desert', title:'사막 모래폭풍 유적', emoji:'🏺', genre:'미니', genreLabel:'폭풍 속 유물 운반·함정 회피', rating:'👍 97%', difficulty:'어려움', art:'desert', descShort:'시야가 사라지는 폭풍 속에서 유물을 봉헌하라', desc:'황혼의 사막 유적에서 유물을 찾아 제단으로 운반하세요. 유물을 들면 무거워 느려지고, 가시 함정이 발밑에 솟으며, 모래폭풍이 오면 시야가 사라지고 바람에 몸이 밀립니다.' },
    glider: { id:'glider', title:'하늘섬 글라이더 챌린지', emoji:'🪂', genre:'미니', genreLabel:'링 통과 고도 유지 비행', rating:'👍 97%', difficulty:'어려움', art:'glider', descShort:'링으로 고도를 채우고 폭풍 구름을 피해라', desc:'노을 진 하늘섬 사이를 글라이더로 나는 챌린지. 황금 링을 통과하면 고도가 오르고, 상승기류를 타면 더 높이 오릅니다. 번개 치는 폭풍 구름에 닿으면 고도를 크게 잃어요.' }
  };
  var GAME_LIST = [GAMES.forest, GAMES.schooltower, GAMES.rival, GAMES.noobtower, GAMES.ingingtower, GAMES.busdrive, GAMES.subescape, GAMES.crane, GAMES.desert, GAMES.lighthouse, GAMES.icerace, GAMES.subway, GAMES.glider, GAMES.treasure, GAMES.haunted, GAMES.snowball, GAMES.racing, GAMES.pizza, GAMES.fishing, GAMES.zombie, GAMES.mine, GAMES.rhythm, GAMES.soccer, GAMES.defense, GAMES.meteor, GAMES.burger, GAMES.archery, GAMES.obby, GAMES.prison, GAMES.rage, GAMES.wallhop, GAMES.teamwork, GAMES.keyboard, GAMES.fashion];
  var FILTERS = [
    { id: 'all', label: '전체' }, { id: 'coop', label: '협동' }, { id: 'tower', label: '타워·오비' }, { id: 'survival', label: '생존' },
    { id: 'escape', label: '탈출' }, { id: 'trap', label: '함정' }, { id: 'fashion', label: '코디' }, { id: 'mini', label: '미니 맵' }
  ];
  var FILTER_GENRE = { coop: '협동', tower: '타워·오비', survival: '생존', escape: '탈출', trap: '함정', fashion: '코디', mini: '미니' };

  /* ============================================================
     ORIENTATION — 기본은 세로(창 모양 그대로). '가로'를 탭해 저장한 경우에만 가로(세로 창이면 90° 회전)
     ============================================================ */
  var K_ORIENT = 'pb_orient';
  var orientPref = null;
  try { var oo = localStorage.getItem(K_ORIENT); if (oo === 'land' || oo === 'port') orientPref = oo; } catch (e) {}
  var ORIENT = { vw: 0, vh: 0, w: 0, h: 0, rot: 0, land: false };

  function wantLandscape() {
    if (orientPref === 'land') return true;
    if (orientPref === 'port') return false;
    // 저장된 선택이 없으면 화면 모양 그대로 — 세로 휴대폰은 세로 로비(기본), 가로 창은 가로
    return window.innerWidth >= window.innerHeight;
  }

  function applyOrientation() {
    var vw = Math.max(1, window.innerWidth), vh = Math.max(1, window.innerHeight);
    var vpLand = vw >= vh;
    var land = wantLandscape();
    var rot = 0;
    if (land && !vpLand) rot = 90;
    else if (!land && vpLand) rot = -90;
    var w = rot ? vh : vw, h = rot ? vw : vh;
    ORIENT.vw = vw; ORIENT.vh = vh; ORIENT.w = w; ORIENT.h = h; ORIENT.rot = rot; ORIENT.land = land;
    var root = document.documentElement, st = root.style;
    root.setAttribute('data-o', land ? 'land' : 'port');
    root.classList.toggle('rot90', rot === 90);
    root.classList.toggle('rot270', rot === -90);
    st.setProperty('--sw', w + 'px');
    st.setProperty('--sh', h + 'px');
    st.setProperty('--sx', rot === 90 ? vw + 'px' : '0px');
    st.setProperty('--sy', rot === -90 ? vh + 'px' : '0px');
    st.setProperty('--rot', rot + 'deg');
    var label = land ? '세로' : '가로';
    var aria = land ? '세로 화면으로 전환' : '가로 화면으로 전환';
    var tg = [$('orientToggle'), $('orientToggleTop')];
    for (var ti = 0; ti < tg.length; ti++) {
      var tgl = tg[ti];
      if (!tgl) continue;
      if (tgl.textContent !== label) tgl.textContent = label;
      tgl.setAttribute('aria-label', aria);
    }
    return ORIENT;
  }

  function toggleOrientation() {
    orientPref = ORIENT.land ? 'port' : 'land';
    try { localStorage.setItem(K_ORIENT, orientPref); } catch (e) {}
    applyOrientation();
    if (currentGame) sendOrientToFrame();
    requestAnimationFrame(function () {
      if (activeTab === 'avatar') buildItemsPanel();
      else redrawAllArt();
    });
  }

  /* ============================================================
     BRIGHTNESS — ☀️ 화면 밝기 (기본 '밝게' · 게임 iframe 화면을 살짝 밝게)
     ============================================================ */
  var K_BRIGHT = 'pb_bright';
  var brightPref = 'bright';
  try { var bb0 = localStorage.getItem(K_BRIGHT); if (bb0 === 'normal' || bb0 === 'bright') brightPref = bb0; } catch (e) {}
  function brightMode() { return brightPref === 'normal' ? 'normal' : 'bright'; }
  function applyBrightness() {
    var m = brightMode();
    document.documentElement.setAttribute('data-bright', m);
    var btns = document.querySelectorAll('#brightToggle .seg-btn');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].dataset.bright === m;
      btns[i].classList.toggle('on', on);
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    return m;
  }
  function setBrightness(v) {
    brightPref = (v === 'normal') ? 'normal' : 'bright';
    try { localStorage.setItem(K_BRIGHT, brightPref); } catch (e) {}
    applyBrightness();
    showToast(brightPref === 'bright' ? '☀️ 화면 밝기 · 밝게' : '화면 밝기 · 보통');
    return brightPref;
  }

  /* ============================================================
     FULLSCREEN — ⛶ 전체화면 (지원하는 브라우저에서만 · 사용자가 '축소'하면 자동 재진입 안 함)
     ============================================================ */
  var K_FS_OPTOUT = 'pb_fs_optout';
  var fsOptOut = false;
  try { fsOptOut = localStorage.getItem(K_FS_OPTOUT) === '1'; } catch (e) {}
  function fsActive() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }
  function fsSupported() {
    var el = document.documentElement;
    if (!el || !(el.requestFullscreen || el.webkitRequestFullscreen)) return false;
    if (document.fullscreenEnabled === false || document.webkitFullscreenEnabled === false) return false;
    return true;
  }
  function fsRequest() {
    if (!fsSupported() || fsActive()) return;
    var el = document.documentElement;
    try {
      var p = (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
      if (p && typeof p.catch === 'function') p.catch(function () {
        // WebView 샌드박스 등으로 막히면 죽은 버튼을 남기지 않는다
        var b = $('fsToggleTop'); if (b) b.hidden = true;
      });
    } catch (e) {
      var b = $('fsToggleTop'); if (b) b.hidden = true;
    }
  }
  function fsExit() {
    if (!fsActive()) return;
    try {
      var p = (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      if (p && typeof p.catch === 'function') p.catch(function () {});
    } catch (e) {}
  }
  function applyFullscreenUI() {
    var on = fsActive();
    var b = $('fsToggleTop');
    if (b) {
      var label = on ? '축소' : '⛶';
      if (b.textContent !== label) b.textContent = label;
      b.setAttribute('aria-label', on ? '전체화면 줄이기' : '전체화면으로 보기');
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.classList.toggle('on', on);
    }
    return on;
  }
  function toggleFullscreen() {
    if (!fsSupported()) return;
    if (fsActive()) { fsExit(); return; }
    fsOptOut = false;
    try { localStorage.removeItem(K_FS_OPTOUT); } catch (e) {}
    fsRequest();
  }
  function autoFullscreen() {
    // 게임 카드를 여는 첫 터치(사용자 제스처) 안에서만 조용히 시도. 막히면 아무 일도 없음.
    if (!fsSupported() || fsActive() || fsOptOut) return;
    fsRequest();
  }
  function onFsChange() {
    if (!fsActive()) {
      fsOptOut = true;
      try { localStorage.setItem(K_FS_OPTOUT, '1'); } catch (e) {}
    }
    applyFullscreenUI();
    requestAnimationFrame(handleResize);
  }
  function handleResize() {
    applyOrientation();
    requestAnimationFrame(function () {
      if (activeTab === 'avatar') {
        buildItemsPanel();
        redrawItemThumbs();
      } else if (activeTab === 'discover') {
        renderDiscoverGrid();
        redrawAllArt();
      } else {
        redrawAllArt();
      }
    });
  }

  /* ============================================================
     TAP BINDING — touch + pointer + click, 300ms dedupe
     ============================================================ */
  function bindTap(el, fn) {
    if (!el) return;
    var last = 0, tStart = null;
    function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
    function fire(e) {
      var t = now();
      if (t - last < 300) return;
      last = t;
      try { fn(e); } catch (err) {
        try { console.error(err); } catch (e2) {}
        showToast('오류: ' + String((err && err.message) || err).slice(0, 80));
      }
    }
    el.addEventListener('touchstart', function (e) {
      var t = e.changedTouches && e.changedTouches[0];
      if (t) tStart = { x: t.clientX, y: t.clientY };
    }, { passive: true });
    el.addEventListener('touchend', function (e) {
      var t = e.changedTouches && e.changedTouches[0];
      if (tStart && t && Math.hypot(t.clientX - tStart.x, t.clientY - tStart.y) > 16) return;
      if (e.cancelable) { try { e.preventDefault(); } catch (err) {} }
      fire(e);
    }, { passive: false });
    el.addEventListener('pointerup', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      fire(e);
    });
    el.addEventListener('click', function (e) { fire(e); });
  }

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  /* ============================================================
     STATE
     ============================================================ */
  var avatar = PBAvatar.load();
  var activeTab = 'home';
  var activeCat = 'skin';
  var currentGame = null;
  var gameBusy = false;
  var detailGame = null;
  var activeFilter = 'all';
  var searchQuery = '';
  var nickname = '플레이어';
  try {
    var storedNick = localStorage.getItem('pb_nickname');
    if (storedNick && storedNick.trim()) nickname = storedNick.trim().slice(0, 12);
  } catch (e) {}

  var navButtons = [];
  var filterButtons = [];
  var presetButtons = [];
  var tabButtons = [];
  var swatchButtons = [];
  var itemCards = [];
  var toastTimer = 0;

  function showToast(msg) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 1700);
  }

  /* ============================================================
     CANVAS UTIL
     ============================================================ */
  function fitCanvas(canvas) {
    if (!canvas) return null;
    var w = canvas.clientWidth, h = canvas.clientHeight;
    if (w < 2 || h < 2) return null;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    var ctx = null;
    try { ctx = canvas.getContext('2d'); } catch (e) { return null; }
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: h, dpr: dpr };
  }
  function ell(ctx, x, y, rx, ry, fill) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fillStyle = fill; ctx.fill();
  }

  /* ============================================================
     BACKGROUND (Roblox dark charcoal, flat & quiet)
     ============================================================ */
  function drawBackground() {
    var f = fitCanvas($('bg'));
    if (!f) return;
    var ctx = f.ctx, w = f.w, h = f.h;
    ctx.clearRect(0, 0, w, h);
    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#262c38');
    g.addColorStop(0.45, '#1e212a');
    g.addColorStop(1, '#1b1e27');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    var rg = ctx.createRadialGradient(w * 0.10, -h * 0.15, 0, w * 0.10, -h * 0.15, w * 0.55);
    rg.addColorStop(0, 'rgba(0,190,120,.075)'); rg.addColorStop(1, 'rgba(0,190,120,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
  }

  /* ============================================================
     AVATAR PREVIEWS — shop (large rotating) / home mini
     ============================================================ */
  function drawAvatarPreview(canvas, t, mode) {
    var f = fitCanvas(canvas);
    if (!f) return;
    var ctx = f.ctx, w = f.w, h = f.h;
    ctx.clearRect(0, 0, w, h);
    if (mode === 'mini') {
      var msc = Math.min(w / 2.55, h / 2.4);
      var mfeet = h * 0.965;
      var myaw = 0.35 + Math.sin(t * 0.55) * 0.42;
      var mbob = Math.sin(t * 1.9) * 1.8;
      PBAvatar.render(ctx, {
        avatar: avatar, x: w * 0.5, y: mfeet, scale: msc, yaw: myaw, pitch: 0.11, bob: mbob, idle: t,
        pose: { eyeK: ((t % 3.7) < 0.13) ? 0.12 : 1 },
        outline: 'rgba(5,6,10,.38)', lineWidth: Math.max(0.55, msc * 0.015)
      });
      return;
    }
    var sc = Math.min(w / 2.55, h * 0.88 / 2.38);
    var feet = h * 0.955;
    // gently turn toward both sides around the front so the face and outfit stay visible
    var yaw = 0.20 + Math.sin(t * 0.72) * 0.96;
    var bob = Math.sin(t * 1.9) * 3.2;

    // contact shadow on the pedestal
    var sg = ctx.createRadialGradient(w * 0.5, feet - 3, 2, w * 0.5, feet - 3, sc * 0.72);
    sg.addColorStop(0, 'rgba(0,0,0,.58)'); sg.addColorStop(0.55, 'rgba(0,0,0,.26)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.ellipse(w * 0.5, feet - 3, sc * 0.72, sc * 0.20, 0, 0, TAU); ctx.fill();

    PBAvatar.render(ctx, {
      avatar: avatar, x: w * 0.5, y: feet, scale: sc, yaw: yaw, pitch: 0.14, bob: bob, idle: t,
      pose: { eyeK: ((t % 3.7) < 0.13) ? 0.12 : 1 },
      outline: 'rgba(5,6,10,.42)', lineWidth: Math.max(0.75, sc * 0.013)
    });
  }

  /* ============================================================
     GAME COVER ART — Canvas 2D scenes
     ============================================================ */
  function drawPine(ctx, x, base, ht, col, rim) {
    ctx.fillStyle = col;
    ctx.fillRect(x - ht * 0.035, base - ht * 0.19, ht * 0.07, ht * 0.22);
    for (var l = 0; l < 3; l++) {
      var top = base - ht + l * ht * 0.205;
      var bot = Math.min(base - ht * 0.1, top + ht * (0.57 - l * 0.065));
      var half = ht * (0.165 + l * 0.07);
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + half, bot); ctx.lineTo(x - half, bot); ctx.closePath(); ctx.fill();
      if (rim) {
        ctx.strokeStyle = rim; ctx.lineWidth = Math.max(0.7, ht * 0.011);
        ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x - half, bot); ctx.stroke();
      }
    }
  }

  function paintForest(canvas) {
    var f = fitCanvas(canvas);
    if (!f) return;
    var ctx = f.ctx, w = f.w, h = f.h;
    ctx.clearRect(0, 0, w, h);

    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#06111d'); g.addColorStop(0.48, '#0c2630'); g.addColorStop(0.78, '#102a24'); g.addColorStop(1, '#07110e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    var mx = w * 0.80, my = h * 0.24, mr = Math.min(w, h) * 0.16;
    var mg = ctx.createRadialGradient(mx, my, 0, mx, my, mr * 3.6);
    mg.addColorStop(0, 'rgba(255,231,176,.42)'); mg.addColorStop(0.32, 'rgba(255,198,120,.17)'); mg.addColorStop(1, 'rgba(255,198,120,0)');
    ctx.fillStyle = mg; ctx.fillRect(mx - mr * 4, my - mr * 4, mr * 8, mr * 8);
    ctx.fillStyle = '#ffe8b4'; ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
    ell(ctx, mx - mr * 0.25, my - mr * 0.12, mr * 0.34, mr * 0.28, 'rgba(255,249,225,.45)');

    var s = 7719;
    function rnd() { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }
    for (var i = 0; i < 26; i++) {
      var sx = rnd() * w, sy = rnd() * h * 0.48, sr = 0.5 + rnd() * 1.1;
      ctx.fillStyle = 'rgba(235,247,255,' + (0.25 + rnd() * 0.55).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill();
    }

    ctx.fillStyle = 'rgba(7,25,34,.82)';
    ctx.beginPath(); ctx.moveTo(0, h * 0.63);
    ctx.lineTo(w * 0.15, h * 0.52); ctx.lineTo(w * 0.28, h * 0.60); ctx.lineTo(w * 0.44, h * 0.45);
    ctx.lineTo(w * 0.60, h * 0.59); ctx.lineTo(w * 0.76, h * 0.48); ctx.lineTo(w, h * 0.60);
    ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();

    var mid = [[0.08, 0.84, 0.62], [0.20, 0.88, 0.52], [0.88, 0.86, 0.66], [0.97, 0.82, 0.5], [0.66, 0.72, 0.35]];
    for (var p1 = 0; p1 < mid.length; p1++) {
      drawPine(ctx, w * mid[p1][0], h * mid[p1][1], h * mid[p1][2], '#0a1e24', 'rgba(150,214,206,.13)');
    }

    var gg = ctx.createLinearGradient(0, h * 0.68, 0, h);
    gg.addColorStop(0, 'rgba(8,26,25,0)'); gg.addColorStop(0.5, 'rgba(8,22,20,.72)'); gg.addColorStop(1, '#060e0c');
    ctx.fillStyle = gg; ctx.fillRect(0, h * 0.62, w, h * 0.38);
    ell(ctx, w * 0.62, h * 0.86, w * 0.30, h * 0.11, 'rgba(255,148,58,.10)');

    var fx = w * 0.63, fy = h * 0.80;
    var fg = ctx.createRadialGradient(fx, fy - h * 0.02, 1, fx, fy - h * 0.02, h * 0.54);
    fg.addColorStop(0, 'rgba(255,214,122,.64)'); fg.addColorStop(0.26, 'rgba(255,139,58,.32)'); fg.addColorStop(0.62, 'rgba(255,100,40,.10)'); fg.addColorStop(1, 'rgba(255,100,40,0)');
    ctx.fillStyle = fg; ctx.fillRect(fx - h * 0.58, fy - h * 0.58, h * 1.16, h * 1.16);

    ctx.save(); ctx.translate(fx, fy + h * 0.015);
    ctx.strokeStyle = '#3a2317'; ctx.lineWidth = Math.max(2.5, h * 0.032); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-h * 0.12, h * 0.045); ctx.lineTo(h * 0.10, -h * 0.015); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(h * 0.12, h * 0.045); ctx.lineTo(-h * 0.10, -h * 0.015); ctx.stroke();
    ctx.strokeStyle = '#5b3825'; ctx.lineWidth = Math.max(1.4, h * 0.014);
    ctx.beginPath(); ctx.moveTo(-h * 0.09, h * 0.04); ctx.lineTo(h * 0.08, -h * 0.008); ctx.stroke();
    function flame(sx2, sy2, fw, fh, col, al) {
      ctx.fillStyle = col; ctx.globalAlpha = al;
      ctx.beginPath();
      ctx.moveTo(sx2 - fw, sy2);
      ctx.bezierCurveTo(sx2 - fw * 1.1, sy2 - fh * 0.42, sx2 - fw * 0.15, sy2 - fh * 0.62, sx2 - fw * 0.06, sy2 - fh);
      ctx.bezierCurveTo(sx2 + fw * 0.28, sy2 - fh * 0.63, sx2 + fw * 1.05, sy2 - fh * 0.36, sx2 + fw, sy2);
      ctx.bezierCurveTo(sx2 + fw * 0.8, sy2 + fw * 0.4, sx2 - fw * 0.8, sy2 + fw * 0.4, sx2 - fw, sy2);
      ctx.fill(); ctx.globalAlpha = 1;
    }
    var fh = h * 0.29;
    flame(0, 0, h * 0.105, fh, '#ff6a22', 0.92);
    flame(h * 0.012, h * 0.005, h * 0.072, fh * 0.76, '#ffae3c', 0.96);
    flame(-h * 0.008, h * 0.008, h * 0.043, fh * 0.5, '#fff0b0', 0.96);
    ctx.restore();

    for (var e = 0; e < 8; e++) {
      var ex = fx + (rnd() - 0.5) * h * 0.40, ey = fy - h * (0.12 + rnd() * 0.47);
      ctx.fillStyle = 'rgba(255,' + (150 + ((rnd() * 90) | 0)) + ',90,' + (0.35 + rnd() * 0.5).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(ex, ey, 1 + rnd() * 1.3, 0, TAU); ctx.fill();
    }

    var sc = Math.max(18, Math.min(33, Math.min(w, h) * 0.21));
    var ax = w * 0.32, ay = h * 0.91;
    ell(ctx, ax, ay - 1, sc * 0.56, sc * 0.17, 'rgba(2,6,8,.55)');
    PBAvatar.render(ctx, { avatar: avatar, x: ax, y: ay, scale: sc, yaw: -0.55, pitch: 0.15, outline: 'rgba(4,8,10,.5)', lineWidth: 0.8 });

    drawPine(ctx, w * -0.01, h * 1.04, h * 1.1, '#040c0b', null);
    drawPine(ctx, w * 0.99, h * 1.02, h * 0.94, '#040a0a', null);

    var vg = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.2, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(2,4,8,.55)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  }

  function isoPlatform(ctx, x, y, w, d, th, topA, topB, sideA, sideB, edge) {
    ctx.save();
    ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x, y - d / 2); ctx.lineTo(x + w / 2, y); ctx.lineTo(x, y + d / 2); ctx.closePath();
    var tg = ctx.createLinearGradient(x - w / 2, y - d / 2, x + w / 2, y + d / 2);
    tg.addColorStop(0, topA); tg.addColorStop(1, topB);
    ctx.fillStyle = tg; ctx.fill();
    ctx.strokeStyle = edge; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x, y + d / 2); ctx.lineTo(x, y + d / 2 + th); ctx.lineTo(x - w / 2, y + th); ctx.closePath();
    ctx.fillStyle = sideA; ctx.fill();
    ctx.strokeStyle = 'rgba(8,4,20,.48)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y + d / 2); ctx.lineTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + th); ctx.lineTo(x, y + d / 2 + th); ctx.closePath();
    ctx.fillStyle = sideB; ctx.fill(); ctx.stroke();
    ctx.strokeStyle = edge; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x, y + d / 2); ctx.lineTo(x + w / 2, y); ctx.stroke();
    ctx.restore();
  }

  function drawCloudPuff(ctx, x, y, s, col) {
    ctx.save(); ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(x, y, s * 0.62, s * 0.26, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x - s * 0.28, y - s * 0.08, s * 0.33, s * 0.24, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + s * 0.24, y - s * 0.12, s * 0.38, s * 0.28, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + s * 0.02, y - s * 0.24, s * 0.26, s * 0.22, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function paintObby(canvas) {
    var f = fitCanvas(canvas);
    if (!f) return;
    var ctx = f.ctx, w = f.w, h = f.h;
    ctx.clearRect(0, 0, w, h);

    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#171044'); g.addColorStop(0.38, '#3c2a78'); g.addColorStop(0.68, '#b25d88'); g.addColorStop(0.88, '#e68e68'); g.addColorStop(1, '#5a2a52');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    var sx = w * 0.76, sy = h * 0.31, sr = Math.min(w, h) * 0.13;
    var sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr * 4);
    sg.addColorStop(0, 'rgba(255,238,202,.65)'); sg.addColorStop(0.25, 'rgba(255,187,133,.30)'); sg.addColorStop(1, 'rgba(255,187,133,0)');
    ctx.fillStyle = sg; ctx.fillRect(sx - sr * 4.2, sy - sr * 4.2, sr * 8.4, sr * 8.4);
    ctx.fillStyle = '#fff0cf'; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill();

    var s = 99173;
    function rnd() { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }
    for (var i = 0; i < 24; i++) {
      var tx = rnd() * w, ty = rnd() * h * 0.42;
      ctx.fillStyle = 'rgba(255,244,255,' + (0.2 + rnd() * 0.55).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(tx, ty, 0.5 + rnd() * 1.2, 0, TAU); ctx.fill();
    }

    drawCloudPuff(ctx, w * 0.22, h * 0.42, w * 0.20, 'rgba(224,206,255,.22)');
    drawCloudPuff(ctx, w * 0.62, h * 0.36, w * 0.14, 'rgba(255,228,214,.18)');
    drawCloudPuff(ctx, w * 0.92, h * 0.53, w * 0.17, 'rgba(207,188,255,.16)');

    ell(ctx, w * 0.18, h * 0.57, w * 0.07, h * 0.03, 'rgba(108,82,176,.65)');
    ctx.beginPath(); ctx.moveTo(w * 0.11, h * 0.57); ctx.lineTo(w * 0.18, h * 0.66); ctx.lineTo(w * 0.25, h * 0.57); ctx.closePath();
    ctx.fillStyle = 'rgba(77,56,139,.75)'; ctx.fill();
    ell(ctx, w * 0.88, h * 0.47, w * 0.055, h * 0.025, 'rgba(138,108,214,.6)');

    isoPlatform(ctx, w * 0.73, h * 0.58, w * 0.25, h * 0.115, Math.max(6, h * 0.055), '#f0b078', '#c97a55', '#8a4c4f', '#693650', 'rgba(255,228,180,.80)');
    isoPlatform(ctx, w * 0.26, h * 0.68, w * 0.21, h * 0.10, Math.max(6, h * 0.05), '#8ad6f4', '#5a89d7', '#3d4b98', '#2f3578', 'rgba(196,240,255,.82)');
    isoPlatform(ctx, w * 0.52, h * 0.565, w * 0.105, h * 0.052, Math.max(5, h * 0.042), '#f4c68e', '#d5905f', '#8e5352', '#6c3850', 'rgba(255,236,198,.8)');
    isoPlatform(ctx, w * 0.49, h * 0.86, w * 0.40, h * 0.19, Math.max(9, h * 0.085), '#f3b982', '#cf7f5d', '#985061', '#743a59', 'rgba(255,236,200,.85)');

    var crx = w * 0.26, cry = h * 0.605, crr = h * 0.085;
    var cg = ctx.createRadialGradient(crx, cry, 0, crx, cry, crr * 2.4);
    cg.addColorStop(0, 'rgba(120,235,255,.55)'); cg.addColorStop(1, 'rgba(120,235,255,0)');
    ctx.fillStyle = cg; ctx.fillRect(crx - crr * 2.6, cry - crr * 2.6, crr * 5.2, crr * 5.2);
    ctx.fillStyle = '#a8f2ff';
    ctx.beginPath(); ctx.moveTo(crx, cry - crr); ctx.lineTo(crx + crr * 0.38, cry); ctx.lineTo(crx, cry + crr * 0.55); ctx.lineTo(crx - crr * 0.38, cry); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.moveTo(crx, cry - crr); ctx.lineTo(crx + crr * 0.12, cry); ctx.lineTo(crx, cry + crr * 0.3); ctx.closePath(); ctx.fill();

    var kx = w * 0.735, ky = h * 0.49, ks = h * 0.105;
    var kg = ctx.createRadialGradient(kx, ky, 0, kx, ky, ks * 2.2);
    kg.addColorStop(0, 'rgba(255,214,110,.45)'); kg.addColorStop(1, 'rgba(255,214,110,0)');
    ctx.fillStyle = kg; ctx.fillRect(kx - ks * 2.4, ky - ks * 2.4, ks * 4.8, ks * 4.8);
    ctx.save(); ctx.translate(kx, ky);
    ctx.fillStyle = '#ffd35a';
    ctx.beginPath(); ctx.moveTo(-ks * 0.5, ks * 0.3); ctx.lineTo(-ks * 0.55, -ks * 0.36); ctx.lineTo(-ks * 0.22, -ks * 0.06); ctx.lineTo(0, -ks * 0.52); ctx.lineTo(ks * 0.22, -ks * 0.06); ctx.lineTo(ks * 0.55, -ks * 0.36); ctx.lineTo(ks * 0.5, ks * 0.3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f0ab35'; ctx.fillRect(-ks * 0.5, ks * 0.18, ks, ks * 0.16);
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(0, -ks * 0.54, ks * 0.075, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e64b62'; ctx.beginPath(); ctx.arc(0, ks * 0.1, ks * 0.075, 0, TAU); ctx.fill();
    ctx.restore();
    for (var sp2 = 0; sp2 < 7; sp2++) {
      var px = kx + (rnd() - 0.5) * w * 0.3, py = ky + (rnd() - 0.5) * h * 0.30;
      ctx.fillStyle = 'rgba(255,240,170,' + (0.35 + rnd() * 0.5).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(px, py, 1 + rnd() * 1.2, 0, TAU); ctx.fill();
    }

    var sc = Math.max(18, Math.min(34, Math.min(w, h) * 0.22));
    var ax = w * 0.455, ay = h * 0.865;
    ell(ctx, ax, ay - 1, sc * 0.62, sc * 0.18, 'rgba(40,18,50,.48)');
    PBAvatar.render(ctx, { avatar: avatar, x: ax, y: ay, scale: sc, yaw: 0.30, pitch: 0.16, outline: 'rgba(18,8,32,.46)', lineWidth: 0.8 });

    drawCloudPuff(ctx, w * 0.08, h * 0.98, w * 0.30, 'rgba(238,222,255,.15)');
    drawCloudPuff(ctx, w * 0.90, h * 0.96, w * 0.34, 'rgba(255,228,218,.15)');

    var vg = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.2, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(8,4,26,.48)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  }

  /* ---------- 🚨 보안관 감옥 탈출 — 붉은 사이렌이 도는 감옥 복도 ---------- */
  function paintPrison(canvas) {
    var f = fitCanvas(canvas);
    if (!f) return;
    var ctx = f.ctx, w = f.w, h = f.h;
    ctx.clearRect(0, 0, w, h);

    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1d0c10'); g.addColorStop(0.45, '#2e1115'); g.addColorStop(0.82, '#1c0a0d'); g.addColorStop(1, '#0d0507');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    var s = 44117;
    function rnd() { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }

    // 붉은 경광등 빛
    var lx = w * 0.20, ly = h * 0.11, lr = Math.max(w, h) * 0.70;
    var lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
    lg.addColorStop(0, 'rgba(255,86,86,.55)'); lg.addColorStop(0.3, 'rgba(255,66,66,.20)'); lg.addColorStop(1, 'rgba(255,50,50,0)');
    ctx.fillStyle = lg; ctx.fillRect(0, 0, w, h);

    // 벽돌 줄눈
    ctx.strokeStyle = 'rgba(255,150,140,.07)'; ctx.lineWidth = 1;
    var bh = Math.max(9, h * 0.09), bw = Math.max(20, w * 0.24);
    var ri = 0;
    for (var by = h * 0.06; by < h * 0.74; by += bh, ri++) {
      ctx.beginPath(); ctx.moveTo(0, by); ctx.lineTo(w, by); ctx.stroke();
      for (var bx = (ri % 2) * bw * 0.5; bx < w; bx += bw) { ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by + bh); ctx.stroke(); }
    }

    // 천장 조명 받침 + 노란 빛
    ctx.fillStyle = '#0b0406'; ctx.fillRect(w * 0.40, 0, w * 0.20, h * 0.055);
    var cg = ctx.createLinearGradient(0, h * 0.05, 0, h * 0.80);
    cg.addColorStop(0, 'rgba(255,196,110,.30)'); cg.addColorStop(0.55, 'rgba(255,170,90,.07)'); cg.addColorStop(1, 'rgba(255,170,90,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.moveTo(w * 0.44, h * 0.05); ctx.lineTo(w * 0.56, h * 0.05); ctx.lineTo(w * 0.78, h * 0.80); ctx.lineTo(w * 0.22, h * 0.80); ctx.closePath(); ctx.fill();
    ell(ctx, w * 0.50, h * 0.05, w * 0.075, h * 0.022, '#ffd28a');

    // 감방 창살 (뒤쪽 실루엣)
    var barTop = h * 0.16, barBot = h * 0.74, n = 5;
    ctx.fillStyle = 'rgba(8,3,5,.72)';
    for (var b = 0; b < n; b++) {
      var x = w * (0.50 + b * 0.105);
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, barTop, Math.max(4, w * 0.032), barBot - barTop, 2) : ctx.rect(x, barTop, Math.max(4, w * 0.032), barBot - barTop); ctx.fill();
    }
    ctx.fillStyle = 'rgba(8,3,5,.78)'; ctx.fillRect(w * 0.47, h * 0.13, w * 0.56, Math.max(5, h * 0.035));
    ctx.fillStyle = 'rgba(255,150,120,.16)'; ctx.fillRect(w * 0.47, h * 0.13, w * 0.56, Math.max(1.5, h * 0.01));
    // 창살 하이라이트
    ctx.fillStyle = 'rgba(255,120,110,.14)';
    for (var b2 = 0; b2 < n; b2++) ctx.fillRect(w * (0.50 + b2 * 0.105), barTop, Math.max(1, w * 0.007), barBot - barTop);

    // 바닥
    var fg = ctx.createLinearGradient(0, h * 0.70, 0, h);
    fg.addColorStop(0, '#2a1216'); fg.addColorStop(0.3, '#1a0a0d'); fg.addColorStop(1, '#080304');
    ctx.fillStyle = fg; ctx.fillRect(0, h * 0.70, w, h * 0.30);
    ctx.fillStyle = 'rgba(255,130,110,.18)'; ctx.fillRect(0, h * 0.70, w, Math.max(1.5, h * 0.012));

    // 경광등 (회전 엷은 빛줄기)
    ctx.save(); ctx.translate(lx, ly); ctx.rotate(-0.32);
    var beam = ctx.createLinearGradient(0, 0, w * 0.9, 0);
    beam.addColorStop(0, 'rgba(255,90,90,.30)'); beam.addColorStop(1, 'rgba(255,90,90,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(0, -h * 0.02); ctx.lineTo(w * 0.95, -h * 0.2); ctx.lineTo(w * 0.95, h * 0.16); ctx.lineTo(0, h * 0.02); ctx.closePath(); ctx.fill();
    ctx.restore();
    ell(ctx, lx, ly, Math.max(6, w * 0.055), Math.max(4, h * 0.035), '#ff5a5a');
    ell(ctx, lx - w * 0.015, ly - h * 0.01, Math.max(2.5, w * 0.022), Math.max(2, h * 0.014), 'rgba(255,220,210,.75)');
    ctx.fillStyle = '#3a1a1e'; ctx.fillRect(lx - w * 0.07, ly + h * 0.03, w * 0.14, Math.max(3, h * 0.022));

    // 옥상 헬기 실루엣 (오른쪽 위)
    var hx = w * 0.80, hy = h * 0.085, hs = Math.max(10, Math.min(w, h) * 0.13);
    ctx.save(); ctx.translate(hx, hy);
    ell(ctx, 0, 0, hs * 0.62, hs * 0.34, 'rgba(10,5,8,.85)');
    ctx.strokeStyle = 'rgba(10,5,8,.85)'; ctx.lineWidth = Math.max(2, hs * 0.16); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hs * 0.5, -hs * 0.05); ctx.lineTo(hs * 1.15, -hs * 0.12); ctx.stroke();
    ctx.lineWidth = Math.max(1.2, hs * 0.07);
    ctx.beginPath(); ctx.moveTo(-hs * 0.75, -hs * 0.36); ctx.lineTo(hs * 0.75, -hs * 0.36); ctx.stroke();
    ctx.fillStyle = 'rgba(255,210,140,.85)'; ctx.fillRect(-hs * 0.34, -hs * 0.02, hs * 0.2, hs * 0.12);
    ctx.restore();

    // 부서진 자물쇠 자국 + 흩어진 먼지
    for (var i = 0; i < 12; i++) {
      var px = rnd() * w, py = h * (0.12 + rnd() * 0.55);
      ctx.fillStyle = 'rgba(255,170,150,' + (0.10 + rnd() * 0.22).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(px, py, 0.6 + rnd() * 1.3, 0, TAU); ctx.fill();
    }

    // 도망치는 아바타
    var sc = Math.max(18, Math.min(34, Math.min(w, h) * 0.27));
    var ax = w * 0.30, ay = h * 0.905;
    ell(ctx, ax, ay - 1, sc * 0.62, sc * 0.18, 'rgba(4,2,3,.55)');
    PBAvatar.render(ctx, { avatar: avatar, x: ax, y: ay, scale: sc, yaw: 0.42, pitch: 0.15, outline: 'rgba(12,4,4,.55)', lineWidth: 0.85 });

    // 붉은 비네트
    var vg = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.22, w * 0.5, h * 0.5, Math.max(w, h) * 0.74);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,2,3,.62)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  }

  /* ---------- 😈 함정 지옥 타워 — 24층 타워와 황금 트로피 ---------- */
  function paintRage(canvas) {
    var f = fitCanvas(canvas);
    if (!f) return;
    var ctx = f.ctx, w = f.w, h = f.h;
    ctx.clearRect(0, 0, w, h);

    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1c0a1c'); g.addColorStop(0.42, '#3a102c'); g.addColorStop(0.78, '#5a1820'); g.addColorStop(1, '#18060d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    var s = 77213;
    function rnd() { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }

    // 타워 실루엣 (층층이 쌓인 탑)
    var tx0 = w * 0.36, tx1 = w * 0.86, floors = 6, fy0 = h * 0.20, fy1 = h * 0.86;
    for (var i = 0; i < floors; i++) {
      var t0 = i / floors, t1 = (i + 0.72) / floors;
      var yTop = fy1 - (fy1 - fy0) * t1, yBot = fy1 - (fy1 - fy0) * t0;
      var inset = i * w * 0.018;
      var l = tx0 + inset, r = tx1 - inset * 0.5;
      var gr = ctx.createLinearGradient(l, 0, r, 0);
      gr.addColorStop(0, '#2b0f24'); gr.addColorStop(0.55, '#3d1430'); gr.addColorStop(1, '#1d0a18');
      ctx.fillStyle = gr; ctx.fillRect(l, yTop, r - l, Math.max(2, yBot - yTop));
      // 층 경계 석판
      ctx.fillStyle = 'rgba(255,150,90,.24)'; ctx.fillRect(l - w * 0.02, yTop - 1, (r - l) + w * 0.04, Math.max(2, h * 0.022));
      ctx.fillStyle = 'rgba(10,4,10,.55)'; ctx.fillRect(l - w * 0.02, yTop + h * 0.022, (r - l) + w * 0.04, Math.max(1.5, h * 0.014));
      // 창문 불빛
      var wn = 2 + ((i * 7 + 3) % 2);
      for (var k = 0; k < wn; k++) {
        var wx = l + (r - l) * (0.22 + k * (0.56 / Math.max(1, wn - 1 || 1)));
        if (wn === 1) wx = l + (r - l) * 0.5;
        ctx.fillStyle = (i < 2) ? 'rgba(255,120,60,.75)' : (k % 2 ? 'rgba(255,180,80,.7)' : 'rgba(255,90,90,.6)');
        ctx.fillRect(wx - w * 0.014, yTop + (yBot - yTop) * 0.42, w * 0.028, Math.max(3, (yBot - yTop) * 0.3));
      }
    }

    // 가시 함정 (위쪽 플랫폼 가장자리)
    ctx.fillStyle = '#ff5a64';
    for (var sp = 0; sp < 6; sp++) {
      var sx2 = w * (0.42 + sp * 0.075), sy2 = h * 0.335;
      var sz = Math.max(4, h * 0.045);
      ctx.beginPath(); ctx.moveTo(sx2, sy2); ctx.lineTo(sx2 + sz * 0.5, sy2 - sz); ctx.lineTo(sx2 + sz, sy2); ctx.closePath(); ctx.fill();
    }

    // 정상 황금 트로피 (빛무리)
    var kx = w * 0.60, ky = h * 0.155, ks = Math.max(12, Math.min(w, h) * 0.155);
    var kg = ctx.createRadialGradient(kx, ky, 0, kx, ky, ks * 2.6);
    kg.addColorStop(0, 'rgba(255,214,107,.62)'); kg.addColorStop(0.4, 'rgba(255,170,60,.22)'); kg.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = kg; ctx.fillRect(kx - ks * 3, ky - ks * 3, ks * 6, ks * 6);
    ctx.save(); ctx.translate(kx, ky);
    ctx.fillStyle = '#ffd66b';
    ctx.beginPath(); ctx.moveTo(-ks * 0.62, -ks * 0.72); ctx.lineTo(ks * 0.62, -ks * 0.72); ctx.lineTo(ks * 0.36, ks * 0.08); ctx.lineTo(ks * 0.14, ks * 0.22); ctx.lineTo(ks * 0.14, ks * 0.52); ctx.lineTo(-ks * 0.14, ks * 0.52); ctx.lineTo(-ks * 0.14, ks * 0.22); ctx.lineTo(-ks * 0.36, ks * 0.08); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffd66b'; ctx.lineWidth = Math.max(2, ks * 0.11);
    ctx.beginPath(); ctx.arc(-ks * 0.62, -ks * 0.38, ks * 0.3, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(ks * 0.62, -ks * 0.38, ks * 0.3, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
    ctx.fillStyle = '#f0a93a'; ctx.fillRect(-ks * 0.46, ks * 0.52, ks * 0.92, ks * 0.22);
    ctx.fillStyle = 'rgba(255,250,220,.65)'; ctx.fillRect(-ks * 0.44, -ks * 0.58, ks * 0.16, ks * 0.5);
    ctx.restore();

    // 용암 김 / 불티
    for (var e = 0; e < 20; e++) {
      var ex = rnd() * w, ey = h * (0.25 + rnd() * 0.74);
      var ec = rnd() < 0.5 ? '255,150,60' : '255,210,110';
      ctx.fillStyle = 'rgba(' + ec + ',' + (0.25 + rnd() * 0.55).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(ex, ey, 0.6 + rnd() * 1.6, 0, TAU); ctx.fill();
    }

    // 용암 바닥
    var lg = ctx.createLinearGradient(0, h * 0.86, 0, h);
    lg.addColorStop(0, 'rgba(255,110,40,0)'); lg.addColorStop(0.55, 'rgba(255,110,40,.55)'); lg.addColorStop(1, 'rgba(255,200,90,.92)');
    ctx.fillStyle = lg; ctx.fillRect(0, h * 0.86, w, h * 0.14);

    // 왼쪽 도전 아바타
    var sc = Math.max(17, Math.min(32, Math.min(w, h) * 0.25));
    var ax = w * 0.21, ay = h * 0.885;
    ell(ctx, ax, ay - 1, sc * 0.6, sc * 0.17, 'rgba(12,4,10,.55)');
    PBAvatar.render(ctx, { avatar: avatar, x: ax, y: ay, scale: sc, yaw: -0.42, pitch: 0.15, outline: 'rgba(16,5,12,.55)', lineWidth: 0.85 });

    var vg = ctx.createRadialGradient(w * 0.55, h * 0.4, h * 0.18, w * 0.55, h * 0.4, Math.max(w, h) * 0.76);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,3,10,.58)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  }

  /* ---------- 🧗 벽점프 타워 — 네온 수직 샤프트의 벽차기 ---------- */
  function paintWallhop(canvas) {
    var f = fitCanvas(canvas);
    if (!f) return;
    var ctx = f.ctx, w = f.w, h = f.h;
    ctx.clearRect(0, 0, w, h);

    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#050814'); g.addColorStop(0.45, '#0c1638'); g.addColorStop(1, '#060a1c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    var s = 90311;
    function rnd() { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }

    // 배경 별 / 먼지
    for (var i = 0; i < 26; i++) {
      ctx.fillStyle = 'rgba(190,225,255,' + (0.12 + rnd() * 0.4).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(rnd() * w, rnd() * h * 0.9, 0.5 + rnd() * 1.1, 0, TAU); ctx.fill();
    }

    // 좌우 벽면 (원근 — 위로 갈수록 좁아짐)
    var wxL0 = 0, wxL1 = w * 0.24, wxR0 = w, wxR1 = w * 0.78;
    var lg = ctx.createLinearGradient(0, 0, wxL1, 0);
    lg.addColorStop(0, '#0b1030'); lg.addColorStop(1, '#16204e');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.moveTo(wxL0, 0); ctx.lineTo(wxL1, 0); ctx.lineTo(wxL1 + w * 0.05, h); ctx.lineTo(wxL0, h); ctx.closePath(); ctx.fill();
    var rg = ctx.createLinearGradient(w, 0, wxR1, 0);
    rg.addColorStop(0, '#0b1030'); rg.addColorStop(1, '#16204e');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.moveTo(wxR0, 0); ctx.lineTo(wxR1, 0); ctx.lineTo(wxR1 - w * 0.05, h); ctx.lineTo(wxR0, h); ctx.closePath(); ctx.fill();

    // 벽면 네온 트림 (왼쪽 청록 / 오른쪽 보라)
    ctx.save();
    ctx.shadowColor = '#3fe6ff'; ctx.shadowBlur = Math.max(6, w * 0.05);
    ctx.strokeStyle = '#3fe6ff'; ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.beginPath(); ctx.moveTo(wxL1, 0); ctx.lineTo(wxL1 + w * 0.05, h); ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.shadowColor = '#a678ff'; ctx.shadowBlur = Math.max(6, w * 0.05);
    ctx.strokeStyle = '#a678ff'; ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.beginPath(); ctx.moveTo(wxR1, 0); ctx.lineTo(wxR1 - w * 0.05, h); ctx.stroke();
    ctx.restore();

    // 벽면 수평 이음선 (위로 갈수록 촘촘)
    ctx.strokeStyle = 'rgba(150,200,255,.16)'; ctx.lineWidth = 1;
    for (var k = 0; k < 7; k++) {
      var yy = h * (0.10 + k * 0.135), inset = w * (0.02 + k * 0.012);
      ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(wxL1 - inset, yy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w, yy); ctx.lineTo(wxR1 + inset, yy); ctx.stroke();
    }

    // 위쪽으로 오르는 화살표 표시 (가운데 통로)
    ctx.strokeStyle = 'rgba(63,230,255,.22)'; ctx.lineWidth = Math.max(2, w * 0.018); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (var a = 0; a < 3; a++) {
      var ay = h * (0.78 - a * 0.24), aw = w * (0.08 - a * 0.012), cx = w * 0.5;
      ctx.beginPath(); ctx.moveTo(cx - aw, ay + aw * 0.7); ctx.lineTo(cx, ay); ctx.lineTo(cx + aw, ay + aw * 0.7); ctx.stroke();
    }

    // 벽차기 궤적 (지그재그) — 청록→보라
    ctx.save(); ctx.lineWidth = Math.max(2, w * 0.016); ctx.lineCap = 'round';
    var pts = [[0.365, 0.92], [0.60, 0.70], [0.385, 0.50], [0.605, 0.30], [0.43, 0.13]];
    for (var t = 0; t < pts.length - 1; t++) {
      var gr = ctx.createLinearGradient(w * pts[t][0], h * pts[t][1], w * pts[t + 1][0], h * pts[t + 1][1]);
      gr.addColorStop(0, t % 2 ? '#a678ff' : '#3fe6ff'); gr.addColorStop(1, t % 2 ? '#3fe6ff' : '#a678ff');
      ctx.strokeStyle = gr; ctx.globalAlpha = 0.9 - t * 0.12;
      ctx.beginPath(); ctx.moveTo(w * pts[t][0], h * pts[t][1]); ctx.quadraticCurveTo(w * (pts[t][0] + (t % 2 ? -0.10 : 0.10)), h * ((pts[t][1] + pts[t + 1][1]) * 0.5), w * pts[t + 1][0], h * pts[t + 1][1]); ctx.stroke();
    }
    ctx.restore();

    // 벽을 차는 발자국 섬광들
    var kicks = [[0.60, 0.70, '#a678ff'], [0.385, 0.50, '#3fe6ff'], [0.605, 0.30, '#a678ff']];
    for (var kk = 0; kk < kicks.length; kk++) {
      var kx = w * kicks[kk][0], ky = h * kicks[kk][1], kr = Math.max(5, Math.min(w, h) * 0.055);
      var kg2 = ctx.createRadialGradient(kx, ky, 0, kx, ky, kr * 2.4);
      kg2.addColorStop(0, kicks[kk][2] === '#a678ff' ? 'rgba(166,120,255,.65)' : 'rgba(63,230,255,.65)'); kg2.addColorStop(1, 'rgba(63,230,255,0)');
      ctx.fillStyle = kg2; ctx.beginPath(); ctx.arc(kx, ky, kr * 2.4, 0, TAU); ctx.fill();
    }

    // 아바타 (벽 사이에서 점프)
    var sc = Math.max(17, Math.min(32, Math.min(w, h) * 0.25));
    var ax = w * 0.46, ay = h * 0.60;
    PBAvatar.render(ctx, { avatar: avatar, x: ax, y: ay, scale: sc, yaw: 0.18, pitch: 0.12, outline: 'rgba(3,6,18,.55)', lineWidth: 0.85 });

    // 하늘 끝 정상 별빛 (금색)
    var gx = w * 0.52, gy = h * 0.09, gs = Math.max(6, Math.min(w, h) * 0.075);
    var gg2 = ctx.createRadialGradient(gx, gy, 0, gx, gy, gs * 2.6);
    gg2.addColorStop(0, 'rgba(255,215,106,.7)'); gg2.addColorStop(1, 'rgba(255,215,106,0)');
    ctx.fillStyle = gg2; ctx.beginPath(); ctx.arc(gx, gy, gs * 2.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    for (var st = 0; st < 8; st++) {
      var ang = st * Math.PI / 4, rad = st % 2 ? gs * 0.34 : gs * 0.8;
      ctx.lineTo(gx + Math.cos(ang) * rad, gy + Math.sin(ang) * rad);
    }
    ctx.closePath(); ctx.fill();

    var vg = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.2, w * 0.5, h * 0.5, Math.max(w, h) * 0.74);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(2,4,14,.62)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  }

  /* ---------- 🤝 둘이서 협동 오비 — 하늘 정원의 두 친구와 무게 버튼 ---------- */
  function paintTeamwork(canvas){
    var f = fitCanvas(canvas);
    if(!f) return;
    var ctx = f.ctx, w = f.w, h = f.h;
    ctx.clearRect(0, 0, w, h);

    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#16386f'); g.addColorStop(0.34, '#2c70b9'); g.addColorStop(0.60, '#77c0e8');
    g.addColorStop(0.82, '#c9e9f4'); g.addColorStop(1, '#2b4f7b');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    var sx = w * 0.80, sy = h * 0.20, sr = Math.min(w, h) * 0.115;
    var sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr * 3.8);
    sg.addColorStop(0, 'rgba(255,244,206,.70)'); sg.addColorStop(0.3, 'rgba(255,226,160,.26)'); sg.addColorStop(1, 'rgba(255,226,160,0)');
    ctx.fillStyle = sg; ctx.fillRect(sx - sr * 4, sy - sr * 4, sr * 8, sr * 8);
    ctx.fillStyle = '#fff2cd'; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill();

    var s = 33197;
    function rnd(){ s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }
    drawCloudPuff(ctx, w * 0.16, h * 0.20, w * 0.30, 'rgba(255,255,255,.60)');
    drawCloudPuff(ctx, w * 0.58, h * 0.31, w * 0.20, 'rgba(255,255,255,.42)');
    drawCloudPuff(ctx, w * 0.93, h * 0.44, w * 0.24, 'rgba(255,255,255,.34)');

    // 떠 있는 섬 (초록 윗면 + 푸른 아래 원뿔)
    function island(x, y, iw){
      var ih = iw * 0.26;
      ctx.beginPath(); ctx.moveTo(x - iw * 0.5, y + ih * 0.35); ctx.lineTo(x + iw * 0.5, y + ih * 0.35); ctx.lineTo(x + iw * 0.08, y + ih * 1.5); ctx.closePath();
      ctx.fillStyle = 'rgba(90,150,220,.72)'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(x, y, iw * 0.5, ih * 0.55, 0, 0, TAU);
      ctx.fillStyle = '#8ddf74'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(x, y - ih * 0.14, iw * 0.46, ih * 0.42, 0, 0, TAU);
      ctx.fillStyle = '#a9f08c'; ctx.fill();
    }
    island(w * 0.72, h * 0.47, w * 0.26);
    island(w * 0.28, h * 0.40, w * 0.19);
    island(w * 0.90, h * 0.60, w * 0.17);

    // 아래 발판 + 무게 버튼(분홍) + 열린 다리
    var px0 = w * 0.06, px1 = w * 0.94, py = h * 0.80;
    var pg = ctx.createLinearGradient(0, py, 0, h);
    pg.addColorStop(0, '#5fbf58'); pg.addColorStop(0.22, '#3f8f45'); pg.addColorStop(1, '#2a3f5e');
    ctx.fillStyle = pg; ctx.fillRect(px0, py, px1 - px0, h - py);
    ctx.fillStyle = '#9bf07e'; ctx.fillRect(px0, py - h * 0.02, px1 - px0, h * 0.035);
    ell(ctx, w * 0.66, py - h * 0.03, w * 0.09, h * 0.045, '#ff6fa8');
    ell(ctx, w * 0.66, py - h * 0.045, w * 0.075, h * 0.032, '#ff9cc4');
    var bg = ctx.createLinearGradient(w * 0.68, 0, w * 0.97, 0);
    bg.addColorStop(0, 'rgba(255,214,120,.95)'); bg.addColorStop(1, 'rgba(255,236,170,.9)');
    ctx.fillStyle = bg; ctx.fillRect(w * 0.72, py - h * 0.10, w * 0.24, h * 0.05);
    ctx.fillStyle = 'rgba(120,70,20,.35)';
    for(var d2 = 0; d2 < 4; d2++) ctx.fillRect(w * (0.75 + d2 * 0.055), py - h * 0.10, Math.max(1, w * 0.012), h * 0.05);

    // 두 친구 — 내 아바타와 짝꿍
    var sc = Math.max(18, Math.min(34, Math.min(w, h) * 0.25));
    var ax = w * 0.33, ay = py + 1;
    ell(ctx, ax, ay - 1, sc * 0.58, sc * 0.17, 'rgba(10,30,50,.42)');
    PBAvatar.render(ctx, { avatar: avatar, x: ax, y: ay, scale: sc, yaw: 0.34, pitch: 0.14, outline: 'rgba(10,26,48,.5)', lineWidth: 0.8 });
    var bx = w * 0.47, buddy = {};
    for(var k in avatar) buddy[k] = avatar[k];
    buddy.topColor = '#2f9fa8'; buddy.bottomColor = '#1f5f78';
    ell(ctx, bx, ay - 1, sc * 0.56, sc * 0.17, 'rgba(10,30,50,.42)');
    PBAvatar.render(ctx, { avatar: buddy, x: bx, y: ay, scale: sc, yaw: -0.30, pitch: 0.14, outline: 'rgba(10,26,48,.5)', lineWidth: 0.8 });
    // 둘을 잇는 반짝 하트
    var hx = (ax + bx) / 2, hy = ay - sc * 0.78;
    var hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, sc * 0.9);
    hg.addColorStop(0, 'rgba(255,214,120,.78)'); hg.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(hx, hy, sc * 0.9, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe27a'; ctx.font = '900 ' + Math.max(8, sc * 0.42) + 'px Pretendard, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('♥', hx, hy + sc * 0.02);

    for(var sp = 0; sp < 8; sp++){
      var tx = rnd() * w, ty = h * (0.55 + rnd() * 0.25);
      ctx.fillStyle = 'rgba(255,250,210,' + (0.3 + rnd() * 0.45).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(tx, ty, 0.8 + rnd() * 1.2, 0, TAU); ctx.fill();
    }

    var vg = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.24, w * 0.5, h * 0.5, Math.max(w, h) * 0.74);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(8,26,56,.42)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  }

  /* ---------- ⌨️ 키캡 탈출 런 — RGB 키캡 위를 달리는 스피드런 ---------- */
  function paintKeyboard(canvas){
    var f = fitCanvas(canvas);
    if(!f) return;
    var ctx = f.ctx, w = f.w, h = f.h;
    ctx.clearRect(0, 0, w, h);

    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0a0d24'); g.addColorStop(0.45, '#171338'); g.addColorStop(0.8, '#241245'); g.addColorStop(1, '#0a0a1c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    var rg = ctx.createRadialGradient(w * 0.5, h * 0.30, 0, w * 0.5, h * 0.30, w * 0.72);
    rg.addColorStop(0, 'rgba(80,110,255,.30)'); rg.addColorStop(0.5, 'rgba(170,70,230,.14)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);

    // 흐릿한 배경 키캡들
    var keysBg = [[0.08, 0.14, 0.26, 0.22], [0.40, 0.08, 0.24, 0.20], [0.72, 0.13, 0.26, 0.22]];
    for(var i = 0; i < keysBg.length; i++){
      var kb = keysBg[i];
      ctx.fillStyle = 'rgba(120,140,255,.06)';
      ctx.strokeStyle = 'rgba(150,170,255,.16)'; ctx.lineWidth = 1.2;
      var x = w * kb[0], y = h * kb[1], kw = w * kb[2], kh = h * kb[3], kr = Math.min(kw, kh) * 0.16;
      ctx.beginPath();
      if(ctx.roundRect) ctx.roundRect(x, y, kw, kh, kr); else ctx.rect(x, y, kw, kh);
      ctx.fill(); ctx.stroke();
    }

    // 키캡 3개: START(시안) · W(파랑) · A(마젠타)
    function keycap(cx, cy, kw, kh, colA, colB, colSide, label, lcol){
      var x = cx - kw / 2, y = cy - kh / 2;
      var rad = kw * 0.12;
      ctx.fillStyle = colSide;
      ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(x, y + kh * 0.14, kw, kh, rad); else ctx.rect(x, y + kh * 0.14, kw, kh); ctx.fill();
      var kg = ctx.createLinearGradient(0, y, 0, y + kh);
      kg.addColorStop(0, colA); kg.addColorStop(1, colB);
      ctx.fillStyle = kg;
      ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(x, y, kw, kh, rad); else ctx.rect(x, y, kw, kh); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.22)';
      ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(x + kw * 0.07, y + kh * 0.08, kw * 0.86, kh * 0.16, rad * 0.6); else ctx.rect(x + kw * 0.07, y + kh * 0.08, kw * 0.86, kh * 0.16); ctx.fill();
      ctx.fillStyle = lcol; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 ' + Math.round(kh * 0.44) + 'px Pretendard, sans-serif';
      ctx.fillText(label, cx, cy + kh * 0.04);
    }
    var ky = h * 0.70;
    keycap(w * 0.24, ky, w * 0.32, h * 0.26, '#c4fbff', '#4fd8f2', '#1c5d86', 'START', '#0d3550');
    keycap(w * 0.56, ky + h * 0.01, w * 0.24, h * 0.25, '#7b8cff', '#3c4cf0', '#232a94', 'W', '#e8ecff');
    keycap(w * 0.82, ky - h * 0.01, w * 0.22, h * 0.24, '#f18bff', '#c03de8', '#6d2190', 'A', '#fdf0ff');

    // RGB 언더글로우
    var lg = ctx.createLinearGradient(0, h * 0.86, 0, h);
    lg.addColorStop(0, 'rgba(90,220,255,0)'); lg.addColorStop(0.5, 'rgba(110,220,255,.32)'); lg.addColorStop(1, 'rgba(200,110,255,.42)');
    ctx.fillStyle = lg; ctx.fillRect(0, h * 0.84, w, h * 0.16);

    // 체크포인트 깃발
    ctx.strokeStyle = '#d9e4ff'; ctx.lineWidth = Math.max(1.2, w * 0.008);
    ctx.beginPath(); ctx.moveTo(w * 0.085, ky - h * 0.13); ctx.lineTo(w * 0.085, ky - h * 0.40); ctx.stroke();
    ctx.fillStyle = '#5be3f5';
    ctx.beginPath(); ctx.moveTo(w * 0.085, ky - h * 0.40); ctx.lineTo(w * 0.185, ky - h * 0.355); ctx.lineTo(w * 0.085, ky - h * 0.31); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd35a'; ctx.beginPath(); ctx.arc(w * 0.085, ky - h * 0.40, Math.max(2, w * 0.014), 0, TAU); ctx.fill();

    // START 키캡 위 달리는 아바타
    var sc = Math.max(16, Math.min(32, Math.min(w, h) * 0.235));
    var ax = w * 0.25, ay = ky - h * 0.135;
    PBAvatar.render(ctx, { avatar: avatar, x: ax, y: ay, scale: sc, yaw: 0.28, pitch: 0.14, outline: 'rgba(4,8,26,.55)', lineWidth: 0.8 });

    // 떠 있는 키 조각 · 불티
    var s = 51021;
    function rnd(){ s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }
    for(var p = 0; p < 14; p++){
      var fx = rnd() * w, fy = rnd() * h * 0.55;
      var cols = ['120,230,255', '255,150,240', '255,220,120', '170,150,255'];
      ctx.fillStyle = 'rgba(' + cols[(rnd() * cols.length) | 0] + ',' + (0.25 + rnd() * 0.55).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(fx, fy, 0.6 + rnd() * 1.4, 0, TAU); ctx.fill();
    }

    var vg = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.22, w * 0.5, h * 0.5, Math.max(w, h) * 0.74);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,4,18,.52)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  }

  /* ---------- 👗 코디 런웨이 타워 — 밝은 파스텔 라벤더·로즈골드 런웨이 ---------- */
  function paintFashion(canvas){
    var f = fitCanvas(canvas);
    if(!f) return;
    var ctx = f.ctx, w = f.w, h = f.h;
    ctx.clearRect(0, 0, w, h);

    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#b6a8f8'); g.addColorStop(0.30, '#d0b8f9'); g.addColorStop(0.52, '#f1b9e8');
    g.addColorStop(0.70, '#ffc8d5'); g.addColorStop(0.86, '#ffe4c0'); g.addColorStop(1, '#e2c0f5');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    var s = 88117;
    function rnd(){ s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }

    // 스포트라이트 빔 (밝은 장미빛)
    for(var i = 0; i < 3; i++){
      var bx = w * (0.16 + i * 0.34), ang = (i - 1) * 0.28;
      ctx.save(); ctx.translate(bx, -h * 0.04); ctx.rotate(ang);
      var bg = ctx.createLinearGradient(0, 0, 0, h * 1.15);
      bg.addColorStop(0, 'rgba(255,252,238,.42)'); bg.addColorStop(1, 'rgba(255,252,238,0)');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.moveTo(-w * 0.012, 0); ctx.lineTo(w * 0.012, 0); ctx.lineTo(w * 0.13, h * 1.15); ctx.lineTo(-w * 0.13, h * 1.15); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // 달·보석 빛무리
    var mx = w * 0.80, my = h * 0.20, mr = Math.min(w, h) * 0.10;
    var mg = ctx.createRadialGradient(mx, my, 0, mx, my, mr * 3.2);
    mg.addColorStop(0, 'rgba(255,252,240,.78)'); mg.addColorStop(0.4, 'rgba(255,226,236,.34)'); mg.addColorStop(1, 'rgba(255,226,236,0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, mr * 3.2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fffaf2'; ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();

    drawCloudPuff(ctx, w * 0.20, h * 0.26, w * 0.24, 'rgba(255,255,255,.50)');
    drawCloudPuff(ctx, w * 0.62, h * 0.36, w * 0.16, 'rgba(255,255,255,.38)');

    for(var st = 0; st < 14; st++){
      var tx = rnd() * w, ty = rnd() * h * 0.62;
      ctx.fillStyle = 'rgba(255,255,255,' + (0.35 + rnd() * 0.5).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(tx, ty, 0.6 + rnd() * 1.3, 0, TAU); ctx.fill();
    }

    // 흰 대리석 발판 (층층이 보이는 부티크 타워)
    function slab(x, y, sw, sh){
      var sg2 = ctx.createLinearGradient(0, y - sh, 0, y + sh);
      sg2.addColorStop(0, '#ffffff'); sg2.addColorStop(1, '#ffd9ee');
      ctx.fillStyle = 'rgba(140,90,190,.20)';
      ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(x - sw / 2 + 2, y + sh * 0.18, sw, sh * 1.1, sh * 0.42); else ctx.rect(x - sw / 2 + 2, y + sh * 0.18, sw, sh * 1.1); ctx.fill();
      ctx.fillStyle = sg2;
      ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(x - sw / 2, y - sh * 0.5, sw, sh * 1.1, sh * 0.42); else ctx.rect(x - sw / 2, y - sh * 0.5, sw, sh * 1.1); ctx.fill();
      ctx.fillStyle = 'rgba(255,217,138,.95)';
      ctx.fillRect(x - sw / 2, y + sh * 0.52, sw, Math.max(1.5, sh * 0.16));
    }
    slab(w * 0.78, h * 0.50, w * 0.28, h * 0.085);
    slab(w * 0.22, h * 0.60, w * 0.24, h * 0.08);
    slab(w * 0.50, h * 0.80, w * 0.92, h * 0.11);
    // 런웨이 (분홍 카펫)
    var cg = ctx.createLinearGradient(0, h * 0.74, 0, h * 0.86);
    cg.addColorStop(0, '#ffc2dd'); cg.addColorStop(1, '#ff9cc6');
    ctx.fillStyle = cg; ctx.fillRect(w * 0.30, h * 0.745, w * 0.40, h * 0.075);

    // 무대 위 아바타
    var sc = Math.max(18, Math.min(35, Math.min(w, h) * 0.27));
    var ax = w * 0.50, ay = h * 0.80;
    ell(ctx, ax, ay - 1, sc * 0.62, sc * 0.18, 'rgba(150,90,190,.30)');
    PBAvatar.render(ctx, { avatar: avatar, x: ax, y: ay, scale: sc, yaw: 0.24, pitch: 0.14, outline: 'rgba(86,40,120,.42)', lineWidth: 0.8 });

    // 반짝이
    for(var sp = 0; sp < 9; sp++){
      var px = w * (0.12 + rnd() * 0.78), py = h * (0.16 + rnd() * 0.56);
      var r2 = Math.max(1.6, Math.min(w, h) * 0.012) * (0.6 + rnd());
      ctx.fillStyle = sp % 3 === 0 ? 'rgba(255,224,140,.95)' : 'rgba(255,255,255,.92)';
      ctx.beginPath();
      for(var q = 0; q < 8; q++){ var a2 = q * Math.PI / 4, rr = q % 2 ? r2 * 0.36 : r2; ctx.lineTo(px + Math.cos(a2) * rr, py + Math.sin(a2) * rr); }
      ctx.closePath(); ctx.fill();
    }

    var vg = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.26, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(110,60,160,.20)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  }

  function paintMini(c, cols, ico) {
    var f = fitCanvas(c); if (!f) return; var ctx = f.ctx, w = f.w, h = f.h; ctx.clearRect(0,0,w,h);
    var g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, cols[0]); g.addColorStop(1, cols[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.globalAlpha = .18; ctx.fillStyle = '#fff';
    for (var i = 0; i < 22; i++) { ctx.beginPath(); ctx.arc((i * 67) % w, (i * 41) % h, 2 + (i % 3), 0, TAU); ctx.fill(); }
    ctx.restore();
    ctx.font = Math.round(Math.min(w, h) * 0.52) + 'px sans-serif'; ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 18;
    ctx.fillText(ico, w / 2, h * 0.68);
    var sc = Math.max(16, Math.min(30, Math.min(w, h) * 0.24));
    PBAvatar.render(ctx, { avatar: avatar, x: w * 0.78, y: h * 0.84, scale: sc, yaw: 0.24, pitch: 0.14, outline: 'rgba(0,0,0,.4)', lineWidth: 0.8 });
  }
  var ART = { forest: paintForest, obby: paintObby, prison: paintPrison, rage: paintRage, wallhop: paintWallhop, teamwork: paintTeamwork, keyboard: paintKeyboard, fashion: paintFashion,
    treasure: function(c){ paintMini(c, ['#0e3a5c','#b45309'], '🏝️'); },
    haunted: function(c){ paintMini(c, ['#14102a','#3b2a63'], '👻'); },
    snowball: function(c){ paintMini(c, ['#274b73','#93c5fd'], '⛄'); },
    racing: function(c){ paintMini(c, ['#1b2a52','#7c3aed'], '🏎️'); },
    pizza: function(c){ paintMini(c, ['#4a2410','#b45309'], '🍕'); },
    fishing: function(c){ paintMini(c, ['#2b1e4f','#ea580c'], '🎣'); },
    zombie: function(c){ paintMini(c, ['#0b1026','#365314'], '🧟'); },
    mine: function(c){ paintMini(c, ['#1c1410','#b45309'], '⛏️'); },
    rhythm: function(c){ paintMini(c, ['#1e1033','#db2777'], '🎵'); },
    soccer: function(c){ paintMini(c, ['#052e16','#16a34a'], '⚽'); },
    defense: function(c){ paintMini(c, ['#0f2a1d','#0ea5e9'], '🏰'); },
    meteor: function(c){ paintMini(c, ['#050816','#7c2d12'], '☄️'); },
    burger: function(c){ paintMini(c, ['#2b1608','#ea580c'], '🍔'); },
    archery: function(c){ paintMini(c, ['#0c2d48','#16a34a'], '🏹'); },
    lighthouse: function(c){ paintMini(c, ['#050b1e','#b91c1c'], '🗼'); },
    icerace: function(c){ paintMini(c, ['#04182e','#0ea5e9'], '⛸️'); },
    subway: function(c){ paintMini(c, ['#05070f','#b45309'], '🚇'); },
    busdrive: function(c){ paintMini(c, ['#04060f','#0e7490'], '🚌'); },
    subescape: function(c){ paintMini(c, ['#02121f','#0e7490'], '🛟'); },
    crane: function(c){ paintMini(c, ['#05070f','#b45309'], '🏗️'); },
    desert: function(c){ paintMini(c, ['#1c0f06','#b45309'], '🏺'); },
    glider: function(c){ paintMini(c, ['#1e1b4b','#ea580c'], '🪂'); },
    schooltower: function(c){ paintMini(c, ['#7dd3fc','#22c55e'], '🏫'); },
    rival: function(c){ paintMini(c, ['#38bdf8','#f472b6'], '⚔️'); },
    noobtower: function(c){ paintMini(c, ['#ffc4e1','#bae6fd'], '🌈'); },
    ingingtower: function(c){ paintMini(c, ['#f5d0fe','#99f6e4'], '💫'); } };
  function paintDetailArt() {
    var c = $('detailArt');
    if (!c || !detailGame) return;
    var fn = ART[detailGame];
    if (fn) fn(c);
  }
  function redrawAllArt() {
    for (var id in ART) {
      if (!ART.hasOwnProperty(id)) continue;
      var nodes = document.querySelectorAll('canvas.art-' + id);
      for (var i = 0; i < nodes.length; i++) ART[id](nodes[i]);
    }
    if (detailGame && $('detailModal').classList.contains('show')) paintDetailArt();
  }

  /* ============================================================
     GAME TILES / DISCOVER
     ============================================================ */
  function makeTile(game) {
    var el = document.createElement('button');
    el.type = 'button'; el.className = 'game-tile'; el.dataset.game = game.id;
    el.setAttribute('aria-label', game.title + ' 게임 정보 보기');
    var art = document.createElement('div'); art.className = 'tile-art';
    var cv = document.createElement('canvas'); cv.className = 'art-' + game.art; cv.setAttribute('aria-hidden', 'true');
    art.appendChild(cv);
    var rb = document.createElement('span'); rb.className = 'tile-rec'; rb.hidden = true;
    art.appendChild(rb);
    var info = document.createElement('div'); info.className = 'tile-info';
    info.innerHTML = '<div class="tile-title-row"><span class="tile-emoji">' + game.emoji + '</span><h3>' + escHtml(game.title) + '</h3></div>'
      + '<div class="tile-meta"><span class="genre-chip">' + escHtml(game.genreLabel) + '</span><span class="tile-rating">' + game.rating + '</span></div>'
      + '<p class="tile-desc">' + escHtml(game.desc) + '</p>'
      + '<div class="tile-cta"><span>게임 정보 보기</span><span class="arrow">›</span></div>';
    el.appendChild(art); el.appendChild(info);
    bindTap(el, function () { openDetail(game.id); });
    return el;
  }

  function renderHomeGrid() {
    var wrap = $('homeGrid');
    wrap.innerHTML = '';
    GAME_LIST.forEach(function (g) { wrap.appendChild(makeTile(g)); });
  }

  function renderFilterChips() {
    var wrap = $('filterChips');
    wrap.innerHTML = '';
    filterButtons = [];
    FILTERS.forEach(function (fl) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'filter-chip'; b.dataset.filter = fl.id; b.textContent = fl.label;
      b.setAttribute('role', 'tab');
      b.classList.toggle('on', activeFilter === fl.id);
      bindTap(b, function () {
        if (activeFilter === fl.id) return;
        activeFilter = fl.id;
        filterButtons.forEach(function (f) { f.el.classList.toggle('on', f.id === activeFilter); });
        renderDiscoverGrid();
        requestAnimationFrame(redrawAllArt);
      });
      wrap.appendChild(b);
      filterButtons.push({ el: b, id: fl.id });
    });
  }

  function filteredGames() {
    return GAME_LIST.filter(function (g) {
      if (FILTER_GENRE[activeFilter] && g.genre !== FILTER_GENRE[activeFilter]) return false;
      if (searchQuery) {
        var hay = (g.title + ' ' + g.genreLabel + ' ' + g.descShort + ' ' + g.desc).toLowerCase();
        if (hay.indexOf(searchQuery) < 0) return false;
      }
      return true;
    });
  }

  function renderDiscoverGrid() {
    var wrap = $('discoverGrid');
    wrap.innerHTML = '';
    var list = filteredGames();
    if (!list.length) {
      var em = document.createElement('div');
      em.className = 'empty-state';
      em.innerHTML = '<b>🔍</b><span>찾는 게임이 없어요. 다른 검색어나 분류를 골라 보세요.</span>';
      wrap.appendChild(em);
      return;
    }
    list.forEach(function (g) { wrap.appendChild(makeTile(g)); });
    requestAnimationFrame(redrawAllArt);
  }

  /* ============================================================
     GAME DETAIL MODAL
     ============================================================ */
  function fmtTime(ms) {
    var t = Math.max(0, ms || 0);
    var m = Math.floor(t / 60000), s = Math.floor((t % 60000) / 1000), d = Math.floor((t % 1000) / 100);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + d;
  }
  function readRecords() {
    var rec = {
      forestBest: 0, obbyBest: 0, prisonBestMs: null, rageFloor: 0, rageBestMs: null, wallhopBest: 0,
      teamworkBestMs: null, keyboardBestMs: null, fashionScore: 0, fashionGrade: ''
    };
    try {
      rec.forestBest = parseInt(localStorage.getItem('f99_best_night') || '0', 10) || 0;
      rec.obbyBest = parseInt(localStorage.getItem('obby_inf_best') || '0', 10) || 0;
      var p = parseInt(localStorage.getItem('pb_prison_best') || '', 10);
      if (!isNaN(p) && p > 0) rec.prisonBestMs = p;
      try {
        var rb = JSON.parse(localStorage.getItem('pb_rage_best') || 'null');
        if (rb && typeof rb === 'object') {
          rec.rageFloor = parseInt(rb.bestFloor || '0', 10) || 0;
          if (typeof rb.bestMs === 'number' && rb.bestMs > 0) rec.rageBestMs = rb.bestMs;
        }
      } catch (e2) {}
      var w = parseFloat(localStorage.getItem('pb_wallhop_best') || '');
      if (isFinite(w) && w > 0) rec.wallhopBest = w;
      var tw = parseFloat(localStorage.getItem('pb_teamwork_best') || '');
      if (isFinite(tw) && tw > 0) rec.teamworkBestMs = Math.round(tw);
      var kb = parseFloat(localStorage.getItem('pb_keyboard_best') || '');
      if (isFinite(kb) && kb > 0) rec.keyboardBestMs = Math.round(kb * 1000);
      try {
        var fb = JSON.parse(localStorage.getItem('pb_fashion_best') || 'null');
        if (fb && typeof fb === 'object' && isFinite(fb.score) && fb.score > 0) {
          rec.fashionScore = Math.round(fb.score);
          rec.fashionGrade = typeof fb.grade === 'string' ? fb.grade : '';
        }
      } catch (e3) {}
    } catch (e) {}
    return rec;
  }
  function fmtMeters(m) { return (Math.round(m * 10) / 10).toFixed(1) + 'm'; }
  function recordShort(id, rec) {
    if (id === 'forest') return rec.forestBest > 0 ? '🏆 ' + rec.forestBest + '일' : '';
    if (id === 'obby') return rec.obbyBest > 0 ? '🏆 ' + rec.obbyBest + '층' : '';
    if (id === 'prison') return rec.prisonBestMs ? '🏆 ' + fmtTime(rec.prisonBestMs) : '';
    if (id === 'rage') return rec.rageFloor > 0 ? '🏆 ' + rec.rageFloor + '층' : '';
    if (id === 'wallhop') return rec.wallhopBest > 0 ? '🏆 ' + fmtMeters(rec.wallhopBest) : '';
    if (id === 'teamwork') return rec.teamworkBestMs ? '🏆 ' + fmtTime(rec.teamworkBestMs) : '';
    if (id === 'keyboard') return rec.keyboardBestMs ? '🏆 ' + fmtTime(rec.keyboardBestMs) : '';
    if (id === 'fashion') return rec.fashionScore > 0 ? '🏆 ' + rec.fashionScore + '점' : '';
    try { var mb = parseInt(localStorage.getItem('pb_mini_' + id) || '0', 10) || 0; if (mb > 0) return '🏆 ' + mb + '점'; } catch (e) {}
    return '';
  }
  function refreshRecords() {
    var rec = readRecords();
    if ($('recForestBest')) $('recForestBest').textContent = rec.forestBest > 0 ? rec.forestBest + '일' : '기록 없음';
    if ($('recObbyBest')) $('recObbyBest').textContent = rec.obbyBest > 0 ? rec.obbyBest + '층' : '기록 없음';
    if ($('recPrisonBest')) $('recPrisonBest').textContent = rec.prisonBestMs ? fmtTime(rec.prisonBestMs) : '기록 없음';
    if ($('recRageBest')) $('recRageBest').textContent = rec.rageFloor > 0 ? rec.rageFloor + '/24층' : '기록 없음';
    if ($('recWallhopBest')) $('recWallhopBest').textContent = rec.wallhopBest > 0 ? fmtMeters(rec.wallhopBest) : '기록 없음';
    if ($('recTeamworkBest')) $('recTeamworkBest').textContent = rec.teamworkBestMs ? fmtTime(rec.teamworkBestMs) : '기록 없음';
    if ($('recKeyboardBest')) $('recKeyboardBest').textContent = rec.keyboardBestMs ? fmtTime(rec.keyboardBestMs) : '기록 없음';
    if ($('recFashionBest')) $('recFashionBest').textContent = rec.fashionScore > 0 ? rec.fashionScore + '점' : '기록 없음';
    var tiles = document.querySelectorAll('.game-tile');
    for (var i = 0; i < tiles.length; i++) {
      var gid = tiles[i].dataset.game;
      var badge = tiles[i].querySelector('.tile-rec');
      if (!badge) continue;
      var txt = recordShort(gid, rec);
      badge.textContent = txt;
      badge.hidden = !txt;
    }
  }
  function openDetail(id) {
    var g = GAMES[id];
    if (!g) return;
    autoFullscreen();
    detailGame = id;
    var rec = readRecords();
    $('detailTitle').textContent = g.title;
    $('detailGenre').textContent = g.genreLabel;
    $('detailRating').textContent = g.rating;
    $('detailDesc').textContent = g.desc;
    $('detailDiff').textContent = g.difficulty;
    var s1l = '', s1 = '-', s2l = '', s2 = '-';
    if (id === 'forest') {
      s1l = '최고 밤'; s1 = rec.forestBest > 0 ? rec.forestBest + '일' : '-';
      s2l = '목표'; s2 = '99밤';
    } else if (id === 'obby') {
      s1l = '최고 층'; s1 = rec.obbyBest > 0 ? rec.obbyBest + '층' : '-';
      s2l = '체크포인트'; s2 = '10층마다';
    } else if (id === 'prison') {
      s1l = '최고 탈출 기록'; s1 = rec.prisonBestMs ? fmtTime(rec.prisonBestMs) : '-';
      s2l = '코스'; s2 = '25스테이지';
    } else if (id === 'rage') {
      s1l = '최고 층'; s1 = rec.rageFloor > 0 ? rec.rageFloor + '/24' : '-';
      s2l = '최고 기록'; s2 = rec.rageBestMs ? fmtTime(rec.rageBestMs) : '-';
    } else if (id === 'wallhop') {
      s1l = '최고 높이'; s1 = rec.wallhopBest > 0 ? fmtMeters(rec.wallhopBest) : '-';
      s2l = '정상'; s2 = '100m';
    } else if (id === 'teamwork') {
      s1l = '최고 클리어 기록'; s1 = rec.teamworkBestMs ? fmtTime(rec.teamworkBestMs) : '-';
      s2l = '스테이지'; s2 = '16개';
    } else if (id === 'keyboard') {
      s1l = '최고 기록'; s1 = rec.keyboardBestMs ? fmtTime(rec.keyboardBestMs) : '-';
      s2l = '스테이지'; s2 = '24개';
    } else if (id === 'fashion') {
      s1l = '최고 점수'; s1 = rec.fashionScore > 0 ? rec.fashionScore + '점' : '-';
      s2l = '등급'; s2 = rec.fashionGrade || '-';
    } else {
      var mb = 0;
      try { mb = parseInt(localStorage.getItem('pb_mini_' + id) || '0', 10) || 0; } catch (e) {}
      s1l = '최고 점수'; s1 = mb > 0 ? mb + '점' : '-';
      s2l = '종류'; s2 = g.genreLabel;
    }
    $('detailStat1Label').textContent = s1l;
    $('detailStat1').textContent = s1;
    $('detailStat2Label').textContent = s2l;
    $('detailStat2').textContent = s2;
    var modal = $('detailModal');
    modal.classList.add('show');
    modal.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(paintDetailArt);
  }
  function closeDetail() {
    var modal = $('detailModal');
    modal.classList.remove('show');
    modal.setAttribute('aria-hidden', 'true');
    detailGame = null;
  }

  /* ============================================================
     AVATAR EDITOR
     ============================================================ */
  function presetMatches(p) {
    return JSON.stringify(PBAvatar.normalize(avatar)) === JSON.stringify(PBAvatar.normalize(p.avatar));
  }
  function updatePresetUI() {
    presetButtons.forEach(function (b) { b.el.classList.toggle('on', presetMatches(b.preset)); });
  }
  function applyPreset(p) {
    avatar = PBAvatar.save(p.avatar);
    updatePresetUI();
    updateSwatchSelection();
    itemCards.forEach(function (ic) { ic.el.classList.toggle('on', avatar[ic.cat.key] === ic.item.id); });
    redrawItemThumbs();
    redrawAllArt();
    showToast(p.name + ' 프리셋을 적용했어요!');
  }
  function renderPresets() {
    var wrap = $('presetBar');
    if (!wrap) return;
    wrap.innerHTML = '';
    presetButtons = [];
    PRESETS.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'preset-chip'; b.dataset.preset = p.id;
      b.title = '무료 프리셋 · ' + p.name;
      b.setAttribute('aria-label', '무료 프리셋 ' + p.name);
      b.innerHTML = '<span class="p-emoji">' + p.emoji + '</span><span class="p-name">' + escHtml(p.name) + '</span><span class="p-dot" aria-hidden="true"></span>';
      bindTap(b, function () { applyPreset(p); });
      wrap.appendChild(b);
      presetButtons.push({ el: b, preset: p });
    });
    updatePresetUI();
  }

  function renderCatTabs() {
    var wrap = $('catTabs');
    if (!wrap) return;
    wrap.innerHTML = '';
    tabButtons = [];
    CATS.forEach(function (cat) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'cat-tab'; b.dataset.cat = cat.key;
      var g = document.createElement('span'); g.className = 'glyph'; g.textContent = cat.glyph;
      var lb = document.createElement('span'); lb.className = 'lbl'; lb.textContent = cat.label;
      b.appendChild(g); b.appendChild(lb);
      bindTap(b, function () { selectCat(cat.key); });
      wrap.appendChild(b);
      tabButtons.push({ el: b, key: cat.key });
    });
    updateCatActive();
  }
  function updateCatActive() {
    tabButtons.forEach(function (t) { t.el.classList.toggle('active', t.key === activeCat); });
  }
  function selectCat(key) {
    if (activeCat === key) return;
    activeCat = key;
    updateCatActive();
    buildItemsPanel();
  }
  function updateSwatchSelection() {
    var cat = CAT_MAP[activeCat];
    if (!cat || !cat.colorKey) return;
    swatchButtons.forEach(function (s) { s.el.classList.toggle('on', avatar[cat.colorKey] === s.id); });
  }

  function gridColsFor(count) {
    if (ORIENT.w <= 560) return 3;
    if (count === 13) return 7;
    if (count <= 8) return count;
    return 6;
  }

  function buildItemsPanel() {
    var cat = CAT_MAP[activeCat];
    if (!cat) return;
    $('catTitle').textContent = cat.label;

    var colorRow = $('colorRow'), sw = $('swatches');
    swatchButtons = [];
    if (cat.colorKey) {
      colorRow.classList.remove('off');
      $('colorLabel').textContent = cat.colorLabel;
      sw.innerHTML = '';
      cat.colors.forEach(function (c) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'swatch'; b.dataset.color = c.id;
        b.style.setProperty('--sw-c', c.id);
        b.setAttribute('aria-label', c.name);
        b.title = c.name;
        bindTap(b, function () {
          if (avatar[cat.colorKey] === c.id) return;
          avatar[cat.colorKey] = c.id;
          applyAvatarChange();
        });
        sw.appendChild(b);
        swatchButtons.push({ el: b, id: c.id });
      });
      updateSwatchSelection();
    } else {
      colorRow.classList.add('off');
      sw.innerHTML = '';
    }

    var grid = $('itemGrid');
    grid.innerHTML = '';
    itemCards = [];
    var cols = gridColsFor(cat.items.length);
    var rows = Math.ceil(cat.items.length / cols);
    grid.style.gridTemplateColumns = 'repeat(' + cols + ',minmax(0,1fr))';
    grid.style.setProperty('--rows', rows);
    if (ORIENT.w <= 560) grid.style.gridTemplateRows = '';
    else grid.style.gridTemplateRows = 'repeat(' + rows + ',minmax(0,1fr))';

    cat.items.forEach(function (item) {
      var card = document.createElement('button');
      card.type = 'button'; card.className = 'item-card'; card.dataset.item = item.id;
      var chk = document.createElement('span'); chk.className = 'pick-check'; chk.textContent = '✓';
      var fc = document.createElement('span'); fc.className = 'free-chip'; fc.textContent = '무료';
      var tw = document.createElement('div'); tw.className = 'thumb-wrap';
      var cv = document.createElement('canvas');
      tw.appendChild(cv);
      var nm = document.createElement('span'); nm.className = 'item-name'; nm.textContent = item.name;
      card.appendChild(chk); card.appendChild(fc); card.appendChild(tw); card.appendChild(nm);
      bindTap(card, function () { selectItem(cat, item); });
      grid.appendChild(card);
      itemCards.push({ el: card, canvas: cv, item: item, cat: cat });
      card.classList.toggle('on', avatar[cat.key] === item.id);
    });
    requestAnimationFrame(redrawItemThumbs);
  }

  function selectItem(cat, item) {
    if (avatar[cat.key] === item.id) return;
    avatar[cat.key] = item.id;
    if (cat.key === 'acc') avatar.acc2 = 'none';
    applyAvatarChange();
  }

  function applyAvatarChange() {
    avatar = PBAvatar.save(avatar);
    updatePresetUI();
    updateSwatchSelection();
    itemCards.forEach(function (ic) { ic.el.classList.toggle('on', avatar[ic.cat.key] === ic.item.id); });
    redrawItemThumbs();
    redrawAllArt();
  }

  function drawItemThumb(canvas, cat, item) {
    var f = fitCanvas(canvas);
    if (!f) return;
    var ctx = f.ctx, w = f.w, h = f.h;
    ctx.clearRect(0, 0, w, h);
    var temp = {};
    for (var k in avatar) temp[k] = avatar[k];
    temp[cat.key] = item.id;
    // keep item thumbnails clean: only the acc category previews accessories
    if (cat.key !== 'acc') { temp.acc = 'none'; temp.acc2 = 'none'; }

    var bg = ctx.createRadialGradient(w * 0.5, h * 0.52, 2, w * 0.5, h * 0.52, Math.max(w, h) * 0.60);
    bg.addColorStop(0, 'rgba(255,255,255,.075)'); bg.addColorStop(0.7, 'rgba(255,255,255,.02)'); bg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    var key = cat.key;
    var sc, feet, yaw, pitch = 0.12, showShadow = false;
    if (key === 'hair' || key === 'face' || key === 'acc') {
      if (key === 'face') sc = Math.min(w / 0.86, h / 1.28);
      else if (key === 'hair') sc = Math.min(w / 1.72, h / 1.70);
      else sc = Math.min(w / 2.25, h / 1.60);
      feet = h * 0.50 + 1.62 * sc;
      yaw = key === 'face' ? 0.04 : (key === 'hair' ? 0.26 : 0.42);
      pitch = key === 'face' ? 0.08 : 0.11;
    } else {
      yaw = key === 'shoes' ? 0.42 : (key === 'bottom' ? 0.34 : 0.32);
      if (key === 'bottom') sc = Math.min(w / 2.3, h / 1.36);
      else if (key === 'shoes') sc = Math.min(w / 2.2, h / 1.02);
      else if (key === 'top') sc = Math.min(w / 2.3, h / 2.06);
      else sc = Math.min(w / 2.3, h / 2.04);
      feet = Math.min(h * 0.985, h * 0.5 + 1.035 * sc);
      showShadow = true;
    }
    if (showShadow) ell(ctx, w * 0.5, feet - 1, sc * 0.58, sc * 0.15, 'rgba(0,0,0,.42)');
    PBAvatar.render(ctx, { avatar: temp, x: w * 0.5, y: feet, scale: sc, yaw: yaw, pitch: pitch, aura: false, sparkle: false, outline: 'rgba(4,5,9,.40)', lineWidth: Math.max(0.6, sc * 0.015) });
  }

  function redrawItemThumbs() {
    for (var i = 0; i < itemCards.length; i++) {
      drawItemThumb(itemCards[i].canvas, itemCards[i].cat, itemCards[i].item);
    }
  }

  /* ============================================================
     TABS / GREETING / NICKNAME
     ============================================================ */
  function updateGreet() {
    var el = $('greetName');
    if (el) el.textContent = nickname || '플레이어';
  }
  function switchTab(tab) {
    if (tab !== 'home' && tab !== 'discover' && tab !== 'avatar' && tab !== 'more') return;
    activeTab = tab;
    $('app').dataset.tab = tab;
    var panels = document.querySelectorAll('.tab-panel');
    for (var i = 0; i < panels.length; i++) panels[i].classList.toggle('active', panels[i].id === 'tab-' + tab);
    navButtons.forEach(function (b) { b.classList.toggle('active', b.dataset.tab === tab); });
    if (tab === 'avatar') {
      updatePresetUI();
      updateCatActive();
      buildItemsPanel();
      requestAnimationFrame(function () { redrawItemThumbs(); });
    } else if (tab === 'discover') {
      renderDiscoverGrid();
      requestAnimationFrame(redrawAllArt);
    } else if (tab === 'more') {
      refreshRecords();
    } else if (tab === 'home') {
      updateGreet();
      requestAnimationFrame(redrawAllArt);
    }
  }

  /* ============================================================
     FRIENDS / MULTIPLAYER — pb-net.js (PBNet) + pb-net-ui.js (PBNetUI)
     불러오기만 하면 외부 요청 0건 · 사용자가 친구/방을 열 때에만 PeerJS 로드
     ============================================================ */
  function netAvailable() { return !!(window.PBNet && window.PBNetUI); }
  function netOpts(gameId, extra) {
    var known = !!(gameId && GAMES[gameId]);
    var o = {
      gameId: (gameId || 'hub'),
      gameName: known ? GAMES[gameId].title : '짭블록스',
      avatar: avatar,
      name: nickname,
      onStart: handleNetStart
    };
    if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) o[k] = extra[k];
    return o;
  }
  /* ---------- 같은 곳 같이 들어가기 (방 연결 시 자동 입장 + 이동 따라가기) ---------- */
  var suppressPlaceSend = false;
  function myPlace() { return currentGame || detailGame || null; }
  function sendPlace(game) {
    if (suppressPlaceSend) return;
    try {
      if (window.PBNet && PBNet.isConnected()) PBNet.send({ type: 'pb_place', game: (game && GAMES[game]) ? game : null });
    } catch (e) {}
  }
  function goToPlace(game, fromFriend) {
    var target = (game && GAMES[game]) ? game : null;
    if (!target) { if (currentGame) { suppressPlaceSend = true; exitGame(); suppressPlaceSend = false; } return; }
    if (currentGame === target) return;
    suppressPlaceSend = true;
    try {
      if (currentGame) exitGame();
      closeDetail();
      enterGame(target);
    } finally { suppressPlaceSend = false; }
    if (currentGame !== target) {
      // 로딩 중이라 못 들어갔으면 잠시 뒤 다시 시도
      setTimeout(function () {
        try { if (window.PBNet && PBNet.isConnected()) goToPlace(target, fromFriend); } catch (e) {}
      }, 400);
      return;
    }
    if (fromFriend) showToast('🤝 친구와 같은 게임으로 이동했어!');
  }
  function handleNetStart(info) {
    // 방이 만들어진 게임(info.gameId)으로 둘 다 자동 입장. 허브 방이면 방장이 게임 고를 때 따라간다.
    var game = (info && info.gameId && GAMES[info.gameId]) ? info.gameId : ((info && info.role === 'host') ? myPlace() : null);
    if (game) goToPlace(game, false);
    sendPlace(myPlace());
  }
  function openFriends() {
    if (!netAvailable()) { showToast('친구 기능을 불러오지 못했어요.'); return; }
    try { PBNetUI.open(netOpts('hub', { view: 'friends' })); }
    catch (e) { showToast('오류: ' + String((e && e.message) || e).slice(0, 60)); }
  }
  function openGameMulti(gameId) {
    if (!netAvailable()) { showToast('친구 기능을 불러오지 못했어요.'); return; }
    var gid = (gameId && GAMES[gameId]) ? gameId : 'hub';
    try { PBNetUI.open(netOpts(gid, { view: 'menu' })); }
    catch (e) { showToast('오류: ' + String((e && e.message) || e).slice(0, 60)); }
  }

  /* URL 처리 — ?addfriend=태그&name=이름 (1탭 친구 추가) · ?game=게임&room=4자리 (초대 링크 → 게임 모달 + 자동 입장) */
  var netPendingInvite = null;
  function handleNetUrl() {
    if (!netAvailable()) return;
    var added = null;
    try { added = PBNet.consumeUrlAddFriend(); } catch (e) {}
    if (added && added.ok && added.friend) {
      showToast('👥 친구 추가됨: ' + added.friend.name + ' (#' + added.friend.tag + ')');
    } else if (added && added.reason === 'self') {
      showToast('그건 내 친구 태그야!');
    }
    var inv = null;
    try { inv = PBNet.getUrlInvite(); } catch (e) {}
    if (inv && inv.game && inv.room) {
      netPendingInvite = inv;
      var openInv = function () {
        if (!netAvailable()) return;
        try { PBNetUI.open(netOpts(inv.game, { view: 'menu', autoJoin: inv.room })); } catch (e) {}
      };
      if (GAMES[inv.game]) { openDetail(inv.game); setTimeout(openInv, 260); }
      else openInv();
    }
  }

  /* ============================================================
     GAME IFRAME FLOW
     ============================================================ */
  var GAME_LOAD_TITLES = { forest: '🌲 숲속 99밤', schooltower: '🏫 난이도별 학교 타워', rival: '⚔️ 아레나 라이벌 1:1', noobtower: '🌈 초보를 위한 타워', ingingtower: '💫 잉잉(inging) 타워', obby: '☁️ 스카이 오비', prison: '🚨 보안관 감옥 탈출', rage: '😈 함정 지옥 타워', wallhop: '🧗 벽점프 타워', teamwork: '🤝 둘이서 협동 오비', keyboard: '⌨️ 키캡 탈출 런', fashion: '👗 코디 런웨이 타워', treasure: '🏝️ 보물섬 대모험', haunted: '👻 유령 저택 탈출', snowball: '⛄ 눈싸움 아레나', racing: '🏎️ 블록 카트 레이싱', pizza: '🍕 피자 가게 타이쿤', fishing: '🎣 황혼 호수 낚시', zombie: '🧟 네온 좀비 웨이브', mine: '⛏️ 황금 광산 파기', rhythm: '🎵 네온 비트 스테이지', soccer: '⚽ 챔피언 축구 슛', defense: '🏰 크리스탈 타워 디펜스', meteor: '☄️ 운석 폭풍 서바이벌', burger: '🍔 스카이 버거 타워', archery: '🏹 명궁 양궁 챌린지', lighthouse: '🗼 폭풍우 등대 지키기', icerace: '⛸️ 얼음 호수 스피드 레이싱', subway: '🚇 심야 지하철 막차 러너', glider: '🪂 하늘섬 글라이더 챌린지', busdrive: '🚌 심야 버스 막차 운전', subescape: '🛟 심해 잠수함 탈출', crane: '🏗️ 고층 공사장 크레인', desert: '🏺 사막 모래폭풍 유적' };
  function targetOrigin() { return (location.origin && location.origin !== 'null') ? location.origin : '*'; }
  function postToFrame(msg) {
    var frame = $('gameFrame');
    if (!frame || !frame.contentWindow) return;
    try { frame.contentWindow.postMessage(msg, targetOrigin()); } catch (e) {}
  }
  function sendAvatarToFrame() { postToFrame({ type: 'pb_avatar', avatar: avatar }); }
  function sendOrientToFrame() { postToFrame({ type: 'pb_orient', mode: orientPref || 'land' }); }

  /* ---------- 친구 실시간 멀티 브리지 (PBNet ↔ 게임 iframe postMessage) ---------- */
  function netStatePayload() {
    var out = { type: 'pb_net_state', connected: false, role: '', partnerName: '' };
    try {
      if (window.PBNet) {
        out.connected = !!PBNet.isConnected();
        var st = PBNet.getState();
        out.role = st.role || '';
        out.partnerName = (st.partner && st.partner.name) || '';
      }
    } catch (e) {}
    return out;
  }
  function sendNetStateToFrame() { postToFrame(netStatePayload()); }
  function wireNetBridge() {
    if (!window.PBNet) return;
    try {
      PBNet.on('connected', function (peer) {
        postToFrame(netStatePayload());
        showToast('🟢 ' + ((peer && peer.name) || '친구') + '와 연결됐어!');
        var st = PBNet.getState();
        if (st.role === 'host') sendPlace(myPlace());
        else { try { PBNet.send({ type: 'pb_place_req' }); } catch (e) {} }
      });
      PBNet.on('disconnect', function () { postToFrame(netStatePayload()); });
      PBNet.on('message', function (msg) {
        if (msg && msg.type === 'pb_place') { goToPlace(msg.game, true); return; }
        if (msg && msg.type === 'pb_place_req') { sendPlace(myPlace()); return; }
        if (currentGame) postToFrame({ type: 'pb_net_msg', msg: msg });
      });
    } catch (e) {}
  }
  function applySavedAvatar(raw) {
    if (!raw) return false;
    avatar = PBAvatar.save(PBAvatar.normalize(raw));
    updatePresetUI(); updateSwatchSelection();
    itemCards.forEach(function (ic) { ic.el.classList.toggle('on', avatar[ic.cat.key] === ic.item.id); });
    redrawItemThumbs();
    redrawAllArt();
    return true;
  }

  /* 미니앱 패키지는 폴더에 .html 을 넣지 못하므로, 게임 페이지 템플릿(page.js)을
     srcdoc iframe으로 불러오고 자산은 games/<game>/... 경로로 직접 불러온다. */
  function buildGamePage(game) {
    var pages = window.__PB_GAME_PAGES || {};
    var tpl = pages[game];
    if (!tpl) return '';
    var mode = orientPref === 'port' ? 'port' : 'land';
    var inject = '<script>window.__pbGameOrient=' + JSON.stringify(mode) + ';<\/script>';
    var html = tpl.replace(/<head>/i, '<head>' + inject);
    if (game !== 'teamwork' && game !== 'forest') {
      var friendScript = '<script>(function(){var me={x:.5,y:.72},fr=null,name="친구",conn=false,el=null,bar=null;'
        +'function ensure(){if(el)return;el=document.createElement("div");el.style.cssText="position:fixed;z-index:9999;pointer-events:none;text-align:center;transform:translate(-50%,-100%);display:none";'
        +'el.innerHTML="<div style=\\"background:rgba(0,0,0,.55);color:#fff;font:700 12px sans-serif;padding:2px 8px;border-radius:999px\\"></div><div style=\\"font-size:42px;line-height:1\\">🧑</div>";document.body.appendChild(el);'
        +'bar=document.createElement("div");bar.style.cssText="position:fixed;z-index:9999;left:50%;top:8px;transform:translateX(-50%);background:rgba(0,120,60,.9);color:#fff;font:700 13px sans-serif;padding:6px 14px;border-radius:999px;pointer-events:none;display:none";document.body.appendChild(bar);}'
        +'function send(m){try{parent.postMessage({type:"pb_net_send",msg:m},"*")}catch(e){}}'
        +'addEventListener("message",function(e){var d=e.data;if(!d)return;ensure();'
        +'if(d.type==="pb_net_state"){conn=!!d.connected;name=d.partnerName||name;bar.style.display=conn?"block":"none";bar.textContent="🤝 "+name+"와 같이 하는 중";if(conn)send({type:"pb_friend_pos",x:me.x,y:me.y});}'
        +'else if(d.type==="pb_net_msg"&&d.msg&&d.msg.type==="pb_friend_pos"){fr=d.msg;el.style.display="block";el.firstChild.textContent="🤝 "+name;el.style.left=(fr.x*100)+"%";el.style.top=(fr.y*100)+"%";}'
        +'else if(d.type==="pb_net_msg"&&d.msg&&d.msg.type==="pb_friend_start"){var b=document.querySelector("#startBtn,button");if(b)b.click();}});'
        +'addEventListener("pointermove",function(e){me.x=e.clientX/innerWidth;me.y=e.clientY/innerHeight;if(conn)send({type:"pb_friend_pos",x:+me.x.toFixed(3),y:+me.y.toFixed(3)});},{passive:true});'
        +'addEventListener("pointerdown",function(e){me.x=e.clientX/innerWidth;me.y=e.clientY/innerHeight;if(conn){send({type:"pb_friend_pos",x:+me.x.toFixed(3),y:+me.y.toFixed(3)});var t=e.target;if(t&&/start/i.test(t.id||""))send({type:"pb_friend_start"});}},{passive:true});'
        +'setInterval(function(){if(conn)send({type:"pb_friend_pos",x:+me.x.toFixed(3),y:+me.y.toFixed(3)});},300);'
        +'try{parent.postMessage({type:"pb_net_hello"},"*")}catch(e){}})();<\/script>';
      html = html.replace(/<\/body>/i, friendScript + '</body>');
    }
    return html;
  }

  function enterGame(game) {
    if (currentGame || gameBusy) return;
    if (!GAMES[game]) return;
    var html = buildGamePage(game);
    if (!html) { showToast('게임 파일을 불러오지 못했어요.'); return; }
    currentGame = game; gameBusy = true;
    var overlay = $('gameOverlay'), frame = $('gameFrame');
    $('loadingTitle').textContent = (GAME_LOAD_TITLES[game] || '게임') + ' 준비 중…';
    overlay.classList.remove('ready');
    overlay.classList.add('active');
    overlay.setAttribute('aria-hidden', 'false');

    frame.onload = function () {
      if (currentGame !== game) return;
      sendAvatarToFrame();
      sendOrientToFrame();
      sendNetStateToFrame();
      setTimeout(function () {
        if (currentGame !== game) return;
        overlay.classList.add('ready');
        gameBusy = false;
      }, 130);
    };
    frame.removeAttribute('src');
    frame.srcdoc = html;
    sendPlace(game);
    setTimeout(function () {
      if (currentGame === game && !overlay.classList.contains('ready')) {
        overlay.classList.add('ready'); gameBusy = false;
      }
    }, 2800);
  }

  function exitGame() {
    if (!currentGame) return;
    currentGame = null; gameBusy = false;
    sendPlace(null);
    var frame = $('gameFrame'), overlay = $('gameOverlay');
    frame.onload = null;
    overlay.classList.remove('ready', 'active');
    overlay.setAttribute('aria-hidden', 'true');
    try { frame.removeAttribute('srcdoc'); frame.src = 'about:blank'; } catch (e) {}
    renderHomeGrid();
    renderDiscoverGrid();
    refreshRecords();
    requestAnimationFrame(function () {
      redrawAllArt();
      updateGreet();
    });
  }

  window.addEventListener('message', function (e) {
    var frame = $('gameFrame');
    if (!frame || !frame.contentWindow || e.source !== frame.contentWindow) return;
    var d = e.data;
    if (!d || typeof d !== 'object') return;
    if (d.type === 'pb_exit') exitGame();
    else if (d.type === 'pb_ready') { sendAvatarToFrame(); sendOrientToFrame(); sendNetStateToFrame(); }
    else if (d.type === 'pb_save_avatar') {
      if (applySavedAvatar(d.avatar)) showToast('👗 코디한 아바타를 허브에 저장했어요!');
    }
    else if (d.type === 'pb_net_send') {
      try { if (window.PBNet) PBNet.send(d.msg); } catch (e) {}
    }
    else if (d.type === 'pb_net_hello') { sendNetStateToFrame(); }
  });

  /* ============================================================
     WIRING
     ============================================================ */
  function wire() {
    // bottom nav
    var navs = document.querySelectorAll('.nav-btn');
    for (var n = 0; n < navs.length; n++) {
      (function (b) {
        navButtons.push(b);
        bindTap(b, function () { switchTab(b.dataset.tab); });
      })(navs[n]);
    }
    bindTap($('homeAvatarBtn'), function () { switchTab('avatar'); });
    bindTap($('moreAvatarBtn'), function () { switchTab('avatar'); });

    // orientation toggle (More tab + top bar)
    bindTap($('orientToggle'), toggleOrientation);
    bindTap($('orientToggleTop'), toggleOrientation);

    // fullscreen toggle (top bar) — 미지원 WebView에서는 버튼을 숨긴다
    if (!fsSupported()) { var fsb = $('fsToggleTop'); if (fsb) fsb.hidden = true; }
    bindTap($('fsToggleTop'), toggleFullscreen);
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    applyFullscreenUI();

    // friends / multiplayer
    bindTap($('friendsBtn'), openFriends);
    bindTap($('friendsBtnMore'), openFriends);
    bindTap($('detailMultiBtn'), function () { openGameMulti(detailGame); });
    bindTap($('homeRoomCreate'), function () { if(netAvailable()) PBNetUI.open(netOpts(myPlace()||'hub',{view:'create'})); });
    bindTap($('homeRoomJoin'), function () { if(netAvailable()) PBNetUI.open(netOpts('hub',{view:'join'})); });

    // brightness segmented toggle (More tab)
    var bbtns = document.querySelectorAll('#brightToggle .seg-btn');
    for (var bi = 0; bi < bbtns.length; bi++) {
      (function (bt) { bindTap(bt, function () { setBrightness(bt.dataset.bright); }); })(bbtns[bi]);
    }

    // nickname
    var ni = $('nickInput');
    ni.value = nickname;
    var nickTimer = 0;
    function markNick() {
      var ns = $('nickState');
      ns.textContent = '저장됨 ✓'; ns.classList.add('saved');
      clearTimeout(nickTimer);
      nickTimer = setTimeout(function () { ns.textContent = '자동 저장'; ns.classList.remove('saved'); }, 1200);
    }
    ni.addEventListener('input', function () {
      var v = ni.value.trim();
      if (v) {
        nickname = v.slice(0, 12);
        try { localStorage.setItem('pb_nickname', nickname); } catch (e) {}
        updateGreet();
        markNick();
      }
    });
    ni.addEventListener('blur', function () {
      var v = ni.value.trim().slice(0, 12) || '플레이어';
      ni.value = v; nickname = v;
      try { localStorage.setItem('pb_nickname', v); } catch (e) {}
      updateGreet();
      markNick();
    });
    ni.addEventListener('keydown', function (e) { if (e.key === 'Enter') ni.blur(); });

    // search & filters
    var si = $('searchInput');
    si.value = '';
    si.addEventListener('input', function () {
      searchQuery = si.value.trim().toLowerCase();
      renderDiscoverGrid();
    });

    // avatar actions
    bindTap($('randomBtn'), function () {
      avatar = PBAvatar.save(PBAvatar.random());
      updatePresetUI();
      updateSwatchSelection();
      itemCards.forEach(function (ic) { ic.el.classList.toggle('on', avatar[ic.cat.key] === ic.item.id); });
      redrawItemThumbs();
      redrawAllArt();
      showToast('랜덤 꾸미기 완료!');
    });
    bindTap($('saveBtn'), function () {
      avatar = PBAvatar.save(avatar);
      var b = $('saveBtn');
      b.textContent = '✓ 저장 완료';
      b.classList.add('done');
      clearTimeout(b._t);
      b._t = setTimeout(function () { b.textContent = '저장 완료'; b.classList.remove('done'); }, 1400);
      showToast('저장 완료 · 아바타에 적용됐어요');
    });

    // detail modal actions
    bindTap($('detailClose'), closeDetail);
    bindTap($('detailBackdrop'), closeDetail);
    bindTap($('detailPlayBtn'), function () {
      var id = detailGame;
      if (!id) return;
      autoFullscreen();
      closeDetail();
      enterGame(id);
    });

    // resize
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', function () {
      setTimeout(handleResize, 80); setTimeout(handleResize, 320);
    });
  }

  /* ============================================================
     MAIN LOOP
     ============================================================ */
  var T0 = (window.performance && performance.now) ? performance.now() : Date.now();
  function frame(now) {
    requestAnimationFrame(frame);
    if (currentGame) return;
    var t = (now - T0) / 1000;
    drawBackground();
    if (activeTab === 'avatar') drawAvatarPreview($('shopAvatar'), t, 'shop');
    else if (activeTab === 'home') drawAvatarPreview($('homeAvatarMini'), t, 'mini');
  }

  /* ============================================================
     BOOT
     ============================================================ */
  function boot() {
    applyOrientation();
    applyBrightness();
    wire();
    wireNetBridge();
    renderFilterChips();
    renderHomeGrid();
    renderDiscoverGrid();
    renderPresets();
    renderCatTabs();
    buildItemsPanel();
    refreshRecords();
    updateGreet();
    $('nickInput').value = nickname;
    requestAnimationFrame(function () {
      redrawAllArt();
      drawBackground();
    });
    requestAnimationFrame(frame);
    handleNetUrl();
    window.__pbHubReady = true;
  }

  window.__pbHub = {
    info: function () {
      return {
        ready: !!window.__pbHubReady, tab: activeTab, game: currentGame, detailGame: detailGame,
        orient: { land: ORIENT.land, rot: ORIENT.rot, w: ORIENT.w, h: ORIENT.h, vw: ORIENT.vw, vh: ORIENT.vh },
        avatar: avatar, nickname: nickname, webgl: false, bright: brightMode(),
        frameSrc: $('gameFrame') ? $('gameFrame').getAttribute('src') : '',
        itemCount: itemCards.length, activeCat: activeCat, filter: activeFilter, query: searchQuery,
        presetCount: presetButtons.length, activePreset: (function(){ for (var i=0;i<presetButtons.length;i++) if (presetMatches(presetButtons[i].preset)) return presetButtons[i].preset.id; return null; })(),
        detailShown: $('detailModal').classList.contains('show'),
        gameCount: GAME_LIST.length
      };
    },
    get avatar() { return avatar; },
    get tab() { return activeTab; },
    get view() { return activeTab; },
    get game() { return currentGame; },
    switchTab: switchTab, openShop: function () { switchTab('avatar'); }, closeShop: function () { switchTab('home'); },
    openDetail: openDetail, closeDetail: closeDetail,
    enterGame: enterGame, exitGame: exitGame,
    applyOrientation: applyOrientation, toggleOrientation: toggleOrientation,
    applyBrightness: applyBrightness, setBrightness: setBrightness,
    openFriends: openFriends, openGameMulti: openGameMulti,
    net: function () {
      var out = { available: false, reason: null, profile: null, friends: 0, uiOpen: false, view: null, invite: netPendingInvite, state: null };
      if (!netAvailable()) return out;
      try {
        var av = PBNet.isAvailable();
        out.available = !!av.ok; out.reason = av.reason || null;
        out.profile = PBNet.getProfile();
        out.friends = PBNet.getFriends().length;
        out.uiOpen = PBNetUI.isOpen();
        var ov = document.querySelector('.pbn-overlay');
        out.view = ov ? ov.dataset.view : null;
        out.state = PBNet.getState();
      } catch (e) { out.error = String((e && e.message) || e); }
      return out;
    },
    orient: ORIENT,
    showToast: showToast
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
