"""Tên người Hàn (nguồn ko): nhận diện tên trong Hangul + Latin hoá theo Revised Romanization (RR).

Thuần thuật toán + data/ko_surnames.json (họ -> cách viết phổ biến, danh sách loại trừ). Không gọi mạng.
Dùng bởi `translator._effective_glossary` (tên tự nhận diện của nguồn Hàn, như tên Trung -> Hán-Việt).
"""

from __future__ import annotations

import json
import logging
import re

from app import config

log = logging.getLogger(__name__)

_INITIALS = ["g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h"]
_VOWELS = ["a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi",
           "yu", "eu", "ui", "i"]
_FINALS = ["", "k", "k", "k", "n", "n", "n", "t", "l", "k", "m", "l", "l", "l", "p", "l", "m", "p", "p", "t", "t",
           "ng", "t", "t", "k", "t", "p", "t"]
# Âm tiết tên riêng hay viết khác RR trong webtoon / báo chí (chỉ dùng cho phần tên, không dùng cho họ).
_POPULAR_GIVEN = {"우": "woo", "준": "joon", "훈": "hoon", "현": "hyun", "영": "young", "혁": "hyuk", "빈": "bin",
                  "혜": "hye", "유": "yoo", "연": "yeon"}
_HANGUL = re.compile("[가-힣]")
_RUN = re.compile("[가-힣]+")

# Đuôi (hậu tố / trợ từ) có thể đứng liền sau tên người. EVIDENCE: đuôi gần như chỉ đi với tên người.
_TAILS = ("", "씨", "님", "아", "야", "이", "이가", "이는", "이를", "이도", "이의", "이랑", "이한테", "이에게", "은", "는",
          "가", "를", "을", "도", "의", "와", "과", "랑", "한테", "에게", "군", "양")
_EVIDENCE = {"씨", "님", "아", "야", "이", "이가", "이는", "이를", "이도", "이의", "이랑", "이한테", "이에게", "한테", "에게",
             "군", "양"}
_HONOR_AHEAD = re.compile("[ ]+(씨|님)(?=(?:가|를|는|은|도|의|에게|한테|와|과|께서|께)?(?![가-힣]))")
_data: dict[str, object] = {}


def _load() -> dict:
    if "d" not in _data:
        try:
            _data["d"] = json.loads((config.DATA_DIR / "ko_surnames.json").read_text(encoding="utf-8"))
        except (OSError, ValueError):
            log.warning("thiếu / hỏng data/ko_surnames.json")
            _data["d"] = {}
    return _data["d"]  # type: ignore[return-value]


def romanize_syllable(ch: str) -> str:
    """Một âm tiết Hangul -> RR (không biến âm giữa các âm tiết; đó là cách RR viết tên riêng)."""
    code = ord(ch) - 0xAC00
    if not 0 <= code < 11172:
        return ch
    return _INITIALS[code // 588] + _VOWELS[(code % 588) // 28] + _FINALS[code % 28]


def romanize_given(given: str, popular: bool = True) -> str:
    """"진우" -> "Jin-woo" (popular) hoặc "Jin-u" (RR thuần): âm tiết nối bằng gạch ngang, chữ đầu viết hoa."""
    parts = [(_POPULAR_GIVEN[c] if popular and c in _POPULAR_GIVEN else romanize_syllable(c)) for c in given]
    s = "-".join(parts)
    return s[:1].upper() + s[1:]


def romanize_surname(surname: str) -> str:
    d = _load()
    table = {**d.get("double", {}), **d.get("single", {})}
    if surname in table:
        return table[surname]
    s = "".join(romanize_syllable(c) for c in surname)
    return s[:1].upper() + s[1:]


def romanize_name(name: str, surname_len: int = 1) -> str:
    """"성진우" -> "Sung Jin-woo"; surname_len = số âm tiết của họ."""
    return f"{romanize_surname(name[:surname_len])} {romanize_given(name[surname_len:])}"


def detect_names_ko(text: str, user_keys: set[str] | None = None) -> dict[str, str]:
    """Tên người Hàn lặp lại trong job -> bản Latin ("성진우" -> "Sung Jin-woo", "진우" -> "Jin-woo").

    Họ (data/ko_surnames.json) + tên 1–2 âm tiết, đứng đầu một cụm Hangul và liền sau là đuôi tên người (씨 님 아 야
    이가 ... hoặc trợ từ). Nhận khi xuất hiện >= 2 lần và có ít nhất một lần kèm đuôi "bằng chứng" (씨 님 아 야 이가 ...).
    Loại ứng viên trong danh sách `stop` (한국, 이름, 정말 ...). Thêm cả dạng chỉ có tên ("진우"), dạng "tên + 씨/님" ->
    "Jin-woo-ssi" / "Jin-woo-nim" (để MT không nuốt 씨 / 님).
    """
    d = _load()
    singles = d.get("single", {})
    doubles = d.get("double", {})
    stop = set(d.get("stop", []))
    skip = user_keys or set()
    total: dict[tuple[str, int], int] = {}
    evid: dict[tuple[str, int], int] = {}
    bare: dict[str, int] = {}
    for m in _RUN.finditer(text):
        run = m.group(0)
        ahead = _HONOR_AHEAD.match(text, m.end())  # "진우 씨": 씨 / 님 nằm ở cụm Hangul kế tiếp
        if ahead and len(run) == 2 and ahead.group(1) == "씨" and run[0] not in singles and run not in stop:
            bare[run] = bare.get(run, 0) + 1  # tên không họ + 씨 ("예린 씨")
        for sl in (2, 1):
            if run[:sl] not in (doubles if sl == 2 else singles):
                continue
            rest = run[sl:]
            for g in (2, 1):
                given, tail = rest[:g], rest[g:]
                if len(given) != g or tail not in _TAILS:
                    continue
                name = run[:sl + g]
                if name in stop or len(name) < 2:
                    continue
                key = (name, sl)
                total[key] = total.get(key, 0) + 1
                if tail in _EVIDENCE or (not tail and ahead):
                    evid[key] = evid.get(key, 0) + 1
    found: dict[str, int] = {}
    for (name, sl), t in total.items():
        if t >= 2 and evid.get((name, sl), 0) >= 1:
            found[name] = sl
    for given_only in bare:
        found.setdefault(given_only, 0)
    # 성진우 vs 성진: giữ bản dài khi nó chiếm gần hết
    for name in sorted(found, key=len, reverse=True):
        for other in list(found):
            if other != name and len(other) < len(name) and name.startswith(other) and \
                    total.get((name, found[name]), 0) >= 0.8 * total.get((other, found[other]), 0):
                found.pop(other, None)
    out: dict[str, str] = {}
    for name, sl in sorted(found.items()):
        if name in skip:
            continue
        latin = romanize_name(name, sl) if sl else romanize_given(name)
        given = name[sl:]
        gl = romanize_given(given)
        out[name] = latin
        if given not in skip and given not in out and given not in stop:
            out[given] = gl
        for ko_h, lat_h in (("씨", "ssi"), ("님", "nim")):
            for src, val in ((name, latin), (given, gl)):
                for sep in (" ", ""):
                    k = f"{src}{sep}{ko_h}"
                    if k not in skip:
                        out[k] = f"{val}-{lat_h}"
    return out
