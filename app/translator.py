"""Điều phối dịch: chia đoạn, glossary, cache, fallback engine, hậu xử lý, cờ QA."""

from __future__ import annotations

import asyncio
import json
import logging
import re
import weakref
from dataclasses import dataclass, field

import httpx

import app.engines as _engines
from app import cache, config, glossary as glossary_store, hanviet
from app.engines import ENGINES, Engine, EngineError
from app.engines.base import split_by_limit
from app.langs import HANGUL_RE, LANGS, NO_SPACE_LANGS, CJK_LANGS, base_lang, detect_lang, has_cjk, normalize_lang

log = logging.getLogger(__name__)

DEFAULT_FALLBACK = ("google", "mymemory")  # khi app.engines chưa khai FALLBACK_ORDER
CACHE_VERSION = "tr2"
# Tỉ lệ độ dài ký tự bản dịch / nguồn bình thường (translation-quality.md).
LENGTH_RATIOS: dict[tuple[str, str], tuple[float, float]] = {
    ("zh", "vi"): (2.5, 4.0),
    ("ja", "vi"): (1.8, 3.0),
    ("ko", "vi"): (1.5, 2.8),
    ("en", "vi"): (0.9, 1.4),
}
MIN_RATIO_CHARS = 20  # text ngắn hơn thì bỏ qua kiểm tỉ lệ (dao động quá lớn)
MAX_LINES_PER_CHUNK = 80


@dataclass
class TranslateResult:
    translation: str
    engine: str
    detected: str
    flags: list[str] = field(default_factory=list)
    names: dict[str, str] = field(default_factory=dict)  # tên riêng tự nhận diện được áp (nguồn -> Hán-Việt)


@dataclass
class _Job:
    requested: str
    chain: list[Engine]
    source: str
    target: str
    heuristic: str
    dead: set[str] = field(default_factory=set)
    used: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)
    detected: str | None = None
    gloss: "_Glossary | None" = None
    hint: str = ""  # gợi ý thể loại cho engine LLM ("co-trang" | "hien-dai" | "")
    names: dict[str, str] = field(default_factory=dict)


# ---------------------------------------------------------------- concurrency

_limiters: "weakref.WeakKeyDictionary[asyncio.AbstractEventLoop, dict[str, asyncio.Semaphore]]" = (
    weakref.WeakKeyDictionary()
)


def _limiter(engine: Engine) -> asyncio.Semaphore:
    loop = asyncio.get_running_loop()
    per_loop = _limiters.setdefault(loop, {})
    sem = per_loop.get(engine.name)
    if sem is None:
        sem = per_loop[engine.name] = asyncio.Semaphore(max(1, int(engine.concurrency)))
    return sem


# ---------------------------------------------------------------- tên riêng tự nhận diện (nguồn Trung)

_HAN = "一-鿿"
_HAN_RUN = re.compile(f"[{_HAN}]+")
_NAME_CTX = set("说道笑看问的和与对把被")  # ký tự thường đứng ngay sau tên người
_NAME_CTX_ALL = _NAME_CTX | set("：，。！？")
_SUFFIXES = ("学院", "宗", "门", "派", "谷", "峰", "山", "城", "殿", "阁", "宫", "楼", "崖", "台", "府", "岛", "国")
_FUNC_FIRST = set("的了在是入进去到从被把和与对也都就还又")  # tiền tố vô nghĩa của tên địa danh / môn phái
_data_cache: dict[str, object] = {}


def _load_json(name: str, default):
    if name not in _data_cache:
        try:
            _data_cache[name] = json.loads((config.DATA_DIR / name).read_text(encoding="utf-8"))
        except (OSError, ValueError):
            log.warning("thiếu / hỏng data/%s", name)
            _data_cache[name] = default
    return _data_cache[name]


def _surnames() -> tuple[set[str], set[str]]:
    d = _load_json("zh_surnames.json", {})
    return set(d.get("single", [])), set(d.get("double", []))


def _stoplist() -> set[str]:
    return set(_load_json("zh_name_stoplist.json", []))


def detect_names(text: str, user_keys: set[str] | None = None) -> dict[str, str]:
    """Tên riêng tiếng Trung xuất hiện lặp lại trong cả job -> Hán-Việt ("萧炎" -> "Tiêu Viêm").

    Họ (đơn / kép, data/zh_surnames.json) + 1–2 chữ: >= 2 lần khi liền sau là ký tự ngữ cảnh tên (说 道 ， 。 ...)
    hoặc >= 3 lần bất kỳ; tên trong 《》; địa danh / môn phái = 2–4 chữ + hậu tố (宗 门 谷 ...) >= 2 lần.
    """
    single, double = _surnames()
    stop = _stoplist()
    skip = user_keys or set()
    total: dict[str, int] = {}
    ctx: dict[str, int] = {}
    found: set[str] = set()
    for m in _HAN_RUN.finditer(text):
        run = m.group(0)
        n = len(run)
        for i in range(n):
            sl = 2 if run[i:i + 2] in double else (1 if run[i] in single else 0)
            if not sl:
                continue
            for g in (1, 2):
                j = i + sl + g
                if j > n:
                    break
                cand = run[i:j]
                if cand[-1] in _NAME_CTX or cand in stop or (len(cand) == 3 and cand[:2] in stop):
                    continue
                total[cand] = total.get(cand, 0) + 1
                nxt = run[j] if j < n else (text[m.end()] if m.end() < len(text) else "")
                if nxt and nxt in _NAME_CTX_ALL:
                    ctx[cand] = ctx.get(cand, 0) + 1
    for cand, t in total.items():
        if t >= 3 or ctx.get(cand, 0) >= 2:
            found.add(cand)
    # 萧炎 vs 萧炎儿: chọn bản dài khi nó chiếm gần hết các lần xuất hiện của bản ngắn
    for cand in sorted(found, key=len, reverse=True):
        for other in list(found):
            if other != cand and len(other) < len(cand) and cand.startswith(other) \
                    and total[cand] >= 0.8 * total[other]:
                found.discard(other)
    for t in re.findall(f"《([{_HAN}]{{2,10}})》", text):  # tên trong 《》
        if t not in stop:
            found.add(t)
    # địa danh / môn phái: 2–4 chữ + hậu tố, >= 2 lần
    sfx_total: dict[str, int] = {}
    for m in _HAN_RUN.finditer(text):
        run = m.group(0)
        for sfx in _SUFFIXES:
            start = run.find(sfx)
            while start != -1:
                for k in (2, 3, 4):
                    if start - k < 0:
                        break
                    pre = run[start - k:start]
                    key = pre + sfx
                    if pre[0] in _FUNC_FIRST or any(c in _NAME_CTX for c in pre) or key in stop:
                        continue
                    sfx_total[key] = sfx_total.get(key, 0) + 1
                start = run.find(sfx, start + 1)
    good = {k: c for k, c in sfx_total.items() if c >= 2}
    for k, c in good.items():  # trong các chuỗi cùng đuôi, giữ bản dài nhất còn đủ số lần
        if not any(o != k and o.endswith(k) and good[o] >= 0.8 * c for o in good):
            found.add(k)
    out: dict[str, str] = {}
    for cand in sorted(found):
        if cand in skip:
            continue
        hv = hanviet.to_hanviet(cand)
        if hv and not re.search(f"[{_HAN}]", hv):
            out[cand] = hv
    return out


# ---------------------------------------------------------------- register / cờ QA heuristic

_KW_COTRANG = ("道友", "师尊", "宗门", "修炼", "本座", "灵气", "丹田", "江湖", "陛下", "公子", "姑娘", "在下")
_KW_HIENDAI = ("手机", "公司", "电脑", "老板", "学校", "微信", "地铁", "咖啡", "上网", "网络")


def detect_register(text: str) -> str:
    """"co-trang" | "hien-dai" | "" theo từ khoá trong nguồn Trung."""
    a = sum(text.count(k) for k in _KW_COTRANG)
    b = sum(text.count(k) for k in _KW_HIENDAI)
    if a > b:
        return "co-trang"
    if b > a:
        return "hien-dai"
    return ""


_RX_MODERN_PRON = re.compile(r"\b(?:tôi|cậu|anh ấy|cô ấy)\b", re.I)
_RX_ARCHAIC_PRON = re.compile(r"\b(?:ngươi|hắn|nàng|bổn tọa|lão phu|tại hạ)\b", re.I)


def _register_mismatch(out_text: str, hint: str) -> bool:
    modern = len(_RX_MODERN_PRON.findall(out_text))
    archaic = len(_RX_ARCHAIC_PRON.findall(out_text))
    if hint == "co-trang":
        return modern >= 2 and archaic == 0
    if hint == "hien-dai":
        return archaic >= 2 and modern == 0
    return False


def _build_pinyin() -> set[str]:
    """Âm tiết pinyin sinh từ phụ âm đầu × vần (không liệt kê bảng âm tiết)."""
    rules = {
        "b p m": "a o ai ei ao ou an en ang eng i ie iao ian in ing u",
        "f": "a o ei ou an en ang eng u",
        "d t": "a e ai ei ao ou an en ang eng ong i ie iao iu ian ing u uo ui uan un",
        "n l": "a e ai ei ao ou an en ang eng ong i ia ie iao iu ian in iang ing u uo uan un v ve",
        "g k h": "a e ai ei ao ou an en ang eng ong u ua uo uai ui uan un uang",
        "j q x": "i ia ie iao iu ian in iang ing iong u ue uan un",
        "zh ch sh r": "a e ai ei ao ou an en ang eng ong i u ua uo uai ui uan un uang",
        "z c s": "a e ai ei ao ou an en ang eng ong i u uo ui uan un",
        "y": "a o e ai ao ou an ang ong i in ing u ue uan un",
        "w": "a o ai ei an en ang eng u",
        "": "a o e ai ei ao ou an en ang er",
    }
    out: set[str] = set()
    for inits, finals in rules.items():
        for ini in (inits.split() or [""]):
            for fin in finals.split():
                out.add(ini + fin)
    return out


_PINYIN = _build_pinyin()
_PINYIN_ONLY_FINAL = ("ian", "iao", "ong", "uo", "ui", "iu")
_PINYIN_INITIAL = ("zh", "ch", "sh", "q", "x")
_RX_CAP_TOKENS = re.compile(r"(?<![^\W\d_])[A-Z][a-z]{1,11}(?: [A-Z][a-z]{1,11})+(?![^\W\d_])")


def _syllable_splits(t: str) -> list[list[str]]:
    """Mọi cách tách chuỗi thành các âm tiết pinyin hợp lệ (tối đa 3 âm tiết)."""
    if not t:
        return [[]]
    out: list[list[str]] = []
    for k in range(min(6, len(t)), 0, -1):
        if t[:k] in _PINYIN:
            for rest in _syllable_splits(t[k:]):
                if len(rest) < 3:
                    out.append([t[:k]] + rest)
    return out


def _pinyin_syllable_only(syl: str) -> bool:
    return syl.startswith(_PINYIN_INITIAL) or syl.endswith(_PINYIN_ONLY_FINAL) or "v" in syl


def _pinyin_token(tok: str) -> int:
    """0 = không phải pinyin; 1 = pinyin có thể trùng chữ Việt không dấu; 2 = chỉ pinyin mới có."""
    splits = _syllable_splits(tok.lower())
    if not splits:
        return 0
    return 2 if any(any(_pinyin_syllable_only(x) for x in sp) for sp in splits) else 1


def _pinyin_left(out_text: str) -> bool:
    """>= 2 từ Latin viết hoa liên tiếp đều là pinyin hợp lệ (mỗi từ 1–3 âm tiết), ít nhất một từ chỉ có ở pinyin."""
    for m in _RX_CAP_TOKENS.finditer(out_text):
        run: list[int] = []
        for t in m.group(0).split(" ") + [""]:
            kind = _pinyin_token(t) if t else 0
            if kind:
                run.append(kind)
                continue
            if len(run) >= 2 and 2 in run:
                return True
            run = []
    return False


# ---------------------------------------------------------------- helpers

def _build_chain(name: str) -> list[Engine]:
    if name not in ENGINES:
        raise ValueError(f"engine không tồn tại: {name}")
    order = getattr(_engines, "FALLBACK_ORDER", None) or DEFAULT_FALLBACK
    chain: list[Engine] = []
    for n in (name, *order):
        eng = ENGINES.get(n)
        if eng is None or eng in chain:
            continue
        try:
            ok = eng.available()
        except Exception:  # available() phải rẻ; lỗi coi như không khả dụng
            ok = False
        if ok:
            chain.append(eng)
    if not chain:
        raise EngineError("Không có engine dịch nào khả dụng")
    return chain


_LATIN_CHAR = r"A-Za-z0-9À-ɏḀ-ỿ"
_LATIN_START = re.compile(f"[{_LATIN_CHAR}]")
_HANGUL_C = "\uac00-\ud7af"
_HANGUL_START = re.compile(f"[{_HANGUL_C}]")
# Trợ từ / hậu tố có thể đứng sau từ Hàn: khoá "형" khớp "형이", "형은", "형 씨", không khớp "형제".
_KO_SUFFIX = ("에게서|에게|에서|한테|으로|부터|까지|처럼|보다|이다|입니다|은|는|이|가|을|를|도|의|아|야|께|와|과|랑|만|"
              "로|에|씨|님|군|양")


def _key_regex(key: str) -> str:
    """Khoá chữ Latin cần ranh giới từ (CR#4: "Lin" không khớp trong "Linda"); khoá Hán / kana khớp chuỗi con.
    Khoá Hangul khớp theo TỪ (T15: "형" không được dính trong "형제" / "사형" / "대형"): đứng sau không phải Hangul,
    và theo sau là hết từ, hoặc một trợ từ (은/는/이/가/을/를/에게/아/야…) rồi hết từ."""
    rx = re.escape(key)
    if _LATIN_START.match(key[0]):
        rx = f"(?<![{_LATIN_CHAR}])" + rx
    elif _HANGUL_START.match(key[0]):
        rx = f"(?<![{_HANGUL_C}])" + rx
    if _LATIN_START.match(key[-1]):
        rx += f"(?![{_LATIN_CHAR}])"
    elif _HANGUL_START.match(key[-1]):
        rx += f"(?=(?:{_KO_SUFFIX})?(?![{_HANGUL_C}]))"
    return rx


def _is_latin_key(key: str) -> bool:
    return bool(_LATIN_START.match(key[0]) or _LATIN_START.match(key[-1]))


def compile_glossary(glossary: dict[str, str] | None,
                     keys_filter=None) -> tuple[re.Pattern[str] | None, dict[str, str]]:
    entries = {k.strip(): v.strip() for k, v in (glossary or {}).items() if k and k.strip() and v and v.strip()}
    if keys_filter is not None:
        entries = {k: v for k, v in entries.items() if keys_filter(k)}
    if not entries:
        return None, {}
    keys = sorted(entries, key=len, reverse=True)  # khoá dài trước: 大师兄 thắng 大师 tại cùng vị trí
    return re.compile("|".join(_key_regex(k) for k in keys)), entries


# Đánh dấu (ký tự dùng riêng, không xuất ra ngoài) chỗ vừa chèn mục glossary: postprocess viết hoa mục
# chữ thường đứng đầu câu / sau ngoặc mở ("。师兄" -> ". Sư huynh") rồi xoá dấu.
GLOSS_MARK = ""


def apply_glossary(text: str, compiled: tuple[re.Pattern[str] | None, dict[str, str]], mark: bool = False) -> str:
    pattern, entries = compiled
    if pattern is None or not text:
        return text
    pre = GLOSS_MARK if mark else ""
    return pattern.sub(lambda m: pre + entries[m.group(0)], text)


# Mục glossary được thay bằng mã giữ chỗ <AB><n><C> (mặc định ZX<n>Z) trước khi gửi MT: Google / MyMemory /
# Microsoft giữ nguyên mã (thay thẳng chữ Việt vào câu Trung thì Google hay đọc sai: "lão phu" -> "lão phú").
# Nếu text nguồn đã chứa chuỗi trùng dạng mã, chọn dạng khác (CR#10). Không giới hạn số chữ số (CR#9).
TOKEN_FORMS: tuple[tuple[str, str, str], ...] = (
    ("Z", "X", "Z"), ("Q", "J", "Q"), ("X", "Q", "X"), ("V", "K", "V"), ("J", "Z", "J"), ("K", "Q", "K"),
)


def _token_re(form: tuple[str, str, str]) -> re.Pattern[str]:
    a, b, c = form
    return re.compile(rf"(?<![A-Za-z]){a}\s?{b}\s?(\d+)\s?{c}(?![A-Za-z])", re.I)



class _Glossary:
    def __init__(self, glossary: dict[str, str] | None, source_text: str = "") -> None:
        self.compiled = compile_glossary(glossary)
        _, entries = self.compiled
        self.entries = entries
        self.keys = sorted(entries, key=len, reverse=True)
        self.index = {k: i for i, k in enumerate(self.keys)}
        # lượt 2 trên bản dịch: chỉ khoá không phải chữ Latin (CR#4 — không áp "Lin" lên chữ Việt)
        self.second_pass = compile_glossary(entries, keys_filter=lambda k: not _is_latin_key(k))
        self.form = TOKEN_FORMS[0]
        for form in TOKEN_FORMS:
            if not _token_re(form).search(source_text):
                self.form = form
                break
        else:  # pragma: no cover - mọi dạng đều trùng (gần như không thể)
            log.warning("text nguồn trùng mọi dạng mã glossary, dùng %s", "".join(TOKEN_FORMS[-1]))
            self.form = TOKEN_FORMS[-1]
        self.token_re = _token_re(self.form)
        a, b, c = self.form
        tok = rf"{a}{b}\d+{c}"
        self._glued_after = re.compile(rf"({tok})(?=[{_LATIN_CHAR}])", re.I)
        self._glued_before = re.compile(rf"(?<=[{_LATIN_CHAR}])({tok})", re.I)
        core = rf"{a}\s?{b}\s?\d+\s?{c}"
        self._ws_before = re.compile(rf"(?<![A-Za-z0-9])[ \t\u00a0]+(?={core}(?![A-Za-z]))", re.I)
        self._ws_after = re.compile(rf"((?<![A-Za-z]){core})[ \t\u00a0]+(?![A-Za-z0-9])", re.I)

    def __bool__(self) -> bool:
        return bool(self.keys)

    def token(self, i: int) -> str:
        a, b, c = self.form
        return f"{a}{b}{i}{c}"

    def protect(self, text: str) -> str:
        pattern, _ = self.compiled
        if pattern is None:
            return text
        return pattern.sub(lambda m: self.token(self.index[m.group(0)]), text)

    def restore(self, text: str, mark: bool = False) -> str:
        if not self.keys:
            return text
        pre = GLOSS_MARK if mark else ""

        def sub(m: re.Match[str]) -> str:
            i = int(m.group(1))
            return pre + self.entries[self.keys[i]] if i < len(self.keys) else m.group(0)

        return self.token_re.sub(sub, text)

    def space_tokens(self, text: str) -> str:
        """"ZX3ZZX5Z" / "abcZX1Z" -> chèn khoảng trắng để bung ra "Nguyên Anh tiền bối"."""
        return self._glued_before.sub(r" \1", self._glued_after.sub(r"\1 ", text))

    def unspace_tokens(self, text: str) -> str:
        """Đích không dùng khoảng trắng giữa chữ (zh / ja): bỏ khoảng trắng quanh mã, trừ khi giáp chữ Latin / số."""
        text = self._ws_before.sub("", text)
        return self._ws_after.sub(r"\1", text)

    def tokens(self, text: str) -> set[str]:
        return set(self.token_re.findall(text)) if self.keys else set()



_FULLWIDTH_PUNCT = {
    "，": ", ", "。": ". ", "！": "! ", "？": "? ", "：": ": ", "；": "; ", "、": ", ",
    "（": " (", "）": ") ", "【": " [", "】": "] ", "～": "~",
}
_FW_RE = re.compile("|".join(re.escape(k) for k in _FULLWIDTH_PUNCT))
_SPACE_BEFORE_PUNCT = re.compile(r"[ \t ]+([,.!?;:…%)\]}”’])")
_SPACE_AFTER_OPEN = re.compile(r"([(\[{“‘])[ \t ]+")
_MULTI_SPACE = re.compile(r"[ \t ]{2,}")


_OPEN_CTX = set(" \t ([{“‘«—–-:/")


def _straight_quotes(text: str) -> str:
    """'"' thẳng -> “ / ” theo vị trí: đầu dòng hoặc sau khoảng trắng / ngoặc mở / ':' (và trước chữ) là mở."""
    if '"' not in text:
        return text
    out: list[str] = []
    depth = 0
    n = len(text)
    for i, ch in enumerate(text):
        if ch != '"':
            out.append(ch)
            continue
        prev = text[i - 1] if i > 0 else ""
        nxt = text[i + 1] if i + 1 < n else ""
        prev_open = prev == "" or prev in _OPEN_CTX or prev == GLOSS_MARK
        next_space = nxt == "" or nxt.isspace()
        if prev_open and not next_space:
            is_open = True
        elif not prev_open and (next_space or not nxt.isalnum()):
            is_open = False
        else:  # mơ hồ ("a"b, " lẻ loi) -> xen kẽ
            is_open = depth == 0
        if is_open:
            depth += 1
            out.append("“")
        else:
            depth = max(0, depth - 1)
            out.append("”")
    return "".join(out)


def _drop_doubled_closers(text: str) -> str:
    """Bỏ ” thừa không có “ mở và đứng ngay sau một ” khác / dấu câu cuối ("“Chào”.”" -> "“Chào”.")."""
    if "”" not in text:
        return text
    out: list[str] = []
    depth = 0
    for ch in text:
        if ch == "“":
            depth += 1
        elif ch == "”":
            if depth == 0 and out and out[-1] in "”.!?…,;:":
                continue
            depth = max(0, depth - 1)
        out.append(ch)
    return "".join(out)


_KO_HONORIFIC_RE = re.compile(r"\b([A-ZÀ-Ỹ][^\W\d_]*(?:-[^\W\d_]+)*) (ssi|nim)\b")
_KO_NIM_RE = re.compile(r"\b(hyung|noona|unnie|oppa|sunbae|hoobae) nim\b")
_HONORIFIC_RE = re.compile(r"\b([A-ZÀ-Ỹ][^\W\d_]*) (san|kun|chan|sama|senpai|sensei|dono)\b")
_WORD_CHAR = r"[^\W\d_]"
_GLUED_PUNCT = re.compile(rf"(?<={_WORD_CHAR})([,;!?])(?={_WORD_CHAR})")
_GLUED_ELLIPSIS = re.compile(r"(?<=[^\s“‘(\[])…(?=[^\W\d_])")
_CLOSE_GLUED = re.compile(rf"([”])(?={_WORD_CHAR})")
_OPEN_GLUED = re.compile(rf"(?<={_WORD_CHAR})([“])")
_MARK_CAP = re.compile(r"(^\s*|[.!?…][\"”’)]?\s+|[“‘(]\s*)" + GLOSS_MARK + r"(\w+)")


def _cap_word(word: str) -> str:
    if not word[0].islower() or any(c.isupper() for c in word[1:]):  # giữ "iPhone"
        return word
    return word[0].upper() + word[1:]


def postprocess(text: str, target: str, source: str | None = None) -> str:
    """Hậu xử lý một dòng bản dịch.

    Đích tiếng Việt: chuẩn ngoặc kép (「」『』, "…" thẳng, ``…'') -> “ ”), dấu ba chấm, khoảng trắng; viết hoa mục
    glossary chèn ở đầu câu / sau ngoặc mở; nguồn Nhật: "Satou san" -> "Satou-san".
    """
    if target in NO_SPACE_LANGS or target == "ko":
        return text.replace(GLOSS_MARK, "").strip()
    if target == "vi":
        text = re.sub(r"[「『]", "“", text)
        text = re.sub(r"[」』]", "”", text)
        text = re.sub(r"``|‘‘|„", "“", text)
        text = re.sub(r"''|’’", "”", text)
        text = _straight_quotes(text)
        text = _drop_doubled_closers(text)
        text = re.sub(r"…{2,}", "…", text)
        text = re.sub(r"\.{3,}", "…", text)
        text = re.sub(r"[.。]\s*…", "…", text)
        text = _FW_RE.sub(lambda m: _FULLWIDTH_PUNCT[m.group(0)], text)
        text = _SPACE_BEFORE_PUNCT.sub(r"\1", text)
        text = _SPACE_AFTER_OPEN.sub(r"\1", text)
        text = _GLUED_PUNCT.sub(r"\1 ", text)
        text = _GLUED_ELLIPSIS.sub("… ", text)
        text = _CLOSE_GLUED.sub(r"\1 ", text)
        text = _OPEN_GLUED.sub(r" \1", text).replace("”“", "” “")
        if GLOSS_MARK in text:
            text = _MARK_CAP.sub(lambda m: m.group(1) + _cap_word(m.group(2)), text)
        if source and base_lang(source) == "ja":
            text = _HONORIFIC_RE.sub(r"\1-\2", text)
        elif source and base_lang(source) == "ko":   # "Jin-woo ssi" -> "Jin-woo-ssi", "hyung nim" -> "hyung-nim"
            text = _KO_HONORIFIC_RE.sub(lambda m: f"{m.group(1)}-{m.group(2).lower()}", text)
            text = _KO_NIM_RE.sub(lambda m: f"{m.group(1)}-nim", text)
    text = text.replace(GLOSS_MARK, "")
    text = _MULTI_SPACE.sub(" ", text).strip()
    if target == "vi":
        text = _capitalize_first(text)
    return text


_FIRST_WORD = re.compile(r"^([\"“‘'«\-]*\s*)(\w+)")


def _capitalize_first(text: str) -> str:
    """Viết hoa chữ cái đầu dòng (mục glossary chữ thường đứng đầu: "sư huynh, ..." -> "Sư huynh, ...")."""
    m = _FIRST_WORD.match(text)
    if not m:
        return text
    word = m.group(2)
    if not word[0].islower() or any(c.isupper() for c in word[1:]):  # giữ "iPhone"
        return text
    return text[: m.start(2)] + word[0].upper() + text[m.start(2) + 1:]


# ---------------------------------------------------------------- engine call + fallback

def _cache_id(eng: Engine) -> str:
    """Định danh engine trong khoá cache (CR#14): `cache_id` nếu engine khai (llm: base_url + model), mặc định name."""
    cid = getattr(eng, "cache_id", None)
    if callable(cid):
        try:
            cid = cid()
        except Exception:
            cid = None
    return cid if isinstance(cid, str) and cid else eng.name


async def _engine_call(job: _Job, text: str) -> tuple[str, Engine]:
    """Trả (bản dịch thô, engine đã dịch)."""
    for eng in job.chain:
        if eng.name in job.dead:
            continue
        # engine glossary_inline (LLM) nhận mục glossary viết thẳng thay vì mã ZX<n>Z
        send = job.gloss.restore(text) if (job.gloss and eng.glossary_inline) else text
        src = job.source
        if src == "auto" and not eng.supports_auto:
            src = detect_lang(job.gloss.restore(text) if job.gloss else text)
        hinted = bool(job.hint) and bool(getattr(eng, "supports_hint", False))
        key = cache.make_key(CACHE_VERSION, _cache_id(eng), src, job.target, job.hint if hinted else "", send)
        out: str | None = None
        det: str | None = None
        hit = cache.get(key)
        if hit is not None:
            try:
                payload = json.loads(hit)
                out, det = payload["t"], payload.get("d")
            except (ValueError, KeyError, TypeError):
                out = None
        if out is None:
            try:
                async with _limiter(eng):
                    if hinted:
                        out, det = await eng.translate_detect(send, src, job.target, hint=job.hint)
                    else:
                        out, det = await eng.translate_detect(send, src, job.target)
            except (EngineError, httpx.HTTPError) as e:
                job.dead.add(eng.name)
                job.errors.append(f"{eng.name}: {e}")
                log.warning("engine %s lỗi, chuyển engine kế: %s", eng.name, e)
                continue
            if not isinstance(out, str):
                job.dead.add(eng.name)
                job.errors.append(f"{eng.name}: kết quả không phải chuỗi")
                continue
            if out.strip() or not send.strip():
                cache.set(key, json.dumps({"t": out, "d": det}, ensure_ascii=False))
        if det and job.detected is None:
            job.detected = normalize_lang(det) or det
        if eng.name not in job.used:
            job.used.append(eng.name)
        return out, eng
    raise EngineError("Mọi engine dịch đều lỗi: " + "; ".join(job.errors[-3:]))


def _split_result(out: str, n: int) -> list[str] | None:
    parts = out.strip("\n").split("\n")
    if len(parts) == n:
        return parts
    nonempty = [p for p in parts if p.strip()]
    if len(nonempty) == n:
        return nonempty
    if n == 1:
        return [" ".join(p.strip() for p in parts if p.strip())]
    return None


async def _translate_units(units: list[str], job: _Job) -> list[str]:
    """units: các đoạn không rỗng, không chứa '\\n'. Trả đúng len(units) phần tử."""
    max_chars = max(1, job.chain[0].max_chars)
    pieces: list[tuple[int, str]] = []
    for i, u in enumerate(units):
        for p in split_by_limit(u, max_chars):
            if p.strip():
                pieces.append((i, p.strip()))

    chunks: list[list[int]] = []
    cur: list[int] = []
    cur_len = 0
    for j, (_, p) in enumerate(pieces):
        add = len(p) + (1 if cur else 0)
        if cur and (cur_len + add > max_chars or len(cur) >= MAX_LINES_PER_CHUNK):
            chunks.append(cur)
            cur, cur_len = [], 0
            add = len(p)
        cur.append(j)
        cur_len += add
    if cur:
        chunks.append(cur)

    piece_out: list[str] = [""] * len(pieces)

    async def do_chunk(idx: list[int]) -> None:
        text = "\n".join(pieces[j][1] for j in idx)
        out, eng = await _engine_call(job, text)
        parts = _split_result(out, len(idx))
        engs = [eng] * len(idx)
        if parts is None:
            # engine gộp / tách dòng: dịch lẻ từng mảnh để giữ đúng số đoạn
            log.info("engine trả %d dòng thay vì %d, dịch lẻ từng đoạn", out.count("\n") + 1, len(idx))
            singles = await asyncio.gather(*(_engine_call(job, pieces[j][1]) for j in idx))
            parts = [" ".join(s.split("\n")).strip() for s, _ in singles]
            engs = [e for _, e in singles]
        if job.gloss:
            # engine MT làm mất mã glossary -> dịch lại mảnh đó với mục glossary viết thẳng.
            # Engine glossary_inline (LLM) nhận mục viết thẳng nên bản dịch không có mã: không dịch lại (CR#3).
            lost = [k for k, j in enumerate(idx)
                    if not engs[k].glossary_inline
                    and job.gloss.tokens(pieces[j][1]) - job.gloss.tokens(parts[k])]
            if lost:
                redo = await asyncio.gather(*(_engine_call(job, job.gloss.restore(pieces[idx[k]][1])) for k in lost))
                for k, (t, _) in zip(lost, redo):
                    parts[k] = " ".join(t.split("\n"))
        for j, t in zip(idx, parts):
            piece_out[j] = t.strip()

    await asyncio.gather(*(do_chunk(c) for c in chunks))

    joiner = "" if job.target in NO_SPACE_LANGS else " "
    result: list[list[str]] = [[] for _ in units]
    for (i, _), t in zip(pieces, piece_out):
        if t:
            result[i].append(t)
    return [joiner.join(r) for r in result]


def _leading_ws(line: str, target: str) -> str:
    lead = line[: len(line) - len(line.lstrip())]
    if target not in CJK_LANGS:
        lead = lead.replace("　", "")  # thụt đầu dòng kiểu Trung / Nhật
    return lead


def _effective_glossary(text: str, src_lang: str, tgt: str, user: dict[str, str] | None,
                        auto_names: bool, job: _Job) -> dict[str, str]:
    """Gộp glossary: preset nền `_base-<nguồn>` < tên tự nhận diện < glossary người dùng. Nguồn vi -> đích zh / ja: đảo chiều."""
    user = {k: v for k, v in (user or {}).items() if isinstance(k, str) and isinstance(v, str)}
    if src_lang == "vi" and base_lang(tgt) in ("zh", "ja"):
        rev: dict[str, str] = {}
        for k, v in user.items():
            if k.strip() and v.strip():
                rev.setdefault(v.strip(), k.strip())
        return rev
    if tgt != "vi":
        return user
    eff: dict[str, str] = {}
    try:
        eff.update(glossary_store.load_base(src_lang))
    except Exception:  # preset hỏng không được làm hỏng bản dịch
        log.warning("không đọc được preset nền %s", src_lang)
    if auto_names and src_lang == "zh":
        names = detect_names(text, {k.strip() for k in user})
        eff.update(names)
        job.names = names
    eff.update(user)
    job.names = {k: v for k, v in job.names.items() if eff.get(k) == v}
    return eff


_VOCATIVE_RE = re.compile(r"^([^\s,、，]{1,12})\s*[,、，]\s*(\S.*)$")
# Đại từ / từ chức năng tiếng Việt hay mở đầu câu: viết thường khi đứng sau lời gọi ("Sunbae, tôi ...").
_LEAD_LOWER = {"tôi", "tớ", "tao", "mình", "ta", "anh", "em", "chị", "cậu", "bạn", "ông", "bà", "cô", "chú",
               "người", "chúng", "các", "đây", "đó", "này", "kia", "ai", "gì", "sao", "làm", "đã", "đang",
               "sẽ", "không", "có", "là", "thật", "xin", "hãy", "cảm", "chào", "cuối", "đừng", "mau"}
_LEAD_RE = re.compile(r"^([\"“‘(«\s]*)([^\W\d_]+)")


def _split_vocative(line: str, gloss: _Glossary) -> tuple[str, str]:
    """Dòng ko / ja "선배, 레벨이 올랐어요!" -> ("레벨이 올랐어요!", "sunbae") khi mở đầu là một mục glossary đứng riêng
    + dấu phẩy và phần còn lại cũng có mục glossary. Hai mã giữ chỗ cách nhau dấu phẩy hay bị MT gộp bằng "và"
    ("Sunbae và cấp độ ..."); tách lời gọi ra, dịch phần còn lại, rồi ghép lại sau. ("", "") nếu không áp dụng."""
    m = _VOCATIVE_RE.match(line)
    if not m or m.group(1) not in gloss.entries:
        return line, ""
    rest = m.group(2)
    if gloss.protect(rest) == rest:
        return line, ""
    return rest, gloss.entries[m.group(1)]


def _lower_lead(text: str) -> str:
    """Hạ chữ hoa đầu câu của bản dịch khi nó là đại từ / từ chức năng (đứng sau "Sunbae, ")."""
    if text.startswith(GLOSS_MARK):
        return text
    m = _LEAD_RE.match(text)
    if m and m.group(2)[0].isupper() and m.group(2).lower() in _LEAD_LOWER:
        return text[: m.start(2)] + m.group(2)[0].lower() + text[m.start(2) + 1:]
    return text


async def _translate_lines(lines: list[str], source: str, target: str, engine: str,
                           glossary: dict[str, str] | None, auto_names: bool = True) -> tuple[list[str], _Job]:
    src = "auto" if source in (None, "", "auto") else normalize_lang(source)
    tgt = normalize_lang(target)
    if src is None:
        raise ValueError(f"ngôn ngữ nguồn không hỗ trợ: {source}")
    if tgt is None or tgt == "auto":
        raise ValueError(f"ngôn ngữ đích không hỗ trợ: {target}")
    chain = _build_chain(engine)
    idx = [i for i, ln in enumerate(lines) if ln.strip()]
    heuristic = detect_lang("\n".join(lines[i] for i in idx)) if src == "auto" else src
    job = _Job(requested=engine, chain=chain, source=src, target=tgt, heuristic=heuristic)
    out = ["" if not ln.strip() else ln for ln in lines]
    if not idx or src == tgt:
        return out, job

    joined = "\n".join(lines[i] for i in idx)
    src_lang = base_lang(heuristic)
    eff = _effective_glossary(joined, src_lang, tgt, glossary, auto_names, job)
    if src_lang == "zh" and tgt == "vi":
        job.hint = detect_register(joined)
    gloss = _Glossary(eff, joined)
    job.gloss = gloss if gloss else None
    vocatives: dict[int, str] = {}
    texts = {}
    for i in idx:
        text, voc = lines[i].strip(), ""
        if gloss and tgt == "vi" and src_lang in ("ko", "ja"):
            text, voc = _split_vocative(text, gloss)
        if voc:
            vocatives[i] = voc
        texts[i] = text
    units = [gloss.protect(texts[i]) for i in idx]
    translated = await _translate_units(units, job)
    for i, t in zip(idx, translated):
        # bung mã còn lại -> áp glossary lần 2 (khoá nguồn sót trong bản dịch) -> hậu xử lý
        if gloss and tgt not in NO_SPACE_LANGS:  # "ZX3ZZX5Z" -> "Nguyên Anh tiền bối"
            t = gloss.space_tokens(t)
        elif gloss:  # đích zh / ja: engine hay chèn khoảng trắng quanh mã -> "萧炎 已经登陆 天玄宗"
            t = gloss.unspace_tokens(t)
        t = apply_glossary(gloss.restore(t, mark=True), gloss.second_pass, mark=True)
        if i in vocatives and t:
            t = f"{GLOSS_MARK}{vocatives[i]}, {_lower_lead(t)}"
        t = postprocess(t, tgt, source=job.source if job.source != "auto" else job.heuristic)
        out[i] = (_leading_ws(lines[i], tgt) + t) if t else ""
    return out, job


def _qa_flags(src_lines: list[str], out_lines: list[str], detected: str, target: str, job: _Job) -> list[str]:
    flags: list[str] = []
    out_text = "\n".join(out_lines)
    if target not in CJK_LANGS and has_cjk(out_text):
        flags.append("cjk_left")
    if target != "ko" and HANGUL_RE.search(out_text):
        flags.append("hangul_left")
    src_len = sum(len(ln.strip()) for ln in src_lines if ln.strip())
    out_len = sum(len(ln.strip()) for ln in out_lines if ln.strip())
    rng = LENGTH_RATIOS.get((base_lang(detected), base_lang(target)))
    if rng and src_len >= MIN_RATIO_CHARS:
        ratio = out_len / src_len
        if not (rng[0] <= ratio <= rng[1]):
            flags.append("length_ratio")
    n_src = sum(1 for ln in src_lines if ln.strip())
    n_out = sum(1 for ln in out_lines if ln.strip())
    if n_src != n_out or len(src_lines) != len(out_lines):
        flags.append("paragraph_mismatch")
    if job.used and job.requested not in job.used:
        flags.append("fallback")
    if target == "vi" and base_lang(detected) == "zh":
        if _pinyin_left(out_text):
            flags.append("pinyin_left")
        if job.hint and _register_mismatch(out_text, job.hint):
            flags.append("register_mismatch")
    return flags


def _normalize_newlines(text: str) -> str:
    return text.replace("\r\n", "\n").replace("\r", "\n")


# ---------------------------------------------------------------- public API

async def translate_text(text: str, source: str = "auto", target: str = "vi",
                         engine: str = "google", glossary: dict[str, str] | None = None, *,
                         auto_names: bool = True) -> TranslateResult:
    lines = _normalize_newlines(text or "").split("\n")
    out, job = await _translate_lines(lines, source, target, engine, glossary, auto_names)
    if job.source != "auto":
        detected = job.source
    else:
        detected = job.detected if job.detected in LANGS and job.detected != "auto" else job.heuristic
    flags = _qa_flags(lines, out, detected, job.target, job) if job.used else []
    used = "+".join(job.used) if job.used else job.chain[0].name
    return TranslateResult(translation="\n".join(out), engine=used, detected=detected, flags=flags,
                           names=dict(job.names))


async def translate_paragraphs(paragraphs: list[str], source: str = "auto", target: str = "vi",
                               engine: str = "google", glossary: dict[str, str] | None = None, *,
                               auto_names: bool = True) -> list[str]:
    """len(output) == len(paragraphs), luôn luôn."""
    flat: list[str] = []
    spans: list[tuple[int, int]] = []
    for p in paragraphs:
        sub = _normalize_newlines(p or "").split("\n")
        spans.append((len(flat), len(sub)))
        flat.extend(sub)
    out, _ = await _translate_lines(flat, source, target, engine, glossary, auto_names)
    return ["\n".join(out[s:s + n]) for s, n in spans]
