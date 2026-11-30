#!/usr/bin/env python3
"""앱스 스크립트 웹 앱 코드(apps-script/Code.gs) 확인.

여기서는 구글 서버에 배포할 수 없으므로(사용자 계정 필요), Code.gs 를
브라우저(크로미움) 안에서 DriveApp·ContentService·Utilities 같은 구글 서비스를
가짜 객체로 바꿔 끼워 실행합니다. 문법이 맞는지, 그리고
  ping / list / image / images / save / update / delete / 토큰 거부 / 폴더 오류
가 기대한 JSON 을 돌려주는지 봅니다.

사용:
    python3 tools/test_apps_script.py
"""
import json
import os
import sys

ENV = dict(os.environ)
ENV["LD_LIBRARY_PATH"] = ":".join([
    "/workspace/.cache/libs/usr/lib/x86_64-linux-gnu",
    "/workspace/.cache/libs/lib/x86_64-linux-gnu",
    "/workspace/.cache/libs/usr/lib",
    ENV.get("LD_LIBRARY_PATH", ""),
])
os.environ["LD_LIBRARY_PATH"] = ENV["LD_LIBRARY_PATH"]

from playwright.sync_api import sync_playwright  # noqa: E402

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CODE_GS = os.path.join(HERE, "apps-script", "Code.gs")

results = []


def check(cond, label):
    results.append((bool(cond), label))
    print(("PASS  " if cond else "FAIL  ") + label)
    return cond


HARNESS = r"""
(src) => {
  /* ---- 가짜 구글 서비스 ---- */
  const state = { props: { TOKEN: 'test-token-123', FOLDER_ID: 'FOLDER1' }, files: [], seq: 0, created: [] };

  function textOut(text) {
    return {
      text: String(text), mimeType: 'text/plain',
      setMimeType(m) { this.mimeType = m; return this; },
      getContent() { return this.text; }
    };
  }

  const ContentService = {
    MimeType: { JSON: 'application/json', JAVASCRIPT: 'application/javascript', TEXT: 'text/plain' },
    createTextOutput: (t) => textOut(t)
  };

  const PropertiesService = {
    getScriptProperties: () => ({ getProperty: (k) => (k in state.props ? state.props[k] : null) })
  };

  function makeFile(name, mime, bytes) {
    state.seq += 1;
    const f = {
      id: 'file' + state.seq + '-' + Math.random().toString(36).slice(2, 6),
      name: name, mime: mime, desc: '', bytesArr: bytes || [], bytes: (bytes || []).length,
      created: new Date('2026-12-01T09:30:00Z'), trashed: false,
      getId() { return this.id; },
      getName() { return this.name; },
      setName(n) { this.name = n; },
      getMimeType() { return this.mime; },
      getDescription() { return this.desc; },
      setDescription(d) { this.desc = d; },
      getSize() { return this.bytes; },
      getDateCreated() { return this.created; },
      setTrashed(v) { this.trashed = v; },
      getBlob() {
        const self = this;
        return { getContentType: () => self.mime, getBytes: () => self.bytesArr };
      }
    };
    state.files.push(f);
    return f;
  }

  const folder = {
    getName: () => '우리 가족 앨범',
    getFiles: () => {
      const rows = state.files.filter((f) => !f.trashed);
      let i = 0;
      return { hasNext: () => i < rows.length, next: () => rows[i++] };
    },
    createFile: (blob) => {
      const bytes = Array.prototype.slice.call(blob.__bytes || []);
      return makeFile(blob.getName(), blob.getContentType(), bytes);
    }
  };

  const DriveApp = {
    getFolderById: (id) => {
      if (String(id) !== 'FOLDER1') throw new Error('폴더를 찾을 수 없습니다: ' + id);
      return folder;
    },
    getFileById: (id) => {
      const hit = state.files.find((f) => f.id === id && !f.trashed);
      if (!hit) throw new Error('파일을 찾을 수 없습니다: ' + id);
      return hit;
    }
  };

  function b64encode(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 1) s += String.fromCharCode(bytes[i] & 255);
    return btoa(s);
  }
  function b64decode(str) {
    const bin = atob(String(str));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
    return out;
  }

  const Utilities = {
    base64Encode: (bytes) => b64encode(Array.prototype.slice.call(bytes)),
    base64Decode: (str) => b64decode(str),
    newBlob: (bytes, mime, name) => ({
      __bytes: Array.prototype.slice.call(bytes),
      getName: () => name,
      getContentType: () => mime
    }),
    formatDate: (d, tz, fmt) => {
      const p = (n) => String(n).padStart(2, '0');
      const date = d instanceof Date ? d : new Date(d);
      return date.getFullYear() + '-' + p(date.getMonth() + 1) + '-' + p(date.getDate());
    }
  };

  const Session = { getScriptTimeZone: () => 'Asia/Seoul' };
  const Logger = { log: (m) => { state.logs = state.logs || []; state.logs.push(String(m)); } };

  /* ---- Code.gs 실행 ---- */
  const factory = new Function(
    'ContentService', 'PropertiesService', 'DriveApp', 'Utilities', 'Session', 'Logger',
    src + ';\nreturn {doGet: doGet, doPost: doPost, readConfig_: readConfig_, cleanName_: cleanName_, listPhotos_: listPhotos_};'
  );
  window.__album = factory(ContentService, PropertiesService, DriveApp, Utilities, Session, Logger);
  window.__state = state;
  return true;
}
"""


def main():
    if not os.path.exists(CODE_GS):
        print("Code.gs 를 찾지 못했습니다:", CODE_GS)
        sys.exit(1)
    src = open(CODE_GS, encoding="utf-8").read()

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()

        # 1) 문법
        try:
            page.evaluate(HARNESS, src)
            check(True, "Code.gs 문법: 브라우저에서 함수로 파싱됨")
        except Exception as exc:  # noqa: BLE001
            check(False, "Code.gs 문법 → " + str(exc)[:300])
            browser.close()
            print("\n결과: %d개 중 %d개 통과" % (len(results), len([r for r in results if r[0]])))
            sys.exit(1)

        def call_get(params):
            return page.evaluate("(p) => window.__album.doGet({ parameter: p })", params)

        def call_post(body):
            raw = body if isinstance(body, str) else json.dumps(body, ensure_ascii=False)
            return page.evaluate(
                "(t) => window.__album.doPost({ postData: { contents: t, type: 'text/plain' } })", raw)

        def payload(out):
            try:
                return json.loads(out["text"])
            except Exception:  # noqa: BLE001
                return {}

        # 2) ping — 토큰 확인 후 폴더 이름
        out = call_get({"token": "test-token-123", "action": "ping"})
        data = payload(out)
        check(out["mimeType"] == "application/json", "ping: JSON MIME 으로 응답")
        check(data.get("ok") is True and data.get("folder") == "우리 가족 앨범", "ping: 설정이 맞으면 폴더 이름을 돌려줌")
        check("version" in data, "ping: 버전 표시")

        # 3) 토큰이 틀리면 거부
        data = payload(call_get({"token": "nope", "action": "list"}))
        check(data.get("ok") is False and "암호" in (data.get("error") or ""), "틀린 암호는 거부")

        # 4) JSONP(callback) 형태
        out = call_get({"token": "test-token-123", "action": "list", "callback": "cb1"})
        check(out["text"].startswith("cb1(") and out["text"].rstrip().endswith(");"),
              "callback 이 오면 JSONP 로 감싸 응답")
        check(out["mimeType"] == "application/javascript", "JSONP 응답 MIME 은 javascript")

        # 5) 빈 목록
        data = payload(call_get({"token": "test-token-123", "action": "list"}))
        check(data.get("ok") is True and data.get("photos") == [], "list: 처음에는 빈 목록")

        # 6) 저장(POST, text/plain JSON)
        raw_bytes = bytes(range(0, 200))
        import base64
        b64 = base64.b64encode(raw_bytes).decode()
        data = payload(call_post({
            "token": "test-token-123", "action": "save",
            "name": "2026-12-01_1830_예주 생일.jpg", "mimeType": "image/jpeg", "dataBase64": b64,
            "caption": "예주 생일 파티", "date": "2026-12-01", "w": 1080, "h": 720,
            "uploadedBy": "", "clientId": "ph-test1"
        }))
        check(data.get("ok") is True and (data.get("photo") or {}).get("id"), "save: 사진 저장하고 id 를 돌려줌")
        photo_id = (data.get("photo") or {}).get("id", "")
        check((data.get("photo") or {}).get("caption") == "예주 생일 파티", "save: 캡션을 파일 설명에 기록")
        stored = page.evaluate("() => window.__state.files.map((f) => ({ name: f.name, bytes: f.bytes, desc: f.desc }))")
        check(len(stored) == 1 and stored[0]["bytes"] == len(raw_bytes), "save: 사진 바이트가 그대로 저장됨")
        try:
            desc = json.loads(stored[0]["desc"])
        except Exception:  # noqa: BLE001
            desc = {}
        check(desc.get("caption") == "예주 생일 파티" and desc.get("date") == "2026-12-01",
              "save: 설명(description)에 캡션·날짜 JSON")
        check(stored[0]["name"].endswith(".jpg") and "/" not in stored[0]["name"],
              "save: 파일 이름이 안전하게 정리됨 (" + stored[0]["name"] + ")")

        # 7) 목록에 반영
        data = payload(call_get({"token": "test-token-123", "action": "list"}))
        photos = data.get("photos") or []
        check(len(photos) == 1, "list: 저장한 사진 1장")
        check(photos and photos[0]["caption"] == "예주 생일 파티" and photos[0]["date"] == "2026-12-01",
              "list: 캡션·날짜가 되돌아옴")
        check(photos and photos[0]["w"] == 1080 and photos[0]["h"] == 720, "list: 가로·세로 크기 보존")
        check(photos and photos[0]["clientId"] == "ph-test1", "list: clientId 보존(올린 뒤 확인용)")

        # 8) 사진 한 장(base64)
        data = payload(call_get({"token": "test-token-123", "action": "image", "id": photo_id}))
        check(data.get("ok") is True and data.get("data") == b64, "image: 사진을 base64 로 그대로 돌려줌")
        check(data.get("mimeType") == "image/jpeg", "image: mimeType 표시")

        # 9) 여러 장 한 번에
        data = payload(call_get({"token": "test-token-123", "action": "images", "ids": photo_id + ",bad-id"}))
        imgs = data.get("images") or []
        check(len(imgs) == 1 and imgs[0]["id"] == photo_id, "images: 있는 것만 돌려줌")
        check(data.get("ok") is True, "images: 없는 id 가 섞여도 응답은 정상")

        # 10) 설명·날짜 고치기
        data = payload(call_post({"token": "test-token-123", "action": "update", "id": photo_id,
                                  "caption": "예주 생일", "date": "2026-12-02"}))
        check(data.get("ok") is True, "update: 설명·날짜 고치기")
        photos = payload(call_get({"token": "test-token-123", "action": "list"})).get("photos") or []
        check(photos and photos[0]["caption"] == "예주 생일" and photos[0]["date"] == "2026-12-02",
              "update: 목록에 반영")

        # 11) 지우기(휴지통)
        data = payload(call_post({"token": "test-token-123", "action": "delete", "id": photo_id}))
        check(data.get("ok") is True, "delete: 지우기 응답")
        photos = payload(call_get({"token": "test-token-123", "action": "list"})).get("photos") or []
        check(photos == [], "delete: 목록에서 사라짐")
        trashed = page.evaluate("() => window.__state.files.map((f) => f.trashed)")
        check(trashed == [True], "delete: 완전 삭제 대신 휴지통(setTrashed)")

        # 12) 암호가 코드에 없을 때는 아무것도 하지 않음
        page.evaluate("() => { window.__state.props.TOKEN = ''; }")
        data = payload(call_get({"token": "", "action": "list"}))
        check(data.get("ok") is False and "TOKEN" in (data.get("error") or ""),
              "암호가 비어 있으면 안내와 함께 거부")
        page.evaluate("() => { window.__state.props.TOKEN = 'test-token-123'; }")

        # 13) 폴더를 열 수 없을 때
        page.evaluate("() => { window.__state.props.FOLDER_ID = 'WRONG'; }")
        data = payload(call_get({"token": "test-token-123", "action": "ping"}))
        check(data.get("ok") is False and "폴더" in (data.get("error") or ""), "폴더 ID 가 틀리면 이유를 알려 줌")
        page.evaluate("() => { window.__state.props.FOLDER_ID = 'FOLDER1'; }")

        # 14) form(payload=) 형식으로 온 글도 받기 (앱은 text/plain JSON 을 쓰지만, 손으로 시험할 때)
        form_body = "payload=" + json.dumps({
            "token": "test-token-123", "action": "save", "name": "form.jpg",
            "mimeType": "image/jpeg", "dataBase64": base64.b64encode(b"abc").decode(),
            "caption": "form", "date": "2026-12-01"
        })
        data = payload(call_post(form_body))
        check(data.get("ok") is True, "form(payload) 형식 POST 도 처리")
        form_id = (data.get("photo") or {}).get("id", "")
        payload(call_post({"token": "test-token-123", "action": "delete", "id": form_id}))

        # 15) 망가진 본문
        out = call_post("this is not json")
        data = payload(out)
        check(data.get("ok") is False, "망가진 본문은 오류 JSON 으로 응답(서버 오류 화면 아님)")

        # 16) 모르는 action
        data = payload(call_get({"token": "test-token-123", "action": "zzz"}))
        check(data.get("ok") is False and "모르는" in (data.get("error") or ""), "모르는 action 은 거부")

        # 17) callback 이름에 이상한 글자가 오면 걸러냄
        out = call_get({"token": "test-token-123", "action": "list", "callback": "cb()<script>"})
        check(out["text"].startswith("cbscript(") or out["text"].startswith("cb("),
              "callback 이름은 안전한 글자만 남김이 (" + out["text"][:20] + "…)")

        browser.close()

    failed = [r for r in results if not r[0]]
    print("\n결과: %d개 중 %d개 통과" % (len(results), len(results) - len(failed)))
    if failed:
        for _, label in failed:
            print("  실패:", label)
        sys.exit(1)


if __name__ == "__main__":
    main()
