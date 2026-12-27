#!/usr/bin/env python3
"""영어 단어 탭 확인 — 오늘(2026-12-02) apple, 이번 주 목록, '외웠어요' 유지, 콘솔 오류, 폰 390px 스크린샷.

사용:
    python3 tools/test_english.py                 # 로컬 서버로 확인
    python3 tools/test_english.py --url https://pbsjjj0318-stack.github.io/family/   # 배포본 확인

한자 탭(tools/test_hanja_order.py)과 같은 방식으로 확인합니다.
"""
import argparse
import datetime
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


def open_study_english(page):
    """2026-12-27: 한자·영어 탭이 '공부방'(study) 하나로 합쳐졌습니다 — 공부방 → 영어 선택."""
    page.click(".tabbar [data-tab='study']")
    page.click("#viewStudy .studytab[data-key='english']")
    page.wait_for_selector("#viewEnglish .engcard")
    page.wait_for_timeout(400)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="")
    args = ap.parse_args()

    base = args.url
    httpd = None
    if not base:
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

        # 탭 자리 — 2026-12-27: 한자·영어 탭이 '공부방' 하나로 합쳐졌습니다(공부방 안에서 한자 | 영어 선택).
        check(page.locator(".tabbar button[data-tab='study']").count() == 1,
              "하단 탭에 '공부방' 버튼")
        check(page.locator(".sidebar button[data-tab='study']").count() == 1,
              "왼쪽 메뉴에 '공부방' 버튼")
        check(page.locator(".tabbar button[data-tab='english'], .tabbar button[data-tab='hanja']").count() == 0,
              "하단 탭에 따로 된 한자·영어 버튼은 없음")
        labels = page.evaluate("() => [...document.querySelectorAll('.tabbar button[data-tab]')].filter(b=>!b.hidden).map(b=>b.querySelector('.tl').textContent.trim())")
        print("하단 탭 순서:", labels)
        check(labels == ["홈", "시간표", "공부방", "근무표", "할 일", "채팅"],
              "하단 탭 여섯 개: 홈·시간표·공부방·근무표·할 일·채팅 (%s)" % "·".join(labels))
        check(page.locator(".tabbar button[data-tab='study'] .ti").inner_text().strip() == "📚",
              "공부방 탭 아이콘 📚")
        check([b.strip() for b in page.locator("#viewStudy .studytab").all_inner_texts()] == ["📖 한자", "🔤 영어"]
              or [" ".join(t.split()) for t in page.locator("#viewStudy .studytab").all_inner_texts()] == ["📖 한자", "🔤 영어"],
              "공부방 위쪽 선택 막대: 한자 | 영어")

        page.click(".tabbar [data-tab='study']")
        page.click("#viewStudy .studytab[data-key='english']")
        page.wait_for_selector("#viewEnglish .engcard")
        page.wait_for_timeout(400)

        info = page.evaluate("""() => {
          const view = document.getElementById('viewEnglish');
          const card = view.querySelector('.engcard');
          const rows = [...view.querySelectorAll('.engrow')].map(r => ({
            day: r.querySelector('.engday').textContent.trim(),
            word: r.querySelector('.engminiword').textContent.trim(),
            mean: r.querySelector('.engminimean').textContent.trim(),
            today: r.classList.contains('today'),
            done: r.classList.contains('done'),
          }));
          const w = card.querySelector('.engword');
          return {
            date: view.querySelector('.engtoday').textContent.trim(),
            word: w ? w.textContent.trim() : null,
            wordSize: w ? parseFloat(getComputedStyle(w).fontSize) : 0,
            mean: card.querySelector('.engread b').textContent.trim(),
            say: card.querySelector('.engsay').textContent.trim(),
            ipa: card.querySelector('.engipa').textContent.trim(),
            ex: card.querySelector('.engex').textContent.trim(),
            exKo: card.querySelector('.engexko').textContent.trim(),
            btn: card.querySelector('.engcheck').textContent.trim(),
            rows,
            foot: view.querySelector('.footnote').textContent.trim(),
            head: view.querySelector('.engweekcard .dtitle').textContent.trim(),
            range: view.querySelector('.engweekcard .dcount').textContent.trim(),
          };
        }""")
        print("오늘:", info["date"], "| 단어:", info["word"], "|", info["mean"], "|", info["say"], info["ipa"])
        print("   예문:", info["ex"], "/", info["exKo"])
        for r in info["rows"]:
            print("   ", r["day"], r["word"], r["mean"], "← 오늘" if r["today"] else "")

        check(info["word"] == "apple", "오늘의 영어 단어 = apple (%s)" % info["word"])
        check(info["mean"] == "사과", "뜻 표시 (%s)" % info["mean"])
        check(info["say"] == "애플", "한글 발음 표시 (%s)" % info["say"])
        check(info["ipa"].startswith("/") and info["ipa"].endswith("/"), "발음기호 표시 (%s)" % info["ipa"])
        check(info["wordSize"] >= 40, "영어 단어 아주 크게 (%dpx)" % info["wordSize"])
        check("apple" in info["ex"], "예시 문장(영어) (%s)" % info["ex"])
        check("사과" in info["exKo"], "예시 문장(한글 번역) (%s)" % info["exKo"])
        check(info["btn"] == "외웠어요", "처음엔 '외웠어요' 버튼")
        check(info["head"] == "🔤 이번 주 영어 단어", "이번 주 카드 제목 (%s)" % info["head"])
        check(len(info["rows"]) == 7 and [r["day"] for r in info["rows"]] == ["월", "화", "수", "목", "금", "토", "일"],
              "이번 주 월~일 7줄")
        today_rows = [r for r in info["rows"] if r["today"]]
        check(len(today_rows) == 1, "오늘 줄 강조 1개")
        check(bool(today_rows) and today_rows[0]["word"] == info["word"], "오늘 줄 = 오늘의 단어")
        check(len(set(r["word"] for r in info["rows"])) == 7, "이번 주 7단어 모두 다름")
        check(all(r["mean"] for r in info["rows"]), "이번 주 목록에 뜻 표시")
        check("200단어" in info["foot"], "안내문 200단어 (%s)" % info["foot"])
        # ---- 영어 글씨체: 초등 교과서식 Andika (한글은 Jua 그대로) ----
        try:
            page.wait_for_function("document.fonts.check('16px Andika')", timeout=15000)
        except Exception:
            pass
        fonts = page.evaluate("""() => {
          const norm = (el) => el ? getComputedStyle(el).fontFamily : '';
          const first = (el) => norm(el).split(',')[0].trim().replace(/['"]/g, '');
          const w = document.querySelector('#viewEnglish .engword');
          const loaded = (fam) => { let n = 0; document.fonts.forEach((f) => {
            if (f.family.replace(/['"]/g, '') === fam && f.status === 'loaded') n += 1; }); return n; };
          return {
            word: first(w), wordList: norm(w),
            mini: first(document.querySelector('#viewEnglish .engminiword')),
            ko: first(document.querySelector('#viewEnglish .engread b')),
            ex: first(document.querySelector('#viewEnglish .engex')),
            link: (document.querySelector('link[href*="fonts.googleapis.com/css2"]') || {}).href || '',
            andika: loaded('Andika'), jua: loaded('Jua'),
            over: w ? w.scrollWidth > w.clientWidth + 1 : true,
            h: w ? w.getBoundingClientRect().height : 0
          };
        }""")
        check(fonts["word"] == "Andika", "영어 단어 글씨체: Andika (%s)" % fonts["word"])
        check("Jua" in fonts["wordList"], "영어 단어 글씨체: 뒤에 Jua 대비 (%s)" % fonts["wordList"])
        check(fonts["mini"] == "Andika", "이번 주 목록 글씨체도 Andika (%s)" % fonts["mini"])
        check(fonts["andika"] > 0, "Andika 웹폰트가 실제로 로드됨 (%d조각)" % fonts["andika"])
        check(fonts["jua"] > 0, "Jua 웹폰트도 그대로 로드됨 (%d조각)" % fonts["jua"])
        check("Jua" in fonts["link"] and "Andika" in fonts["link"] and "display=swap" in fonts["link"],
              "폰트 링크에 Jua·Andika 함께, display=swap")
        check(fonts["ko"] == "Jua" and fonts["ex"] == "Jua",
              "한글 뜻·예문 글씨는 Jua 그대로 (%s / %s)" % (fonts["ko"], fonts["ex"]))
        check(not fonts["over"], "390px에서 영어 단어가 잘리지 않음")
        page.screenshot(path=os.path.join(OUT, "family_english_font_390.png"), full_page=True)
        print("스크린샷:", os.path.join(OUT, "family_english_font_390.png"))
        page.screenshot(path=os.path.join(OUT, "family_english_390.png"), full_page=True)

        # '외웠어요' 체크 → localStorage 저장 → 새로고침해도 유지
        page.click("#viewEnglish [data-act='eng-check']")
        page.wait_for_timeout(500)
        saved = page.evaluate("() => JSON.parse(localStorage.getItem('dj-family-v1')||'{}')")
        today_key = datetime.date.today().isoformat()
        print("저장된 체크:", saved.get("engDone"))
        check(bool(saved.get("engDone")), "외웠어요 체크가 날짜 키로 저장됨")
        check(today_key in (saved.get("engDone") or {}), "저장 키가 오늘 날짜 (%s)" % today_key)
        check(not saved.get("hanjaDone"), "한자 체크와 섞이지 않음")

        page.reload(wait_until="load")
        page.wait_for_timeout(1000)
        open_study_english(page)
        still = page.evaluate("""() => {
          const b = document.querySelector('#viewEnglish .engcheck');
          const row = document.querySelector('#viewEnglish .engrow.today');
          return { text: b ? b.textContent.trim() : null,
                   pressed: b ? b.getAttribute('aria-pressed') : null,
                   rowDone: row ? row.classList.contains('done') : false };
        }""")
        check(still["text"] and still["text"].startswith("✓") and "외웠어요" in still["text"],
              "새로고침 뒤에도 체크 유지 (%s)" % still["text"])
        check(still["pressed"] == "true", "aria-pressed=true")
        check(still["rowDone"], "이번 주 목록에도 체크 표시")
        page.screenshot(path=os.path.join(OUT, "family_english_390_done.png"), full_page=True)

        # 다시 누르면 해제
        page.click("#viewEnglish [data-act='eng-check']")
        page.wait_for_timeout(500)
        check(page.locator("#viewEnglish .engcheck").get_attribute("aria-pressed") == "false",
              "다시 누르면 체크 해제")
        check(not page.evaluate("() => (JSON.parse(localStorage.getItem('dj-family-v1')||'{}').engDone || {})['%s']" % today_key),
              "해제가 저장됨")

        # 예전 저장값(engDone 없음)에서도 열리고 체크가 되는지 — 마이그레이션 기본값
        page.evaluate("""() => {
          const st = JSON.parse(localStorage.getItem('dj-family-v1') || '{}');
          delete st.engDone;
          localStorage.setItem('dj-family-v1', JSON.stringify(st));
        }""")
        page.reload(wait_until="load")
        page.wait_for_timeout(1000)
        open_study_english(page)
        check(page.locator("#viewEnglish .engcheck").get_attribute("aria-pressed") == "false",
              "engDone 없던 저장값도 정상으로 열림")
        page.click("#viewEnglish [data-act='eng-check']")
        page.wait_for_timeout(500)
        migrated = page.evaluate("() => (JSON.parse(localStorage.getItem('dj-family-v1')||'{}').engDone || {})['%s']" % today_key)
        check(bool(migrated), "예전 저장값에서도 체크가 저장됨")

        # 공부방 안의 한자는 그대로 (두 화면이 서로 영향 없음)
        page.click("#viewStudy .studytab[data-key='hanja']")
        page.wait_for_selector("#viewHanja .hjcard")
        page.wait_for_timeout(300)
        check(page.locator("#viewHanja .hjchar").inner_text().strip() == "一", "한자 화면 그대로 (一)")

        # 폰트를 못 받아도(오프라인) 글자가 보이는지 — Jua 로 떨어짐
        off = ctx.new_page()
        off.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        off.route("**/fonts.gstatic.com/**", lambda r: r.abort())
        off.goto(base + "index.html", wait_until="load")
        off.wait_for_timeout(900)
        open_study_english(off)
        off.wait_for_selector("#viewEnglish .engword", timeout=15000)
        off.wait_for_timeout(300)
        offinfo = off.evaluate("""() => { const w = document.querySelector('#viewEnglish .engword');
          return { text: w.textContent.trim(), w: w.getBoundingClientRect().width,
                   h: w.getBoundingClientRect().height, fam: getComputedStyle(w).fontFamily }; }""")
        check(offinfo["text"] == "apple" and offinfo["w"] > 20 and offinfo["h"] > 20,
              "폰트를 못 받아도 영어 단어가 보임 (%.0f×%.0fpx)" % (offinfo["w"], offinfo["h"]))
        check("Jua" in offinfo["fam"], "폰트 실패 시 Jua 로 떨어짐 (%s)" % offinfo["fam"])
        off.close()
        ctx.close()

        # 태블릿(1024) — 왼쪽 메뉴에서 영어 탭
        ctx2 = b.new_context(viewport={"width": 1024, "height": 768}, locale="ko-KR", timezone_id="Asia/Seoul")
        ctx2.route("**/firebase-config.js", lambda route: route.fulfill(
            status=200, headers={"Content-Type": "application/javascript; charset=utf-8"},
            body="window.FAMILY_CONFIG = { firebase: {}, familyId: 'main', allowedEmails: [] };"))
        page2 = ctx2.new_page()
        page2.on("console", lambda m: errors.append("%s: %s" % (m.type, m.text)) if m.type in ("error", "warning") else None)
        page2.on("pageerror", lambda e: errors.append("pageerror: %s" % e))
        page2.goto(base + "index.html", wait_until="load")
        page2.wait_for_timeout(1200)
        sb = page2.locator(".sidebar button[data-tab='study']")
        check(sb.count() == 1 and sb.is_visible(), "태블릿 왼쪽 메뉴에 '공부방'")
        sb.click()
        page2.click("#viewStudy .studytab[data-key='english']")
        page2.wait_for_selector("#viewEnglish .engcard")
        page2.wait_for_timeout(400)
        check(page2.locator("#viewEnglish .engword").inner_text().strip() == "apple", "태블릿에서도 오늘 apple")
        page2.screenshot(path=os.path.join(OUT, "family_english_1024.png"), full_page=True)
        ctx2.close()
        b.close()

    if httpd:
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
