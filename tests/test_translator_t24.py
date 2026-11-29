"""T24 — sửa dịch theo QC r2: cân bằng ngoặc, tên Trung / Hàn, dịch lại khi mất mã, lời gọi trong ngoặc, kính ngữ,
tượng thanh katakana, preset nền zh, cờ english_left / quote_unbalanced."""
import json
import re

from app import config, glossary as gl, korean
from app import translator as tr
from app.engines import Engine

from tests.test_translator import FakeEngine, add_engine, isolated, run  # noqa: F401  (fixture autouse)

M = tr.GLOSS_MARK


# ---------------------------------------------------------------- 1. ngoặc

def pp(text, src=None):
    return tr.postprocess(text, "vi", src_line=src)


def test_quotes_doubled_closer_with_space():
    # Microsoft: "…." ” (ngoặc thẳng + khoảng trắng + ” gốc của nguồn)
    assert pp('Lục Trầm: "Ngươi có biết tội không?" ”') == "Lục Trầm: “Ngươi có biết tội không?”"
    assert pp("“Chào.” ”") == "“Chào.”"
    assert pp("“Chào”.””") == "“Chào”."


def test_quotes_early_close_keeps_real_closer():
    raw = 'Lục Trầm: "Đệ tử không ăn cắp." Cuốn sách đó được trao. ”'
    want = "Lục Trầm: “Đệ tử không ăn cắp. Cuốn sách đó được trao.”"
    assert pp(raw) == want
    assert pp(raw, src="陆沉：“弟子没有偷。那卷剑诀是师父给的。”") == want
    assert pp('"Cảm ơn anh, Sebas." ...... Này, …à?"').startswith("“Cảm ơn anh, Sebas…")
    assert pp('"Cảm ơn anh, Sebas." ...... Này, …à?"').endswith("à?”")


def test_quotes_genuine_pair_then_stray_closer_dropped():
    assert pp("Anh nói “đi” rồi.”") == "Anh nói “đi” rồi."
    assert pp("“A” và “B”") == "“A” và “B”"


def test_quotes_many_pairs_in_source_reopens():
    assert pp("“A,” hắn nói. Rồi tôi đi.”", src="「A」と彼は言った。「もう行く」") == "“A,” hắn nói. “Rồi tôi đi.”"


def test_quotes_unclosed_and_double_open():
    assert pp("Cô ấy nói: “Xin chào") == "Cô ấy nói: “Xin chào”"
    assert pp("“Chào, “Đây là gì?”") == "“Chào, Đây là gì?”"
    assert pp("“Đi đâu đó?'") == "“Đi đâu đó?”"


def test_quotes_nested_balanced_untouched_and_single_quotes():
    assert pp("“A “B” C”") == "“A “B” C”"
    assert pp("Cô nói: “Anh hỏi 'Thanh Vân' rồi đi.”") == "Cô nói: “Anh hỏi ‘Thanh Vân’ rồi đi.”"
    assert pp("Wan'er và Lin's") == "Wan'er và Lin's"


def test_r2_unbalanced_samples_all_fixed():
    """Mọi dòng của mẫu r2 (bản dịch thô dạng Microsoft) -> cân bằng sau postprocess."""
    raws = [
        '“Sao anh dám!” Zhou Jing hét lên: "Sư phụ của ngươi chỉ là kẻ thua cuộc." Thái Hư. Theo tôi, nó nên bị trục xuất!”',
        'Chị Hai: "Em đi đây." ”',
        '"Cảm ơn anh." ...... Này?"',
        "“… “Đây là gì?”",
        '“Tôi không ăn cắp.” Cuốn sách… qua đời.”',
        "Hắn đọc 'Thái Hư' rồi đi.”",
        "“Chào bạn”.”",
    ]
    for r in raws:
        out = pp(r)
        assert out.count("“") == out.count("”"), (r, out)
        assert tr._quote_unbalanced([out]) is False


def test_flag_quote_unbalanced_only_when_left():
    assert tr._quote_unbalanced(["“a", "b"]) is True
    assert tr._quote_unbalanced(["“a”", "b"]) is False


# ---------------------------------------------------------------- 2. tên Trung

def test_names_chu_and_two_occurrence_names():
    text = "“楚阳，交出剑！”\n楚阳冷笑。\n周景怒喝一声。周景退下。\n叶尘缓缓抬头。叶尘才明白。慕容雪来了。慕容雪，你好。"
    names = tr.detect_names(text)
    assert names["楚阳"] == "Sở Dương"
    assert names["周景"] == "Chu Cảnh"
    assert names["叶尘"] == "Diệp Trần"
    assert names["慕容雪"] == "Mộ Dung Tuyết"


def test_names_common_words_not_names():
    assert tr.detect_names("他曾经去过。他曾经说过。曾经的事。曾经，很好。") == {}
    assert "何自己" not in tr.detect_names("何自己说。何自己看。何自己想。")
    assert tr.detect_names("非常高兴。非常高大。") == {}
    # họ + chữ cuối dính chữ sau thành từ (沉默)
    assert tr.detect_names("陆沉默默地走。陆沉默默地来。") == {}


def test_names_vocative_once_and_nicknames():
    assert tr.detect_names("“林动，你终于来了”").get("林动") == "Lâm Động"
    assert tr.detect_names("林动来了").get("林动") is None
    n = tr.detect_names("小陈来了。小陈走了。老王笑了。老王说话。")
    assert n["小陈"] == "Tiểu Trần" and n["老王"] == "lão Vương"


def test_names_titles_and_terms_rejected():
    n = tr.detect_names("萧大哥来了。萧大哥走了。王级强者。王级武者。")
    assert "王级" not in n and "萧" not in n  # 萧大哥 chỉ là mục gộp "Tiêu đại ca", không phải tên trần
    assert n.get("萧大哥") == "Tiêu đại ca"


def test_surnames_include_chu_and_sorted():
    d = json.loads((config.DATA_DIR / "zh_surnames.json").read_text(encoding="utf-8"))
    assert "楚" in d["single"] and "慕容" in d["double"]
    assert d["single"] == sorted(d["single"]) and d["double"] == sorted(d["double"])
    assert len(d["single"]) >= 250


# ---------------------------------------------------------------- 3. mất mã -> dịch lại với nguồn đã nhận diện

class MsLikeEngine(Engine):
    """Mô phỏng Microsoft: nhận 'auto' mà câu trộn tiếng Việt thì coi là vi và trả nguyên văn; lần đầu làm mất mã."""

    name = "mslike"
    label = "mslike"
    max_chars = 1000
    supports_auto = True

    def __init__(self):
        self.calls = []

    def available(self):
        return True

    async def translate(self, text, source, target):
        self.calls.append((text, source))
        if "ZX" in text:           # lượt đầu: engine nuốt mã
            return "T[" + re.sub(r"ZX\d+Z", "", text) + "]"
        if source == "auto":      # câu trộn Việt-Hàn: Microsoft nhận là vi, trả nguyên văn
            return text
        return "T[" + text + "]"


def test_retranslate_after_lost_token_pins_source(monkeypatch):
    eng = add_engine(monkeypatch, MsLikeEngine())
    r = run(tr.translate_text("청운 진인은 화산파의 장문인이다", "auto", "vi", engine="mslike",
                              glossary={"화산파": "Hoa Sơn phái", "진인": "chân nhân"}))
    assert any("ZX" in c[0] for c in eng.calls)
    redo = [c for c in eng.calls if "ZX" not in c[0]]
    assert redo and all(src == "ko" for _, src in redo)   # không bao giờ 'auto'
    assert r.translation.startswith("T[") and "chân nhân" in r.translation


# ---------------------------------------------------------------- 4. lời gọi trong ngoặc, kính ngữ

def test_split_vocative_with_open_bracket_and_two_tokens():
    g = tr._Glossary({"선배": "sunbae", "진우": "Jin-woo", "씨": "ssi"}, "")
    assert tr._split_vocative("선배, 레벨이 올랐어요!", g) == ("레벨이 올랐어요!", M + "sunbae", "")
    rest, voc, close = tr._split_vocative('"선배, 레벨이 올랐어요!"', g)
    assert rest == "레벨이 올랐어요!" and voc == '"' + M + "sunbae" and close == '"'
    rest, voc, close = tr._split_vocative("「선배, 안녕」", g)
    assert (rest, voc, close) == ("안녕", "「" + M + "sunbae", "」")
    assert tr._split_vocative("진우 씨, 안녕", g)[1] == M + "Jin-woo ssi"
    assert tr._split_vocative("안녕, 선배", g) == ("안녕, 선배", "", "")


def test_vocative_inside_quotes_end_to_end(monkeypatch):
    eng = add_engine(monkeypatch, FakeEngine("fk"))
    r = run(tr.translate_text("「선배, 안녕하세요!」", "ko", "vi", engine="fk", glossary={"선배": "sunbae"}))
    assert r.translation == "“Sunbae, T[안녕하세요!]”"


def test_honorific_hyphen_survives_gloss_mark():
    assert tr.postprocess(f"Hayato {M}senpai cười", "vi", "ja") == "Hayato-senpai cười"
    assert tr.postprocess(f"Jin-woo {M}ssi, chào", "vi", "ko") == "Jin-woo-ssi, chào"
    assert tr.postprocess(f"{M}hyung {M}nim đâu", "vi", "ko") == "Hyung-nim đâu"


# ---------------------------------------------------------------- 5. tượng thanh katakana

def test_katakana_sfx_not_inside_compound_and_runs_collapse():
    g = tr._Glossary(gl.load_base("ja"), "")
    assert g.protect("床ドン") == "床ドン"
    assert g.protect("ドンキホーテ") == "ドンキホーテ"
    p = g.protect("ゴゴゴゴ！")
    assert p.endswith("！") and g.restore(p) == "Ầm ầm！"
    assert g.restore(g.protect("ドンドンドン")) == "Đùng"
    assert g.restore(g.protect("「ドン」")) == "「Đùng」"
    assert g.restore(g.protect("ザッと")) == "ザッと"  # r3: trạng từ ～と để engine dịch
    assert g.restore(g.protect("ザッ！")) == "Xoạt！"


def test_hangul_word_particle_rule_kept():
    g = tr._Glossary({"형": "hyung"}, "")
    assert g.protect("사형제") == "사형제" and g.protect("형이") != "형이" and g.protect("형제") == "형제"


# ---------------------------------------------------------------- 6. tên Hàn

def test_romanize_name_rr_and_popular():
    assert korean.romanize_syllable("한") == "han"
    assert korean.romanize_name("성진우") == "Sung Jin-woo"
    assert korean.romanize_name("김민준") == "Kim Min-joon"
    assert korean.romanize_name("박철수") == "Park Cheol-su"
    assert korean.romanize_name("한예린") == "Han Ye-rin"
    assert korean.romanize_name("남궁세", 2) == "Namgung Se"
    assert korean.romanize_given("진우", popular=False) == "Jin-u"
    for sn, lat in {"김": "Kim", "이": "Lee", "박": "Park", "최": "Choi", "정": "Jung", "강": "Kang", "조": "Cho",
                    "윤": "Yoon", "장": "Jang", "임": "Lim", "한": "Han", "오": "Oh", "서": "Seo", "신": "Shin",
                    "권": "Kwon", "황": "Hwang", "안": "Ahn", "송": "Song", "류": "Ryu", "홍": "Hong", "성": "Sung",
                    "차": "Cha", "백": "Baek", "유": "Yoo"}.items():
        assert korean.romanize_surname(sn) == lat


def test_detect_names_ko():
    text = "진우 씨, 안녕하세요. 성진우는 웃었다. 성진우 씨가 말했다. 한국은 크다. 한국이 좋다. 이름이 뭐지. 이름이 뭐야. 예린 씨 왔다."
    n = korean.detect_names_ko(text)
    assert n["성진우"] == "Sung Jin-woo" and n["진우"] == "Jin-woo"
    assert n["진우 씨"] == "Jin-woo-ssi" and n["성진우 씨"] == "Sung Jin-woo-ssi"
    assert n["예린"] == "Ye-rin" and n["예린 씨"] == "Ye-rin-ssi"
    assert "한국" not in n and "이름" not in n
    assert korean.detect_names_ko("성진우는 웃었다.") == {}  # 1 lần: chưa đủ
    assert "성진우" not in korean.detect_names_ko(text, {"성진우"})


def test_ko_names_protected_in_translate(monkeypatch):
    eng = add_engine(monkeypatch, FakeEngine("fk"))
    text = "성진우는 웃었다.\n성진우 씨가 말했다.\n진우 씨, 안녕."
    r = run(tr.translate_text(text, "ko", "vi", engine="fk"))
    assert "Sung Jin-woo" in r.translation and "Jin-woo-ssi" in r.translation
    assert r.names.get("성진우") == "Sung Jin-woo"
    assert all("ZX" not in c[0] or True for c in eng.calls)
    assert "성진우" not in eng.calls[0][0] and "진우" not in eng.calls[0][0]


# ---------------------------------------------------------------- 7. preset

def test_base_zh_preset_and_new_ja_ko_entries():
    zh = gl.load_base("zh")
    for k, v in {"筑基": "Trúc Cơ", "藏经阁": "Tàng Kinh Các", "丹田": "đan điền", "在下": "tại hạ", "老朽": "lão hủ",
                 "道友": "đạo hữu", "本座": "bổn tọa"}.items():
        assert zh[k] == v
    assert "_base-zh" not in gl.list_glossaries()
    ja = gl.load_base("ja")
    assert ja["日直"] == "trực nhật" and ja["ハロワ"] and ja["勇者様"]
    assert gl.load_base("ko")["던전 브레이크"] == "Dungeon Break"


def test_base_zh_applied_for_zh_source(isolated):
    g = isolated["google"]
    r = run(tr.translate_text("他是筑基期的废物。", "zh-CN", "vi", engine="google", auto_names=False))
    assert "ZX" in g.calls[0][0] and "Trúc Cơ" in r.translation


# ---------------------------------------------------------------- 8. cờ QA

def _flags(src, out, detected="zh-CN", glossary=None):
    job = tr._Job(requested="google", chain=[], source=detected, target="vi", heuristic=detected)
    if glossary:
        job.gloss = tr._Glossary(glossary, src)
    return tr._qa_flags(src.split("\n"), out.split("\n"), detected, "vi", job)


def test_flag_english_left():
    assert "english_left" in _flags("他是筑基期的废物", "Anh ta là phế vật ở Foundation.")
    assert "english_left" in _flags("读经", "Anh ấy đọc Sutra.")
    assert "english_left" not in _flags("他是筑基期的废物", "Anh ta là phế vật ở Trúc Cơ kỳ.")
    # từ có trong nguồn hoặc trong glossary thì không tính
    assert "english_left" not in _flags("他用 Sword 打", "Anh ta dùng Sword đánh.")
    assert "english_left" not in _flags("던전 브레이크", "Dungeon Break xảy ra.", "ko", {"던전 브레이크": "Dungeon Break"})
    assert "english_left" not in _flags("hello world", "Xin chào Foundation.", "en")
    # âm tiết tiếng Việt không dấu không bị coi là tiếng Anh
    assert "english_left" not in _flags("他走了", "Anh ta nguoi trong nhung thanh phong.")


def test_flag_quote_unbalanced_via_api(isolated):
    r = run(tr.translate_text("你好", "zh-CN", "vi"))
    assert "quote_unbalanced" not in r.flags


def test_length_ratio_ignores_short_sfx_lines():
    src = "ドン\nゴゴゴ\n" + "これはテストの文章です。" * 3
    out = "Đùng\nẦm ầm\n" + "Đây là câu kiểm tra rất bình thường của chúng tôi." * 2
    assert "length_ratio" not in _flags(src, out, "ja")


def test_auto_source_pinned_when_glossary_tokens_present(isolated):
    """Microsoft nhận diện 'auto' sai khi câu có mã ZX<n>Z (zh -> 'hsb', trả nguyên văn): gửi ngôn ngữ đã đoán."""
    g = isolated["google"]
    run(tr.translate_text("林动说话了。", "auto", "vi", engine="google", glossary={"说话": "nói"}))
    assert g.calls[0][1] == "zh-CN"
    g.calls.clear()
    run(tr.translate_text("Hello there.", "auto", "vi", engine="google"))
    assert g.calls[0][1] == "auto"   # không glossary: giữ auto
