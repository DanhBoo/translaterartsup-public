"""Điều phối dịch: chia đoạn, glossary, cache, fallback engine, hậu xử lý, cờ QA."""

from __future__ import annotations

import asyncio
import json
import logging
import re
import unicodedata
import weakref
from dataclasses import dataclass, field

import httpx

import app.engines as _engines
from app import cache, config, glossary as glossary_store, hanviet, korean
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
_SUFFIXES = ("学院", "宗", "门", "派", "谷", "峰", "山", "城", "殿", "阁", "宫", "楼", "崖", "台", "府", "岛", "国",
             "镇", "村", "寺", "庙", "堂", "洞", "诀", "丹", "功")
_SFX_LONG = {"诀", "丹", "功"}  # hậu tố dễ trùng từ thường: cần >= 3 chữ đứng trước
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


def _words() -> set[str]:
    """Từ 2 chữ thông thường (CC-CEDICT, data/zh_words.txt): ứng viên tên trùng từ này bị loại (曾经, 沉默 ...)."""
    if "zh_words.txt" not in _data_cache:
        try:
            raw = (config.DATA_DIR / "zh_words.txt").read_text(encoding="utf-8")
            _data_cache["zh_words.txt"] = {w for w in raw.split() if w}
        except OSError:
            log.warning("thiếu data/zh_words.txt")
            _data_cache["zh_words.txt"] = set()
    return _data_cache["zh_words.txt"]  # type: ignore[return-value]


# Chữ không bao giờ (hoặc hiếm khi) làm chữ đầu của phần tên riêng: 曾经 / 何自己 / 他是 ...
_WEAK_GIVEN = set("经自是不的了在有也都就还又和与对把被说道笑看问为之而以其此这那他她它你我着过吗呢吧啊么什者上下中里内外前后")
_PRON = set("他她它你我")
_TERM_END = set("级阶尊境层重界")  # 王级 / 武尊 / 筑基境: thuật ngữ, để preset xử lý
_TITLES = ("大哥", "管事", "大叔", "大爷", "哥哥", "姐姐", "弟弟", "妹妹", "师兄", "师姐", "师弟", "师妹", "师父", "师尊", "长老", "公子", "小姐", "少爷", "掌门", "宗主", "将军",
           "大人", "姑娘", "道友", "前辈", "先生", "老师", "夫人", "老板", "总裁", "队长", "同学", "医生")
_PREFIX_NICK = {"小": "Tiểu", "老": "lão", "阿": "A"}
# Tên chỉ xuất hiện 1 lần vẫn nhận khi liền sau là động từ nói ("陈嘉豪说", "赵坤笑道") hoặc dấu hai chấm + ngoặc thoại.
_SINGLE_CTX = set("说道笑问")
_NOT_NAME_END = set("地得")
# Họ + chức danh -> mã gộp một mục ("王腾长老" -> "trưởng lão Vương Đằng"): (nghĩa Việt, đứng trước tên?)
_TITLE_VI: dict[str, tuple[str, bool]] = {
    "长老": ("trưởng lão", True), "掌门": ("chưởng môn", True), "宗主": ("tông chủ", True),
    "将军": ("tướng quân", True), "队长": ("đội trưởng", True), "医生": ("bác sĩ", True), "先生": ("ông", True),
    "管事": ("quản sự", False), "大哥": ("đại ca", False), "师兄": ("sư huynh", False), "师姐": ("sư tỷ", False),
    "师弟": ("sư đệ", False), "师妹": ("sư muội", False), "师父": ("sư phụ", False), "师尊": ("sư tôn", False),
    "公子": ("công tử", False), "小姐": ("tiểu thư", False), "少爷": ("thiếu gia", False),
    "大人": ("đại nhân", False), "夫人": ("phu nhân", False), "前辈": ("tiền bối", False),
    "道友": ("đạo hữu", False), "姑娘": ("cô nương", False),
}


def _voc_ctx(text: str, start: int, end: int) -> bool:
    """“小林，…” : tên đứng đầu câu thoại, ngay sau là dấu phẩy."""
    return text[max(0, start - 1):start] in ("“", "「", "『", "\"") and text[end:end + 1] in ("，", ",")


def _single_ctx(text: str, end: int) -> bool:
    nxt = text[end] if end < len(text) else ""
    return nxt in _SINGLE_CTX or (nxt == "：" and text[end + 1:end + 2] in ("“", "「", "\"", "‘"))


def _title_compounds(text: str, single: set[str], double: set[str], stop: set[str], words: set[str],
                     skip: set[str]) -> dict[str, str]:
    """"王腾长老" / "赵管事" / "王长老" (họ + 0–2 chữ tên + chức danh, kể cả chỉ xuất hiện 1 lần) -> một mục glossary
    "trưởng lão Vương Đằng" / "Triệu quản sự": mục dài nhất thắng 长老 / 管事 của preset nền, nên tên không còn bị tách
    khỏi chức danh (MT trả pinyin cho phần tên còn lại)."""
    out: dict[str, str] = {}
    for title, (vi, prefix) in _TITLE_VI.items():
        for m in re.finditer(re.escape(title), text):
            p = m.start()
            if any(len(k) > len(title) and k.endswith(title) and text[:m.end()].endswith(k) for k in skip):
                continue  # 执法长老: preset nền lo
            for L in (3, 2, 1):
                if p - L < 0:
                    continue
                cand = text[p - L:p]
                if not _HAN_RUN.fullmatch(cand):
                    continue
                sl = 2 if cand[:2] in double else (1 if cand[0] in single else 0)
                if not sl or (L - sl) > 2:
                    continue
                given = cand[sl:]
                if cand in stop or (L == 2 and cand in words) or (L == 3 and cand[:2] in words):
                    continue
                if any(c in _WEAK_GIVEN or c in _TERM_END or c in _NOT_NAME_END for c in given):
                    continue
                if p - L > 0 and text[p - L - 1] + cand[0] in words:
                    continue  # 宗门长老: "门" dính chữ trước thành từ
                hv = hanviet.to_hanviet(cand)
                if not hv or re.search(f"[{_HAN}]", hv):
                    continue
                out[cand + title] = f"{vi} {hv}" if prefix else f"{hv} {vi}"
                break
    return out


def detect_names(text: str, user_keys: set[str] | None = None) -> dict[str, str]:
    """Tên riêng tiếng Trung -> Hán-Việt ("萧炎" -> "Tiêu Viêm").

    Họ (đơn / kép, data/zh_surnames.json) + 1–2 chữ, nhận khi: >= 3 lần bất kỳ, hoặc >= 2 lần ở "ngữ cảnh mạnh"
    (liền sau là 说 道 ， 。 ..., đứng đầu cụm chữ Hán, hoặc kề chức danh 师兄 长老 ...), hoặc 1 lần ở lời gọi
    đầu câu thoại (“林动，…”). Loại: ứng viên trùng stoplist / từ điển 2 chữ (曾经), phần tên mở đầu bằng chữ chức
    năng (何自己), lần xuất hiện mà họ dính chữ trước (非常高) hay chữ cuối dính chữ sau thành từ (陆沉默).
    Cũng nhận: tên trong 《》, địa danh / môn phái = 2–4 chữ + hậu tố >= 2 lần, 小/老/阿 + họ (小陈 -> Tiểu Trần),
    tên không họ (2 chữ cuối của tên 3 chữ) khi xuất hiện riêng >= 2 lần.
    """
    single, double = _surnames()
    stop = _stoplist()
    words = _words()
    skip = user_keys or set()
    total: dict[str, int] = {}
    strong: dict[str, int] = {}
    voc: set[str] = set()
    single_ok: set[str] = set()
    for m in _HAN_RUN.finditer(text):
        run = m.group(0)
        n = len(run)
        before = text[m.start() - 1] if m.start() > 0 else ""
        for i in range(n):
            sl = 2 if run[i:i + 2] in double else (1 if run[i] in single else 0)
            if not sl:
                continue
            if i > 0 and run[i - 1] + run[i] in words:  # họ dính chữ trước thành từ: 非常高 -> 常高
                continue
            prev2 = run[max(0, i - 2):i]
            for g in (1, 2):
                j = i + sl + g
                if j > n:
                    break
                cand = run[i:j]
                given = cand[sl:]
                if cand[-1] in _NAME_CTX or cand in stop or (len(cand) == 3 and cand[:2] in stop):
                    continue
                if any(c in _WEAK_GIVEN or c in _TERM_END for c in given) or (len(cand) == 2 and cand in words):
                    continue
                if any(cand.endswith(t) for t in _TITLES):
                    continue
                inside = j < n
                nxt = run[j] if inside else (text[m.end()] if m.end() < len(text) else "")
                if inside and cand[-1] + nxt in words:  # 陆沉 + 默 -> 沉默
                    continue
                total[cand] = total.get(cand, 0) + 1
                nxt2 = run[j:j + 2]
                if (nxt and nxt in _NAME_CTX_ALL) or i == 0 or prev2 in _TITLES or nxt2 in _TITLES:
                    strong[cand] = strong.get(cand, 0) + 1
                if i == 0 and before in "“「『\"" and not inside and nxt in "，：,":  # “林动，你终于来了”
                    voc.add(cand)
                if (((nxt in _SINGLE_CTX) if inside else _single_ctx(text, m.end())) and not any(c in _NOT_NAME_END for c in given)
                        and not (len(cand) == 4 and cand[:2] in words)
                        and not (len(cand) == 3 and sl == 1 and cand[:2] in words)):
                    single_ok.add(cand)  # 1 lần nhưng ngay trước 说 / 道 / 笑 / ：“ -> tên người
    found: set[str] = set()
    for cand, t in total.items():
        if t >= 2 or cand in voc or cand in single_ok:
            if len(cand) == 3 and cand[1:] in words and cand not in voc and cand not in single_ok and strong.get(cand, 0) < 2 and t < 3:
                continue  # 3 chữ mà 2 chữ cuối là một từ thường (天明) chỉ nhận khi >= 3 lần
            found.add(cand)
    # 萧炎 vs 萧炎儿: chọn bản dài khi nó chiếm gần hết các lần xuất hiện của bản ngắn
    for cand in sorted(found, key=len, reverse=True):
        for other in list(found):
            if other != cand and len(other) < len(cand) and cand.startswith(other)                     and total[cand] >= 0.8 * total[other]:
                found.discard(other)
    # 雷台 vs 风雷台: bản ngắn là đuôi của bản dài đã nhận (sau khi gộp địa danh) thì bỏ — xử lý sau khi gộp hậu tố
    # tên không họ: 莫轻舞 -> 轻舞 khi 2 chữ cuối xuất hiện riêng >= 2 lần
    for cand in list(found):
        if len(cand) == 3 and cand[0] in single and cand[:2] not in double:
            g2 = cand[1:]
            if g2 not in stop and g2 not in words and g2[0] not in _WEAK_GIVEN                     and text.count(g2) - text.count(cand) >= 2:
                found.add(g2)
    for t in re.findall(f"《([{_HAN}]{{2,10}})》", text):  # tên trong 《》
        if t not in stop:
            found.add(t)
    # 小 / 老 / 阿 + họ (+ 1 chữ): >= 2 lần
    for mm in re.finditer(f"([小老阿])([{_HAN}])([{_HAN}]?)", text):
        pre, sn, gv = mm.groups()
        if sn not in single:
            continue
        for nm in ((sn + gv) if gv else sn, sn):
            key = pre + nm
            if (text.count(key) >= 2 or _single_ctx(text, mm.start() + len(key))
                                         or _voc_ctx(text, mm.start(), mm.start() + len(key))) and key not in stop and key not in words and not (nm[-1] in _WEAK_GIVEN):
                found.add(key)
                break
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
                    if pre[0] in _FUNC_FIRST or any(c in _NAME_CTX or c in _PRON for c in pre) or key in stop:
                        continue
                    if sfx in _SFX_LONG and k < 3:
                        continue
                    sfx_total[key] = sfx_total.get(key, 0) + 1
                start = run.find(sfx, start + 1)
    good = {k: c for k, c in sfx_total.items() if c >= 2}
    for k, c in good.items():  # trong các chuỗi cùng đuôi, giữ bản dài nhất còn đủ số lần
        if not any(o != k and o.endswith(k) and good[o] >= 0.8 * c for o in good):
            found.add(k)
    for k in list(found):
        if any(o != k and len(o) > len(k) and o.endswith(k) and o[-1] in "".join(_SUFFIXES) for o in found):
            found.discard(k)
    out: dict[str, str] = {}
    out.update(_title_compounds(text, single, double, stop, words, skip))
    for cand in sorted(found):
        if cand in skip:
            continue
        if cand[0] in _PREFIX_NICK and len(cand) <= 3:
            hv = hanviet.to_hanviet(cand[1:])
            hv = f"{_PREFIX_NICK[cand[0]]} {hv}" if hv else hv
        else:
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


_KATA = "ァ-ヺーヽヾ"
_KATA_SFX = re.compile(f"^[{_KATA}]{{1,4}}$")
_LEFT_BLOCK = f"{_KATA}一-鿿"


def _kata_unit(key: str) -> tuple[str, int]:
    """Đơn vị lặp nhỏ nhất của khoá katakana: "ゴゴゴ" -> ("ゴ", 3), "ドン" -> ("ドン", 1)."""
    n = len(key)
    for p in range(1, n + 1):
        if n % p == 0 and key == key[:p] * (n // p):
            return key[:p], n // p
    return key, 1


_KANA_ONLY = re.compile(r"^[ぁ-ゟァ-ヺー]{2,6}$")
_NOT_SFX = {"ハロワ", "ハローワーク"}
_PUNCT_EDGE = r"\s「『（(\[【“\"'、。！？!?…・―—:：,，」』）)\]】”"
_SFX_LEFT = f"(?<![^{_PUNCT_EDGE}])"
_SFX_RIGHT = f"(?=[{_PUNCT_EDGE}]|$)"


def _sfx_keys() -> frozenset[str]:
    """Khoá tượng thanh / tượng hình của preset nền ja (kana thuần, giá trị viết hoa hoặc ngắn): chỉ khớp khi đứng riêng."""
    if not _data_cache.get("sfx"):
        keys = set()
        try:
            for k, v in glossary_store.load_base("ja").items():
                if _KANA_ONLY.match(k) and k not in _NOT_SFX and not k.startswith("お"):
                    keys.add(k)
        except Exception:
            log.warning("không đọc được preset nền ja")
        _data_cache["sfx"] = frozenset(keys)
    return _data_cache["sfx"]  # type: ignore[return-value]


def _key_regex(key: str) -> str:
    """Khoá chữ Latin cần ranh giới từ (CR#4: "Lin" không khớp trong "Linda"); khoá Hán khớp chuỗi con.
    Khoá katakana ngắn (<= 4 ký tự, tượng thanh: ドン ゴゴゴ ザッ) không được dính trong từ ghép (床ドン, ドンキホーテ:
    trước không phải katakana / Hán, sau không phải katakana) và nuốt cả đoạn lặp (ゴゴゴゴ, ドンドン -> một mục).
    Khoá Hangul khớp theo TỪ (T15: "형" không được dính trong "형제" / "사형" / "대형"): đứng sau không phải Hangul,
    và theo sau là hết từ, hoặc một trợ từ (은/는/이/가/을/를/에게/아/야…) rồi hết từ."""
    if _KATA_SFX.match(key) or key in _sfx_keys():
        unit, k = _kata_unit(key)
        if key in _sfx_keys():  # tượng thanh chỉ khớp khi đứng riêng: ガサッと茂みが / どさっと置いた (trạng từ) bị bỏ qua
            return f"{_SFX_LEFT}(?:{re.escape(unit)}){{{k},}}{_SFX_RIGHT}"
        return f"(?<![{_LEFT_BLOCK}])(?:{re.escape(unit)}){{{k},}}(?![{_KATA}])"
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


class _Entries(dict):
    """Glossary đã chuẩn hoá. Đoạn lặp của khoá tượng thanh (ゴゴゴゴ cho khoá ゴゴゴ) tra ra mục của khoá gốc."""

    rep: list[tuple[str, int, str]]

    def canon(self, text: str) -> str:
        if dict.__contains__(self, text):
            return text
        for unit, k, key in self.rep:
            n = len(text) // len(unit)
            if n >= k and text == unit * n:
                return key
        raise KeyError(text)

    def __missing__(self, text: str) -> str:
        return self[self.canon(text)]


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
    ent = _Entries(entries)
    ent.rep = [(*_kata_unit(k), k) for k in keys if _KATA_SFX.match(k)]
    return re.compile("|".join(_key_regex(k) for k in keys)), ent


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
        return pattern.sub(lambda m: self.token(self.index[self.entries.canon(m.group(0))]), text)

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


_SENT_END = ".!?…,;:"


def _count_src_pairs(src_line: str | None) -> int | None:
    """Số cặp ngoặc kép của dòng nguồn (「 『 “ mở + nửa số " thẳng); None khi không biết nguồn."""
    if not src_line:
        return None
    return len(re.findall("[「『“]", src_line)) + (src_line.count('"') + 1) // 2


def _balance_quotes(text: str, src_pairs: int | None = None) -> str:
    """Cân bằng “ ” trên một dòng (chạy SAU khi chuẩn hoá khoảng trắng, nên “.” ”” đã thành “.”””).

    - ” thừa đứng sát một ” khác (kể cả cách khoảng trắng) hoặc chỉ cách dấu câu -> bỏ ("“Chào.””").
    - Engine đóng ngoặc sớm ("“A.” B.”"): không xoá ” thật; xoá ” đóng sớm để lời thoại kéo tới ” cuối khi nguồn có đúng
      1 cặp ngoặc (hoặc khi không biết nguồn và ngoặc đầu kết thúc bằng dấu câu). Nguồn nhiều cặp: thêm “ mở cho đoạn thừa.
    - “ mở lồng không có ” giữa ("“A “B”") -> bỏ “ thứ hai; mở mà không đóng -> thêm ” cuối dòng
      (nếu dòng kết thúc bằng ' hoặc ’ thẳng thì đổi nó thành ”).
    """
    if "“" not in text and "”" not in text:
        return text
    out = list(text)
    excess = text.count("“") - text.count("”")
    depth = 0
    last_close = -1          # chỉ số ” đã đóng một cặp ở độ sâu 0
    last_open_at_depth0 = -1  # chỉ số “ mở cặp gần nhất ở độ sâu 0
    closed_since_open = True
    for i, ch in enumerate(text):
        if ch == "“":
            if depth >= 1 and not closed_since_open and excess > 0:
                out[i] = ""
                excess -= 1
                continue
            if depth == 0:
                last_open_at_depth0 = i
            depth += 1
            closed_since_open = False
        elif ch == "”":
            closed_since_open = True
            if depth > 0:
                depth -= 1
                if depth == 0:
                    last_close = i
                continue
            # ” thừa ở độ sâu 0
            j = i - 1
            while j >= 0 and (out[j] == "" or out[j].isspace()):
                j -= 1
            prev = out[j] if j >= 0 else ""
            gap = text[last_close + 1:i] if last_close >= 0 else ""
            has_words = any(c.isalnum() for c in gap)
            if prev == "”" or (last_close >= 0 and not has_words) or (last_close < 0 and i == 0):
                out[i] = ""
                continue
            if last_close >= 0:
                inner = text[last_open_at_depth0 + 1:last_close].rstrip()
                early = (src_pairs == 1) if src_pairs is not None else bool(inner) and inner[-1] in _SENT_END
                if early:
                    out[last_close] = ""   # xoá ” đóng sớm, giữ ” hiện tại
                    last_close = -1
                elif src_pairs is not None and src_pairs >= 2:
                    # nguồn nhiều cặp: ” này là thật, mất “ mở -> mở lại ở câu cuối của đoạn nằm ngoài ngoặc
                    ends = [m.end() for m in re.finditer(r"[.!?…]\s+", gap)]
                    pos = last_close + 1 + (ends[-1] if ends else 0)
                    while pos < i and (out[pos] == "" or out[pos].isspace()):
                        pos += 1
                    out[pos] = "“" + out[pos]
                else:
                    out[i] = ""             # “đi” rồi.” -> bỏ ” thừa
                continue
            # không có cặp nào trước đó: thêm “ ở đầu câu
            k = 0
            while k < len(out) and (out[k] == "" or out[k].isspace() or out[k] in "([{"):
                k += 1
            if k < i:
                out[k] = "“" + out[k]
    res = "".join(out)
    if depth > 0:
        stripped = res.rstrip()
        if stripped.endswith(("'", "’")):
            res = stripped[:-1] + "”"
        else:
            res = stripped + "”" + res[len(stripped):]
    return res


_SQ_OPEN_CTX = set(" 	 ([{“‘«—–-:/\"") | {GLOSS_MARK}


def _single_quotes(text: str) -> str:
    """'…' thẳng (Microsoft dùng cho 《》 / 『』 lồng trong lời thoại) -> ‘…’. Dấu nháy giữa từ (Wan'er, Lin's) giữ nguyên;
    ' không có cặp (còn thừa) cũng giữ nguyên."""
    if "'" not in text:
        return text
    chars = list(text)
    n = len(chars)
    opens: list[int] = []
    for i, ch in enumerate(chars):
        if ch != "'":
            continue
        prev = chars[i - 1] if i > 0 else ""
        nxt = chars[i + 1] if i + 1 < n else ""
        if (prev == "" or prev in _SQ_OPEN_CTX) and nxt and not nxt.isspace():
            opens.append(i)
        elif opens and not (prev.isalnum() and nxt.isalnum()):
            chars[opens.pop()] = "‘"
            chars[i] = "’"
    return "".join(chars)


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


def postprocess(text: str, target: str, source: str | None = None, src_line: str | None = None) -> str:
    """Hậu xử lý một dòng bản dịch.

    Đích tiếng Việt: chuẩn ngoặc kép (「」『』, "…" thẳng, ``…'') -> “ ”), cân bằng ngoặc (`_balance_quotes`, dùng
    `src_line` — dòng nguồn — để biết số cặp ngoặc), dấu ba chấm, khoảng trắng; viết hoa mục glossary chèn ở đầu câu /
    sau ngoặc mở; kính ngữ Nhật / Hàn gạch nối ("Satou san" -> "Satou-san") sau khi đã bỏ dấu đánh dấu glossary.
    """
    if target in NO_SPACE_LANGS or target == "ko":
        return text.replace(GLOSS_MARK, "").strip()
    if target == "vi":
        text = re.sub(r"[「『]", "“", text)
        text = re.sub(r"[」』]", "”", text)
        text = re.sub(r"``|‘‘|„", "“", text)
        text = re.sub(r"''|’’", "”", text)
        text = _straight_quotes(text)
        text = _FW_RE.sub(lambda m: _FULLWIDTH_PUNCT[m.group(0)], text)
        text = _SPACE_BEFORE_PUNCT.sub(r"\1", text)
        text = _SPACE_AFTER_OPEN.sub(r"\1", text)
        text = _balance_quotes(text, _count_src_pairs(src_line))
        text = _single_quotes(text)
        text = re.sub(r"…{2,}", "…", text)
        text = re.sub(r"\.{3,}", "…", text)
        text = re.sub(r"[.。]\s*…", "…", text)
        text = _GLUED_PUNCT.sub(r"\1 ", text)
        text = _GLUED_ELLIPSIS.sub("… ", text)
        text = _CLOSE_GLUED.sub(r"\1 ", text)
        text = _OPEN_GLUED.sub(r" \1", text).replace("”“", "” “")
        if GLOSS_MARK in text:
            text = _MARK_CAP.sub(lambda m: m.group(1) + _cap_word(m.group(2)), text)
        text = text.replace(GLOSS_MARK, "")  # kính ngữ sau khi bỏ dấu: "Hayato <mark>senpai" -> "Hayato senpai"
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


async def _engine_call(job: _Job, text: str, pin_source: bool = False) -> tuple[str, Engine]:
    """Trả (bản dịch thô, engine đã dịch). pin_source: không bao giờ gửi `auto` (dịch lại câu đã chèn chữ Việt:
    Microsoft nhận diện câu trộn là `vi` và trả nguyên văn) — dùng ngôn ngữ nguồn đã nhận diện của cả job."""
    for eng in job.chain:
        if eng.name in job.dead:
            continue
        # engine glossary_inline (LLM) nhận mục glossary viết thẳng thay vì mã ZX<n>Z
        send = job.gloss.restore(text) if (job.gloss and eng.glossary_inline) else text
        src = job.source
        # Có mã giữ chỗ (ZX<n>Z) thì Microsoft nhận diện "auto" sai (zh -> "hsb" rồi trả nguyên văn): gửi ngôn ngữ đã đoán.
        if src == "auto" and (pin_source or (job.gloss and job.heuristic not in ("", "auto") and not eng.glossary_inline)):
            src = job.heuristic if job.heuristic not in ("", "auto") else detect_lang(text)
        elif src == "auto" and not eng.supports_auto:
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
                redo = await asyncio.gather(*(_engine_call(job, job.gloss.restore(pieces[idx[k]][1]), pin_source=True) for k in lost))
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
    if auto_names and src_lang in ("zh", "ko"):
        try:
            if src_lang == "zh":
                names = detect_names(text, {k.strip() for k in user} | set(eff))  # eff đang chỉ có preset nền
                job.names = names
            else:  # tên Hàn -> Latin theo RR ("성진우" -> "Sung Jin-woo", "예린 씨" -> "Ye-rin-ssi")
                names = korean.detect_names_ko(text, {k.strip() for k in user})
                job.names = {k: v for k, v in names.items() if not k.endswith(("씨", "님"))}
            eff.update(names)
        except Exception:  # nhận diện tên hỏng không được làm hỏng bản dịch
            log.exception("auto_names lỗi, bỏ qua tên tự nhận")
            job.names = {}
    eff.update(user)
    job.names = {k: v for k, v in job.names.items() if eff.get(k) == v}
    return eff


_VOC_OPEN = "\"“‘「『(（[【《"
_VOC_CLOSE = "\"”’」』)）]】》"
_VOCATIVE_RE = re.compile(rf"^([{re.escape(_VOC_OPEN)}]*)([^\s,、，]{{1,12}}(?:\s[^\s,、，]{{1,6}})?)\s*[,、，]\s*(\S.*)$")
# Đại từ / từ chức năng tiếng Việt hay mở đầu câu: viết thường khi đứng sau lời gọi ("Sunbae, tôi ...").
_LEAD_LOWER = {"tôi", "tớ", "tao", "mình", "ta", "anh", "em", "chị", "cậu", "bạn", "ông", "bà", "cô", "chú",
               "người", "chúng", "các", "đây", "đó", "này", "kia", "ai", "gì", "sao", "làm", "đã", "đang",
               "sẽ", "không", "có", "là", "thật", "xin", "hãy", "cảm", "chào", "cuối", "đừng", "mau"}
_LEAD_RE = re.compile(r"^([\"“‘(«\s]*)([^\W\d_]+)")


def _split_vocative(line: str, gloss: _Glossary) -> tuple[str, str, str]:
    """Dòng ko / ja "선배, 레벨이 올랐어요!" -> ("레벨이 올랐어요!", "sunbae", "") khi mở đầu là mục glossary đứng riêng
    (kể cả "진우 씨,": hai mục cách nhau một khoảng trắng) + dấu phẩy. Hai mã giữ chỗ cách nhau dấu phẩy hay bị MT gộp
    bằng "và" ("Sunbae và cấp độ ..."); tách lời gọi ra, dịch phần còn lại, rồi ghép lại sau.
    Dòng mở bằng ngoặc / nháy ("「선배, …」"): ngoặc mở nằm trong chuỗi lời gọi (ngay trước dấu đánh dấu glossary để
    viết hoa đúng), ngoặc đóng ở phần thứ ba; ghép lại bằng `f"{voc}, {rest}{close}"`. ("", "", "") không áp dụng ->
    trả (line, "", "")."""
    m = _VOCATIVE_RE.match(line)
    if not m:
        return line, "", ""
    opener, head, rest = m.groups()
    toks = head.split()
    if not toks or not all(t in gloss.entries for t in toks):
        return line, "", ""
    close = ""
    while rest and rest[-1] in _VOC_CLOSE:
        close = rest[-1] + close
        rest = rest[:-1]
    rest = rest.rstrip()
    if not rest:
        return line, "", ""
    voc = opener + GLOSS_MARK + " ".join(gloss.entries[t] for t in toks)
    return rest, voc, close


def _vi_like(word: str) -> bool:
    """Từ có dạng một âm tiết tiếng Việt ("Trà", "Hôm"): khác tên Latin ("Sunbae", "Hayato", "Oppa")."""
    base = "".join(c for c in unicodedata.normalize("NFD", word.lower().replace("đ", "d")) if not unicodedata.combining(c))
    return bool(_RX_VI_SYLLABLE.match(base)) and not any(c in base for c in "fjwz")


def _lower_lead(text: str, names: set[str] | None = None) -> str:
    """Hạ chữ hoa đầu câu của bản dịch đứng sau lời gọi ("Tiểu thư, Trà ..." -> "Tiểu thư, trà ..."), trừ khi từ đó là
    tên đã biết (từ trong giá trị glossary), viết hoa toàn bộ, có gạch nối (Mizuki-chan) hoặc không có dạng âm tiết
    Việt (Sunbae, Hayato)."""
    if text.startswith(GLOSS_MARK):
        return text
    m = _LEAD_RE.match(text)
    if not m:
        return text
    w = m.group(2)
    if not w[0].isupper() or (len(w) > 1 and w.isupper()) or text[m.end(2):m.end(2) + 1] == "-":
        return text
    if w in (names or ()) or not _vi_like(w):
        return text
    return text[: m.start(2)] + w[0].lower() + text[m.start(2) + 1:]


# Đại từ xưng hô trong preset nền zh: bọc mã giữ chỗ thì MT hiểu mã là danh từ / tân ngữ ("một chiếc bổn tọa"). Thay
# bằng 我 trước khi gửi MT, rồi đổi đại từ ngôi 1 MT trả về ("tôi" / "ta") thành từ preset. Chỉ làm khi dòng có đúng một
# loại đại từ này và không có 我 / 咱 / 吾 thật (nếu không, không biết "tôi" nào là của từ nào -> để MT tự dịch).
_PRON_TERMS = {
    "本座": "", "老夫": r"(?![妻人])", "在下": r"(?![面方边来去一载])", "贫僧": "", "贫道": "", "晚辈": "", "老朽": "",
    "本宫": "",
}
_PRON_RX = {k: re.compile(re.escape(k) + g) for k, g in _PRON_TERMS.items()}
_RX_REAL_I = re.compile("[我咱吾俺]")
_RX_VI_I = re.compile(r"(?<![\w])(?<!chúng )(?<!Chúng )(?:tôi|Tôi|ta|Ta|tao|Tao|tớ|Tớ)(?![\w])")


# Từ tiếng Anh MT hay để sót trong tiên hiệp (nguồn zh): đổi sang thuật ngữ Hán-Việt.
_ZH_EN_LEFT = (
    (re.compile(r"\bTriple Tribulation\b"), "Tam Kiếp"), (re.compile(r"\bNine Tribulations?\b", re.I), "Cửu Kiếp"),
    (re.compile(r"\bHeart[- ]Extinction\b"), "Diệt Tình"), (re.compile(r"\bTribulations?\b"), "Kiếp"),
    (re.compile(r"\bFoundation Establishment\b"), "Trúc Cơ"), (re.compile(r"\bQi Condensation\b"), "Luyện Khí"),
    (re.compile(r"\bGolden Core\b"), "Kim Đan"), (re.compile(r"\bNascent Soul\b"), "Nguyên Anh"),
    (re.compile(r"\bSpirit Stones?\b"), "linh thạch"), (re.compile(r"\bSlash\b"), "Trảm"),
)


def _en_left_fix(text: str) -> str:
    for rx, vi in _ZH_EN_LEFT:
        text = rx.sub(vi, text)
    return text


def _pron_pre(line: str, pron: dict[str, str]) -> tuple[str, str]:
    """-> (dòng đã thay đại từ bằng 我, giá trị Việt) hoặc (line, "")."""
    if not pron or _RX_REAL_I.search(line):
        return line, ""
    hit = [k for k in pron if _PRON_RX[k].search(line)]
    if len(hit) != 1:
        return line, ""
    return _PRON_RX[hit[0]].sub("我", line), pron[hit[0]]


def _pron_post(text: str, value: str) -> str:
    return _RX_VI_I.sub(lambda m: GLOSS_MARK + value, text) if value else text


_MAX_RETRY_LINES = 20
_RX_CJK_CHAR = re.compile("[぀-ヿ㐀-鿿가-힯]")


def still_source(src: str, out: str) -> bool:
    """Bản "dịch" vẫn là văn bản nguồn CJK / Hangul (engine trả nguyên văn, chỉ đổi dấu câu / khoảng trắng)."""
    chars = _RX_CJK_CHAR.findall(src)
    return bool(chars) and sum(1 for c in chars if c in out) >= 0.8 * len(chars)


async def _translate_lines(lines: list[str], source: str, target: str, engine: str,
                           glossary: dict[str, str] | None, auto_names: bool = True) -> tuple[list[str], _Job]:
    """Lô nhiều dòng khác ngôn ngữ (câu Trung + đoạn Việt chứa vài chữ Hán): với source=auto nhận diện TỪNG dòng, bỏ
    qua dòng đã ở ngôn ngữ đích, dịch từng nhóm dòng liền nhau cùng ngôn ngữ; dòng còn nguyên văn nguồn CJK sau khi dịch
    thì thử lại riêng với ngôn ngữ nhận diện của nó (một lần)."""
    tgt = normalize_lang(target)
    if tgt is None or tgt == "auto" or source not in (None, "", "auto") and normalize_lang(source) not in (None, "auto"):
        return await _translate_lines_one(lines, source, target, engine, glossary, auto_names)
    idx = [i for i, ln in enumerate(lines) if ln.strip()]
    per = {i: detect_lang(lines[i]) for i in idx}
    tb = base_lang(tgt)
    bases = {base_lang(v) for v in per.values()}
    if len(idx) > 1 and tb in bases and len(bases) > 1:
        out = list(lines)
        job: _Job | None = None
        used: list[str] = []
        run: list[int] = []

        async def flush() -> None:
            nonlocal job
            if not run:
                return
            o, j = await _translate_lines_one([lines[i] for i in run], "auto", target, engine, glossary, auto_names)
            for i, t in zip(run, o):
                out[i] = t
            used.extend(e for e in j.used if e not in used)
            if job is None:
                job = j
            run.clear()

        for i in idx:
            if base_lang(per[i]) == tb:
                await flush()  # dòng đích giữ nguyên
            else:
                if run and base_lang(per[run[-1]]) != base_lang(per[i]):
                    await flush()
                run.append(i)
        await flush()
        assert job is not None
        job.used = used
        res = out, job
    else:
        res = await _translate_lines_one(lines, source, target, engine, glossary, auto_names)
    out, job = res
    # dòng CJK / Hangul còn nguyên văn -> thử lại riêng với ngôn ngữ nhận diện của dòng đó
    retry = [i for i in idx if still_source(lines[i], out[i]) and base_lang(per[i]) != tb]
    for i in retry[:_MAX_RETRY_LINES]:
        try:
            o, j = await _translate_lines_one([lines[i]], per[i], target, engine, glossary, auto_names)
        except (EngineError, ValueError):
            continue
        if o and not still_source(lines[i], o[0]):
            out[i] = o[0]
            job.used = list(job.used) + [e for e in j.used if e not in job.used]
    return out, job


async def _translate_lines_one(lines: list[str], source: str, target: str, engine: str,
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
    pron: dict[str, str] = {}
    if src_lang == "zh" and tgt == "vi":
        base = glossary_store.load_base("zh")
        ukv = {k.strip(): v.strip() for k, v in (glossary or {}).items() if isinstance(k, str) and isinstance(v, str)}
        # mục người dùng đặt khác preset nền (ví dụ ép "lão phu" cho LLM) giữ nguyên là mục glossary thường;
        # trùng giá trị preset (slug tien-hiep chép lại 本座 -> bổn tọa) thì vẫn theo lớp đại từ
        pron = {k: eff.pop(k) for k in list(_PRON_TERMS) if k in eff and (k not in ukv or ukv[k] == base.get(k))}
    gloss = _Glossary(eff, joined)
    job.gloss = gloss if gloss else None
    vocatives: dict[int, tuple[str, str]] = {}
    lead_names = {w for v in eff.values() for w in re.findall(r"[^\W\d_]+", v) if w[:1].isupper()}
    texts = {}
    for i in idx:
        text, voc, vclose = lines[i].strip(), "", ""
        if gloss and tgt == "vi" and src_lang in ("ko", "ja"):
            text, voc, vclose = _split_vocative(text, gloss)
        if voc:
            vocatives[i] = (voc, vclose)
        texts[i] = text
    prons: dict[int, str] = {}
    for i in idx:
        texts[i], pv = _pron_pre(texts[i], pron)
        if pv:
            prons[i] = pv
    units = [gloss.protect(texts[i]) for i in idx]
    translated = await _translate_units(units, job)
    for i, t in zip(idx, translated):
        # bung mã còn lại -> áp glossary lần 2 (khoá nguồn sót trong bản dịch) -> hậu xử lý
        if gloss and tgt not in NO_SPACE_LANGS:  # "ZX3ZZX5Z" -> "Nguyên Anh tiền bối"
            t = gloss.space_tokens(t)
        elif gloss:  # đích zh / ja: engine hay chèn khoảng trắng quanh mã -> "萧炎 已经登陆 天玄宗"
            t = gloss.unspace_tokens(t)
        if src_lang == "zh" and tgt == "vi":
            t = _en_left_fix(t)
        if i in prons:
            t = _pron_post(t, prons[i])
        t = apply_glossary(gloss.restore(t, mark=True), gloss.second_pass, mark=True)
        if i in vocatives and t:
            t = f"{vocatives[i][0]}, {_lower_lead(t, lead_names)}{vocatives[i][1]}"
        t = postprocess(t, tgt, source=job.source if job.source != "auto" else job.heuristic, src_line=lines[i])
        out[i] = (_leading_ws(lines[i], tgt) + t) if t else ""
    return out, job


_RX_LATIN_WORD = re.compile(r"(?<!\w)[A-Za-z]{4,}(?!\w)")
_RX_VI_SYLLABLE = re.compile(r"^(?:ngh|ng|nh|ph|th|tr|ch|gh|gi|kh|qu|[bcdghklmnpqrstvx])?[aeiouy]+(?:ng|nh|ch|[cmnpt])?$")


def _english_words() -> set[str]:
    """Từ tiếng Anh thông dụng (data/en_common_words.txt), đã loại từ trùng âm tiết tiếng Việt không dấu."""
    if "en_common_words.txt" not in _data_cache:
        try:
            raw = (config.DATA_DIR / "en_common_words.txt").read_text(encoding="utf-8")
            _data_cache["en_common_words.txt"] = {w for w in raw.split() if w and not _RX_VI_SYLLABLE.match(w)}
        except OSError:
            log.warning("thiếu data/en_common_words.txt")
            _data_cache["en_common_words.txt"] = set()
    return _data_cache["en_common_words.txt"]  # type: ignore[return-value]


def _english_left(src_text: str, out_text: str, job: "_Job") -> bool:
    """Bản dịch vi (nguồn zh / ja / ko) còn từ tiếng Anh thông dụng (Foundation, Sutra, Poison...) mà nguồn / glossary
    không có: engine MT (Microsoft) hay chèn vào văn tiên hiệp. Có preset nền khớp thì từ đó đã được thay trước khi dịch."""
    allowed = {w.lower() for w in _RX_LATIN_WORD.findall(src_text)}
    if job.gloss:
        for v in job.gloss.entries.values():
            allowed.update(w.lower() for w in _RX_LATIN_WORD.findall(v))
    eng = _english_words()
    return any(w.lower() in eng and w.lower() not in allowed for w in _RX_LATIN_WORD.findall(out_text))


def _quote_unbalanced(out_lines: list[str]) -> bool:
    return any(ln.count("“") != ln.count("”") for ln in out_lines)


def _qa_flags(src_lines: list[str], out_lines: list[str], detected: str, target: str, job: _Job) -> list[str]:
    flags: list[str] = []
    out_text = "\n".join(out_lines)
    if target not in CJK_LANGS and has_cjk(out_text):
        flags.append("cjk_left")
    if target != "ko" and HANGUL_RE.search(out_text):
        flags.append("hangul_left")
    # dòng nguồn <= 4 ký tự (tượng thanh, "..."): tỉ lệ dao động quá lớn, bỏ khỏi phép tính
    if len(src_lines) == len(out_lines):
        pairs = [(a.strip(), b.strip()) for a, b in zip(src_lines, out_lines) if len(a.strip()) > 4]
    else:  # số dòng lệch (đã có paragraph_mismatch): tính trên tổng
        pairs = [(ln.strip(), "") for ln in src_lines if len(ln.strip()) > 4]
    src_len = sum(len(a) for a, _ in pairs)
    out_len = sum(len(b) for _, b in pairs) if len(src_lines) == len(out_lines) else         sum(len(ln.strip()) for ln in out_lines if ln.strip())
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
    if target == "vi" and _quote_unbalanced(out_lines):
        flags.append("quote_unbalanced")
    if target == "vi" and base_lang(detected) in ("zh", "ja", "ko") and _english_left("\n".join(src_lines), out_text, job):
        flags.append("english_left")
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
