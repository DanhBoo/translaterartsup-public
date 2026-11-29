"""Sinh data/zh_words.txt: từ 2 chữ giản thể thường dùng (không phải danh từ riêng) từ CC-CEDICT, để detect_names
loại ứng viên tên là từ thông thường (曾经, 沉默 ...). Chạy: .venv\Scripts\python scripts\build_zh_words.py
Nguồn: data/raw/cedict/cedict.zip (CC BY-SA 4.0, chỉ lấy mặt chữ; xem data/HANVIET_SOURCES.md)."""
import re
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RX = re.compile(r"^(\S+) (\S+) \[([^\]]*)\] /(.*)/$")
HAN2 = re.compile(r"^[一-鿿]{2}$")
SKIP = ("old variant", "archaic", "variant of", "erhua", "surname ", "Taiwan pr.", "(dialect)", "(literary)")


def main() -> None:
    z = zipfile.ZipFile(ROOT / "data/raw/cedict/cedict.zip")
    lines = z.read(z.namelist()[0]).decode("utf8").splitlines()
    words: set[str] = set()
    for ln in lines:
        m = RX.match(ln)
        if not m or ln.startswith("#"):
            continue
        _, simp, py, defn = m.groups()
        if not HAN2.match(simp) or py[:1].isupper() or defn.startswith(SKIP):
            continue
        words.add(simp)
    out = ROOT / "data/zh_words.txt"
    out.write_text("\n".join(sorted(words)) + "\n", encoding="utf-8")
    print(len(words), "từ ->", out, file=sys.stderr)


if __name__ == "__main__":
    main()
