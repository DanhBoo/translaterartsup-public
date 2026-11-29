import asyncio

import httpx
import pytest

from app import cache, config
from app import engines as engines_pkg
from app import translator as tr
from app.engines import ENGINES, Engine, EngineError
from app.engines import google as google_mod
from app.engines import llm as llm_mod
from app.engines import mymemory as mm_mod
from app.engines.base import split_by_limit
from app.langs import detect_lang


def run(coro):
    return asyncio.run(coro)


class FakeEngine(Engine):
    """Dịch giả: mỗi dòng -> T[dòng]. Tuỳ chọn gộp dòng / lỗi / trả nguyên văn."""

    def __init__(self, name="fake", max_chars=1000, mode="ok", supports_auto=True, available=True):
        self.name = name
        self.label = name
        self.max_chars = max_chars
        self.mode = mode
        self.supports_auto = supports_auto
        self._available = available
        self.calls: list[tuple[str, str, str]] = []

    def available(self):
        return self._available

    async def translate(self, text, source, target):
        self.calls.append((text, source, target))
        if self.mode == "fail":
            raise EngineError(f"{self.name} hỏng")
        if self.mode == "echo":
            return text
        lines = text.split("\n")
        if self.mode == "merge" and len(lines) > 1:
            return " ".join(f"T[{ln}]" for ln in lines)
        if self.mode == "empty":
            return "\n".join("" for _ in lines)
        return "\n".join(f"T[{ln}]" for ln in lines)


@pytest.fixture(autouse=True)
def isolated(tmp_path, monkeypatch):
    cache.close()
    monkeypatch.setattr(cache, "DB_PATH", tmp_path / "cache.sqlite")
    google = FakeEngine("google")
    mymemory = FakeEngine("mymemory", supports_auto=False)
    monkeypatch.setitem(ENGINES, "google", google)
    monkeypatch.setitem(ENGINES, "mymemory", mymemory)
    microsoft = FakeEngine("microsoft", available=False)  # không gọi mạng thật trong test
    monkeypatch.setitem(ENGINES, "microsoft", microsoft)
    monkeypatch.setattr(engines_pkg, "FALLBACK_ORDER", ["google", "microsoft", "mymemory"], raising=False)
    yield {"google": google, "mymemory": mymemory, "microsoft": microsoft}
    cache.close()


def add_engine(monkeypatch, eng):
    monkeypatch.setitem(ENGINES, eng.name, eng)
    return eng


# ---------------------------------------------------------------- cấu trúc đoạn

def test_preserves_blank_lines_and_indent(isolated):
    text = "a\n\nb\n  c\n"
    r = run(tr.translate_text(text, "en", "vi"))
    assert r.translation == "T[a]\n\nT[b]\n  T[c]\n"
    assert r.engine == "google"
    assert r.detected == "en"


def test_fullwidth_indent_dropped_for_vi(isolated):
    r = run(tr.translate_text("　　林动。", "zh-CN", "vi"))
    assert r.translation == "T[林动.]"  # 。 -> . khi đích là vi


def test_chunking_respects_max_chars(monkeypatch):
    eng = add_engine(monkeypatch, FakeEngine("small", max_chars=20))
    paras = [f"para{i:03d}" for i in range(10)]  # 7 ký tự mỗi đoạn
    out = run(tr.translate_paragraphs(paras, "en", "vi", engine="small"))
    assert out == [f"T[{p}]" for p in paras]
    assert len(eng.calls) > 1
    assert all(len(text) <= 20 for text, _, _ in eng.calls)


def test_long_paragraph_split_and_rejoined(monkeypatch):
    eng = add_engine(monkeypatch, FakeEngine("small", max_chars=30))
    para = "One sentence here. Two sentence here. Three sentence here."
    out = run(tr.translate_paragraphs([para], "en", "vi", engine="small"))
    assert len(out) == 1
    assert out[0].count("T[") == 3
    assert all(len(t) <= 30 for t, _, _ in eng.calls)


def test_paragraph_count_when_engine_merges_lines(monkeypatch):
    eng = add_engine(monkeypatch, FakeEngine("merger", mode="merge"))
    paras = ["一", "", "二\n三", "四"]
    out = run(tr.translate_paragraphs(paras, "zh-CN", "vi", engine="merger"))
    assert out == ["T[一]", "", "T[二]\nT[三]", "T[四]"]
    # 1 lần gộp + 4 lần dịch lẻ
    assert len(eng.calls) == 5


def test_translate_paragraphs_always_same_length(isolated):
    paras = ["", "  ", "x", "y\n\nz", ""]
    out = run(tr.translate_paragraphs(paras, "en", "vi"))
    assert len(out) == len(paras)
    assert out[2] == "T[x]" and out[3] == "T[y]\n\nT[z]"
    assert out[0] == "" and out[4] == ""


# ---------------------------------------------------------------- glossary

def test_glossary_longest_key_first(isolated):
    g = isolated["google"]
    r = run(tr.translate_text("林动和林", "zh-CN", "vi", glossary={"林": "Rừng", "林动": "Lâm Động"}))
    # MT nhận mã giữ chỗ (khoá dài trước), bản dịch được bung lại thành mục glossary
    import re
    sent = g.calls[0][0]
    assert re.fullmatch(r"ZX(\d+)Z和ZX(\d+)Z", sent) and sent.split("和")[0] != sent.split("和")[1][:-1]
    assert r.translation == "T[Lâm Động和Rừng]"


def test_glossary_inline_for_llm_style_engine(monkeypatch):
    eng = FakeEngine("inline")
    eng.glossary_inline = True
    add_engine(monkeypatch, eng)
    r = run(tr.translate_text("萧炎笑了", "zh-CN", "vi", engine="inline", glossary={"萧炎": "Tiêu Viêm"}))
    assert eng.calls[0][0] == "Tiêu Viêm笑了"
    assert r.translation == "T[Tiêu Viêm笑了]"


def test_glossary_lost_token_retried_inline(monkeypatch):
    class Dropper(FakeEngine):
        async def translate(self, text, source, target):
            self.calls.append((text, source, target))
            return "\n".join("mất mã" if "ZX" in ln else f"T[{ln}]" for ln in text.split("\n"))

    eng = add_engine(monkeypatch, Dropper("dropper"))
    out = run(tr.translate_paragraphs(["萧炎笑了", "他走了"], "zh-CN", "vi", engine="dropper",
                                      glossary={"萧炎": "Tiêu Viêm"}))
    assert out == ["T[Tiêu Viêm笑了]", "T[他走了]"]
    assert eng.calls[-1][0] == "Tiêu Viêm笑了"


def test_glossary_adjacent_tokens_spaced(monkeypatch):
    add_engine(monkeypatch, FakeEngine("echo", mode="echo"))
    r = run(tr.translate_text("元婴前辈", "zh-CN", "vi", engine="echo",
                              glossary={"元婴": "Nguyên Anh", "前辈": "tiền bối"}))
    assert r.translation == "Nguyên Anh tiền bối"


def test_glossary_term_at_line_start_capitalized(isolated):
    r = run(tr.translate_text("师兄", "zh-CN", "vi", glossary={"师兄": "sư huynh"}))
    assert r.translation == "T[sư huynh]"  # "T" đã hoa
    assert tr.postprocess("sư huynh, đi thôi.", "vi") == "Sư huynh, đi thôi."
    assert tr.postprocess("“sư huynh!”", "vi") == "“Sư huynh!”"
    assert tr.postprocess("iPhone mới", "vi") == "iPhone mới"


def test_glossary_second_pass_on_output(monkeypatch):
    add_engine(monkeypatch, FakeEngine("echo", mode="echo"))
    r = run(tr.translate_text("abc 师兄", "zh-CN", "vi", engine="echo", glossary={"师兄": "sư huynh"}))
    assert "sư huynh" in r.translation


def test_glossary_token_form_switches_when_source_has_it(isolated):
    g = isolated["google"]
    r = run(tr.translate_text("Mã ZX0Z trong 林动", "zh-CN", "vi", glossary={"林动": "Lâm Động"}))
    sent = g.calls[0][0]
    assert sent.startswith("Mã ZX0Z trong ") and "林动" not in sent and sent != "Mã ZX0Z trong ZX0Z"
    assert r.translation == "T[Mã ZX0Z trong Lâm Động]"


def test_glossary_token_index_no_digit_cap(monkeypatch):
    add_engine(monkeypatch, FakeEngine("echo", mode="echo"))
    gl = {f"词{i:05d}": f"từ {i}" for i in range(10050)}
    gl["林动"] = "Lâm Động"
    r = run(tr.translate_text("林动说", "zh-CN", "vi", engine="echo", glossary=gl))
    g = tr._Glossary(gl)
    assert g.index["林动"] >= 10000
    assert r.translation.startswith("Lâm Động")


def test_glossary_latin_key_word_boundary(monkeypatch):
    eng = add_engine(monkeypatch, FakeEngine("echo", mode="echo"))
    r = run(tr.translate_text("Linda went to Berlin with Lin.", "en", "vi", engine="echo", glossary={"Lin": "Lâm"}))
    assert r.translation == "Linda went to Berlin with Lâm."
    assert eng.calls[0][0].startswith("Linda went to Berlin with ")


def test_glossary_latin_key_not_applied_on_output(monkeypatch):
    class Out(FakeEngine):
        async def translate(self, text, source, target):
            return "Ông Ba đi"  # "Ba" xuất hiện trong bản dịch nhưng không có trong nguồn
    add_engine(monkeypatch, Out("out"))
    r = run(tr.translate_text("Mr Smith left", "en", "vi", engine="out", glossary={"Ba": "Bà"}))
    assert r.translation == "Ông Ba đi"


def test_glossary_cjk_longest_key_wins(isolated):
    g = isolated["google"]
    gl = {"大师": "đại sư", "大师兄": "đại sư huynh", "师兄": "sư huynh"}
    r = run(tr.translate_text("大师兄来了", "zh-CN", "vi", glossary=gl))
    assert "đại sư huynh" in r.translation and "兄" not in r.translation
    assert g.calls[0][0].count("ZX") == 1


def test_llm_glossary_single_call(monkeypatch):
    eng = FakeEngine("inline2")
    eng.glossary_inline = True
    add_engine(monkeypatch, eng)
    out = run(tr.translate_paragraphs(["林动走进了天玄宗。", "他笑了。", "林动看着天空。"], "zh-CN", "vi",
                                      engine="inline2", glossary={"林动": "Lâm Động", "天玄宗": "Thiên Huyền Tông"},
                                      auto_names=False))
    assert len(eng.calls) == 1  # CR#3: không dịch lại từng dòng có thuật ngữ
    assert out[0].startswith("T[Lâm Động")


# ---------------------------------------------------------------- fallback

def test_fallback_to_google(monkeypatch, isolated):
    add_engine(monkeypatch, FakeEngine("broken", mode="fail"))
    r = run(tr.translate_text("hello", "en", "vi", engine="broken"))
    assert r.engine == "google"
    assert r.translation == "T[hello]"
    assert "fallback" in r.flags


def test_fallback_chain_to_mymemory_with_detected_source(monkeypatch, isolated):
    isolated["google"].mode = "fail"
    r = run(tr.translate_text("彼は静かに笑った。", "auto", "vi"))
    assert r.engine == "mymemory"
    # mymemory không hỗ trợ auto -> nhận mã đã nhận diện
    assert isolated["mymemory"].calls[0][1] == "ja"


def test_fallback_follows_engines_fallback_order(monkeypatch, isolated):
    isolated["microsoft"]._available = True
    monkeypatch.setattr(engines_pkg, "FALLBACK_ORDER", ["microsoft", "google", "microsoft"])
    add_engine(monkeypatch, FakeEngine("broken", mode="fail"))
    r = run(tr.translate_text("hello", "en", "vi", engine="broken"))
    assert r.engine == "microsoft" and "fallback" in r.flags
    assert isolated["google"].calls == []
    assert [e.name for e in tr._build_chain("google")] == ["google", "microsoft"]  # bỏ trùng, bỏ engine tắt


def test_fallback_order_missing_uses_default(monkeypatch, isolated):
    monkeypatch.delattr(engines_pkg, "FALLBACK_ORDER", raising=False)
    assert [e.name for e in tr._build_chain("mymemory")] == ["mymemory", "google"]


def test_all_engines_fail(isolated):
    isolated["google"].mode = "fail"
    isolated["mymemory"].mode = "fail"
    with pytest.raises(EngineError):
        run(tr.translate_text("hello", "en", "vi"))


def test_unavailable_engine_skipped(monkeypatch, isolated):
    off = add_engine(monkeypatch, FakeEngine("off", available=False))
    r = run(tr.translate_text("hello", "en", "vi", engine="off"))
    assert off.calls == []
    assert r.engine == "google"


def test_unknown_engine_is_value_error():
    with pytest.raises(ValueError):
        run(tr.translate_text("hello", "en", "vi", engine="nope"))


def test_bad_target_is_value_error():
    with pytest.raises(ValueError):
        run(tr.translate_text("hello", "en", "auto"))


def test_same_source_target_no_call(isolated):
    r = run(tr.translate_text("xin chào", "vi", "vi"))
    assert r.translation == "xin chào"
    assert isolated["google"].calls == []


# ---------------------------------------------------------------- cờ QA

def test_flag_cjk_left(monkeypatch):
    add_engine(monkeypatch, FakeEngine("echo", mode="echo"))
    r = run(tr.translate_text("林动拔出了剑。", "zh-CN", "vi", engine="echo"))
    assert "cjk_left" in r.flags


def test_flag_length_ratio(monkeypatch):
    add_engine(monkeypatch, FakeEngine("echo", mode="echo"))
    src = "This is a fairly long English sentence for testing."
    r = run(tr.translate_text(src, "en", "vi", engine="echo"))
    assert "length_ratio" not in r.flags  # 1.0x nằm trong 0.9–1.4
    r2 = run(tr.translate_text(src, "zh-CN", "vi", engine="echo"))
    assert "length_ratio" in r2.flags  # zh->vi cần 2.5–4x


def test_flag_paragraph_mismatch(monkeypatch):
    add_engine(monkeypatch, FakeEngine("blank", mode="empty"))
    r = run(tr.translate_text("a\nb", "en", "vi", engine="blank"))
    assert "paragraph_mismatch" in r.flags


def test_no_flags_on_clean_result(isolated):
    r = run(tr.translate_text("hello", "en", "vi"))
    assert r.flags == []


# ---------------------------------------------------------------- hậu xử lý

def test_postprocess_vi_punctuation():
    assert tr.postprocess("「Xin chào」……", "vi") == "“Xin chào”…"
    assert tr.postprocess("『A』 nói , rồi đi !", "vi") == "“A” nói, rồi đi!"
    assert tr.postprocess("Hắn cười。Rồi đi，", "vi") == "Hắn cười. Rồi đi,"
    assert tr.postprocess("( a )  b ?", "vi") == "(a) b?"


def test_postprocess_straight_quotes():
    assert tr.postprocess('"Xin chào," anh nói.', "vi") == "“Xin chào,” anh nói."
    assert tr.postprocess('Hắn nói: "Đi thôi!" rồi quay đi.', "vi") == "Hắn nói: “Đi thôi!” rồi quay đi."
    assert tr.postprocess("``Chào cậu'' cô ấy cười.", "vi") == "“Chào cậu” cô ấy cười."
    assert tr.postprocess('"A" và "B"', "vi") == "“A” và “B”"
    assert tr.postprocess("It's Lin's book", "vi") == "It's Lin's book"  # nháy đơn trong từ giữ nguyên
    assert tr.postprocess("「Đi」「Về」", "vi") == "“Đi” “Về”"


def test_postprocess_ellipsis_and_spaces():
    assert tr.postprocess("Ừm...được", "vi") == "Ừm… được"
    assert tr.postprocess("Vậy.… thôi", "vi") == "Vậy… thôi"
    assert tr.postprocess("“…Ai?”", "vi") == "“…Ai?”"
    assert tr.postprocess("đi,rồi về", "vi") == "Đi, rồi về"
    assert tr.postprocess("giá 1,5 và 3.000", "vi") == "Giá 1,5 và 3.000"
    assert tr.postprocess("nói“đi”rồi", "vi") == "Nói “đi” rồi"


def test_postprocess_capitalize_glossary_after_sentence_end():
    m = tr.GLOSS_MARK
    assert tr.postprocess(f"Hắn đứng dậy. {m}sư phụ nhìn hắn.", "vi") == "Hắn đứng dậy. Sư phụ nhìn hắn."
    assert tr.postprocess(f"“{m}lão phu không đồng ý.”", "vi") == "“Lão phu không đồng ý.”"
    # không phải mục glossary -> giữ nguyên chữ thường của MT
    assert tr.postprocess("Hắn nói “đi thôi”.", "vi") == "Hắn nói “đi thôi”."
    assert tr.postprocess(f"Gặp {m}sư phụ rồi.", "vi") == "Gặp sư phụ rồi."
    assert m not in tr.postprocess(f"{m}abc", "zh-CN")


def test_glossary_capitalized_after_chinese_full_stop(monkeypatch):
    add_engine(monkeypatch, FakeEngine("echo", mode="echo"))
    r = run(tr.translate_text("好。师兄来了", "zh-CN", "vi", engine="echo", glossary={"师兄": "sư huynh"},
                              auto_names=False))
    assert "Sư huynh" in r.translation and tr.GLOSS_MARK not in r.translation


def test_postprocess_japanese_honorific():
    assert tr.postprocess("Satou san đang đọc sách.", "vi", source="ja") == "Satou-san đang đọc sách."
    assert tr.postprocess("Fujiwara senpai cười.", "vi", source="ja") == "Fujiwara-senpai cười."
    assert tr.postprocess("Nam san phẳng mặt đất.", "vi", source="zh-CN") == "Nam san phẳng mặt đất."


def test_postprocess_cjk_target_untouched():
    assert tr.postprocess(" 「你好」…… ", "zh-CN") == "「你好」……"


# ---------------------------------------------------------------- cache

def test_cache_hit_skips_engine(isolated):
    run(tr.translate_text("cached text", "en", "vi"))
    n = len(isolated["google"].calls)
    r = run(tr.translate_text("cached text", "en", "vi"))
    assert len(isolated["google"].calls) == n
    assert r.translation == "T[cached text]"


def test_cache_key_includes_engine_cache_id(monkeypatch):
    eng = add_engine(monkeypatch, FakeEngine("cid"))
    eng.cache_id = "cid|model-a"
    run(tr.translate_text("same text", "en", "vi", engine="cid"))
    run(tr.translate_text("same text", "en", "vi", engine="cid"))
    assert len(eng.calls) == 1
    eng.cache_id = "cid|model-b"  # đổi model -> không dùng lại cache cũ
    run(tr.translate_text("same text", "en", "vi", engine="cid"))
    assert len(eng.calls) == 2


def test_llm_cache_id_has_base_url_and_model(monkeypatch):
    eng = llm_mod.LLMEngine()
    monkeypatch.setattr(config, "settings", config.Settings(llm_base_url="http://localhost:11434/v1/",
                                                            llm_model="qwen2.5:7b"))
    a = tr._cache_id(eng)
    monkeypatch.setattr(config, "settings", config.Settings(llm_base_url="http://localhost:11434/v1",
                                                            llm_model="qwen2.5:14b"))
    assert a != tr._cache_id(eng) and "qwen2.5:14b" in tr._cache_id(eng)
    assert tr._cache_id(FakeEngine("plain")) == "plain"


def test_cache_roundtrip(tmp_path):
    k = cache.make_key("a", "b")
    assert k != cache.make_key("ab")
    assert cache.get(k) is None
    cache.set(k, "giá trị")
    assert cache.get(k) == "giá trị"


# ---------------------------------------------------------------- tiện ích / engine thật (offline)

def test_split_by_limit_lossless():
    text = "林动拔出了剑。萧炎笑了！" * 40
    parts = split_by_limit(text, 50)
    assert "".join(parts) == text
    assert all(len(p) <= 50 for p in parts)
    b = split_by_limit(text, 450, lambda s: len(s.encode("utf-8")))
    assert all(len(p.encode("utf-8")) <= 450 for p in b)
    assert "".join(b) == text


def test_detect_lang():
    assert detect_lang("林动拔出了剑。") == "zh-CN"
    assert detect_lang("林動拔出了劍。") == "zh-TW"
    assert detect_lang("彼は静かに笑った。") == "ja"
    assert detect_lang("He drew his sword.") == "en"
    assert detect_lang("Lâm Động rút kiếm ra.") == "vi"
    assert detect_lang("안녕하세요") == "ko"


def test_google_parse_response():
    data = [[["Lâm Động ", "林动", None, None, 3], ["rút kiếm.", "拔出了剑。", None, None, 3]], None, "zh-CN"]
    assert google_mod.parse_response(data) == ("Lâm Động rút kiếm.", "zh-CN")
    with pytest.raises(EngineError):
        google_mod.parse_response({"x": 1})


def test_google_endpoint_fallback_on_429(monkeypatch):
    eng = google_mod.GoogleEngine()
    seen = []

    async def fake_request(self, client, url, cl, text, sl, tl):
        seen.append(cl)
        if cl == "gtx":
            raise google_mod._RateLimited("HTTP 429")
        return [[["Xin chào", "hello"]], None, "en"]

    monkeypatch.setattr(google_mod.GoogleEngine, "_request", fake_request)
    assert run(eng.translate_detect("hello", "auto", "vi")) == ("Xin chào", "en")
    assert seen == ["gtx", "dict-chrome-ex"]
    # gtx đang "nguội" -> lần sau thử endpoint dự phòng trước
    seen.clear()
    run(eng.translate_detect("hello", "auto", "vi"))
    assert seen == ["dict-chrome-ex"]


def test_google_all_rate_limited_raises(monkeypatch):
    eng = google_mod.GoogleEngine()

    async def always_429(self, *a):
        raise google_mod._RateLimited("HTTP 429")

    monkeypatch.setattr(google_mod.GoogleEngine, "_request", always_429)
    with pytest.raises(EngineError):
        run(eng.translate_detect("hello", "auto", "vi"))


class _FakeClient:
    def __init__(self, response):
        self.response = response
        self.params = None

    async def get(self, url, params=None):
        self.params = params
        return self.response


def test_mymemory_quota_and_ok():
    eng = mm_mod.MyMemoryEngine()
    req = httpx.Request("GET", mm_mod.API_URL)
    ok = httpx.Response(200, json={"responseData": {"translatedText": "Anh ta r&#250;t ki&#7871;m."},
                                   "responseStatus": 200, "quotaFinished": False}, request=req)
    assert run(eng._one(_FakeClient(ok), "He drew his sword.", "en", "vi")) == "Anh ta rút kiếm."
    quota = httpx.Response(200, json={"responseData": {"translatedText": "MYMEMORY WARNING: YOU USED ALL AVAILABLE "
                                                       "FREE TRANSLATIONS FOR TODAY"},
                                      "responseStatus": 429, "quotaFinished": True}, request=req)
    with pytest.raises(EngineError):
        run(eng._one(_FakeClient(quota), "x", "en", "vi"))
    with pytest.raises(EngineError):
        run(eng._one(_FakeClient(httpx.Response(429, text="slow down", request=req)), "x", "en", "vi"))


def test_llm_available_and_parse(monkeypatch):
    eng = llm_mod.LLMEngine()
    monkeypatch.setattr(config, "settings", config.Settings())
    assert not eng.available()
    monkeypatch.setattr(config, "settings", config.Settings(llm_base_url="http://localhost:11434/v1",
                                                            llm_model="qwen2.5:7b"))
    assert eng.available()
    monkeypatch.setattr(config, "settings", config.Settings(llm_base_url="https://api.groq.com/openai/v1",
                                                            llm_model="x"))
    assert not eng.available()  # host ngoài cần key
    assert llm_mod.parse_output("<think>...</think>[[1]] Một\n[[2]] Hai", 2) == "Một\nHai"
    assert llm_mod.parse_output("[[2]] Hai\n[[1]] Một", 2) == "Một\nHai"
    assert llm_mod.parse_output("Một\nHai", 2) == "Một\nHai"
    msgs = llm_mod.build_messages(["林动拔出了剑。"], "zh-CN", "vi")
    assert "Hán-Việt" in msgs[0]["content"] and msgs[1]["content"] == "[[1]] 林动拔出了剑。"


def test_parse_env():
    env = config.parse_env('# c\nLLM_BASE_URL = "http://x/v1"\nexport LLM_MODEL=qwen # note\nBAD\nPORT=9000\n')
    assert env == {"LLM_BASE_URL": "http://x/v1", "LLM_MODEL": "qwen", "PORT": "9000"}


# ---------------------------------------------------------------- mạng thật (pytest -m network)

LIVE = [
    ("林动拔出了剑。", "zh-CN", "vi", ["Lâm Động", "kiếm"]),
    ("彼は静かに笑った。", "ja", "vi", ["cười"]),
    ("He drew his sword.", "en", "vi", ["kiếm"]),
    ("Tôi yêu bạn.", "vi", "zh-CN", ["爱"]),
]


@pytest.mark.network
@pytest.mark.parametrize("text,src,tgt,expect", LIVE)
def test_google_live(monkeypatch, text, src, tgt, expect):
    monkeypatch.setitem(ENGINES, "google", google_mod.GoogleEngine())
    monkeypatch.setattr(cache, "ENABLED", False)
    r = run(tr.translate_text(text, "auto", tgt, engine="google"))
    assert r.engine == "google", r
    assert r.detected == src
    for word in expect:
        assert word.lower() in r.translation.lower(), r.translation
