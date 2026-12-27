import { FamilyStore } from './store.js?v=5';
import { seedState } from './seed.js?v=2';
import { HANJA } from './hanja.js?v=2';
import { WORDS } from './words.js?v=1';
import { PhotoStore } from './photos.js?v=2';
import { DrivePhotoStore, readDriveConfig } from './drive.js?v=1';
import {
  ScriptPhotoStore, readScriptConfig, saveScriptConfig, clearScriptConfig, newToken, albumUrlError
} from './script-photos.js?v=2';

/* ===================== 기본 값 ===================== */

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
/* 할 일 ‘언제’의 요일 순서 — 추가 창에 보이는 월·화…일 순서 그대로 씁니다. */
const TODO_DAY_ORDER = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DAY_LABEL = { mon: '월요일', tue: '화요일', wed: '수요일', thu: '목요일', fri: '금요일', sat: '토요일', sun: '일요일' };
const TYPE_LABEL = { birthday: '생일', anniversary: '기념일', family: '가족 행사' };
const SCHOOL_DAYS = ['mon', 'tue', 'wed', 'thu', 'fri'];
const WHO = { park: '병수', mom: '엄마', yeju: '예주' };

/* 가족 구성원 — 카드 색은 사람마다 다릅니다(테두리·이름 점·체크박스). */
const MEMBERS = {
  park: { key: 'park', name: '박병수', role: '아빠', emoji: '🐲' },
  mom: { key: 'mom', name: '정진주', role: '엄마', emoji: '🐵' },
  yeju: { key: 'yeju', name: '박예주', role: '예주', emoji: '🐥' },
  all: { key: 'all', name: '가족 전체', role: '전체', emoji: '👨‍👩‍👧' }
};
const MEMBER_KEYS = ['park', 'mom', 'yeju'];

/* ===== 기능 스위치 =====
   앨범은 2026-12-01 사용자 요청으로 화면에서 빼 두었습니다.
   코드(photos.js·script-photos.js·apps-script)·문서·드라이브 폴더는 그대로 남아 있고,
   아래 album 을 true 로 바꾸면 왼쪽 메뉴·하단 탭·홈 최근 앨범 카드·설정의 연결 화면이 한 번에 돌아옵니다.
   가족 일정(events)은 2026-12-02 사용자 요청으로 화면에서 빼고 그 자리에 '한자' 탭을 넣었습니다.
   일정 데이터(S.events)·일정 화면·입력 창·홈의 일정 카드는 그대로 남아 있어,
   events 를 true 로 바꾸고 사이드바·하단 탭에 일정 버튼을 다시 넣으면 되살아납니다. */
const FEATURES = { album: false, events: false };
if (typeof window !== 'undefined') window.FAMILY_FEATURES = FEATURES;

/* 화면 목록 — 2026-12-27: 한자 탭·영어 탭을 '공부방(study)' 하나로 합쳤습니다.
   공부방 안의 한자 | 영어 선택은 ui.studyTab 이 정하고, 예전 해시(#hanja · #english)로 들어와도 그 화면이 열립니다. */
const TABS = ['home', 'yeju', 'study', 'shift', 'events', 'todos', 'chat', 'letters', 'weather', 'album', 'memo', 'settings', 'more'];
const VIEW_IDS = {
  home: 'viewHome', study: 'viewStudy', shift: 'viewShift', events: 'viewEvents',
  todos: 'viewTodos', chat: 'viewChat', letters: 'viewLetters', weather: 'viewWeather', yeju: 'viewYeju',
  album: 'viewAlbum', memo: 'viewMemo', settings: 'viewSettings', more: 'viewMore'
};
const TAB_SUB = {
  home: '오늘 가족 보드',
  study: '매일 한 자 · 한 단어씩 익히는 공부방',
  hanja: '매일 한 자씩 익히는 한자',
  english: '매일 한 단어씩 외우는 영어',
  shift: '대진여객 내 배차 달력',
  events: '생일 · 기념일 · 가족 행사',
  todos: '누가 무엇을 할까',
  chat: '가족 셋이 주고받는 이야기',
  letters: '예주 학교 가정통신문',
  weather: '양산 물금 날씨',
  yeju: '예주 학교 · 학원 · 숙제 · 준비물',
  album: '가족 사진 모아 보기',
  memo: '장보기 목록과 전달 사항',
  settings: '앱 설정과 연결',
  more: '다른 화면으로 가기'
};
/* 폰 하단 탭 여섯 — 홈 · 시간표 · 공부방 · 근무표 · 할 일 · 채팅.
   나머지 화면(가정통신문·날씨·메모·설정)은 넓은 화면의 왼쪽 메뉴에서 엽니다. */
const MORE_GROUP = [];

const store = new FamilyStore(window.FAMILY_CONFIG || {});

/* 사진 저장소는 셋 중 하나입니다.
   1) 폰에 넣은(또는 album-config.js 의) 앱스 스크립트 주소·암호가 있으면 → 가족 앨범(앱스 스크립트)
   2) drive-config.js 에 OAuth 클라이언트 ID·폴더 ID 가 있으면 → 구글 드라이브 직접
   3) 둘 다 없으면 → 이 기기(IndexedDB)
   셋은 같은 인터페이스(init/list/get/save/remove)를 씁니다. */
function pickAlbumStore() {
  const scriptCfg = readScriptConfig();
  if (scriptCfg.configured) return new ScriptPhotoStore(scriptCfg);
  const driveCfg = readDriveConfig();
  if (driveCfg.configured) return new DrivePhotoStore(driveCfg);
  return new PhotoStore();
}
let album = pickAlbumStore();
let PHOTOS = [];
let albumLoaded = false;
let albumError = '';
const photoUrls = [];
let viewerUrl = '';

let S = null;
let CHAT_READ = {};      /* 사람별 마지막으로 읽은 메시지 시각 { park: ms, mom: ms, yeju: ms } */
let YEJU_LOC = null;     /* 예주 폰의 마지막 위치 { lat, lng, accuracy, at } (families/main 의 yejuLoc) */
const ui = {
  tab: 'home',
  studyTab: 'hanja',     /* 공부방 안에서 고른 과목 — 'hanja' | 'english' */
  yejuTab: 'school',
  supplyDate: null,
  author: 'park',
  memoOwner: 'park',     /* 메모 화면 ‘전달 사항’에서 고른 받는 사람 */
  member: 'park',       /* 구성원 카드에서 고른 사람 (기본: 박병수) */
  dayStamp: null,
  photoIndex: -1,
  uploadFiles: null,
  uploading: false,
  calMonth: '',          /* 달력에 보이는 달 'YYYY-MM' (기본: 이번 달) */
  calDate: '',           /* 달력에서 고른 날 'YYYY-MM-DD' (기본: 오늘) */
  expanded: {},          /* 구성원 카드 펼치기 상태 */
  noticeOpen: {},        /* 구성원 카드 전달사항 더 보기 상태 */
  letterFiles: null
};

/* ===================== 작은 도구 ===================== */

function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
function uid(p) {
  return (p || 'id') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
function ymd(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function parseYmd(s) {
  const p = String(s || '').split('-').map(Number);
  return new Date(p[0] || 1970, (p[1] || 1) - 1, p[2] || 1);
}
function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function todayYmd() {
  return ymd(new Date());
}
function diffDays(date, from) {
  return Math.round((startOfDay(date) - startOfDay(from)) / 86400000);
}
function fmtMonthDay(d) {
  return (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
}
function fmtMonthDayWeek(d) {
  return fmtMonthDay(d) + ' (' + WEEK[d.getDay()] + ')';
}
function fmtTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const ampm = d.getHours() < 12 ? '오전' : '오후';
  let h = d.getHours() % 12;
  if (h === 0) h = 12;
  return fmtMonthDay(d) + ' ' + ampm + ' ' + h + ':' + String(d.getMinutes()).padStart(2, '0');
}
function ddayText(days) {
  if (days === 0) return '오늘';
  if (days === 1) return '내일';
  return 'D-' + days;
}
function ddayBadge(days) {
  if (days < 0) return '<span class="badge gray">지남</span>';
  return '<span class="badge dday' + (days <= 3 ? ' soon' : '') + '">' + ddayText(days) + '</span>';
}

/* ===================== 상태 다루기 ===================== */

function withDefaults(raw) {
  const d = seedState();
  if (!raw || typeof raw !== 'object') raw = null;
  const st = Object.assign({}, d, raw || {});
  st.yeju = Object.assign({}, d.yeju, (raw && raw.yeju) || {});
  st.memos = Object.assign({}, d.memos, (raw && raw.memos) || {});
  if (!Array.isArray(st.todos)) st.todos = [];
  if (!Array.isArray(st.events)) st.events = [];
  /* 한자 — 날짜별 '외웠어요' 표시 { '2026-12-02': true } */
  if (!st.hanjaDone || typeof st.hanjaDone !== 'object' || Array.isArray(st.hanjaDone)) st.hanjaDone = {};
  /* 영어 — 날짜별 '외웠어요' 표시 { '2026-12-02': true } (없던 저장값도 여기서 채워집니다) */
  if (!st.engDone || typeof st.engDone !== 'object' || Array.isArray(st.engDone)) st.engDone = {};

  /* 할 일에 담당자를 붙입니다. 예전에 저장한 항목(담당자 없음)은 아빠로 옮깁니다.
     repeat 는 반복 종류입니다 — '' 한 번(예전과 같음), 'daily' 매일, 'wed' 그 요일마다,
     'mon,wed,fri' 처럼 여러 요일마다. 예전 저장값에는 repeat 이 없으므로 한 번짜리('')로 채워집니다. */
  st.todos = st.todos.map((x) => Object.assign({ owner: 'park', date: '', done: false, repeat: '' }, x || {}));
  st.todos.forEach((x) => {
    if (!MEMBERS[x.owner]) x.owner = 'park';
    /* 요일 값은 읽기 좋은 모양으로 다듬습니다 — 요일 하나는 'wed', 여러 개는 'mon,wed,fri'.
       모르는 값은 한 번('')으로. (예전 v40까지의 요일 하나짜리 저장값도 그대로 살아납니다) */
    if (x.repeat !== 'daily') x.repeat = todoRepeatDays(x).join(',');
  });
  /* 반복 할 일의 날짜별 체크 { '2026-12-02': { 'todo-abc': true } } — 날짜가 바뀌면 새로 시작합니다. */
  if (!st.todoDone || typeof st.todoDone !== 'object' || Array.isArray(st.todoDone)) st.todoDone = {};

  /* 예주 ‘매일’ 할 일(S.yeju.daily)을 할 일 저장소(S.todos) 하나로 합칩니다 (2026-12-02, app.js v36).
     - 예주 할 일은 owner 'yeju' 인 할 일 항목(반복 '매일')으로 삽니다 — 홈 예주 오늘·시간표 탭·할 일 탭이 같은 목록·같은 체크를 씁니다.
     - 옮긴 표시(st.yeju.dailyMerged)를 남기고 daily·dailyDone 을 비우므로 두 번 옮기지 않습니다.
     - 옮긴 항목 id 는 'todo-daily-' + 옛 id 로 고정 — 다시 실행돼도 같은 항목을 또 만들지 않습니다.
     - 옛 날짜별 체크(dailyDone)는 같은 id 의 날짜별 체크(todoDone)로 옮겨 오늘 화면이 갑자기 미체크로 보이지 않게 합니다. */
  if (!st.yeju.dailyMerged) {
    const legacyDaily = Array.isArray(st.yeju.daily) ? st.yeju.daily : [];
    legacyDaily.forEach((it, i) => {
      const text = String((it && it.text) || '').trim();
      if (!text) return;
      const id = 'todo-daily-' + String((it && it.id) || ('seed' + i));
      if (st.todos.some((x) => x.id === id)) return;
      st.todos.push({
        id, text, date: '', owner: 'yeju', done: false, doneAt: null, repeat: 'daily',
        createdAt: (it && it.createdAt) || ''
      });
    });
    const legacyDone = (st.yeju.dailyDone && typeof st.yeju.dailyDone === 'object' && !Array.isArray(st.yeju.dailyDone))
      ? st.yeju.dailyDone : {};
    Object.keys(legacyDone).forEach((day) => {
      const marks = legacyDone[day];
      if (!marks || typeof marks !== 'object' || Array.isArray(marks)) return;
      Object.keys(marks).forEach((oldId) => {
        if (!marks[oldId]) return;
        const id = 'todo-daily-' + String(oldId);
        if (!st.todos.some((x) => x.id === id)) return;
        if (!st.todoDone[day] || typeof st.todoDone[day] !== 'object' || Array.isArray(st.todoDone[day])) st.todoDone[day] = {};
        st.todoDone[day][id] = true;
      });
    });
    st.yeju.daily = [];
    st.yeju.dailyDone = {};
    st.yeju.dailyMerged = true;
  } else {
    /* 이미 합친 뒤에는 옛 목록을 다시 만들지 않습니다(시드 기본값이 되살아나지 않게). */
    st.yeju.daily = [];
  }

  /* 가정통신문 보관함 (새 기능) */
  if (!Array.isArray(st.letters)) st.letters = [];
  st.letters = st.letters.map((l) => {
    const item = Object.assign({ id: uid('lt'), title: '', date: '', owner: 'yeju', photoId: '', photoIds: [], createdAt: '' }, l || {});
    if (!MEMBERS[item.owner]) item.owner = 'yeju';
    if (!Array.isArray(item.items)) item.items = [];
    item.items = item.items.map((it) => Object.assign({ id: uid('li'), text: '', done: false }, it || {}));
    /* 사진 — 예전 항목은 photoId 한 장, 2026-12-02 부터는 photoIds 여러 장. 둘 다 읽습니다. */
    const ids = (Array.isArray(item.photoIds) ? item.photoIds : [])
      .map((x) => String(x || '')).filter(Boolean);
    if (item.photoId && ids.indexOf(item.photoId) < 0) ids.unshift(item.photoId);
    item.photoIds = ids;
    item.photoId = ids[0] || '';
    return item;
  });
  /* 사람별 전달사항 — 홈 구성원 카드의 ‘💬 전달사항’ */
  if (!Array.isArray(st.notices)) st.notices = [];
  st.notices = st.notices.map((n) => {
    const item = Object.assign({ id: uid('notice'), owner: 'park', text: '', done: false, createdAt: '' }, n || {});
    if (!MEMBERS[item.owner]) item.owner = 'park';
    item.done = !!item.done;
    return item;
  }).filter((n) => String(n.text || '').trim());

  ['school', 'periods', 'academy', 'homework', 'daily', 'dailyDone', 'supplyBase', 'supplyDone', 'supplyExtra'].forEach((k) => {
    if (st.yeju[k] == null) st.yeju[k] = d.yeju[k];
  });

  /* 예주 오늘 진행바 위치 연동 — 등록한 장소 { id, name, lat, lng, radius } (반경 기본 150m) */
  if (!Array.isArray(st.yeju.places)) st.yeju.places = [];
  st.yeju.places = st.yeju.places.map((p) => {
    const r = Number(p && p.radius);
    return {
      id: String((p && p.id) || uid('pl')),
      name: String((p && p.name) || '').trim(),
      addr: String((p && p.addr) || '').trim(),
      lat: Number(p && p.lat),
      lng: Number(p && p.lng),
      radius: r > 0 ? r : YEJU_PLACE_RADIUS,
      createdAt: String((p && p.createdAt) || ''),
      updatedAt: String((p && p.updatedAt) || '')
    };
  }).filter((p) => p.name && isFinite(p.lat) && isFinite(p.lng));
  if (!Array.isArray(st.memos.shopping)) st.memos.shopping = [];
  if (!Array.isArray(st.memos.notes)) st.memos.notes = [];

  /* 메모의 ‘전달 사항’(작성자별 글)을 홈 구성원 카드의 전달사항(st.notices) 하나로 합칩니다.
     남은 메모 글이 있을 때만 한 번 옮기고 notes 를 비우므로, 다음부터는 다시 옮기지 않습니다. */
  if (st.memos.notes.length) {
    st.memos.notes.slice().reverse().forEach((n) => {
      if (!n || !String(n.text || '').trim()) return;
      const id = 'notice-mig-' + String(n.id || uid('note'));
      if (st.notices.some((x) => x.id === id)) return;
      st.notices.push({
        id,
        owner: MEMBERS[n.author] ? n.author : 'park',
        text: String(n.text).trim(),
        done: !!n.done,
        createdAt: n.at || ''
      });
    });
    st.memos.notes = [];
  }
  return st;
}

function commit() {
  S.updatedAt = new Date().toISOString();
  store.save(S);
  render();
}

/* ===================== 일정 계산 ===================== */

/* 앞으로 daysAhead 일 안의 일정(생일은 해마다 반복 계산) */
function upcomingEvents(daysAhead) {
  const today = startOfDay(new Date());
  const out = [];
  for (const ev of S.events) {
    const base = parseYmd(ev.date);
    let occ = base;
    if (ev.yearly) {
      const y = today.getFullYear();
      occ = new Date(y, base.getMonth(), base.getDate());
      if (occ < today) occ = new Date(y + 1, base.getMonth(), base.getDate());
    }
    const days = diffDays(occ, today);
    if (days >= 0 && days <= daysAhead) out.push({ ev, date: occ, days });
  }
  out.sort((a, b) => a.days - b.days);
  return out;
}

/* 가족 일정 탭: 반복 일정은 다음 한 번, 나머지는 실제 날짜로 */
function allEventRows() {
  const today = startOfDay(new Date());
  const rows = [];
  for (const ev of S.events) {
    const base = parseYmd(ev.date);
    if (ev.yearly) {
      let occ = new Date(today.getFullYear(), base.getMonth(), base.getDate());
      if (occ < today) occ = new Date(today.getFullYear() + 1, base.getMonth(), base.getDate());
      rows.push({ ev, date: occ, days: diffDays(occ, today) });
    } else {
      rows.push({ ev, date: base, days: diffDays(base, today) });
    }
  }
  rows.sort((a, b) => a.date - b.date);
  return rows;
}

/* ===================== 화면 그리기 ===================== */

function render() {
  if (!S) return;
  if (ui.tab === 'hanja' || ui.tab === 'english') { ui.studyTab = ui.tab; ui.tab = 'study'; }   /* 예전 탭 이름 호환 */
  if (ui.tab === 'album' && !FEATURES.album) ui.tab = 'home';
  if (ui.tab === 'events' && !FEATURES.events) ui.tab = 'home';
  revokePhotoUrls();
  const now = new Date();
  document.getElementById('topToday').textContent = fmtMonthDayWeek(now);
  document.getElementById('topSub').textContent = TAB_SUB[ui.tab] || '';
  /* 폰 하단 탭은 여섯 칸이고, 하단에 없는 화면(가정통신문·날씨·메모·설정)은 넓은 화면의 메뉴에서 엽니다. */
  document.querySelectorAll('#sidebar [data-tab]').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === ui.tab);
  });
  const tabActive = MORE_GROUP.indexOf(ui.tab) >= 0 ? 'more' : ui.tab;
  document.querySelectorAll('#tabbar [data-tab]').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === tabActive);
  });
  for (const k of TABS) {
    const el = document.getElementById(VIEW_IDS[k]);
    if (el) el.hidden = ui.tab !== k;
  }
  updateChatBadge();
  const painters = {
    home: renderHome,
    study: renderStudy,
    shift: renderShift,
    events: renderEvents,
    todos: renderTodos,
    chat: renderChat,
    letters: renderLetters,
    weather: renderWeather,
    yeju: renderYeju,
    album: renderAlbum,
    memo: renderMemo,
    settings: renderSettings,
    more: renderMore
  };
  if (painters[ui.tab]) painters[ui.tab]();
  if (['home', 'album', 'letters'].indexOf(ui.tab) >= 0) loadAlbumThumbs().catch(() => {});
  updateDayStamp();
}

function updateDayStamp() {
  ui.dayStamp = todayYmd();
}

/* ===================== 홈 대시보드 ===================== */

/* 홈 순서(2026-12-27): 헤더 얇은 날씨 칩 → 🍚 오늘의 급식 → 📅 다가오는 학사일정 → 🏫 학교 정보 → 예주 오늘 → 구성원 카드.
   날씨 카드는 헤더의 작은 칩(☀️ 4°)으로 옮기고, 누르면 날씨 상세가 모달로 열립니다(loadWeather → paintWxChip). */
function renderHome() {
  const albumCard = recentAlbumHtml();
  mealSyncCache();
  schedSyncCache();
  document.getElementById('viewHome').innerHTML = `
    <div class="dash">
      <div class="dash-top schooltop">
        <section class="card dashcard mealcard" data-mealcard>${mealCardInnerHtml()}</section>
        <section class="card dashcard schedcard" data-schedcard>${schedCardInnerHtml()}</section>
      </div>
      ${schoolInfoHtml()}
      <div class="yejuwrap">${yejuTodayCardHtml()}</div>
      <div class="members">${memberCardHtml(memberKey())}</div>
      ${albumCard ? `<div class="dash-bottom">${albumCard}</div>` : ''}
      <p class="footnote">${store.mode === 'preview'
        ? '지금은 <b>미리보기 모드</b>라 이 폰에만 저장됩니다. 가족 셋이 함께 보려면 파이어베이스 연결이 필요해요(README · SETUP-FIREBASE.md).'
        : '가족 셋이 같은 내용을 함께 보고 있어요.'}</p>
    </div>`;
  loadWeather();
  loadMealForHome();
  loadSched();
}

/* ===== 근무표 탭 — 대진여객 배차 달력을 홈에서 이리로 옮겼습니다(2026-12-02 요청). ===== */
function renderShift() {
  document.getElementById('viewShift').innerHTML = `
    <div class="dash">
      <section class="card dashcard calcard" id="calCard">${calendarHtml()}</section>
      <p class="calfoot-legend">날짜를 누르면 그 날 내 배차를 볼 수 있어요.</p>
    </div>`;
  baLoadMonth(calMonthKey());
}

function monthKey(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

function calMonthKey() {
  if (!ui.calMonth) ui.calMonth = monthKey(new Date());
  return ui.calMonth;
}

function calDate() {
  if (!ui.calDate) ui.calDate = todayYmd();
  return ui.calDate;
}

/* ===== 근무표용 배차 달력 (2026-12-02 홈에서 근무표 탭으로 이동) =====
   대진여객 배차조회 앱(https://pbsjjj0318-stack.github.io/baeccha/)의 달력을 그대로 가져왔습니다.
   · 기준 기사님은 박병수 님 한 분으로 고정입니다.
   · 색(2026-12-02 변경): 오전 파란 바탕(#2563eb) · 오후 빨간 바탕(#dc2626) ·
     휴무는 바탕 없이 날짜 숫자만 진한 빨간색(#b91c1c) · 표 없는 날 흰 바탕
   · 가족 일정은 달력 칸에 섞지 않습니다 — 오른쪽 일정 카드와 일정 탭 목록에만 둡니다.
   · 배차 자료는 배차조회 앱이 배포하는 공개 JSON을 그대로 읽습니다.
       목록  https://pbsjjj0318-stack.github.io/baeccha/data/index.json
       일별  https://pbsjjj0318-stack.github.io/baeccha/data/YYYY-MM-DD.json */

const BAECCHA_BASE = 'https://pbsjjj0318-stack.github.io/baeccha/data/';
const BAECCHA_PERSON = '박병수';
/* 표의 굵은 세로선 = 교대 경계 (값은 '오전 마지막 회차' 번호) */
const BA_BOUNDARY = { '189-1': 3, '115-1': 2, '129-1': 2, '189': 3, '187': 3 };
const BA = {
  index: [],            /* [{ date, routes }] 배차표가 있는 날 */
  data: {},             /* 'YYYY-MM-DD' -> 배차 JSON | null */
  pending: {},          /* 날짜 -> 받는 중인 약속 */
  loading: {},          /* 날짜 -> true (받는 중) */
  indexState: 'idle',   /* idle | loading | ready | error */
  indexPromise: null,
  triedAt: 0
};
let baPopupDate = null;
let baPopupKey = null;
let baOpenItem = null;

function baHas(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}
function baNorm(s) {
  return String(s == null ? '' : s).replace(/[\s?？]/g, '');
}
function baLabel(ds) {
  const p = String(ds).split('-').map(Number);
  return p[1] + '월 ' + p[2] + '일 (' + WEEK[new Date(p[0], p[1] - 1, p[2]).getDay()] + ')';
}

/* 이름 하나가 휴무 명단 '오전 / 오후' 어느 쪽에 있는지 */
function baHasName(str, p) {
  if (!str) return false;
  return String(str).split(/[\s,·、]+/).some((t) => t && baNorm(t) === p);
}
function baFurloughHits(d) {
  const p = baNorm(BAECCHA_PERSON);
  const f = (d && d.furlough) || {};
  const hits = [];
  Object.keys(f).forEach((route) => {
    if (route === '예비') return;
    const str = String(f[route] || '');
    if (!str) return;
    const parts = str.split('/');
    if (parts.length === 1) {
      if (baHasName(parts[0], p)) hits.push({ route, shift: 'all' });
    } else {
      if (baHasName(parts[0], p)) hits.push({ route, shift: 'am' });
      if (baHasName(parts.slice(1).join('/'), p)) hits.push({ route, shift: 'pm' });
    }
  });
  return hits;
}
function baBoundaryOf(route, v) {
  const b = BA_BOUNDARY[route];
  if (!b) return 0;
  if ((route === '189' || route === '187') && v && v.trips && v.trips.length) {
    return Math.max(1, v.trips.length - 3);
  }
  return b;
}
function baTripList(v, shift, route) {
  const b = baBoundaryOf(route, v);
  const trips = v.trips || [];
  if (!b) return trips.slice();
  return trips.filter((t) => (shift === 'am' ? t.no <= b : t.no > b));
}

/* 그 날 박병수 님의 배차 상태 — 배차조회 앱 resolveDay 와 같은 규칙 */
function baResolveDay(ds) {
  if (BA.loading[ds]) return { kind: 'loading' };
  if (!baHas(BA.data, ds)) return { kind: 'nodata' };
  const d = BA.data[ds];
  if (!d) return { kind: 'nodata' };
  const p = baNorm(BAECCHA_PERSON);
  const items = [];
  (d.routes || []).forEach((r) => {
    const hasB = !!BA_BOUNDARY[r.route];
    (r.vehicles || []).forEach((v) => {
      if (v.am_driver && baNorm(v.am_driver) === p) {
        items.push({
          route: r.route, vehicle: v.vehicle, company: v.company, shift: 'am', vno: v.no,
          trips: baTripList(v, 'am', r.route), hasBoundary: hasB
        });
      }
      if (v.pm_driver && baNorm(v.pm_driver) === p) {
        items.push({
          route: r.route, vehicle: v.vehicle, company: v.company, shift: 'pm', vno: v.no,
          trips: baTripList(v, 'pm', r.route), hasBoundary: hasB
        });
      }
    });
  });
  if (items.length) return { kind: 'ok', items };
  if (baFurloughHits(d).length) return { kind: 'off' };
  if (baHasName(((d && d.furlough) || {})['예비'], p)) return { kind: 'reserve' };
  return { kind: 'none' };
}

/* 달력 칸 색: 'am' | 'pm' | 'off' | '' — 오전·오후에 같이 있으면 오후 색 */
function baShift(ds) {
  const r = baResolveDay(ds);
  if (r.kind === 'off') return 'off';
  if (r.kind !== 'ok') return '';
  let am = false;
  let pm = false;
  r.items.forEach((it) => {
    if (it.shift === 'pm') pm = true;
    else if (it.shift === 'am') am = true;
  });
  if (pm) return 'pm';
  if (am) return 'am';
  return '';
}

function baIsUncertain(ds, route, no, shift) {
  const d = BA.data[ds];
  if (!d) return false;
  return (d.uncertain || []).some((x) => x && x.route === route && x.no === no && (!x.shift || x.shift === shift));
}

/* 배차표가 있는 날 목록 — 한 번만 받아 두고, 실패하면 1분 뒤에 다시 시도합니다. */
function baLoadIndex() {
  if (BA.indexState === 'ready') return Promise.resolve(BA.index);
  if (BA.indexState === 'loading') return BA.indexPromise;
  if (BA.indexState === 'error' && Date.now() - BA.triedAt < 60000) return Promise.resolve(BA.index);
  BA.indexState = 'loading';
  BA.triedAt = Date.now();
  BA.indexPromise = fetch(BAECCHA_BASE + 'index.json', { cache: 'no-store' })
    .then((r) => { if (!r.ok) throw new Error('status ' + r.status); return r.json(); })
    .then((j) => {
      BA.index = ((j && j.dates) || [])
        .map((x) => (typeof x === 'string' ? { date: x } : { date: x.date, routes: x.routes || [] }))
        .filter((x) => x.date)
        .sort((a, b) => (a.date < b.date ? -1 : 1));
      BA.indexState = 'ready';
      return BA.index;
    })
    .catch(() => { BA.indexState = 'error'; return BA.index; });
  return BA.indexPromise;
}

function baLoadDate(ds) {
  if (baHas(BA.data, ds)) return Promise.resolve(BA.data[ds]);
  if (BA.pending[ds]) return BA.pending[ds];
  BA.loading[ds] = true;
  BA.pending[ds] = fetch(BAECCHA_BASE + ds + '.json', { cache: 'no-store' })
    .then((r) => { if (!r.ok) throw new Error('status ' + r.status); return r.json(); })
    .catch(() => null)
    .then((j) => {
      BA.data[ds] = j;
      delete BA.loading[ds];
      delete BA.pending[ds];
      return j;
    });
  return BA.pending[ds];
}

/* 달력에 보이는 달의 배차표만 받아 칸을 칠합니다. 받지 못해도 앱의 다른 기능은 그대로입니다. */
function baLoadMonth(ym) {
  return baLoadIndex()
    .then(() => {
      const need = BA.index
        .map((x) => x.date)
        .filter((d) => d.slice(0, 7) === ym && !baHas(BA.data, d) && !BA.pending[d]);
      if (!need.length) return null;
      return Promise.all(need.map(baLoadDate));
    })
    .then(() => { baRepaintCalendar(); })
    .catch(() => { baRepaintCalendar(); });
}

function baRepaintCalendar() {
  if (ui.tab !== 'shift') return;
  const box = document.getElementById('calCard');
  if (box) box.innerHTML = calendarHtml();
  if (baPopupDate) baRenderDayPopup();
}

function calendarHtml() {
  const key = calMonthKey();
  const parts = key.split('-').map(Number);
  const y = parts[0];
  const m = parts[1];
  const firstW = new Date(y, m - 1, 1).getDay();   /* 0 = 일요일 */
  const lastD = new Date(y, m, 0).getDate();
  const today = todayYmd();
  const sel = calDate();
  const have = {};
  BA.index.forEach((x) => { if (x.date.slice(0, 7) === key) have[x.date] = true; });

  const cells = [];
  for (let i = 0; i < firstW; i += 1) cells.push('<div class="calpad"></div>');
  for (let d = 1; d <= lastD; d += 1) {
    const ds = key + '-' + String(d).padStart(2, '0');
    const sh = baShift(ds);
    let cls = 'cald';
    if (sh) cls += ' ' + sh;
    else if (have[ds] && !BA.loading[ds] && baHas(BA.data, ds) && BA.data[ds]) cls += ' noname';
    if (ds === sel) cls += ' on';
    if (ds === today) cls += ' today';
    const shName = { am: ' 오전', pm: ' 오후', off: ' 휴무' }[sh] || '';
    cells.push(`<button type="button" class="${cls}" data-act="cal-day" data-date="${ds}" aria-label="${baLabel(ds)}${shName}">`
      + `<span class="dn">${d}</span></button>`);
  }

  const isThisMonth = key === monthKey(new Date());
  return `
    <div class="calhead">
      <button type="button" class="calnav" data-act="cal-prev" aria-label="이전 달">◀</button>
      <div class="caltitle">${y}년 ${m}월</div>
      <button type="button" class="calnav" data-act="cal-next" aria-label="다음 달">▶</button>
      ${isThisMonth ? '' : '<button type="button" class="caltoday" data-act="cal-today">오늘</button>'}
    </div>
    <div class="calweek">${['일', '월', '화', '수', '목', '금', '토'].map((w) => `<span>${w}</span>`).join('')}</div>
    <div class="calgrid">${cells.join('')}</div>
    <div class="callegend">
      <span class="lg"><i class="sw am"></i>오전</span>
      <span class="lg"><i class="sw pm"></i>오후</span>
      <span class="lg off"><i class="sw off"></i>휴무</span>
    </div>
    ${BA.indexState === 'error' ? '<div class="calfoot err">배차표를 불러오지 못했어요. 잠시 뒤 ↻로 다시 불러와 주세요.</div>' : ''}`;
}

/* ---- 날짜를 누르면 열리는 내 배차 팝업 (배차조회 앱 openDayPopup 그대로) ---- */

function baTripHtml(t, big) {
  const time = t.depart ? t.depart : (t.raw || '—');
  if (big) return '<span class="dcell"><em>' + t.no + '회</em><strong>' + esc(time) + '</strong></span>';
  return '<span class="dtr"><b>' + t.no + '회</b>' + esc(time) + '</span>';
}

/* 배차조회 앱 cardHtml 그대로 — 가족앱 카드와 겹치지 않게 d 로 시작하는 이름을 씁니다. */
function baCardHtml(ds, opts) {
  const o = opts || {};
  const info = baResolveDay(ds);
  const isToday = ds === o.todayDate;
  let shiftCls = '';
  if ((isToday || o.shiftTint) && info.kind === 'ok' && info.items.length) {
    const sh0 = info.items[0].shift;
    const same = info.items.every((x) => x.shift === sh0);
    if (same && sh0 === 'am') shiftCls = ' am';
    else if (o.shiftTint && !isToday && same && sh0 === 'pm') shiftCls = ' pm';
  }
  const cls = 'dcard' + (isToday ? ' today' : '') + shiftCls;
  const dateBit = '<span class="ddate">' + baLabel(ds) + '</span>';

  if (info.kind === 'loading') {
    return '<div class="' + cls + ' dempty"><div class="dtop">' + dateBit +
      '<span class="dpill">불러오는 중</span></div></div>';
  }
  if (info.kind === 'nodata') {
    const future = ds > todayYmd();
    return '<div class="' + cls + ' dempty"><div class="dtop">' + dateBit +
      '<span class="dpill">' + (future ? '배차표 준비 중' : '배차표 없음') + '</span></div>' +
      '<div class="dnote">' + (future ? '이 날 표가 아직 카페에 올라오지 않았습니다.' : '이 날짜 배차표가 아직 없습니다.') + '</div></div>';
  }
  if (info.kind === 'off' || info.kind === 'none') {
    return '<div class="' + cls + ' dempty doffcard"><div class="dtop">' + dateBit +
      '<span class="dpill dpill-off">휴무</span></div>' +
      '<div class="dnote">이 날은 배차가 없습니다.</div></div>';
  }
  if (info.kind === 'reserve') {
    return '<div class="' + cls + ' dempty"><div class="dtop">' + dateBit +
      '<span class="dpill">예비</span></div>' +
      '<div class="dnote">예비 명단에 있습니다. 배차는 당일 정해질 수 있습니다.</div></div>';
  }

  const pills = info.items.map((it) => (
    (it.vno ? '<span class="dpill dpill-seq">순번 ' + it.vno + '</span>' : '') +
    '<span class="dpill dpill-shift ' + (it.shift === 'am' ? 'dpill-am' : 'dpill-pm') + '">' +
    (it.shift === 'am' ? '오전' : '오후') + '</span>'
  )).join('');
  const body = info.items.map((it) => {
    const meta = it.route + '번 · ' + (it.vno ? ('순번 ' + it.vno + ' · ') : '') +
      (it.vehicle ? ('차량 ' + it.vehicle + '번') : (it.company || '차량 정보 없음'));
    const trips = it.trips.length
      ? it.trips.map((t) => baTripHtml(t, false)).join('')
      : '<span class="dhint">이 교대 회차 없음</span>';
    const bigTrips = it.trips.length
      ? '<div class="dbig">' + it.trips.map((t) => baTripHtml(t, true)).join('') + '</div>'
      : '';
    const key = it.route + '|' + it.vno + '|' + it.shift;
    let extra = '';
    if (!it.hasBoundary) {
      extra = '<div class="dnote">이 노선은 표에 교대 구분선이 없어 전체 회차를 표시합니다.</div>';
    }
    if (baIsUncertain(ds, it.route, it.vno, it.shift)) {
      extra += '<div class="dnote">이 줄은 이름 판독이 불확실합니다(다른 이름일 수 있음).</div>';
    }
    return '<div class="ditem' + (it.trips.length ? ' tap' : '') + (baOpenItem === key ? ' open' : '') + '"' +
      (it.trips.length ? ' role="button" tabindex="0" data-act="ba-item" data-key="' + esc(key) + '"' : '') + '>' +
      '<div class="dmeta">' + esc(meta) + '</div>' +
      '<div class="dtrips">' + trips + '</div>' + bigTrips + extra + '</div>';
  }).join('');

  return '<div class="' + cls + '"><div class="dtop">' + dateBit +
    (isToday ? '<span class="dpill dpill-today">오늘</span>' : '') +
    '<span class="dspacer"></span>' + pills + '</div>' + body + '</div>';
}

function baPopupRenderKey(ds) {
  return ds + '|' + (BA.loading[ds] ? 'L' : (baHas(BA.data, ds) ? 'D' : 'N')) + '|' + (baOpenItem || '');
}

function baRenderDayPopup() {
  const wrap = document.getElementById('dayPopup');
  if (!wrap) return;
  const ds = baPopupDate;
  if (!ds) {
    wrap.hidden = true;
    document.body.classList.remove('dayopen');
    baPopupKey = null;
    return;
  }
  document.getElementById('dayPopupSub').textContent = baLabel(ds) + ' · ' + BAECCHA_PERSON + ' 님';
  const key = baPopupRenderKey(ds);
  if (key !== baPopupKey) {
    baPopupKey = key;
    document.getElementById('dayPopupBody').innerHTML = baCardHtml(ds, { todayDate: todayYmd(), shiftTint: true });
  }
  wrap.hidden = false;
  document.body.classList.add('dayopen');
}

function baOpenDayPopup(ds) {
  if (!ds) return;
  baPopupDate = ds;
  baPopupKey = null;
  baOpenItem = null;
  baRenderDayPopup();
  /* 그 날 배차표를 아직 안 받았으면 받아서 그립니다(목록에 있는 날만 요청). */
  baLoadIndex().then(() => {
    if (baPopupDate !== ds) return;
    const inIndex = BA.index.some((x) => x.date === ds);
    if (inIndex && !baHas(BA.data, ds) && !BA.loading[ds]) {
      BA.loading[ds] = true;
      baRenderDayPopup();
      baLoadDate(ds).then(() => {
        baRepaintCalendar();
        if (baPopupDate === ds) { baPopupKey = null; baRenderDayPopup(); }
      });
    } else if (inIndex) {
      baRenderDayPopup();
    }
  });
  const btn = document.getElementById('dayPopupClose');
  if (btn) { try { btn.focus({ preventScroll: true }); } catch (err) { /* 무시 */ } }
}

function baCloseDayPopup() {
  if (!baPopupDate) return;
  baPopupDate = null;
  baRenderDayPopup();
}

/* ---- 다가오는 일정 (대시보드 오른쪽 목록) ---- */

function upcomingLinesHtml(limit) {
  const rows = upcomingEvents(365).slice(0, limit || 12);
  if (!rows.length) {
    return '<p class="evempty">앞으로 잡힌 일정이 없어요.<br>생일이나 기념일을 넣어 보세요.</p>';
  }
  return rows.map((r) => {
    const cls = r.days === 0 ? ' today' : (r.days <= 2 ? ' soon' : '');
    const icon = r.ev.type === 'birthday' ? '🎂' : (r.ev.type === 'anniversary' ? '💍' : '🎈');
    return `<button type="button" class="evline" data-act="open-event-edit" data-id="${esc(r.ev.id)}">
      <span class="evtag${cls}">${ddayText(r.days)}</span>
      <span class="evlinetitle">${esc(r.ev.title)}</span>
      <span class="evicon" aria-hidden="true">${icon}</span>
    </button>`;
  }).join('');
}

/* ---- 구성원 카드 ---- */

function ownerTodos(owner) {
  const t = todayYmd();
  const wd = DAY_KEYS[new Date().getDay()];
  return S.todos
    .filter((x) => (x.owner || 'park') === owner || x.owner === 'all')
    .filter((x) => {
      if (x.repeat === 'daily') return true;                        /* 매일 — 어느 요일이든 늘 보입니다 */
      const days = todoRepeatDays(x);
      if (days.length) return days.indexOf(wd) >= 0;                /* 요일별 — 고른 요일에만(여러 요일도 한 항목) */
      return !x.done || String(x.date || '') >= t;                  /* 한 번 — 예전 규칙 그대로 */
    })
    .sort((a, b) => (todoIsDone(a) ? 1 : 0) - (todoIsDone(b) ? 1 : 0)
      || String(a.date || '').localeCompare(String(b.date || '')));
}

/* 반복 요일 목록 — 'wed' 하나이거나 'mon,wed,fri' 처럼 여러 개.
   예전에 요일 하나로 저장한 값(dj-family v1~v40)도 그대로 읽힙니다. */
function todoRepeatDays(x) {
  if (!x || !x.repeat || x.repeat === 'daily') return [];
  const raw = Array.isArray(x.repeat) ? x.repeat : String(x.repeat).split(',');
  const picked = raw.map((s) => String(s || '').trim()).filter((k) => DAY_KEYS.indexOf(k) >= 0);
  return TODO_DAY_ORDER.filter((k) => picked.indexOf(k) >= 0);
}

/* 반복 할 일인지 — 'daily' 이거나 요일(하나 이상). */
function todoIsRepeat(x) {
  return !!x && (x.repeat === 'daily' || todoRepeatDays(x).length > 0);
}

/* 오늘 기준 완료 여부. 반복 할 일은 날짜별 체크(S.todoDone)를 쓰고, 한 번짜리는 예전처럼 done 을 씁니다. */
function todoIsDone(x, day) {
  if (!x) return false;
  if (!todoIsRepeat(x)) return !!x.done;
  const all = S.todoDone;
  if (!all || typeof all !== 'object' || Array.isArray(all)) return false;
  const map = all[day || todayYmd()];
  return !!(map && typeof map === 'object' && !Array.isArray(map) && map[x.id]);
}

/* 반복 배지 — 매일은 ‘매일’, 요일별은 ‘월’·‘월·수·금’처럼. */
function todoRepeatBadge(x) {
  if (!x) return '';
  if (x.repeat === 'daily') return '<span class="badge gray">매일</span>';
  const days = todoRepeatDays(x);
  if (days.length) return '<span class="badge gray">' + todoDayLabels(days).join('·') + '</span>';
  return '';
}

/* 요일 키 목록 → 화면 글자('월','수') */
function todoDayLabels(days) {
  return (days || []).map((k) => WEEK[DAY_KEYS.indexOf(k)] || '').filter(Boolean);
}

/* 한 줄에 보여 줄 ‘언제’ 글자. */
function todoWhenText(x) {
  if (x.repeat === 'daily') return '매일';
  const days = todoRepeatDays(x);
  if (days.length) return todoDayLabels(days).join('·') + '요일마다';
  return x.date ? (x.date === todayYmd() ? '오늘까지' : fmtMonthDay(parseYmd(x.date)) + '까지') : '날짜 없음';
}

function dueText(date) {
  if (!date) return '';
  const d = parseYmd(date);
  return (d.getMonth() + 1) + '/' + d.getDate() + '까지';
}

function todoLineHtml(x) {
  const done = todoIsDone(x);
  return `<div class="mrow${done ? ' done' : ''}">
    <button type="button" class="chk${done ? ' on' : ''}" data-act="toggle-todo" data-id="${esc(x.id)}" aria-pressed="${done ? 'true' : 'false'}" aria-label="완료 표시">✓</button>
    <span class="txt">${esc(x.text)}</span>
    ${todoRepeatBadge(x)}
    ${x.date && !todoIsRepeat(x) ? '<span class="due">' + esc(dueText(x.date)) + '</span>' : ''}
  </div>`;
}

function ownerNotices(owner) {
  return (S.notices || [])
    .filter((n) => (n.owner || 'park') === owner)
    .slice()
    .sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0)
      || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

/* 전달사항 글자 — 누르면 고치기 창이 열립니다(작은 연필 표시). */
function noticeTextBtnHtml(n) {
  return `<button type="button" class="txt dailyedit noticeedit" data-act="edit-notice" data-id="${esc(n.id)}" aria-label="내용 고치기"><span class="ntxt">${esc(n.text)}</span><svg class="editpencil" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"/></svg></button>`;
}

function noticeLineHtml(n) {
  return `<div class="mrow notice${n.done ? ' done' : ''}">
    <button type="button" class="chk chk-sm${n.done ? ' on' : ''}" data-act="toggle-notice" data-id="${esc(n.id)}" aria-pressed="${n.done ? 'true' : 'false'}" aria-label="확인 표시">✓</button>
    ${noticeTextBtnHtml(n)}
    <button type="button" class="xbtn" data-act="del-notice" data-id="${esc(n.id)}" aria-label="전달사항 삭제">✕</button>
  </div>`;
}

function ownerLetters(owner) {
  return (S.letters || [])
    .filter((l) => (l.owner || 'yeju') === owner)
    .slice()
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

function memberKey() {
  if (MEMBER_KEYS.indexOf(ui.member) < 0) ui.member = 'park';
  return ui.member;
}

/* 구성원 탭 — 이름 · 역할 · 남은 할 일 수. 고른 사람 색으로 바뀝니다. */
function memberTabHtml(key) {
  const m = MEMBERS[key];
  const left = ownerTodos(key).filter((x) => !todoIsDone(x)).length;
  const on = key === memberKey();
  return `<button type="button" class="mtab ${key}${on ? ' on' : ''}" role="tab" data-act="pick-member" data-owner="${key}" aria-selected="${on ? 'true' : 'false'}">
      <span class="mav" aria-hidden="true">${m.emoji}</span>
      <b>${esc(m.name)}</b>
      <small>${esc(m.role)} · 남은 ${left}건</small>
    </button>`;
}

function memberCardHtml(key) {
  /* ✅ 할 일 — 할 일 탭과 똑같은 목록(ownerTodos)·같은 저장소(S.todos)를 그대로 씁니다.
     별도 복사본이 없으니 카드에서 체크하면(toggle-todo) 할 일 탭도 함께 바뀌고, 그 반대도 같습니다.
     그 아래 💬 전달사항은 이 사람에게 남긴 말입니다(사람마다 따로 쌓입니다). */
  const todos = ownerTodos(key);
  const tleft = todos.filter((x) => !todoIsDone(x)).length;
  const tcount = !todos.length ? '0건'
    : tleft + '건 남음 · 모두 ' + todos.length + '건';
  const todoRows = todos.length
    ? todos.map(todoLineHtml).join('')
    : '<p class="mempty">남은 할 일 없음</p>';

  const notices = ownerNotices(key);
  const nleft = notices.filter((n) => !n.done).length;
  const ncount = !notices.length ? '0건'
    : (nleft ? '남은 ' + nleft + '건' : notices.length + '건 모두 확인');
  const noticeRows = notices.length
    ? notices.map(noticeLineHtml).join('')
    : '<p class="mempty">남긴 전달사항 없음</p>';

  return `<article class="mcard ${key}" data-owner="${key}">
    <div class="mtabs" role="tablist" aria-label="가족 구성원">
      ${MEMBER_KEYS.map(memberTabHtml).join('')}
    </div>
    <div class="mbody">
      <div class="msect">
        <div class="msechead">
          <span class="mseclabel">✅ 할 일</span>
          <span class="mseccount">${tcount}</span>
        </div>
        ${todoRows}
      </div>
      <div class="mdivider"></div>
      <div class="msect">
        <div class="msechead">
          <span class="mseclabel">💬 전달사항</span>
          <span class="mseccount">${ncount}</span>
        </div>
        ${noticeRows}
      </div>
      <div class="mfoot">
        <button type="button" class="link" data-act="open-todo-add" data-owner="${key}">+ 할 일 추가</button>
        <button type="button" class="link" data-act="open-notice-add" data-owner="${key}">+ 전달사항 추가</button>
      </div>
    </div>
  </article>`;
}

function yejuTodayBodyHtml() {
  const t = todayYmd();
  const y = yejuToday(t);
  const tl = yejuTimelineHtml(t, yejuNowMinutes());
  /* 할 일 — 할 일 탭·구성원 카드(예주)와 똑같은 목록(ownerTodos('yeju'))·똑같은 저장소(S.todos)·
     똑같은 체크(toggle-todo)를 그대로 씁니다. 그래서 어디서 눌러도 바로 함께 바뀝니다.
     줄 모양도 할 일 탭과 같게(todoLineHtml) 그리고, 이 카드만 글씨를 조금 키웁니다. */
  const todos = ownerTodos('yeju');
  const todoRow = todos.length ? `
      <div class="yrow ytorow"><span class="k">할 일</span><span class="v"><span class="ytodos">${todos.map(todoLineHtml).join('')}</span></span></div>` : '';
  /* 준비물·숙제 줄은 누르면 오늘 목록이 열리고 거기서 바로 체크할 수 있습니다(2026-12-03 요청).
     목록·체크는 시간표 탭 준비물·숙제와 같은 데이터·같은 동작을 그대로 씁니다. */
  return `
    <div class="yejubox">
      <div class="yrow"><span class="k">준비물</span><button type="button" class="v yopenbtn" data-act="open-supply-list" aria-label="오늘 준비물 목록 보기"><span class="ytxt">${y.supply}</span><span class="ygo" aria-hidden="true">›</span></button></div>
      <div class="yrow"><span class="k">숙제</span><button type="button" class="v yopenbtn" data-act="open-hw-list" aria-label="오늘 숙제 목록 보기"><span class="ytxt">${y.homework}</span><span class="ygo" aria-hidden="true">›</span></button></div>${todoRow}
    </div>
    ${tl || `<div class="yrow"><span class="k">오늘 일정</span><span class="v">${y.academy}</span></div>`}`;
}

function yejuTodayCardHtml() {
  return `<section class="card dashcard yejucard">
    <div class="dhead">
      <h2 class="dtitle">🎒 예주 오늘</h2>
      <span class="yheadright">
        <button type="button" class="link" data-act="open-loc-panel">📍 위치 확인</button>
        <button type="button" class="link" data-act="go-yeju">열기 ›</button>
      </span>
    </div>
    ${yejuTodayBodyHtml()}
  </section>`;
}

/* ===================== 날씨 (Open-Meteo, 키 없음) ===================== */

const WX_PLACE = '양산 물금';
const WX_URL = 'https://api.open-meteo.com/v1/forecast?latitude=35.313&longitude=129.0048'
  + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m,uv_index'
  + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset'
  + '&timezone=Asia%2FSeoul&forecast_days=2&wind_speed_unit=ms';

const WX_SKY = {
  0: ['맑음', '☀️'], 1: ['대체로 맑음', '🌤️'], 2: ['구름 조금', '⛅'], 3: ['흐림', '☁️'],
  45: ['안개', '🌫️'], 48: ['안개', '🌫️'],
  51: ['이슬비', '🌦️'], 53: ['이슬비', '🌦️'], 55: ['이슬비', '🌦️'], 56: ['어는 이슬비', '🌧️'], 57: ['어는 이슬비', '🌧️'],
  61: ['비', '🌧️'], 63: ['비', '🌧️'], 65: ['강한 비', '🌧️'], 66: ['어는 비', '🌧️'], 67: ['어는 비', '🌧️'],
  71: ['눈', '🌨️'], 73: ['눈', '🌨️'], 75: ['많은 눈', '🌨️'], 77: ['싸락눈', '🌨️'],
  80: ['소나기', '🌦️'], 81: ['소나기', '🌦️'], 82: ['강한 소나기', '⛈️'], 85: ['눈 소나기', '🌨️'], 86: ['많은 눈', '🌨️'],
  95: ['천둥번개', '⛈️'], 96: ['천둥번개', '⛈️'], 99: ['천둥번개', '⛈️']
};

let wxState = { status: 'idle', data: null, day: 0 };
let wxBusy = false;

function wxNum(v, dec) {
  if (v == null || v === '' || isNaN(Number(v))) return '–';
  return dec ? Number(v).toFixed(dec) : String(Math.round(Number(v)));
}

function wxUv(v) {
  const n = Number(v);
  if (v == null || isNaN(n)) return ['–', ''];
  let label = '낮음';
  if (n >= 8) label = '매우 높음';
  else if (n >= 6) label = '높음';
  else if (n >= 3) label = '보통';
  return [wxNum(n, 1), label];
}

function wxTime(s) {
  const t = String(s || '');
  return t.length >= 16 ? t.slice(11, 16) : '';
}

async function loadWeather(force) {
  if (wxBusy) return;
  if (!force && wxState.status === 'ok') return;
  const keepDay = wxState.day || 0;
  wxBusy = true;
  wxState = { status: 'loading', data: wxState.data, day: keepDay };
  paintWeather();
  try {
    const res = await fetch(WX_URL, { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (!data || !data.current) throw new Error('자료가 비어 있습니다.');
    wxState = { status: 'ok', data, day: keepDay };
  } catch (err) {
    console.warn('[family] 날씨를 불러오지 못했습니다.', err);
    wxState = { status: 'error', data: null, day: keepDay };
  } finally {
    wxBusy = false;
  }
  paintWeather();
}

function paintWeather() {
  document.querySelectorAll('[data-wxcard]').forEach((el) => {
    el.innerHTML = weatherBodyHtml({ compact: el.dataset.wxcompact === '1' });
  });
  paintWxChip();
}

/* compact: 홈 카드용 — 오늘/내일 탭·큰 기온·최저/최고·하늘만 보이고
   체감·습도·바람·자외선·일출일몰 타일은 숨깁니다(날씨 화면에서는 그대로 보임). */
function weatherBodyHtml(opts) {
  const compact = !!(opts && opts.compact);
  const day = wxState.day || 0;
  const tabs = `<div class="wxtabs">
    <button type="button" data-act="wx-day" data-day="0" class="${day === 0 ? 'on' : ''}">오늘</button>
    <button type="button" data-act="wx-day" data-day="1" class="${day === 1 ? 'on' : ''}">내일</button>
  </div>`;

  if (wxState.status === 'error') {
    return tabs + '<p class="wxnote" role="status">날씨를 못 불러왔어요</p>';
  }
  if (wxState.status !== 'ok' || !wxState.data) {
    return tabs + '<p class="wxnote">날씨를 불러오는 중…</p>';
  }

  const d = wxState.data;
  const cur = d.current || {};
  const daily = d.daily || {};
  const pick = (arr, i) => (Array.isArray(arr) ? arr[i] : null);
  const minmax = (lo, hi) =>
    '최저 <b class="wxlo">' + wxNum(lo) + '°</b> · 최고 <b class="wxhi">' + wxNum(hi) + '°</b>';
  let deg;
  let sub;
  let code;
  let tiles;
  let stamp;
  if (day === 0) {
    deg = wxNum(cur.temperature_2m) + '°';
    sub = minmax(pick(daily.temperature_2m_min, 0), pick(daily.temperature_2m_max, 0));
    code = cur.weather_code;
    const uv = wxUv(cur.uv_index);
    tiles = [
      ['체감', wxNum(cur.apparent_temperature) + '°', ''] ,
      ['습도', wxNum(cur.relative_humidity_2m) + '%', ''],
      ['강수확률', wxNum(cur.precipitation_probability) + '%', ''],
      ['바람', wxNum(cur.wind_speed_10m, 1), 'm/s'],
      ['자외선', uv[0], uv[1]]
    ];
    stamp = '기상 ' + wxTime(cur.time) + ' 기준';
  } else {
    deg = wxNum(pick(daily.temperature_2m_max, 1)) + '°';
    sub = minmax(pick(daily.temperature_2m_min, 1), pick(daily.temperature_2m_max, 1));
    code = pick(daily.weather_code, 1);
    const uv = wxUv(pick(daily.uv_index_max, 1));
    tiles = [
      ['최고', wxNum(pick(daily.temperature_2m_max, 1)) + '°', ''],
      ['최저', wxNum(pick(daily.temperature_2m_min, 1)) + '°', ''],
      ['강수확률', wxNum(pick(daily.precipitation_probability_max, 1)) + '%', ''],
      ['자외선', uv[0], uv[1]]
    ];
    stamp = '내일 예보';
  }
  const sky = WX_SKY[code] || ['–', '🌡️'];
  const rise = wxTime(pick(daily.sunrise, day));
  const set = wxTime(pick(daily.sunset, day));

  return tabs + `
    <div class="wxnow">
      <div class="wxtemp">
        <span class="wxplace">${WX_PLACE}</span>
        <span class="wxdeg">${deg}</span>
        <span class="wxminmax">${sub}</span>
      </div>
      <div class="wxsky"><span class="wxico" aria-hidden="true">${sky[1]}</span><span>${sky[0]}</span></div>
    </div>
    ${compact ? '' : `<div class="wxgrid">
      ${tiles.map(([k, v, u]) => `<div class="wxtile"><span class="k">${k}</span><span class="v">${v}${u ? '<small>' + u + '</small>' : ''}</span></div>`).join('')}
    </div>
    <div class="wxsun">
      <span>일출 <b>${rise || '–'}</b></span>
      <span>일몰 <b>${set || '–'}</b></span>
    </div>`}
    <div class="wxsrc">${compact ? stamp : stamp + ' · Open-Meteo'}</div>`;
}

function renderWeather() {
  document.getElementById('viewWeather').innerHTML = `
    <div class="sectionhead"><h2>날씨</h2><span class="count">${WX_PLACE}</span></div>
    <section class="card wxcard" data-wxcard>${weatherBodyHtml()}</section>
    <p class="footnote">Open-Meteo 무료 자료를 브라우저에서 바로 받아 옵니다(키 발급 없음). 위치는 양산시 물금읍으로 고정해 두었어요. 미세먼지는 무료로 키 없이 받을 수 있는 자료가 없어 넣지 않았습니다.</p>`;
  loadWeather();
}

/* ===================== 상단 헤더 날씨 칩 =====================
   2026-12-27: 홈 맨 위의 큰 날씨 카드를 없애고, 헤더 오른쪽에 아이콘+현재 온도만 작은 칩으로 둡니다.
   누르면 날씨 상세(오늘·내일 탭, 체감·습도·바람·자외선·일출일몰)가 모달로 열립니다. 날씨 자료는 그대로 Open-Meteo. */

function paintWxChip() {
  const chip = document.getElementById('wxChip');
  if (!chip) return;
  const ico = chip.querySelector('.wxico');
  const tmp = chip.querySelector('.wxtemp');
  if (!ico || !tmp) return;
  if (wxState.status === 'ok' && wxState.data && wxState.data.current) {
    const cur = wxState.data.current;
    const sky = WX_SKY[cur.weather_code] || ['–', '🌡️'];
    ico.textContent = sky[1];
    tmp.textContent = wxNum(cur.temperature_2m) + '°';
    chip.setAttribute('aria-label', WX_PLACE + ' 날씨 ' + sky[0] + ' ' + wxNum(cur.temperature_2m) + '도 — 자세히 보기');
  } else if (wxState.status === 'error') {
    ico.textContent = '☁️';
    tmp.textContent = '–°';
    chip.setAttribute('aria-label', '날씨를 불러오지 못했어요 — 자세히 보기');
  } else {
    ico.textContent = '🌤️';
    tmp.textContent = '…';
    chip.setAttribute('aria-label', '날씨를 불러오는 중');
  }
}

function openWxSheet() {
  openModal('🌤️ ' + WX_PLACE + ' 날씨', `<div class="wxsheet" data-wxcard>${weatherBodyHtml()}</div>
    <p class="mwsrc">Open-Meteo 무료 자료 · 오늘·내일 예보</p>`);
  if (wxState.status === 'idle' || wxState.status === 'error') loadWeather(true);
}

/* ===================== 증산초 급식 · 학사일정 · 학교 정보 (NEIS, 키 없음) =====================
   · 급식: mealServiceDietInfo 무인증 호출. 키 없는 호출은 5행까지만 돌려주고 pSize·pIndex 를 무시합니다.
     → 한 주(월~금) 중식은 5행이 딱 한도라 주 단위로 받아 날짜별로 나눠 저장합니다(localStorage, 하루 단위 캐시).
   · 학사일정: SchoolSchedule 도 5행 한도 → 달 단위로 나눠 받고, 5행을 넘으면 받은 범위를 반으로 쪼개 다시 받습니다.
   · 학교 정보: NEIS schoolInfo 에서 확인한 값을 상수로 둡니다(증산초등학교 · 경상남도 양산시 물금읍 새실1길 50 · 055-781-2357).
   · 공개 API 라 키가 없고, 실패해도 앱의 다른 화면은 그대로 쓸 수 있게 카드 안에서만 오류를 보여 줍니다. */

const NEIS_HUB = 'https://open.neis.go.kr/hub/';
const NEIS_QC = 'ATPT_OFCDC_SC_CODE=S10&SD_SCHUL_CODE=9151124';   /* 경상남도교육청 · 증산초등학교 */
const SCHOOL_INFO = {
  name: '증산초등학교',
  addr: '경상남도 양산시 물금읍 새실1길 50',
  tel: '055-781-2357',
  home: 'http://jeungsan-p.gne.go.kr/'
};
const MEAL_KEY = 'dj-family-meal-v1';
const SCHED_KEY = 'dj-family-sched-v1';

function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}
function readLocalJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) { return fallback; }
}
function writeLocalJson(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch (err) { /* 저장 공간이 없으면 다음에 다시 받습니다 */ }
}
function addDaysYmd(ymdStr, n) {
  const d = parseYmd(ymdStr);
  d.setDate(d.getDate() + n);
  return ymd(d);
}
/* 그 날짜가 속한 주의 월요일 */
function weekStartOf(ymdStr) {
  const d = parseYmd(ymdStr);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return ymd(d);
}
function mealWeekDays(monday) {
  return [0, 1, 2, 3, 4].map((i) => addDaysYmd(monday, i));
}
/* ko-KR 날짜 표기 — '12월 27일 일요일' */
function fmtDateLong(d) {
  return fmtMonthDay(d) + ' ' + DAY_LABEL[DAY_KEYS[d.getDay()]];
}

/* ---- NEIS 응답 읽기 ---- */
function neisRowsWithTotal(data, key) {
  const block = data && data[key];
  if (!Array.isArray(block)) {
    const result = data && data.RESULT;
    if (result && result.CODE === 'INFO-200') return { total: 0, rows: [] };   /* 해당하는 데이터가 없습니다 */
    throw new Error((result && (result.MESSAGE || result.CODE)) || '자료 형식이 다릅니다.');
  }
  const head = block.find((x) => x && Array.isArray(x.head));
  const rowBlock = block.find((x) => x && Array.isArray(x.row));
  let total = rowBlock ? rowBlock.row.length : 0;
  if (head) {
    const cnt = head.head.find((x) => x && typeof x.list_total_count === 'number');
    if (cnt) total = cnt.list_total_count;
    const res = head.head.find((x) => x && x.RESULT);
    if (res && res.RESULT.CODE === 'INFO-200') return { total: 0, rows: [] };
  }
  return { total, rows: rowBlock ? rowBlock.row : [] };
}
async function neisGet(pathAndQuery, key) {
  const res = await fetch(NEIS_HUB + pathAndQuery, { cache: 'no-store' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const data = await res.json();
  return neisRowsWithTotal(data, key);
}

/* ---- 급식 ---- */
const MEAL = {
  savedOn: '',
  days: {},       /* 'YYYY-MM-DD' -> { dishes: [...], cal: '586 kcal' } | null(급식 없음) */
  status: {},     /* 그 주 월요일 'YYYY-MM-DD' -> idle | loading | done | error */
  weekStart: ''   /* 주간 급식 창에서 보고 있는 주의 월요일 */
};

function mealSyncCache() {
  const t = todayYmd();
  if (MEAL.savedOn === t) return;
  MEAL.savedOn = t;
  MEAL.days = {};
  MEAL.status = {};
  const c = readLocalJson(MEAL_KEY, null);
  if (c && c.savedOn === t && c.days && typeof c.days === 'object' && !Array.isArray(c.days)) MEAL.days = c.days;
}
function mealPersist() {
  writeLocalJson(MEAL_KEY, { savedOn: MEAL.savedOn, days: MEAL.days });
}
function mealFromRow(r) {
  /* DDISH_NM: '홍국쌀밥 <br/>버섯들깨탕 (5.6)<br/>…' — 알레르기 번호 (5.6.13) 는 가독성을 위해 뺍니다 */
  const dishes = String(r.DDISH_NM || '')
    .split(/<br\s*\/?>/i)
    .map((s) => s.replace(/\u00a0/g, ' ').replace(/\s*\([\d.\s]+\)\s*$/, '').trim())
    .filter(Boolean);
  const num = parseFloat(String(r.CAL_INFO || '').replace(/[^\d.]/g, ''));
  const cal = isFinite(num) && num > 0 ? Math.round(num) + ' kcal' : '';
  return { dishes, cal };
}
async function fetchMealRange(fromYmd, toYmd) {
  const { total, rows } = await neisGet('mealServiceDietInfo?' + NEIS_QC
    + '&MLSV_FROM_YMD=' + fromYmd.replace(/-/g, '') + '&MLSV_TO_YMD=' + toYmd.replace(/-/g, '')
    + '&MMEAL_SC_CODE=2&Type=json', 'mealServiceDietInfo');
  const got = {};
  rows.forEach((r) => {
    const y = String(r.MLSV_YMD || '');
    if (y.length !== 8) return;
    if (r.MMEAL_SC_CODE && r.MMEAL_SC_CODE !== '2') return;
    got[y.slice(0, 4) + '-' + y.slice(4, 6) + '-' + y.slice(6, 8)] = mealFromRow(r);
  });
  return { total, got };
}
async function loadMealWeek(monday, force) {
  mealSyncCache();
  const days = mealWeekDays(monday);
  if (!force && days.every((d) => hasOwn(MEAL.days, d))) { MEAL.status[monday] = 'done'; return; }
  if (MEAL.status[monday] === 'loading') return;
  MEAL.status[monday] = 'loading';
  paintMeal();
  try {
    const { total, got } = await fetchMealRange(days[0], days[4]);
    /* 5행 한도 등으로 덜 왔으면 빠진 날만 하루씩 다시 받아 확인합니다. */
    if (total > Object.keys(got).length) {
      for (const d of days) {
        if (hasOwn(got, d)) continue;
        const one = await fetchMealRange(d, d);
        Object.keys(one.got).forEach((k) => { got[k] = one.got[k]; });
      }
    }
    days.forEach((d) => { MEAL.days[d] = hasOwn(got, d) ? got[d] : null; });
    MEAL.status[monday] = 'done';
    mealPersist();
  } catch (err) {
    console.warn('[family] 급식을 불러오지 못했습니다.', err);
    MEAL.status[monday] = 'error';
  }
  paintMeal();
}
function loadMealForHome() {
  mealSyncCache();
  const today = todayYmd();
  const dow = parseYmd(today).getDay();
  if (dow < 1 || dow > 5) return;   /* 주말 — 오늘 급식은 없음 */
  if (!hasOwn(MEAL.days, today)) loadMealWeek(weekStartOf(today));
}
/* 오늘의 급식 카드 (홈 맨 위) */
function mealCardInnerHtml() {
  return `<div class="dhead">
      <h2 class="dtitle">🍚 오늘의 급식</h2>
      <button type="button" class="link mealweekbtn" data-act="open-meal-week" aria-label="이번 주 급식 전체 보기">이번 주 전체 ›</button>
    </div>
    <div class="mealbody">${mealTodayHtml()}</div>`;
}
function mealTodayHtml() {
  const today = todayYmd();
  const dt = parseYmd(today);
  const dow = dt.getDay();
  const st = MEAL.status[weekStartOf(today)] || 'idle';
  const item = hasOwn(MEAL.days, today) ? MEAL.days[today] : undefined;
  const dateLine = `<div class="mealdate"><span>${esc(SCHOOL_INFO.name)} 중식</span><span class="mealdot" aria-hidden="true">·</span><span>${esc(fmtDateLong(dt))}</span>${item && item.cal ? `<span class="mealcal">${esc(item.cal)}</span>` : ''}</div>`;
  if (item) {
    return dateLine + `<ul class="mealdishlist">${item.dishes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  }
  if (dow === 0 || dow === 6) {
    return dateLine + `<p class="mealnone">오늘은 ${dow === 0 ? '일요일' : '토요일'}이라 급식이 없어요.</p>`;
  }
  if (st === 'error') {
    return dateLine + '<p class="mealnote err">급식을 불러오지 못했어요.</p><button type="button" class="mealretry" data-act="meal-retry">다시 불러오기</button>';
  }
  if (st === 'done') {
    return dateLine + '<p class="mealnone">오늘은 급식이 없어요 <span>(방학·휴업일 등)</span></p>';
  }
  return dateLine + '<p class="mealnote">오늘 급식을 불러오는 중…</p>';
}
function paintMeal() {
  document.querySelectorAll('[data-mealcard]').forEach((el) => { el.innerHTML = mealCardInnerHtml(); });
  const body = document.querySelector('#modalBody [data-mealweek]');
  if (body) body.innerHTML = mealWeekBodyHtml();
}
function openMealWeek(monday) {
  mealSyncCache();
  MEAL.weekStart = monday || weekStartOf(todayYmd());
  openModal('🍚 주간 급식', `<div data-mealweek>${mealWeekBodyHtml()}</div>`);
  loadMealWeek(MEAL.weekStart);
}
function shiftMealWeek(delta) {
  if (!MEAL.weekStart) return;
  MEAL.weekStart = addDaysYmd(MEAL.weekStart, delta);
  paintMeal();
  loadMealWeek(MEAL.weekStart);
}
function fmtWeekRange(mon, fri) {
  const a = parseYmd(mon), b = parseYmd(fri);
  if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) {
    return (a.getMonth() + 1) + '월 ' + a.getDate() + '일 (' + WEEK[a.getDay()] + ') ~ ' + b.getDate() + '일 (' + WEEK[b.getDay()] + ')';
  }
  return fmtMonthDayWeek(a) + ' ~ ' + fmtMonthDayWeek(b);
}
function mealDayHtml(d, today) {
  const dt = parseYmd(d);
  const item = MEAL.days[d];
  const isToday = d === today;
  const head = `<div class="mwdayhead">
      <span class="mwdaydate">${esc(fmtMonthDayWeek(dt))}</span>
      ${isToday ? '<span class="mwdaytoday">오늘</span>' : ''}
      ${item && item.cal ? `<span class="mwcal">${esc(item.cal)}</span>` : ''}
    </div>`;
  if (!item) {
    return `<div class="mwday${isToday ? ' today' : ''}">${head}<p class="mwnone">급식이 없어요${d > today ? ' (방학·휴업 등)' : ''}</p></div>`;
  }
  return `<div class="mwday${isToday ? ' today' : ''}">${head}<ul class="mealdishlist">${item.dishes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
}
function mealWeekBodyHtml() {
  const mon = MEAL.weekStart || weekStartOf(todayYmd());
  const days = mealWeekDays(mon);
  const today = todayYmd();
  const st = MEAL.status[mon] || 'idle';
  const ready = days.every((d) => hasOwn(MEAL.days, d));
  const thisWeek = mon === weekStartOf(today);
  let body;
  if (ready && st !== 'loading') {
    body = days.map((d) => mealDayHtml(d, today)).join('');
  } else if (st === 'error') {
    body = '<p class="mealnote err">급식을 불러오지 못했어요.</p><button type="button" class="btn soft block" data-act="meal-retry">다시 불러오기</button>';
  } else {
    body = '<p class="mealnote">급식을 불러오는 중…</p>';
  }
  return `<div class="mwbar">
      <button type="button" class="mwnav" data-act="meal-week-prev" aria-label="이전 주">◀</button>
      <div class="mwrange"><b>${esc(fmtWeekRange(days[0], days[4]))}</b>${thisWeek ? '<span class="mwthis">이번 주</span>' : ''}</div>
      <button type="button" class="mwnav" data-act="meal-week-next" aria-label="다음 주">▶</button>
    </div>
    <div class="mwlist">${body}</div>
    <p class="mwsrc">교육부 나이스(NEIS) 급식식단정보 · ${esc(SCHOOL_INFO.name)} 중식</p>`;
}

/* ---- 학사일정 ---- */
const SCHED = {
  savedOn: '',
  rows: null,
  items: [],
  status: 'idle',   /* idle | loading | ok | error */
  busy: false
};

function schedSyncCache() {
  const t = todayYmd();
  if (SCHED.savedOn === t) return;
  SCHED.savedOn = t;
  SCHED.rows = null;
  SCHED.items = [];
  SCHED.status = 'idle';
  SCHED.busy = false;
  const c = readLocalJson(SCHED_KEY, null);
  if (c && c.savedOn === t && Array.isArray(c.rows)) {
    SCHED.rows = c.rows;
    SCHED.items = schedItemsFromRows(c.rows);
    SCHED.status = 'ok';
  }
}
/* 오늘부터 이번 달 + 두 달의 마지막 날까지 */
function schedHorizonYmd(fromYmd) {
  const d = parseYmd(fromYmd);
  return ymd(new Date(d.getFullYear(), d.getMonth() + 3, 0));
}
function midYmd(a, b) {
  const da = parseYmd(a), db = parseYmd(b);
  return ymd(new Date(da.getFullYear(), da.getMonth(), da.getDate() + Math.floor(diffDays(db, da) / 2)));
}
async function fetchSchedChunk(fromYmd, toYmd) {
  return neisGet('SchoolSchedule?' + NEIS_QC
    + '&AA_FROM_YMD=' + fromYmd.replace(/-/g, '') + '&AA_TO_YMD=' + toYmd.replace(/-/g, '') + '&Type=json', 'SchoolSchedule');
}
async function fetchSchedRange(fromYmd, toYmd) {
  const { total, rows } = await fetchSchedChunk(fromYmd, toYmd);
  if (total <= rows.length || fromYmd >= toYmd) return rows;
  /* 키 없는 호출은 5행까지만 돌려줍니다 → 받은 범위를 반으로 쪼개 다시 받습니다. */
  const mid = midYmd(fromYmd, toYmd);
  const both = await Promise.all([
    fetchSchedRange(fromYmd, mid),
    fetchSchedRange(addDaysYmd(mid, 1), toYmd)
  ]);
  return both[0].concat(both[1]);
}
async function fetchSchedAll(fromYmd) {
  const horizon = schedHorizonYmd(fromYmd);
  const chunks = [];
  let cur = fromYmd;
  while (cur <= horizon) {
    const d = parseYmd(cur);
    const monthEnd = ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    const to = monthEnd < horizon ? monthEnd : horizon;
    chunks.push([cur, to]);
    cur = addDaysYmd(to, 1);
  }
  const lists = await Promise.all(chunks.map(([a, b]) => fetchSchedRange(a, b)));
  const seen = {};
  const out = [];
  lists.forEach((rows) => rows.forEach((r) => {
    const k = [r.AA_YMD, r.EVENT_NM, r.EVENT_CNTNT].join('|');
    if (seen[k]) return;
    seen[k] = true;
    out.push(r);
  }));
  return out;
}
/* 예주는 초등 3학년 — NEIS 학년별 플래그 중 3학년(THREE_GRADE_EVENT_YN)을 봅니다.
   졸업식(6학년만 Y)처럼 예주 학년에 해당하지 않는 일정은 목록에서 뺍니다. */
const YEJU_GRADE_KEY = 'THREE_GRADE_EVENT_YN';
function schedGradeApplies(r) {
  const v = r[YEJU_GRADE_KEY];
  if (v === 'Y' || v === 'N') return v === 'Y';
  const flags = [r.ONE_GRADE_EVENT_YN, r.TW_GRADE_EVENT_YN, r.THREE_GRADE_EVENT_YN, r.FR_GRADE_EVENT_YN, r.FIV_GRADE_EVENT_YN, r.SIX_GRADE_EVENT_YN];
  return flags.indexOf('Y') >= 0 || flags.indexOf('N') < 0;
}
/* 학사일정 행 → 보여 줄 목록. 토요휴업일처럼 매주 반복되는 항목은 빼고,
   이어지는 날짜의 같은 일정(겨울방학·학년말방학 등)은 기간 하나로 묶습니다. */
function schedItemsFromRows(rows) {
  const today = todayYmd();
  const byDate = {};
  (rows || []).forEach((r) => {
    const y = String(r.AA_YMD || '');
    if (y.length !== 8) return;
    const d = y.slice(0, 4) + '-' + y.slice(4, 6) + '-' + y.slice(6, 8);
    const name = String(r.EVENT_NM || '').trim();
    if (!name) return;
    if (name === '토요휴업일') return;
    if (!schedGradeApplies(r)) return;
    if (!byDate[d]) byDate[d] = [];
    if (byDate[d].indexOf(name) < 0) byDate[d].push(name);
  });
  /* '설날연휴'처럼 '연휴'로 끝나는 포괄 이름은 그날 다른 이름이 있으면 뺍니다 */
  Object.keys(byDate).forEach((d) => {
    const names = byDate[d];
    if (names.length > 1) {
      const specific = names.filter((n) => !/연휴$/.test(n));
      if (specific.length) byDate[d] = specific;
    }
  });
  const byName = {};
  Object.keys(byDate).forEach((d) => byDate[d].forEach((n) => { (byName[n] = byName[n] || []).push(d); }));
  const items = [];
  Object.keys(byName).forEach((name) => {
    const dates = byName[name].slice().sort();
    let start = null, prev = null;
    const flush = () => { if (start) items.push({ name, start, end: prev }); };
    dates.forEach((d) => {
      if (prev && diffDays(parseYmd(d), parseYmd(prev)) === 1) { prev = d; return; }
      flush();
      start = d; prev = d;
    });
    flush();
  });
  const out = items.filter((it) => it.end >= today).map((it) => {
    const ongoing = it.start <= today && it.end >= today;
    const days = it.start > today ? diffDays(parseYmd(it.start), parseYmd(today)) : 0;
    return Object.assign({}, it, { ongoing, days });
  });
  out.sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name));
  return out;
}
async function loadSched(force) {
  schedSyncCache();
  if (SCHED.busy) return;
  if (!force && SCHED.status === 'ok') return;
  SCHED.busy = true;
  SCHED.status = 'loading';
  paintSched();
  try {
    const rows = await fetchSchedAll(todayYmd());
    SCHED.rows = rows;
    SCHED.items = schedItemsFromRows(rows);
    SCHED.status = 'ok';
    writeLocalJson(SCHED_KEY, { savedOn: todayYmd(), rows });
  } catch (err) {
    console.warn('[family] 학사일정을 불러오지 못했습니다.', err);
    SCHED.status = 'error';
  }
  SCHED.busy = false;
  paintSched();
}
function schedDateText(it) {
  const today = todayYmd();
  const s = parseYmd(it.start), e = parseYmd(it.end);
  /* 이미 진행 중인 기간 일정(방학 등)은 오늘부터만 받아 왔으므로 시작일 대신 '~까지'만 보여 줍니다 */
  if (it.ongoing && it.end > today) return fmtMonthDayWeek(e) + '까지';
  if (it.start === it.end) return fmtMonthDayWeek(s);
  if (s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth()) {
    return fmtMonthDay(s) + ' (' + WEEK[s.getDay()] + ') ~ ' + e.getDate() + '일 (' + WEEK[e.getDay()] + ')';
  }
  return fmtMonthDayWeek(s) + ' ~ ' + fmtMonthDayWeek(e);
}
function schedRowHtml(it) {
  /* 오늘을 끼고 이어지는 기간 일정(방학 등)은 '진행 중', 하루짜리 오늘 일정은 ddayText 가 '오늘' */
  const ongoingRange = it.ongoing && it.end > todayYmd();
  const cls = (ongoingRange || it.days === 0) ? ' today' : (it.days <= 7 ? ' soon' : '');
  const tag = ongoingRange ? '진행 중' : ddayText(it.days);
  return `<li class="schedrow">
      <span class="evtag${cls}">${esc(tag)}</span>
      <span class="schedmain"><b class="schedname">${esc(it.name)}</b><span class="scheddate">${esc(schedDateText(it))}</span></span>
    </li>`;
}
function schedListHtml(limit) {
  if (SCHED.status === 'error') {
    return '<p class="schednote err">학사일정을 불러오지 못했어요.</p><button type="button" class="mealretry" data-act="sched-retry">다시 불러오기</button>';
  }
  if (SCHED.status !== 'ok') return '<p class="schednote">학사일정을 불러오는 중…</p>';
  const items = SCHED.items || [];
  if (!items.length) return '<p class="schednote">다가오는 학사일정이 없어요.</p>';
  return `<ul class="schedlist">${items.slice(0, limit).map(schedRowHtml).join('')}</ul>`;
}
function schedCardInnerHtml() {
  return `<div class="dhead">
      <h2 class="dtitle">📅 다가오는 학사일정</h2>
      <button type="button" class="link" data-act="open-sched-all" aria-label="학사일정 전체 보기">전체 ›</button>
    </div>
    <div class="schedbody">${schedListHtml(4)}</div>`;
}
function schedAllBodyHtml() {
  if (SCHED.status === 'error') {
    return '<p class="schednote err">학사일정을 불러오지 못했어요.</p><button type="button" class="btn soft block" data-act="sched-retry">다시 불러오기</button>';
  }
  if (SCHED.status !== 'ok') return '<p class="schednote">학사일정을 불러오는 중…</p>';
  const items = SCHED.items || [];
  if (!items.length) return '<p class="schednote">다가오는 학사일정이 없어요.</p>';
  const byMonth = {};
  /* 달 묶음은 끝나는 달 기준 — 겨울방학(~1/24)처럼 지난달에 시작한 기간 일정은 이번 달 묶음에 들어갑니다 */
  items.forEach((it) => { const m = it.end.slice(0, 7); (byMonth[m] = byMonth[m] || []).push(it); });
  const html = Object.keys(byMonth).sort().map((m) => {
    const d = parseYmd(m + '-01');
    return `<div class="schedmonth"><h3 class="schedmonthttl">${d.getFullYear()}년 ${d.getMonth() + 1}월</h3>
      <ul class="schedlist">${byMonth[m].map(schedRowHtml).join('')}</ul></div>`;
  }).join('');
  return html + '<p class="schedhint">토요휴업일처럼 매주 반복되는 항목과 예주 학년(3학년)에 없는 일정(졸업식 등)은 뺐어요. 오늘부터 약 두 달간의 일정이에요.</p>';
}
function paintSched() {
  document.querySelectorAll('[data-schedcard]').forEach((el) => { el.innerHTML = schedCardInnerHtml(); });
  const all = document.querySelector('#modalBody [data-schedall]');
  if (all) all.innerHTML = schedAllBodyHtml();
}
function openSchedAll() {
  schedSyncCache();
  openModal('📅 학사일정', `<div data-schedall>${schedAllBodyHtml()}</div>`);
  if (SCHED.status !== 'ok') loadSched();
}
/* ↻ 새로고침 — 오늘 급식과 학사일정을 다시 받습니다 */
function reloadSchoolHome() {
  const mon = weekStartOf(todayYmd());
  mealWeekDays(mon).forEach((d) => { delete MEAL.days[d]; });
  delete MEAL.status[mon];
  loadMealWeek(mon, true);
  loadSched(true);
}

/* ---- 🏫 증산초 학교 정보 한 줄 (전화·홈페이지 링크, 주소는 작은 글씨) ---- */
function schoolInfoHtml() {
  const telDigits = SCHOOL_INFO.tel.replace(/[^0-9+]/g, '');
  return `<section class="card schoolstrip" aria-label="${esc(SCHOOL_INFO.name)} 학교 정보">
      <span class="sname">🏫 ${esc(SCHOOL_INFO.name)}</span>
      <span class="slinks">
        <a class="slink" href="tel:${esc(telDigits)}" aria-label="${esc(SCHOOL_INFO.name)}에 전화 걸기">☎ ${esc(SCHOOL_INFO.tel)}</a>
        <a class="slink" href="${esc(SCHOOL_INFO.home)}" target="_blank" rel="noopener">홈페이지 ↗</a>
      </span>
      <span class="saddr">${esc(SCHOOL_INFO.addr)}</span>
    </section>`;
}

/* ===================== 할 일 ===================== */

function renderTodos() {
  const t = todayYmd();
  const cards = MEMBER_KEYS.map((key) => {
    const m = MEMBERS[key];
    const list = ownerTodos(key);
    const left = list.filter((x) => !todoIsDone(x)).length;
    const rows = list.length
      ? list.map((x) => {
        const done = todoIsDone(x);
        return `
        <div class="checkrow${done ? ' done' : ''}">
          <button type="button" class="chk${done ? ' on' : ''}" data-act="toggle-todo" data-id="${esc(x.id)}" aria-pressed="${done ? 'true' : 'false'}" aria-label="완료 표시">✓</button>
          <span class="txt">${esc(x.text)}<span class="when">${esc(todoWhenText(x))}</span></span>
          <button type="button" class="xbtn" data-act="del-todo" data-id="${esc(x.id)}" aria-label="삭제">✕</button>
        </div>`;
      }).join('')
      : '<p class="emptytxt">아직 할 일이 없어요.</p>';
    return `<section class="card ownercard ${key}">
      <div class="dhead">
        <h2 class="dtitle">${m.emoji} ${esc(m.name)} <span class="rolebadge">${esc(m.role)}</span></h2>
        <span class="dcount">${left}건 남음</span>
      </div>
      ${rows}
      <button type="button" class="link" data-act="open-todo-add" data-owner="${key}">+ 할 일 추가</button>
    </section>`;
  }).join('');

  document.getElementById('viewTodos').innerHTML = `
    <div class="sectionhead">
      <h2>할 일</h2>
      <button type="button" class="btn primary sm" data-act="open-todo-add" data-owner="park">+ 할 일</button>
    </div>
    ${cards}
    <p class="footnote">할 일마다 담당자가 있습니다. 구성원 카드에서 바로 체크해도 여기에 함께 반영됩니다.</p>`;
}

/* ===================== 가족 채팅 ===================== */

/* 로그인한 구글 계정 → 가족 구성원 (MEMBERS 의 key) */
const CHAT_EMAILS = {
  'pbsjjj0318@gmail.com': 'park',
  'jungjinju0626@gmail.com': 'mom',
  'lily10186587@gmail.com': 'yeju'
};

let CHAT = [];            /* 받은 메시지 (오래된 것부터) */
let chatSeen = 0;         /* 지난번에 그린 메시지 수 — 새 메시지인지 가릴 때 */
let chatStarted = false;
let chatError = '';
let chatSending = false;
let chatBuilt = false;
let chatPaintKey = '';    /* 목록을 다시 그릴 필요가 있는지 가리는 표 */

/* ---- 새 채팅 알림 ----
   어느 탭을 보고 있든 새 메시지를 알아채기 위해, 받은 메시지 id 를 기억해 두고
   지난번에 없던 것 중 내가 보내지 않은 것만 '새 메시지'로 봅니다. */
const CHAT_READ_KEY = 'dj-family-chat-read';   /* 이 기기에서 마지막으로 본 메시지 (ms|id) */
let chatKnown = null;     /* 지난번 snapshot 까지 갖고 있던 메시지 id — 처음엔 null */
let chatUnread = 0;       /* 아직 안 읽은 새 메시지 수 — 탭 빨간 점 */
let chatToastTimer = null;

/* ---- 읽음/안읽음 표시 ----
   families/main 의 chatRead: { park: ms, mom: ms, yeju: ms } — 사람마다 마지막으로 읽은 메시지 시각.
   카톡처럼 보낸 사람을 뺀 나머지 두 사람 중 아직 안 읽은 사람 수(1~2)를 말풍선 옆에 보여 줍니다.
   이 기능을 넣기 전부터 있던 메시지에는 숫자를 붙이지 않습니다(밑줄 시각 이후 메시지만). */
const CHAT_READ_BASE_MS = Date.parse('2026-12-03T09:00:00+09:00');

function chatUnreadCount(m) {
  const ms = Number(m && m.ms) || 0;
  if (!ms || ms < CHAT_READ_BASE_MS) return 0;
  const by = String((m && m.by) || '');
  return MEMBER_KEYS.filter((k) => k !== by && (Number(CHAT_READ[k]) || 0) < ms).length;
}

function chatReadSig() {
  return MEMBER_KEYS.map((k) => Number(CHAT_READ[k]) || 0).join(',');
}

/* 내가 여기까지 읽었음을 남깁니다 — 이미 그 시각까지 읽었으면 쓰지 않습니다. */
function chatReadMarkMine(ms) {
  const me = chatMeKey();
  const t = Number(ms) || 0;
  if (!me || !t) return;
  if ((Number(CHAT_READ[me]) || 0) >= t) return;
  store.chatReadSet(me, t);
}

/* 이 기기에서 마지막으로 본 메시지 시각(ms). 아직 없으면 0. */
function chatReadMs() {
  try {
    const v = localStorage.getItem(CHAT_READ_KEY) || '';
    const ms = Number(v.split('|')[0]);
    return isFinite(ms) ? ms : 0;
  } catch (err) {
    return 0;
  }
}

function chatSetRead(m) {
  if (!m || !m.id) return;
  const v = (m.ms || 0) + '|' + m.id;
  try {
    if (localStorage.getItem(CHAT_READ_KEY) !== v) localStorage.setItem(CHAT_READ_KEY, v);
  } catch (err) { /* 이 기기에 저장하지 못해도 알림은 그대로 동작합니다. */ }
}

/* 채팅 탭 빨간 점 — 채팅 탭에 있으면 늘 꺼집니다. */
function updateChatBadge() {
  const on = chatUnread > 0 && ui.tab !== 'chat';
  document.querySelectorAll('[data-chatbadge]').forEach((el) => { el.hidden = !on; });
}

function hideChatToast() {
  const el = document.getElementById('chatToast');
  if (chatToastTimer) { clearTimeout(chatToastTimer); chatToastTimer = null; }
  if (el) el.hidden = true;
}

/* 화면 위쪽 알림 배너 — 약 6초 뒤에 저절로 사라집니다. */
function showChatToast(m) {
  const el = document.getElementById('chatToast');
  if (!el || !m) return;
  const who = MEMBERS[m.by] || null;
  el.className = 'chattoast' + (who ? ' ' + who.key : '');
  const ava = document.getElementById('chatToastAva');
  const name = document.getElementById('chatToastName');
  const time = document.getElementById('chatToastTime');
  const text = document.getElementById('chatToastText');
  if (ava) ava.textContent = who ? who.emoji : '💬';
  if (name) name.textContent = who ? who.role : '가족';
  if (time) time.textContent = chatClock(new Date(m.ms || Date.now()));
  if (text) text.textContent = String(m.text || '').replace(/\s+/g, ' ').trim();
  el.hidden = false;
  /* 같은 배너를 다시 띄울 때도 올라오는 움직임이 보이게 */
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  if (chatToastTimer) clearTimeout(chatToastTimer);
  chatToastTimer = setTimeout(hideChatToast, 6000);
}

/* 빨간 점을 끄고 마지막으로 본 메시지를 기억합니다. (사람별 읽음 시각도 함께 올립니다) */
function markChatRead() {
  chatUnread = 0;
  const last = CHAT.length ? CHAT[CHAT.length - 1] : null;
  chatSetRead(last);
  updateChatBadge();
  if (last) chatReadMarkMine(last.ms);
}

/* ---- 브라우저(폰) 알림 ---- */
function notifySupported() {
  return typeof Notification !== 'undefined' && !!Notification
    && typeof Notification.requestPermission === 'function';
}

function notifyGranted() {
  return notifySupported() && Notification.permission === 'granted';
}

/* 채팅 탭 머리말의 🔔 버튼 — 허용 상태에 맞춰 글자를 바꿉니다. */
function paintChatNotifyBtn() {
  const btn = document.getElementById('chatNotifyBtn');
  if (!btn) return;
  if (!notifySupported()) { btn.hidden = true; return; }
  btn.hidden = false;
  const p = Notification.permission;
  btn.classList.toggle('on', p === 'granted');
  btn.classList.toggle('off', p === 'denied');
  if (p === 'granted') {
    btn.textContent = '🔔 알림 켜짐';
    btn.title = '새 메시지가 오면 폰 알림으로 알려 줍니다.';
  } else if (p === 'denied') {
    btn.textContent = '🔕 알림 꺼짐';
    btn.title = '브라우저 설정에서 이 사이트의 알림을 허용해 주세요.';
  } else {
    btn.textContent = '🔔 알림 켜기';
    btn.title = '폰 알림으로 새 메시지를 알려 줍니다.';
  }
}

/* 서비스 워커가 준비될 때까지 잠깐만 기다립니다(없으면 기본 알림으로). */
function swReady(waitMs) {
  return new Promise((resolve) => {
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.ready) { resolve(null); return; }
    let done = false;
    const finish = (reg) => { if (!done) { done = true; clearTimeout(timer); resolve(reg || null); } };
    const timer = setTimeout(() => finish(null), waitMs || 1200);
    navigator.serviceWorker.ready.then(finish).catch(() => finish(null));
  });
}

/* 폰 알림 — 안드로이드 크롬(PWA)에서는 서비스 워커 알림을 우선 씁니다. */
async function showChatSystemNote(m, titleText) {
  if (!notifyGranted() || !m) return;
  const who = MEMBERS[m.by] || null;
  const title = titleText || ((who ? who.emoji + ' ' + who.role : '가족') + ' 새 메시지');
  const flat = String(m.text || '').replace(/\s+/g, ' ').trim();
  const opts = {
    body: flat.length > 120 ? flat.slice(0, 117) + '…' : flat,
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    tag: 'family-chat',
    data: { url: 'index.html#chat' }
  };
  try {
    const reg = await swReady(1200);
    if (reg && typeof reg.showNotification === 'function') {
      await reg.showNotification(title, opts);
      return;
    }
  } catch (err) { /* 서비스 워커 알림을 못 쓰면 아래 기본 알림으로 넘어갑니다. */ }
  try {
    new Notification(title, opts);   /* eslint-disable-line no-new */
  } catch (err) { /* 알림을 띄우지 못해도 앱 화면은 그대로입니다. */ }
}

/* 채팅 탭의 🔔 버튼 — 알림 권한을 묻습니다. */
async function askChatNotify() {
  if (!notifySupported()) {
    openModal('알림을 켤 수 없어요', `
      <p class="hint" style="margin:0 2px 12px">이 브라우저는 앱 알림을 지원하지 않습니다.<br>폰에서 이 앱을 홈 화면에 추가해 열면 알림을 쓸 수 있어요.</p>
      <div class="modalactions"><button type="button" class="btn ghost" data-act="modal-close">닫기</button></div>`);
    return;
  }
  if (Notification.permission === 'denied') {
    openModal('알림이 막혀 있어요', `
      <p class="hint" style="margin:0 2px 12px">브라우저가 이 사이트의 알림을 막아 두었습니다.<br>주소창 옆 자물쇠(또는 ⋮ 메뉴) → 사이트 설정 → 알림을 '허용'으로 바꾸면 켜집니다.<br>앱 안의 위쪽 배너와 채팅 탭 빨간 점은 그대로 동작해요.</p>
      <div class="modalactions"><button type="button" class="btn ghost" data-act="modal-close">닫기</button></div>`);
    return;
  }
  if (Notification.permission === 'granted') { paintChatNotifyBtn(); return; }
  try {
    await Notification.requestPermission();
  } catch (err) { /* 물어보지 못해도 화면 상태만 다시 맞춥니다. */ }
  paintChatNotifyBtn();
  if (Notification.permission === 'granted') {
    showChatSystemNote({ text: '이제 새 가족 메시지가 오면 여기로 알려 드립니다.' }, '🔔 예주 스케줄 알림');
  }
}

/* 새 snapshot 이 올 때마다 — 어느 탭을 보고 있든 새 메시지를 가려 알림을 냅니다. */
function noticeNewChat(failed) {
  const meKey = chatMeKey();
  const ids = new Set();
  CHAT.forEach((m) => { if (m && m.id) ids.add(m.id); });
  const prev = chatKnown;
  chatKnown = ids;
  paintChatNotifyBtn();
  if (failed) {
    /* 메시지를 못 불러온 순간에는 알림을 내지 않고, 다음에 불러올 때를 처음처럼 봅니다. */
    chatKnown = null;
    return;
  }

  const onChat = ui.tab === 'chat';

  /* 앱을 열면서 이미 갖고 있던 메시지 — 알림도 배너도 없이 지나갑니다.
     다만 이 기기에서 마지막으로 본 뒤에 온 메시지는 탭에 빨간 점으로 남겨 둡니다. */
  if (!prev) {
    const since = chatReadMs();
    const unseen = (meKey && since) ? CHAT.filter((m) => m.ms > since && m.by !== meKey) : [];
    chatUnread = onChat ? 0 : unseen.length;
    if (onChat || !unseen.length) {
      chatUnread = 0;
      const last = CHAT.length ? CHAT[CHAT.length - 1] : null;
      if (last) chatSetRead(last);
      if (last && onChat) chatReadMarkMine(last.ms);
    }
    updateChatBadge();
    return;
  }

  const fresh = meKey
    ? CHAT.filter((m) => m.id && !prev.has(m.id) && m.text && m.by !== meKey)
    : [];

  if (onChat) {
    /* 채팅 탭을 보고 있으면 읽은 것 — 빨간 점 없이 지나갑니다. */
    chatUnread = 0;
    if (!document.hidden) markChatRead(); else updateChatBadge();
    if (document.hidden && fresh.length) showChatSystemNote(fresh[fresh.length - 1]);
    return;
  }

  if (!fresh.length) { updateChatBadge(); return; }

  chatUnread += fresh.length;
  updateChatBadge();
  showChatToast(fresh[fresh.length - 1]);
  showChatSystemNote(fresh[fresh.length - 1]);
}

/* 내가 누구인지 — 로그인 계정으로 정합니다.
   미리보기 모드(로그인 없음)에서는 이 기기에서 마지막으로 고른 사람(없으면 아빠 park)입니다.
   예주 폰에 로그인하기 전에도 예주 화면(내 위치도 보내기 등)을 미리 볼 수 있게 합니다. */
function chatMeKey() {
  if (store.mode !== 'firebase') {
    let pick = '';
    try { pick = String(localStorage.getItem('dj-family-me') || ''); } catch (err) { pick = ''; }
    return MEMBER_KEYS.indexOf(pick) >= 0 ? pick : 'park';
  }
  const u = store.user;
  if (!u || !u.email) return '';
  return CHAT_EMAILS[String(u.email).trim().toLowerCase()] || '';
}

function chatSignedIn() {
  return store.mode !== 'firebase' || !!store.user;
}

function chatClock(d) {
  const ampm = d.getHours() < 12 ? '오전' : '오후';
  let h = d.getHours() % 12;
  if (h === 0) h = 12;
  return ampm + ' ' + h + ':' + String(d.getMinutes()).padStart(2, '0');
}

function chatDayLabel(d) {
  const today = startOfDay(new Date());
  const days = diffDays(startOfDay(d), today);
  if (days === 0) return '오늘';
  if (days === 1) return '어제';
  return fmtMonthDayWeek(d);
}

function chatSkeletonHtml() {
  return `
    <div class="sectionhead">
      <h2>가족 채팅</h2>
      <div class="chatheadright"><span class="count" id="chatCount"></span><button type="button" class="chatnotify" id="chatNotifyBtn" data-act="chat-notify" hidden>🔔 알림 켜기</button></div>
    </div>
    <div class="chatlock" id="chatLock" hidden>
      <div class="empty">로그인하면 가족 셋이 함께 쓰는 채팅을 할 수 있어요.<br>허용된 구글 계정으로 들어와 주세요.</div>
      <button type="button" class="btn primary block" data-act="chat-signin">구글 계정으로 들어가기</button>
    </div>
    <div id="chatBody">
      <p class="chatnote" id="chatNote" hidden></p>
      <div class="chatlist" id="chatList"></div>
    </div>
    <form class="chatbar" id="chatBar" data-form="chat-send" autocomplete="off">
      <textarea id="chatInput" name="text" rows="1" maxlength="1000" placeholder="메시지를 적어 주세요" enterkeyhint="send" aria-label="메시지"></textarea>
      <button type="submit" class="chatbtn">보내기</button>
    </form>`;
}

function chatMessageHtml(m, meKey) {
  const who = MEMBERS[m.by] || null;
  const time = chatClock(new Date(m.ms || Date.now()));
  const un = chatUnreadCount(m);
  const unread = un ? `<span class="munread" title="안 읽은 사람 ${un}명">${un}</span>` : '';
  if (m.by === meKey) {
    return `<div class="msg me" data-id="${esc(m.id)}">
      <div class="mstamp">${unread}<span class="mtime">${esc(time)}</span></div>
      <div class="bubble">${esc(m.text)}</div>
    </div>`;
  }
  return `<div class="msg them ${who ? who.key : ''}" data-id="${esc(m.id)}">
    <div class="mava" aria-hidden="true">${who ? who.emoji : '💬'}</div>
    <div class="mcol">
      <div class="mname">${esc(who ? who.role : '가족')}</div>
      <div class="mrow"><div class="bubble">${esc(m.text)}</div><div class="mstamp">${unread}<span class="mtime">${esc(time)}</span></div></div>
    </div>
  </div>`;
}

function chatListHtml() {
  if (!CHAT.length) {
    return '<p class="chatempty">아직 주고받은 이야기가 없어요.<br>첫 메시지를 남겨 보세요.</p>';
  }
  const meKey = chatMeKey();
  const out = [];
  let lastDay = '';
  CHAT.forEach((m) => {
    const day = ymd(new Date(m.ms || Date.now()));
    if (day !== lastDay) {
      out.push(`<div class="chatday">${esc(chatDayLabel(new Date(m.ms || Date.now())))}</div>`);
      lastDay = day;
    }
    out.push(chatMessageHtml(m, meKey));
  });
  return out.join('');
}

function chatAtBottom() {
  const doc = document.documentElement;
  return (doc.scrollHeight - (window.scrollY + window.innerHeight)) < 180;
}

function chatScrollToEnd() {
  window.requestAnimationFrame(() => {
    try { window.scrollTo(0, document.documentElement.scrollHeight); } catch (err) { /* 무시 */ }
  });
}

/* 보내기 칸 높이(한 줄~네 줄)와 하단 탭 높이에 맞춰 목록 아래 여백을 잡습니다. */
function fitChatLayout() {
  const bar = document.getElementById('chatBar');
  const tb = document.getElementById('tabbar');
  const root = document.documentElement;
  if (tb) {
    const th = Math.round(tb.getBoundingClientRect().height);
    if (th > 0) root.style.setProperty('--chath', th + 'px');
  }
  if (bar) {
    const bh = Math.round(bar.getBoundingClientRect().height);
    root.style.setProperty('--chatpad', (bh + 20) + 'px');
  }
}

function autoGrowChatInput() {
  const input = document.getElementById('chatInput');
  if (!input) return;
  input.style.height = 'auto';
  input.style.height = Math.min(input.scrollHeight, 118) + 'px';
  fitChatLayout();
}

function bindChatOnce() {
  const input = document.getElementById('chatInput');
  if (!input || input.dataset.bound) return;
  input.dataset.bound = '1';
  input.addEventListener('keydown', (e) => {
    /* 한글 조합 중(자모를 고르는 중)의 Enter 는 전송하지 않습니다. */
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const form = input.closest('form');
      if (form && typeof form.requestSubmit === 'function') form.requestSubmit();
    }
  });
  input.addEventListener('input', autoGrowChatInput);
  window.addEventListener('resize', fitChatLayout);
  window.addEventListener('orientationchange', () => setTimeout(fitChatLayout, 250));
}

function paintChat(scroll) {
  const list = document.getElementById('chatList');
  if (!list) return;
  const signedIn = chatSignedIn();
  const lock = document.getElementById('chatLock');
  const body = document.getElementById('chatBody');
  const bar = document.getElementById('chatBar');
  const note = document.getElementById('chatNote');
  const count = document.getElementById('chatCount');
  if (lock) lock.hidden = signedIn;
  if (body) body.hidden = !signedIn;
  if (bar) bar.hidden = !signedIn;
  if (count) count.textContent = signedIn && CHAT.length ? String(CHAT.length) : '';
  if (note) {
    if (chatError) {
      note.hidden = false;
      note.textContent = '채팅을 불러오지 못했어요. 잠시 뒤 다시 열어 보세요. (' + chatError + ')';
    } else {
      note.hidden = true;
      note.textContent = '';
    }
  }
  /* 목록은 바뀔 때만 다시 그립니다 — 다른 화면을 고치다가 채팅 화면이 흔들리지 않게. */
  const paintKey = [signedIn, chatError, CHAT.length, CHAT.length ? CHAT[CHAT.length - 1].id : '', chatMeKey(), chatReadSig()].join('|');
  if (paintKey !== chatPaintKey) {
    list.innerHTML = chatListHtml();
    chatPaintKey = paintKey;
  }
  fitChatLayout();
  if (scroll && signedIn) chatScrollToEnd();}

function renderChat() {
  const el = document.getElementById('viewChat');
  if (!el) return;
  if (!chatBuilt) {
    el.innerHTML = chatSkeletonHtml();
    bindChatOnce();
    chatBuilt = true;
  }
  paintChat(false);
  paintChatNotifyBtn();
}

/* 채팅 받기 시작 (로그인 뒤에 한 번) */
function startChat() {
  if (chatStarted) return;
  chatStarted = true;
  store.chatSubscribe((list, err) => {
    if (err) {
      chatError = (err && err.code) ? err.code : 'error';
      CHAT = [];
    } else {
      chatError = '';
      CHAT = Array.isArray(list) ? list : [];
    }
    const grew = CHAT.length > chatSeen;
    const last = CHAT.length ? CHAT[CHAT.length - 1] : null;
    const mine = !!(last && last.by === chatMeKey());
    chatSeen = CHAT.length;
    if (ui.tab === 'chat') paintChat(grew && (mine || chatAtBottom()));
    /* 어느 탭을 보고 있든 — 새 메시지면 위 배너·빨간 점·폰 알림 */
    noticeNewChat(!!err);
  });
}

/* 채팅 읽음 시각(chatRead)과 예주 폰 위치(yejuLoc)를 로그인 뒤에 한 번 받아 둡니다. */
function startFamilySync() {
  store.chatReadSubscribe((map) => {
    CHAT_READ = map || {};
    if (ui.tab === 'chat') paintChat(false);
  });
  store.yejuLocSubscribe((loc) => {
    YEJU_LOC = loc;
    refreshYejuTimelines();
  });
  maybeReportYejuLocation();
}

async function sendChatMessage(text) {
  const msg = String(text || '').trim();
  if (!msg) return;
  const me = chatMeKey();
  if (!me) {
    window.alert('로그인한 뒤에 메시지를 보낼 수 있어요.');
    throw new Error('not-signed-in');
  }
  await store.chatSend({ by: me, text: msg });
  chatScrollToEnd();
}

/* ===================== 가정통신문 ===================== */

function isLetterPhoto(p) {
  if (!p) return false;
  if (p.kind === 'letter') return true;
  return String(p.name || p.caption || '').indexOf('가정통신문_') === 0;
}

function letterPhotoIds(letter) {
  const ids = (Array.isArray(letter.photoIds) ? letter.photoIds.slice() : [])
    .map((x) => String(x || '')).filter(Boolean);
  if (letter.photoId && ids.indexOf(letter.photoId) < 0) ids.push(letter.photoId);
  return ids;
}

/* 가정통신문 사진 — 한 장이면 예전처럼 한 칸, 여러 장이면 2~3열 썸네일. */
function letterPhotoHtml(letter) {
  const ids = letterPhotoIds(letter);
  if (!ids.length) return '';
  const cols = ids.length === 1 ? 'n1' : (ids.length === 2 ? 'n2' : 'n3');
  const thumbs = ids.map((id, i) => {
    const p = PHOTOS.find((x) => x.id === id);
    const label = (letter.title || '가정통신문') + (ids.length > 1 ? ' ' + (i + 1) + '장' : '');
    const src = p ? thumbSrc(p) : '';
    const inner = src
      ? `<img src="${esc(src)}" alt="${esc(label)}">`
      : '<span class="phloading">사진 불러오는 중</span>';
    return `<button type="button" class="letterthumb" data-act="open-photo" data-id="${esc(id)}"${src ? '' : ` data-photo="${esc(id)}"`} aria-label="${esc(label)} 크게 보기">${inner}</button>`;
  }).join('');
  return `<div class="letterthumbs ${cols}">${thumbs}</div>`;
}

function letterCardHtml(l) {
  const items = l.items || [];
  const done = items.filter((x) => x.done).length;
  const rows = items.length
    ? items.map((it) => `<li class="litem${it.done ? ' done' : ''}">
        <button type="button" class="chk chk-sm${it.done ? ' on' : ''}" data-act="toggle-letter-item" data-id="${esc(l.id)}" data-item="${esc(it.id)}" aria-pressed="${it.done ? 'true' : 'false'}" aria-label="준비물 체크">✓</button>
        <span class="ltxt">${esc(it.text)}</span>
      </li>`).join('')
    : '';
  return `<article class="card lcard" data-letter="${esc(l.id)}">
    <div class="lhead">
      <span class="ldate">${l.date ? esc(fmtMonthDay(parseYmd(l.date))) : '날짜 없음'}</span>
      <h3 class="ltitle">${esc(l.title || '가정통신문')}</h3>
      <button type="button" class="xbtn" data-act="del-letter" data-id="${esc(l.id)}" aria-label="삭제">✕</button>
    </div>
    ${letterPhotoHtml(l)}
    ${items.length ? '<ul class="litems">' + rows + '</ul>' : '<p class="mempty">챙길 것을 적어 두지 않은 가정통신문이에요.</p>'}
    ${items.length ? `<span class="lstack">${items.length - done ? items.length + '개 중 ' + (items.length - done) + '개 남음' : '다 챙겼어요'}</span>` : ''}
    <div class="lfoot">
      <form class="linline" data-form="add-letter-item" data-id="${esc(l.id)}" autocomplete="off">
        <input type="text" name="text" placeholder="+ 챙길 것 추가" enterkeyhint="done">
        <button type="submit" class="btn sm ghost">추가</button>
      </form>
    </div>
  </article>`;
}

function renderLetters() {
  const list = (S.letters || []).slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  document.getElementById('viewLetters').innerHTML = `
    <div class="sectionhead">
      <h2>가정통신문<span class="count">${list.length}</span></h2>
      <button type="button" class="btn primary sm" data-act="open-letter-add">+ 가정통신문</button>
    </div>
    ${list.length ? list.map(letterCardHtml).join('')
      : '<div class="empty">아직 가정통신문이 없어요.<br>종이 가정통신문을 사진으로 찍어 올리거나 제목으로 남겨 보세요.</div>'}
    <p class="footnote">사진은 가정통신문에 함께 붙어 이 앱의 사진 저장소에 보관됩니다.</p>`;
}

/* ===================== 더보기 · 설정 ===================== */

function renderMore() {
  const items = [
    ['letters', '📄', '가정통신문', '예주 학교 가정통신문과 챙길 것'],
    ['weather', '☁️', '날씨', '양산 물금 날씨'],
    ['memo', '📝', '메모', '장보기 목록과 전달 사항'],
    ['settings', '⚙️', '설정', '앱 설정과 연결']
  ];
  document.getElementById('viewMore').innerHTML = `
    <div class="sectionhead"><h2>더보기</h2></div>
    <div class="moregrid">${items.map(([tab, icon, name, desc]) => `
      <button type="button" class="moreitem" data-act="go-tab" data-tab="${tab}">
        <span class="mi" aria-hidden="true">${icon}</span>
        <span class="mt"><b>${name}</b><span>${desc}</span></span>
        <span class="arr" aria-hidden="true">›</span>
      </button>`).join('')}</div>`;
}

function renderSettings() {
  const saveWhere = store.mode === 'preview' ? '미리보기 모드 · 이 기기에만 저장' : '파이어베이스 · 가족 셋이 함께 봄';
  const albumHtml = FEATURES.album
    ? `<section class="card">
      <div class="setrow"><span class="k">사진 저장</span><span class="v">${album.mode === 'script' ? '가족 앨범(앱스 스크립트)' : (album.mode === 'drive' ? '가족 드라이브' : '이 기기(IndexedDB)')}</span></div>
      <div class="setrow"><span class="k">가족 앨범</span><span class="v">앱스 스크립트 주소와 가족 암호를 넣으면 사진이 가족 드라이브에 모입니다.</span></div>
      <button type="button" class="btn soft block" data-act="album-setup">가족 앨범 연결 설정</button>
    </section>`
    : '';
  document.getElementById('viewSettings').innerHTML = `
    <div class="sectionhead"><h2>설정</h2></div>
    <section class="card">
      <div class="setrow"><span class="k">글 저장</span><span class="v">${saveWhere}</span></div>
      <div class="setrow"><span class="k">앱 버전</span><span class="v">app.js v44 · app.css v46 · store.js v5 · hanja.js v2 · words.js v1 · 캐시 dj-family-v99</span></div>
    </section>
    ${albumHtml}
    <section class="card">
      <div class="setrow"><span class="k">쓰는 법</span><span class="v">폰 아래 메뉴는 홈·시간표·공부방·근무표·할 일·채팅 여섯 칸이에요. 홈에서는 헤더의 날씨 칩(누르면 날씨 상세)·오늘의 급식(증산초 중식, 옆의 ‘이번 주 전체’로 주간 메뉴)·다가오는 학사일정(‘전체’로 모두 보기)·증산초 학교 정보·구성원 카드(할 일·전달사항)·예주 오늘을 한눈에 보고(‘예주 오늘’의 준비물·숙제 줄을 누르면 오늘 목록이 떠서 거기서 바로 체크할 수 있어요), 시간표에서는 예주 학교·학원 시간표와 숙제·준비물·할 일을 봐요(예주 할 일은 할 일 탭과 같은 목록이에요). 근무표에서는 날짜를 누르면 그 날 내 배차가 뜨고, 공부방에서는 위의 한자 | 영어 선택으로 매일 한 자·한 단어씩 봐요. 가정통신문·날씨·메모·설정은 넓은 화면의 왼쪽 메뉴에서 열어요. 구성원 카드의 💬 전달사항은 그 사람에게 남기는 말이고, 메모의 ‘전달 사항’에서 받는 사람을 골라 남기면 그 사람 카드에 그대로 똑같이 떠요. 할 일은 추가할 때 ‘언제’에서 한 번·매일·요일을 골라, 매일 하는 일과 요일마다 하는 일을 따로 둘 수 있어요. 요일은 여러 개를 한 번에 골라도 돼요(월·수·금 한 항목). ‘예주 오늘’의 📍 위치 확인에서 집·학교·학원 자리를 저장해 두면, 예주 폰에서 앱이 켜져 있는 동안 2분에 한 번씩 위치가 새로 올라가 그 위치로 진행바가 움직이고 지도에 예주 자리가 보여요(2시간이 지나면 다시 시간표 기준). 채팅은 가족 셋이 보는 글이고, 글 옆 숫자는 아직 안 읽은 사람 수예요.</span></div>
      <button type="button" class="btn soft block" data-act="refresh">화면 새로고침</button>
    </section>
    <p class="footnote">유료 구독·카드 등록 없이 무료로만 쓰는 앱입니다. 화면은 태블릿에서 왼쪽 메뉴, 폰에서는 아래 탭으로 나뉩니다.</p>`;
}


function yejuToday(t) {
  const d = parseYmd(t);
  const key = DAY_KEYS[d.getDay()];
  const base = S.yeju.supplyBase[key] || [];
  const extra = S.yeju.supplyExtra[t] || [];
  const doneMap = S.yeju.supplyDone[t] || {};
  const supplyLeft = base.filter((x) => !doneMap['b:' + x]).length + extra.filter((x) => !x.done).length;
  const supply = supplyLeft ? `<em>${supplyLeft}개</em> 아직 안 챙겼어요` : (base.length || extra.length ? '다 챙겼어요 👍' : '오늘은 따로 없어요');

  const dueToday = S.yeju.homework.filter((h) => !h.done && h.due && h.due <= t);
  const homework = dueToday.length ? `<em>${dueToday.length}개</em> 오늘까지예요` : '오늘까지 할 숙제 없어요';

  const aca = (S.yeju.academy || []).find((a) => a.day === key);
  const acaBits = [];
  if (aca && aca.vehicle) acaBits.push('차량 ' + esc(aca.vehicle));
  if (aca && aca.plan) acaBits.push(esc(aca.plan));
  const academy = acaBits.length
    ? acaBits.join(' · ')
    : (key === 'sun' ? '오늘은 일요일이라 학교·학원 없어요' : '학원 일정이 없어요');
  return { supply, homework, academy };
}

/* ===================== 예주 오늘 — 위치 연동 =====================
   예주 폰에서 앱이 켜져 있는 동안 2분에 한 번씩 그 폰의 위치가 families/main 의 yejuLoc 칸에 남습니다.
   '예주 오늘' 진행바는 그 위치가 등록한 장소(집·학교·학원…)의 반경 안이면 그 장소의 일정 자리에 🐥 를 맞추고,
   위치가 없거나 2시간 넘게 묵었거나 반경 밖이면 지금처럼 시간표 시간으로 움직입니다(2026-12-03 요청). */

const YEJU_PLACE_NAMES = ['집', '학교', '책나무채움', '리딩리더 영어', '바이올린', '플라톤 독서토론', '수학'];
const YEJU_PLACE_RADIUS = 150;               /* 장소 기본 반경(미터) */
const YEJU_LOC_FRESH_MS = 2 * 3600 * 1000;   /* 이만큼 지난 위치는 쓰지 않고 시간표로 돌아갑니다 */
const YEJU_LOC_AUTO_GAP_MS = 2 * 60 * 1000;  /* 자동 위치 확인은 2분에 한 번만 */

function yejuPlaces() {
  if (!S || !S.yeju || !Array.isArray(S.yeju.places)) return [];
  return S.yeju.places.filter((p) => p && p.name && isFinite(Number(p.lat)) && isFinite(Number(p.lng)));
}

/* 두 좌표 사이 거리(미터) — 하버사인 */
function haversineM(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const rad = (v) => (Number(v) * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
    + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/* 지금 위치(최근 2시간 이내)에서 반경 안에 들어온 가장 가까운 장소 */
function yejuLocPlace() {
  const loc = YEJU_LOC;
  if (!loc || !isFinite(Number(loc.lat)) || !isFinite(Number(loc.lng))) return null;
  const at = Number(loc.at) || 0;
  if (!at || Date.now() - at > YEJU_LOC_FRESH_MS) return null;
  let best = null;
  yejuPlaces().forEach((p) => {
    const d = haversineM(Number(loc.lat), Number(loc.lng), Number(p.lat), Number(p.lng));
    const r = Number(p.radius) > 0 ? Number(p.radius) : YEJU_PLACE_RADIUS;
    if (d <= r && (!best || d < best.dist)) best = { place: p, dist: d };
  });
  if (!best) return null;
  return { place: best.place, dist: best.dist, at, lat: Number(loc.lat), lng: Number(loc.lng) };
}

/* 장소 이름이 일정 이름에 들어 있으면 그 일정 — 예) '리딩리더 영어' → '리딩리더 영어', '책나무채움' → '책나무채움 2층' */
function ytlPlaceIndex(name, list) {
  const key = String(name || '').replace(/\s+/g, '').toLowerCase();
  if (!key) return -1;
  return list.findIndex((it) => String(it.label || '').replace(/\s+/g, '').toLowerCase().indexOf(key) >= 0);
}

/* 위치를 받아 옵니다. 권한이 없거나 지원하지 않으면 거절(reject)합니다. */
function geolocate() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation || typeof navigator.geolocation.getCurrentPosition !== 'function') {
      reject(new Error('unsupported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const c = (pos && pos.coords) || {};
        resolve({ lat: Number(c.latitude), lng: Number(c.longitude), accuracy: Number(c.accuracy) || 0 });
      },
      (err) => reject(err || new Error('unavailable')),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  });
}

let yejuLocBusy = false;
let yejuLocAutoAt = 0;

/* 지금 위치를 예주 위치로 남깁니다. quiet 면 실패해도 말하지 않습니다(자동 보고용). */
async function reportYejuLocation(quiet) {
  if (yejuLocBusy) return false;
  yejuLocBusy = true;
  try {
    const pos = await geolocate();
    await store.yejuLocSet({ lat: pos.lat, lng: pos.lng, accuracy: pos.accuracy, at: Date.now() });
    return true;
  } catch (err) {
    if (!quiet) window.alert('위치를 받지 못했어요. 폰의 위치 권한을 확인한 뒤 다시 눌러 주세요.');
    return false;
  } finally {
    yejuLocBusy = false;
  }
}

/* 예주 계정으로 앱을 열었을 때만 — 조용히 위치를 올립니다(권한이 없으면 아무 말 없이 넘어감). */
function maybeReportYejuLocation() {
  if (chatMeKey() !== 'yeju') return;
  if (Date.now() - yejuLocAutoAt < YEJU_LOC_AUTO_GAP_MS) return;
  yejuLocAutoAt = Date.now();
  reportYejuLocation(true);
}

/* 지금 위치를 지도에 찍을 좌표 — 있으면 2시간이 지났어도 '마지막 위치'로 보여 줍니다. */
function locPanelPoint() {
  const loc = YEJU_LOC;
  const at = Number(loc && loc.at) || 0;
  if (!loc || !at || !isFinite(Number(loc.lat)) || !isFinite(Number(loc.lng))) return null;
  return { lat: Number(loc.lat), lng: Number(loc.lng), at, accuracy: Number(loc.accuracy) || 0 };
}

/* 위치 확인 패널의 맨 위 한 줄 — 지금 어디인지 / 언제 받은 위치인지 */
function locPanelStatus() {
  const loc = locPanelPoint();
  const hit = yejuLocPlace();
  if (!loc) {
    return { tone: 'none', main: '아직 위치를 받지 못했어요', sub: '예주 폰에서 앱을 켜 두면 2분에 한 번씩 위치가 올라와요.' };
  }
  const when = chatClock(new Date(loc.at));
  if (Date.now() - loc.at > YEJU_LOC_FRESH_MS) {
    return { tone: 'stale', main: when + '에 확인된 위치', sub: '2시간이 지나 진행바는 시간표 기준으로 움직여요.' };
  }
  if (hit) {
    return { tone: 'ok', main: '지금 ' + hit.place.name + ' 근처', sub: when + ' 확인 · 약 ' + Math.round(hit.dist) + 'm' };
  }
  return { tone: 'far', main: '최근 위치 확인 안 됨', sub: when + '에 받은 위치가 등록한 장소 반경 밖이에요.' };
}

/* ---- 무료 OpenStreetMap 지도 (Leaflet, 키 없음) ----
   패널을 열 때만 불러오고, 못 불러오면 지도 자리에 안내만 남겨 패널이 깨지지 않습니다. */
const LEAFLET_JS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
const LEAFLET_CSS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
let leafletLoading = null;
let locMapObj = null;

function loadLeaflet() {
  if (window.L) return Promise.resolve(true);
  if (leafletLoading) return leafletLoading;
  leafletLoading = new Promise((resolve) => {
    let done = false;
    const finish = (ok) => { if (!done) { done = true; resolve(ok); } };
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = LEAFLET_CSS;
    document.head.appendChild(css);
    const s = document.createElement('script');
    s.src = LEAFLET_JS;
    s.async = true;
    s.onload = () => finish(!!window.L);
    s.onerror = () => finish(false);
    document.head.appendChild(s);
    setTimeout(() => finish(!!window.L), 7000);
  }).then((ok) => {
    if (!ok) leafletLoading = null;   /* 다음에 열 때 한 번 더 시도 */
    return ok;
  });
  return leafletLoading;
}

function destroyLocMap() {
  if (!locMapObj) return;
  try { locMapObj.remove(); } catch (err) { /* 무시 */ }
  locMapObj = null;
}

async function paintLocMap() {
  const box = document.getElementById('locMap');
  if (!box) return;
  const loc = locPanelPoint();
  if (!loc) return;                    /* 위치가 없으면 안내 문구 그대로 */
  const ok = await loadLeaflet();
  const el = document.getElementById('locMap');
  if (!el) return;                     /* 기다리는 사이 패널이 닫힘 */
  if (!ok) {
    el.innerHTML = '<span class="locmapfail">지도를 불러오지 못했어요. 아래 등록한 장소를 봐 주세요.</span>';
    return;
  }
  destroyLocMap();
  el.innerHTML = '';
  const L = window.L;
  const map = L.map(el, {
    zoomControl: true, attributionControl: true, scrollWheelZoom: false,
    dragging: true, doubleClickZoom: false, boxZoom: false, keyboard: false,
    zoomAnimation: false, fadeAnimation: false,
    minZoom: 15, maxZoom: 17
  }).setView([loc.lat, loc.lng], 15);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    minZoom: 15, maxZoom: 17, fadeAnimation: false,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>'
  }).addTo(map);
  yejuPlaces().forEach((p) => {
    L.circleMarker([Number(p.lat), Number(p.lng)], {
      radius: 5, color: '#ffffff', weight: 2, fillColor: '#9aa7bb', fillOpacity: 1
    }).addTo(map).bindTooltip(p.name, { direction: 'top' });
  });
  /* 예주 지금 — 진행바와 같은 🐥 로 표시(이미지 파일 없이 divIcon) */
  L.marker([loc.lat, loc.lng], {
    keyboard: false,
    icon: L.divIcon({
      className: 'locpinwrap',
      html: '<span class="locpin">🐥</span>',
      iconSize: [34, 34],
      iconAnchor: [17, 17]
    })
  }).addTo(map).bindTooltip('예주 지금', { direction: 'top' });
  locMapObj = map;
  setTimeout(() => { try { map.invalidateSize(); } catch (err) { /* 무시 */ } }, 80);
}

function fmtPlaceDay(iso) {
  const d = new Date(String(iso || ''));
  if (!iso || isNaN(d.getTime())) return '';
  return fmtMonthDay(d);
}

/* 📍 위치 확인 — 예주 오늘 카드에서 여는 패널 (하단 탭은 늘리지 않습니다) */
function locPanelHtml() {
  const st = locPanelStatus();
  const loc = locPanelPoint();
  const stale = st.tone === 'stale';
  const places = yejuPlaces();
  const rows = places.length ? places.map((p) => `
      <div class="plrow" data-place="${esc(p.id)}">
        <div class="plmain">
          <b>${esc(p.name)}</b>
          <span class="plmeta">반경 ${Math.round(p.radius)}m${p.addr ? ' · ' + esc(p.addr) : ''}</span>
          <span class="plmeta">${p.createdAt ? '등록 ' + fmtPlaceDay(p.createdAt) + ' · ' : ''}${Number(p.lat).toFixed(5)}, ${Number(p.lng).toFixed(5)}</span>
        </div>
        <button type="button" class="btn sm ghost" data-act="place-edit" data-id="${esc(p.id)}">수정</button>
        <button type="button" class="xbtn" data-act="place-del" data-id="${esc(p.id)}" aria-label="${esc(p.name)} 장소 삭제">✕</button>
      </div>`).join('')
    : '<p class="hint">아직 등록한 장소가 없어요. 예주가 자주 가는 곳을 한 번씩 저장해 두세요.</p>';
  const mapHtml = loc
    ? `<div class="locmapwrap${stale ? ' stale' : ''}"><div class="locmap" id="locMap" role="img" aria-label="예주 마지막 위치 지도"></div>${stale ? `<span class="locmapwhen">${chatClock(new Date(loc.at))} 기준</span>` : ''}</div>`
    : '<div class="locmap empty" id="locMap">아직 위치를 받지 못했어요</div>';
  return `
    <div class="locstat ${st.tone}">
      <b>${esc(st.main)}</b>
      <span>${esc(st.sub)}</span>
    </div>
    ${mapHtml}
    <div class="loclisthead"><span class="k">등록한 장소</span><span class="n">${places.length}곳</span></div>
    <div class="pllist">${rows}</div>
    <div class="locactions">
      <button type="button" class="btn primary sm" data-act="place-add">📍 현재 위치로 장소 추가</button>
      <button type="button" class="btn ghost sm" data-act="loc-reload">🔄 새로고침</button>
    </div>
    <p class="hint">예주 폰에서 앱이 켜져 있는 동안 2분에 한 번씩 그 폰의 위치가 새로 올라와요. 앱 화면이 꺼져 있으면 백그라운드 위치 추적은 되지 않아요.</p>
    <p class="hint">예주 폰 마지막 위치 보고: ${loc ? chatClock(new Date(loc.at)) + (loc.accuracy ? ' (오차 약 ' + Math.round(loc.accuracy) + 'm)' : '') : '아직 없음'}</p>
    ${chatMeKey() === 'yeju' ? '<button type="button" class="btn soft block" data-act="loc-send" style="margin-top:10px">📡 내 위치도 보내기</button>' : ''}`;
}

function openLocPanel() {
  openModal('📍 위치 확인', locPanelHtml());
  paintLocMap();
}

/* 📍 장소 추가 — 지금 서 있는 자리를 그대로 저장합니다. */
function openPlaceAddModal() {
  const chips = YEJU_PLACE_NAMES
    .map((n) => `<button type="button" class="plchip" data-act="place-name" data-name="${esc(n)}">${esc(n)}</button>`).join('');
  openModal('📍 장소 추가', `
    <p class="hint">지금 계신 곳의 위치를 그대로 저장해요. 예주가 자주 가는 곳(집·학교·학원)에서 눌러 주세요.</p>
    <form data-form="save-place" autocomplete="off">
      <div class="plchips">${chips}</div>
      <div class="field">
        <div class="label">장소 이름</div>
        <input type="text" id="placeName" name="name" placeholder="예: 리딩리더 영어" autocomplete="off" enterkeyhint="next">
      </div>
      <div class="field">
        <div class="label">주소 (선택)</div>
        <input type="text" name="addr" placeholder="예: 양산시 물금읍 …" autocomplete="off" enterkeyhint="next">
      </div>
      <div class="field">
        <div class="label">반경(미터)</div>
        <input type="text" name="radius" value="${YEJU_PLACE_RADIUS}" inputmode="numeric" enterkeyhint="done" aria-label="반경(미터)">
        <p class="hint">이 거리 안에 있으면 그 장소에 있는 것으로 봐요.</p>
      </div>
      <div class="modalactions"><button type="submit" class="btn primary">📍 현재 위치로 저장</button></div>
    </form>`);
}

/* 📍 장소 수정 — 이름·주소·반경을 고치고, 좌표는 '지금 위치로' 버튼으로 바꿉니다. */
function openPlaceEditModal(id) {
  const p = yejuPlaces().find((x) => x.id === id);
  if (!p) { openLocPanel(); return; }
  openModal('📍 장소 수정', `
    <form data-form="edit-place" data-id="${esc(p.id)}" autocomplete="off">
      <div class="field">
        <div class="label">장소 이름</div>
        <input type="text" name="name" value="${esc(p.name)}" autocomplete="off" enterkeyhint="next">
      </div>
      <div class="field">
        <div class="label">주소 (선택)</div>
        <input type="text" name="addr" value="${esc(p.addr || '')}" placeholder="예: 양산시 물금읍 …" autocomplete="off" enterkeyhint="next">
      </div>
      <div class="field">
        <div class="label">반경(미터)</div>
        <input type="text" name="radius" value="${Math.round(p.radius)}" inputmode="numeric" enterkeyhint="done" aria-label="반경(미터)">
      </div>
      <div class="modalactions"><button type="submit" class="btn primary">저장</button></div>
    </form>
    <button type="button" class="btn soft block" data-act="place-replace" data-id="${esc(p.id)}" style="margin-top:10px">📍 지금 위치로 좌표 바꾸기</button>`);
}

/* ===================== 예주 오늘 타임스케줄 ===================== */

const YTL_TIME = /(\d{1,2}):(\d{2})(?:\s*~\s*(\d{1,2}):(\d{2})|\s*~)?/g;

/* 학원 시간표는 '1:50'처럼 오후를 12시간제로 적어 두었다 → 24시간제 분으로 */
function ytlMin(h, m) {
  let H = Number(h);
  if (H < 7) H += 12;
  return H * 60 + Number(m);
}

function ytlClock(min) {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
}

function yejuNowMinutes() {
  const n = new Date();
  return n.getHours() * 60 + n.getMinutes();
}

/* 오늘 학원 계획 문자열을 [시간, 내용] 차례로 나눈다.
   예) '플라톤 독서토론 305동 3:00 → 리딩리더 영어 4:30~5:30 → 수학 5:40~' */
function yejuTimeline(t) {
  const d = parseYmd(t);
  const aca = (S.yeju.academy || []).find((a) => a.day === DAY_KEYS[d.getDay()]);
  if (!aca) return [];

  const items = [];
  const veh = String(aca.vehicle || '').match(/(\d{1,2}):(\d{2})/);
  if (veh) items.push({ start: ytlMin(veh[1], veh[2]), end: null, open: false, label: '차량' });

  String(aca.plan || '').split(/[→·/\n]/).forEach((raw) => {
    const part = raw.replace(/\s+/g, ' ').trim();
    if (!part) return;
    const times = [...part.matchAll(YTL_TIME)];
    if (!times.length) {
      /* 시간 없는 말(장소 등)은 바로 앞 항목에 붙인다 */
      if (items.length) items[items.length - 1].label += ' ' + part;
      return;
    }
    const label = part.replace(YTL_TIME, ' ').replace(/[\s,]+/g, ' ').trim();
    times.forEach((m) => {
      items.push({
        start: ytlMin(m[1], m[2]),
        end: m[3] ? ytlMin(m[3], m[4]) : null,
        open: !m[3] && /~/.test(m[0]),
        label: label
      });
    });
  });

  items.sort((a, b) => a.start - b.start || (a.end || 0) - (b.end || 0));
  const seen = {};
  return items.filter((it) => {
    const k = it.start + '|' + it.label;
    if (seen[k]) return false;
    seen[k] = 1;
    return true;
  });
}

/* 지금 시각으로 완료(지남)·진행 중·예정을 나눈다.
   끝 시각이 없는 항목은 시작 + 50분, 다음 항목이 더 이르면 그 시작 전까지로 본다. */
function yejuTimelineState(list, nowMin) {
  list.forEach((it, i) => {
    let end = it.end;
    if (end == null) {
      end = it.start + 50;
      const next = list[i + 1];
      if (next && next.start > it.start && next.start < end) end = next.start;
    }
    it.effEnd = end;
    it.state = nowMin >= end ? 'done' : (nowMin >= it.start ? 'now' : 'later');
  });
  const first = list.findIndex((it) => it.state === 'later');
  if (first >= 0) list[first].state = 'next';
  return list;
}

/* 남은 시간을 '1시간 20분'처럼 적는다 (60분이 안 되면 '15분', 딱 맞으면 '1시간'). */
function ytlDur(min) {
  const m = Math.max(0, Math.round(min));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h && r) return h + '시간 ' + r + '분';
  if (h) return h + '시간';
  return r + '분';
}

function yejuTimelineHtml(t, nowMin) {
  const list = yejuTimelineState(yejuTimeline(t), nowMin);
  if (!list.length) return '';
  const total = list.length;
  const done = list.filter((it) => it.state === 'done').length;
  const left = total - done;

  /* 진행률은 항목 개수가 아니라 시간으로 잰다 — 첫 일정 시작 ~ 마지막 일정 끝 사이에서 지금이 어디쯤인지.
     예주 폰 위치가 등록한 장소 반경 안이면 그 장소의 일정 자리로 🐥 를 맞춘다(위치 우선). */
  const winStart = list[0].start;
  const winEnd = list.reduce((mx, it) => Math.max(mx, it.effEnd), winStart + 30);
  const span = winEnd - winStart;
  const timePct = span > 0 ? Math.round(((nowMin - winStart) / span) * 100) : 100;
  const locHit = yejuLocPlace();
  let pct = timePct;
  let locRow = -1;
  if (locHit) {
    locRow = ytlPlaceIndex(locHit.place.name, list);
    if (locRow >= 0) {
      /* 그 일정의 한가운데 = ‘지금 이 일정에 있음’ */
      const it = list[locRow];
      pct = Math.round((((it.start + it.effEnd) / 2) - winStart) / span * 100);
    } else if (nowMin < winStart) {
      pct = 0;                  /* 집·학교 등 첫 일정 전 */
    } else if (nowMin >= winEnd) {
      pct = 100;                /* 모든 일정이 지난 뒤 */
    } else {
      pct = timePct;            /* 일정 사이 — 시간표 위치를 그대로 */
    }
  }
  pct = Math.max(0, Math.min(100, pct));
  const markLeft = Math.min(99.4, Math.max(0.6, pct));

  let stateText;
  if (locHit) stateText = '📍 위치 기준 · ' + done + '/' + total + ' 완료';
  else if (nowMin < winStart) stateText = '첫 일정까지 ' + ytlDur(winStart - nowMin);
  else if (nowMin >= winEnd) stateText = '오늘 일정 완료';
  else stateText = '진행률 ' + pct + '% · ' + done + '/' + total + ' 완료';

  const rows = list.map((it, i) => {
    const isLoc = i === locRow;
    const time = it.end != null ? ytlClock(it.start) + '~' + ytlClock(it.end)
      : (it.open ? ytlClock(it.start) + '~' : ytlClock(it.start));
    let badge = '';
    let mini = '';
    let meta = '';
    if (it.state === 'now') {
      badge = '<span class="ybadge">진행 중</span>';
      const dur = Math.max(1, it.effEnd - it.start);
      const inPct = Math.max(0, Math.min(100, Math.round(((nowMin - it.start) / dur) * 100)));
      mini = `<span class="ymini" aria-hidden="true"><span class="yminifill" style="width:${inPct}%"></span></span>`;
      meta = `<span class="ymeta">${Math.max(1, it.effEnd - nowMin)}분 남음</span>`;
    } else if (it.state === 'next') {
      badge = '<span class="ybadge next">다음</span>';
      meta = `<span class="ymeta next">${ytlDur(it.start - nowMin)} 뒤</span>`;
    }
    return `<li class="ytli ${it.state}${isLoc ? ' loc' : ''}">
      <span class="ydot" aria-hidden="true">${it.state === 'done' ? '✓' : ''}</span>
      <span class="ybody">
        <span class="yline">
          <span class="ytime">${time}</span>
          <span class="ymain">${esc(it.label)}${badge}${isLoc ? '<span class="ybadge loc">📍 지금 여기</span>' : ''}</span>
        </span>
        ${mini}${meta}
      </span>
    </li>`;
  }).join('');

  return `<div class="ytlwrap" data-ytl="1">
    <div class="ytltop"><span class="k">오늘 일정</span><span class="n">${done}개 지남 · ${left}개 남음</span></div>
    <div class="yprog">
      <div class="yphead">
        <span class="ypnow">지금 ${ytlClock(nowMin)}</span>
        <span class="ypstate">${stateText}</span>
      </div>
      ${locHit ? `<div class="yploc" data-yploc>📍 ${esc(locHit.place.name)} · ${chatClock(new Date(locHit.at))} 확인</div>` : ''}
      <div class="yptrack" role="progressbar" aria-label="예주 오늘 일정 진행률" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
        <span class="ypfill" style="width:${pct}%"></span>
        <span class="ypmark" style="left:${markLeft}%"><img class="ypface" src="icons/yeju-face.jpg?v=2" alt="" width="30" height="30"></span>
      </div>
      <div class="yptimes"><span>${ytlClock(winStart)}</span><span>${ytlClock(winEnd)}</span></div>
    </div>
    <ol class="ytl" aria-label="예주 오늘 일정 순서">${rows}</ol>
  </div>`;
}

/* 앱을 켜 둔 채 시간이 지나도 진행 막대·현재 시각이 따라 움직이도록 타임라인만 다시 그린다.
   모달(입력 중)이 열려 있거나 화면이 가려져 있으면 건드리지 않는다. */
function refreshYejuTimelines() {
  if (!S) return;
  const modal = document.getElementById('modal');
  if (modal && !modal.hidden) return;
  if (document.visibilityState === 'hidden') return;
  const html = yejuTimelineHtml(todayYmd(), yejuNowMinutes());
  if (!html) return;
  document.querySelectorAll('[data-ytl]').forEach((el) => { el.outerHTML = html; });
}

/* ===================== 한자 (매일 한 자) =====================
   · 하루에 한 자씩, 기준일로부터 지난 날 수로 오늘의 한자를 정합니다(무작위 아님).
   · 날짜가 바뀌면 다음 글자로 넘어갑니다 — boot() 의 30초 날짜 확인이 화면을 다시 그립니다.
   · '외웠어요' 표시는 S.hanjaDone 에 날짜별로 남고, store 가 이 기기(localStorage)에 저장합니다. */

const HANJA_BASE = new Date(2026, 11, 2);  /* 2026-12-02(오늘)가 목록 첫 글자(一)입니다. */

function hanjaIndexOf(date) {
  const n = HANJA.length;
  if (!n) return 0;
  const days = diffDays(date, HANJA_BASE);
  return ((days % n) + n) % n;
}

function hanjaFor(date) {
  return HANJA[hanjaIndexOf(date)] || HANJA[0] || { han: '', mean: '', eum: '', words: [] };
}

function hanjaDoneMap() {
  if (!S.hanjaDone || typeof S.hanjaDone !== 'object' || Array.isArray(S.hanjaDone)) S.hanjaDone = {};
  return S.hanjaDone;
}

function hanjaIsDone(day) {
  return !!hanjaDoneMap()[day];
}

/* 예시 단어에서 오늘 한자의 음(예: 一 → '일')에 해당하는 글자만 빨갛게 표시합니다. */
function hjWordHtml(word, eum) {
  const w = String(word == null ? '' : word);
  const e = String(eum == null ? '' : eum);
  const i = e ? w.indexOf(e) : -1;
  if (i < 0) return esc(w);
  return `${esc(w.slice(0, i))}<b class="hjred">${esc(e)}</b>${esc(w.slice(i + e.length))}`;
}

/* 공부방 — 2026-12-27: 한자·영어 탭을 하나로 합쳤습니다. 위의 [한자 | 영어] 선택으로 기존 화면을 그대로 오가요. */
function renderStudy() {
  const key = ui.studyTab === 'english' ? 'english' : 'hanja';
  ui.studyTab = key;
  document.querySelectorAll('#viewStudy .studytab').forEach((b) => {
    const on = b.dataset.key === key;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  const hv = document.getElementById('viewHanja');
  const ev = document.getElementById('viewEnglish');
  if (hv) hv.hidden = key !== 'hanja';
  if (ev) ev.hidden = key !== 'english';
  if (key === 'hanja') renderHanja(); else renderEnglish();
}

function renderHanja() {
  const today = startOfDay(new Date());
  const tKey = ymd(today);
  const item = hanjaFor(ui.hanjaPick ? parseYmd(ui.hanjaPick) : today);
  const picked = ui.hanjaPick && ui.hanjaPick !== tKey;
  const done = hanjaIsDone(ui.hanjaPick || tKey);
  const pickDate = ui.hanjaPick ? parseYmd(ui.hanjaPick) : today;

  /* 이번 주 월~일 — 오늘 것을 강조합니다. */
  const back = today.getDay() === 0 ? 6 : today.getDay() - 1;
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  const rows = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    const h = hanjaFor(d);
    const key = ymd(d);
    const isToday = key === tKey;
    const isDone = hanjaIsDone(key);
    rows.push(`<li class="hjrow${isToday ? ' today' : ''}${isDone ? ' done' : ''}">
      <button type="button" class="hjpickbtn" data-act="hanja-pick" data-date="${key}" aria-pressed="${ui.hanjaPick === key ? 'true' : 'false'}">
      <span class="hjday">${WEEK[d.getDay()]}</span>
      <span class="hjminichar" aria-hidden="true">${esc(h.han)}</span>
      <span class="hjminimean">${esc(h.mean)} <b class="hjred">${esc(h.eum)}</b></span>
      <span class="hjminicheck" aria-hidden="true">${isDone ? '✓' : ''}</span>
      </button>
    </li>`);
  }

  document.getElementById('viewHanja').innerHTML = `
    <div class="hjwrap">
      <div class="hjtoday">${fmtMonthDayWeek(today)}</div>
      <section class="card hjcard">
        <div class="hjlabel">${picked ? fmtMonthDayWeek(pickDate) + '의 한자' : '오늘의 한자'}</div>
        <div class="hjchar" role="img" aria-label="${esc(item.mean)} ${esc(item.eum)}">${esc(item.han)}</div>
        <div class="hjread">${item.mean === item.eum
          ? `<b class="hjred">${esc(item.mean)}</b><span class="hjsame">음과 뜻이 같아요</span>`
          : `<b>${esc(item.mean)}</b><span class="hjdot" aria-hidden="true">·</span><b class="hjred">${esc(item.eum)}</b>`}</div>
        <div class="hjwords">${item.words.map((w) => `<span class="hjword">${hjWordHtml(w, item.eum)}</span>`).join('')}</div>
        <button type="button" class="hjcheck${done ? ' on' : ''}" data-act="hanja-check" data-date="${ui.hanjaPick || tKey}" aria-pressed="${done ? 'true' : 'false'}">${done ? '✓ 외웠어요' : '외웠어요'}</button>${picked ? '\n        <button type="button" class="hjcheck hjback" data-act="hanja-pick" data-date="">오늘 한자로 돌아가기</button>' : ''}
      </section>
      <section class="card hjweekcard">
        <div class="dhead"><h2 class="dtitle">📖 이번 주 한자</h2><span class="dcount">${fmtMonthDay(monday)} ~ ${fmtMonthDay(sunday)}</span></div>
        <ul class="hjlist">${rows.join('')}</ul>
      </section>
      <p class="footnote">날짜가 바뀌면 다음 한자로 넘어가요. 지금 ${HANJA.length}자가 준비되어 있고, 끝까지 보면 다시 처음부터 복습합니다. 매일 한 자씩 익혀 보세요.</p>
    </div>`;
}

/* ===================== 영어 (매일 한 단어) =====================
   한자 탭과 같은 방식입니다.
   · 하루에 한 단어씩, 기준일로부터 지난 날 수로 오늘의 단어를 정합니다(무작위 아님).
   · 날짜가 바뀌면 다음 단어로 넘어갑니다 — boot() 의 30초 날짜 확인이 화면을 다시 그립니다.
   · '외웠어요' 표시는 S.engDone 에 날짜별로 남고, store 가 이 기기(localStorage)에 저장합니다. */

const ENG_BASE = new Date(2026, 11, 2);  /* 2026-12-02(오늘)가 목록 첫 단어(apple)입니다. */

function engIndexOf(date) {
  const n = WORDS.length;
  if (!n) return 0;
  const days = diffDays(date, ENG_BASE);
  return ((days % n) + n) % n;
}

function engFor(date) {
  return WORDS[engIndexOf(date)] || WORDS[0] || { en: '', say: '', ipa: '', ko: '', ex: '', exKo: '' };
}

function engDoneMap() {
  if (!S.engDone || typeof S.engDone !== 'object' || Array.isArray(S.engDone)) S.engDone = {};
  return S.engDone;
}

function engIsDone(day) {
  return !!engDoneMap()[day];
}

function engExHtml(item) {
  const ex = String(item.ex || '');
  const w = String(item.en || '').trim();
  if (!w) return esc(ex);
  const m = new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(e?s|es|ed|ing)?\\b', 'i').exec(ex);
  if (!m) return esc(ex);
  return esc(ex.slice(0, m.index)) + '<b class="hjred">' + esc(m[0]) + '</b>' + esc(ex.slice(m.index + m[0].length));
}

function renderEnglish() {
  const today = startOfDay(new Date());
  const tKey = ymd(today);
  const item = engFor(ui.engPick ? parseYmd(ui.engPick) : today);
  const picked = ui.engPick && ui.engPick !== tKey;
  const done = engIsDone(ui.engPick || tKey);
  const pickDate = ui.engPick ? parseYmd(ui.engPick) : today;

  /* 이번 주 월~일 — 오늘 것을 강조합니다. */
  const back = today.getDay() === 0 ? 6 : today.getDay() - 1;
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  const rows = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    const w = engFor(d);
    const key = ymd(d);
    const isToday = key === tKey;
    const isDone = engIsDone(key);
    rows.push(`<li class="engrow${isToday ? ' today' : ''}${isDone ? ' done' : ''}">
      <button type="button" class="engpickbtn" data-act="eng-pick" data-date="${key}" aria-pressed="${ui.engPick === key ? 'true' : 'false'}">
      <span class="engday">${WEEK[d.getDay()]}</span>
      <span class="engminiword">${esc(w.en)}</span>
      <span class="engminimean">${esc(w.ko)}</span>
      <span class="engminicheck" aria-hidden="true">${isDone ? '✓' : ''}</span>
      </button>
    </li>`);
  }

  document.getElementById('viewEnglish').innerHTML = `
    <div class="engwrap">
      <div class="engtoday">${fmtMonthDayWeek(today)}</div>
      <section class="card engcard">
        <div class="englabel">${picked ? fmtMonthDayWeek(pickDate) + '의 영어 단어' : '오늘의 영어 단어'}</div>
        <div class="engword" role="img" aria-label="${esc(item.en)}, ${esc(item.say)}, ${esc(item.ko)}">${esc(item.en)}</div>
        <div class="engread"><b>${esc(item.ko)}</b><span class="engdot" aria-hidden="true">·</span><span class="engsay">${esc(item.say)}</span></div>
        <div class="engipa">${esc(item.ipa)}</div>
        <div class="engexbox">
          <p class="engex">${engExHtml(item)} <button type="button" class="engspeak" data-act="eng-speak" data-text="${esc(item.ex)}" aria-label="영어 발음 듣기">🔊 듣기</button></p>
          <p class="engexko">${esc(item.exKo)}</p>
        </div>
        <button type="button" class="engcheck${done ? ' on' : ''}" data-act="eng-check" data-date="${ui.engPick || tKey}" aria-pressed="${done ? 'true' : 'false'}">${done ? '✓ 외웠어요' : '외웠어요'}</button>${picked ? '\n        <button type="button" class="engcheck engback" data-act="eng-pick" data-date="">오늘 단어로 돌아가기</button>' : ''}
      </section>
      <section class="card engweekcard">
        <div class="dhead"><h2 class="dtitle">🔤 이번 주 영어 단어</h2><span class="dcount">${fmtMonthDay(monday)} ~ ${fmtMonthDay(sunday)}</span></div>
        <ul class="englist">${rows.join('')}</ul>
      </section>
      <p class="footnote">날짜가 바뀌면 다음 단어로 넘어가요. 지금 ${WORDS.length}단어가 준비되어 있고, 끝까지 보면 다시 처음부터 복습합니다. 매일 한 단어씩 외워 보세요.</p>
    </div>`;
}

function renderEvents() {
  const rows = allEventRows();
  let html = `
    <div class="sectionhead"><h2>가족 일정</h2>
      <button type="button" class="btn primary sm" data-act="open-event-add">+ 일정 추가</button>
    </div>`;

  if (!rows.length) {
    html += '<div class="empty">아직 넣은 일정이 없어요.<br>생일, 결혼기념일, 가족 행사를 넣어 두세요.</div>';
  } else {
    // 달마다 카드 하나로 묶는다
    const groups = [];
    for (const r of rows) {
      const mk = r.date.getFullYear() + '-' + r.date.getMonth();
      let g = groups[groups.length - 1];
      if (!g || g.key !== mk) {
        g = { key: mk, date: r.date, rows: [] };
        groups.push(g);
      }
      g.rows.push(r);
    }
    for (const g of groups) {
      html += `<div class="monthhead">${g.date.getFullYear()}년 ${g.date.getMonth() + 1}월</div>`;
      html += '<div class="card pad0">';
      html += g.rows.map((r) => `
        <div class="evrow" data-act="open-event-edit" data-id="${esc(r.ev.id)}" role="button" tabindex="0">
          <div class="evwhen"><div class="d">${fmtMonthDay(r.date)}</div><div class="w">${WEEK[r.date.getDay()]}요일</div></div>
          <div class="evmiddle">
            <div class="evtitle">${esc(r.ev.title)}</div>
            <div class="evmeta">
              <span class="badge ${r.ev.type}">${TYPE_LABEL[r.ev.type] || '일정'}</span>
              ${ddayBadge(r.days)}
              ${r.ev.yearly ? '<span class="badge gray">매년</span>' : ''}
            </div>
            ${r.ev.memo ? '<p class="evmemo">' + esc(r.ev.memo) + '</p>' : ''}
          </div>
        </div>`).join('');
      html += '</div>';
    }
  }
  html += '<p class="footnote">카드를 누르면 고치거나 지울 수 있어요. 생일·기념일에 ‘매년 반복’을 켜 두면 해마다 자동으로 다시 계산됩니다.</p>';
  document.getElementById('viewEvents').innerHTML = html;
}

function renderYeju() {
  const tabs = [
    ['school', '시간표'],
    ['academy', '학원'],
    ['homework', '숙제'],
    ['todo', '할 일'],
    ['supply', '준비물']
  ];
  /* 옛 주소(#yeju 에서 ‘매일’ 탭을 보던 상태)는 ‘할 일’ 탭으로 보냅니다. */
  if (ui.yejuTab === 'daily') ui.yejuTab = 'todo';
  let html = `<section class="card yejucard ytodaycard">
      <div class="dhead"><h2 class="dtitle">🎒 예주 오늘</h2>
        <span class="yheadright"><span class="ytodaydate">${fmtMonthDay(new Date())}</span>
          <button type="button" class="link" data-act="open-loc-panel">📍 위치 확인</button></span>
      </div>
      ${yejuTodayBodyHtml()}
    </section>`;
  html += '<div class="subnav">' + tabs.map(([k, label]) =>
    `<button type="button" data-act="yeju-tab" data-key="${k}" class="${ui.yejuTab === k ? 'on' : ''}">${label}</button>`).join('') + '</div>';
  if (ui.yejuTab === 'school') html += yejuSchoolHtml();
  if (ui.yejuTab === 'academy') html += yejuAcademyHtml();
  if (ui.yejuTab === 'homework') html += yejuHomeworkHtml();
  if (ui.yejuTab === 'todo' || ui.yejuTab === 'daily') html += yejuTodoTabHtml();
  if (ui.yejuTab === 'supply') html += yejuSupplyHtml();
  document.getElementById('viewYeju').innerHTML = html;
}

function yejuSchoolHtml() {
  const todayKey = DAY_KEYS[new Date().getDay()];
  let html = '';
  for (const key of SCHOOL_DAYS) {
    const subs = S.yeju.school[key] || [];
    const isToday = key === todayKey;
    html += `
      <div class="card daycard${isToday ? ' today' : ''}">
        <div class="dayhead">
          <div class="dayname">${DAY_LABEL[key]}${isToday ? '<span class="todaytag">오늘</span>' : ''}</div>
          <div class="dayright">
            <span class="badge gray">${subs.length ? subs.length + '교시' : '수업 없음'}</span>
            <button type="button" class="btn sm ghost" data-act="edit-school" data-day="${key}">편집</button>
          </div>
        </div>
        <div class="subjects">${subs.length ? subs.map((s) => esc(s)).join('<span class="sep">·</span>') : '<span style="color:#8791a3">비어 있음</span>'}</div>
      </div>`;
  }
  html += `<div class="card periodcard">
    <div class="dayhead">
      <div class="label" style="font-size:15.5px;font-weight:800;color:var(--muted)">교시 시간</div>
      <button type="button" class="btn sm ghost" data-act="edit-periods">편집</button>
    </div>
    <p class="periods">${(S.yeju.periods || []).length
      ? (S.yeju.periods || []).map((p, i) => (i + 1) + '교시 ' + esc(p)).join('<br>')
      : '<span style="color:#8791a3">비어 있음</span>'}</p>
  </div>`;
  html += '<p class="footnote">편집을 누르면 그 요일 과목을 쉼표나 띄어쓰기로 나눠 고칠 수 있어요. 1교시부터 차례로 들어갑니다. 맨 아래 교시 시간의 편집은 1교시부터 시각을 고칩니다.</p>';
  return html;
}

function yejuAcademyHtml() {
  let html = '';
  const list = S.yeju.academy || [];
  for (const key of ['mon', 'tue', 'wed', 'thu', 'fri', 'sat']) {
    const a = list.find((x) => x.day === key);
    const veh = a && a.vehicle ? `<span class="veh">차량 ${esc(a.vehicle)}</span>` : '';
    html += `
      <div class="card academyday" data-day="${key}">
        <div class="ahead">
          <div class="dayname">${DAY_LABEL[key]}</div>
          <div class="dayright">
            ${veh}
            <button type="button" class="btn sm ghost" data-act="edit-academy" data-day="${key}">편집</button>
          </div>
        </div>
        ${a && a.plan ? `<p class="plan">${esc(a.plan)}</p>` : '<p class="plan" style="color:#8791a3">비어 있음</p>'}
      </div>`;
  }
  html += '<p class="footnote">편집을 누르면 그 요일의 차량 시간과 학원 일정을 고칠 수 있어요. 학원 일정은 ‘시간 내용 / 시간 내용’처럼 /로 나눠 적으면 홈의 예주 오늘 시간표에 차례로 뜹니다. 두 칸을 모두 비우고 저장하면 그 요일은 비어 있음이 됩니다.</p>';
  return html;
}

function yejuHomeworkHtml() {
  const t = todayYmd();
  const list = S.yeju.homework.slice().sort((a, b) => String(a.due || '9999').localeCompare(String(b.due || '9999')));
  const leftToday = list.filter((h) => !h.done && h.due && h.due <= t).length;
  const rows = list.length
    ? list.map((h) => {
      const days = h.due ? diffDays(parseYmd(h.due), new Date()) : null;
      const late = days != null && days < 0 && !h.done;
      return `
        <div class="checkrow${h.done ? ' done' : ''}">
          <button type="button" class="chk${h.done ? ' on' : ''}" data-act="toggle-hw" data-id="${esc(h.id)}" aria-pressed="${h.done ? 'true' : 'false'}" aria-label="완료 표시">✓</button>
          <span class="txt">
            ${h.subject ? '<span class="badge family">' + esc(h.subject) + '</span> ' : ''}${esc(h.text)}
            <span class="when" style="display:block;margin-top:4px">${h.due ? '마감 ' + fmtMonthDayWeek(parseYmd(h.due)) + (days != null ? ' · ' + (late ? '지남' : ddayText(days)) : '') : '마감일 없음'}</span>
          </span>
          <button type="button" class="xbtn" data-act="del-hw" data-id="${esc(h.id)}" aria-label="삭제">✕</button>
        </div>`;
    }).join('')
    : '<div class="empty">숙제를 넣어 두면 마감일 순서로 보여요.</div>';

  return `
    <div class="card" style="background:#fbfdff;border-color:var(--blue-line)">
      <div style="font-size:18px;font-weight:800">오늘까지 할 숙제 <span style="color:var(--blue)">${leftToday}개</span></div>
      <p class="footnote" style="margin-top:6px">${leftToday ? '체크하면 목록에서 완료로 바뀝니다.' : '오늘 마감인 숙제가 없어요.'}</p>
    </div>
    <div class="card pad0">${rows}</div>
    <form data-form="add-hw" class="card" autocomplete="off">
      <div class="formrow" style="margin-bottom:8px">
        <input type="text" class="narrow" name="subject" placeholder="과목 (예: 수학)">
        <input type="date" name="due" value="${t}">
      </div>
      <div class="addrow" style="margin-top:0">
        <input type="text" name="text" placeholder="숙제 내용" enterkeyhint="done">
        <button type="submit" class="btn primary">추가</button>
      </div>
    </form>`;
}

function dateStepperHtml(dateStr, actPrev, actNext, actToday) {
  const d = parseYmd(dateStr);
  const isToday = dateStr === todayYmd();
  return `
    <div class="datestepper">
      <button type="button" class="stepbtn" data-act="${actPrev}" aria-label="이전 날">◀</button>
      <div class="dsteplabel">${fmtMonthDayWeek(d)}${isToday ? ' · 오늘' : ''}</div>
      <button type="button" class="stepbtn" data-act="${actNext}" aria-label="다음 날">▶</button>
      ${isToday ? '' : `<button type="button" class="todaybtn" data-act="${actToday}">오늘</button>`}
    </div>`;
}

/* 시간표 탭 ‘할 일’ — 할 일 탭·구성원 카드(예주)와 같은 목록(ownerTodos('yeju'))·같은 체크(toggle-todo).
   옛 ‘매일’ 목록(S.yeju.daily)은 이 저장소로 합쳐져 없앴습니다(2026-12-02). */
function yejuTodoTabHtml() {
  const list = ownerTodos('yeju');
  const rows = list.length
    ? list.map((x) => {
      const done = todoIsDone(x);
      return `
      <div class="checkrow${done ? ' done' : ''}">
        <button type="button" class="chk${done ? ' on' : ''}" data-act="toggle-todo" data-id="${esc(x.id)}" aria-pressed="${done ? 'true' : 'false'}" aria-label="완료 표시">✓</button>
        <span class="txt">${esc(x.text)}<span class="when">${esc(todoWhenText(x))}</span></span>
        <button type="button" class="xbtn" data-act="del-todo" data-id="${esc(x.id)}" aria-label="삭제">✕</button>
      </div>`;
    }).join('')
    : '<div class="empty">할 일이 없어요.<br>아래 ‘+ 할 일 추가’로 넣어 두세요.</div>';

  return `
    <div class="card pad0 todolistcard">${rows}</div>
    <button type="button" class="btn primary block" data-act="open-todo-add" data-owner="yeju" style="margin-top:10px">+ 할 일 추가</button>
    <p class="footnote">할 일 탭·홈 구성원 카드(예주)와 같은 목록입니다. 어디서 체크해도 함께 바뀝니다. ‘매일’은 어느 요일이든 늘 보이고, 날짜가 바뀌면 체크가 새로 시작됩니다.</p>`;
}

/* '예주 오늘'의 준비물 줄을 누르면 여는 오늘 준비물 목록.
   줄 모양(.checkrow·.chk)·체크 동작(toggle-base·toggle-extra)은 시간표 탭 준비물과 똑같아서,
   어디서 체크해도 같은 곳에 저장되고 함께 바뀝니다. */
function openSupplyModal() {
  const t = todayYmd();
  /* 모달의 체크(toggle-base·toggle-extra)가 오늘 날짜에 남도록 맞춰 둡니다 */
  ui.supplyDate = t;
  openModal('오늘 준비물', supplyModalHtml(t));
}

function supplyModalHtml(t) {
  const d = parseYmd(t);
  const key = DAY_KEYS[d.getDay()];
  const base = S.yeju.supplyBase[key] || [];
  const extra = S.yeju.supplyExtra[t] || [];
  const doneMap = S.yeju.supplyDone[t] || {};
  const left = base.filter((x) => !doneMap['b:' + x]).length + extra.filter((x) => !x.done).length;
  const total = base.length + extra.length;

  const baseRows = base.map((name) => {
    const on = !!doneMap['b:' + name];
    return `
        <div class="checkrow${on ? ' done' : ''}">
          <button type="button" class="chk${on ? ' on' : ''}" data-act="toggle-base" data-name="${esc(name)}" aria-pressed="${on ? 'true' : 'false'}" aria-label="완료 표시">✓</button>
          <span class="txt">${esc(name)}</span>
          <span class="badge gray">기본</span>
        </div>`;
  }).join('');
  const extraRows = extra.map((it) => `
        <div class="checkrow${it.done ? ' done' : ''}">
          <button type="button" class="chk${it.done ? ' on' : ''}" data-act="toggle-extra" data-id="${esc(it.id)}" aria-pressed="${it.done ? 'true' : 'false'}" aria-label="완료 표시">✓</button>
          <span class="txt">${esc(it.text)}</span>
        </div>`).join('');

  const state = !total ? '오늘은 따로 없어요'
    : (left ? `<em>${left}개</em> 아직 안 챙겼어요` : '다 챙겼어요 👍');

  return `<div data-supply-modal="1" data-date="${esc(t)}">
    <p class="smhead">${fmtMonthDayWeek(d)}<span class="smstate">${state}</span></p>
    ${total
    ? `<div class="card pad0 smlist">${baseRows}${extraRows}</div>`
    : '<div class="empty">오늘은 따로 챙길 준비물이 없어요.</div>'}
    <div class="modalactions"><button type="button" class="btn ghost block" data-act="go-yeju-supply">시간표 탭에서 편집</button></div>
    <p class="footnote">체크는 시간표 탭 준비물과 같은 곳에 저장돼요. 어디서 눌러도 함께 바뀝니다.</p>
  </div>`;
}

/* 모달 안에서 체크했을 때 목록을 다시 그립니다(모달은 그대로 열어 둡니다). */
function refreshSupplyModal() {
  const wrap = document.querySelector('#modalBody [data-supply-modal]');
  if (!wrap) return;
  document.getElementById('modalBody').innerHTML = supplyModalHtml(wrap.dataset.date);
}

/* '예주 오늘'의 숙제 줄을 누르면 여는 오늘 숙제 목록.
   카드의 개수와 같은 기준(!done && due <= 오늘)으로 오늘·지난 숙제를 먼저 보여 주고,
   그 아래에 다가오는 숙제를 마감일 순서로 보여 줍니다. 체크는 숙제 탭과 같은 toggle-hw 입니다. */
function openHomeworkModal() {
  ui.hwModalKeep = [];
  openModal('오늘 숙제', homeworkModalHtml());
}

function homeworkRowHtml(h) {
  const t = todayYmd();
  const days = h.due ? diffDays(parseYmd(h.due), new Date()) : null;
  const late = days != null && days < 0 && !h.done;
  return `
        <div class="checkrow${h.done ? ' done' : ''}">
          <button type="button" class="chk${h.done ? ' on' : ''}" data-act="toggle-hw" data-id="${esc(h.id)}" aria-pressed="${h.done ? 'true' : 'false'}" aria-label="완료 표시">✓</button>
          <span class="txt">
            ${h.subject ? '<span class="badge family">' + esc(h.subject) + '</span> ' : ''}${esc(h.text)}
            <span class="when" style="display:block;margin-top:4px">${h.due ? '마감 ' + fmtMonthDayWeek(parseYmd(h.due)) + (days != null ? ' · ' + (late ? '지남' : ddayText(days)) : '') : '마감일 없음'}</span>
          </span>
        </div>`;
}

function homeworkModalHtml() {
  const t = todayYmd();
  const byDue = (a, b) => String(a.due || '9999').localeCompare(String(b.due || '9999'));
  const keep = ui.hwModalKeep || [];
  /* 오늘·지난 숙제: 마감이 오늘까지인 것. 끝낸 것도 오늘 마감이거나 이 창에서 방금 체크한 것은 그대로 둡니다. */
  const dueNow = S.yeju.homework.filter((h) => h.due && h.due <= t
    && (!h.done || h.due === t || keep.indexOf(h.id) >= 0)).slice().sort(byDue);
  const later = S.yeju.homework.filter((h) => (!h.done || keep.indexOf(h.id) >= 0) && (!h.due || h.due > t)).slice().sort(byDue);
  const leftNow = S.yeju.homework.filter((h) => !h.done && h.due && h.due <= t).length;
  const state = !dueNow.length ? '오늘은 따로 없어요'
    : (leftNow ? `<em>${leftNow}개</em> 오늘까지예요` : '오늘까지는 다 했어요 👍');

  const dueRows = dueNow.length
    ? `<div class="card pad0 smlist">${dueNow.map(homeworkRowHtml).join('')}</div>`
    : '<div class="empty">오늘까지 할 숙제 없어요.</div>';
  const laterRows = later.length
    ? `<div class="smgroup">다가오는 숙제</div><div class="card pad0 smlist">${later.map(homeworkRowHtml).join('')}</div>`
    : '';

  return `<div data-hw-modal="1">
    <p class="smhead">${fmtMonthDayWeek(parseYmd(t))}<span class="smstate">${state}</span></p>
    ${dueRows}${laterRows}
    <div class="modalactions"><button type="button" class="btn ghost block" data-act="go-yeju-hw">숙제 탭에서 편집</button></div>
    <p class="footnote">체크는 시간표 탭 숙제와 같은 곳에 저장돼요. 어디서 눌러도 함께 바뀝니다.</p>
  </div>`;
}

function refreshHomeworkModal() {
  if (!document.querySelector('#modalBody [data-hw-modal]')) return;
  document.getElementById('modalBody').innerHTML = homeworkModalHtml();
}

function yejuSupplyHtml() {
  const t = ui.supplyDate || todayYmd();
  const d = parseYmd(t);
  const key = DAY_KEYS[d.getDay()];
  const base = S.yeju.supplyBase[key] || [];
  const doneMap = S.yeju.supplyDone[t] || {};
  const extra = S.yeju.supplyExtra[t] || [];

  const baseRows = base.length
    ? base.map((name) => {
      const on = !!doneMap['b:' + name];
      return `
        <div class="checkrow${on ? ' done' : ''}">
          <button type="button" class="chk${on ? ' on' : ''}" data-act="toggle-base" data-name="${esc(name)}" aria-pressed="${on ? 'true' : 'false'}" aria-label="완료 표시">✓</button>
          <span class="txt">${esc(name)}</span>
          <span class="badge gray">기본</span>
        </div>`;
    }).join('')
    : '<div class="empty">이 요일은 기본 준비물이 없어요.<br>아래에서 추가하거나 ‘기본 준비물 편집’으로 정해 두세요.</div>';

  const extraRows = extra.length
    ? extra.map((it) => `
      <div class="checkrow${it.done ? ' done' : ''}">
        <button type="button" class="chk${it.done ? ' on' : ''}" data-act="toggle-extra" data-id="${esc(it.id)}" aria-pressed="${it.done ? 'true' : 'false'}" aria-label="완료 표시">✓</button>
        <span class="txt">${esc(it.text)}</span>
        <button type="button" class="xbtn" data-act="del-extra" data-id="${esc(it.id)}" aria-label="삭제">✕</button>
      </div>`).join('')
    : '';

  return `
    ${dateStepperHtml(t, 'supply-prev', 'supply-next', 'supply-today')}
    <div class="sectionhead" style="margin-top:2px">
      <h2 style="font-size:20px">${DAY_LABEL[key]} 기본 준비물</h2>
      <button type="button" class="btn sm ghost" data-act="edit-base-supply" data-day="${key}">기본 준비물 편집</button>
    </div>
    <div class="card pad0">${baseRows}</div>
    <div class="sectionhead"><h2 style="font-size:20px">이날 추가로 챙길 것</h2></div>
    <div class="card pad0">${extraRows || '<div class="empty">추가한 것이 없어요.</div>'}</div>
    <form data-form="add-extra" class="addrow" autocomplete="off">
      <input type="text" name="text" placeholder="예: 도서관 책, 우산" enterkeyhint="done">
      <button type="submit" class="btn primary">추가</button>
    </form>
    <p class="footnote">기본 준비물은 요일마다 정해 두고, 그날만 필요한 것은 ‘추가’로 넣습니다. 체크는 날짜별로 따로 남습니다.</p>`;
}

function memoNoticeRowHtml(n) {
  const owner = MEMBERS[n.owner] ? n.owner : 'park';
  const m = MEMBERS[owner];
  return `<div class="note${n.done ? ' done' : ''}">
    <div class="notehead">
      <span class="who ${esc(owner)}">${esc(WHO[owner] || m.name)}</span>
      <span class="when">${esc(fmtTime(n.createdAt))}</span>
      <span style="flex:1"></span>
      <button type="button" class="xbtn" data-act="del-notice" data-id="${esc(n.id)}" aria-label="전달사항 삭제">✕</button>
    </div>
    <div class="mrow notice">
      <button type="button" class="chk chk-sm ${esc(owner)}${n.done ? ' on' : ''}" data-act="toggle-notice" data-id="${esc(n.id)}" aria-pressed="${n.done ? 'true' : 'false'}" aria-label="확인 표시">✓</button>
      ${noticeTextBtnHtml(n)}
    </div>
  </div>`;
}

function renderMemo() {
  const shop = S.memos.shopping;
  const doneCount = shop.filter((x) => x.done).length;
  const shopRows = shop.length
    ? shop.map((x) => `
      <div class="checkrow${x.done ? ' done' : ''}">
        <button type="button" class="chk${x.done ? ' on' : ''}" data-act="toggle-shop" data-id="${esc(x.id)}" aria-pressed="${x.done ? 'true' : 'false'}" aria-label="완료 표시">✓</button>
        <span class="txt">${esc(x.text)}</span>
        <button type="button" class="xbtn" data-act="del-shop" data-id="${esc(x.id)}" aria-label="삭제">✕</button>
      </div>`).join('')
    : '<div class="empty">장볼 것이 없어요.<br>필요한 것을 적어 두세요.</div>';

  /* 전달 사항 — 홈 구성원 카드와 같은 데이터(S.notices)입니다. */
  const notices = (S.notices || []).slice().sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0)
    || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const noticeRows = notices.length
    ? notices.map(memoNoticeRowHtml).join('')
    : '<div class="empty">아직 남긴 말이 없어요.<br>“우유 사 와” 같은 짧은 전달사항을 남겨 보세요.</div>';

  const pickOwner = MEMBERS[ui.memoOwner] ? ui.memoOwner : 'park';
  const ownerBar = MEMBER_KEYS.map((k) =>
    `<button type="button" class="${pickOwner === k ? 'on' : ''}" data-act="pick-owner" data-owner="${k}">${MEMBERS[k].emoji} ${esc(MEMBERS[k].role)}</button>`).join('');

  document.getElementById('viewMemo').innerHTML = `
    <div class="sectionhead"><h2>장보기 목록</h2>
      ${doneCount ? `<button type="button" class="more" data-act="clear-shop">완료 ${doneCount}개 지우기</button>` : ''}
    </div>
    <div class="card pad0">${shopRows}</div>
    <form data-form="add-shop" class="addrow" autocomplete="off">
      <input type="text" name="text" placeholder="살 것 적기 (예: 우유, 계란)" enterkeyhint="done">
      <button type="submit" class="btn primary">추가</button>
    </form>

    <div class="sectionhead" style="margin-top:26px"><h2>전달 사항</h2></div>
    <form data-form="add-notice" class="card" autocomplete="off">
      <div class="label noticepick">누구에게</div>
      <div class="typerow ownertype noticetype">${ownerBar}<input type="hidden" name="owner" value="${pickOwner}"></div>
      <textarea name="text" placeholder="가족에게 남길 말 (예: 오늘 저녁 7시에 도착해요)"></textarea>
      <div class="addrow">
        <button type="submit" class="btn primary block">남기기</button>
      </div>
    </form>
    <div class="card pad0">${noticeRows}</div>
    <p class="footnote">받는 사람을 골라 남기면 그 사람 홈 카드의 💬 전달사항에 그대로 뜹니다. 체크·삭제는 어느 화면에서 해도 함께 바뀌어요.</p>`;
}

/* ===================== 앨범 ===================== */

function revokePhotoUrls() {
  while (photoUrls.length) {
    try { URL.revokeObjectURL(photoUrls.pop()); } catch (err) { /* 무시 */ }
  }
}

function thumbSrc(p) {
  if (p.thumbUrl) return p.thumbUrl;
  if (p.blob) {
    const u = URL.createObjectURL(p.blob);
    photoUrls.push(u);
    return u;
  }
  return '';
}

async function loadBlob(p) {
  if (p.blob) return p.blob;
  const full = await album.get(p.id);
  return full && full.blob ? full.blob : null;
}

function photoTileHtml(p) {
  const alt = esc(p.caption || '가족 사진');
  const cap = p.caption ? `<span class="thumbcap">${esc(p.caption)}</span>` : '';
  const kind = (typeof isLetterPhoto === 'function' && isLetterPhoto(p)) ? '<span class="thumbkind">가정통신문</span>' : '';
  const src = thumbSrc(p);
  const inner = src
    ? `<img src="${esc(src)}" alt="${alt}" loading="lazy">`
    : '<span class="phloading">불러오는 중</span>';
  const pending = src ? '' : ` data-photo="${esc(p.id)}"`;
  return `<button type="button" class="thumb" data-act="open-photo" data-id="${esc(p.id)}"${pending} aria-label="${alt}">${inner}${kind}${cap}
  </button>`;
}

/* 앱스 크립트 모드에서는 그리드 사진을 화면에 필요할 때 한 장씩 받아 옵니다.
   한 번 받은 사진은 사진 목록(PHOTOS)에 남겨 두어 다시 그려도 바로 나옵니다. */
let thumbBusy = false;
async function loadAlbumThumbs() {
  if (thumbBusy || typeof album.imageUrls !== 'function') return;
  thumbBusy = true;
  try {
    let guard = 0;
    while (guard < 30) {
      guard += 1;
      const pending = Array.from(document.querySelectorAll('[data-photo]')).filter((n) => n.isConnected);
      if (!pending.length) return;
      const ids = [];
      pending.forEach((n) => {
        const id = n.getAttribute('data-photo');
        if (id && ids.indexOf(id) < 0) ids.push(id);
      });
      const chunk = ids.slice(0, 3);
      if (!chunk.length) return;
      const urls = await album.imageUrls(chunk);
      if (!urls.some(Boolean)) {
        /* 받지 못하면 무한히 다시 시도하지 않고 표시만 남깁니다. */
        chunk.forEach((id) => {
          document.querySelectorAll('[data-photo]').forEach((n) => {
            if (n.getAttribute('data-photo') === id) n.removeAttribute('data-photo');
          });
        });
        return;
      }
      chunk.forEach((id, i) => {
        const uri = urls[i];
        if (!uri) return;
        const p = PHOTOS.find((x) => x.id === id);
        if (p) p.thumbUrl = uri;
        document.querySelectorAll('[data-photo]').forEach((n) => {
          if (n.getAttribute('data-photo') !== id) return;
          n.removeAttribute('data-photo');
          const img = document.createElement('img');
          img.src = uri;
          img.alt = n.getAttribute('aria-label') || '가족 사진';
          img.loading = 'lazy';
          const ph = n.querySelector('.phloading');
          if (ph) ph.replaceWith(img); else n.insertBefore(img, n.firstChild);
        });
      });
    }
  } finally {
    thumbBusy = false;
  }
}

function recentAlbumHtml() {
  if (!FEATURES.album) return '';
  if (!PHOTOS.length) return '';
  const picks = PHOTOS.slice(0, 3);
  return `<section class="card dashcard recentcard">
    <div class="dhead">
      <h2 class="dtitle">📷 최근 앨범</h2>
      <button type="button" class="link" data-act="go-album">전체 보기 ›</button>
    </div>
    <div class="recentgrid">${picks.map((p) => photoTileHtml(p)).join('')}</div>
  </section>`;
}

function albumGroups() {
  const groups = [];
  for (const p of PHOTOS) {
    const key = p.date || String(p.createdAt || '').slice(0, 10) || todayYmd();
    let g = groups[groups.length - 1];
    if (!g || g.date !== key) {
      g = { date: key, items: [] };
      groups.push(g);
    }
    g.items.push(p);
  }
  return groups;
}

function storageNote() {
  if (album.mode === 'script') return '가족 앨범에 저장됩니다';
  return album.mode === 'drive' ? '가족 드라이브에 저장됩니다' : '지금은 사진이 이 기기에만 저장됩니다';
}

function renderAlbum() {
  const needConnect = album.mode === 'drive' && !album.connected;
  let html = `<p class="albumnote">${esc(storageNote())}</p>`;

  if (album.mode === 'script' && albumError) {
    html += `<div class="card connectcard">
      <div class="connecttitle">가족 앨범에 연결하지 못했어요</div>
      <p class="connecttext">${esc(albumError)}</p>
      <button type="button" class="btn ghost block" data-act="album-setup">연결 설정 고치기</button>
    </div>`;
  }

  html += `<div class="sectionhead" style="margin-top:8px">
    <h2>가족 앨범<span class="count">${PHOTOS.length}</span></h2>
    ${needConnect ? '' : '<button type="button" class="btn primary sm" data-act="album-add">+ 사진 추가</button>'}
  </div>`;

  if (needConnect) {
    html += `<div class="card connectcard">
      <div class="connecttitle">가족 드라이브 연결</div>
      <p class="connecttext">사진은 구글 드라이브의 가족 공유 폴더에 저장됩니다. 아래 버튼을 눌러 가족 구글 계정으로 한 번 연결해 주세요.</p>
      <button type="button" class="btn primary block" data-act="drive-connect">드라이브 연결하기</button>
      ${albumError ? '<p class="hint">' + esc(albumError) + '</p>' : ''}
    </div>`;
  }

  if (!PHOTOS.length) {
    html += '<div class="empty">아직 사진이 없어요. 가족 사진을 올려 보세요.</div>';
  } else {
    for (const g of albumGroups()) {
      const d = parseYmd(g.date);
      html += `<div class="albumday">${esc(fmtMonthDayWeek(d))} · ${g.items.length}장</div>`;
      html += '<div class="thumbgrid">' + g.items.map((p) => photoTileHtml(p)).join('') + '</div>';
    }
  }
  html += '<p class="footnote">사진을 누르면 크게 볼 수 있어요. 크게 보기에서 설명·날짜를 고치거나 지울 수 있습니다.</p>';
  html += `<p class="footnote"><button type="button" class="linkbtn" data-act="album-setup">${
    album.mode === 'script' ? '가족 앨범 연결 설정' : '가족 앨범(구글 드라이브) 연결'
  }</button></p>`;
  document.getElementById('viewAlbum').innerHTML = html;
}

/* ---- 크게 보기 ---- */

function openPhoto(id) {
  const idx = PHOTOS.findIndex((p) => p.id === id);
  if (idx < 0) return;
  ui.photoIndex = idx;
  document.getElementById('viewer').hidden = false;
  document.body.style.overflow = 'hidden';
  renderViewer();
}

function closeViewer() {
  document.getElementById('viewer').hidden = true;
  document.body.style.overflow = '';
  ui.photoIndex = -1;
  if (viewerUrl) {
    try { URL.revokeObjectURL(viewerUrl); } catch (err) { /* 무시 */ }
    viewerUrl = '';
  }
  document.getElementById('viewerStage').innerHTML = '';
}

async function renderViewer() {
  const p = PHOTOS[ui.photoIndex];
  if (!p) { closeViewer(); return; }
  document.getElementById('viewerCount').textContent = (ui.photoIndex + 1) + ' / ' + PHOTOS.length;
  document.getElementById('viewerDate').textContent = p.date ? fmtMonthDayWeek(parseYmd(p.date)) : '';
  document.getElementById('viewerCap').textContent = p.caption || '';
  document.querySelector('.vnav.prev').disabled = ui.photoIndex <= 0;
  document.querySelector('.vnav.next').disabled = ui.photoIndex >= PHOTOS.length - 1;

  const stage = document.getElementById('viewerStage');
  stage.innerHTML = '<div class="vloading">사진을 불러오는 중…</div>';
  let blob = null;
  try {
    blob = await loadBlob(p);
  } catch (err) {
    console.warn('[family] 사진을 불러오지 못했습니다.', err);
  }
  if (ui.photoIndex < 0 || PHOTOS[ui.photoIndex] !== p) return;
  if (viewerUrl) {
    try { URL.revokeObjectURL(viewerUrl); } catch (err) { /* 무시 */ }
    viewerUrl = '';
  }
  const src = blob ? (viewerUrl = URL.createObjectURL(blob)) : (p.thumbUrl || '');
  stage.innerHTML = src
    ? `<img class="vphoto" src="${esc(src)}" alt="${esc(p.caption || '가족 사진')}">`
    : '<div class="vloading">사진을 불러오지 못했어요.</div>';
}

function movePhoto(delta) {
  const next = ui.photoIndex + delta;
  if (next < 0 || next >= PHOTOS.length) return;
  ui.photoIndex = next;
  renderViewer();
}

/* ---- 올리기 ---- */

/* 올릴 때 긴 변 1080px · JPEG 품질 0.8 로 줄여서 저장합니다(용량 절약). */
async function shrinkImage(file, maxSide, quality) {
  const MAX = maxSide || 1080;
  const Q = quality == null ? 0.8 : quality;
  let src = null;
  let maybeRevoke = '';
  let w = 0;
  let h = 0;
  if (typeof createImageBitmap === 'function') {
    try {
      src = await createImageBitmap(file, { imageOrientation: 'from-image' });
      w = src.width;
      h = src.height;
    } catch (err) {
      src = null;
    }
  }
  if (!src) {
    const url = URL.createObjectURL(file);
    maybeRevoke = url;
    src = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('사진을 읽지 못했습니다.'));
      im.src = url;
    });
    w = src.naturalWidth || src.width;
    h = src.naturalHeight || src.height;
  }
  if (!w || !h) throw new Error('사진 크기를 알 수 없습니다.');
  const scale = Math.min(1, MAX / Math.max(w, h));
  const tw = Math.max(1, Math.round(w * scale));
  const th = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement('canvas');
  canvas.width = tw;
  canvas.height = th;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, tw, th);
  ctx.drawImage(src, 0, 0, tw, th);
  if (maybeRevoke) URL.revokeObjectURL(maybeRevoke);
  if (src.close) {
    try { src.close(); } catch (err) { /* 무시 */ }
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', Q));
  if (!blob) throw new Error('사진을 줄이지 못했습니다.');
  return { blob, w: tw, h: th };
}

function openUploadModal(files) {
  ui.uploadFiles = files;
  const preview = files.slice(0, 4).map((f) => {
    const u = URL.createObjectURL(f);
    photoUrls.push(u);
    return `<img src="${esc(u)}" alt="">`;
  }).join('');
  openModal('사진 올리기', `
    <form data-form="upload-photos" autocomplete="off">
      <div class="uploadprev">${preview}</div>
      <p class="hint" style="margin:0 2px 12px">사진 ${files.length}장 · 올릴 때 긴 변 1080px 로 줄여서 저장해요.</p>
      <div class="field">
        <div class="label">한 줄 설명 (선택)</div>
        <input type="text" name="caption" placeholder="예: 예주 생일 파티" enterkeyhint="done">
      </div>
      <div class="field">
        <div class="label">날짜</div>
        <input type="date" name="date" value="${todayYmd()}">
      </div>
      <div class="modalactions">
        <button type="submit" class="btn primary">올리기 (${files.length}장)</button>
      </div>
    </form>`);
}

function openPhotoEditModal(p) {
  openModal('사진 설명 고치기', `
    <form data-form="save-photo-meta" data-id="${esc(p.id)}" autocomplete="off">
      <div class="field">
        <div class="label">한 줄 설명</div>
        <input type="text" name="caption" value="${esc(p.caption || '')}" placeholder="예: 예주 생일 파티" enterkeyhint="done">
      </div>
      <div class="field">
        <div class="label">날짜</div>
        <input type="date" name="date" value="${esc(p.date || todayYmd())}">
      </div>
      <div class="modalactions"><button type="submit" class="btn primary">저장</button></div>
    </form>`);
}

/* ---- 가족 앨범(앱스 스크립트) 연결 설정 ---- */

async function copyText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (err) {
    /* 복사가 막힌 브라우저에서는 칸을 길게 눌러 복사합니다. */
  }
  return false;
}

function openAlbumSetupModal() {
  const cfg = readScriptConfig();
  const isScript = album.mode === 'script';
  openModal('가족 앨범 연결', `
    <form data-form="save-album-setup" autocomplete="off">
      <p class="hint" style="margin:0 2px 12px">사진을 가족 드라이브 폴더에 함께 모입니다. 구글 앱스 스크립트로 만든 웹 앱 주소와 가족 암호를 넣어 주세요. 순서는 SETUP-APPS-SCRIPT.md 에 있습니다.</p>
      <div class="field">
        <div class="label">웹 앱 주소</div>
        <input type="text" name="url" value="${esc(cfg.url)}" placeholder="https://script.google.com/macros/s/.../exec" inputmode="url" enterkeyhint="next">
      </div>
      <div class="field">
        <div class="label">가족 암호</div>
        <input type="text" name="token" value="${esc(cfg.token)}" placeholder="24자 암호" enterkeyhint="done">
        <p class="hint" id="albumTokenHint">앱스 스크립트 Code.gs 의 SETTINGS.TOKEN 과 같은 값이어야 합니다.<br><button type="button" class="linkbtn" data-act="album-new-token">새 암호 만들기</button></p>
      </div>
      <div class="modalactions">
        <button type="submit" class="btn primary">저장</button>
        ${isScript ? '<button type="button" class="btn ghost" data-act="album-disconnect">연결 해제</button>' : ''}
      </div>
    </form>`);
}

/* 저장소를 새 설정으로 바꾸고 사진 목록을 다시 읽습니다. */
async function switchAlbumStore() {
  album = pickAlbumStore();
  PHOTOS = [];
  albumError = '';
  albumLoaded = false;
  try {
    await album.init();
  } catch (err) {
    albumError = err && err.message ? err.message : String(err);
  }
  await refreshPhotos();
  render();
}

async function refreshPhotos() {
  try {
    PHOTOS = await album.list();
    albumLoaded = true;
    albumError = '';
  } catch (err) {
    albumLoaded = true;
    albumError = err && err.message ? err.message : String(err);
    console.warn('[family] 사진 목록을 불러오지 못했습니다.', err);
  }
}

/* ===================== 동작 ===================== */

/* 기능 스위치로 꺼 둔 화면은 홈으로 보냅니다(앨범·일정). */
function tabOpen(tab) {
  if (tab === 'album') return !!FEATURES.album;
  if (tab === 'events') return !!FEATURES.events;
  return true;
}

function goTab(tab) {
  if (tab === 'hanja' || tab === 'english') { ui.studyTab = tab; tab = 'study'; }   /* 예전 탭 이름 호환 */
  if (TABS.indexOf(tab) < 0 || !tabOpen(tab)) tab = 'home';
  baCloseDayPopup();
  ui.tab = tab;
  /* 공부방은 지금 보고 있는 과목의 예전 해시(#hanja · #english)를 그대로 써서 북마크·링크를 살립니다 */
  const hashTarget = tab === 'study' ? (ui.studyTab === 'english' ? 'english' : 'hanja') : tab;
  if (location.hash.replace('#', '') !== hashTarget) {
    try { history.replaceState(null, '', '#' + hashTarget); } catch (err) { /* 무시 */ }
  }
  window.scrollTo(0, 0);
  render();
  if (tab === 'chat') {
    hideChatToast();
    markChatRead();
    chatScrollToEnd();
  }
}

function shiftDate(field, delta) {
  const cur = ui[field] || todayYmd();
  const d = parseYmd(cur);
  d.setDate(d.getDate() + delta);
  ui[field] = ymd(d);
  render();
}

function toggleTodo(id) {
  const x = S.todos.find((v) => v.id === id);
  if (!x) return;
  /* 반복 할 일은 날짜별로 체크를 남깁니다 — 날짜가 바뀌면 자동으로 새로 시작합니다. */
  if (todoIsRepeat(x)) {
    if (!S.todoDone || typeof S.todoDone !== 'object' || Array.isArray(S.todoDone)) S.todoDone = {};
    const day = todayYmd();
    if (!S.todoDone[day] || typeof S.todoDone[day] !== 'object' || Array.isArray(S.todoDone[day])) S.todoDone[day] = {};
    const map = S.todoDone[day];
    if (map[x.id]) delete map[x.id]; else map[x.id] = true;
    if (!Object.keys(map).length) delete S.todoDone[day];
    commit();
    return;
  }
  x.done = !x.done;
  x.doneAt = x.done ? new Date().toISOString() : null;
  commit();
}

function toggleLetterItem(letterId, itemId) {
  const l = (S.letters || []).find((v) => v.id === letterId);
  if (!l) return;
  const it = (l.items || []).find((v) => v.id === itemId);
  if (!it) return;
  it.done = !it.done;
  commit();
}

function toggleNotice(id) {
  const n = (S.notices || []).find((v) => v.id === id);
  if (!n) return;
  n.done = !n.done;
  commit();
}

function openEventModal(id) {
  const ev = id ? S.events.find((x) => x.id === id) : null;
  const e = ev || { id: '', title: '', date: todayYmd(), type: 'family', memo: '', yearly: false };
  const typeButtons = ['birthday', 'anniversary', 'family'].map((t) =>
    `<button type="button" data-act="pick-type" data-type="${t}" class="${e.type === t ? 'on' : ''}">${TYPE_LABEL[t]}</button>`).join('');

  openModal(ev ? '일정 고치기' : '일정 추가', `
    <form data-form="save-event" data-id="${esc(e.id)}" autocomplete="off">
      <div class="field">
        <div class="label">제목</div>
        <input type="text" name="title" value="${esc(e.title)}" placeholder="예: 예주 생일" enterkeyhint="next">
      </div>
      <div class="field">
        <div class="label">날짜</div>
        <input type="date" name="date" value="${esc(e.date)}">
      </div>
      <div class="field">
        <div class="label">종류</div>
        <div class="typerow">${typeButtons}<input type="hidden" name="type" value="${esc(e.type)}"></div>
      </div>
      <div class="field">
        <div class="label">메모 (선택)</div>
        <textarea name="memo" placeholder="준비할 것, 장소 등">${esc(e.memo)}</textarea>
      </div>
      <label class="switchrow">
        <span class="swtext">매년 반복</span>
        <input type="checkbox" name="yearly" ${e.yearly ? 'checked' : ''} style="width:24px;height:24px;flex:0 0 auto">
      </label>
      <p class="hint">생일·기념일은 ‘매년 반복’을 켜 두면 해마다 날짜를 다시 넣지 않아도 됩니다.</p>
      <div class="modalactions">
        <button type="submit" class="btn primary">저장</button>
        ${ev ? `<button type="button" class="btn danger" data-act="del-event" data-id="${esc(ev.id)}">삭제</button>` : ''}
      </div>
    </form>`);

  const form = document.querySelector('#modal form[data-form="save-event"]');
  if (form) {
    const title = form.querySelector('[name="title"]');
    if (title) setTimeout(() => title.focus(), 60);
  }
}

function openSchoolModal(day) {
  const subs = S.yeju.school[day] || [];
  openModal(DAY_LABEL[day] + ' 수업', `
    <form data-form="save-school" data-day="${day}" autocomplete="off">
      <div class="field">
        <div class="label">과목 (1교시부터)</div>
        <textarea name="subjects" placeholder="국어, 수학, 사회">${esc(subs.join(', '))}</textarea>
        <p class="hint">쉼표나 띄어쓰기로 나눠 적어 주세요. 비워 두면 수업이 없는 날이 됩니다.</p>
      </div>
      <div class="modalactions"><button type="submit" class="btn primary">저장</button></div>
    </form>`);
}

/* ---- 교시 시간 고치기 (1교시부터 차례로) ---- */

function openPeriodsModal() {
  const list = (S.yeju.periods || []).slice();
  const n = Math.max(list.length, 1);
  const rows = [];
  for (let i = 0; i < n; i += 1) {
    rows.push(`<div class="prow">
      <span class="plabel">${i + 1}교시</span>
      <input type="text" class="ac_time" value="${esc(list[i] || '')}" placeholder="예: 9:00~9:40" inputmode="text" enterkeyhint="next">
    </div>`);
  }
  openModal('교시 시간 수정', `
    <form data-form="save-periods" autocomplete="off">
      <div class="field">
        <div class="label">교시별 시간</div>
        <div id="prows">${rows.join('')}</div>
        <p class="hint">1교시부터 차례로 고치세요. 숫자만 쳐도 9:50 처럼 콜론이 들어갑니다. 비워 둔 교시는 없는 것으로 보고 저장해요.</p>
      </div>
      <div class="modalactions"><button type="submit" class="btn primary">저장</button></div>
    </form>`);
  const first = document.querySelector('#modal .prow .ac_time');
  if (first) setTimeout(() => first.focus(), 60);
}

function openAcademyModal(day) {
  const a = (S.yeju.academy || []).find((x) => x.day === day);
  const vehicle = a && a.vehicle ? a.vehicle : '';
  const plan = a && a.plan ? a.plan : '';
  /* 기존 저장 형식('시간 내용 / 시간 내용')을 줄로 나눠 편하게 고칠 수 있게 합니다. */
  const rows = plan.split('/').map((s) => s.trim()).filter(Boolean).map((s) => {
    const m = s.match(/^\s*(\d{1,2}(?::\d{2})?(?:\s*~\s*\d{0,2}(?::\d{2})?)?)\s+(.*)$/);
    return m ? [m[1].replace(/\s+/g, ''), m[2]] : ['', s];
  });
  if (!rows.length) rows.push(['', '']);
  openModal(DAY_LABEL[day] + ' 학원 수정', `
    <form data-form="save-academy" data-day="${day}" autocomplete="off">
      <div class="field">
        <div class="label">차량 시간</div>
        <input type="text" name="vehicle" value="${esc(vehicle)}" placeholder="예: 2:40">
        <p class="hint">학원 차를 타는 시간이에요. 없으면 비워 두세요.</p>
      </div>
      <div class="field">
        <div class="label">학원 일정</div>
        <div id="acrows">${rows.map(([t, x]) => `
          <div class="acrow">
            <input type="text" class="ac_time" value="${esc(t)}" placeholder="예: 2:40" inputmode="text" enterkeyhint="next">
            <input type="text" class="ac_text" value="${esc(x)}" placeholder="내용 (예: 플라톤 독서토론)" enterkeyhint="next">
            <button type="button" class="xbtn ac_del" data-act="del-academy-row" aria-label="줄 삭제">✕</button>
          </div>`).join('')}
        </div>
        <button type="button" class="btn sm ghost" data-act="add-academy-row" style="margin-top:8px">+ 항목 추가</button>
        <p class="hint">시간과 내용 칸을 나눠 적고 '+ 항목 추가'로 줄을 더하면 홈의 '예주 오늘' 시간표에 시간 순서대로 뜹니다.</p>
      </div>
      <div class="modalactions"><button type="submit" class="btn primary">저장</button></div>
    </form>`);
  const first = document.querySelector('#modal .ac_time');
  if (first) setTimeout(() => first.focus(), 60);
}

function openBaseSupplyModal(day) {
  const list = S.yeju.supplyBase[day] || [];
  openModal(DAY_LABEL[day] + ' 기본 준비물', `
    <form data-form="save-base-supply" data-day="${day}" autocomplete="off">
      <div class="field">
        <div class="label">준비물</div>
        <textarea name="items" placeholder="체육복, 바이올린">${esc(list.join(', '))}</textarea>
        <p class="hint">쉼표로 나눠 적어 주세요. 매주 그 요일마다 이 목록이 뜹니다.</p>
      </div>
      <div class="modalactions"><button type="submit" class="btn primary">저장</button></div>
    </form>`);
}

/* ---- 할 일 추가 (담당자 고르기) ---- */

function openTodoModal(owner) {
  const who = MEMBERS[owner] ? owner : 'park';
  const buttons = MEMBER_KEYS.concat(['all']).map((k) => {
    const m = MEMBERS[k];
    return `<button type="button" data-act="pick-owner" data-owner="${k}" class="${who === k ? 'on' : ''}">${m.emoji} ${esc(m.role)}</button>`;
  }).join('');
  /* 반복 고르기 — 한 번 / 매일, 그리고 요일은 여러 개를 한 번에 골라도 됩니다(다시 누르면 해제).
     고른 repeat 값은 숨은 input 으로 저장합니다 — 요일 하나는 'wed', 여러 개면 'mon,wed,fri'. */
  const days = TODO_DAY_ORDER.map((k) =>
    `<button type="button" data-act="pick-repeat" data-repeat="${k}">${WEEK[DAY_KEYS.indexOf(k)]}</button>`).join('');
  openModal('할 일 추가', `
    <form data-form="add-todo" autocomplete="off">
      <div class="field">
        <div class="label">누가 하나요?</div>
        <div class="typerow ownertype">${buttons}<input type="hidden" name="owner" value="${who}"></div>
      </div>
      <div class="field">
        <div class="label">할 일</div>
        <input type="text" name="text" placeholder="예: 은행 들르기" enterkeyhint="next">
      </div>
      <div class="field">
        <div class="label">언제</div>
        <div class="typerow repeattype">
          <button type="button" data-act="pick-repeat" data-repeat="" class="on">한 번</button>
          <button type="button" data-act="pick-repeat" data-repeat="daily">매일</button>
        </div>
        <div class="typerow daytype">${days}</div>
        <p class="hint dayinfo" data-dayinfo hidden></p>
        <input type="hidden" name="repeat" value="">
        <p class="hint">한 번은 아래 날짜까지, 매일은 어느 요일이든 늘, 요일은 고른 요일마다 보여요(여러 요일을 같이 골라도 돼요).</p>
      </div>
      <div class="field" data-datefield>
        <div class="label">언제까지</div>
        <input type="date" name="date" value="${todayYmd()}">
      </div>
      <div class="modalactions"><button type="submit" class="btn primary">추가</button></div>
    </form>`);
  const input = document.querySelector('#modal input[name="text"]');
  if (input) setTimeout(() => input.focus(), 60);
}

/* ---- 전달사항 추가 (사람 고르기 — 지금 보고 있는 사람이 기본) ---- */

function openNoticeModal(owner) {
  const who = MEMBERS[owner] ? owner : 'park';
  const buttons = MEMBER_KEYS.map((k) => {
    const m = MEMBERS[k];
    return `<button type="button" data-act="pick-owner" data-owner="${k}" class="${who === k ? 'on' : ''}">${m.emoji} ${esc(m.role)}</button>`;
  }).join('');
  openModal('전달사항 추가', `
    <form data-form="add-notice" autocomplete="off">
      <div class="field">
        <div class="label">누구에게</div>
        <div class="typerow ownertype">${buttons}<input type="hidden" name="owner" value="${who}"></div>
      </div>
      <div class="field">
        <div class="label">전달사항</div>
        <input type="text" name="text" placeholder="예: 퇴근길에 우유 사 오기" enterkeyhint="done">
        <p class="hint">그 사람 카드에만 보입니다. 다 확인하면 체크해 두세요.</p>
      </div>
      <div class="modalactions"><button type="submit" class="btn primary">추가</button></div>
    </form>`);
  const input = document.querySelector('#modal input[name="text"]');
  if (input) setTimeout(() => input.focus(), 60);
}

/* ---- 전달사항 고치기 (글자만 — 받는 사람·확인 표시·남긴 시각은 그대로) ---- */

function openNoticeEditModal(id) {
  const n = (S.notices || []).find((x) => x.id === id);
  if (!n) return;
  const owner = MEMBERS[n.owner] ? n.owner : 'park';
  openModal('전달사항 고치기', `
    <form data-form="save-notice" data-id="${esc(n.id)}" autocomplete="off">
      <div class="field">
        <div class="label">${esc(MEMBERS[owner].emoji + ' ' + MEMBERS[owner].name)}에게 남긴 전달사항</div>
        <textarea name="text" rows="3" placeholder="전달사항 내용">${esc(n.text)}</textarea>
        <p class="hint">받는 사람과 확인 표시는 그대로 남습니다.</p>
      </div>
      <div class="modalactions"><button type="submit" class="btn primary">저장</button></div>
    </form>`);
  const ta = document.querySelector('#modal textarea[name="text"]');
  if (ta) setTimeout(() => { ta.focus(); ta.select(); }, 60);
}

/* ---- 가정통신문 추가 ---- */

function openLetterModal() {
  openModal('가정통신문 추가', `
    <form data-form="add-letter" autocomplete="off">
      <div class="field">
        <div class="label">제목</div>
        <input type="text" name="title" placeholder="예: 12월 현장학습 안내" enterkeyhint="next">
      </div>
      <div class="field">
        <div class="label">날짜</div>
        <input type="date" name="date" value="${todayYmd()}">
      </div>
      <div class="field">
        <div class="label">챙길 것 (준비물·제출)</div>
        <textarea name="items" placeholder="현장학습 동의서&#10;도시락&#10;물"></textarea>
        <p class="hint">한 줄에 하나씩 적으면 체크 목록이 됩니다. 나중에 한 줄씩 더 붙일 수 있어요.</p>
      </div>
      <div class="field">
        <div class="label">사진 (선택)</div>
        <input type="file" name="photo" accept="image/*" multiple>
        <p class="hint">사진 여러 장을 한 번에 고를 수 있어요. 종이 가정통신문을 찍어 두면 나중에 다시 볼 수 있어요. 사진은 앨범과 같은 곳에 저장됩니다.</p>
      </div>
      <div class="modalactions"><button type="submit" class="btn primary">저장</button></div>
    </form>`);
  const input = document.querySelector('#modal input[name="title"]');
  if (input) setTimeout(() => input.focus(), 60);
}

/* ===================== 모달 ===================== */

function openModal(title, bodyHtml) {
  destroyLocMap();
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = bodyHtml;
  document.getElementById('modal').hidden = false;
  document.body.style.overflow = 'hidden';
}
/* 학원 시간 칸: 숫자만 넣으면 2:40 처럼 콜론을 자동으로 넣어 줍니다. */
document.addEventListener('input', (e) => {
  const el = e.target;
  if (!el || !el.classList || !el.classList.contains('ac_time')) return;
  const raw = el.value;
  if (raw.indexOf(':') >= 0) return;
  const d = raw.replace(/[^0-9]/g, '').slice(0, 4);
  if (d.length < 3) {
    if (d !== raw) el.value = d;
    return;
  }
  const next = d.length === 3 ? d[0] + ':' + d.slice(1) : d.slice(0, 2) + ':' + d.slice(2);
  if (next !== raw) el.value = next;
});

/* 모달 안 입력 칸: 자판이 올라와도 칸이 가려지지 않게 위로 올립니다. */
if (window.visualViewport) {
  const vv = window.visualViewport;
  const fitKeyboard = () => {
    const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    document.documentElement.style.setProperty('--kb', kb + 'px');
  };
  vv.addEventListener('resize', fitKeyboard);
  vv.addEventListener('scroll', fitKeyboard);
  fitKeyboard();
}
document.addEventListener('focusin', (e) => {
  const el = e.target;
  if (!el || !el.closest || !el.closest('#modal .modalsheet')) return;
  setTimeout(() => { try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (err) { /* 무시 */ } }, 320);
});

/* 모달 안에서 키보드의 엔터(오른쪽 화살표)를 누르면 다음 칸으로 넘어갑니다. */
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const modal = document.getElementById('modal');
  if (!modal) return;
  const inputs = [...modal.querySelectorAll('input:not([type="hidden"]), textarea')]
    .filter((x) => x.offsetParent !== null);
  const i = inputs.indexOf(e.target);
  if (i < 0) return;
  e.preventDefault();
  if (i + 1 < inputs.length) inputs[i + 1].focus();
  else {
    const form = modal.querySelector('form');
    if (form) form.requestSubmit();
  }
});

function closeModal() {
  destroyLocMap();
  document.getElementById('modal').hidden = true;
  document.getElementById('modalBody').innerHTML = '';
  document.body.style.overflow = '';
  /* 모달을 열어 둔 동안 멈춰 둔 진행바 갱신을 다시 */
  refreshYejuTimelines();
}

/* ===================== 이벤트 처리 ===================== */

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const id = el.dataset.id;

  switch (act) {
    case 'modal-close':
      closeModal();
      break;
    case 'add-academy-row': {
      const wrap = document.getElementById('acrows');
      if (wrap) {
        const div = document.createElement('div');
        div.className = 'acrow';
        div.innerHTML = `<input type="text" class="ac_time" placeholder="예: 2:40" inputmode="text" enterkeyhint="next">`
          + `<input type="text" class="ac_text" placeholder="내용 (예: 플라톤 독서토론)" enterkeyhint="next">`
          + `<button type="button" class="xbtn ac_del" data-act="del-academy-row" aria-label="줄 삭제">✕</button>`;
        wrap.appendChild(div);
        div.querySelector('.ac_time').focus();
      }
      break;
    }
    case 'del-academy-row': {
      /* 학원 일정 한 줄 지우기 — 마지막 한 줄은 지우지 않고 비웁니다(입력 칸이 하나는 남아야 합니다). */
      const wrap = document.getElementById('acrows');
      const row = el.closest('.acrow');
      if (!wrap || !row) break;
      if (wrap.querySelectorAll('.acrow').length > 1) {
        row.remove();
        break;
      }
      const t = row.querySelector('.ac_time');
      const x = row.querySelector('.ac_text');
      if (t) t.value = '';
      if (x) x.value = '';
      if (t) t.focus();
      break;
    }
    case 'refresh': {
      await refreshPhotos();
      loadWeather(true);
      reloadSchoolHome();
      render();
      break;
    }
    case 'go-tab':
      goTab(el.dataset.tab);
      break;
    case 'chat-signin':
      try {
        await store.signIn();
      } catch (err) {
        window.alert('로그인이 끝나지 않았어요. 다시 눌러 주세요.');
      }
      break;
    case 'chat-notify':
      await askChatNotify();
      break;
    case 'chat-toast-close':
      hideChatToast();
      break;
    case 'go-yeju':
      ui.yejuTab = 'school';
      goTab('yeju');
      break;
    case 'open-supply-list':
      openSupplyModal();
      break;
    case 'open-hw-list':
      openHomeworkModal();
      break;
    case 'go-yeju-hw':
      /* 모달의 '숙제 탭에서 편집' — 숙제 탭으로 옮겨 줍니다 */
      closeModal();
      ui.yejuTab = 'homework';
      goTab('yeju');
      break;
    case 'go-yeju-supply':
      /* 모달의 '시간표 탭에서 편집' — 준비물 탭으로 옮겨 줍니다 */
      closeModal();
      ui.yejuTab = 'supply';
      goTab('yeju');
      break;
    case 'open-loc-panel':
      openLocPanel();
      break;
    case 'place-add':
      openPlaceAddModal();
      break;
    case 'place-edit':
      openPlaceEditModal(el.dataset.id);
      break;
    case 'place-name': {
      const input = document.getElementById('placeName');
      if (input) { input.value = el.dataset.name || ''; input.focus(); }
      break;
    }
    case 'place-del': {
      const id = el.dataset.id;
      const p = yejuPlaces().find((x) => x.id === id);
      if (!p) break;
      if (!window.confirm('‘' + p.name + '’ 장소를 지울까요?')) break;
      S.yeju.places = yejuPlaces().filter((x) => x.id !== id);
      commit();
      openLocPanel();
      break;
    }
    case 'place-replace': {
      const id = el.dataset.id;
      const p = yejuPlaces().find((x) => x.id === id);
      if (!p || el.disabled) break;
      el.disabled = true;
      try {
        const pos = await geolocate();
        const target = yejuPlaces().find((x) => x.id === id);
        if (target) {
          target.lat = pos.lat;
          target.lng = pos.lng;
          target.updatedAt = new Date().toISOString();
        }
        commit();
        openLocPanel();
      } catch (err) {
        window.alert('위치를 받지 못했어요. 폰의 위치 권한을 확인해 주세요.');
      }
      el.disabled = false;
      break;
    }
    case 'loc-reload':
      openLocPanel();
      break;
    case 'loc-send': {
      const ok = await reportYejuLocation(false);
      if (ok) openLocPanel();
      break;
    }
    case 'go-album':
      goTab('album');
      break;
    case 'cal-prev': {
      const p = calMonthKey().split('-').map(Number);
      ui.calMonth = monthKey(new Date(p[0], p[1] - 2, 1));
      render();
      break;
    }
    case 'cal-next': {
      const p = calMonthKey().split('-').map(Number);
      ui.calMonth = monthKey(new Date(p[0], p[1], 1));
      render();
      break;
    }
    case 'cal-today':
      ui.calMonth = monthKey(new Date());
      ui.calDate = todayYmd();
      render();
      break;
    case 'cal-day':
      ui.calDate = el.dataset.date || '';
      baRepaintCalendar();
      baOpenDayPopup(ui.calDate);
      break;
    case 'daypopup-close':
      baCloseDayPopup();
      break;
    case 'ba-item': {
      const k = el.dataset.key;
      baOpenItem = baOpenItem === k ? null : k;
      baPopupKey = null;
      baRenderDayPopup();
      break;
    }
    case 'wx-day':
      wxState.day = Number(el.dataset.day) === 1 ? 1 : 0;
      paintWeather();
      break;
    case 'open-wx':
      openWxSheet();
      break;
    case 'study-tab': {
      const k = el.dataset.key === 'english' ? 'english' : 'hanja';
      if (ui.studyTab === k && ui.tab === 'study') break;
      ui.studyTab = k;
      ui.tab = 'study';
      try { history.replaceState(null, '', '#' + k); } catch (err) { /* 무시 */ }
      window.scrollTo(0, 0);
      render();
      break;
    }
    case 'open-meal-week':
      openMealWeek(weekStartOf(todayYmd()));
      break;
    case 'meal-week-prev':
      shiftMealWeek(-7);
      break;
    case 'meal-week-next':
      shiftMealWeek(7);
      break;
    case 'meal-retry': {
      /* 모달 안의 '다시 불러오기'는 그 창에서 보고 있는 주, 홈 카드의 것은 이번 주를 다시 받습니다 */
      const mon = el.closest('#modalBody') && MEAL.weekStart ? MEAL.weekStart : weekStartOf(todayYmd());
      mealWeekDays(mon).forEach((d) => { delete MEAL.days[d]; });
      delete MEAL.status[mon];
      loadMealWeek(mon, true);
      break;
    }
    case 'open-sched-all':
      openSchedAll();
      break;
    case 'sched-retry':
      loadSched(true);
      break;
    case 'toggle-mcard': {
      const owner = el.dataset.owner;
      ui.expanded[owner] = !ui.expanded[owner];
      render();
      break;
    }
    case 'pick-member':
      ui.member = el.dataset.owner || 'park';
      render();
      break;
    case 'open-todo-add':
      openTodoModal(el.dataset.owner);
      break;
    case 'open-letter-add':
      openLetterModal();
      break;
    case 'open-notice-add':
      openNoticeModal(el.dataset.owner);
      break;
    case 'toggle-notice':
      toggleNotice(id);
      break;
    case 'edit-notice':
      openNoticeEditModal(id);
      break;
    case 'del-notice': {
      const n = (S.notices || []).find((x) => x.id === id);
      if (!n) break;
      S.notices = S.notices.filter((x) => x.id !== id);
      commit();
      break;
    }
    case 'notice-more': {
      const owner = el.dataset.owner || 'park';
      ui.noticeOpen[owner] = !ui.noticeOpen[owner];
      render();
      break;
    }
    case 'toggle-letter-item':
      toggleLetterItem(id, el.dataset.item);
      break;
    case 'del-letter': {
      const l = (S.letters || []).find((x) => x.id === id);
      if (!l) break;
      if (!window.confirm('‘' + (l.title || '가정통신문') + '’을(를) 보관함에서 지울까요?')) break;
      S.letters = S.letters.filter((x) => x.id !== id);
      commit();
      break;
    }
    case 'pick-owner': {
      const form = el.closest('form');
      if (!form) break;
      const hidden = form.querySelector('[name="owner"]');
      if (hidden) hidden.value = el.dataset.owner;
      form.querySelectorAll('.ownertype [data-owner]').forEach((b) => b.classList.toggle('on', b === el));
      if (form.closest('#viewMemo')) ui.memoOwner = el.dataset.owner;
      break;
    }
    case 'pick-repeat': {
      /* 한 번 / 매일 / 요일 고르기 — 요일 버튼은 누를 때마다 켜고 꺼서 여러 요일을 한 번에 고릅니다.
         반복이면 ‘언제까지’ 날짜 칸을 감춭니다. */
      const form = el.closest('form');
      if (!form) break;
      const hidden = form.querySelector('[name="repeat"]');
      const dateField = form.querySelector('[data-datefield]');
      const dateInput = form.querySelector('input[name="date"]');
      const info = form.querySelector('[data-dayinfo]');
      const dayBtns = Array.from(form.querySelectorAll('.daytype [data-repeat]'));
      const onDay = dayBtns.indexOf(el) >= 0;
      if (onDay) {
        el.classList.toggle('on');
        form.querySelectorAll('.repeattype [data-repeat]').forEach((b) => b.classList.remove('on'));
        form.dataset.daypick = '1';          /* 요일 모드 — 고른 요일이 없으면 저장을 막습니다 */
      } else {
        form.querySelectorAll('.repeattype [data-repeat]')
          .forEach((b) => b.classList.toggle('on', b === el));
        dayBtns.forEach((b) => b.classList.remove('on'));
        form.dataset.daypick = '0';
      }
      const picked = dayBtns.filter((b) => b.classList.contains('on')).map((b) => b.dataset.repeat);
      const days = TODO_DAY_ORDER.filter((k) => picked.indexOf(k) >= 0);
      const rep = form.dataset.daypick === '1' ? days.join(',') : (el.dataset.repeat || '');
      if (hidden) hidden.value = rep;
      if (info) {
        if (form.dataset.daypick === '1') {
          info.hidden = false;
          info.classList.toggle('warn', !days.length);
          info.textContent = days.length
            ? '고른 요일: ' + todoDayLabels(days).join('·') + '요일마다 (' + days.length + '일)'
            : '요일을 하나 이상 골라 주세요.';
        } else {
          info.hidden = true;
          info.classList.remove('warn');
          info.textContent = '';
        }
      }
      if (rep || form.dataset.daypick === '1') {
        if (dateField) dateField.hidden = true;
        if (dateInput) dateInput.value = '';
      } else {
        if (dateField) dateField.hidden = false;
        if (dateInput && !dateInput.value) dateInput.value = todayYmd();
      }
      break;
    }
    case 'yeju-tab':
      ui.yejuTab = el.dataset.key;
      render();
      break;
    case 'pick-author':
      ui.author = el.dataset.who;
      document.querySelectorAll('.authorbar button').forEach((b) => b.classList.toggle('on', b.dataset.who === ui.author));
      break;
    case 'pick-type': {
      const form = el.closest('form');
      if (!form) break;
      const hidden = form.querySelector('[name="type"]');
      if (hidden) hidden.value = el.dataset.type;
      form.querySelectorAll('.typerow [data-type]').forEach((b) => b.classList.toggle('on', b === el));
      if (!form.dataset.id) {
        const y = form.querySelector('[name="yearly"]');
        if (y) y.checked = el.dataset.type !== 'family';
      }
      break;
    }

    /* 홈 */
    case 'toggle-todo':
      toggleTodo(id);
      break;
    case 'del-todo': {
      S.todos = S.todos.filter((x) => x.id !== id);
      commit();
      break;
    }

    /* 한자 */
    case 'hanja-check': {
      const day = el.dataset.date || todayYmd();
      const map = hanjaDoneMap();
      if (map[day]) delete map[day]; else map[day] = true;
      commit();
      break;
    }

    /* 영어 */
    case 'hanja-pick':
      ui.hanjaPick = el.dataset.date || '';
      render();
      break;
    case 'eng-speak': {
      const txt = el.dataset.text || '';
      if (txt && 'speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch (e) {}
        const u = new window.SpeechSynthesisUtterance(txt);
        u.lang = 'en-US';
        u.rate = 0.9;
        window.speechSynthesis.speak(u);
      }
      break;
    }
    case 'eng-pick':
      ui.engPick = el.dataset.date || '';
      render();
      break;
    case 'eng-check': {
      const day = el.dataset.date || todayYmd();
      const map = engDoneMap();
      if (map[day]) delete map[day]; else map[day] = true;
      commit();
      break;
    }

    /* 가족 일정 */
    case 'open-event-add':
      openEventModal(null);
      break;
    case 'open-event-edit':
      openEventModal(id);
      break;
    case 'del-event': {
      const ev = S.events.find((x) => x.id === id);
      if (ev && window.confirm('‘' + ev.title + '’ 일정을 지울까요?')) {
        S.events = S.events.filter((x) => x.id !== id);
        closeModal();
        commit();
      }
      break;
    }

    /* 예주 */
    case 'edit-school':
      openSchoolModal(el.dataset.day);
      break;
    case 'edit-periods':
      openPeriodsModal();
      break;
    case 'edit-academy':
      openAcademyModal(el.dataset.day);
      break;
    case 'edit-base-supply':
      openBaseSupplyModal(el.dataset.day);
      break;
    case 'toggle-hw': {
      const h = S.yeju.homework.find((x) => x.id === id);
      if (h) {
        h.done = !h.done;
        /* 모달에서 방금 체크한 숙제는 그 창에서 줄이 사라지지 않게 잠시 남겨 둡니다 */
        if (document.querySelector('#modalBody [data-hw-modal]')) {
          ui.hwModalKeep = (ui.hwModalKeep || []).concat(h.done ? [h.id] : []);
        }
        commit();
        refreshHomeworkModal();
      }
      break;
    }
    case 'del-hw':
      S.yeju.homework = S.yeju.homework.filter((x) => x.id !== id);
      commit();
      break;
    case 'supply-prev':
      shiftDate('supplyDate', -1);
      break;
    case 'supply-next':
      shiftDate('supplyDate', 1);
      break;
    case 'supply-today':
      ui.supplyDate = todayYmd();
      render();
      break;
    case 'toggle-base': {
      const t = ui.supplyDate || todayYmd();
      const key = 'b:' + el.dataset.name;
      S.yeju.supplyDone[t] = S.yeju.supplyDone[t] || {};
      S.yeju.supplyDone[t][key] = !S.yeju.supplyDone[t][key];
      commit();
      refreshSupplyModal();
      break;
    }
    case 'toggle-extra': {
      const t = ui.supplyDate || todayYmd();
      const it = (S.yeju.supplyExtra[t] || []).find((x) => x.id === id);
      if (it) { it.done = !it.done; commit(); refreshSupplyModal(); }
      break;
    }
    case 'del-extra': {
      const t = ui.supplyDate || todayYmd();
      S.yeju.supplyExtra[t] = (S.yeju.supplyExtra[t] || []).filter((x) => x.id !== id);
      commit();
      break;
    }

    /* 앨범 */
    case 'album-setup':
      openAlbumSetupModal();
      break;
    case 'album-new-token': {
      const t = newToken();
      const input = document.querySelector('#modal input[name="token"]');
      if (input) {
        input.value = t;
        try { input.focus(); input.select(); } catch (err) { /* 무시 */ }
      }
      /* 암호는 지금부터 이 폰에 기억해 둡니다. 주소는 배포 뒤에 넣으므로 여기서는 비워 둡니다. */
      const urlInput = document.querySelector('#modal input[name="url"]');
      saveScriptConfig({ url: urlInput ? urlInput.value : '', token: t });
      const hint = document.getElementById('albumTokenHint');
      const copied = await copyText(t);
      if (hint) {
        hint.innerHTML = (copied
          ? '새 암호를 만들었고 복사도 했습니다. 이 앱은 이 암호를 기억해 둡니다.<br>'
          : '새 암호를 만들었습니다. 위 칸을 길게 눌러 복사하세요. 이 앱은 이 암호를 기억해 둡니다.<br>') +
          '앱스 스크립트 Code.gs 의 <b>SETTINGS.TOKEN</b> 따옴표 안에 붙여넣고 저장한 뒤 새 배포를 하세요.';
      }
      break;
    }
    case 'album-disconnect': {
      const ok = window.confirm('이 폰에서 가족 앨범 연결을 해제할까요?\n드라이브에 이미 올린 사진은 지워지지 않습니다. 이 폰에서는 다시 기기에만 저장됩니다.');
      if (!ok) break;
      clearScriptConfig();
      await switchAlbumStore();
      closeModal();
      window.alert('가족 앨범 연결을 해제했어요. 사진은 이 기기에만 저장됩니다.');
      break;
    }
    case 'album-add': {
      const input = document.getElementById('photoInput');
      if (input) input.click();
      break;
    }
    case 'open-photo':
      openPhoto(id);
      break;
    case 'close-photo':
      closeViewer();
      break;
    case 'photo-prev':
      movePhoto(-1);
      break;
    case 'photo-next':
      movePhoto(1);
      break;
    case 'edit-photo': {
      const p = PHOTOS[ui.photoIndex];
      if (p) openPhotoEditModal(p);
      break;
    }
    case 'del-photo': {
      const p = PHOTOS[ui.photoIndex];
      if (!p) break;
      if (!window.confirm('이 사진을 지울까요?')) break;
      try {
        await album.remove(p.id);
        await refreshPhotos();
        if (!PHOTOS.length) {
          closeViewer();
        } else {
          ui.photoIndex = Math.min(ui.photoIndex, PHOTOS.length - 1);
          renderViewer();
        }
      } catch (err) {
        window.alert('사진을 지우지 못했어요. ' + (err && err.message ? err.message : ''));
      }
      render();
      break;
    }
    case 'drive-connect': {
      const btn = el.closest('button');
      if (btn) { btn.disabled = true; btn.textContent = '연결 중…'; }
      const ok = await album.connect();
      if (ok) {
        await refreshPhotos();
      } else {
        albumError = album.lastError || '드라이브에 연결하지 못했어요.';
      }
      render();
      break;
    }

    /* 메모 */
    case 'toggle-shop': {
      const x = S.memos.shopping.find((v) => v.id === id);
      if (x) { x.done = !x.done; commit(); }
      break;
    }
    case 'del-shop':
      S.memos.shopping = S.memos.shopping.filter((x) => x.id !== id);
      commit();
      break;
    case 'clear-shop': {
      const n = S.memos.shopping.filter((x) => x.done).length;
      if (n && window.confirm('산 것 ' + n + '개를 목록에서 지울까요?')) {
        S.memos.shopping = S.memos.shopping.filter((x) => !x.done);
        commit();
      }
      break;
    }
    case 'del-note':
      S.memos.notes = S.memos.notes.filter((x) => x.id !== id);
      commit();
      break;
    default:
      break;
  }
});

document.addEventListener('submit', async (e) => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  const kind = form.dataset.form;
  const data = new FormData(form);
  const text = String(data.get('text') || '').trim();

  switch (kind) {
    case 'add-todo': {
      if (!text) { window.alert('할 일을 적어 주세요.'); return; }
      const owner = String(data.get('owner') || 'park');
      const rawRepeat = String(data.get('repeat') || '');
      const pickedDays = rawRepeat.split(',').map((s) => s.trim())
        .filter((k) => DAY_KEYS.indexOf(k) >= 0);
      const days = TODO_DAY_ORDER.filter((k) => pickedDays.indexOf(k) >= 0);
      /* 요일을 고르는 중인데 아무 요일도 안 남았으면 저장하지 않고 안내합니다. */
      if (form.dataset.daypick === '1' && !days.length) {
        window.alert('요일을 하나 이상 골라 주세요.');
        return;
      }
      const repeat = rawRepeat === 'daily' ? 'daily' : days.join(',');
      const date = repeat ? '' : (String(data.get('date') || '').trim() || todayYmd());
      S.todos.push({
        id: uid('todo'), text, date,
        owner: MEMBERS[owner] ? owner : 'park',
        done: false, doneAt: null, repeat
      });
      closeModal();
      commit();
      break;
    }

    case 'add-letter': {
      const title = String(data.get('title') || '').trim();
      if (!title) { window.alert('가정통신문 제목을 적어 주세요.'); return; }
      const date = String(data.get('date') || '').trim() || todayYmd();
      const rawItems = String(data.get('items') || '');
      const items = rawItems.split(/[\n,·、]+/).map((s) => s.trim()).filter(Boolean)
        .map((s) => ({ id: uid('li'), text: s, done: false }));
      const btn = form.querySelector('button[type="submit"]');
      if (btn) { btn.disabled = true; btn.textContent = '저장 중…'; }
      /* 사진은 고른 장수만큼 모두 저장합니다(여러 장 선택). */
      const photoIds = [];
      let failedCount = 0;
      const failedNames = [];
      const input = form.querySelector('input[name="photo"]');
      const files = input && input.files ? Array.from(input.files) : [];
      for (let i = 0; i < files.length; i += 1) {
        try {
          const small = await shrinkImage(files[i]);
          const pid = await album.save({
            date,
            caption: '가정통신문_' + title,
            kind: 'letter',
            namePrefix: '가정통신문_',
            createdAt: new Date().toISOString(),
            uploadedBy: album.email || '',
            blob: small.blob,
            w: small.w,
            h: small.h,
            bytes: small.blob.size
          });
          photoIds.push(pid);
        } catch (err) {
          console.warn('[family] 가정통신문 사진을 저장하지 못했습니다.', err);
          failedCount += 1;
          failedNames.push(files[i].name || '사진');
        }
        if (btn && files.length > 1) btn.textContent = '사진 저장 중… ' + (i + 1) + '/' + files.length;
      }
      if (photoIds.length) {
        try { await refreshPhotos(); } catch (err) { /* 사진 목록은 다음에 다시 읽습니다. */ }
      }
      S.letters.push({
        id: uid('letter'),
        title,
        date,
        owner: 'yeju',
        photoId: photoIds[0] || '',
        photoIds,
        items,
        createdAt: new Date().toISOString()
      });
      closeModal();
      commit();
      if (failedCount) {
        window.alert(files.length + '장 중 ' + failedCount + '장은 저장하지 못했어요.'
          + (failedNames.length ? ' (' + failedNames.join(', ') + ')' : ''));
      }
      break;
    }

    case 'add-letter-item': {
      const l = (S.letters || []).find((x) => x.id === form.dataset.id);
      if (!l) { closeModal(); return; }
      if (!text) return;
      l.items = l.items || [];
      l.items.push({ id: uid('li'), text, done: false });
      form.reset();
      commit();
      break;
    }

    case 'add-notice': {
      if (!text) { window.alert('전달사항을 적어 주세요.'); return; }
      const owner = String(data.get('owner') || 'park');
      S.notices = S.notices || [];
      S.notices.push({
        id: uid('notice'),
        owner: MEMBERS[owner] ? owner : 'park',
        text,
        done: false,
        createdAt: new Date().toISOString()
      });
      closeModal();
      commit();
      break;
    }

    case 'save-event': {
      const title = String(data.get('title') || '').trim();
      const date = String(data.get('date') || '').trim();
      if (!title || !date) { window.alert('제목과 날짜를 넣어 주세요.'); return; }
      const type = String(data.get('type') || 'family');
      const yearly = !!form.querySelector('[name="yearly"]').checked;
      const memo = String(data.get('memo') || '').trim();
      const id = form.dataset.id;
      if (id) {
        const ev = S.events.find((x) => x.id === id);
        if (ev) Object.assign(ev, { title, date, type, yearly, memo });
      } else {
        S.events.push({ id: uid('ev'), title, date, type, yearly, memo });
      }
      closeModal();
      commit();
      break;
    }

    case 'save-place': {
      const name = String(data.get('name') || '').trim();
      if (!name) { window.alert('장소 이름을 골라 주세요.'); return; }
      const radiusRaw = Number(data.get('radius'));
      const radius = Math.max(40, Math.min(2000, isFinite(radiusRaw) && radiusRaw > 0 ? radiusRaw : YEJU_PLACE_RADIUS));
      const addr = String(data.get('addr') || '').trim();
      const btn = form.querySelector('button[type="submit"]');
      if (btn) { btn.disabled = true; btn.textContent = '위치 확인 중…'; }
      try {
        const pos = await geolocate();
        const places = yejuPlaces();
        const same = places.find((p) => p.name === name);
        const nowIso = new Date().toISOString();
        if (same) {
          same.lat = pos.lat;
          same.lng = pos.lng;
          same.radius = radius;
          same.addr = addr;
          same.updatedAt = nowIso;
        } else {
          places.push({
            id: uid('pl'), name, addr, lat: pos.lat, lng: pos.lng, radius,
            createdAt: nowIso, updatedAt: nowIso
          });
        }
        S.yeju.places = places;
        closeModal();
        commit();
        openLocPanel();
      } catch (err) {
        window.alert('위치를 받지 못했어요. 폰의 위치 권한을 확인한 뒤 다시 눌러 주세요.');
        if (btn) { btn.disabled = false; btn.textContent = '📍 현재 위치로 저장'; }
      }
      break;
    }

    case 'edit-place': {
      const p = yejuPlaces().find((x) => x.id === form.dataset.id);
      if (!p) { closeModal(); openLocPanel(); return; }
      const name = String(data.get('name') || '').trim();
      if (!name) { window.alert('장소 이름을 적어 주세요.'); return; }
      const radiusRaw = Number(data.get('radius'));
      p.name = name;
      p.addr = String(data.get('addr') || '').trim();
      p.radius = Math.max(40, Math.min(2000, isFinite(radiusRaw) && radiusRaw > 0 ? radiusRaw : YEJU_PLACE_RADIUS));
      p.updatedAt = new Date().toISOString();
      closeModal();
      commit();
      openLocPanel();
      break;
    }

    case 'save-school': {
      const day = form.dataset.day;
      const raw = String(data.get('subjects') || '');
      const list = raw.split(/[,·、\s]+/).map((s) => s.trim()).filter(Boolean);
      S.yeju.school[day] = list;
      closeModal();
      commit();
      break;
    }

    case 'save-periods': {
      /* 빈 칸은 그 교시가 없는 것으로 보고 걸러 냅니다. 모두 비면 저장하지 않습니다. */
      const modal = document.getElementById('modal') || document;
      const list = [...modal.querySelectorAll('.prow .ac_time')]
        .map((el) => String(el.value || '').trim()).filter(Boolean);
      if (!list.length) { window.alert('교시 시간을 하나 이상 적어 주세요.'); return; }
      S.yeju.periods = list;
      closeModal();
      commit();
      break;
    }

    case 'save-academy': {
      const day = form.dataset.day;
      const vehicle = String(data.get('vehicle') || '').trim();
      const modal = document.getElementById('modal') || document;
      const plan = [...modal.querySelectorAll('.acrow')].map((r) => {
        const t = (r.querySelector('.ac_time') || {}).value || '';
        const x = (r.querySelector('.ac_text') || {}).value || '';
        const tt = String(t).trim();
        const xx = String(x).trim();
        if (!tt && !xx) return '';
        return tt ? `${tt} ${xx}`.trim() : xx;
      }).filter(Boolean).join(' / ');
      S.yeju.academy = S.yeju.academy || [];
      const i = S.yeju.academy.findIndex((x) => x.day === day);
      if (!vehicle && !plan) {
        /* 둘 다 비우면 그 요일은 없는 것으로 */
        if (i >= 0) S.yeju.academy.splice(i, 1);
      } else if (i >= 0) {
        S.yeju.academy[i].vehicle = vehicle;
        S.yeju.academy[i].plan = plan;
      } else {
        S.yeju.academy.push({ day, vehicle, plan });
      }
      closeModal();
      commit();
      break;
    }

    case 'save-base-supply': {
      const day = form.dataset.day;
      const raw = String(data.get('items') || '');
      const list = raw.split(/[,·、\n]+/).map((s) => s.trim()).filter(Boolean);
      S.yeju.supplyBase[day] = list;
      closeModal();
      commit();
      break;
    }

    case 'add-hw': {
      const subject = String(data.get('subject') || '').trim();
      const due = String(data.get('due') || '').trim();
      if (!text) return;
      S.yeju.homework.push({ id: uid('hw'), subject, text, due, done: false });
      form.reset();
      form.querySelector('[name="due"]').value = todayYmd();
      commit();
      break;
    }

    case 'save-notice': {
      const n = (S.notices || []).find((x) => x.id === form.dataset.id);
      if (!n) { closeModal(); return; }
      if (!text) { window.alert('전달사항을 적어 주세요.'); return; }
      n.text = text;
      closeModal();
      commit();
      break;
    }

    case 'add-extra': {
      if (!text) return;
      const t = ui.supplyDate || todayYmd();
      S.yeju.supplyExtra[t] = S.yeju.supplyExtra[t] || [];
      S.yeju.supplyExtra[t].push({ id: uid('sp'), text, done: false });
      form.reset();
      commit();
      break;
    }

    case 'add-shop':
      if (!text) return;
      S.memos.shopping.push({ id: uid('shop'), text, done: false });
      form.reset();
      commit();
      break;

    case 'chat-send': {
      if (!text || chatSending) return;
      chatSending = true;
      const btn = form.querySelector('button[type="submit"]');
      if (btn) { btn.disabled = true; btn.textContent = '보내는 중'; }
      try {
        await sendChatMessage(text);
        form.reset();
        autoGrowChatInput();
        const input = form.querySelector('textarea');
        if (input) input.focus();
      } catch (err) {
        if (!(err && err.message === 'not-signed-in')) {
          window.alert('메시지를 보내지 못했어요. ' + (err && err.message ? err.message : '다시 해 주세요.'));
        }
      } finally {
        chatSending = false;
        if (btn) { btn.disabled = false; btn.textContent = '보내기'; }
      }
      break;
    }

    case 'add-note': {
      if (!text) return;
      S.memos.notes.push({ id: uid('note'), text, author: ui.author, at: new Date().toISOString() });
      form.reset();
      commit();
      break;
    }

    case 'save-album-setup': {
      const url = String(data.get('url') || '').trim();
      const token = String(data.get('token') || '').trim();
      const bad = albumUrlError(url);
      if (bad) { window.alert(bad); return; }
      if (!token) {
        window.alert('가족 암호를 넣어 주세요. 앱스 스크립트 Code.gs 의 SETTINGS.TOKEN 과 같은 값이어야 합니다.');
        return;
      }
      saveScriptConfig({ url, token });
      await switchAlbumStore();
      closeModal();
      if (albumError) {
        window.alert('설정을 저장했지만 연결을 확인하지 못했어요.\n' + albumError);
      } else {
        window.alert('가족 앨범에 연결했어요. 사진 ' + PHOTOS.length + '장을 보고 있습니다.');
      }
      break;
    }

    case 'upload-photos': {
      const files = ui.uploadFiles || [];
      if (!files.length) { closeModal(); return; }
      if (ui.uploading) return;
      const caption = String(data.get('caption') || '').trim();
      const date = String(data.get('date') || '').trim() || todayYmd();
      const btn = form.querySelector('button[type="submit"]');
      ui.uploading = true;
      if (btn) { btn.disabled = true; btn.textContent = '올리는 중…'; }
      let okCount = 0;
      const failed = [];
      for (let i = 0; i < files.length; i += 1) {
        try {
          const small = await shrinkImage(files[i]);
          await album.save({
            date,
            caption,
            createdAt: new Date().toISOString(),
            uploadedBy: album.email || '',
            blob: small.blob,
            w: small.w,
            h: small.h,
            bytes: small.blob.size
          });
          okCount += 1;
        } catch (err) {
          console.warn('[family] 사진을 올리지 못했습니다.', err);
          failed.push(files[i].name || '사진');
        }
        if (btn) btn.textContent = '올리는 중… ' + (i + 1) + '/' + files.length;
      }
      ui.uploading = false;
      ui.uploadFiles = null;
      await refreshPhotos();
      closeModal();
      const input = document.getElementById('photoInput');
      if (input) input.value = '';
      render();
      if (failed.length) {
        window.alert('사진 ' + failed.length + '장을 올리지 못했어요. (' + failed.join(', ') + ')');
      }
      break;
    }

    case 'save-photo-meta': {
      const pid = form.dataset.id;
      const p = PHOTOS.find((x) => x.id === pid);
      if (!p) { closeModal(); return; }
      const caption = String(data.get('caption') || '').trim();
      const date = String(data.get('date') || '').trim() || p.date || todayYmd();
      try {
        await album.save(Object.assign({}, p, { caption, date }));
        await refreshPhotos();
        closeModal();
        const idx = PHOTOS.findIndex((x) => x.id === pid);
        if (idx >= 0 && ui.photoIndex >= 0) {
          ui.photoIndex = idx;
          renderViewer();
        }
        render();
      } catch (err) {
        window.alert('사진 설명을 고치지 못했어요. ' + (err && err.message ? err.message : ''));
      }
      break;
    }

    default:
      break;
  }
});

document.getElementById('tabbar').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (b) goTab(b.dataset.tab);
});

/* 화면 위 채팅 알림 배너 — 누르면 채팅 탭으로, ✕를 누르면 닫기 */
const chatToastEl = document.getElementById('chatToast');
if (chatToastEl) {
  chatToastEl.addEventListener('click', (e) => {
    if (e.target.closest('[data-act="chat-toast-close"]')) { hideChatToast(); return; }
    hideChatToast();
    goTab('chat');
  });
}

/* 넓은 화면의 왼쪽 세로 메뉴 */
const sidebarEl = document.getElementById('sidebar');
if (sidebarEl) {
  sidebarEl.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-tab]');
    if (b && !b.hidden) goTab(b.dataset.tab);
  });
}

window.addEventListener('hashchange', () => {
  const tab = location.hash.replace('#', '');
  if (tab === 'hanja' || tab === 'english') {
    if (ui.tab !== 'study' || ui.studyTab !== tab) { ui.studyTab = tab; goTab('study'); }
    return;
  }
  if (TABS.indexOf(tab) >= 0 && tab !== ui.tab) goTab(tab);
});

/* 사진 고르기 · 크게 보기 좌우 넘기기 */
const photoInputEl = document.getElementById('photoInput');
if (photoInputEl) {
  photoInputEl.addEventListener('change', () => {
    const files = Array.from(photoInputEl.files || []);
    if (!files.length) return;
    openUploadModal(files);
  });
}

let viewerTouchX = null;
const viewerStageEl = document.getElementById('viewerStage');
if (viewerStageEl) {
  viewerStageEl.addEventListener('touchstart', (e) => {
    viewerTouchX = e.touches && e.touches[0] ? e.touches[0].clientX : null;
  }, { passive: true });
  viewerStageEl.addEventListener('touchend', (e) => {
    if (viewerTouchX == null) return;
    const endX = e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientX : viewerTouchX;
    const dx = endX - viewerTouchX;
    viewerTouchX = null;
    if (Math.abs(dx) > 40) movePhoto(dx > 0 ? -1 : 1);
  }, { passive: true });
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!document.getElementById('viewer').hidden) closeViewer();
    else if (!document.getElementById('modal').hidden) closeModal();
    else if (!document.getElementById('dayPopup').hidden) baCloseDayPopup();
  }
});

/* ===================== 로그인 화면 (파이어베이스 모드) ===================== */

function showGate(kind, email) {
  const gate = document.getElementById('gate');
  const title = document.getElementById('gateTitle');
  const text = document.getElementById('gateText');
  const btn = document.getElementById('gateBtn');
  const out = document.getElementById('gateOut');
  gate.hidden = false;

  if (kind === 'signin') {
    title.textContent = '예주 스케줄';
    text.textContent = '가족 셋이 함께 보는 앱입니다. 허용된 구글 계정으로 들어와 주세요.';
    if (store.redirectError) {
      text.textContent = '구글 로그인에서 돌아오지 못했어요. (' + store.redirectError + ')';
    }
    btn.hidden = false;
    btn.textContent = '구글 계정으로 들어가기';
    btn.onclick = async () => {
      btn.disabled = true;
      try {
        await store.signIn();
      } catch (err) {
        text.textContent = '로그인이 끝나지 않았어요. 다시 눌러 주세요. (' + (store.authError || '') + ')';
      } finally {
        btn.disabled = false;
      }
    };
    out.hidden = true;
  } else {
    title.textContent = '이 계정은 쓸 수 없어요';
    text.textContent = (email || '지금 계정') + ' 은(는) 가족 앱에 허용된 계정이 아닙니다. 병수 님·정진주 님·예주 계정 중 하나로 들어와 주세요.';
    btn.hidden = true;
    out.hidden = false;
    out.onclick = async () => {
      await store.signOut();
    };
  }
}

function hideGate() {
  document.getElementById('gate').hidden = true;
}

/* ===================== 시작 ===================== */

async function loadAndRender() {
  let raw = null;
  try {
    raw = await store.load();
  } catch (err) {
    console.warn('[family] 저장된 내용을 불러오지 못했습니다.', err);
  }
  S = withDefaults(raw);
  /* 메모의 옛 ‘전달 사항’을 홈 전달사항으로 옮겼다면 그 결과를 바로 저장합니다(한 번만). */
  if (raw && raw.memos && Array.isArray(raw.memos.notes) && raw.memos.notes.length) store.save(S);
  /* 예주 ‘매일’ 목록을 할 일(S.todos)로 합쳤다면 그 결과를 바로 저장합니다(한 번만 — 다음 실행에서 또 옮기지 않게). */
  if (raw && raw.yeju && Array.isArray(raw.yeju.daily) && raw.yeju.daily.length && !raw.yeju.dailyMerged) store.save(S);
  if (!ui.supplyDate) ui.supplyDate = todayYmd();
  store.subscribe((st) => {
    S = withDefaults(st);
    render();
  });
  startChat();
  startFamilySync();
  render();
}

async function boot() {
  /* 기능 스위치가 꺼진 화면은 메뉴·탭에서 숨깁니다(코드는 그대로). */
  document.querySelectorAll('[data-feature="album"]').forEach((el) => { el.hidden = !FEATURES.album; });
  const hash = location.hash.replace('#', '');
  if (hash === 'hanja' || hash === 'english') { ui.tab = 'study'; ui.studyTab = hash; }
  else if (TABS.indexOf(hash) >= 0) ui.tab = hash;
  if (ui.tab === 'album' && !FEATURES.album) ui.tab = 'home';
  if (ui.tab === 'events' && !FEATURES.events) ui.tab = 'home';

  const info = await store.init();
  const bar = document.getElementById('previewBar');
  if (info.mode === 'preview') {
    bar.hidden = false;
    bar.textContent = '미리보기 모드 · 이 기기에만 저장됩니다';
  } else {
    bar.hidden = true;
  }

  if (info.mode === 'firebase') {
    store.onAuth(async (user) => {
      if (!user) {
        showGate('signin');
        return;
      }
      if (!store.emailAllowed(user.email)) {
        showGate('denied', user.email);
        return;
      }
      hideGate();
      if (!S) await loadAndRender();
    });
  } else {
    await loadAndRender();
  }

  /* 사진 저장소(이 기기 또는 가족 드라이브)를 먼저 열어 둡니다. */
  try {
    await album.init();
  } catch (err) {
    albumError = err && err.message ? err.message : String(err);
    console.warn('[family] 사진 저장소를 열지 못했습니다.', err);
  }
  if (album.mode === 'drive' && !album.connected) {
    render();
  } else {
    await refreshPhotos();
    render();
  }

  // 날짜가 바뀌면 화면을 새로 그립니다.
  setInterval(() => {
    if (S && todayYmd() !== ui.dayStamp) {
      if (ui.supplyDate === ui.dayStamp) ui.supplyDate = todayYmd();
      updateDayStamp();
      render();
    }
  }, 30000);

  // 1분마다 예주 오늘 타임라인의 진행 막대·현재 시각을 새로 그립니다(모달이 열려 있으면 건너뜀).
  setInterval(refreshYejuTimelines, 60000);
  // 앱이 화면에 보이는 동안 1분마다 위치를 올릴 때인지 봅니다 — 실제 위치 요청은 2분에 한 번(예주 계정만, 실패해도 조용히).
  setInterval(() => {
    if (document.visibilityState === 'visible') maybeReportYejuLocation();
  }, 60000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      refreshYejuTimelines();
      maybeReportYejuLocation();
    }
  });

  window.addEventListener('pagehide', () => store.flush());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') store.flush();
  });

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

boot();
