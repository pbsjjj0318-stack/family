#!/usr/bin/env python3
"""예주 위치 2분마다 갱신 — 앱이 화면에 보이는 동안의 주기 보고 자동 확인 (390px 폰 화면).

    python3 tools/test_loc_interval.py

보는 것:
  1) 간격 상수 2분 — 앱이 보이는 예주 계정에서, 2분이 지나면 위치가 다시 올라간다
  2) 2분이 안 지났으면 주기 호출이 여러 번 와도 다시 올리지 않는다
  3) 병수(아빠) 계정에서는 주기 호출이 있어도 위치를 올리지 않는다
  4) 앱이 hidden 이면 올리지 않고, 다시 보이면 올린다
  5) 60초 setInterval 이 한 번만 등록된다(중복 등록 없음)
  6) 설정 화면 '쓰는 법'·버전 문구가 새 동작·index.html·sw.js 의 버전과 맞는다
  7) 콘솔 오류 0건

가짜 시계(window.__now)와 setInterval 가속(최대 500ms)으로 시간을 앞당겨 확인합니다.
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
STUB_FB = "window.FAMILY_CONFIG = { firebase: {}, familyId: 'main', allowedEmails: [] };"

FIXED_ISO = "2026-12-01T16:40:00+09:00"
LOC_A = {"lat": 35.31540, "lng": 129.00830}   # 리딩리더 영어 근처
LOC_B = {"lat": 35.31250, "lng": 129.00140}   # 학교 근처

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
DIALOGS = []   # 뜬 알림창(alert) — 권한이 없을 때 조용한지 보려고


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


SEED = """
(() => {
  window.__now = new Date('%s').getTime();
  const Real = Date;
  class FakeDate extends Real {
    constructor(...a) { if (!a.length) super(window.__now); else super(...a); }
    static now() { return window.__now; }
  }
  window.Date = FakeDate;

  /* setInterval 을 기록하고 최대 500ms 로 앞당겨, 기다리는 시간을 줄입니다. */
  const realSI = window.setInterval.bind(window);
  window.__ivs = [];
  window.setInterval = function (fn, ms) {
    window.__ivs.push(Number(ms) || 0);
    return realSI(fn, Math.min(Number(ms) || 0, 500));
  };

  /* 화면 보임/숨김을 시험에서 바꿀 수 있게 합니다. */
  window.__vis = 'visible';
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => window.__vis });
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__vis === 'hidden' });

  window.__geoCalls = [];
  window.__geo = { lat: %s, lng: %s, accuracy: 18, fail: false };
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition(ok, fail) {
        window.__geoCalls.push({ at: window.__now, lat: window.__geo.lat, lng: window.__geo.lng });
        if (window.__geo.fail) { fail({ code: 1, message: 'denied' }); return; }
        ok({ coords: { latitude: window.__geo.lat, longitude: window.__geo.lng, accuracy: window.__geo.accuracy } });
      }
    }
  });
})();
""" % (FIXED_ISO, LOC_A["lat"], LOC_A["lng"])


def new_ctx(browser, me=None):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                              is_mobile=True, has_touch=True, locale="ko-KR", timezone_id="Asia/Seoul",
                              service_workers="block")
    route_common(ctx)
    init = SEED
    if me:
        init += "\ntry { localStorage.setItem('dj-family-me', '%s'); } catch (e) {}" % me
    ctx.add_init_script(init)
    return ctx


def watch(page, errors):
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("dialog", lambda d: (DIALOGS.append(d.message), d.accept()))


def open_app(ctx, base, errors, hash_="#home", selector="#viewHome .yejucard .ytl"):
    page = ctx.new_page()
    watch(page, errors)
    page.goto(base + "index.html" + hash_, wait_until="load")
    page.wait_for_selector(selector, timeout=20000)
    return page


def loc(page):
    return page.evaluate("() => JSON.parse(localStorage.getItem('dj-family-yeju-loc-v1') || 'null')")


def geos(page):
    return page.evaluate("() => window.__geoCalls.slice()")


def advance(page, ms):
    page.evaluate("(ms) => { window.__now += ms; }", ms)


def set_geo(page, lat, lng):
    page.evaluate("(p) => { window.__geo.lat = p.lat; window.__geo.lng = p.lng; }", {"lat": lat, "lng": lng})


def wait_calls(page, n, timeout=4000):
    """geolocation 호출 수가 n 이 될 때까지(또는 시간이 다 될 때까지) 기다립니다."""
    try:
        page.wait_for_function("(n) => window.__geoCalls.length >= n", arg=n, timeout=timeout)
        return True
    except Exception:
        return False


def main():
    httpd = serve(HERE)
    base = "http://127.0.0.1:%d/" % httpd.server_address[1]
    errors = []

    with sync_playwright() as p:
        b = p.chromium.launch()

        # ============ A. 예주 계정 + 앱이 보이는 동안 — 2분마다 다시 올린다 ============
        ctx = new_ctx(b, me="yeju")
        page = open_app(ctx, base, errors)
        check(wait_calls(page, 1), "1-a 예주 계정으로 열면 위치가 한 번 올라간다")
        page.wait_for_timeout(400)
        first = loc(page)
        check(bool(first) and abs(first["lat"] - LOC_A["lat"]) < 1e-6,
              "1-b 처음 올린 위치가 지금 위치 (%s)" % (first and first["lat"]))
        check(len(geos(page)) == 1, "1-c 첫 보고 때 위치 요청 1번 (%d번)" % len(geos(page)))
        ivs = page.evaluate("() => window.__ivs.slice()")
        check(ivs.count(60000) >= 1, "1-d 60초 주기 확인이 등록된다 (%s)" % ivs)

        # 2분이 안 지난 채로 주기 호출이 여러 번 와도 다시 올리지 않는다
        page.wait_for_timeout(1600)
        check(len(geos(page)) == 1, "2-a 2분이 안 지났으면 주기 호출에도 다시 올리지 않는다 (%d번)" % len(geos(page)))

        # 2분(120초)이 지나면 다시 올린다 — 좌표를 바꿔 새 위치가 저장되는지 본다
        set_geo(page, LOC_B["lat"], LOC_B["lng"])
        advance(page, 121 * 1000)
        check(wait_calls(page, 2), "3-a 2분이 지나면 주기 확인이 위치를 다시 올린다 (%d번)" % len(geos(page)))
        page.wait_for_timeout(400)
        second = loc(page)
        check(bool(second) and abs(second["lat"] - LOC_B["lat"]) < 1e-6 and abs(second["lng"] - LOC_B["lng"]) < 1e-6,
              "3-b 새로 받은 위치로 바뀐다 (%s)" % (second and second["lat"]))
        check(bool(second) and abs((second.get("at") or 0) - geos(page)[-1]["at"]) < 5,
              "3-c 저장된 시각도 새 보고 시각")

        # 아직 2분이 안 지났으면 그 뒤로는 조용하다
        advance(page, 60 * 1000)
        page.wait_for_timeout(1300)
        check(len(geos(page)) == 2, "3-d 2분이 안 찼으면 그 사이에는 올리지 않는다 (%d번)" % len(geos(page)))

        # 다시 2분이 지나면 한 번 더 (계속 도는지)
        advance(page, 61 * 1000)
        check(wait_calls(page, 3), "3-e 다시 2분이 지나면 또 올린다 (%d번)" % len(geos(page)))

        # 60초 interval 이 중복 등록되지 않았다(위치 확인 + 진행바 새로고침 = 2개)
        page.wait_for_timeout(1200)
        ivs = page.evaluate("() => window.__ivs.slice()")
        check(ivs.count(60000) == 2 and ivs.count(30000) == 1 and len(ivs) == 3,
              "4-a 60초 interval 은 두 번만 등록(위치 확인·진행바), 중복 없음 (%s)" % ivs)
        ctx.close()

        # ============ B. 병수(아빠) 계정 — 주기 호출이 있어도 올리지 않는다 ============
        ctx2 = new_ctx(b)   # me 없음 → 기본 'park'
        p2 = open_app(ctx2, base, errors)
        p2.wait_for_timeout(700)
        advance(p2, 10 * 60 * 1000)
        p2.wait_for_timeout(1600)
        check(len(geos(p2)) == 0, "5-a 아빠 계정에서는 위치 요청 자체를 하지 않는다 (%d번)" % len(geos(p2)))
        check(loc(p2) is None, "5-b 아빠 계정에서는 위치가 저장되지 않는다")
        ivs2 = p2.evaluate("() => window.__ivs.slice()")
        check(ivs2.count(60000) == 2, "5-c 아빠 계정에도 주기 확인은 돌지만 조건에서 멈춘다 (%s)" % ivs2)
        ctx2.close()

        # ============ C. 앱이 hidden 이면 올리지 않고, 다시 보이면 올린다 ============
        ctx3 = new_ctx(b, me="yeju")
        p3 = open_app(ctx3, base, errors)
        check(wait_calls(p3, 1), "6-a 숨기기 전 첫 보고")
        p3.evaluate("() => { window.__vis = 'hidden'; }")
        set_geo(p3, LOC_B["lat"], LOC_B["lng"])
        advance(p3, 5 * 60 * 1000)
        p3.wait_for_timeout(1800)
        check(len(geos(p3)) == 1, "6-b 앱이 hidden 이면 주기 호출이 있어도 올리지 않는다 (%d번)" % len(geos(p3)))
        check(abs(loc(p3)["lat"] - LOC_A["lat"]) < 1e-6, "6-c 숨은 동안 저장된 위치도 그대로")
        p3.evaluate("() => { window.__vis = 'visible'; }")
        check(wait_calls(p3, 2), "6-d 다시 보이면 다음 주기에 올린다 (%d번)" % len(geos(p3)))
        p3.wait_for_timeout(400)
        check(abs(loc(p3)["lat"] - LOC_B["lat"]) < 1e-6, "6-e 다시 보인 뒤 새 위치로 바뀐다")
        ctx3.close()

        # ============ D. 권한 거부 — 조용히 넘어간다 ============
        ctx4 = new_ctx(b, me="yeju")
        p4 = open_app(ctx4, base, errors)
        p4.evaluate("() => { window.__geo.fail = true; }")
        advance(p4, 3 * 60 * 1000)
        p4.wait_for_timeout(1600)
        check(len(geos(p4)) >= 2, "7-a 권한이 없어도 주기 확인은 돈다 (%d번)" % len(geos(p4)))
        check(not DIALOGS, "7-b 권한이 없으면 알림창 없이 넘어간다 (%d개)" % len(DIALOGS))
        p4.close()

        # ============ E. 설정 화면 문구·버전 ============
        ctx5 = new_ctx(b, me="yeju")
        p5 = open_app(ctx5, base, errors, hash_="#settings", selector="#viewSettings .setrow")
        p5.wait_for_timeout(500)
        settext = p5.inner_text("#viewSettings")
        check("앱이 켜져 있는 동안 2분에 한 번씩 위치가 새로 올라가" in settext,
              "8-a 설정 '쓰는 법'이 2분마다 갱신을 알린다")
        check("앱을 열 때마다" not in settext, "8-b 옛 '앱을 열 때마다' 문구는 남아 있지 않다")
        # 버전 문구는 index.html·sw.js 에 적힌 값과 같은지로 확인합니다(버전을 올릴 때마다 테스트를 고치지 않도록).
        index_html = open(os.path.join(HERE, "index.html"), encoding="utf-8").read()
        sw_js = open(os.path.join(HERE, "sw.js"), encoding="utf-8").read()
        app_v = (re.search(r"app\.js\?v=(\d+)", index_html) or [None, ""])[1]
        cache_v = (re.search(r"dj-family-v(\d+)", sw_js) or [None, ""])[1]
        check(("app.js v" + app_v) in settext and ("캐시 dj-family-v" + cache_v) in settext,
              "8-c 설정의 버전 문구(app.js v%s · 캐시 dj-family-v%s)" % (app_v, cache_v))
        ctx5.close()

        b.close()
    httpd.shutdown()

    check(not errors, "9 콘솔 오류 0건" + ("" if not errors else " — " + json.dumps(errors, ensure_ascii=False)[:600]))
    passed = sum(1 for ok, _ in results if ok)
    print("\n결과: %d/%d 통과" % (passed, len(results)))
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    raise SystemExit(main())
