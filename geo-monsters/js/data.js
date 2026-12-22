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
  GEO.MONSTER_BY_ID = {};
  GEO.MONSTERS.forEach(function (m) { GEO.MONSTER_BY_ID[m.id] = m; });
  GEO.monstersOf = function (countryId) {
    return GEO.MONSTERS.filter(function (m) { return m.c === countryId; });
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
