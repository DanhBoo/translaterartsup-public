"""Sinh ảnh test kiểu webtoon (dài, có bóng thoại chữ Nhật / Trung) cho test/harness.html.

Ghi: test/assets/webtoon_{ja,zh}.png + test/assets/bubbles.json (bbox từng bóng thoại theo pixel ảnh,
kèm chữ gốc) — chrome-shim.js dùng file này để giả lập /api/comic/translate.

Chạy:  .venv/Scripts/python extension/test/make_assets.py
"""

from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent / "assets"
W, H = 720, 2600

FONTS = {
    "ja": [r"C:\Windows\Fonts\YuGothB.ttc", r"C:\Windows\Fonts\msgothic.ttc"],
    "zh": [r"C:\Windows\Fonts\msyhbd.ttc", r"C:\Windows\Fonts\msyh.ttc", r"C:\Windows\Fonts\simsun.ttc"],
}

PAGES = {
    "ja": [
        ("おはよう！今日は早いね。", (60, 180)),
        ("あの人は誰ですか？", (380, 640)),
        ("ここから逃げよう！", (90, 1150)),
        ("ありがとう、先生。", (330, 1700)),
        ("また明日ね。", (120, 2250)),
    ],
    "zh": [
        ("你终于来了，我等你很久了。", (50, 200)),
        ("这里是天玄宗的山门。", (360, 700)),
        ("师兄，快跑！", (80, 1250)),
        ("我一定会变强的。", (340, 1800)),
        ("明天见。", (140, 2300)),
    ],
}


def font(lang: str, px: int) -> ImageFont.ImageFont:
    for f in FONTS[lang]:
        if Path(f).exists():
            return ImageFont.truetype(f, px)
    raise SystemExit(f"không tìm thấy font cho {lang}")


def wrap(text: str, f: ImageFont.ImageFont, max_w: int, d: ImageDraw.ImageDraw) -> list[str]:
    lines, cur = [], ""
    for ch in text:
        if d.textlength(cur + ch, font=f) > max_w and cur:
            lines.append(cur)
            cur = ch
        else:
            cur += ch
    if cur:
        lines.append(cur)
    return lines


def make(lang: str) -> list[dict]:
    img = Image.new("RGB", (W, H), (236, 240, 245))
    d = ImageDraw.Draw(img)
    # Khung tranh + "nhân vật" đơn giản để giống webtoon.
    colors = [(190, 210, 235), (235, 205, 190), (205, 230, 200), (230, 215, 240), (240, 230, 190)]
    for i in range(5):
        y0 = 40 + i * 510
        d.rectangle([24, y0, W - 24, y0 + 470], fill=colors[i], outline=(40, 40, 40), width=4)
        cx = 200 + (i % 2) * 320
        d.ellipse([cx - 70, y0 + 230, cx + 70, y0 + 370], fill=(250, 225, 200), outline=(60, 40, 30), width=3)
        d.rectangle([cx - 90, y0 + 370, cx + 90, y0 + 468], fill=(80, 90, 120))
    f = font(lang, 30)
    bubbles = []
    for text, (x, y) in PAGES[lang]:
        lines = wrap(text, f, 250, d)
        lh = 40
        tw = max(int(d.textlength(ln, font=f)) for ln in lines)
        th = lh * len(lines)
        bw, bh = tw + 70, th + 60
        d.ellipse([x, y, x + bw, y + bh], fill=(255, 255, 255), outline=(20, 20, 20), width=3)
        tx, ty = x + (bw - tw) // 2, y + (bh - th) // 2
        for k, ln in enumerate(lines):
            d.text((tx, ty + k * lh), ln, font=f, fill=(10, 10, 10))
        bubbles.append({"bbox": [tx - 4, ty - 4, tw + 8, th + 8], "text": "\n".join(lines)})
    p = OUT / f"webtoon_{lang}.png"
    img.save(p, optimize=True)
    print("wrote", p)
    return bubbles


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    data = {"width": W, "height": H, "images": {f"webtoon_{lang}.png": make(lang) for lang in PAGES}}
    (OUT / "bubbles.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print("wrote", OUT / "bubbles.json")


if __name__ == "__main__":
    main()
