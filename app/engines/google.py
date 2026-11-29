"""Google Translate qua endpoint web miễn phí (không cần key).

Endpoint chính `translate.googleapis.com/translate_a/single?client=gtx`; khi bị chặn (429 / trang
"Sorry") thì thử endpoint dự phòng `clients5.google.com/translate_a/single?client=dict-chrome-ex`
(cùng định dạng JSON). Luôn gửi POST form body để chịu được text dài.
"""

from __future__ import annotations

import logging
import time

import httpx

from app.engines.base import Engine, EngineError, browser_headers
from app.langs import normalize_lang

log = logging.getLogger(__name__)

ENDPOINTS: list[tuple[str, str]] = [
    ("https://translate.googleapis.com/translate_a/single", "gtx"),
    ("https://clients5.google.com/translate_a/single", "dict-chrome-ex"),
]
COOLDOWN_S = 120.0
TIMEOUT = httpx.Timeout(25.0, connect=10.0)


class _RateLimited(Exception):
    pass


def to_google_code(code: str) -> str:
    if code == "auto":
        return "auto"
    norm = normalize_lang(code)
    return norm or code


def parse_response(data) -> tuple[str, str | None]:
    """data[0] = [[bản_dịch, nguồn, ...], ...]; data[2] = mã ngôn ngữ nhận diện."""
    if not isinstance(data, list) or not data:
        raise EngineError("Google: phản hồi không hợp lệ")
    segs = data[0]
    if segs is None:
        out = ""
    elif isinstance(segs, list):
        out = "".join(s[0] for s in segs if isinstance(s, list) and s and isinstance(s[0], str))
    else:
        raise EngineError("Google: phản hồi không hợp lệ")
    detected = data[2] if len(data) > 2 and isinstance(data[2], str) else None
    return out, detected


class GoogleEngine(Engine):
    name = "google"
    label = "Google Dịch (miễn phí)"
    max_chars = 4500
    needs_key = False
    concurrency = 4

    def __init__(self) -> None:
        self._cool_until: dict[str, float] = {}

    def _ordered_endpoints(self) -> list[tuple[str, str]]:
        """Các endpoint KHÔNG trong thời gian nguội, theo thứ tự ưu tiên."""
        now = time.monotonic()
        return [e for e in ENDPOINTS if self._cool_until.get(e[0], 0.0) <= now]

    async def _request(self, client: httpx.AsyncClient, url: str, cl: str, text: str, sl: str, tl: str):
        try:
            r = await client.post(url, params={"client": cl, "sl": sl, "tl": tl, "dt": "t"}, data={"q": text})
        except httpx.HTTPError as e:
            raise EngineError(f"Google: lỗi mạng ({type(e).__name__})") from e
        ctype = r.headers.get("content-type", "")
        location = r.headers.get("location", "")
        if r.status_code in (301, 302, 303, 307) and "/sorry" in location:
            raise _RateLimited(f"HTTP {r.status_code} -> /sorry")
        if r.status_code in (429, 503) or (r.status_code == 200 and "html" in ctype):
            raise _RateLimited(f"HTTP {r.status_code}")
        if r.status_code != 200:
            raise EngineError(f"Google: HTTP {r.status_code}")
        try:
            return r.json()
        except ValueError as e:
            raise EngineError("Google: phản hồi không phải JSON") from e

    async def translate_detect(self, text: str, source: str, target: str) -> tuple[str, str | None]:
        if not text.strip():
            return text, None
        sl, tl = to_google_code(source), to_google_code(target)
        endpoints = self._ordered_endpoints()
        if not endpoints:
            wait = min(self._cool_until.values()) - time.monotonic()
            raise EngineError(f"Google: đang bị giới hạn tốc độ, tạm bỏ qua ~{max(1, int(wait))} s")
        errors: list[str] = []
        async with httpx.AsyncClient(timeout=TIMEOUT, headers=browser_headers(), follow_redirects=False) as client:
            for url, cl in endpoints:
                try:
                    data = await self._request(client, url, cl, text, sl, tl)
                except _RateLimited as e:
                    self._cool_until[url] = time.monotonic() + COOLDOWN_S
                    errors.append(f"{url.split('/')[2]} bị giới hạn ({e})")
                    log.info("Google endpoint %s rate-limited, nguội %.0f s", url, COOLDOWN_S)
                    continue
                except EngineError as e:
                    errors.append(str(e))
                    continue
                self._cool_until.pop(url, None)
                return parse_response(data)
        raise EngineError("Google: " + "; ".join(errors[-2:]) if errors else "Google: lỗi không rõ")

    async def translate(self, text: str, source: str, target: str) -> str:
        out, _ = await self.translate_detect(text, source, target)
        return out
