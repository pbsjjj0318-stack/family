#!/usr/bin/env python3
"""홈 상단 '🍚 오늘의 급식 · 📅 다가오는 학사일정 · 🏫 증산초 학교 정보' + 헤더 날씨 칩 + 📚 공부방(한자 | 영어) 자동 확인.

    python3 tools/test_home_school.py

NEIS 응답은 tools/fixtures/meals.json · tools/fixtures/sched.json (2026-12-27 에 실제 NEIS 에서 받은 값)으로
키 없는 호출의 5행 제한과 INFO-200(자료 없음)까지 똑같이 흉내 내어 확인합니다.
날씨는 Open-Meteo 대신 고정값(맑음 4.2°)을 돌려줍니다.

보는 것:
  A) 390px 홈(일요일 2026-12-27) — 헤더 날씨 칩(☀️ 4°), 홈에 큰 날씨 카드 없음, 순서(급식 → 학사일정 → 학교 정보 → 예주 오늘 → 구성원)
  B) 날씨 칩을 누르면 날씨 상세 모달(오늘/내일 탭·체감·습도·바람·자외선·일출일몰)
  C) '이번 주 전체' — 주간 급식 모달(월~금 5칸, 알레르기 번호 뺀 메뉴·칼로리, 휴업일 '급식이 없어요', 이전/다음 주 이동, 5행 딱 한도인 주)
  D) 학사일정 '전체' — 달별 목록(겨울방학·신정·겨울개학식·설날·대체공휴일·종업식·학년말방학), 토요휴업일·졸업식 제외, 진행 중 방학은 '~까지'
  E) 급식 있는 날(목 12/24) — 오늘의 급식 메뉴·칼로리, 새로고침해도 하루 캐시 재사용(요청 0)
  F) 방학 평일(월 12/28) — '오늘은 급식이 없어요 (방학·휴업일 등)'
  G) NEIS 실패(500) — 카드 안에서만 오류 문구 + '다시 불러오기', 앱의 다른 카드는 그대로, 다시 불러오기 성공
  H) 공부방 — 하단 탭 6개(홈·시간표·공부방·근무표·할 일·채팅), 한자 | 영어 선택, 예전 해시 #hanja · #english 로도 열림
  I) 360·390·430px 넘침·겹침 없음, 넓은 화면(1280px) 급식·학사일정 나란히
  J) 콘솔 오류 0건

스크린샷(downloads/):
  family_home_school_top_390.png · family_meal_week_modal_390.png · family_sched_all_modal_390.png
  family_weather_sheet_390.png · family_meal_day_390.png · family_study_hanja_390.png · family_study_english_390.png
  family_home_school_top_360.png · family_home_school_wide_1280.png
"""
import http.server
import json
import os
import re
import socketserver
import threading
import urllib.parse

ENV = dict(os.environ)
ENV["LD_LIBRARY_PATH"] = ":".join([
    "/workspace/.cache/libs/usr/lib/x86_64-linux-gnu",
    "/workspace/.cache/libs/lib/x86_64-linux-gnu",
    "/workspace/.cache/libs/usr/lib",
    ENV.get("LD_LIBRARY_PATH", ""),
])
os.environ["LD_LIBRARY_PATH"] = ENV["LD_LIBRARY_PATH"]

from playwright.sync_api import sync_playwright  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
WS = os.path.dirname(os.path.dirname(ROOT))
OUT = os.path.join(WS, "downloads")
os.makedirs(OUT, exist_ok=True)

STUB_FB = "window.FAMILY_CONFIG = { firebase: {}, familyId: 'main', allowedEmails: [] };"
JSON_CORS = {"Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*"}

with open(os.path.join(HERE, "fixtures", "meals.json"), encoding="utf-8") as f:
    MEALS = json.load(f)
with open(os.path.join(HERE, "fixtures", "sched.json"), encoding="utf-8") as f:
    SCHED = json.load(f)

WX_STUB = {
    "latitude": 35.3, "longitude": 129.0, "timezone": "Asia/Seoul",
    "current": {
        "time": "2026-12-27T12:30", "temperature_2m": 4.2, "apparent_temperature": 1.8,
        "relative_humidity_2m": 48, "precipitation_probability": 10, "uv_index": 1.6,
        "weather_code": 0, "wind_speed_10m": 3.4,
    },
    "daily": {
        "time": ["2026-12-27", "2026-12-28"],
        "weather_code": [0, 3],
        "temperature_2m_max": [6.0, 5.1],
        "temperature_2m_min": [-3.2, -1.5],
        "precipitation_probability_max": [10, 20],
        "uv_index_max": [1.6, 1.2],
        "sunrise": ["2026-12-27T07:33", "2026-12-28T07:33"],
        "sunset": ["2026-12-27T17:20", "2026-12-28T17:21"],
    },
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


def neis_response(url):
    """NEIS 실제 응답 모양 그대로 — list_total_count, 첫 5행만, 없으면 INFO-200."""
    p = urllib.parse.urlparse(url)
    qs = urllib.parse.parse_qs(p.query)
    if p.path.endswith("mealServiceDietInfo"):
        a = (qs.get("MLSV_FROM_YMD") or [""])[0]
        b = (qs.get("MLSV_TO_YMD") or [""])[0]
        code = (qs.get("MMEAL_SC_CODE") or [""])[0]
        rows = [r for r in MEALS if a <= r["MLSV_YMD"] <= b and (not code or r["MMEAL_SC_CODE"] == code)]
        key = "mealServiceDietInfo"
    elif p.path.endswith("SchoolSchedule"):
        a = (qs.get("AA_FROM_YMD") or [""])[0]
        b = (qs.get("AA_TO_YMD") or [""])[0]
        rows = [r for r in SCHED if a <= r["AA_YMD"] <= b]
        key = "SchoolSchedule"
    else:
        return None
    total = len(rows)
    if total == 0:
        return {"RESULT": {"CODE": "INFO-200", "MESSAGE": "해당하는 데이터가 없습니다."}}
    return {key: [
        {"head": [{"list_total_count": total},
                  {"RESULT": {"CODE": "INFO-000", "MESSAGE": "정상 처리되었습니다."}}]},
        {"row": rows[:5]},
    ]}


def seed_js(fixed_iso=None):
    parts = []
    if fixed_iso:
        parts.append("""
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
        """ % fixed_iso)
    return "\n".join(parts)


def new_ctx(browser, width=390, height=844, fixed_iso=None, fail_neis=False, mobile=True):
    ctx = browser.new_context(viewport={"width": width, "height": height}, device_scale_factor=2,
                              is_mobile=mobile, has_touch=mobile, locale="ko-KR",
                              timezone_id="Asia/Seoul", service_workers="block")
    ctx.route("**/firebase-config.js", lambda r: r.fulfill(
        status=200, headers={"Content-Type": "application/javascript; charset=utf-8"}, body=STUB_FB))
    ctx.route("**/api.open-meteo.com/**", lambda r: r.fulfill(
        status=200, headers=JSON_CORS, body=json.dumps(WX_STUB)))
    state = {"fail": fail_neis, "urls": []}

    def neis_route(route):
        url = route.request.url
        state["urls"].append(url)
        if state["fail"]:
            route.fulfill(status=500, headers=JSON_CORS,
                          body='{"RESULT":{"CODE":"ERROR-500","MESSAGE":"서버 오류"}}')
            return
        route.fulfill(status=200, headers=JSON_CORS,
                      body=json.dumps(neis_response(url), ensure_ascii=False))

    ctx.route("**/open.neis.go.kr/**", neis_route)
    if fixed_iso:
        ctx.add_init_script(seed_js(fixed_iso))
    return ctx, state


def watch(page, errors, allow_resource=False):
    def on_console(m):
        if m.type != "error":
            return
        if allow_resource and "Failed to load resource" in m.text:
            return
        errors.append(m.text)
    page.on("console", on_console)
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("dialog", lambda d: d.accept())


def home_info(page):
    return page.evaluate("""() => {
      const q = (s) => document.querySelector(s);
      const txt = (el) => el ? el.innerText.replace(/\\s+/g, ' ').trim() : null;
      const rect = (el) => el ? el.getBoundingClientRect().toJSON() : null;
      const rows = Array.from(document.querySelectorAll('#viewHome [data-schedcard] .schedrow')).map((r) => ({
        tag: r.querySelector('.evtag').innerText.trim(),
        tagClass: r.querySelector('.evtag').className,
        name: r.querySelector('.schedname').innerText.trim(),
        date: r.querySelector('.scheddate').innerText.trim()
      }));
      const chip = q('#wxChip');
      const today = q('#topToday');
      const refresh = q('.topbar .iconbtn[data-act="refresh"]');
      const meal = q('#viewHome [data-mealcard]');
      const sched = q('#viewHome [data-schedcard]');
      const strip = q('#viewHome .schoolstrip');
      const yeju = q('#viewHome .yejucard');
      const members = q('#viewHome .members');
      return {
        chip: txt(chip), chipRect: rect(chip), todayRect: rect(today), refreshRect: rect(refresh),
        toprow: (() => { const r = q('.toprow'); return [r.scrollWidth, r.clientWidth]; })(),
        doc: [document.documentElement.scrollWidth, document.documentElement.clientWidth],
        homeWx: document.querySelectorAll('#viewHome [data-wxcard], #viewHome .wxcard').length,
        mealText: txt(meal), schedText: txt(sched), stripText: txt(strip),
        mealBtn: meal ? txt(meal.querySelector('[data-act="open-meal-week"]')) : null,
        schedBtn: sched ? txt(sched.querySelector('[data-act="open-sched-all"]')) : null,
        rows: rows,
        tops: [meal, sched, strip, yeju, members].map((el) => el ? Math.round(el.getBoundingClientRect().top + window.scrollY) : null),
        overflowCards: [meal, sched, strip, yeju].filter((el) => el && el.scrollWidth > el.clientWidth + 1).length,
        tel: strip ? (strip.querySelector('a[href^="tel:"]') || {}).getAttribute?.('href') : null,
        telText: strip ? txt(strip.querySelector('a[href^="tel:"]')) : null,
        homeHref: strip ? (strip.querySelector('a[target="_blank"]') || {}).getAttribute?.('href') : null,
        homeTarget: strip ? (strip.querySelector('a[target="_blank"]') || {}).getAttribute?.('target') : null,
        homeText: strip ? txt(strip.querySelector('a[target="_blank"]')) : null,
        addr: strip ? txt(strip.querySelector('.saddr')) : null,
        tabs: Array.from(document.querySelectorAll('#tabbar button:not([hidden])')).map((b) => ({
          tab: b.dataset.tab, label: b.querySelector('.tl').innerText.trim(),
          sw: b.scrollWidth, cw: b.clientWidth, vis: b.offsetParent !== null
        })),
        tabbarW: (() => { const r = q('#tabbar'); return [r.scrollWidth, r.clientWidth]; })()
      };
    }""")


def modal_info(page):
    return page.evaluate("""() => {
      const m = document.getElementById('modal');
      const txt = (el) => el ? el.innerText.replace(/\\s+/g, ' ').trim() : null;
      return {
        hidden: m.hidden,
        title: document.getElementById('modalTitle').innerText.trim(),
        body: txt(m.querySelector('#modalBody')),
        weekRange: txt(m.querySelector('.mwrange')),
        weekDays: Array.from(m.querySelectorAll('.mwday')).map((d) => ({
          date: d.querySelector('.mwdaydate').innerText.trim(),
          today: !!d.querySelector('.mwdaytoday'),
          cal: d.querySelector('.mwcal') ? d.querySelector('.mwcal').innerText.trim() : '',
          none: d.querySelector('.mwnone') ? d.querySelector('.mwnone').innerText.trim() : '',
          dishes: Array.from(d.querySelectorAll('.mealdishlist li')).map((li) => li.innerText.trim()),
          cls: d.className
        })),
        months: Array.from(m.querySelectorAll('.schedmonth')).map((g) => ({
          title: g.querySelector('.schedmonthttl').innerText.trim(),
          rows: Array.from(g.querySelectorAll('.schedrow')).map((r) => ({
            tag: r.querySelector('.evtag').innerText.trim(),
            name: r.querySelector('.schedname').innerText.trim(),
            date: r.querySelector('.scheddate').innerText.trim()
          }))
        })),
        schedHint: txt(m.querySelector('.schedhint')),
        sheet: (() => { const r = m.querySelector('.modalsheet'); return { sw: r.scrollWidth, cw: r.clientWidth }; })(),
        wxDeg: txt(m.querySelector('.wxdeg')),
        wxTabs: Array.from(m.querySelectorAll('.wxtabs button')).map((b) => txt(b)),
        wxTiles: Array.from(m.querySelectorAll('.wxtile')).map((t) => txt(t)),
        wxSun: Array.from(m.querySelectorAll('.wxsun span')).map((t) => txt(t))
      };
    }""")


def main():
    httpd = serve(ROOT)
    base = "http://127.0.0.1:%d/" % httpd.server_address[1]
    errors = []

    with sync_playwright() as p:
        b = p.chromium.launch()

        # ================= A) 390px 홈 — 일요일 2026-12-27 =================
        ctx, st = new_ctx(b, 390, 844, fixed_iso="2026-12-27T12:30:00+09:00")
        page = ctx.new_page()
        watch(page, errors)
        page.goto(base + "index.html#home", wait_until="load")
        page.wait_for_selector("#viewHome .dash", timeout=20000)
        page.wait_for_function("document.querySelector('[data-mealcard]').innerText.includes('일요일이라')", timeout=15000)
        page.wait_for_function("document.querySelectorAll('[data-schedcard] .schedrow').length >= 1", timeout=15000)
        page.wait_for_timeout(400)
        hi = home_info(page)

        check(hi["chip"] == "☀️ 4°", "A1 헤더 날씨 칩이 아이콘+현재 온도만 작게 (%s)" % hi["chip"])
        check(hi["homeWx"] == 0, "A2 홈에서 큰 날씨 카드가 사라짐 (남은 날씨 카드 %d개)" % hi["homeWx"])
        check(hi["chipRect"]["right"] <= hi["todayRect"]["left"] and hi["todayRect"]["right"] <= hi["refreshRect"]["left"] + 1,
              "A3 헤더 오른쪽: 날씨 칩 → 날짜 → 새로고침 차례, 겹침 없음")
        check(hi["toprow"][0] <= hi["toprow"][1] + 1, "A4 헤더 한 줄이 390px 안에 들어옴 (%d/%d)" % tuple(hi["toprow"]))
        check(hi["doc"][0] <= hi["doc"][1], "A5 홈 화면 가로 넘침 없음 (%d/%d)" % tuple(hi["doc"]))
        tops = hi["tops"]
        check(all(t is not None for t in tops) and tops == sorted(tops),
              "A6 홈 순서: 오늘 급식 → 학사일정 → 학교 정보 → 예주 오늘 → 구성원 (%s)" % tops)
        check("🍚 오늘의 급식" in hi["mealText"] and "증산초등학교 중식" in hi["mealText"]
              and "12월 27일 일요일" in hi["mealText"] and "오늘은 일요일이라 급식이 없어요." in hi["mealText"],
              "A7 오늘(일요일) 급식 카드: 날짜 줄 + 빈 상태 문구")
        check(hi["mealBtn"] and "이번 주 전체" in hi["mealBtn"], "A8 급식 카드 옆 '이번 주 전체' 버튼 (%s)" % hi["mealBtn"])
        check(hi["schedBtn"] and "전체" in hi["schedBtn"], "A9 학사일정 카드 옆 '전체' 버튼 (%s)" % hi["schedBtn"])
        want_rows = [
            ("진행 중", "겨울방학", "1월 24일 (일)까지"),
            ("D-5", "신정", "1월 1일 (금)"),
            ("D-29", "겨울개학식", "1월 25일 (월)"),
            ("D-41", "설날", "2월 6일 (토) ~ 8일 (월)"),
        ]
        got_rows = [(r["tag"], r["name"], r["date"]) for r in hi["rows"]]
        check(got_rows == want_rows, "A10 다가오는 학사일정 4개: 진행 중 방학 ~까지 + 날짜순 D-day (%s)" % (got_rows,))
        check("토요휴업일" not in hi["schedText"] and "졸업식" not in hi["schedText"],
              "A11 학사일정 목록에 토요휴업일·졸업식이 없음")
        check(hi["stripText"] and "증산초등학교" in hi["stripText"],
              "A12 🏫 학교 정보 한 줄 카드 (%s)" % hi["stripText"])
        check(hi["tel"] == "tel:0557812357" and "055-781-2357" in (hi["telText"] or ""),
              "A13 전화 링크 tel:0557812357 (%s · %s)" % (hi["tel"], hi["telText"]))
        check(hi["homeHref"] == "http://jeungsan-p.gne.go.kr/" and hi["homeTarget"] == "_blank"
              and "홈페이지" in (hi["homeText"] or ""), "A14 홈페이지 링크(새 창) 는 보조로만 (%s)" % hi["homeHref"])
        check(hi["addr"] == "경상남도 양산시 물금읍 새실1길 50", "A15 주소 작은 글씨 (%s)" % hi["addr"])
        check(hi["overflowCards"] == 0, "A16 홈 카드들이 390px 안에서 넘치지 않음")
        check([t["label"] for t in hi["tabs"]] == ["홈", "시간표", "공부방", "근무표", "할 일", "채팅"],
              "A17 하단 탭 여섯 개: 홈·시간표·공부방·근무표·할 일·채팅 (%s)" % [t["label"] for t in hi["tabs"]])
        check(all(t["sw"] <= t["cw"] + 1 for t in hi["tabs"]) and hi["tabbarW"][0] <= hi["tabbarW"][1] + 1,
              "A18 하단 탭 글자가 잘리지 않고 넘치지 않음")
        check(any("SchoolSchedule" in u for u in st["urls"]) and not any("mealServiceDietInfo" in u for u in st["urls"]),
              "A19 일요일에는 급식 API 를 부르지 않고, 학사일정만 받음 (요청 %d개)" % len(st["urls"]))

        page.screenshot(path=os.path.join(OUT, "family_home_school_top_390.png"))
        print("스크린샷:", os.path.join(OUT, "family_home_school_top_390.png"))

        # ================= B) 날씨 칩 → 상세 모달 =================
        page.click("#wxChip")
        page.wait_for_selector("#modal:not([hidden]) .wxdeg", timeout=6000)
        page.wait_for_timeout(200)
        mw = modal_info(page)
        check("양산 물금 날씨" in mw["title"] and mw["wxDeg"] == "4°",
              "B1 날씨 칩을 누르면 상세 모달 (%s · %s)" % (mw["title"], mw["wxDeg"]))
        check(mw["wxTabs"] == ["오늘", "내일"] and len(mw["wxTiles"]) == 5 and len(mw["wxSun"]) == 2,
              "B2 상세: 오늘/내일 탭·타일 5개·일출일몰 (%s)" % mw["wxTabs"])
        page.click("#modalBody [data-act='wx-day'][data-day='1']")
        page.wait_for_timeout(200)
        mw2 = modal_info(page)
        check(mw2["wxDeg"] == "5°", "B3 '내일' 탭으로 바꾸면 내일 최고 5° (%s)" % mw2["wxDeg"])
        page.screenshot(path=os.path.join(OUT, "family_weather_sheet_390.png"))
        print("스크린샷:", os.path.join(OUT, "family_weather_sheet_390.png"))
        page.click("#modal .xbtn[data-act='modal-close']")
        page.wait_for_timeout(200)

        # ================= C) 주간 급식 모달 =================
        page.click("[data-mealcard] [data-act='open-meal-week']")
        page.wait_for_selector("#modal:not([hidden]) [data-mealweek] .mwday", timeout=8000)
        page.wait_for_timeout(300)
        wk = modal_info(page)
        check(wk["title"] == "🍚 주간 급식" and "12월 21일 (월) ~ 25일 (금)" in wk["weekRange"] and "이번 주" in wk["weekRange"],
              "C1 '이번 주 전체' → 주간 급식 모달 (이번 주 12월 21일 ~ 25일)")
        check(len(wk["weekDays"]) == 5 and [d["date"] for d in wk["weekDays"]] ==
              ["12월 21일 (월)", "12월 22일 (화)", "12월 23일 (수)", "12월 24일 (목)", "12월 25일 (금)"],
              "C2 월~금 5칸 날짜별 (%s)" % [d["date"] for d in wk["weekDays"]])
        d0 = wk["weekDays"][0]
        check(d0["dishes"] == ["홍국쌀밥", "버섯들깨탕", "부추잡채", "두부탕수", "배추김치", "골드키위"]
              and d0["cal"] == "586 kcal", "C3 12/21 메뉴 6가지 + 586 kcal, 알레르기 번호 제거 (%s)" % d0["dishes"])
        all_dishes = [x for d in wk["weekDays"] for x in d["dishes"]]
        check(len(all_dishes) >= 20 and not any(re.search(r"\(\d[\d.]*\)", x) for x in all_dishes),
              "C4 메뉴 이름에 알레르기 번호 '(5.6)' 가 남지 않음 (메뉴 %d개)" % len(all_dishes))
        check(all(d["dishes"] for d in wk["weekDays"][:4]) and wk["weekDays"][4]["none"] == "급식이 없어요",
              "C5 12/21~24 는 메뉴, 12/25(방학)는 '급식이 없어요'")
        page.screenshot(path=os.path.join(OUT, "family_meal_week_modal_390.png"))
        print("스크린샷:", os.path.join(OUT, "family_meal_week_modal_390.png"))

        page.click("#modalBody [data-act='meal-week-prev']")
        page.wait_for_function("document.querySelector('.mwrange').innerText.includes('12월 14일')", timeout=8000)
        page.wait_for_function("document.querySelectorAll('.mwday .mealdishlist').length === 5", timeout=8000)
        prev = modal_info(page)
        check("12월 14일 (월) ~ 18일 (금)" in prev["weekRange"] and "이번 주" not in prev["weekRange"],
              "C6 이전 주 → 12월 14일 ~ 18일, '이번 주' 표시 없음")
        check(len(prev["weekDays"]) == 5 and all(d["dishes"] for d in prev["weekDays"])
              and prev["weekDays"][0]["dishes"][0] == "귀리밥",
              "C7 5행 한도에 딱 걸리는 주(월~금 5일 모두 급식)도 5일 모두 표시 (첫 메뉴 %s)" % prev["weekDays"][0]["dishes"][:1])
        page.click("#modalBody [data-act='meal-week-next']")
        page.wait_for_function("document.querySelector('.mwrange').innerText.includes('12월 21일')", timeout=8000)
        page.click("#modalBody [data-act='meal-week-next']")
        page.wait_for_function("document.querySelector('.mwrange').innerText.includes('12월 28일')", timeout=8000)
        page.wait_for_function("document.querySelectorAll('.mwday .mwnone').length === 5", timeout=8000)
        nxt = modal_info(page)
        check(all("(방학·휴업 등)" in d["none"] for d in nxt["weekDays"]),
              "C8 다음 주(12/28~1/1, 겨울방학) → 5일 모두 '급식이 없어요 (방학·휴업 등)'")
        page.click("#modal .xbtn[data-act='modal-close']")
        page.wait_for_timeout(200)

        # ================= D) 학사일정 전체 모달 =================
        page.click("[data-schedcard] [data-act='open-sched-all']")
        page.wait_for_selector("#modal:not([hidden]) .schedmonth", timeout=6000)
        page.wait_for_timeout(200)
        sa = modal_info(page)
        check(sa["title"] == "📅 학사일정", "D1 학사일정 '전체' 모달 (%s)" % sa["title"])
        check([g["title"] for g in sa["months"]] == ["2027년 1월", "2027년 2월"],
              "D2 달별 묶음: 2027년 1월 · 2월 (지난달 시작한 겨울방학은 끝나는 달에) (%s)" % [g["title"] for g in sa["months"]])
        jan = sa["months"][0]["rows"]
        feb = sa["months"][1]["rows"]
        check([(r["name"], r["date"]) for r in jan] == [
            ("겨울방학", "1월 24일 (일)까지"), ("신정", "1월 1일 (금)"), ("겨울개학식", "1월 25일 (월)")],
            "D3 1월: 겨울방학(~24일)·신정·겨울개학식 (%s)" % [(r["name"], r["date"]) for r in jan])
        check([(r["name"], r["date"]) for r in feb] == [
            ("설날", "2월 6일 (토) ~ 8일 (월)"), ("대체공휴일", "2월 9일 (화)"),
            ("종업식", "2월 12일 (금)"), ("학년말방학", "2월 13일 (토) ~ 28일 (일)")],
            "D4 2월: 설날·대체공휴일·종업식·학년말방학 (%s)" % [(r["name"], r["date"]) for r in feb])
        all_names = [r["name"] for g in sa["months"] for r in g["rows"]]
        check("토요휴업일" not in all_names and "졸업식" not in all_names and "설날연휴" not in all_names
              and len(all_names) == 7,
              "D5 전체 목록에도 토요휴업일·졸업식(6학년만)·연휴 중복 없음 (%s)" % all_names)
        check(sa["schedHint"] and "토요휴업일" in sa["schedHint"] and "3학년" in sa["schedHint"],
              "D6 아래 안내 문구 (%s)" % sa["schedHint"])
        check(sa["sheet"]["sw"] <= sa["sheet"]["cw"] + 1, "D7 모달 가로 넘침 없음")
        page.screenshot(path=os.path.join(OUT, "family_sched_all_modal_390.png"))
        print("스크린샷:", os.path.join(OUT, "family_sched_all_modal_390.png"))
        page.click("#modal .xbtn[data-act='modal-close']")
        page.wait_for_timeout(200)
        ctx.close()

        # ================= E) 급식 있는 날 — 목요일 2026-12-24 =================
        ctx, st = new_ctx(b, 390, 844, fixed_iso="2026-12-24T12:20:00+09:00")
        page = ctx.new_page()
        watch(page, errors)
        page.goto(base + "index.html#home", wait_until="load")
        page.wait_for_selector("#viewHome .dash", timeout=20000)
        page.wait_for_function("document.querySelector('[data-mealcard]').innerText.includes('차수수밥')", timeout=15000)
        page.wait_for_timeout(300)
        hi = home_info(page)
        check("12월 24일 목요일" in hi["mealText"] and "차수수밥" in hi["mealText"] and "짬뽕순두부국" in hi["mealText"]
              and "576 kcal" in hi["mealText"], "E1 목요일 오늘의 급식: 날짜·메뉴·칼로리 (%s)" % hi["mealText"][:120])
        check("(" not in hi["mealText"].split("중식")[-1].replace("(방학", "").replace("(휴업", ""),
              "E2 오늘 급식 메뉴에도 알레르기 번호 없음")
        check(hi["rows"][0]["tag"] == "오늘" and hi["rows"][0]["name"] == "겨울방학식"
              and hi["rows"][1]["name"] == "겨울방학",
              "E3 12/24 당일 겨울방학식(오늘) → 다음 줄 겨울방학 (%s | %s)" % (hi["rows"][0], hi["rows"][1]))
        page.screenshot(path=os.path.join(OUT, "family_meal_day_390.png"))
        print("스크린샷:", os.path.join(OUT, "family_meal_day_390.png"))

        n_before = len(st["urls"])
        page.reload(wait_until="load")
        page.wait_for_selector("#viewHome .dash", timeout=20000)
        page.wait_for_function("document.querySelector('[data-mealcard]').innerText.includes('차수수밥')", timeout=15000)
        page.wait_for_timeout(600)
        check(len(st["urls"]) == n_before,
              "E4 같은 날 새로고침 — 하루 캐시 재사용, NEIS 요청 0 (%d → %d)" % (n_before, len(st["urls"])))

        # 급식 있는 날의 주간 급식은 오늘이 강조됨
        page.click("[data-mealcard] [data-act='open-meal-week']")
        page.wait_for_selector("#modal:not([hidden]) [data-mealweek] .mwday", timeout=8000)
        page.wait_for_timeout(200)
        wk = modal_info(page)
        todays = [d for d in wk["weekDays"] if d["today"]]
        check(len(todays) == 1 and todays[0]["date"] == "12월 24일 (목)" and "today" in todays[0]["cls"],
              "E5 주간 급식에서 오늘(12월 24일 목) 칸을 강조 (%s)" % [d["date"] for d in todays])
        page.click("#modal .xbtn[data-act='modal-close']")
        ctx.close()

        # ================= F) 방학 평일 — 월요일 2026-12-28 =================
        ctx, st = new_ctx(b, 390, 844, fixed_iso="2026-12-28T09:00:00+09:00")
        page = ctx.new_page()
        watch(page, errors)
        page.goto(base + "index.html#home", wait_until="load")
        page.wait_for_selector("#viewHome .dash", timeout=20000)
        page.wait_for_function("document.querySelector('[data-mealcard]').innerText.includes('방학')", timeout=15000)
        page.wait_for_timeout(200)
        hi = home_info(page)
        check("12월 28일 월요일" in hi["mealText"] and "오늘은 급식이 없어요" in hi["mealText"]
              and "(방학·휴업일 등)" in hi["mealText"],
              "F1 방학 중 평일: '오늘은 급식이 없어요 (방학·휴업일 등)'")
        check(any("mealServiceDietInfo" in u for u in st["urls"]), "F2 평일에는 급식 API 를 불러 확인함")
        ctx.close()

        # ================= G) NEIS 실패 — 앱이 깨지지 않고 다시 불러오기 =================
        ferr = []
        ctx, st = new_ctx(b, 390, 844, fixed_iso="2026-12-24T12:20:00+09:00", fail_neis=True)
        page = ctx.new_page()
        watch(page, ferr, allow_resource=True)
        page.goto(base + "index.html#home", wait_until="load")
        page.wait_for_selector("#viewHome .dash", timeout=20000)
        page.wait_for_function("document.querySelector('[data-mealcard]').innerText.includes('불러오지 못했어요')", timeout=15000)
        page.wait_for_function("document.querySelector('[data-schedcard]').innerText.includes('불러오지 못했어요')", timeout=15000)
        hi = home_info(page)
        check("급식을 불러오지 못했어요." in hi["mealText"] and "다시 불러오기" in hi["mealText"],
              "G1 급식 실패 → 카드 안에 오류 문구 + 다시 불러오기")
        check("학사일정을 불러오지 못했어요." in hi["schedText"] and "다시 불러오기" in hi["schedText"],
              "G2 학사일정 실패 → 카드 안에 오류 문구 + 다시 불러오기")
        check(hi["chip"] == "☀️ 4°" and "예주 오늘" not in hi["stripText"] and hi["tops"][3] is not None
              and page.locator("#viewHome .mcard").count() == 1,
              "G3 실패해도 날씨 칩·예주 오늘·구성원 카드는 그대로 보임")
        st["fail"] = False
        page.click("[data-mealcard] [data-act='meal-retry']")
        page.wait_for_function("document.querySelector('[data-mealcard]').innerText.includes('차수수밥')", timeout=15000)
        page.click("[data-schedcard] [data-act='sched-retry']")
        page.wait_for_function("document.querySelectorAll('[data-schedcard] .schedrow').length >= 4", timeout=15000)
        hi2 = home_info(page)
        check("차수수밥" in hi2["mealText"] and hi2["rows"][0]["name"] == "겨울방학식",
              "G4 다시 불러오기로 급식·학사일정 정상 복구")
        check(not any(e.startswith("pageerror") for e in ferr), "G5 실패 중에도 페이지 오류 없음 (%s)" % ferr[:2])
        ctx.close()

        # ================= H) 공부방 (한자 | 영어) =================
        ctx, st = new_ctx(b, 390, 844, fixed_iso="2026-12-27T12:30:00+09:00")
        page = ctx.new_page()
        watch(page, errors)
        page.goto(base + "index.html#home", wait_until="load")
        page.wait_for_selector("#viewHome .dash", timeout=20000)
        page.wait_for_timeout(300)

        tabs_now = page.evaluate("""() => Array.from(document.querySelectorAll('#tabbar button:not([hidden])')).map(b => b.querySelector('.tl').innerText.trim())""")
        check(tabs_now == ["홈", "시간표", "공부방", "근무표", "할 일", "채팅"], "H1 하단 메뉴 여섯 칸 (%s)" % tabs_now)
        page.click("#tabbar button[data-tab='study']")
        page.wait_for_selector("#viewStudy:not([hidden]) #viewHanja .hjcard", timeout=8000)
        s1 = page.evaluate("""() => ({
          tab: document.getElementById('viewStudy').hidden,
          hanja: document.getElementById('viewHanja').hidden,
          eng: document.getElementById('viewEnglish').hidden,
          hash: location.hash,
          btn: Array.from(document.querySelectorAll('#viewStudy .studytab')).map(b => ({k: b.dataset.key, on: b.classList.contains('on'), sel: b.getAttribute('aria-selected'), t: b.innerText.replace(/\\s+/g, ' ').trim()})),
          char: document.querySelector('#viewHanja .hjchar').innerText.trim(),
          active: (document.querySelector('#tabbar button[data-tab="study"]').className || ''),
          sub: document.getElementById('topSub').innerText.trim()
        })""")
        check(not s1["tab"] and not s1["hanja"] and s1["eng"] and s1["hash"] == "#hanja",
              "H2 '공부방' 탭 → 한자 화면이 먼저 열림 (hash %s)" % s1["hash"])
        check([b["t"] for b in s1["btn"]] == ["📖 한자", "🔤 영어"] and s1["btn"][0]["on"] and s1["btn"][0]["sel"] == "true",
              "H3 위쪽 선택 막대: 한자 | 영어 (%s)" % [b["t"] for b in s1["btn"]])
        check(len(s1["char"]) == 1 and "active" in s1["active"] and "공부방" in s1["sub"],
              "H4 한자 화면 그대로(오늘의 한자 한 글자)·하단 '공부방' 활성")
        page.screenshot(path=os.path.join(OUT, "family_study_hanja_390.png"))
        print("스크린샷:", os.path.join(OUT, "family_study_hanja_390.png"))

        page.click("#viewStudy .studytab[data-key='english']")
        page.wait_for_selector("#viewStudy #viewEnglish .engcard", timeout=8000)
        page.wait_for_timeout(200)
        s2 = page.evaluate("""() => ({
          hanja: document.getElementById('viewHanja').hidden,
          eng: document.getElementById('viewEnglish').hidden,
          hash: location.hash,
          word: document.querySelector('#viewEnglish .engword').innerText.trim(),
          speak: !!document.querySelector('#viewEnglish [data-act="eng-speak"]'),
          week: document.querySelectorAll('#viewEnglish .engrow').length,
          check: !!document.querySelector('#viewEnglish [data-act="eng-check"]'),
          on: Array.from(document.querySelectorAll('#viewStudy .studytab')).map(b => b.classList.contains('on'))
        })""")
        check(s2["hanja"] and not s2["eng"] and s2["hash"] == "#english",
              "H5 '영어' 선택 → 영어 화면, hash #english")
        check(len(s2["word"]) >= 2 and s2["speak"] and s2["week"] == 7 and s2["check"] and s2["on"] == [False, True],
              "H6 영어 화면 그대로: 오늘 단어·발음 듣기·이번 주 7개·외웠어요 (%s)" % s2["word"])
        page.screenshot(path=os.path.join(OUT, "family_study_english_390.png"))
        print("스크린샷:", os.path.join(OUT, "family_study_english_390.png"))

        # 예전 해시 호환 — #english / #hanja 로 바로 들어오기
        page.goto(base + "index.html#english", wait_until="load")
        page.wait_for_selector("#viewStudy:not([hidden]) #viewEnglish .engcard", timeout=15000)
        s3 = page.evaluate("""() => ({ hanja: document.getElementById('viewHanja').hidden, eng: document.getElementById('viewEnglish').hidden,
                                     hash: location.hash, word: (document.querySelector('#viewEnglish .engword')||{}).innerText })""")
        check(not s3["eng"] and s3["hanja"] and s3["hash"] == "#english" and s3["word"],
              "H7 예전 해시 #english → 공부방의 영어 화면이 열림")
        page.goto(base + "index.html#hanja", wait_until="load")
        page.wait_for_selector("#viewStudy:not([hidden]) #viewHanja .hjcard", timeout=15000)
        s4 = page.evaluate("""() => ({ hanja: document.getElementById('viewHanja').hidden, eng: document.getElementById('viewEnglish').hidden,
                                     hash: location.hash, char: (document.querySelector('#viewHanja .hjchar')||{}).innerText })""")
        check(not s4["hanja"] and s4["eng"] and s4["hash"] == "#hanja" and s4["char"],
              "H8 예전 해시 #hanja → 공부방의 한자 화면이 열림")
        ctx.close()

        # ================= I) 폭 360·390·430 넘침 점검 + 넓은 화면 =================
        for w in (360, 390, 430):
            ctx, st = new_ctx(b, w, 800, fixed_iso="2026-12-27T12:30:00+09:00")
            pg = ctx.new_page()
            watch(pg, errors)
            pg.goto(base + "index.html#home", wait_until="load")
            pg.wait_for_selector("#viewHome .dash", timeout=20000)
            pg.wait_for_function("document.querySelectorAll('[data-schedcard] .schedrow').length >= 4", timeout=15000)
            pg.wait_for_timeout(300)
            hi = home_info(pg)
            ok_doc = hi["doc"][0] <= hi["doc"][1]
            ok_top = hi["toprow"][0] <= hi["toprow"][1] + 1 and hi["chipRect"]["right"] <= hi["todayRect"]["left"] + 1
            ok_card = hi["overflowCards"] == 0
            ok_tab = hi["tabbarW"][0] <= hi["tabbarW"][1] + 1 and all(t["sw"] <= t["cw"] + 1 for t in hi["tabs"]) and len(hi["tabs"]) == 6
            check(ok_doc and ok_top and ok_card and ok_tab,
                  "I%d %dpx: 가로 넘침 없음·헤더 칩/날짜 안 겹침·카드 안 넘침·하단 6칸 맞춤 (doc %d/%d · 헤더 %d/%d)"
                  % (w, w, hi["doc"][0], hi["doc"][1], hi["toprow"][0], hi["toprow"][1]))
            if w == 360:
                pg.screenshot(path=os.path.join(OUT, "family_home_school_top_360.png"))
                print("스크린샷:", os.path.join(OUT, "family_home_school_top_360.png"))
            ctx.close()

        ctx, st = new_ctx(b, 1280, 900, fixed_iso="2026-12-27T12:30:00+09:00", mobile=False)
        pg = ctx.new_page()
        watch(pg, errors)
        pg.goto(base + "index.html#home", wait_until="load")
        pg.wait_for_selector("#viewHome .dash", timeout=20000)
        pg.wait_for_function("document.querySelectorAll('[data-schedcard] .schedrow').length >= 4", timeout=15000)
        pg.wait_for_timeout(300)
        wide = pg.evaluate("""() => {
          const m = document.querySelector('[data-mealcard]').getBoundingClientRect();
          const s = document.querySelector('[data-schedcard]').getBoundingClientRect();
          const chip = document.getElementById('wxChip').getBoundingClientRect();
          return { meal: m.toJSON(), sched: s.toJSON(), chip: chip.toJSON(),
                   doc: [document.documentElement.scrollWidth, document.documentElement.clientWidth],
                   nav: Array.from(document.querySelectorAll('#sidebar [data-tab]:not([hidden])')).map(b => b.querySelector('.sbl').innerText.trim()),
                   tabbarShown: getComputedStyle(document.getElementById('tabbar')).display !== 'none' };
        }""")
        check(abs(wide["meal"]["top"] - wide["sched"]["top"]) <= 2 and wide["meal"]["right"] <= wide["sched"]["left"] + 1,
              "I-wide 1280px: 급식·학사일정 두 칸 나란히 (top %.0f/%.0f)" % (wide["meal"]["top"], wide["sched"]["top"]))
        check(wide["doc"][0] <= wide["doc"][1] and not wide["tabbarShown"] and "공부방" in wide["nav"]
              and "한자" not in wide["nav"] and "영어" not in wide["nav"],
              "I-wide 넓은 화면: 넘침 없음, 왼쪽 메뉴에 공부방 하나 (%s)" % wide["nav"])
        check(wide["chip"]["right"] <= 1280 and wide["chip"]["width"] > 30, "I-wide 헤더 날씨 칩 그대로")
        pg.screenshot(path=os.path.join(OUT, "family_home_school_wide_1280.png"))
        print("스크린샷:", os.path.join(OUT, "family_home_school_wide_1280.png"))
        ctx.close()

        b.close()
    httpd.shutdown()

    check(not errors, "J 콘솔 오류 0건 (%s)" % errors[:3])
    ok = sum(1 for c, _ in results if c)
    print("\n결과: %d / %d 통과" % (ok, len(results)))
    if ok != len(results):
        print("실패 목록:")
        for c, label in results:
            if not c:
                print("  - " + label)
        raise SystemExit(1)


if __name__ == "__main__":
    main()
