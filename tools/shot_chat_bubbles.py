#!/usr/bin/env python3
"""채팅 탭 390px 스크린샷 — 내 말풍선 색(연한 하늘파랑) 확인용.

    python3 tools/shot_chat_bubbles.py

만드는 파일: downloads/family_chat_light_bubble_390.png
"""
import http.server
import os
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
STUB = "window.FAMILY_CONFIG = { firebase: {}, familyId: 'main', allowedEmails: [] };"

SEED = """(msgs) => {
  const all = {};
  msgs.forEach((m) => { all[m.id] = m; });
  localStorage.setItem('dj-family-chat-v1', JSON.stringify(all));
}"""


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
    import time
    httpd = serve(HERE)
    base = "http://127.0.0.1:%d/" % httpd.server_address[1]
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                            is_mobile=True, has_touch=True, locale="ko-KR", timezone_id="Asia/Seoul")
        ctx.route("**/firebase-config.js", lambda r: r.fulfill(
            status=200, headers={"Content-Type": "application/javascript; charset=utf-8"}, body=STUB))
        page = ctx.new_page()
        page.goto(base + "index.html#chat", wait_until="load")
        page.wait_for_selector("#viewChat .sectionhead", timeout=20000)
        now = int(time.time() * 1000)
        page.evaluate(SEED, [
            {"id": "c1", "by": "mom", "text": "병수야, 오늘 저녁에 뭐 먹을까?", "ms": now - 8 * 60 * 1000},
            {"id": "c2", "by": "park", "text": "김치찌개 먹자. 내가 퇴근길에 두부 사 올게", "ms": now - 6 * 60 * 1000},
            {"id": "c3", "by": "yeju", "text": "아빠 나는 계란찜도 먹고 싶어!", "ms": now - 5 * 60 * 1000},
            {"id": "c4", "by": "park", "text": "알았어 계란찜도 해 줄게 😊", "ms": now - 3 * 60 * 1000},
        ])
        page.reload(wait_until="load")
        page.wait_for_selector("#viewChat .chatlist", timeout=20000)
        page.wait_for_timeout(1200)
        page.screenshot(path=os.path.join(OUT, "family_chat_light_bubble_390.png"))
        print("스크린샷:", os.path.join(OUT, "family_chat_light_bubble_390.png"))
        ctx.close()
        b.close()
    httpd.shutdown()


if __name__ == "__main__":
    main()
