#!/usr/bin/env python3
"""예주 오늘 진행바 위치 연동 + 📍 위치 확인 패널 자동 확인 (390px 폰 화면).

    python3 tools/test_yeju_loc.py

보는 것:
  1) 등록한 장소 반경 안 + 최근 2시간 이내 위치 → 🐥 마커가 그 장소의 일정 자리로,
     진행바 위 📍 배지와 그 일정의 '지금 여기' 표시
  2) 위치가 2시간 넘게 묵었거나 · 반경 밖이거나 · 등록한 장소가 없으면 → 시간표 시간 기준(52%)
  3) 집에 있으면 모든 일정 뒤 100%
  4) 📍 위치 확인 패널 — 지금 상태 한 줄 · 무료 OpenStreetMap 지도(Leaflet)와 🐥 핀 ·
     등록 장소 목록(이름·주소·등록일·수정/삭제) · 장소 추가 · 새로고침 · 안내문
  5) 위치가 없거나 오래되면 지도 자리에 안내 / 흐린 지도 + '{시각} 기준'
  6) 내 위치도 보내기 — 예주 계정에서만 보이고, 예주 계정으로 열면 위치가 자동으로 올라간다
  7) 장소 추가·수정·삭제
  8) 위치 권한이 없으면 조용히 시간표 기준, 추가 저장은 하지 않음
  9) 콘솔 오류 0건

스크린샷: downloads/family_yeju_loc_390.png (위치로 맞춘 '예주 오늘' 카드)
         downloads/family_yeju_loc_panel_390.png (지도·핀이 보이는 위치 확인 패널)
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
PROBE = "<!doctype html><meta charset=utf-8><title>probe</title><p>probe</p>"

FIXED_ISO = "2026-12-01T16:40:00+09:00"   # 화요일 — 차량 14:40 · 플라톤 15:00 · 리딩리더 16:30~17:30 · 수학 17:40~
KST = datetime.timezone(datetime.timedelta(hours=9))
NOW_MS = int(datetime.datetime(2026, 12, 1, 16, 40, tzinfo=KST).timestamp() * 1000)

PLACES = [
    {"id": "pl-home", "name": "집", "addr": "양산시 물금읍", "lat": 35.31300, "lng": 129.00480,
     "radius": 150, "createdAt": "2026-12-01T09:00:00+09:00"},
    {"id": "pl-reading", "name": "리딩리더 영어", "addr": "", "lat": 35.31500, "lng": 129.00800,
     "radius": 150, "createdAt": "2026-12-01T09:10:00+09:00"},
    {"id": "pl-school", "name": "학교", "addr": "", "lat": 35.31200, "lng": 129.00100,
     "radius": 150, "createdAt": "2026-12-01T09:20:00+09:00"},
]
# 리딩리더 영어에서 약 60m 떨어진 곳 (반경 150m 안)
LOC_READING = {"lat": 35.31540, "lng": 129.00830, "accuracy": 18, "at": NOW_MS - 10 * 60 * 1000}

WX_STUB = {
    "latitude": 35.3, "longitude": 129.0, "timezone": "Asia/Seoul",
    "current": {
        "time": "2026-12-01T16:40", "temperature_2m": 12.7, "apparent_temperature": 11.4,
        "relative_humidity_2m": 91, "precipitation_probability": 0, "uv_index": 3.4,
        "weather_code": 2, "wind_speed_10m": 3.7,
    },
    "daily": {
        "time": ["2026-12-01", "2026-12-02"],
        "weather_code": [2, 61],
        "temperature_2m_max": [14.1, 13.0],
        "temperature_2m_min": [5.2, 4.0],
        "precipitation_probability_max": [10, 70],
        "uv_index_max": [3.4, 2.0],
        "sunrise": ["2026-12-01T07:11", "2026-12-02T07:12"],
        "sunset": ["2026-12-01T17:19", "2026-12-02T17:19"],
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


def route_common(ctx):
    ctx.route("**/firebase-config.js", lambda r: r.fulfill(
        status=200, headers={"Content-Type": "application/javascript; charset=utf-8"}, body=STUB_FB))
    ctx.route("**/api.open-meteo.com/**", lambda r: r.fulfill(
        status=200, headers={"Content-Type": "application/json", "Access-Control-Allow-Origin": "*"},
        body=json.dumps(WX_STUB)))


def seed_js(state=None, loc=None, me=None, geo=True, clock=FIXED_ISO):
    parts = ["""
      (() => {
        window.__fixed = new Date('%s').getTime();
        const Real = Date;
        class FakeDate extends Real {
          constructor(...a) { if (!a.length) super(window.__fixed); else super(...a); }
          static now() { return window.__fixed; }
        }
        window.Date = FakeDate;
        window.__geo = { lat: %s, lng: %s, accuracy: 18 };
        Object.defineProperty(navigator, 'geolocation', {
          configurable: true,
          value: {
            getCurrentPosition(ok, fail) {
              %s
            }
          }
        });
      })();
    """ % (clock, LOC_READING["lat"], LOC_READING["lng"],
           "ok({ coords: { latitude: window.__geo.lat, longitude: window.__geo.lng, accuracy: window.__geo.accuracy } });"
           if geo else "fail({ code: 1, message: 'denied' });")]
    if state is not None:
        parts.append("localStorage.setItem('dj-family-v1', %s);" % json.dumps(json.dumps(state, ensure_ascii=False)))
    if loc is not None:
        parts.append("localStorage.setItem('dj-family-yeju-loc-v1', %s);" % json.dumps(json.dumps(loc)))
    if me:
        parts.append("localStorage.setItem('dj-family-me', '%s');" % me)
    return "\n".join(parts)


def new_ctx(browser, state=None, loc=None, me=None, geo=True, clock=FIXED_ISO):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                              is_mobile=True, has_touch=True, locale="ko-KR", timezone_id="Asia/Seoul",
                              service_workers="block")
    route_common(ctx)
    ctx.add_init_script(seed_js(state, loc, me, geo, clock))
    return ctx


def watch(page, errors):
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("dialog", lambda d: d.accept())


def bar(page):
    return page.evaluate("""() => {
      const w = document.querySelector('#viewHome .yejucard [data-ytl]');
      if (!w) return null;
      const track = w.querySelector('.yptrack');
      const mark = w.querySelector('.ypmark');
      const tb = track.getBoundingClientRect();
      const mb = mark.getBoundingClientRect();
      const loc = w.querySelector('.yploc');
      const locRow = w.querySelector('.ytli.loc');
      return {
        now: w.querySelector('.ypnow').textContent.trim(),
        state: w.querySelector('.ypstate').textContent.trim(),
        pct: Number(track.getAttribute('aria-valuenow')),
        markPct: Math.round(((mb.x + mb.width / 2 - tb.x) / tb.width) * 1000) / 10,
        loc: loc ? loc.textContent.trim() : '',
        locRow: locRow ? locRow.querySelector('.ymain').innerText.trim() : '',
        locRows: w.querySelectorAll('.ytli.loc').length
      };
    }""")


def places_state(page):
    return page.evaluate("""() => {
      const st = JSON.parse(localStorage.getItem('dj-family-v1') || '{}');
      return (st.yeju && st.yeju.places) || [];
    }""")


def open_panel(page):
    page.click("#viewHome .yejucard [data-act='open-loc-panel']")
    page.wait_for_selector("#modal:not([hidden]) .locstat", timeout=8000)
    page.wait_for_timeout(300)


def panel(page):
    return page.evaluate("""() => {
      const m = document.getElementById('modal');
      const rows = Array.from(m.querySelectorAll('.plrow')).map((r) => r.innerText.replace(/\\s+/g, ' ').trim());
      const map = document.getElementById('locMap');
      return {
        title: document.getElementById('modalTitle').textContent.trim(),
        status: (m.querySelector('.locstat') || {}).innerText ? m.querySelector('.locstat').innerText.replace(/\\s+/g, ' ').trim() : '',
        statusTone: (m.querySelector('.locstat') || {}).className || '',
        mapEmpty: !!map && map.classList.contains('empty'),
        mapText: map ? map.innerText.trim() : '',
        staleMap: !!m.querySelector('.locmapwrap.stale'),
        whenLabel: (m.querySelector('.locmapwhen') || {}).textContent || '',
        tiles: m.querySelectorAll('#locMap img.leaflet-tile').length,
        tileLoaded: Array.from(m.querySelectorAll('#locMap img.leaflet-tile')).filter((i) => i.complete && i.naturalWidth > 0).length,
        pin: (m.querySelector('#locMap .locpin') || {}).textContent || '',
        placeDots: m.querySelectorAll('#locMap path.leaflet-interactive').length,
        rows: rows,
        addBtn: (m.querySelector("[data-act='place-add']") || {}).textContent || '',
        reloadBtn: (m.querySelector("[data-act='loc-reload']") || {}).textContent || '',
        sendBtn: (m.querySelector("[data-act='loc-send']") || {}).textContent || '',
        body: m.querySelector('.modalsheet').innerText.replace(/\\s+/g, ' ').trim()
      };
    }""")


def main():
    httpd = serve(HERE)
    base = "http://127.0.0.1:%d/" % httpd.server_address[1]
    errors = []

    with sync_playwright() as p:
        b = p.chromium.launch()

        # ============ A. 위치로 맞춘 진행바 ============
        ctx = new_ctx(b, state={"yeju": {"places": PLACES}}, loc=LOC_READING)
        page = ctx.new_page()
        watch(page, errors)
        page.goto(base + "index.html#home", wait_until="load")
        page.wait_for_selector("#viewHome .yejucard .ytl", timeout=20000)
        page.wait_for_timeout(700)

        s = bar(page)
        check(s is not None, "1-a 홈 '예주 오늘' 진행바가 있다")
        check(s["now"] == "지금 16:40", "1-b 현재 시각 표시 (%s)" % s["now"])
        check(s["pct"] == 61, "1-c 위치(리딩리더 영어) 기준 16:30~17:30 한가운데 = 61%% (%d%%)" % s["pct"])
        check(abs(s["markPct"] - 61) < 2.5, "1-d 🐥 마커도 61%% 자리 (%s%%)" % s["markPct"])
        check("리딩리더 영어" in s["loc"] and "확인" in s["loc"], "1-e 📍 위치 배지 (%s)" % s["loc"])
        check(s["locRows"] == 1 and "리딩리더 영어" in s["locRow"], "1-f 그 일정만 '지금 여기' 표시 (%s)" % s["locRow"])
        check("위치 기준" in s["state"] and "2/4" in s["state"], "1-g 진행 상태 문구도 위치 기준 (%s)" % s["state"])
        check(page.locator("#viewHome .yejucard .ytli.loc .ybadge.loc").count() == 1,
              "1-h '📍 지금 여기' 배지가 그 일정에 붙는다")

        shot = os.path.join(OUT, "family_yeju_loc_390.png")
        page.locator("#viewHome .yejucard").screenshot(path=shot)
        print("스크린샷:", shot)

        # ============ B. 📍 위치 확인 패널 ============
        open_panel(page)
        pn = panel(page)
        check("위치 확인" in pn["title"], "2-a 카드의 '📍 위치 확인'이 패널을 연다 (%s)" % pn["title"])
        check("지금 리딩리더 영어 근처" in pn["status"] and "확인" in pn["status"],
              "2-b 지금 상태 한 줄 (%s)" % pn["status"])
        check("ok" in pn["statusTone"], "2-c 상태 색이 '지금 장소' 표시 (%s)" % pn["statusTone"])
        check(len(pn["rows"]) == 3, "2-d 등록한 장소 3곳 (%d곳)" % len(pn["rows"]))
        check("집" in pn["rows"][0] and "양산시 물금읍" in pn["rows"][0], "2-e 이름·주소 표시 (%s)" % pn["rows"][0])
        check("등록 12월 1일" in pn["rows"][0], "2-f 등록일 표시")
        check(page.locator("#modal .plrow [data-act='place-edit']").count() == 3
              and page.locator("#modal .plrow [data-act='place-del']").count() == 3,
              "2-g 줄마다 수정·삭제 버튼")
        check("현재 위치로 장소 추가" in pn["addBtn"], "2-h '📍 현재 위치로 장소 추가' 버튼")
        check("새로고침" in pn["reloadBtn"], "2-i '🔄 새로고침' 버튼")
        check("예주 폰에서 앱이 켜져 있는 동안 2분에 한 번씩" in pn["body"]
              and "백그라운드 위치 추적은 되지 않아요" in pn["body"],
              "2-j 위치는 예주 폰에서 앱이 켜져 있는 동안 2분에 한 번 / 백그라운드 불가 안내")
        check("마지막 위치 보고: 오후 4:30" in pn["body"], "2-k 예주 폰 마지막 위치 보고 시각")

        # 지도(Leaflet + OpenStreetMap 타일, 무료·키 없음)
        page.wait_for_timeout(4500)
        pn = panel(page)
        check(pn["tileLoaded"] >= 1, "2-l 무료 OpenStreetMap 타일이 보인다 (타일 %d장)" % pn["tileLoaded"])
        check(pn["pin"] == "🐥", "2-m 지도에 예주 🐥 핀 (%r)" % pn["pin"])
        check(pn["placeDots"] >= 2, "2-n 등록 장소도 지도에 함께 (%d개)" % pn["placeDots"])
        check(page.locator("#locMap .leaflet-control-attribution").count() == 1
              and "OpenStreetMap" in page.inner_text("#locMap .leaflet-control-attribution"),
              "2-o OpenStreetMap 출처 표시")
        pshot = os.path.join(OUT, "family_yeju_loc_panel_390.png")
        page.locator("#modal .modalsheet").screenshot(path=pshot)
        print("스크린샷:", pshot)

        # ============ C. 장소 추가 (패널 → 추가 모달 → 패널) ============
        page.click("#modal [data-act='place-add']")
        page.wait_for_selector("#modal:not([hidden]) #placeName", timeout=5000)
        check("장소 추가" in page.inner_text("#modalTitle"), "3-a '📍 현재 위치로 장소 추가'가 추가 창을 연다")
        check(page.locator("#modal .plchip").count() == 7, "3-b 추천 이름 7개")
        page.click("#modal .plchip[data-name='책나무채움']")
        page.evaluate("() => { window.__geo.lat = 35.31680; window.__geo.lng = 129.01000; }")
        page.fill("#modal input[name='addr']", "양산시 물금읍 범어리")
        page.fill("#modal input[name='radius']", "120")
        page.click("#modal button[type='submit']")
        page.wait_for_timeout(900)
        saved = places_state(page)
        baru = [x for x in saved if x.get("name") == "책나무채움"]
        check(len(baru) == 1, "3-c 새 장소가 저장된다 (%d개)" % len(baru))
        check(bool(baru) and abs(baru[0]["lat"] - 35.31680) < 1e-6 and abs(baru[0]["lng"] - 129.01000) < 1e-6,
              "3-d 현재 위치(GPS) 좌표로 저장")
        check(bool(baru) and round(float(baru[0]["radius"])) == 120 and baru[0].get("addr") == "양산시 물금읍 범어리",
              "3-e 반경·주소도 함께 저장")
        check(bool(baru) and bool(baru[0].get("createdAt")), "3-f 등록일(createdAt)이 남는다")
        check(page.evaluate("() => !document.getElementById('modal').hidden")
              and "위치 확인" in page.inner_text("#modalTitle"), "3-g 저장하면 위치 확인 패널로 돌아온다")
        pn = panel(page)
        check(any("책나무채움" in r for r in pn["rows"]), "3-h 패널 목록에 새 장소가 보인다")

        # ============ D. 장소 수정 ============
        idx = page.evaluate("""() => {
          const rows = Array.from(document.querySelectorAll('#modal .plrow'));
          return rows.findIndex((r) => r.textContent.includes('책나무채움'));
        }""")
        page.locator("#modal .plrow").nth(idx).locator("[data-act='place-edit']").click()
        page.wait_for_selector("#modal:not([hidden]) input[name='name']", timeout=5000)
        check("장소 수정" in page.inner_text("#modalTitle"), "4-a '수정'이 장소 수정 창을 연다")
        page.fill("#modal input[name='name']", "책나무채움 2층")
        page.fill("#modal input[name='addr']", "양산시 물금읍 범어리 1234")
        page.click("#modal button[type='submit']")
        page.wait_for_timeout(800)
        saved = places_state(page)
        edited = [x for x in saved if x.get("name") == "책나무채움 2층"]
        check(len(edited) == 1 and edited[0].get("addr") == "양산시 물금읍 범어리 1234",
              "4-b 이름·주소가 고쳐진다")
        check(page.evaluate("() => !document.getElementById('modal').hidden")
              and "위치 확인" in page.inner_text("#modalTitle"), "4-c 수정 뒤에도 패널로 돌아온다")

        # ============ E. 장소 삭제 ============
        before = page.locator("#modal .plrow").count()
        idx = page.evaluate("""() => {
          const rows = Array.from(document.querySelectorAll('#modal .plrow'));
          return rows.findIndex((r) => r.textContent.includes('집'));
        }""")
        page.locator("#modal .plrow").nth(idx).locator("[data-act='place-del']").click()
        page.wait_for_timeout(700)
        saved = places_state(page)
        check(len(saved) == before - 1 and all(x.get("name") != "집" for x in saved),
              "5-a 장소 삭제 (%d곳 → %d곳)" % (before, len(saved)))
        check("위치 확인" in page.inner_text("#modalTitle"), "5-b 삭제 뒤에도 패널이 남는다")

        # ============ F. 새로고침 ============
        page.click("#modal [data-act='loc-reload']")
        page.wait_for_timeout(2500)
        pn = panel(page)
        check("위치 확인" in pn["title"] and "지금 리딩리더 영어 근처" in pn["status"],
              "6-a 새로고침하면 패널을 다시 그린다 (지도 오류 없음)")
        check(pn["tileLoaded"] >= 1, "6-b 새로고침 뒤에도 지도가 다시 뜬다 (타일 %d장)" % pn["tileLoaded"])

        # ============ G. 2시간 지난 위치 — 흐린 지도 + '{시각} 기준' ============
        page.click("#modal .modalhead [data-act='modal-close']")
        probe = ctx.new_page()
        probe.route("**/probe.html", lambda r: r.fulfill(status=200, content_type="text/html; charset=utf-8", body=PROBE))
        probe.goto(base + "probe.html")
        probe.evaluate("(v) => localStorage.setItem('dj-family-yeju-loc-v1', JSON.stringify(v))",
                       dict(LOC_READING, at=NOW_MS - 3 * 3600 * 1000))
        page.wait_for_timeout(600)
        s = bar(page)
        check(s["loc"] == "" and s["pct"] == 52, "7-a 2시간 지난 위치는 진행바에 쓰지 않는다 (%d%%)" % s["pct"])
        open_panel(page)
        page.wait_for_timeout(2500)
        pn = panel(page)
        check("에 확인된 위치" in pn["status"], "7-b 패널은 '{시각}에 확인된 위치'로 알린다 (%s)" % pn["status"])
        check(pn["staleMap"] and "기준" in pn["whenLabel"], "7-c 지도는 흐리게 + '{시각} 기준' 표시 (%s)" % pn["whenLabel"])
        check(pn["tileLoaded"] >= 1, "7-d 오래된 위치도 마지막 위치 지도를 보여 준다")

        # ============ H. 반경 밖 / 위치 없음 ============
        page.click("#modal .modalhead [data-act='modal-close']")
        probe.evaluate("(v) => localStorage.setItem('dj-family-yeju-loc-v1', JSON.stringify(v))",
                       {"lat": 35.40000, "lng": 129.15000, "accuracy": 20, "at": NOW_MS - 60 * 1000})
        page.wait_for_timeout(500)
        check(bar(page)["loc"] == "" and bar(page)["pct"] == 52, "8-a 반경(150m) 밖이면 시간표 기준")
        open_panel(page)
        pn = panel(page)
        check("최근 위치 확인 안 됨" in pn["status"], "8-b 반경 밖이면 '최근 위치 확인 안 됨' (%s)" % pn["status"])
        page.click("#modal .modalhead [data-act='modal-close']")

        ctx0 = new_ctx(b, state={"yeju": {"places": PLACES}})
        p0 = ctx0.new_page()
        watch(p0, errors)
        p0.goto(base + "index.html#home", wait_until="load")
        p0.wait_for_selector("#viewHome .yejucard .ytl", timeout=20000)
        p0.wait_for_timeout(600)
        check(bar(p0)["loc"] == "" and bar(p0)["pct"] == 52, "8-c 위치가 없으면 진행바는 시간표 기준")
        open_panel(p0)
        pn0 = panel(p0)
        check(pn0["mapEmpty"] and "아직 위치를 받지 못했어요" in pn0["mapText"],
              "8-d 위치가 없으면 지도 자리에 안내 (%s)" % pn0["mapText"])
        check("아직 위치를 받지 못했어요" in pn0["status"], "8-e 상태 한 줄도 안내")
        check(pn0["sendBtn"] == "", "8-f 아빠 계정에는 '내 위치도 보내기'가 없다")
        ctx0.close()

        # ============ I. 예주 계정 — 자동 위치 보고 + 내 위치도 보내기 ============
        ctx2 = new_ctx(b, state={"yeju": {"places": PLACES}}, me="yeju")
        p2 = ctx2.new_page()
        watch(p2, errors)
        p2.goto(base + "index.html#home", wait_until="load")
        p2.wait_for_selector("#viewHome .yejucard .ytl", timeout=20000)
        p2.wait_for_timeout(1200)
        loc2 = p2.evaluate("() => JSON.parse(localStorage.getItem('dj-family-yeju-loc-v1') || 'null')")
        check(bool(loc2) and abs(loc2["lat"] - LOC_READING["lat"]) < 1e-6,
              "9-a 예주 계정으로 열면 위치가 저절로 올라간다 (%s)" % (loc2 and loc2["lat"]))
        s2 = bar(p2)
        check("리딩리더 영어" in s2["loc"] and s2["pct"] == 61, "9-b 그 위치로 진행바도 맞춰진다")
        open_panel(p2)
        pn2 = panel(p2)
        check("내 위치도 보내기" in pn2["sendBtn"], "9-c 예주 계정에만 '내 위치도 보내기' 버튼 (%s)" % pn2["sendBtn"])
        p2.evaluate("() => { window.__geo.lat = 35.31505; window.__geo.lng = 129.00805; }")
        p2.click("#modal [data-act='loc-send']")
        p2.wait_for_timeout(900)
        loc2 = p2.evaluate("() => JSON.parse(localStorage.getItem('dj-family-yeju-loc-v1') || 'null')")
        check(bool(loc2) and abs(loc2["lat"] - 35.31505) < 1e-6, "9-d '내 위치도 보내기'가 지금 위치를 올린다")
        check("지금 리딩리더 영어 근처" in panel(p2)["status"], "9-e 보낸 뒤 패널 상태도 바뀐다")
        ctx2.close()

        ctx.close()

        # ============ J. 위치 권한 거부 ============
        ctx4 = new_ctx(b, state={"yeju": {"places": PLACES}}, geo=False)
        p4 = ctx4.new_page()
        err4 = []
        watch(p4, err4)
        p4.goto(base + "index.html#home", wait_until="load")
        p4.wait_for_selector("#viewHome .yejucard .ytl", timeout=20000)
        p4.wait_for_timeout(700)
        check(bar(p4)["loc"] == "" and bar(p4)["pct"] == 52, "10-a 위치 권한이 없으면 조용히 시간표 기준")
        p4.click("#viewHome .yejucard [data-act='open-loc-panel']")
        p4.wait_for_selector("#modal:not([hidden]) .locstat", timeout=5000)
        p4.click("#modal [data-act='place-add']")
        p4.wait_for_selector("#modal:not([hidden]) #placeName", timeout=5000)
        p4.fill("#placeName", "수학")
        p4.click("#modal button[type='submit']")
        p4.wait_for_timeout(800)
        check(p4.evaluate("() => document.getElementById('modal').hidden === false"),
              "10-b 위치를 못 받으면 저장하지 않고 창을 열어 둔다")
        where = p4.evaluate("() => { const s = JSON.parse(localStorage.getItem('dj-family-v1') || '{}'); return ((s.yeju || {}).places || []).length; }")
        check(where == 3, "10-c 위치를 못 받으면 장소도 늘지 않는다 (%d곳)" % where)
        check(not err4, "10-d 권한 거부 상황 콘솔 오류 0건" + ("" if not err4 else " — " + json.dumps(err4, ensure_ascii=False)[:300]))
        ctx4.close()

        b.close()
    httpd.shutdown()

    check(not errors, "11 콘솔 오류 0건" + ("" if not errors else " — " + json.dumps(errors, ensure_ascii=False)[:600]))
    passed = sum(1 for ok, _ in results if ok)
    print("\n결과: %d/%d 통과" % (passed, len(results)))
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    raise SystemExit(main())
