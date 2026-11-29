r"""Tải model OCR lớn (không commit) vào data/models/.

    .venv\Scripts\python scripts\download_models.py [--force]

- korean_PP-OCRv5_rec_mobile.onnx  (PaddleOCR PP-OCRv5 korean rec, Apache-2.0, ~13 MB) — OCR Hangul
- ppocrv5_korean_dict.txt          (bảng ký tự đi kèm, Apache-2.0)

Thiếu model, app.ocr tự lùi về Tesseract `kor` (chất lượng thấp hơn).
"""
from __future__ import annotations

import argparse
import hashlib
import sys
import urllib.request
from pathlib import Path

DEST = Path(__file__).resolve().parent.parent / "data" / "models"
MODELS = {
    "korean_PP-OCRv5_rec_mobile.onnx": (
        "https://www.modelscope.cn/models/RapidAI/RapidOCR/resolve/v3.4.0/onnx/PP-OCRv5/rec/"
        "korean_PP-OCRv5_rec_mobile_infer.onnx", 10_000_000),
    "ppocrv5_korean_dict.txt": (
        "https://raw.githubusercontent.com/PaddlePaddle/PaddleOCR/main/ppocr/utils/dict/"
        "ppocrv5_korean_dict.txt", 30_000),
}


def download(name: str, url: str, min_size: int, force: bool) -> bool:
    out = DEST / name
    if out.is_file() and out.stat().st_size >= min_size and not force:
        print(f"already present: {name}")
        return True
    DEST.mkdir(parents=True, exist_ok=True)
    tmp = out.with_suffix(out.suffix + ".part")
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "TranslaterArtSup-model-fetch"})
        with urllib.request.urlopen(req, timeout=120) as r, open(tmp, "wb") as f:
            h = hashlib.sha256()
            while chunk := r.read(1 << 20):
                f.write(chunk)
                h.update(chunk)
        if tmp.stat().st_size < min_size:
            raise OSError(f"file too small ({tmp.stat().st_size} bytes)")
        tmp.replace(out)
        print(f"downloaded: {name} ({out.stat().st_size // 1024} KB, sha256 {h.hexdigest()[:16]})")
        return True
    except Exception as e:
        tmp.unlink(missing_ok=True)
        print(f"ERROR downloading {name}: {e}", file=sys.stderr)
        return False


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--force", action="store_true", help="tải lại dù đã có")
    args = ap.parse_args()
    ok = all([download(n, u, m, args.force) for n, (u, m) in MODELS.items()])
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
