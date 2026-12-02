/* 저장소 한 겹.
   - 미리보기 모드(기본): 이 기기의 localStorage 에만 저장합니다. 설정이 비어 있어도 앱이 바로 동작합니다.
   - 파이어베이스 모드: firebase-config.js 에 프로젝트 설정을 넣으면 Google 로그인 + Firestore 문서
     하나(families/main)에 전체 상태를 JSON 으로 저장하고, onSnapshot 으로 실시간 동기화합니다.
   두 모드 모두 같은 인터페이스를 씁니다: init() / load() / save(state) / subscribe(cb)
   (파이어베이스 모드에서만 onAuth(cb) / signIn() / signOut() 이 쓰입니다.) */

const LS_KEY = 'dj-family-v1';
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
      try { await authMod.getRedirectResult(auth); } catch (e) { /* 무시 */ }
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
    /* 폰(안드로이드·아이폰)에서는 팝업이 막히므로 리디렉션 방식으로 로그인합니다. */
    const touch = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
    try {
      if (touch) {
        await authMod.signInWithRedirect(auth, provider);
        return null;
      }
      const result = await authMod.signInWithPopup(auth, provider);
      return result.user;
    } catch (err) {
      const code = err && err.code ? err.code : '';
      const fallback = code === 'auth/popup-blocked'
        || code === 'auth/popup-closed-by-user'
        || code === 'auth/cancelled-popup-request'
        || code === 'auth/operation-not-supported-in-this-environment'
        || code === 'auth/web-storage-unsupported';
      if (fallback) {
        try {
          await authMod.signInWithRedirect(auth, provider);
          return null;
        } catch (err2) {
          this.authError = err2 && err2.code ? err2.code : String(err2);
          throw err2;
        }
      }
      this.authError = code || String(err);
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
      return fsMod
        .setDoc(ref, { payload, updatedAt: fsMod.serverTimestamp() })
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
}
