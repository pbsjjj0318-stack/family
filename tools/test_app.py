#!/usr/bin/env python3
"""우리 가족 앱 자동 확인 + 390px 스크린샷.
사용:
    python3 tools/test_app.py                 # 로컬 서버를 띄워 확인
    python3 tools/test_app.py --url https://pbsjjj0318-stack.github.io/family/  # 배포본 확인
스크린샷은 downloads/family_*.png 로 저장됩니다.

가족 앨범 확인은 PIL 로 테스트용 큰 사진을 만들어 실제로 올리고,
IndexedDB 에 긴 변 1080px · JPEG 로 줄어든 값이 들어갔는지까지 봅니다.
드라이브 저장(drive.js)은 SETUP-DRIVE.md 를 따라 값을 채우면 켜지고, 여기서는
가짜 설정을 넣었을 때 안내 문구·연결 화면이 뜨고 콘솔 오류가 없는지만 확인합니다.
"""
import argparse
import datetime
import http.server
import json
import os
import socketserver
import subprocess
import sys
import tempfile
import threading
import time

from PIL import Image, ImageDraw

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

        # ===== 12) 가족 앨범 =====
        tz = datetime.timezone(datetime.timedelta(hours=9))
        now_local = datetime.datetime.now(tz)
        today = now_local.strftime("%Y-%m-%d")
        yesterday = (now_local - datetime.timedelta(days=1)).strftime("%Y-%m-%d")

        tmpdir = tempfile.mkdtemp(prefix="family-photo-")
        photo_paths = []
        for i, (pw, ph) in enumerate([(2400, 1600), (1600, 2400)]):
            im = Image.new("RGB", (pw, ph))
            dr = ImageDraw.Draw(im)
            for y in range(ph):
                t = y / max(1, ph - 1)
                dr.line([(0, y), (pw, y)], fill=(int(120 + 90 * t), int(170 + 60 * t), int(230 - 40 * t)))
            dr.ellipse([pw * 0.60, ph * 0.08, pw * 0.84, ph * 0.08 + pw * 0.24], fill=(255, 210, 120))
            dr.polygon([(0, ph), (0, ph * 0.68), (pw * 0.35, ph * 0.52), (pw * 0.62, ph * 0.74), (pw, ph * 0.58), (pw, ph)],
                       fill=(46, 120, 86))
            dr.rectangle([pw * 0.10, ph * 0.76, pw * 0.30, ph * 0.92], fill=(200, 120, 70))
            noise = Image.effect_noise((pw, ph), 40).convert("L")
            im = Image.blend(im, Image.merge("RGB", (noise, noise, noise)), 0.35)
            path = os.path.join(tmpdir, "test_photo_%d.jpg" % (i + 1))
            im.save(path, "JPEG", quality=95)
            photo_paths.append(path)
        orig_min = min(os.path.getsize(p) for p in photo_paths)

        page.click('#tabbar button[data-tab="home"]')
        page.wait_for_timeout(200)
        check(page.locator('#viewHome', has_text="최근 앨범").count() == 0, "홈: 사진이 없으면 최근 앨범 카드 숨김")

        page.click('#tabbar button[data-tab="album"]')
        page.wait_for_selector('#viewAlbum .sectionhead')
        check(page.locator('#tabbar button').count() == 5, "하단 탭 5개 표시")
        check(page.locator('#tabbar button .tl', has_text="앨범").count() == 1, "앨범 탭 라벨")

        fit = page.evaluate("""() => {
          const bar = document.getElementById('tabbar');
          const btns = Array.from(bar.querySelectorAll('button')).map((b) => {
            const r = b.getBoundingClientRect();
            const l = b.querySelector('.tl');
            const lr = l.getBoundingClientRect();
            return { w: r.width, left: r.left, right: r.right, label: l.textContent,
                     labelW: lr.width, fs: parseFloat(getComputedStyle(l).fontSize) };
          });
          return { scroll: bar.scrollWidth, client: bar.clientWidth, vw: window.innerWidth, btns };
        }""")
        check(fit["scroll"] <= fit["client"] + 1, "탭 5개가 390px 폭 안에 들어감(가로 넘침 없음)")
        check(all(b["right"] <= fit["btns"][i + 1]["left"] + 0.5 for i, b in enumerate(fit["btns"][:-1])),
              "탭 버튼 5개가 서로 겹치지 않음")
        check(all(b["labelW"] <= b["w"] + 0.5 for b in fit["btns"]), "탭 라벨이 잘리지 않음")
        check(all(b["fs"] >= 11 for b in fit["btns"]), "탭 라벨 글자 11px 이상 유지")
        print("      탭 폭:", [round(b["w"], 1) for b in fit["btns"]], "라벨:", [b["label"] for b in fit["btns"]])

        check(page.locator('#viewAlbum .albumnote').inner_text().strip() == "지금은 사진이 이 기기에만 저장됩니다",
              "앨범: 이 기기에만 저장 안내")
        check(page.locator('#viewAlbum .empty', has_text="아직 사진이 없어요").count() == 1, "앨범: 빈 상태 안내")

        page.set_input_files('#photoInput', photo_paths)
        page.wait_for_selector('#modal:not([hidden])')
        check(page.input_value('#modal input[name="date"]') == today, "앨범: 날짜 기본값이 오늘")
        check(page.locator('#modal .uploadprev img').count() == 2, "앨범: 고른 사진 미리보기")
        page.fill('#modal input[name="caption"]', "예주 생일 파티")
        page.click('#modal button[type="submit"]')
        page.wait_for_function("() => document.querySelectorAll('#viewAlbum .thumb').length === 2", timeout=60000)
        page.wait_for_timeout(400)
        check(page.locator('#viewAlbum .thumb').count() == 2, "앨범: 사진 2장 올리기")

        rows = page.evaluate("""() => new Promise((resolve) => {
          const req = indexedDB.open('dj-family-photos', 1);
          req.onsuccess = () => {
            const db = req.result;
            const g = db.transaction('photos', 'readonly').objectStore('photos').getAll();
            g.onsuccess = () => resolve(g.result.map((r) => ({
              id: r.id, date: r.date, caption: r.caption, w: r.w, h: r.h, bytes: r.bytes,
              type: (r.blob && r.blob.type) || '', size: (r.blob && r.blob.size) || 0
            })));
            g.onerror = () => resolve([]);
          };
          req.onerror = () => resolve([]);
        })""")
        check(len(rows) == 2, "앨범: 사진 2장이 기기(IndexedDB)에 저장됨")
        check(all(max(r["w"], r["h"]) == 1080 for r in rows), "앨범: 긴 변 1080px로 축소해 저장")
        check(all(r["type"] == "image/jpeg" for r in rows), "앨범: JPEG로 저장")
        check(all(0 < r["bytes"] < orig_min for r in rows), "앨범: 원본보다 용량 작게 저장")
        check(all(r["caption"] == "예주 생일 파티" for r in rows), "앨범: 캡션 저장")
        check(all(r["date"] == today for r in rows), "앨범: 날짜 저장")
        for r in rows:
            print("      축소:", "%dx%d" % (r["w"], r["h"]), "%.0fKB" % (r["bytes"] / 1024),
                  "(원본 %.0fKB)" % (orig_min / 1024))

        cols = page.evaluate("() => getComputedStyle(document.querySelector('#viewAlbum .thumbgrid')).gridTemplateColumns.split(' ').length")
        check(cols == 3, "앨범: 3열 그리드")
        check(page.locator('#viewAlbum .thumbcap', has_text="예주 생일 파티").count() == 2, "앨범: 썸네일 캡션 표시")
        check(page.locator('#viewAlbum .albumday').first.inner_text().find("2장") >= 0, "앨범: 날짜별 묶음과 장수 표시")

        page.locator('#viewAlbum .thumb').first.click()
        page.wait_for_selector('#viewer:not([hidden])')
        page.wait_for_selector('#viewer .vphoto')
        check(page.locator('#viewerCount').inner_text().strip() == "1 / 2", "크게 보기: 1 / 2 표시")
        check(page.locator('#viewerCap').inner_text().strip() == "예주 생일 파티", "크게 보기: 캡션 표시")
        check(page.locator('#viewerDate').inner_text().strip() != "", "크게 보기: 날짜 표시")
        check(page.locator('.vnav.prev').is_disabled(), "크게 보기: 첫 사진에서 이전 버튼 잠김")
        page.click('.vnav.next')
        page.wait_for_function("() => document.getElementById('viewerCount').textContent.trim() === '2 / 2'", timeout=15000)
        check(page.locator('.vnav.next').is_disabled(), "크게 보기: 다음 사진으로 넘기기")
        page.click('.vnav.prev')
        page.wait_for_function("() => document.getElementById('viewerCount').textContent.trim() === '1 / 2'", timeout=15000)
        check(page.locator('.vnav.prev').is_disabled(), "크게 보기: 이전 사진으로 넘기기")

        page.click('[data-act="edit-photo"]')
        page.wait_for_selector('#modal:not([hidden])')
        page.fill('#modal input[name="caption"]', "예주 생일")
        page.click('#modal button[type="submit"]')
        page.wait_for_function("() => document.getElementById('viewerCap').textContent.trim() === '예주 생일'", timeout=15000)
        check(page.locator('#viewerCap').inner_text().strip() == "예주 생일", "크게 보기: 설명 수정")
        page.click('[data-act="close-photo"]')
        page.wait_for_timeout(300)
        check(page.locator('#viewer').is_hidden(), "크게 보기: 닫기")
        caps = page.evaluate("() => Array.from(document.querySelectorAll('#viewAlbum .thumbcap')).map((e) => e.textContent)")
        check(caps.count("예주 생일") == 1, "앨범: 고친 설명이 그리드에 반영")

        page.locator('#viewAlbum .thumb').first.click()
        page.wait_for_selector('#viewer:not([hidden])')
        page.click('[data-act="del-photo"]')
        page.wait_for_function("() => document.querySelectorAll('#viewAlbum .thumb').length === 1", timeout=20000)
        check(page.locator('#viewAlbum .thumb').count() == 1, "앨범: 사진 삭제(확인창 승인)")
        page.click('[data-act="close-photo"]')
        page.wait_for_timeout(200)

        page.reload(wait_until="load")
        page.wait_for_selector('#tabbar button[data-tab="album"]')
        page.click('#tabbar button[data-tab="album"]')
        page.wait_for_function("() => document.querySelectorAll('#viewAlbum .thumb').length === 1", timeout=20000)
        check(page.locator('#viewAlbum .thumb').count() == 1, "새로고침 후 사진 유지(IndexedDB)")

        # 날짜가 다른 사진 한 장 더 (날짜별 묶음 확인 + 스크린샷용)
        page.set_input_files('#photoInput', [photo_paths[0]])
        page.wait_for_selector('#modal:not([hidden])')
        page.fill('#modal input[name="caption"]', "주말 나들이")
        page.fill('#modal input[name="date"]', yesterday)
        page.click('#modal button[type="submit"]')
        page.wait_for_function("() => document.querySelectorAll('#viewAlbum .thumb').length === 2", timeout=60000)
        page.wait_for_timeout(400)
        check(page.locator('#viewAlbum .albumday').count() == 2, "앨범: 날짜별로 묶여 2묶음")

        page.click('#tabbar button[data-tab="home"]')
        page.wait_for_selector('#viewHome .recentgrid')
        check(page.locator('#viewHome', has_text="최근 앨범").count() == 1, "홈: 최근 앨범 카드 표시")
        check(page.locator('#viewHome .recentgrid .thumb').count() == 2, "홈: 최근 사진 썸네일")
        check(page.locator('#viewHome', has_text="전체 보기").count() >= 1, "홈: 최근 앨범 ‘전체 보기’ 링크")
        page.locator('#viewHome .sectionhead', has_text="최근 앨범").scroll_into_view_if_needed()
        page.wait_for_timeout(300)
        page.screenshot(path=os.path.join(OUT, "family_home_album_390.png"))

        page.click('[data-act="go-album"]')
        page.wait_for_selector('#viewAlbum .sectionhead')
        page.wait_for_timeout(400)
        check(page.locator('#tabbar button[data-tab="album"]').get_attribute("class") and "active" in page.locator('#tabbar button[data-tab="album"]').get_attribute("class"), "홈: ‘전체 보기’로 앨범 이동")
        page.screenshot(path=os.path.join(OUT, "family_album_390.png"))

        page.locator('#viewAlbum .thumb').first.click()
        page.wait_for_selector('#viewer .vphoto')
        page.wait_for_timeout(500)
        page.screenshot(path=os.path.join(OUT, "family_album_view_390.png"))
        page.click('[data-act="close-photo"]')
        page.wait_for_timeout(200)

        # ===== 13) 드라이브 저장 설정이 채워졌을 때(가짜 값) 안내·연결 화면 =====
        dctx = browser.new_context(
            viewport={"width": 390, "height": 844},
            device_scale_factor=2,
            is_mobile=True,
            has_touch=True,
            locale="ko-KR",
            timezone_id="Asia/Seoul",
            service_workers="block",
        )
        fake_cfg = ("window.DRIVE_CONFIG={CLIENT_ID:'123456789012-fakefakefake.apps.googleusercontent.com',"
                    "FOLDER_ID:'fake-folder-id',SCOPE:'https://www.googleapis.com/auth/drive'};")
        dctx.route("**/drive-config.js*", lambda route: route.fulfill(status=200, content_type="application/javascript", body=fake_cfg))
        dpage = dctx.new_page()
        derrors = []
        dpage.on("console", lambda m: derrors.append(m.text) if m.type == "error" else None)
        dpage.on("pageerror", lambda e: derrors.append("pageerror: " + str(e)))
        dpage.on("dialog", lambda d: d.accept())
        dpage.goto(url, wait_until="load")
        dpage.wait_for_selector('#viewHome .sectionhead', timeout=15000)
        dpage.click('#tabbar button[data-tab="album"]')
        dpage.wait_for_selector('#viewAlbum .sectionhead')
        check(dpage.locator('#viewAlbum .albumnote').inner_text().strip() == "가족 드라이브에 저장됩니다",
              "드라이브 설정을 채우면 앨범이 드라이브 모드로 전환")
        check(dpage.locator('#viewAlbum .connectcard').count() == 1, "드라이브 모드: 연결 안내 카드")
        check(dpage.locator('[data-act="drive-connect"]', has_text="드라이브 연결하기").count() == 1, "드라이브 모드: 연결 버튼")
        check(dpage.locator('#viewAlbum [data-act="album-add"]').count() == 0, "드라이브 모드: 연결 전에는 사진 추가 숨김")
        check(dpage.locator('#viewAlbum .empty', has_text="아직 사진이 없어요").count() == 1, "드라이브 모드: 빈 상태 안내")
        dpage.wait_for_timeout(300)
        check(len(derrors) == 0, "드라이브 모드: 콘솔 오류 0건" + ("" if not derrors else " → " + json.dumps(derrors[:3], ensure_ascii=False)))
        dctx.close()

        # 14) 스크린샷 (390px)
        if args.shots == "1":
            shots = [("home", "family_home_390.png"), ("events", "family_events_390.png"),
                     ("yeju", "family_yeju_390.png"), ("album", "family_album_grid_390.png"),
                     ("memo", "family_memo_390.png")]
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

        # 15) 콘솔 오류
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
