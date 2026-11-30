#!/usr/bin/env python3
"""우리 가족 앱 자동 확인 + 390px 스크린샷.
사용:
    python3 tools/test_app.py                 # 로컬 서버를 띄워 확인
    python3 tools/test_app.py --url https://pbsjjj0318-stack.github.io/family/  # 배포본 확인
스크린샷은 downloads/family_*.png 로 저장됩니다.
"""
import argparse
import http.server
import json
import os
import socketserver
import subprocess
import sys
import threading
import time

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

results = []


def check(cond, label):
    results.append((bool(cond), label))
    print(("PASS  " if cond else "FAIL  ") + label)
    return cond


def serve(directory, port=0):
    class Server(socketserver.ThreadingTCPServer):
        allow_reuse_address = True
        daemon_threads = True

    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **k):
            super().__init__(*a, directory=directory, **k)

        def log_message(self, *a):
            pass

    httpd = Server(("127.0.0.1", port), Handler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="")
    ap.add_argument("--shots", default="1")
    args = ap.parse_args()

    server = None
    url = args.url
    if not url:
        server = serve(HERE)
        url = "http://127.0.0.1:%d/" % server.server_address[1]

    errors = []
    console = []

    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(
            viewport={"width": 390, "height": 844},
            device_scale_factor=2,
            is_mobile=True,
            has_touch=True,
            locale="ko-KR",
            timezone_id="Asia/Seoul",
        )
        page = ctx.new_page()
        page.on("console", lambda m: (console.append((m.type, m.text)),
                                      errors.append(m.text) if m.type == "error" else None))
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        page.on("dialog", lambda d: d.accept())

        page.goto(url, wait_until="load")
        page.wait_for_selector("#viewHome .sectionhead", timeout=15000)

        # 1) 미리보기 모드 띠
        bar = page.locator("#previewBar")
        check(bar.is_visible() and "미리보기 모드" in bar.inner_text(), "미리보기 모드 띠 표시")

        # 2) 홈 - 할 일 추가 / 체크 / 삭제
        page.fill('form[data-form="add-todo"] input[name="text"]', "은행 들르기")
        page.click('form[data-form="add-todo"] button[type="submit"]')
        page.wait_for_timeout(300)
        row = page.locator('#viewHome .checkrow', has_text="은행 들르기")
        check(row.count() == 1, "홈: 할 일 추가")
        row.locator(".chk").click()
        page.wait_for_timeout(200)
        check(page.locator('#viewHome .checkrow.done', has_text="은행 들르기").count() == 1, "홈: 할 일 완료 체크")

        page.fill('form[data-form="add-todo"] input[name="text"]', "지울 일")
        page.click('form[data-form="add-todo"] button[type="submit"]')
        page.wait_for_timeout(300)
        page.locator('#viewHome .checkrow', has_text="지울 일").locator(".xbtn").click()
        page.wait_for_timeout(200)
        check(page.locator('#viewHome .checkrow', has_text="지울 일").count() == 0, "홈: 할 일 삭제")

        # 3) 가족 일정 - 추가(생일, 매년 반복 자동)
        page.click('#tabbar button[data-tab="events"]')
        page.wait_for_selector('#viewEvents .sectionhead')
        page.click('[data-act="open-event-add"]')
        page.wait_for_selector('#modal:not([hidden])')
        page.fill('#modal input[name="title"]', "예주 생일")
        page.fill('#modal input[name="date"]', "2026-12-15")
        page.click('#modal [data-act="pick-type"][data-type="birthday"]')
        check(page.locator('#modal input[name="yearly"]').is_checked(), "가족 일정: 생일 고르면 매년 반복 자동 켜짐")
        page.fill('#modal textarea[name="memo"]', "케이크 사기")
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(300)
        check(page.locator('#viewEvents', has_text="예주 생일").count() == 1, "가족 일정: 일정 추가")

        page.click('#tabbar button[data-tab="events"]')
        page.wait_for_timeout(100)
        page.locator('#viewEvents .evrow', has_text="예주 생일").first.click()
        page.wait_for_selector('#modal:not([hidden])')
        page.fill('#modal input[name="title"]', "예주 생일 파티")
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(300)
        check(page.locator('#viewEvents', has_text="예주 생일 파티").count() == 1, "가족 일정: 일정 수정")
        page.locator('#viewEvents .evrow', has_text="예주 생일 파티").first.click()
        page.wait_for_selector('#modal:not([hidden])')
        page.click('[data-act="del-event"]')
        page.wait_for_timeout(300)
        check(page.locator('#viewEvents', has_text="예주 생일 파티").count() == 0, "가족 일정: 일정 삭제(확인창 승인)")

        # 다시 하나 넣어 둔다(홈 D-day 확인 + 스크린샷용)
        page.click('[data-act="open-event-add"]')
        page.fill('#modal input[name="title"]', "예주 생일")
        page.fill('#modal input[name="date"]', "2026-12-15")
        page.click('#modal [data-act="pick-type"][data-type="birthday"]')
        page.fill('#modal textarea[name="memo"]', "케이크 사기")
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(300)

        page.click('[data-act="open-event-add"]')
        page.fill('#modal input[name="title"]', "결혼기념일")
        page.fill('#modal input[name="date"]', "2026-12-24")
        page.click('#modal [data-act="pick-type"][data-type="anniversary"]')
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(300)

        # 4) 홈에 다가오는 일정과 예주 요약
        page.click('#tabbar button[data-tab="home"]')
        page.wait_for_selector('#viewHome .sectionhead')
        check(page.locator('#viewHome', has_text="예주 생일").count() == 1, "홈: 다가오는 가족 일정에 표시")
        check(page.locator('#viewHome', has_text="D-").count() >= 1 or page.locator('#viewHome', has_text="오늘").count() >= 1, "홈: D-day 표시")
        check(page.locator('#viewHome .yejubox .yrow').count() == 3, "홈: 예주 오늘 3줄 요약")

        # 5) 예주 - 시간표(월~금 5개, 편집)
        page.click('#tabbar button[data-tab="yeju"]')
        page.wait_for_selector('#viewYeju .subnav')
        check(page.locator('#viewYeju .daycard').count() == 5, "예주: 시간표 5일 표시")
        check("책나무채움" not in page.locator("#viewYeju").inner_text(), "확인 필요 항목은 화면에 없음(시간표 탭)")
        page.click('[data-act="edit-school"][data-day="mon"]')
        page.wait_for_selector('#modal:not([hidden])')
        page.fill('#modal textarea[name="subjects"]', "국어, 수학, 사회, 음악, 체육, 바이올린, 영어")
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(300)
        check(page.locator('#viewYeju .daycard', has_text="7교시").count() == 1, "예주: 시간표 편집 반영")
        # 스크린샷은 원래 시간표로 보이도록 되돌린다
        page.click('[data-act="edit-school"][data-day="mon"]')
        page.wait_for_selector('#modal:not([hidden])')
        page.fill('#modal textarea[name="subjects"]', "국어, 수학, 사회, 음악, 체육, 바이올린")
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(300)

        # 6) 학원·차량
        page.click('[data-act="yeju-tab"][data-key="academy"]')
        page.wait_for_timeout(200)
        check(page.locator('#viewYeju', has_text="리딩리더 영어").count() == 1, "예주: 학원·차량 표시")

        # 7) 숙제 추가/체크
        page.click('[data-act="yeju-tab"][data-key="homework"]')
        page.wait_for_timeout(200)
        page.fill('form[data-form="add-hw"] input[name="subject"]', "수학")
        page.fill('form[data-form="add-hw"] input[name="text"]', "익힘책 42쪽")
        page.click('form[data-form="add-hw"] button[type="submit"]')
        page.wait_for_timeout(300)
        check(page.locator('#viewYeju .checkrow', has_text="익힘책 42쪽").count() == 1, "예주: 숙제 추가")
        page.locator('#viewYeju .checkrow', has_text="익힘책 42쪽").locator(".chk").click()
        page.wait_for_timeout(200)

        # 숙제 삭제
        page.fill('form[data-form="add-hw"] input[name="text"]', "지울 숙제")
        page.click('form[data-form="add-hw"] button[type="submit"]')
        page.wait_for_timeout(300)
        page.locator('#viewYeju .checkrow', has_text="지울 숙제").locator(".xbtn").click()
        page.wait_for_timeout(300)
        check(page.locator('#viewYeju .checkrow', has_text="지울 숙제").count() == 0, "예주: 숙제 삭제")
        check(page.locator('#viewYeju .checkrow.done', has_text="익힘책 42쪽").count() == 1, "예주: 숙제 체크")
        page.locator('#viewYeju .checkrow', has_text="익힘책 42쪽").locator(".chk").click()
        page.wait_for_timeout(200)

        # 8) 매일 할 일 - 날짜별 체크
        page.click('[data-act="yeju-tab"][data-key="daily"]')
        page.wait_for_timeout(200)
        first = page.locator('#viewYeju .checkrow').first
        first.locator(".chk").click()
        page.wait_for_timeout(200)
        check(page.locator('#viewYeju .checkrow.done').count() == 1, "예주: 매일 할 일 체크")
        page.click('[data-act="daily-next"]')
        page.wait_for_timeout(200)
        check(page.locator('#viewYeju .checkrow.done').count() == 0, "예주: 날짜가 바뀌면 체크 새로 시작")
        page.click('[data-act="daily-prev"]')
        page.wait_for_timeout(200)
        check(page.locator('#viewYeju .checkrow.done').count() == 1, "예주: 이전 날짜 체크 유지")

        # 9) 준비물 - 기본/추가
        page.click('[data-act="yeju-tab"][data-key="supply"]')
        page.wait_for_timeout(200)
        page.fill('form[data-form="add-extra"] input[name="text"]', "우산")
        page.click('form[data-form="add-extra"] button[type="submit"]')
        page.wait_for_timeout(300)
        check(page.locator('#viewYeju', has_text="우산").count() == 1, "예주: 준비물 추가")
        page.locator('#viewYeju .checkrow', has_text="우산").locator(".chk").click()
        page.wait_for_timeout(200)
        check(page.locator('#viewYeju .checkrow.done', has_text="우산").count() == 1, "예주: 준비물 체크")
        page.fill('form[data-form="add-extra"] input[name="text"]', "지울 준비물")
        page.click('form[data-form="add-extra"] button[type="submit"]')
        page.wait_for_timeout(300)
        page.locator('#viewYeju .checkrow', has_text="지울 준비물").locator(".xbtn").click()
        page.wait_for_timeout(300)
        check(page.locator('#viewYeju .checkrow', has_text="지울 준비물").count() == 0, "예주: 준비물 삭제")

        # 10) 메모 - 장보기/전달 사항
        page.click('#tabbar button[data-tab="memo"]')
        page.wait_for_selector('#viewMemo .sectionhead')
        page.fill('form[data-form="add-shop"] input[name="text"]', "우유")
        page.click('form[data-form="add-shop"] button[type="submit"]')
        page.wait_for_timeout(300)
        page.fill('form[data-form="add-shop"] input[name="text"]', "계란")
        page.click('form[data-form="add-shop"] button[type="submit"]')
        page.wait_for_timeout(300)
        check(page.locator('#viewMemo .checkrow', has_text="우유").count() == 1, "메모: 장보기 추가")
        page.locator('#viewMemo .checkrow', has_text="계란").locator(".chk").click()
        page.wait_for_timeout(200)
        page.click('[data-act="clear-shop"]')
        page.wait_for_timeout(300)
        check(page.locator('#viewMemo .checkrow', has_text="계란").count() == 0, "메모: 완료 항목 지우기")

        page.click('[data-act="pick-author"][data-who="mom"]')
        page.fill('form[data-form="add-note"] textarea[name="text"]', "저녁 7시에 도착해요")
        page.click('form[data-form="add-note"] button[type="submit"]')
        page.wait_for_timeout(300)
        check(page.locator('#viewMemo .note', has_text="저녁 7시에 도착해요").count() == 1, "메모: 전달 사항 남기기")
        check(page.locator('#viewMemo .note .who', has_text="엄마").count() == 1, "메모: 작성자 표시")

        # 장보기·전달 사항 삭제
        page.fill('form[data-form="add-shop"] input[name="text"]', "지울 것")
        page.click('form[data-form="add-shop"] button[type="submit"]')
        page.wait_for_timeout(300)
        page.locator('#viewMemo .checkrow', has_text="지울 것").locator(".xbtn").click()
        page.wait_for_timeout(300)
        check(page.locator('#viewMemo .checkrow', has_text="지울 것").count() == 0, "메모: 장보기 삭제")

        page.fill('form[data-form="add-note"] textarea[name="text"]', "지울 글")
        page.click('form[data-form="add-note"] button[type="submit"]')
        page.wait_for_timeout(300)
        page.locator('#viewMemo .note', has_text="지울 글").locator(".xbtn").click()
        page.wait_for_timeout(300)
        check(page.locator('#viewMemo .note', has_text="지울 글").count() == 0, "메모: 전달 사항 삭제")

        # 11) 새로고침 후 유지
        page.reload(wait_until="load")
        page.wait_for_selector('#viewMemo .sectionhead')
        page.click('#tabbar button[data-tab="memo"]')
        page.wait_for_timeout(200)
        check(page.locator('#viewMemo', has_text="저녁 7시에 도착해요").count() == 1, "새로고침 후 전달 사항 유지")
        check(page.locator('#viewMemo .checkrow', has_text="우유").count() == 1, "새로고침 후 장보기 유지")
        page.click('#tabbar button[data-tab="home"]')
        page.wait_for_timeout(200)
        check(page.locator('#viewHome .checkrow.done', has_text="은행 들르기").count() == 1, "새로고침 후 할 일 유지")

        # 12) 스크린샷 (390px)
        if args.shots == "1":
            shots = [("home", "family_home_390.png"), ("events", "family_events_390.png"),
                     ("yeju", "family_yeju_390.png"), ("memo", "family_memo_390.png")]
            for tab, name in shots:
                page.click(f'#tabbar button[data-tab="{tab}"]')
                page.wait_for_timeout(400)
                page.screenshot(path=os.path.join(OUT, name))
                print("스크린샷:", os.path.join(OUT, name))
            # 예주 하위 탭도 한 장 더
            page.click('#tabbar button[data-tab="yeju"]')
            page.click('[data-act="yeju-tab"][data-key="homework"]')
            page.wait_for_timeout(300)
            page.screenshot(path=os.path.join(OUT, "family_yeju_homework_390.png"))

        # 13) 콘솔 오류
        check(len(errors) == 0, "콘솔 오류 0건" + ("" if not errors else " → " + json.dumps(errors[:5], ensure_ascii=False)))

        ctx.close()
        browser.close()

    if server:
        server.shutdown()

    failed = [r for r in results if not r[0]]
    print("\n결과: %d개 중 %d개 통과" % (len(results), len(results) - len(failed)))
    if failed:
        for _, label in failed:
            print("  실패:", label)
        sys.exit(1)


if __name__ == "__main__":
    main()
