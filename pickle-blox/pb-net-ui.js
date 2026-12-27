/*!
 * 짭블록스 — 친구랑 같이하기 · 친구 목록 UI (PBNetUI) v1.0.0
 * ---------------------------------------------------------------------------
 * pb-net.js (window.PBNet) 가 먼저 로드돼 있어야 한다.
 * 이 파일은 CSS 를 스스로 <style> 로 주입하므로 게임/허브의 HTML·CSS 를 고칠 필요가 없다.
 *
 *   PBNetUI.open({ gameId, avatar, name, autoJoin, view, mount, onStart, onEnd, onClose, onOpen })
 *   PBNetUI.close() / isOpen() / toast(msg) / showReactions(on, name) / showEmoji(emoji, name)
 */
(function (global) {
  'use strict';

  if (global.PBNetUI && global.PBNetUI.version === '1.0.0') return;
  const PBNet = global.PBNet;
  if (!PBNet) { if (global.console) console.warn('[PBNetUI] pb-net.js(PBNet)를 먼저 불러와야 해!'); return; }

  const VERSION = '1.0.0';
  const DEFAULT_EMOJIS = ['👋', '🔥', '😂', '👍'];
  const DEFAULTS = {
    gameId: 'game',
    gameName: '',
    avatar: null,
    name: null,
    autoJoin: null,
    view: 'menu',          // 'menu' | 'friends' | 'join'
    mount: null,           // 요소 또는 선택자 (기본: #app → body)
    emojis: DEFAULT_EMOJIS,
    onOpen: null,          // 모달이 열릴 때 (게임을 일시정지하기 좋은 곳)
    onStart: null,         // 친구와 연결됐을 때 info = { role, code, gameId, inviteUrl, partner }
    onEnd: null,           // 연결이 끊겼을 때 (친구가 나감 / 내가 끊음)
    onClose: null          // 모달이 닫힐 때
  };

  const ui = { opened: false, view: 'menu', session: false, joinCode: null, started: false };
  let curOpts = Object.assign({}, DEFAULTS);
  const els = {};
  let fixedCls = '';
  let toastTimer = 0;
  let sessionToken = 0;
  let bound = false;

  // =====================================================================
  // 스타일 (한 번만 주입)
  // =====================================================================
  const CSS = `
.pbn-overlay{position:absolute;inset:0;z-index:80;display:none;align-items:center;justify-content:center;padding:12px;
  font-family:'Pretendard',-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Noto Sans KR',sans-serif;color:#fff;
  -webkit-tap-highlight-color:transparent;box-sizing:border-box;}
.pbn-overlay *,.pbn-react *,.pbn-toast *{box-sizing:border-box;}
.pbn-overlay.pbn-fixed,.pbn-react.pbn-fixed,.pbn-toast.pbn-fixed,.pbn-floats.pbn-fixed{position:fixed;}
.pbn-overlay.show{display:flex;animation:pbnFade .14s ease-out both;}
.pbn-backdrop{position:absolute;inset:0;background:rgba(5,6,9,.72);-webkit-backdrop-filter:blur(5px);backdrop-filter:blur(5px);}
.pbn-card{position:relative;z-index:1;width:min(372px,94%);max-height:97%;overflow-y:auto;-webkit-overflow-scrolling:touch;
  background:#1B1D22;border:1px solid #363A42;border-radius:16px;padding:11px 12px;box-shadow:0 22px 60px rgba(0,0,0,.65);
  display:flex;flex-direction:column;gap:7px;touch-action:pan-y;animation:pbnCard .18s cubic-bezier(.2,.85,.25,1.08) both;}
.pbn-head{display:flex;align-items:center;gap:9px;}
.pbn-head-ico{width:38px;height:38px;border-radius:11px;display:flex;align-items:center;justify-content:center;font-size:21px;
  background:linear-gradient(180deg,#2C3037,#23262B);border:1px solid #3B3F47;flex:none;}
.pbn-head-text{display:flex;flex-direction:column;min-width:0;flex:1;}
.pbn-kicker{font-size:9px;font-weight:800;color:#00D68A;letter-spacing:.05em;}
.pbn-title{margin:0;font-size:19px;font-weight:900;letter-spacing:-.04em;line-height:1.15;color:#fff;white-space:nowrap;}
.pbn-x{width:30px;height:30px;border-radius:9px;background:#26292F;border:1px solid #3A3E46;color:#C6CAD1;font-size:13px;font-weight:900;
  display:flex;align-items:center;justify-content:center;flex:none;pointer-events:auto;touch-action:manipulation;cursor:pointer;padding:0;font-family:inherit;}
.pbn-x:active{transform:scale(.94);}
.pbn-sub{margin:0;font-size:10px;font-weight:600;color:#838992;}
.pbn-view{display:none;flex-direction:column;gap:7px;}
.pbn-view.show{display:flex;}
.pbn-big{width:100%;min-height:50px;padding:8px 12px;border-radius:11px;background:#26292F;border:1px solid #383C44;color:#fff;
  font-family:inherit;font-size:14.5px;font-weight:900;letter-spacing:-.02em;display:flex;flex-direction:column;align-items:flex-start;
  justify-content:center;gap:2px;text-align:left;pointer-events:auto;touch-action:manipulation;cursor:pointer;}
.pbn-big span{display:flex;align-items:center;gap:6px;}
.pbn-big small{font-size:10.5px;font-weight:600;color:#A4A9B2;letter-spacing:0;}
.pbn-big.primary{background:linear-gradient(180deg,#00C37C,#00A568);border-color:#20D48F;box-shadow:inset 0 1px 0 rgba(255,255,255,.22);}
.pbn-big.primary small{color:rgba(255,255,255,.84);}
.pbn-big:active{transform:scale(.978);filter:brightness(1.05);}
.pbn-fcount{display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:18px;padding:0 6px;border-radius:999px;background:#00B06F;color:#fff;font-size:11px;font-weight:900;}
.pbn-me{display:flex;align-items:center;gap:6px;padding:4px 4px 0;font-size:11px;color:#9AA0A9;font-weight:700;}
.pbn-me b{color:#E7E9EC;font-weight:800;}
.pbn-me i{font-style:normal;color:#00D68A;font-weight:800;font-variant-numeric:tabular-nums;}
.pbn-label{font-size:10.5px;font-weight:800;color:#9AA0A9;letter-spacing:.01em;text-align:center;}
.pbn-code{font-family:'Barlow Condensed','Pretendard',sans-serif;font-weight:900;font-size:60px;line-height:1;letter-spacing:.16em;padding-left:.16em;
  text-align:center;color:#fff;font-variant-numeric:tabular-nums;text-shadow:0 4px 18px rgba(0,214,138,.32);}
.pbn-code.small{font-size:38px;}
.pbn-row{display:flex;gap:6px;}
.pbn-btn{flex:1;min-height:38px;padding:0 10px;border-radius:9px;background:#26292F;border:1px solid #383C44;color:#fff;font-family:inherit;
  font-size:12px;font-weight:800;display:flex;align-items:center;justify-content:center;gap:5px;white-space:nowrap;pointer-events:auto;touch-action:manipulation;cursor:pointer;}
.pbn-btn.primary{background:#00B06F;border-color:#16C986;}
.pbn-btn:active{transform:scale(.97);background:#30343B;}
.pbn-btn.primary:active{background:#00A266;}
.pbn-btn[disabled]{opacity:.4;pointer-events:none;}
.pbn-link{font-size:10px;color:#8F96A0;background:#15171B;border:1px solid #2C3037;border-radius:8px;padding:6px 8px;word-break:break-all;
  user-select:text;-webkit-user-select:text;line-height:1.35;max-height:46px;overflow:auto;font-family:ui-monospace,Menlo,Consolas,monospace;}
.pbn-wait{display:flex;align-items:center;justify-content:center;gap:7px;font-size:11.5px;font-weight:700;color:#C9CDD4;padding:3px 0;text-align:center;}
.pbn-spin{width:13px;height:13px;border-radius:50%;border:2px solid rgba(255,255,255,.22);border-top-color:#00D68A;animation:pbnSpin .8s linear infinite;flex:none;}
.pbn-spin.off{display:none;}
.pbn-err{font-size:10.5px;font-weight:700;color:#FF9AA2;text-align:center;line-height:1.35;}
.pbn-err:empty{display:none;}
.pbn-ghost{width:100%;min-height:34px;border-radius:9px;background:transparent;border:1px dashed #3A3E46;color:#B8BCC4;font-family:inherit;
  font-size:11.5px;font-weight:800;pointer-events:auto;touch-action:manipulation;cursor:pointer;}
.pbn-ghost:active{background:#26292F;}
.pbn-code-input{width:100%;height:64px;border-radius:12px;background:#101216;border:1.5px solid #3A3E46;color:#fff;
  font-family:'Barlow Condensed','Pretendard',sans-serif;font-size:44px;font-weight:900;letter-spacing:.28em;padding:0 0 0 .28em;
  text-align:center;outline:none;font-variant-numeric:tabular-nums;pointer-events:auto;user-select:text;-webkit-user-select:text;}
.pbn-code-input:focus{border-color:#00D68A;box-shadow:0 0 0 3px rgba(0,214,138,.18);}
.pbn-code-input::placeholder{color:#3A3F47;}
.pbn-conn{display:flex;align-items:center;justify-content:center;gap:6px;font-size:13px;font-weight:800;color:#E7E9EC;}
.pbn-conn i{font-style:normal;font-weight:600;color:#9AA0A9;font-size:11.5px;}
.pbn-dot{width:8px;height:8px;border-radius:50%;background:#2BE08F;box-shadow:0 0 8px #2BE08F;flex:none;display:inline-block;}
.pbn-card-box{background:#17191D;border:1px solid #2E3238;border-radius:12px;padding:8px;display:flex;flex-direction:column;gap:6px;}
.pbn-prof{display:flex;align-items:center;gap:6px;}
.pbn-nick{flex:1;min-width:0;height:36px;border-radius:8px;background:#101216;border:1px solid #3A3E46;color:#fff;font-family:inherit;
  font-size:14px;font-weight:800;padding:0 9px;outline:none;pointer-events:auto;user-select:text;-webkit-user-select:text;}
.pbn-nick:focus{border-color:#00D68A;}
.pbn-my-tag{font-family:'Barlow Condensed','Pretendard',sans-serif;font-size:22px;font-weight:900;color:#00E29A;letter-spacing:.04em;flex:none;font-variant-numeric:tabular-nums;}
.pbn-note{margin:0;font-size:9.5px;line-height:1.45;color:#838992;word-break:keep-all;}
.pbn-addrow{display:flex;gap:5px;align-items:center;}
.pbn-add-name,.pbn-add-tag{height:36px;border-radius:8px;background:#101216;border:1px solid #3A3E46;color:#fff;font-size:13px;font-weight:700;
  padding:0 8px;outline:none;pointer-events:auto;user-select:text;-webkit-user-select:text;font-family:inherit;min-width:0;}
.pbn-add-name{flex:1.1;}
.pbn-add-tag{width:70px;flex:none;text-align:center;font-family:'Barlow Condensed','Pretendard',sans-serif;font-weight:900;font-size:17px;letter-spacing:.08em;}
.pbn-add-name:focus,.pbn-add-tag:focus{border-color:#00D68A;}
.pbn-addrow .pbn-btn{flex:none;padding:0 14px;}
.pbn-flist{display:flex;flex-direction:column;gap:5px;}
.pbn-fempty{font-size:11px;color:#838992;text-align:center;padding:10px 4px;line-height:1.5;word-break:keep-all;}
.pbn-friend{display:flex;align-items:center;gap:7px;background:#17191D;border:1px solid #2E3238;border-radius:11px;padding:6px 7px;}
.pbn-f-ava{width:32px;height:32px;border-radius:9px;background:#26292F;border:1px solid #3A3E46;display:flex;align-items:center;justify-content:center;font-size:17px;flex:none;}
.pbn-f-meta{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.25;}
.pbn-f-meta b{font-size:12.5px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.pbn-f-meta span{font-size:10.5px;font-weight:700;color:#00D68A;font-variant-numeric:tabular-nums;}
.pbn-f-stat{font-style:normal;font-size:9.5px;font-weight:700;color:#8F96A0;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.pbn-f-stat.on{color:#38E39B;}
.pbn-f-act{display:flex;flex-direction:column;gap:4px;flex:none;}
.pbn-mini{height:28px;padding:0 9px;border-radius:8px;background:#26292F;border:1px solid #3A3E46;color:#fff;font-family:inherit;font-size:10.5px;
  font-weight:800;pointer-events:auto;touch-action:manipulation;cursor:pointer;white-space:nowrap;}
.pbn-mini.go{background:#00B06F;border-color:#16C986;}
.pbn-mini.del{color:#FFB3B8;background:#2B2024;border-color:#4A3238;}
.pbn-mini:active{transform:scale(.96);}
.pbn-react{position:absolute;z-index:72;right:calc(var(--safe-r,0px) + 8px);top:50%;transform:translateY(-50%);display:none;flex-direction:column;align-items:center;gap:6px;pointer-events:none;}
.pbn-react.show{display:flex;}
.pbn-react button{pointer-events:auto;touch-action:manipulation;cursor:pointer;font-family:'Pretendard',sans-serif;}
.pbn-react-chip{display:flex;align-items:center;justify-content:center;gap:4px;height:24px;padding:0 8px;border-radius:999px;background:rgba(9,11,15,.66);border:1px solid rgba(255,255,255,.22);color:#fff;
  font-size:10px;font-weight:800;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);max-width:92px;overflow:hidden;white-space:nowrap;}
.pbn-react-chip span{overflow:hidden;text-overflow:ellipsis;}
.pbn-react-emo{width:36px;height:36px;border-radius:50%;background:rgba(9,11,15,.60);border:1px solid rgba(255,255,255,.22);font-size:18px;line-height:1;
  display:flex;align-items:center;justify-content:center;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);box-shadow:0 3px 12px rgba(0,0,0,.35);padding:0;}
.pbn-react-emo:active{transform:scale(.9);}
.pbn-floats{position:absolute;inset:0;z-index:84;overflow:hidden;pointer-events:none;}
.pbn-float{position:absolute;bottom:16%;width:64px;margin-left:-32px;display:flex;flex-direction:column;align-items:center;gap:2px;text-align:center;
  animation:pbnFloat 1.35s cubic-bezier(.2,.7,.3,1) forwards;will-change:transform,opacity;}
.pbn-float b{font-size:38px;line-height:1;filter:drop-shadow(0 4px 10px rgba(0,0,0,.5));font-weight:400;}
.pbn-float i{font-style:normal;font-size:10px;font-weight:800;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,.85);}
.pbn-toast{position:absolute;z-index:86;left:50%;top:calc(var(--safe-t,0px) + 10px);transform:translate(-50%,-8px);max-width:88%;padding:8px 14px;border-radius:999px;
  background:rgba(12,14,18,.93);border:1px solid rgba(255,255,255,.17);color:#fff;font-family:'Pretendard',sans-serif;font-size:12px;font-weight:700;text-align:center;
  line-height:1.4;opacity:0;pointer-events:none;transition:opacity .18s,transform .18s;box-shadow:0 8px 24px rgba(0,0,0,.5);word-break:keep-all;}
.pbn-toast.show{opacity:1;transform:translate(-50%,0);}
@keyframes pbnFade{from{opacity:0}to{opacity:1}}
@keyframes pbnCard{from{opacity:0;transform:translateY(8px) scale(.97)}to{opacity:1;transform:none}}
@keyframes pbnSpin{to{transform:rotate(360deg)}}
@keyframes pbnFloat{0%{opacity:0;transform:translateY(10px) scale(.7)}18%{opacity:1;transform:translateY(-10px) scale(1.08)}100%{opacity:0;transform:translateY(-130px) scale(.96)}}
/* 가로 무대가 낮은 휴대폰(예: 세로 폰을 90° 돌린 844×390 무대)에서도
   스크롤 없이 한 화면에 들어오게 JS가 .pbn-compact 를 붙인다 (무대 높이 < 470px) */
.pbn-overlay.pbn-compact{padding:8px;}
.pbn-compact .pbn-card{padding:8px 10px;gap:5px;border-radius:14px;}
.pbn-compact .pbn-head-ico{width:30px;height:30px;font-size:17px;border-radius:9px;}
.pbn-compact .pbn-kicker{font-size:8px;}
.pbn-compact .pbn-title{font-size:16.5px;}
.pbn-compact .pbn-x{width:26px;height:26px;border-radius:8px;}
.pbn-compact .pbn-sub{font-size:9px;}
.pbn-compact .pbn-view{gap:5px;}
.pbn-compact .pbn-big{min-height:40px;padding:5px 10px;font-size:13px;border-radius:10px;}
.pbn-compact .pbn-big small{font-size:9.5px;}
.pbn-compact .pbn-label{font-size:9.5px;}
.pbn-compact .pbn-code{font-size:42px;}
.pbn-compact .pbn-code.small{font-size:28px;}
.pbn-compact .pbn-btn{min-height:32px;font-size:11px;border-radius:8px;}
.pbn-compact .pbn-ghost{min-height:27px;font-size:10.5px;}
.pbn-compact .pbn-link{max-height:30px;padding:4px 7px;font-size:9px;}
.pbn-compact .pbn-wait{padding:0;font-size:10.5px;}
.pbn-compact .pbn-err{font-size:9.5px;}
.pbn-compact .pbn-code-input{height:52px;font-size:34px;border-radius:10px;}
.pbn-compact .pbn-me{font-size:10px;padding-top:0;}
.pbn-compact .pbn-card-box{padding:6px;gap:4px;border-radius:10px;}
.pbn-compact .pbn-prof{gap:5px;}
.pbn-compact .pbn-nick{height:30px;font-size:12.5px;}
.pbn-compact .pbn-my-tag{font-size:19px;}
.pbn-compact .pbn-add-name,.pbn-compact .pbn-add-tag{height:30px;font-size:12px;}
.pbn-compact .pbn-add-tag{font-size:15px;width:62px;}
.pbn-compact .pbn-note{font-size:8.5px;line-height:1.35;}
.pbn-compact .pbn-friend{padding:4px 6px;gap:6px;border-radius:9px;}
.pbn-compact .pbn-f-ava{width:26px;height:26px;font-size:14px;border-radius:7px;}
.pbn-compact .pbn-f-meta b{font-size:11.5px;}
.pbn-compact .pbn-mini{height:24px;font-size:10px;}
.pbn-compact .pbn-conn{font-size:12px;}
.pbn-react.pbn-compact{gap:4px;}
.pbn-react.pbn-compact .pbn-react-emo{width:32px;height:32px;font-size:16px;}
`;

  const HTML = `
<div class="pbn-backdrop" data-act="backdrop"></div>
<div class="pbn-card" role="dialog" aria-modal="true" aria-label="친구랑 같이하기">
  <div class="pbn-head">
    <div class="pbn-head-ico" aria-hidden="true">👥</div>
    <div class="pbn-head-text">
      <span class="pbn-kicker">짭블록스 멀티</span>
      <h2 class="pbn-title">친구랑 같이하기</h2>
    </div>
    <button class="pbn-x" type="button" data-act="close" aria-label="닫기">✕</button>
  </div>
  <p class="pbn-sub">100% 무료 · 로그인 없음 · 개인정보 없음</p>

  <!-- ===== 메뉴 ===== -->
  <div class="pbn-view" data-view="menu">
    <button class="pbn-big primary" type="button" data-act="create"><span>🏠 방 만들기</span><small>4자리 코드를 만들어 친구에게 알려 주기</small></button>
    <button class="pbn-big" type="button" data-act="join"><span>🚪 코드로 들어가기</span><small>친구가 알려 준 4자리 코드 입력</small></button>
    <button class="pbn-big" type="button" data-act="friends"><span>👥 내 친구 <b class="pbn-fcount">0</b></span><small>친구 추가 · 접속 확인 · 친구 추가 링크</small></button>
    <div class="pbn-me"><span>나</span><b class="pbn-me-name">플레이어</b><i class="pbn-me-tag">#0000</i></div>
  </div>

  <!-- ===== 방 만들기 (대기) ===== -->
  <div class="pbn-view" data-view="host">
    <div class="pbn-label">방 코드 — 친구에게 이 숫자를 알려 줘</div>
    <div class="pbn-code">····</div>
    <div class="pbn-row">
      <button class="pbn-btn primary" type="button" data-act="copy-link">📋 초대 링크 복사</button>
      <button class="pbn-btn" type="button" data-act="copy-code">📋 코드 복사</button>
    </div>
    <div class="pbn-link"></div>
    <div class="pbn-wait"><i class="pbn-spin"></i><span class="pbn-wait-text">방을 만드는 중…</span></div>
    <div class="pbn-err"></div>
    <button class="pbn-btn" type="button" data-act="host-friends">👥 친구 목록 · 접속 확인</button>
    <button class="pbn-ghost" type="button" data-act="back">← 돌아가기</button>
  </div>

  <!-- ===== 코드로 들어가기 ===== -->
  <div class="pbn-view" data-view="join">
    <label class="pbn-label" for="pbnCodeInput">친구가 알려 준 4자리 코드</label>
    <input id="pbnCodeInput" class="pbn-code-input" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="0000" aria-label="4자리 방 코드">
    <div class="pbn-err"></div>
    <button class="pbn-big primary" type="button" data-act="submit-join"><span>🚪 입장</span><small>코드만 치면 친구가 있는 게임으로 바로 들어가</small></button>
    <button class="pbn-ghost" type="button" data-act="back">← 돌아가기</button>
  </div>

  <!-- ===== 연결 중 ===== -->
  <div class="pbn-view" data-view="connecting">
    <div class="pbn-label">방 코드</div>
    <div class="pbn-code small">0000</div>
    <div class="pbn-wait"><i class="pbn-spin"></i><span class="pbn-wait-text">친구 방을 찾아가는 중…</span></div>
    <div class="pbn-err"></div>
    <button class="pbn-ghost" type="button" data-act="back">취소</button>
  </div>

  <!-- ===== 연결됨 ===== -->
  <div class="pbn-view" data-view="connected">
    <div class="pbn-conn"><i class="pbn-dot"></i><b class="pbn-conn-name">친구</b><i class="pbn-conn-sub">와 연결됐어!</i></div>
    <div class="pbn-label">방 코드</div>
    <div class="pbn-code small">0000</div>
    <div class="pbn-row">
      <button class="pbn-btn primary" type="button" data-act="copy-link">📋 초대 링크 복사</button>
      <button class="pbn-btn" type="button" data-act="copy-code">📋 코드 복사</button>
    </div>
    <button class="pbn-ghost" type="button" data-act="disconnect">🔌 연결 끊기</button>
    <button class="pbn-ghost" type="button" data-act="close">닫기</button>
  </div>

  <!-- ===== 친구 목록 ===== -->
  <div class="pbn-view" data-view="friends">
    <div class="pbn-card-box">
      <div class="pbn-label">내 프로필</div>
      <div class="pbn-prof">
        <input class="pbn-nick" type="text" maxlength="12" autocomplete="off" spellcheck="false" placeholder="닉네임" aria-label="내 닉네임">
        <span class="pbn-my-tag">#0000</span>
      </div>
      <div class="pbn-row">
        <button class="pbn-btn primary" type="button" data-act="copy-my-link">🔗 내 친구 추가 링크 복사</button>
        <button class="pbn-btn" type="button" data-act="copy-my-tag">📋 태그 복사</button>
      </div>
      <p class="pbn-note">친구가 이 링크를 열면 1탭으로 나를 친구 추가해. 친구 태그는 <b>이 기기에만</b> 저장되는 4자리 랜덤 번호야. (계정 서버 없음)</p>
    </div>
    <div class="pbn-card-box">
      <div class="pbn-label">친구 추가</div>
      <div class="pbn-addrow">
        <input class="pbn-add-name" type="text" maxlength="12" autocomplete="off" spellcheck="false" placeholder="이름(선택)" aria-label="친구 이름">
        <input class="pbn-add-tag" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" spellcheck="false" placeholder="1234" aria-label="친구 태그 4자리">
        <button class="pbn-btn" type="button" data-act="add-friend">추가</button>
      </div>
      <div class="pbn-err pbn-fadd-err"></div>
    </div>
    <div class="pbn-flist"></div>
    <button class="pbn-ghost" type="button" data-act="back">← 돌아가기</button>
  </div>
</div>`;

  // =====================================================================
  // DOM 준비
  // =====================================================================
  function resolveMount(m) {
    if (m && typeof m === 'object' && m.nodeType === 1) return m;
    if (typeof m === 'string') { try { const el = document.querySelector(m); if (el) return el; } catch (e) {} }
    return document.getElementById('app') || document.body || document.documentElement;
  }

  function ensureDom() {
    if (els.overlay) return;
    if (!document.getElementById('pbnStyle')) {
      const st = document.createElement('style');
      st.id = 'pbnStyle';
      st.textContent = CSS;
      (document.head || document.documentElement).appendChild(st);
    }
    const mount = resolveMount(curOpts.mount);
    try {
      const pos = global.getComputedStyle(mount).position;
      fixedCls = (pos === 'static') ? ' pbn-fixed' : '';
    } catch (e) { fixedCls = ''; }

    const ov = document.createElement('div');
    ov.className = 'pbn-overlay' + fixedCls;
    ov.setAttribute('aria-hidden', 'true');
    ov.dataset.view = 'menu';
    ov.innerHTML = HTML;
    mount.appendChild(ov);
    els.overlay = ov;
    els.card = ov.querySelector('.pbn-card');
    els.views = {};
    ov.querySelectorAll('.pbn-view').forEach(function (v) { els.views[v.dataset.view] = v; });
    els.fcount = ov.querySelector('.pbn-fcount');
    els.meName = ov.querySelector('.pbn-me-name');
    els.meTag = ov.querySelector('.pbn-me-tag');
    els.hostView = els.views.host;
    els.hostCode = els.hostView.querySelector('.pbn-code');
    els.hostLink = els.hostView.querySelector('.pbn-link');
    els.hostWaitText = els.hostView.querySelector('.pbn-wait-text');
    els.hostSpin = els.hostView.querySelector('.pbn-spin');
    els.hostErr = els.hostView.querySelector('.pbn-err');
    els.hostCopyLink = els.hostView.querySelector('[data-act="copy-link"]');
    els.codeInput = ov.querySelector('#pbnCodeInput');
    els.joinErr = els.views.join.querySelector('.pbn-err');
    els.connCode = els.views.connecting.querySelector('.pbn-code');
    els.connWaitText = els.views.connecting.querySelector('.pbn-wait-text');
    els.connErr = els.views.connecting.querySelector('.pbn-err');
    els.connName = els.views.connected.querySelector('.pbn-conn-name');
    els.connSub = els.views.connected.querySelector('.pbn-conn-sub');
    els.connCodeShow = els.views.connected.querySelector('.pbn-code');
    els.nick = ov.querySelector('.pbn-nick');
    els.myTag = ov.querySelector('.pbn-my-tag');
    els.addName = ov.querySelector('.pbn-add-name');
    els.addTag = ov.querySelector('.pbn-add-tag');
    els.faddErr = ov.querySelector('.pbn-fadd-err');
    els.flist = ov.querySelector('.pbn-flist');

    const floats = document.createElement('div');
    floats.className = 'pbn-floats' + fixedCls;
    floats.setAttribute('aria-hidden', 'true');
    mount.appendChild(floats);
    els.floats = floats;

    const toastEl = document.createElement('div');
    toastEl.className = 'pbn-toast' + fixedCls;
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');
    mount.appendChild(toastEl);
    els.toast = toastEl;
    els.mount = mount;

    bindOverlay(ov);
    updateCompact();
    try { if (global.ResizeObserver) { compactRO = new ResizeObserver(updateCompact); compactRO.observe(mount); } } catch (e) {}
    global.addEventListener('resize', updateCompact);
    if (!bound) {
      bound = true;
      PBNet.on('emoji', function (emoji, from) { showEmoji(emoji, from && from.name); });
      PBNet.on('disconnect', function (info) { handleDisconnected(info); });
      PBNet.on('status', function (status) {
        if (status === 'idle' && ui.session) { ui.session = false; showReactions(false); }
      });
    }
  }

  let compactRO = null;
  function updateCompact() {
    if (!els.overlay) return;
    const h = (els.mount && els.mount.clientHeight) || global.innerHeight || 0;
    const on = h > 0 && h < 470;
    els.overlay.classList.toggle('pbn-compact', on);
    if (els.react) els.react.classList.toggle('pbn-compact', on);
  }

  function bindOverlay(ov) {
    // 게임 캔버스로 입력이 새지 않게 막는다
    ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu'].forEach(function (t) {
      ov.addEventListener(t, function (e) { e.stopPropagation(); }, false);
    });
    ['keydown', 'keyup', 'keypress'].forEach(function (t) {
      ov.addEventListener(t, function (e) {
        e.stopPropagation();
        if (e.type !== 'keydown') return;
        if (e.key === 'Enter') {
          const v = ui.view;
          if (v === 'join') { e.preventDefault(); submitJoin(); }
          else if (e.target === els.addName || e.target === els.addTag) { e.preventDefault(); addFriendFromInputs(); }
          else if (e.target === els.nick) { e.preventDefault(); els.nick.blur(); }
        } else if (e.key === 'Escape') {
          backOrClose();
        }
      }, false);
    });

    ov.addEventListener('click', function (e) {
      const el = e.target.closest('[data-act]');
      if (!el) return;
      const act = el.dataset.act;
      if (act === 'backdrop') { close(); return; }
      if (act === 'close') { close(); return; }
      if (act === 'create') { createFlow(); return; }
      if (act === 'join') { showJoinView(); return; }
      if (act === 'submit-join') { submitJoin(); return; }
      if (act === 'back') { backOrClose(); return; }
      if (act === 'copy-link') { copyInviteLink(); return; }
      if (act === 'copy-code') { copyCode(); return; }
      if (act === 'friends') { ui.friendReturn = null; openFriendsView(); return; }
      if (act === 'host-friends') { ui.friendReturn = 'host'; openFriendsView(); return; }
      if (act === 'add-friend') { addFriendFromInputs(); return; }
      if (act === 'copy-my-link') { copyMyLink(); return; }
      if (act === 'copy-my-tag') { copyMyTag(); return; }
      if (act === 'disconnect') { disconnectLocal(); return; }
    });

    els.codeInput.addEventListener('input', function () {
      const v = els.codeInput.value.replace(/\D/g, '').slice(0, 4);
      if (els.codeInput.value !== v) els.codeInput.value = v;
      els.joinErr.textContent = '';
    });
    els.addTag.addEventListener('input', function () {
      const v = els.addTag.value.replace(/\D/g, '').slice(0, 4);
      if (els.addTag.value !== v) els.addTag.value = v;
      els.faddErr.textContent = '';
    });
    els.nick.addEventListener('change', function () {
      const p = PBNet.setName(els.nick.value);
      els.nick.value = p.name;
      refreshProfileUI();
      toast('닉네임 저장됨 ✓');
    });
  }

  // =====================================================================
  // 보기 전환
  // =====================================================================
  function setView(view) {
    ui.view = view;
    if (!els.overlay) return;
    els.overlay.dataset.view = view;
    Object.keys(els.views).forEach(function (k) { els.views[k].classList.toggle('show', k === view); });
  }

  function refreshProfileUI() {
    if (!els.overlay) return;
    const me = PBNet.getProfile();
    els.meName.textContent = me.name;
    els.meTag.textContent = '#' + me.tag;
    els.myTag.textContent = '#' + me.tag;
    els.nick.value = me.name;
    els.fcount.textContent = String(PBNet.getFriends().length);
  }

  // =====================================================================
  // 열기 / 닫기
  // =====================================================================
  function open(opts) {
    opts = opts || {};
    curOpts = Object.assign({}, DEFAULTS, opts);
    curOpts.gameId = PBNet.sanitizeGameId(curOpts.gameId);
    if (!Array.isArray(curOpts.emojis) || !curOpts.emojis.length) curOpts.emojis = DEFAULT_EMOJIS;

    // 허브 닉네임(opts.name)이 있고 프로필이 기본값이면 맞춰 준다
    if (curOpts.name) {
      const pf = PBNet.getProfile();
      if (pf.name === '플레이어' && String(curOpts.name).trim()) PBNet.setName(curOpts.name);
    }

    ensureDom();
    if (curOpts.mount && els.mount !== resolveMount(curOpts.mount)) {
      // 다른 무대로 옮겨 달라는 요청 — 다시 만든다
      try { els.overlay.remove(); els.floats.remove(); els.toast.remove(); if (els.react) els.react.remove(); } catch (e) {}
      els.overlay = null; els.react = null;
      ensureDom();
    }
    if (curOpts.zIndex) { els.overlay.style.zIndex = String(curOpts.zIndex); }

    refreshProfileUI();

    // 1) URL ?addfriend=TAG&name=.. → 1탭 친구 추가
    let added = null;
    try { added = PBNet.consumeUrlAddFriend(); } catch (e) {}
    const st = PBNet.getState();

    if (added && added.ok) {
      setView('friends'); renderFriends();
      toast('👥 친구 추가됨: ' + added.friend.name + ' (#' + added.friend.tag + ')', 3200);
    } else if (added && added.reason === 'self') {
      toast('그건 내 친구 태그야!');
      setView('menu');
    } else if (st.connected) {
      fillConnected(st.partner, st);
      setView('connected');
    } else if (st.role === 'host' && st.status === 'waiting' && st.code) {
      ui.friendReturn = null;
      fillHost({ code: st.code, inviteUrl: st.inviteUrl, waiting: true });
      setView('host');
    } else if (curOpts.autoJoin) {
      startJoin(curOpts.autoJoin);
    } else if (curOpts.view === 'create') {
      createFlow();
    } else if (curOpts.view === 'join') {
      showJoinView();
    } else {
      setView(curOpts.view === 'friends' ? 'friends' : 'menu');
      if (curOpts.view === 'friends') { refreshProfileUI(); renderFriends(); }
    }

    updateCompact();
    els.overlay.classList.add('show');
    els.overlay.setAttribute('aria-hidden', 'false');
    ui.opened = true;

    // 친구가 나를 "접속 중"으로 찾을 수 있게 친구 로비를 열어 둔다 (실패는 조용히 무시)
    ensureLobby();
    try { if (typeof curOpts.onOpen === 'function') curOpts.onOpen(); } catch (e) {}

    if (ui.view === 'join') setTimeout(function () { try { els.codeInput.focus(); } catch (e) {} }, 70);
  }

  function ensureLobby() {
    try {
      const av = PBNet.isAvailable();
      if (!av.ok) return;
      PBNet.openLobby(curOpts.gameId, curOpts.avatar).catch(function () {});
    } catch (e) {}
  }

  function close() {
    if (!els.overlay) return;
    els.overlay.classList.remove('show');
    els.overlay.setAttribute('aria-hidden', 'true');
    ui.opened = false;
    try { if (typeof curOpts.onClose === 'function') curOpts.onClose(); } catch (e) {}
  }

  function backOrClose() {
    const v = ui.view;
    if (v === 'host') {
      PBNet.leave();
      setView('menu'); refreshProfileUI();
    } else if (v === 'connecting') {
      PBNet.leave();
      showJoinView(true);
    } else if (v === 'friends' && ui.friendReturn === 'host') {
      ui.friendReturn = null;
      const st = PBNet.getState();
      if (st.role === 'host' && st.status === 'waiting' && st.code) { fillHost({ code: st.code, inviteUrl: st.inviteUrl, waiting: true }); setView('host'); }
      else { setView('menu'); refreshProfileUI(); }
    } else if (v === 'join' || v === 'friends' || v === 'connected') {
      setView('menu'); refreshProfileUI();
    } else {
      close();
    }
  }

  // =====================================================================
  // 방 만들기 / 코드로 들어가기
  // =====================================================================
  function fillHost(st) {
    els.hostCode.textContent = st.code || '····';
    if (st.inviteUrl) {
      els.hostLink.textContent = st.inviteUrl;
      els.hostCopyLink.removeAttribute('disabled');
    } else {
      els.hostLink.textContent = '이 환경에서는 초대 링크를 만들 수 없어 — 4자리 코드를 직접 알려 줘!';
      els.hostCopyLink.setAttribute('disabled', 'disabled');
    }
    els.hostSpin.classList.remove('off');
    els.hostWaitText.textContent = st.waiting ? '친구가 들어오기를 기다리는 중…' : '방을 만드는 중…';
    els.hostErr.textContent = '';
  }

  function createFlow() {
    setView('host');
    fillHost({ code: '····', inviteUrl: null, waiting: false });
    const token = ++sessionToken;
    PBNet.createRoom(curOpts.gameId, curOpts.avatar, sessionCallbacks(token)).then(function (res) {
      if (token !== sessionToken) return;
      fillHost({ code: res.code, inviteUrl: res.inviteUrl, waiting: true });
    }).catch(function (err) {
      if (token !== sessionToken) return;
      if (err && err.code === 'cancelled') return;
      els.hostSpin.classList.add('off');
      els.hostWaitText.textContent = '방을 만들지 못했어';
      els.hostErr.textContent = (err && err.message) || PBNet.MSG.CREATE_FAIL;
    });
  }

  function showJoinView(keepCode) {
    setView('join');
    els.joinErr.textContent = '';
    if (!keepCode) els.codeInput.value = '';
    setTimeout(function () { try { els.codeInput.focus(); } catch (e) {} }, 60);
  }

  function submitJoin() {
    const code = PBNet.normCode(els.codeInput.value);
    if (!code) { els.joinErr.textContent = PBNet.MSG.BAD_CODE; return; }
    startJoin(code);
  }

  function startJoin(rawCode) {
    const code = PBNet.normCode(rawCode);
    if (!code) return;
    ui.joinCode = code;
    els.connCode.textContent = code;
    els.connErr.textContent = '';
    els.connWaitText.textContent = '친구 방을 찾아가는 중…';
    setView('connecting');
    const token = ++sessionToken;
    PBNet.joinRoom(curOpts.gameId, code, curOpts.avatar, sessionCallbacks(token)).catch(function (err) {
      if (token !== sessionToken) return;
      if (err && err.code === 'cancelled') return;
      showJoinView(true);
      els.codeInput.value = code;
      els.joinErr.textContent = (err && err.message) || PBNet.MSG.JOIN_TIMEOUT;
    });
  }

  function sessionCallbacks(token) {
    return {
      onConnected: function (peer) {
        if (token !== sessionToken) return;
        handleConnected(peer);
      }
    };
  }

  function handleConnected(peer) {
    const st = PBNet.getState();
    ui.session = true;
    ui.started = true;
    const name = (peer && peer.name) || (st.partner && st.partner.name) || '친구';
    fillConnected(peer, st);
    setView('connected');
    close();     // onClose 호출 + 모달 숨김
    showReactions(true, name);
    toast('🟢 ' + name + '와 연결됐어!', 2000);
    const info = {
      role: st.role, code: st.code, gameId: st.gameId, inviteUrl: st.inviteUrl, peerId: st.peerId,
      partner: { id: peer && peer.id, name: name, avatar: peer && peer.avatar, role: peer && peer.role }
    };
    try { if (typeof curOpts.onStart === 'function') curOpts.onStart(info); } catch (e) { if (global.console) console.warn(e); }
  }

  function fillConnected(peer, st) {
    const name = (peer && peer.name) || (st.partner && st.partner.name) || '친구';
    els.connName.textContent = name;
    els.connSub.textContent = (st.role === 'guest') ? '의 방에 들어왔어!' : '가 방에 들어왔어!';
    els.connCodeShow.textContent = st.code || '····';
  }

  function handleDisconnected(info) {
    if (!ui.session) return;
    ui.session = false;
    showReactions(false);
    toast('친구가 나갔어. 다시 같이하려면 "친구랑 같이하기"를 눌러 줘.', 3000);
    try { if (typeof curOpts.onEnd === 'function') curOpts.onEnd(info || { reason: 'friend-left' }); } catch (e) {}
    if (ui.opened) {
      const st = PBNet.getState();
      if (st.role === 'host' && st.status === 'waiting' && st.code) { fillHost({ code: st.code, inviteUrl: st.inviteUrl, waiting: true }); setView('host'); }
      else { setView('menu'); refreshProfileUI(); }
    }
  }

  function disconnectLocal() {
    const wasSession = ui.session;
    ui.session = false;              // PBNet.leave() 가 'idle' 상태를 내보내기 전에 먼저 내려 둔다
    PBNet.leave();
    showReactions(false);
    if (wasSession) {
      try { if (typeof curOpts.onEnd === 'function') curOpts.onEnd({ reason: 'local' }); } catch (e) {}
    }
    setView('menu'); refreshProfileUI();
    toast('연결을 끊었어');
  }

  // =====================================================================
  // 복사
  // =====================================================================
  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      (document.body || document.documentElement).appendChild(ta);
      ta.select();
      try { ta.setSelectionRange(0, text.length); } catch (e) {}
      const ok = document.execCommand && document.execCommand('copy');
      ta.remove();
      return !!ok;
    } catch (e) { return false; }
  }

  function copyText(text) {
    if (!text) return Promise.resolve(false);
    try {
      if (global.navigator && navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return fallbackCopy(text); });
      }
    } catch (e) {}
    return Promise.resolve(fallbackCopy(text));
  }

  function copyInviteLink() {
    const st = PBNet.getState();
    const url = st.inviteUrl || null;
    if (!url) { toast('초대 링크가 없어 — 4자리 코드를 직접 알려 줘!'); return; }
    copyText(url).then(function (ok) {
      toast(ok ? '📋 초대 링크 복사됨 ✓ 카톡에 붙여넣어!' : '복사가 막혔어 — 위 링크를 길게 눌러 복사해 줘');
    });
  }

  function copyCode() {
    const code = PBNet.getState().code;
    if (!code) { toast('아직 방 코드가 없어'); return; }
    copyText(code).then(function (ok) { toast(ok ? ('📋 코드 ' + code + ' 복사됨 ✓') : '복사가 막혔어'); });
  }

  function copyMyLink() {
    const url = PBNet.getMyFriendInviteUrl();
    if (!url) { toast('이 환경에서는 링크를 만들 수 없어 — 내 태그 #' + PBNet.getProfile().tag + ' 를 알려 줘!'); return; }
    copyText(url).then(function (ok) {
      toast(ok ? '📋 내 친구 추가 링크 복사됨 ✓ 친구에게 보내 줘!' : '복사가 막혔어 — 내 태그 #' + PBNet.getProfile().tag + ' 를 직접 알려 줘');
    });
  }

  function copyMyTag() {
    const tag = PBNet.getProfile().tag;
    copyText(tag).then(function (ok) { toast(ok ? ('📋 내 태그 #' + tag + ' 복사됨 ✓') : '복사가 막혔어'); });
  }

  // =====================================================================
  // 친구 목록
  // =====================================================================
  function openFriendsView() {
    setView('friends');
    refreshProfileUI();
    renderFriends();
  }

  function renderFriends() {
    if (!els.flist) return;
    const list = PBNet.getFriends();
    els.fcount.textContent = String(list.length);
    els.flist.innerHTML = '';
    if (!list.length) {
      const d = document.createElement('div');
      d.className = 'pbn-fempty';
      d.textContent = '아직 친구가 없어. 위에서 친구 태그를 입력하거나, 친구에게 내 "친구 추가 링크"를 보내 줘!';
      els.flist.appendChild(d);
      return;
    }
    const rows = [];
    list.forEach(function (f) {
      const row = buildFriendRow(f);
      els.flist.appendChild(row);
      rows.push({ row: row, tag: f.tag });
    });
    // 접속 확인은 앞의 6명까지 자동으로 (너무 많으면 버튼으로)
    rows.slice(0, 6).forEach(function (it, i) {
      setTimeout(function () { if (it.row.isConnected) pingRow(it.row, it.tag); }, 300 + i * 320);
    });
  }

  function buildFriendRow(f) {
    const row = document.createElement('div');
    row.className = 'pbn-friend';
    row.dataset.tag = f.tag;

    const ava = document.createElement('div');
    ava.className = 'pbn-f-ava'; ava.textContent = '🙂'; ava.setAttribute('aria-hidden', 'true');
    row.appendChild(ava);

    const meta = document.createElement('div');
    meta.className = 'pbn-f-meta';
    const b = document.createElement('b'); b.textContent = f.name;
    const sp = document.createElement('span'); sp.textContent = '#' + f.tag + (f.memo ? (' · ' + f.memo) : '');
    const stat = document.createElement('em'); stat.className = 'pbn-f-stat'; stat.textContent = '접속 확인 전';
    meta.appendChild(b); meta.appendChild(sp); meta.appendChild(stat);
    row.appendChild(meta);

    const act = document.createElement('div');
    act.className = 'pbn-f-act';
    const ping = document.createElement('button');
    ping.type = 'button'; ping.className = 'pbn-mini'; ping.textContent = '확인';
    ping.addEventListener('click', function (e) { e.stopPropagation(); pingRow(row, f.tag); });
    const del = document.createElement('button');
    del.type = 'button'; del.className = 'pbn-mini del'; del.textContent = '삭제';
    del.addEventListener('click', function (e) {
      e.stopPropagation();
      if (del.dataset.armed === '1') {
        PBNet.removeFriend(f.tag);
        toast('친구를 삭제했어');
        renderFriends();
        return;
      }
      del.dataset.armed = '1'; del.textContent = '정말?';
      setTimeout(function () { if (del.isConnected) { del.dataset.armed = ''; del.textContent = '삭제'; } }, 2500);
    });
    act.appendChild(ping); act.appendChild(del);
    row.appendChild(act);
    return row;
  }

  function pingRow(row, tag) {
    const stat = row.querySelector('.pbn-f-stat');
    if (stat) { stat.className = 'pbn-f-stat'; stat.textContent = '확인 중…'; }
    const oldGo = row.querySelector('.pbn-mini.go');
    if (oldGo) oldGo.remove();
    PBNet.pingFriend(tag, 5000).then(function (res) {
      if (!row.isConnected) return;
      if (!stat) return;
      if (res.online) {
        stat.classList.add('on');
        if (res.room && res.gameId === curOpts.gameId) {
          stat.textContent = '🟢 온라인 · 방 코드 ' + res.room + ' 에서 기다리는 중';
          addGoButton(row, res.room);
        } else if (res.room) {
          stat.textContent = '🟢 온라인 · 다른 게임(' + res.gameId + ') 방 대기 중';
        } else {
          stat.textContent = '🟢 온라인 (지금은 방을 안 열었어)';
        }
      } else {
        stat.textContent = res.reason === 'timeout' ? '⚪ 응답 없음 (오프라인?)' : '⚪ 오프라인';
      }
    }).catch(function (err) {
      if (stat && row.isConnected) stat.textContent = '⚪ ' + ((err && err.message) || '확인하지 못했어');
    });
  }

  function addGoButton(row, room) {
    const act = row.querySelector('.pbn-f-act');
    if (!act) return;
    const go = document.createElement('button');
    go.type = 'button'; go.className = 'pbn-mini go'; go.textContent = '🚪 들어가기';
    go.addEventListener('click', function (e) { e.stopPropagation(); startJoin(room); });
    act.insertBefore(go, act.firstChild);
  }

  function addFriendFromInputs() {
    const tag = els.addTag.value.replace(/\D/g, '');
    const name = els.addName.value.trim();
    if (tag.length !== 4) { els.faddErr.textContent = '친구 태그 4자리 숫자를 입력해 줘!'; return; }
    const res = PBNet.addFriend({ tag: tag, name: name });
    if (!res.ok) {
      els.faddErr.textContent = res.reason === 'self' ? '그건 내 태그야!' : (res.reason === 'bad-tag' ? '4자리 숫자 태그를 입력해 줘!' : '추가하지 못했어');
      return;
    }
    els.faddErr.textContent = '';
    els.addTag.value = ''; els.addName.value = '';
    toast((res.added ? '👥 친구 추가됨: ' : '👥 친구 정보 업데이트: ') + res.friend.name + ' (#' + res.friend.tag + ')');
    renderFriends();
  }

  // =====================================================================
  // 이모지 반응 · 떠다니는 이모지 · 토스트
  // =====================================================================
  function ensureReactionBar() {
    if (els.react) return;
    const bar = document.createElement('div');
    bar.className = 'pbn-react' + fixedCls;
    const chip = document.createElement('button');
    chip.type = 'button'; chip.className = 'pbn-react-chip'; chip.setAttribute('aria-label', '연결 정보 · 친구랑 같이하기 열기');
    const dot = document.createElement('i'); dot.className = 'pbn-dot';
    const nm = document.createElement('span'); nm.textContent = '친구';
    chip.appendChild(dot); chip.appendChild(nm);
    chip.addEventListener('click', function (e) { e.stopPropagation(); open(curOpts); });
    bar.appendChild(chip);
    (curOpts.emojis || DEFAULT_EMOJIS).forEach(function (em) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'pbn-react-emo'; b.textContent = em;
      b.setAttribute('aria-label', '이모지 ' + em + ' 보내기');
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        if (!PBNet.isConnected()) return;
        PBNet.sendEmoji(em);
        showEmoji(em, '나');
      });
      bar.appendChild(b);
    });
    els.mount.appendChild(bar);
    els.react = bar;
    updateCompact();
  }

  function showReactions(on, name) {
    ensureDom();
    ensureReactionBar();
    if (on) {
      const nm = els.react.querySelector('.pbn-react-chip span');
      if (nm) nm.textContent = name || '친구';
      els.react.classList.add('show');
    } else {
      els.react.classList.remove('show');
    }
  }

  function showEmoji(emoji, name) {
    ensureDom();
    const e = Array.from(String(emoji || '')).slice(0, 2).join('');
    if (!e) return;
    const s = document.createElement('span');
    s.className = 'pbn-float';
    s.style.left = (18 + Math.random() * 64) + '%';
    const b = document.createElement('b'); b.textContent = e;
    s.appendChild(b);
    if (name) { const i = document.createElement('i'); i.textContent = String(name).slice(0, 12); s.appendChild(i); }
    els.floats.appendChild(s);
    setTimeout(function () { try { s.remove(); } catch (err) {} }, 1400);
  }

  function toast(msg, ms) {
    ensureDom();
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.classList.remove('show'); }, ms || 2400);
  }

  // =====================================================================
  // 내보내기
  // =====================================================================
  global.PBNetUI = {
    version: VERSION,
    DEFAULT_EMOJIS: DEFAULT_EMOJIS.slice(),
    open: open,
    openFriends: function (opts) { open(Object.assign({}, opts || {}, { view: 'friends' })); },
    close: close,
    isOpen: function () { return ui.opened; },
    showReactions: showReactions,
    hideReactions: function () { showReactions(false); },
    showEmoji: showEmoji,
    toast: toast
  };
})(window);
