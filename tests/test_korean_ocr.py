"""OCR tiếng Hàn trên ảnh tự sinh (tests/fixtures/make_korean_images.py). Cần RapidOCR + model Hàn
(scripts/download_models.py); thiếu model -> test đường Tesseract kor / skip."""
import io
import json
import re
import time
from pathlib import Path

import pytest
from PIL import Image

from app import ocr
from app.ocr import ocr_image

FIX = Path(__file__).parent / "fixtures"
TRUTH = json.loads((FIX / "ko_truth.json").read_text(encoding="utf-8"))
HAS_MODEL = ocr.korean_model_available()
needs_model = pytest.mark.skipif(not HAS_MODEL, reason="chưa có data/models (scripts/download_models.py)")
needs_tess = pytest.mark.skipif(not (ocr.available_backends()["rapidocr"] and ocr._tess_has("kor")),
                                reason="cần RapidOCR + Tesseract kor")
TIMINGS: dict[str, float] = {}


def norm(s: str) -> str:
    return re.sub(r"[\s\W_]+", "", s)


def run(name: str, lang: str):
    data = (FIX / name).read_bytes()
    t = time.perf_counter()
    blocks, w, h = ocr_image(data, lang)
    TIMINGS[f"{name}/{lang}"] = time.perf_counter() - t
    with Image.open(io.BytesIO(data)) as im:
        assert (w, h) == im.size
    return blocks


def texts(blocks):
    return [norm(b.text) for b in blocks]


def assert_dialogue(blocks, name: str, skip_sfx=True):
    """Mỗi bóng thoại (không tính SFX 1 chữ) ra đúng 1 khối, nội dung khớp, thứ tự trên -> dưới."""
    got = texts(blocks)
    want = [norm("".join(t)) for t in TRUTH[name] if not (skip_sfx and len(norm("".join(t))) <= 2)]
    dialogue = [(g, b) for g, b in zip(got, blocks) if len(g) > 2]
    assert len(dialogue) == len(want), (got, want)
    for (g, _), w in zip(dialogue, want):
        assert g == w, (g, w)
    ys = [b.bbox[1] for _, b in dialogue]
    assert ys == sorted(ys)


@pytest.fixture(scope="module", autouse=True)
def report():
    yield
    if TIMINGS:
        print("\nKO OCR time: " + ", ".join(f"{k}={v:.2f}s" for k, v in TIMINGS.items()))


@needs_model
@pytest.mark.parametrize("lang", ["ko", "auto"])
def test_bubbles_noisy_background(lang):
    blocks = run("ko_bubbles.png", lang)
    assert_dialogue(blocks, "ko_bubbles.png")


@needs_model
@pytest.mark.parametrize("lang", ["ko", "auto"])
def test_tall_webtoon_strip_one_block_per_bubble(lang):
    blocks = run("ko_strip.png", lang)
    assert_dialogue(blocks, "ko_strip.png")
    assert len(blocks) == 6
    assert not any(b.vertical for b in blocks)
    # bóng 2 dòng giữ cả hai dòng trong một khối
    assert any("정말 대단해요" in b.text and "레벨" in b.text for b in blocks)


@needs_model
@pytest.mark.parametrize("lang", ["ko", "auto"])
def test_screenshot_ignores_english_browser_ui(lang):
    blocks = run("ko_screenshot.png", lang)
    assert_dialogue(blocks, "ko_screenshot.png")
    joined = " ".join(b.text for b in blocks)
    assert not re.search(r"Webtoon|Episode|Subscribe|Comments|Share", joined)
    assert all(re.search(r"[가-힣]", b.text) for b in blocks)


@needs_model
def test_space_restored_after_punctuation():
    blocks = run("ko_strip.png", "ko")
    assert any("이후, 모든" in b.text for b in blocks)


@needs_model
def test_available_flag_and_auto_does_not_misfire_on_other_languages():
    assert ocr.korean_model_available()
    for name in ("ocr_zh", "ocr_en", "ocr_ja_manga"):
        data = (FIX / f"{name}.png").read_bytes()
        blocks, _, _ = ocr_image(data, "auto")
        assert blocks and not any(re.search(r"[가-힣]", b.text) for b in blocks), name


@needs_tess
def test_tesseract_fallback_without_model(monkeypatch):
    """Thiếu model Hàn -> Tesseract kor trên từng khối; vẫn một khối / bóng, thứ tự trên -> dưới."""
    monkeypatch.setattr(ocr, "_ko_model_ok", lambda: False)
    blocks = run("ko_strip.png", "ko")
    assert len(blocks) >= 5
    ys = [b.bbox[1] for b in blocks]
    assert ys == sorted(ys)
    assert any("사" in b.text and "님" in b.text for b in blocks)
    auto = run("ko_screenshot.png", "auto")      # probe bằng Tesseract kor
    assert any(re.search(r"[가-힣]", b.text) for b in auto)


def test_ko_tidy_and_join():
    assert ocr._ko_tidy("이후,모든 것이 변했다.아니") == "이후, 모든 것이 변했다. 아니"
    assert ocr._ko_tidy("1,204 와 3.5") == "1,204 와 3.5"
    assert ocr._join(["형님, 저는", "몰랐습니다."]) == "형님, 저는 몰랐습니다."
    assert ocr._join(["안녕하세요!", "반갑습니다."]) == "안녕하세요!\n반갑습니다."


def test_drop_ui_text_only_on_landscape_with_hangul():
    blocks = [{"box": (40, 30, 500, 60), "text": "Webtoon - Chrome"},
              {"box": (770, 200, 1150, 240), "text": "형, 이제 어떻게 할 거야?"},
              {"box": (770, 400, 1150, 440), "text": "OK"}]
    out = ocr._drop_ui_text(blocks, 1920, 1080)
    assert [b["text"] for b in out] == ["형, 이제 어떻게 할 거야?", "OK"]
    assert len(ocr._drop_ui_text(blocks, 800, 3000)) == 3      # dải webtoon dọc: giữ nguyên
