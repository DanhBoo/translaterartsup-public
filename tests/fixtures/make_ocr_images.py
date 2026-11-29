"""Sinh ảnh test OCR (tests/fixtures/ocr_*.png) bằng Pillow + font Windows.

Chạy lại khi cần:  .venv\\Scripts\\python tests\\fixtures\\make_ocr_images.py
Mỗi ảnh có 2 "bóng thoại" (ellipse viền đen) cách xa nhau -> test gộp khối.
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent
FONTS = Path(r"C:\Windows\Fonts")


def _font(name: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONTS / name), size)


def _bubble(draw: ImageDraw.ImageDraw, box: tuple[int, int, int, int]) -> None:
    draw.ellipse(box, outline="black", width=3)


def horizontal(name: str, font: str, size: int, bubbles: list[tuple[tuple[int, int], list[str]]],
               canvas: tuple[int, int]) -> None:
    img = Image.new("RGB", canvas, "white")
    d = ImageDraw.Draw(img)
    f = _font(font, size)
    for (x, y), lines in bubbles:
        widths = [d.textlength(s, font=f) for s in lines]
        w = int(max(widths))
        h = int(len(lines) * size * 1.35)
        _bubble(d, (x - size * 2, y - size * 2, x + w + size * 2, y + h + size * 2))
        for i, s in enumerate(lines):
            d.text((x, y + i * size * 1.35), s, fill="black", font=f)
    img.save(OUT / name)


def vertical(name: str, font: str, size: int, bubbles: list[tuple[tuple[int, int], list[str]]],
             canvas: tuple[int, int]) -> None:
    """Chữ dọc: mỗi chuỗi là một cột, cột đầu tiên nằm bên PHẢI (đọc phải -> trái)."""
    img = Image.new("RGB", canvas, "white")
    d = ImageDraw.Draw(img)
    f = _font(font, size)
    step = int(size * 1.1)
    col_gap = int(size * 1.5)
    for (right_x, top_y), cols in bubbles:
        tallest = max(len(c) for c in cols) * step
        left_x = right_x - (len(cols) - 1) * col_gap
        _bubble(d, (left_x - size * 2, top_y - size * 2, right_x + size * 3, top_y + tallest + size * 2))
        for ci, col in enumerate(cols):
            x = right_x - ci * col_gap
            for ri, ch in enumerate(col):
                d.text((x, top_y + ri * step), ch, fill="black", font=f)
    img.save(OUT / name)


def manga_page(name: str) -> None:
    """Trang kiểu manga: nền screentone xám có nhiễu, 3 bóng thoại trắng chữ dọc cỡ nhỏ (26px)."""
    import random

    rnd = random.Random(7)
    w, h = 900, 1100
    img = Image.new("RGB", (w, h), (205, 205, 205))
    d = ImageDraw.Draw(img)
    for _ in range(9000):                       # chấm screentone
        x, y = rnd.randrange(w), rnd.randrange(h)
        d.ellipse((x, y, x + 3, y + 3), fill=(120, 120, 120))
    d.rectangle((20, 20, w - 20, h - 20), outline="black", width=6)   # khung tranh
    d.line((20, 560, w - 20, 560), fill="black", width=6)
    f = _font("YuGothM.ttc", 26)
    step, col_gap = 29, 38
    bubbles = [  # (cạnh phải cột đầu, đỉnh, các cột) — đọc phải -> trái
        ((780, 80), ["おい、聞いてるのか", "早く来い"]),
        ((330, 120), ["今行くから", "怒らないで"]),
        ((620, 650), ["明日は雨らしいよ", "傘を持って行こう", "そうだね"]),
    ]
    for (right_x, top_y), cols in bubbles:
        tallest = max(len(c) for c in cols) * step
        left_x = right_x - (len(cols) - 1) * col_gap
        box = (left_x - 45, top_y - 40, right_x + 70, top_y + tallest + 40)
        d.ellipse(box, fill="white", outline="black", width=3)
        for ci, col in enumerate(cols):
            x = right_x - ci * col_gap
            for ri, ch in enumerate(col):
                d.text((x, top_y + ri * step), ch, fill="black", font=f)
    img.save(OUT / name)


def main() -> None:
    horizontal("ocr_zh.png", "msyh.ttc", 36, [
        ((80, 80), ["林动，你终于来了。", "我们等你很久了。"]),
        ((420, 420), ["师父说今天", "要去山上练剑。"]),
    ], (900, 700))
    horizontal("ocr_en.png", "arial.ttf", 34, [
        ((80, 80), ["WHERE ARE YOU GOING?", "WAIT FOR ME!"]),
        ((420, 430), ["I'll be back", "before dinner."]),
    ], (900, 700))
    horizontal("ocr_ja_h.png", "YuGothM.ttc", 36, [
        ((80, 80), ["今日はいい天気ですね。", "散歩に行きましょう。"]),
        ((420, 430), ["駅の前で", "待っています。"]),
    ], (900, 700))
    horizontal("ocr_vi.png", "arial.ttf", 34, [
        ((80, 80), ["Xin chào, anh khỏe không?", "Tôi đợi anh lâu rồi."]),
        ((420, 430), ["Ngày mai", "trời sẽ mưa."]),
    ], (900, 700))
    vertical("ocr_ja_v.png", "YuGothM.ttc", 40, [
        ((640, 90), ["どこへ行くの", "待ってよ！"]),
        ((230, 330), ["すぐに戻る", "心配するな"]),
    ], (800, 720))
    vertical("ocr_zh_v.png", "msjh.ttc", 40, [
        ((640, 90), ["你終於來了", "我等你很久"]),
        ((230, 330), ["師父說今天", "要去練劍"]),
    ], (800, 720))
    manga_page("ocr_ja_manga.png")


if __name__ == "__main__":
    main()
