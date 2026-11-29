"""Sinh icon PNG 16/32/48/128 cho extension (nút tròn kiểu AssistiveTouch + chữ 文).

Chạy:  .venv/Scripts/python extension/tools/make_icons.py
"""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent.parent / "icons"
FONT_CANDIDATES = [
    r"C:\Windows\Fonts\msyhbd.ttc",
    r"C:\Windows\Fonts\msyh.ttc",
    r"C:\Windows\Fonts\YuGothB.ttc",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
]


def _font(px: int) -> ImageFont.ImageFont:
    for f in FONT_CANDIDATES:
        if Path(f).exists():
            return ImageFont.truetype(f, px)
    return ImageFont.load_default()


def make(size: int) -> Image.Image:
    s = 8  # vẽ lớn rồi thu nhỏ cho mịn
    n = size * s
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pad = int(n * 0.03)
    d.ellipse([pad, pad, n - pad, n - pad], fill=(37, 99, 235, 255))
    r = n * 0.34
    c = n / 2
    d.ellipse([c - r, c - r, c + r, c + r], fill=(255, 255, 255, 255))
    font = _font(int(n * 0.42))
    d.text((c, c + n * 0.01), "文", font=font, fill=(29, 78, 216, 255), anchor="mm")
    return img.resize((size, size), Image.LANCZOS)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for size in (16, 32, 48, 128):
        p = OUT / f"icon{size}.png"
        make(size).save(p)
        print("wrote", p)


if __name__ == "__main__":
    main()
