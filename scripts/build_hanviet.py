"""Sinh dữ liệu Hán-Việt cho app/hanviet.py từ các nguồn mở có giấy phép (xem data/HANVIET_SOURCES.md).

Chạy:  .venv\\Scripts\\python scripts\\build_hanviet.py

Nguồn (tải vào data/raw/, thư mục này không commit):
  data/raw/hanviet-pinyin-wordlist/hanviet.csv          ph0ngp/hanviet-pinyin-wordlist — MIT
  data/raw/kaikki/kaikki.org-dictionary-Vietnamese.jsonl Wiktionary (en) qua kaikki.org — CC BY-SA 4.0 / GFDL
  data/raw/cedict/cedict.zip                             CC-CEDICT — CC BY-SA 4.0 (chỉ lấy pinyin của từ)
  data/raw/Unihan.zip                                    Unihan kVietnamese — Unicode License v3 (dự phòng)

Thứ tự ưu tiên âm từng chữ:
  data/hanviet_overrides.json ("chars", chọn tay)
  > wordlist (âm theo từng pinyin, xếp theo tần suất pinyin kHanyuPinlu / kMandarin)
  > Wiktionary (âm gắn nhãn han-viet-reading)
  > Unihan kVietnamese đã lọc âm Nôm.

Lọc âm Nôm khỏi Unihan (QC §4.4): giữ một âm khi
  (a) âm tiết (có thanh) có mặt trong kho âm Hán-Việt dựng từ wordlist + overrides + Wiktionary,
  (b) vần nhập thanh (-p/-t/-c/-ch) chỉ mang thanh sắc / nặng,
  (c) Wiktionary không ghi âm đó là âm Nôm của chính chữ ấy (khi Wiktionary có âm Hán-Việt cho chữ).
Âm Nôm mà wordlist ghi lẫn (vd. 曾 → "từng") bị đẩy xuống cuối và không dùng cho cụm.

Đầu ra:
  data/hanviet.json              {chữ: [âm, âm phụ...]} — cả giản lẫn phồn, âm tốt nhất đứng đầu
  data/hanviet_phrases_auto.json {cụm giản thể: "âm âm"} — cụm có chữ đa âm, suy từ pinyin CC-CEDICT;
                                 chỉ ghi cụm mà âm khác với đọc từng chữ. Cụm chọn tay nằm ở
                                 data/hanviet_phrases.json và thắng file này.
"""

from __future__ import annotations

import ast
import csv
import io
import json
import re
import sys
import unicodedata
import zipfile
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
UNIHAN_ZIP = RAW / "Unihan.zip"
WORDLIST_CSV = RAW / "hanviet-pinyin-wordlist" / "hanviet.csv"
WIKT_JSONL = RAW / "kaikki" / "kaikki.org-dictionary-Vietnamese.jsonl"
CEDICT_ZIP = RAW / "cedict" / "cedict.zip"
OUT = ROOT / "data" / "hanviet.json"
OUT_PHRASES_AUTO = ROOT / "data" / "hanviet_phrases_auto.json"
OVERRIDES = ROOT / "data" / "hanviet_overrides.json"

AUTO_PHRASE_MAX = 4

# Âm Nôm / âm nôm hoá mà wordlist ghi lẫn vào hàng Hán-Việt (đối chiếu Thiều Chửu / Wiktionary, chọn tay).
# Âm này bị đẩy xuống cuối danh sách và không bao giờ được dùng trong cụm tự sinh. Ghi một dạng (giản
# hoặc phồn); build() tự mở rộng sang dạng còn lại.
NOM_PAIRS_RAW = """
尺:thước 幕:màn 箱:rương 曾:từng 角:góc 兔:thỏ 冷:lạnh 割:cắt 哭:khóc 喝:húp 喝:hét 帚:chổi 炉:lò
笨:đần 戴:đội 框:khung 摸:mò 圾:sắc 号:gào 更:càng 和:ù 盛:thình 驮:thồ 镢:cuốc 袜:vạt
"""
# Âm Hán-Việt có thật nhưng trái quy ước quen dùng ở cụm (華山 Hoa Sơn, 效率 hiệu suất, 會計 hội kế,
# 弱不禁風 nhược bất cấm phong...) — không dùng khi sinh cụm tự động.
NO_AUTO_RAW = """
华:hóa 率:luật 禁:cầm 会:cối 创:thương 晃:hoàng 领:lãnh 武:võ 受:thọ 调:điệu 觉:giáo 济:tể
"""
NOM_PAIRS: set[tuple[str, str]] = set()

# ---------------------------------------------------------------- âm tiết tiếng Việt

_TONE_MARKS = {"̀": "huyen", "́": "sac", "̉": "hoi", "̃": "nga", "̣": "nang"}
_ENTERING = re.compile(r"(p|t|c|ch)$")
_SYL_RE = re.compile(r"^[a-zđàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]+$")


def split_tone(syl: str) -> tuple[str, str]:
    """"hoãn" -> ("hoan", "nga"); giữ dấu mũ/móc của nguyên âm."""
    d = unicodedata.normalize("NFD", syl)
    tone = "ngang"
    base = []
    for ch in d:
        if ch in _TONE_MARKS:
            tone = _TONE_MARKS[ch]
        else:
            base.append(ch)
    return unicodedata.normalize("NFC", "".join(base)), tone


def tone_ok(syl: str) -> bool:
    base, tone = split_tone(syl)
    if _ENTERING.search(base):
        return tone in ("sac", "nang")
    return True


_TONE_BY_NAME = {v: k for k, v in _TONE_MARKS.items()}


def old_style(syl: str) -> str:
    """Bỏ dấu kiểu cũ cho vần mở oa/oe/uy: "hoá"->"hóa", "thuỷ"->"thủy" ("quý" giữ nguyên)."""
    base, tone = split_tone(syl)
    if tone == "ngang" or base.startswith("qu") or not re.search(r"(oa|oe|uy)$", base):
        return syl
    mark = _TONE_BY_NAME[tone]
    return unicodedata.normalize("NFC", base[:-2] + base[-2] + mark + base[-1])


def norm_syl(s: str) -> str:
    return old_style(unicodedata.normalize("NFC", s.strip().lower()))


def canon(syl: str) -> tuple[str, str]:
    """Khoá so sánh bỏ qua khác biệt chính tả i/y cuối (hi = hy, tị = tỵ) và vị trí dấu."""
    base, tone = split_tone(syl)
    if len(base) > 1 and base.endswith("y") and base[-2] not in "aăâeêioôơuưy":
        base = base[:-1] + "i"
    return base, tone


def valid_syl(s: str) -> bool:
    return bool(s) and bool(_SYL_RE.match(s))


# ---------------------------------------------------------------- pinyin

_PY_TONE = {"̄": "1", "́": "2", "̌": "3", "̀": "4"}


def py_num(s: str) -> str:
    """"zhǎng" -> "zhang3", "lǜ" -> "lu:4", "lu:4"/"LU:4" -> "lu:4"; thanh nhẹ -> 5."""
    s = s.strip().lower()
    if s and s[-1].isdigit():
        return s.replace("ü", "u:").replace("v", "u:")
    d = unicodedata.normalize("NFD", s)
    tone = "5"
    out = []
    for ch in d:
        if ch in _PY_TONE:
            tone = _PY_TONE[ch]
        elif ch == "̈":  # ü
            out.append(":")
        else:
            out.append(ch)
    return unicodedata.normalize("NFC", "".join(out)) + tone


# ---------------------------------------------------------------- nguồn

def _cp(token: str) -> str | None:
    token = token.split("<")[0]
    if not token.startswith("U+"):
        return None
    try:
        return chr(int(token[2:], 16))
    except ValueError:
        return None


def read_unihan(zip_path: Path) -> dict:
    viet: dict[str, list[str]] = {}
    mandarin: dict[str, list[str]] = {}
    pinlu: dict[str, dict[str, int]] = {}
    simp_of: dict[str, list[str]] = defaultdict(list)
    trad_of: dict[str, list[str]] = defaultdict(list)
    with zipfile.ZipFile(zip_path) as z:
        for line in z.read("Unihan_Readings.txt").decode("utf-8").splitlines():
            if not line.startswith("U+"):
                continue
            parts = line.split("\t")
            if len(parts) != 3:
                continue
            ch = _cp(parts[0])
            if not ch:
                continue
            if parts[1] == "kVietnamese":
                vals = [norm_syl(v) for v in parts[2].split()]
                viet[ch] = list(dict.fromkeys(v for v in vals if valid_syl(v)))
            elif parts[1] == "kMandarin":
                mandarin[ch] = [py_num(v) for v in parts[2].split()]
            elif parts[1] == "kHanyuPinlu":
                freq: dict[str, int] = {}
                for m in re.finditer(r"([^\s(]+)\((\d+)\)", parts[2]):
                    freq[py_num(m.group(1))] = freq.get(py_num(m.group(1)), 0) + int(m.group(2))
                pinlu[ch] = freq
        for line in z.read("Unihan_Variants.txt").decode("utf-8").splitlines():
            if not line.startswith("U+"):
                continue
            parts = line.split("\t")
            if len(parts) != 3:
                continue
            ch = _cp(parts[0])
            targets = [c for c in (_cp(t) for t in parts[2].split()) if c and c != ch]
            if not ch or not targets:
                continue
            if parts[1] == "kSimplifiedVariant":
                simp_of[ch].extend(targets)
            elif parts[1] == "kTraditionalVariant":
                trad_of[ch].extend(targets)
    return {"viet": viet, "mandarin": mandarin, "pinlu": pinlu, "simp_of": simp_of, "trad_of": trad_of}


def read_wordlist(path: Path) -> dict[str, list[tuple[str, list[str]]]]:
    """{chữ phồn: [(pinyin số | "*", [âm...])]} theo thứ tự file."""
    out: dict[str, list[tuple[str, list[str]]]] = defaultdict(list)
    with path.open(encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            ch = row["char"].strip()
            if len(ch) != 1:
                continue
            try:
                vals = ast.literal_eval(row["hanviet"])
            except (ValueError, SyntaxError):
                continue
            syl = [norm_syl(v) for v in vals if isinstance(v, str)]
            syl = [v for v in syl if valid_syl(v)]
            if syl:
                py = row["pinyin"].strip()
                out[ch].append((py if py == "*" else py_num(py), syl))
    return out


def read_wiktionary(path: Path) -> tuple[dict[str, list[str]], dict[str, set[str]]]:
    """Âm gắn nhãn han-viet-reading / nom-reading trong mục chữ Hán tiếng Việt của Wiktionary (en)."""
    hv: dict[str, list[str]] = defaultdict(list)
    nom: dict[str, set[str]] = defaultdict(set)
    if not path.is_file():
        return {}, {}
    with path.open(encoding="utf-8") as f:
        for line in f:
            if '"han-viet-reading"' not in line and '"nom-reading"' not in line:
                continue
            e = json.loads(line)
            w = e.get("word", "")
            if len(w) != 1:
                continue
            rel = list(e.get("related") or [])
            for s in e.get("senses", []):
                rel.extend(s.get("related") or [])
            for r in rel:
                v = norm_syl(r.get("word", ""))
                if not valid_syl(v):
                    continue
                tags = r.get("tags") or []
                if "han-viet-reading" in tags and v not in hv[w]:
                    hv[w].append(v)
                elif "nom-reading" in tags:
                    nom[w].add(v)
    return dict(hv), dict(nom)


def read_cedict(path: Path) -> list[tuple[str, str, list[str]]]:
    out = []
    if not path.is_file():
        return out
    with zipfile.ZipFile(path) as z:
        name = next(n for n in z.namelist() if n.endswith(".u8"))
        text = io.TextIOWrapper(z.open(name), encoding="utf-8")
        for line in text:
            if line.startswith("#"):
                continue
            m = re.match(r"^(\S+) (\S+) \[([^\]]*)\]", line)
            if m:
                out.append((m.group(1), m.group(2), m.group(3).split()))
    return out


def read_overrides(path: Path) -> dict[str, list[str]]:
    if not path.is_file():
        return {}
    raw = json.loads(path.read_text(encoding="utf-8")).get("chars", {})
    out = {}
    for k, v in raw.items():
        vals = [v] if isinstance(v, str) else list(v)
        vals = [norm_syl(x) for x in vals if isinstance(x, str) and x.strip()]
        if len(k) == 1 and vals:
            out[k] = vals
    return out


# ---------------------------------------------------------------- dựng bảng

def is_han(ch: str) -> bool:
    cp = ord(ch)
    return (0x4E00 <= cp <= 0x9FFF or 0x3400 <= cp <= 0x4DBF or 0xF900 <= cp <= 0xFAFF
            or 0x20000 <= cp <= 0x3134F or cp == 0x3007)


def _opencc():
    try:
        from opencc import OpenCC  # type: ignore
        return OpenCC("t2s"), OpenCC("s2t")
    except ImportError:
        print("cảnh báo: thiếu opencc-python-reimplemented, chỉ dùng Unihan_Variants", file=sys.stderr)
        return None, None


def build(stats: dict | None = None) -> tuple[dict[str, list[str]], dict[str, str]]:
    stats = stats if stats is not None else {}
    uni = read_unihan(UNIHAN_ZIP)
    wl = read_wordlist(WORDLIST_CSV) if WORDLIST_CSV.is_file() else {}
    wk_hv, wk_nom = read_wiktionary(WIKT_JSONL)
    ov = read_overrides(OVERRIDES)
    t2s, s2t = _opencc()

    def to_s(ch: str) -> list[str]:
        out = []
        if t2s is not None:
            s = t2s.convert(ch)
            if len(s) == 1 and s != ch:
                out.append(s)
        out += [c for c in uni["simp_of"].get(ch, []) if c not in out]
        return out

    def to_t(ch: str) -> list[str]:
        out = []
        if s2t is not None:
            t = s2t.convert(ch)
            if len(t) == 1 and t != ch:
                out.append(t)
        out += [c for c in uni["trad_of"].get(ch, []) if c not in out]
        return out

    no_auto: set[tuple[str, str]] = set()
    for tok in NO_AUTO_RAW.split():
        c, _, s = tok.partition(":")
        for f in [c] + to_s(c) + to_t(c):
            no_auto.add((f, norm_syl(s)))
    NOM_PAIRS.clear()
    for tok in NOM_PAIRS_RAW.split():
        c, _, s = tok.partition(":")
        for f in [c] + to_s(c) + to_t(c):
            NOM_PAIRS.add((f, norm_syl(s)))

    # kho âm tiết Hán-Việt đã được nguồn chuyên dụng xác nhận
    inventory: set[str] = set()
    for rows in wl.values():
        for _, syl in rows:
            inventory.update(syl)
    for vals in ov.values():
        inventory.update(vals)
    for vals in wk_hv.values():
        inventory.update(vals)

    def nom_only(ch: str, syl: str) -> bool:
        """Wiktionary ghi syl là âm Nôm của ch (hoặc của dạng giản/phồn) và không ghi là âm Hán-Việt."""
        if (ch, syl) in NOM_PAIRS:
            return True
        forms = [ch] + to_s(ch) + to_t(ch)
        if not any(f in wk_hv for f in forms):
            return False
        return (any(syl in wk_nom.get(f, ()) for f in forms)
                and not any(syl in wk_hv.get(f, ()) for f in forms))

    def pinyin_rank(ch: str) -> dict[str, float]:
        """Điểm cao = pinyin hay dùng: kHanyuPinlu (tần suất) rồi kMandarin (thứ tự)."""
        rank: dict[str, float] = {}
        for f in [ch] + to_s(ch):
            for py, n in uni["pinlu"].get(f, {}).items():
                rank[py] = rank.get(py, 0) + 1000 + n
            for i, py in enumerate(uni["mandarin"].get(f, [])):
                rank[py] = rank.get(py, 0) + (100 - i * 10)
        return rank

    def wordlist_readings(ch: str) -> list[str]:
        """Âm wordlist của ch, gộp cả dạng phồn tương ứng (wordlist chỉ ghi chữ phồn), xếp theo pinyin
        hay dùng của ch. Vd. 厂: hàng riêng (han3 hán) + 廠 (chang3 xưởng) -> xưởng trước."""
        rows = [(0, i, py, syl) for i, (py, syl) in enumerate(wl.get(ch, []))]
        for k, t in enumerate(to_t(ch), start=1):
            rows += [(k, i, py, syl) for i, (py, syl) in enumerate(wl.get(t, []))]
        if not rows:
            return []
        rank = pinyin_rank(ch)
        rank["*"] = max(rank.values(), default=0)  # "*": âm dùng cho mọi pinyin
        rows.sort(key=lambda r: (-rank.get(r[2], 0), r[0], r[1]))
        out: list[str] = []
        for _, _, _, syl in rows:
            for s in syl:
                if s not in out and (ch, s) not in NOM_PAIRS:
                    out.append(s)
        for _, _, _, syl in rows:  # âm Nôm biết trước: đẩy xuống cuối
            out += [s for s in syl if (ch, s) in NOM_PAIRS and s not in out]
        return out

    unihan_kept = unihan_dropped = 0
    dropped_examples: list[str] = []

    def own_readings(ch: str) -> list[str]:
        nonlocal unihan_kept, unihan_dropped
        good: list[str] = []
        demoted: list[str] = []
        for s in wordlist_readings(ch) + wk_hv.get(ch, []):
            if s in good or s in demoted:
                continue
            (demoted if (nom_only(ch, s) or not tone_ok(s)) else good).append(s)
        for s in uni["viet"].get(ch, []):
            if s in good or s in demoted:
                continue
            if s in inventory and tone_ok(s) and not nom_only(ch, s):
                good.append(s)
                unihan_kept += 1
            else:
                unihan_dropped += 1
                if len(dropped_examples) < 40 and not good:
                    dropped_examples.append(f"{ch}:{s}")
        return good + demoted

    chars = set(wl) | set(wk_hv) | set(uni["viet"]) | set(ov)
    own = {c: own_readings(c) for c in chars}
    own = {c: v for c, v in own.items() if v}

    # giản <-> phồn: chữ không có âm riêng (hoặc có ít) nhận âm của dạng tương ứng
    all_chars = set(own)
    for c in list(own):
        all_chars.update(to_s(c))
        all_chars.update(to_t(c))
    if s2t is not None:
        all_chars.update(chr(cp) for cp in range(0x4E00, 0xA000))

    out: dict[str, list[str]] = {}
    for c in all_chars:
        vals: list[str] = list(ov.get(c, []))
        for v in own.get(c, []):
            if v not in vals:
                vals.append(v)
        for f in to_t(c) + to_s(c):
            for v in own.get(f, []):
                if v not in vals:
                    vals.append(v)
        if vals:
            out[c] = vals

    stats.update(unihan_kept=unihan_kept, unihan_dropped=unihan_dropped,
                 dropped_examples=dropped_examples, wordlist_chars=len(wl), wiktionary_chars=len(wk_hv))

    auto = build_auto_phrases(out, wl, nom_only, no_auto, stats)
    return dict(sorted(out.items(), key=lambda kv: ord(kv[0]))), auto


def build_auto_phrases(table, wl, nom_only, no_auto, stats) -> dict[str, str]:
    """Cụm 2..AUTO_PHRASE_MAX chữ có chữ đa âm: âm từng chữ lấy theo pinyin của CC-CEDICT."""
    entries = read_cedict(CEDICT_ZIP)
    if not entries:
        return {}

    def default(ch: str) -> str | None:
        r = table.get(ch)
        return r[0] if r else None

    def allowed(ch: str) -> set[str]:
        vals = set(table.get(ch, []))
        return {v for v in vals if tone_ok(v) and not nom_only(ch, v) and (ch, v) not in no_auto}

    def by_pinyin(trad: str, py: str, d: str) -> str | None:
        """Âm của chữ phồn trad ứng với pinyin py; giữ nguyên âm mặc định d nếu hàng pinyin đó có d."""
        rows = wl.get(trad)
        if not rows or len({tuple(syl) for _, syl in rows}) < 2:
            return None  # chữ chỉ có một nhóm âm: không phải đa âm theo pinyin, giữ âm mặc định
        hits = [syl for p, syl in rows if p in ("*", py)]
        if not hits:
            base = py.rstrip("012345")
            hits = [syl for p, syl in rows if p.rstrip("012345") == base]
            if len({h[0] for h in hits}) != 1:
                return None
        cands = [s for h in hits for s in h]
        if canon(d) in {canon(s) for s in cands}:
            return d
        good = [s for s in hits[0] if tone_ok(s) and not nom_only(trad, s)]
        return good[0] if good else None

    cand: dict[str, set[str]] = defaultdict(set)
    for trad, simp, pys in entries:
        n = len(simp)
        if not (2 <= n <= AUTO_PHRASE_MAX) or len(pys) != n or len(trad) != n:
            continue
        if not all(is_han(c) for c in simp):
            continue
        syls: list[str] = []
        ok = True
        for t, s, py in zip(trad, simp, pys):
            d = default(s)
            if d is None:
                ok = False
                break
            r = by_pinyin(t, py_num(py), d)
            if r is None or r not in allowed(s):
                r = d
            syls.append(r)
        if ok:
            cand[simp].add(" ".join(syls))
    # chỉ giữ cụm mà mọi mục CEDICT cùng mặt chữ cho cùng một âm, và âm đó khác cách đọc từng chữ
    auto = {}
    for k, v in cand.items():
        plain = " ".join(default(c) for c in k)
        if len(v) == 1 and plain not in v:
            auto[k] = next(iter(v))
    cand = {k: v for k, v in cand.items() if any(x != " ".join(default(c) for c in k) for x in v)}
    stats.update(auto_candidates=len(cand), auto_ambiguous=len(cand) - len(auto), auto_phrases=len(auto))
    return dict(sorted(auto.items()))


# ---------------------------------------------------------------- main

def main() -> int:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8")  # console Windows cp1252
        except (AttributeError, ValueError):
            pass
    missing = [p for p in (UNIHAN_ZIP, WORDLIST_CSV) if not p.is_file()]
    if missing:
        for p in missing:
            print(f"thiếu {p} — xem data/HANVIET_SOURCES.md để tải", file=sys.stderr)
        return 1
    for p in (WIKT_JSONL, CEDICT_ZIP):
        if not p.is_file():
            print(f"cảnh báo: thiếu {p} — bỏ qua nguồn này", file=sys.stderr)
    stats: dict = {}
    data, auto = build(stats)
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    OUT_PHRASES_AUTO.write_text(
        json.dumps({"_note": "Sinh bởi scripts/build_hanviet.py từ pinyin CC-CEDICT (CC BY-SA 4.0) + "
                             "hanviet-pinyin-wordlist (MIT). Không sửa tay — sửa data/hanviet_phrases.json.",
                    "phrases": auto}, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8")
    print(f"đã ghi {OUT} — {len(data)} chữ")
    print(f"đã ghi {OUT_PHRASES_AUTO} — {len(auto)} cụm (ứng viên {stats.get('auto_candidates')}, "
          f"bỏ {stats.get('auto_ambiguous')} cụm mơ hồ)")
    print(f"nguồn: wordlist {stats['wordlist_chars']} chữ, Wiktionary {stats['wiktionary_chars']} chữ")
    print(f"Unihan kVietnamese: giữ {stats['unihan_kept']} âm bổ sung, lọc bỏ {stats['unihan_dropped']} âm "
          f"(Nôm / sai thanh nhập / không có trong kho âm Hán-Việt)")
    print("ví dụ âm bị lọc:", " ".join(stats["dropped_examples"][:20]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
