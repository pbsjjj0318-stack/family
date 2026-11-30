import { FamilyStore } from './store.js?v=1';
import { seedState } from './seed.js?v=1';
import { PhotoStore } from './photos.js?v=1';
import { DrivePhotoStore, readDriveConfig } from './drive.js?v=1';
import {
  ScriptPhotoStore, readScriptConfig, saveScriptConfig, clearScriptConfig, newToken, albumUrlError
} from './script-photos.js?v=1';

/* ===================== 기본 값 ===================== */

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DAY_LABEL = { mon: '월요일', tue: '화요일', wed: '수요일', thu: '목요일', fri: '금요일', sat: '토요일', sun: '일요일' };
const TYPE_LABEL = { birthday: '생일', anniversary: '기념일', family: '가족 행사' };
const SCHOOL_DAYS = ['mon', 'tue', 'wed', 'thu', 'fri'];
const WHO = { park: '병수', mom: '엄마', yeju: '예주' };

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
const ui = {
  tab: 'home',
  yejuTab: 'school',
  dailyDate: null,
  supplyDate: null,
  author: 'park',
  dayStamp: null,
  photoIndex: -1,
  uploadFiles: null,
  uploading: false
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
  if (!raw || typeof raw !== 'object') return d;
  const st = Object.assign({}, d, raw);
  st.yeju = Object.assign({}, d.yeju, raw.yeju || {});
  st.memos = Object.assign({}, d.memos, raw.memos || {});
  if (!Array.isArray(st.todos)) st.todos = [];
  if (!Array.isArray(st.events)) st.events = [];
  ['school', 'periods', 'academy', 'homework', 'daily', 'dailyDone', 'supplyBase', 'supplyDone', 'supplyExtra'].forEach((k) => {
    if (st.yeju[k] == null) st.yeju[k] = d.yeju[k];
  });
  if (!Array.isArray(st.memos.shopping)) st.memos.shopping = [];
  if (!Array.isArray(st.memos.notes)) st.memos.notes = [];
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
  revokePhotoUrls();
  const now = new Date();
  document.getElementById('topToday').textContent = fmtMonthDayWeek(now);
  const subs = {
    home: '오늘 할 일과 다가오는 일정',
    events: '생일 · 기념일 · 가족 행사',
    yeju: '예주 학교 · 학원 · 숙제 · 준비물',
    album: '가족 사진 모아 보기',
    memo: '장보기 목록과 전달 사항'
  };
  document.getElementById('topSub').textContent = subs[ui.tab] || '';
  document.querySelectorAll('#tabbar button').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === ui.tab);
  });
  ['home', 'events', 'yeju', 'album', 'memo'].forEach((k) => {
    document.getElementById('view' + k.charAt(0).toUpperCase() + k.slice(1)).hidden = ui.tab !== k;
  });
  if (ui.tab === 'home') renderHome();
  if (ui.tab === 'events') renderEvents();
  if (ui.tab === 'yeju') renderYeju();
  if (ui.tab === 'album') renderAlbum();
  if (ui.tab === 'memo') renderMemo();
  if (ui.tab === 'album' || ui.tab === 'home') loadAlbumThumbs().catch(() => {});
  updateDayStamp();
}

function updateDayStamp() {
  ui.dayStamp = todayYmd();
}

function renderHome() {
  const t = todayYmd();
  const todos = S.todos.filter((x) => x.date === t);
  const done = todos.filter((x) => x.done).length;
  const soon = upcomingEvents(60).slice(0, 4);

  const todoRows = todos.length
    ? todos.map((x) => `
      <div class="checkrow${x.done ? ' done' : ''}">
        <button type="button" class="chk${x.done ? ' on' : ''}" data-act="toggle-todo" data-id="${esc(x.id)}" aria-pressed="${x.done ? 'true' : 'false'}" aria-label="완료 표시">✓</button>
        <span class="txt">${esc(x.text)}</span>
        <button type="button" class="xbtn" data-act="del-todo" data-id="${esc(x.id)}" aria-label="삭제">✕</button>
      </div>`).join('')
    : '<div class="empty">오늘 할 일이 아직 없어요.<br>아래에 하나 적어 보세요.</div>';

  const evRows = soon.length
    ? soon.map((r) => `
      <div class="evrow" data-act="open-event-edit" data-id="${esc(r.ev.id)}" role="button" tabindex="0">
        <div class="evwhen"><div class="d">${fmtMonthDay(r.date)}</div><div class="w">${WEEK[r.date.getDay()]}요일</div></div>
        <div class="evmiddle">
          <div class="evtitle">${esc(r.ev.title)}</div>
          <div class="evmeta"><span class="badge ${r.ev.type}">${TYPE_LABEL[r.ev.type] || '일정'}</span>${ddayBadge(r.days)}</div>
          ${r.ev.memo ? '<p class="evmemo">' + esc(r.ev.memo) + '</p>' : ''}
        </div>
        <div class="evright"><span class="xbtn" aria-hidden="true">✎</span></div>
      </div>`).join('')
    : '<div class="empty">앞으로 60일 안에 잡힌 가족 일정이 없어요.<br>생일이나 기념일을 넣어 두면 여기에 뜹니다.</div>';

  const y = yejuToday(t);
  const yejuRows = `
    <div class="yrow"><span class="k">준비물</span><span class="v">${y.supply}</span></div>
    <div class="yrow"><span class="k">숙제</span><span class="v">${y.homework}</span></div>
    <div class="yrow"><span class="k">오늘 일정</span><span class="v">${y.academy}</span></div>`;

  document.getElementById('viewHome').innerHTML = `
    <div class="sectionhead"><h2>오늘 해야 할 일<span class="count">${done}/${todos.length}</span></h2></div>
    <div class="card pad0">${todoRows}</div>
    <form data-form="add-todo" autocomplete="off">
      <div class="addrow">
        <input type="text" name="text" placeholder="할 일 적기 (예: 은행 들르기)" enterkeyhint="done">
        <button type="submit" class="btn primary">추가</button>
      </div>
    </form>

    <div class="sectionhead"><h2>다가오는 가족 일정</h2><button type="button" class="more" data-act="go-tab" data-tab="events">전체 보기 ›</button></div>
    <div class="card pad0">${evRows}</div>

    <div class="sectionhead"><h2>예주 오늘</h2><button type="button" class="more" data-act="go-yeju">열기 ›</button></div>
    <div class="card"><div class="yejubox">${yejuRows}</div></div>
    ${recentAlbumHtml()}
    <p class="footnote">${store.mode === 'preview'
      ? '지금은 <b>미리보기 모드</b>라 이 폰에만 저장됩니다. 가족 셋이 함께 보려면 파이어베이스 연결이 필요해요(README · SETUP-FIREBASE.md).'
      : '가족 셋이 같은 내용을 함께 보고 있어요.'}</p>
  `;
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
  const academy = aca
    ? '차량 ' + esc(aca.vehicle) + ' · ' + esc(aca.plan)
    : (key === 'sun' ? '오늘은 일요일이라 학교·학원 없어요' : '학원 일정이 없어요');
  return { supply, homework, academy };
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
    ['daily', '매일'],
    ['supply', '준비물']
  ];
  let html = '<div class="subnav">' + tabs.map(([k, label]) =>
    `<button type="button" data-act="yeju-tab" data-key="${k}" class="${ui.yejuTab === k ? 'on' : ''}">${label}</button>`).join('') + '</div>';
  if (ui.yejuTab === 'school') html += yejuSchoolHtml();
  if (ui.yejuTab === 'academy') html += yejuAcademyHtml();
  if (ui.yejuTab === 'homework') html += yejuHomeworkHtml();
  if (ui.yejuTab === 'daily') html += yejuDailyHtml();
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
  html += '<div class="card"><div class="label" style="font-size:14.5px;font-weight:800;color:var(--muted)">교시 시간</div>' +
    '<p class="periods">' + (S.yeju.periods || []).map((p, i) => (i + 1) + '교시 ' + esc(p)).join('<br>') + '</p></div>';
  html += '<p class="footnote">편집을 누르면 그 요일 과목을 쉼표나 띄어쓰기로 나눠 고칠 수 있어요. 1교시부터 차례로 들어갑니다.</p>';
  return html;
}

function yejuAcademyHtml() {
  let html = '';
  const list = S.yeju.academy || [];
  for (const key of ['mon', 'tue', 'wed', 'thu', 'fri', 'sat']) {
    const a = list.find((x) => x.day === key);
    if (!a) continue;
    html += `
      <div class="card academyday">
        <div class="ahead">
          <div class="dayname">${DAY_LABEL[key]}</div>
          <span class="veh">차량 ${esc(a.vehicle)}</span>
        </div>
        <p class="plan">${esc(a.plan)}</p>
      </div>`;
  }
  html += '<p class="footnote">‘차량’은 학원 차를 타는 시간이에요. 확인이 필요한 부분은 README에 적어 두었습니다.</p>';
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
      <div style="font-size:17px;font-weight:800">오늘까지 할 숙제 <span style="color:var(--blue)">${leftToday}개</span></div>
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

function yejuDailyHtml() {
  const t = ui.dailyDate || todayYmd();
  const done = S.yeju.dailyDone[t] || {};
  const items = S.yeju.daily;
  const rows = items.length
    ? items.map((it) => `
      <div class="checkrow${done[it.id] ? ' done' : ''}">
        <button type="button" class="chk${done[it.id] ? ' on' : ''}" data-act="toggle-daily" data-id="${esc(it.id)}" aria-pressed="${done[it.id] ? 'true' : 'false'}" aria-label="완료 표시">✓</button>
        <span class="txt">${esc(it.text)}</span>
        <button type="button" class="xbtn" data-act="del-daily-item" data-id="${esc(it.id)}" aria-label="목록에서 빼기">✕</button>
      </div>`).join('')
    : '<div class="empty">매일 하는 일을 하나 넣어 두세요.<br>넣은 항목은 날짜마다 새로 체크합니다.</div>';

  return `
    ${dateStepperHtml(t, 'daily-prev', 'daily-next', 'daily-today')}
    <div class="card pad0">${rows}</div>
    <form data-form="add-daily" class="addrow" autocomplete="off">
      <input type="text" name="text" placeholder="매일 할 일 추가 (예: 일기 쓰기)" enterkeyhint="done">
      <button type="submit" class="btn primary">추가</button>
    </form>
    <p class="footnote">날짜가 바뀌면 체크가 새로 시작됩니다. ✕는 그 항목을 목록에서 뺍니다.</p>`;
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
      <h2 style="font-size:19px">${DAY_LABEL[key]} 기본 준비물</h2>
      <button type="button" class="btn sm ghost" data-act="edit-base-supply" data-day="${key}">기본 준비물 편집</button>
    </div>
    <div class="card pad0">${baseRows}</div>
    <div class="sectionhead"><h2 style="font-size:19px">이날 추가로 챙길 것</h2></div>
    <div class="card pad0">${extraRows || '<div class="empty">추가한 것이 없어요.</div>'}</div>
    <form data-form="add-extra" class="addrow" autocomplete="off">
      <input type="text" name="text" placeholder="예: 도서관 책, 우산" enterkeyhint="done">
      <button type="submit" class="btn primary">추가</button>
    </form>
    <p class="footnote">기본 준비물은 요일마다 정해 두고, 그날만 필요한 것은 ‘추가’로 넣습니다. 체크는 날짜별로 따로 남습니다.</p>`;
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

  const notes = S.memos.notes.slice().reverse();
  const noteRows = notes.length
    ? notes.map((n) => `
      <div class="note">
        <div class="notehead">
          <span class="who ${esc(n.author || 'park')}">${esc(WHO[n.author] || n.author || '가족')}</span>
          <span class="when">${esc(fmtTime(n.at))}</span>
          <span style="flex:1"></span>
          <button type="button" class="xbtn" data-act="del-note" data-id="${esc(n.id)}" aria-label="삭제">✕</button>
        </div>
        <p class="notetext">${esc(n.text)}</p>
      </div>`).join('')
    : '<div class="empty">아직 남긴 말이 없어요.<br>“우유 사 와” 같은 짧은 전달 사항을 남겨 보세요.</div>';

  const authorBar = ['park', 'mom', 'yeju'].map((k) =>
    `<button type="button" class="${ui.author === k ? 'on' : ''}" data-act="pick-author" data-who="${k}">${WHO[k]}</button>`).join('');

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
    <form data-form="add-note" class="card" autocomplete="off">
      <div class="authorbar">${authorBar}</div>
      <textarea name="text" placeholder="가족에게 남길 말 (예: 오늘 저녁 7시에 도착해요)"></textarea>
      <div class="addrow">
        <button type="submit" class="btn primary block">남기기</button>
      </div>
    </form>
    <div class="card pad0">${noteRows}</div>
    <p class="footnote">글을 남길 때 누가 쓰는지 골라 주세요. 가족이 함께 보면 이름이 함께 뜹니다.</p>`;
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
  const src = thumbSrc(p);
  const inner = src
    ? `<img src="${esc(src)}" alt="${alt}" loading="lazy">`
    : '<span class="phloading">불러오는 중</span>';
  const pending = src ? '' : ` data-photo="${esc(p.id)}"`;
  return `<button type="button" class="thumb" data-act="open-photo" data-id="${esc(p.id)}"${pending} aria-label="${alt}">${inner}${cap}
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
  if (!PHOTOS.length) return '';
  const picks = PHOTOS.slice(0, 3);
  return `
    <div class="sectionhead"><h2>최근 앨범</h2><button type="button" class="more" data-act="go-album">전체 보기 ›</button></div>
    <div class="card">
      <div class="recentgrid">${picks.map((p) => photoTileHtml(p)).join('')}</div>
    </div>`;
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

function goTab(tab) {
  if (!['home', 'events', 'yeju', 'album', 'memo'].includes(tab)) tab = 'home';
  ui.tab = tab;
  if (location.hash.replace('#', '') !== tab) {
    try { history.replaceState(null, '', '#' + tab); } catch (err) { /* 무시 */ }
  }
  window.scrollTo(0, 0);
  render();
}

function shiftDate(field, delta) {
  const cur = ui[field] || todayYmd();
  const d = parseYmd(cur);
  d.setDate(d.getDate() + delta);
  ui[field] = ymd(d);
  render();
}

function toggleTodo(id) {
  const x = S.todos.find((v) => v.id === id && v.date === todayYmd());
  if (!x) return;
  x.done = !x.done;
  x.doneAt = x.done ? new Date().toISOString() : null;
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

/* ===================== 모달 ===================== */

function openModal(title, bodyHtml) {
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = bodyHtml;
  document.getElementById('modal').hidden = false;
  document.body.style.overflow = 'hidden';
}
function closeModal() {
  document.getElementById('modal').hidden = true;
  document.getElementById('modalBody').innerHTML = '';
  document.body.style.overflow = '';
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
    case 'go-tab':
      goTab(el.dataset.tab);
      break;
    case 'go-yeju':
      ui.yejuTab = 'school';
      goTab('yeju');
      break;
    case 'go-album':
      goTab('album');
      break;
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
    case 'edit-base-supply':
      openBaseSupplyModal(el.dataset.day);
      break;
    case 'toggle-hw': {
      const h = S.yeju.homework.find((x) => x.id === id);
      if (h) { h.done = !h.done; commit(); }
      break;
    }
    case 'del-hw':
      S.yeju.homework = S.yeju.homework.filter((x) => x.id !== id);
      commit();
      break;
    case 'daily-prev':
      shiftDate('dailyDate', -1);
      break;
    case 'daily-next':
      shiftDate('dailyDate', 1);
      break;
    case 'daily-today':
      ui.dailyDate = todayYmd();
      render();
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
    case 'toggle-daily': {
      const t = ui.dailyDate || todayYmd();
      S.yeju.dailyDone[t] = S.yeju.dailyDone[t] || {};
      S.yeju.dailyDone[t][id] = !S.yeju.dailyDone[t][id];
      commit();
      break;
    }
    case 'del-daily-item': {
      const it = S.yeju.daily.find((x) => x.id === id);
      if (it && window.confirm('매일 할 일에서 ‘' + it.text + '’을(를) 뺄까요?')) {
        S.yeju.daily = S.yeju.daily.filter((x) => x.id !== id);
        commit();
      }
      break;
    }
    case 'toggle-base': {
      const t = ui.supplyDate || todayYmd();
      const key = 'b:' + el.dataset.name;
      S.yeju.supplyDone[t] = S.yeju.supplyDone[t] || {};
      S.yeju.supplyDone[t][key] = !S.yeju.supplyDone[t][key];
      commit();
      break;
    }
    case 'toggle-extra': {
      const t = ui.supplyDate || todayYmd();
      const it = (S.yeju.supplyExtra[t] || []).find((x) => x.id === id);
      if (it) { it.done = !it.done; commit(); }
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
    case 'add-todo':
      if (!text) return;
      S.todos.push({ id: uid('todo'), text, date: todayYmd(), done: false, doneAt: null });
      form.reset();
      commit();
      break;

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

    case 'save-school': {
      const day = form.dataset.day;
      const raw = String(data.get('subjects') || '');
      const list = raw.split(/[,·、\s]+/).map((s) => s.trim()).filter(Boolean);
      S.yeju.school[day] = list;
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

    case 'add-daily':
      if (!text) return;
      S.yeju.daily.push({ id: uid('d'), text });
      form.reset();
      commit();
      break;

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

window.addEventListener('hashchange', () => {
  const tab = location.hash.replace('#', '');
  if (['home', 'events', 'yeju', 'album', 'memo'].includes(tab) && tab !== ui.tab) goTab(tab);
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
    title.textContent = '우리 가족';
    text.textContent = '가족 셋이 함께 보는 앱입니다. 허용된 구글 계정으로 들어와 주세요.';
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
    text.textContent = (email || '지금 계정') + ' 은(는) 가족 앱에 허용된 계정이 아닙니다. 병수 님·아내분·예주 계정 중 하나로 들어와 주세요.';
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
  if (!ui.dailyDate) ui.dailyDate = todayYmd();
  if (!ui.supplyDate) ui.supplyDate = todayYmd();
  store.subscribe((st) => {
    S = withDefaults(st);
    render();
  });
  render();
}

async function boot() {
  const hash = location.hash.replace('#', '');
  if (['home', 'events', 'yeju', 'album', 'memo'].includes(hash)) ui.tab = hash;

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
      if (ui.dailyDate === ui.dayStamp) ui.dailyDate = todayYmd();
      if (ui.supplyDate === ui.dayStamp) ui.supplyDate = todayYmd();
      updateDayStamp();
      render();
    }
  }, 30000);

  window.addEventListener('pagehide', () => store.flush());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') store.flush();
  });

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

boot();
