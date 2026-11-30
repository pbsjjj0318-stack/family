/* 사진 저장소 한 겹 — 구글 드라이브 판.
   photos.js(이 기기 IndexedDB)와 같은 인터페이스를 씁니다: init / list / get / save / remove
   화면(app.js)은 어느 쪽인지 몰라도 되고, drive-config.js 값이 채워지면 이쪽이 쓰입니다.

   - 로그인: 브라우저에서 Google Identity Services 의 토큰 클라이언트로 받습니다.
     받은 토큰은 메모리에만 두고 저장하지 않습니다(세션마다 새로 받음). 만료되면 다시 받습니다.
   - 업로드: POST https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart
       축소한 JPEG + name(예: 2026-12-01_1830_예주생일.jpg) + parents:[FOLDER_ID]
       + appProperties(캡션 · 날짜 · 올린 사람 이메일)
   - 목록: GET https://www.googleapis.com/drive/v3/files?q='FOLDER_ID' in parents and trashed=false ...
       썸네일은 thumbnailLink, 크게 보기는 alt=media 로 원본 JPEG 를 받아 씁니다.
   - 삭제: 파일을 완전히 지우지 않고 휴지통으로 보냅니다(PATCH trashed=true). */

const GIS_SRC = 'https://accounts.google.com/gsi/client';
const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD = 'https://www.googleapis.com/upload/drive/v3';

let gisPromise = null;

function loadGis() {
  if (typeof window === 'undefined') return Promise.reject(new Error('브라우저에서만 쓸 수 있습니다.'));
  if (window.google && window.google.accounts && window.google.accounts.oauth2) return Promise.resolve();
  if (gisPromise) return gisPromise;
  gisPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = GIS_SRC;
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => {
      gisPromise = null;
      reject(new Error('구글 로그인 스크립트를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.'));
    };
    document.head.appendChild(s);
  });
  return gisPromise;
}

export function readDriveConfig() {
  const c = (typeof window !== 'undefined' && window.DRIVE_CONFIG) || {};
  const clientId = String(c.CLIENT_ID || '').trim();
  const folderId = String(c.FOLDER_ID || '').trim();
  const scope = String(c.SCOPE || '').trim() || 'https://www.googleapis.com/auth/drive';
  return { clientId, folderId, scope, configured: !!(clientId && folderId) };
}

function sizedThumb(link, size) {
  if (!link) return '';
  return String(link).replace(/=[swh]\d+[^=]*$/, '=s' + size);
}

function safeFileName(photo) {
  const date = photo.date || new Date().toISOString().slice(0, 10);
  const t = new Date(photo.createdAt || Date.now());
  const hhmm = String(t.getHours()).padStart(2, '0') + String(t.getMinutes()).padStart(2, '0');
  const cap = String(photo.caption || '').replace(/[\\/:*?"<>|\r\n\t]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30);
  return date + '_' + hhmm + (cap ? '_' + cap : '') + '.jpg';
}

function byDateDesc(a, b) {
  const d = String(b.date || '').localeCompare(String(a.date || ''));
  if (d !== 0) return d;
  return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
}

export class DrivePhotoStore {
  constructor(config) {
    const c = config || readDriveConfig();
    this.clientId = c.clientId;
    this.folderId = c.folderId;
    this.scope = c.scope;
    this.mode = 'drive';
    this.ready = false;
    this.connected = false;
    this.email = '';
    this.lastError = '';
    this._token = '';
    this._tokenExpiry = 0;
    this._blobs = new Map();
  }

  async init() {
    this.ready = true;
    return { mode: this.mode };
  }

  /* ---------- 로그인 ---------- */

  _requestToken() {
    return new Promise((resolve, reject) => {
      let settled = false;
      const done = (fn, value) => {
        if (settled) return;
        settled = true;
        fn(value);
      };
      loadGis().then(() => {
        const oauth2 = window.google && window.google.accounts && window.google.accounts.oauth2;
        if (!oauth2 || !oauth2.initTokenClient) {
          done(reject, new Error('구글 로그인을 쓸 수 없습니다.'));
          return;
        }
        let client;
        try {
          client = oauth2.initTokenClient({
            client_id: this.clientId,
            scope: this.scope,
            callback: (resp) => {
              if (resp && resp.access_token) {
                this._token = resp.access_token;
                this._tokenExpiry = Date.now() + ((Number(resp.expires_in) || 3600) - 60) * 1000;
                this.connected = true;
                this.lastError = '';
                this._loadProfile();
                done(resolve, this._token);
              } else {
                done(reject, new Error('드라이브 연결이 끝나지 않았습니다. 다시 눌러 주세요.'));
              }
            },
            error_callback: (err) => {
              const msg = (err && (err.message || err.type)) || '';
              done(reject, new Error(msg
                ? '드라이브 연결이 취소되었거나 막혔습니다. (' + msg + ')'
                : '드라이브 연결이 취소되었습니다.'));
            }
          });
        } catch (err) {
          done(reject, err);
          return;
        }
        try {
          client.requestAccessToken({ prompt: '' });
        } catch (err) {
          done(reject, err);
        }
      }).catch((err) => done(reject, err));
    });
  }

  async connect() {
    try {
      await this._requestToken();
      return true;
    } catch (err) {
      this.lastError = err && err.message ? err.message : String(err);
      this.connected = false;
      return false;
    }
  }

  async _loadProfile() {
    try {
      const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: 'Bearer ' + this._token }
      });
      if (!res.ok) return;
      const u = await res.json();
      this.email = u && u.email ? u.email : '';
    } catch (err) {
      /* 올린 사람 이메일은 참고용이라 실패해도 넘어갑니다. */
    }
  }

  /* ---------- 드라이브 호출 ---------- */

  async _fetch(url, opts, retry) {
    if (!this._token || Date.now() > this._tokenExpiry) {
      const ok = await this.connect();
      if (!ok) throw new Error(this.lastError || '드라이브 연결이 필요합니다.');
    }
    const options = Object.assign({}, opts);
    options.headers = Object.assign({}, (opts && opts.headers) || {}, {
      Authorization: 'Bearer ' + this._token
    });
    const res = await fetch(url, options);
    if (res.status === 401 && retry !== false) {
      this._token = '';
      this.connected = false;
      const ok = await this.connect();
      if (!ok) throw new Error(this.lastError || '드라이브 연결이 끝나지 않았습니다.');
      return this._fetch(url, opts, false);
    }
    return res;
  }

  _toPhoto(f) {
    const ap = (f && f.appProperties) || {};
    const created = f.createdTime || new Date().toISOString();
    const media = f.imageMediaMetadata || {};
    return {
      id: f.id,
      name: f.name || '',
      date: ap.date || String(created).slice(0, 10),
      caption: ap.caption || '',
      uploadedBy: ap.uploadedBy || '',
      createdAt: created,
      w: media.width || 0,
      h: media.height || 0,
      bytes: Number(f.size || 0),
      thumbUrl: sizedThumb(f.thumbnailLink, 480),
      drive: true
    };
  }

  async list() {
    if (!this.connected) throw new Error('드라이브 연결이 필요합니다.');
    const fields = 'files(id,name,createdTime,size,thumbnailLink,imageMediaMetadata(width,height),appProperties),nextPageToken';
    const out = [];
    let pageToken = '';
    let guard = 0;
    do {
      const params = new URLSearchParams({
        q: "'" + this.folderId + "' in parents and trashed = false and mimeType contains 'image/'",
        fields,
        orderBy: 'createdTime desc',
        pageSize: '200'
      });
      if (pageToken) params.set('pageToken', pageToken);
      const res = await this._fetch(DRIVE_API + '/files?' + params.toString());
      if (!res.ok) throw new Error('드라이브 사진 목록을 받지 못했습니다. (' + res.status + ')');
      const data = await res.json();
      (data.files || []).forEach((f) => out.push(this._toPhoto(f)));
      pageToken = data.nextPageToken || '';
    } while (pageToken && guard++ < 20);
    out.sort(byDateDesc);
    return out;
  }

  async get(id) {
    const hit = this._blobs.get(id);
    if (hit) return { id, blob: hit };
    const res = await this._fetch(DRIVE_API + '/files/' + encodeURIComponent(id) + '?alt=media');
    if (!res.ok) throw new Error('드라이브에서 사진을 받지 못했습니다. (' + res.status + ')');
    const blob = await res.blob();
    this._blobs.set(id, blob);
    return { id, blob };
  }

  async save(photo) {
    if (!photo) throw new Error('사진 정보가 없습니다.');
    const appProperties = {};
    const caption = String(photo.caption || '');
    const date = String(photo.date || '');
    const by = String(photo.uploadedBy || this.email || '');
    if (caption) appProperties.caption = caption;
    if (date) appProperties.date = date;
    if (by) appProperties.uploadedBy = by;

    /* 이미 있는 사진의 설명·날짜 고치기 */
    if (photo.id && !photo.blob) {
      const body = { name: photo.name || safeFileName(photo), appProperties };
      const res = await this._fetch(DRIVE_API + '/files/' + encodeURIComponent(photo.id), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
        body: JSON.stringify(body)
      });
      if (!res.ok) throw new Error('사진 설명을 고치지 못했습니다. (' + res.status + ')');
      const data = await res.json().catch(() => ({}));
      return data.id || photo.id;
    }

    if (!photo.blob) throw new Error('올릴 사진이 없습니다.');

    /* 새 사진 올리기 (multipart) */
    const boundary = 'djfamily' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const meta = {
      name: safeFileName(photo),
      parents: [this.folderId],
      appProperties
    };
    const body = new Blob([
      '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',
      JSON.stringify(meta),
      '\r\n--' + boundary + '\r\nContent-Type: image/jpeg\r\n\r\n',
      photo.blob,
      '\r\n--' + boundary + '--\r\n'
    ], { type: 'multipart/related' });

    const url = DRIVE_UPLOAD + '/files?uploadType=multipart' +
      '&fields=' + encodeURIComponent('id,name,createdTime,size,thumbnailLink,imageMediaMetadata(width,height),appProperties');
    const res = await this._fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'multipart/related; boundary=' + boundary },
      body
    });
    if (!res.ok) throw new Error('드라이브에 사진을 올리지 못했습니다. (' + res.status + ')');
    const data = await res.json();
    if (photo.blob) this._blobs.set(data.id, photo.blob);
    return data.id;
  }

  async remove(id) {
    const res = await this._fetch(DRIVE_API + '/files/' + encodeURIComponent(id), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify({ trashed: true })
    });
    if (!res.ok) throw new Error('사진을 지우지 못했습니다. (' + res.status + ')');
    this._blobs.delete(id);
  }
}
