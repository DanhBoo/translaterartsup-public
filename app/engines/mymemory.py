"""MyMemory (api.mymemory.translated.net) — miễn phí, giới hạn 500 byte/request, không hỗ trợ "auto"."""

from __future__ import annotations

import html

import httpx

from app import config
from app.engines.base import Engine, EngineError, browser_headers, split_by_limit
from app.langs import NO_SPACE_LANGS, detect_lang, normalize_lang

API_URL = "https://api.mymemory.translated.net/get"
BYTE_LIMIT = 450
TIMEOUT = httpx.Timeout(20.0, connect=10.0)

_ERROR_MARKERS = ("MYMEMORY WARNING", "QUERY LENGTH LIMIT", "INVALID LANGUAGE PAIR", "NO QUERY SPECIFIED",
                  "IS AN INVALID TARGET LANGUAGE", "IS AN INVALID SOURCE LANGUAGE", "PLEASE SELECT TWO DISTINCT")


def _utf8_len(s: str) -> int:
    return len(s.encode("utf-8"))


class MyMemoryEngine(Engine):
    name = "mymemory"
    label = "MyMemory (miễn phí, dự phòng)"
    max_chars = BYTE_LIMIT
    needs_key = False
    concurrency = 2
    supports_auto = False

    async def _one(self, client: httpx.AsyncClient, q: str, src: str, tgt: str) -> str:
        params = {"q": q, "langpair": f"{src}|{tgt}"}
        if config.settings.mymemory_email:
            params["de"] = config.settings.mymemory_email
        try:
            r = await client.get(API_URL, params=params)
        except httpx.HTTPError as e:
            raise EngineError(f"MyMemory: lỗi mạng ({type(e).__name__})") from e
        if r.status_code == 429:
            raise EngineError("MyMemory: hết quota miễn phí hôm nay")
        if r.status_code != 200:
            raise EngineError(f"MyMemory: HTTP {r.status_code}")
        try:
            data = r.json()
        except ValueError as e:
            raise EngineError("MyMemory: phản hồi không phải JSON") from e
        if not isinstance(data, dict):
            raise EngineError("MyMemory: phản hồi không hợp lệ")
        if data.get("quotaFinished"):
            raise EngineError("MyMemory: hết quota miễn phí hôm nay")
        status = str(data.get("responseStatus", ""))
        rd = data.get("responseData") or {}
        out = rd.get("translatedText") if isinstance(rd, dict) else None
        if status != "200" or not isinstance(out, str):
            raise EngineError(f"MyMemory: {data.get('responseDetails') or 'lỗi ' + status}")
        if any(m in out.upper() for m in _ERROR_MARKERS):
            raise EngineError(f"MyMemory: {out[:120]}")
        return html.unescape(out)

    async def translate(self, text: str, source: str, target: str) -> str:
        if not text.strip():
            return text
        src = detect_lang(text) if source == "auto" else (normalize_lang(source) or source)
        tgt = normalize_lang(target) or target
        if src == tgt:
            return text
        joiner = "" if tgt in NO_SPACE_LANGS else " "
        out_lines: list[str] = []
        async with httpx.AsyncClient(timeout=TIMEOUT, headers=browser_headers()) as client:
            for line in text.split("\n"):
                if not line.strip():
                    out_lines.append("")
                    continue
                pieces = [p.strip() for p in split_by_limit(line.strip(), BYTE_LIMIT, _utf8_len)]
                done = [await self._one(client, p, src, tgt) for p in pieces if p]
                out_lines.append(joiner.join(d.strip() for d in done))
        return "\n".join(out_lines)
