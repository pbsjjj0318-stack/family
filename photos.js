/* 사진 저장소 한 겹 — 지금 쓰는 기본값은 이 기기의 IndexedDB 입니다.
   (사진은 용량이 커서 localStorage 에는 담을 수 없습니다.)
   가족이 함께 보는 저장은 같은 인터페이스의 drive.js(구글 드라이브)가 맡습니다.
   drive-config.js 값이 채워지면 app.js 가 드라이브 쪽을 골라 쓰고, 화면 코드는 그대로입니다.
     init()            저장소 열기
     list()            사진 목록(날짜 내림차순, 같은 날은 올린 순서 내림차순)
     get(id)           사진 한 장
     save(photo)       사진 저장(같은 id 면 덮어쓰기), 저장한 id 를 돌려줍니다
     remove(id)        사진 지우기
 *   사진 레코드: { id, date:'YYYY-MM-DD', caption, kind, createdAt(ISO), uploadedBy, blob(JPEG), w, h, bytes } */

const DB_NAME = 'dj-family-photos';
const DB_VERSION = 1;
const STORE = 'photos';

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('이 브라우저에서는 사진을 저장할 수 없습니다.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const os = db.createObjectStore(STORE, { keyPath: 'id' });
        os.createIndex('date', 'date', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('사진 저장소를 열지 못했습니다.'));
    req.onblocked = () => reject(new Error('사진 저장소를 여는 중입니다. 앱을 다시 열어 주세요.'));
  });
  return dbPromise;
}

function sortPhotos(list) {
  return list.sort((a, b) => {
    const byDate = String(b.date || '').localeCompare(String(a.date || ''));
    if (byDate !== 0) return byDate;
    return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('사진 저장소 작업이 끝마쳐지지 않았습니다.'));
    tx.onabort = () => reject(tx.error || new Error('사진 저장소 작업이 취소되었습니다.'));
  });
}

export class PhotoStore {
  constructor() {
    this.mode = 'indexeddb';
    this.ready = false;
  }

  async init() {
    this._db = await openDb();
    this.ready = true;
    return { mode: this.mode };
  }

  async list() {
    if (!this._db) await this.init();
    const tx = this._db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAll();
    const rows = await new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error || new Error('사진 목록을 읽지 못했습니다.'));
    });
    return sortPhotos(rows);
  }

  async get(id) {
    if (!this._db) await this.init();
    const tx = this._db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(id);
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error || new Error('사진을 읽지 못했습니다.'));
    });
  }

  async save(photo) {
    if (!photo) throw new Error('사진 정보가 없습니다.');
    if (!photo.id) photo.id = 'ph-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    if (!this._db) await this.init();
    const tx = this._db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put({
      id: photo.id,
      date: photo.date || '',
      caption: photo.caption || '',
      kind: photo.kind || '',
      createdAt: photo.createdAt || new Date().toISOString(),
      uploadedBy: photo.uploadedBy || '',
      blob: photo.blob,
      w: photo.w || 0,
      h: photo.h || 0,
      bytes: photo.bytes || (photo.blob ? photo.blob.size : 0)
    });
    await txDone(tx);
    return photo.id;
  }

  async remove(id) {
    if (!this._db) await this.init();
    const tx = this._db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    await txDone(tx);
  }
}
