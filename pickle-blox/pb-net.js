/*!
 * 짭블록스 — 실시간 2인 멀티 PBNet v1.0.0
 * ---------------------------------------------------------------------------
 * 100% 무료 · API 키 없음 · 로그인 없음 · 개인정보 없음
 * WebRTC P2P 데이터채널 (PeerJS 1.5.4 공개 무료 브로커 + 무료 STUN / TURN)
 *
 *  · 이 파일을 "불러오는 것만으로는" 외부 요청이 0건이다.
 *    peerjs.min.js 는 createRoom / joinRoom / openLobby / pingFriend 를
 *    실제로 호출할 때만 동적으로 불러온다.
 *  · 실시간 멀티는 웹앱 링크(http/https)에서 열었을 때만 동작한다.
 *    Pickle 미니앱 샌드박스(불투명 출처)나 오프라인에서는
 *    "실시간 멀티는 웹앱 링크에서 열면 사용할 수 있어!" 안내로 끝난다.
 *
 *  방 코드 규칙       : 4자리 숫자, PeerJS ID = "pbx-room-<code>" (게임 무관 — 코드만으로 입장, 게임은 hello-ack 로 전달)
 *  친구 로비 규칙     : PeerJS ID = "pbx-lobby-<4자리 친구 태그>"
 *  localStorage 키    : pb_profile { name, tag }
 *                       pb_friends [{ tag, name, memo, addedAt, updatedAt }]
 *
 *  공개 API 요약은 work/pickle-blox-qa/pb-net-contract.md 참고.
 */
(function (global) {
  'use strict';

  if (global.PBNet && global.PBNet.version === '1.0.0') return;

  // =====================================================================
  // 1. 상수
  // =====================================================================
  const VERSION = '1.0.0';
  const PEERJS_VERSION = '1.5.4';
  const PEERJS_URLS = [
    'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js',
    'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'
  ];
  // 무료 Google STUN(직접 연결) + PeerJS 공개 무료 TURN(모바일 대칭 NAT 통과용 릴레이, API 키 없음)
  const ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'turn:eu-0.turn.peerjs.com:3478', username: 'peerjs', credential: 'peerjsp' },
    { urls: 'turn:us-0.turn.peerjs.com:3478', username: 'peerjs', credential: 'peerjsp' }
  ];

  const ID_PREFIX = 'pbx-';
  const LOBBY_PREFIX = 'pbx-lobby-';
  const LS_PROFILE = 'pb_profile';
  const LS_FRIENDS = 'pb_friends';
  const DEFAULT_NAME = '플레이어';

  const CREATE_TIMEOUT = 14000;
  const JOIN_TIMEOUT = 18000;
  const LOBBY_TIMEOUT = 12000;
  const PING_TIMEOUT = 6000;
  const WATCHDOG_EVERY = 4000;
  const WATCHDOG_DEAD = 24000;
  const MAX_BUFFERED = 131072;   // DataChannel 송신 버퍼가 이보다 밀리면 위치 패킷은 버린다
  const MAX_FRIENDS = 200;

  const MSG = {
    SANDBOX: '실시간 멀티는 웹앱 링크에서 열면 사용할 수 있어!',
    OFFLINE: '인터넷에 연결되어 있지 않아. 연결을 확인하고 다시 시도해 줘!',
    UNSUPPORTED: '이 브라우저에서는 실시간 멀티를 지원하지 않아.',
    PEERJS_FAIL: '무료 멀티 서버에 연결하지 못했어. 잠시 뒤 다시 시도해 줘!',
    ROOM_NOT_FOUND: '그 코드의 방을 찾지 못했어. 코드를 다시 확인해 줘!',
    ROOM_FULL: '이 방은 이미 친구가 들어와 있어!',
    JOIN_TIMEOUT: '방에 연결하지 못했어. 코드를 확인하고 다시 시도해 줘!',
    CREATE_FAIL: '방을 만들지 못했어. 잠시 뒤 다시 시도해 줘!',
    BAD_CODE: '4자리 숫자 코드를 입력해 줘!',
    CANCELLED: '취소했어!',
    LOBBY_TAKEN: '이미 다른 창에서 내 친구 로비가 열려 있어!'
  };

  // 내부 제어 메시지 타입 (게임 메시지로 전달되지 않는다)
  const CTRL = { HELLO: 'hello', ACK: 'hello-ack', PING: 'ping', PONG: 'pong', BYE: 'bye', FULL: 'room-full', EMOJI: 'emoji', LOBBY_ACK: 'lobby-ack' };

  // =====================================================================
  // 2. 상태
  // =====================================================================
  const state = {
    status: 'idle',      // idle | creating | waiting | joining | connecting | connected | closed | error
    role: null,          // 'host' | 'guest'
    gameId: null,
    code: null,
    peerId: null,
    peer: null,
    conn: null,
    connected: false,
    partner: null,       // { id, name, avatar, role }
    inviteUrl: null,
    lastSeen: 0,
    pendingJoin: null,   // { resolve, reject }
    myAvatar: null
  };

  let lobbyPeer = null;
  let lobbyTag = null;
  let lobbyGameId = null;
  let lobbyAvatar = null;

  const listeners = { status: [], connected: [], message: [], emoji: [], disconnect: [], error: [] };
  let sessionCb = null;

  let peerLoadPromise = null;
  let watchdogTimer = 0;
  const throttleSlots = Object.create(null);

  // =====================================================================
  // 3. 작은 유틸
  // =====================================================================
  function nowMs() { return Date.now(); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function str(v) { return (v == null) ? '' : String(v); }

  function makeErr(code, message, raw) {
    const e = new Error(message || code);
    e.code = code || 'error';
    e.message = message || '';
    if (raw) e.raw = raw;
    return e;
  }

  function emit(type, a, b) {
    if (sessionCb) {
      const fn = sessionCb['on' + cap(type)];
      if (typeof fn === 'function') {
        try { fn(a, b); } catch (e) { if (global.console) console.warn('[PBNet] callback ' + type, e); }
      }
    }
    const arr = listeners[type];
    if (arr && arr.length) {
      arr.slice().forEach(function (fn) {
        try { fn(a, b); } catch (e) { if (global.console) console.warn('[PBNet] listener ' + type, e); }
      });
    }
  }

  function on(type, fn) {
    if (!listeners[type] || typeof fn !== 'function') return function () {};
    listeners[type].push(fn);
    return function () { off(type, fn); };
  }
  function off(type, fn) {
    const arr = listeners[type];
    if (!arr) return;
    for (let i = arr.length - 1; i >= 0; i--) if (arr[i] === fn) arr.splice(i, 1);
  }

  function setStatus(status, detail) {
    state.status = status;
    emit('status', status, detail || null);
  }

  function parseMsg(data) {
    if (data == null) return null;
    if (typeof data === 'string') {
      try { return JSON.parse(data); } catch (e) { return null; }
    }
    if (typeof data === 'object') return data;      // PeerJS가 이미 객체로 준 경우
    return null;
  }

  // =====================================================================
  // 4. 환경 감지 (웹앱 링크 / 샌드박스 / 오프라인 / WebRTC 지원)
  // =====================================================================
  function detectBlocker() {
    let org = '';
    try { org = String(global.origin != null ? global.origin : ((global.location && global.location.origin) || '')); } catch (e) { org = ''; }
    // 웹앱 링크(http/https) 또는 허브의 출처를 물려받은 srcdoc iframe 만 허용한다.
    // Pickle 미니앱 샌드박스·file:·data:·blob: 는 불투명 출처(window.origin === 'null')라서 막는다.
    const webOrigin = (org.indexOf('http://') === 0 || org.indexOf('https://') === 0);
    if (!webOrigin) return { reason: 'sandbox', message: MSG.SANDBOX };
    if (typeof global.RTCPeerConnection !== 'function' || typeof global.WebSocket !== 'function') {
      return { reason: 'unsupported', message: MSG.UNSUPPORTED };
    }
    try { if (global.navigator && global.navigator.onLine === false) return { reason: 'offline', message: MSG.OFFLINE }; } catch (e) {}
    return null;
  }

  function isAvailable() {
    const b = detectBlocker();
    if (b) return { ok: false, reason: b.reason, message: b.message };
    return { ok: true, reason: null, message: null };
  }

  // =====================================================================
  // 5. URL 도우미 (초대 링크 · 친구 추가 링크)
  // =====================================================================
  function baseUrl() {
    let b = '';
    try { b = String(document.baseURI || ''); } catch (e) {}
    if (b.indexOf('http') !== 0) {
      try { b = (global.location.origin && global.location.origin !== 'null') ? (global.location.origin + global.location.pathname) : ''; } catch (e) { b = ''; }
    }
    if (b.indexOf('http') !== 0) return null;
    return b.split('#')[0].split('?')[0];
  }

  function sanitizeGameId(g) {
    const s = String(g == null ? '' : g).toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24);
    return s || 'game';
  }

  function normCode(v) {
    let s = String(v == null ? '' : v).replace(/\D/g, '');
    if (s.length === 3) s = '0' + s;
    return /^\d{4}$/.test(s) ? s : null;
  }

  function normTag(v) {
    let s = String(v == null ? '' : v).replace(/\D/g, '');
    if (s.length === 3) s = '0' + s;
    return /^\d{4}$/.test(s) ? s : null;
  }

  function buildInviteUrl(gameId, code) {
    const b = baseUrl();
    if (!b) return null;
    return b + '?game=' + encodeURIComponent(sanitizeGameId(gameId)) + '&room=' + code;
  }

  function parseQS(qs) {
    if (!qs || qs.length < 2) return null;
    const o = {};
    qs.slice(1).split('&').forEach(function (kv) {
      const i = kv.indexOf('=');
      if (i < 0) return;
      const k = kv.slice(0, i);
      let v = kv.slice(i + 1);
      try { o[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { o[k] = v; }
    });
    return o;
  }

  // 내 URL → (게임 iframe 이면) 부모(허브) URL → 허브가 심어 준 window.__pbNetInvite 순으로 합친다.
  function readUrlParams() {
    let out = null;
    try { out = parseQS(global.location.search); } catch (e) {}
    if (!out || (!out.game && !out.room && !out.addfriend)) {
      try {
        if (global.parent && global.parent !== global && global.parent.location && global.parent.location.search) {
          const p = parseQS(global.parent.location.search);
          if (p) out = Object.assign({}, out || {}, p);
        }
      } catch (e) { /* 교차 출처 부모면 조용히 넘어간다 */ }
    }
    try {
      const inj = global.__pbNetInvite;
      if (inj && typeof inj === 'object') out = Object.assign({}, out || {}, inj);
    } catch (e) {}
    return out || {};
  }

  /** URL(?game=..&room=..)에서 방 초대 정보를 읽는다. 없으면 null. */
  function getUrlInvite() {
    const p = readUrlParams();
    const room = normCode(p.room);
    if (!room) return null;
    return { game: p.game ? sanitizeGameId(p.game) : null, room: room };
  }

  /** URL(?addfriend=TAG&name=..)에서 친구 추가 정보를 읽는다. 없으면 null. */
  function getUrlAddFriend() {
    const p = readUrlParams();
    const tag = normTag(p.addfriend);
    if (!tag) return null;
    return { tag: tag, name: str(p.name).trim().slice(0, 12) };
  }

  function cleanUrlParam(names) {
    function clean(w) {
      try {
        const loc = w.location;
        if (!loc || !loc.search) return;
        const u = new URL(loc.href);
        let changed = false;
        names.forEach(function (n) { if (u.searchParams.has(n)) { u.searchParams.delete(n); changed = true; } });
        if (changed) w.history.replaceState(null, '', u.pathname + (u.search || '') + u.hash);
      } catch (e) {}
    }
    clean(global);
    try { if (global.parent && global.parent !== global) clean(global.parent); } catch (e) {}
  }

  // =====================================================================
  // 6. 프로필 (닉네임 + 4자리 친구 태그) — localStorage['pb_profile']
  // =====================================================================
  const memStore = Object.create(null);   // localStorage 가 막힌 환경용 메모리 대체
  function lsGet(key) { try { return global.localStorage.getItem(key); } catch (e) { return (key in memStore) ? memStore[key] : null; } }
  function lsSet(key, val) { try { global.localStorage.setItem(key, val); } catch (e) { memStore[key] = val; } }

  function readJSON(key, fallback) {
    const s = lsGet(key);
    if (!s) return fallback;
    try { const v = JSON.parse(s); return (v == null) ? fallback : v; } catch (e) { return fallback; }
  }
  function writeJSON(key, v) {
    try { lsSet(key, JSON.stringify(v)); return true; } catch (e) { return false; }
  }

  function newTag() {
    // 0000~9999 (앞자리 0 허용, 항상 4자리)
    const n = Math.floor(Math.random() * 10000);
    return ('0000' + n).slice(-4);
  }

  function getProfile() {
    let p = readJSON(LS_PROFILE, null);
    let changed = false;
    if (!p || typeof p !== 'object') { p = {}; changed = true; }
    let name = str(p.name).replace(/\s+/g, ' ').trim().slice(0, 12);
    if (!name) { name = DEFAULT_NAME; changed = true; }
    let tag = /^\d{4}$/.test(str(p.tag)) ? str(p.tag) : null;
    if (!tag) { tag = newTag(); changed = true; }
    if (p.name !== name || p.tag !== tag) changed = true;
    const out = { name: name, tag: tag };
    if (changed) writeJSON(LS_PROFILE, out);
    return out;
  }

  function setName(name) {
    const p = getProfile();
    const n = str(name).replace(/\s+/g, ' ').trim().slice(0, 12);
    if (n) p.name = n;
    writeJSON(LS_PROFILE, p);
    return { name: p.name, tag: p.tag };
  }

  // =====================================================================
  // 7. 친구 목록 — localStorage['pb_friends']
  //    (계정 서버가 없는 무료 P2P 구조라 친구 목록은 "이 기기"에만 저장된다.
  //     친구 코드/링크(?addfriend=TAG&name=..)로 서로 1탭 추가한다.)
  // =====================================================================
  function getFriends() {
    const a = readJSON(LS_FRIENDS, []);
    if (!Array.isArray(a)) return [];
    const out = [];
    a.forEach(function (f) {
      if (!f || typeof f !== 'object') return;
      const tag = normTag(f.tag);
      if (!tag) return;
      out.push({
        tag: tag,
        name: str(f.name).trim().slice(0, 12) || ('친구 ' + tag),
        memo: str(f.memo).trim().slice(0, 24),
        addedAt: +f.addedAt || 0,
        updatedAt: +f.updatedAt || +f.addedAt || 0
      });
    });
    return out;
  }

  function addFriend(f) {
    if (!f || typeof f !== 'object') return { ok: false, reason: 'bad-input' };
    const tag = normTag(f.tag);
    if (!tag) return { ok: false, reason: 'bad-tag' };
    const me = getProfile();
    if (tag === me.tag) return { ok: false, reason: 'self' };
    const name = str(f.name).trim().slice(0, 12) || ('친구 ' + tag);
    const memo = str(f.memo).trim().slice(0, 24);
    const list = getFriends();
    let found = null;
    for (let i = 0; i < list.length; i++) if (list[i].tag === tag) { found = list[i]; break; }
    const now = nowMs();
    const existed = !!found;
    if (found) {
      found.name = name;
      if (memo) found.memo = memo;
      found.updatedAt = now;
      found.addedAt = found.addedAt || now;
    } else {
      found = { tag: tag, name: name, memo: memo, addedAt: now, updatedAt: now };
      list.unshift(found);
      if (list.length > MAX_FRIENDS) list.length = MAX_FRIENDS;
    }
    writeJSON(LS_FRIENDS, list);
    return { ok: true, added: !existed, friend: found, friends: list };
  }

  function removeFriend(tag) {
    const t = normTag(tag);
    if (!t) return { ok: false, reason: 'bad-tag' };
    const list = getFriends();
    const next = list.filter(function (f) { return f.tag !== t; });
    if (next.length === list.length) return { ok: false, reason: 'not-found' };
    writeJSON(LS_FRIENDS, next);
    return { ok: true, removed: t, friends: next };
  }

  /** 내 친구 추가 링크 — 친구가 열면 1탭으로 나를 추가한다 (?addfriend=TAG&name=닉네임) */
  function getMyFriendInviteUrl() {
    const b = baseUrl();
    if (!b) return null;
    const me = getProfile();
    return b + '?addfriend=' + me.tag + '&name=' + encodeURIComponent(me.name);
  }

  /** 친구 로비 PeerJS ID — 친구가 접속 중이면 이 ID로 바로 P2P 연결을 시도한다 */
  function getDirectJoinId(tag) {
    const t = normTag(tag);
    return t ? (LOBBY_PREFIX + t) : null;
  }

  /** URL에 ?addfriend= 가 있으면 1탭으로 친구 목록에 추가하고 주소창을 정리한다. */
  function consumeUrlAddFriend() {
    const inv = getUrlAddFriend();
    if (!inv) return null;
    const res = addFriend({ tag: inv.tag, name: inv.name });
    cleanUrlParam(['addfriend', 'name']);
    return res;
  }

  // =====================================================================
  // 8. PeerJS 동적 로드 (호출 전에는 외부 요청 0건)
  // =====================================================================
  function loadPeerJS() {
    if (global.Peer) return Promise.resolve(global.Peer);
    if (peerLoadPromise) return peerLoadPromise;
    peerLoadPromise = new Promise(function (resolve, reject) {
      let idx = 0;
      function tryNext() {
        if (global.Peer) return resolve(global.Peer);
        if (idx >= PEERJS_URLS.length) { peerLoadPromise = null; return reject(makeErr('peerjs-load', MSG.PEERJS_FAIL)); }
        const url = PEERJS_URLS[idx++];
        let s;
        try { s = document.createElement('script'); } catch (e) { peerLoadPromise = null; return reject(makeErr('peerjs-load', MSG.PEERJS_FAIL, e)); }
        s.src = url;
        s.async = true;
        s.setAttribute('data-pbnet', 'peerjs');
        let done = false;
        const timer = setTimeout(function () {
          if (done) return; done = true;
          try { s.remove(); } catch (e) {}
          tryNext();
        }, 12000);
        s.onload = function () {
          if (done) return; done = true; clearTimeout(timer);
          if (global.Peer) resolve(global.Peer);
          else { try { s.remove(); } catch (e) {} tryNext(); }
        };
        s.onerror = function () {
          if (done) return; done = true; clearTimeout(timer);
          try { s.remove(); } catch (e) {}
          tryNext();
        };
        (document.head || document.documentElement).appendChild(s);
      }
      tryNext();
    });
    return peerLoadPromise;
  }

  function peerOptions(id) {
    const cfg = { debug: 0, config: { iceServers: ICE_SERVERS } };
    const opts = id ? Object.assign({}, cfg, { id: id }) : cfg;
    return opts;
  }

  function roomPeerId(gameId, code) { return ID_PREFIX + 'room-' + code; }
  function legacyRoomPeerId(gameId, code) { return ID_PREFIX + gameId + '-' + code; }
  function lobbyPeerId(tag) { return LOBBY_PREFIX + tag; }
  function myName() { return getProfile().name; }

  // =====================================================================
  // 9. 연결 처리 (호스트 / 게스트 공통)
  // =====================================================================
  function isIdle() { return state.status === 'idle' || state.status === 'closed' || state.status === 'error'; }

  function currentPartnerInfo() {
    const p = state.partner || {};
    return { id: p.id || null, name: p.name || '친구', avatar: p.avatar || null, role: p.role || null };
  }

  function onSessionConnected() {
    state.connected = true;
    state.lastSeen = nowMs();
    const info = currentPartnerInfo();
    setStatus('connected', { code: state.code, gameId: state.gameId, role: state.role });
    emit('connected', info);
    if (state.pendingJoin) {
      const pj = state.pendingJoin;
      state.pendingJoin = null;
      pj.resolve({ code: state.code, inviteUrl: state.inviteUrl, peerId: state.peerId, gameId: state.gameId, role: state.role });
    }
  }

  function partnerLeft(reason) {
    const wasConnected = state.connected;
    const c = state.conn;
    state.conn = null;
    state.connected = false;
    state.partner = null;
    try { if (c) c.close(); } catch (e) {}
    if (!wasConnected) return;
    if (state.role === 'host' && state.peer && !state.peer.destroyed) {
      // 호스트는 방을 유지한다 — 같은 4자리 코드로 친구가 다시 들어올 수 있다.
      setStatus('waiting', { code: state.code, gameId: state.gameId, inviteUrl: state.inviteUrl });
    } else {
      if (state.peer) { try { state.peer.destroy(); } catch (e) {} }
      state.peer = null; state.peerId = null;
      setStatus('closed', { code: state.code, gameId: state.gameId });
    }
    emit('disconnect', { reason: reason || 'friend-left', role: state.role });
  }

  function rejectFull(conn) {
    function go() {
      try { conn.send(JSON.stringify({ type: CTRL.FULL })); } catch (e) {}
      setTimeout(function () { try { conn.close(); } catch (e) {} }, 350);
    }
    if (conn.open) go(); else { conn.on('open', go); conn.on('error', function () {}); }
  }

  function attachConn(conn, role) {
    state.conn = conn;
    let opened = false;

    conn.on('open', function () {
      opened = true;
      state.lastSeen = nowMs();
      if (role === 'guest') {
        // 게스트: hello 를 먼저 보내고 hello-ack 를 기다린다.
        try { conn.send(JSON.stringify({ type: CTRL.HELLO, avatar: state.myAvatar || null, name: myName(), tag: getProfile().tag })); } catch (e) {}
      } else {
        setStatus('connecting', { code: state.code, gameId: state.gameId, role: 'host' });
      }
      startWatchdog();
    });

    conn.on('data', function (data) {
      const msg = parseMsg(data);
      if (!msg || typeof msg !== 'object') return;
      state.lastSeen = nowMs();

      const t = msg.type;
      if (t === CTRL.HELLO && role === 'host') {
        if (state.connected) { try { conn.send(JSON.stringify({ type: CTRL.FULL })); } catch (e) {} try { conn.close(); } catch (e) {} return; }
        state.partner = { id: conn.peer, name: str(msg.name).trim().slice(0, 12) || '친구', avatar: msg.avatar || null, role: 'guest' };
        try { conn.send(JSON.stringify({ type: CTRL.ACK, name: myName(), tag: getProfile().tag, avatar: state.myAvatar || null, gameId: state.gameId, code: state.code })); } catch (e) {}
        onSessionConnected();
        return;
      }
      if (t === CTRL.ACK && role === 'guest') {
        state.partner = { id: conn.peer, name: str(msg.name).trim().slice(0, 12) || '친구', avatar: msg.avatar || null, role: 'host' };
        if (msg.gameId) { state.gameId = sanitizeGameId(msg.gameId); state.inviteUrl = buildInviteUrl(state.gameId, state.code); }
        onSessionConnected();
        return;
      }
      if (t === CTRL.PING) { try { conn.send(JSON.stringify({ type: CTRL.PONG, t: msg.t })); } catch (e) {} return; }
      if (t === CTRL.PONG) return;
      if (t === CTRL.BYE) { partnerLeft('friend-left'); return; }
      if (t === CTRL.FULL) {
        if (role === 'guest' && state.pendingJoin) {
          const pj = state.pendingJoin; state.pendingJoin = null;
          try { conn.close(); } catch (e) {}
          pj.reject(makeErr('room-full', MSG.ROOM_FULL));
        }
        return;
      }
      if (t === CTRL.EMOJI) { emit('emoji', str(msg.emoji).slice(0, 8), currentPartnerInfo()); return; }
      if (t === CTRL.LOBBY_ACK) return;
      emit('message', msg);
    });

    conn.on('close', function () {
      if (state.conn !== conn) return;
      if (role === 'guest' && state.pendingJoin) {
        // 아직 hello-ack 전에 끊김
        failJoin(makeErr('connect-closed', MSG.JOIN_TIMEOUT), state.peer);
        return;
      }
      partnerLeft('friend-left');
    });

    conn.on('error', function (err) {
      if (global.console) console.warn('[PBNet] conn error', err);
    });
  }

  function handleIncoming(conn) {
    // 2인 전용 방 — 이미 친구가 있거나 연결 중이면 만석 안내
    if (state.conn || state.connected) { rejectFull(conn); return; }
    attachConn(conn, 'host');
  }

  // =====================================================================
  // 10. 방 만들기 / 들어가기
  // =====================================================================

  /** 4자리 방 코드를 만들고 PeerJS ID pbx-room-<code> 를 등록한다 (중복이면 다른 코드로 재시도). */
  function createRoom(gameId, avatar, callbacks) {
    const blocker = detectBlocker();
    if (blocker) { const e = makeErr(blocker.reason, blocker.message); emit('error', e); return Promise.reject(e); }
    if (!isIdle()) leave({ silent: true });
    gameId = sanitizeGameId(gameId);
    state.myAvatar = avatar || null;
    sessionCb = callbacks || null;

    let attempt = 0;
    const maxAttempts = 6;

    function attemptCreate() {
      attempt++;
      const code = String(1000 + Math.floor(Math.random() * 9000));
      const pid = roomPeerId(gameId, code);
      setStatus('creating', { code: code, gameId: gameId });

      return loadPeerJS().then(function (PeerCtor) {
        return new Promise(function (resolve, reject) {
          let settled = false;
          let peer;
          try { peer = new PeerCtor(pid, peerOptions()); }
          catch (e) { reject(makeErr('peer-create', MSG.CREATE_FAIL, e)); return; }

          state.peer = peer; state.role = 'host'; state.gameId = gameId; state.code = code; state.peerId = pid; state.inviteUrl = buildInviteUrl(gameId, code);

          const failTimer = setTimeout(function () {
            if (settled) return; settled = true;
            try { peer.destroy(); } catch (e) {}
            reject(makeErr('timeout', MSG.CREATE_FAIL));
          }, CREATE_TIMEOUT);

          peer.on('open', function (id) {
            if (settled) return; settled = true; clearTimeout(failTimer);
            state.peerId = id;
            setStatus('waiting', { code: code, gameId: gameId, inviteUrl: state.inviteUrl, role: 'host' });
            resolve({ code: code, inviteUrl: state.inviteUrl, peerId: id, gameId: gameId, role: 'host' });
          });

          peer.on('connection', handleIncoming);

          peer.on('disconnected', function () {
            // 방명록 소켓만 잠깐 끊긴 경우 — 방은 살아 있으니 조용히 다시 붙는다.
            if (state.peer === peer && !peer.destroyed) { try { peer.reconnect(); } catch (e) {} }
          });

          peer.on('error', function (err) {
            const t = (err && err.type) || 'unknown';
            if (!settled) {
              if (t === 'unavailable-id' && attempt < maxAttempts) {
                settled = true; clearTimeout(failTimer);
                try { peer.destroy(); } catch (e) {}
                attemptCreate().then(resolve, reject);
                return;
              }
              settled = true; clearTimeout(failTimer);
              try { peer.destroy(); } catch (e) {}
              const transient = (t === 'server-error' || t === 'socket-error' || t === 'socket-closed' || t === 'network');
              if (transient && attempt < 3) {
                setTimeout(function () { attemptCreate().then(resolve, reject); }, 700 * attempt);
                return;
              }
              reject(makeErr(t, transient || t === 'unavailable-id' ? MSG.PEERJS_FAIL : MSG.CREATE_FAIL, err));
              return;
            }
            // 이미 열린 뒤의 오류
            if (t !== 'peer-unavailable') reportPeerError(t, err);
          });
        });
      });
    }

    return attemptCreate().catch(function (err) {
      if (state.peer && state.peer.destroyed) state.peer = null;
      if (state.status !== 'waiting' && state.status !== 'connected') {
        state.peer = null; state.conn = null; state.connected = false; state.partner = null;
        setStatus('error', { code: err.code, message: err.message });
      }
      emit('error', err);
      throw err;
    });
  }

  function failJoin(err, peer) {
    if (state.pendingJoin) {
      const pj = state.pendingJoin; state.pendingJoin = null;
      pj.reject(err);
    }
    if (peer) { try { peer.destroy(); } catch (e) {} }
    state.peer = null; state.conn = null; state.connected = false; state.partner = null; state.peerId = null;
  }

  /** 4자리 코드로 친구 방에 들어간다. 연결 + hello 교환이 끝나면 resolve. */
  function joinRoom(gameId, code, avatar, callbacks) {
    const blocker = detectBlocker();
    if (blocker) { const e = makeErr(blocker.reason, blocker.message); emit('error', e); return Promise.reject(e); }
    code = normCode(code);
    if (!code) { const e = makeErr('bad-code', MSG.BAD_CODE); emit('error', e); return Promise.reject(e); }
    if (!isIdle()) leave({ silent: true });
    gameId = sanitizeGameId(gameId);
    state.myAvatar = avatar || null;
    sessionCb = callbacks || null;
    state.gameId = gameId; state.code = code; state.role = 'guest'; state.inviteUrl = buildInviteUrl(gameId, code);
    setStatus('joining', { code: code, gameId: gameId });

    return loadPeerJS().then(function (PeerCtor) {
      return new Promise(function (resolve, reject) {
        let peer;
        try { peer = new PeerCtor(peerOptions()); }
        catch (e) { reject(makeErr('peer-create', MSG.JOIN_TIMEOUT, e)); return; }
        state.peer = peer;

        let done = false;
        const legacyGames=['forest','obby','prison','rage','wallhop','teamwork','keyboard','fashion','treasure','haunted','snowball','racing','pizza','fishing','cave','candy','space','pirate','zombie','mine','rhythm','soccer','defense','meteor','burger','archery','lighthouse','icerace','subway','glider','hub']; let legacyIdx=0;
        const timer = setTimeout(function () {
          if (done) return; done = true;
          failJoin(makeErr('join-timeout', MSG.JOIN_TIMEOUT), peer);
        }, JOIN_TIMEOUT);

        state.pendingJoin = {
          resolve: function (res) { if (done) return; done = true; clearTimeout(timer); resolve(res); },
          reject: function (err) { if (done) return; done = true; clearTimeout(timer); reject(err); }
        };

        peer.on('open', function (id) {
          state.peerId = id;
          setStatus('connecting', { code: code, gameId: gameId, role: 'guest' });
          let conn;
          try { conn = peer.connect(roomPeerId(gameId, code), { reliable: true, metadata: { name: myName(), tag: getProfile().tag, avatar: state.myAvatar || null } }); }
          catch (e) { failJoin(makeErr('connect', MSG.JOIN_TIMEOUT, e), peer); return; }
          if (!conn) { failJoin(makeErr('connect', MSG.ROOM_NOT_FOUND), peer); return; }
          attachConn(conn, 'guest');
        });

        peer.on('error', function (err) {
          const t = (err && err.type) || 'unknown';
          if (state.pendingJoin) {
            // 구버전 방(pbx-<gameId>-<code>) 호환: 새 ID에 없으면 옛 ID로 한 번 더 시도
            if (t === 'peer-unavailable' && legacyIdx < legacyGames.length) {
              const lg = legacyGames[legacyIdx++];
              try {
                const conn2 = peer.connect(legacyRoomPeerId(lg, code), { reliable: true, metadata: { name: myName(), tag: getProfile().tag, avatar: state.myAvatar || null } });
                if (conn2) { attachConn(conn2, 'guest'); return; }
              } catch (e) {}
            }
            const transient = (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed');
            const msg = (t === 'peer-unavailable') ? MSG.ROOM_NOT_FOUND : (transient ? MSG.PEERJS_FAIL : MSG.JOIN_TIMEOUT);
            failJoin(makeErr(t, msg, err), peer);
            return;
          }
          if (t !== 'peer-unavailable') reportPeerError(t, err);
        });
      });
    }).catch(function (err) {
      if (err && err.code === 'cancelled') throw err;
      if (state.status !== 'connected') {
        state.peer = null; state.conn = null; state.connected = false; state.partner = null; state.peerId = null;
        setStatus('error', { code: err.code, message: err.message });
      }
      emit('error', err);
      throw err;
    });
  }

  function reportPeerError(type, raw) {
    const e = makeErr(type, MSG.PEERJS_FAIL, raw);
    emit('error', e);
  }

  // =====================================================================
  // 11. 보내기 — send / sendEvent / sendThrottled / sendEmoji
  // =====================================================================
  function isConnected() { return !!(state.connected && state.conn && state.conn.open); }

  function rawSend(obj) {
    const c = state.conn;
    if (!c || !c.open || !state.connected) return false;
    try {
      const dc = c.dataChannel;
      if (dc && dc.bufferedAmount > MAX_BUFFERED) return false;   // 밀린 패킷은 버린다
      c.send(JSON.stringify(obj));
      return true;
    } catch (e) { return false; }
  }

  /** 임의의 JSON 객체를 즉시 보낸다. */
  function send(msg) {
    if (!msg || typeof msg !== 'object') return false;
    return rawSend(msg);
  }

  /** 단발 이벤트(jump, switch, stageClear …) — 즉시 전송, { type, data? } 형태 */
  function sendEvent(type, data) {
    if (!type) return false;
    return rawSend(data === undefined ? { type: String(type) } : { type: String(type), data: data });
  }

  /**
   * 같은 key 의 메시지를 ms 간격으로 합쳐서 보낸다 (기본 50ms = 20Hz).
   * 위치 동기화용: sendThrottled('pos', { type:'pos', x, y, z, ry })
   */
  function sendThrottled(key, msg, ms) {
    if (!isConnected()) return false;
    ms = Math.max(16, +ms || 50);
    let s = throttleSlots[key];
    if (!s) s = throttleSlots[key] = { last: 0, timer: 0, pending: null, ms: ms };
    s.ms = ms;
    const now = nowMs();
    const wait = s.last + s.ms - now;
    if (wait <= 0) {
      s.last = now; s.pending = null;
      if (s.timer) { clearTimeout(s.timer); s.timer = 0; }
      return rawSend(msg);
    }
    s.pending = msg;                       // 가장 최신 것만 남긴다
    if (!s.timer) {
      s.timer = setTimeout(function () {
        s.timer = 0;
        if (s.pending && isConnected()) {
          const m = s.pending; s.pending = null;
          s.last = nowMs();
          rawSend(m);
        }
      }, wait);
    }
    return true;
  }

  /** 이모지 반응 — PBNetUI 가 띄우고, 상대에게는 onEmoji / 'emoji' 이벤트로 전달된다 */
  function sendEmoji(emoji) {
    const e = Array.from(str(emoji)).slice(0, 2).join('');
    if (!e) return false;
    return rawSend({ type: CTRL.EMOJI, emoji: e });
  }

  function clearThrottles() {
    for (const k in throttleSlots) {
      const s = throttleSlots[k];
      if (s.timer) clearTimeout(s.timer);
      delete throttleSlots[k];
    }
  }

  /** 일반 함수용 쓰로틀 도우미 (leading + trailing) */
  function throttle(fn, ms) {
    let last = 0, timer = 0, pendingArgs = null;
    ms = Math.max(0, +ms || 50);
    return function () {
      const now = nowMs(), ctx = this;
      pendingArgs = arguments;
      const wait = last + ms - now;
      if (wait <= 0) {
        last = now;
        const a = pendingArgs; pendingArgs = null;
        if (timer) { clearTimeout(timer); timer = 0; }
        return fn.apply(ctx, a);
      }
      if (!timer) {
        timer = setTimeout(function () {
          timer = 0;
          if (pendingArgs) { last = nowMs(); const a = pendingArgs; pendingArgs = null; fn.apply(ctx, a); }
        }, wait);
      }
    };
  }

  // =====================================================================
  // 12. 연결 유지 (핑/워치독)
  // =====================================================================
  function startWatchdog() {
    if (watchdogTimer) return;
    watchdogTimer = setInterval(watchdogTick, WATCHDOG_EVERY);
  }
  function stopWatchdog() {
    if (watchdogTimer) { clearInterval(watchdogTimer); watchdogTimer = 0; }
  }
  function watchdogTick() {
    if (!state.connected || !state.conn) return;
    try { if (document.visibilityState && document.visibilityState !== 'visible') return; } catch (e) {}
    const now = nowMs();
    if (now - state.lastSeen > WATCHDOG_DEAD) { partnerLeft('timeout'); return; }
    try { state.conn.send(JSON.stringify({ type: CTRL.PING, t: now })); } catch (e) {}
  }
  try {
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && state.connected && state.conn) {
        state.lastSeen = nowMs();
        try { state.conn.send(JSON.stringify({ type: CTRL.PING, t: nowMs() })); } catch (e) {}
      }
    });
  } catch (e) {}

  // =====================================================================
  // 13. 나가기
  // =====================================================================
  function leave(opts) {
    const silent = !!(opts && opts.silent);
    stopWatchdog();
    clearThrottles();

    if (state.pendingJoin) {
      const pj = state.pendingJoin; state.pendingJoin = null;
      try { pj.reject(makeErr('cancelled', MSG.CANCELLED)); } catch (e) {}
    }

    const c = state.conn, p = state.peer;
    state.conn = null; state.peer = null;
    state.connected = false; state.partner = null;
    state.role = null; state.gameId = null; state.code = null; state.peerId = null; state.inviteUrl = null;
    state.myAvatar = null;
    sessionCb = null;

    if (c) {
      try { if (c.open) c.send(JSON.stringify({ type: CTRL.BYE })); } catch (e) {}
    }
    setTimeout(function () { try { if (c) c.close(); } catch (e) {} }, 70);
    setTimeout(function () { try { if (p) p.destroy(); } catch (e) {} }, 140);

    if (!silent) setStatus('idle');
  }

  // =====================================================================
  // 14. 친구 로비 (접속 확인 · 바로 들어가기) — PeerJS ID pbx-lobby-<내 태그>
  // =====================================================================
  function answerLobbyPing(conn) {
    let replied = false;
    function reply() {
      if (replied) return; replied = true;
      const me = getProfile();
      const hosting = (state.role === 'host' && state.code) ? { room: state.code, gameId: state.gameId, inviteUrl: state.inviteUrl } : null;
      try {
        conn.send(JSON.stringify({
          type: CTRL.LOBBY_ACK,
          name: me.name, tag: me.tag,
          gameId: hosting ? hosting.gameId : (lobbyGameId || null),
          room: hosting ? hosting.room : null,
          inviteUrl: hosting ? hosting.inviteUrl : null,
          ts: nowMs()
        }));
      } catch (e) {}
      setTimeout(function () { try { conn.close(); } catch (e) {} }, 250);
    }
    conn.on('open', reply);
    conn.on('data', function () { reply(); });
    conn.on('error', function () {});
    if (conn.open) reply();
  }

  /** 친구들이 나를 "접속 중"으로 찾을 수 있게 친구 로비(pbx-lobby-<내 태그>)를 연다 */
  function openLobby(gameId, avatar) {
    const blocker = detectBlocker();
    if (blocker) return Promise.reject(makeErr(blocker.reason, blocker.message));
    const me = getProfile();
    lobbyGameId = gameId ? sanitizeGameId(gameId) : lobbyGameId;
    lobbyAvatar = avatar || lobbyAvatar;
    const lid = lobbyPeerId(me.tag);
    if (lobbyPeer && !lobbyPeer.destroyed && lobbyTag === me.tag) return Promise.resolve({ ok: true, tag: me.tag, peerId: lid, already: true });
    closeLobby();
    lobbyTag = me.tag;

    return loadPeerJS().then(function (PeerCtor) {
      return new Promise(function (resolve, reject) {
        let p;
        try { p = new PeerCtor(lid, peerOptions()); }
        catch (e) { reject(makeErr('peer-create', MSG.PEERJS_FAIL, e)); return; }
        lobbyPeer = p;
        let done = false;
        const timer = setTimeout(function () {
          if (done) return; done = true;
          try { p.destroy(); } catch (e) {}
          if (lobbyPeer === p) lobbyPeer = null;
          reject(makeErr('timeout', MSG.PEERJS_FAIL));
        }, LOBBY_TIMEOUT);
        p.on('open', function () { if (done) return; done = true; clearTimeout(timer); resolve({ ok: true, tag: me.tag, peerId: lid }); });
        p.on('connection', answerLobbyPing);
        p.on('disconnected', function () { if (lobbyPeer === p && !p.destroyed) { try { p.reconnect(); } catch (e) {} } });
        p.on('error', function (err) {
          const t = (err && err.type) || 'unknown';
          if (!done) {
            done = true; clearTimeout(timer);
            try { p.destroy(); } catch (e) {}
            if (lobbyPeer === p) lobbyPeer = null;
            if (t === 'unavailable-id') reject(makeErr('lobby-taken', MSG.LOBBY_TAKEN, err));
            else reject(makeErr(t, MSG.PEERJS_FAIL, err));
          }
        });
      });
    });
  }

  function closeLobby() {
    const p = lobbyPeer;
    lobbyPeer = null; lobbyTag = null;
    if (p) { try { p.destroy(); } catch (e) {} }
  }

  /** 친구가 접속 중인지(friend lobby 가 열려 있는지) 확인하고, 열려 있으면 방 정보를 받는다 */
  function pingFriend(tag, timeoutMs) {
    const blocker = detectBlocker();
    if (blocker) return Promise.reject(makeErr(blocker.reason, blocker.message));
    const t = normTag(tag);
    if (!t) return Promise.reject(makeErr('bad-tag', '4자리 친구 태그가 필요해!'));
    const me = getProfile();
    if (t === me.tag) return Promise.reject(makeErr('self', '내 태그야!'));
    const wait = Math.max(3000, Math.min(20000, +timeoutMs || PING_TIMEOUT));

    return loadPeerJS().then(function (PeerCtor) {
      return new Promise(function (resolve) {
        let p;
        try { p = new PeerCtor(peerOptions()); }
        catch (e) { resolve({ online: false, reason: 'peer-create', tag: t }); return; }
        let done = false;
        function finish(res) {
          if (done) return; done = true; clearTimeout(timer);
          try { p.destroy(); } catch (e) {}
          resolve(res);
        }
        const timer = setTimeout(function () { finish({ online: false, reason: 'timeout', tag: t }); }, wait);
        p.on('open', function () {
          let conn;
          try { conn = p.connect(lobbyPeerId(t), { reliable: true, metadata: { name: me.name, tag: me.tag } }); }
          catch (e) { finish({ online: false, reason: 'connect', tag: t }); return; }
          if (!conn) { finish({ online: false, reason: 'connect', tag: t }); return; }
          conn.on('open', function () { try { conn.send(JSON.stringify({ type: 'hello', kind: 'lobby-ping', name: me.name, tag: me.tag })); } catch (e) {} });
          conn.on('data', function (data) {
            const m = parseMsg(data);
            if (m && m.type === CTRL.LOBBY_ACK) {
              finish({
                online: true, tag: t,
                name: str(m.name).trim().slice(0, 12) || ('친구 ' + t),
                gameId: m.gameId || null,
                room: normCode(m.room),
                inviteUrl: m.inviteUrl || null
              });
            }
          });
          conn.on('close', function () { finish({ online: false, reason: 'closed', tag: t }); });
          conn.on('error', function () { finish({ online: false, reason: 'error', tag: t }); });
        });
        p.on('error', function (err) {
          const et = (err && err.type) || 'unknown';
          finish({ online: false, reason: et === 'peer-unavailable' ? 'offline' : et, tag: t });
        });
      });
    });
  }

  // =====================================================================
  // 15. 상태 조회 · 수명주기
  // =====================================================================
  function getState() {
    return {
      status: state.status,
      role: state.role,
      gameId: state.gameId,
      code: state.code,
      peerId: state.peerId,
      connected: state.connected,
      partner: state.partner ? { id: state.partner.id, name: state.partner.name, avatar: state.partner.avatar, role: state.partner.role } : null,
      inviteUrl: state.inviteUrl
    };
  }

  // 페이지를 떠날 때 상대에게 작별 인사를 보낸다 (베스트 에포트)
  try {
    global.addEventListener('pagehide', function () {
      const c = state.conn;
      if (c && c.open) { try { c.send(JSON.stringify({ type: CTRL.BYE })); } catch (e) {} }
    });
  } catch (e) {}

  // =====================================================================
  // 16. 내보내기
  // =====================================================================
  global.PBNet = {
    version: VERSION,
    PEERJS_VERSION: PEERJS_VERSION,
    PEERJS_URLS: PEERJS_URLS.slice(),
    ICE_SERVERS: ICE_SERVERS.map(function (x) { return Object.assign({}, x); }),
    MSG: MSG,
    CTRL: CTRL,

    // 환경
    isAvailable: isAvailable,
    isConnected: isConnected,
    loadPeerJS: loadPeerJS,

    // 방
    createRoom: createRoom,
    joinRoom: joinRoom,
    leave: leave,
    send: send,
    sendEvent: sendEvent,
    sendThrottled: sendThrottled,
    sendEmoji: sendEmoji,
    throttle: throttle,
    getState: getState,

    // 이벤트 구독: 'status' | 'connected' | 'message' | 'emoji' | 'disconnect' | 'error'
    on: on,
    off: off,

    // URL 초대
    getUrlInvite: getUrlInvite,
    getMyFriendInviteUrl: getMyFriendInviteUrl,
    getUrlAddFriend: getUrlAddFriend,
    consumeUrlAddFriend: consumeUrlAddFriend,

    // 프로필 · 친구
    getProfile: getProfile,
    setName: setName,
    getFriends: getFriends,
    addFriend: addFriend,
    removeFriend: removeFriend,
    getDirectJoinId: getDirectJoinId,

    // 친구 로비 (접속 확인 · 바로 들어가기)
    openLobby: openLobby,
    closeLobby: closeLobby,
    pingFriend: pingFriend,

    // 도우미
    sanitizeGameId: sanitizeGameId,
    normCode: normCode,
    normTag: normTag,
    buildInviteUrl: buildInviteUrl
  };
})(window);
