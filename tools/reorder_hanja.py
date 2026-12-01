#!/usr/bin/env python3
"""hanja.js 의 292자를 '쉬운 글자 → 어려운 글자' 순서로 다시 배열합니다.

- 항목 내용(한자·뜻·음·예시 단어)은 그대로 두고 순서만 바꿉니다.
- 재배열 전후 집합이 같은지, 개수·중복을 검사하고 다르면 파일을 쓰지 않습니다.
- 사용: python3 tools/reorder_hanja.py            (검사만)
        python3 tools/reorder_hanja.py --write    (hanja.js 다시 쓰기)
"""
import re
import sys
import os

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATH = os.path.join(HERE, "hanja.js")

# 새 차례: (묶음 제목, 글자들) — 제목은 파일의 /* ---- ... ---- */ 주석이 됩니다.
BLOCKS = [
    ("1단계 · 가장 쉬운 글자: 숫자와 크기",
     "一二三四五六七八九十百千萬大中小"),
    ("1단계 · 가장 쉬운 글자: 사람과 몸",
     "人口目耳手足"),
    ("1단계 · 가장 쉬운 글자: 날과 때 (요일·계절)",
     "日月火水木金土時分週曜昨今年期每歲午春夏秋冬陽陰"),
    ("2단계 · 기초 명사: 가족과 사람",
     "子女男父母兄弟姊妹友親戚家庭姓名者主民王老幼育住所屋房園公共同"),
    ("2단계 · 기초 명사: 우리 동네",
     "邑洞市村道路橋"),
    ("2단계 · 기초 명사: 산과 바다, 하늘과 땅",
     "山川江海天地石林森樹花草葉根果米魚鳥牛羊犬馬虎龍象雨雪風雲晴星空氣光明暗白黑靑紅色太極宇宙"),
    ("3단계 · 학교와 공부",
     "學校敎室生先習讀書冊筆紙圖畵歌舞音樂語言問答知思考數算計科級等初題試驗力體會堂"),
    ("4단계 · 몸과 건강 (병원·약국)",
     "病藥醫院齒眼鏡"),
    ("5단계 · 생활: 나가고 다니는 일",
     "出入見行走立座車驛停"),
    ("5단계 · 생활: 마을과 들, 물가",
     "港島農田野湖池泉"),
    ("5단계 · 생활: 먹고 입고 씻는 일",
     "食飮洗着服帽傘衣茶飯肉菜味香"),
    ("6단계 · 여러 가지 동작",
     "待送歸得失合作用使活動成始終全部切助"),
    ("6단계 · 살림에 쓰는 사물과 도구",
     "物事業自轉汽商店"),
    ("6단계 · 이웃과 안전",
     "通交便信警察消防治"),
    ("6단계 · 편안함과 화합",
     "安平和"),
    ("7단계 · 방향과 위치",
     "上下左右前後內外間半"),
    ("8단계 · 크기와 정도를 나타내는 말",
     "高低長短多少新古本"),
    ("8단계 · 모양과 선",
     "正直曲圓方角線面點"),
    ("9단계 · 세는 말",
     "組個張卷雙對反"),
    ("9단계 · 마음과 생각",
     "心愛情感謝笑喜悲怒幸福祝"),
]

HEADER = """/* 매일 한자 한 자 — 초등 3학년이 배우기 쉬운 글자부터 어려운 글자로
   - 한 항목: [한자, 뜻(새김), 음, 예시 단어1, 예시 단어2]
   - 목록에 적힌 차례대로 하루에 한 자씩 나갑니다(app.js 의 hanjaIndexOf).
     기준일 2026-12-02 가 첫 글자(一)이고, 날짜가 바뀌면 자동으로 다음 글자로 넘어갑니다.
   - 차례는 2026-12-02 사용자 요청으로 '쉬운 글자 → 어려운 글자'로 다시 정리했습니다:
     숫자·기본 글자 → 기초 명사(가족·동네·자연) → 학교·공부 → 생활·도구 →
     방향·위치 → 크기·모양 → 마음. 같은 난이도 안에서는 뜻이 이어지는 글자를 붙여 두었습니다.
   - 끝까지 다 보면 다시 처음부터 복습합니다. 새 한자는 이 목록 끝에 한 줄만 더하면
     자동으로 이어집니다(순서를 바꾸면 이미 지나간 날의 한자가 달라지니 끝에만 더하세요).
   - 예시 단어는 그 한자가 들어간 말로, 3학년이 뜻을 짐작할 수 있는 쉬운 것만 골랐습니다. */

export const HANJA = [
"""

FOOTER = """].map(function (row) {
  return { han: row[0], mean: row[1], eum: row[2], words: [row[3], row[4]] };
});
"""

ENTRY_RE = re.compile(r"^\s*\['(.*?)', '(.*?)', '(.*?)', '(.*?)', '(.*?)'\](?:,)?\s*$")


def read_entries(src):
    """파일에서 (한자, 뜻, 음, 예시1, 예시2) 를 읽은 차례대로."""
    rows = []
    for line in src.split("\n"):
        m = ENTRY_RE.match(line)
        if m:
            rows.append(m.groups())
    return rows


def main():
    src = open(PATH, encoding="utf-8").read()
    old = read_entries(src)

    plan = []           # 새 차례의 글자들
    for title, chars in BLOCKS:
        for ch in chars:
            plan.append(ch)

    by_char = {r[0]: r for r in old}
    problems = []

    # 1) 새 차례에 같은 글자가 두 번 나오는지
    seen = {}
    for ch in plan:
        seen[ch] = seen.get(ch, 0) + 1
    dups_in_plan = [c for c, n in seen.items() if n > 1]
    if dups_in_plan:
        problems.append("새 차례에 중복: %s" % " ".join(dups_in_plan))

    # 2) 새 차례에 없는 글자(빠뜨린 글자)
    missing = [r[0] for r in old if r[0] not in seen]
    if missing:
        problems.append("빠뜨린 글자 %d자: %s" % (len(missing), " ".join(missing)))

    # 3) 목록에 없던 글자를 새로 넣었는지
    extra = [c for c in seen if c not in by_char]
    if extra:
        problems.append("새로 넣은 글자: %s" % " ".join(extra))

    # 4) 원래 목록 자체의 중복
    old_chars = [r[0] for r in old]
    if len(old_chars) != len(set(old_chars)):
        problems.append("원래 목록에 중복이 있음")

    print("재배열 전: %d자 (중복 %d)" % (len(old), len(old_chars) - len(set(old_chars))))
    print("재배열 후: %d자 (중복 %d)" % (len(plan), len(plan) - len(seen)))
    print("집합 동일:", set(old_chars) == set(plan))
    print("첫 글자:", plan[0], "/ 마지막 글자:", plan[-1])

    if problems:
        print("!! 문제:", *problems, sep="\n  - ")
        return 1

    if "--write" in sys.argv:
        blocks = []
        for title, chars in BLOCKS:
            body = []
            for ch in chars:
                row = by_char[ch]
                body.append("  ['%s', '%s', '%s', '%s', '%s']," % row)
            blocks.append("  /* ---- %s ---- */\n" % title + "\n".join(body))
        text = HEADER.rstrip("\n") + "\n" + "\n\n".join(blocks) + "\n" + FOOTER
        open(PATH, "w", encoding="utf-8").write(text)
        print("hanja.js 다시 씀")

        # 쓴 파일을 다시 읽어 검사
        again = read_entries(open(PATH, encoding="utf-8").read())
        print("다시 읽은 개수:", len(again), "| 집합 동일:", set(r[0] for r in again) == set(old_chars))
    return 0


if __name__ == "__main__":
    sys.exit(main())
