import asyncio
import io

import httpx
import pytest
from PIL import Image

from app import comic, netsafe
from app.comic import fetch_image
from app.netsafe import FetchError

PAGE_URL = "https://manga.example.com/read/some-manga/chapter-12/"
_REAL_ASYNC_CLIENT = httpx.AsyncClient


def _png_bytes() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (8, 8), "white").save(buf, "PNG")
    return buf.getvalue()


def _mock(monkeypatch, handler):
    def factory(*a, **kw):
        kw["transport"] = httpx.MockTransport(handler)
        return _REAL_ASYNC_CLIENT(*a, **kw)

    monkeypatch.setattr(netsafe.httpx, "AsyncClient", factory)
    monkeypatch.setattr(netsafe, "_resolve", lambda host, port: ["93.184.215.14"])


def test_fetch_image_referer_default_and_custom(monkeypatch):
    seen = []

    def handler(req):
        seen.append(req.headers.get("referer"))
        return httpx.Response(200, content=_png_bytes(), headers={"content-type": "image/png"})

    _mock(monkeypatch, handler)
    data, ctype = asyncio.run(fetch_image("https://cdn.example.net/pages/12/001.jpg"))
    assert ctype == "image/png" and data.startswith(b"\x89PNG")
    asyncio.run(fetch_image("https://cdn.example.net/pages/12/001.jpg", referer=PAGE_URL))
    assert seen == ["https://cdn.example.net/", PAGE_URL]


def test_fetch_image_sniffs_wrong_content_type(monkeypatch):
    _mock(monkeypatch, lambda req: httpx.Response(200, content=_png_bytes(),
                                                  headers={"content-type": "application/octet-stream"}))
    _, ctype = asyncio.run(fetch_image("https://cdn.example.net/x"))
    assert ctype == "image/png"


def test_fetch_image_rejects_non_image(monkeypatch):
    _mock(monkeypatch, lambda req: httpx.Response(200, content=b"<html>nope</html>",
                                                  headers={"content-type": "text/html"}))
    with pytest.raises(FetchError):
        asyncio.run(fetch_image("https://cdn.example.net/x.jpg"))


def test_fetch_image_size_cap(monkeypatch):
    monkeypatch.setattr(comic, "MAX_IMAGE_BYTES", 1000)
    _mock(monkeypatch, lambda req: httpx.Response(200, content=b"\xff" * 5000, headers={"content-type": "image/jpeg"}))
    with pytest.raises(FetchError):
        asyncio.run(fetch_image("https://cdn.example.net/huge.jpg"))


def test_fetch_image_redirect_to_private_blocked(monkeypatch):
    _mock(monkeypatch, lambda req: httpx.Response(302, headers={"location": "http://192.168.0.1/cam.jpg"}))
    with pytest.raises(ValueError):
        asyncio.run(fetch_image("https://cdn.example.net/redirect.jpg"))


def test_fetch_image_rejects_private_url():
    with pytest.raises(ValueError):
        asyncio.run(fetch_image("http://127.0.0.1:8765/secret.png"))


@pytest.mark.network
def test_live_fetch_image():
    data, ctype = asyncio.run(fetch_image(
        "https://upload.wikimedia.org/wikipedia/commons/4/47/PNG_transparency_demonstration_1.png"))
    assert ctype.startswith("image/") and len(data) > 1000
