"""Cấu hình chung cho pytest.

TAS_TESTING=1 phải đặt TRƯỚC khi import app.main: chỉ khi đó TrustedHostMiddleware mới nhận Host
"testserver" của TestClient (CR#13 — production không nhận tên này).
"""
import os

os.environ["TAS_TESTING"] = "1"

import pytest  # noqa: E402

from app.engines import ENGINES, Engine, EngineError  # noqa: E402


class _OfflineEngine(Engine):
    """Thay engine thật trong test offline: luôn lỗi -> translator chuyển engine kế như khi mất mạng."""

    def __init__(self, name: str) -> None:
        self.name = name
        self.label = name

    async def translate(self, text, source, target):
        raise EngineError(f"{self.name}: tắt trong test offline")


@pytest.fixture(autouse=True)
def _no_live_microsoft(request, monkeypatch):
    # Engine `microsoft` (FALLBACK_ORDER) gọi mạng thật; test offline chỉ fake google / mymemory.
    if request.node.get_closest_marker("network") is None and "microsoft" in ENGINES:
        monkeypatch.setitem(ENGINES, "microsoft", _OfflineEngine("microsoft"))
    yield
