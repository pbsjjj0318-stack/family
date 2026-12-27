#!/usr/bin/env python3
"""우리 가족 앱 자동 확인 + 폰(390)·태블릿(1024) 스크린샷.

사용:
    python3 tools/test_app.py                 # 로컬 서버를 띄워 확인
    python3 tools/test_app.py --url https://pbsjjj0318-stack.github.io/family/  # 배포본 확인
스크린샷은 downloads/family_v2_*.png 로 저장됩니다.

- 홈은 모아보드 스타일 대시보드입니다: 날씨 · 예주 오늘 · 구성원 카드(할 일·전달사항) — 구성원 카드의 할 일은 할 일 탭과 같은 목록(S.todos)입니다.
- **앨범은 app.js 의 FEATURES.album 스위치로 꺼 두었습니다.** 이 검사는 스위치가 켜져 있으면
  앨범 화면 검사까지 돌리고(run_album_checks), 꺼져 있으면 앨범이 화면에서 빠졌는지만 확인합니다.
  앨범 코드(photos.js·script-photos.js·apps-script)·문서는 그대로 저장소에 남아 있습니다.
- 날씨는 Open-Meteo 를 부르므로, 자동검사에서는 응답을 가로채 정해진 값으로 확인합니다
  (따로 한 번은 요청을 끊어 ‘날씨를 못 불러왔어요’ 가 나오는지 봅니다).
- 앨범 검사는 PIL 로 테스트용 큰 사진을 만들어 실제로 올리고,
  IndexedDB 에 긴 변 1080px · JPEG 로 줄어든 값이 들어갔는지까지 봅니다.
"""
import argparse
import base64
import datetime
import http.server
import io
import json
import os
import re
import socketserver
import tempfile
import threading
import urllib.parse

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


# ---- 날씨 가짜 응답 (Open-Meteo 와 같은 모양) ----
WX_STUB = {
    "latitude": 35.3, "longitude": 129.0, "timezone": "Asia/Seoul",
    "current": {
        "time": "2026-12-01T02:45", "temperature_2m": 12.7, "apparent_temperature": 11.4,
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


def route_weather(ctx):
    ctx.route("**/api.open-meteo.com/**", lambda route: route.fulfill(
        status=200,
        headers={"Content-Type": "application/json", "Access-Control-Allow-Origin": "*"},
        body=json.dumps(WX_STUB)))


# ---- 증산초 급식·학사일정 (NEIS) 가짜 응답 ----
# 2026-12-27: 홈 상단에 NEIS 급식·학사일정을 붙였습니다. 검사는 tools/fixtures 의 실제 응답을
# 키 없는 호출의 5행 한도·INFO-200(자료 없음)까지 그대로 흉내 내어 돌립니다.
NEIS_FIX_DIR = os.path.join(HERE, "tools", "fixtures")
try:
    with open(os.path.join(NEIS_FIX_DIR, "meals.json"), encoding="utf-8") as _f:
        NEIS_MEALS = json.load(_f)
    with open(os.path.join(NEIS_FIX_DIR, "sched.json"), encoding="utf-8") as _f:
        NEIS_SCHED = json.load(_f)
except Exception:  # noqa: BLE001
    NEIS_MEALS, NEIS_SCHED = [], []


def neis_payload(url):
    p = urllib.parse.urlparse(url)
    qs = urllib.parse.parse_qs(p.query)
    if p.path.endswith("mealServiceDietInfo"):
        a = (qs.get("MLSV_FROM_YMD") or [""])[0]
        b = (qs.get("MLSV_TO_YMD") or [""])[0]
        code = (qs.get("MMEAL_SC_CODE") or [""])[0]
        rows = [r for r in NEIS_MEALS if a <= r["MLSV_YMD"] <= b and (not code or r["MMEAL_SC_CODE"] == code)]
        key = "mealServiceDietInfo"
    elif p.path.endswith("SchoolSchedule"):
        a = (qs.get("AA_FROM_YMD") or [""])[0]
        b = (qs.get("AA_TO_YMD") or [""])[0]
        rows = [r for r in NEIS_SCHED if a <= r["AA_YMD"] <= b]
        key = "SchoolSchedule"
    else:
        return None
    if not rows:
        return {"RESULT": {"CODE": "INFO-200", "MESSAGE": "해당하는 데이터가 없습니다."}}
    return {key: [
        {"head": [{"list_total_count": len(rows)},
                  {"RESULT": {"CODE": "INFO-000", "MESSAGE": "정상 처리되었습니다."}}]},
        {"row": rows[:5]},
    ]}


def route_neis(ctx):
    ctx.route("**/open.neis.go.kr/**", lambda route: route.fulfill(
        status=200, headers={"Content-Type": "application/json; charset=utf-8",
                             "Access-Control-Allow-Origin": "*"},
        body=json.dumps(neis_payload(route.request.url), ensure_ascii=False)))


# ---- 배차조회 앱(baeccha) 배차 자료 ----
# 홈 달력은 배차조회 앱이 배포하는 공개 JSON 을 그대로 읽습니다.
# 검사는 실제 저장소의 배차표 파일을 그대로 응답해, 날짜마다 칸 색을 진짜 배차표와 맞춰 봅니다.
BAECCHA_DIR = os.path.join(WS, "projects", "daejin-baeccha", "data")
BAECCHA_PERSON = "박병수"
WEEK_KO = ["월", "화", "수", "목", "금", "토", "일"]
BA_BOUNDARY = {"189-1": 3, "115-1": 2, "129-1": 2, "189": 3, "187": 3}


def route_baeccha(ctx, fail=False):
    def handler(route):
        if fail:
            route.abort()
            return
        name = route.request.url.split("/baeccha/data/")[-1].split("?")[0]
        path = os.path.join(BAECCHA_DIR, name)
        if not os.path.isfile(path):
            route.fulfill(status=404, body="not found")
            return
        with open(path, "rb") as f:
            body = f.read()
        route.fulfill(status=200, headers={"Content-Type": "application/json; charset=utf-8",
                                           "Access-Control-Allow-Origin": "*"}, body=body)
    ctx.route("**/baeccha/data/**", handler)


def ba_day(ds):
    path = os.path.join(BAECCHA_DIR, ds + ".json")
    if not os.path.isfile(path):
        return None
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def ba_expected(ds):
    """그 날 박병수 님 칸 색: am · pm · off · noname · notable(표 없음)."""
    d = ba_day(ds)
    if d is None:
        return "notable"
    shifts = set()
    for r in d.get("routes") or []:
        for v in r.get("vehicles") or []:
            if (v.get("am_driver") or "").replace(" ", "") == BAECCHA_PERSON:
                shifts.add("am")
            if (v.get("pm_driver") or "").replace(" ", "") == BAECCHA_PERSON:
                shifts.add("pm")
    if shifts:
        return "pm" if "pm" in shifts else "am"
    for route, s in (d.get("furlough") or {}).items():
        if route != "예비" and BAECCHA_PERSON in str(s):
            return "off"
    return "noname"


def ba_label(ds):
    d = datetime.date(*(int(x) for x in ds.split("-")))
    return "%d월 %d일 (%s)" % (d.month, d.day, WEEK_KO[d.weekday()])


def ba_items(ds):
    """그 날 박병수 님 배차 줄들(팝업 확인용) — 앱과 같은 규칙으로 회차를 가립니다."""
    d = ba_day(ds)
    out = []
    if not d:
        return out
    for r in d.get("routes") or []:
        for v in r.get("vehicles") or []:
            for shift, key in (("am", "am_driver"), ("pm", "pm_driver")):
                if (v.get(key) or "").replace(" ", "") != BAECCHA_PERSON:
                    continue
                b = BA_BOUNDARY.get(r["route"], 0)
                trips = [t for t in (v.get("trips") or []) if (t["no"] <= b if shift == "am" else t["no"] > b)]
                out.append({"route": r["route"], "no": v.get("no"), "vehicle": v.get("vehicle"),
                            "shift": shift, "trips": [t.get("depart") for t in trips]})
    return out



def academy_rows(plan):
    """openAcademyModal 과 같은 규칙으로 저장된 plan 을 (시간, 내용) 줄로 나뉘니다."""
    out = []
    for s in [x.strip() for x in str(plan or '').split('/') if x.strip()]:
        m = re.match(r'^\s*(\d{1,2}(?::\d{2})?(?:\s*~\s*\d{0,2}(?::\d{2})?)?)\s+(.*)$', s)
        out.append((m.group(1).replace(' ', ''), m.group(2)) if m else ('', s))
    return out


class MockAlbum:
    """앱스 스크립트 웹 앱 가짜 서버(앨범 스위치를 켰을 때만 씀).
    - GET  : callback 이 오면 JSONP(스크립트), 아니면 JSON 으로 응답
    - POST : save/update/delete 처리. allow_cors=False 면 응답 헤더를 주지 않아
             브라우저가 본문을 읽지 못함 → 앱이 목록을 다시 읽어 확인하는 경로를 지나감.
    """

    def __init__(self, url, token="test-token-abc"):
        self.url = url
        self.token = token
        self.photos = []
        self.log = []
        self.allow_cors = False
        self.seq = 0
        self.bad_token = False

    def add(self, caption, date, created, data_b64, pid="", w=1080, h=720, client_id="", name=""):
        self.seq += 1
        pid = pid or ("mockfile%d" % self.seq)
        self.photos.append({
            "id": pid,
            "name": name or ("%s_1200_%s.jpg" % (date, caption or "photo")),
            "caption": caption,
            "date": date,
            "uploadedBy": "",
            "w": w,
            "h": h,
            "bytes": len(data_b64),
            "createdAt": created,
            "clientId": client_id,
            "_data": data_b64,
        })
        return pid

    @staticmethod
    def _photo_json(p):
        return {k: v for k, v in p.items() if k != "_data"}

    def _reply(self, route, obj, callback=""):
        if callback:
            body = "%s(%s);" % (callback, json.dumps(obj, ensure_ascii=False))
            ctype = "application/javascript; charset=utf-8"
        else:
            body = json.dumps(obj, ensure_ascii=False)
            ctype = "application/json; charset=utf-8"
        route.fulfill(status=200, headers={"Content-Type": ctype, "Access-Control-Allow-Origin": "*"}, body=body)

    def handle(self, route):
        req = route.request
        q = dict(urllib.parse.parse_qsl(urllib.parse.urlparse(req.url).query))
        entry = {
            "method": req.method,
            "action": q.get("action", ""),
            "contentType": (req.headers or {}).get("content-type", ""),
            "body": req.post_data or "",
        }
        self.log.append(entry)

        if req.method == "POST":
            try:
                body = json.loads(req.post_data or "{}")
            except Exception:  # noqa: BLE001
                body = {}
            if body.get("token") != self.token or self.bad_token:
                out = {"ok": False, "error": "가족 암호가 맞지 않습니다."}
            else:
                act = body.get("action")
                if act == "save":
                    new_id = self.add(
                        body.get("caption", ""), body.get("date", ""), "2026-12-01T03:00:00.000Z",
                        body.get("dataBase64", ""), w=body.get("w") or 0, h=body.get("h") or 0,
                        client_id=body.get("clientId", ""), name=body.get("name", ""))
                    out = {"ok": True, "photo": self._photo_json(
                        next(p for p in self.photos if p["id"] == new_id))}
                elif act == "update":
                    hit = next((p for p in self.photos if p["id"] == body.get("id")), None)
                    if not hit:
                        out = {"ok": False, "error": "사진을 찾지 못했습니다."}
                    else:
                        if body.get("caption") is not None:
                            hit["caption"] = body.get("caption")
                        if body.get("date") is not None:
                            hit["date"] = body.get("date")
                        out = {"ok": True, "photo": self._photo_json(hit)}
                elif act == "delete":
                    self.photos = [p for p in self.photos if p["id"] != body.get("id")]
                    out = {"ok": True, "id": body.get("id")}
                else:
                    out = {"ok": False, "error": "모르는 요청입니다: %s" % act}
            headers = {"Content-Type": "application/json; charset=utf-8"}
            if self.allow_cors:
                headers["Access-Control-Allow-Origin"] = "*"
            route.fulfill(status=200, headers=headers, body=json.dumps(out, ensure_ascii=False))
            return

        cb = q.get("callback", "")
        if q.get("token") != self.token or self.bad_token:
            self._reply(route, {"ok": False, "error": "가족 암호가 맞지 않습니다."}, cb)
            return
        act = q.get("action", "list")
        if act == "ping":
            self._reply(route, {"ok": True, "version": "1", "folder": "우리 가족 앨범"}, cb)
        elif act == "list":
            self._reply(route, {"ok": True, "photos": [self._photo_json(p) for p in self.photos]}, cb)
        elif act == "image":
            hit = next((p for p in self.photos if p["id"] == q.get("id")), None)
            if hit:
                self._reply(route, {"ok": True, "id": hit["id"], "mimeType": "image/jpeg", "data": hit["_data"]}, cb)
            else:
                self._reply(route, {"ok": False, "error": "사진을 찾지 못했습니다."}, cb)
        elif act == "images":
            imgs = []
            for pid in [x for x in (q.get("ids") or "").split(",") if x]:
                hit = next((p for p in self.photos if p["id"] == pid), None)
                if hit:
                    imgs.append({"ok": True, "id": pid, "mimeType": "image/jpeg", "data": hit["_data"]})
            self._reply(route, {"ok": True, "images": imgs}, cb)
        else:
            self._reply(route, {"ok": False, "error": "모르는 요청입니다: " + act}, cb)


def route_preview(ctx):
    """검사는 파이어베이스 없이(미리보기 모드) 돌립니다 — 로그인 화면을 건너뛰기 위해 설정을 비워 줍니다."""
    ctx.route("**/firebase-config.js", lambda route: route.fulfill(
        status=200,
        headers={"Content-Type": "application/javascript; charset=utf-8"},
        body="window.FAMILY_CONFIG = { firebase: {}, familyId: 'main', allowedEmails: [] };"))
    route_neis(ctx)


def new_phone_ctx(browser, weather=True, baeccha=True):
    ctx = browser.new_context(
        viewport={"width": 390, "height": 844},
        device_scale_factor=2,
        is_mobile=True,
        has_touch=True,
        locale="ko-KR",
        timezone_id="Asia/Seoul",
        service_workers="block",
    )
    route_preview(ctx)
    if weather:
        route_weather(ctx)
    if baeccha:
        route_baeccha(ctx)
    return ctx


def clock_ctx(browser, fixed_iso, width=390, height=844, mobile=True):
    """시각을 fixed_iso 로 고정한 화면 — 진행률·남은 시간을 정해진 값으로 확인할 때."""
    ctx = browser.new_context(
        viewport={"width": width, "height": height},
        device_scale_factor=2,
        is_mobile=mobile,
        has_touch=mobile,
        locale="ko-KR",
        timezone_id="Asia/Seoul",
        service_workers="block",
    )
    ctx.add_init_script("""
      (() => {
        window.__fixed = new Date('%s').getTime();
        const Real = Date;
        class FakeDate extends Real {
          constructor(...a) { if (!a.length) super(window.__fixed); else super(...a); }
          static now() { return window.__fixed; }
        }
        window.Date = FakeDate;
        const realSI = window.setInterval;
        window.__intervals = [];
        window.setInterval = function (fn, ms) { window.__intervals.push(ms); return realSI(fn, ms); };
      })();
    """ % fixed_iso)
    route_preview(ctx)
    route_weather(ctx)
    route_baeccha(ctx)
    return ctx


def open_tab(page, tab):
    """폰: 하단 탭(홈·시간표·공부방·근무표·할 일·채팅)에 있으면 그 탭,
    나머지(한자·영어는 예전 해시 호환, 가정통신문·날씨·메모·설정)는 goTab 으로 엽니다."""
    bar_tabs = ("home", "yeju", "study", "shift", "todos", "album")
    if tab in bar_tabs and page.locator('#tabbar button[data-tab="%s"]:visible' % tab).count():
        page.click('#tabbar button[data-tab="%s"]' % tab)
    else:
        page.evaluate("(t) => window.goTab ? window.goTab(t) : (location.hash = '#' + t)", tab)
    page.wait_for_timeout(250)


def make_test_photos():
    tmpdir = tempfile.mkdtemp(prefix="family-photo-")
    paths = []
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
        paths.append(path)
    return paths


def run_album_checks(browser, url, photo_paths, today, yesterday):
    """앨범 스위치(FEATURES.album)가 켜져 있을 때만 도는 앨범 검사 모음.
    앨범을 다시 켜면 이 함수가 그대로 돌아갑니다."""
    orig_min = min(os.path.getsize(p) for p in photo_paths)
    ctx = new_phone_ctx(browser)
    page = ctx.new_page()
    errors = []
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("dialog", lambda d: d.accept())
    page.goto(url, wait_until="load")
    page.wait_for_selector("#viewHome .dash", timeout=15000)
    open_tab(page, "album")
    page.wait_for_selector("#viewAlbum .sectionhead")
    check(page.locator("#viewAlbum .albumnote").inner_text().strip() == "지금은 사진이 이 기기에만 저장됩니다",
          "앨범: 이 기기에만 저장 안내")
    check(page.locator("#viewAlbum .empty", has_text="아직 사진이 없어요").count() == 1, "앨범: 빈 상태 안내")

    page.set_input_files("#photoInput", photo_paths)
    page.wait_for_selector("#modal:not([hidden])")
    check(page.input_value('#modal input[name="date"]') == today, "앨범: 날짜 기본값이 오늘")
    check(page.locator("#modal .uploadprev img").count() == 2, "앨범: 고른 사진 미리보기")
    page.fill('#modal input[name="caption"]', "예주 생일 파티")
    page.click('#modal button[type="submit"]')
    page.wait_for_function("() => document.querySelectorAll('#viewAlbum .thumb').length === 2", timeout=60000)
    page.wait_for_timeout(400)
    check(page.locator("#viewAlbum .thumb").count() == 2, "앨범: 사진 2장 올리기")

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
    check(page.locator("#viewAlbum .thumbcap", has_text="예주 생일 파티").count() == 2, "앨범: 썸네일 캡션 표시")
    check(page.locator("#viewAlbum .albumday").first.inner_text().find("2장") >= 0, "앨범: 날짜별 묶음과 장수 표시")

    page.locator("#viewAlbum .thumb").first.click()
    page.wait_for_selector("#viewer:not([hidden])")
    page.wait_for_selector("#viewer .vphoto")
    check(page.locator("#viewerCount").inner_text().strip() == "1 / 2", "크게 보기: 1 / 2 표시")
    check(page.locator("#viewerCap").inner_text().strip() == "예주 생일 파티", "크게 보기: 캡션 표시")
    check(page.locator(".vnav.prev").is_disabled(), "크게 보기: 첫 사진에서 이전 버튼 잠김")
    page.click(".vnav.next")
    page.wait_for_function("() => document.getElementById('viewerCount').textContent.trim() === '2 / 2'", timeout=15000)
    check(page.locator(".vnav.next").is_disabled(), "크게 보기: 다음 사진으로 넘기기")
    page.click(".vnav.prev")
    page.wait_for_function("() => document.getElementById('viewerCount').textContent.trim() === '1 / 2'", timeout=15000)
    check(page.locator(".vnav.prev").is_disabled(), "크게 보기: 이전 사진으로 넘기기")

    page.click('[data-act="edit-photo"]')
    page.wait_for_selector("#modal:not([hidden])")
    page.fill('#modal input[name="caption"]', "예주 생일")
    page.click('#modal button[type="submit"]')
    page.wait_for_function("() => document.getElementById('viewerCap').textContent.trim() === '예주 생일'", timeout=15000)
    check(page.locator("#viewerCap").inner_text().strip() == "예주 생일", "크게 보기: 설명 수정")
    page.click('[data-act="close-photo"]')
    page.wait_for_timeout(300)
    check(page.locator("#viewer").is_hidden(), "크게 보기: 닫기")

    page.locator("#viewAlbum .thumb").first.click()
    page.wait_for_selector("#viewer:not([hidden])")
    page.click('[data-act="del-photo"]')
    page.wait_for_function("() => document.querySelectorAll('#viewAlbum .thumb').length === 1", timeout=20000)
    check(page.locator("#viewAlbum .thumb").count() == 1, "앨범: 사진 삭제(확인창 승인)")
    page.click('[data-act="close-photo"]')
    page.wait_for_timeout(200)

    page.reload(wait_until="load")
    page.wait_for_function("() => (document.getElementById('topToday')||{}).textContent")
    page.wait_for_timeout(700)
    open_tab(page, "album")
    page.wait_for_function("() => document.querySelectorAll('#viewAlbum .thumb').length === 1", timeout=20000)
    check(page.locator("#viewAlbum .thumb").count() == 1, "새로고침 후 사진 유지(IndexedDB)")

    page.set_input_files("#photoInput", [photo_paths[0]])
    page.wait_for_selector("#modal:not([hidden])")
    page.fill('#modal input[name="caption"]', "주말 나들이")
    page.fill('#modal input[name="date"]', yesterday)
    page.click('#modal button[type="submit"]')
    page.wait_for_function("() => document.querySelectorAll('#viewAlbum .thumb').length === 2", timeout=60000)
    page.wait_for_timeout(400)
    check(page.locator("#viewAlbum .albumday").count() == 2, "앨범: 날짜별로 묶여 2묶음")

    open_tab(page, "home")
    page.wait_for_selector("#viewHome .recentgrid")
    check("최근 앨범" in page.locator("#viewHome").inner_text(), "홈: 최근 앨범 카드 표시")
    check(page.locator("#viewHome .recentgrid .thumb").count() == 2, "홈: 최근 사진 썸네일")
    check(page.locator('#viewHome [data-act="go-album"]').count() == 1, "홈: 최근 앨범 ‘전체 보기’ 링크")

    check(len(errors) == 0, "앨범: 콘솔 오류 0건" + ("" if not errors else " → " + json.dumps(errors[:5], ensure_ascii=False)))
    ctx.close()

    # ---- 드라이브 저장 설정이 채워졌을 때(가짜 값) 안내·연결 화면 ----
    dctx = new_phone_ctx(browser)
    fake_cfg = ("window.DRIVE_CONFIG={CLIENT_ID:'123456789012-fakefakefake.apps.googleusercontent.com',"
                "FOLDER_ID:'fake-folder-id',SCOPE:'https://www.googleapis.com/auth/drive'};")
    dctx.route("**/drive-config.js*", lambda route: route.fulfill(status=200, content_type="application/javascript", body=fake_cfg))
    dpage = dctx.new_page()
    derrors = []
    dpage.on("console", lambda m: derrors.append(m.text) if m.type == "error" else None)
    dpage.on("pageerror", lambda e: derrors.append("pageerror: " + str(e)))
    dpage.on("dialog", lambda d: d.accept())
    dpage.goto(url, wait_until="load")
    dpage.wait_for_selector("#viewHome .dash", timeout=15000)
    open_tab(dpage, "album")
    dpage.wait_for_selector("#viewAlbum .sectionhead")
    check(dpage.locator("#viewAlbum .albumnote").inner_text().strip() == "가족 드라이브에 저장됩니다",
          "드라이브 설정을 채우면 앨범이 드라이브 모드로 전환")
    check(dpage.locator("#viewAlbum .connectcard").count() == 1, "드라이브 모드: 연결 안내 카드")
    check(dpage.locator('[data-act="drive-connect"]', has_text="드라이브 연결하기").count() == 1, "드라이브 모드: 연결 버튼")
    check(dpage.locator('#viewAlbum [data-act="album-add"]').count() == 0, "드라이브 모드: 연결 전에는 사진 추가 숨김")
    check(dpage.locator("#viewAlbum .empty", has_text="아직 사진이 없어요").count() == 1, "드라이브 모드: 빈 상태 안내")
    dpage.wait_for_timeout(300)
    check(len(derrors) == 0, "드라이브 모드: 콘솔 오류 0건" + ("" if not derrors else " → " + json.dumps(derrors[:3], ensure_ascii=False)))
    dctx.close()

    # ---- 앱스 스크립트(가족 앨범) 모드 — 가짜 서버로 확인 ----
    buf = io.BytesIO()
    Image.new("RGB", (64, 48), (90, 140, 210)).save(buf, "JPEG", quality=80)
    small_b64 = base64.b64encode(buf.getvalue()).decode()
    script_url = "https://script.google.com/macros/s/AKfycbTESTDEPLOY/exec"
    mock = MockAlbum(script_url)
    mock.add("바다", today, "2026-12-01T02:00:00.000Z", small_b64)
    mock.add("주말 나들이", yesterday, "2026-11-30T05:00:00.000Z", small_b64)

    def script_ctx():
        c = new_phone_ctx(browser)
        cfg_js = "window.ALBUM_CONFIG={SCRIPT_URL:'%s',TOKEN:'test-token-abc'};" % script_url
        c.route("**/album-config.js*", lambda route: route.fulfill(
            status=200, content_type="application/javascript", body=cfg_js))
        c.route(lambda u: str(u).startswith(script_url), mock.handle)
        return c

    sctx = script_ctx()
    spage = sctx.new_page()
    serrors = []
    spage.on("console", lambda m: serrors.append(m.text) if m.type == "error" else None)
    spage.on("pageerror", lambda e: serrors.append("pageerror: " + str(e)))
    spage.on("dialog", lambda d: d.accept())
    spage.goto(url, wait_until="load")
    spage.wait_for_selector("#viewHome .dash", timeout=15000)
    open_tab(spage, "album")
    spage.wait_for_selector("#viewAlbum .sectionhead")
    spage.wait_for_function("() => document.querySelectorAll('#viewAlbum .thumb').length === 2", timeout=30000)
    check(spage.locator("#viewAlbum .albumnote").inner_text().strip() == "가족 앨범에 저장됩니다",
          "앱스 스크립트 모드: ‘가족 앨범에 저장됩니다’ 안내")
    check(spage.locator("#viewAlbum .thumb").count() == 2, "앱스 스크립트 모드: 사진 2장 목록(JSONP)")
    spage.wait_for_function("() => document.querySelectorAll('#viewAlbum .thumb img').length === 2", timeout=30000)
    srcs = spage.evaluate("() => Array.from(document.querySelectorAll('#viewAlbum .thumb img')).map((i) => i.src.slice(0, 16))")
    check(all(s.startswith("data:image/jpe") for s in srcs), "앱스 스크립트 모드: 사진을 data URI 로 받아 그리드에 표시")
    check(any(e["action"] == "images" for e in mock.log), "앱스 스크립트 모드: 그리드 사진은 action=images 로 묶어 요청")
    check(spage.locator('[data-act="album-add"]').count() == 1, "앱스 스크립트 모드: 연결되면 사진 추가 버튼")

    spage.locator("#viewAlbum .thumb").first.click()
    spage.wait_for_selector("#viewer .vphoto", timeout=20000)
    check(spage.locator("#viewerCount").inner_text().strip() == "1 / 2", "앱스 스크립트 모드: 크게 보기 1 / 2")
    spage.click('[data-act="edit-photo"]')
    spage.wait_for_selector("#modal:not([hidden])")
    spage.fill('#modal input[name="caption"]', "바다에서")
    spage.click('#modal button[type="submit"]')
    spage.wait_for_function("() => document.getElementById('viewerCap').textContent.trim() === '바다에서'", timeout=30000)
    check(spage.locator("#viewerCap").inner_text().strip() == "바다에서", "앱스 스크립트 모드: 설명 고치기 반영")
    spage.click('[data-act="close-photo"]')
    spage.wait_for_timeout(300)

    before_upload = len(mock.photos)
    spage.set_input_files("#photoInput", [photo_paths[0]])
    spage.wait_for_selector("#modal:not([hidden])")
    spage.fill('#modal input[name="caption"]', "앱스크립트 올리기")
    spage.click('#modal button[type="submit"]')
    spage.wait_for_function(
        "(n) => document.querySelectorAll('#viewAlbum .thumb').length === n", arg=before_upload + 1, timeout=60000)
    check(spage.locator("#viewAlbum .thumb").count() == before_upload + 1,
          "앱스크립트 모드: 사진 올리기(응답을 못 읽어도 목록으로 확인)")
    saves = []
    for e in mock.log:
        if e["method"] != "POST":
            continue
        try:
            b = json.loads(e["body"] or "{}")
        except Exception:  # noqa: BLE001
            continue
        if b.get("action") == "save":
            saves.append((e, b))
    check(len(saves) == 1, "앱스 스크립트 모드: 저장 요청 1건")
    if saves:
        entry, saved = saves[0]
        check("text/plain" in (entry["contentType"] or ""),
              "앱스 스크립트 모드: POST 본문은 text/plain(사전 확인 요청 없음)")
        check(saved.get("token") == "test-token-abc", "앱스 스크립트 모드: 저장 요청에 토큰 포함")
        check(saved.get("mimeType") == "image/jpeg" and len(saved.get("dataBase64") or "") > 1000,
              "앱스 스크립트 모드: 축소한 JPEG 를 base64 로 보냄")
        check(saved.get("date") == today and saved.get("w") == 1080, "앱스 스크립트 모드: 날짜·크기 함께 보냄")

    n_before_del = len(mock.photos)
    spage.locator("#viewAlbum .thumb").first.click()
    spage.wait_for_selector("#viewer .vphoto", timeout=20000)
    spage.click('[data-act="del-photo"]')
    spage.wait_for_function(
        "(n) => document.querySelectorAll('#viewAlbum .thumb').length === n", arg=n_before_del - 1, timeout=40000)
    check(len(mock.photos) == n_before_del - 1, "앱스 스크립트 모드: 사진 지우기(휴지통)")
    spage.click('[data-act="close-photo"]')
    spage.wait_for_timeout(200)

    spage.click('[data-act="album-setup"]')
    spage.wait_for_selector("#modal:not([hidden])")
    check(spage.input_value('#modal input[name="url"]') == script_url, "연결 설정: 저장된 주소가 채워짐")
    check(spage.input_value('#modal input[name="token"]') == "test-token-abc", "연결 설정: 저장된 암호가 채워짐")
    spage.click('#modal [data-act="album-new-token"]')
    spage.wait_for_timeout(200)
    newtok = spage.input_value('#modal input[name="token"]')
    check(len(newtok) == 24 and newtok != "test-token-abc", "연결 설정: ‘새 암호 만들기’ 24자 생성")
    stored_cfg = spage.evaluate("() => window.localStorage.getItem('dj-family-album') || ''")
    check(newtok in stored_cfg, "연결 설정: 새 암호는 이 폰에 저장됨(새로고침해도 남음)")
    check("Code.gs" in spage.locator("#albumTokenHint").inner_text(), "연결 설정: 새 암호를 어디에 넣는지 안내")
    spage.keyboard.press("Escape")
    spage.wait_for_timeout(200)

    noisy = ("CORS", "Failed to fetch", "net::ERR", "Load failed")
    real_errors = [e for e in serrors if not any(n in e for n in noisy)]
    check(len(real_errors) == 0, "앱스 스크립트 모드: 콘솔 오류 0건(다른 출처 POST 차단 안내 제외)"
          + ("" if not real_errors else " → " + json.dumps(real_errors[:3], ensure_ascii=False)))
    sctx.close()

    # 응답 본문을 읽을 수 있는 경우(허용 헤더가 있을 때)는 목록 확인 없이 바로 반영
    mock.allow_cors = True
    mock.log.clear()
    sctx2 = script_ctx()
    s2 = sctx2.new_page()
    s2.on("dialog", lambda d: d.accept())
    s2.goto(url, wait_until="load")
    s2.wait_for_selector("#viewHome .dash", timeout=15000)
    open_tab(s2, "album")
    s2.wait_for_function("(n) => document.querySelectorAll('#viewAlbum .thumb').length === n",
                         arg=len(mock.photos), timeout=30000)
    n2 = len(mock.photos)
    s2.set_input_files("#photoInput", [photo_paths[0]])
    s2.wait_for_selector("#modal:not([hidden])")
    s2.fill('#modal input[name="caption"]', "CORS 확인")
    s2.click('#modal button[type="submit"]')
    s2.wait_for_function("(n) => document.querySelectorAll('#viewAlbum .thumb').length === n", arg=n2 + 1, timeout=60000)
    check(s2.locator("#viewAlbum .thumb").count() == n2 + 1, "앱스 스크립트 모드: 응답을 읽는 경우에도 올리기 반영")
    list_calls = [e for e in mock.log if e["method"] == "GET" and e["action"] == "list"]
    check(len(list_calls) <= 2, "앱스 스크립트 모드: 응답을 읽으면 목록 확인 요청을 줄임")
    sctx2.close()

    # ---- 암호가 틀렸을 때 ----
    mock.allow_cors = False
    mock.bad_token = True
    sctx3 = new_phone_ctx(browser)
    cfg_bad = "window.ALBUM_CONFIG={SCRIPT_URL:'%s',TOKEN:'wrong-token'};" % script_url
    sctx3.route("**/album-config.js*", lambda route: route.fulfill(
        status=200, content_type="application/javascript", body=cfg_bad))
    sctx3.route(lambda u: str(u).startswith(script_url), mock.handle)
    s3 = sctx3.new_page()
    s3.on("dialog", lambda d: d.accept())
    s3.goto(url, wait_until="load")
    s3.wait_for_selector("#viewHome .dash", timeout=15000)
    open_tab(s3, "album")
    s3.wait_for_selector("#viewAlbum .connectcard", timeout=20000)
    check(s3.locator("#viewAlbum .connectcard", has_text="연결하지 못했어요").count() == 1,
          "암호가 틀리면 앨범에 연결 오류 카드")
    check("암호" in s3.locator("#viewAlbum .connecttext").inner_text(), "암호가 틀렸다고 이유를 알려 줌")
    check(s3.locator('[data-act="album-setup"]').count() >= 1, "오류 카드에서 설정 고치기로 이동")
    sctx3.close()
    mock.bad_token = False


def add_todo(page, text, repeat=""):
    """할 일 탭에서 할 일을 하나 추가합니다. repeat: '' 한 번, 'daily' 매일, 'mon'~'sun' 요일."""
    open_tab(page, "todos")
    page.click('#viewTodos [data-act="open-todo-add"][data-owner="park"]')
    page.wait_for_selector("#modal:not([hidden])")
    page.fill('#modal input[name="text"]', text)
    if repeat:
        page.click('#modal [data-repeat="%s"]' % repeat)
        page.wait_for_timeout(150)
    page.click('#modal button[type="submit"]')
    page.wait_for_timeout(300)


def read_state(page, wait=800):
    """저장은 350ms 미뤄서 되므로 조금 기다린 뒤 저장값을 읽습니다."""
    page.wait_for_timeout(wait)
    return page.evaluate("() => JSON.parse(localStorage.getItem('dj-family-v1') || '{}')")


def seed_demo(page, today, d2, d4):
    """태블릿 스크린샷용 예시 내용(그 브라우저 저장소에만 들어감)."""
    state = {
        "v": 1,
        "todos": [
            {"id": "demo1", "text": "은행 들르기", "date": today, "owner": "park", "done": False},
            {"id": "demo2", "text": "아반떼 엔진오일 사기", "date": d2, "owner": "park", "done": False},
            {"id": "demo3", "text": "주말 장보기", "date": today, "owner": "mom", "done": False},
            {"id": "demo4", "text": "김치 담그기", "date": d4, "owner": "mom", "done": False},
            {"id": "demo5", "text": "받아쓰기 연습", "date": today, "owner": "yeju", "done": False},
            {"id": "demo6", "text": "독서록 쓰기", "date": d2, "owner": "yeju", "done": False},
        ],
        "events": [
            {"id": "de1", "title": "현장학습", "date": d4, "type": "family", "memo": "", "yearly": False},
            {"id": "de2", "title": "예주 생일", "date": "2026-12-15", "type": "birthday", "memo": "", "yearly": True},
            {"id": "de3", "title": "결혼기념일", "date": "2026-12-24", "type": "anniversary", "memo": "", "yearly": True},
        ],
        "letters": [
            {"id": "dl1", "title": "12월 현장학습 안내", "date": today, "owner": "yeju", "photoId": "",
             "createdAt": "2026-12-01T01:00:00.000Z",
             "items": [{"id": "li1", "text": "현장학습 동의서", "done": False},
                       {"id": "li2", "text": "도시락", "done": True},
                       {"id": "li3", "text": "물", "done": False}]},
        ],
        "notices": [
            {"id": "dn1", "owner": "park", "text": "기사님께 3일 휴무 신청서 내기", "done": False,
             "createdAt": "2026-12-01T00:30:00.000Z"},
            {"id": "dn2", "owner": "park", "text": "주유소에서 세차권 쓰기", "done": False,
             "createdAt": "2026-12-01T00:10:00.000Z"},
            {"id": "dn3", "owner": "mom", "text": "주말에 김치 담그기", "done": False,
             "createdAt": "2026-12-01T00:20:00.000Z"},
            {"id": "dn4", "owner": "yeju", "text": "현장학습 동의서 제출", "done": True,
             "createdAt": "2026-12-01T00:25:00.000Z"},
        ],
    }
    page.evaluate("(st) => window.localStorage.setItem('dj-family-v1', JSON.stringify(st))", state)
    page.reload(wait_until="load")
    page.wait_for_selector("#viewHome .dash")
    page.wait_for_timeout(900)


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
    tz = datetime.timezone(datetime.timedelta(hours=9))
    now_local = datetime.datetime.now(tz)
    today = now_local.strftime("%Y-%m-%d")
    yesterday = (now_local - datetime.timedelta(days=1)).strftime("%Y-%m-%d")
    this_month_title = "%d년 %d월" % (now_local.year, now_local.month)
    day_key_today = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"][now_local.weekday()]
    day_ko = {"mon": "월요일", "tue": "화요일", "wed": "수요일", "thu": "목요일",
              "fri": "금요일", "sat": "토요일", "sun": "일요일"}
    photo_paths = make_test_photos()

    with sync_playwright() as p:
        browser = p.chromium.launch()

        # ============ 폰 (390×844) ============
        ctx = new_phone_ctx(browser)
        page = ctx.new_page()
        page.on("console", lambda m: (m.type == "error" and errors.append(m.text)))
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        page.on("dialog", lambda d: d.accept())

        page.goto(url, wait_until="load")
        page.wait_for_selector("#viewHome .dash", timeout=15000)
        album_on = bool(page.evaluate("() => !!(window.FAMILY_FEATURES && window.FAMILY_FEATURES.album)"))
        print("      앨범 스위치:", "켜짐" if album_on else "꺼짐")

        # ===== 1) 미리보기 모드 띠 =====
        bar = page.locator("#previewBar")
        check(bar.is_visible() and "미리보기 모드" in bar.inner_text(), "미리보기 모드 띠 표시")

        # ===== 2) 홈 대시보드 뼈대 (배차 달력은 근무표 탭으로 옮김) =====
        check(page.locator("#viewHome .calcard").count() == 0, "홈: 달력 카드는 빠짐(근무표 탭으로 이동)")
        check(page.locator("#viewHome .evcard").count() == 0, "홈: 옛 일정 카드는 빠짐")
        check(page.locator("#viewHome [data-mealcard]").count() == 1, "홈: 맨 위 오늘의 급식 카드")
        check(page.locator("#viewHome [data-schedcard]").count() == 1, "홈: 다가오는 학사일정 카드")
        check(page.locator("#viewHome .schoolstrip").count() == 1, "홈: 증산초 학교 정보 한 줄")
        check(page.locator("#viewHome .wxcard").count() == 0 and page.locator("#wxChip").count() == 1,
              "홈: 큰 날씨 카드는 헤더의 작은 날씨 칩으로 옮김")

        # ===== 2-1) 글씨체(Jua) =====
        fam = page.evaluate("getComputedStyle(document.body).fontFamily")
        check(fam.split(",")[0].strip().strip('"\'') == "Jua",
              "글씨체: body가 Jua를 먼저 씀 (%s)" % fam.split(",")[0].strip())
        check(page.evaluate("getComputedStyle(document.body).fontSynthesisWeight") == "none",
              "글씨체: 굵기 흉내(합성 굵기)를 끔 — 작은 글씨가 뭉개지지 않게")
        try:
            page.wait_for_function("document.fonts.check('16px Jua')", timeout=15000)
        except Exception:
            pass
        jua_loaded = page.evaluate("""() => { let n = 0;
          document.fonts.forEach((f) => { if (f.family.replace(/['\"]/g, '') === 'Jua' && f.status === 'loaded') n += 1; });
          return n; }""")
        check(jua_loaded > 0, "글씨체: Jua 웹폰트가 실제로 로드됨 (%d조각)" % jua_loaded)

        # ===== 2-2) 예주 오늘 (준비물·숙제 + 일정) =====
        ycard = page.locator("#viewHome .yejucard")
        check(ycard.count() == 1 and "준비물" in ycard.inner_text() and "숙제" in ycard.inner_text(),
              "홈: 예주 오늘 카드(준비물·숙제)")
        yhas = page.evaluate("""() => { const c = document.querySelector('#viewHome .yejucard');
          return { tl: c.querySelectorAll('.ytl .ytli').length, note: c.innerText.includes('오늘 일정') }; }""")
        check(yhas["tl"] >= 2 or yhas["note"], "홈: 예주 오늘 일정(타임스케줄 또는 안내 한 줄)")

        # ---- 2-2b) 예주 오늘: 오늘 할 일 (할 일 탭·시간표 탭과 같은 S.todos 목록) ----
        ytodo = page.evaluate("""() => {
          const c = document.querySelector('#viewHome .yejucard');
          const row = c.querySelector('.ytorow');
          const tl = c.querySelector('.ytlwrap');
          return {
            label: row ? row.querySelector('.k').textContent.trim() : '',
            items: row ? Array.from(row.querySelectorAll('.mrow')).map((m) => {
              const b = m.querySelector('.chk');
              const t = m.querySelector('.txt');
              const badge = m.querySelector('.badge');
              return { id: b.dataset.id, act: b.dataset.act,
                       text: (t.firstChild ? t.firstChild.textContent : t.textContent).trim(),
                       badge: badge ? badge.textContent.trim() : '',
                       on: b.classList.contains('on'), pressed: b.getAttribute('aria-pressed') };
            }) : [],
            labels: Array.from(c.querySelectorAll('.yejubox > .yrow .k')).map((e) => e.textContent.trim()),
            beforeTl: tl ? !!((c.querySelector('.ytorow').compareDocumentPosition(tl)) & 4) : null
          };
        }""")
        check(len(ytodo["items"]) > 0, "홈: 예주 오늘에 오늘 할 일 %d개" % len(ytodo["items"]))
        check(ytodo["label"] == "할 일", "홈: 예주 오늘 할 일 줄 라벨 ‘할 일’")
        check(all(i["act"] == "toggle-todo" and i["pressed"] == "false" and not i["on"] for i in ytodo["items"]),
              "홈: 할 일 체크는 할 일 탭과 같은 toggle-todo·미완료 표시")
        check(ytodo["labels"][:3] == ["준비물", "숙제", "할 일"],
              "홈: 순서가 준비물 → 숙제 → 할 일 (%s)" % " / ".join(ytodo["labels"]))
        check(ytodo["beforeTl"] is not False, "홈: 할 일 줄은 학원 타임라인보다 위")

        # 같은 목록이 할 일 탭 예주 카드·시간표 탭 ‘할 일’에도 (S.todos 하나)
        open_tab(page, "todos")
        page.wait_for_timeout(250)
        tab_ids = page.evaluate("""() => Array.from(
          document.querySelectorAll('#viewTodos .ownercard.yeju .checkrow .chk')
        ).map((b) => b.dataset.id)""")
        check(tab_ids == [i["id"] for i in ytodo["items"]],
              "홈: 할 일 탭 예주 카드와 같은 항목·같은 순서 (%s)" % json.dumps(tab_ids, ensure_ascii=False))
        open_tab(page, "yeju")
        page.click('[data-act="yeju-tab"][data-key="todo"]')
        page.wait_for_timeout(300)
        sub_ids = page.evaluate("""() => Array.from(
          document.querySelectorAll('#viewYeju .checkrow .chk')
        ).map((b) => b.dataset.id)""")
        check(sub_ids == [i["id"] for i in ytodo["items"]],
              "홈: 시간표 탭 ‘할 일’과도 같은 항목·같은 순서")
        open_tab(page, "home")
        page.wait_for_timeout(250)
        tops = page.evaluate("""() => {
          const t = (sel) => { const el = document.querySelector(sel); return el ? el.getBoundingClientRect().top + window.scrollY : null; };
          return { meal: t('#viewHome [data-mealcard]'), sched: t('#viewHome [data-schedcard]'),
                   strip: t('#viewHome .schoolstrip'), yeju: t('#viewHome .yejucard'), members: t('#viewHome .mcard') };
        }""")
        check(all(tops[k] is not None for k in ("meal", "sched", "strip", "yeju", "members")),
              "홈(폰): 급식·학사일정·학교 정보·예주 오늘·구성원 카드가 모두 있음")
        check(tops["meal"] < tops["sched"] < tops["strip"] < tops["yeju"] < tops["members"],
              "홈(폰): 오늘 급식 → 학사일정 → 학교 정보 → 예주 오늘 → 구성원 카드 순서 (%s)" % tops)
        # ===== 2-3) 구성원 카드: 한 장에 사람 탭 3개 =====
        check(page.locator("#viewHome .mcard").count() == 1, "홈: 구성원 카드는 한 장")
        tabs = page.locator("#viewHome .mtab")
        tab_texts = [" ".join(t.split()) for t in tabs.all_inner_texts()]
        check(tabs.count() == 3 and [t.split(" ")[0] for t in tab_texts] == ["🐲", "🐵", "🐥"],
              "구성원 탭: 3개 (%s)" % " / ".join(tab_texts))
        check(all(n in t for n, t in zip(["박병수", "정진주", "박예주"], tab_texts)), "구성원 탭: 이름 표시")
        check(all(n in t for n, t in zip(["아빠", "엄마", "예주"], tab_texts)), "구성원 탭: 역할 표시")
        check(all("남은" in t and "건" in t for t in tab_texts), "구성원 탭: 남은 할 일 수 표시")

        def card_style():
            return page.evaluate("""() => {
              const el = document.querySelector('#viewHome .mcard');
              const cs = getComputedStyle(el);
              return { color: cs.borderTopColor, width: cs.borderTopWidth, bg: cs.backgroundColor };
            }""")

        card = page.locator("#viewHome .mcard")
        check(card.get_attribute("class") == "mcard park", "구성원 카드: 처음엔 박병수(아빠) 탭")
        check(page.locator("#viewHome .mtab.park").get_attribute("aria-selected") == "true",
              "구성원 탭: 박병수 탭이 선택됨")
        st = card_style()
        check(st["color"] == "rgb(37, 99, 235)" and st["width"] == "2px",
              "아빠 카드 테두리 파랑 2px (%s %s)" % (st["color"], st["width"]))
        check(st["bg"] == "rgb(255, 255, 255)", "아빠 카드 배경은 흰색")

        page.click("#viewHome .mtab.mom")
        page.wait_for_timeout(300)
        st = card_style()
        check(card.get_attribute("class") == "mcard mom" and st["color"] == "rgb(224, 85, 155)",
              "엄마 탭: 카드 테두리 분홍 (%s)" % st["color"])
        check(page.locator("#viewHome .mtab.mom").get_attribute("aria-selected") == "true",
              "엄마 탭: 누르면 바로 선택됨")

        page.click("#viewHome .mtab.yeju")
        page.wait_for_timeout(300)
        st = card_style()
        line = page.evaluate("() => getComputedStyle(document.querySelector('#viewHome .mtab.yeju')).borderBottomColor")
        check(card.get_attribute("class") == "mcard yeju" and st["color"] == "rgb(63, 166, 63)",
              "예주 탭: 카드 테두리 초록 (%s)" % st["color"])
        check(st["bg"] == "rgb(251, 255, 250)", "예주 카드는 아주 옅은 초록 배경")
        check(line == "rgb(63, 166, 63)", "예주 탭 강조선도 예주 색 (%s)" % line)

        page.click("#viewHome .mtab.park")
        page.wait_for_timeout(300)
        check(card.get_attribute("class") == "mcard park", "박병수 탭으로 돌아옴")

        # 구성원 카드 안: 📄 가정통신문 → 💬 전달사항 (세 사람 모두)
        seen = {}
        for key in ("park", "mom", "yeju"):
            page.click("#viewHome .mtab.%s" % key)
            page.wait_for_timeout(250)
            txt = page.locator("#viewHome .mcard").inner_text()
            seen[key] = {"notice": "💬 전달사항" in txt, "letter": "가정통신문" in txt,
                         "empty": "남긴 전달사항 없음" in txt, "todo": "✅ 할 일" in txt,
                         "todoempty": "남은 할 일 없음" in txt}
        check(all(v["notice"] for v in seen.values()), "구성원 카드: 세 사람 모두 💬 전달사항")
        check(all(v["todo"] for v in seen.values()), "구성원 카드: 세 사람 모두 ✅ 할 일")
        check(all(v["todoempty"] for k, v in seen.items() if k != "yeju"),
              "구성원 카드: 할 일이 없으면 ‘남은 할 일 없음’ (아빠·엄마)")
        check(not seen["yeju"]["todoempty"],
              "구성원 카드: 예주 카드에는 옛 ‘매일’에서 옮겨 온 할 일이 보임")
        check(not any(v["letter"] for v in seen.values()), "구성원 카드: 📄 가정통신문 섹션은 뺌")
        check(all(v["empty"] for v in seen.values()), "구성원 카드: 전달사항 빈 상태 안내")
        check(page.locator('#viewHome .mcard [data-act="open-notice-add"]').count() == 1,
              "구성원 카드: + 전달사항 추가 버튼")
        page.click("#viewHome .mtab.park")
        page.wait_for_timeout(250)

        # ===== 3) 근무표 탭 = 배차 달력 (배차조회 앱 달력을 그대로) =====
        open_tab(page, "shift")
        check(page.locator(".tabbar button[data-tab='shift'][aria-label], .tabbar button[data-tab='shift']").count() == 1,
              "폰: 하단 탭에 근무표")
        page.wait_for_selector("#calCard .cald.am", timeout=20000)   # 배차표 JSON 을 받아 칸을 칠함
        check(page.locator("#calCard .calhead .caltitle").inner_text().strip() == this_month_title,
              "달력: 이번 달 제목(%s)" % this_month_title)
        check(page.locator("#calCard .calweek span").all_inner_texts() == ["일", "월", "화", "수", "목", "금", "토"],
              "달력: 요일이 일요일부터(배차앱과 같음)")
        week_colors = page.evaluate("""() => {
          const s = Array.from(document.querySelectorAll('#calCard .calweek span'));
          return [getComputedStyle(s[0]).color, getComputedStyle(s[6]).color];
        }""")
        check(week_colors[0] == "rgb(208, 90, 90)" and week_colors[1] == "rgb(74, 124, 208)",
              "달력: 일요일 빨강·토요일 파랑 (%s / %s)" % (week_colors[0], week_colors[1]))

        next_first = datetime.date(now_local.year + (1 if now_local.month == 12 else 0),
                                   1 if now_local.month == 12 else now_local.month + 1, 1)
        last_day = (next_first - datetime.timedelta(days=1)).day
        prefix = now_local.strftime("%Y-%m")
        exp = {}
        for day_no in range(1, last_day + 1):
            ds = "%s-%02d" % (prefix, day_no)
            exp[ds] = ba_expected(ds)
        cal_cells = page.evaluate("""() => Array.from(document.querySelectorAll('#calCard .cald')).map((b) => ({
            date: b.dataset.date, cls: b.className, bg: getComputedStyle(b).backgroundColor,
            color: getComputedStyle(b.querySelector('.dn')).color }))""")
        check(len(cal_cells) == last_day, "달력: 이번 달 날짜 %d칸" % last_day)
        want_cls = {"am": "am", "pm": "pm", "off": "off", "noname": "noname", "notable": None}
        wrong = []
        for c in cal_cells:
            k = want_cls[exp.get(c["date"], "notable")]
            parts = c["cls"].split()
            if k is None:
                if any(x in parts for x in ("am", "pm", "off", "noname")):
                    wrong.append((c["date"], c["cls"]))
            elif k not in parts:
                wrong.append((c["date"], c["cls"]))
        if wrong:
            check(False, "달력: 날짜별 색이 배차표와 어긋남 → %s" % str(wrong[:4]))
        else:
            check(True, "달력: 날짜마다 오전·오후·휴무 색이 실제 배차표와 일치 (%d칸)" % len(cal_cells))
        want_bg = {"am": "rgb(219, 234, 254)", "pm": "rgb(254, 226, 226)"}
        seen_bg = {}
        seen_fg = {}
        for c in cal_cells:
            k = want_cls[exp.get(c["date"], "notable")]
            if k and k not in seen_bg:
                seen_bg[k] = c["bg"]
                seen_fg[k] = c["color"]
        check(all(seen_bg.get(k) == v for k, v in want_bg.items() if k in seen_bg),
              "달력: 오전 연한 파랑(#dbeafe)·오후 연한 빨강(#fee2e2) (%s)" % seen_bg)
        if "off" in seen_fg:
            check(seen_bg["off"] == "rgba(0, 0, 0, 0)" and seen_fg["off"] == "rgb(185, 28, 28)",
                  "달력: 휴무는 바탕 없이 진한 빨간 글자 (%s / %s)" % (seen_bg["off"], seen_fg["off"]))
        check(all(seen_fg.get(k) in ("rgb(30, 64, 175)", "rgb(153, 27, 27)")
                  for k in ("am", "pm") if k in seen_fg),
              "달력: 오전·오후 숫자는 바탕에 맞선 진한 글자 (%s)" % seen_fg)
        white = [c["bg"] for c in cal_cells if exp.get(c["date"]) == "notable"]
        if white:
            check(white[0] == "rgb(255, 255, 255)", "달력: 표 없는 날은 흰 바탕 (%s)" % white[0])

        today_cell = page.locator("#calCard .cald.today")
        check(today_cell.count() == 1 and today_cell.get_attribute("data-date") == today,
              "달력: 오늘 칸 하나에만 표시")
        today_mark = page.evaluate("""() => {
          const el = document.querySelector('#calCard .cald.today');
          return { label: getComputedStyle(el, '::before').content,
                   bgimg: getComputedStyle(el).backgroundImage };
        }""")
        check("오늘" in (today_mark["label"] or ""), "달력: 오늘 칸에 작은 '오늘' 라벨 (%s)" % today_mark["label"])
        check("gradient" in (today_mark["bgimg"] or ""), "달력: 오늘 칸은 은은한 강조")
        sel = page.locator("#calCard .cald.on")
        check(sel.count() == 1 and sel.get_attribute("data-date") == today, "달력: 처음엔 오늘 날짜가 선택됨")
        sel_shadow = page.evaluate("() => getComputedStyle(document.querySelector('#calCard .cald.on')).boxShadow")
        check("2.5px" in sel_shadow and "rgb(29, 78, 216)" in sel_shadow and sel_shadow.count("inset") == 1,
              "달력: 고른 날짜는 파란 테두리 하나로만 (%s)" % sel_shadow)
        check(want_cls[exp.get(today)] is None or want_cls[exp.get(today)] in (sel.get_attribute("class") or ""),
              "달력: 고른 날짜도 교대 색은 그대로")

        legend = page.locator("#calCard .callegend")
        legend_txt = [t.strip() for t in legend.inner_text().split("\n") if t.strip()]
        check(legend.count() == 1 and legend_txt == ["오전", "오후", "휴무"],
              "달력: 범례 ● 오전 ● 오후 ● 휴무 (%s)" % "·".join(legend_txt))
        check(legend.locator(".sw").count() == 3, "달력: 범례 색 점 3개")

        page.click('#calCard [data-act="cal-prev"]')
        page.wait_for_timeout(250)
        prev_title = page.locator("#calCard .calhead .caltitle").inner_text().strip()
        check(prev_title != this_month_title, "달력: 이전 달로 이동 (%s)" % prev_title)
        page.click('#calCard [data-act="cal-next"]')
        page.wait_for_timeout(250)
        check(page.locator("#calCard .calhead .caltitle").inner_text().strip() == this_month_title,
              "달력: 다음 달로 되돌아옴")
        page.click('#calCard [data-act="cal-next"]')
        page.wait_for_timeout(250)
        check(page.locator("#calCard .calhead .caltitle").inner_text().strip() != this_month_title,
              "달력: 다음 달로 이동")
        page.click('#calCard [data-act="cal-today"]')
        page.wait_for_timeout(400)
        check(page.locator("#calCard .calhead .caltitle").inner_text().strip() == this_month_title,
              "달력: ‘오늘’로 이번 달 복귀")

        # ===== 3-1) 날짜를 누르면 배차 팝업 =====
        am_dates = [ds for ds in sorted(exp) if exp[ds] == "am"]
        pop_date = am_dates[0] if am_dates else sorted(exp)[min(10, len(exp) - 1)]
        page.click('#calCard .cald[data-date="%s"]' % pop_date)
        page.wait_for_selector("#dayPopup:not([hidden])", timeout=8000)
        page.wait_for_timeout(300)
        check(page.locator("#dayPopupSub").inner_text().strip() == ba_label(pop_date) + " · 박병수 님",
              "팝업: 날짜와 기사님 이름 (%s)" % page.locator("#dayPopupSub").inner_text().strip())
        sel_cls = (page.locator('#calCard .cald[data-date="%s"]' % pop_date).get_attribute("class") or "").split()
        check("on" in sel_cls, "팝업: 누른 날짜가 선택 표시로 남음")
        pop_body = page.locator("#dayPopupBody")
        popo = ba_items(pop_date)
        if popo:
            it0 = popo[0]
            shape = "%s번 · 순번 %s · 차량 %s번" % (it0["route"], it0["no"], it0["vehicle"])
            check(shape in pop_body.inner_text(), "팝업: 노선·순번·차량 (%s)" % shape)
            check(all(t in pop_body.inner_text() for t in it0["trips"]),
                  "팝업: 회차별 시간 %s" % "·".join(it0["trips"]))
            check(pop_body.locator(".dpill-am" if it0["shift"] == "am" else ".dpill-pm").count() >= 1,
                  "팝업: 오전/오후 배지")
            check(pop_body.locator(".dcard.am, .dcard.pm, .dcard.today.am, .dcard.today.pm").count() == 1,
                  "팝업: 그 날 교대 색 카드(오전 파랑·오후 빨강)")
        page.click("#dayPopupClose")
        page.wait_for_timeout(250)
        check(page.locator("#dayPopup").is_hidden(), "팝업: × 버튼으로 닫힘")

        page.click('#calCard .cald[data-date="%s"]' % pop_date)
        page.wait_for_selector("#dayPopup:not([hidden])")
        page.wait_for_timeout(200)
        page.mouse.click(12, 12)
        page.wait_for_timeout(250)
        check(page.locator("#dayPopup").is_hidden(), "팝업: 바깥을 누르면 닫힘")

        page.click('#calCard .cald[data-date="%s"]' % pop_date)
        page.wait_for_selector("#dayPopup:not([hidden])")
        page.wait_for_timeout(200)
        page.keyboard.press("Escape")
        page.wait_for_timeout(250)
        check(page.locator("#dayPopup").is_hidden(), "팝업: Escape 로 닫힘")

        off_dates = [ds for ds in sorted(exp) if exp[ds] == "off"]
        if off_dates:
            page.click('#calCard .cald[data-date="%s"]' % off_dates[0])
            page.wait_for_selector("#dayPopup:not([hidden])")
            page.wait_for_timeout(250)
            obody = page.locator("#dayPopupBody").inner_text()
            check("휴무" in obody and "이 날은 배차가 없습니다" in obody,
                  "팝업: 휴무/이름 없는 날은 휴무 안내 (%s)" % off_dates[0])
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
        notable_dates = [ds for ds in sorted(exp) if exp[ds] == "notable"]
        if notable_dates:
            page.click('#calCard .cald[data-date="%s"]' % notable_dates[0])
            page.wait_for_selector("#dayPopup:not([hidden])")
            page.wait_for_timeout(250)
            nbody = page.locator("#dayPopupBody").inner_text()
            check("배차표" in nbody and ("준비 중" in nbody or "없습니다" in nbody),
                  "팝업: 표 없는 날은 안내 (%s)" % notable_dates[0])
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)

        # ===== 4) 날씨 (가짜 응답) — 2026-12-27: 홈 카드 대신 헤더의 작은 칩, 누르면 상세 모달 =====
        open_tab(page, "home")
        page.wait_for_function("document.getElementById('wxChip').innerText.includes('13°')", timeout=15000)
        check(page.locator("#viewHome .wxcard").count() == 0, "홈 날씨: 홈에는 큰 날씨 카드가 없음")
        chip_text = page.locator("#wxChip").inner_text().strip()
        check("⛅" in chip_text and "13°" in chip_text, "헤더 날씨 칩: 아이콘 + 현재 온도 (%s)" % chip_text)
        chip_geo = page.evaluate("""() => {
          const c = document.getElementById('wxChip');
          const cs = getComputedStyle(c);
          const b = c.getBoundingClientRect();
          return { h: b.height, w: b.width, fs: parseFloat(cs.fontSize), topbar: !!c.closest('.topbar') };
        }""")
        check(chip_geo["topbar"] and chip_geo["h"] <= 40 and chip_geo["w"] < 120 and chip_geo["fs"] <= 18,
              "헤더 날씨 칩: 작은 한 줄 (%.0f×%.0fpx · %.1fpx)" % (chip_geo["w"], chip_geo["h"], chip_geo["fs"]))
        page.click("#wxChip")
        page.wait_for_selector("#modal:not([hidden]) .wxdeg", timeout=6000)
        page.wait_for_timeout(200)
        check("양산 물금 날씨" in page.locator("#modalTitle").inner_text(), "날씨 상세: 칩을 누르면 모달")
        check(page.locator("#modal .wxdeg").inner_text().strip() == "13°", "날씨 상세: 기온 표시")
        htext = page.locator("#modal .wxsheet").inner_text()
        check("양산 물금" in htext and "구름 조금" in htext, "날씨 상세: 동네·하늘 상태")
        check("최저 5° · 최고 14°" in htext, "날씨 상세: 최저·최고 한 줄")
        check(page.locator("#modal .wxtile").count() == 5 and page.locator("#modal .wxsun span").count() == 2,
              "날씨 상세: 체감·습도·강수확률·바람·자외선 타일 + 일출일몰")
        check("91%" in htext and "07:11" in htext and "17:19" in htext, "날씨 상세: 세부 수치 표시")
        check("Open-Meteo" in htext, "날씨 상세: 출처 Open-Meteo 표시")
        check("미세먼지" not in htext, "날씨 상세: 미세먼지 항목은 넣지 않음(가짜 값 금지)")
        page.click("#modal .wxtabs button[data-day='1']")
        page.wait_for_timeout(250)
        tmr = page.locator("#modal .wxsheet").inner_text()
        check("최저 4° · 최고 13°" in tmr and "비" in tmr, "날씨 상세: 내일 탭(최저·최고·비)")
        check("내일 예보" in tmr, "날씨 상세: 내일 기준 한 줄")
        page.click("#modal .wxtabs button[data-day='0']")
        page.wait_for_timeout(200)
        page.click("#modal .xbtn[data-act='modal-close']")
        page.wait_for_timeout(200)

        open_tab(page, "weather")
        page.wait_for_selector("#viewWeather .wxgrid", timeout=15000)
        tiles = page.locator("#viewWeather .wxtile .k").all_inner_texts()
        check(tiles == ["체감", "습도", "강수확률", "바람", "자외선"],
              "날씨 화면: 세부 타일은 그대로 둠(%s)" % ", ".join(tiles))
        wtext = page.locator("#viewWeather .wxcard").inner_text()
        wsize = page.evaluate("() => parseFloat(getComputedStyle(document.querySelector('#viewWeather .wxcard .wxminmax')).fontSize)")
        check(wsize >= 18, "날씨 화면: 최저·최고 글씨 %s px" % wsize)
        check("최저 5° · 최고 14°" in wtext, "날씨 화면: 최저·최고 한 줄 그대로")
        check("91%" in wtext and "3.7" in wtext and "3.4" in wtext, "날씨 화면: 타일 값 표시")
        check("07:11" in wtext and "17:19" in wtext, "날씨 화면: 일출·일몰")
        check("Open-Meteo" in wtext, "날씨 화면: 출처 Open-Meteo 표시")
        open_tab(page, "home")
        page.wait_for_timeout(300)

        # ===== 5) 할 일 (담당자별) =====
        open_tab(page, "todos")
        check(page.locator("#viewTodos .ownercard").count() == 3, "할 일: 사람별 카드 3개")
        page.click('#viewTodos [data-act="open-todo-add"][data-owner="park"]')
        page.wait_for_selector("#modal:not([hidden])")
        check(page.input_value('#modal input[name="date"]') == today, "할 일: 날짜 기본값이 오늘")
        page.fill('#modal input[name="text"]', "은행 들르기")
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(300)
        check(page.locator('#viewTodos .checkrow', has_text="은행 들르기").count() == 1, "할 일: 추가")

        # ---- 옛 ‘매일’ 기본값이 예주 할 일(S.todos)로 옮겨졌는지 (새로 시작한 기기) ----
        st_todo = read_state(page)
        mig_yeju = [x for x in (st_todo.get("todos") or []) if x.get("owner") == "yeju"]
        check([x.get("text") for x in mig_yeju] == ["알림장 확인", "숙제 가방에 넣기", "물통 챙기기"],
              "마이그레이션: 새 기기의 매일 3건이 예주 할 일로 (글·순서 그대로 %s)"
              % " / ".join(str(x.get("text")) for x in mig_yeju))
        check(all(x.get("repeat") == "daily" and x.get("date") == ""
                  and str(x.get("id", "")).startswith("todo-daily-") for x in mig_yeju),
              "마이그레이션: 반복은 ‘매일’(daily)·날짜 없음·id 는 todo-daily-")
        check(not ((st_todo.get("yeju") or {}).get("daily") or [])
              and (st_todo.get("yeju") or {}).get("dailyMerged") is True,
              "마이그레이션: 옛 매일 목록은 비우고 옮겼다는 표시를 저장")

        page.click('#viewTodos [data-act="open-todo-add"][data-owner="yeju"]')
        page.wait_for_selector("#modal:not([hidden])")
        page.fill('#modal input[name="text"]', "받아쓰기 연습")
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(300)
        check(page.locator("#viewTodos .ownercard.yeju .checkrow", has_text="받아쓰기 연습").count() == 1,
              "할 일: 담당자를 예주로 골라 추가")

        page.click('#viewTodos [data-act="open-todo-add"][data-owner="mom"]')
        page.wait_for_selector("#modal:not([hidden])")
        page.fill('#modal input[name="text"]', "장보기")
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(300)
        check(page.locator("#viewTodos .ownercard.mom .checkrow", has_text="장보기").count() == 1,
              "할 일: 엄마 몫으로도 추가")

        # ===== 6) 구성원 카드 할 일 ↔ 할 일 탭 (같은 목록·양방향 체크) =====
        open_tab(page, "home")
        park_card = page.locator("#viewHome .mcard.park")
        park_text = park_card.inner_text()
        check("✅ 할 일" in park_text, "구성원 카드: ✅ 할 일 섹션")
        check(park_text.index("✅ 할 일") < park_text.index("💬 전달사항"),
              "구성원 카드: 순서는 할 일 → 전달사항")
        check(park_card.locator(".msect").count() == 2, "구성원 카드: 할 일·전달사항 두 칸")
        check("은행 들르기" in park_text, "구성원 카드: 아빠 할 일이 카드에도 보임")
        check("받아쓰기 연습" not in park_text and "장보기" not in park_text,
              "구성원 카드: 다른 사람 할 일은 안 보임")
        check("1건 남음 · 모두 1건" in park_text, "구성원 카드: 할 일 건수 표시")
        check(park_card.locator('[data-act="open-todo-add"]').count() == 1,
              "구성원 카드: ‘+ 할 일 추가’ 버튼")
        check(park_card.locator('[data-act="open-notice-add"]').count() == 1,
              "구성원 카드: ‘+ 전달사항 추가’ 버튼은 그대로")
        check("💬 전달사항" in park_text and "남긴 전달사항 없음" in park_text,
              "구성원 카드: 전달사항 칸과 빈 상태 문구는 그대로")

        # ② 카드에서 체크 → 할 일 탭도 완료
        park_card.locator(".mrow:not(.notice)", has_text="은행 들르기").locator(".chk").click()
        page.wait_for_timeout(350)
        check(park_card.locator(".mrow.done", has_text="은행 들르기").count() == 1,
              "구성원 카드: 카드에서 체크하면 카드에 완료 표시")
        check("0건 남음 · 모두 1건" in park_card.inner_text(),
              "구성원 카드: 체크하면 남은 건수도 바뀜")
        card_done_css = page.evaluate("""() => {
          const el = document.querySelector('#viewHome .mcard.park .mrow.done .txt');
          if (!el) return null;
          const cs = getComputedStyle(el);
          return { deco: cs.textDecorationLine, color: cs.color };
        }""")
        open_tab(page, "todos")
        check(page.locator("#viewTodos .ownercard.park .checkrow.done", has_text="은행 들르기").count() == 1,
              "할 일 탭: 카드에서 체크한 것이 완료로 보임")
        todo_done_css = page.evaluate("""() => {
          const el = document.querySelector('#viewTodos .ownercard.park .checkrow.done .txt');
          if (!el) return null;
          const cs = getComputedStyle(el);
          return { deco: cs.textDecorationLine, color: cs.color };
        }""")
        check(card_done_css is not None and card_done_css == todo_done_css
              and card_done_css.get("deco") == "line-through",
              "구성원 카드: 완료 모양(취소선·흐린 글씨)이 할 일 탭과 같음 (%s / %s)"
              % (json.dumps(card_done_css, ensure_ascii=False), json.dumps(todo_done_css, ensure_ascii=False)))

        # ③ 할 일 탭에서 해제 → 카드도 해제 (양방향)
        page.locator("#viewTodos .ownercard.park .checkrow", has_text="은행 들르기").locator(".chk").click()
        page.wait_for_timeout(350)
        check(page.locator("#viewTodos .ownercard.park .checkrow.done", has_text="은행 들르기").count() == 0,
              "할 일 탭: 다시 누르면 해제")
        open_tab(page, "home")
        page.wait_for_timeout(250)
        check(page.locator("#viewHome .mcard.park .mrow.done", has_text="은행 들르기").count() == 0
              and page.locator("#viewHome .mcard.park .mrow", has_text="은행 들르기").count() == 1,
              "구성원 카드: 할 일 탭에서 해제하면 카드도 해제")

        # ④ 카드의 ‘+ 할 일 추가’ — 담당자가 그 사람으로 미리 선택
        page.locator('#viewHome .mcard.park [data-act="open-todo-add"]').click()
        page.wait_for_selector("#modal:not([hidden])")
        check(page.input_value('#modal input[name="owner"]') == "park", "구성원 카드: 추가 창 담당자 기본값 아빠")
        check("on" in (page.get_attribute('#modal .ownertype [data-owner="park"]', 'class') or ''),
              "구성원 카드: 추가 창에서 아빠 버튼이 선택돼 있음")
        page.fill('#modal input[name="text"]', "차 검사 예약")
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(350)
        park_text = page.locator("#viewHome .mcard.park").inner_text()
        check("차 검사 예약" in park_text, "구성원 카드: 카드에서 추가한 할 일이 카드에 보임")
        open_tab(page, "todos")
        check(page.locator("#viewTodos .ownercard.park .checkrow", has_text="차 검사 예약").count() == 1,
              "할 일 탭: 카드에서 추가한 할 일도 함께 보임")
        check(page.locator("#viewTodos .ownercard.mom .checkrow", has_text="차 검사 예약").count() == 0,
              "할 일 탭: 다른 사람 카드에는 안 들어감")

        # ⑤ 세 사람 카드 모두 할 일·전달사항 두 칸 (사람별로 따로)
        open_tab(page, "home")
        card_shapes = {}
        expect_rows = {"park": 2, "mom": 1, "yeju": 4}   # 은행 들르기·차 검사 예약 / 장보기 / 받아쓰기 연습 + 옮겨 온 매일 3건
        for key in ("park", "mom", "yeju"):
            page.click("#viewHome .mtab.%s" % key)
            page.wait_for_timeout(250)
            c = page.locator("#viewHome .mcard")
            t = c.inner_text()
            card_shapes[key] = {
                "notice": "💬 전달사항" in t, "todo": ("✅ 할 일" in t),
                "rows": c.locator(".mrow:not(.notice)").count(),
                "addtodo": c.locator('[data-act="open-todo-add"]').count(),
                "addnotice": c.locator('[data-act="open-notice-add"]').count()
            }
        check(all(v["notice"] and v["todo"] and v["rows"] == expect_rows[k] and v["addtodo"] == 1
                  and v["addnotice"] == 1 for k, v in card_shapes.items()),
              "구성원 카드: 세 사람 모두 할 일·전달사항 (%s)" % json.dumps(card_shapes, ensure_ascii=False))
        page.click("#viewHome .mtab.park")
        page.wait_for_timeout(250)

        # 할 일 탭에도 같은 목록이 그대로
        open_tab(page, "todos")
        check(page.locator("#viewTodos .ownercard.park .checkrow", has_text="은행 들르기").count() == 1,
              "할 일 탭: 아빠 할 일은 그대로 있음")
        check(page.locator("#viewTodos .ownercard.yeju .checkrow", has_text="받아쓰기 연습").count() == 1,
              "할 일 탭: 예주 할 일도 그대로")

        # 탭을 바꾼 뒤 할 일을 더해도 그 사람 탭이 그대로
        open_tab(page, "home")
        page.click("#viewHome .mtab.mom")
        page.wait_for_timeout(250)
        mom_was = page.locator("#viewHome .mtab.mom small").inner_text()
        open_tab(page, "todos")
        page.click('#viewTodos [data-act="open-todo-add"][data-owner="mom"]')
        page.wait_for_selector("#modal:not([hidden])")
        page.fill('#modal input[name="text"]', "엄마 약속 잡기")
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(300)
        open_tab(page, "home")
        mom_now = page.locator("#viewHome .mtab.mom small").inner_text()
        check(page.locator("#viewHome .mcard").get_attribute("class") == "mcard mom",
              "구성원 카드: 할 일을 더해도 고른 탭(엄마) 유지")
        check(mom_was != mom_now, "구성원 탭: 할 일을 더하면 남은 건수도 바뀜 (%s → %s)" % (mom_was, mom_now))
        page.click("#viewHome .mtab.park")
        page.wait_for_timeout(250)

        # ===== 7) 가정통신문 (하단 탭에는 없고 넓은 화면 왼쪽 메뉴에서 엽니다) =====
        check(page.locator('#tabbar button[data-tab="more"]').count() == 0, "폰: 하단 탭에서 더보기 버튼을 뺌")
        check(page.locator('#sidebar button[data-tab="letters"]').count() == 1,
              "넓은 화면 메뉴: 가정통신문 항목 유지")
        open_tab(page, "letters")
        page.wait_for_selector("#viewLetters .sectionhead")
        check(page.locator("#viewLetters .empty", has_text="아직 가정통신문이 없어요").count() == 1,
              "가정통신문: 빈 상태 안내")
        page.click('[data-act="open-letter-add"]')
        page.wait_for_selector("#modal:not([hidden])")
        check(page.locator('#modal input[name="photo"]').get_attribute("multiple") is not None,
              "가정통신문: 사진 파일 선택이 여러 장(multiple)")
        check("여러 장" in page.locator('#modal input[name="photo"]').evaluate("el => el.closest('.field').innerText"),
              "가정통신문: ‘여러 장을 한 번에’ 안내")
        page.fill('#modal input[name="title"]', "12월 현장학습 안내")
        page.fill('#modal textarea[name="items"]', "현장학습 동의서\n도시락\n물")
        page.set_input_files('#modal input[name="photo"]', photo_paths)
        page.click('#modal button[type="submit"]')
        page.wait_for_selector("#viewLetters .lcard", timeout=60000)
        page.wait_for_timeout(800)
        check(page.locator("#viewLetters .lcard").count() == 1, "가정통신문: 사진과 함께 추가")
        check(page.locator("#viewLetters .ltitle", has_text="12월 현장학습 안내").count() == 1, "가정통신문: 제목 표시")
        check(page.locator("#viewLetters .litem").count() == 3, "가정통신문: 챙길 것 3줄")
        page.wait_for_selector("#viewLetters .letterthumb img", timeout=30000)
        page.wait_for_function("() => document.querySelectorAll('#viewLetters .letterthumb img').length === 2", timeout=30000)
        check(page.locator("#viewLetters .letterthumb").count() == 2, "가정통신문: 고른 사진 2장이 모두 썸네일")
        check(page.locator("#viewLetters .letterthumbs.n2").count() == 1, "가정통신문: 여러 장은 2열 썸네일")

        rows = page.evaluate("""() => new Promise((resolve) => {
          const req = indexedDB.open('dj-family-photos', 1);
          req.onsuccess = () => {
            const db = req.result;
            const g = db.transaction('photos', 'readonly').objectStore('photos').getAll();
            g.onsuccess = () => resolve(g.result.map((r) => ({
              id: r.id, kind: r.kind || '', caption: r.caption || '', w: r.w, h: r.h,
              bytes: r.bytes, type: (r.blob && r.blob.type) || ''
            })));
            g.onerror = () => resolve([]);
          };
          req.onerror = () => resolve([]);
        })""")
        letter_rows = [r for r in rows if r["kind"] == "letter"]
        check(len(letter_rows) == 2, "가정통신문 사진: 2장 모두 별도 종류(kind=letter)로 저장 (%d장)" % len(letter_rows))
        check(bool(letter_rows) and all(r["caption"].startswith("가정통신문_") for r in letter_rows),
              "가정통신문 사진: 설명이 ‘가정통신문_…’")
        check(bool(letter_rows) and all(max(r["w"], r["h"]) == 1080 for r in letter_rows),
              "가정통신문 사진: 모두 긴 변 1080px 로 축소")
        letter_ids = page.evaluate("""() => {
            const st = JSON.parse(localStorage.getItem('dj-family-v1') || '{}');
            const l = (st.letters || [])[0] || {};
            return { ids: l.photoIds || [], first: l.photoId || '' };
        }""")
        check(len(letter_ids["ids"]) == 2 and len(set(letter_ids["ids"])) == 2,
              "가정통신문: photoIds 에 2장 기록")
        check(letter_ids["first"] == letter_ids["ids"][0], "가정통신문: 예전 항목용 photoId 도 함께 남김")

        if args.shots == "1":
            page.screenshot(path=os.path.join(OUT, "family_letter_multi_390.png"), full_page=True)
            print("스크린샷:", os.path.join(OUT, "family_letter_multi_390.png"))

        page.locator("#viewLetters .litem", has_text="도시락").locator(".chk").click()
        page.wait_for_timeout(250)
        check(page.locator("#viewLetters .litem.done", has_text="도시락").count() == 1, "가정통신문: 준비물 체크")
        check("2개 남음" in page.locator("#viewLetters .lcard").inner_text(), "가정통신문: 남은 개수 표시")

        page.fill('#viewLetters form[data-form="add-letter-item"] input[name="text"]', "실내화")
        page.click('#viewLetters form[data-form="add-letter-item"] button[type="submit"]')
        page.wait_for_timeout(300)
        check(page.locator("#viewLetters .litem", has_text="실내화").count() == 1, "가정통신문: 항목 나중에 추가")

        # ===== 7-1) 💬 전달사항 (사람별 — 홈 구성원 카드) =====
        open_tab(page, "home")
        page.click("#viewHome .mtab.park")
        page.wait_for_timeout(250)
        page.click('#viewHome [data-act="open-notice-add"][data-owner="park"]')
        page.wait_for_selector("#modal:not([hidden])")
        check(page.locator('#modal input[name="owner"]').input_value() == "park",
              "전달사항: 기본 대상은 지금 보는 사람(아빠)")
        page.fill('#modal input[name="text"]', "퇴근길에 우유 사 오기")
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(300)
        park_card = page.locator("#viewHome .mcard")
        check(page.locator("#viewHome .mcard.park .mrow.notice", has_text="퇴근길에 우유 사 오기").count() == 1,
              "전달사항: 아빠 카드에 바로 표시")
        check(park_card.get_attribute("class") == "mcard park", "전달사항: 추가해도 보던 사람 탭 유지")
        check("남은 1건" in park_card.inner_text(), "전달사항: 건수 표시(남은 1건)")

        page.click("#viewHome .mtab.mom")
        page.wait_for_timeout(300)
        mom_text = page.locator("#viewHome .mcard").inner_text()
        check("퇴근길에 우유 사 오기" not in mom_text, "전달사항: 엄마 탭에는 아빠 것 안 보임")
        check("남긴 전달사항 없음" in mom_text, "전달사항: 사람별로 따로 (엄마는 빈 상태)")

        page.click('#viewHome [data-act="open-notice-add"]')
        page.wait_for_selector("#modal:not([hidden])")
        check(page.locator('#modal input[name="owner"]').input_value() == "mom",
              "전달사항: 엄마 탭에서 기본 대상은 엄마")
        page.fill('#modal input[name="text"]', "주말 장보기 목록 확인")
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(300)
        check(page.locator("#viewHome .mcard.mom .mrow.notice", has_text="주말 장보기 목록 확인").count() == 1,
              "전달사항: 엄마 카드에 표시")
        mom_now = page.locator("#viewHome .mcard").inner_text()
        check("퇴근길에 우유 사 오기" not in mom_now, "전달사항: 엄마 카드에 아빠 것이 섞이지 않음")

        page.click("#viewHome .mtab.yeju")
        page.wait_for_timeout(300)
        for msg in ("받아쓰기 노트 챙기기", "현장학습 동의서 제출", "물통 빨리 씻기"):
            page.click('#viewHome [data-act="open-notice-add"]')
            page.wait_for_selector("#modal:not([hidden])")
            page.fill('#modal input[name="text"]', msg)
            page.click('#modal button[type="submit"]')
            page.wait_for_timeout(250)
        yeju_card = page.locator("#viewHome .mcard.yeju")
        check(yeju_card.locator(".mrow.notice").count() == 3, "전달사항: 접지 않고 3건 모두 보임(%d줄)"
              % yeju_card.locator(".mrow.notice").count())
        check(yeju_card.locator('[data-act="notice-more"]').count() == 0, "전달사항: 더 보기 버튼 없음")

        page.locator("#viewHome .mcard.yeju .mrow.notice", has_text="현장학습 동의서 제출").locator(".chk").click()
        page.wait_for_timeout(250)
        done_color = page.evaluate("""() => {
          const el = document.querySelector('.mcard.yeju .mrow.notice.done .chk');
          return el ? getComputedStyle(el).backgroundColor : '';
        }""")
        check(page.locator("#viewHome .mcard.yeju .mrow.notice.done", has_text="현장학습 동의서 제출").count() == 1,
              "전달사항: 체크하면 확인 완료 표시")
        check(done_color == "rgb(63, 166, 63)", "전달사항: 예주 체크박스가 예주 색(초록) (%s)" % done_color)
        check("남은 2건" in page.locator("#viewHome .mcard.yeju").inner_text(), "전달사항: 확인하면 남은 건수 줄어듦")

        page.locator("#viewHome .mcard.yeju .mrow.notice", has_text="물통 빨리 씻기").locator(".xbtn").click()
        page.wait_for_timeout(300)
        check(page.locator("#viewHome .mcard.yeju .mrow.notice", has_text="물통 빨리 씻기").count() == 0,
              "전달사항: 삭제")

        page.click("#viewHome .mtab.park")
        page.wait_for_timeout(300)
        park_text = page.locator("#viewHome .mcard").inner_text()
        check("퇴근길에 우유 사 오기" in park_text, "전달사항: 다른 사람 카드를 건드려도 아빠 것은 그대로")
        check("현장학습 동의서 제출" not in park_text, "전달사항: 사람별로 완전히 분리")

        # ============ 홈 예주 오늘 — 오늘 할 일(할 일 탭과 한 목록) ============
        jctx = clock_ctx(browser, "2026-12-02T09:00:00+09:00")
        jpage = jctx.new_page()
        jerrors = []
        jpage.on("console", lambda m: jerrors.append(m.text) if m.type == "error" else None)
        jpage.on("pageerror", lambda e: jerrors.append("pageerror: " + str(e)))
        jpage.on("dialog", lambda d: d.accept())
        jpage.goto(url, wait_until="load")
        jpage.wait_for_selector("#viewHome .dash", timeout=15000)
        # 옛 저장값 그대로 넣기 — 예주 탭 ‘매일’ 목록(2건)과 날짜별 체크
        jpage.evaluate("""() => {
          const st = JSON.parse(localStorage.getItem('dj-family-v1') || '{}');
          st.yeju = st.yeju || {};
          st.todos = [];
          st.todoDone = {};
          st.yeju.daily = [{ id: 'jd1', text: '일기 쓰기' }, { id: 'jd2', text: '피아노 연습 30분' }];
          st.yeju.dailyDone = { '2026-12-02': { jd1: true }, '2026-12-01': { jd2: true } };
          delete st.yeju.dailyMerged;
          localStorage.setItem('dj-family-v1', JSON.stringify(st));
        }""")
        jpage.reload(wait_until="load")
        jpage.wait_for_selector("#viewHome .dash", timeout=15000)
        jpage.wait_for_timeout(800)

        def home_yeju_items():
            return jpage.evaluate("""() => {
              const c = document.querySelector('#viewHome .yejucard');
              const row = c.querySelector('.ytorow');
              return {
                labels: Array.from(c.querySelectorAll('.yejubox > .yrow .k')).map((e) => e.textContent.trim()),
                items: row ? Array.from(row.querySelectorAll('.mrow')).map((m) => {
                  const b = m.querySelector('.chk');
                  const t = m.querySelector('.txt');
                  const badge = m.querySelector('.badge');
                  return { id: b.dataset.id, act: b.dataset.act,
                           text: (t.firstChild ? t.firstChild.textContent : t.textContent).trim(),
                           badge: badge ? badge.textContent.trim() : '',
                           on: b.classList.contains('on'), pressed: b.getAttribute('aria-pressed') };
                }) : []
              };
            }""")

        jh = home_yeju_items()
        check([i["text"] for i in jh["items"]] == ["피아노 연습 30분", "일기 쓰기"],
              "예주 할 일: 옛 매일 목록 2건이 글 그대로 홈에 (미완료 먼저 — 할 일 탭과 같은 순서) (%s)"
              % " / ".join(i["text"] for i in jh["items"]))
        check(sorted(i["id"] for i in jh["items"]) == ["todo-daily-jd1", "todo-daily-jd2"],
              "예주 할 일: 옮긴 항목 id 는 todo-daily- + 옛 id")
        check(all(i["act"] == "toggle-todo" for i in jh["items"]),
              "예주 할 일: 홈 체크도 할 일 탭과 같은 toggle-todo")
        check(all(i["badge"] == "매일" for i in jh["items"]),
              "예주 할 일: 반복 배지 ‘매일’로 보임 (요일 다중 선택과 충돌 없음)")
        jd = {i["id"]: i for i in jh["items"]}
        check(jd["todo-daily-jd1"]["on"] and jd["todo-daily-jd1"]["pressed"] == "true",
              "예주 할 일: 오늘 체크(dailyDone[오늘])가 그대로 옮겨져 체크된 모양")
        check(not jd["todo-daily-jd2"]["on"], "예주 할 일: 어제만 한 항목은 오늘 미완료")

        # 저장값 — S.todos 하나로 옮겨지고 옛 목록은 비워짐
        js0 = read_state(jpage)
        mig = [x for x in (js0.get("todos") or []) if x.get("owner") == "yeju"]
        check([x.get("text") for x in mig] == ["일기 쓰기", "피아노 연습 30분"]
              and all(x.get("repeat") == "daily" and x.get("date") == "" and x.get("done") is False for x in mig),
              "예주 할 일: S.todos 에 owner yeju·repeat daily·날짜 없음으로 저장")
        check(((js0.get("todoDone") or {}).get("2026-12-02") or {}).get("todo-daily-jd1") is True,
              "예주 할 일: 오늘 체크가 todoDone[오늘] 로 옮겨짐")
        check(((js0.get("todoDone") or {}).get("2026-12-01") or {}).get("todo-daily-jd2") is True,
              "예주 할 일: 다른 날짜 체크도 옛 id 그대로 옮겨짐")
        check(((js0.get("yeju") or {}).get("daily") or []) == []
              and ((js0.get("yeju") or {}).get("dailyDone") or {}) == {}
              and (js0.get("yeju") or {}).get("dailyMerged") is True,
              "예주 할 일: 옛 daily·dailyDone 은 비우고 옮긴 표시(dailyMerged)를 저장")

        # 여러 번 열어도 중복 생성 없음(idempotent)
        for _ in range(2):
            jpage.reload(wait_until="load")
            jpage.wait_for_selector("#viewHome .dash", timeout=15000)
            jpage.wait_for_timeout(500)
        js1 = read_state(jpage, 500)
        check(len([x for x in (js1.get("todos") or []) if x.get("owner") == "yeju"]) == 2,
              "예주 할 일: 다시 열어도 중복 없이 2건 그대로")

        # 글씨·체크 크기(지난 요청 유지) — 다른 줄(준비물·숙제)은 그대로
        jw = jpage.evaluate("""() => {
          const m = document.querySelector('#viewHome .yejucard .ytorow .mrow');
          const t = m.querySelector('.txt');
          const cs = getComputedStyle(t);
          const chk = m.querySelector('.chk');
          const plain = document.querySelector('#viewHome .yejucard .yejubox .yrow:not(.ytorow) .v');
          return { fs: parseFloat(cs.fontSize), fw: cs.fontWeight, clip: cs.textOverflow, white: cs.whiteSpace,
                   chkW: chk.getBoundingClientRect().width,
                   plainFs: plain ? parseFloat(getComputedStyle(plain).fontSize) : 0,
                   over: m.scrollWidth > m.clientWidth };
        }""")
        check(jw["fs"] >= 17 and int(jw["fw"]) >= 700 and jw["chkW"] >= 20,
              "예주 할 일: 글씨 %spx·굵기 %s·체크 %spx 로 크게" % (jw["fs"], jw["fw"], jw["chkW"]))
        check(jw["plainFs"] == 17, "예주 할 일: 다른 줄(준비물·숙제) 글씨는 그대로 (%spx)" % jw["plainFs"])
        check(jw["clip"] == "clip" and jw["white"] == "normal" and not jw["over"],
              "예주 할 일: 긴 글은 줄바꿈, 390px 카드 안에서 넘치지 않음")

        # 완료 표시 모양이 할 일 탭과 같음(같은 .chk — 크기·모서리·색)
        def chk_shape(sel):
            return jpage.evaluate("""(sel) => {
              const b = document.querySelector(sel);
              if (!b) return null;
              const cs = getComputedStyle(b);
              return { w: cs.width, h: cs.height, radius: cs.borderTopLeftRadius,
                       border: cs.borderTopWidth, font: cs.fontSize };
            }""", sel)

        # 홈에서 체크를 누르면 오늘 체크(todoDone[오늘])가 바뀜
        jpage.locator('#viewHome .yejucard .mrow', has_text="피아노 연습 30분").locator(".chk").click()
        jpage.wait_for_timeout(400)
        js2 = read_state(jpage)
        check(((js2.get("todoDone") or {}).get("2026-12-02") or {}).get("todo-daily-jd2") is True,
              "예주 할 일: 홈에서 누르면 오늘 체크가 켜짐")
        check(((js2.get("todoDone") or {}).get("2026-12-01") or {}).get("todo-daily-jd2") is True,
              "예주 할 일: 다른 날짜 체크는 건드리지 않음")
        check(jpage.locator('#viewHome .yejucard .mrow.done', has_text="피아노 연습 30분").count() == 1,
              "예주 할 일: 누르면 바로 완료 모양")
        home_shape = chk_shape('#viewHome .yejucard .mrow.done .chk')

        # 할 일 탭 예주 카드 — 같은 체크, 거기서 눌러도 홈이 함께 바뀜
        open_tab(jpage, "todos")
        jpage.wait_for_timeout(300)
        check(jpage.locator('#viewTodos .ownercard.yeju .checkrow.done', has_text="피아노 연습 30분").count() == 1,
              "예주 할 일: 할 일 탭 예주 카드에도 같은 체크")
        tab_shape = chk_shape('#viewTodos .ownercard.yeju .checkrow.done .chk')
        check(home_shape is not None and home_shape == tab_shape,
              "예주 할 일: 완료 체크 모양이 할 일 탭과 같음 (%s / %s)"
              % (json.dumps(home_shape, ensure_ascii=False), json.dumps(tab_shape, ensure_ascii=False)))
        jpage.locator('#viewTodos .ownercard.yeju .checkrow', has_text="일기 쓰기").locator(".chk").click()
        jpage.wait_for_timeout(400)
        check(jpage.locator('#viewTodos .ownercard.yeju .checkrow.done', has_text="일기 쓰기").count() == 0,
              "예주 할 일: 할 일 탭에서 끄면 그 탭도 미완료")
        open_tab(jpage, "home")
        jpage.wait_for_timeout(250)
        check(jpage.locator('#viewHome .yejucard .mrow', has_text="일기 쓰기").locator(".chk.on").count() == 0,
              "예주 할 일: 할 일 탭에서 끄면 홈도 바로 미완료")

        # 시간표 탭 ‘할 일’ — 같은 목록·같은 체크, 추가도 여기서
        open_tab(jpage, "yeju")
        jpage.wait_for_timeout(250)
        jsub = [" ".join(t.split()) for t in jpage.locator("#viewYeju .subnav button").all_inner_texts()]
        check(jsub == ["시간표", "학원", "숙제", "할 일", "준비물"],
              "예주 탭: 하위 탭 ‘매일’이 ‘할 일’로 바뀜 (%s)" % " / ".join(jsub))
        jpage.click('[data-act="yeju-tab"][data-key="todo"]')
        jpage.wait_for_timeout(300)
        yrows = jpage.evaluate("""() => Array.from(document.querySelectorAll('#viewYeju .todolistcard .checkrow')).map((r) => ({
            id: r.querySelector('.chk').dataset.id,
            text: (r.querySelector('.txt').firstChild || {textContent: ''}).textContent.trim(),
            act: r.querySelector('.chk').dataset.act,
            on: r.querySelector('.chk').classList.contains('on') }))""")
        check([r["id"] for r in yrows] == ["todo-daily-jd1", "todo-daily-jd2"],
              "예주 탭 할 일: 할 일 탭과 같은 목록·순서")
        check(all(r["act"] == "toggle-todo" for r in yrows) and [r["on"] for r in yrows] == [False, True],
              "예주 탭 할 일: 같은 toggle-todo·같은 체크 표시")
        check(jpage.locator('#viewYeju [data-act="daily-next"], #viewYeju [data-act="daily-prev"],'
                           ' #viewYeju form[data-form="add-daily"], #viewYeju .dailyedit').count() == 0,
              "예주 탭 할 일: 옛 날짜 넘김·매일 추가 폼·글자 고치기는 없앰")
        jpage.locator('#viewYeju .checkrow', has_text="일기 쓰기").locator(".chk").click()
        jpage.wait_for_timeout(400)
        check(jpage.locator('#viewYeju .checkrow.done', has_text="일기 쓰기").count() == 1,
              "예주 탭 할 일: 여기서 누르면 바로 체크")
        open_tab(jpage, "home")
        jpage.wait_for_timeout(250)
        check(jpage.locator('#viewHome .yejucard .mrow.done', has_text="일기 쓰기").count() == 1,
              "예주 할 일: 예주 탭에서 켜면 홈에도 바로 반영")

        # ‘+ 할 일 추가’ — 담당자 예주로 열리고, 추가하면 세 화면 모두에
        open_tab(jpage, "yeju")
        jpage.click('[data-act="yeju-tab"][data-key="todo"]')
        jpage.wait_for_timeout(250)
        jpage.click('#viewYeju [data-act="open-todo-add"][data-owner="yeju"]')
        jpage.wait_for_selector("#modal:not([hidden])")
        check(jpage.input_value('#modal input[name="owner"]') == "yeju",
              "예주 탭 할 일: 추가 창 담당자 기본값이 예주")
        jpage.fill('#modal input[name="text"]', "수학 익힘 채점")
        jpage.click('#modal button[type="submit"]')
        jpage.wait_for_timeout(400)
        check(jpage.locator('#viewYeju .checkrow', has_text="수학 익힘 채점").count() == 1,
              "예주 탭 할 일: 추가한 할 일이 보임")
        open_tab(jpage, "home")
        jpage.wait_for_timeout(250)
        check(jpage.locator('#viewHome .yejucard .mrow', has_text="수학 익힘 채점").count() == 1,
              "예주 할 일: 예주 탭에서 추가한 할 일이 홈에도")
        open_tab(jpage, "todos")
        jpage.wait_for_timeout(250)
        check(jpage.locator('#viewTodos .ownercard.yeju .checkrow', has_text="수학 익힘 채점").count() == 1,
              "예주 할 일: 할 일 탭 예주 카드에도")
        if args.shots == "1":
            open_tab(jpage, "home")
            jpage.wait_for_timeout(250)
            shot = os.path.join(OUT, "family_home_yeju_todo_390.png")
            jpage.locator("#viewHome .yejucard").screenshot(path=shot)
            print("스크린샷:", shot)

        # 지운 항목은 다시 열어도 살아나지 않음(마이그레이션 반복 방지)
        jpage.evaluate("""() => {
          const st = JSON.parse(localStorage.getItem('dj-family-v1') || '{}');
          st.todos = (st.todos || []).filter((x) => x.id !== 'todo-daily-jd2');
          localStorage.setItem('dj-family-v1', JSON.stringify(st));
        }""")
        jpage.evaluate("() => { try { history.replaceState(null, '', '#home'); } catch (e) {} }")
        jpage.reload(wait_until="load")
        jpage.wait_for_selector("#viewHome .dash", timeout=15000)
        jpage.wait_for_timeout(700)
        check(jpage.locator('#viewHome .yejucard .mrow', has_text="피아노 연습 30분").count() == 0,
              "예주 할 일: 지운 항목은 다시 열어도 살아나지 않음")

        # 예주 할 일이 하나도 없으면 할 일 줄 자체가 없음
        jpage.evaluate("""() => {
          const st = JSON.parse(localStorage.getItem('dj-family-v1') || '{}');
          st.todos = (st.todos || []).filter((x) => x.owner !== 'yeju');
          localStorage.setItem('dj-family-v1', JSON.stringify(st));
        }""")
        jpage.evaluate("() => { try { history.replaceState(null, '', '#home'); } catch (e) {} }")
        jpage.reload(wait_until="load")
        jpage.wait_for_selector("#viewHome .dash", timeout=15000)
        jpage.wait_for_timeout(700)
        jempty = jpage.evaluate("""() => {
          const c = document.querySelector('#viewHome .yejucard');
          return { row: c.querySelectorAll('.ytorow').length, todo: c.querySelectorAll('.ytorow .mrow').length,
                   labels: Array.from(c.querySelectorAll('.yejubox > .yrow .k')).map((e) => e.textContent.trim()) };
        }""")
        check(jempty["row"] == 0 and jempty["todo"] == 0, "예주 할 일: 목록이 비면 줄 없음")
        check("할 일" not in jempty["labels"], "예주 할 일: 빈 줄을 만들지 않음 (%s)" % " / ".join(jempty["labels"]))
        check(jempty["labels"][:2] == ["준비물", "숙제"], "예주 할 일: 비어도 준비물·숙제는 그대로")
        check(len(jerrors) == 0, "예주 할 일: 콘솔 오류 0건"
              + ("" if not jerrors else " → " + json.dumps(jerrors[:3], ensure_ascii=False)))
        jctx.close()

        # ============ 전달사항 글자 고치기 (홈 카드 · 메모 둘 다) ============
        nctx = clock_ctx(browser, "2026-12-02T09:00:00+09:00")
        npage = nctx.new_page()
        nerrors = []
        npage.on("console", lambda m: nerrors.append(m.text) if m.type == "error" else None)
        npage.on("pageerror", lambda e: nerrors.append("pageerror: " + str(e)))
        npage.on("dialog", lambda d: d.accept())
        npage.goto(url, wait_until="load")
        npage.wait_for_selector("#viewHome .dash", timeout=15000)
        npage.evaluate("""() => {
          const st = JSON.parse(localStorage.getItem('dj-family-v1') || '{}');
          st.notices = [
            { id: 'nn1', owner: 'park', text: '퇴근길에 우유 사 오기', done: false,
              createdAt: '2026-12-01T00:30:00.000Z' },
            { id: 'nn2', owner: 'mom', text: '김치 담글 재료 사기', done: true,
              createdAt: '2026-12-01T00:10:00.000Z' }
          ];
          localStorage.setItem('dj-family-v1', JSON.stringify(st));
        }""")
        npage.reload(wait_until="load")
        npage.wait_for_selector("#viewHome .dash", timeout=15000)
        npage.wait_for_timeout(700)

        # ① 홈 카드: 글자를 누르면 수정 창 + 지금 값
        ncard = npage.locator("#viewHome .mcard.park")
        check(ncard.locator('.mrow.notice .noticeedit').count() == 1,
              "전달사항 고치기: 카드 글자가 누를 수 있는 버튼")
        check(ncard.locator('.mrow.notice .noticeedit .editpencil').count() == 1,
              "전달사항 고치기: 작은 연필 표시")
        nid = ncard.locator('.mrow.notice .noticeedit').get_attribute("data-id")
        ncard.locator('.mrow.notice .noticeedit').click()
        npage.wait_for_selector("#modal:not([hidden])")
        check(npage.locator("#modalTitle").inner_text().strip() == "전달사항 고치기",
              "전달사항 고치기: 창 제목 ‘전달사항 고치기’")
        check(npage.input_value('#modal textarea[name="text"]') == "퇴근길에 우유 사 오기",
              "전달사항 고치기: 지금 글자가 채워져 있음")

        # ② 저장하면 text 만 바뀌고 owner·done·id 유지
        npage.fill('#modal textarea[name="text"]', "퇴근길에 우유 두 개 사 오기")
        npage.click('#modal button[type="submit"]')
        npage.wait_for_timeout(450)
        check(npage.locator("#modal").is_hidden(), "전달사항 고치기: 저장하면 창이 닫힘")
        check(npage.locator('#viewHome .mcard.park .mrow.notice', has_text="퇴근길에 우유 두 개 사 오기").count() == 1,
              "전달사항 고치기: 홈 카드에 바뀐 글자")
        nstate = read_state(npage)
        nitem = [n for n in (nstate.get("notices") or []) if n.get("id") == nid][0]
        check(nitem.get("text") == "퇴근길에 우유 두 개 사 오기", "전달사항 고치기: 저장값 text 만 바뀜")
        check(nitem.get("owner") == "park" and nitem.get("done") is False
              and nitem.get("createdAt") == "2026-12-01T00:30:00.000Z" and nitem.get("id") == nid,
              "전달사항 고치기: 받는 사람·확인·남긴 시각·id 그대로")

        # ④ 빈 값은 저장하지 않음
        nmessages = []
        npage.on("dialog", lambda d: nmessages.append(d.message))
        npage.locator('#viewHome .mcard.park .mrow.notice .noticeedit').click()
        npage.wait_for_selector("#modal:not([hidden])")
        npage.fill('#modal textarea[name="text"]', "   ")
        npage.click('#modal button[type="submit"]')
        npage.wait_for_timeout(400)
        check(any("전달사항" in m for m in nmessages), "전달사항 고치기: 빈 값이면 경고")
        check(not npage.locator("#modal").is_hidden(), "전달사항 고치기: 빈 값은 창을 닫지 않음")
        check([n for n in (read_state(npage).get("notices") or []) if n.get("id") == nid][0].get("text")
              == "퇴근길에 우유 두 개 사 오기", "전달사항 고치기: 빈 값은 저장 안 됨")
        npage.keyboard.press("Escape")
        npage.wait_for_timeout(250)

        # ③ 메모(더보기) 화면에서도 같은 수정
        open_tab(npage, "memo")
        check(npage.locator("#viewMemo .note .noticeedit").count() == 2, "메모: 전달사항 글자가 고치기 버튼")
        npage.locator("#viewMemo .note .noticeedit", has_text="퇴근길에 우유 두 개 사 오기").click()
        npage.wait_for_selector("#modal:not([hidden])")
        check(npage.input_value('#modal textarea[name="text"]') == "퇴근길에 우유 두 개 사 오기",
              "메모: 수정 창에 지금 글자")
        npage.fill('#modal textarea[name="text"]', "퇴근길에 우유랑 두부 사 오기")
        npage.click('#modal button[type="submit"]')
        npage.wait_for_timeout(450)
        check(npage.locator("#viewMemo .note .noticeedit", has_text="퇴근길에 우유랑 두부 사 오기").count() == 1,
              "메모: 고친 글자가 그대로 보임")
        open_tab(npage, "home")
        check(npage.locator('#viewHome .mcard.park .mrow.notice', has_text="퇴근길에 우유랑 두부 사 오기").count() == 1,
              "메모에서 고친 글자가 홈 카드에도")
        if args.shots == "1":
            npage.locator('#viewHome .mcard.park .mrow.notice .noticeedit').click()
            npage.wait_for_selector("#modal:not([hidden])")
            npage.wait_for_timeout(350)
            npage.screenshot(path=os.path.join(OUT, "family_notice_edit_390.png"))
            print("스크린샷:", os.path.join(OUT, "family_notice_edit_390.png"))
            npage.keyboard.press("Escape")
            npage.wait_for_timeout(200)
        check(len(nerrors) == 0, "전달사항 고치기: 콘솔 오류 0건"
              + ("" if not nerrors else " → " + json.dumps(nerrors[:3], ensure_ascii=False)))
        nctx.close()

        # ===== 8) 일정 탭이 빠지고 그 자리에 한자 탭 =====
        check(page.locator('#tabbar button[data-tab="events"]').count() == 0, "폰: 하단 탭에서 일정 버튼 제거")
        check(page.locator('#sidebar button[data-tab="events"]').count() == 0, "사이드바에서 일정 버튼 제거")
        open_tab(page, "hanja")
        page.wait_for_selector("#viewHanja .hjcard")
        check(page.locator("#viewHanja .hjtoday").inner_text().strip() != "", "한자: 오늘 날짜 표시")
        hanja_info = page.evaluate("""() => {
          const card = document.querySelector('#viewHanja .hjcard');
          return {
            char: card.querySelector('.hjchar').textContent.trim(),
            read: Array.from(card.querySelectorAll('.hjread b')).map((b) => b.textContent.trim()).join(' '),
            sameRead: !!card.querySelector('.hjread .hjsame'),
            words: Array.from(card.querySelectorAll('.hjword')).map((w) => w.textContent.trim()),
            charSize: parseFloat(getComputedStyle(card.querySelector('.hjchar')).fontSize),
            btn: card.querySelector('.hjcheck').textContent.trim()
          };
        }""")
        check(len(hanja_info["char"]) == 1, "한자: 오늘의 한자 한 글자 (%s)" % hanja_info["char"])
        check(hanja_info["charSize"] >= 90, "한자: 아주 크게 (%dpx)" % hanja_info["charSize"])
        check(len(hanja_info["read"].split()) + (1 if hanja_info["sameRead"] else 0) == 2,
              "한자: 뜻·음 표시 (%s%s)" % (hanja_info["read"], " · 음과 뜻이 같음" if hanja_info["sameRead"] else ""))
        check(len(hanja_info["words"]) == 2 and all(hanja_info["words"]),
              "한자: 예시 단어 2개 (%s)" % " · ".join(hanja_info["words"]))
        check(hanja_info["btn"] == "외웠어요", "한자: 처음엔 '외웠어요' 버튼")

        week = page.evaluate("""() => Array.from(document.querySelectorAll('#viewHanja .hjrow')).map((li) => ({
            day: li.querySelector('.hjday').textContent.trim(),
            char: li.querySelector('.hjminichar').textContent.trim(),
            today: li.classList.contains('today')
          }))""")
        check(len(week) == 7 and [w["day"] for w in week] == ["월", "화", "수", "목", "금", "토", "일"],
              "한자: 이번 주 월~일 7개")
        today_row = [w for w in week if w["today"]]
        check(len(today_row) == 1, "한자: 이번 주에서 오늘 것을 강조")
        check(bool(today_row) and today_row[0]["char"] == hanja_info["char"], "한자: 오늘 줄 = 오늘의 한자")
        check(len(set(w["char"] for w in week)) == 7, "한자: 이번 주 7자가 모두 다름")

        page.click("#viewHanja [data-act='hanja-check']")
        page.wait_for_timeout(900)
        page.reload(wait_until="load")
        page.wait_for_selector("#viewHanja .hjcard", timeout=15000)
        page.wait_for_timeout(400)
        done = page.evaluate("""() => {
          const b = document.querySelector('#viewHanja .hjcheck');
          const row = document.querySelector('#viewHanja .hjrow.today');
          return { pressed: b.getAttribute('aria-pressed'), 'text': b.textContent.trim(),
                   rowDone: row ? row.classList.contains('done') : false };
        }""")
        check(done["pressed"] == "true" and "외웠어요" in done["text"],
              "한자: '외웠어요' 체크 표시 (다시 열어도 유지 — %s)" % done["text"])
        check(done["rowDone"], "한자: 이번 주 목록에도 체크 표시")
        saved = page.evaluate("() => { try { return JSON.parse(localStorage.getItem('dj-family-v1') || '{}').hanjaDone || {}; } catch (e) { return {}; } }")
        check(len(saved) >= 1, "한자: 체크가 이 기기(localStorage)에 저장됨")
        page.click("#viewHanja [data-act='hanja-check']")
        page.wait_for_timeout(400)
        check(page.locator("#viewHanja .hjcheck").get_attribute("aria-pressed") == "false",
              "한자: 다시 누르면 체크 해제")

        open_tab(page, "shift")
        check(page.locator("#viewShift .calcell, #viewShift .caldot").count() == 0,
              "달력: 가족 일정 점은 칸에 찍지 않음(배차 색만)")
        if page.locator('#calCard .cald[data-date="2026-12-15"]').count():
            page.click('#calCard .cald[data-date="2026-12-15"]')
            page.wait_for_selector("#dayPopup:not([hidden])")
            page.wait_for_timeout(250)
            check(page.locator("#dayPopupBody").inner_text().strip() != "", "팝업: 배차 내용 표시")
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
        open_tab(page, "home")
        yrow_n = page.locator("#viewHome .yejubox .yrow").count()
        check(yrow_n == 3, "홈: 예주 오늘 요약(준비물·숙제·할 일 %d줄)" % yrow_n)

        # ===== 9) 시간표 (예주 탭) =====
        open_tab(page, "yeju")
        page.wait_for_selector("#viewYeju .subnav")
        check(page.locator("#viewYeju .daycard").count() == 5, "예주: 시간표 5일 표시")
        school_text = " ".join(page.locator("#viewYeju .daycard").all_inner_texts())
        check("책나무채움" not in school_text, "확인 필요 항목은 화면에 없음(시간표 탭)")
        page.click('[data-act="edit-school"][data-day="mon"]')
        page.wait_for_selector("#modal:not([hidden])")
        page.fill('#modal textarea[name="subjects"]', "국어, 수학, 사회, 음악, 체육, 바이올린, 영어")
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(300)
        check(page.locator("#viewYeju .daycard", has_text="7교시").count() == 1, "예주: 시간표 편집 반영")
        page.click('[data-act="edit-school"][data-day="mon"]')
        page.wait_for_selector("#modal:not([hidden])")
        page.fill('#modal textarea[name="subjects"]', "국어, 수학, 사회, 음악, 체육, 바이올린")
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(300)

        # ---- 교시 시간 수정 (편집 → 저장 → 학교 탭 표시) ----
        check(page.locator('#viewYeju .periodcard [data-act="edit-periods"]').count() == 1,
              "교시 시간: 카드에 편집 버튼")
        pers_before = page.evaluate("() => ((JSON.parse(localStorage.getItem('dj-family-v1')||'{}').yeju)||{}).periods || []")
        check(len(pers_before) == 6, "교시 시간: 처음 6교시 (%d)" % len(pers_before))
        page.click('[data-act="edit-periods"]')
        page.wait_for_selector("#modal:not([hidden])")
        check(page.locator("#modalTitle").inner_text().strip() == "교시 시간 수정",
              "교시 시간: 창 제목이 ‘교시 시간 수정’")
        check(page.locator('#modal .prow').count() == 6, "교시 시간: 지금 값이 6줄")
        check(page.locator('#modal .prow .plabel').first.inner_text().strip() == "1교시",
              "교시 시간: 줄마다 ‘1교시’ 라벨")
        check(page.input_value('#modal .prow:nth-child(1) .ac_time') == pers_before[0],
              "교시 시간: 지금 값이 채워져 있음 (%s)" % pers_before[0])
        # 숫자만 쳐도 콜론이 들어가는지 (학원 시간 칸과 같은 방식)
        pfirst = page.locator('#modal .prow:nth-child(1) .ac_time')
        pfirst.fill("")
        pfirst.press_sequentially("610", delay=40)
        page.wait_for_timeout(120)
        check(page.input_value('#modal .prow:nth-child(1) .ac_time') == "6:10",
              "교시 시간: 숫자만 쳐도 콜론 자동 입력 (%s)" % page.input_value('#modal .prow:nth-child(1) .ac_time'))
        pers_new = ["6:10~6:50", "7:00~7:40", "8:00~8:40", "9:00~9:40", "10:00~10:40", "11:00~11:40"]
        for i, v in enumerate(pers_new):
            page.locator('#modal .prow .ac_time').nth(i).fill(v)
        if args.shots == "1":
            page.wait_for_timeout(250)
            page.screenshot(path=os.path.join(OUT, "family_periods_edit_390.png"))
            print("스크린샷:", os.path.join(OUT, "family_periods_edit_390.png"))
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(350)
        check(page.locator("#modal").is_hidden(), "교시 시간: 저장하면 창이 닫힘")
        pers_saved = read_state(page, 900).get("yeju", {}).get("periods") or []
        check(pers_saved == pers_new, "교시 시간: 저장값 반영 (%s)" % " / ".join(pers_saved))
        pers_shown = [x.strip() for x in page.locator("#viewYeju .periods").inner_text().split("\n") if x.strip()]
        check(pers_shown == [(str(i + 1) + "교시 " + v) for i, v in enumerate(pers_new)],
              "교시 시간: 학교 탭에 바로 반영 (%s)" % " / ".join(pers_shown))
        # 빈 칸은 그 교시가 없는 것으로 보고 걸러 냄
        page.click('[data-act="edit-periods"]')
        page.wait_for_selector("#modal:not([hidden])")
        page.locator('#modal .prow .ac_time').nth(2).fill("")
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(350)
        pers_blank = read_state(page, 900).get("yeju", {}).get("periods") or []
        check(pers_blank == [pers_new[0], pers_new[1], pers_new[3], pers_new[4], pers_new[5]],
              "교시 시간: 빈 칸은 빼고 저장 (%s)" % " / ".join(pers_blank))
        check(page.locator('#modal .prow').count() == 0, "교시 시간: 저장 뒤 창이 닫혀 있음")
        # 모두 비우면 경고만 하고 저장하지 않음
        pmessages = []
        page.on("dialog", lambda d: pmessages.append(d.message))
        page.click('[data-act="edit-periods"]')
        page.wait_for_selector("#modal:not([hidden])")
        for i in range(page.locator('#modal .prow .ac_time').count()):
            page.locator('#modal .prow .ac_time').nth(i).fill("")
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(350)
        pers_after_empty = read_state(page, 900).get("yeju", {}).get("periods") or []
        check(any("교시" in m for m in pmessages), "교시 시간: 모두 비우면 경고")
        check(pers_after_empty == pers_blank, "교시 시간: 모두 비면 저장하지 않음")
        check(page.locator("#modal").is_visible(), "교시 시간: 저장이 막혀 창이 열린 채")
        page.keyboard.press("Escape")
        page.wait_for_timeout(200)

        page.click('[data-act="yeju-tab"][data-key="academy"]')
        page.wait_for_timeout(200)
        check(page.locator("#viewYeju", has_text="리딩리더 영어").count() == 1, "예주: 학원·차량 표시")
        check(page.locator("#viewYeju .academyday").count() == 6, "예주: 학원 탭 월~토 6장(빈 요일 포함)")
        check(page.locator('#viewYeju [data-act="edit-academy"]').count() == 6, "예주: 학원 요일마다 편집 버튼")

        # ---- 학원 시간 직접 수정 (오늘이 월~토면 오늘 요일, 일요일이면 월요일로 확인) ----
        acad_day = day_key_today if day_key_today != "sun" else "mon"
        acad_label = day_ko[acad_day]
        acad_new_plan = "3:10 테스트독서 302동 / 4:20~5:10 테스트영어 / 5:30~ 테스트수학"
        page.click('[data-act="edit-academy"][data-day="%s"]' % acad_day)
        page.wait_for_selector("#modal:not([hidden])")
        check(page.locator("#modalTitle").inner_text().strip() == acad_label + " 학원 수정",
              "학원 편집: 제목이 ‘%s 학원 수정’" % acad_label)
        check(page.locator('#modal input[name="vehicle"]').count() == 1
              and page.locator('#modal .acrow').count() >= 1,
              "학원 편집: 차량 시간·학원 일정 줄 편집")
        check("시간표" in page.locator('#modal form').inner_text(),
              "학원 편집: 홈 ‘예주 오늘’ 시간표 연동 안내")
        acad_orig_veh = page.input_value('#modal input[name="vehicle"]')
        acad_orig_plan = page.locator('#viewYeju .academyday[data-day="%s"] .plan' % acad_day).inner_text().strip()
        # 새 줄 편집 방식: 기존 줄을 지우고 3줄을 채운다
        page.click('#modal .acrow .ac_del')
        for t, x in [("3:10", "테스트독서 302동"), ("4:20~5:10", "테스트영어"), ("5:30~", "테스트수학")]:
            page.click('[data-act="add-academy-row"]')
        rows = page.locator('#modal .acrow')
        for i, (t, x) in enumerate([("3:10", "테스트독서 302동"), ("4:20~5:10", "테스트영어"), ("5:30~", "테스트수학")]):
            rows.nth(i).locator(".ac_time").fill(t)
            rows.nth(i).locator(".ac_text").fill(x)
        page.fill('#modal input[name="vehicle"]', "2:45")
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(350)
        check(page.locator("#modal").is_hidden(), "학원 편집: 저장하면 창이 닫힘")
        acad_veh_sel = '#viewYeju .academyday[data-day="%s"] .veh' % acad_day
        acad_plan_sel = '#viewYeju .academyday[data-day="%s"] .plan' % acad_day
        check(page.locator(acad_veh_sel).inner_text().strip() == "차량 2:45", "학원 편집: 학원 탭 차량 시간 즉시 반영")
        check(page.locator(acad_plan_sel).inner_text().strip() == acad_new_plan, "학원 편집: 학원 탭 일정 즉시 반영")

        if acad_day == day_key_today:
            open_tab(page, "home")
            page.wait_for_timeout(350)
            acad_tl = page.evaluate("""() => Array.from(document.querySelectorAll('#viewHome .yejucard .ytl .ytli')).map((li) => ({
                time: li.querySelector('.ytime').textContent.trim(),
                main: li.querySelector('.ymain').firstChild.textContent.trim()
              }))""")
            check([r["time"] for r in acad_tl] == ["14:45", "15:10", "16:20~17:10", "17:30~"],
                  "학원 편집: 홈 ‘예주 오늘’ 시간표에 시간순 반영 (%s)" % " / ".join(r["time"] for r in acad_tl))
            check([r["main"] for r in acad_tl] == ["차량", "테스트독서 302동", "테스트영어", "테스트수학"],
                  "학원 편집: 홈 시간표 내용 반영 (%s)" % " · ".join(r["main"] for r in acad_tl))
            open_tab(page, "yeju")
            page.wait_for_timeout(250)

        # ---- 다른 요일을 비우면 ‘비어 있음’ (오늘 시간표에는 영향 없음) ----
        other_day = "sat" if acad_day != "sat" else "fri"
        page.click('[data-act="yeju-tab"][data-key="academy"]')
        page.wait_for_timeout(200)
        page.click('[data-act="edit-academy"][data-day="%s"]' % other_day)
        page.wait_for_selector("#modal:not([hidden])")
        other_orig_veh = page.input_value('#modal input[name="vehicle"]')
        other_orig_plan = page.locator('#viewYeju .academyday[data-day="%s"] .plan' % other_day).inner_text().strip()
        page.fill('#modal input[name="vehicle"]', "")
        while page.locator('#modal .acrow').count() > 1:
            page.locator('#modal .acrow .ac_del').first.click()
        page.fill('#modal .acrow .ac_time', "")
        page.fill('#modal .acrow .ac_text', "")
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(350)
        check(page.locator('#viewYeju .academyday[data-day="%s"] .plan' % other_day).inner_text().strip() == "비어 있음",
              "학원 편집: 두 칸을 비우면 그 요일은 비어 있음")
        check(page.locator('#viewYeju .academyday[data-day="%s"] .veh' % other_day).count() == 0,
              "학원 편집: 빈 요일에는 차량 배지 없음")
        page.click('[data-act="edit-academy"][data-day="%s"]' % other_day)
        page.wait_for_selector("#modal:not([hidden])")
        page.fill('#modal input[name="vehicle"]', other_orig_veh)
        # 원래 일정을 줄로 되돌린다
        orig_rows = academy_rows(other_orig_plan)
        while page.locator('#modal .acrow').count() < len(orig_rows):
            page.click('[data-act="add-academy-row"]')
        while page.locator('#modal .acrow').count() > len(orig_rows):
            page.locator('#modal .acrow .ac_del').last.click()
        rows2 = page.locator('#modal .acrow')
        for i, (t, x) in enumerate(orig_rows):
            rows2.nth(i).locator(".ac_time").fill(t)
            rows2.nth(i).locator(".ac_text").fill(x)
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(300)
        check(page.locator('#viewYeju .academyday[data-day="%s"] .plan' % other_day).inner_text().strip() == other_orig_plan,
              "학원 편집: 비운 요일을 원래대로 되돌리기")

        page.click('[data-act="yeju-tab"][data-key="homework"]')
        page.wait_for_timeout(200)
        page.fill('form[data-form="add-hw"] input[name="subject"]', "수학")
        page.fill('form[data-form="add-hw"] input[name="text"]', "익힘책 42쪽")
        page.click('form[data-form="add-hw"] button[type="submit"]')
        page.wait_for_timeout(300)
        check(page.locator("#viewYeju .checkrow", has_text="익힘책 42쪽").count() == 1, "예주: 숙제 추가")
        page.locator("#viewYeju .checkrow", has_text="익힘책 42쪽").locator(".chk").click()
        page.wait_for_timeout(200)
        page.fill('form[data-form="add-hw"] input[name="text"]', "지울 숙제")
        page.click('form[data-form="add-hw"] button[type="submit"]')
        page.wait_for_timeout(300)
        page.locator("#viewYeju .checkrow", has_text="지울 숙제").locator(".xbtn").click()
        page.wait_for_timeout(300)
        check(page.locator("#viewYeju .checkrow", has_text="지울 숙제").count() == 0, "예주: 숙제 삭제")
        check(page.locator("#viewYeju .checkrow.done", has_text="익힘책 42쪽").count() == 1, "예주: 숙제 체크")
        page.locator("#viewYeju .checkrow", has_text="익힘책 42쪽").locator(".chk").click()
        page.wait_for_timeout(200)

        # ---- 할 일(옛 ‘매일’) — 할 일 탭·홈 예주 오늘과 같은 목록·같은 체크 ----
        page.click('[data-act="yeju-tab"][data-key="todo"]')
        page.wait_for_timeout(250)
        check(page.locator("#viewYeju .todolistcard .checkrow").count() >= 1,
              "예주 탭 할 일: 할 일 탭과 같은 목록 (%d줄)" % page.locator("#viewYeju .todolistcard .checkrow").count())
        n_sub = page.locator("#viewYeju .todolistcard .checkrow").count()
        page.locator("#viewYeju .checkrow").first.locator(".chk").click()
        page.wait_for_timeout(300)
        check(page.locator("#viewYeju .checkrow.done").count() == 1, "예주 탭 할 일: 체크")
        open_tab(page, "home")
        page.wait_for_timeout(250)
        check(page.locator("#viewHome .yejucard .mrow.done").count() == 1,
              "예주 탭 할 일: 체크가 홈 예주 오늘에도 그대로")
        open_tab(page, "todos")
        page.wait_for_timeout(250)
        check(page.locator("#viewTodos .ownercard.yeju .checkrow.done").count() == 1,
              "예주 탭 할 일: 할 일 탭에도 그대로")
        check(page.locator("#viewTodos .ownercard.yeju .checkrow").count() == n_sub,
              "예주 탭 할 일: 세 화면이 한 데이터(S.todos) — 줄 수가 같음 (%d/%d)"
              % (page.locator("#viewTodos .ownercard.yeju .checkrow").count(), n_sub))
        # 예주 탭에서 지우면 할 일 탭·홈에서도 사라짐
        open_tab(page, "yeju")
        page.click('[data-act="yeju-tab"][data-key="todo"]')
        page.wait_for_timeout(250)
        gone_text = page.evaluate("""() => { const r = document.querySelector('#viewYeju .todolistcard .checkrow');
          return r ? (r.querySelector('.txt').firstChild || {textContent: ''}).textContent.trim() : ''; }""")
        page.locator("#viewYeju .checkrow").first.locator(".xbtn").click()
        page.wait_for_timeout(300)
        check(page.locator("#viewYeju .todolistcard .checkrow").count() == n_sub - 1, "예주 탭 할 일: ✕ 로 지움")
        open_tab(page, "todos")
        page.wait_for_timeout(250)
        check(page.locator("#viewTodos .ownercard.yeju .checkrow", has_text=gone_text).count() == 0,
              "예주 탭 할 일: 지운 것은 할 일 탭에서도 사라짐 (%s)" % gone_text)
        open_tab(page, "yeju")
        page.click('[data-act="yeju-tab"][data-key="todo"]')
        page.wait_for_timeout(200)
        page.click('[data-act="yeju-tab"][data-key="supply"]')
        page.wait_for_timeout(200)
        page.fill('form[data-form="add-extra"] input[name="text"]', "우산")
        page.click('form[data-form="add-extra"] button[type="submit"]')
        page.wait_for_timeout(300)
        check(page.locator("#viewYeju", has_text="우산").count() == 1, "예주: 준비물 추가")
        page.locator("#viewYeju .checkrow", has_text="우산").locator(".chk").click()
        page.wait_for_timeout(200)
        check(page.locator("#viewYeju .checkrow.done", has_text="우산").count() == 1, "예주: 준비물 체크")
        page.fill('form[data-form="add-extra"] input[name="text"]', "지울 준비물")
        page.click('form[data-form="add-extra"] button[type="submit"]')
        page.wait_for_timeout(300)
        page.locator("#viewYeju .checkrow", has_text="지울 준비물").locator(".xbtn").click()
        page.wait_for_timeout(300)
        check(page.locator("#viewYeju .checkrow", has_text="지울 준비물").count() == 0, "예주: 준비물 삭제")

        # ===== 10) 메모 =====
        open_tab(page, "memo")
        page.wait_for_selector("#viewMemo .sectionhead")
        page.fill('form[data-form="add-shop"] input[name="text"]', "우유")
        page.click('form[data-form="add-shop"] button[type="submit"]')
        page.wait_for_timeout(300)
        page.fill('form[data-form="add-shop"] input[name="text"]', "계란")
        page.click('form[data-form="add-shop"] button[type="submit"]')
        page.wait_for_timeout(300)
        check(page.locator("#viewMemo .checkrow", has_text="우유").count() == 1, "메모: 장보기 추가")
        page.locator("#viewMemo .checkrow", has_text="계란").locator(".chk").click()
        page.wait_for_timeout(200)
        page.click('[data-act="clear-shop"]')
        page.wait_for_timeout(300)
        check(page.locator("#viewMemo .checkrow", has_text="계란").count() == 0, "메모: 완료 항목 지우기")

        # 메모의 ‘전달 사항’은 홈 구성원 카드와 같은 데이터 — 받는 사람을 고른다.
        page.click('#viewMemo [data-act="pick-owner"][data-owner="mom"]')
        page.fill('form[data-form="add-notice"] textarea[name="text"]', "저녁 7시에 도착해요")
        page.click('form[data-form="add-notice"] button[type="submit"]')
        page.wait_for_timeout(300)
        memo_row = page.locator("#viewMemo .note", has_text="저녁 7시에 도착해요")
        check(memo_row.count() == 1, "메모: 전달 사항 남기기")
        check(memo_row.locator(".who").inner_text().strip() == "엄마", "메모: 받는 사람 배지(엄마)")
        check(memo_row.locator(".chk").count() == 1, "메모: 목록에 확인 체크")
        check(page.locator('#viewMemo .authorbar').count() == 0, "메모: 작성자 고르기(authorbar) 없음")
        if args.shots == "1":
            page.screenshot(path=os.path.join(OUT, "family_memo_notice_390.png"), full_page=True)
            print("스크린샷:", os.path.join(OUT, "family_memo_notice_390.png"))

        # 메모에서 남긴 글이 홈 엄마 카드에 그대로 뜨고, 홈에서 체크하면 메모에도 바뀐다.
        open_tab(page, "home")
        page.click("#viewHome .mtab.mom")
        page.wait_for_timeout(300)
        check(page.locator("#viewHome .mcard.mom .mrow.notice", has_text="저녁 7시에 도착해요").count() == 1,
              "메모 → 홈 엄마 카드에 같은 전달사항")
        page.locator("#viewHome .mcard.mom .mrow.notice", has_text="저녁 7시에 도착해요").locator(".chk").click()
        page.wait_for_timeout(300)
        open_tab(page, "memo")
        check(page.locator("#viewMemo .note.done", has_text="저녁 7시에 도착해요").count() == 1,
              "홈에서 확인 체크 → 메모 목록에도 완료 표시")

        page.fill('form[data-form="add-shop"] input[name="text"]', "지울 것")
        page.click('form[data-form="add-shop"] button[type="submit"]')
        page.wait_for_timeout(300)
        page.locator("#viewMemo .checkrow", has_text="지울 것").locator(".xbtn").click()
        page.wait_for_timeout(300)
        check(page.locator("#viewMemo .checkrow", has_text="지울 것").count() == 0, "메모: 장보기 삭제")

        page.fill('form[data-form="add-notice"] textarea[name="text"]', "지울 글")
        page.click('form[data-form="add-notice"] button[type="submit"]')
        page.wait_for_timeout(300)
        page.locator("#viewMemo .note", has_text="지울 글").locator(".xbtn").click()
        page.wait_for_timeout(300)
        check(page.locator("#viewMemo .note", has_text="지울 글").count() == 0, "메모: 전달 사항 삭제")
        check(page.locator("#viewMemo .note", has_text="저녁 7시에 도착해요").count() == 1,
              "메모: 다른 전달사항은 그대로")

        # ===== 11) 설정 =====
        open_tab(page, "settings")
        set_text = page.locator("#viewSettings").inner_text()
        check("미리보기 모드" in set_text, "설정: 저장 방식 표시")
        # 버전 문구는 index.html·sw.js 에 적힌 값과 같은지로 확인합니다(버전을 올릴 때마다 테스트를 고치지 않도록).
        index_html = open(os.path.join(HERE, "index.html"), encoding="utf-8").read()
        sw_js = open(os.path.join(HERE, "sw.js"), encoding="utf-8").read()
        app_v = (re.search(r"app\.js\?v=(\d+)", index_html) or [None, ""])[1]
        css_v = (re.search(r"app\.css\?v=(\d+)", index_html) or [None, ""])[1]
        cache_v = (re.search(r"dj-family-v(\d+)", sw_js) or [None, ""])[1]
        hanja_v = re.search(r"hanja\.js\?v=(\d+)", sw_js)
        want = ["app.js v" + app_v, "app.css v" + css_v, "dj-family-v" + cache_v]
        if hanja_v:
            want.append("hanja.js v" + hanja_v.group(1))
        check(all(w in set_text for w in want),
              "설정: 앱 버전 표시 (%s)" % " · ".join(want))

        # ===== 12) 앨범 기능 스위치 =====
        if album_on:
            check(page.locator('#viewSettings [data-act="album-setup"]').count() == 1, "설정: 앨범을 켜면 연결 화면이 보임")
            check(page.locator('#tabbar button[data-tab="album"]:visible').count() == 1, "폰: 하단 탭에 앨범")
            check(page.evaluate("() => !document.querySelector('#sidebar [data-tab=\"album\"]').hidden"),
                  "넓은 화면: 메뉴에 앨범")
        else:
            check(page.locator('#viewSettings [data-act="album-setup"]').count() == 0,
                  "설정: 앨범을 끈 상태에서는 가족 앨범 연결이 안 보임")
            check("가족 앨범" not in set_text, "설정: 앨범 안내 문구 없음")
            check(page.locator('#tabbar button[data-tab="album"]:visible').count() == 0, "폰: 하단 탭에 앨범 없음")
            check(page.locator('#sidebar [data-tab="album"]:visible').count() == 0, "넓은 화면: 메뉴에 앨범 없음")
            open_tab(page, "home")
            check(page.locator("#viewHome .recentgrid").count() == 0, "홈: 최근 앨범 카드 없음")
            check("최근 앨범" not in page.locator("#viewHome").inner_text(), "홈: 앨범 안내 문구 없음")
        for name in ("photos.js", "script-photos.js", "album-config.js", "apps-script/Code.gs", "SETUP-APPS-SCRIPT.md"):
            check(os.path.exists(os.path.join(HERE, name)), "앨범 코드·문서 보존: %s" % name)

        # ===== 13) 새로고침 후 유지 =====
        page.reload(wait_until="load")
        page.wait_for_function("() => (document.getElementById('topToday')||{}).textContent")
        page.wait_for_timeout(800)
        open_tab(page, "memo")
        check(page.locator("#viewMemo", has_text="저녁 7시에 도착해요").count() == 1, "새로고침 후 전달 사항 유지")
        check(page.locator("#viewMemo .checkrow", has_text="우유").count() == 1, "새로고침 후 장보기 유지")
        open_tab(page, "todos")
        check(page.locator("#viewTodos .ownercard.park .checkrow", has_text="은행 들르기").count() == 1,
              "새로고침 후 할 일 유지")
        open_tab(page, "home")
        check(page.locator("#viewHome .mcard.park .mrow:not(.notice)", has_text="은행 들르기").count() == 1,
              "새로고침 후에도 구성원 카드에 할 일이 보임")
        check(page.locator("#viewHome .mcard.park .mrow.notice", has_text="퇴근길에 우유 사 오기").count() == 1,
              "새로고침 후 전달사항 유지")
        open_tab(page, "letters")
        check(page.locator("#viewLetters .lcard").count() == 1, "새로고침 후 가정통신문 유지")
        open_tab(page, "yeju")
        page.click('[data-act="yeju-tab"][data-key="academy"]')
        page.wait_for_timeout(300)
        check(page.locator('#viewYeju .academyday[data-day="%s"] .plan' % acad_day).inner_text().strip() == acad_new_plan,
              "새로고침 후 학원 시간 수정 유지")
        check(page.locator('#viewYeju .academyday[data-day="%s"] .veh' % acad_day).inner_text().strip() == "차량 2:45",
              "새로고침 후 학원 차량 시간 유지")
        if acad_day == day_key_today:
            open_tab(page, "home")
            page.wait_for_timeout(300)
            check("테스트독서 302동" in page.locator("#viewHome .yejucard").inner_text(),
                  "새로고침 후 홈 ‘예주 오늘’ 시간표에도 유지")
            open_tab(page, "yeju")
            page.wait_for_timeout(200)
        # 수정한 요일을 원래 시간표로 되돌리기 (뒤 스크린샷은 실제 시간표로)
        page.click('[data-act="edit-academy"][data-day="%s"]' % acad_day)
        page.wait_for_selector("#modal:not([hidden])")
        page.fill('#modal input[name="vehicle"]', acad_orig_veh)
        restore_rows = academy_rows(acad_orig_plan)
        page.click('#modal .acrow .ac_del')
        # 고친 3줄을 다 지워 한 줄만 남기고 비운 뒤, 원래 줄을 다시 채웁니다.
        while page.locator('#modal .acrow').count() > 1:
            page.locator('#modal .acrow .ac_del').first.click()
        page.fill('#modal .acrow .ac_time', '')
        page.fill('#modal .acrow .ac_text', '')
        for _ in range(len(restore_rows) - 1):
            page.click('[data-act="add-academy-row"]')
        rows3 = page.locator('#modal .acrow')
        for i, (t, x) in enumerate(restore_rows):
            rows3.nth(i).locator(".ac_time").fill(t)
            rows3.nth(i).locator(".ac_text").fill(x)
        page.click('#modal button[type="submit"]')
        page.wait_for_timeout(300)
        check(page.locator('#viewYeju .academyday[data-day="%s"] .plan' % acad_day).inner_text().strip() == acad_orig_plan,
              "학원 편집: 확인 뒤 원래 시간표로 되돌리기")

        # ===== 14) 하단 탭 =====
        want_tabs = (["홈", "시간표", "공부방", "근무표", "앨범", "할 일", "채팅"] if album_on
                     else ["홈", "시간표", "공부방", "근무표", "할 일", "채팅"])
        check(page.locator("#tabbar button:visible").count() == len(want_tabs), "폰: 하단 탭 %d개" % len(want_tabs))
        visible_labels = page.evaluate("""() => Array.from(document.querySelectorAll('#tabbar button'))
            .filter((b) => !b.hidden).map((b) => b.querySelector('.tl').textContent)""")
        check(visible_labels == want_tabs, "폰 하단 탭: %s (%s)" % ("·".join(want_tabs), visible_labels))

        fit = page.evaluate("""() => {
          const bar = document.getElementById('tabbar');
          const btns = Array.from(bar.querySelectorAll('button')).filter((b) => !b.hidden).map((b) => {
            const r = b.getBoundingClientRect();
            const l = b.querySelector('.tl');
            const lr = l.getBoundingClientRect();
            return { w: r.width, left: r.left, right: r.right, label: l.textContent,
                     labelW: lr.width, fs: parseFloat(getComputedStyle(l).fontSize) };
          });
          return { scroll: bar.scrollWidth, client: bar.clientWidth, btns };
        }""")
        check(fit["scroll"] <= fit["client"] + 1, "탭이 390px 폭 안에 들어감(가로 넘침 없음)")
        check(all(b["right"] <= fit["btns"][i + 1]["left"] + 0.5 for i, b in enumerate(fit["btns"][:-1])),
              "탭 버튼이 서로 겹치지 않음")
        check(all(b["labelW"] <= b["w"] + 0.5 for b in fit["btns"]), "탭 라벨이 잘리지 않음")
        check(all(b["fs"] >= 11 for b in fit["btns"]), "탭 라벨 글자 11px 이상 유지")
        print("      탭 폭:", [round(b["w"], 1) for b in fit["btns"]], "라벨:", [b["label"] for b in fit["btns"]])

        # ===== 15) 앨범 스위치가 켜져 있으면 앨범 검사도 =====
        if album_on:
            run_album_checks(browser, url, photo_paths, today, yesterday)
        else:
            print("      앨범 스위치가 꺼져 있어 앨범 화면 검사는 건너뜀 (run_album_checks 는 그대로 남아 있음)")

        # ===== 15-1) 배차 자료를 못 받을 때 =====
        bctx = new_phone_ctx(browser, weather=True, baeccha=False)
        route_baeccha(bctx, fail=True)
        bpage = bctx.new_page()
        bpage.goto(url, wait_until="load")
        bpage.wait_for_selector("#viewHome .dash", timeout=15000)
        open_tab(bpage, "shift")
        bpage.wait_for_selector("#calCard .cald", timeout=15000)
        bpage.wait_for_timeout(1500)
        check(bpage.locator("#calCard .calhead .caltitle").inner_text().strip() == this_month_title,
              "배차 실패: 달력 껍데기는 그대로 (이번 달 제목)")
        check(bpage.locator("#calCard .cald").count() == last_day, "배차 실패: 날짜 칸 수 유지")
        check("배차표를 불러오지 못했어요" in bpage.locator("#calCard").inner_text(),
              "배차 실패: 달력 안에 한 줄로 알려 줌")
        check(bpage.locator("#viewHome [data-mealcard]").count() == 1 and bpage.locator("#viewHome .mtab").count() == 3,
              "배차 실패: 가족앱 다른 기능은 그대로")
        bpage.click('#calCard .cald[data-date="%s"]' % ("%s-%02d" % (prefix, min(5, last_day))))
        bpage.wait_for_selector("#dayPopup:not([hidden])", timeout=5000)
        check("배차표" in bpage.locator("#dayPopupBody").inner_text(), "배차 실패: 날짜를 눌러도 팝업은 열림")
        bpage.keyboard.press("Escape")
        bpage.wait_for_timeout(200)
        check(bpage.locator("#dayPopup").is_hidden(), "배차 실패: 팝업 닫기도 정상")
        bctx.close()

        # ===== 16) 날씨를 못 불러올 때 =====
        fctx = new_phone_ctx(browser, weather=False)
        fctx.route("**/api.open-meteo.com/**", lambda route: route.abort())
        fpage = fctx.new_page()
        ferrors = []
        fpage.on("console", lambda m: ferrors.append(m.text) if m.type == "error" else None)
        fpage.on("pageerror", lambda e: ferrors.append("pageerror: " + str(e)))
        fpage.goto(url, wait_until="load")
        fpage.wait_for_selector("#viewHome .dash", timeout=15000)
        fpage.wait_for_function("document.getElementById('wxChip').getAttribute('aria-label').includes('불러오지 못했어요')", timeout=15000)
        fpage.wait_for_timeout(500)
        check("–°" in fpage.locator("#wxChip").inner_text(), "날씨: 못 불러오면 헤더 칩이 –° 로 표시")
        fpage.click("#wxChip")
        fpage.wait_for_function("document.querySelector('#modal:not([hidden]) .wxnote') && document.querySelector('#modal .wxnote').innerText.includes('날씨를 못 불러왔어요')", timeout=8000)
        check("날씨를 못 불러왔어요" in fpage.locator("#modal .wxnote").inner_text(),
              "날씨: 못 불러오면 칩을 누른 상세 창에 한 줄로만 알려 줌")
        fpage.screenshot(path=os.path.join(OUT, "family_v2_weather_fail_390.png"))
        check(len([e for e in ferrors if "open-meteo" not in e and "Failed to fetch" not in e
                  and "Failed to load resource" not in e and "net::ERR" not in e]) == 0,
              "날씨 실패: 콘솔 오류 0건(요청 실패 안내 제외)")
        fctx.close()

        # ===== 17) 스크린샷 (390px) =====
        if args.shots == "1":
            open_tab(page, "yeju")
            page.click('[data-act="yeju-tab"][data-key="academy"]')
            page.wait_for_timeout(500)
            page.screenshot(path=os.path.join(OUT, "family_yeju_academy_390.png"))
            print("스크린샷:", os.path.join(OUT, "family_yeju_academy_390.png"))
            page.click('[data-act="edit-academy"][data-day="%s"]' % acad_day)
            page.wait_for_selector("#modal:not([hidden])")
            page.wait_for_timeout(400)
            page.screenshot(path=os.path.join(OUT, "family_yeju_academy_edit_390.png"))
            print("스크린샷:", os.path.join(OUT, "family_yeju_academy_edit_390.png"))
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
            page.click('#tabbar button[data-tab="home"]')
            page.wait_for_timeout(600)
            page.click("#viewHome .mtab.park")
            page.wait_for_timeout(400)
            page.locator("#viewHome .mcard").screenshot(path=os.path.join(OUT, "family_member_notices_390.png"))
            print("스크린샷:", os.path.join(OUT, "family_member_notices_390.png"))
            page.locator("#viewHome .mcard").screenshot(path=os.path.join(OUT, "family_member_notice_only_390.png"))
            print("스크린샷:", os.path.join(OUT, "family_member_notice_only_390.png"))
            page.screenshot(path=os.path.join(OUT, "family_v2_phone_390.png"))
            print("스크린샷:", os.path.join(OUT, "family_v2_phone_390.png"))
            open_tab(page, "shift")
            page.wait_for_timeout(500)
            page.screenshot(path=os.path.join(OUT, "family_cal_phone_390.png"), full_page=True)
            print("스크린샷:", os.path.join(OUT, "family_cal_phone_390.png"))
            pop_day = ([ds for ds in sorted(exp) if exp[ds] == "am"] or sorted(exp))[0]
            page.click('#calCard .cald[data-date="%s"]' % pop_day)
            page.wait_for_selector("#dayPopup:not([hidden])")
            page.wait_for_timeout(400)
            page.screenshot(path=os.path.join(OUT, "family_cal_popup_390.png"))
            print("스크린샷:", os.path.join(OUT, "family_cal_popup_390.png"))
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
            open_tab(page, "letters")
            page.wait_for_timeout(600)
            page.screenshot(path=os.path.join(OUT, "family_v2_letter_390.png"))
            print("스크린샷:", os.path.join(OUT, "family_v2_letter_390.png"))
            open_tab(page, "weather")
            page.wait_for_timeout(800)
            page.screenshot(path=os.path.join(OUT, "family_v2_weather_390.png"))
            print("스크린샷:", os.path.join(OUT, "family_v2_weather_390.png"))
            for tab, name in [("home", "family_home_390.png"), ("hanja", "family_hanja_390.png"),
                              ("memo", "family_memo_390.png")]:
                open_tab(page, tab)
                page.wait_for_timeout(400)
                page.screenshot(path=os.path.join(OUT, name))

        check(len(errors) == 0, "폰: 콘솔 오류 0건" + ("" if not errors else " → " + json.dumps(errors[:5], ensure_ascii=False)))
        ctx.close()

        # ============ 옛 메모 전달사항 이관 (한 번만) ============
        mctx = new_phone_ctx(browser)
        mpage = mctx.new_page()
        merrors = []
        mpage.on("console", lambda m: merrors.append(m.text) if m.type == "error" else None)
        mpage.on("pageerror", lambda e: merrors.append("pageerror: " + str(e)))
        mpage.on("dialog", lambda d: d.accept())
        mpage.goto(url, wait_until="load")
        mpage.wait_for_selector("#viewHome .dash", timeout=15000)
        mpage.evaluate("""() => {
          const st = JSON.parse(localStorage.getItem('dj-family-v1') || '{}') || {};
          st.memos = st.memos || {};
          st.memos.shopping = [];
          st.notices = [];
          st.memos.notes = [
            { id: 'old1', text: '엄마한테 우유 사 오라고', author: 'mom', at: '2026-11-30T10:00:00.000Z' },
            { id: 'old2', text: '예주 준비물 챙기기', author: 'yeju', at: '2026-11-30T11:00:00.000Z', done: true },
            { id: 'old3', text: '   ', author: 'park', at: '2026-11-30T12:00:00.000Z' }
          ];
          localStorage.setItem('dj-family-v1', JSON.stringify(st));
        }""")
        mpage.reload(wait_until="load")
        mpage.wait_for_selector("#viewHome .dash", timeout=15000)
        mpage.wait_for_timeout(900)
        mstate = mpage.evaluate("() => JSON.parse(localStorage.getItem('dj-family-v1') || '{}')")
        mnotices = mstate.get("notices") or []
        check(len(mnotices) == 2, "옛 메모 이관: 빈 글을 뺀 유효한 2건만 (현재 %d건)" % len(mnotices))
        check((mstate.get("memos") or {}).get("notes") == [], "옛 메모 이관: memos.notes 를 비움")
        check(sorted(n.get("owner") for n in mnotices) == ["mom", "yeju"],
              "옛 메모 이관: 작성자 → 받는 사람(엄마·예주)")
        yeju_mig = [n for n in mnotices if n.get("owner") == "yeju"]
        check(bool(yeju_mig) and yeju_mig[0].get("done") is True, "옛 메모 이관: 확인(done) 유지")
        mpage.click("#viewHome .mtab.mom")
        mpage.wait_for_timeout(300)
        check(mpage.locator("#viewHome .mcard.mom .mrow.notice", has_text="엄마한테 우유 사 오라고").count() == 1,
              "옛 메모 이관: 홈 엄마 카드에 표시")
        mpage.reload(wait_until="load")
        mpage.wait_for_selector("#viewHome .dash", timeout=15000)
        mpage.wait_for_timeout(900)
        mstate2 = mpage.evaluate("() => JSON.parse(localStorage.getItem('dj-family-v1') || '{}')")
        check(len(mstate2.get("notices") or []) == 2, "옛 메모 이관: 새로고침해도 다시 옮기지 않음")
        check(len(merrors) == 0, "옛 메모 이관: 콘솔 오류 0건" + ("" if not merrors else " → " + json.dumps(merrors[:3], ensure_ascii=False)))
        mctx.close()

        # ============ 할 일 반복 — 매일 · 요일별 (수요일 2026-12-02 로 고정) ============
        rctx = clock_ctx(browser, "2026-12-02T09:00:00+09:00")
        rpage = rctx.new_page()
        rerrors = []
        rpage.on("console", lambda m: rerrors.append(m.text) if m.type == "error" else None)
        rpage.on("pageerror", lambda e: rerrors.append("pageerror: " + str(e)))
        rpage.on("dialog", lambda d: d.accept())
        rpage.goto(url, wait_until="load")
        rpage.wait_for_selector("#viewHome .dash", timeout=15000)
        rpage.wait_for_timeout(600)

        # 추가 창의 ‘언제’ 고르기 — 한 번·매일·일~토 (할 일 탭에서)
        open_tab(rpage, "todos")
        rpage.click('#viewTodos [data-act="open-todo-add"][data-owner="park"]')
        rpage.wait_for_selector("#modal:not([hidden])")
        check(rpage.locator('#modal .repeattype [data-repeat]').count() == 2, "할 일 반복: 창에 ‘한 번·매일’")
        check(rpage.locator('#modal .daytype [data-repeat]').count() == 7, "할 일 반복: 창에 일~토 7개")
        check(rpage.locator('#modal [data-datefield]').is_visible(), "할 일 반복: ‘한 번’이면 날짜 칸 보임")
        rpage.click('#modal .repeattype [data-repeat="daily"]')
        rpage.wait_for_timeout(150)
        check(not rpage.locator('#modal [data-datefield]').is_visible(), "할 일 반복: ‘매일’이면 날짜 칸 숡김")
        check(rpage.input_value('#modal input[name="repeat"]') == "daily", "할 일 반복: 숨은 값 daily")
        check(rpage.input_value('#modal input[name="date"]') == "", "할 일 반복: 날짜 값 비움")
        rpage.fill('#modal input[name="text"]', "매일 약 먹기")
        if args.shots == "1":
            rpage.wait_for_timeout(300)
            rpage.screenshot(path=os.path.join(OUT, "family_todo_repeat_390.png"))
            print("스크린샷:", os.path.join(OUT, "family_todo_repeat_390.png"))
        rpage.click('#modal .daytype [data-repeat="wed"]')
        rpage.wait_for_timeout(150)
        check(rpage.input_value('#modal input[name="repeat"]') == "wed", "할 일 반복: 요일을 고르면 숨은 값 wed")
        check("on" in (rpage.get_attribute('#modal .daytype [data-repeat="wed"]', 'class') or ''),
              "할 일 반복: 고른 요일 버튼 강조")
        check("on" not in (rpage.get_attribute('#modal .repeattype [data-repeat="daily"]', 'class') or ''),
              "할 일 반복: 고른 버튼 하나만 강조")
        rpage.click('#modal .repeattype [data-repeat=""]')
        rpage.wait_for_timeout(150)
        check(rpage.locator('#modal [data-datefield]').is_visible(), "할 일 반복: ‘한 번’으로 돌리면 날짜 칸 다시 보임")
        rpage.keyboard.press("Escape")
        rpage.wait_for_timeout(200)

        add_todo(rpage, "매일 약 먹기", "daily")
        add_todo(rpage, "수요일 체육복", "wed")
        add_todo(rpage, "월요일 영수증", "mon")
        add_todo(rpage, "은행 들르기")
        rstate = read_state(rpage)
        ritems = {x.get("text"): x for x in (rstate.get("todos") or []) if x.get("owner") == "park"}
        check(len(ritems) == 4, "할 일 반복: 4건 저장 (%d건)" % len(ritems))
        check(ritems.get("매일 약 먹기", {}).get("repeat") == "daily"
              and ritems.get("매일 약 먹기", {}).get("date") == "",
              "할 일 반복: 매일 항목은 repeat=daily·날짜 없음")
        check(ritems.get("수요일 체육복", {}).get("repeat") == "wed", "할 일 반복: 요일 항목은 repeat=wed")
        check(ritems.get("은행 들르기", {}).get("repeat") == ""
              and ritems.get("은행 들르기", {}).get("date") == "2026-12-02",
              "할 일 반복: 한 번 항목은 예전 그대로(repeat '', 오늘 날짜)")

        # ① 매일 항목은 수요일에 보임 · ② 요일 항목은 지정한 요일에만 (할 일 탭)
        open_tab(rpage, "todos")
        rcard = rpage.locator("#viewTodos .ownercard.park")
        rtext = rcard.inner_text()
        check("매일 약 먹기" in rtext, "할 일 반복: 수요일에 매일 항목 보임")
        check("수요일 체육복" in rtext, "할 일 반복: 수요일에 수요일 항목 보임")
        check("월요일 영수증" not in rtext, "할 일 반복: 수요일엔 월요일 항목 안 보임")
        check(rcard.locator('.checkrow', has_text="매일 약 먹기").locator(".when").inner_text().strip() == "매일",
              "할 일 반복: ‘매일’ 표시")
        check(rcard.locator('.checkrow', has_text="수요일 체육복").locator(".when").inner_text().strip() == "수요일마다",
              "할 일 반복: ‘수요일마다’ 표시")
        check(rcard.locator('.checkrow', has_text="은행 들르기").locator(".when").inner_text().strip() == "오늘까지",
              "할 일 반복: 한 번 항목은 ‘오늘까지’ 그대로")
        if args.shots == "1":
            rcard.screenshot(path=os.path.join(OUT, "family_todo_repeat_list_390.png"))
            print("스크린샷:", os.path.join(OUT, "family_todo_repeat_list_390.png"))

        # 홈 구성원 카드도 같은 목록·같은 순서 (할 일 탭과 한 데이터)
        open_tab(rpage, "home")
        rpage.wait_for_timeout(250)
        rcard_home = rpage.locator("#viewHome .mcard.park")
        rtext_home = rcard_home.inner_text()
        check("매일 약 먹기" in rtext_home and "수요일 체육복" in rtext_home and "은행 들르기" in rtext_home,
              "할 일 반복: 홈 구성원 카드에도 같은 항목이 보임")
        check("월요일 영수증" not in rtext_home, "할 일 반복: 홈 카드에도 수요일엔 월요일 항목 안 보임")
        home_order = rcard_home.locator(".mrow:not(.notice) .txt").all_inner_texts()
        todo_order = rpage.evaluate("""() => Array.from(
          document.querySelectorAll('#viewTodos .ownercard.park .checkrow .txt')
        ).map((e) => (e.firstChild ? e.firstChild.textContent : e.textContent).trim())""")
        check(home_order == todo_order,
              "할 일 반복: 홈 카드 순서가 할 일 탭과 같음 (%s / %s)"
              % (json.dumps(home_order, ensure_ascii=False), json.dumps(todo_order, ensure_ascii=False)))
        check(rcard_home.locator('.mrow', has_text="매일 약 먹기").locator(".badge").inner_text().strip() == "매일",
              "할 일 반복: 홈 카드에도 ‘매일’ 배지")

        # ③ 매일 항목 체크 — 날짜별로 남기고, 날짜가 바뀌면 풀림
        open_tab(rpage, "todos")
        rpage.locator('#viewTodos .ownercard.park .checkrow', has_text="매일 약 먹기").locator(".chk").click()
        rpage.wait_for_timeout(350)
        check(rpage.locator('#viewTodos .ownercard.park .checkrow.done', has_text="매일 약 먹기").count() == 1,
              "할 일 반복: 매일 항목 체크하면 완료 표시")
        rstate2 = read_state(rpage)
        rdaily = [x for x in rstate2["todos"] if x["text"] == "매일 약 먹기"][0]
        rdone = (rstate2.get("todoDone") or {}).get("2026-12-02") or {}
        check(rdone.get(rdaily["id"]) is True, "할 일 반복: 날짜별 체크(2026-12-02)에 남김")
        check(rdaily.get("done") is False, "할 일 반복: 매일 항목의 done 은 건드리지 않음")

        rctx.add_init_script("window.__fixed = new Date('2026-12-03T09:00:00+09:00').getTime();")
        rpage.reload(wait_until="load")
        rpage.wait_for_selector("#viewTodos .ownercard.park", timeout=15000)
        rpage.wait_for_timeout(700)
        rtext2 = rpage.locator("#viewTodos .ownercard.park").inner_text()
        check("매일 약 먹기" in rtext2, "할 일 반복: 목요일에도 매일 항목 보임")
        check(rpage.locator('#viewTodos .ownercard.park .checkrow.done', has_text="매일 약 먹기").count() == 0,
              "할 일 반복: 날짜가 바뀌면 체크가 풀려 있음")
        check(rpage.locator('#viewTodos .ownercard.park .checkrow', has_text="매일 약 먹기").locator(".chk.on").count() == 0,
              "할 일 반복: 체크 표시도 꺼져 있음")
        check("수요일 체육복" not in rtext2, "할 일 반복: 목요일엔 수요일 항목 안 보임")
        check("은행 들르기" in rtext2, "할 일 반복: 한 번 항목은 그대로 보임")
        rstate3 = read_state(rpage, 300)
        check(((rstate3.get("todoDone") or {}).get("2026-12-02") or {}).get(rdaily["id"]) is True,
              "할 일 반복: 지난 날짜의 체크는 남아 있음")

        rctx.add_init_script("window.__fixed = new Date('2026-12-07T09:00:00+09:00').getTime();")
        rpage.reload(wait_until="load")
        rpage.wait_for_selector("#viewTodos .ownercard.park", timeout=15000)
        rpage.wait_for_timeout(700)
        rtext3 = rpage.locator("#viewTodos .ownercard.park").inner_text()
        check("월요일 영수증" in rtext3, "할 일 반복: 월요일엔 월요일 항목 보임")
        check("수요일 체육복" not in rtext3, "할 일 반복: 월요일엔 수요일 항목 안 보임")
        check(rpage.locator('#viewTodos .ownercard.park .checkrow', has_text="월요일 영수증").locator(".when").inner_text().strip() == "월요일마다",
              "할 일 반복: 월요일 항목에 ‘월요일마다’ 표시")
        check(len(rerrors) == 0, "할 일 반복: 콘솔 오류 0건"
              + ("" if not rerrors else " → " + json.dumps(rerrors[:3], ensure_ascii=False)))
        rctx.close()

        # ============ 요일 다중 선택 (한 항목으로 월·수·금) ============
        dctx = clock_ctx(browser, "2026-12-02T09:00:00+09:00")   # 수요일
        dpage = dctx.new_page()
        derrors = []
        dmessages = []
        dpage.on("console", lambda m: derrors.append(m.text) if m.type == "error" else None)
        dpage.on("pageerror", lambda e: derrors.append("pageerror: " + str(e)))
        dpage.on("dialog", lambda d: (dmessages.append(d.message), d.accept()))
        dpage.goto(url, wait_until="load")
        dpage.wait_for_selector("#viewHome .dash", timeout=15000)
        dpage.wait_for_timeout(600)

        def day_on(page_obj):
            return page_obj.evaluate("""() => Array.from(
              document.querySelectorAll('#modal .daytype [data-repeat]')
            ).filter((b) => b.classList.contains('on')).map((b) => b.dataset.repeat)""")

        open_tab(dpage, "todos")
        dpage.click('#viewTodos [data-act="open-todo-add"][data-owner="park"]')
        dpage.wait_for_selector("#modal:not([hidden])")
        dpage.fill('#modal input[name="text"]', "월·수·금 아침 운동")
        check(dpage.locator('#modal [data-dayinfo]').is_hidden(), "요일 다중: 처음엔 요일 안내 숨김")
        for k in ("mon", "wed", "fri"):
            dpage.click('#modal .daytype [data-repeat="%s"]' % k)
            dpage.wait_for_timeout(80)
        check(day_on(dpage) == ["mon", "wed", "fri"],
              "요일 다중: 세 요일이 함께 선택됨 (%s)" % json.dumps(day_on(dpage)))
        check(dpage.input_value('#modal input[name="repeat"]') == "mon,wed,fri",
              "요일 다중: 숨은 값 mon,wed,fri")
        check("on" not in (dpage.get_attribute('#modal .repeattype [data-repeat=""]', 'class') or '')
              and "on" not in (dpage.get_attribute('#modal .repeattype [data-repeat="daily"]', 'class') or ''),
              "요일 다중: 한 번·매일 강조는 꺼짐")
        check(not dpage.locator('#modal [data-datefield]').is_visible(), "요일 다중: 날짜 칸은 숨김")
        dinfo = dpage.locator('#modal [data-dayinfo]').inner_text()
        check("월·수·금" in dinfo and "3일" in dinfo, "요일 다중: 고른 요일 안내 (%s)" % dinfo)

        dpage.click('#modal .daytype [data-repeat="fri"]')
        dpage.wait_for_timeout(120)
        check(day_on(dpage) == ["mon", "wed"]
              and dpage.input_value('#modal input[name="repeat"]') == "mon,wed",
              "요일 다중: 다시 누르면 그 요일만 해제")
        dpage.click('#modal .daytype [data-repeat="mon"]')
        dpage.click('#modal .daytype [data-repeat="wed"]')
        dpage.wait_for_timeout(120)
        check(day_on(dpage) == [] and dpage.input_value('#modal input[name="repeat"]') == "",
              "요일 다중: 다 끄면 선택 없음")
        check(dinfo != dpage.locator('#modal [data-dayinfo]').inner_text()
              and "요일을 하나 이상" in dpage.locator('#modal [data-dayinfo]').inner_text(),
              "요일 다중: 아무 요일도 없으면 안내 문구")
        n_before = len(dpage.evaluate("() => (JSON.parse(localStorage.getItem('dj-family-v1') || '{}').todos) || []"))
        dpage.click('#modal button[type="submit"]')
        dpage.wait_for_timeout(300)
        check(any("요일" in m for m in dmessages), "요일 다중: 요일 없이 저장하면 경고 (%s)" % json.dumps(dmessages, ensure_ascii=False))
        check(not dpage.locator("#modal").is_hidden(), "요일 다중: 경고 뒤에도 창은 열려 있음")
        n_after = len(dpage.evaluate("() => (JSON.parse(localStorage.getItem('dj-family-v1') || '{}').todos) || []"))
        check(n_before == n_after, "요일 다중: 요일 없이 저장한 것은 들어가지 않음")

        for k in ("mon", "wed", "fri"):
            dpage.click('#modal .daytype [data-repeat="%s"]' % k)
            dpage.wait_for_timeout(80)
        dpage.click('#modal button[type="submit"]')
        dpage.wait_for_timeout(400)
        dstate = read_state(dpage)
        ditem = [x for x in dstate["todos"] if x["text"] == "월·수·금 아침 운동"]
        check(len(ditem) == 1, "요일 다중: 한 항목으로 저장(여러 개로 쪼개지 않음) (%d건)" % len(ditem))
        check(bool(ditem) and ditem[0].get("repeat") == "mon,wed,fri" and ditem[0].get("date") == "",
              "요일 다중: 저장 형식 repeat 'mon,wed,fri'·날짜 없음 (%s)" % (ditem[0].get("repeat") if ditem else None))
        drows = dpage.locator('#viewTodos .ownercard.park .checkrow', has_text="월·수·금 아침 운동")
        check(drows.count() == 1 and drows.first.locator(".when").inner_text().strip() == "월·수·금요일마다",
              "요일 다중: 수요일에 보이고 ‘월·수·금요일마다’ 표시")
        check(dpage.locator('#viewTodos .ownercard.park .checkrow', has_text="월·수·금 아침 운동")
              .locator(".badge").count() == 0, "요일 다중: 할 일 탭은 ‘언제’ 글자로 보여 줌")

        # 홈 구성원 카드에서도 같은 모양·같은 체크
        open_tab(dpage, "home")
        dpage.wait_for_timeout(250)
        dcard = dpage.locator("#viewHome .mcard.park")
        check(dcard.locator(".mrow", has_text="월·수·금 아침 운동").count() == 1,
              "요일 다중: 홈 카드에도 보임")
        check(dcard.locator(".mrow", has_text="월·수·금 아침 운동").locator(".badge").inner_text().strip() == "월·수·금",
              "요일 다중: 홈 카드 배지도 ‘월·수·금’")
        dcard.locator(".mrow", has_text="월·수·금 아침 운동").locator(".chk").click()
        dpage.wait_for_timeout(400)
        dstate2 = read_state(dpage)
        ddaily = [x for x in dstate2["todos"] if x["text"] == "월·수·금 아침 운동"][0]
        check(((dstate2.get("todoDone") or {}).get("2026-12-02") or {}).get(ddaily["id"]) is True,
              "요일 다중: 카드에서 체크하면 날짜별 체크로 저장")

        # 월요일엔 보이고, 화요일엔 안 보이고, 체크는 날짜별
        dctx.add_init_script("window.__fixed = new Date('2026-12-07T09:00:00+09:00').getTime();")  # 월요일
        dpage.reload(wait_until="load")
        dpage.wait_for_selector("#viewHome .dash", timeout=15000)
        dpage.wait_for_timeout(700)
        dmon = dpage.locator("#viewHome .mcard.park")
        check(dmon.locator(".mrow", has_text="월·수·금 아침 운동").count() == 1,
              "요일 다중: 월요일에도 보임")
        check(dmon.locator(".mrow.done", has_text="월·수·금 아침 운동").count() == 0,
              "요일 다중: 월요일엔 체크가 풀려 있음(날짜별)")
        dctx.add_init_script("window.__fixed = new Date('2026-12-08T09:00:00+09:00').getTime();")  # 화요일
        dpage.reload(wait_until="load")
        dpage.wait_for_selector("#viewHome .dash", timeout=15000)
        dpage.wait_for_timeout(700)
        check(dpage.locator("#viewHome .mcard.park .mrow", has_text="월·수·금 아침 운동").count() == 0,
              "요일 다중: 화요일엔 안 보임")
        open_tab(dpage, "todos")
        check(dpage.locator("#viewTodos .ownercard.park .checkrow", has_text="월·수·금 아침 운동").count() == 0,
              "요일 다중: 할 일 탭에서도 화요일엔 안 보임")

        # 구성원 카드의 ‘+ 할 일 추가’도 같은 창 — 거기서도 여러 요일
        open_tab(dpage, "home")
        dpage.locator('#viewHome .mcard.park [data-act="open-todo-add"]').click()
        dpage.wait_for_selector("#modal:not([hidden])")
        dpage.fill('#modal input[name="text"]', "카드에서 고른 요일")
        dpage.click('#modal .daytype [data-repeat="tue"]')
        dpage.click('#modal .daytype [data-repeat="thu"]')
        dpage.wait_for_timeout(120)
        check(day_on(dpage) == ["tue", "thu"]
              and dpage.input_value('#modal input[name="repeat"]') == "tue,thu",
              "요일 다중: 구성원 카드 창에서도 여러 요일 선택")
        dpage.click('#modal button[type="submit"]')
        dpage.wait_for_timeout(400)
        dstate3 = read_state(dpage)
        dcard_item = [x for x in dstate3["todos"] if x["text"] == "카드에서 고른 요일"]
        check(bool(dcard_item) and dcard_item[0].get("repeat") == "tue,thu"
              and dcard_item[0].get("owner") == "park",
              "요일 다중: 카드에서 넣은 항목도 repeat 'tue,thu'·담당자 아빠")

        # 예전(v40까지) 요일 하나짜리 저장값도 그대로
        dpage.evaluate("""() => {
          const st = JSON.parse(localStorage.getItem('dj-family-v1') || '{}');
          st.todos = (st.todos || []).concat([
            { id: 'legacy-wed', text: '옛 수요일 항목', date: '', owner: 'park', done: false, repeat: 'wed' }
          ]);
          localStorage.setItem('dj-family-v1', JSON.stringify(st));
        }""")
        dpage.reload(wait_until="load")
        dpage.wait_for_selector("#viewHome .dash", timeout=15000)
        dpage.wait_for_timeout(700)
        lrow = dpage.locator("#viewHome .mcard.park .mrow", has_text="옛 수요일 항목")
        check(lrow.count() == 0, "예전 요일 값: 화요일엔 안 보임")
        dctx.add_init_script("window.__fixed = new Date('2026-12-09T09:00:00+09:00').getTime();")  # 수요일
        dpage.reload(wait_until="load")
        dpage.wait_for_selector("#viewHome .dash", timeout=15000)
        dpage.wait_for_timeout(700)
        lrow = dpage.locator("#viewHome .mcard.park .mrow", has_text="옛 수요일 항목")
        check(lrow.count() == 1, "예전 요일 값: 수요일에 그대로 보임")
        check(lrow.locator(".badge").inner_text().strip() == "수", "예전 요일 값: 배지 ‘수’ 하나")
        lrow.locator(".chk").click()
        dpage.wait_for_timeout(400)
        open_tab(dpage, "todos")
        check(dpage.locator("#viewTodos .ownercard.park .checkrow.done", has_text="옛 수요일 항목").count() == 1,
              "예전 요일 값: 체크도 할 일 탭과 함께 동작")
        check(len(derrors) == 0, "요일 다중: 콘솔 오류 0건"
              + ("" if not derrors else " → " + json.dumps(derrors[:3], ensure_ascii=False)))
        dctx.close()

        # ============ 예전 할 일(repeat 없음) 그대로 ============
        lctx = clock_ctx(browser, "2026-12-02T09:00:00+09:00")
        lpage = lctx.new_page()
        lerrors = []
        lpage.on("console", lambda m: lerrors.append(m.text) if m.type == "error" else None)
        lpage.on("pageerror", lambda e: lerrors.append("pageerror: " + str(e)))
        lpage.on("dialog", lambda d: d.accept())
        lpage.goto(url, wait_until="load")
        lpage.wait_for_selector("#viewHome .dash", timeout=15000)
        lpage.evaluate("""() => {
          localStorage.setItem('dj-family-v1', JSON.stringify({ v: 1, todos: [
            { id: 'old1', text: '은행 들르기', date: '2026-12-02', owner: 'park', done: false },
            { id: 'old2', text: '지난 일', date: '2026-11-20', owner: 'park', done: true },
            { id: 'old3', text: '오늘 한 일', date: '2026-12-02', owner: 'park', done: true },
            { id: 'old4', text: '기한 지난 미완료', date: '2026-11-01', owner: 'park', done: false }
          ] }));
        }""")
        lpage.reload(wait_until="load")
        lpage.wait_for_selector("#viewHome .dash", timeout=15000)
        lpage.wait_for_timeout(700)
        open_tab(lpage, "todos")
        lcard = lpage.locator("#viewTodos .ownercard.park")
        ltext = lcard.inner_text()
        check("은행 들르기" in ltext, "예전 할 일: 안 한 것은 그대로 보임")
        check("지난 일" not in ltext, "예전 할 일: 완료·지난 날짜는 감춤(예전 규칙)")
        check(lcard.locator('.checkrow.done', has_text="오늘 한 일").count() == 1,
              "예전 할 일: 완료 표시 유지")
        check("기한 지난 미완료" in ltext, "예전 할 일: 기한 지났어도 안 했으면 보임(예전 규칙)")
        check(lcard.locator('.checkrow .badge').count() == 0, "예전 할 일: 반복 배지 없음")
        lcard.locator('.checkrow', has_text="은행 들르기").locator(".chk").click()
        lpage.wait_for_timeout(350)
        lstate = read_state(lpage)
        lold1 = [x for x in lstate["todos"] if x["id"] == "old1"][0]
        check(lold1.get("done") is True, "예전 할 일: 체크는 done 필드에 저장(예전 그대로)")
        check(all(x.get("repeat") == "" for x in lstate["todos"] if str(x.get("id", "")).startswith("old")),
              "예전 할 일: repeat 은 한 번('')으로 채워짐")
        check(len(lstate.get("todoDone") or {}) == 0, "예전 할 일: 날짜별 체크는 쓰지 않음")
        check(len(lerrors) == 0, "예전 할 일: 콘솔 오류 0건"
              + ("" if not lerrors else " → " + json.dumps(lerrors[:3], ensure_ascii=False)))
        lctx.close()

        # ============ 예주 오늘 타임스케줄 (시각을 화요일 16:40으로 고정) ============
        yctx = clock_ctx(browser, "2026-12-01T16:40:00+09:00")
        ypage = yctx.new_page()
        yerrors = []
        ypage.on("console", lambda m: yerrors.append(m.text) if m.type == "error" else None)
        ypage.on("pageerror", lambda e: yerrors.append("pageerror: " + str(e)))
        ypage.goto(url, wait_until="load")
        ypage.wait_for_selector("#viewHome .yejucard .ytl", timeout=15000)
        ypage.wait_for_timeout(300)
        yrows = ypage.evaluate("""() => Array.from(document.querySelectorAll('#viewHome .yejucard .ytl .ytli')).map((li) => ({
            state: li.className.replace('ytli', '').trim(),
            time: li.querySelector('.ytime').textContent.trim(),
            main: li.querySelector('.ymain').innerText.trim()
          }))""")
        check(len(yrows) == 4, "예주 타임스케줄: 화요일 항목 4개 (%d개)" % len(yrows))
        check([r["time"] for r in yrows] == ["14:40", "15:00", "16:30~17:30", "17:40~"],
              "예주 타임스케줄: 시간순 배지(%s)" % " / ".join(r["time"] for r in yrows))
        check([r["main"] for r in yrows][:2] == ["차량", "플라톤 독서토론 305동"],
              "예주 타임스케줄: 내용(차량·플라톤 독서토론 305동)")
        check([r["state"] for r in yrows] == ["done", "done", "now", "next"],
              "예주 타임스케줄: 16:40 기준 완료·완료·진행 중·예정 (%s)" % " ".join(r["state"] for r in yrows))
        check("진행 중" in yrows[2]["main"], "예주 타임스케줄: 진행 중 배지")
        check(ypage.locator("#viewHome .yejucard .ytli.done .ydot").first.inner_text().strip() == "✓",
              "예주 타임스케줄: 지난 항목은 체크 표시")

        # ---- 진행률 바 · 현재 시각 · 진행 중 미니 막대 · 다음 카운트다운 (16:40) ----
        yprog = ypage.evaluate("""() => {
            const w = document.querySelector('#viewHome .yejucard [data-ytl]');
            const track = w && w.querySelector('.yptrack');
            const fill = w && w.querySelector('.ypfill');
            const mark = w && w.querySelector('.ypmark');
            const tb = track ? track.getBoundingClientRect() : null;
            const now = w && w.querySelector('.ypnow');
            const state = w && w.querySelector('.ypstate');
            return {
              has: !!track,
              now: now ? now.textContent.trim() : '',
              state: state ? state.textContent.trim() : '',
              pct: track ? Number(track.getAttribute('aria-valuenow')) : -1,
              aria: track ? [track.getAttribute('aria-valuemin'), track.getAttribute('aria-valuemax')] : [],
              fillW: fill ? fill.getBoundingClientRect().width : 0,
              trackX: tb ? tb.x : 0,
              trackW: tb ? tb.width : 0,
              markX: mark ? mark.getBoundingClientRect().x : 0,
              markW: mark ? mark.getBoundingClientRect().width : 0,
              times: w ? Array.from(w.querySelectorAll('.yptimes span')).map((s) => s.textContent.trim()) : [],
              mins: w ? Array.from(w.querySelectorAll('.ymini')).map((m) => {
                    const f = m.querySelector('.yminifill');
                    return {w: m.getBoundingClientRect().width, f: f ? f.getBoundingClientRect().width : 0};
                  }) : [],
              metas: w ? Array.from(w.querySelectorAll('.ymeta')).map((m) => m.textContent.trim()) : [],
              badges: w ? Array.from(w.querySelectorAll('.ybadge')).map((b) => b.textContent.trim()) : []
            };
          }""")
        check(yprog["has"], "예주 진행률: 진행 바 표시")
        check(yprog["now"] == "지금 16:40", "예주 진행률: 현재 시각 표시 (%s)" % yprog["now"])
        check(yprog["pct"] == 52, "예주 진행률: 16:40은 14:40~18:30 중 52%% (%d%%) " % yprog["pct"])
        check(yprog["aria"] == ["0", "100"], "예주 진행률: aria-valuemin·max")
        check(yprog["state"] == "진행률 52% · 2/4 완료", "예주 진행률: 상태 문구 (%s)" % yprog["state"])
        fw = yprog["fillW"] / yprog["trackW"] if yprog["trackW"] else 0
        check(abs(fw - 0.52) < 0.03, "예주 진행률: 채움 막대가 52%%만큼 (%d%%)" % round(fw * 100))
        mx = (yprog["markX"] + yprog["markW"] / 2 - yprog["trackX"]) / yprog["trackW"] if yprog["trackW"] else 0
        check(abs(mx - 0.52) < 0.03, "예주 진행률: 현재 시각 마커가 52%% 자리 (%d%%)" % round(mx * 100))
        check(yprog["times"] == ["14:40", "18:30"], "예주 진행률: 트랙 양끝 시작·종료 시각 (%s)" % " ~ ".join(yprog["times"]))
        check(len(yprog["mins"]) == 1 and yprog["mins"][0]["w"] > 0
              and 0 < yprog["mins"][0]["f"] / yprog["mins"][0]["w"] < 1,
              "예주 진행률: 진행 중 항목에 미니 막대")
        mw = yprog["mins"][0]["f"] / yprog["mins"][0]["w"] if yprog["mins"] else 0
        check(abs(mw - 0.17) < 0.05, "예주 진행률: 미니 막대가 그 일정 안의 17%% (%d%%)" % round(mw * 100))
        check(yprog["metas"] == ["50분 남음", "1시간 뒤"], "예주 진행률: 남은 분·다음까지 (%s)" % " / ".join(yprog["metas"]))
        check(yprog["badges"] == ["진행 중", "다음"], "예주 진행률: 진행 중·다음 배지 (%s)" % "·".join(yprog["badges"]))
        check(60000 in ypage.evaluate("() => window.__intervals"),
              "예주 진행률: 60초 자동 갱신 타이머 설치 (%s)" % ypage.evaluate("() => window.__intervals"))

        if args.shots == "1":
            shot = os.path.join(OUT, "family_yeju_timeline_390.png")
            ypage.locator("#viewHome .yejucard").screenshot(path=shot)
            print("스크린샷:", shot)

        open_tab(ypage, "yeju")
        ypage.wait_for_timeout(300)
        check(ypage.locator("#viewYeju .ytl .ytli").count() == 4, "예주 탭: 오늘 타임스케줄도 같은 순서로")
        check(ypage.locator("#viewYeju .yprog .yptrack").count() == 1, "예주 탭: 진행 바도 함께")

        # ---- 자동 갱신: 시간이 지나면 진행 바·현재 시각이 따라 옴직임 (1분 타이머·화면 복귀 갱신) ----
        ypage.evaluate("""() => {
            window.__fixed = new Date('2026-12-01T17:50:00+09:00').getTime();
            document.dispatchEvent(new Event('visibilitychange'));
          }""")
        ypage.wait_for_timeout(300)
        auto = ypage.evaluate("""() => {
            const w = document.querySelector('#viewYeju [data-ytl]');
            return {
              now: w.querySelector('.ypnow').textContent.trim(),
              state: w.querySelector('.ypstate').textContent.trim(),
              pct: Number(w.querySelector('.yptrack').getAttribute('aria-valuenow')),
              nowRow: (w.querySelector('.ytli.now .ymain') || {}).textContent,
              nowMeta: (w.querySelector('.ytli.now .ymeta') || {}).textContent,
              done: w.querySelectorAll('.ytli.done').length
            };
          }""")
        check(auto["now"] == "지금 17:50", "예주 자동 갱신: 현재 시각이 17:50으로 바뀜 (%s)" % auto["now"])
        check(auto["pct"] == 83, "예주 자동 갱신: 진행률 52%% → 83%% (%d%%)" % auto["pct"])
        check(auto["state"] == "진행률 83% · 3/4 완료", "예주 자동 갱신: 상태 문구 (%s)" % auto["state"])
        check(auto["done"] == 3 and "수학" in (auto["nowRow"] or ""),
              "예주 자동 갱신: 진행 중 항목이 다음 일정으로 (%s)" % (auto["nowRow"] or "").strip())
        check((auto["nowMeta"] or "").strip() == "40분 남음", "예주 자동 갱신: 남은 분도 함께 (%s)" % (auto["nowMeta"] or "").strip())

        # ---- 일정 전부 지난 뒤(19:10) = 100%% · 오늘 일정 완료 ----
        fctx = clock_ctx(browser, "2026-12-01T19:10:00+09:00")
        fpage = fctx.new_page()
        ferrors = []
        fpage.on("console", lambda m: ferrors.append(m.text) if m.type == "error" else None)
        fpage.on("pageerror", lambda e: ferrors.append("pageerror: " + str(e)))
        fpage.goto(url, wait_until="load")
        fpage.wait_for_selector("#viewHome .yejucard .ytl", timeout=15000)
        fpage.wait_for_timeout(300)
        full = fpage.evaluate("""() => {
            const w = document.querySelector('#viewHome .yejucard [data-ytl]');
            const track = w.querySelector('.yptrack');
            const fill = w.querySelector('.ypfill');
            const mark = w.querySelector('.ypmark');
            const tb = track.getBoundingClientRect();
            return {
              now: w.querySelector('.ypnow').textContent.trim(),
              state: w.querySelector('.ypstate').textContent.trim(),
              pct: Number(track.getAttribute('aria-valuenow')),
              fillW: fill.getBoundingClientRect().width,
              trackW: tb.width,
              markX: (mark.getBoundingClientRect().x + mark.getBoundingClientRect().width / 2 - tb.x) / tb.width,
              done: w.querySelectorAll('.ytli.done').length,
              rows: w.querySelectorAll('.ytli').length,
              mins: w.querySelectorAll('.ymini').length,
              metas: Array.from(w.querySelectorAll('.ymeta')).length
            };
          }""")
        check(full["pct"] == 100, "예주 진행률: 모두 지나면 100%% (%d%%)" % full["pct"])
        check("오늘 일정 완료" in full["state"], "예주 진행률: 완료 상태 문구 (%s)" % full["state"])
        check(full["now"] == "지금 19:10", "예주 진행률: 끝난 뒤에도 현재 시각 표시 (%s)" % full["now"])
        check(full["done"] == 4 and full["rows"] == 4, "예주 진행률: 4개 모두 완료 표시")
        check(full["fillW"] / full["trackW"] >= 0.99, "예주 진행률: 채움 막대가 끝까지")
        check(full["markX"] >= 0.97, "예주 진행률: 마커가 트랙 끝에")
        check(full["mins"] == 0 and full["metas"] == 0, "예주 진행률: 끝난 뒤엔 남은 시간 표시 없음")
        check(len(ferrors) == 0, "예주 진행률(완료): 콘솔 오류 0건" +
              ("" if not ferrors else " → " + json.dumps(ferrors[:3], ensure_ascii=False)))
        fctx.close()

        # ---- 일정 시작 전(08:00) = 0%% · 첫 일정까지 남은 시간 ----
        bctx = clock_ctx(browser, "2026-12-01T08:00:00+09:00")
        bpage = bctx.new_page()
        berrors = []
        bpage.on("console", lambda m: berrors.append(m.text) if m.type == "error" else None)
        bpage.on("pageerror", lambda e: berrors.append("pageerror: " + str(e)))
        bpage.goto(url, wait_until="load")
        bpage.wait_for_selector("#viewHome .yejucard .ytl", timeout=15000)
        bpage.wait_for_timeout(300)
        before = bpage.evaluate("""() => {
            const w = document.querySelector('#viewHome .yejucard [data-ytl]');
            const track = w.querySelector('.yptrack');
            const fill = w.querySelector('.ypfill');
            const mark = w.querySelector('.ypmark');
            const tb = track.getBoundingClientRect();
            return {
              now: w.querySelector('.ypnow').textContent.trim(),
              state: w.querySelector('.ypstate').textContent.trim(),
              pct: Number(track.getAttribute('aria-valuenow')),
              fillW: fill.getBoundingClientRect().width,
              markX: (mark.getBoundingClientRect().x + mark.getBoundingClientRect().width / 2 - tb.x) / tb.width,
              next: Array.from(w.querySelectorAll('.ytli')).map((li) => li.className.replace('ytli', '').trim()),
              nextMeta: (w.querySelector('.ytli.next .ymeta') || {}).textContent
            };
          }""")
        check(before["pct"] == 0, "예주 진행률: 첫 일정 전엔 0%% (%d%%)" % before["pct"])
        check(before["state"] == "첫 일정까지 6시간 40분", "예주 진행률: 첫 일정까지 남은 시간 (%s)" % before["state"])
        check(before["fillW"] < 2 and before["markX"] <= 0.02, "예주 진행률: 채움 0 · 마커 왼쪽 끝")
        check(before["next"][0] == "next", "예주 진행률: 첫 일정이 ‘다음’ (%s)" % before["next"][0])
        check("6시간 40분 뒤" in (before["nextMeta"] or ""), "예주 진행률: 첫 일정 카운트다운 (%s)" % before["nextMeta"])
        check(len(berrors) == 0, "예주 진행률(시작 전): 콘솔 오류 0건" +
              ("" if not berrors else " → " + json.dumps(berrors[:3], ensure_ascii=False)))
        bctx.close()

        # ---- 태블릿(1024)에서 같은 카드 ----
        tctx_tl = clock_ctx(browser, "2026-12-01T16:40:00+09:00", width=1024, height=768, mobile=False)
        tpage_tl = tctx_tl.new_page()
        tlerrors = []
        tpage_tl.on("console", lambda m: tlerrors.append(m.text) if m.type == "error" else None)
        tpage_tl.on("pageerror", lambda e: tlerrors.append("pageerror: " + str(e)))
        tpage_tl.goto(url, wait_until="load")
        tpage_tl.wait_for_selector("#viewHome .yejucard .yptrack", timeout=15000)
        tpage_tl.wait_for_timeout(400)
        check(tpage_tl.locator("#viewHome .yejucard .yprog .yptrack").is_visible(),
              "태블릿: 예주 카드의 진행 바 표시")
        if args.shots == "1":
            shot = os.path.join(OUT, "family_yeju_timeline_1024.png")
            tpage_tl.locator("#viewHome .yejucard").screenshot(path=shot)
            print("스크린샷:", shot)
        check(len(tlerrors) == 0, "태블릿(예주 진행률): 콘솔 오류 0건" +
              ("" if not tlerrors else " → " + json.dumps(tlerrors[:3], ensure_ascii=False)))
        tctx_tl.close()

        check(len(yerrors) == 0, "예주 타임스케줄: 콘솔 오류 0건" +
              ("" if not yerrors else " → " + json.dumps(yerrors[:3], ensure_ascii=False)))
        yctx.close()

        # ============ 태블릿 (1024×768) ============
        tctx = browser.new_context(
            viewport={"width": 1024, "height": 768},
            device_scale_factor=2,
            is_mobile=False,
            has_touch=False,
            locale="ko-KR",
            timezone_id="Asia/Seoul",
            service_workers="block",
        )
        route_weather(tctx)
        route_baeccha(tctx)
        route_preview(tctx)
        tpage = tctx.new_page()
        terrors = []
        tpage.on("console", lambda m: terrors.append(m.text) if m.type == "error" else None)
        tpage.on("pageerror", lambda e: terrors.append("pageerror: " + str(e)))
        tpage.on("dialog", lambda d: d.accept())
        tpage.goto(url, wait_until="load")
        tpage.wait_for_selector("#viewHome .dash", timeout=15000)
        tpage.wait_for_timeout(800)

        check(tpage.locator("#sidebar").is_visible(), "태블릿: 왼쪽 세로 메뉴 표시")
        check(not tpage.locator("#tabbar").is_visible(), "태블릿: 하단 탭은 숨김")
        want_nav = (["홈", "공부방", "근무표", "앨범", "할 일", "채팅", "가정통신문", "날씨", "시간표", "메모", "설정"] if album_on
                    else ["홈", "공부방", "근무표", "할 일", "채팅", "가정통신문", "날씨", "시간표", "메모", "설정"])
        check(tpage.locator("#sidebar [data-tab]:visible").count() == len(want_nav),
              "태블릿: 메뉴 %d개(설정 포함)" % len(want_nav))
        nav_labels = [t.strip() for t in tpage.evaluate("""() => Array.from(document.querySelectorAll('#sidebar [data-tab]'))
            .filter((b) => !b.hidden).map((b) => b.querySelector('.sbl').textContent)""")]
        check(nav_labels == want_nav, "태블릿: 메뉴 이름(%s)" % "·".join(want_nav))

        boxes = tpage.evaluate("""() => {
          const r = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return {x: b.x, y: b.y, w: b.width, h: b.height}; };
          const cards = Array.from(document.querySelectorAll('#viewHome .mcard')).map((el) => { const b = el.getBoundingClientRect(); return {x: b.x, y: b.y, w: b.width, h: b.height}; });
          return { cal: r('#viewHome .calcard'), meal: r('#viewHome [data-mealcard]'), sched: r('#viewHome [data-schedcard]'),
                   strip: r('#viewHome .schoolstrip'), yeju: r('#viewHome .yejucard'), members: cards, sidebar: r('#sidebar') };
        }""")
        check(boxes["cal"] is None, "태블릿: 홈에 달력 카드가 없음(근무표 탭으로 이동)")
        check(boxes["meal"] is not None and boxes["sched"] is not None
              and abs(boxes["meal"]["y"] - boxes["sched"]["y"]) <= 2 and boxes["meal"]["x"] < boxes["sched"]["x"],
              "태블릿: 급식·학사일정 카드가 나란히 자리를 잡음")
        check(boxes["meal"]["y"] < boxes["strip"]["y"] < boxes["yeju"]["y"] < boxes["members"][0]["y"],
              "태블릿: 홈 순서가 급식·학사일정 → 학교 정보 → 예주 오늘 → 구성원 카드 (%.0f < %.0f < %.0f < %.0f)"
              % (boxes["meal"]["y"], boxes["strip"]["y"], boxes["yeju"]["y"], boxes["members"][0]["y"]))
        check(len(boxes["members"]) == 1, "태블릿: 구성원 카드는 한 장")
        tab_x = tpage.evaluate("""() => Array.from(document.querySelectorAll('#viewHome .mtab'))
            .map((b) => b.getBoundingClientRect().x)""")
        check(len(tab_x) == 3 and tab_x[0] < tab_x[1] < tab_x[2],
              "태블릿: 사람 탭 3개가 왼쪽부터 나란히 (%s)" % [round(x) for x in tab_x])
        check(boxes["sidebar"]["h"] >= 700, "태블릿: 왼쪽 메뉴가 화면 높이를 채움")

        tpage.click('#sidebar [data-tab="letters"]')
        tpage.wait_for_timeout(250)
        check(tpage.locator("#viewLetters .sectionhead").is_visible(), "태블릿: 가정통신문으로 이동")
        check("active" in (tpage.locator('#sidebar [data-tab="letters"]').get_attribute("class") or ""),
              "태블릿: 지금 화면 메뉴가 켜짐")
        tpage.click('#sidebar [data-tab="todos"]')
        tpage.wait_for_timeout(250)
        check(tpage.locator("#viewTodos .ownercard").count() == 3, "태블릿: 할 일 화면")
        tpage.click('#sidebar [data-tab="settings"]')
        tpage.wait_for_timeout(250)
        check(tpage.locator("#viewSettings .setrow").count() >= 2, "태블릿: 설정 화면")
        tpage.click('#sidebar [data-tab="home"]')
        tpage.wait_for_timeout(400)

        tpage.click('#sidebar [data-tab="shift"]')
        tpage.wait_for_selector("#viewShift #calCard .cald", timeout=15000)
        check(tpage.locator("#viewShift .calhead .caltitle").inner_text().strip() == this_month_title,
              "태블릿: 근무표 탭에 이번 달 달력")
        title = tpage.locator("#viewShift .calhead .caltitle").inner_text().strip()
        tpage.click('#viewShift [data-act="cal-next"]')
        tpage.wait_for_timeout(250)
        check(tpage.locator("#viewShift .calhead .caltitle").inner_text().strip() != title, "태블릿: 근무표 달력 다음 달")
        tpage.click('#viewShift [data-act="cal-today"]')
        tpage.wait_for_timeout(250)

        tpage.click('#sidebar [data-tab="weather"]')
        tpage.wait_for_timeout(500)
        check(tpage.locator("#viewWeather .wxgrid").count() == 1, "태블릿: 날씨 화면")
        tpage.click('#sidebar [data-tab="home"]')
        tpage.wait_for_timeout(400)

        seed_demo(tpage, today,
                  (now_local + datetime.timedelta(days=2)).strftime("%Y-%m-%d"),
                  (now_local + datetime.timedelta(days=4)).strftime("%Y-%m-%d"))
        check(tpage.locator("#viewHome .mcard.park .mrow").count() >= 1, "태블릿: 예시 내용으로 카드 표시")
        check(tpage.locator("#viewHome .mcard.park .mrow.notice").count() >= 1, "태블릿: 전달사항 표시")

        if args.shots == "1":
            tpage.screenshot(path=os.path.join(OUT, "family_v2_tablet_1024.png"))
            print("스크린샷:", os.path.join(OUT, "family_v2_tablet_1024.png"))
            tpage.click('#sidebar [data-tab="shift"]')
            tpage.wait_for_timeout(500)
            tpage.screenshot(path=os.path.join(OUT, "family_cal_tablet_1024.png"))
            print("스크린샷:", os.path.join(OUT, "family_cal_tablet_1024.png"))
            tpage.click('#sidebar [data-tab="letters"]')
            tpage.wait_for_timeout(400)
            tpage.screenshot(path=os.path.join(OUT, "family_v2_tablet_letters.png"))

        check(len(terrors) == 0, "태블릿: 콘솔 오류 0건" + ("" if not terrors else " → " + json.dumps(terrors[:5], ensure_ascii=False)))
        tctx.close()
        browser.close()

    if server:
        server.shutdown()

    failed = [r for r in results if not r[0]]
    print("\n결과: %d개 중 %d개 통과" % (len(results), len(results) - len(failed)))
    if failed:
        for _, label in failed:
            print("  실패:", label)
        raise SystemExit(1)


if __name__ == "__main__":
    main()
