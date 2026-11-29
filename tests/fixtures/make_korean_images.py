"""Sinh ảnh test OCR tiếng Hàn (tests/fixtures/ko_*.png + ko_truth.json) bằng Pillow + font Malgun.

Chạy lại:  .venv\Scripts\python tests\fixtures\make_korean_images.py
- ko_bubbles.png : 3 bóng thoại (1-2 dòng) trên nền màu / nhiễu, kèm 1 SFX
- ko_strip.png   : dải webtoon 800x3000 với 5 bóng thoại + 1 khung dẫn truyện
- ko_screenshot.png : ảnh chụp màn hình 1920x1080 giả: thanh trình duyệt tiếng Anh + cột webtoon 800px
"""
from __future__ import annotations

import json
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageFilter

OUT = Path(__file__).resolve().parent
FONTS = Path(r"C:\Windows\Fonts")
random.seed(7)


def font(name: str, size: int):
    return ImageFont.truetype(str(FONTS / name), size)


def noisy_bg(size, base) -> Image.Image:
    img = Image.new("RGB", size, base)
    d = ImageDraw.Draw(img)
    for _ in range(260):
        x, y = random.randrange(size[0]), random.randrange(size[1])
        r = random.randrange(10, 70)
        c = tuple(max(0, min(255, v + random.randint(-60, 60))) for v in base)
        d.ellipse((x - r, y - r, x + r, y + r), fill=c)
    return img.filter(ImageFilter.GaussianBlur(2))


def bubble(img: Image.Image, cx: int, top: int, lines: list[str], f, fill="white", text="black") -> list[int]:
    """Vẽ bóng thoại bầu dục canh giữa cx; trả bbox bóng [x0,y0,x1,y1]."""
    d = ImageDraw.Draw(img)
    size = f.size
    lh = int(size * 1.3)
    w = int(max(d.textlength(s, font=f) for s in lines))
    h = lh * len(lines)
    pad_x, pad_y = int(size * 1.3), int(size * 1.0)
    box = [cx - w // 2 - pad_x, top, cx + w // 2 + pad_x, top + h + 2 * pad_y]
    d.ellipse(box, fill=fill, outline="black", width=3)
    for i, s in enumerate(lines):
        tw = d.textlength(s, font=f)
        d.text((cx - tw / 2, top + pad_y + i * lh), s, fill=text, font=f)
    return box


def main() -> None:
    truth: dict[str, list[list[str]]] = {}
    bd, rg = "malgunbd.ttf", "malgun.ttf"

    # 1) bóng thoại trên nền nhiễu
    img = noisy_bg((900, 1100), (90, 130, 180))
    spec = [(450, 60, ["야, 너 지금 뭐 하는 거야?"], bd, 34),
            (430, 360, ["형님, 저는 아무것도", "몰랐습니다."], bd, 34),
            (460, 700, ["진우 씨, 던전에", "들어가지 마세요!"], rg, 34)]
    t = []
    for cx, top, lines, fn, sz in spec:
        bubble(img, cx, top, lines, font(fn, sz))
        t.append(lines)
    d = ImageDraw.Draw(img)
    f = font(bd, 90)
    d.text((300, 980), "쾅!", fill="yellow", font=f, stroke_width=4, stroke_fill="black")
    t.append(["쾅!"])
    img.save(OUT / "ko_bubbles.png")
    truth["ko_bubbles.png"] = t

    # 2) dải webtoon 800x3000
    img = noisy_bg((800, 3000), (235, 225, 210))
    d = ImageDraw.Draw(img)
    # khung dẫn truyện (hộp chữ nhật)
    d.rectangle((120, 80, 680, 190), fill=(250, 250, 240), outline="black", width=3)
    narr = "그날 이후, 모든 것이 변했다."
    f = font(rg, 32)
    d.text((400 - d.textlength(narr, font=f) / 2, 115), narr, fill="black", font=f)
    t = [[narr]]
    items = [(420, 380, ["사부님, 내공이 거의", "바닥났습니다."]),
             (360, 900, ["걱정 마라. 아직 화산파는", "끝나지 않았다."]),
             (440, 1500, ["[퀘스트가 도착했습니다]"]),
             (400, 2100, ["선배, 레벨이 올랐어요!", "정말 대단해요."]),
             (420, 2650, ["고마워. 다음엔 내가 살게."])]
    for cx, top, lines in items:
        bubble(img, cx, top, lines, font(bd, 32))
        t.append(lines)
    img.save(OUT / "ko_strip.png")
    truth["ko_strip.png"] = t

    # 3) ảnh chụp màn hình 1920x1080: UI trình duyệt tiếng Anh + cột webtoon ở giữa
    shot = Image.new("RGB", (1920, 1080), (32, 33, 36))
    d = ImageDraw.Draw(shot)
    ui = font("segoeui.ttf", 22) if (FONTS / "segoeui.ttf").exists() else font(rg, 22)
    d.rectangle((0, 0, 1920, 90), fill=(53, 54, 58))
    d.text((40, 30), "Webtoon - Tower of God - Episode 42 | Chrome", fill=(230, 230, 230), font=ui)
    d.text((1500, 30), "Home   Subscribe   Settings", fill=(200, 200, 200), font=ui)
    d.text((40, 1040), "Next Episode >    Comments (1,204)    Share", fill=(180, 180, 180), font=ui)
    page = noisy_bg((800, 950), (240, 232, 220))
    t = []
    for cx, top, lines in [(400, 60, ["형, 이제 어떻게 할 거야?"]),
                           (400, 330, ["걱정 마. 내가 알아서", "처리할게."]),
                           (400, 650, ["쿵!", ]) ]:
        if lines == ["쿵!"]:
            ImageDraw.Draw(page).text((330, 680), "쿵!", fill="white", font=font(bd, 80), stroke_width=4, stroke_fill="black")
        else:
            bubble(page, cx, top, lines, font(bd, 34))
        t.append(lines)
    shot.paste(page, (560, 100))
    shot.save(OUT / "ko_screenshot.png")
    truth["ko_screenshot.png"] = t

    (OUT / "ko_truth.json").write_text(json.dumps(truth, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
