#!/usr/bin/env python3
"""우리 가족 앱 아이콘을 만든다. 실행: python3 tools/make_icons.py"""
import os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "icons")
BLUE = (29, 78, 216, 255)
BLUE_D = (26, 63, 176, 255)
WHITE = (255, 255, 255, 255)
ROSE = (225, 29, 72, 255)


def heart(d, cx, cy, s, fill):
    """간단한 하트 모양."""
    r = s * 0.28
    d.ellipse([cx - s * 0.5, cy - s * 0.42, cx - s * 0.5 + 2 * r, cy - s * 0.42 + 2 * r], fill=fill)
    d.ellipse([cx + s * 0.5 - 2 * r, cy - s * 0.42, cx + s * 0.5, cy - s * 0.42 + 2 * r], fill=fill)
    d.polygon([(cx - s * 0.5, cy - s * 0.14), (cx + s * 0.5, cy - s * 0.14), (cx, cy + s * 0.5)], fill=fill)


def draw_icon(size, pad=0.0, rounded=True):
    S = size * 4  # 4배로 그린 뒤 줄여서 가장자리를 부드럽게
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    inset = S * pad
    box = [inset, inset, S - inset, S - inset]
    if rounded:
        d.rounded_rectangle(box, radius=int(S * 0.22), fill=BLUE)
    else:
        d.rectangle(box, fill=BLUE)

    k = 1.0 - 2 * pad
    def X(f): return inset + f * S * k
    def Y(f): return inset + f * S * k

    # 지붕
    d.polygon([(X(0.5), Y(0.20)), (X(0.86), Y(0.48)), (X(0.14), Y(0.48))], fill=WHITE)
    # 몸통
    d.rounded_rectangle([X(0.22), Y(0.44), X(0.78), Y(0.80)], radius=int(S * 0.04), fill=WHITE)
    # 하트(가운데)
    heart(d, X(0.5), Y(0.60), S * 0.20 * k, ROSE)

    return img.resize((size, size), Image.LANCZOS)


def main():
    os.makedirs(OUT, exist_ok=True)
    draw_icon(192).save(os.path.join(OUT, "icon-192.png"))
    draw_icon(512).save(os.path.join(OUT, "icon-512.png"))
    draw_icon(512, pad=0.10).save(os.path.join(OUT, "icon-maskable-512.png"))
    draw_icon(180).save(os.path.join(OUT, "apple-touch-icon.png"))
    draw_icon(32).save(os.path.join(OUT, "favicon-32.png"))

    svg = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="우리 가족">
  <rect width="100" height="100" rx="22" fill="#1d4ed8"/>
  <polygon points="50,20 86,48 14,48" fill="#ffffff"/>
  <rect x="22" y="44" width="56" height="36" rx="4" fill="#ffffff"/>
  <path d="M50 72c-9-6-14-11-14-16a7 7 0 0 1 14-3 7 7 0 0 1 14 3c0 5-5 10-14 16z" fill="#e11d48"/>
</svg>
"""
    with open(os.path.join(OUT, "icon.svg"), "w", encoding="utf-8") as f:
        f.write(svg)
    print("아이콘 생성 완료:", OUT)


if __name__ == "__main__":
    main()
