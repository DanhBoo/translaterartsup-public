"""T15: glossary Hàn khớp theo từ, preset _base-ko, hậu xử lý kính ngữ, cờ hangul_left, langs.detect_lang."""

import asyncio
import json

import pytest

from app import config
from app import glossary as gl
from app import translator as tr
from app.langs import detect_lang
from app.engines import ENGINES

from tests.test_translator import FakeEngine, isolated  # noqa: F401  (fixture autouse)


def run(coro):
    return asyncio.run(coro)


def apply(glossary, text):
    return tr.apply_glossary(text, tr.compile_glossary(glossary))


# ---------------------------------------------------------------- ranh giới từ Hangul

def test_short_hangul_key_matches_whole_word_only():
    g = {"형": "hyung"}
    assert apply(g, "형 어디 가?") == "hyung 어디 가?"
    assert apply(g, "형이 왔다") == "hyung이 왔다"          # + trợ từ
    assert apply(g, "형은 강해") == "hyung은 강해"
    assert apply(g, "형, 도와줘") == "hyung, 도와줘"
    assert apply(g, "형제가 왔다") == "형제가 왔다"          # 형제 = anh em
    assert apply(g, "사형이 왔다") == "사형이 왔다"          # không dính giữa từ
    assert apply(g, "대형 몬스터") == "대형 몬스터"
    assert apply(g, "형이상학") == "형이상학"                 # 형 + 이 + 상 : không phải trợ từ + hết từ


def test_longest_key_wins_and_particle_forms():
    g = {"형": "hyung", "형님": "hyung-nim", "던전": "hầm ngục"}
    assert apply(g, "형님, 던전에 들어가요") == "hyung-nim, hầm ngục에 들어가요"
    assert apply(g, "던전에서 나왔다") == "hầm ngục에서 나왔다"
    assert apply(g, "던전트") == "던전트"


def test_cjk_and_latin_keys_unchanged():
    assert apply({"林动": "Lâm Động"}, "他是林动先生") == "他是Lâm Động先生"
    assert apply({"先輩": "senpai"}, "先輩が来た") == "senpaiが来た"
    assert apply({"Lin": "Lâm"}, "Linda và Lin") == "Linda và Lâm"
    assert apply({"S급": "hạng S"}, "S급 헌터") == "hạng S 헌터"


# ---------------------------------------------------------------- preset _base-ko

def test_base_ko_loaded_hidden_and_valid():
    assert "_base-ko" not in gl.list_glossaries()
    base = gl.load_base("ko")
    assert len(base) >= 60
    for k, v in {"형": "hyung", "형님": "hyung-nim", "오빠": "oppa", "누나": "noona", "언니": "unnie",
                 "무림": "võ lâm", "내공": "nội công", "화산파": "Hoa Sơn phái", "단전": "đan điền",
                 "헌터": "thợ săn", "던전": "hầm ngục", "퀘스트": "nhiệm vụ", "쾅": "Rầm", "휙": "Vút"}.items():
        assert base.get(k) == v, k
    raw = json.loads((config.GLOSSARY_DIR / "_base-ko.json").read_text(encoding="utf-8"))
    assert all(isinstance(k, str) and isinstance(v, str) and k and v for k, v in raw.items())
    # mọi khoá phải chạm được qua regex ranh giới (không khoá nào bị loại im lặng)
    pat, entries = tr.compile_glossary(base)
    assert pat is not None and len(entries) == len(base)


def test_base_ko_no_substring_collisions_in_ordinary_words():
    base = gl.load_base("ko")
    for text in ["형제가 많다", "대형 사고", "선배들이 왔다", "탁자 위에", "대사형이 왔다"][:4]:
        out = apply(base, text)
        assert "hyung" not in out and "sư huynh" not in out and "Cạch" not in out, (text, out)
    # "선배들" (số nhiều) không phải "선배" + trợ từ -> giữ nguyên, không sinh mảnh dịch lẻ
    assert apply(base, "선배들이 왔다") == "선배들이 왔다"


def test_base_ko_applied_in_translation(isolated):
    res = run(tr.translate_text("형님, 던전에 가요! 쾅!", "ko", "vi", "google"))
    out = res.translation
    assert "hyung-nim" in out.lower() and "hầm ngục" in out and "Rầm" in out
    assert res.detected == "ko"


def test_base_ko_applies_on_auto_detect(isolated):
    res = run(tr.translate_text("[퀘스트가 도착했습니다]", "auto", "vi", "google"))
    assert res.detected == "ko"
    assert "nhiệm vụ" in res.translation


def test_user_glossary_beats_base_ko(isolated):
    res = run(tr.translate_text("형 왔어?", "ko", "vi", "google", {"형": "anh Hai"}))
    assert "anh Hai" in res.translation and "hyung" not in res.translation


# ---------------------------------------------------------------- hậu xử lý, cờ, tỉ lệ

def test_honorific_hyphen_postprocess_ko():
    assert tr.postprocess("Jin-woo ssi, xin chào", "vi", source="ko") == "Jin-woo-ssi, xin chào"
    assert tr.postprocess("Anh Kim ssi đâu?", "vi", source="ko") == "Anh Kim-ssi đâu?"
    assert tr.postprocess("hyung nim đâu", "vi", source="ko") == "Hyung-nim đâu"
    assert tr.postprocess("hyung-nim đâu", "vi", source="ko") == "Hyung-nim đâu"
    # nguồn khác không bị đụng
    assert tr.postprocess("Jin-woo ssi", "vi", source="en") == "Jin-woo ssi"
    # kính ngữ Nhật vẫn chạy
    assert tr.postprocess("Satou san", "vi", source="ja") == "Satou-san"


def test_hangul_left_flag(isolated, monkeypatch):
    class Leaky(FakeEngine):
        async def translate(self, text, source, target):
            return "\n".join("Anh nói 안녕 với tôi" for _ in text.split("\n"))

    monkeypatch.setitem(ENGINES, "leaky", Leaky("leaky"))
    res = run(tr.translate_text("안녕하세요 반갑습니다", "ko", "vi", "leaky"))
    assert "hangul_left" in res.flags

    class Clean(FakeEngine):
        async def translate(self, text, source, target):
            return "\n".join("Xin chào" for _ in text.split("\n"))

    monkeypatch.setitem(ENGINES, "clean", Clean("clean"))
    assert "hangul_left" not in run(tr.translate_text("안녕하세요 반갑습니다", "ko", "vi", "clean")).flags
    # đích ko thì không cờ
    ko = run(tr.translate_text("Xin chào", "vi", "ko", "google"))
    assert "hangul_left" not in ko.flags


def test_length_ratio_ko_vi(isolated, monkeypatch):
    src = "안녕하세요 오늘 날씨가 정말 좋네요 같이 산책하러 가실래요"   # > 20 ký tự
    n = len(src)

    class Fixed(FakeEngine):
        def __init__(self, name, factor):
            super().__init__(name)
            self.factor = factor

        async def translate(self, text, source, target):
            return "a" * int(len(text) * self.factor)

    monkeypatch.setitem(ENGINES, "ok", Fixed("ok", 2.0))
    monkeypatch.setitem(ENGINES, "short", Fixed("short", 1.0))
    monkeypatch.setitem(ENGINES, "long", Fixed("long", 3.5))
    assert "length_ratio" not in run(tr.translate_text(src, "ko", "vi", "ok")).flags
    assert "length_ratio" in run(tr.translate_text(src, "ko", "vi", "short")).flags
    assert "length_ratio" in run(tr.translate_text(src, "ko", "vi", "long")).flags
    assert n >= 20


def test_detect_lang_hangul():
    assert detect_lang("형, 이제 어떻게 할 거야?") == "ko"
    assert detect_lang("Webtoon Episode 42 형, 이제 어떻게 할 거야? 걱정 마.") == "ko"
    assert detect_lang("こんにちは") == "ja"


# ---------------------------------------------------------------- T18: lời gọi + mục glossary không bị gộp "và"

class _AndEngine(FakeEngine):
    """Giả lập MT gộp hai mã cách nhau dấu phẩy thành "A và B"; ghi lại text thật sự nhận được."""

    async def translate(self, text, source, target):
        self.calls.append((text, source, target))
        return text.replace("ZX0Z, ZX1Z", "ZX0Z và ZX1Z").replace("이 올랐어요", " đã tăng lên")


def test_ko_vocative_split_from_placeholder_pair(isolated, monkeypatch):
    eng = _AndEngine("google")
    monkeypatch.setitem(ENGINES, "google", eng)
    r = run(tr.translate_text("선배, 레벨이 올랐어요!", "ko", "vi", "google"))
    assert r.translation == "Sunbae, cấp độ đã tăng lên!"
    assert all("ZX0Z, " not in c[0] for c in eng.calls)         # lời gọi không đi cùng mã thứ hai


def test_ko_vocative_untouched_without_second_term(isolated):
    r = run(tr.translate_text("선배, 안녕하세요", "ko", "vi", "google"))
    assert "T[" in r.translation


def test_ambiguous_murim_terms_not_in_base():
    base = gl.load_base("ko")
    assert "사형" not in base and "사제" not in base
    murim = json.loads((config.GLOSSARY_DIR / "murim.json").read_text(encoding="utf-8"))
    assert murim == {"사형": "sư huynh", "사제": "sư đệ"}


def test_doubled_closing_quote_dropped():
    assert tr.postprocess("“Chào”.”", "vi") == "“Chào”."
    assert tr.postprocess("“Chào”.””", "vi") == "“Chào”."
    assert tr.postprocess("“A” và “B”", "vi") == "“A” và “B”"
    assert tr.postprocess("Anh nói “đi” rồi.”", "vi") == "Anh nói “đi” rồi.”".replace("rồi.”", "rồi.")


def test_zh_target_no_stray_spaces_around_restored_names(isolated, monkeypatch):
    class Spacey(FakeEngine):
        async def translate(self, text, source, target):
            out = text.replace("đã đăng nhập", "已经登陆")
            return out.replace("ZX0Z", " ZX0Z ").replace("ZX1Z", " ZX1Z ")

    monkeypatch.setitem(ENGINES, "google", Spacey("google"))
    r = run(tr.translate_text("Tiêu Viêm đã đăng nhập Thiên Huyền Tông", "vi", "zh-CN", "google",
                              {"萧炎": "Tiêu Viêm", "天玄宗": "Thiên Huyền Tông"}))
    assert r.translation == "萧炎已经登陆天玄宗"
