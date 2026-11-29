"""Truyện tranh: tải một ảnh theo URL (Referer, chặn SSRF) cho `image_url` của /api/ocr, /api/comic/translate."""
from __future__ import annotations

import io
from urllib.parse import urlsplit

from app.netsafe import FetchError, browser_headers, check_public_url_async, fetch_bytes
from app.novel import FETCH_TIMEOUT

MAX_IMAGE_BYTES = 20 * 1024 * 1024
IMAGE_TOTAL_TIMEOUT = 45.0   # ảnh tới 20 MB: cho dài hơn hạn 30 s mặc định của netsafe


def _origin(url: str) -> str:
    p = urlsplit(url)
    return f"{p.scheme}://{p.netloc}/"


def sniff_image_type(data: bytes) -> str | None:
    """content-type từ nội dung (Pillow); None nếu không phải ảnh."""
    try:
        from PIL import Image
        with Image.open(io.BytesIO(data)) as im:
            fmt = im.format
            im.verify()
        return Image.MIME.get(fmt or "", f"image/{(fmt or 'octet-stream').lower()}")
    except Exception:
        return None


async def fetch_image(url: str, referer: str | None = None) -> tuple[bytes, str]:
    """(bytes, content_type). Referer mặc định = origin của ảnh. Giới hạn 20 MB.

    ValueError: URL bị chặn. FetchError: lỗi tải / không phải ảnh / quá lớn.
    """
    url = await check_public_url_async(url)
    if referer and urlsplit(referer.strip()).scheme not in ("http", "https"):
        referer = None
    headers = browser_headers(
        accept="image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
        referer=referer or _origin(url),
    )
    res = await fetch_bytes(url, headers=headers, max_bytes=MAX_IMAGE_BYTES, timeout=FETCH_TIMEOUT,
                            total_timeout=IMAGE_TOTAL_TIMEOUT)
    ctype = (res.headers.get("content-type") or "").split(";", 1)[0].strip().lower()
    if ctype.startswith("image/") and ctype != "image/svg+xml":
        return res.content, ctype
    sniffed = sniff_image_type(res.content)
    if sniffed:
        return res.content, sniffed
    raise FetchError(f"URL không trả về ảnh (content-type: {ctype or 'không rõ'})")
