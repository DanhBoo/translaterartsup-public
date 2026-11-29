"""Danh sách ngôn ngữ + nhận diện ngôn ngữ bằng heuristic (không gọi mạng)."""

from __future__ import annotations

import re
from functools import lru_cache

LANGS: dict[str, str] = {
    "auto": "Tự nhận diện",
    "vi": "Tiếng Việt",
    "zh-CN": "Tiếng Trung (giản thể)",
    "zh-TW": "Tiếng Trung (phồn thể)",
    "ja": "Tiếng Nhật",
    "en": "Tiếng Anh",
    "ko": "Tiếng Hàn",
    "fr": "Tiếng Pháp",
    "de": "Tiếng Đức",
    "es": "Tiếng Tây Ban Nha",
    "ru": "Tiếng Nga",
    "th": "Tiếng Thái",
    "id": "Tiếng Indonesia",
    "pt": "Tiếng Bồ Đào Nha",
    "it": "Tiếng Ý",
}

# Ngôn ngữ viết không cách giữa các từ (ghép câu không chèn khoảng trắng).
NO_SPACE_LANGS = frozenset({"zh-CN", "zh-TW", "ja"})
CJK_LANGS = frozenset({"zh-CN", "zh-TW", "ja", "ko"})

_ALIASES = {
    "zh": "zh-CN", "zh-cn": "zh-CN", "zh-hans": "zh-CN", "zh-sg": "zh-CN", "cn": "zh-CN",
    "zh-tw": "zh-TW", "zh-hant": "zh-TW", "zh-hk": "zh-TW", "zh-mo": "zh-TW",
    "jp": "ja", "ja-jp": "ja", "vn": "vi", "vi-vn": "vi", "kr": "ko", "ko-kr": "ko",
    "en-us": "en", "en-gb": "en", "in": "id", "pt-br": "pt", "pt-pt": "pt",
}

HAN_RE = re.compile(r"[㐀-䶿一-鿿豈-﫿\U00020000-\U0002ffff]")
KANA_RE = re.compile(r"[぀-ゟ゠-ヿㇰ-ㇿｦ-ﾝ]")
HANGUL_RE = re.compile(r"[가-힯ᄀ-ᇿ㄰-㆏]")
THAI_RE = re.compile(r"[฀-๿]")
CYRILLIC_RE = re.compile(r"[Ѐ-ӿ]")
LATIN_RE = re.compile(r"[A-Za-zÀ-ɏḀ-ỿ]")
# Chữ chỉ tiếng Việt có (loại á/à/é/ê/ô/ã… dùng chung với Pháp/Bồ/Tây Ban Nha).
_VI_ONLY = set(
    "ăắằẳẵặấầẩẫậđếềểễệốồổỗộơớờởỡợưứừửữựạảẹẻẽịỉĩọỏụủũỵỷỹỳ"
    "ĂẮẰẲẴẶẤẦẨẪẬĐẾỀỂỄỆỐỒỔỖỘƠỚỜỞỠỢƯỨỪỬỮỰẠẢẸẺẼỊỈĨỌỎỤỦŨỴỶỸỲ"
)
CJK_LEFT_RE = re.compile(HAN_RE.pattern[:-1] + KANA_RE.pattern[1:])  # Hán hoặc kana


def normalize_lang(code: str | None) -> str | None:
    """Chuẩn hoá mã ngôn ngữ về khoá trong LANGS; None nếu không nhận ra."""
    if not code:
        return None
    c = code.strip()
    if c in LANGS:
        return c
    low = c.lower().replace("_", "-")
    if low in _ALIASES:
        return _ALIASES[low]
    for k in LANGS:
        if k.lower() == low:
            return k
    base = low.split("-")[0]
    if base in _ALIASES:
        return _ALIASES[base]
    return base if base in LANGS else None


def base_lang(code: str) -> str:
    """'zh-CN' -> 'zh', 'ja' -> 'ja'."""
    return code.split("-")[0].lower()


def has_cjk(text: str) -> bool:
    """Có chữ Hán hoặc kana không."""
    return bool(CJK_LEFT_RE.search(text))


@lru_cache(maxsize=1)
def _opencc():
    try:
        from opencc import OpenCC  # type: ignore
    except Exception:  # pragma: no cover - thư viện thiếu
        return None
    return OpenCC("s2t"), OpenCC("t2s")


def _is_traditional(han_chars: str) -> bool:
    cc = _opencc()
    if cc is None:
        return False
    s2t, t2s = cc
    trad_only = simp_only = 0
    for ch in set(han_chars):
        if t2s.convert(ch) != ch:
            trad_only += 1
        elif s2t.convert(ch) != ch:
            simp_only += 1
    return trad_only > simp_only


def detect_lang(text: str) -> str:
    """Heuristic: kana->ja, hangul->ko, Hán->zh-CN/zh-TW, dấu tiếng Việt->vi, Thái->th, Kirin->ru, còn lại->en."""
    sample = text[:5000]
    kana = len(KANA_RE.findall(sample))
    hangul = len(HANGUL_RE.findall(sample))
    han_chars = "".join(HAN_RE.findall(sample))
    han = len(han_chars)
    latin = len(LATIN_RE.findall(sample))

    if kana and kana * 10 >= kana + han:
        return "ja"
    if hangul and hangul >= kana and hangul * 2 >= han:
        return "ko"
    if han and han * 3 >= latin:
        return "zh-TW" if _is_traditional(han_chars) else "zh-CN"
    if kana:
        return "ja"
    thai = len(THAI_RE.findall(sample))
    cyr = len(CYRILLIC_RE.findall(sample))
    if thai and thai >= latin:
        return "th"
    if cyr and cyr >= latin:
        return "ru"
    vi_marks = sum(1 for ch in sample if ch in _VI_ONLY)
    if vi_marks and vi_marks * 50 >= latin:
        return "vi"
    return "en"
