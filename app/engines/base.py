"""Lớp cơ sở cho engine dịch + tiện ích chia câu dùng chung."""

from __future__ import annotations

import re
from typing import Callable

from app import config


class EngineError(Exception):
    """Lỗi mạng / quota / phản hồi hỏng — translator bắt để chuyển engine kế."""


class Engine:
    name: str = "base"
    label: str = "Base"
    max_chars: int = 1000
    needs_key: bool = False
    # Số request song song tối đa tới engine này (translator dùng Semaphore).
    concurrency: int = 2
    # False -> translator tự nhận diện ngôn ngữ trước khi gọi (engine không hỗ trợ "auto").
    supports_auto: bool = True
    # True -> nhận mục glossary viết thẳng trong câu (LLM hiểu ngữ cảnh); False -> mã ZX<n>Z (MT giữ nguyên).
    glossary_inline: bool = False

    def available(self) -> bool:
        return True

    async def translate(self, text: str, source: str, target: str) -> str:
        raise NotImplementedError

    async def translate_detect(self, text: str, source: str, target: str) -> tuple[str, str | None]:
        """Như translate() nhưng trả kèm mã ngôn ngữ nguồn engine nhận diện (None nếu không biết)."""
        return await self.translate(text, source, target), None

    def info(self) -> dict:
        return {"name": self.name, "label": self.label, "available": self.available(), "needs_key": self.needs_key}


def browser_headers(extra: dict[str, str] | None = None) -> dict[str, str]:
    h = {"User-Agent": config.USER_AGENT, "Accept": "*/*", "Accept-Language": "vi,en;q=0.8"}
    if extra:
        h.update(extra)
    return h


_SENT_END = re.compile(r"(?<=[。！？!?；;…」』”])|(?<=\.)(?=\s)")


def split_sentences(text: str) -> list[str]:
    """Tách câu thô theo dấu kết câu (giữ dấu, giữ khoảng trắng đầu câu sau)."""
    parts = [p for p in _SENT_END.split(text) if p]
    return parts or [text]


def split_by_limit(text: str, limit: int, measure: Callable[[str], int] = len) -> list[str]:
    """Chia `text` thành các mảnh có measure(mảnh) <= limit, ưu tiên cắt ở ranh giới câu rồi khoảng trắng.

    "".join(kết quả) == text (không mất ký tự).
    """
    if limit <= 0:
        raise ValueError("limit phải > 0")
    if measure(text) <= limit:
        return [text]
    pieces: list[str] = []
    cur = ""
    for sent in split_sentences(text):
        if measure(sent) > limit:
            if cur:
                pieces.append(cur)
                cur = ""
            pieces.extend(_hard_split(sent, limit, measure))
            continue
        if measure(cur + sent) <= limit:
            cur += sent
        else:
            if cur:
                pieces.append(cur)
            cur = sent
    if cur:
        pieces.append(cur)
    return pieces


def _hard_split(text: str, limit: int, measure: Callable[[str], int]) -> list[str]:
    out: list[str] = []
    rest = text
    while rest:
        if measure(rest) <= limit:
            out.append(rest)
            break
        # tìm độ dài lớn nhất vừa limit
        lo, hi = 1, len(rest)
        while lo < hi:
            mid = (lo + hi + 1) // 2
            if measure(rest[:mid]) <= limit:
                lo = mid
            else:
                hi = mid - 1
        cut = lo
        sp = rest.rfind(" ", 0, cut)
        if sp > cut // 2:
            cut = sp + 1
        out.append(rest[:cut])
        rest = rest[cut:]
    return out
