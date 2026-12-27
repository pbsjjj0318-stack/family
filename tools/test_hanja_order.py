#!/usr/bin/env python3
"""한자 순서 재정리 확인 — 오늘(2026-12-02) 一, 이번 주 목록, '외웠어요' 유지, 콘솔 오류, 폰 390px 스크린샷."""
import http.server
import os
import socketserver
import threading
import datetime

ENV = dict(os.environ)
ENV["LD_LIBRARY_PATH"] = ":".join([
    "/workspace/.cache/libs/usr/lib/x86_64-linux-gnu",
    "/workspace/.cache/libs/lib/x86_64-linux-gnu",
    "/workspace/.cache/libs/usr/lib",
    ENV.get("LD_LIBRARY_PATH", ""),
])
os.environ["LD_LIBRARY_PATH"] = ENV["LD_LIBRARY_PATH"]

from playwright.sync_api import sync_playwright  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(os.path.dirname(os.path.dirname(ROOT)), "downloads")
os.makedirs(OUT, exist_ok=True)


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


def main():
    httpd = serve(ROOT)
    base = "http://127.0.0.1:%d/" % httpd.server_address[1]
    errors = []
    results = []

    def check(cond, label):
        results.append((bool(cond), label))
        print(("PASS  " if cond else "FAIL  ") + label)

    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 390, "height": 844},
                            device_scale_factor=2, is_mobile=True, has_touch=True,
                            locale="ko-KR", timezone_id="Asia/Seoul")
        # 로그인 화면을 건너뛰도록 검사에서만 파이어베이스 설정을 비웁니다(미리보기 모드).
        ctx.route("**/firebase-config.js", lambda route: route.fulfill(
            status=200, headers={"Content-Type": "application/javascript; charset=utf-8"},
            body="window.FAMILY_CONFIG = { firebase: {}, familyId: 'main', allowedEmails: [] };"))
        page = ctx.new_page()
        page.on("console", lambda m: errors.append("%s: %s" % (m.type, m.text)) if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: errors.append("pageerror: %s" % e))

        page.goto(base + "index.html", wait_until="load")
        page.wait_for_timeout(1200)
        # 공부방 > 한자 (2026-12-27: 한자·영어 탭을 공부방 하나로 합침 — 공부방 기본 화면이 한자)
        page.click(".tabbar [data-tab='study']")
        page.wait_for_timeout(700)

        info = page.evaluate("""() => {
          const view = document.getElementById('viewHanja');
          const ch = view.querySelector('.hjchar');
          const rows = [...view.querySelectorAll('.hjrow')].map(r => ({
            day: r.querySelector('.hjday').textContent.trim(),
            char: r.querySelector('.hjminichar').textContent.trim(),
            mean: r.querySelector('.hjminimean').textContent.trim(),
            today: r.classList.contains('today'),
          }));
          return {
            date: view.querySelector('.hjtoday').textContent.trim(),
            char: ch ? ch.textContent.trim() : null,
            read: view.querySelector('.hjread').textContent.trim(),
            words: [...view.querySelectorAll('.hjword')].map(w => w.textContent.trim()),
            btn: view.querySelector('.hjcheck').textContent.trim(),
            rows,
            foot: view.querySelector('.footnote').textContent.trim(),
          };
        }""")
        print("오늘:", info["date"], "| 한자:", info["char"], "| 뜻·음:", info["read"], "| 단어:", info["words"])
        for r in info["rows"]:
            print("   ", r["day"], r["char"], r["mean"], "← 오늘" if r["today"] else "")
        check(info["char"] == "一", "오늘의 한자 = 一 (%s)" % info["char"])
        check(len(info["rows"]) == 7, "이번 주 7줄")
        check(sum(1 for r in info["rows"] if r["today"]) == 1, "오늘 줄 강조 1개")
        check(len(set(r["char"] for r in info["rows"])) == 7, "이번 주 7자 모두 다름")
        check("292자" in info["foot"], "안내문 292자 (%s)" % info["foot"])
        page.screenshot(path=os.path.join(OUT, "family_hanja_390_reorder.png"), full_page=True)

        # '외웠어요' 체크 후 새로고침해도 유지 + 콘솔 오류 없음
        page.click("#viewHanja [data-act='hanja-check']")
        page.wait_for_timeout(400)
        done = page.evaluate("() => JSON.parse(localStorage.getItem('dj-family-v1')||'{}').hanjaDone || {}")
        print("저장된 체크:", done)
        check(bool(done), "외웠어요 체크가 날짜 키로 저장됨")
        page.reload(wait_until="load")
        page.wait_for_timeout(1000)
        if page.locator("#viewStudy").is_hidden():
            page.click(".tabbar [data-tab='study']")
        page.wait_for_timeout(600)
        still = page.evaluate("() => { const b=document.querySelector('#viewHanja .hjcheck'); return b ? b.textContent.trim() : null; }")
        check(bool(still) and "외웠어요" in still and still.startswith("✓"), "새로고침 뒤에도 체크 유지 (%s)" % still)
        page.screenshot(path=os.path.join(OUT, "family_hanja_390_reorder_done.png"), full_page=True)
        ctx.close()
        b.close()

    httpd.shutdown()
    real_errors = [e for e in errors if "favicon" not in e.lower()]
    print("\n콘솔 오류/경고:", len(real_errors))
    for e in real_errors[:20]:
        print("   ", e)
    check(not real_errors, "콘솔 오류 0건")
    ok = all(c for c, _ in results)
    print("\n결과: %d/%d 통과" % (sum(1 for c, _ in results if c), len(results)))
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
