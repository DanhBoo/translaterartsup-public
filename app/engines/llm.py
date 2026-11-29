"""LLM OpenAI-compatible (Ollama local, Gemini / Groq free tier...) — cấu hình qua .env.

Mỗi dòng đầu vào được đánh dấu `[[n]]` để giữ đúng số đoạn; bóc dấu khi nhận kết quả.
"""

from __future__ import annotations

import re
from urllib.parse import urlparse

import httpx

from app import config
from app.engines.base import Engine, EngineError, browser_headers
from app.langs import LANGS

TIMEOUT = httpx.Timeout(180.0, connect=10.0)
_LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1", "0.0.0.0"}
_MARK_RE = re.compile(r"^\s*\[\[(\d+)\]\]\s?(.*)$")
_THINK_RE = re.compile(r"<think>.*?</think>", re.S | re.I)

_RULES_COMMON = """Quy tắc bắt buộc:
1. Chỉ xuất bản dịch. Không giải thích, không ghi chú, không chào hỏi, không lặp lại bản gốc.
2. Giữ nguyên số dòng: mỗi dòng đầu vào có dạng "[[n]] nội dung"; xuất đúng một dòng "[[n]] bản dịch" cho mỗi dòng, cùng số n, cùng thứ tự. Không gộp dòng, không tách dòng, không bỏ dòng.
3. Không sót câu, không thêm ý. Giữ nguyên số, ký hiệu, tên riêng đã ở dạng chữ Latin."""

_RULES_VI = """4. Tên riêng tiếng Trung (người, địa danh, môn phái, công pháp, cảnh giới) dùng âm Hán-Việt, viết hoa mỗi âm tiết: 林动 → Lâm Động, 萧炎 → Tiêu Viêm, 天玄宗 → Thiên Huyền Tông, 筑基 → Trúc Cơ, 金丹 → Kim Đan. Tuyệt đối không dùng pinyin cho tên người / địa danh.
5. Tên tiếng Nhật dùng romaji Hepburn; kính ngữ nối bằng gạch ngang: 佐藤さん → Satou-san, 田中先輩 → Tanaka-senpai. Tên tiếng Anh giữ nguyên.
6. Ngôi kể nhất quán suốt đoạn: không đổi giữa "tôi" và "ta" hay "hắn" và "anh ấy" cho cùng một người. Cặp nhân vật giữ nguyên cách xưng hô.
7. Dấu câu kiểu Việt: 「」『』 → “ ”, …… → …, không để khoảng trắng trước dấu câu.
8. Bản dịch không được còn chữ Hán hoặc kana. Từ tượng thanh (ドン, 砰, ザッ) dịch ngắn gọn: Đùng!, Xoạt, thình thịch.
9. Câu văn tiếng Việt tự nhiên, trôi chảy, đúng văn phong truyện."""

_PRONOUNS = {
    "co-trang": "Thể loại cổ trang / tiên hiệp / huyền huyễn: xưng hô ta – ngươi, hắn, nàng, lão phu, tại hạ, bổn tọa, sư phụ, sư huynh, sư muội, đạo hữu, tiền bối. Không dùng \"tôi – cậu\".",
    "hien-dai": "Thể loại hiện đại: xưng hô tôi – cậu / anh / em / cô ấy / anh ấy theo quan hệ nhân vật. Không dùng \"ta – ngươi\", \"hắn\", \"nàng\".",
    "": "Xưng hô theo thể loại: cổ trang / tiên hiệp / huyền huyễn dùng ta – ngươi, hắn, nàng, lão phu, tại hạ, sư phụ, sư huynh, đạo hữu, tiền bối; hiện đại dùng tôi – cậu / anh / em / cô ấy, tránh \"ta – ngươi\". Văn kể tiếng Anh hiện đại dùng \"anh ấy / cô ấy\", fantasy dùng \"hắn / nàng\".",
}


def _lang_name(code: str) -> str:
    if code == "auto":
        return "ngôn ngữ gốc (tự nhận diện)"
    return LANGS.get(code, code)


def build_messages(lines: list[str], source: str, target: str, hint: str = "") -> list[dict]:
    system = (
        f"Bạn là dịch giả văn học chuyên nghiệp. Dịch từ {_lang_name(source)} sang {_lang_name(target)}.\n"
        + _RULES_COMMON
        + ("\n" + _RULES_VI + "\n10. " + _PRONOUNS.get(hint, _PRONOUNS[""]) if target == "vi" else "")
    )
    user = "\n".join(f"[[{i + 1}]] {line}" for i, line in enumerate(lines))
    return [{"role": "system", "content": system}, {"role": "user", "content": user}]


def parse_output(content: str, n: int) -> str:
    """Ghép lại n dòng theo dấu [[i]]; không khớp thì trả text thô (translator sẽ dịch lẻ từng đoạn)."""
    content = _THINK_RE.sub("", content).strip()
    found: dict[int, str] = {}
    plain: list[str] = []
    for raw in content.split("\n"):
        if not raw.strip():
            continue
        m = _MARK_RE.match(raw)
        if m:
            idx = int(m.group(1))
            if 1 <= idx <= n and idx not in found:
                found[idx] = m.group(2).strip()
                continue
        plain.append(raw.strip())
    if len(found) == n:
        return "\n".join(found[i] for i in range(1, n + 1))
    if not found and len(plain) == n:
        return "\n".join(plain)
    if n == 1:
        return " ".join(list(found.values()) + plain)
    return "\n".join(_MARK_RE.sub(r"\2", ln).strip() for ln in content.split("\n") if ln.strip())


class LLMEngine(Engine):
    name = "llm"
    label = "LLM (Ollama / OpenAI-compatible)"
    max_chars = 1500
    needs_key = True
    concurrency = 1
    glossary_inline = True
    supports_hint = True  # translator truyền hint="co-trang" | "hien-dai" vào translate_detect

    @property
    def cache_id(self) -> str:
        """Khoá cache gồm base_url + model: đổi model trong .env thì không dùng lại bản dịch cũ (CR#14)."""
        s = config.settings
        return f"llm|{(s.llm_base_url or '').rstrip('/')}|{s.llm_model or ''}"

    def available(self) -> bool:
        s = config.settings
        if not s.llm_base_url or not s.llm_model:
            return False
        host = (urlparse(s.llm_base_url).hostname or "").lower()
        return bool(s.llm_api_key) or host in _LOCAL_HOSTS or host.startswith("127.")

    async def translate_detect(self, text: str, source: str, target: str, hint: str = "") -> tuple[str, str | None]:
        return await self.translate(text, source, target, hint=hint), None

    async def translate(self, text: str, source: str, target: str, hint: str = "") -> str:
        if not text.strip():
            return text
        s = config.settings
        if not self.available():
            raise EngineError("LLM chưa cấu hình (LLM_BASE_URL / LLM_MODEL trong .env)")
        lines = text.split("\n")
        idx = [i for i, ln in enumerate(lines) if ln.strip()]
        payload = {
            "model": s.llm_model,
            "messages": build_messages([lines[i].strip() for i in idx], source, target, hint),
            "temperature": 0.2,
            "stream": False,
        }
        headers = browser_headers({"Content-Type": "application/json"})
        if s.llm_api_key:
            headers["Authorization"] = f"Bearer {s.llm_api_key}"
        url = s.llm_base_url.rstrip("/") + "/chat/completions"
        try:
            async with httpx.AsyncClient(timeout=TIMEOUT) as client:
                r = await client.post(url, json=payload, headers=headers)
        except httpx.HTTPError as e:
            raise EngineError(f"LLM: lỗi kết nối ({type(e).__name__})") from e
        if r.status_code == 429:
            raise EngineError("LLM: hết quota / bị giới hạn tốc độ")
        if r.status_code != 200:
            raise EngineError(f"LLM: HTTP {r.status_code}")
        try:
            content = r.json()["choices"][0]["message"]["content"]
        except (ValueError, KeyError, IndexError, TypeError) as e:
            raise EngineError("LLM: phản hồi không hợp lệ") from e
        if not isinstance(content, str) or not content.strip():
            raise EngineError("LLM: phản hồi rỗng")
        translated = parse_output(content, len(idx)).split("\n")
        if len(translated) != len(idx):
            return "\n".join(translated)  # translator phát hiện lệch và dịch lẻ
        out = list(lines)
        for i, t in zip(idx, translated):
            out[i] = t
        for i, ln in enumerate(lines):
            if not ln.strip():
                out[i] = ""
        return "\n".join(out)
