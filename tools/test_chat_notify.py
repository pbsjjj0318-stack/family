#!/usr/bin/env python3
"""가족 채팅 새 메시지 알림 자동 확인 (390px 폰 화면).

    python3 tools/test_chat_notify.py

보는 것:
  1) 앱을 열 때 이미 있던 메시지 → 알림 배너·빨간 점 없음
  2) 다른 탭(홈)을 보는 중에 새 메시지 → 위쪽 배너 + 채팅 탭 빨간 점
  3) 배너를 누르면 → 채팅 탭으로 이동, 빨간 점 사라짐 (6초 자동 닫힘도 확인)
  4) 채팅 탭을 보고 있을 때 새 메시지 → 배너·빨간 점 없음
  5) 폰 알림(Notification) 호출 — 제목·내용이 맞는지, 채팅 탭을 볼 때는 부르지 않는지
  6) 알림 허용 버튼 글자 (허용 전 / 허용됨 / 차단됨)
  7) 일곱 탭 전환 + 콘솔 오류 0건
  8) sw.js 등록(문법 확인)과 캐시 이름(sw.js 에 적힌 값)
  9) 말풍선 읽음/안읽음 숫자 — 보낸 사람을 뺀 나머지 두 사람 중 안 읽은 수(2·1), 읽으면 줄고 사라짐

스크린샷: downloads/family_chat_notify_390.png (배너 + 빨간 점)
         downloads/family_chat_read_390.png (읽음 숫자 2·1)
"""
import http.server
import json
import os
import re
import socketserver
import threading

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
WS = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(WS, "downloads")
STUB_FB = "window.FAMILY_CONFIG = { firebase: {}, familyId: 'main', allowedEmails: [] };"
PROBE = "<!doctype html><meta charset=utf-8><title>probe</title><p>probe</p>"

results = []


def check(cond, label):
    results.append((bool(cond), label))
    print(("PASS  " if cond else "FAIL  ") + label)
    return cond


def serve(directory):
    class Server(socketserver.ThreadingTCPServer):
        allow_reuse_address = True
        daemon_threads = True

    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **k):
            super().__init__(*a, directory=directory, **k)

        def log_message(self, *a):
            pass

    httpd = Server(("127.0.0.1", 0), Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


SEED_CHAT = """(msgs) => {
  const all = {};
  msgs.forEach((m) => { all[m.id] = m; });
  localStorage.setItem('dj-family-chat-v1', JSON.stringify(all));
}"""

ADD_CHAT = """(m) => {
  const K = 'dj-family-chat-v1';
  const all = JSON.parse(localStorage.getItem(K) || '{}');
  all[m.id] = m;
  localStorage.setItem(K, JSON.stringify(all));
  return Object.keys(all).length;
}"""

FAKE_NOTIFY = """(() => {
  window.__notes = [];
  const Fake = function (title, opts) { window.__notes.push({ title: title, body: (opts || {}).body || '' }); };
  Fake.permission = 'granted';
  Fake.requestPermission = function () { return Promise.resolve('granted'); };
  window.Notification = Fake;
})();"""

DENY_NOTIFY = """(() => {
  if (typeof window.Notification === 'undefined') { return; }
  const Fake = function () {};
  Fake.permission = 'denied';
  Fake.requestPermission = function () { return Promise.resolve('denied'); };
  window.Notification = Fake;
})();"""


def new_probe(ctx, base):
    """같은 주소(origin)의 빈 페이지 — localStorage 에 채팅을 넣어 storage 이벤트를 냅니다."""
    page = ctx.new_page()
    page.route("**/probe.html", lambda r: r.fulfill(status=200, content_type="text/html; charset=utf-8", body=PROBE))
    page.goto(base + "probe.html")
    return page


def add_message(probe, by, text, mid=None, ms=None):
    import time
    mid = mid or ("mtest" + str(int(time.time() * 1000)))
    msg = {"id": mid, "by": by, "text": text, "ms": ms or int(time.time() * 1000)}
    probe.evaluate(ADD_CHAT, msg)
    return msg


def badge_on(page):
    return page.evaluate("""() => {
      const els = [...document.querySelectorAll('[data-chatbadge]')];
      return els.some((el) => !el.hidden && getComputedStyle(el).display !== 'none');
    }""")


def toast_on(page):
    return page.evaluate("""() => {
      const el = document.getElementById('chatToast');
      return !!el && !el.hidden && getComputedStyle(el).display !== 'none';
    }""")


def main():
    httpd = serve(HERE)
    base = "http://127.0.0.1:%d/" % httpd.server_address[1]
    errors = []

    with sync_playwright() as p:
        b = p.chromium.launch()

        # ============ A. 폰 화면(390) 기본 흐름 ============
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                            is_mobile=True, has_touch=True, locale="ko-KR",
                            timezone_id="Asia/Seoul")
        ctx.route("**/firebase-config.js", lambda r: r.fulfill(
            status=200, headers={"Content-Type": "application/javascript; charset=utf-8"}, body=STUB_FB))
        # 폰 알림은 가짜 Notification 으로 바꿔 두고 '허용됨' 상태로 시험합니다(부른 내용만 모음).
        ctx.add_init_script(FAKE_NOTIFY)
        page = ctx.new_page()
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))

        # 앱을 열기 전에 '이미 있던' 메시지 두 개 (한 시간 전·30분 전)
        probe = new_probe(ctx, base)
        import time
        now = int(time.time() * 1000)
        probe.evaluate(SEED_CHAT, [
            {"id": "mold1", "by": "yeju", "text": "아빠 나 오늘 학원 5시에 끝나!", "ms": now - 3600 * 1000},
            {"id": "mold2", "by": "mom", "text": "퇴근길에 두부 사다 줘", "ms": now - 1800 * 1000},
        ])

        page.goto(base + "index.html#home", wait_until="load")
        page.wait_for_selector("#viewHome .dash", timeout=20000)
        page.wait_for_timeout(1500)
        check(not toast_on(page), "1-a 앱을 열 때 이미 있던 메시지는 알림 배너를 띄우지 않는다")
        check(not badge_on(page), "1-b 앱을 열 때 이미 있던 메시지는 빨간 점도 남기지 않는다")
        check(len(page.evaluate("() => window.__notes || []")) == 0, "1-c 앱을 열 때 이미 있던 메시지로 폰 알림도 없다")

        # 새 메시지 (엄마)
        add_message(probe, "mom", "병수야, 저녁에 뭐 먹을까? 냉장고에 김치찌개 있어")
        page.wait_for_timeout(900)
        check(toast_on(page), "2-a 홈 탭을 보는 중 새 메시지 → 위쪽 알림 배너")
        check(badge_on(page), "2-b 홈 탭을 보는 중 새 메시지 → 채팅 탭 빨간 점")
        toast_text = page.inner_text("#chatToastText")
        toast_name = page.inner_text("#chatToastName")
        check("김치찌개" in toast_text, "2-c 배너에 메시지 내용 한 줄 (받은: %r)" % toast_text)
        check(toast_name == "엄마", "2-d 배너에 보낸 사람 (받은: %r)" % toast_name)

        page.screenshot(path=os.path.join(OUT, "family_chat_notify_390.png"))
        print("스크린샷:", os.path.join(OUT, "family_chat_notify_390.png"))

        # 배너를 누르면 채팅 탭으로
        page.click("#chatToastText")
        page.wait_for_timeout(700)
        check(page.evaluate("() => document.getElementById('viewChat').hidden === false"),
              "3-a 배너를 누르면 채팅 탭으로 이동")
        check(not badge_on(page), "3-b 채팅 탭으로 가면 빨간 점이 사라진다")
        check(not toast_on(page), "3-c 채팅 탭으로 가면 배너도 닫힌다")
        check(page.evaluate("() => location.hash") == "#chat", "3-d 주소도 #chat 으로 바뀐다")
        chat_text = page.inner_text("#chatList")
        check("김치찌개" in chat_text, "3-e 새 메시지가 채팅 목록에 보인다")

        # 채팅 탭을 보는 중에 새 메시지 → 배너·점 없음, 목록에 바로 반영
        add_message(probe, "yeju", "아빠 나 저녁에 피자 먹고 싶어!")
        page.wait_for_timeout(900)
        check(not toast_on(page), "4-a 채팅 탭을 보는 중에는 배너를 띄우지 않는다")
        check(not badge_on(page), "4-b 채팅 탭을 보는 중에는 빨간 점도 없다")
        check("피자" in page.inner_text("#chatList"), "4-c 채팅 목록에는 바로 보인다")

        # 알림 허용 버튼 — 가짜 Notification 은 '허용됨' 상태
        btns = page.evaluate("""() => {
          const b = document.getElementById('chatNotifyBtn');
          return b ? { text: b.textContent.trim(), hidden: b.hidden, cls: b.className } : null;
        }""")
        check(btns is not None and not btns["hidden"], "5-a 채팅 탭에 알림 버튼이 보인다 (%r)" % (btns and btns["text"]))
        check(btns is not None and "켜짐" in btns["text"], "5-b 허용된 상태에서는 '알림 켜짐' (%r)" % (btns and btns["text"]))

        # 홈으로 돌아가 6초 뒤 저절로 닫히는지
        page.click(".tabbar [data-tab='home']")
        page.wait_for_timeout(400)
        add_message(probe, "mom", "6초 뒤에 저절로 사라지는지 보는 메시지")
        page.wait_for_timeout(500)
        check(toast_on(page), "6-a 다시 홈에서 새 메시지 → 배너")
        page.wait_for_timeout(6400)
        check(not toast_on(page), "6-b 배너는 약 6초 뒤 저절로 닫힌다")
        check(badge_on(page), "6-c 배너가 닫혀도 빨간 점은 남는다 (안 읽음)")

        # ============ B. 폰 알림(Notification) 호출 ============
        add_message(probe, "yeju", "아빠 나 오늘 준비물 챙겼어? 알림 시험")
        page.wait_for_timeout(2200)
        notes = page.evaluate("() => window.__notes || []")
        check(len(notes) >= 1, "7-a 다른 탭을 볼 때 폰 알림(Notification)을 띄운다")
        if notes:
            check("예주" in notes[-1]["title"], "7-b 알림 제목에 보낸 사람 (%r)" % notes[-1]["title"])
            check("준비물" in notes[-1]["body"], "7-c 알림 내용에 메시지 (%r)" % notes[-1]["body"])
        before = len(notes)
        page.click(".tabbar [data-tab='chat']")
        page.wait_for_timeout(400)
        add_message(probe, "mom", "채팅 탭 볼 때는 알림이 오면 안 되는 메시지")
        page.wait_for_timeout(2000)
        check(len(page.evaluate("() => window.__notes || []")) == before,
              "7-d 채팅 탭을 보고 있으면 폰 알림을 띄우지 않는다")

        # 여섯 탭 전환 (2026-12-27: 한자·영어 탭을 '공부방' 하나로 합침)
        tabs = ["home", "yeju", "study", "shift", "todos", "chat"]
        ok_tabs = True
        for t in tabs:
            page.click(".tabbar [data-tab='%s']" % t)
            page.wait_for_timeout(450)
            hid = page.evaluate("() => document.getElementById('view%s').hidden" % (t[0].upper() + t[1:]))
            if hid:
                ok_tabs = False
                print("   탭이 열리지 않음:", t)
        check(ok_tabs, "8-a 여섯 탭이 모두 열린다 (홈·시간표·공부방·근무표·할 일·채팅)")

        # 서비스 워커 등록(문법) — 로컬은 http 라 앱이 스스로 등록하지 않으므로 직접 등록해 본다
        sw_ok = page.evaluate("""async () => {
          if (!('serviceWorker' in navigator)) return 'none';
          try {
            await navigator.serviceWorker.register('sw.js');
            const reg = await Promise.race([
              navigator.serviceWorker.ready,
              new Promise((r) => setTimeout(() => r(null), 6000))
            ]);
            if (!reg) return 'timeout';
            const keys = await caches.keys();
            return keys.join(',') || 'no-cache';
          } catch (err) { return 'error:' + err.message; }
        }""")
        # 캐시 이름은 sw.js 에 적힌 값과 같은지로 확인합니다(버전을 올릴 때마다 테스트를 고치지 않도록).
        sw_js = open(os.path.join(HERE, "sw.js"), encoding="utf-8").read()
        cache_name = "dj-family-v" + (re.search(r"dj-family-v(\d+)", sw_js) or [None, ""])[1]
        check(cache_name in str(sw_ok), "8-b sw.js 등록·캐시 %s (%s)" % (cache_name, sw_ok))

        ctx.close()

        # ============ C. 알림 차단 상태 ============
        ctx2 = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, locale="ko-KR")
        ctx2.route("**/firebase-config.js", lambda r: r.fulfill(
            status=200, headers={"Content-Type": "application/javascript; charset=utf-8"}, body=STUB_FB))
        ctx2.add_init_script(DENY_NOTIFY)
        p2 = ctx2.new_page()
        p2.on("pageerror", lambda e: errors.append("pageerror2: " + str(e)))
        p2.goto(base + "index.html#chat", wait_until="load")
        p2.wait_for_selector("#viewChat .sectionhead", timeout=20000)
        p2.wait_for_timeout(800)
        b2 = p2.evaluate("""() => { const b = document.getElementById('chatNotifyBtn'); return b ? b.textContent.trim() : null; }""")
        check(b2 is not None and "꺼짐" in b2, "9-a 알림을 차단하면 '🔕 알림 꺼짐' (%r)" % b2)
        p2.click("#chatNotifyBtn")
        p2.wait_for_timeout(500)
        check(p2.evaluate("() => document.getElementById('modal').hidden === false"),
              "9-b 차단 상태에서 누르면 허용 방법을 안내한다")
        ctx2.close()

        # ============ D. 넓은 화면(1024) 사이드 메뉴 빨간 점 ============
        ctx3 = b.new_context(viewport={"width": 1024, "height": 900}, locale="ko-KR")
        ctx3.route("**/firebase-config.js", lambda r: r.fulfill(
            status=200, headers={"Content-Type": "application/javascript; charset=utf-8"}, body=STUB_FB))
        p3 = ctx3.new_page()
        p3.on("pageerror", lambda e: errors.append("pageerror3: " + str(e)))
        pr3 = new_probe(ctx3, base)
        p3.goto(base + "index.html#home", wait_until="load")
        p3.wait_for_selector("#viewHome .dash", timeout=20000)
        p3.wait_for_timeout(1200)
        add_message(pr3, "mom", "넓은 화면 사이드 메뉴 점 확인")
        p3.wait_for_timeout(900)
        side = p3.evaluate("""() => {
          const el = document.querySelector('#sidebar [data-chatbadge]');
          return !!el && !el.hidden && getComputedStyle(el).display !== 'none';
        }""")
        check(side, "10-a 넓은 화면(1024)에서는 사이드 메뉴 채팅에도 빨간 점")
        check(toast_on(p3), "10-b 넓은 화면에서도 위쪽 배너")
        p3.screenshot(path=os.path.join(OUT, "family_chat_notify_1024.png"))
        ctx3.close()

        # ============ E. 알림 허용 전(default) → 켜기 누르면 허용됨 ============
        ctx4 = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, locale="ko-KR")
        ctx4.route("**/firebase-config.js", lambda r: r.fulfill(
            status=200, headers={"Content-Type": "application/javascript; charset=utf-8"}, body=STUB_FB))
        ctx4.add_init_script("""(() => {
          window.__asked = 0;
          window.__notes = [];
          const Fake = function (title, opts) { window.__notes.push({ title: title, body: (opts || {}).body || '' }); };
          Fake.permission = 'default';
          Fake.requestPermission = function () {
            window.__asked += 1;
            Fake.permission = 'granted';
            return Promise.resolve('granted');
          };
          window.Notification = Fake;
        })();""")
        p4 = ctx4.new_page()
        p4.on("pageerror", lambda e: errors.append("pageerror4: " + str(e)))
        p4.goto(base + "index.html#chat", wait_until="load")
        p4.wait_for_selector("#viewChat .sectionhead", timeout=20000)
        p4.wait_for_timeout(700)
        b4 = p4.evaluate("""() => { const b = document.getElementById('chatNotifyBtn'); return b ? b.textContent.trim() : null; }""")
        check(b4 is not None and "켜기" in b4, "12-a 허용 전에는 '🔔 알림 켜기' (%r)" % b4)
        p4.click("#chatNotifyBtn")
        p4.wait_for_timeout(600)
        b4b = p4.evaluate("""() => { const b = document.getElementById('chatNotifyBtn'); return b ? b.textContent.trim() : null; }""")
        check(p4.evaluate("() => window.__asked") == 1, "12-b 누르면 알림 허용을 묻는다")
        check(b4b is not None and "켜짐" in b4b, "12-c 허용 뒤에는 '🔔 알림 켜짐' (%r)" % b4b)
        p4.wait_for_timeout(1600)
        n4 = p4.evaluate("() => window.__notes || []")
        check(any("예주 스케줄 알림" in n["title"] for n in n4), "12-d 켜면 확인 알림을 한 번 띄운다 (%r)" % (n4[-1]["title"] if n4 else None))
        ctx4.close()

        # ============ F. 읽음/안읽음 숫자 ============
        ctx5 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                             is_mobile=True, has_touch=True, locale="ko-KR", timezone_id="Asia/Seoul")
        ctx5.route("**/firebase-config.js", lambda r: r.fulfill(
            status=200, headers={"Content-Type": "application/javascript; charset=utf-8"}, body=STUB_FB))
        p5 = ctx5.new_page()
        p5.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        p5.on("pageerror", lambda e: errors.append("pageerror5: " + str(e)))
        pr5 = new_probe(ctx5, base)
        now5 = int(time.time() * 1000)
        # 30분 전까지는 엄마·예주가 읽은 것으로 두고, 그 뒤 메시지를 넣습니다.
        pr5.evaluate("(v) => localStorage.setItem('dj-family-chatread-v1', JSON.stringify(v))",
                     {"mom": now5 - 30 * 60000, "yeju": now5 - 30 * 60000})
        pr5.evaluate(SEED_CHAT, [
            {"id": "mread1", "by": "mom", "text": "저녁에 김치찌개 끓일게", "ms": now5 - 20 * 60000},
        ])
        p5.goto(base + "index.html#chat", wait_until="load")
        p5.wait_for_selector("#viewChat .chatlist", timeout=20000)
        p5.wait_for_timeout(900)

        # 채팅 탭을 열면 내(park) 읽음 시각이 올라간다
        readmap = p5.evaluate("() => JSON.parse(localStorage.getItem('dj-family-chatread-v1') || '{}')")
        check(int(readmap.get("park") or 0) >= now5 - 20 * 60000,
              "13-a 채팅 탭을 열면 내 읽음 시각이 남는다 (%s)" % readmap.get("park"))

        # 내 말풍선 — 엄마·예주 둘 다 안 읽어 '2'
        p5.fill("#chatInput", "다들 오늘 몇 시에 와?")
        p5.press("#chatInput", "Enter")
        p5.wait_for_timeout(900)

        def unread_map(page):
            return page.evaluate("""() => {
              const out = {};
              document.querySelectorAll('#chatList .msg').forEach((m) => {
                if (m.dataset.id) out[m.dataset.id] = (m.querySelector('.munread') || {}).textContent || '';
              });
              return out;
            }""")

        u5 = unread_map(p5)
        check(u5.get("mread1") == "1", "13-b 엄마가 보낸 글 — 아직 안 읽은 예주 1명 (%r)" % u5.get("mread1"))
        mine_ids = p5.evaluate("""() => Array.from(document.querySelectorAll('#chatList .msg.me')).map(m => m.dataset.id)""")
        check(bool(mine_ids) and all(u5.get(i) == "2" for i in mine_ids),
              "13-c 내가 보낸 글 — 엄마·예주 둘 다 안 읽어 2 (%s)" % [u5.get(i) for i in mine_ids])
        check(p5.locator("#chatList .munread").count() >= 2, "13-d 숫자가 말풍선 시각 위에 보인다")

        p5.screenshot(path=os.path.join(OUT, "family_chat_read_390.png"))
        print("스크린샷:", os.path.join(OUT, "family_chat_read_390.png"))

        # 엄마가 읽으면 내 글의 숫자가 2 → 1 (브라우저의 지금 시각으로)
        pr5.evaluate("""(who) => {
          const K = 'dj-family-chatread-v1';
          const m = JSON.parse(localStorage.getItem(K) || '{}');
          m[who] = Date.now();
          localStorage.setItem(K, JSON.stringify(m));
        }""", "mom")
        p5.wait_for_timeout(700)
        u5 = unread_map(p5)
        check(all(u5.get(i) == "1" for i in mine_ids), "13-e 엄마가 읽으면 2 → 1 (%s)" % [u5.get(i) for i in mine_ids])

        # 예주까지 읽으면 숫자가 사라진다
        pr5.evaluate("""(who) => {
          const K = 'dj-family-chatread-v1';
          const m = JSON.parse(localStorage.getItem(K) || '{}');
          m[who] = Date.now();
          localStorage.setItem(K, JSON.stringify(m));
        }""", "yeju")
        p5.wait_for_timeout(700)
        u5 = unread_map(p5)
        check(all(u5.get(i) == "" for i in mine_ids), "13-f 둘 다 읽으면 내 글의 숫자가 사라진다")
        check(u5.get("mread1") == "", "13-g 엄마 글의 숫자도 사라진다 (예주가 읽음)")
        check(p5.locator("#chatList .munread").count() == 0, "13-h 안 읽은 사람이 없으면 숫자를 그리지 않는다")
        ctx5.close()

        b.close()
    httpd.shutdown()

    check(not errors, "11 콘솔 오류 0건" + ("" if not errors else " — " + json.dumps(errors, ensure_ascii=False)[:600]))
    passed = sum(1 for ok, _ in results if ok)
    print("\n결과: %d/%d 통과" % (passed, len(results)))
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    raise SystemExit(main())
