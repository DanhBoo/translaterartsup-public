"""Registry engine dịch."""

from __future__ import annotations

from app.engines.base import Engine, EngineError
from app.engines.google import GoogleEngine
from app.engines.llm import LLMEngine
from app.engines.microsoft import MicrosoftEngine
from app.engines.mymemory import MyMemoryEngine

ENGINES: dict[str, Engine] = {
    e.name: e for e in (GoogleEngine(), MicrosoftEngine(), MyMemoryEngine(), LLMEngine())
}

# Thứ tự engine dự phòng (translator thử engine người dùng chọn trước, rồi lần lượt các engine này).
FALLBACK_ORDER: list[str] = ["google", "microsoft", "mymemory"]


def get_engine(name: str) -> Engine:
    """KeyError nếu không có."""
    return ENGINES[name]


def engine_list() -> list[dict]:
    return [e.info() for e in ENGINES.values()]


def register(engine: Engine) -> None:
    """Thêm / thay engine (dùng cho test hoặc plugin)."""
    ENGINES[engine.name] = engine


def unregister(name: str) -> None:
    ENGINES.pop(name, None)


__all__ = ["Engine", "EngineError", "ENGINES", "FALLBACK_ORDER", "get_engine", "engine_list", "register", "unregister"]
