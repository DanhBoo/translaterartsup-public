"""OCR offline trên ảnh tự sinh (tests/fixtures/make_ocr_images.py). Cần rapidocr-onnxruntime + Tesseract
(data/tessdata). Thiếu backend -> skip."""
import io
import time
from pathlib import Path

import pytest
from PIL import Image

from app import ocr
from app.ocr import TextBlock, available_backends, ocr_image

FIX = Path(__file__).parent / "fixtures"
BACKENDS = available_backends()
needs_rapid = pytest.mark.skipif(not BACKENDS["rapidocr"], reason="rapidocr-onnxruntime chưa cài")
needs_both = pytest.mark.skipif(not (BACKENDS["rapidocr"] and BACKENDS["tesseract"]),
                                reason="cần cả RapidOCR và Tesseract")
TIMINGS: dict[str, float] = {}


def run(name: str, lang: str) -> list[TextBlock]:
    data = (FIX / f"ocr_{name}.png").read_bytes()
    t = time.perf_counter()
    blocks, w, h = ocr_image(data, lang)
    TIMINGS[f"{name}/{lang}"] = time.perf_counter() - t
    with Image.open(io.BytesIO(data)) as im:
        assert (w, h) == im.size
    for b in blocks:
        x, y, bw, bh = b.bbox
        assert 0 <= x and 0 <= y and bw > 0 and bh > 0 and x + bw <= w and y + bh <= h
    return blocks


@pytest.fixture(scope="module", autouse=True)
def report_timings():
    yield
    if TIMINGS:
        print("\nOCR time per image: " + ", ".join(f"{k}={v:.2f}s" for k, v in TIMINGS.items()))


def test_available_backends_shape():
    assert set(BACKENDS) == {"rapidocr", "tesseract"}
    assert all(isinstance(v, bool) for v in BACKENDS.values())


def test_invalid_image_raises():
    with pytest.raises(ValueError):
        ocr_image(b"not an image", "auto")


# ---------------------------------------------------------------- grouping (thuần, không cần backend)
def _ln(x0, y0, x1, y1, text="x", vertical=None):
    return ocr._Line(x0, y0, x1, y1, text, 1.0, vertical if vertical is not None else ocr._orientation(x1 - x0, y1 - y0))


def test_group_horizontal_lines_into_bubbles():
    lines = [_ln(80, 86, 378, 127, "a"), _ln(81, 139, 343, 174, "b"),      # bóng 1: 2 dòng
             _ln(419, 426, 602, 467, "c"), _ln(419, 475, 649, 516, "d")]   # bóng 2
    groups = ocr._group(lines)
    assert sorted(sorted(ln.text for ln in g) for g in groups) == [["a", "b"], ["c", "d"]]


def test_group_and_order_vertical_columns():
    right, left, bang = _ln(637, 90, 686, 355, "R"), _ln(576, 90, 625, 275, "L"), _ln(589, 259, 613, 304, "!")
    other = _ln(167, 330, 215, 550, "X")
    groups = ocr._group([left, other, right, bang])
    assert len(groups) == 2
    g = next(g for g in groups if right in g)
    assert ocr._is_vertical_group(g)
    assert [ln.text for col in ocr._columns(g, True) for ln in col] == ["R", "L", "!"]     # phải -> trái


def test_order_blocks_manga_right_to_left():
    blocks = [{"box": (288, 116, 361, 265)}, {"box": (542, 645, 652, 883)}, {"box": (738, 76, 813, 344)}]
    ordered = ocr._order_blocks(blocks, right_to_left=True)
    assert [b["box"][0] for b in ordered] == [738, 288, 542]
    ordered = ocr._order_blocks(blocks, right_to_left=False)
    assert [b["box"][0] for b in ordered] == [288, 738, 542]


# ---------------------------------------------------------------- OCR thật trên ảnh fixture
@needs_rapid
def test_zh_two_bubbles():
    blocks = run("zh", "zh-CN")
    assert len(blocks) == 2
    assert "林动" in blocks[0].text and "等你很久" in blocks[0].text
    assert "练剑" in blocks[1].text
    assert not any(b.vertical for b in blocks)


@needs_rapid
def test_en_two_bubbles_with_spaces():
    blocks = run("en", "en")
    assert len(blocks) == 2
    assert "WHERE ARE YOU GOING" in blocks[0].text and "WAIT FOR ME" in blocks[0].text
    assert "before dinner" in blocks[1].text


@needs_both
def test_ja_horizontal():
    blocks = run("ja_h", "ja")
    assert len(blocks) == 2
    assert "天気" in blocks[0].text and "散歩に行きましょう" in blocks[0].text
    assert "待っています" in blocks[1].text


@needs_both
@pytest.mark.parametrize("lang", ["ja", "auto"])
def test_ja_vertical_columns_right_to_left(lang):
    blocks = run("ja_v", lang)
    assert len(blocks) == 2
    assert all(b.vertical for b in blocks)
    first, second = blocks
    assert "どこへ行く" in first.text and "待って" in first.text
    assert first.text.index("どこへ") < first.text.index("待って")   # cột phải đọc trước
    assert "すぐに戻る" in second.text and "心配" in second.text


@needs_both
def test_ja_manga_page_screentone():
    blocks = run("ja_manga", "ja")
    assert len(blocks) == 3
    assert "聞いてるのか" in blocks[0].text and "早く来い" in blocks[0].text
    assert "今行くから" in blocks[1].text
    assert "傘を持って行こう" in blocks[2].text
    assert all(b.vertical for b in blocks)


@needs_both
def test_zh_tw_vertical():
    blocks = run("zh_v", "zh-TW")
    assert len(blocks) == 2
    assert "你終於來了" in blocks[0].text and "我等你很久" in blocks[0].text
    assert "師父說今天" in blocks[1].text


@needs_both
@pytest.mark.parametrize("name,expected", [
    ("zh", "林动"), ("ja_h", "散歩に行きましょう"), ("vi", "Xin chào"), ("en", "WHERE ARE YOU"),
])
def test_auto_language(name, expected):
    blocks = run(name, "auto")
    assert expected in " ".join(b.text for b in blocks)


@needs_both
def test_vi():
    blocks = run("vi", "vi")
    assert len(blocks) == 2
    assert "Xin chào" in blocks[0].text and "lâu rồi" in blocks[0].text
    assert "trời sẽ mưa" in blocks[1].text


@needs_rapid
def test_large_image_downscaled_bbox_in_original_pixels():
    small = (FIX / "ocr_zh.png").read_bytes()
    ref, _, _ = ocr_image(small, "zh-CN")
    with Image.open(io.BytesIO(small)) as im:
        big = im.resize((im.width * 4, im.height * 4))
    buf = io.BytesIO()
    big.save(buf, "PNG")
    t = time.perf_counter()
    blocks, w, h = ocr_image(buf.getvalue(), "zh-CN")
    TIMINGS["zh_x4(3600x2800)/zh-CN"] = time.perf_counter() - t
    assert (w, h) == (3600, 2800)
    assert len(blocks) == len(ref) == 2
    for a, b in zip(ref, blocks):
        assert a.text == b.text
        for va, vb in zip(a.bbox, b.bbox):
            assert abs(va * 4 - vb) <= 24
