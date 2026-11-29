"""Microsoft Translator qua dịch vụ dịch tích hợp của trình duyệt Edge — miễn phí, không cần key.

`POST https://edge.microsoft.com/translate/translatetext?from=<src>&to=<tgt>&isEnterpriseClient=false`
body JSON `["text1", "text2", ...]`, không cần token (không chính thức, có thể đổi / tắt bất cứ lúc nào).
`from` rỗng = tự nhận diện; khi đó phản hồi có `detectedLanguage.language`. Kiểm 2026-11-29: chạy được
từ máy dev, ~0.2–0.4 s / request. (Đường JWT `edge.microsoft.com/translate/auth` trả 404 -> đã bỏ.)

Giới hạn: ~50 000 ký tự mỗi request (đo được: 22 500 OK, 54 000 -> HTTP 400). Mỗi mục tối đa
`max_chars` = 4500 ký tự; text dài hơn được chia theo câu rồi gửi cùng một request (batch).
Xuống dòng `\\n` được giữ nguyên trong bản dịch.
"""

from __future__ import annotations

import logging

import httpx

from app.engines.base import Engine, EngineError, browser_headers, split_by_limit
from app.langs import normalize_lang

log = logging.getLogger(__name__)

EDGE_URL = "https://edge.microsoft.com/translate/translatetext"
EDGE_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0"
)
TIMEOUT = httpx.Timeout(20.0, connect=10.0)
ITEM_CHARS = 4500            # một mục trong mảng
BATCH_CHARS = 20_000         # tổng ký tự một request (API cho ~50 000, chừa xa cho an toàn)
BATCH_ITEMS = 100

_TO_MS = {"zh-CN": "zh-Hans", "zh-TW": "zh-Hant"}


def to_ms_code(code: str) -> str:
    """Mã của app -> mã Microsoft. "auto" -> "" (bỏ trống = tự nhận diện)."""
    if not code or code == "auto":
        return ""
    norm = normalize_lang(code) or code
    return _TO_MS.get(norm, norm)


def from_ms_code(code: str | None) -> str | None:
    if not code or not isinstance(code, str):
        return None
    return normalize_lang(code) or code


def parse_response(data, n: int) -> list[tuple[str, str | None]]:
    """`[{"detectedLanguage": {"language": ..}, "translations": [{"text": ..}]}, ...]` -> [(text, detected)]."""
    if not isinstance(data, list) or len(data) != n:
        raise EngineError("Microsoft: phản hồi không hợp lệ")
    out: list[tuple[str, str | None]] = []
    for item in data:
        if not isinstance(item, dict):
            raise EngineError("Microsoft: phản hồi không hợp lệ")
        trs = item.get("translations")
        if not isinstance(trs, list) or not trs or not isinstance(trs[0], dict) \
                or not isinstance(trs[0].get("text"), str):
            raise EngineError("Microsoft: phản hồi thiếu bản dịch")
        det = item.get("detectedLanguage")
        out.append((trs[0]["text"], from_ms_code(det.get("language")) if isinstance(det, dict) else None))
    return out


def _batches(pieces: list[str]) -> list[list[int]]:
    """Gom chỉ số các mảnh thành nhóm tổng <= BATCH_CHARS, <= BATCH_ITEMS."""
    groups: list[list[int]] = []
    cur: list[int] = []
    size = 0
    for i, p in enumerate(pieces):
        if cur and (size + len(p) > BATCH_CHARS or len(cur) >= BATCH_ITEMS):
            groups.append(cur)
            cur, size = [], 0
        cur.append(i)
        size += len(p)
    if cur:
        groups.append(cur)
    return groups


class MicrosoftEngine(Engine):
    name = "microsoft"
    label = "Microsoft (Edge, miễn phí)"
    max_chars = ITEM_CHARS
    needs_key = False
    concurrency = 4
    supports_auto = True

    def available(self) -> bool:
        return True

    # ------------------------------------------------------------ request
    async def _post_edge(self, client: httpx.AsyncClient, texts: list[str], frm: str, to: str):
        params = {"from": frm, "to": to, "isEnterpriseClient": "false"}
        try:
            r = await client.post(EDGE_URL, params=params, json=texts)
        except httpx.HTTPError as e:
            raise EngineError(f"Microsoft: lỗi mạng ({type(e).__name__})") from e
        return self._json(r)

    @staticmethod
    def _json(r: httpx.Response):
        if r.status_code == 429:
            raise EngineError("Microsoft: bị giới hạn tốc độ (HTTP 429)")
        if r.status_code != 200:
            detail = r.text[:120].strip()
            raise EngineError(f"Microsoft: HTTP {r.status_code}" + (f" ({detail})" if detail else ""))
        try:
            return r.json()
        except ValueError as e:
            raise EngineError("Microsoft: phản hồi không phải JSON") from e

    # ------------------------------------------------------------ public
    async def translate_batch(self, texts: list[str], source: str, target: str) -> list[tuple[str, str | None]]:
        """Dịch nhiều đoạn, gom vào ít request nhất có thể. Trả [(bản_dịch, mã_nhận_diện)] cùng thứ tự."""
        frm, to = to_ms_code(source), to_ms_code(target)
        if not to:
            raise EngineError("Microsoft: thiếu ngôn ngữ đích")
        if frm == to:
            return [(t, None) for t in texts]
        # Chia từng đoạn thành mảnh <= ITEM_CHARS; nhớ mảnh thuộc đoạn nào.
        pieces: list[str] = []
        owner: list[int] = []
        for i, t in enumerate(texts):
            if not t.strip():
                continue
            for p in split_by_limit(t, ITEM_CHARS):
                pieces.append(p)
                owner.append(i)
        results: list[tuple[str, str | None]] = [(t, None) for t in texts]
        if not pieces:
            return results
        out_pieces: list[tuple[str, str | None]] = [("", None)] * len(pieces)
        multi = {o for o in owner if owner.count(o) > 1}
        headers = browser_headers({"User-Agent": EDGE_UA, "Accept": "application/json"})
        async with httpx.AsyncClient(timeout=TIMEOUT, headers=headers, follow_redirects=False) as client:
            for group in _batches(pieces):
                res = parse_response(await self._post_edge(client, [pieces[i] for i in group], frm, to), len(group))
                for i, (txt, det) in zip(group, res):
                    # Giữ khoảng trắng / xuống dòng ở ranh giới mảnh (engine thường cắt bỏ).
                    src = pieces[i]
                    lead = src[:len(src) - len(src.lstrip())]
                    trail = src[len(src.rstrip()):]
                    out_pieces[i] = (lead + txt.strip() + trail if owner[i] in multi else txt, det)
        joined: dict[int, list[str]] = {}
        detected: dict[int, str | None] = {}
        for i, (txt, det) in zip(owner, out_pieces):
            joined.setdefault(i, []).append(txt)
            if detected.get(i) is None:
                detected[i] = det
        for i, parts in joined.items():
            results[i] = ("".join(parts), detected.get(i))
        return results

    async def translate_detect(self, text: str, source: str, target: str) -> tuple[str, str | None]:
        if not text.strip():
            return text, None
        return (await self.translate_batch([text], source, target))[0]

    async def translate(self, text: str, source: str, target: str) -> str:
        out, _ = await self.translate_detect(text, source, target)
        return out
