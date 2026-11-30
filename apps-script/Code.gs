/**
 * 우리 가족 앨범 — 구글 앱스 스크립트(GApps Script) 웹 앱
 * ======================================================
 * 가족 앱(https://pbsjjj0318-stack.github.io/family/)의 앨범 사진을
 * 구글 드라이브 폴더 하나에 모아 두고, 가족 셋이 같은 사진을 보게 해 줍니다.
 * 클라우드 콘솔·OAuth 클라이언트 없이, 이 스크립트 하나로 동작합니다.
 *
 * ── 붙여넣은 뒤 할 일은 딱 두 가지 ──────────────────────────────
 *   1) 아래 SETTINGS.TOKEN 따옴표 안에 '가족 암호'를 붙여넣기
 *      (가족 앱 앨범 탭 → '가족 앨범 연결 설정' → '새 암호 만들기' → 복사)
 *   2) 저장(디스크 아이콘) → 배포 > 새 배포 > 웹 앱
 *      실행 계정: 나 / 액세스 권한: 모든 사용자 → 배포 → 웹 앱 URL 복사
 *
 * ── 이 스크립트가 하는 일 (모두 토큰 확인 후에만) ────────────────
 *   GET  ?token=..&action=ping            → 연결 확인
 *   GET  ?token=..&action=list            → 사진 목록(JSON)
 *   GET  ?token=..&action=image&id=..     → 사진 한 장(base64)
 *   GET  ?token=..&action=images&ids=a,b  → 사진 여러 장(base64)
 *   POST  {token, action:'save', ...}     → 사진 저장
 *   POST  {token, action:'update', ...}   → 설명·날짜 고치기
 *   POST  {token, action:'delete', id}    → 휴지통으로 보내기
 *
 * 사진의 설명·날짜·올린이는 파일 설명(description)에 JSON 으로 적어 둡니다.
 * 그래서 목록을 다시 읽으면 캡션·날짜가 그대로 돌아옵니다.
 *
 * 주의: 액세스 권한을 '모든 사용자'로 배포하면, 이 웹 앱 주소와 암호를 아는
 * 사람은 누구나 사진을 보고 올릴 수 있습니다. 암호를 길게 하고 가족 밖으로
 * 주소를 공유하지 마세요. (자세한 내용은 SETUP-APPS-SCRIPT.md)
 */

/* ===== 여기만 고치면 됩니다 ===== */
var SETTINGS = {
  // 가족 앱에서 만든 '가족 암호'를 이 따옴표 안에 붙여넣으세요. 예: 'k7Qm...'
  // 비워 두면 아무 요청도 받지 않습니다(안전한 기본값).
  TOKEN: '',

  // 사진을 모아 둘 드라이브 폴더 ID. '우리 가족 앨범' 폴더입니다.
  // (다른 폴더로 옮기려면 폴더 주소의 /folders/ 뒤 문자열로 바꾸세요.)
  FOLDER_ID: '1xUT15kvi06XsGTIJVzgvBgmbD8w8FGQd'
};

var VERSION = '1';

/* ===== 설정 읽기 =====
   스크립트 속성(프로젝트 설정 > 스크립트 속성)에 TOKEN / FOLDER_ID 가 있으면
   그 값을 먼저 씁니다. 없으면 위 SETTINGS 값을 씁니다. */
function readConfig_() {
  var props = PropertiesService.getScriptProperties();
  var token = String(props.getProperty('TOKEN') || SETTINGS.TOKEN || '').replace(/^\s+|\s+$/g, '');
  var folderId = String(props.getProperty('FOLDER_ID') || SETTINGS.FOLDER_ID || '').replace(/^\s+|\s+$/g, '');
  return { token: token, folderId: folderId };
}

/* ===== 응답 만들기 =====
   callback 이 붙어 오면 JSONP(스크립트 태그로 읽는 방식)로 감싸 돌려줍니다.
   가족 앱은 github.io 에서 열리므로, 이렇게 해야 브라우저가 응답을 읽을 수 있습니다. */
/* JSONP 콜백 이름은 글자·숫자·_ $. 만 남깁니다(주소에 이상한 값이 들어와도 그대로 되돌려 쓰지 않도록). */
function safeCallback_(cb) {
  var s = String(cb || '').replace(/[^A-Za-z0-9_$.]/g, '').slice(0, 60);
  return s;
}

function output_(obj, callback) {
  var text = JSON.stringify(obj);
  var cb = safeCallback_(callback);
  if (cb) {
    return ContentService
      .createTextOutput(cb + '(' + text + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService
    .createTextOutput(text)
    .setMimeType(ContentService.MimeType.JSON);
}

function fail_(message, callback) {
  return output_({ ok: false, error: String(message || '알 수 없는 오류') }, callback);
}

/* ===== GET ===== */
function doGet(e) {
  var p = (e && e.parameter) || {};
  var cb = p.callback || '';
  try {
    var cfg = readConfig_();
    if (!cfg.token) {
      return fail_('스크립트에 가족 암호가 없습니다. Code.gs 위쪽 SETTINGS.TOKEN 에 암호를 붙여넣고 다시 배포해 주세요.', cb);
    }
    if (String(p.token || '') !== cfg.token) {
      return fail_('가족 암호가 맞지 않습니다.', cb);
    }

    var action = String(p.action || 'list');
    if (action === 'ping') {
      var folder = null;
      var folderName = '';
      try {
        folder = DriveApp.getFolderById(cfg.folderId);
        folderName = folder.getName();
      } catch (err) {
        return fail_('드라이브 폴더를 열지 못했습니다. FOLDER_ID 와 폴더 접근 권한을 확인해 주세요. (' + err + ')', cb);
      }
      return output_({ ok: true, version: VERSION, folder: folderName }, cb);
    }
    if (action === 'list') {
      return output_({ ok: true, photos: listPhotos_(cfg) }, cb);
    }
    if (action === 'image') {
      return output_(readImage_(cfg, String(p.id || '')), cb);
    }
    if (action === 'images') {
      var ids = String(p.ids || '').split(',');
      var list = [];
      for (var i = 0; i < ids.length && i < 8; i++) {
        var id = String(ids[i] || '').replace(/^\s+|\s+$/g, '');
        if (!id) continue;
        var one = readImage_(cfg, id);
        if (one.ok) list.push(one);
      }
      return output_({ ok: true, images: list }, cb);
    }
    return fail_('모르는 요청입니다: ' + action, cb);
  } catch (err) {
    return fail_(err && err.message ? err.message : err, cb);
  }
}

/* ===== POST =====
   가족 앱은 본문을 text/plain 으로 보냅니다(브라우저 사전 확인 요청을 피하려고).
   e.postData.contents 에 JSON 문자열이 그대로 들어옵니다. */
function doPost(e) {
  var out;
  try {
    var body = parseBody_(e);
    var cfg = readConfig_();
    if (!cfg.token) {
      return fail_('스크립트에 가족 암호가 없습니다. Code.gs 위쪽 SETTINGS.TOKEN 에 암호를 붙여넣고 다시 배포해 주세요.');
    }
    if (String(body.token || '') !== cfg.token) {
      return fail_('가족 암호가 맞지 않습니다.');
    }
    var action = String(body.action || 'save');
    if (action === 'save') out = savePhoto_(cfg, body);
    else if (action === 'update') out = updatePhoto_(cfg, body);
    else if (action === 'delete') out = deletePhoto_(cfg, body);
    else return fail_('모르는 요청입니다: ' + action);
  } catch (err) {
    out = { ok: false, error: err && err.message ? err.message : String(err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function parseBody_(e) {
  if (!e) return {};
  var raw = e.postData && e.postData.contents ? String(e.postData.contents) : '';
  if (!raw) return e.parameter || {};
  var head = raw.replace(/^\s+/, '').charAt(0);
  if (head === '{') return JSON.parse(raw);
  /* form 형식(payload=...)으로 왔을 때도 받아 줍니다. */
  var payload = '';
  if (e.parameter && e.parameter.payload) payload = String(e.parameter.payload);
  else if (raw.indexOf('payload=') === 0) payload = raw.slice(8);
  if (payload) {
    try {
      return JSON.parse(payload);
    } catch (err) {
      return JSON.parse(decodeURIComponent(payload.replace(/\+/g, ' ')));
    }
  }
  return e.parameter || {};
}

/* ===== 사진 다루기 ===== */

function folder_(cfg) {
  if (!cfg.folderId) throw new Error('FOLDER_ID 가 비어 있습니다.');
  return DriveApp.getFolderById(cfg.folderId);
}

function readMeta_(file) {
  var meta = {};
  var d = '';
  try { d = String(file.getDescription() || ''); } catch (err) { d = ''; }
  if (d) {
    try { meta = JSON.parse(d) || {}; } catch (err) { meta = {}; }
  }
  return meta;
}

function ymd_(date) {
  try {
    return Utilities.formatDate(date, Session.getScriptTimeZone() || 'Asia/Seoul', 'yyyy-MM-dd');
  } catch (err) {
    return '';
  }
}

function photoFrom_(file, meta) {
  var m = meta || readMeta_(file);
  var created = file.getDateCreated();
  var size = 0;
  try { size = file.getSize(); } catch (err) { size = 0; }
  return {
    id: file.getId(),
    name: file.getName(),
    caption: m.caption || '',
    date: m.date || ymd_(created),
    uploadedBy: m.uploadedBy || '',
    w: Number(m.w) || 0,
    h: Number(m.h) || 0,
    bytes: size,
    createdAt: created.toISOString(),
    clientId: m.clientId || ''
  };
}

function listPhotos_(cfg) {
  var folder = folder_(cfg);
  var files = folder.getFiles();
  var out = [];
  var guard = 0;
  while (files.hasNext() && guard < 3000) {
    guard++;
    var f = files.next();
    var mime = '';
    try { mime = String(f.getMimeType() || ''); } catch (err) { mime = ''; }
    if (mime.indexOf('image/') !== 0) continue;
    out.push(photoFrom_(f));
  }
  out.sort(function (a, b) {
    var byDate = String(b.date || '').localeCompare(String(a.date || ''));
    if (byDate !== 0) return byDate;
    return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  });
  return out;
}

function readImage_(cfg, id) {
  if (!id) return { ok: false, error: '사진 id 가 없습니다.' };
  var file;
  try {
    file = DriveApp.getFileById(id);
  } catch (err) {
    return { ok: false, id: id, error: '사진을 찾지 못했습니다. (지웠거나 권한이 없습니다.)' };
  }
  var blob = file.getBlob();
  return {
    ok: true,
    id: id,
    mimeType: blob.getContentType() || 'image/jpeg',
    data: Utilities.base64Encode(blob.getBytes())
  };
}

function cleanName_(name) {
  var n = String(name || '').replace(/[\\\/:*?"<>|\r\n\t]/g, ' ').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
  if (!n) n = 'photo-' + new Date().getTime() + '.jpg';
  if (n.length > 90) n = n.slice(0, 90);
  return n;
}

function savePhoto_(cfg, body) {
  var folder = folder_(cfg);
  var data = String(body.dataBase64 || '');
  if (!data) throw new Error('사진 데이터가 없습니다.');
  data = data.replace(/^data:[^,]*,/, '');
  var mime = String(body.mimeType || 'image/jpeg');
  var name = cleanName_(body.name);
  var blob = Utilities.newBlob(Utilities.base64Decode(data), mime, name);
  var file = folder.createFile(blob);

  var meta = {
    v: 1,
    caption: String(body.caption || '').slice(0, 300),
    date: String(body.date || ''),
    uploadedBy: String(body.uploadedBy || '').slice(0, 120),
    w: Number(body.w) || 0,
    h: Number(body.h) || 0,
    clientId: String(body.clientId || '').slice(0, 60)
  };
  file.setDescription(JSON.stringify(meta));
  return { ok: true, photo: photoFrom_(file, meta) };
}

function updatePhoto_(cfg, body) {
  var id = String(body.id || '');
  if (!id) throw new Error('사진 id 가 없습니다.');
  var file = DriveApp.getFileById(id);
  var meta = readMeta_(file);
  if (body.caption != null) meta.caption = String(body.caption || '').slice(0, 300);
  if (body.date != null) meta.date = String(body.date || '');
  meta.v = 1;
  file.setDescription(JSON.stringify(meta));
  if (body.name) file.setName(cleanName_(body.name));
  return { ok: true, photo: photoFrom_(file, meta) };
}

function deletePhoto_(cfg, body) {
  var id = String(body.id || '');
  if (!id) throw new Error('사진 id 가 없습니다.');
  var file = DriveApp.getFileById(id);
  file.setTrashed(true);   // 완전 삭제하지 않고 휴지통으로(30일 뒤 자동 정리)
  return { ok: true, id: id };
}

/* ===== 손으로 확인해 볼 때 쓰는 함수 =====
   편집기 위쪽 함수 선택에서 checkAlbum 을 골라 실행하면, 폴더와 사진 수를
   실행 로그에 찍어 줍니다. (배포 전에 설정이 맞는지 확인용) */
function checkAlbum() {
  var cfg = readConfig_();
  Logger.log('TOKEN: ' + (cfg.token ? '설정됨(' + cfg.token.length + '자)' : '비어 있음'));
  Logger.log('FOLDER_ID: ' + cfg.folderId);
  if (!cfg.token) {
    Logger.log('→ 가족 앱에서 만든 암호를 SETTINGS.TOKEN 에 붙여넣어 주세요.');
    return;
  }
  try {
    var folder = DriveApp.getFolderById(cfg.folderId);
    Logger.log('폴더 이름: ' + folder.getName());
    Logger.log('사진 수: ' + listPhotos_(cfg).length);
  } catch (err) {
    Logger.log('폴더를 열지 못했습니다: ' + err);
  }
}
