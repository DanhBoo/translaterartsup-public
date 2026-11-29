"""Glossary theo bộ truyện: data/glossary/<slug>.json = {nguồn: đích}."""

from __future__ import annotations

import json
import logging
import os
import re
import tempfile
import threading
from pathlib import Path

from app import config

log = logging.getLogger(__name__)

GLOSSARY_DIR: Path = config.GLOSSARY_DIR  # test có thể monkeypatch
MAX_SRC = 200
MAX_DST = 500
MAX_ENTRIES = 20000

_SLUG_RE = re.compile(r"[a-z0-9_-]{1,64}")
_WIN_RESERVED = {"con", "prn", "aux", "nul", *(f"com{i}" for i in range(10)), *(f"lpt{i}" for i in range(10))}
_lock = threading.Lock()


def safe_slug(s: str) -> str:
    """Chỉ [a-z0-9_-], 1..64 ký tự (chữ hoa được hạ thường); sai -> ValueError."""
    if not isinstance(s, str):
        raise ValueError("slug phải là chuỗi")
    slug = s.strip().lower()
    if not _SLUG_RE.fullmatch(slug):
        raise ValueError("slug chỉ gồm a-z, 0-9, '_' hoặc '-', dài 1–64 ký tự")
    if slug in _WIN_RESERVED:
        raise ValueError("slug trùng tên thiết bị dành riêng của Windows")
    return slug


def _path(slug: str) -> Path:
    slug = safe_slug(slug)
    base = GLOSSARY_DIR.resolve()
    p = (base / f"{slug}.json").resolve()
    if p.parent != base:  # phòng thủ thêm, về lý thuyết không xảy ra sau safe_slug
        raise ValueError("slug không hợp lệ")
    return p


def list_glossaries() -> list[str]:
    if not GLOSSARY_DIR.is_dir():
        return []
    out = []
    for p in GLOSSARY_DIR.glob("*.json"):
        if p.stem.startswith("_"):  # _base-<lang>.json là preset hệ thống, không phải bộ truyện của người dùng
            continue
        try:
            out.append(safe_slug(p.stem))
        except ValueError:
            continue
    return sorted(set(out))


def _read(p: Path) -> dict[str, str]:
    if not p.is_file():
        return {}
    try:
        data = json.loads(p.read_text(encoding="utf-8-sig"))
    except (OSError, ValueError) as e:
        log.warning("glossary %s hỏng: %s", p.name, e)
        return {}
    if not isinstance(data, dict):
        return {}
    return {str(k): str(v) for k, v in data.items() if isinstance(k, str) and isinstance(v, str) and k}


def _write(p: Path, entries: dict[str, str]) -> None:
    p.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=str(p.parent), prefix=".tmp-", suffix=".json")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(entries, f, ensure_ascii=False, indent=1, sort_keys=True)
            f.write("\n")
        os.replace(tmp, p)
    except BaseException:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def load(slug: str) -> dict[str, str]:
    """{} nếu chưa có."""
    return _read(_path(slug))


def load_base(lang: str) -> dict[str, str]:
    """Preset nền theo ngôn ngữ nguồn (data/glossary/_base-<lang>.json); {} nếu chưa có. Không phải slug người dùng."""
    if not re.fullmatch(r"[a-z]{2,3}", lang or ""):
        return {}
    return _read(GLOSSARY_DIR / f"_base-{lang}.json")


def save_entry(slug: str, src: str, dst: str) -> dict[str, str]:
    src = (src or "").strip()
    dst = (dst or "").strip()
    if not src:
        raise ValueError("thiếu từ nguồn")
    if not dst:
        raise ValueError("thiếu bản dịch")
    if len(src) > MAX_SRC or len(dst) > MAX_DST:
        raise ValueError(f"mục glossary quá dài (nguồn ≤ {MAX_SRC}, đích ≤ {MAX_DST} ký tự)")
    if "\n" in src or "\n" in dst:
        raise ValueError("mục glossary không được chứa xuống dòng")
    p = _path(slug)
    with _lock:
        entries = _read(p)
        if src not in entries and len(entries) >= MAX_ENTRIES:
            raise ValueError("glossary đã đầy")
        entries[src] = dst
        _write(p, entries)
    return entries


def delete_entry(slug: str, src: str) -> dict[str, str]:
    p = _path(slug)
    src = (src or "").strip()
    with _lock:
        entries = _read(p)
        if src in entries:
            del entries[src]
            _write(p, entries)
    return entries
