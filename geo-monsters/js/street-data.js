/* ============================================================
   TERRA MYTHOS · 거리 탐험(내장 파노라마) 데이터
   - 도시마다 대표 거리 2곳: 360° 등장방형(2:1) 파노라마 이미지 street/<city>-<1|2>.webp
   - 좌표는 실제 몬스터 지명 근처(약 25m 옆) — 단서 방향(bearing)을 실제 지명 방위로 계산한다.
   - 키 없이 쓰는 기본 장면이며, js/config.js 에 카카오 JavaScript 키를 넣으면 실제 카카오 로드뷰로 바뀐다.
   ============================================================ */
(function () {
  window.GEO = window.GEO || {};
  GEO.STREET = {
    credit: '내장 거리 장면 · 생성형 참고 파노라마',
    nodes: {
      'kr-seoul': [
        { img: 'street/kr-seoul-1.webp', name: '북촌 한옥마을', lat: 37.58219, lng: 126.98572 },
        { img: 'street/kr-seoul-2.webp', name: '청계천 광통교', lat: 37.56881, lng: 126.9809 },
      ],
      'kr-busan': [
        { img: 'street/kr-busan-1.webp', name: '달맞이길', lat: 35.17903, lng: 129.19517 },
        { img: 'street/kr-busan-2.webp', name: '자갈치시장', lat: 35.09554, lng: 129.02498 },
      ],
      'kr-yangsan': [
        { img: 'street/kr-yangsan-1.webp', name: '물금역', lat: 35.307, lng: 128.98515 },
        { img: 'street/kr-yangsan-2.webp', name: '양산천 둑길', lat: 35.33951, lng: 129.02619 },
      ],
      'kr-jeju': [
        { img: 'street/kr-jeju-1.webp', name: '용두암', lat: 33.51584, lng: 126.51185 },
        { img: 'street/kr-jeju-2.webp', name: '동문재래시장', lat: 33.51204, lng: 126.52745 },
      ],
      'kr-gyeongju': [
        { img: 'street/kr-gyeongju-1.webp', name: '대릉원', lat: 35.83875, lng: 129.21179 },
        { img: 'street/kr-gyeongju-2.webp', name: '황리단길', lat: 35.8387, lng: 129.20966 },
      ],
      'jp-tokyo': [
        { img: 'street/jp-tokyo-1.webp', name: '아사쿠사 센소지', lat: 35.7132, lng: 139.79539 },
        { img: 'street/jp-tokyo-2.webp', name: '우에노 공원(시노바즈 연못)', lat: 35.70988, lng: 139.77266 },
      ],
      'jp-kyoto': [
        { img: 'street/jp-kyoto-1.webp', name: '후시미 이나리 신사', lat: 34.96732, lng: 135.77957 },
        { img: 'street/jp-kyoto-2.webp', name: '야사카 신사', lat: 35.0034, lng: 135.77812 },
      ],
      'jp-osaka': [
        { img: 'street/jp-osaka-1.webp', name: '도톤보리', lat: 34.66883, lng: 135.50143 },
        { img: 'street/jp-osaka-2.webp', name: '오사카성', lat: 34.68698, lng: 135.52526 },
      ],
      'jp-sapporo': [
        { img: 'street/jp-sapporo-1.webp', name: '오도리 공원', lat: 43.0597, lng: 141.34737 },
        { img: 'street/jp-sapporo-2.webp', name: '홋카이도 신궁', lat: 43.05438, lng: 141.30906 },
      ],
      'cn-beijing': [
        { img: 'street/cn-beijing-1.webp', name: '천단공원', lat: 39.87971, lng: 116.40273 },
        { img: 'street/cn-beijing-2.webp', name: '베이징 시차하이', lat: 39.93575, lng: 116.38992 },
      ],
      'cn-shanghai': [
        { img: 'street/cn-shanghai-1.webp', name: '예원', lat: 31.22873, lng: 121.48784 },
        { img: 'street/cn-shanghai-2.webp', name: '루자쭈이', lat: 31.23997, lng: 121.4978 },
      ],
      'cn-xian': [
        { img: 'street/cn-xian-1.webp', name: '영녕문(성벽 남문)', lat: 34.2529, lng: 108.94218 },
        { img: 'street/cn-xian-2.webp', name: '베이위안먼(무슬림구)', lat: 34.26317, lng: 108.93879 },
      ],
      'cn-chengdu': [
        { img: 'street/cn-chengdu-1.webp', name: '인민공원', lat: 30.65952, lng: 104.05468 },
        { img: 'street/cn-chengdu-2.webp', name: '진리 옛거리', lat: 30.64851, lng: 104.04725 },
      ],
      'eg-cairo': [
        { img: 'street/eg-cairo-1.webp', name: '칸 엘 칼릴리 시장', lat: 30.04874, lng: 31.2612 },
        { img: 'street/eg-cairo-2.webp', name: '타흐리르 광장', lat: 30.04419, lng: 31.23561 },
      ],
      'eg-luxor': [
        { img: 'street/eg-luxor-1.webp', name: '카르낙 신전', lat: 25.72023, lng: 32.65399 },
        { img: 'street/eg-luxor-2.webp', name: '스핑크스 대로', lat: 25.70842, lng: 32.64872 },
      ],
      'eg-alexandria': [
        { img: 'street/eg-alexandria-1.webp', name: '알렉산드리아 도서관', lat: 31.20846, lng: 29.90879 },
        { img: 'street/eg-alexandria-2.webp', name: '카이트베이 요새', lat: 31.21348, lng: 29.88527 },
      ],
      'eg-aswan': [
        { img: 'street/eg-aswan-1.webp', name: '필레 신전', lat: 24.02505, lng: 32.88405 },
        { img: 'street/eg-aswan-2.webp', name: '아스완 시장', lat: 24.09549, lng: 32.89964 },
      ],
      'gr-athens': [
        { img: 'street/gr-athens-1.webp', name: '플라카 구시가지', lat: 37.97265, lng: 23.72992 },
        { img: 'street/gr-athens-2.webp', name: '아크로폴리스', lat: 37.97149, lng: 23.72618 },
      ],
      'gr-thessaloniki': [
        { img: 'street/gr-thessaloniki-1.webp', name: '백탑', lat: 40.62613, lng: 22.94824 },
        { img: 'street/gr-thessaloniki-2.webp', name: '아리스토텔레스 광장', lat: 40.63214, lng: 22.94076 },
      ],
      'gr-heraklion': [
        { img: 'street/gr-heraklion-1.webp', name: '쿨레스 요새', lat: 35.34261, lng: 25.13416 },
        { img: 'street/gr-heraklion-2.webp', name: '엘 그레코 공원', lat: 35.33989, lng: 25.13318 },
      ],
      'gr-rhodes': [
        { img: 'street/gr-rhodes-1.webp', name: '만드라키 항구', lat: 36.4487, lng: 28.22578 },
        { img: 'street/gr-rhodes-2.webp', name: '대장기사 궁전', lat: 36.44528, lng: 28.22402 },
      ],
      'fr-paris': [
        { img: 'street/fr-paris-1.webp', name: '퐁뇌프 다리', lat: 48.8576, lng: 2.34178 },
        { img: 'street/fr-paris-2.webp', name: '뤽상부르 공원', lat: 48.84652, lng: 2.33627 },
      ],
      'fr-lyon': [
        { img: 'street/fr-lyon-1.webp', name: '생장 대성당', lat: 45.76051, lng: 4.82728 },
        { img: 'street/fr-lyon-2.webp', name: '벨쿠르 광장', lat: 45.75732, lng: 4.83186 },
      ],
      'fr-marseille': [
        { img: 'street/fr-marseille-1.webp', name: '옛 항구', lat: 43.29438, lng: 5.36914 },
        { img: 'street/fr-marseille-2.webp', name: '노트르담 드 라 가르드', lat: 43.28375, lng: 5.3711 },
      ],
      'fr-strasbourg': [
        { img: 'street/fr-strasbourg-1.webp', name: '그랑드 일', lat: 48.58276, lng: 7.74769 },
        { img: 'street/fr-strasbourg-2.webp', name: '스트라스부르 대성당', lat: 48.58169, lng: 7.75091 },
      ],
      'br-rio': [
        { img: 'street/br-rio-1.webp', name: '코파카바나 해변', lat: -22.9759, lng: -43.18676 },
        { img: 'street/br-rio-2.webp', name: '로드리고 지 프레이타스 호수', lat: -22.97183, lng: -43.2122 },
      ],
      'br-saopaulo': [
        { img: 'street/br-saopaulo-1.webp', name: '파울리스타 거리', lat: -23.55809, lng: -46.66042 },
        { img: 'street/br-saopaulo-2.webp', name: '이비라푸에라 공원', lat: -23.58791, lng: -46.65866 },
      ],
      'br-manaus': [
        { img: 'street/br-manaus-1.webp', name: '아마조나스 극장', lat: -3.13048, lng: -60.02355 },
        { img: 'street/br-manaus-2.webp', name: '아돌포 리스보아 시장', lat: -3.14015, lng: -60.02369 },
      ],
      'br-salvador': [
        { img: 'street/br-salvador-1.webp', name: '펠루리뉴 광장', lat: -12.97419, lng: -38.51052 },
        { img: 'street/br-salvador-2.webp', name: '바라 해변', lat: -13.00337, lng: -38.53299 },
      ],
      'au-sydney': [
        { img: 'street/au-sydney-1.webp', name: '달링 하버', lat: -33.86775, lng: 151.19942 },
        { img: 'street/au-sydney-2.webp', name: '로열 보타닉 가든', lat: -33.86297, lng: 151.21557 },
      ],
      'au-melbourne': [
        { img: 'street/au-melbourne-1.webp', name: '사우스뱅크 산책로', lat: -37.81986, lng: 144.97188 },
        { img: 'street/au-melbourne-2.webp', name: '퀸 빅토리아 마켓', lat: -37.80759, lng: 144.95725 },
      ],
      'au-perth': [
        { img: 'street/au-perth-1.webp', name: '엘리자베스 키', lat: -31.958, lng: 115.85679 },
        { img: 'street/au-perth-2.webp', name: '킹스 파크', lat: -31.9624, lng: 115.83246 },
      ],
      'au-brisbane': [
        { img: 'street/au-brisbane-1.webp', name: '사우스뱅크 공원', lat: -27.47776, lng: 153.02226 },
        { img: 'street/au-brisbane-2.webp', name: '스토리 브리지', lat: -27.46391, lng: 153.03561 },
      ],
    }
  };
})();
