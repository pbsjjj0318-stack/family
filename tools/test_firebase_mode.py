#!/usr/bin/env python3
"""파이어베이스 설정이 채워졌을 때의 동작(로그인 화면)을 흉내 내 확인한다.
실제 프로젝트가 없으므로 값은 가짜이고, 로그인 전 화면까지만 본다."""
import os
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(HERE, "tools"))
os.environ["LD_LIBRARY_PATH"] = ":".join([
    "/workspace/.cache/libs/usr/lib/x86_64-linux-gnu",
    "/workspace/.cache/libs/lib/x86_64-linux-gnu",
    "/workspace/.cache/libs/usr/lib",
    os.environ.get("LD_LIBRARY_PATH", ""),
])
from playwright.sync_api import sync_playwright  # noqa: E402
import test_app as T  # noqa: E402

tmp = tempfile.mkdtemp()
# 앱이 불러오는 파일을 모두 복사합니다(목록을 손으로 적으면 새 파일을 빠뜨려 404 가 납니다).
for name in sorted(os.listdir(HERE)):
    src = os.path.join(HERE, name)
    if os.path.isdir(src):
        if name == "icons":
            shutil.copytree(src, os.path.join(tmp, name))
        continue
    if name in (".gitignore", ".nojekyll"):
        continue
    shutil.copy(src, os.path.join(tmp, name))
with open(os.path.join(tmp, "firebase-config.js"), "w", encoding="utf-8") as f:
    f.write("""window.FAMILY_CONFIG = {
  firebase: { apiKey: "fake-key", authDomain: "fake.firebaseapp.com", projectId: "fake-project",
              storageBucket: "fake.appspot.com", messagingSenderId: "123", appId: "1:123:web:abc" },
  familyId: "main",
  allowedEmails: ["pbsjjj0318@gmail.com", "jungjinju0626@gmail.com", "lily10186587@gmail.com"]
};""")

server = T.serve(tmp)
url = "http://127.0.0.1:%d/" % server.server_address[1]
errors = []
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.goto(url, wait_until="load")
    page.wait_for_timeout(2500)
    gate = page.locator("#gate")
    print("로그인 화면 표시:", gate.is_visible())
    print("미리보기 띠 숨김:", not page.locator("#previewBar").is_visible())
    print("안내 문구:", page.locator("#gateText").inner_text() if gate.is_visible() else "-")
    print("콘솔 오류:", errors[:3])
    ctx.close()
    b.close()
server.shutdown()
shutil.rmtree(tmp, ignore_errors=True)
