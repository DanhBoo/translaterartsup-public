import json
import re

import pytest

from app import config
from app.hanviet import char_readings, is_han, to_hanviet


NAMES = [
    ("林动", "Lâm Động"),
    ("萧炎", "Tiêu Viêm"),
    ("叶凡", "Diệp Phàm"),
    ("韩立", "Hàn Lập"),
    ("唐三", "Đường Tam"),
    ("天玄宗", "Thiên Huyền Tông"),
    ("王林", "Vương Lâm"),
    ("石昊", "Thạch Hạo"),
    ("罗峰", "La Phong"),
    ("秦羽", "Tần Vũ"),
]


@pytest.mark.parametrize("src,expected", NAMES)
def test_names(src, expected):
    assert to_hanviet(src) == expected


@pytest.mark.parametrize("src,expected", [
    ("蕭炎", "Tiêu Viêm"), ("葉凡", "Diệp Phàm"), ("韓立", "Hàn Lập"), ("羅峰", "La Phong"),
])
def test_traditional_input(src, expected):
    assert to_hanviet(src) == expected


@pytest.mark.parametrize("src,expected", [
    ("筑基", "Trúc Cơ"), ("金丹", "Kim Đan"), ("元婴", "Nguyên Anh"), ("炼气", "Luyện Khí"),
    ("斗破苍穹", "Đấu Phá Thương Khung"), ("武动乾坤", "Vũ Động Càn Khôn"),
    ("诸葛亮", "Gia Cát Lượng"), ("欧阳锋", "Âu Dương Phong"),
])
def test_terms_and_phrases(src, expected):
    assert to_hanviet(src) == expected


# QC_2026-11-29 §3.1 / §3.2 / E2E F2: âm Nôm lọt vào hoặc chữ thiếu âm
QC_CHARS = [
    ("混", "hỗn"), ("沌", "độn"), ("厌", "yếm"), ("台", "đài"), ("乘", "thừa"), ("貅", "hưu"),
    ("铮", "tranh"), ("翎", "linh"), ("亢", "kháng"), ("催", "thôi"), ("丝", "ti"), ("找", "trảo"),
    ("错", "thác"), ("油", "du"), ("喃", "nam"), ("晃", "hoảng"), ("躯", "khu"), ("躺", "thảng"),
    ("挂", "quải"), ("盏", "trản"), ("腥", "tinh"), ("嚣", "hiêu"), ("披", "phi"), ("标", "tiêu"),
    ("泄", "tiết"), ("拢", "lũng"), ("刷", "xoát"), ("胸", "hung"), ("箱", "tương"), ("稳", "ổn"),
    ("滚", "cổn"), ("插", "sáp"), ("炽", "sí"), ("稽", "kê"), ("拥", "ủng"), ("唉", "ai"),
    ("咽", "yết"), ("泣", "khấp"), ("撑", "xanh"), ("并", "tịnh"), ("亘", "hằng"), ("乃", "nãi"),
    ("斯", "tư"), ("幽", "u"), ("缓", "hoãn"), ("翻", "phiên"), ("睁", "tranh"), ("瞬", "thuấn"),
    ("皱", "trứu"), ("劈", "phách"), ("盯", "đinh"), ("扭", "nữu"), ("眸", "mâu"), ("颤", "chiến"),
    ("聂", "nhiếp"), ("彦", "ngạn"), ("琅", "lang"), ("祺", "kỳ"), ("媛", "viện"), ("璇", "tuyền"),
    ("翟", "địch"), ("覃", "đàm"), ("珺", "quân"), ("佘", "xa"), ("貔", "tỳ"), ("浒", "hử"),
    ("緩", "hoãn"), ("睜", "tranh"),  # phồn thể
]


@pytest.mark.parametrize("ch,expected", QC_CHARS)
def test_qc_char_readings(ch, expected):
    assert char_readings(ch)[0] == expected


# chữ đa âm trong cụm (lead + QC §3.3 / §4.4)
QC_PHRASES = [
    ("投降", "Đầu Hàng"), ("西藏", "Tây Tạng"), ("宰相", "Tể Tướng"), ("人参", "Nhân Sâm"),
    ("将来", "Tương Lai"), ("曾经", "Tằng Kinh"), ("大乘", "Đại Thừa"), ("乐器", "Nhạc Khí"),
    ("传记", "Truyện Ký"), ("族长", "Tộc Trưởng"), ("重新", "Trùng Tân"), ("今朝", "Kim Triêu"),
    ("排行", "Bài Hàng"), ("施主", "Thí Chủ"), ("舍弃", "Xả Khí"), ("本座", "Bổn Tọa"),
    ("混沌", "Hỗn Độn"), ("长老", "Trưởng Lão"), ("长生", "Trường Sinh"), ("重要", "Trọng Yếu"),
    ("行走", "Hành Tẩu"), ("银行", "Ngân Hàng"), ("音乐", "Âm Nhạc"), ("快乐", "Khoái Lạc"),
    ("朝廷", "Triều Đình"), ("传说", "Truyền Thuyết"), ("降临", "Giáng Lâm"), ("宝藏", "Bảo Tàng"),
    ("丞相", "Thừa Tướng"), ("真相", "Chân Tướng"), ("相信", "Tương Tín"), ("了解", "Liễu Giải"),
    ("还是", "Hoàn Thị"), ("都市", "Đô Thị"), ("便宜", "Tiện Nghi"), ("角色", "Giác Sắc"),
    ("率领", "Suất Lĩnh"), ("效率", "Hiệu Suất"), ("将军", "Tướng Quân"), ("风雷台", "Phong Lôi Đài"),
    ("天台", "Thiên Thai"), ("可恶", "Khả Ố"), ("唐三藏", "Đường Tam Tạng"), ("水浒传", "Thủy Hử Truyện"),
    ("降龙十八掌", "Hàng Long Thập Bát Chưởng"), ("九重天", "Cửu Trọng Thiên"), ("华山", "Hoa Sơn"),
    # cụm tự sinh từ pinyin CC-CEDICT (data/hanviet_phrases_auto.json)
    ("中毒", "Trúng Độc"), ("处理", "Xử Lý"), ("好奇", "Hiếu Kỳ"), ("更加", "Cánh Gia"),
    ("弹琴", "Đàn Cầm"), ("海参", "Hải Sâm"), ("调查", "Điều Tra"),
]


@pytest.mark.parametrize("src,expected", QC_PHRASES)
def test_polyphonic_phrases(src, expected):
    assert to_hanviet(src) == expected


@pytest.mark.parametrize("src,expected", [
    ("傳記", "Truyện Ký"), ("長老", "Trưởng Lão"), ("樂器", "Nhạc Khí"), ("宰相", "Tể Tướng"),
])
def test_traditional_phrases(src, expected):
    assert to_hanviet(src) == expected


def test_phrases_in_sentence_and_segmentation():
    assert to_hanviet("他投降了，宰相大人") == "Tha Đầu Hàng Liễu，Tể Tướng Đại Nhân"
    assert to_hanviet("缓缓睁开眼睛") == "Hoãn Hoãn Tranh Khai Nhãn Tình"
    # 行长 (hàng trưởng) không được nuốt mất 长老
    assert to_hanviet("一行长老") == "Nhất Hành Trưởng Lão"


def test_phrases_off():
    assert to_hanviet("投降", phrases=False) == "Đầu Giáng"
    assert to_hanviet("林动", phrases=False) == "Lâm Động"


def test_non_han_kept_and_spacing():
    assert to_hanviet("林动拔剑。") == "Lâm Động Bạt Kiếm。"
    assert to_hanviet("A林动B") == "A Lâm Động B"
    assert to_hanviet("abc") == "abc"
    assert to_hanviet("") == ""
    assert to_hanviet("林 动") == "Lâm Động"


def test_lowercase_option():
    assert to_hanviet("林动", capitalize=False) == "lâm động"
    assert to_hanviet("投降", capitalize=False) == "đầu hàng"


def test_char_readings():
    assert char_readings("长")[:2] == ["trường", "trưởng"]
    assert char_readings("長")[0] == "trường"
    assert char_readings("x") == []
    assert char_readings("") == []
    assert char_readings("林动") == []
    assert char_readings("着")  # không có trong wordlist (chỉ có 著) — overrides bù


def test_old_style_tone_marks():
    # wordlist ghi kiểu mới (hoá, thuỷ); dữ liệu chuẩn hoá về kiểu cũ như overrides
    assert char_readings("化")[0] == "hóa"
    assert char_readings("水")[0] == "thủy"
    assert to_hanviet("水火") == "Thủy Hỏa"


_SYL = re.compile(r"^[a-zđàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]+$")


def test_data_files_present_and_compact():
    data_path = config.DATA_DIR / "hanviet.json"
    raw = data_path.read_text(encoding="utf-8")
    assert "\n" not in raw and "\\u" not in raw  # gọn, ensure_ascii=False
    data = json.loads(raw)
    assert len(data) > 12000
    for ch, vals in data.items():
        assert len(ch) == 1 and vals and all(_SYL.match(v) for v in vals), (ch, vals)
    ov = json.loads((config.DATA_DIR / "hanviet_overrides.json").read_text(encoding="utf-8"))
    assert len(ov["chars"]) >= 300
    for ch in "林李王张刘陈杨赵黄周吴徐孙胡朱高何郭马罗梁宋郑谢韩唐冯于董萧程曹袁邓许傅沈曾彭吕苏卢蒋蔡贾丁魏薛叶":
        assert ch in ov["chars"], ch


def test_phrase_files():
    hand = json.loads((config.DATA_DIR / "hanviet_phrases.json").read_text(encoding="utf-8"))["phrases"]
    auto = json.loads((config.DATA_DIR / "hanviet_phrases_auto.json").read_text(encoding="utf-8"))["phrases"]
    assert len(hand) >= 150
    assert len(auto) >= 1000
    for table in (hand, auto):
        for k, v in table.items():
            syl = v.split()
            assert len(syl) == len(k) and all(is_han(c) for c in k), k
            assert all(_SYL.match(s) for s in syl), (k, v)


def _fixture_han_chars() -> list[str]:
    path = config.DATA_DIR.parent / "tests" / "fixtures" / "novel_piaotia_gbk.html"
    text = path.read_bytes().decode("gb18030", errors="replace")
    return [c for c in text if is_han(c)]


def test_coverage_real_chapter():
    chars = _fixture_han_chars()
    uniq = set(chars)
    assert len(uniq) > 250
    missing = sorted(c for c in uniq if not char_readings(c))
    assert len(missing) <= len(uniq) * 0.01, "".join(missing)
    # văn bản phiên âm không còn sót chữ Hán
    out = to_hanviet("".join(chars))
    assert sum(1 for c in out if is_han(c)) <= len(chars) * 0.01
