"""Tra âm Hán-Việt.

Âm từng chữ: data/hanviet_overrides.json (chọn tay) thắng data/hanviet.json (sinh bởi
scripts/build_hanviet.py từ các nguồn mở, xem data/HANVIET_SOURCES.md).
Cụm đa âm: data/hanviet_phrases.json (chọn tay) thắng data/hanviet_phrases_auto.json (tự sinh).
Chữ phồn / giản được quy đổi qua OpenCC khi tra, nên chỉ cần ghi một dạng.
"""

from __future__ import annotations

import json
import logging
import re
import unicodedata
from functools import lru_cache
from pathlib import Path

from app import config

log = logging.getLogger(__name__)

HANVIET_PATH: Path = config.DATA_DIR / "hanviet.json"
OVERRIDES_PATH: Path = config.DATA_DIR / "hanviet_overrides.json"
PHRASES_PATH: Path = config.DATA_DIR / "hanviet_phrases.json"
PHRASES_AUTO_PATH: Path = config.DATA_DIR / "hanviet_phrases_auto.json"

MAX_PHRASE = 6  # cụm chọn tay dài nhất được xét


def is_han(ch: str) -> bool:
    if len(ch) != 1:
        return False
    cp = ord(ch)
    return (
        0x4E00 <= cp <= 0x9FFF
        or 0x3400 <= cp <= 0x4DBF
        or 0xF900 <= cp <= 0xFAFF
        or 0x20000 <= cp <= 0x3134F
        or cp == 0x3007  # 〇
    )


def _read_json(path: Path) -> dict:
    if not path.is_file():
        log.warning("thiếu %s — chạy scripts/build_hanviet.py", path)
        return {}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        log.warning("không đọc được %s: %s", path, e)
        return {}
    return data if isinstance(data, dict) else {}


_TONES = "̣̀́̉̃"


def _old_style(syl: str) -> str:
    """Dấu kiểu cũ cho vần mở oa/oe/uy ("hoá" -> "hóa", "thuỷ" -> "thủy"), khớp với data/hanviet.json."""
    d = unicodedata.normalize("NFD", syl)
    marks = [c for c in d if c in _TONES]
    if not marks:
        return syl
    base = unicodedata.normalize("NFC", "".join(c for c in d if c not in _TONES))
    if base.startswith("qu") or not re.search(r"(oa|oe|uy)$", base):
        return syl
    return unicodedata.normalize("NFC", base[:-2] + base[-2] + marks[0] + base[-1])


def _norm(s: str) -> str:
    return _old_style(unicodedata.normalize("NFC", s.strip().lower()))


def _as_list(v) -> list[str]:
    if isinstance(v, str):
        return [_norm(v)] if v.strip() else []
    if isinstance(v, list):
        return [_norm(x) for x in v if isinstance(x, str) and x.strip()]
    return []


def _phrase_map(raw) -> dict[str, tuple[str, ...]]:
    out: dict[str, tuple[str, ...]] = {}
    if not isinstance(raw, dict):
        return out
    for k, v in raw.items():
        if not isinstance(k, str) or k.startswith("_"):
            continue
        syl = v.split() if isinstance(v, str) else _as_list(v)
        syl = [_norm(s) for s in syl]
        if len(k) >= 2 and len(syl) == len(k) and all(is_han(c) for c in k):
            out[k] = tuple(syl)
    return out


@lru_cache(maxsize=1)
def _base() -> dict[str, list[str]]:
    return {k: _as_list(v) for k, v in _read_json(HANVIET_PATH).items() if len(k) == 1}


@lru_cache(maxsize=1)
def _overrides() -> dict[str, list[str]]:
    raw = _read_json(OVERRIDES_PATH)
    chars_raw = raw.get("chars", {}) if isinstance(raw.get("chars"), dict) else {}
    return {k: _as_list(v) for k, v in chars_raw.items() if len(k) == 1 and _as_list(v)}


@lru_cache(maxsize=1)
def _phrases() -> tuple[dict[str, tuple[str, ...]], dict[str, tuple[str, ...]], int, int]:
    """(cụm chọn tay, cụm tự sinh, độ dài tối đa mỗi loại)."""
    hand = _phrase_map(_read_json(OVERRIDES_PATH).get("phrases"))  # chỗ cũ, vẫn đọc cho tương thích
    hand.update(_phrase_map(_read_json(PHRASES_PATH).get("phrases")))
    auto_raw = _read_json(PHRASES_AUTO_PATH) if PHRASES_AUTO_PATH.is_file() else {}
    auto = {k: v for k, v in _phrase_map(auto_raw.get("phrases")).items() if k not in hand}
    hand = {k: v for k, v in hand.items() if len(k) <= MAX_PHRASE}
    return (hand, auto, max((len(k) for k in hand), default=0), max((len(k) for k in auto), default=0))


@lru_cache(maxsize=1)
def _cc():
    try:
        from opencc import OpenCC  # type: ignore
    except Exception:  # pragma: no cover
        return None
    return OpenCC("s2t"), OpenCC("t2s")


def _variants(ch: str) -> list[str]:
    out = [ch]
    cc = _cc()
    if cc is not None:
        for conv in (cc[1], cc[0]):  # t2s trước: overrides ghi theo giản thể
            v = conv.convert(ch)
            if len(v) == 1 and v not in out:
                out.append(v)
    return out


@lru_cache(maxsize=16384)
def _readings(ch: str) -> tuple[str, ...]:
    ov = _overrides()
    base = _base()
    variants = _variants(ch)
    found: list[str] = []
    for v in variants:
        found.extend(ov.get(v, []))
    for v in variants:
        found.extend(base.get(v, []))
    return tuple(dict.fromkeys(found))


def char_readings(ch: str) -> list[str]:
    """Âm Hán-Việt của 1 chữ (giản hoặc phồn); âm đầu tiên là âm ưu tiên. [] nếu không biết."""
    if not ch or len(ch) != 1 or not is_han(ch):
        return []
    return list(_readings(ch))


def _to_simplified(text: str) -> str:
    cc = _cc()
    if cc is None:
        return text
    s = cc[1].convert(text)
    return s if len(s) == len(text) else text


def _fmt(syl: str, capitalize: bool) -> str:
    return syl[:1].upper() + syl[1:] if capitalize else syl


# ---------------------------------------------------------------- tách cụm

Seg = tuple[int, int]  # [đầu, cuối) của một cụm khớp


def _forward(s: str, table: dict, maxlen: int) -> list[Seg]:
    segs, i, n = [], 0, len(s)
    while i < n:
        for ln in range(min(maxlen, n - i), 1, -1):
            if s[i:i + ln] in table:
                segs.append((i, i + ln))
                i += ln
                break
        else:
            i += 1
    return segs


def _backward(s: str, table: dict, maxlen: int) -> list[Seg]:
    segs, j = [], len(s)
    while j > 0:
        for ln in range(min(maxlen, j), 1, -1):
            if s[j - ln:j] in table:
                segs.append((j - ln, j))
                j -= ln
                break
        else:
            j -= 1
    return segs[::-1]


def _score(segs: list[Seg], n: int) -> tuple[int, int]:
    covered = sum(b - a for a, b in segs)
    singles = n - covered
    return (len(segs) + singles, singles)  # ít đoạn hơn, rồi ít chữ lẻ hơn


def _bimm(s: str, table: dict, maxlen: int) -> list[Seg]:
    """Khớp cực đại hai chiều (thắng: ít đoạn hơn; hoà thì lấy chiều ngược — chính xác hơn với tiếng Trung)."""
    if maxlen < 2 or len(s) < 2:
        return []
    fw, bw = _forward(s, table, maxlen), _backward(s, table, maxlen)
    return fw if _score(fw, len(s)) < _score(bw, len(s)) else bw


def _run_syllables(run: str, simp: str, use_phrases: bool) -> list[str | None]:
    """Âm cho từng chữ trong một dãy chữ Hán liền nhau (None = không biết âm)."""
    out: list[str | None] = [None] * len(run)
    done = [False] * len(run)
    if use_phrases and len(run) >= 2:
        hand, auto, max_hand, max_auto = _phrases()
        # 1) cụm chọn tay: khớp dài nhất từ trái sang
        hand_segs = _forward(simp, hand, max_hand) if max_hand >= 2 else []
        for a, b in hand_segs:
            out[a:b] = hand[simp[a:b]]
            done[a:b] = [True] * (b - a)
        # 2) phần còn lại: cụm tự sinh, khớp hai chiều
        if max_auto >= 2:
            i = 0
            while i < len(run):
                if done[i]:
                    i += 1
                    continue
                j = i
                while j < len(run) and not done[j]:
                    j += 1
                for a, b in _bimm(simp[i:j], auto, max_auto):
                    out[i + a:i + b] = auto[simp[i + a:i + b]]
                    done[i + a:i + b] = [True] * (b - a)
                i = j
    for k, ch in enumerate(run):
        if not done[k]:
            r = _readings(ch)
            out[k] = r[0] if r else None
    return out


def to_hanviet(text: str, capitalize: bool = True, phrases: bool = True) -> str:
    """"林动" -> "Lâm Động"; ký tự không phải Hán giữ nguyên.

    phrases=True: cụm đa âm (投降 -> Đầu Hàng, 宰相 -> Tể Tướng) được đọc theo bảng cụm trước, chữ còn lại
    đọc theo âm ưu tiên của từng chữ. phrases=False: chỉ đọc từng chữ.
    """
    if not text:
        return ""
    simp = _to_simplified(text) if phrases else text
    out: list[str] = []
    prev_han = False  # phần tử cuối của out là âm tiết Hán-Việt

    def emit(piece: str) -> None:
        nonlocal prev_han
        if out and (prev_han or out[-1][-1:].isalnum()):
            out.append(" ")
        out.append(piece)
        prev_han = True

    i, n = 0, len(text)
    while i < n:
        ch = text[i]
        if is_han(ch):
            j = i
            while j < n and is_han(text[j]):
                j += 1
            for c, syl in zip(text[i:j], _run_syllables(text[i:j], simp[i:j], phrases)):
                emit(_fmt(syl, capitalize) if syl else c)
            i = j
            continue
        if prev_han and ch.isalnum():
            out.append(" ")
        out.append(ch)
        prev_han = False
        i += 1
    return "".join(out)

