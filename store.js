/* 저장소 한 겹.
   - 미리보기 모드(기본): 이 기기의 localStorage 에만 저장합니다. 설정이 비어 있어도 앱이 바로 동작합니다.
   - 파이어베이스 모드: firebase-config.js 에 프로젝트 설정을 넣으면 Google 로그인 + Firestore 문서
     하나(families/main)에 전체 상태를 JSON 으로 저장하고, onSnapshot 으로 실시간 동기화합니다.
   두 모드 모두 같은 인터페이스를 씁니다: init() / load() / save(state) / subscribe(cb)
   (파이어베이스 모드에서만 onAuth(cb) / signIn() / signOut() 이 쓰입니다.) */

const LS_KEY = 'dj-family-v1';
const CHAT_KEY = 'dj-family-chat-v1';   /* 미리보기 모드 채팅 — 이 기기에만 */
const CHAT_MAX = 400;                   /* 문서가 너무 커지지 않게 남겨 두는 메시지 수 */
const CHAT_READ_KEY = 'dj-family-chatread-v1';  /* 미리보기 모드 — 사람별 마지막으로 읽은 시각 { park: ms, ... } */
const YEJU_LOC_KEY = 'dj-family-yeju-loc-v1';   /* 미리보기 모드 — 예주 폰 위치 { lat, lng, accuracy, at } */
const FB_VERSION = '10.12.2';

export class FamilyStore {
  constructor(config) {
    this.config = config || {};
    this.mode = 'preview';
    this.ready = false;
    this._saveTimer = null;
    this._pending = null;
    this._lastPayload = null;
    this._subscribers = new Set();
    this._authSubscribers = new Set();
    this._unsubSnapshot = null;
    this._unsubChat = null;
    this._chatRaw = {};
    this._chatCbs = new Set();
    this._chatStorageHandler = null;
    this._chatReadRaw = {};
    this._chatReadCbs = new Set();
    this._yejuLoc = null;
    this._locCbs = new Set();
    this._storageHandler = null;
    this._fb = null;
    this.authError = null;
  }

  _fbConfig() {
    const c = this.config.firebase || this.config || {};
    return {
      apiKey: (c.apiKey || '').trim(),
      authDomain: (c.authDomain || '').trim(),
      projectId: (c.projectId || '').trim(),
      storageBucket: (c.storageBucket || '').trim(),
      messagingSenderId: (c.messagingSenderId || '').trim(),
      appId: (c.appId || '').trim()
    };
  }

  get familyId() {
    return (this.config.familyId || 'main').trim() || 'main';
  }

  get allowedEmails() {
    const list = this.config.allowedEmails || [];
    return list.map((e) => String(e || '').trim().toLowerCase()).filter(Boolean);
  }

  emailAllowed(email) {
    const list = this.allowedEmails;
    if (!list.length) return true;
    return list.includes(String(email || '').trim().toLowerCase());
  }

  async init() {
    const c = this._fbConfig();
    const configured = !!(c.apiKey && c.projectId && c.appId);
    if (!configured) {
      this.mode = 'preview';
      this.ready = true;
      return { mode: 'preview' };
    }
    try {
      const [appMod, authMod, fsMod] = await Promise.all([
        import(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-app.js`),
        import(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-auth.js`),
        import(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-firestore.js`)
      ]);
      const app = appMod.initializeApp(c);
      const auth = authMod.getAuth(app);
      const db = fsMod.initializeFirestore
        ? fsMod.initializeFirestore(app, { ignoreUndefinedProperties: true })
        : fsMod.getFirestore(app);
      this._fb = { appMod, authMod, fsMod, app, auth, db };
      /* 리디렉션 로그인으로 돌아온 경우 결과를 받아 둡니다. */
      try {
        await authMod.getRedirectResult(auth);
      } catch (e) {
        this.redirectError = (e && e.code) ? e.code : String(e);
        this.authError = this.redirectError;
        console.warn('[family] 리디렉션 로그인 오류', this.redirectError, e);
      }
      this.mode = 'firebase';
      this.ready = true;
      return { mode: 'firebase' };
    } catch (err) {
      console.warn('[family] 파이어베이스 설정을 읽지 못해 미리보기 모드로 엽니다.', err);
      this.mode = 'preview';
      this.ready = true;
      this.authError = err && err.message ? err.message : String(err);
      return { mode: 'preview' };
    }
  }

  /* ---------- 로그인 (파이어베이스 모드) ---------- */

  onAuth(cb) {
    if (this.mode !== 'firebase') return () => {};
    const { authMod, auth } = this._fb;
    const unsub = authMod.onAuthStateChanged(auth, (user) => cb(user));
    this._authSubscribers.add(cb);
    return () => {
      this._authSubscribers.delete(cb);
      unsub();
    };
  }

  async signIn() {
    if (this.mode !== 'firebase') return null;
    const { authMod, auth } = this._fb;
    const provider = new authMod.GoogleAuthProvider();
    try {
      const result = await authMod.signInWithPopup(auth, provider);
      return result.user;
    } catch (err) {
      const code = err && err.code ? err.code : '';
      this.authError = code || String(err);
      /* 팝업이 막힌 경우에만 리디렉션으로 넘어갑니다. */
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        await authMod.signInWithRedirect(auth, provider);
        return null;
      }
      throw err;
    }
  }

  async signOut() {
    if (this.mode !== 'firebase') return;
    const { authMod, auth } = this._fb;
    await authMod.signOut(auth);
  }

  get user() {
    return this.mode === 'firebase' && this._fb ? this._fb.auth.currentUser : null;
  }

  /* ---------- 데이터 ---------- */

  async load() {
    if (this.mode === 'firebase') {
      const { fsMod, db } = this._fb;
      const ref = fsMod.doc(db, 'families', this.familyId);
      const snap = await fsMod.getDoc(ref);
      if (!snap.exists()) return null;
      return this._parse(snap.data());
    }
    return this._loadLocal();
  }

  _parse(data) {
    if (!data) return null;
    const payload = typeof data === 'string' ? data : data.payload;
    if (!payload) return null;
    try {
      const state = typeof payload === 'string' ? JSON.parse(payload) : payload;
      this._lastPayload = JSON.stringify(state);
      return state;
    } catch (err) {
      console.warn('[family] 저장된 데이터를 읽지 못했습니다.', err);
      return null;
    }
  }

  _loadLocal() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (err) {
      console.warn('[family] 이 기기의 저장값을 읽지 못했습니다.', err);
      return null;
    }
  }

  save(state) {
    this._pending = state;
    if (this._saveTimer) clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => this.flush(), 350);
  }

  flush() {
    if (this._saveTimer) {
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
    }
    const state = this._pending;
    this._pending = null;
    if (!state) return Promise.resolve();
    const payload = JSON.stringify(state);
    this._lastPayload = payload;

    if (this.mode === 'firebase') {
      const { fsMod, db } = this._fb;
      const ref = fsMod.doc(db, 'families', this.familyId);
      /* merge — 같은 문서의 다른 칸(chat: 가족 채팅)을 지우지 않습니다. */
      return fsMod
        .setDoc(ref, { payload, updatedAt: fsMod.serverTimestamp() }, { merge: true })
        .catch((err) => console.warn('[family] 파이어베이스에 저장하지 못했습니다.', err));
    }
    try {
      localStorage.setItem(LS_KEY, payload);
    } catch (err) {
      console.warn('[family] 이 기기에 저장하지 못했습니다.', err);
    }
    return Promise.resolve();
  }

  subscribe(cb) {
    this._subscribers.add(cb);
    if (this.mode === 'firebase') {
      const { fsMod, db } = this._fb;
      const ref = fsMod.doc(db, 'families', this.familyId);
      if (this._unsubSnapshot) this._unsubSnapshot();
      this._unsubSnapshot = fsMod.onSnapshot(ref, (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        const payload = typeof data === 'string' ? data : data.payload;
        if (!payload) return;
        if (payload === this._lastPayload) return; // 내가 방금 저장한 내용이면 다시 그리지 않는다
        this._lastPayload = payload;
        const state = this._parse({ payload });
        if (state) this._emit(state);
      });
    } else {
      if (!this._storageHandler && typeof window !== 'undefined') {
        this._storageHandler = (e) => {
          if (e.key !== LS_KEY || !e.newValue) return;
          try { this._emit(JSON.parse(e.newValue)); } catch (err) { /* 무시 */ }
        };
        window.addEventListener('storage', this._storageHandler);
      }
    }
    return () => this._subscribers.delete(cb);
  }

  _emit(state) {
    this._subscribers.forEach((cb) => {
      try { cb(state); } catch (err) { console.warn('[family] 화면 갱신 오류', err); }
    });
  }

  /* ===================== 가족 채팅 =====================
     채팅은 families/{familyId} 문서의 chat 칸에 메시지 하나씩 담습니다.
     (Firestore 규칙이 이 문서 하나만 허용하고 있어 새 컬렉션을 만들지 않았습니다.
      규칙을 바꾸지 않아도 바로 쓸 수 있습니다.)
     - 메시지는 'chat.<메시지id>' 칸만 updateDoc 으로 써서, 둘이 거의 같이 보내도 서로 덮어쓰지 않습니다.
     - 앱 상태 저장은 merge 로 써서(payload) 채팅을 지우지 않습니다.
     - 미리보기 모드(파이어베이스 설정 없음)에서는 이 기기의 localStorage 에만 쌓입니다. */

  chatSubscribe(cb) {
    this._chatCbs.add(cb);
    let stop = () => { this._chatCbs.delete(cb); };

    if (this.mode === 'firebase') {
      const { fsMod, db } = this._fb;
      const ref = fsMod.doc(db, 'families', this.familyId);
      if (this._unsubChat) { this._unsubChat(); this._unsubChat = null; }
      this._unsubChat = fsMod.onSnapshot(ref, (snap) => {
        const data = snap.exists() ? snap.data() : null;
        this._chatRaw = (data && data.chat) || {};
        /* 같은 문서의 다른 칸 — 누가 어디까지 읽었는지(chatRead), 예주 폰의 마지막 위치(yejuLoc). */
        this._chatReadRaw = (data && data.chatRead) || {};
        this._yejuLoc = (data && data.yejuLoc) || null;
        this._emitChat(this._chatList(this._chatRaw));
        this._emitChatRead();
        this._emitYejuLoc();
      }, (err) => {
        console.warn('[family] 가족 채팅을 불러오지 못했습니다.', err);
        this._emitChat(null, err);
      });
      const base = stop;
      stop = () => {
        base();
        if (this._unsubChat) { this._unsubChat(); this._unsubChat = null; }
      };
      return stop;
    }

    /* 미리보기 모드 */
    this._chatRaw = this._chatLocal();
    this._chatReadRaw = this._chatReadLocal();
    this._yejuLoc = this._yejuLocLocal();
    Promise.resolve().then(() => {
      this._emitChat(this._chatList(this._chatRaw));
      this._emitChatRead();
      this._emitYejuLoc();
    });
    if (!this._chatStorageHandler && typeof window !== 'undefined') {
      this._chatStorageHandler = (e) => {
        if (!e || !e.key) return;
        if (e.key === CHAT_KEY) {
          this._chatRaw = this._chatLocal();
          this._emitChat(this._chatList(this._chatRaw));
        } else if (e.key === CHAT_READ_KEY) {
          this._chatReadRaw = this._chatReadLocal();
          this._emitChatRead();
        } else if (e.key === YEJU_LOC_KEY) {
          this._yejuLoc = this._yejuLocLocal();
          this._emitYejuLoc();
        }
      };
      window.addEventListener('storage', this._chatStorageHandler);
    }
    return stop;
  }

  async chatSend(msg) {
    const text = String((msg && msg.text) || '').trim();
    if (!text) return null;
    const by = String((msg && msg.by) || '').trim();
    const id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const ms = Date.now();

    if (this.mode === 'firebase') {
      const { fsMod, db } = this._fb;
      const ref = fsMod.doc(db, 'families', this.familyId);
      const item = { by, text, ms, at: fsMod.serverTimestamp() };
      try {
        await fsMod.updateDoc(ref, { ['chat.' + id]: item });
      } catch (err) {
        /* families 문서가 아직 없을 때만 — 만들어서 넣습니다. */
        await fsMod.setDoc(ref, { chat: { [id]: item } }, { merge: true });
      }
      await this._pruneChat(fsMod, ref);
      return id;
    }

    const all = this._chatLocal();
    all[id] = { by, text, ms };
    try {
      localStorage.setItem(CHAT_KEY, JSON.stringify(all));
    } catch (err) {
      console.warn('[family] 채팅을 이 기기에 저장하지 못했습니다.', err);
    }
    this._chatRaw = all;
    this._emitChat(this._chatList(all));
    return id;
  }

  /* ---------- 읽음 표시 (chatRead) ----------
     families/{familyId} 문서의 chatRead: { park: ms, mom: ms, yeju: ms } — 사람마다 마지막으로 읽은 메시지 시각.
     내 칸만 updateDoc 으로 써서 여럿이 거의 같이 읽어도 서로 덮어쓰지 않습니다.
     (앱 상태 저장은 payload 칸만 setDoc merge 라서 이 칸을 지우지 않습니다.)
     미리보기 모드에서는 이 기기의 localStorage 에만 남습니다. */

  chatReadGet() {
    return Object.assign({}, this._chatReadRaw || {});
  }

  chatReadSubscribe(cb) {
    this._chatReadCbs.add(cb);
    Promise.resolve().then(() => {
      try { cb(this.chatReadGet()); } catch (err) { /* 무시 */ }
    });
    return () => this._chatReadCbs.delete(cb);
  }

  _emitChatRead() {
    const map = this.chatReadGet();
    this._chatReadCbs.forEach((cb) => {
      try { cb(map); } catch (err) { console.warn('[family] 읽음 표시를 갱신하지 못했습니다.', err); }
    });
  }

  /* 이미 이 시각까지 읽었으면 쓰지 않습니다. */
  async chatReadSet(key, ms) {
    const k = String(key || '').trim();
    const t = Number(ms);
    if (!k || !isFinite(t) || t <= 0) return;
    const cur = Number((this._chatReadRaw || {})[k]) || 0;
    if (t <= cur) return;
    this._chatReadRaw = Object.assign({}, this._chatReadRaw || {}, { [k]: t });
    this._emitChatRead();

    if (this.mode === 'firebase') {
      const { fsMod, db } = this._fb;
      const ref = fsMod.doc(db, 'families', this.familyId);
      try {
        await fsMod.updateDoc(ref, { ['chatRead.' + k]: t });
      } catch (err) {
        /* families 문서가 아직 없을 때만 — 만들어서 넣습니다. */
        try {
          await fsMod.setDoc(ref, { chatRead: { [k]: t } }, { merge: true });
        } catch (err2) {
          console.warn('[family] 읽은 시각을 저장하지 못했습니다.', err2);
        }
      }
      return;
    }

    try {
      localStorage.setItem(CHAT_READ_KEY, JSON.stringify(this._chatReadRaw));
    } catch (err) {
      console.warn('[family] 읽은 시각을 이 기기에 저장하지 못했습니다.', err);
    }
  }

  _chatReadLocal() {
    try {
      const obj = JSON.parse(localStorage.getItem(CHAT_READ_KEY) || '{}');
      return (obj && typeof obj === 'object' && !Array.isArray(obj)) ? obj : {};
    } catch (err) {
      return {};
    }
  }

  /* ---------- 예주 폰 위치 (yejuLoc) ----------
     예주 계정으로 앱을 열 때마다 families/{familyId} 문서의 yejuLoc 칸에 마지막 위치를 남깁니다.
     families 문서 하나에 담으므로 Firestore 규칙을 바꾸지 않아도 됩니다. */

  yejuLocGet() {
    return this._yejuLoc ? Object.assign({}, this._yejuLoc) : null;
  }

  yejuLocSubscribe(cb) {
    this._locCbs.add(cb);
    Promise.resolve().then(() => {
      try { cb(this.yejuLocGet()); } catch (err) { /* 무시 */ }
    });
    return () => this._locCbs.delete(cb);
  }

  _emitYejuLoc() {
    const loc = this.yejuLocGet();
    this._locCbs.forEach((cb) => {
      try { cb(loc); } catch (err) { console.warn('[family] 위치를 갱신하지 못했습니다.', err); }
    });
  }

  async yejuLocSet(loc) {
    const lat = Number(loc && loc.lat);
    const lng = Number(loc && loc.lng);
    if (!isFinite(lat) || !isFinite(lng)) return null;
    const item = {
      lat,
      lng,
      accuracy: Number(loc.accuracy) || 0,
      at: Number(loc.at) || Date.now()
    };
    this._yejuLoc = item;
    this._emitYejuLoc();

    if (this.mode === 'firebase') {
      const { fsMod, db } = this._fb;
      const ref = fsMod.doc(db, 'families', this.familyId);
      try {
        await fsMod.updateDoc(ref, { yejuLoc: item });
      } catch (err) {
        try {
          await fsMod.setDoc(ref, { yejuLoc: item }, { merge: true });
        } catch (err2) {
          console.warn('[family] 예주 위치를 저장하지 못했습니다.', err2);
        }
      }
      return item;
    }

    try {
      localStorage.setItem(YEJU_LOC_KEY, JSON.stringify(item));
    } catch (err) {
      console.warn('[family] 예주 위치를 이 기기에 저장하지 못했습니다.', err);
    }
    return item;
  }

  _yejuLocLocal() {
    try {
      const obj = JSON.parse(localStorage.getItem(YEJU_LOC_KEY) || 'null');
      return (obj && typeof obj === 'object' && isFinite(Number(obj.lat)) && isFinite(Number(obj.lng))) ? obj : null;
    } catch (err) {
      return null;
    }
  }

  /* 오래된 메시지는 남겨 두는 수(CHAT_MAX)만큼만 남기고 지웁니다. */
  async _pruneChat(fsMod, ref) {
    const raw = this._chatRaw || {};
    if (Object.keys(raw).length <= CHAT_MAX) return;
    const list = this._chatList(raw);
    const drop = list.slice(0, Math.max(0, list.length - (CHAT_MAX - 50)));
    if (!drop.length) return;
    const upd = {};
    drop.forEach((m) => { upd['chat.' + m.id] = fsMod.deleteField(); });
    try {
      await fsMod.updateDoc(ref, upd);
    } catch (err) {
      console.warn('[family] 오래된 채팅을 정리하지 못했습니다.', err);
    }
  }

  /* chat 칸(메시지 id → 메시지)을 보낸 순서대로 늘어놓습니다. */
  _chatList(raw) {
    if (!raw || typeof raw !== 'object') return [];
    return Object.keys(raw).map((id) => {
      const m = raw[id] || {};
      const at = m.at;
      const ms = (at && typeof at.toMillis === 'function') ? at.toMillis()
        : (typeof m.ms === 'number' ? m.ms : 0);
      return { id, by: String(m.by || ''), text: String(m.text || ''), ms };
    }).filter((m) => m.text).sort((a, b) => (a.ms - b.ms) || String(a.id).localeCompare(String(b.id)));
  }

  _chatLocal() {
    try {
      const raw = localStorage.getItem(CHAT_KEY);
      const obj = raw ? JSON.parse(raw) : {};
      return (obj && typeof obj === 'object' && !Array.isArray(obj)) ? obj : {};
    } catch (err) {
      return {};
    }
  }

  _emitChat(list, err) {
    this._chatCbs.forEach((cb) => {
      try { cb(list, err); } catch (e) { console.warn('[family] 채팅 화면 갱신 오류', e); }
    });
  }
}
