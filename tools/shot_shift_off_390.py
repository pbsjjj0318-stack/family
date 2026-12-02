#!/usr/bin/env python3
"""보고용 스크린샷 — 근무표 탭(390px)에서 휴무 테두리와 '오늘' 글자 확인.

    python3 tools/shot_shift_off_390.py

시각을 2026-12-02(수) 09:00 로 고정해 오늘 칸을 만들고, 근무표 탭 달력을 찍습니다.
앱은 처음 열 때 오늘을 골라 두므로(파란 선택 테두리), 다른 날을 눌렀다 닫아
오늘 칸이 휴무 빨간 테두리 + '오늘' 글자로 보이는 상태를 찍습니다.
만드는 파일:
  downloads/family_shift_off_border_390.png   근무표 탭 전체(달력 + 범례)
  downloads/family_shift_off_cell_390.png     오늘(12월 2일) 칸 확대
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from playwright.sync_api import sync_playwright  # noqa: E402

from test_app import HERE, OUT, clock_ctx, open_tab, serve  # noqa: E402


def main():
    httpd = serve(HERE)
    base = "http://127.0.0.1:%d/" % httpd.server_address[1]
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = clock_ctx(b, "2026-12-02T09:00:00+09:00")
        page = ctx.new_page()
        page.on("dialog", lambda d: d.accept())
        page.goto(base + "index.html", wait_until="load")
        page.wait_for_selector("#viewHome .dash", timeout=15000)
        open_tab(page, "shift")
        page.wait_for_selector("#viewShift .calgrid .cald", timeout=15000)
        page.wait_for_timeout(1500)

        # 다른 날(3일)을 눌러 팝업을 열었다 닫아, 오늘(2일) 칸이 선택에서 풀리게 합니다.
        page.click('#viewShift .calgrid .cald[data-date="2026-12-03"]')
        page.wait_for_timeout(700)
        page.click("#dayPopupClose")
        page.wait_for_timeout(600)

        shift = page.locator("#viewShift")
        shift.screenshot(path=os.path.join(OUT, "family_shift_off_border_390.png"))
        print("스크린샷:", os.path.join(OUT, "family_shift_off_border_390.png"))

        cell = page.locator("#viewShift .calgrid .cald.today").first
        cell.screenshot(path=os.path.join(OUT, "family_shift_off_cell_390.png"))
        print("스크린샷:", os.path.join(OUT, "family_shift_off_cell_390.png"))
        print("오늘 칸 class:", cell.get_attribute("class"))
        print("오늘 칸 글자:", cell.inner_text().strip().replace("\n", " / "))

        ctx.close()
        b.close()
    httpd.shutdown()


if __name__ == "__main__":
    main()
