"""OCR ảnh truyện tranh -> khối chữ (bóng thoại / đoạn) + bbox.

Chiến lược (đồng bộ, CPU — main.py gọi qua run_in_threadpool):
1. RapidOCR (PP-OCRv4, onnxruntime) phát hiện dòng chữ trên toàn ảnh (+ nhận dạng cho zh/en/auto).
2. Gộp các dòng gần nhau thành khối (ngang: dòng chồng nhau theo trục x, cách nhau < ~1 dòng;
   dọc: cột chồng nhau theo trục y, cách nhau < ~1 cột).
3. Nhận dạng theo ngôn ngữ:
   - zh-CN / zh-TW / en / auto: chữ RapidOCR; khối DỌC chữ Hán -> Tesseract chi_*_vert.
   - ja: Tesseract trên từng khối (jpn ngang psm 6 / jpn_vert dọc psm 5 — đọc cột phải -> trái).
   - vi: Tesseract vie.
   - ko: RapidOCR detect + model nhận dạng PaddleOCR Hàn (PP-OCRv5 korean, data/models/, tải bằng
     scripts/download_models.py; BỎ bộ phân loại góc — nó lật nhầm dòng Hàn). Thiếu model -> Tesseract kor
     trên từng khối. auto: sau lượt RapidOCR mặc định, "thăm dò" các dòng điểm thấp bằng model Hàn;
     thấy Hangul -> nhận dạng lại toàn bộ bằng model Hàn (bỏ chữ Latin thuần ở viền ảnh chụp màn hình).
   - en: RapidOCR hay dính chữ ("WHEREAREYOU") -> thử Tesseract eng, dùng nếu khớp nội dung.
   - auto: RapidOCR trước; có kana hoặc dòng CJK "đọc thiếu" / khối dọc -> thử đường tiếng Nhật.
Không có RapidOCR -> Tesseract psm 11 toàn ảnh (chất lượng thấp hơn).

Text một khối: các dòng/cột nối liền ("" cho CJK, " " cho chữ Latin), NHƯNG chèn "\n" sau dấu kết câu
(。！？!?」…) và giữa các cột của khối chữ dọc CJK — người viết chữ manga ngắt cột ở ranh giới cụm từ /
câu; nối liền làm MT dịch sai (E2E F3). main.py quyết định thay "\n" bằng gì trước khi dịch.

Chặn "bom giải nén": ảnh > MAX_PIXELS (đọc từ header, trước khi decode) -> ValueError.
"""
from __future__ import annotations

import difflib
import io
import os
import re
import shutil
import subprocess
import threading
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

MAX_SIDE = 2500            # ảnh lớn hơn -> thu nhỏ để OCR, bbox nhân ngược lại
MAX_PIXELS = 40_000_000    # ~40 MP (vd 6300x6300); lớn hơn -> từ chối trước khi decode
# Pillow: cảnh báo khi > MAX_IMAGE_PIXELS, DecompressionBombError khi > 2 lần. Hạ từ mặc định 89 MP.
Image.MAX_IMAGE_PIXELS = MAX_PIXELS
MIN_SCORE = 0.5
TESS_TIMEOUT = 60
TESS_WORKERS = 4
TARGET_CHAR_PX = 44        # phóng crop để cỡ chữ ~44px trước khi đưa Tesseract

_CJK_CLASS = r"\u2e80-\u2fff\u3000-\u303f\u3040-\u30ff\u31f0-\u31ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef"
_CJK_RE = re.compile(f"[{_CJK_CLASS}]")
_HAN_KANA_RE = re.compile(r"[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]")
_KANA_RE = re.compile(r"[\u3040-\u309f\u30a0-\u30ff]")
_SPACE_BETWEEN_CJK_RE = re.compile(f"(?<=[{_CJK_CLASS}])\\s+(?=[{_CJK_CLASS}])")
_WORDLIKE_RE = re.compile(r"[\w\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]")

# lang -> (model ngang, model dọc) của Tesseract
_TESS_MODELS: dict[str, tuple[str, str]] = {
    "ja": ("jpn", "jpn_vert"),
    "zh-CN": ("chi_sim", "chi_sim_vert"),
    "zh-TW": ("chi_tra", "chi_tra_vert"),
    "en": ("eng", "eng"),
    "vi": ("vie", "vie"),
    "ko": ("kor", "kor_vert"),
}


@dataclass
class TextBlock:
    bbox: list[int]      # [x, y, w, h] theo pixel ảnh gốc
    text: str
    vertical: bool
    score: float


@dataclass
class _Line:
    x0: float
    y0: float
    x1: float
    y1: float
    text: str = ""
    score: float = 1.0
    vertical: bool | None = None   # None = gần vuông, chưa rõ hướng

    @property
    def w(self) -> float:
        return self.x1 - self.x0

    @property
    def h(self) -> float:
        return self.y1 - self.y0


# --------------------------------------------------------------------------- backends
_rapid_engine = None
_rapid_lock = threading.Lock()
_rapid_import_ok: bool | None = None


def _rapid_available() -> bool:
    global _rapid_import_ok
    if _rapid_import_ok is None:
        try:
            import rapidocr_onnxruntime  # noqa: F401
            _rapid_import_ok = True
        except Exception:
            _rapid_import_ok = False
    return _rapid_import_ok


def _ort_threads() -> int:
    """Số luồng intra-op của onnxruntime. Mặc định của ORT (= số nhân) hay chậm hơn 2-4 lần trên máy
    nhiều nhân với model nhỏ như PP-OCR (tranh nhau luồng) -> 4. Đổi bằng biến môi trường OCR_THREADS."""
    try:
        n = int(os.environ.get("OCR_THREADS", "") or 0)
    except ValueError:
        n = 0
    return n if n > 0 else max(1, min(4, os.cpu_count() or 1))


def _make_rapid(**extra):
    from rapidocr_onnxruntime import RapidOCR
    return RapidOCR(intra_op_num_threads=_ort_threads(), **extra)


def _get_rapid():
    global _rapid_engine
    if _rapid_engine is None:
        with _rapid_lock:
            if _rapid_engine is None:
                _rapid_engine = _make_rapid()
    return _rapid_engine


def _models_dir() -> Path:
    try:
        from app.config import DATA_DIR  # type: ignore
        return Path(DATA_DIR) / "models"
    except Exception:
        return Path(__file__).resolve().parent.parent / "data" / "models"


KO_REC_NAME = "korean_PP-OCRv5_rec_mobile.onnx"
KO_KEYS_NAME = "ppocrv5_korean_dict.txt"
_rapid_ko_engine = None
_rapid_ko_broken = False


def _ko_model_ok() -> bool:
    """Có model nhận dạng Hàn (và RapidOCR) không."""
    d = _models_dir()
    return (not _rapid_ko_broken and _rapid_available()
            and (d / KO_REC_NAME).is_file() and (d / KO_KEYS_NAME).is_file())


def _get_rapid_ko():
    """RapidOCR dùng model nhận dạng Hàn; None nếu thiếu / hỏng."""
    global _rapid_ko_engine, _rapid_ko_broken
    if _rapid_ko_engine is None and _ko_model_ok():
        with _rapid_lock:
            if _rapid_ko_engine is None:
                try:
                    d = _models_dir()
                    _rapid_ko_engine = _make_rapid(rec_model_path=str(d / KO_REC_NAME),
                                                   rec_keys_path=str(d / KO_KEYS_NAME))
                except Exception:
                    _rapid_ko_broken = True
    return _rapid_ko_engine


def _tessdata_dir() -> Path:
    try:
        from app.config import TESSDATA_DIR  # type: ignore
        return Path(TESSDATA_DIR)
    except Exception:
        return Path(__file__).resolve().parent.parent / "data" / "tessdata"


_tess_cmd_cache: str | None | bool = False


def _tesseract_cmd() -> str | None:
    global _tess_cmd_cache
    if _tess_cmd_cache is False:
        cands = [os.environ.get("TESSERACT_CMD"), shutil.which("tesseract"),
                 r"C:\Program Files\Tesseract-OCR\tesseract.exe",
                 r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe"]
        _tess_cmd_cache = next((c for c in cands if c and Path(c).is_file()), None)
    return _tess_cmd_cache or None


def _tess_has(model: str) -> bool:
    return _tesseract_cmd() is not None and (_tessdata_dir() / f"{model}.traineddata").is_file()


def korean_model_available() -> bool:
    return _ko_model_ok()


def available_backends() -> dict[str, bool]:
    return {"rapidocr": _rapid_available(), "tesseract": _tesseract_cmd() is not None}


def warm_up() -> None:
    """Nạp sẵn engine RapidOCR (+ model Hàn) và chạy thử một ảnh nhỏ, để request OCR đầu tiên không
    phải trả giá nạp model / khởi tạo phiên onnxruntime. Gọi từ thread nền; lỗi bị nuốt (chỉ là tối ưu)."""
    if _rapid_available():
        img = Image.new("RGB", (240, 64), "white")
        from PIL import ImageDraw
        ImageDraw.Draw(img).text((10, 20), "Hello 123", fill="black")
        arr = np.asarray(img)[:, :, ::-1].copy()
        try:
            _rapid_lines(arr, recognize=True)
            if _ko_model_ok():
                _rapid_lines(arr, recognize=True, korean=True)
        except Exception:
            pass
    if _tesseract_cmd():   # đọc sẵn tessdata vào bộ nhớ đệm của hệ điều hành
        for model in ("jpn", "kor", "vie", "eng"):
            if _tess_has(model):
                try:
                    _run_tesseract(Image.new("L", (64, 32), 255), model, 7)
                except Exception:
                    pass


# --------------------------------------------------------------------------- tesseract
def _run_tesseract(img: Image.Image, model: str, psm: int) -> tuple[list[tuple[str, list[int]]], float]:
    """Trả ([(text_dòng, [x0,y0,x1,y1])], conf 0..1). Thứ tự dòng theo Tesseract (dọc: phải -> trái)."""
    cmd = _tesseract_cmd()
    if cmd is None:
        return [], 0.0
    buf = io.BytesIO()
    img.save(buf, "PNG")
    env = dict(os.environ, OMP_THREAD_LIMIT="1")
    kwargs = {}
    if os.name == "nt":
        kwargs["creationflags"] = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    try:
        proc = subprocess.run(
            [cmd, "stdin", "stdout", "--tessdata-dir", str(_tessdata_dir()), "-l", model,
             "--psm", str(psm), "-c", "tessedit_create_tsv=1"],
            input=buf.getvalue(), capture_output=True, timeout=TESS_TIMEOUT, env=env, **kwargs)
    except (OSError, subprocess.TimeoutExpired):
        return [], 0.0
    if proc.returncode != 0:
        return [], 0.0
    lines: dict[tuple[int, int, int], list] = {}
    order: list[tuple[int, int, int]] = []
    confs: list[tuple[float, int]] = []
    for row in proc.stdout.decode("utf-8", errors="replace").splitlines()[1:]:
        cols = row.split("\t")
        if len(cols) < 12 or cols[0] != "5":
            continue
        text = cols[11].strip()
        try:
            conf = float(cols[10])
            left, top, width, height = (int(cols[i]) for i in range(6, 10))
        except ValueError:
            continue
        if not text or conf < 0:
            continue
        key = (int(cols[2]), int(cols[3]), int(cols[4]))
        if key not in lines:
            lines[key] = [[], [left, top, left + width, top + height]]
            order.append(key)
        entry = lines[key]
        entry[0].append(text)
        b = entry[1]
        b[0], b[1] = min(b[0], left), min(b[1], top)
        b[2], b[3] = max(b[2], left + width), max(b[3], top + height)
        confs.append((conf, len(text)))
    out = []
    for key in order:
        words, box = lines[key]
        out.append((_tidy(" ".join(words)), box))
    total = sum(n for _, n in confs)
    conf = sum(c * n for c, n in confs) / total / 100.0 if total else 0.0
    return out, conf


_SPACE_BEFORE_PUNCT_RE = re.compile(rf"(?<=[{_CJK_CLASS}])\s+(?=[!?.,:;)\]…])")


def _tidy(text: str) -> str:
    text = _SPACE_BETWEEN_CJK_RE.sub("", text)
    text = _SPACE_BEFORE_PUNCT_RE.sub("", text)
    return re.sub(r"\s+", " ", text).strip()


# --------------------------------------------------------------------------- helpers
def _load_image(data: bytes) -> tuple[Image.Image, tuple[int, int]]:
    """(ảnh RGB đã thu nhỏ để cạnh dài <= MAX_SIDE, (rộng, cao) gốc sau khi xoay EXIF).

    Kiểm kích thước từ header TRƯỚC khi decode; thu nhỏ trước khi ghép nền để không cấp phát nhiều
    bản full-size (CR#1: PNG 165 KB 13000x13000 từng ngốn ~2.5 GB).
    """
    too_big = f"Ảnh quá lớn (tối đa {MAX_PIXELS // 1_000_000} megapixel)"
    try:
        img = Image.open(io.BytesIO(data))
        w, h = img.size
    except Image.DecompressionBombError as exc:
        raise ValueError(too_big) from exc
    except Exception as exc:
        raise ValueError("Dữ liệu không phải ảnh hợp lệ") from exc
    if w <= 0 or h <= 0:
        raise ValueError("Dữ liệu không phải ảnh hợp lệ")
    if w * h > MAX_PIXELS:
        raise ValueError(f"{too_big}: {w}x{h}")
    try:
        if getattr(img, "n_frames", 1) > 1:
            img.seek(0)
        img.draft("RGB", (MAX_SIDE, MAX_SIDE))   # JPEG: decode thẳng ở tỉ lệ nhỏ (PNG: không tác dụng)
        img.load()
    except Image.DecompressionBombError as exc:
        raise ValueError(too_big) from exc
    except Exception as exc:
        raise ValueError("Dữ liệu không phải ảnh hợp lệ") from exc
    try:
        orientation = img.getexif().get(0x0112, 1)
        img = ImageOps.exif_transpose(img)
    except Exception:
        orientation = 1
    if orientation in (5, 6, 7, 8):
        w, h = h, w
    if img.mode in ("RGBA", "LA", "P", "PA"):
        # Resize ảnh P bằng NEAREST làm xấu chữ -> đổi RGBA trước (<= 160 MB với 40 MP), ghép nền trắng.
        img = img.convert("RGBA")
        bg = Image.new("RGB", img.size, (255, 255, 255))
        bg.paste(img, mask=img.getchannel("A"))
        img = bg
    elif img.mode != "RGB":
        img = img.convert("RGB")
    if max(img.size) > MAX_SIDE:
        img.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
    return img, (w, h)


def _cjk_ratio(text: str) -> float:
    chars = [c for c in text if not c.isspace()]
    if not chars:
        return 0.0
    return sum(1 for c in chars if _CJK_RE.match(c) or "\uac00" <= c <= "\ud7af") / len(chars)


def _orientation(w: float, h: float) -> bool | None:
    if h >= 1.5 * w:
        return True
    if w >= 1.5 * h:
        return False
    return None


def _box_from_points(pts) -> tuple[float, float, float, float]:
    xs = [float(p[0]) for p in pts]
    ys = [float(p[1]) for p in pts]
    return min(xs), min(ys), max(xs), max(ys)


def _rapid_lines(arr_bgr: np.ndarray, recognize: bool, *, korean: bool = False,
                 min_score: float = MIN_SCORE) -> list[_Line]:
    """korean=True: dùng engine model Hàn, bỏ bộ phân loại góc. min_score=0: giữ cả dòng điểm thấp (thăm dò)."""
    eng = _get_rapid_ko() if korean else None
    eng = eng or _get_rapid()
    with _rapid_lock:
        if recognize:
            kw: dict = {"use_cls": False} if korean else {}
            if min_score < MIN_SCORE:
                kw["text_score"] = 0.0
            result, _ = eng(arr_bgr, **kw)
        else:
            result, _ = eng(arr_bgr, use_det=True, use_cls=False, use_rec=False)
    lines: list[_Line] = []
    for item in result or []:
        if recognize:
            pts, text, score = item[0], str(item[1]), float(item[2])
            if score < min_score or (min_score >= MIN_SCORE and not text.strip()):
                continue
        else:
            pts, text, score = item, "", 1.0
        x0, y0, x1, y1 = _box_from_points(pts)
        if korean:
            text = _ko_tidy(text)
        lines.append(_Line(x0, y0, x1, y1, text.strip(), score, _orientation(x1 - x0, y1 - y0)))
    return lines


# --------------------------------------------------------------------------- hàn
_HANGUL_CHAR_RE = re.compile(r"[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]")
_KO_PUNCT_SPACE_RE = re.compile(r"(?<=[\uac00-\ud7af\]\)\"'])([,.!?])(?=[\uac00-\ud7afA-Za-z])")


def _ko_tidy(text: str) -> str:
    """Model Hàn hay nuốt khoảng trắng sau dấu câu ("이후,모든") -> thêm lại."""
    return _KO_PUNCT_SPACE_RE.sub(r"\1 ", text)


def _hangul_count(text: str) -> int:
    return len(_HANGUL_CHAR_RE.findall(text))


def _hangul_ratio(text: str) -> float:
    chars = [c for c in text if not c.isspace()]
    return _hangul_count(text) / len(chars) if chars else 0.0


def _ko_rec_lines(arr_bgr: np.ndarray, lines: list[_Line]) -> list[_Line]:
    """Nhận dạng lại các khung đã có bằng model Hàn (bỏ qua detect/cls). Trả dòng mới (cùng khung)."""
    eng = _get_rapid_ko()
    if eng is None or not lines:
        return []
    h, w = arr_bgr.shape[:2]
    crops, keep = [], []
    for ln in lines:
        x0, y0 = max(0, int(ln.x0) - 2), max(0, int(ln.y0) - 2)
        x1, y1 = min(w, int(ln.x1) + 3), min(h, int(ln.y1) + 3)
        if x1 - x0 < 4 or y1 - y0 < 4:
            continue
        crops.append(arr_bgr[y0:y1, x0:x1])
        keep.append(ln)
    if not crops:
        return []
    try:
        with _rapid_lock:
            res, _ = eng.text_rec(crops)
    except Exception:
        return []
    return [_Line(ln.x0, ln.y0, ln.x1, ln.y1, _ko_tidy(str(text)).strip(), float(score), ln.vertical)
            for ln, (text, score) in zip(keep, res)]


def _probe_korean(img: Image.Image, arr_bgr: np.ndarray, lines_all: list[_Line]) -> bool:
    """lang=auto: có Hangul không? RapidOCR mặc định đọc Hangul thành rác điểm thấp (hoặc bỏ luôn) ->
    nhận dạng thử vài dòng điểm thấp bằng model Hàn (hoặc Tesseract kor khi thiếu model)."""
    cands = [ln for ln in lines_all if ln.score < 0.9 and ln.w >= 1.2 * ln.h and ln.h >= 10]
    cands.sort(key=lambda ln: -(ln.w * ln.h))
    cands = cands[:8]
    if not cands:
        return False
    results: list[tuple[str, float]] = []
    if _ko_model_ok():
        results = [(r.text, r.score) for r in _ko_rec_lines(arr_bgr, cands)]
    elif _tess_has("kor"):
        for ln in cands[:5]:
            res = _tess_block(img, [ln], False, "ko")
            if res:
                results.append(res)
    strong = [t for t, sc in results if sc >= 0.85 and _hangul_count(t) >= 2 and _hangul_ratio(t) >= 0.6]
    return bool(strong) and sum(_hangul_count(t) for t in strong) >= 3


def _drop_ui_text(blocks: list[dict], width: float, height: float) -> list[dict]:
    """Ảnh chụp màn hình ngang có chữ Hàn: bỏ khối chữ Latin thuần nằm ở dải trên / dưới hoặc ngoài cột truyện
    (thanh trình duyệt, menu, nút bấm)."""
    hangul = [b for b in blocks if _hangul_count(b["text"])]
    if not hangul or width < 1.3 * height:
        return blocks
    hx0 = min(b["box"][0] for b in hangul)
    hx1 = max(b["box"][2] for b in hangul)
    margin = 0.5 * (hx1 - hx0)
    out = []
    for b in blocks:
        x0, y0, x1, y1 = b["box"]
        ui = (not _hangul_count(b["text"]) and _cjk_ratio(b["text"]) < 0.5
              and (y1 < 0.12 * height or y0 > 0.92 * height or x1 < hx0 - margin or x0 > hx1 + margin))
        if not ui:
            out.append(b)
    return out


# --------------------------------------------------------------------------- grouping
def _near(a: _Line, b: _Line) -> bool:
    if a.vertical is not None and b.vertical is not None and a.vertical != b.vertical:
        return False
    vertical = bool(a.vertical or b.vertical)
    hgap = max(a.x0, b.x0) - min(a.x1, b.x1)     # < 0: chồng nhau theo x
    vgap = max(a.y0, b.y0) - min(a.y1, b.y1)     # < 0: chồng nhau theo y
    if not vertical:
        size = min(a.h, b.h)
        if a.vertical is not None and b.vertical is not None and max(a.h, b.h) > 2.2 * size:
            return False
        if vgap < 0:                              # cùng hàng
            return hgap <= 1.2 * size
        return hgap < 0 and vgap <= 0.9 * size    # dòng kế bên dưới
    size = min(a.w, b.w)
    if a.vertical is not None and b.vertical is not None and max(a.w, b.w) > 2.2 * size:
        return False
    if hgap < 0:                                  # cùng cột
        return vgap <= 1.2 * size
    return vgap < 0 and hgap <= 0.9 * size        # cột kế bên trái/phải


def _group(lines: list[_Line]) -> list[list[_Line]]:
    n = len(lines)
    parent = list(range(n))

    def find(i: int) -> int:
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for i in range(n):
        for j in range(i + 1, n):
            if _near(lines[i], lines[j]):
                ri, rj = find(i), find(j)
                if ri != rj:
                    parent[rj] = ri
    groups: dict[int, list[_Line]] = {}
    for i in range(n):
        groups.setdefault(find(i), []).append(lines[i])
    return list(groups.values())


def _is_vertical_group(group: list[_Line]) -> bool:
    votes = [ln.vertical for ln in group if ln.vertical is not None]
    if not votes:
        return False
    return sum(1 for v in votes if v) > len(votes) / 2


def _columns(group: list[_Line], vertical: bool) -> list[list[_Line]]:
    """Chia khối thành cột (dọc, phải -> trái) hoặc hàng (ngang, trên -> dưới), mỗi cột/hàng đã sắp."""
    if vertical:
        items = sorted(group, key=lambda ln: -ln.x1)
        cols: list[list[_Line]] = []
        for ln in items:
            if cols:
                last = cols[-1]
                left = min(c.x0 for c in last)
                right = max(c.x1 for c in last)
                overlap = min(right, ln.x1) - max(left, ln.x0)
                if overlap > 0.5 * min(ln.w, right - left):
                    last.append(ln)
                    continue
            cols.append([ln])
        return [sorted(col, key=lambda c: c.y0) for col in cols]
    items = sorted(group, key=lambda ln: ln.y0)
    rows: list[list[_Line]] = []
    for ln in items:
        if rows:
            last = rows[-1]
            top = min(c.y0 for c in last)
            bottom = max(c.y1 for c in last)
            overlap = min(bottom, ln.y1) - max(top, ln.y0)
            if overlap > 0.5 * min(ln.h, bottom - top):
                last.append(ln)
                continue
        rows.append([ln])
    return [sorted(row, key=lambda c: c.x0) for row in rows]


def _split_far_columns(group: list[_Line]) -> list[list[_Line]]:
    """Khối dọc có hai cột kề nhau cách xa bất thường, hoặc gần như không chồng nhau theo chiều dọc
    (hai bóng thoại sát nhau bị union-find nối lại) -> tách thành các khối riêng."""
    if not _is_vertical_group(group):
        return [group]
    cols = _columns(group, True)
    if len(cols) < 2:
        return [group]
    boxes = [_bbox(c) for c in cols]
    widths = sorted(b[2] - b[0] for b in boxes)
    width = widths[len(widths) // 2]
    gaps = [boxes[i][0] - boxes[i + 1][2] for i in range(len(boxes) - 1)]   # cột i (phải) -> i+1 (trái)
    out: list[list[_Line]] = [list(cols[0])]
    for i, gap in enumerate(gaps):
        a, b = boxes[i], boxes[i + 1]
        overlap = min(a[3], b[3]) - max(a[1], b[1])
        shorter = max(1.0, min(a[3] - a[1], b[3] - b[1]))
        others = sorted(g for j, g in enumerate(gaps) if j != i)
        typical = others[len(others) // 2] if others else None
        far = typical is not None and gap > max(0.4 * width, 2.5 * max(typical, 1.0))
        if far or overlap < 0.3 * shorter:
            out.append(list(cols[i + 1]))
        else:
            out[-1].extend(cols[i + 1])
    return out


def _bbox(group: list[_Line]) -> tuple[float, float, float, float]:
    return (min(ln.x0 for ln in group), min(ln.y0 for ln in group),
            max(ln.x1 for ln in group), max(ln.y1 for ln in group))


def _order_blocks(blocks: list[dict], right_to_left: bool) -> list[dict]:
    """Chia hàng theo trục y (chồng >= 30%), trong hàng: phải -> trái (manga dọc) hoặc trái -> phải."""
    items = sorted(blocks, key=lambda b: (b["box"][1] + b["box"][3]) / 2)
    rows: list[list[dict]] = []
    for b in items:
        x0, y0, x1, y1 = b["box"]
        placed = False
        if rows:
            row = rows[-1]
            ry0 = min(r["box"][1] for r in row)
            ry1 = max(r["box"][3] for r in row)
            overlap = min(ry1, y1) - max(ry0, y0)
            if overlap >= 0.3 * min(y1 - y0, ry1 - ry0):
                row.append(b)
                placed = True
        if not placed:
            rows.append([b])
    out: list[dict] = []
    for row in rows:
        out.extend(sorted(row, key=lambda r: -r["box"][2] if right_to_left else r["box"][0]))
    return out


# --------------------------------------------------------------------------- recognition
def _crop_for_tess(img: Image.Image, group: list[_Line], char_px: float) -> Image.Image:
    """Crop khối, chỉ giữ điểm ảnh trong khung các dòng (phần ngoài — viền bóng thoại, screentone —
    tô bằng màu nền ước lượng) rồi phóng to cho Tesseract."""
    box = _bbox(group)
    pad = max(6.0, 0.35 * char_px)
    x0 = max(0, int(box[0] - pad))
    y0 = max(0, int(box[1] - pad))
    x1 = min(img.width, int(box[2] + pad + 1))
    y1 = min(img.height, int(box[3] + pad + 1))
    gray = img.crop((x0, y0, x1, y1)).convert("L")
    arr = np.asarray(gray)
    keep = np.zeros(arr.shape, dtype=bool)
    edge_vals: list[np.ndarray] = []
    m = 2
    for ln in group:
        lx0 = max(0, int(ln.x0) - x0 - m)
        ly0 = max(0, int(ln.y0) - y0 - m)
        lx1 = min(arr.shape[1], int(ln.x1 + 1) - x0 + m)
        ly1 = min(arr.shape[0], int(ln.y1 + 1) - y0 + m)
        if lx1 <= lx0 or ly1 <= ly0:
            continue
        keep[ly0:ly1, lx0:lx1] = True
        sub = arr[ly0:ly1, lx0:lx1]
        edge_vals.extend([sub[0, :], sub[-1, :], sub[:, 0], sub[:, -1]])
    if keep.any():
        bg = int(np.median(np.concatenate(edge_vals))) if edge_vals else 255
        arr = np.where(keep, arr, np.uint8(bg))
        gray = Image.fromarray(arr.astype(np.uint8), "L")
    crop = gray
    factor = min(4.0, max(1.0, TARGET_CHAR_PX / max(char_px, 1.0)))
    if factor > 1.05:
        crop = crop.resize((int(crop.width * factor), int(crop.height * factor)), Image.LANCZOS)
    return ImageOps.expand(crop, border=10, fill=255)


def _char_px(group: list[_Line], vertical: bool) -> float:
    sizes = sorted((ln.w if vertical else ln.h) for ln in group)
    return sizes[len(sizes) // 2] if sizes else 30.0


def _tess_block(img: Image.Image, group: list[_Line], vertical: bool, lang: str) -> tuple[str, float] | None:
    models = _TESS_MODELS.get(lang)
    if not models:
        return None
    model = models[1] if vertical else models[0]
    if not _tess_has(model):
        if vertical and _tess_has(models[0]):
            model = models[0]
        else:
            return None
    char_px = _char_px(group, vertical)
    crop = _crop_for_tess(img, group, char_px)
    psm = 5 if vertical and model.endswith("_vert") else 6
    lines, conf = _run_tesseract(crop, model, psm)
    lines = [(t, b) for t, b in lines if t]
    if len(lines) > 1:
        # Bỏ "dòng" 1 ký tự nhỏ bất thường (Tesseract hay bịa ở khe giữa hai cột/dòng).
        thick = sorted((b[2] - b[0]) if vertical else (b[3] - b[1]) for _, b in lines)
        med = thick[len(thick) // 2]
        lines = [(t, b) for t, b in lines
                 if len(t) > 1 or ((b[2] - b[0]) if vertical else (b[3] - b[1])) >= 0.5 * med]
    texts = [t for t, _ in lines]
    if not texts:
        return None
    return _join(texts, vertical and model.endswith("_vert")), conf


SENT_END_CHARS = "。！？!?」』】）)…‥〜~♪"
_SENT_END_RE = re.compile(f"[{re.escape(SENT_END_CHARS)}]$")


def _join(parts: list[str], vertical: bool = False) -> str:
    """Nối các dòng / cột của một khối. CJK: nối liền, trừ sau dấu kết câu hoặc giữa hai cột dọc -> "\n".
    Latin: nối bằng khoảng trắng."""
    parts = [t for t in (_tidy(p) for p in parts if p) if t]
    if not parts:
        return ""
    joined = "".join(parts)
    if _cjk_ratio(joined) < 0.5:
        return _tidy(" ".join(parts))
    if _hangul_ratio(joined) >= 0.3:        # tiếng Hàn có khoảng trắng giữa các từ
        out = parts[0]
        for prev, cur in zip(parts, parts[1:]):
            out += ("\n" if _SENT_END_RE.search(prev) else " ") + cur
        return out
    out = parts[0]
    for prev, cur in zip(parts, parts[1:]):
        out += ("\n" if vertical or _SENT_END_RE.search(prev) else "") + cur
    return out


def _rapid_text(group: list[_Line], vertical: bool) -> tuple[str, float]:
    """Text RapidOCR của khối: mảnh trong cùng cột / hàng nối liền, giữa các cột / hàng dùng `_join`."""
    parts: list[str] = []
    scores: list[float] = []
    for col in _columns(group, vertical):
        texts = [ln.text for ln in col if ln.text]
        scores.extend(ln.score for ln in col if ln.text)
        if texts:
            parts.append("".join(texts) if vertical else _join(texts))
    return _join(parts, vertical), (sum(scores) / len(scores) if scores else 0.0)


_VI_MARK_RE = re.compile(r"[ăâđêôơưàáạảãằắặẳẵầấậẩẫèéẹẻẽềếệểễìíịỉĩòóọỏõồốộổỗờớợởỡùúụủũừứựửữỳýỵỷỹ]", re.I)


def _strip_marks(s: str) -> str:
    import unicodedata
    s = s.replace("đ", "d").replace("Đ", "D")
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def _norm_cmp(s: str) -> str:
    return re.sub(r"[\s\W_]+", "", s).lower()


def _recognize(img: Image.Image, group: list[_Line], lang: str) -> tuple[str, float]:
    vertical = _is_vertical_group(group)
    rapid_text, rapid_score = _rapid_text(group, vertical)

    if lang == "ko" and _ko_model_ok() and rapid_text:
        return rapid_text, rapid_score

    if lang in ("ja", "vi") or (lang == "ko" and _tess_has("kor")):
        res = _tess_block(img, group, vertical, lang)
        if res and res[0]:
            return res
        return rapid_text, rapid_score

    if lang in ("zh-CN", "zh-TW"):
        if vertical:
            res = _tess_block(img, group, True, lang)
            if res and res[0] and (not rapid_text or res[1] >= 0.5):
                return res
        return rapid_text, rapid_score

    if lang == "en" or (lang in ("auto", "ko") and rapid_text and _cjk_ratio(rapid_text) < 0.3):
        # RapidOCR hay nuốt khoảng trắng chữ in hoa; Tesseract eng giữ khoảng trắng tốt hơn.
        if rapid_text and not vertical and lang == "auto" and _tess_has("vie"):
            # auto + chữ Latin: nếu Tesseract vie thấy nhiều dấu tiếng Việt -> dùng bản vie.
            vie = _tess_block(img, group, False, "vi")
            if vie and vie[1] >= 0.6:
                words = vie[0].split()
                marked = sum(1 for w in words if _VI_MARK_RE.search(w))
                if words and marked >= max(2, 0.3 * len(words)):
                    ratio = difflib.SequenceMatcher(None, _norm_cmp(_strip_marks(vie[0])),
                                                    _norm_cmp(_strip_marks(rapid_text))).ratio()
                    if ratio >= 0.7:
                        return vie
        if rapid_text and not vertical and _tess_has("eng"):
            res = _tess_block(img, group, False, "en")
            if res and res[0]:
                ratio = difflib.SequenceMatcher(None, _norm_cmp(res[0]), _norm_cmp(rapid_text)).ratio()
                if ratio >= 0.85 and res[0].count(" ") > rapid_text.count(" "):
                    return res[0], max(rapid_score, res[1])
        return rapid_text, rapid_score

    return rapid_text, rapid_score


def _looks_poor_cjk(line: _Line) -> bool:
    """Dòng chữ Hán mà số ký tự đọc được ít hơn nhiều so với kích thước khung (Rapid bỏ kana)."""
    if not line.text or _cjk_ratio(line.text) < 0.5:
        return False
    long_side, short_side = (line.h, line.w) if line.vertical else (line.w, line.h)
    expected = long_side / max(short_side, 1.0)
    return expected >= 3 and len(line.text) < 0.6 * expected


def _kana_ratio(text: str) -> float:
    chars = [c for c in text if _HAN_KANA_RE.match(c)]
    return sum(1 for c in chars if _KANA_RE.match(c)) / len(chars) if chars else 0.0


def _zh_variant(text: str) -> str:
    try:
        from opencc import OpenCC  # type: ignore
        simp = OpenCC("t2s").convert(text)
        changed = sum(1 for a, b in zip(text, simp) if a != b)
        return "zh-TW" if changed > max(1, 0.05 * len(text)) else "zh-CN"
    except Exception:
        return "zh-CN"


def _detect_auto_lang(img: Image.Image, groups: list[list[_Line]]) -> str:
    """Đoán ngôn ngữ ảnh cho lang="auto": "ja" | "zh-CN" | "zh-TW" | "auto" (chữ Latin...)."""
    all_text = "".join(ln.text for g in groups for ln in g)
    if len(_KANA_RE.findall(all_text)) >= 2:
        return "ja"
    cjk_lines = [ln for g in groups for ln in g if ln.text and _cjk_ratio(ln.text) >= 0.5]
    vertical_groups = [g for g in groups if _is_vertical_group(g)]
    poor = [ln for ln in cjk_lines if _looks_poor_cjk(ln)]
    suspicious: list[list[_Line]] = list(vertical_groups[:2])
    if cjk_lines and len(poor) >= 0.3 * len(cjk_lines):
        suspicious.extend([g for g in groups if any(ln in poor for ln in g)][:2])
    zh_text = ""
    for g in suspicious:
        vertical = _is_vertical_group(g)
        ja = _tess_block(img, g, vertical, "ja")
        sim = _tess_block(img, g, vertical, "zh-CN")
        tra = _tess_block(img, g, vertical, "zh-TW") if vertical else None
        zh = max((r for r in (sim, tra) if r), key=lambda r: r[1], default=None)
        # Tesseract jpn đôi khi "bịa" 1-2 kana trên chữ Hán -> cần tỉ lệ kana đủ lớn + conf không kém.
        if ja and _kana_ratio(ja[0]) >= 0.15 and (zh is None or ja[1] >= zh[1] - 0.1):
            return "ja"
        if zh:
            zh_text += zh[0]
            if tra and sim and vertical:
                return "zh-TW" if tra[1] > sim[1] else "zh-CN"
    sample = all_text if _cjk_ratio(all_text) >= 0.5 else zh_text
    if sample and _cjk_ratio(sample) >= 0.5:
        return _zh_variant(sample)
    return "auto"


def _tesseract_only_lines(img: Image.Image, lang: str) -> list[_Line]:
    models = _TESS_MODELS.get(lang, ("eng", "eng"))
    model = models[0] if _tess_has(models[0]) else "eng"
    lines, _ = _run_tesseract(img.convert("L"), model, 11)
    out = []
    for text, (x0, y0, x1, y1) in lines:
        if text:
            out.append(_Line(x0, y0, x1, y1, text, 0.6, False))
    return out


def _keep(text: str, score: float) -> bool:
    t = text.strip()
    if not t or not _WORDLIKE_RE.search(t):
        return False
    if len(t) == 1 and not _HAN_KANA_RE.match(t):
        return False
    if score < 0.3 and len(t) <= 2:
        return False
    return True


# --------------------------------------------------------------------------- public
def ocr_image(data: bytes, lang: str = "auto") -> tuple[list[TextBlock], int, int]:
    """(blocks, width, height) theo pixel ảnh gốc. Raise ValueError nếu không phải ảnh,
    RuntimeError nếu không có backend OCR nào."""
    img, (width, height) = _load_image(data)
    scale = img.width / width if width else 1.0

    if lang not in ("auto", "zh-CN", "zh-TW", "ja", "en", "ko", "vi"):
        lang = "auto"

    arr = None
    lines_all: list[_Line] = []
    ko_mode = False
    if _rapid_available():
        arr = np.asarray(img)[:, :, ::-1].copy()   # RGB -> BGR cho RapidOCR
        if lang == "ko" and _ko_model_ok():
            lines = _rapid_lines(arr, recognize=True, korean=True)
            ko_mode = True
        else:
            # ja / vi / ko nhận dạng bằng Tesseract -> RapidOCR chỉ cần phát hiện khung (nhanh hơn),
            # trừ khi thiếu model Tesseract tương ứng.
            need_rec = lang in ("auto", "zh-CN", "zh-TW", "en") or not _tess_has(_TESS_MODELS[lang][0])
            if lang == "auto" and (_ko_model_ok() or _tess_has("kor")):
                lines_all = _rapid_lines(arr, recognize=True, min_score=0.0)
                lines = [ln for ln in lines_all if ln.score >= MIN_SCORE and ln.text]
            else:
                lines = _rapid_lines(arr, recognize=need_rec)
    elif _tesseract_cmd():
        lines = _tesseract_only_lines(img, lang)
    else:
        raise RuntimeError("Không có backend OCR (cài rapidocr-onnxruntime hoặc Tesseract)")

    eff_lang = lang
    if (lang == "auto" and lines_all
            and len(_KANA_RE.findall("".join(ln.text for ln in lines))) < 2
            and _probe_korean(img, arr, lines_all)):
        eff_lang = "ko"
        if _ko_model_ok():
            lines = [ln for ln in _ko_rec_lines(arr, lines_all) if ln.score >= MIN_SCORE and ln.text]
            ko_mode = True
        else:   # chỉ có Tesseract kor: giữ khung RapidOCR, nhận dạng từng khối bằng Tesseract
            lines = _rapid_lines(arr, recognize=False)
    elif ko_mode:
        eff_lang = "ko"

    groups = [sg for g in _group(lines) for sg in _split_far_columns(g)]
    # auto -> đoán ngôn ngữ; nếu ra "ja": chạy lại phát hiện (det-only, giữ cả khung mà model Trung
    # đọc không ra kana) rồi nhận dạng từng khối bằng Tesseract jpn / jpn_vert.
    if lang == "auto" and eff_lang != "ko":
        eff_lang = _detect_auto_lang(img, groups)
    if lang == "auto" and eff_lang == "ja" and _rapid_available() and _tesseract_cmd():
        # dùng lại khung của lượt đầu (đã phát hiện cả dòng điểm thấp) thay vì chạy lại detect
        boxes = ([_Line(ln.x0, ln.y0, ln.x1, ln.y1, "", 1.0, ln.vertical) for ln in lines_all]
                 if lines_all else _rapid_lines(arr, recognize=False))
        groups = [sg for g in _group(boxes) for sg in _split_far_columns(g)]

    if not _rapid_available():
        recognized = []
        for g in groups:
            vertical = _is_vertical_group(g)
            text, score = _rapid_text(g, vertical)
            recognized.append((g, vertical, text, score))
    else:
        def work(g: list[_Line]):
            text, score = _recognize(img, g, eff_lang)
            return g, _is_vertical_group(g), text, score

        if len(groups) > 1 and _tesseract_cmd():
            with ThreadPoolExecutor(max_workers=TESS_WORKERS) as ex:
                recognized = list(ex.map(work, groups))
        else:
            recognized = [work(g) for g in groups]

    blocks: list[dict] = []
    for g, vertical, text, score in recognized:
        if not _keep(text, score):
            continue
        blocks.append({"box": _bbox(g), "text": text, "vertical": vertical, "score": score})

    if eff_lang == "ko":
        blocks = _drop_ui_text(blocks, img.width, img.height)
    n_vert = sum(1 for b in blocks if b["vertical"])
    right_to_left = eff_lang == "ja" and n_vert >= max(1, len(blocks) / 2)
    out: list[TextBlock] = []
    for b in _order_blocks(blocks, right_to_left):
        x0, y0, x1, y1 = (v / scale for v in b["box"])
        x0, y0 = max(0, int(x0)), max(0, int(y0))
        x1, y1 = min(width, int(round(x1))), min(height, int(round(y1)))
        out.append(TextBlock(bbox=[x0, y0, max(1, x1 - x0), max(1, y1 - y0)], text=b["text"],
                             vertical=b["vertical"], score=round(float(b["score"]), 3)))
    return out, width, height
