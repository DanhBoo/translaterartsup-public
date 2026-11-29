"""T27 r3 — hồi quy QC r3: R1 tên + chức danh, R2 擂台, R3 đại từ, R4/R5 tượng thanh đứng riêng, R6 viết hoa sau lời gọi,
R7 tiếng Anh sót, comic auto_names, tên 1 lần, korean KeyError."""
import json
import re

from app import config, korean
from app import translator as tr
from app.engines import Engine

from tests.test_translator import FakeEngine, add_engine, isolated, run  # noqa: F401

M = tr.GLOSS_MARK


class MapEngine(FakeEngine):
    """Dịch bằng bảng thay thế (giữ mã giữ chỗ), để thấy chuỗi thực sự gửi đi."""

    def __init__(self, table, name="google"):
        super().__init__(name)
        self.table = table

    async def translate(self, text, source, target):
        self.calls.append((text, source, target))
        for k, v in self.table.items():
            text = text.replace(k, v)
        return text


def _tr(text, table=None, monkeypatch=None, **kw):
    return run(tr._translate_lines(text.split("\n"), "zh", "vi", "google", kw.get("gl"), kw.get("auto", True)))[0]


# ---------------------------------------------------------------- R1 / R2
def test_r1_name_plus_title_is_one_entry():
    n = tr.detect_names("台下哗然。“那可是金丹期的王腾长老！”“王长老，承让了。”赵管事来了。", {"长老", "金丹"})
    assert n["王腾长老"] == "trưởng lão Vương Đằng"
    assert n["王长老"] == "trưởng lão Vương"
    assert n["赵管事"] == "Triệu quản sự"


def test_r1_no_compound_when_preset_phrase_or_word_precedes():
    n = tr.detect_names("执法长老来了。宗门长老来了。", {"执法长老", "长老"})
    assert not any(k.endswith("长老") for k in n)


def test_r1_engine_receives_one_token_for_name_and_title(isolated, monkeypatch):
    eng = MapEngine({})
    add_engine(monkeypatch, eng)
    out = _tr("金丹期的王腾长老来了")
    sent = eng.calls[0][0]
    assert "王" not in sent and "腾" not in sent
    assert "trưởng lão Vương Đằng" in out[0].replace(M, "")


def test_r2_leitai_not_in_base():
    assert "擂台" not in json.loads((config.DATA_DIR / "glossary" / "_base-zh.json").read_text("utf-8"))


# ---------------------------------------------------------------- R3
def test_r3_pronoun_term_not_a_placeholder(isolated, monkeypatch):
    eng = MapEngine({"我": "tôi ", "此子身上的": "trên người: ", "倒是第一次见": "lần đầu thấy"})
    add_engine(monkeypatch, eng)
    out = _tr("此子身上的剑，本座倒是第一次见")[0]
    assert "本座" not in eng.calls[0][0] and "我" in eng.calls[0][0]
    assert "bổn tọa" in out and "tôi" not in out and "chiếc bổn tọa" not in out


def test_r3_pronoun_skipped_when_real_i_in_line(isolated, monkeypatch):
    eng = MapEngine({"我": "tôi "})
    add_engine(monkeypatch, eng)
    out = _tr("本座和我")[0]
    assert "bổn tọa" not in out


def test_r3_zai_xia_guard():
    pre, v = tr._pron_pre("他在下面", {"在下": "tại hạ"})
    assert v == "" and pre == "他在下面"
    pre, v = tr._pron_pre("在下告辞", {"在下": "tại hạ"})
    assert v == "tại hạ" and pre == "我告辞"


def test_r3_user_glossary_value_used_for_pronoun_class(isolated, monkeypatch):
    eng = MapEngine({"我": "tôi ", "来了": "đến"})
    add_engine(monkeypatch, eng)
    out = _tr("本座来了", gl={"本座": "bản tọa"})[0]
    assert "bản tọa" in out.lower() and "tôi" not in out


# ---------------------------------------------------------------- R4 / R5
def test_r4_sfx_only_standalone():
    c = tr.compile_glossary({"ガサッ": "Sột soạt", "どさっ": "Phịch", "ドン": "Đùng", "ゴゴゴ": "Ầm", "リナ": "Lina"})
    f = lambda t: tr.apply_glossary(t, c)
    assert f("背後で、ガサッと茂みが揺れた") == "背後で、ガサッと茂みが揺れた"
    assert f("机にどさっと置いた") == "机にどさっと置いた"
    assert f("ガサッ！茂み") == "Sột soạt！茂み"
    assert f("「どさっ」") == "「Phịch」"
    assert f("ゴゴゴゴ…") == "Ầm…"
    assert f("床ドン") == "床ドン"
    assert f("リナが来た") == "Linaが来た"  # tên katakana ngắn vẫn khớp như trước


# ---------------------------------------------------------------- R6
def test_r6_lower_lead_after_vocative():
    assert tr._lower_lead("Trà đã sẵn sàng.") == "trà đã sẵn sàng."
    assert tr._lower_lead("Hôm nay anh bận.") == "hôm nay anh bận."
    assert tr._lower_lead("Chưa thấy gì.") == "chưa thấy gì."
    assert tr._lower_lead("Hayato đâu rồi?") == "Hayato đâu rồi?"
    assert tr._lower_lead("Sunbae đây rồi") == "Sunbae đây rồi"
    assert tr._lower_lead("Linh đâu?", {"Linh"}) == "Linh đâu?"
    assert tr._lower_lead("OK rồi") == "OK rồi"
    assert tr._lower_lead("Mizuki-chan đến") == "Mizuki-chan đến"


# ---------------------------------------------------------------- R7
def test_r7_english_left_fixed_for_zh():
    assert tr._en_left_fix("Thanh Kiếm Cửu Tribulation") == "Thanh Kiếm Cửu Kiếp"
    assert tr._en_left_fix("Triple Tribulation Heart-Extinction Slash") == "Tam Kiếp Diệt Tình Trảm"
    base = json.loads((config.DATA_DIR / "glossary" / "_base-zh.json").read_text("utf-8"))
    assert base["九劫剑"] == "Cửu Kiếp Kiếm" and base["还魂丹"] == "Hoàn Hồn Đan"


# ---------------------------------------------------------------- tên 1 lần
def test_single_occurrence_names_with_strong_context():
    n = tr.detect_names("陈嘉豪说，走吧。“小林，你来。”")
    assert n.get("陈嘉豪") == "Trần Gia Hào" and n.get("小林") == "Tiểu Lâm"


def test_single_occurrence_no_false_positive():
    assert tr.detect_names("他高兴地说：好。张开嘴说话。我们都说好。白天说了很多。高手说道。") == {}


# ---------------------------------------------------------------- korean KeyError + degrade
def test_korean_double_surname_bare_and_full_no_keyerror():
    korean.detect_names_ko("독고 씨는 웃었다. 독고준이 말했다. 독고준이 갔다. 독고 씨가 왔다.")


def test_auto_names_failure_degrades(isolated, monkeypatch):
    add_engine(monkeypatch, MapEngine({}))
    monkeypatch.setattr(tr, "detect_names", lambda *a, **k: 1 / 0)
    out = _tr("萧炎说道")
    assert out and out[0]


def test_comic_default_auto_names_true():
    import inspect
    from app import main
    sig = inspect.signature(main.comic_translate) if hasattr(main, "comic_translate") else None
    if sig is None:
        return
    assert sig.parameters["auto_names"].default.default is True


# ---------------------------------------------------------------- batch hỗn hợp ngôn ngữ (E2E final)
def test_batch_mixed_zh_sentence_and_vi_paragraph(isolated, monkeypatch):
    class Tr(FakeEngine):
        async def translate(self, text, source, target):
            self.calls.append((text, source, target))
            return chr(10).join("xin chào" for _ in text.split(chr(10)))

    eng = add_engine(monkeypatch, Tr("google"))
    vi = "Đây là một đoạn văn tiếng Việt rất dài nói về chữ 汉字 và nhiều thứ khác nữa để áp đảo số chữ Hán trong lô."
    r = run(tr.translate_text("你好，世界\n" + vi, "auto", "vi", engine="google"))
    lines = r.translation.split("\n")
    assert lines[0] == "Xin chào"          # câu Trung được dịch
    assert lines[1] == vi                       # đoạn Việt giữ nguyên, không gửi engine
    assert all(vi not in c[0] for c in eng.calls)


def test_batch_unchanged_cjk_line_retried_alone(isolated, monkeypatch):
    class Lazy(FakeEngine):
        async def translate(self, text, source, target):
            self.calls.append((text, source, target))
            if "\n" in text:
                return text  # engine trả nguyên văn cả lô
            return "xin chào " + str(len(text))

    eng = add_engine(monkeypatch, Lazy("google"))
    out = run(tr.translate_paragraphs(["你好 世界", "再见 朋友"], "auto", "vi", engine="google"))
    assert out == ["Xin chào 5", "Xin chào 5"]


def test_batch_endpoint_reports_untranslated(isolated, monkeypatch):
    from fastapi.testclient import TestClient
    from app.main import app
    client = TestClient(app)
    class Echo(FakeEngine):
        async def translate(self, text, source, target):
            return text

    monkeypatch.setitem(tr.ENGINES, "google", Echo("google"))
    r = client.post("/api/translate/batch", json={"texts": ["你好，世界", "xin chào"], "engine": "google"})
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["untranslated"] == [0] and "untranslated" in b["flags"] and len(b["translations"]) == 2
