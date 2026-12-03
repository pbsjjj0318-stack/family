#!/usr/bin/env python3
"""'🎒 예주 오늘' 준비물·숙제 줄 → 오늘 목록 모달 자동 확인 (390px 폰 화면).

    python3 tools/test_supply_modal.py

보는 것:
  1) 홈·시간표 탭의 '예주 오늘' 카드에서 준비물 줄·숙제 줄이 누를 수 있는 버튼이고 개수를 그대로 보여 준다
  2) 준비물 줄을 누르면 '오늘 준비물' 목록 — 그 요일 기본 준비물(기본 배지) + 그날 추가분, 이미 체크한 것은 완료 표시
  3) 목록에서 체크하면 모달이 열린 채로 즉시 바뀌고, 닫으면 카드 개수 문구도 다시 계산된다
  4) 숙제 줄을 누르면 '오늘 숙제' — 오늘·지난 숙제(지남/D-day 표시) 먼저, '다가오는 숙제'는 마감일 순서
  5) 숙제 체크도 같은 방식으로 즉시 반영·카드 개수 갱신
  6) 시간표 탭 준비물·숙제와 같은 데이터(같은 체크) — 어디서 눌러도 함께 바뀐다
  7) 시간표 탭에서 다른 날짜를 보다가 열어도 모달은 오늘 날짜에 저장한다
  8) 오늘 준비물·숙제가 없으면 안내 문구만
  9) 콘솔 오류 0건

스크린샷: downloads/family_yeju_supply_modal_390.png
         downloads/family_yeju_homework_modal_390.png
         downloads/family_yeju_rows_390.png ('예주 오늘' 카드)
"""
import datetime
import http.server
import json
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
STUB_FB = "window.FAMILY_CONFIG = { firebase: {}, familyId: 'main', allowedEmails: [] };"

TODAY = "2026-12-03"          # 목요일
FIXED_ISO = "2026-12-03T12:45:00+09:00"

WX_STUB = {
    "latitude": 35.3, "longitude": 129.0, "timezone": "Asia/Seoul",
    "current": {
        "time": "2026-12-03T12:45", "temperature_2m": 9.4, "apparent_temperature": 7.8,
        "relative_humidity_2m": 55, "precipitation_probability": 0, "uv_index": 2.1,
        "weather_code": 1, "wind_speed_10m": 4.2,
    },
    "daily": {
        "time": ["2026-12-03", "2026-12-04"],
        "weather_code": [1, 3],
        "temperature_2m_max": [10.2, 9.0],
        "temperature_2m_min": [0.4, -1.2],
        "precipitation_probability_max": [0, 20],
        "uv_index_max": [2.1, 1.8],
        "sunrise": ["2026-12-03T07:19", "2026-12-04T07:20"],
        "sunset": ["2026-12-03T17:14", "2026-12-04T17:14"],
    },
}

STATE = {
    "yeju": {
        "supplyBase": {
            "mon": ["체육복", "바이올린"], "tue": ["체육복"], "wed": [],
            "thu": ["체육복", "바이올린", "미술 도구"], "fri": ["바이올린"], "sat": [],
        },
        "supplyDone": {TODAY: {"b:체육복": True}},
        "supplyExtra": {TODAY: [
            {"id": "sp1", "text": "도서관 책", "done": False},
            {"id": "sp2", "text": "우산", "done": True},
        ]},
        "homework": [
            {"id": "hw1", "subject": "수학", "text": "익힘책 42~43쪽", "due": "2026-12-03", "done": False},
            {"id": "hw2", "subject": "국어", "text": "시 한 편 외우기", "due": "2026-12-02", "done": False},
            {"id": "hw3", "subject": "영어", "text": "단어 10개 쓰기", "due": "2026-12-01", "done": True},
            {"id": "hw4", "subject": "과학", "text": "관찰 일지", "due": "2026-12-05", "done": False},
            {"id": "hw5", "subject": "미술", "text": "색연필 챙기기", "due": "2026-12-04", "done": True},
        ],
        "places": [],
    }
}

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


def route_common(ctx):
    ctx.route("**/firebase-config.js", lambda r: r.fulfill(
        status=200, headers={"Content-Type": "application/javascript; charset=utf-8"}, body=STUB_FB))
    ctx.route("**/api.open-meteo.com/**", lambda r: r.fulfill(
        status=200, headers={"Content-Type": "application/json", "Access-Control-Allow-Origin": "*"},
        body=json.dumps(WX_STUB)))


def seed_js(state=None, me=None):
    parts = ["""
      (() => {
        window.__fixed = new Date('%s').getTime();
        const Real = Date;
        class FakeDate extends Real {
          constructor(...a) { if (!a.length) super(window.__fixed); else super(...a); }
          static now() { return window.__fixed; }
        }
        window.Date = FakeDate;
        Object.defineProperty(navigator, 'geolocation', {
          configurable: true,
          value: { getCurrentPosition(ok, fail) { fail({ code: 1, message: 'denied' }); } }
        });
      })();
    """ % FIXED_ISO]
    if state is not None:
        parts.append("localStorage.setItem('dj-family-v1', %s);" % json.dumps(json.dumps(state, ensure_ascii=False)))
    if me:
        parts.append("localStorage.setItem('dj-family-me', '%s');" % me)
    return "\n".join(parts)


def new_ctx(browser, state=None, me=None):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                              is_mobile=True, has_touch=True, locale="ko-KR", timezone_id="Asia/Seoul",
                              service_workers="block")
    route_common(ctx)
    ctx.add_init_script(seed_js(state, me))
    return ctx


def watch(page, errors):
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("dialog", lambda d: d.accept())


def open_tab(page, tab):
    bar_tabs = ("home", "yeju", "hanja", "english", "shift", "todos")
    if tab in bar_tabs and page.locator('#tabbar button[data-tab="%s"]:visible' % tab).count():
        page.click('#tabbar button[data-tab="%s"]' % tab)
    else:
        page.evaluate("(t) => window.goTab ? window.goTab(t) : (location.hash = '#' + t)", tab)
    page.wait_for_timeout(250)


def yrow(page, act):
    return page.evaluate("""(act) => {
      const b = document.querySelector('#viewHome .yejucard [data-act="' + act + '"]');
      if (!b) return null;
      const k = b.closest('.yrow') ? b.closest('.yrow').querySelector('.k').textContent.trim() : '';
      return {
        tag: b.tagName, label: (b.getAttribute('aria-label') || ''),
        key: k, text: b.querySelector('.ytxt') ? b.querySelector('.ytxt').innerText.replace(/\\s+/g, ' ').trim() : '',
        arrow: !!b.querySelector('.ygo'), vfs: parseFloat(getComputedStyle(b).fontSize),
        overflow: b.scrollWidth > b.clientWidth + 1
      };
    }""", act)


def yjrows(page):
    """예주 오늘 모달(준비물·숙제) 공통 읽기"""
    return page.evaluate("""() => {
      const m = document.getElementById('modal');
      const sheet = m.querySelector('.modalsheet');
      const rows = Array.from(m.querySelectorAll('.checkrow')).map((r) => {
        const chk = r.querySelector('.chk');
        return {
          text: r.querySelector('.txt').innerText.replace(/\\s+/g, ' ').trim(),
          done: r.classList.contains('done'),
          on: chk ? chk.classList.contains('on') : null,
          act: chk ? chk.dataset.act : '',
          id: chk ? (chk.dataset.id || '') : '',
          name: chk ? (chk.dataset.name || '') : '',
          badge: r.querySelector('.badge') ? r.querySelector('.badge').textContent.trim() : '',
          badgeClass: r.querySelector('.badge') ? r.querySelector('.badge').className : ''
        };
      });
      return {
        hidden: m.hidden,
        title: document.getElementById('modalTitle').textContent.trim(),
        head: (m.querySelector('.smhead') || {}).innerText
          ? m.querySelector('.smhead').innerText.replace(/\\s+/g, ' ').trim() : '',
        groups: Array.from(m.querySelectorAll('.smgroup')).map((g) => g.textContent.trim()),
        empty: Array.from(m.querySelectorAll('#modalBody .empty')).map((e) => e.innerText.trim()),
        rows: rows,
        foot: (m.querySelector('.footnote') || {}).textContent || '',
        btn: (m.querySelector('[data-act="go-yeju-supply"], [data-act="go-yeju-hw"]') || {}).textContent || '',
        body: sheet.innerText.replace(/\\s+/g, ' ').trim()
      };
    }""")


def read_state(page):
    return page.evaluate("() => JSON.parse(localStorage.getItem('dj-family-v1') || '{}')")


def main():
    httpd = serve(HERE)
    base = "http://127.0.0.1:%d/" % httpd.server_address[1]
    errors = []

    with sync_playwright() as p:
        b = p.chromium.launch()

        # ================= A. 홈 — 준비물 줄 =================
        ctx = new_ctx(b, state=STATE)
        page = ctx.new_page()
        watch(page, errors)
        page.goto(base + "index.html#home", wait_until="load")
        page.wait_for_selector("#viewHome .yejucard .yejubox", timeout=20000)
        page.wait_for_timeout(800)

        sp = yrow(page, "open-supply-list")
        check(sp is not None, "1-a 홈 '예주 오늘'에 준비물 줄이 있다")
        check(sp and sp["tag"] == "BUTTON" and sp["label"] == "오늘 준비물 목록 보기",
              "1-b 준비물 줄은 누를 수 있는 버튼 + aria-label (%s · %s)" % (sp and sp["tag"], sp and sp["label"]))
        check(sp and sp["key"] == "준비물" and "3개" in sp["text"] and "아직 안 챙겼어요" in sp["text"],
              "1-c 개수 문구는 그대로 (%s | %s)" % (sp and sp["key"], sp and sp["text"]))
        check(sp and sp["arrow"] and sp["vfs"] == 17, "1-d 옅은 화살표 + 글씨 크기는 다른 줄과 같음 (%spx)" % (sp and sp["vfs"]))
        check(sp and not sp["overflow"], "1-e 390px 카드 안에서 넘치지 않음")

        hw = yrow(page, "open-hw-list")
        check(hw is not None and hw["tag"] == "BUTTON" and hw["label"] == "오늘 숙제 목록 보기",
              "1-f 숙제 줄도 같은 버튼 + aria-label (%s)" % (hw and hw["label"]))
        check(hw and hw["key"] == "숙제" and "2개" in hw["text"] and "오늘까지예요" in hw["text"],
              "1-g 숙제 개수 문구 그대로 (%s)" % (hw and hw["text"]))

        shot = os.path.join(OUT, "family_yeju_rows_390.png")
        page.locator("#viewHome .yejucard").screenshot(path=shot)
        print("스크린샷:", shot)

        # ================= B. 오늘 준비물 모달 =================
        page.click("#viewHome .yejucard [data-act='open-supply-list']")
        page.wait_for_selector("#modal:not([hidden]) .smhead", timeout=6000)
        page.wait_for_timeout(250)
        mo = yjrows(page)
        check("오늘 준비물" in mo["title"], "2-a 준비물 줄을 누르면 '오늘 준비물' 창 (%s)" % mo["title"])
        texts = [r["text"] for r in mo["rows"]]
        check(len(mo["rows"]) == 5, "2-b 기본 3 + 추가 2 = 5줄 (%d줄: %s)" % (len(mo["rows"]), " / ".join(texts)))
        check(all(x in " ".join(texts) for x in ["체육복", "바이올린", "미술 도구", "도서관 책", "우산"]),
              "2-c 기본·추가 항목이 모두 보인다")
        check(sum(1 for r in mo["rows"] if r["badge"] == "기본" and "gray" in r["badgeClass"]) == 3,
              "2-d 기본 준비물에는 '기본' 배지")
        done_rows = [r for r in mo["rows"] if r["done"] and r["on"]]
        check(len(done_rows) == 2 and any("체육복" in r["text"] for r in done_rows)
              and any("우산" in r["text"] for r in done_rows),
              "2-e 이미 체크한 것(체육복·우산)은 완료 표시")
        check(all(r["act"] in ("toggle-base", "toggle-extra") for r in mo["rows"]),
              "2-f 체크는 시간표 탭과 같은 toggle-base / toggle-extra")
        check([r["name"] for r in mo["rows"] if r["act"] == "toggle-base"] == ["체육복", "바이올린", "미술 도구"],
              "2-g 기본 항목의 data-name")
        check([r["id"] for r in mo["rows"] if r["act"] == "toggle-extra"] == ["sp1", "sp2"],
              "2-h 추가 항목의 data-id")
        check("3개" in mo["head"] and "아직 안 챙겼어요" in mo["head"], "2-i 창 위쪽에도 개수 (%s)" % mo["head"])
        check("시간표 탭에서 편집" in mo["btn"], "2-j '시간표 탭에서 편집' 버튼")
        check("같은 곳에 저장" in mo["foot"], "2-k 어디서 체크해도 함께 바뀐다는 안내")
        sshot = os.path.join(OUT, "family_yeju_supply_modal_390.png")
        page.locator("#modal .modalsheet").screenshot(path=sshot)
        print("스크린샷:", sshot)

        # --- 체크 → 즉시 반영 (모달은 열린 채로) ---
        page.click("#modal .checkrow:has-text('바이올린') .chk")
        page.wait_for_timeout(350)
        mo = yjrows(page)
        check(not mo["hidden"], "3-a 체크해도 모달은 열려 있다")
        row = [r for r in mo["rows"] if "바이올린" in r["text"]][0]
        check(row["done"] and row["on"] and row["act"] == "toggle-base",
              "3-b 바이올린 줄이 바로 완료로 바뀐다")
        check("2개" in mo["head"], "3-c 창 위쪽 개수도 바로 2개로 (%s)" % mo["head"])
        st = read_state(page)
        check((st["yeju"]["supplyDone"].get(TODAY) or {}).get("b:바이올린") is True,
              "3-d 오늘 날짜(2026-12-03)에 저장된다")

        page.click("#modal .checkrow:has-text('도서관 책') .chk")
        page.wait_for_timeout(350)
        mo = yjrows(page)
        row = [r for r in mo["rows"] if "도서관 책" in r["text"]][0]
        check(row["done"] and row["on"] and row["act"] == "toggle-extra", "3-e 추가 항목 체크도 바로 반영")
        check("1개" in mo["head"], "3-f 남은 개수 1개 (%s)" % mo["head"])
        st = read_state(page)
        extra = [x for x in st["yeju"]["supplyExtra"][TODAY] if x["id"] == "sp1"][0]
        check(extra["done"] is True, "3-g 추가 항목의 완료도 저장된다")

        page.click("#modal .checkrow:has-text('미술 도구') .chk")
        page.wait_for_timeout(350)
        mo = yjrows(page)
        check("다 챙겼어요" in mo["head"], "3-h 다 체크하면 '다 챙겼어요 👍' (%s)" % mo["head"])

        page.click("#modal .modalhead [data-act='modal-close']")
        page.wait_for_timeout(300)
        sp = yrow(page, "open-supply-list")
        check(page.evaluate("() => document.getElementById('modal').hidden") is True,
              "3-i 창을 닫으면 닫힌다")
        check("다 챙겼어요" in sp["text"], "3-j 닫은 뒤 카드 문구도 다시 계산됨 (%s)" % sp["text"])

        # ================= C. 시간표 탭과 같은 데이터 =================
        page.click("#viewHome .yejucard [data-act='open-supply-list']")
        page.wait_for_selector("#modal:not([hidden]) .smhead", timeout=6000)
        page.click("#modal [data-act='go-yeju-supply']")
        page.wait_for_timeout(450)
        check(page.evaluate("() => document.getElementById('modal').hidden")
              and page.inner_text("#viewYeju .subnav button.on").strip() == "준비물",
              "4-0 창의 '시간표 탭에서 편집'이 준비물 탭으로 옮겨 준다")
        tab_rows = page.evaluate("""() => Array.from(document.querySelectorAll('#viewYeju .checkrow')).map((r) => ({
          text: r.querySelector('.txt').innerText.trim(), done: r.classList.contains('done'),
          name: r.querySelector('.chk').dataset.name || '', id: r.querySelector('.chk').dataset.id || ''
        }))""")
        check(any(r["name"] == "바이올린" and r["done"] for r in tab_rows),
              "4-a 시간표 탭 준비물에도 바이올린 체크가 그대로")
        check(any(r["id"] == "sp1" and r["done"] for r in tab_rows),
              "4-b 추가 항목(도서관 책) 체크도 그대로")
        # 반대 방향 — 탭에서 체크하면 홈 카드 개수도 바뀐다
        page.locator("#viewYeju .checkrow", has_text="체육복").locator(".chk").click()
        page.wait_for_timeout(300)
        open_tab(page, "home")
        sp = yrow(page, "open-supply-list")
        check("1개" in sp["text"] and "아직 안 챙겼어요" in sp["text"],
              "4-c 시간표 탭에서 체크를 풀면 홈 카드 개수도 함께 바뀐다 (%s)" % sp["text"])

        # ================= D. 다른 날짜를 보다가 열어도 오늘에 저장 =================
        open_tab(page, "yeju")
        page.click('[data-act="yeju-tab"][data-key="supply"]')
        page.wait_for_timeout(200)
        page.click("#viewYeju [data-act='supply-prev']")
        page.wait_for_timeout(250)
        prev_day = page.evaluate("() => document.querySelector('#viewYeju .dsteplabel').textContent.trim()")
        open_tab(page, "home")
        page.click("#viewHome .yejucard [data-act='open-supply-list']")
        page.wait_for_selector("#modal:not([hidden]) .smhead", timeout=6000)
        mo = yjrows(page)
        check("12월 3일" in mo["head"] and "1개" in mo["head"],
              "5-a 다른 날짜를 보던 중에도 창은 오늘 기준 (%s | 보던 날: %s)" % (mo["head"], prev_day))
        page.click("#modal .checkrow:has-text('바이올린') .chk")
        page.wait_for_timeout(350)
        st = read_state(page)
        check((st["yeju"]["supplyDone"].get(TODAY) or {}).get("b:바이올린") is False,
              "5-b 체크 해제도 오늘(2026-12-03)에 남는다")
        check("2026-12-02" not in (st["yeju"]["supplyDone"] or {}),
              "5-c 보던 날짜(12-02)에는 남지 않는다")
        page.click("#modal .modalhead [data-act='modal-close']")

        # ================= E. 오늘 숙제 모달 =================
        page.click("#viewHome .yejucard [data-act='open-hw-list']")
        page.wait_for_selector("#modal:not([hidden]) .smhead", timeout=6000)
        page.wait_for_timeout(250)
        mo = yjrows(page)
        check("오늘 숙제" in mo["title"], "6-a 숙제 줄을 누르면 '오늘 숙제' 창 (%s)" % mo["title"])
        texts = [r["text"] for r in mo["rows"]]
        check(len(mo["rows"]) == 3 and any("시 한 편" in t for t in texts)
              and any("익힘책" in t for t in texts) and any("관찰 일지" in t for t in texts),
              "6-b 오늘·지난 숙제 2건 + 다가오는 숙제 1건 (%s)" % " / ".join(texts))
        check(not any("단어 10개" in t for t in texts) and not any("색연필" in t for t in texts),
              "6-c 끝낸 지난 숙제·끝낸 다가오는 숙제는 빼고 보여 준다")
        check([r["text"][:6] for r in mo["rows"]][:2] and mo["rows"][0]["text"].startswith("국어"),
              "6-d 오늘·지난 숙제는 마감일 순서 (첫 줄: %s)" % mo["rows"][0]["text"])
        check(mo["rows"][0]["text"].endswith("지남") and "12월 2일" in mo["rows"][0]["text"],
              "6-e 지난 숙제는 '지남' (%s)" % mo["rows"][0]["text"])
        check("오늘" in mo["rows"][1]["text"] and "12월 3일" in mo["rows"][1]["text"],
              "6-f 오늘 마감은 '오늘' (%s)" % mo["rows"][1]["text"])
        check(mo["rows"][1]["badge"] == "수학" and "family" in mo["rows"][1]["badgeClass"],
              "6-g 과목은 숙제 탭과 같은 badge family (%s)" % mo["rows"][1]["badge"])
        check(mo["groups"] == ["다가오는 숙제"], "6-h '다가오는 숙제' 묶음 (%s)" % mo["groups"])
        check("D-2" in mo["rows"][2]["text"], "6-i 다가오는 숙제는 D-day 표시 (%s)" % mo["rows"][2]["text"])
        check(all(r["act"] == "toggle-hw" for r in mo["rows"]), "6-j 체크는 숙제 탭과 같은 toggle-hw")
        check("2개" in mo["head"] and "오늘까지예요" in mo["head"], "6-k 창 위쪽 개수 (%s)" % mo["head"])
        check("숙제 탭에서 편집" in mo["btn"], "6-l '숙제 탭에서 편집' 버튼")
        hshot = os.path.join(OUT, "family_yeju_homework_modal_390.png")
        page.locator("#modal .modalsheet").screenshot(path=hshot)
        print("스크린샷:", hshot)

        page.click("#modal .checkrow:has-text('익힘책') .chk")
        page.wait_for_timeout(350)
        mo = yjrows(page)
        check(not mo["hidden"], "7-a 숙제를 체크해도 모달은 열려 있다")
        row = [r for r in mo["rows"] if "익힘책" in r["text"]][0]
        check(row["done"] and row["on"] and row["id"] == "hw1", "7-b 그 줄이 바로 완료로 바뀐다")
        check("1개" in mo["head"], "7-c 창 위쪽 개수도 1개 (%s)" % mo["head"])
        st = read_state(page)
        check([h for h in st["yeju"]["homework"] if h["id"] == "hw1"][0]["done"] is True,
              "7-d 숙제 탭과 같은 곳에 저장된다")

        page.click("#modal .checkrow:has-text('시 한 편') .chk")
        page.wait_for_timeout(350)
        mo = yjrows(page)
        check("오늘까지는 다 했어요" in mo["head"], "7-e 다 하면 '오늘까지는 다 했어요 👍' (%s)" % mo["head"])
        check(any("시 한 편" in r["text"] for r in mo["rows"]), "7-f 방금 체크한 줄은 창에서 사라지지 않는다")

        page.click("#modal .modalhead [data-act='modal-close']")
        page.wait_for_timeout(300)
        hw = yrow(page, "open-hw-list")
        check("오늘까지 할 숙제 없어요" in hw["text"], "7-g 닫으면 카드 문구도 다시 계산됨 (%s)" % hw["text"])

        # ================= F. 숙제 탭과 같은 체크 =================
        open_tab(page, "yeju")
        page.click('[data-act="yeju-tab"][data-key="homework"]')
        page.wait_for_timeout(300)
        tab_hw = page.evaluate("""() => Array.from(document.querySelectorAll('#viewYeju .checkrow')).map((r) => ({
          text: r.querySelector('.txt').innerText.replace(/\\s+/g, ' ').trim(),
          done: r.classList.contains('done'), id: r.querySelector('.chk').dataset.id
        }))""")
        check(any(r["id"] == "hw1" and r["done"] for r in tab_hw), "8-a 숙제 탭에서도 익힘책이 완료로 보인다")
        page.locator("#viewYeju .checkrow", has_text="익힘책").locator(".chk").click()
        page.wait_for_timeout(300)
        open_tab(page, "home")
        hw = yrow(page, "open-hw-list")
        check("1개" in hw["text"] and "오늘까지예요" in hw["text"],
              "8-b 숙제 탭에서 체크를 풀면 홈 카드 개수도 함께 바뀐다 (%s)" % hw["text"])

        # ================= G. 시간표 탭(예주 오늘 카드)에서도 같은 창 =================
        open_tab(page, "yeju")
        page.click('#viewYeju .ytodaycard [data-act="open-hw-list"]')
        page.wait_for_selector("#modal:not([hidden]) .smhead", timeout=6000)
        check("오늘 숙제" in page.inner_text("#modalTitle"), "9-a 시간표 탭 '예주 오늘' 카드에서도 숙제 목록이 열린다")
        page.click("#modal .modalhead [data-act='modal-close']")
        page.wait_for_timeout(200)
        ctx.close()

        # ================= H. 오늘 준비물·숙제가 없을 때 =================
        empty = {"yeju": {"supplyBase": {"thu": []}, "supplyDone": {}, "supplyExtra": {}, "homework": []}}
        ctx2 = new_ctx(b, state=empty)
        p2 = ctx2.new_page()
        err2 = []
        watch(p2, err2)
        p2.goto(base + "index.html#home", wait_until="load")
        p2.wait_for_selector("#viewHome .yejucard .yejubox", timeout=20000)
        p2.wait_for_timeout(700)
        check("오늘은 따로 없어요" in (yrow(p2, "open-supply-list") or {}).get("text", ""),
              "10-a 준비물이 없으면 카드에 '오늘은 따로 없어요'")
        p2.click("#viewHome .yejucard [data-act='open-supply-list']")
        p2.wait_for_selector("#modal:not([hidden]) .smhead", timeout=6000)
        mo2 = yjrows(p2)
        check(mo2["rows"] == [] and any("따로 챙길 준비물이 없어요" in e for e in mo2["empty"]),
              "10-b 준비물 창은 안내 문구만 (%s)" % mo2["empty"])
        p2.click("#modal .modalhead [data-act='modal-close']")
        p2.wait_for_timeout(200)
        p2.click("#viewHome .yejucard [data-act='open-hw-list']")
        p2.wait_for_selector("#modal:not([hidden]) .smhead", timeout=6000)
        mo2 = yjrows(p2)
        check(mo2["rows"] == [] and any("오늘까지 할 숙제 없어요" in e for e in mo2["empty"]),
              "10-c 숙제 창도 안내 문구만 (%s)" % mo2["empty"])
        check(not err2, "10-d 이 화면 콘솔 오류 0건" + ("" if not err2 else " — " + json.dumps(err2, ensure_ascii=False)[:300]))
        ctx2.close()

        b.close()
    httpd.shutdown()

    check(not errors, "11 콘솔 오류 0건" + ("" if not errors else " — " + json.dumps(errors, ensure_ascii=False)[:600]))
    passed = sum(1 for ok, _ in results if ok)
    print("\n결과: %d/%d 통과" % (passed, len(results)))
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    raise SystemExit(main())
