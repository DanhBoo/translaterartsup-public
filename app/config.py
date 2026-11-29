"""Đường dẫn dự án + cấu hình đọc từ `.env` (parser tự viết, không cần python-dotenv).

Biến môi trường của hệ điều hành thắng giá trị trong `.env`.
"""

from __future__ import annotations

import os
import re
from dataclasses import dataclass
from pathlib import Path

ROOT: Path = Path(__file__).resolve().parent.parent
DATA_DIR: Path = ROOT / "data"
TESSDATA_DIR: Path = DATA_DIR / "tessdata"
GLOSSARY_DIR: Path = DATA_DIR / "glossary"
WEB_DIR: Path = ROOT / "web"
CACHE_PATH: Path = DATA_DIR / "cache.sqlite"

# User-Agent trình duyệt cho mọi request httpx ra ngoài.
USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)


@dataclass(frozen=True)
class Settings:
    llm_base_url: str = ""
    llm_api_key: str = ""
    llm_model: str = ""
    mymemory_email: str = ""
    port: int = 8765


def parse_env(text: str) -> dict[str, str]:
    """Parse nội dung file .env dạng `KEY=VALUE` (hỗ trợ `export`, comment `#`, nháy đơn/kép)."""
    out: dict[str, str] = {}
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("export "):
            line = line[len("export "):].lstrip()
        key, sep, val = line.partition("=")
        key = key.strip()
        if not sep or not key:
            continue
        val = val.strip()
        if len(val) >= 2 and val[0] == val[-1] and val[0] in "'\"":
            val = val[1:-1]
        else:
            # comment cuối dòng: "VALUE  # ghi chú" / "VALUE\t# ghi chú"
            m = re.search(r"\s#", val)
            if m:
                val = val[:m.start()].rstrip()
        out[key] = val
    return out


def load_settings(env_file: Path | None = None) -> Settings:
    path = env_file if env_file is not None else ROOT / ".env"
    file_vals: dict[str, str] = {}
    if path.is_file():
        try:
            file_vals = parse_env(path.read_text(encoding="utf-8-sig"))
        except OSError:
            file_vals = {}

    def get(name: str) -> str:
        return os.environ.get(name, file_vals.get(name, "")).strip()

    try:
        port = int(get("PORT") or 8765)
    except ValueError:
        port = 8765
    if not 1 <= port <= 65535:
        port = 8765
    return Settings(
        llm_base_url=get("LLM_BASE_URL"),
        llm_api_key=get("LLM_API_KEY"),
        llm_model=get("LLM_MODEL"),
        mymemory_email=get("MYMEMORY_EMAIL"),
        port=port,
    )


settings: Settings = load_settings()
