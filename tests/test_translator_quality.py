"""T10: auto_names, register, cờ pinyin_left / register_mismatch, preset nền, glossary đảo chiều, prompt LLM."""

import asyncio

from app import glossary as gl
from app import translator as tr
from app.engines import ENGINES, llm as llm_mod

from tests.test_translator import FakeEngine, isolated  # noqa: F401  (fixture autouse)


def run(coro):
    return asyncio.run(coro)


class Echo(FakeEngine):
    """Trả về bản dịch cố định theo từng dòng và ghi lại hint."""

    supports_hint = True

    def __init__(self, reply=None, **kw):
        super().__init__(**kw)
        self.reply = reply
        self.hints: list[str] = []

    async def translate_detect(self, text, source, target, hint=""):
        self.hints.append(hint)
        self.calls.append((text, source, target))
        if self.reply is None:
            return text, None
        return "\n".join(self.reply for _ in text.split("\n")), None


# ---------------------------------------------------------------- detect_names

def test_names_surname_with_context():
    text = "林动说：好。林动笑了。林动看着他。"
    names = tr.detect_names(text)
    assert names.get("林动") == "Lâm Động"


def test_names_three_times_anywhere():
    names = tr.detect_names("萧炎来了。我见萧炎走了。后来萧炎又来")
    assert names.get("萧炎") == "Tiêu Viêm"


def test_names_once_not_enough():
    assert "萧炎" not in tr.detect_names("萧炎说好")


def test_names_stoplist():
    names = tr.detect_names("高兴，高兴。黄色的花。黄色的墙，黄色。王子说，王子笑。")
    assert not names


def test_names_title_and_sect():
    text = "他读《天龙八部》。天玄宗很大。天玄宗的人来了。"
    names = tr.detect_names(text)
    assert names.get("天玄宗") == "Thiên Huyền Tông"
    assert "天龙八部" in names


def test_names_sect_prefix_function_char_dropped():
    names = tr.detect_names("进入天玄宗。离开天玄宗。")
    assert "天玄宗" in names and "进入天玄宗" not in names


def test_names_double_surname():
    names = tr.detect_names("欧阳锋说：来。欧阳锋笑。欧阳锋看。")
    assert "欧阳锋" in names


def test_names_skip_user_keys():
    assert "林动" not in tr.detect_names("林动说，林动笑，林动看", {"林动"})


def test_surname_data_sorted():
    import json
    from app import config
    d = json.loads((config.DATA_DIR / "zh_surnames.json").read_text(encoding="utf-8"))
    assert d["single"] == sorted(d["single"]) and d["double"] == sorted(d["double"])


def test_auto_names_applied_and_user_wins(isolated):
    text = "林动说：你好。林动笑了。林动看着她。"
    res = run(tr.translate_text(text, "zh-CN", "vi", "google"))
    assert res.names == {"林动": "Lâm Động"}
    assert "Lâm Động" in res.translation and "林动" not in res.translation
    res2 = run(tr.translate_text(text, "zh-CN", "vi", "google", {"林动": "Lin Dong"}))
    assert res2.names == {} and "Lin Dong" in res2.translation
    res3 = run(tr.translate_text(text, "zh-CN", "vi", "google", auto_names=False))
    assert res3.names == {}


def test_auto_names_across_paragraphs(isolated):
    out = run(tr.translate_paragraphs(["林动说。", "林动笑。", "林动看。"], "zh-CN", "vi", "google"))
    assert all("Lâm Động" in o for o in out)


def test_no_auto_names_for_non_vi_target(isolated):
    res = run(tr.translate_text("林动说，林动笑，林动看", "zh-CN", "en", "google"))
    assert res.names == {}


# ---------------------------------------------------------------- register

def test_detect_register():
    assert tr.detect_register("道友请留步，在下有礼") == "co-trang"
    assert tr.detect_register("他用手机给公司打电话") == "hien-dai"
    assert tr.detect_register("今天天气很好") == ""


def test_hint_passed_to_llm_engine(monkeypatch):
    eng = Echo(name="llm")
    monkeypatch.setitem(ENGINES, "llm", eng)
    run(tr.translate_text("道友，在下有礼。", "zh-CN", "vi", "llm", auto_names=False))
    assert eng.hints == ["co-trang"]


def test_no_hint_for_non_zh_source(monkeypatch):
    eng = Echo(name="llm")
    monkeypatch.setitem(ENGINES, "llm", eng)
    run(tr.translate_text("Hello there.", "en", "vi", "llm"))
    assert eng.hints == [""]


def test_register_mismatch_flag(monkeypatch):
    eng = Echo(name="google", reply="Tôi nói với cậu rằng tôi biết cậu rồi.")
    monkeypatch.setitem(ENGINES, "google", eng)
    res = run(tr.translate_text("道友，在下有礼，请留步，师尊在此，本座来了。", "zh-CN", "vi", "google"))
    assert "register_mismatch" in res.flags


# ---------------------------------------------------------------- pinyin_left

def test_pinyin_left_cases():
    assert tr._pinyin_left("Mo Qingwu đứng dậy")
    assert not tr._pinyin_left("Ban Mai đi chợ")  # hợp lệ pinyin nhưng không có token chỉ-pinyin
    assert not tr._pinyin_left("Lâm Động đi chợ")  # có dấu -> không khớp
    assert not tr._pinyin_left("Chen đứng dậy")  # chỉ một token
    assert tr._pinyin_left("Lu Chen nói")
    assert not tr._pinyin_left("Hà Nội và Sài Gòn")


def test_pinyin_flag(monkeypatch):
    eng = Echo(name="google", reply="Lu Chen nhìn Mo Qingwu thật lâu trong im lặng.")
    monkeypatch.setitem(ENGINES, "google", eng)
    res = run(tr.translate_text("陆沉看着莫清舞，沉默了很久很久。", "zh-CN", "vi", "google", auto_names=False))
    assert "pinyin_left" in res.flags


def test_pinyin_syllables_generated():
    assert {"qing", "chen", "mo", "wu", "zhang", "xiao", "nv", "lv"} & tr._PINYIN >= {"qing", "chen", "mo", "wu", "zhang", "xiao"}
    assert "qang" not in tr._PINYIN


# ---------------------------------------------------------------- preset nền + đảo chiều

def test_base_ja_applied_and_hidden(isolated):
    assert "_base-ja" not in gl.list_glossaries()
    assert gl.load_base("ja").get("先輩") == "senpai"
    res = run(tr.translate_text("先輩、ドンッ。", "ja", "vi", "google"))
    assert "senpai" in res.translation.lower() and "Đùng!" in res.translation


def test_user_glossary_beats_base(isolated):
    res = run(tr.translate_text("先輩が来た。", "ja", "vi", "google", {"先輩": "tiền bối"}))
    assert "tiền bối" in res.translation and "senpai" not in res.translation


def test_reverse_glossary_vi_to_zh(isolated):
    eng = isolated["google"]
    res = run(tr.translate_text("Tiêu Viêm đến rồi.", "vi", "zh-CN", "google", {"萧炎": "Tiêu Viêm"}))
    assert "萧炎" in res.translation
    assert eng.calls  # đã gọi engine với mã giữ chỗ


def test_tien_hiep_preset_size():
    from app import config
    import json
    d = json.loads((config.GLOSSARY_DIR / "tien-hiep.json").read_text(encoding="utf-8"))
    assert len(d) >= 60 and d["施主"] == "thí chủ" and d["大师兄"] == "đại sư huynh"


# ---------------------------------------------------------------- prompt LLM

def test_llm_prompt_register_and_rules():
    m = llm_mod.build_messages(["a", "b"], "zh-CN", "vi", "co-trang")
    sys_ = m[0]["content"]
    assert "ta – ngươi" in sys_ and "Hán-Việt" in sys_ and "[[n]]" in sys_ and "Satou-san" in sys_
    m2 = llm_mod.build_messages(["a"], "zh-CN", "vi", "hien-dai")
    assert "tôi – cậu" in m2[0]["content"] and "Không dùng \"ta – ngươi\"" in m2[0]["content"]
    assert m[1]["content"] == "[[1]] a\n[[2]] b"
