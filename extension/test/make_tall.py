"""Sinh 6 ảnh webtoon CAO (800x5000) cho test/pagemode.html: bóng thoại nằm đúng vùng chồng lát (1480-1600)
và vắt ngang ranh giới lát (1570-1670) để kiểm cắt lát + gộp khối.
Ghi test/assets/tall_{1..6}.png + tall.json (bbox từng bóng thoại theo pixel ảnh)."""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent / "assets"
W, H = 800, 5000
F = None
for f in (r"C:\Windows\Fonts\msyhbd.ttc", r"C:\Windows\Fonts\msyh.ttc", r"C:\Windows\Fonts\simsun.ttc"):
    if Path(f).exists():
        F = ImageFont.truetype(f, 32)
        break
assert F, "thiếu font Trung"
YS = [300, 1510, 1572, 2800, 3500, 4400]
TEXTS = ["你终于来了。", "这里是山门。", "师兄，快跑！", "我一定会变强。", "明天见。", "好久不见。"]


def make(n):
    img = Image.new("RGB", (W, H), (236, 240, 245))
    d = ImageDraw.Draw(img)
    for i in range(10):
        y0 = 30 + i * 495
        d.rectangle([20, y0, W - 20, y0 + 455], fill=(190 + i * 5, 210, 235 - i * 4), outline=(40, 40, 40), width=4)
    blocks = []
    for k, (y, t) in enumerate(zip(YS, TEXTS)):
        text = f"{t}{n}"
        x = 80 + (k % 3) * 200
        tw = int(d.textlength(text, font=F))
        bw, bh = tw + 60, 90
        d.ellipse([x, y, x + bw, y + bh], fill=(255, 255, 255), outline=(20, 20, 20), width=3)
        d.text((x + 30, y + 24), text, font=F, fill=(10, 10, 10))
        blocks.append({"bbox": [x + 26, y + 20, tw + 8, 48], "text": text})
    img.save(OUT / f"tall_{n}.png", optimize=True)
    return blocks


data = {"width": W, "height": H, "images": {f"tall_{n}.png": make(n) for n in range(1, 7)}}
(OUT / "tall.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
print("ok")
