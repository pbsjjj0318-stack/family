/* 사진 저장 한 겹 — 구글 앱스 스크립트 웹 앱 판.
   photos.js(이 기기 IndexedDB)·drive.js(드라이브 직접)와 같은 인터페이스입니다:
     init / list / get / save / remove   (+ imageUrls: 그리드 썸네일용 여러 장 한 번에)
   화면(app.js)은 어느 저장소인지 몰라도 되고, 설정(주소·암호)이 있으면 이쪽이 쓰입니다.

   왜 이렇게 했나:
   - 가족 앱은 github.io 에서 열리고, 앱스 스크립트 웹 앱은 다른 출처(script.google.com)라
     브라우저가 응답 헤더(CORS)를 주지 않습니다. 그래서 읽기는 JSONP(스크립트 태그 + callback)
     로 받고, 되면 fetch 로도 한 번 더 시도합니다.
   - 쓰기(POST)는 본문을 text/plain 으로 보내 사전 확인 요청(OPTIONS)을 피합니다.
     이때 응답 본문을 읽지 못하는 경우가 있어, 보낸 뒤 목록을 다시 읽어 실제로 저장됐는지
     확인합니다(_waitFor). 그래서 화면에 "올렸다"고 말하기 전에 근거가 있습니다.

   사진은 앱에서 긴 변 1080px·JPEG 0.8 로 줄인 것을 그대로 올립니다. 서버(앱스 스크립트)는
   파일 설명(description)에 캡션·날짜·올린이를 JSON 으로 적어 두고, 목록에서 되돌려 줍니다. */

const CONFIG_KEY = 'dj-family-album';
const TOKEN_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const BATCH = 3;          /* 한 번에 받아 오는 사진 수(그리드) */
const CALL_TIMEOUT = 25000;

/* ---------- 설정 읽기/쓰기 ---------- */

function normalizeUrl(u) {
  return String(u || '').trim().replace(/[?#].*$/, '');
}

export function albumUrlError(url) {
  const s = normalizeUrl(url);
  if (!s) return '웹 앱 주소를 넣어 주세요.';
  if (!/^https:\/\//i.test(s)) return '주소는 https:// 로 시작해야 합니다.';
  if (/\/dev$/.test(s)) return '주소 끝이 /dev 입니다. 배포 화면에 있는 웹 앱 주소(/exec)를 복사해 주세요.';
  if (/script\.google\.com/.test(s) && !/\/macros\/s\/[^/]+\/exec$/.test(s)) {
    return '가족 앨범 주소는 …/macros/s/…/exec 형태입니다. 배포 화면의 웹 앱 주소를 복사해 주세요.';
  }
  if (!/\/exec$/.test(s)) return '주소 끝이 /exec 인지 확인해 주세요.';
  return '';
}

export function readStoredConfig() {
  try {
    const raw = window.localStorage.getItem(CONFIG_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw) || {};
    const url = normalizeUrl(o.url);
    const token = String(o.token || '').trim();
    if (!url && !token) return null;
    return { url, token };
  } catch (err) {
    return null;
  }
}

export function saveScriptConfig(cfg) {
  const url = normalizeUrl(cfg && cfg.url);
  const token = String((cfg && cfg.token) || '').trim();
  try {
    window.localStorage.setItem(CONFIG_KEY, JSON.stringify({ url, token }));
  } catch (err) {
    /* 저장 공간이 막힌 브라우저에서는 이번 실행에서만 쓰입니다. */
  }
  return { url, token };
}

export function clearScriptConfig() {
  try {
    window.localStorage.removeItem(CONFIG_KEY);
  } catch (err) {
    /* 무시 */
  }
}

/* 이 폰에 저장한 값 → 없으면 album-config.js 값 → 둘 다 없으면 로컬 모드 */
export function readScriptConfig() {
  const fileCfg = (typeof window !== 'undefined' && window.ALBUM_CONFIG) || {};
  const stored = readStoredConfig();
  const url = normalizeUrl((stored && stored.url) || fileCfg.SCRIPT_URL || '');
  const token = String((stored && stored.token) || fileCfg.TOKEN || '').trim();
  return { url, token, configured: !!(url && token), fromFile: !stored && !!(fileCfg.SCRIPT_URL && fileCfg.TOKEN) };
}

export function newToken() {
  const bytes = new Uint8Array(24);
  if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) out += TOKEN_ALPHABET.charAt(bytes[i] % TOKEN_ALPHABET.length);
  return out;
}

/* ---------- 작은 도구 ---------- */

function msg(err) {
  if (!err) return '알 수 없는 문제가 생겼습니다.';
  return err.message ? err.message : String(err);
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function byDateDesc(a, b) {
  const d = String(b.date || '').localeCompare(String(a.date || ''));
  if (d !== 0) return d;
  return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
}

function safeFileName(photo) {
  const prefix = String(photo.namePrefix || '');   /* 가정통신문 사진이면 ‘가정통신문_’ */
  const date = photo.date || new Date().toISOString().slice(0, 10);
  const t = new Date(photo.createdAt || Date.now());
  const hhmm = String(t.getHours()).padStart(2, '0') + String(t.getMinutes()).padStart(2, '0');
  const cap = String(photo.caption || '').replace(/[\\/:*?"<>|\r\n\t]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30);
  return prefix + date + '_' + hhmm + (cap ? '_' + cap : '') + '.jpg';
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const s = String(reader.result || '');
      const comma = s.indexOf(',');
      resolve(comma >= 0 ? s.slice(comma + 1) : s);
    };
    reader.onerror = () => reject(new Error('사진을 읽지 못했습니다.'));
    reader.readAsDataURL(blob);
  });
}

function dataUriToBlob(uri) {
  const s = String(uri || '');
  const comma = s.indexOf(',');
  const head = s.slice(0, comma);
  const mime = (head.match(/data:([^;]+)/) || [])[1] || 'image/jpeg';
  const bin = atob(s.slice(comma + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function check_(data) {
  if (!data || typeof data !== 'object') throw new Error('가족 앨범 서버 응답을 알아보지 못했습니다.');
  if (data.ok === false) throw new Error(data.error || '가족 앨범 서버가 요청을 거부했습니다.');
  return data;
}

function connectHint(err) {
  const base = msg(err);
  return base + ' — 앱스 스크립트 배포의 액세스 권한이 ‘모든 사용자’인지, 주소가 /exec 로 끝나는지 확인해 주세요.';
}

/* ---------- 통신 ---------- */

/* JSONP: <script src=주소?callback=함수이름> 으로 받습니다(다른 출처라도 읽을 수 있음). */
let cbSeq = 0;
function jsonp(url, params, timeoutMs) {
  return new Promise((resolve, reject) => {
    cbSeq += 1;
    const name = '__famAlbumCb' + cbSeq + '_' + Date.now().toString(36);
    const script = document.createElement('script');
    script.async = true;
    let done = false;
    let timer = null;
    const finish = (err, data) => {
      if (done) return;
      done = true;
      if (timer) clearTimeout(timer);
      try { delete window[name]; } catch (e) { window[name] = undefined; }
      if (script.parentNode) script.parentNode.removeChild(script);
      if (err) reject(err); else resolve(data);
    };
    timer = setTimeout(() => finish(new Error('가족 앨범이 응답하지 않습니다.')), timeoutMs || CALL_TIMEOUT);
    window[name] = (data) => finish(null, data);
    script.onerror = () => finish(new Error('가족 앨범 주소에 연결하지 못했습니다.'));
    const qs = new URLSearchParams(Object.assign({}, params, { callback: name, _t: String(Date.now()) }));
    script.src = url + (url.indexOf('?') >= 0 ? '&' : '?') + qs.toString();
    document.head.appendChild(script);
  });
}

export class ScriptPhotoStore {
  constructor(config) {
    const c = config || readScriptConfig();
    this.url = normalizeUrl(c.url);
    this.token = String(c.token || '').trim();
    this.mode = 'script';
    this.ready = false;
    this.connected = !!(this.url && this.token);
    this.email = '';
    this.lastError = '';
    this._transport = '';
    this._urls = new Map();
    this._blobs = new Map();
  }

  async init() {
    this.ready = true;
    return { mode: this.mode };
  }

  /* 연결 확인 — 주소·암호가 맞는지, 폴더가 열리는지 */
  async ping() {
    const data = await this._get({ action: 'ping' });
    this.connected = true;
    this.lastError = '';
    return data;
  }

  async connect() {
    try {
      await this.ping();
      return true;
    } catch (err) {
      this.connected = false;
      this.lastError = connectHint(err);
      return false;
    }
  }

  /* ---------- 읽기 ---------- */

  async _get(params) {
    if (!this.url) throw new Error('가족 앨범 주소가 없습니다.');
    if (!this.token) throw new Error('가족 앨범 암호가 없습니다.');
    const full = Object.assign({}, params, { token: this.token });

    if (this._transport !== 'fetch') {
      let data = null;
      let linkErr = null;
      try {
        data = await jsonp(this.url, full, CALL_TIMEOUT);
      } catch (err) {
        linkErr = err;
      }
      if (!linkErr) {
        this._transport = 'jsonp';
        return check_(data);   /* 서버가 거부한 경우(암호 오류 등)는 그대로 알립니다. */
      }
      if (this._transport === 'jsonp') throw new Error(connectHint(linkErr));
      /* 아직 어떤 방식도 통한 적이 없으면 fetch 로 한 번 더 시도합니다. */
    }

    const qs = new URLSearchParams(Object.assign({}, full, { _t: String(Date.now()) }));
    let res;
    try {
      res = await fetch(this.url + (this.url.indexOf('?') >= 0 ? '&' : '?') + qs.toString(), { method: 'GET', cache: 'no-store' });
    } catch (err) {
      throw new Error(connectHint(err));
    }
    if (!res.ok) throw new Error('가족 앨범 서버가 응답하지 않습니다. (' + res.status + ')');
    let data;
    try {
      data = await res.json();
    } catch (err) {
      throw new Error('가족 앨범 서버 응답을 읽지 못했습니다.');
    }
    this._transport = 'fetch';
    return check_(data);
  }

  _toPhoto(p) {
    const id = String(p.id || '');
    return {
      id,
      name: p.name || '',
      date: p.date || String(p.createdAt || '').slice(0, 10),
      caption: p.caption || '',
      uploadedBy: p.uploadedBy || '',
      createdAt: p.createdAt || '',
      w: Number(p.w) || 0,
      h: Number(p.h) || 0,
      bytes: Number(p.bytes) || 0,
      clientId: p.clientId || '',
      thumbUrl: this._urls.get(id) || '',
      remote: true
    };
  }

  async list() {
    const data = await this._get({ action: 'list' });
    const rows = (data.photos || []).map((p) => this._toPhoto(p));
    rows.sort(byDateDesc);
    return rows;
  }

  async get(id) {
    const cached = this._blobs.get(id);
    if (cached) return { id, blob: cached };
    const uri = this._urls.get(id);
    if (uri) {
      const blob = dataUriToBlob(uri);
      this._blobs.set(id, blob);
      return { id, blob };
    }
    const data = await this._get({ action: 'image', id });
    if (!data.data) throw new Error('사진을 받지 못했습니다.');
    const made = 'data:' + (data.mimeType || 'image/jpeg') + ';base64,' + data.data;
    this._urls.set(id, made);
    const blob = dataUriToBlob(made);
    this._blobs.set(id, blob);
    return { id, blob };
  }

  /* 그리드 썸네일용: 여러 장을 한 번에 받아 data URI 로 돌려줍니다. */
  async imageUrls(ids) {
    const need = [];
    (ids || []).forEach((id) => {
      if (id && !this._urls.has(id) && need.indexOf(id) < 0) need.push(id);
    });
    for (let i = 0; i < need.length; i += BATCH) {
      const chunk = need.slice(i, i + BATCH);
      try {
        const data = await this._get({ action: 'images', ids: chunk.join(',') });
        (data.images || []).forEach((img) => {
          if (img && img.ok && img.data) {
            this._urls.set(String(img.id), 'data:' + (img.mimeType || 'image/jpeg') + ';base64,' + img.data);
          }
        });
      } catch (err) {
        console.warn('[family] 앨범 사진을 받지 못했습니다.', err);
        break;
      }
    }
    return (ids || []).map((id) => this._urls.get(id) || '');
  }

  /* ---------- 쓰기 ---------- */

  /* POST 는 응답 본문을 읽지 못할 수 있어(다른 출처) 성공/실패를 돌려주지 않을 수 있습니다.
     돌려주는 값: 파싱된 응답(성공) 또는 null(보냈는지 확인 필요) */
  async _post(body) {
    const payload = JSON.stringify(Object.assign({}, body, { token: this.token }));
    let res = null;
    try {
      res = await fetch(this.url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: payload,
        redirect: 'follow'
      });
    } catch (err) {
      return null;  /* 보냈을 수도 있어 호출한 쪽에서 목록으로 확인합니다. */
    }
    if (!res || !res.ok) return null;
    let data = null;
    try {
      data = await res.json();
    } catch (err) {
      return null;
    }
    return check_(data);
  }

  async save(photo) {
    if (!photo) throw new Error('사진 정보가 없습니다.');
    const caption = String(photo.caption || '');
    const date = String(photo.date || '');

    /* 이미 있는 사진의 설명·날짜 고치기 */
    if (photo.id && !photo.blob) {
      const done = await this._post({ action: 'update', id: photo.id, caption, date });
      if (done && done.ok) return photo.id;
      const rows = await this.list();   /* 여기서 실패하면 그 오류를 그대로 보여 줍니다. */
      const hit = rows.find((r) => r.id === photo.id);
      if (hit && String(hit.caption || '') === caption && String(hit.date || '') === date) return photo.id;
      throw new Error('사진 설명을 고쳤는지 확인하지 못했습니다. 잠시 뒤 앨범을 다시 열어 봐 주세요.');
    }

    if (!photo.blob) throw new Error('올릴 사진이 없습니다.');
    const dataBase64 = await blobToBase64(photo.blob);
    const clientId = photo.clientId || ('ph-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
    const name = safeFileName(photo);
    const done = await this._post({
      action: 'save',
      name,
      mimeType: photo.blob.type || 'image/jpeg',
      dataBase64,
      caption,
      date,
      uploadedBy: String(photo.uploadedBy || this.email || ''),
      w: Number(photo.w) || 0,
      h: Number(photo.h) || 0,
      clientId
    });
    if (done && done.ok && done.photo && done.photo.id) return done.photo.id;

    /* 응답을 못 읽었을 때: 실제로 저장됐는지 목록에서 찾아봅니다. */
    const found = await this._waitFor(clientId, name);
    if (found) return found.id;
    throw new Error('사진을 올렸는지 확인하지 못했습니다. 인터넷 연결과 가족 앨범 설정을 확인한 뒤 앨범을 다시 열어 봐 주세요.');
  }

  async _waitFor(clientId, name) {
    let lastErr = null;
    for (let i = 0; i < 3; i += 1) {
      await delay(i === 0 ? 700 : 1500);
      try {
        const rows = await this.list();
        const hit = rows.find((r) => (clientId && r.clientId === clientId) || (name && r.name === name));
        if (hit) return hit;
      } catch (err) {
        lastErr = err;
      }
    }
    if (lastErr) throw lastErr;   /* 목록 자체를 못 읽으면 그 이유를 알려 줍니다. */
    return null;
  }

  async remove(id) {
    const done = await this._post({ action: 'delete', id });
    this._urls.delete(id);
    this._blobs.delete(id);
    if (done && done.ok) return;
    const rows = await this.list();
    if (!rows.some((r) => r.id === id)) return;   /* 목록에서 사라졌으면 지워진 것 */
    throw new Error('사진을 지웠는지 확인하지 못했습니다. 잠시 뒤 앨범을 다시 열어 봐 주세요.');
  }
}
