/* ============================================================
   TERRA MYTHOS · 데이터
   - 나라(COUNTRIES): 지도 경계(위도·경도)와 강조색
   - 몬스터(MONSTERS): 실제 좌표(lat·lng) + 실제 지명(place) + 전설 설명
   좌표는 OpenStreetMap Nominatim 지오코딩으로 확인한 실제 지명 위치다.
   ============================================================ */
(function () {
  GEO.COUNTRIES = [
    {
      id: 'kr', num: '01', name: '대한민국', short: '한국', en: 'SOUTH KOREA',
      accent: '#e8c17c', accentDark: '#7d5f31',
      bounds: { n: 38.65, s: 33.05, w: 124.45, e: 131.0 },
      center: { lat: 36.35, lng: 127.85 }
    },
    {
      id: 'jp', num: '02', name: '일본', short: '일본', en: 'JAPAN',
      accent: '#e79b83', accentDark: '#7a4536',
      bounds: { n: 45.6, s: 30.9, w: 129.3, e: 145.9 },
      center: { lat: 36.2, lng: 137.8 }
    },
    {
      id: 'cn', num: '03', name: '중국', short: '중국', en: 'CHINA',
      accent: '#e5b25c', accentDark: '#7a5623',
      bounds: { n: 53.6, s: 18.0, w: 73.5, e: 135.1 },
      center: { lat: 34.5, lng: 108.5 }
    },
    {
      id: 'eg', num: '04', name: '이집트', short: '이집트', en: 'EGYPT',
      accent: '#dfbd72', accentDark: '#785f2c',
      bounds: { n: 31.7, s: 22.0, w: 24.7, e: 36.9 },
      center: { lat: 27.2, lng: 30.4 }
    },
    {
      id: 'gr', num: '05', name: '그리스', short: '그리스', en: 'GREECE',
      accent: '#c8d3e6', accentDark: '#5f6b80',
      bounds: { n: 41.8, s: 34.8, w: 19.3, e: 29.6 },
      center: { lat: 38.6, lng: 23.4 }
    },
    {
      id: 'fr', num: '06', name: '프랑스', short: '프랑스', en: 'FRANCE',
      accent: '#a9c1dc', accentDark: '#4e6178',
      bounds: { n: 51.1, s: 41.3, w: -5.2, e: 9.6 },
      center: { lat: 46.6, lng: 2.2 }
    },
    {
      id: 'br', num: '07', name: '브라질', short: '브라질', en: 'BRAZIL',
      accent: '#8fd3a3', accentDark: '#3c6a4c',
      bounds: { n: 5.3, s: -33.8, w: -74.0, e: -34.7 },
      center: { lat: -12.0, lng: -52.0 }
    },
    {
      id: 'au', num: '08', name: '호주', short: '호주', en: 'AUSTRALIA',
      accent: '#dba26b', accentDark: '#74502f',
      bounds: { n: -10.0, s: -44.0, w: 112.9, e: 154.0 },
      center: { lat: -26.0, lng: 134.0 }
    }
  ];

  /* 각 몬스터: id, c(나라), name, roman, place(실제 지명), lat, lng,
     hint(단서 노트 문구), desc(전설 설명), origin(유래), art(그림 종류) */
  GEO.MONSTERS = [
    /* ---------------- 대한민국 (7) ---------------- */
    {
      id: 'kr-dokkaebi', c: 'kr', name: '도깨비', roman: 'Dokkaebi',
      place: '서울 영등포구 · 여의도 한강공원', lat: 37.5257, lng: 126.9361,
      hint: '서울을 가로지르는 큰 강, 여의도 강가에 밤마다 도깨비불이 오른다는 소문.',
      desc: '밤이 되면 나타나 장난을 치고, 도깨비방망이를 두드리면 금은보화가 쏟아진다는 민속 속 존재. 쇠를 먹고 불을 뿜기도 한다고 전해진다.',
      origin: '한국 민속', art: 'horned'
    },
    {
      id: 'kr-haetae', c: 'kr', name: '해태', roman: 'Haetae',
      place: '서울 종로구 · 광화문광장', lat: 37.5728, lng: 126.9769,
      hint: '광화문 앞 네거리, 사자처럼 생긴 상이 동상을 지키고 선 곳.',
      desc: '불을 물리치고 재앙을 막는 상서로운 짐승. 조선 궁궐 앞에 세워 두었으며, 오늘날 광화문광장에 해치 동상이 서 있다.',
      origin: '한국 민속 · 조선 궁궐', art: 'haetae'
    },
    {
      id: 'kr-gumiho', c: 'kr', name: '구미호', roman: 'Gumiho',
      place: '경주시 · 토함산', lat: 35.8018, lng: 129.3452,
      hint: '경주 불국사 뒤로 솟은 산, 구름이 자주 걸리는 봉우리.',
      desc: '여우가 오랜 세월을 살아 아홉 개의 꼬리를 얻은 존재. 사람으로 둔갑해 홀린다는 이야기가 전국 곳곳에 전한다.',
      origin: '한국 민속', art: 'fox'
    },
    {
      id: 'kr-imugi', c: 'kr', name: '이무기', roman: 'Imugi',
      place: '속초시 · 설악산 비룡폭포', lat: 38.1625, lng: 128.5019,
      hint: '속초 설악산 깊은 골짜기, 이름에 용이 숨어 있는 폭포.',
      desc: '천 년을 살면 용이 된다는 큰 뱀. 아직 승천하지 못한 이무기가 깊은 못에 산다는 전설이 전한다.',
      origin: '한국 민속', art: 'serpent'
    },
    {
      id: 'kr-bulgasari', c: 'kr', name: '불가사리', roman: 'Bulgasari',
      place: '포항시 · 영일대 해수욕장', lat: 36.0566, lng: 129.3785,
      hint: '쇠를 먹는다는 전설의 짐승, 철이 가득한 항구 도시의 바닷가.',
      desc: '쇠붙이를 닥치는 대로 먹어치우며 커져 아무리 죽여도 죽일 수 없다는 괴물. 《송남잡지》에 고려 말 송도의 이야기로 전한다.',
      origin: '한국 전설 · 《송남잡지》', art: 'ironbeast'
    },
    {
      id: 'kr-jangsanbeom', c: 'kr', name: '장산범', roman: 'Jangsanbeom',
      place: '부산 해운대구 · 장산', lat: 35.1695, lng: 129.1759,
      hint: '해운대 뒤를 병풍처럼 감싼 산, 밤마다 울음소리가 산을 울린다는 전설.',
      desc: '부산 장산에 산다는 큰 호랑이. 사람 소리를 흉내 내어 부르고, 이름을 세 번 부르면 잡아먹힌다는 이야기가 전한다.',
      origin: '부산 지역 전설', art: 'tiger'
    },
    {
      id: 'kr-seolmundae', c: 'kr', name: '설문대할망', roman: 'Seolmundae Halmang',
      place: '제주시 · 한라산 백록담', lat: 33.3617, lng: 126.5292,
      hint: '제주의 큰 산 꼭대기, 하늘에 닿은 분화구 호수.',
      desc: '제주를 만들었다는 거인 할머니. 치마폭에 흙을 담아 나르며 한라산을 쌓았고, 발자국이 오름이 되었다고 전한다.',
      origin: '제주 전설', art: 'giant'
    },

    /* ---------------- 일본 (6) ---------------- */
    {
      id: 'jp-kappa', c: 'jp', name: '갓파', roman: 'Kappa',
      place: '시가현 · 비와코(비와호)', lat: 35.2486, lng: 136.0826,
      hint: '일본에서 가장 큰 호수, 물가에 머리 위 접시를 이고 사는 요괴.',
      desc: '머리 위 접시에 물을 이고 사는 강과 호수의 요괴. 예의를 중히 여기고, 물을 잃으면 힘을 쓰지 못한다고 한다.',
      origin: '일본 요괴 설화', art: 'kappa'
    },
    {
      id: 'jp-tengu', c: 'jp', name: '텐구', roman: 'Tengu',
      place: '교토시 · 구라마산', lat: 35.1179, lng: 135.7707,
      hint: '교토 북쪽 산, 긴 코를 가진 도깨비가 수행자를 가르쳤다는 절.',
      desc: '긴 코와 날개를 가진 산속 요괴. 교토 구라마산에서 어린 우시와카마루에게 검술을 가르친 소조보 텐구의 전설이 유명하다.',
      origin: '일본 · 구라마산 전설', art: 'tengu'
    },
    {
      id: 'jp-kitsune', c: 'jp', name: '키츠네', roman: 'Kitsune',
      place: '교토시 · 후시미 이나리 신사', lat: 34.9675, lng: 135.7797,
      hint: '교토의 붉은 도리이가 줄지어 선 신사, 여우 조각상이 지키고 선 곳.',
      desc: '이나리 신의 심부름꾼으로 전하는 여우. 오래 살면 사람으로 변신하고, 꼬리를 통해 사람을 홀린다는 이야기가 전한다.',
      origin: '일본 · 이나리 신앙', art: 'fox'
    },
    {
      id: 'jp-oni', c: 'jp', name: '오니', roman: 'Oni',
      place: '교토부 후쿠치야마 · 오에야마', lat: 35.4535, lng: 135.1064,
      hint: '교토부와 효고현 경계의 험한 산, 도깨비 두목이 살았다는 전설의 땅.',
      desc: '뿔과 호랑이 무늬 허리띠를 두른 일본의 도깨비. 이 산에는 술을 좋아하던 도깨비 두목 슈텐도지가 살았다는 전설이 전한다.',
      origin: '일본 · 오에야마 전설', art: 'horned'
    },
    {
      id: 'jp-nurikabe', c: 'jp', name: '누리카베', roman: 'Nurikabe',
      place: '오사카시 · 오사카성', lat: 34.6872, lng: 135.5254,
      hint: '물길을 막아 쌓은 거대한 성벽, 밤이 되면 벽이 늘어난다는 소문.',
      desc: '밤이 되면 돌벽이 되어 길을 막아 세운다는 요괴. 조급하게 넘으려 하면 더 넓어지고, 가만히 기다리면 길을 열어 준다고 한다.',
      origin: '일본 요괴 설화', art: 'wall'
    },
    {
      id: 'jp-orochi', c: 'jp', name: '야마타노오로치', roman: 'Yamata no Orochi',
      place: '시마네현 이즈모 · 이즈모타이샤', lat: 35.3998, lng: 132.6852,
      hint: '시마네현의 옛 신사, 여덟 머리 뱀을 물리친 신 이야기가 전하는 곳.',
      desc: '여덟 개의 머리와 꼬리를 지닌 거대한 뱀. 스사노오노미코토가 이즈모의 강가에서 퇴치했다는 《고사기》의 전설이 전한다.',
      origin: '일본 신화 · 《고사기》', art: 'hydra'
    },

    /* ---------------- 중국 (6) ---------------- */
    {
      id: 'cn-dragon', c: 'cn', name: '용', roman: 'Long · 龍',
      place: '베이징 · 자금성', lat: 39.9174, lng: 116.3908,
      hint: '황제의 궁궐, 용 문양이 지붕과 기둥마다 새겨진 곳.',
      desc: '구름과 비를 다스리는 동방의 용. 황제의 상징으로 궁궐 곳곳에 새겨졌으며, 용의 아홉 아들 이야기도 중국 전역에 전한다.',
      origin: '중국 신화', art: 'dragon'
    },
    {
      id: 'cn-qilin', c: 'cn', name: '기린', roman: 'Qilin · 麒麟',
      place: '난징 · 명효릉', lat: 32.0623, lng: 118.8347,
      hint: '난징의 옛 황릉, 신도 양옆으로 상서로운 짐승 석상이 늘어선 길.',
      desc: '뿔이 하나이고 몸이 비늘로 덮였다는 상서로운 짐승. 성인이 태어날 때 나타난다고 전하며, 공자가 기린을 보고 《춘추》를 마쳤다는 이야기가 있다.',
      origin: '중국 신화', art: 'qilin'
    },
    {
      id: 'cn-fenghuang', c: 'cn', name: '봉황', roman: 'Fenghuang · 鳳凰',
      place: '후난성 · 봉황고성', lat: 27.9509, lng: 109.5998,
      hint: '후난성의 옛 성, 강가에 나무로 지은 집들이 늘어선 곳.',
      desc: '깃털이 오색으로 빛난다는 상서로운 새. 뭇 새의 왕으로, 태평성대가 올 때 나타난다고 전한다.',
      origin: '중국 신화', art: 'phoenix'
    },
    {
      id: 'cn-gumiho', c: 'cn', name: '구미호', roman: 'Jiuweihu · 九尾狐',
      place: '산둥성 · 태산', lat: 36.256, lng: 117.101,
      hint: '중국 오악의 으뜸, 봉황송이 자라는 성스러운 산.',
      desc: '《산해경》에 처음 기록된 아홉 꼬리 여우. 청구의 산에 산다고 적혀 있으며, 한국의 구미호 설화에도 영향을 주었다.',
      origin: '중국 · 《산해경》', art: 'fox'
    },
    {
      id: 'cn-nian', c: 'cn', name: '녠수', roman: 'Nian · 年獸',
      place: '산시성 · 핑야오 고성', lat: 37.201, lng: 112.176,
      hint: '산시성의 옛 성곽 마을, 설날마다 붉은 장식과 폭죽을 준비하는 곳.',
      desc: '옛날 설날 밤마다 마을을 습격했다는 뿔 달린 괴물. 붉은 종이와 폭죽 소리를 무서워했다는 전설이 설날 풍습의 유래로 전한다.',
      origin: '중국 설날 전설', art: 'haetae'
    },
    {
      id: 'cn-pixiu', c: 'cn', name: '피슈', roman: 'Pixiu · 貔貅',
      place: '상하이 · 와이탄', lat: 31.2353, lng: 121.4876,
      hint: '상하이 황푸강가, 오래된 서양식 건물들이 줄지어 선 거리.',
      desc: '입이 크고 엉덩이가 막혀 있어 돈이 새지 않는다는 상상의 짐승. 재물을 불러들이는 동물로 중국과 동아시아 곳곳에서 사랑받는다.',
      origin: '중국 신화', art: 'haetae'
    },

    /* ---------------- 이집트 (6) ---------------- */
    {
      id: 'eg-anubis', c: 'eg', name: '아누비스', roman: 'Anubis',
      place: '사카라 · 고대 왕릉 지대', lat: 29.8503, lng: 31.2283,
      hint: '기자 피라미드 남쪽, 고대 왕들의 거대한 무덤이 모인 사막.',
      desc: '자칼의 머리를 한 고대 이집트의 신. 저승길을 지키고 시신을 보호하며, 영혼의 무게를 다는 존재로 여겨졌다.',
      origin: '고대 이집트 신화', art: 'jackal'
    },
    {
      id: 'eg-sphinx', c: 'eg', name: '스핑크스', roman: 'Sphinx',
      place: '기자 · 대스핑크스', lat: 29.9753, lng: 31.1375,
      hint: '기자 피라미드 앞, 사람 얼굴에 사자 몸을 한 거대한 석상.',
      desc: '사람의 얼굴과 사자의 몸을 지닌 기자 대스핑크스. 태양신을 상징하며 수천 년 동안 피라미드 앞을 지켜 왔다.',
      origin: '고대 이집트', art: 'sphinx'
    },
    {
      id: 'eg-bastet', c: 'eg', name: '바스테트', roman: 'Bastet',
      place: '자가지크 인근 · 텔 바스타(부바스티스)', lat: 30.5722, lng: 31.5121,
      hint: '나일 삼각주 동쪽, 고양이 여신의 도시가 있던 옛터.',
      desc: '고양이 머리를 한 이집트의 여신. 가정과 풍요, 다산을 지키는 상냥하면서도 무서운 존재로 숭배받았다.',
      origin: '고대 이집트 신화', art: 'cat'
    },
    {
      id: 'eg-horus', c: 'eg', name: '호루스', roman: 'Horus',
      place: '에드푸 · 호루스 신전', lat: 24.9784, lng: 32.8735,
      hint: '나일강 상류의 거대한 신전, 매의 신을 위해 세워진 곳.',
      desc: '매의 머리를 한 하늘의 신. 오시리스의 아들로, 아버지의 원수를 갚고 이집트의 왕이 되었다고 전해진다.',
      origin: '고대 이집트 신화', art: 'falcon'
    },
    {
      id: 'eg-osiris', c: 'eg', name: '오시리스', roman: 'Osiris',
      place: '소하그 · 아비도스', lat: 26.1845, lng: 31.9190,
      hint: '나일강 서쪽 사막가, 이집트에서 가장 오래된 성지 중 하나.',
      desc: '살해당한 뒤 되살아나 저승의 왕이 된 신. 아비도스의 사원은 오시리스 숭배의 중심지였다.',
      origin: '고대 이집트 신화', art: 'mummy'
    },
    {
      id: 'eg-set', c: 'eg', name: '세트', roman: 'Set',
      place: '신밸리 · 백사막', lat: 27.4047, lng: 28.1953,
      hint: '서쪽 사막 한가운데, 하얗게 빛나는 바위와 모래언덕이 펼쳐진 곳.',
      desc: '사막의 폭풍과 혼돈의 신. 동생 오시리스를 해쳤으나, 후에 아들 호루스와 싸워 이집트의 왕자리를 다투었다고 전한다.',
      origin: '고대 이집트 신화', art: 'set'
    },

    /* ---------------- 그리스 (6) ---------------- */
    {
      id: 'gr-minotaur', c: 'gr', name: '미노타우로스', roman: 'Minotaur',
      place: '크레타섬 · 크노소스 궁전', lat: 35.2981, lng: 25.1628,
      hint: '크레타섬의 고대 궁전, 미로 같은 복도가 남은 유적.',
      desc: '황소의 머리와 사람의 몸을 지닌 괴물. 크레타의 미로에 갇혀 살았고, 테세우스가 실타래의 도움으로 퇴치했다는 전설이 전한다.',
      origin: '그리스 신화', art: 'minotaur'
    },
    {
      id: 'gr-medusa', c: 'gr', name: '메두사', roman: 'Medusa',
      place: '케르키라(코르푸) · 구시가지', lat: 39.6235, lng: 19.9225,
      hint: '그리스 서쪽 섬의 옛 성곽 마을, 신전 박공에 고르곤 조각이 남은 곳.',
      desc: '머리카락이 뱀으로 된 고르곤. 눈을 마주친 사람을 돌로 만든다고 전하며, 페르세우스에게 목이 베였다.',
      origin: '그리스 신화', art: 'gorgon'
    },
    {
      id: 'gr-centaur', c: 'gr', name: '켄타우로스', roman: 'Centaur',
      place: '펠리온산', lat: 39.3895, lng: 23.0824,
      hint: '그리스 중부의 숲이 우거진 산, 현명한 켄타우로스가 살았다는 곳.',
      desc: '사람의 상반신과 말의 몸을 지닌 종족. 이 산에서 켄타우로스 가운데 가장 현명한 케이론이 아킬레우스 같은 영웅들을 가르쳤다고 전한다.',
      origin: '그리스 신화', art: 'centaur'
    },
    {
      id: 'gr-hydra', c: 'gr', name: '히드라', roman: 'Hydra',
      place: '히드라섬', lat: 37.3321, lng: 23.4664,
      hint: '그리스 남동쪽의 작고 바위 많은 섬.',
      desc: '머리를 하나 베면 둘이 되는 물뱀. 헤라클레스가 불로 상처를 지지며 퇴치했다는 전설이 전한다.',
      origin: '그리스 신화', art: 'hydra'
    },
    {
      id: 'gr-cyclops', c: 'gr', name: '키클롭스', roman: 'Cyclops',
      place: '미케네', lat: 37.7292, lng: 22.7544,
      hint: '거대한 돌을 쌓아 만든 고대 성문, 한눈 거인의 이름이 붙은 성벽.',
      desc: '이마 한가운데에 눈이 하나뿐인 거인. 미케네의 거대한 성벽은 옛사람들이 키클롭스가 쌓았다고 믿어 "키클롭스의 성벽"이라 불렀다.',
      origin: '그리스 신화', art: 'cyclops'
    },
    {
      id: 'gr-pegasus', c: 'gr', name: '페가수스', roman: 'Pegasus',
      place: '코린토스 · 아크로코린토스', lat: 37.8913, lng: 22.8735,
      hint: '코린토스를 내려다보는 바위산 위의 옛 요새.',
      desc: '날개 달린 말. 메두사의 피에서 태어나 벨레로폰을 태우고 하늘을 날았다고 전한다.',
      origin: '그리스 신화', art: 'pegasus'
    },

    /* ---------------- 프랑스 (6) ---------------- */
    {
      id: 'fr-tarasque', c: 'fr', name: '타라스크', roman: 'Tarasque',
      place: '타라스콘 · 론강가', lat: 43.8066, lng: 4.6550,
      hint: '론강 하구 가까운 성벽 도시, 로마네스크 성이 강가에 선 곳.',
      desc: '등에 가시가 돋고 여섯 다리를 가진 괴물. 마르타 성녀가 길들여 도시 사람들이 죽이지 못하게 했다는 전설이 타라스콘 지명의 유래가 되었다.',
      origin: '프랑스 전설 · 타라스콘', art: 'tarasque'
    },
    {
      id: 'fr-gargouille', c: 'fr', name: '가르구이', roman: 'Gargouille',
      place: '루앙 · 루앙 대성당', lat: 49.4403, lng: 1.0948,
      hint: '노르망디의 고딕 대성당, 첨탑과 종탑이 하늘로 솟은 곳.',
      desc: '루앙의 늪지에 살던 물뱀 괴물. 성인이 기도로 길들여 불태웠고, 그 머리를 성당 밖에 걸어 두었다는 전설이 ‘가고일’의 유래로 전한다.',
      origin: '프랑스 · 루앙 전설', art: 'gargoyle'
    },
    {
      id: 'fr-melusine', c: 'fr', name: '멜뤼진', roman: 'Mélusine',
      place: '뤼지냥 · 옛 성터 마을', lat: 46.4352, lng: 0.1224,
      hint: '비엔 지방의 옛 성터 마을, 뤼지냥 가문의 전설이 서린 곳.',
      desc: '허리 아래가 뱀의 꼬리인 요정. 뤼지냥 가문의 시조 전설에 등장하며, 토요일마다 사람의 모습을 볼 수 없다는 약속을 지키지 못해 떠났다고 전한다.',
      origin: '프랑스 · 뤼지냥 전설', art: 'mermaid'
    },
    {
      id: 'fr-beast', c: 'fr', name: '제보당의 야수', roman: 'Bête du Gévaudan',
      place: '로제르 · 망드 인근', lat: 44.5180, lng: 3.4991,
      hint: '프랑스 중남부의 산악 지방, 18세기에 괴물이 출몰했다는 기록이 남은 곳.',
      desc: '1764~1767년 제보당 지방을 공포에 빠뜨린 늑대 같은 괴물. 수십 명의 목숨을 앗아갔다는 기록이 남아 프랑스의 전설이 되었다.',
      origin: '프랑스 · 제보당 기록(1764~1767)', art: 'wolf'
    },
    {
      id: 'fr-lutin', c: 'fr', name: '루탱', roman: 'Lutin',
      place: '브르타뉴 · 브로셀리앙드 숲', lat: 48.0172, lng: -2.1893,
      hint: '브르타뉴의 안개 낀 숲, 아서왕 전설의 마법 숲.',
      desc: '브르타뉴의 집안에 머물며 장난을 치는 요정. 한밤중에 나타나 말의 갈기를 땋아 주거나 물건을 감추기도 한다고 전한다.',
      origin: '프랑스 · 브르타뉴 전설', art: 'spirit'
    },
    {
      id: 'fr-gargantua', c: 'fr', name: '가르강튀아', roman: 'Gargantua',
      place: '몽생미셸', lat: 48.6355, lng: -1.5103,
      hint: '바다 한가운데 바위섬 수도원, 밀물이 섬을 삼키는 곳.',
      desc: '라블레의 소설로 유명해진 거인. 옛 전설에서는 장화에 든 돌 세 개를 털어 던져 몽생미셸과 톰블렌을 만들었다고 전한다.',
      origin: '프랑스 전설 · 라블레', art: 'giant'
    },

    /* ---------------- 브라질 (6) ---------------- */
    {
      id: 'br-curupira', c: 'br', name: '쿠루피라', roman: 'Curupira',
      place: '마나우스 · 아마존', lat: -3.1316, lng: -59.9825,
      hint: '아마존 한가운데, 두 강이 만나는 거대한 숲의 도시.',
      desc: '발뒤꿈치가 뒤로 향한 숲의 수호자. 사냥꾼의 발자국을 거꾸로 남겨 길을 잃게 하고, 숲을 함부로 다루는 이를 벌한다고 전한다.',
      origin: '브라질 · 아마존 원주민 전승', art: 'spirit'
    },
    {
      id: 'br-saci', c: 'br', name: '사시 페레레', roman: 'Saci-Pererê',
      place: '오루프레투 · 미나스제라이스', lat: -20.3961, lng: -43.7023,
      hint: '미나스제라이스의 언덕 도시, 바로크 교회와 돌길이 남은 곳.',
      desc: '한쪽 다리로 깡충거리며 다니는 사나운 장난꾸러기. 붉은 모자를 쓰고 회오리바람을 일으켜 물건을 숨긴다고 전한다.',
      origin: '브라질 민속', art: 'imp'
    },
    {
      id: 'br-boitata', c: 'br', name: '보이타타', roman: 'Boitatá',
      place: '판타나우 습지', lat: -17.6751, lng: -57.4553,
      hint: '세계에서 가장 큰 습지, 물과 풀이 끝없이 이어진 곳.',
      desc: '들판과 숲을 지키는 불뱀. 눈이 커다랗고 몸이 불로 빛나며, 숲을 불태우는 자를 쫓는다고 전한다.',
      origin: '브라질 · 투피 원주민 전승', art: 'serpent'
    },
    {
      id: 'br-boto', c: 'br', name: '부투', roman: 'Boto',
      place: '산타렝 · 아마존강과 타파조스강 합류점', lat: -2.4385, lng: -54.7047,
      hint: '아마존강과 타파조스강이 만나는 강가 도시.',
      desc: '아마존강에 사는 분홍빛 돌고래. 밤이 되면 젊은이로 변신해 강가 마을 사람들을 홀린다는 전설이 전한다.',
      origin: '브라질 · 아마존 전설', art: 'dolphin'
    },
    {
      id: 'br-iara', c: 'br', name: '이아라', roman: 'Iara',
      place: '이과수 폭포', lat: -25.6939, lng: -54.4365,
      hint: '브라질과 아르헨티나 경계, 거대한 폭포가 쏟아지는 강.',
      desc: '강물의 어머니라 불리는 인어. 아름다운 노랫소리로 사람을 물속으로 부른다고 전한다.',
      origin: '브라질 · 아마존 전설', art: 'mermaid'
    },
    {
      id: 'br-caipora', c: 'br', name: '카이포라', roman: 'Caipora',
      place: '리우데자네이루 · 티지우카 국립공원', lat: -22.9606, lng: -43.2506,
      hint: '리우 시가지 한가운데 남은 거대한 도시 숲.',
      desc: '작고 털복숭이인 숲의 수호자. 숲 사냥꾼을 지키기도 하고, 사냥을 거둘 시간을 알려 주지 않으면 벌하기도 한다고 전한다.',
      origin: '브라질 · 투피 전승', art: 'spirit'
    },

    /* ---------------- 호주 (6) ---------------- */
    {
      id: 'au-rainbow', c: 'au', name: '무지개뱀', roman: 'Rainbow Serpent',
      place: '카카두 국립공원', lat: -13.0515, lng: 132.5362,
      hint: '호주 북부의 거대한 국립공원, 악어가 사는 늪과 절벽이 있는 곳.',
      desc: '호주 원주민 전승에 나오는 창조의 뱀. 몸으로 땅을 굽혀 강과 물웅덩이를 만들었다고 전하며, 지역에 따라 여러 이름으로 불린다.',
      origin: '호주 원주민(북부 아넘랜드) 전승', art: 'dragon'
    },
    {
      id: 'au-kuniya', c: 'au', name: '쿠니야', roman: 'Kuniya',
      place: '울루루', lat: -25.3456, lng: 131.0370,
      hint: '호주 한가운데 홀로 솟은 거대한 붉은 바위.',
      desc: '울루루를 지키는 아난구 사람들의 전승에 나오는 비단뱀 여인. 독사를 몰아낸 뒤 울루루에 머물렀다고 전한다.',
      origin: '호주 원주민(아난구) 전승', art: 'serpent'
    },
    {
      id: 'au-bunyip', c: 'au', name: '분야프', roman: 'Bunyip',
      place: '밀두라 · 머리강', lat: -34.1953, lng: 142.1503,
      hint: '머리강이 굽이쳐 흐르는 호주 남동부의 강가 도시.',
      desc: '호주 남동부의 늪과 물웅덩이에 산다는 전설의 물짐승. 밤마다 무서운 울음소리를 낸다고 전하며, 모습은 이야기마다 다르게 묘사된다.',
      origin: '호주 남동부 전승', art: 'bunyip'
    },
    {
      id: 'au-yowie', c: 'au', name: '야위', roman: 'Yowie',
      place: '블루마운틴', lat: -33.6097, lng: 150.4052,
      hint: '시드니 서쪽, 푸른 안개가 깔린 절벽과 산길.',
      desc: '호주 동부 산속에 산다는 털복숭이 거인. 발자국 목격담이 전해지며, 지역에 따라 여러 이름으로 불린다.',
      origin: '호주 동부 전승', art: 'yowie'
    },
    {
      id: 'au-tiddalik', c: 'au', name: '티달릭', roman: 'Tiddalik',
      place: '레이크스엔트런스 · 길즈랜드', lat: -37.8778, lng: 148.0024,
      hint: '호주 남동부 길즈랜드의 호수와 바다가 만나는 곳.',
      desc: '목이 말라 강물을 모두 마셔 버린 거대한 개구리. 마을 사람들이 웃게 만들자 물을 토해 냈다는 전설이 길즈랜드 지역에 전한다.',
      origin: '호주 원주민(길즈랜드 쿠르나이) 전승', art: 'frog'
    },
    {
      id: 'au-waugal', c: 'au', name: '와우갈', roman: 'Waugal',
      place: '퍼스 · 스완강', lat: -31.9318, lng: 115.9240,
      hint: '서호주 퍼스를 가로지르는 강, 도시가 강을 따라 뻗은 곳.',
      desc: '서호주 남서부 누가(Noongar) 사람들의 전승에 나오는 창조의 뱀. 스완강과 주변 땅을 만들었다고 전한다.',
      origin: '호주 원주민(누가) 전승', art: 'serpent'
    }
  ];

  /* 빠른 조회용 */
  GEO.COUNTRY_BY_ID = {};
  GEO.COUNTRIES.forEach(function (c) { GEO.COUNTRY_BY_ID[c.id] = c; });

  /* ============================================================
     도시 탐험 (CITIES) — 나라별 대표 도시와 도시 전설 몬스터
     좌표는 OpenStreetMap Nominatim 지오코딩으로 확인한 실제 지점.
     imageryZoom: 그 도시에서 실사가 확인된 최대 원본 줌 (z19 확인, 아스완은 z18)
     ============================================================ */
  GEO.CITIES = [
    {
      id: "kr-seoul", c: "kr", name: "서울", en: "SEOUL", imageryZoom: 19,
      center: { lat: 37.56136, lng: 127.00081 },
      bounds: { n: 37.59379, s: 37.53219, w: 126.97721, e: 127.04856 }
    },
    {
      id: "kr-busan", c: "kr", name: "부산", en: "BUSAN", imageryZoom: 19,
      center: { lat: 35.1487, lng: 129.09864 },
      bounds: { n: 35.18424, s: 35.09073, w: 129.01491, e: 129.20552 }
    },
    {
      id: "kr-yangsan", c: "kr", name: "양산", en: "YANGSAN", imageryZoom: 19,
      center: { lat: 35.3287, lng: 129.0183 },
      bounds: { n: 35.35529, s: 35.29369, w: 128.98215, e: 129.0408 }
    },
    {
      id: "kr-jeju", c: "kr", name: "제주", en: "JEJU", imageryZoom: 19,
      center: { lat: 33.51509, lng: 126.52537 },
      bounds: { n: 33.54599, s: 33.48439, w: 126.49792, e: 126.55392 }
    },
    {
      id: "kr-gyeongju", c: "kr", name: "경주", en: "GYEONGJU", imageryZoom: 19,
      center: { lat: 35.83681, lng: 129.21679 },
      bounds: { n: 35.86762, s: 35.80602, w: 129.19012, e: 129.24612 }
    },
    {
      id: "jp-tokyo", c: "jp", name: "도쿄", en: "TOKYO", imageryZoom: 19,
      center: { lat: 35.70164, lng: 139.77551 },
      bounds: { n: 35.72808, s: 35.66648, w: 139.75275, e: 139.80875 }
    },
    {
      id: "jp-kyoto", c: "jp", name: "교토", en: "KYOTO", imageryZoom: 19,
      center: { lat: 34.99724, lng: 135.7695 },
      bounds: { n: 35.02156, s: 34.95996, w: 135.73612, e: 135.79212 }
    },
    {
      id: "jp-osaka", c: "jp", name: "오사카", en: "OSAKA", imageryZoom: 19,
      center: { lat: 34.65641, lng: 135.50669 },
      bounds: { n: 34.69163, s: 34.60855, w: 135.48125, e: 135.53725 }
    },
    {
      id: "jp-sapporo", c: "jp", name: "삿포로", en: "SAPPORO", imageryZoom: 19,
      center: { lat: 43.07884, lng: 141.36175 },
      bounds: { n: 43.12608, s: 43.05053, w: 141.30204, e: 141.43571 }
    },
    {
      id: "cn-beijing", c: "cn", name: "베이징", en: "BEIJING", imageryZoom: 19,
      center: { lat: 39.91344, lng: 116.39444 },
      bounds: { n: 39.93932, s: 39.87654, w: 116.36847, e: 116.42447 }
    },
    {
      id: "cn-shanghai", c: "cn", name: "상하이", en: "SHANGHAI", imageryZoom: 19,
      center: { lat: 31.23144, lng: 121.47557 },
      bounds: { n: 31.26349, s: 31.20189, w: 121.43736, e: 121.50137 }
    },
    {
      id: "cn-xian", c: "cn", name: "시안", en: "XI'AN", imageryZoom: 19,
      center: { lat: 34.24542, lng: 108.94689 },
      bounds: { n: 34.27238, s: 34.21078, w: 108.92118, e: 108.97718 }
    },
    {
      id: "cn-chengdu", c: "cn", name: "청두", en: "CHENGDU", imageryZoom: 19,
      center: { lat: 30.65771, lng: 104.04976 },
      bounds: { n: 30.68751, s: 30.62591, w: 104.02295, e: 104.07895 }
    },
    {
      id: "eg-cairo", c: "eg", name: "카이로", en: "CAIRO", imageryZoom: 19,
      center: { lat: 30.04645, lng: 31.24047 },
      bounds: { n: 30.07747, s: 30.01587, w: 31.21483, e: 31.27083 }
    },
    {
      id: "eg-luxor", c: "eg", name: "룩소르", en: "LUXOR", imageryZoom: 19,
      center: { lat: 25.70953, lng: 32.64735 },
      bounds: { n: 25.74078, s: 25.67918, w: 32.6186, e: 32.6746 }
    },
    {
      id: "eg-alexandria", c: "eg", name: "알렉산드리아", en: "ALEXANDRIA", imageryZoom: 19,
      center: { lat: 31.20143, lng: 29.89696 },
      bounds: { n: 31.22861, s: 31.16701, w: 29.86917, e: 29.92517 }
    },
    {
      id: "eg-aswan", c: "eg", name: "아스완", en: "ASWAN", imageryZoom: 18,
      center: { lat: 24.07157, lng: 32.89027 },
      bounds: { n: 24.09992, s: 24.02103, w: 32.86398, e: 32.91998 }
    },
    {
      id: "gr-athens", c: "gr", name: "아테네", en: "ATHENS", imageryZoom: 19,
      center: { lat: 37.97142, lng: 23.72907 },
      bounds: { n: 38.00137, s: 37.93977, w: 23.70196, e: 23.75796 }
    },
    {
      id: "gr-thessaloniki", c: "gr", name: "테살로니키", en: "THESSALONIKI", imageryZoom: 19,
      center: { lat: 40.63352, lng: 22.94797 },
      bounds: { n: 40.66491, s: 40.60331, w: 22.91977, e: 22.97577 }
    },
    {
      id: "gr-heraklion", c: "gr", name: "이라클리오", en: "HERAKLION", imageryZoom: 19,
      center: { lat: 35.34068, lng: 25.13501 },
      bounds: { n: 35.37177, s: 35.31017, w: 25.10737, e: 25.16337 }
    },
    {
      id: "gr-rhodes", c: "gr", name: "로도스", en: "RHODES", imageryZoom: 19,
      center: { lat: 36.44997, lng: 28.22394 },
      bounds: { n: 36.48131, s: 36.41971, w: 28.19583, e: 28.25183 }
    },
    {
      id: "fr-paris", c: "fr", name: "파리", en: "PARIS", imageryZoom: 19,
      center: { lat: 48.85249, lng: 2.34279 },
      bounds: { n: 48.88306, s: 48.82146, w: 2.31523, e: 2.37123 }
    },
    {
      id: "fr-lyon", c: "fr", name: "리옹", en: "LYON", imageryZoom: 19,
      center: { lat: 45.75933, lng: 4.82986 },
      bounds: { n: 45.78991, s: 45.72831, w: 4.80171, e: 4.85771 }
    },
    {
      id: "fr-marseille", c: "fr", name: "마르세유", en: "MARSEILLE", imageryZoom: 19,
      center: { lat: 43.26932, lng: 5.38132 },
      bounds: { n: 43.29849, s: 43.22553, w: 5.35836, e: 5.41436 }
    },
    {
      id: "fr-strasbourg", c: "fr", name: "스트라스부르", en: "STRASBOURG", imageryZoom: 19,
      center: { lat: 48.58148, lng: 7.74563 },
      bounds: { n: 48.61208, s: 48.55048, w: 7.71653, e: 7.77253 }
    },
    {
      id: "br-rio", c: "br", name: "리우데자네이루", en: "RIO DE JANEIRO", imageryZoom: 19,
      center: { lat: -22.96643, lng: -43.20308 },
      bounds: { n: -22.93302, s: -22.99462, w: -43.22734, e: -43.17134 }
    },
    {
      id: "br-saopaulo", c: "br", name: "상파울루", en: "SÃO PAULO", imageryZoom: 19,
      center: { lat: -23.56396, lng: -46.68084 },
      bounds: { n: -23.5362, s: -23.5978, w: -46.72764, e: -46.65461 }
    },
    {
      id: "br-manaus", c: "br", name: "마나우스", en: "MANAUS", imageryZoom: 19,
      center: { lat: -3.11976, lng: -60.01971 },
      bounds: { n: -3.08369, s: -3.14529, w: -60.04587, e: -59.98987 }
    },
    {
      id: "br-salvador", c: "br", name: "살바도르", en: "SALVADOR", imageryZoom: 19,
      center: { lat: -12.98375, lng: -38.51886 },
      bounds: { n: -12.95778, s: -13.01938, w: -38.54961, e: -38.49361 }
    },
    {
      id: "au-sydney", c: "au", name: "시드니", en: "SYDNEY", imageryZoom: 19,
      center: { lat: -33.86731, lng: 151.20893 },
      bounds: { n: -33.8364, s: -33.898, w: 151.17964, e: 151.23564 }
    },
    {
      id: "au-melbourne", c: "au", name: "멜버른", en: "MELBOURNE", imageryZoom: 19,
      center: { lat: -37.8111, lng: 144.96688 },
      bounds: { n: -37.78216, s: -37.84376, w: 144.9367, e: 144.9927 }
    },
    {
      id: "au-perth", c: "au", name: "퍼스", en: "PERTH", imageryZoom: 19,
      center: { lat: -31.96178, lng: 115.85761 },
      bounds: { n: -31.93076, s: -31.99236, w: 115.82956, e: 115.88634 }
    },
    {
      id: "au-brisbane", c: "au", name: "브리즈번", en: "BRISBANE", imageryZoom: 19,
      center: { lat: -27.46875, lng: 153.0255 },
      bounds: { n: -27.43983, s: -27.50143, w: 152.99905, e: 153.05505 }
    }
  ];

  /* 도시 몬스터: id, c(나라), city(도시 id), name, roman, place, lat, lng, hint, desc, origin, art */
  GEO.CITY_MONSTERS = [
    {
      id: "c-kr-seoul-dokkaebi", c: "kr", city: "kr-seoul", name: "도깨비", roman: "Dokkaebi",
      place: "서울 종로구 · 청계천 광통교", lat: 37.56901, lng: 126.98104,
      hint: "청계천 물길 위 돌다리, 밤이면 물그림자에 도깨비불이 어린다는 다리.",
      desc: "밤마다 청계천 물가에 나타나 장난을 친다는 도깨비. 방망이를 두드리면 금은보화가 쏟아진다고 전한다.",
      origin: "한국 민속", art: "horned"
    },
    {
      id: "c-kr-seoul-gumiho", c: "kr", city: "kr-seoul", name: "구미호", roman: "Gumiho",
      place: "서울 종로구 · 북촌 한옥마을", lat: 37.58239, lng: 126.98586,
      hint: "기와지붕이 겹겹이 이어진 북촌 골목, 담장 너머로 여우 그림자가 스친다는 한옥 마을.",
      desc: "한옥 골목의 달빛 아래에서 사람으로 둔갑해 사람을 홀린다는 아홉 꼬리 여우.",
      origin: "한국 민속", art: "fox"
    },
    {
      id: "c-kr-seoul-imugi", c: "kr", city: "kr-seoul", name: "이무기", roman: "Imugi",
      place: "서울 성동구 · 서울숲", lat: 37.54359, lng: 127.04474,
      hint: "성수동 다리 건너편 숲속 연못, 뚝섬 땅속 물길을 따라 용이 오른다는 숲.",
      desc: "천 년을 살면 용으로 승천한다는 큰 뱀. 서울숲 연못 깊은 곳에 몸을 숨겼다는 소문.",
      origin: "한국 민속", art: "serpent"
    },
    {
      id: "c-kr-seoul-haetae", c: "kr", city: "kr-seoul", name: "해태", roman: "Haetae",
      place: "서울 중구 · 남산공원", lat: 37.55046, lng: 126.9916,
      hint: "남산 팔각광장 위, 서울 성곽을 따라 걸어 올라가면 만나는 정자 옆 언덕.",
      desc: "불을 막고 재앙을 쫓는 상서로운 짐승. 남산 성곽길을 지키며 도시를 내려다본다고 전한다.",
      origin: "한국 민속", art: "haetae"
    },
    {
      id: "c-kr-busan-jangsanbeom", c: "kr", city: "kr-busan", name: "장산범", roman: "Jangsanbeom",
      place: "부산 해운대구 · 달맞이길", lat: 35.17923, lng: 129.19531,
      hint: "해운대 바다가 내려다보이는 달맞이 언덕길, 밤마다 산울음이 들린다는 길.",
      desc: "해운대 뒤 장산에 산다는 큰 호랑이. 사람 소리를 흉내 내어 이름을 불러도 대답하면 안 된다고 전한다.",
      origin: "부산 지역 전설", art: "tiger"
    },
    {
      id: "c-kr-busan-dokkaebi", c: "kr", city: "kr-busan", name: "도깨비", roman: "Dokkaebi",
      place: "부산 서구 · 자갈치시장", lat: 35.09574, lng: 129.02512,
      hint: "남포동 바닷가 활어 회센터, 새벽마다 생선 상자와 불빛이 오가는 시장.",
      desc: "자갈치 새벽 시장에 나타나 생선을 훔쳐 간다는 장난꾸러기 도깨비. 호기심 많은 이에게는 보물을 남긴다.",
      origin: "한국 민속", art: "horned"
    },
    {
      id: "c-kr-busan-imugi", c: "kr", city: "kr-busan", name: "이무기", roman: "Imugi",
      place: "부산 수영구 · 광안리 해수욕장", lat: 35.15089, lng: 129.11678,
      hint: "광안대교가 내려다보이는 모래사장, 밤이면 바다에서 용이 오른다는 해변.",
      desc: "광안리 바다 밑에서 승천할 날만 기다린다는 이무기. 폭풍이 치는 밤이면 긴 몸집이 파도에 드러난다.",
      origin: "한국 민속", art: "serpent"
    },
    {
      id: "c-kr-busan-gumiho", c: "kr", city: "kr-busan", name: "구미호", roman: "Gumiho",
      place: "부산 부산진구 · 부산시민공원", lat: 35.16892, lng: 129.05734,
      hint: "시청 뒤편 넓은 잔디밭과 숲길이 이어진 도심 공원, 연못가 산책로.",
      desc: "부산시민공원 숲길을 밤마다 거니는 아홉 꼬리 여우. 공원 불빛 아래 사람인 척 다가온다고 한다.",
      origin: "한국 민속", art: "fox"
    },
    {
      id: "c-kr-yangsan-dokkaebi", c: "kr", city: "kr-yangsan", name: "도깨비", roman: "Dokkaebi",
      place: "양산 물금읍 · 물금역", lat: 35.3072, lng: 128.98529,
      hint: "물금읍 황산로, 기차가 서는 작은 역 광장 뒤편 골목.",
      desc: "물금역에 내린 밤 손님을 따라다니며 장난을 친다는 도깨비. 역 창고의 쇠자물쇠를 열고 닫는다는 이야기가 있다.",
      origin: "한국 민속", art: "horned"
    },
    {
      id: "c-kr-yangsan-imugi", c: "kr", city: "kr-yangsan", name: "이무기", roman: "Imugi",
      place: "양산 · 양산천 둑길", lat: 35.33971, lng: 129.02633,
      hint: "도심을 가로질러 흐르는 양산천, 사람들이 걷는 둑길 아래 물길.",
      desc: "양산천 물길을 따라 내려와 용이 되려 했다는 이무기. 비가 많이 오는 날 둑길에서 긴 그림자가 보인다.",
      origin: "한국 민속", art: "serpent"
    },
    {
      id: "c-kr-yangsan-gumiho", c: "kr", city: "kr-yangsan", name: "구미호", roman: "Gumiho",
      place: "양산 동면 · 양산타워", lat: 35.32609, lng: 129.02391,
      hint: "산 꼭대기에 우뚝 선 전망 타워, 아래로 양산 시내가 내려다보이는 곳.",
      desc: "양산타워가 서기 전부터 이 언덕에 살았다는 구미호. 탑의 불빛이 꺼진 밤에만 꼬리를 드러낸다.",
      origin: "한국 민속", art: "fox"
    },
    {
      id: "c-kr-yangsan-bulgasari", c: "kr", city: "kr-yangsan", name: "불가사리", roman: "Bulgasari",
      place: "양산 중앙동 · 남부시장", lat: 35.34178, lng: 129.03766,
      hint: "양산 시내 한복판, 아침마다 상인들의 목소리가 오가는 재래시장 골목.",
      desc: "쇠솥과 철문을 통째로 삼킨다는 불가사리. 양산 남부시장 창고에 숨어 밤마다 쇠를 갉아 댄다는 소문.",
      origin: "한국 전설 · 《송남잡지》", art: "ironbeast"
    },
    {
      id: "c-kr-jeju-seolmundae", c: "kr", city: "kr-jeju", name: "설문대할망", roman: "Seolmundae Halmang",
      place: "제주시 · 용두암", lat: 33.51604, lng: 126.51199,
      hint: "제주 바닷가 용이 승천하다 굳었다는 바위, 해안 산책로가 이어진 곳.",
      desc: "제주를 빚은 거인 할머니. 용두암 바위도 설문대할망이 돌을 나르다 떨어뜨린 조각이라는 이야기가 전한다.",
      origin: "제주 전설", art: "giant"
    },
    {
      id: "c-kr-jeju-dokkaebi", c: "kr", city: "kr-jeju", name: "도깨비", roman: "Dokkaebi",
      place: "제주시 · 동문재래시장", lat: 33.51224, lng: 126.52759,
      hint: "제주항 근처, 해산물과 귤이 가득한 시장 골목의 야시장.",
      desc: "동문시장 밤 장터에 나타나 귤 한 상자를 몰래 가져간다는 도깨비. 장꾼이 웃으면 도로 놓고 간다고 한다.",
      origin: "한국 민속", art: "horned"
    },
    {
      id: "c-kr-jeju-gumiho", c: "kr", city: "kr-jeju", name: "구미호", roman: "Gumiho",
      place: "제주시 · 사라봉", lat: 33.51813, lng: 126.53985,
      hint: "제주항을 내려다보는 낮은 오름, 정상 정자까지 이어진 산책로.",
      desc: "사라봉 산길을 밤마다 오르내린다는 구미호. 오름 아래 마을에서는 달이 뜨면 여우울음이 들린다고 한다.",
      origin: "한국 민속", art: "fox"
    },
    {
      id: "c-kr-jeju-haetae", c: "kr", city: "kr-jeju", name: "해태", roman: "Haetae",
      place: "제주시 · 제주목관아", lat: 33.51396, lng: 126.52204,
      hint: "조선시대 제주 관청이 있던 곳, 고풍스러운 기와 건물과 돌담 사이 마당.",
      desc: "제주목관아 대문을 지키던 수호 짐승. 돌담 위에 올라앉아 밤마다 관아 마당을 순찰한다는 전설이 있다.",
      origin: "한국 민속 · 조선 관아", art: "haetae"
    },
    {
      id: "c-kr-gyeongju-gumiho", c: "kr", city: "kr-gyeongju", name: "구미호", roman: "Gumiho",
      place: "경주 · 대릉원", lat: 35.83895, lng: 129.21193,
      hint: "왕릉 같은 봉우리들이 잔디로 이어진 고분군, 밤 산책로에 달그림자.",
      desc: "천 년 고도 경주의 왕릉 사이를 거니는 구미호. 신라의 달빛 아래 여인이 되어 사람을 부른다는 이야기.",
      origin: "한국 민속", art: "fox"
    },
    {
      id: "c-kr-gyeongju-imugi", c: "kr", city: "kr-gyeongju", name: "이무기", roman: "Imugi",
      place: "경주 · 동궁과 월지", lat: 35.8347, lng: 129.22644,
      hint: "밤이면 연못에 궁궐 불빛이 비친다는 신라의 연못, 물가 산책로.",
      desc: "월지 연못 깊은 곳에 산다는 이무기. 신라 왕들이 이 연못의 용 기운을 빌렸다는 이야기가 전한다.",
      origin: "한국 민속", art: "serpent"
    },
    {
      id: "c-kr-gyeongju-dokkaebi", c: "kr", city: "kr-gyeongju", name: "도깨비", roman: "Dokkaebi",
      place: "경주 · 황리단길", lat: 35.8389, lng: 129.2098,
      hint: "한옥 가게와 간판이 이어진 골목, 밤마다 등불이 켜지는 거리.",
      desc: "황리단길 골목을 돌아다니며 가게 간판을 바꿔 단다는 도깨비. 밤마다 웃음소리가 골목 끝에서 들린다.",
      origin: "한국 민속", art: "horned"
    },
    {
      id: "c-kr-gyeongju-haetae", c: "kr", city: "kr-gyeongju", name: "해태", roman: "Haetae",
      place: "경주 · 첨성대", lat: 35.8347, lng: 129.21898,
      hint: "돌을 쌓아 올린 신라의 천문대, 넓은 잔디밭 한가운데 우뚝 선 돌탑.",
      desc: "천문대 돌탑을 지키는 해태. 별을 세는 밤이면 첨성대 아래에 앉아 하늘을 올려다본다고 전한다.",
      origin: "한국 민속 · 신라", art: "haetae"
    },
    {
      id: "c-jp-tokyo-kappa", c: "jp", city: "jp-tokyo", name: "갓파", roman: "Kappa",
      place: "도쿄 다이토구 · 우에노 공원(시노바즈 연못)", lat: 35.71008, lng: 139.7728,
      hint: "우에노 공원 안, 연꽃이 가득한 큰 연못의 물가 산책로.",
      desc: "시노바즈 연못 물속에 산다는 갓파. 머리의 접시에 물을 잃으면 힘을 못 쓰고, 예의를 지키면 도와준다고 한다.",
      origin: "일본 요괴 설화", art: "kappa"
    },
    {
      id: "c-jp-tokyo-tengu", c: "jp", city: "jp-tokyo", name: "텐구", roman: "Tengu",
      place: "도쿄 다이토구 · 아사쿠사 센소지", lat: 35.7134, lng: 139.79553,
      hint: "커다란 붉은 등불이 걸린 절, 아사쿠사 상점가 끝의 사찰.",
      desc: "긴 코와 부채를 든 산의 요괴. 옛날 도쿄의 절 지붕 위에 앉아 바람을 일으켰다는 전설이 있다.",
      origin: "일본 요괴 설화", art: "tengu"
    },
    {
      id: "c-jp-tokyo-kitsune", c: "jp", city: "jp-tokyo", name: "키츠네", roman: "Kitsune",
      place: "도쿄 지요다구 · 간다 묘진 신사", lat: 35.70194, lng: 139.76774,
      hint: "도쿄 중심가 언덕 위, 붉은 도리이와 여우 조각상이 있는 신사.",
      desc: "간다 묘진의 사자로 여우 조각상이 서 있는 신사. 밤이면 여우가 신사 마당을 달린다는 이야기가 전한다.",
      origin: "일본 민속 · 신사", art: "fox"
    },
    {
      id: "c-jp-tokyo-nurikabe", c: "jp", city: "jp-tokyo", name: "누리카베", roman: "Nurikabe",
      place: "도쿄 지요다구 · 도쿄역 마루노우치", lat: 35.68115, lng: 139.76598,
      hint: "붉은 벽돌 건물이 길게 늘어선 도쿄역 앞 광장, 줄지어 선 기둥.",
      desc: "밤이 되면 길을 막아서는 벽 요괴. 도쿄역의 긴 벽을 따라 걸으면 괜히 앞이 막혔다고 느껴진다는 소문.",
      origin: "일본 요괴 설화", art: "wall"
    },
    {
      id: "c-jp-kyoto-kitsune", c: "jp", city: "jp-kyoto", name: "키츠네", roman: "Kitsune",
      place: "교토 후시미구 · 후시미 이나리 신사", lat: 34.96752, lng: 135.77971,
      hint: "주홍빛 도리이가 산길을 따라 빽빽이 이어진 신사, 여우 석상이 지키는 길.",
      desc: "천 개의 도리이를 지나면 여우들이 길을 인도한다는 후시미 이나리. 붉은 주홍빛은 여우의 탈 색이라고 전한다.",
      origin: "일본 민속 · 신사", art: "fox"
    },
    {
      id: "c-jp-kyoto-tengu", c: "jp", city: "jp-kyoto", name: "텐구", roman: "Tengu",
      place: "교토 히가시야마구 · 야사카 신사", lat: 35.0036, lng: 135.77826,
      hint: "기온거리 끝, 붉은 문이 세워진 교토의 오래된 신사.",
      desc: "야사카 신사 뒤편 히가시야마 산길에 산다는 텐구. 밤마다 산을 내려와 교토 거리를 내려다본다고 한다.",
      origin: "일본 요괴 설화", art: "tengu"
    },
    {
      id: "c-jp-kyoto-kappa", c: "jp", city: "jp-kyoto", name: "갓파", roman: "Kappa",
      place: "교토 · 가모가와 시조교", lat: 35.00382, lng: 135.7715,
      hint: "교토를 가로지르는 강, 시조 대교 아래 물가 산책로.",
      desc: "가모가와 강둑에 산다는 갓파. 여름마다 강가에 앉아 지나가는 사람들에게 오이를 내밀었다는 전설.",
      origin: "일본 요괴 설화", art: "kappa"
    },
    {
      id: "c-jp-kyoto-nurikabe", c: "jp", city: "jp-kyoto", name: "누리카베", roman: "Nurikabe",
      place: "교토 나카교구 · 니조성", lat: 35.01401, lng: 135.74854,
      hint: "해자와 성벽이 둘러싼 옛 성, 돌담과 성문이 이어진 곳.",
      desc: "니조성의 돌담 사이에 숨어 사람들을 막는다는 벽 요괴. 해자 물가의 성벽 너머로 모습을 드러낸다.",
      origin: "일본 요괴 설화", art: "wall"
    },
    {
      id: "c-jp-osaka-nurikabe", c: "jp", city: "jp-osaka", name: "누리카베", roman: "Nurikabe",
      place: "오사카 주오구 · 오사카성", lat: 34.68718, lng: 135.5254,
      hint: "커다란 해자와 높은 돌담이 겹겹이 둘러싼 오사카의 옛 성.",
      desc: "오사카성 높은 돌담 틈에 살며, 밤마다 해자 다리에서 길을 막는다는 벽 요괴.",
      origin: "일본 요괴 설화", art: "wall"
    },
    {
      id: "c-jp-osaka-kappa", c: "jp", city: "jp-osaka", name: "갓파", roman: "Kappa",
      place: "오사카 주오구 · 도톤보리", lat: 34.66903, lng: 135.50157,
      hint: "큰 간판들이 줄지어 선 운하, 붉은 다리를 건너는 상점가 거리.",
      desc: "도톤보리 운하 물속에 숨어 지나가는 이의 발목을 잡는다는 갓파. 큰 간판을 올려다보는 사람을 노린다.",
      origin: "일본 요괴 설화", art: "kappa"
    },
    {
      id: "c-jp-osaka-kitsune", c: "jp", city: "jp-osaka", name: "키츠네", roman: "Kitsune",
      place: "오사카 스미요시구 · 스미요시 타이샤", lat: 34.613, lng: 135.4931,
      hint: "붉은 아치교를 건너면 나타나는 오래된 신사, 도리이가 늘어선 참배길.",
      desc: "스미요시 타이샤의 사자로 여우가 지키는 신사. 밤이면 도리이 아래에 여우가 앉아 달을 본다고 한다.",
      origin: "일본 민속 · 신사", art: "fox"
    },
    {
      id: "c-jp-sapporo-kitsune", c: "jp", city: "jp-sapporo", name: "키츠네", roman: "Kitsune",
      place: "삿포로 주오구 · 홋카이도 신궁", lat: 43.05458, lng: 141.3092,
      hint: "욱욱한 숲길 끝에 자리한 북해도의 오래된 신사, 여우 조각상이 있는 참배길.",
      desc: "홋카이도 신궁의 숲길에 산다는 키츠네. 겨울 눈이 쌓이면 여우 발자국만이 신궁을 오간다고 한다.",
      origin: "일본 민속 · 신사", art: "fox"
    },
    {
      id: "c-jp-sapporo-tengu", c: "jp", city: "jp-sapporo", name: "텐구", roman: "Tengu",
      place: "삿포로 주오구 · 오도리 공원", lat: 43.0599, lng: 141.34751,
      hint: "삿포로 한복판을 가로지르는 긴 공원, 분수대와 나무들이 이어진 산책로.",
      desc: "오도리 공원의 높은 나무 위에 앉아 북해도의 바람을 다룬다는 텐구. 겨울 축제의 불빛 아래에 모습을 드러낸다.",
      origin: "일본 요괴 설화", art: "tengu"
    },
    {
      id: "c-jp-sapporo-kappa", c: "jp", city: "jp-sapporo", name: "갓파", roman: "Kappa",
      place: "삿포로 히가시구 · 모에레누마 공원", lat: 43.12203, lng: 141.42855,
      hint: "인공으로 만든 넓은 언덕과 유리 피라미드가 있는 공원, 연못과 개울이 흐르는 곳.",
      desc: "모에레누마 공원의 개울가에 산다는 갓파. 겨울 얼음 아래로 숨어 겨울잠을 잔다고 전한다.",
      origin: "일본 요괴 설화", art: "kappa"
    },
    {
      id: "c-cn-beijing-dragon", c: "cn", city: "cn-beijing", name: "용", roman: "Long",
      place: "베이징 둥청구 · 천단공원", lat: 39.87991, lng: 116.40287,
      hint: "둥근 푸른 기와 건물이 서 있는 커다란 제단 공원, 소나무 숲길.",
      desc: "하늘에 제사를 지내던 천단에 깃들었다는 하늘의 용. 비를 부르는 푸른 비늘의 몸집이 구름 사이로 보인다는 전설.",
      origin: "중국 신화", art: "dragon"
    },
    {
      id: "c-cn-beijing-phoenix", c: "cn", city: "cn-beijing", name: "봉황", roman: "Fenghuang",
      place: "베이징 시청구 · 경산공원", lat: 39.92446, lng: 116.3904,
      hint: "자금성 바로 북쪽 언덕, 꼭대기 정자에서 궁궐 지붕이 내려다보이는 공원.",
      desc: "경산공원 정자 위에 앉아 궁궐을 내려다본다는 봉황. 오색 깃털이 해 뜰 때마다 지붕 위에 번쩍인다고 전한다.",
      origin: "중국 신화", art: "phoenix"
    },
    {
      id: "c-cn-beijing-gumiho", c: "cn", city: "cn-beijing", name: "구미호", roman: "Jiuweihu",
      place: "베이징 시차하이", lat: 39.93595, lng: 116.39006,
      hint: "자금성 서쪽 호수 세 개가 이어진 곳, 다리와 버드나무가 늘어선 호숫가 산책로.",
      desc: "시차하이 호숫가에 밤마다 아름다운 여인으로 나타난다는 구미호. 달빛에 비친 꼬리 그림자를 본 사람은 아무도 없다.",
      origin: "중국 고전 전설", art: "fox"
    },
    {
      id: "c-cn-shanghai-pixiu", c: "cn", city: "cn-shanghai", name: "피슈", roman: "Pixiu",
      place: "상하이 황푸구 · 예원", lat: 31.22893, lng: 121.48798,
      hint: "중국식 정원과 지붕이 겹겹이 이어진 옛 시장가, 돌다리와 연못이 있는 곳.",
      desc: "재물을 끌어들이고 내보내지 않는다는 상상의 짐승. 예원 시장의 상점마다 피슈 조각이 놓인 이유를 밤이면 알게 된다.",
      origin: "중국 신화", art: "qilin"
    },
    {
      id: "c-cn-shanghai-dragon", c: "cn", city: "cn-shanghai", name: "용", roman: "Long",
      place: "상하이 푸둥 · 루자쭈이", lat: 31.24017, lng: 121.49794,
      hint: "높은 빌딩 숲 사이, 동방명주 탑이 우뚝 서 있는 황푸강 동쪽 지구.",
      desc: "황푸강 위로 승천한다는 용. 밤마다 마천루 불빛 사이를 은빛 몸집이 지나간다는 이야기가 전한다.",
      origin: "중국 신화", art: "dragon"
    },
    {
      id: "c-cn-shanghai-qilin", c: "cn", city: "cn-shanghai", name: "기린", roman: "Qilin",
      place: "상하이 징안구 · 징안사", lat: 31.22521, lng: 121.44079,
      hint: "도심 한복판 금빛 지붕의 절, 높은 사찰 건물이 줄지어 선 곳.",
      desc: "징안사 금빛 지붕 위에 내려앉는다는 기린. 선한 사람 앞에만 모습을 보인다는 상서로운 짐승.",
      origin: "중국 신화", art: "qilin"
    },
    {
      id: "c-cn-xian-dragon", c: "cn", city: "cn-xian", name: "용", roman: "Long",
      place: "시안 · 영녕문(성벽 남문)", lat: 34.2531, lng: 108.94232,
      hint: "도시를 빙 둘러싼 거대한 성벽과 으리으리한 남문 성루.",
      desc: "시안 성벽을 타고 하늘로 올랐다는 용. 성루 지붕 위로 검은 구름이 모이면 성벽 아래로 비가 쏟아진다.",
      origin: "중국 신화", art: "dragon"
    },
    {
      id: "c-cn-xian-qilin", c: "cn", city: "cn-xian", name: "기린", roman: "Qilin",
      place: "시안 · 대안탑(대자은사)", lat: 34.2198, lng: 108.95943,
      hint: "오층으로 우뚝 선 옛 탑, 탑을 중심으로 절과 광장이 펼쳐진 곳.",
      desc: "대안탑 아래에 잠들어 있다는 기린. 탑이 울리는 종소리에 맞춰 광장을 한 바퀴 돈다고 전한다.",
      origin: "중국 신화", art: "qilin"
    },
    {
      id: "c-cn-xian-gumiho", c: "cn", city: "cn-xian", name: "구미호", roman: "Jiuweihu",
      place: "시안 · 베이위안먼(무슬림구)", lat: 34.26337, lng: 108.93893,
      hint: "양고기와 향신료 노점이 빼곡한 골목, 붉은 등불이 밤새 켜지는 거리.",
      desc: "베이위안먼 골목을 돌아다니며 향기를 풍긴다는 구미호. 등불 아래에서 사람으로 변해 사탕을 나눠 준다고 한다.",
      origin: "중국 고전 전설", art: "fox"
    },
    {
      id: "c-cn-chengdu-phoenix", c: "cn", city: "cn-chengdu", name: "봉황", roman: "Fenghuang",
      place: "청두 칭양구 · 인민공원", lat: 30.65972, lng: 104.05482,
      hint: "찻집과 연못, 대나무 숲이 있는 청두 도심의 오래된 공원.",
      desc: "인민공원 연못 위로 날아든다는 봉황. 찻집 지붕에 내려앉아 차 향기를 즐긴다는 이야기가 전한다.",
      origin: "중국 신화", art: "phoenix"
    },
    {
      id: "c-cn-chengdu-pixiu", c: "cn", city: "cn-chengdu", name: "피슈", roman: "Pixiu",
      place: "청두 · 진리 옛거리", lat: 30.64871, lng: 104.04739,
      hint: "삼국시대 전통 건물이 늘어선 거리, 붉은 등불과 향긋한 노점이 가득한 곳.",
      desc: "진리 거리의 상점들을 지키는 피슈. 밤마다 노점의 동전을 모아 어딘가로 사라진다고 한다.",
      origin: "중국 신화", art: "qilin"
    },
    {
      id: "c-cn-chengdu-gumiho", c: "cn", city: "cn-chengdu", name: "구미호", roman: "Jiuweihu",
      place: "청두 · 콴자이샹즈", lat: 30.66471, lng: 104.04707,
      hint: "청나라 양식의 골목과 벽돌 담이 이어진 옛 거리, 대나무가 우거진 골목.",
      desc: "콴자이샹즈 대나무 골목에서 사람으로 둔갑해 나타난다는 구미호. 달빛에 비친 그림자만 꼬리가 아홉이다.",
      origin: "중국 고전 전설", art: "fox"
    },
    {
      id: "c-eg-cairo-anubis", c: "eg", city: "eg-cairo", name: "아누비스", roman: "Anubis",
      place: "카이로 · 칸 엘 칼릴리 시장", lat: 30.04894, lng: 31.26134,
      hint: "좁은 골목마다 향신료와 등불이 가득한 이슬람 구역의 옛 시장.",
      desc: "칸 엘 칼릴리 시장의 밤 골목을 지키는 재칼 머리 신. 사라진 물건은 아누비스가 저울에 달아 갈 곳을 안다고 전한다.",
      origin: "고대 이집트 신화", art: "jackal"
    },
    {
      id: "c-eg-cairo-bastet", c: "eg", city: "eg-cairo", name: "바스테트", roman: "Bastet",
      place: "카이로 · 카이로 타워", lat: 30.04601, lng: 31.22431,
      hint: "나일강 한가운데 섬에 세워진 높은 전망 타워, 강을 내려다보는 공원.",
      desc: "고양이 머리 여신 바스테트. 카이로 타워가 선 자말레크 섬의 고양이들은 모두 그녀의 눈이라는 이야기가 전한다.",
      origin: "고대 이집트 신화", art: "cat"
    },
    {
      id: "c-eg-cairo-horus", c: "eg", city: "eg-cairo", name: "호루스", roman: "Horus",
      place: "카이로 · 타흐리르 광장", lat: 30.04439, lng: 31.23575,
      hint: "카이로 한복판의 커다란 광장, 이집트 박물관 건물이 마주한 곳.",
      desc: "매의 머리를 한 하늘의 신. 타흐리르 광장 위를 날아 이집트 박물관의 유물을 지킨다는 전설이 있다.",
      origin: "고대 이집트 신화", art: "falcon"
    },
    {
      id: "c-eg-luxor-horus", c: "eg", city: "eg-luxor", name: "호루스", roman: "Horus",
      place: "룩소르 · 카르낙 신전", lat: 25.72043, lng: 32.65413,
      hint: "거대한 돌기둥과 오벨리스크가 늘어선 신전, 숫양 조각상이 지키는 참배길.",
      desc: "카르낙 신전의 숫양 머리 스핑크스 너머를 지키는 매 신. 해가 지면 신전 지붕 위에 날아앉는다고 한다.",
      origin: "고대 이집트 신화", art: "falcon"
    },
    {
      id: "c-eg-luxor-anubis", c: "eg", city: "eg-luxor", name: "아누비스", roman: "Anubis",
      place: "룩소르 · 룩소르 신전", lat: 25.69953, lng: 32.63907,
      hint: "나일강 동쪽 강가에 자리한 신전, 밤이면 조명이 기둥을 비추는 곳.",
      desc: "룩소르 신전의 거대한 기둥 사이를 거닌다는 아누비스. 신전 벽의 부조 속에서 밤마다 걸어 나온다는 전설.",
      origin: "고대 이집트 신화", art: "jackal"
    },
    {
      id: "c-eg-luxor-sphinx", c: "eg", city: "eg-luxor", name: "스핑크스", roman: "Sphinx",
      place: "룩소르 · 스핑크스 대로", lat: 25.70862, lng: 32.64886,
      hint: "카르낙과 룩소르를 잇는 길, 양쪽에 스핑크스 조각상이 늘어선 대로.",
      desc: "스핑크스 대로의 조각상들이 밤마다 하나둘 고개를 돌린다는 전설. 끝없는 수수께끼를 내는 수호자.",
      origin: "고대 이집트 신화", art: "sphinx"
    },
    {
      id: "c-eg-alexandria-bastet", c: "eg", city: "eg-alexandria", name: "바스테트", roman: "Bastet",
      place: "알렉산드리아 · 알렉산드리아 도서관", lat: 31.20866, lng: 29.90893,
      hint: "거대한 원형 지붕의 도서관, 해안 도로 옆 계단 광장이 있는 곳.",
      desc: "알렉산드리아 도서관 서가 사이를 돌아다닌다는 고양이 여신. 밤마다 고서 위에 앉아 달을 바라본다.",
      origin: "고대 이집트 신화", art: "cat"
    },
    {
      id: "c-eg-alexandria-osiris", c: "eg", city: "eg-alexandria", name: "오시리스", roman: "Osiris",
      place: "알렉산드리아 · 폼페이 기둥", lat: 31.18194, lng: 29.89652,
      hint: "높은 돌기둥 하나가 우뚝 선 언덕, 유적 공원이 펼쳐진 곳.",
      desc: "죽음과 부활의 신 오시리스. 폼페이 기둥 아래에서 정오가 되면 기둥 그림자가 그를 깨운다는 이야기가 전한다.",
      origin: "고대 이집트 신화", art: "mummy"
    },
    {
      id: "c-eg-alexandria-set", c: "eg", city: "eg-alexandria", name: "세트", roman: "Set",
      place: "알렉산드리아 · 카이트베이 요새", lat: 31.21368, lng: 29.88541,
      hint: "바다 위로 돌출한 옛 요새, 지중해를 바라보는 성벽과 탑.",
      desc: "사막과 폭풍의 신 세트. 지중해 파도를 불러 요새 성벽을 넘으려 한다는 폭풍의 전설이 전한다.",
      origin: "고대 이집트 신화", art: "set"
    },
    {
      id: "c-eg-aswan-horus", c: "eg", city: "eg-aswan", name: "호루스", roman: "Horus",
      place: "아스완 · 필레 신전", lat: 24.02525, lng: 32.88419,
      hint: "나일강 섬에 세워진 신전, 배를 타고 건너가야 만나는 고대 유적.",
      desc: "필레 섬의 매 신 호루스. 나일강 안개가 끼는 아침이면 섬 위를 날아 강을 지킨다고 한다.",
      origin: "고대 이집트 신화", art: "falcon"
    },
    {
      id: "c-eg-aswan-osiris", c: "eg", city: "eg-aswan", name: "오시리스", roman: "Osiris",
      place: "아스완 · 아스완 시장", lat: 24.09569, lng: 32.89978,
      hint: "향신료와 대추, 누비아 공예품이 가득한 아스완의 재래시장 골목.",
      desc: "아스완 시장의 노점 사이를 지나가는 오시리스. 나일강 홍수가 시작되면 시장 입구에 모습을 보인다는 전설.",
      origin: "고대 이집트 신화", art: "mummy"
    },
    {
      id: "c-eg-aswan-set", c: "eg", city: "eg-aswan", name: "세트", roman: "Set",
      place: "아스완 · 아스완 식물원", lat: 24.09376, lng: 32.88685,
      hint: "나일강 한가운데 있는 섬 정원, 온갖 열대 식물이 우거진 곳.",
      desc: "사막의 신 세트가 나일강 섬까지 와서 식물원 나무 그늘에 숨는다는 이야기. 한밤중 폭풍이 몰아칠 때 섬이 흔들린다.",
      origin: "고대 이집트 신화", art: "set"
    },
    {
      id: "c-gr-athens-centaur", c: "gr", city: "gr-athens", name: "켄타우로스", roman: "Centaur",
      place: "아테네 · 국립정원", lat: 37.97358, lng: 23.73779,
      hint: "아테네 한복판의 커다란 정원, 오솔길과 분수대가 이어진 곳.",
      desc: "국립정원 숲길을 말발굽 소리로 달린다는 켄타우로스. 정원 분수대 물을 마시면 길을 가르쳐 준다고 한다.",
      origin: "그리스 신화", art: "centaur"
    },
    {
      id: "c-gr-athens-gorgon", c: "gr", city: "gr-athens", name: "메두사", roman: "Medusa",
      place: "아테네 · 플라카 구시가지", lat: 37.97285, lng: 23.73006,
      hint: "좁고 하얀 골목이 미로처럼 이어진 아크로폴리스 아래 옛 마을.",
      desc: "플라카 골목 벽화 속에 숨어 있다는 메두사. 밤이면 골목 끝에서 돌처럼 굳은 고양이 조각이 늘어난다고 한다.",
      origin: "그리스 신화", art: "gorgon"
    },
    {
      id: "c-gr-athens-pegasus", c: "gr", city: "gr-athens", name: "페가수스", roman: "Pegasus",
      place: "아테네 · 필로파포스 언덕", lat: 37.96756, lng: 23.72212,
      hint: "아크로폴리스를 바라보는 낮은 언덕, 소나무 산책로가 이어진 곳.",
      desc: "필로파포스 언덕에서 날개를 펼쳤다는 페가수스. 아테네 지붕 위를 밤하늘로 가로지른다고 전한다.",
      origin: "그리스 신화", art: "pegasus"
    },
    {
      id: "c-gr-athens-cyclops", c: "gr", city: "gr-athens", name: "키클롭스", roman: "Cyclops",
      place: "아테네 · 아크로폴리스", lat: 37.97169, lng: 23.72632,
      hint: "높은 바위 언덕 위, 파르테논 신전의 대리석 기둥이 서 있는 유적.",
      desc: "아크로폴리스의 거대한 대리석 돌을 옮겼다는 외눈 거인. 신전 기둥 그림자 속에서 잠을 잔다고 한다.",
      origin: "그리스 신화", art: "cyclops"
    },
    {
      id: "c-gr-thessaloniki-gorgon", c: "gr", city: "gr-thessaloniki", name: "메두사", roman: "Medusa",
      place: "테살로니키 · 백탑", lat: 40.62633, lng: 22.94838,
      hint: "바닷가 산책로 끝, 하얀 원형 탑이 우뚝 선 해변 광장.",
      desc: "백탑 꼭대기에서 바다를 내려다본다는 메두사. 탑을 올려다보면 잠시 발이 얼어붙는 느낌이 든다고 한다.",
      origin: "그리스 신화", art: "gorgon"
    },
    {
      id: "c-gr-thessaloniki-centaur", c: "gr", city: "gr-thessaloniki", name: "켄타우로스", roman: "Centaur",
      place: "테살로니키 · 아리스토텔레스 광장", lat: 40.63234, lng: 22.9409,
      hint: "기둥과 카페가 늘어선 아치형 광장, 바다 쪽으로 열린 도시의 중심.",
      desc: "아리스토텔레스 광장 대리석 바닥을 달리는 켄타우로스. 밤마다 광장 끝 바다를 향해 달려간다는 전설.",
      origin: "그리스 신화", art: "centaur"
    },
    {
      id: "c-gr-thessaloniki-hydra", c: "gr", city: "gr-thessaloniki", name: "히드라", roman: "Hydra",
      place: "테살로니키 · 블라타돈 수도원", lat: 40.6419, lng: 22.95463,
      hint: "아노 폴리 언덕 위, 붉은 벽돌과 돌담이 둘러싼 오래된 수도원.",
      desc: "수도원 지하 물길에 산다는 머리 아홉의 히드라. 비 오는 날 수도원 마당에 물웅덩이가 늘어난다고 한다.",
      origin: "그리스 신화", art: "hydra"
    },
    {
      id: "c-gr-heraklion-minotaur", c: "gr", city: "gr-heraklion", name: "미노타우로스", roman: "Minotaur",
      place: "이라클리오 · 쿨레스 요새", lat: 35.34281, lng: 25.1343,
      hint: "항구 입구 바다 위에 세워진 낮은 요새, 돌벽과 포대가 이어진 곳.",
      desc: "크레타의 미궁에 갇혔던 미노타우로스. 요새 지하 통로가 옛 미궁과 이어져 있다는 수수께끼의 소문.",
      origin: "그리스 신화", art: "minotaur"
    },
    {
      id: "c-gr-heraklion-pegasus", c: "gr", city: "gr-heraklion", name: "페가수스", roman: "Pegasus",
      place: "이라클리오 · 엘 그레코 공원", lat: 35.34009, lng: 25.13332,
      hint: "이라클리오 항구 근처, 동상과 나무들이 있는 작은 도시 공원.",
      desc: "엘 그레코 공원의 나무 그늘에 날개를 접고 앉아 있는 페가수스. 항구에 배가 들어오면 하늘로 날아 오른다고 한다.",
      origin: "그리스 신화", art: "pegasus"
    },
    {
      id: "c-gr-heraklion-cyclops", c: "gr", city: "gr-heraklion", name: "키클롭스", roman: "Cyclops",
      place: "이라클리오 · 고고학 박물관", lat: 35.33914, lng: 25.13742,
      hint: "크레타 문명의 유물이 가득한 박물관, 돌 조각과 벽화가 전시된 곳.",
      desc: "박물관 돌기둥에 숨었다는 외눈 거인. 밤마다 전시실을 돌며 크레타의 옛 돌을 세고 있다는 이야기.",
      origin: "그리스 신화", art: "cyclops"
    },
    {
      id: "c-gr-rhodes-hydra", c: "gr", city: "gr-rhodes", name: "히드라", roman: "Hydra",
      place: "로도스 · 만드라키 항구", lat: 36.4489, lng: 28.22592,
      hint: "사슴 동상이 서 있는 항구 입구, 요트와 배들이 늘어선 부두.",
      desc: "만드라키 항구 물속에 살았다는 머리 아홉의 히드라. 배가 지나갈 때마다 물결 아래 머리를 내민다는 전설.",
      origin: "그리스 신화", art: "hydra"
    },
    {
      id: "c-gr-rhodes-cyclops", c: "gr", city: "gr-rhodes", name: "키클롭스", roman: "Cyclops",
      place: "로도스 · 대장기사 궁전", lat: 36.44548, lng: 28.22416,
      hint: "성벽으로 둘러싸인 중세 구시가지, 성문과 돌길이 이어진 성.",
      desc: "로도스 성벽의 거대한 돌을 쌓았다는 외눈 거인. 성문 위 탑에서 밤마다 바다를 살핀다고 한다.",
      origin: "그리스 신화", art: "cyclops"
    },
    {
      id: "c-gr-rhodes-gorgon", c: "gr", city: "gr-rhodes", name: "메두사", roman: "Medusa",
      place: "로도스 · 엘리 해변", lat: 36.45555, lng: 28.22173,
      hint: "로도스 최북단의 모래사장, 해변을 따라 카페가 늘어선 곳.",
      desc: "엘리 해변의 자갈 사이로 시선을 피해 숨어든 메두사. 그녀를 바라본 사람은 바위가 되었다는 이야기가 전한다.",
      origin: "그리스 신화", art: "gorgon"
    },
    {
      id: "c-fr-paris-gargoyle", c: "fr", city: "fr-paris", name: "가르구이", roman: "Gargouille",
      place: "파리 · 노트르담 대성당", lat: 48.85294, lng: 2.35005,
      hint: "시테섬 한복판, 쌍둥이 탑과 장미 창이 있는 고딕 대성당.",
      desc: "노트르담 대성당 추녀 끝에서 파리를 내려다보는 가고일. 밤마다 울리는 종소리에 맞춰 날개를 편다는 전설.",
      origin: "프랑스 전설", art: "gargoyle"
    },
    {
      id: "c-fr-paris-melusine", c: "fr", city: "fr-paris", name: "멜뤼진", roman: "Mélusine",
      place: "파리 · 퐁뇌프 다리", lat: 48.8578, lng: 2.34192,
      hint: "시테섬 끝과 센강 양안을 잇는 가장 오래된 돌다리.",
      desc: "센강 물길을 따라 파리에 올라온다는 물의 요정 멜뤼진. 퐁뇌프 교각 아래에서 꼬리를 감고 앉아 있다는 소문.",
      origin: "프랑스 전설", art: "mermaid"
    },
    {
      id: "c-fr-paris-lutin", c: "fr", city: "fr-paris", name: "루탱", roman: "Lutin",
      place: "파리 · 뤽상부르 공원", lat: 48.84672, lng: 2.33641,
      hint: "초록 의자와 연못, 잘 다듬은 정원이 펼쳐진 파리의 도심 공원.",
      desc: "뤽상부르 공원 연못가에 숨어 장난을 치는 루탱. 모자를 벗기고 사탕을 빼앗아 간다는 장난꾸러기 요정.",
      origin: "프랑스 민속", art: "imp"
    },
    {
      id: "c-fr-lyon-gargoyle", c: "fr", city: "fr-lyon", name: "가르구이", roman: "Gargouille",
      place: "리옹 · 생장 대성당", lat: 45.76071, lng: 4.82742,
      hint: "구시가지 언덕 위, 높은 첨탑과 스테인드글라스가 있는 고딕 성당.",
      desc: "생장 대성당 지붕 위에서 리옹을 내려다보는 가고일. 구시가지 골목의 안개가 짙어지면 날개를 펴고 날아오른다.",
      origin: "프랑스 전설", art: "gargoyle"
    },
    {
      id: "c-fr-lyon-melusine", c: "fr", city: "fr-lyon", name: "멜뤼진", roman: "Mélusine",
      place: "리옹 · 손강 셀레스탱 부두", lat: 45.75975, lng: 4.83017,
      hint: "구시가지 아래로 흐르는 손강, 강변 걷기 좋은 돌부두.",
      desc: "손강 나룻배 아래에 숨어 사는 멜뤼진. 물살이 잔잔한 밤이면 다리 밑에서 노래를 부른다는 전설.",
      origin: "프랑스 전설", art: "mermaid"
    },
    {
      id: "c-fr-lyon-lutin", c: "fr", city: "fr-lyon", name: "루탱", roman: "Lutin",
      place: "리옹 · 벨쿠르 광장", lat: 45.75752, lng: 4.832,
      hint: "리옹 한복판의 넓은 광장, 루이 14세 동상이 서 있는 곳.",
      desc: "벨쿠르 광장의 비둘기들을 부린다는 루탱. 밤마다 광장 분수대를 돌며 짓궂은 장난을 친다고 한다.",
      origin: "프랑스 민속", art: "imp"
    },
    {
      id: "c-fr-marseille-tarasque", c: "fr", city: "fr-marseille", name: "타라스크", roman: "Tarasque",
      place: "마르세유 · 옛 항구", lat: 43.29458, lng: 5.36928,
      hint: "배들이 정박한 커다란 항구, 해산물 노점과 카페가 늘어선 물가.",
      desc: "옛 항구 물속에 숨어 있다는 괴물 타라스크. 항구에 안개가 끼면 커다란 등껍질이 수면 위로 드러난다고 한다.",
      origin: "프랑스 전설", art: "tarasque"
    },
    {
      id: "c-fr-marseille-melusine", c: "fr", city: "fr-marseille", name: "멜뤼진", roman: "Mélusine",
      place: "마르세유 · 칼랑크 해안", lat: 43.22943, lng: 5.40343,
      hint: "흰 석회암 절벽과 푸른 바다가 이어진 해안 국립공원 산책로.",
      desc: "칼랑크 바다 동굴에 산다는 물의 요정 멜뤼진. 절벽 틈 바다로 뛰어내려 꼬리로 물결을 그린다고 전한다.",
      origin: "프랑스 전설", art: "mermaid"
    },
    {
      id: "c-fr-marseille-gargoyle", c: "fr", city: "fr-marseille", name: "가르구이", roman: "Gargouille",
      place: "마르세유 · 노트르담 드 라 가르드", lat: 43.28395, lng: 5.37124,
      hint: "언덕 위에서 마르세유 시내와 바다를 내려다보는 성당, 종탑 꼭대기 동상.",
      desc: "노트르담 드 라 가르드 성당의 종탑 위에 앉은 가고일. 마르세유 항구를 향해 날개를 펼친다는 전설.",
      origin: "프랑스 전설", art: "gargoyle"
    },
    {
      id: "c-fr-strasbourg-lutin", c: "fr", city: "fr-strasbourg", name: "루탱", roman: "Lutin",
      place: "스트라스부르 · 그랑드 일", lat: 48.58296, lng: 7.74783,
      hint: "운하에 둘러싸인 구시가지 섬, 반목조 집과 자갈길이 이어진 곳.",
      desc: "그랑드 일 골목마다 크리스마스 장식을 훔쳐 간다는 루탱. 골목 끝에서 종소리가 나면 이미 사라진 뒤다.",
      origin: "프랑스·알자스 민속", art: "imp"
    },
    {
      id: "c-fr-strasbourg-gargantua", c: "fr", city: "fr-strasbourg", name: "가르강튀아", roman: "Gargantua",
      place: "스트라스부르 · 스트라스부르 대성당", lat: 48.58189, lng: 7.75105,
      hint: "분홍빛 사암으로 지은 성당, 뾰족한 단일 첨탑이 하늘로 솟은 곳.",
      desc: "거인 가르강튀아가 성당 첨탑을 보고 한 입에 삼킬 뻔했다는 전설. 첨탑 꼭대기에서 지금도 스트라스부르를 굽어본다.",
      origin: "프랑스 문학·전설", art: "giant"
    },
    {
      id: "c-fr-strasbourg-melusine", c: "fr", city: "fr-strasbourg", name: "멜뤼진", roman: "Mélusine",
      place: "스트라스부르 · 보방 댐", lat: 48.5796, lng: 7.738,
      hint: "일강을 가로지르는 옛 방어 댐, 다리 위에서 강과 지붕들을 내려다보는 곳.",
      desc: "일강 물길을 지키는 멜뤼진. 보방 댐 아래 물보라 속에서 달빛을 받으면 모습을 드러낸다고 한다.",
      origin: "프랑스 전설", art: "mermaid"
    },
    {
      id: "c-br-rio-curupira", c: "br", city: "br-rio", name: "쿠루피라", roman: "Curupira",
      place: "리우 · 코르코바도", lat: -22.95195, lng: -43.21058,
      hint: "리우를 내려다보는 높은 산, 숲길을 따라 거대한 예수상이 솟은 곳.",
      desc: "발이 뒤집혀 발자국을 거꾸로 남기는 숲의 수호자. 코르코바도 숲길을 잃은 등산객을 산속으로 데려간다는 전설.",
      origin: "브라질 원주민 전승", art: "imp"
    },
    {
      id: "c-br-rio-saci", c: "br", city: "br-rio", name: "사시 페레레", roman: "Saci-Pererê",
      place: "리우 · 코파카바나 해변", lat: -22.9757, lng: -43.18662,
      hint: "물결무늬 보도가 이어진 긴 모래사장, 호텔과 카페가 늘어선 해변.",
      desc: "빨간 모자를 쓰고 한쪽 다리로 폴짝거리며 달린다는 사시. 해변의 모래성과 비치볼을 몰래 가져간다.",
      origin: "브라질 민속", art: "imp"
    },
    {
      id: "c-br-rio-iara", c: "br", city: "br-rio", name: "이아라", roman: "Iara",
      place: "리우 · 로드리고 지 프레이타스 호수", lat: -22.97163, lng: -43.21206,
      hint: "도심 한가운데 있는 고요한 호수, 주변으로 산책로와 공원이 둘러싼 곳.",
      desc: "호숫가에 노래를 부르며 지나가는 사람을 물속으로 끌어들인다는 물의 여인. 달빛 아래 호수에 긴 머리가 비친다.",
      origin: "브라질 민속", art: "mermaid"
    },
    {
      id: "c-br-saopaulo-curupira", c: "br", city: "br-saopaulo", name: "쿠루피라", roman: "Curupira",
      place: "상파울루 · 이비라푸에라 공원", lat: -23.58771, lng: -46.65852,
      hint: "도시 한복판의 거대한 공원, 호수와 현대 미술관 건물이 이어진 곳.",
      desc: "이비라푸에라 공원 호숫가 숲에 사는 쿠루피라. 공원에서 길을 잃은 사람의 발자국을 거꾸로 돌려놓는다.",
      origin: "브라질 원주민 전승", art: "imp"
    },
    {
      id: "c-br-saopaulo-saci", c: "br", city: "br-saopaulo", name: "사시 페레레", roman: "Saci-Pererê",
      place: "상파울루 · 파울리스타 거리", lat: -23.55789, lng: -46.66028,
      hint: "마천루 사이로 뻗은 큰 길, 상점과 문화센터가 이어진 도시의 중심 거리.",
      desc: "파울리스타 거리에서 폴짝거리며 돌아다니는 사시. 신호등을 바꾸고 오토바이 소리를 흉내 낸다는 장난꾸러기.",
      origin: "브라질 민속", art: "imp"
    },
    {
      id: "c-br-saopaulo-iara", c: "br", city: "br-saopaulo", name: "이아라", roman: "Iara",
      place: "상파울루 · 빌라로부스 공원", lat: -23.54628, lng: -46.72373,
      hint: "핀헤이루스 강가의 넓은 공원, 자전거길과 큰 수영장·호수가 있는 곳.",
      desc: "빌라로부스 공원 호수에 사는 물의 여인. 밤이면 강가 산책로에서 노랫소리가 들린다는 이야기가 전한다.",
      origin: "브라질 민속", art: "mermaid"
    },
    {
      id: "c-br-manaus-boto", c: "br", city: "br-manaus", name: "부투", roman: "Boto",
      place: "마나우스 · 아마조나스 극장", lat: -3.13028, lng: -60.02341,
      hint: "아마존 한복판, 화려한 타일 돔이 빛나는 19세기 오페라 극장.",
      desc: "강돌고래 부투가 밤이면 멋진 신사로 변해 무도회에 나타난다는 전설. 아마조나스 극장 무도회에서 그를 본 사람이 있다.",
      origin: "브라질 아마존 전설", art: "dolphin"
    },
    {
      id: "c-br-manaus-curupira", c: "br", city: "br-manaus", name: "쿠루피라", roman: "Curupira",
      place: "마나우스 · 민두 공원", lat: -3.08904, lng: -60.01219,
      hint: "마나우스 시내를 흐르는 작은 개울을 따라 숲이 남아 있는 도시 공원.",
      desc: "민두 공원 숲에 숨어 사는 쿠루피라. 개울을 건너는 사람의 발자국을 거꾸로 바꿔 놓는다.",
      origin: "브라질 원주민 전승", art: "imp"
    },
    {
      id: "c-br-manaus-iara", c: "br", city: "br-manaus", name: "이아라", roman: "Iara",
      place: "마나우스 · 아돌포 리스보아 시장", lat: -3.13995, lng: -60.02355,
      hint: "네그루 강가에 선 철골 시장 건물, 배와 생선이 오가는 부두.",
      desc: "네그루 강 부두 물속에 사는 이아라. 시장배가 들어오는 밤이면 뱃전에 기대어 노래를 부른다는 전설.",
      origin: "브라질 민속", art: "mermaid"
    },
    {
      id: "c-br-salvador-saci", c: "br", city: "br-salvador", name: "사시 페레레", roman: "Saci-Pererê",
      place: "살바도르 · 펠루리뉴 광장", lat: -12.97399, lng: -38.51038,
      hint: "컬러풀한 옛 집들이 이어진 경사진 골목, 돌바닥 광장이 있는 구시가지.",
      desc: "펠루리뉴의 돌바닥을 한쪽 다리로 뛰어다니는 사시. 밤마다 훨씬 빠르게 골목을 가로지른다.",
      origin: "브라질 민속", art: "imp"
    },
    {
      id: "c-br-salvador-iara", c: "br", city: "br-salvador", name: "이아라", roman: "Iara",
      place: "살바도르 · 바라 해변", lat: -13.00317, lng: -38.53285,
      hint: "도시 끝 바다와 마주한 해변, 해가 지는 낭만적인 모래사장.",
      desc: "바라 해변 물속에 산다는 이아라. 해가 지고 물때가 바뀌면 해변에서 노랫소리가 들린다고 한다.",
      origin: "브라질 민속", art: "mermaid"
    },
    {
      id: "c-br-salvador-curupira", c: "br", city: "br-salvador", name: "쿠루피라", roman: "Curupira",
      place: "살바도르 · 라세르다 승강기", lat: -12.97409, lng: -38.51336,
      hint: "낮은 구시가지와 높은 구시가지를 잇는 거대한 승강기, 바다가 내려다보이는 전망대.",
      desc: "라세르다 승강기 옆 절벽 숲에 숨어 사는 쿠루피라. 승강기를 기다리는 사람의 그림자를 거꾸로 비춘다는 이야기.",
      origin: "브라질 원주민 전승", art: "imp"
    },
    {
      id: "c-au-sydney-bunyip", c: "au", city: "au-sydney", name: "분야프", roman: "Bunyip",
      place: "시드니 · 달링 하버", lat: -33.86755, lng: 151.19956,
      hint: "수족관과 다리가 모인 내항, 밤마다 불빛이 물 위에 반짝이는 항구.",
      desc: "달링 하버 물속에 산다는 분야프. 밤이면 수면 위로 거대한 머리를 내밀고 배들을 놀라게 한다는 전설.",
      origin: "호주 원주민 전승", art: "bunyip"
    },
    {
      id: "c-au-sydney-yowie", c: "au", city: "au-sydney", name: "야위", roman: "Yowie",
      place: "시드니 · 하이드 파크", lat: -33.87162, lng: 151.21151,
      hint: "도심 한가운데 자리한 푸른 공원, 큰 나무들과 분수대가 있는 산책로.",
      desc: "하이드 파크의 나무 그림자 속에 산다는 털복숭이 거인. 밤마다 공원을 가로질러 지나간다는 목격담이 있다.",
      origin: "호주 동부 전승", art: "yowie"
    },
    {
      id: "c-au-sydney-rainbow", c: "au", city: "au-sydney", name: "무지개뱀", roman: "Rainbow Serpent",
      place: "시드니 · 로열 보타닉 가든", lat: -33.86277, lng: 151.21571,
      hint: "하버를 감싸고 있는 거대한 식물원, 부두와 잔디밭이 이어진 곳.",
      desc: "호주 땅과 물을 만든 창조의 뱀. 로열 보타닉 가든 해안가에서 밤마다 무지개 빛 비늘이 하버에 비친다고 한다.",
      origin: "호주 원주민 전승", art: "serpent"
    },
    {
      id: "c-au-melbourne-bunyip", c: "au", city: "au-melbourne", name: "분야프", roman: "Bunyip",
      place: "멜버른 · 사우스뱅크 산책로", lat: -37.81966, lng: 144.97202,
      hint: "야라강 남쪽 강변, 카페와 다리 조명이 이어지는 산책로.",
      desc: "야라강 물속에 사는 분야프. 강변을 걷는 사람의 그림자가 수면에 비치면 따라온다는 이야기가 전한다.",
      origin: "호주 원주민 전승", art: "bunyip"
    },
    {
      id: "c-au-melbourne-tiddalik", c: "au", city: "au-melbourne", name: "티달릭", roman: "Tiddalik",
      place: "멜버른 · 칼튼 가든", lat: -37.80626, lng: 144.97123,
      hint: "세계유산으로 지정된 빅토리아식 정원, 분수대와 온실이 있는 공원.",
      desc: "목이 말라 물을 다 마셔 버린 거대한 개구리 티달릭. 칼튼 가든 분수대 물을 보고 아직도 목이 마르다고 한다.",
      origin: "호주 원주민(길즈랜드 쿠르나이) 전승", art: "frog"
    },
    {
      id: "c-au-melbourne-yowie", c: "au", city: "au-melbourne", name: "야위", roman: "Yowie",
      place: "멜버른 · 퀸 빅토리아 마켓", lat: -37.80739, lng: 144.95739,
      hint: "아치형 지붕 아래 상점들이 빼곡한 멜버른의 오래된 시장.",
      desc: "퀸 빅토리아 마켓의 새벽 상자 사이를 뒤진다는 야위. 과일 한 상자를 몰래 가져가 발자국을 남긴다고 한다.",
      origin: "호주 동부 전승", art: "yowie"
    },
    {
      id: "c-au-perth-waugal", c: "au", city: "au-perth", name: "와우갈", roman: "Waugal",
      place: "퍼스 · 엘리자베스 키", lat: -31.9578, lng: 115.85693,
      hint: "스완강 바로 앞, 아치형 다리와 분수대가 있는 퍼스의 물가 광장.",
      desc: "스완강과 주변 땅을 만들었다는 창조의 뱀 와우갈. 엘리자베스 키 물가에서 강을 따라 몸을 뻗었다고 전한다.",
      origin: "호주 원주민(누가) 전승", art: "serpent"
    },
    {
      id: "c-au-perth-yowie", c: "au", city: "au-perth", name: "야위", roman: "Yowie",
      place: "퍼스 · 킹스 파크", lat: -31.9622, lng: 115.8326,
      hint: "퍼스 시내와 스완강을 내려다보는 큰 도시 공원, 숲 산책로가 이어진 곳.",
      desc: "킹스 파크 숲속에 산다는 야위. 밤마다 공원 산책로를 걸으며 스완강 불빛을 내려다본다고 전한다.",
      origin: "호주 동부 전승", art: "yowie"
    },
    {
      id: "c-au-perth-bunyip", c: "au", city: "au-perth", name: "분야프", roman: "Bunyip",
      place: "퍼스 · 히리슨 섬", lat: -31.96532, lng: 115.8833,
      hint: "스완강 가운데 있는 섬, 캥거루와 산책로가 있는 곳.",
      desc: "히리슨 섬 물가 습지에 숨어 사는 분야프. 스완강 수위가 오르면 섬 위로 모습을 드러낸다는 이야기.",
      origin: "호주 원주민 전승", art: "bunyip"
    },
    {
      id: "c-au-brisbane-bunyip", c: "au", city: "au-brisbane", name: "분야프", roman: "Bunyip",
      place: "브리즈번 · 사우스뱅크 공원", lat: -27.47756, lng: 153.0224,
      hint: "브리즈번 강 남쪽, 인공 해변과 눈이 내리는 거리로 유명한 공원.",
      desc: "브리즈번 강 물속에 사는 분야프. 인공 해변 수영장 물이 빠진 밤이면 강 쪽에서 큰 그림자가 지나간다.",
      origin: "호주 원주민 전승", art: "bunyip"
    },
    {
      id: "c-au-brisbane-rainbow", c: "au", city: "au-brisbane", name: "무지개뱀", roman: "Rainbow Serpent",
      place: "브리즈번 · 스토리 브리지", lat: -27.46371, lng: 153.03575,
      hint: "브리즈번 강을 가로지르는 커다란 강철 아치 다리.",
      desc: "브리즈번 강을 만들었다는 무지개뱀. 스토리 브리지 조명이 무지개빛으로 물들면 강물 아래 비늘이 반짝인다.",
      origin: "호주 원주민 전승", art: "serpent"
    },
    {
      id: "c-au-brisbane-tiddalik", c: "au", city: "au-brisbane", name: "티달릭", roman: "Tiddalik",
      place: "브리즈번 · 로마 스트리트 공원", lat: -27.46498, lng: 153.01835,
      hint: "도심 속 인공 폭포와 호수, 정원이 펼쳐진 공원.",
      desc: "로마 스트리트 공원 호수에 숨어 산다는 티달릭. 비가 많이 온 날이면 목이 말라 호수 물을 다 마실 기세다.",
      origin: "호주 원주민(길즈랜드 쿠르나이) 전승", art: "frog"
    }
  ];

  /* 나라별 도시 목록 빠른 조회 */
  GEO.CITY_BY_ID = {};
  GEO.CITIES.forEach(function (ct) { GEO.CITY_BY_ID[ct.id] = ct; });
  GEO.citiesOf = function (countryId) {
    return GEO.CITIES.filter(function (ct) { return ct.c === countryId; });
  };
  GEO.cityMonstersOf = function (cityId) {
    return GEO.CITY_MONSTERS.filter(function (m) { return m.city === cityId; });
  };
  GEO.cityMonstersOfCountry = function (countryId) {
    return GEO.CITY_MONSTERS.filter(function (m) { return m.c === countryId; });
  };
  GEO.allMonstersOfCountry = function (countryId) {
    return GEO.MONSTERS.filter(function (m) { return m.c === countryId; })
      .concat(GEO.cityMonstersOfCountry(countryId));
  };
  /* 전체 몬스터(전설 49 + 도시) */
  GEO.ALL_MONSTERS = GEO.MONSTERS.concat(GEO.CITY_MONSTERS);
  GEO.MONSTER_BY_ID = {};
  GEO.ALL_MONSTERS.forEach(function (m) { GEO.MONSTER_BY_ID[m.id] = m; });
  GEO.monstersOf = function (countryId) {
    return GEO.MONSTERS.filter(function (m) { return m.c === countryId; });
  };

  /* ============================================================
     지역별 위성 실사 상한 (2026-12-22 타일 직접 확인)
     - 도시 실사 상한은 CITIES[].imageryZoom (대부분 19)
     - 그 밖의 지역은 나라 기본값, 아래 regions 가 우선
     - 호주 내륙·아마존 등은 z18 자체가 없어 17, 나머지 외곽·산은 18
     ============================================================ */
  GEO.IMAGERY = {
    countryDefault: { kr: 18, jp: 18, cn: 18, eg: 18, gr: 18, fr: 19, br: 18, au: 18 },
    regions: [
      { id: 'au-outback', c: 'au', maxZoom: 17, bounds: { n: -10.0, s: -26.0, w: 112.9, e: 141.0 } },
      { id: 'br-amazon', c: 'br', maxZoom: 17, bounds: { n: 2.0, s: -12.0, w: -66.0, e: -52.0 } },
      { id: 'br-pantanal', c: 'br', maxZoom: 17, bounds: { n: -14.0, s: -22.0, w: -60.0, e: -53.0 } }
    ]
  };
  function _inBounds(b, lat, lng) { return lat >= b.s && lat <= b.n && lng >= b.w && lng <= b.e; }
  /* 그 좌표에서 위성 실사가 있는 최대 원본 줌 (도시 > 지역 예외 > 나라 기본) */
  GEO.imageryCapAt = function (lat, lng) {
    var i, ct;
    for (i = 0; i < GEO.CITIES.length; i++) {
      ct = GEO.CITIES[i];
      if (_inBounds(ct.bounds, lat, lng)) return ct.imageryZoom || 19;
    }
    var regs = GEO.IMAGERY.regions;
    for (i = 0; i < regs.length; i++) {
      if (_inBounds(regs[i].bounds, lat, lng)) return regs[i].maxZoom;
    }
    var countries = GEO.COUNTRIES;
    for (i = 0; i < countries.length; i++) {
      if (_inBounds(countries[i].bounds, lat, lng)) {
        return GEO.IMAGERY.countryDefault[countries[i].id] || 18;
      }
    }
    return 18;
  };

  /* 단서 불확실 항목 모음(Node/보고용): 실제 지명 위치를 참고자료로 확인한 항목을 표시 */
  GEO.VERIFICATION_NOTES = [
    '대부분 좌표는 OpenStreetMap Nominatim 지오코딩 결과를 사용했다.',
    '토함산(구미호)·설악산 비룡폭포(이무기)·장산(장산범)·한라산 백록담(설문대할망)은 지명 중심점 기준.',
    '태산(중국 구미호, 36.256, 117.101)과 아비도스(오시리스, 26.1845, 31.9190)는 OSM 검색이 다른 곳을 먼저 찾아 좌표를 표준 좌표로 직접 넣었다.',
    '오에야마(일본 오니)는 나비타임·후쿠치야마시 자료의 大江山(千丈ヶ嶽) 35.4535, 135.1064.',
    '타라스크는 타라스콘 성(Château de Tarascon) 좌표(43.8066, 4.6550)를 사용했다.',
    '제보당의 야수는 옛 제보당 지방 중심 망드(Mende) 부근, 망드 좌표를 기준으로 했다.',
    '무지개뱀·분야프·야위·와우갈은 특정 유적이 아니라 지역 전승이라 해당 지역(카카두 국립공원, 밀두라, 블루마운틴, 스완강) 안의 대표 좌표를 썼다.'
  ];
})();
