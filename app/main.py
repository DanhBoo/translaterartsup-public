"""FastAPI app: toàn bộ route /api/* + serve web/ tĩnh. Chỉ bind 127.0.0.1.

novel / comic / ocr / netsafe được import lười trong route: module thiếu hoặc lỗi -> HTTP 503,
app vẫn khởi động được.

Lớp bảo vệ (ngoài -> trong):
1. TrustedHostMiddleware — chỉ nhận Host 127.0.0.1 / localhost / [::1] (chống DNS rebinding).
   "testserver" (TestClient) chỉ được thêm khi biến môi trường TAS_TESTING=1 (tests/conftest.py).
2. `_OriginGuard` — chặn request /api/* từ trang web khác (CSRF, <img src=/api/...>):
   cho phép không có Origin (curl, cùng trang), Origin cùng gốc localhost, và extension trình duyệt
   (chrome-extension:// / moz-extension:// — kèm header CORS + preflight OPTIONS).
3. `_BodyLimit` — từ chối body > MAX_REQUEST_BYTES (Content-Length, và đếm khi stream) -> 413.
"""

from __future__ import annotations

import importlib
import inspect
import json
import logging
import os
import threading
from contextlib import asynccontextmanager
from dataclasses import asdict
from types import ModuleType
from typing import Any, Callable
from urllib.parse import urlsplit

import httpx
from fastapi import FastAPI, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app import __version__, config, glossary, hanviet
from app.engines import ENGINES, EngineError, engine_list
from app.langs import LANGS, NO_SPACE_LANGS, base_lang as _base_lang, detect_lang
from app import translator as _translator

log = logging.getLogger(__name__)

MAX_TEXT_CHARS = 200_000
MAX_HANVIET_CHARS = 20_000
MAX_IMAGE_BYTES = 20 * 1024 * 1024
MAX_REQUEST_BYTES = MAX_IMAGE_BYTES + 1024 * 1024     # ảnh 20 MB + phần form khác
MAX_BATCH_ITEMS = 500
MAX_BATCH_CHARS = 50_000
OCR_LANGS = {"auto", "zh-CN", "zh-TW", "ja", "en", "ko", "vi"}
LOCAL_HOSTS = ("127.0.0.1", "localhost", "[::1]")
EXTENSION_SCHEMES = ("chrome-extension", "moz-extension", "safari-web-extension")
TESTING = os.environ.get("TAS_TESTING") == "1"


# ---------------------------------------------------------------- middleware

def _json_bytes(detail: str) -> tuple[list[tuple[bytes, bytes]], bytes]:
    body = json.dumps({"detail": detail}, ensure_ascii=False).encode("utf-8")
    return [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())], body


async def _send_json(send, status: int, detail: str, extra: list[tuple[bytes, bytes]] | None = None) -> None:
    headers, body = _json_bytes(detail)
    await send({"type": "http.response.start", "status": status, "headers": headers + (extra or [])})
    await send({"type": "http.response.body", "body": body})


class _TooLarge(Exception):
    pass


class _BodyLimit:
    """Từ chối body lớn hơn `limit` byte: theo Content-Length ngay đầu, và đếm byte khi stream (không
    khai Content-Length / chunked) — vượt thì ngừng đọc và trả 413 thay cho phản hồi của route."""

    def __init__(self, app, limit: int = MAX_REQUEST_BYTES) -> None:
        self.app = app
        self.limit = limit

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        mb = self.limit // (1024 * 1024)
        for name, value in scope.get("headers", []):
            if name == b"content-length":
                try:
                    declared = int(value)
                except ValueError:
                    await _send_json(send, 400, "Content-Length không hợp lệ")
                    return
                if declared > self.limit:
                    await _send_json(send, 413, f"dữ liệu gửi lên quá lớn (tối đa {mb} MB)")
                    return
        received = 0
        exceeded = False
        started = False

        async def limited_receive():
            nonlocal received, exceeded
            msg = await receive()
            if msg["type"] == "http.request":
                received += len(msg.get("body", b""))
                if received > self.limit:
                    exceeded = True
                    raise _TooLarge()
            return msg

        async def guarded_send(msg):
            nonlocal started
            if exceeded:
                return  # bỏ phản hồi lỗi của route (vd 400 "error parsing the body"), gửi 413 bên dưới
            started = started or msg["type"] == "http.response.start"
            await send(msg)

        try:
            await self.app(scope, limited_receive, guarded_send)
        except _TooLarge:
            exceeded = True
        except Exception:
            if not exceeded:
                raise
        if exceeded and not started:
            await _send_json(send, 413, f"dữ liệu gửi lên quá lớn (tối đa {mb} MB)")


def _origin_of(url: str) -> tuple[str, str] | None:
    """(scheme, netloc) chữ thường của một Origin / Referer; None nếu không parse được."""
    try:
        p = urlsplit(url.strip())
    except ValueError:
        return None
    if not p.scheme:
        return None
    return p.scheme.lower(), p.netloc.lower()


def is_extension_origin(origin: str | None) -> bool:
    o = _origin_of(origin or "")
    return bool(o and o[0] in EXTENSION_SCHEMES and o[1])


def origin_allowed(origin: str | None, referer: str | None, host: str, fetch_site: str | None) -> bool:
    """Chính sách nguồn gọi API (CR#8). `host`: header Host của request (đã qua TrustedHost)."""
    if origin:
        if origin == "null":
            return False
        if is_extension_origin(origin):
            return True
        o = _origin_of(origin)
        return bool(o and o[0] in ("http", "https") and o[1] == host.lower()
                    and urlsplit(f"//{o[1]}").hostname in ("127.0.0.1", "localhost", "::1"))
    if fetch_site in ("cross-site", "same-site"):
        # GET đơn giản (thẻ <img>, <form>) từ site khác không gửi Origin nhưng có Sec-Fetch-Site.
        return bool(referer and is_extension_origin(referer))
    if referer:
        r = _origin_of(referer)
        if r and r[0] in ("http", "https") and r[1] != host.lower():
            return False
    return True


_CORS_METHODS = b"GET, POST, DELETE, OPTIONS"


class _OriginGuard:
    """Chặn /api/* gọi từ web origin khác; CORS + preflight cho extension trình duyệt."""

    def __init__(self, app) -> None:
        self.app = app

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] != "http" or not scope.get("path", "").startswith("/api/"):
            await self.app(scope, receive, send)
            return
        headers = {k.decode("latin-1").lower(): v.decode("latin-1") for k, v in scope.get("headers", [])}
        origin = headers.get("origin")
        host = headers.get("host", "")
        ext = is_extension_origin(origin)
        if not origin_allowed(origin, headers.get("referer"), host, headers.get("sec-fetch-site")):
            await _send_json(send, 403, "không nhận request từ trang web khác (Origin / Referer không hợp lệ)")
            return
        cors: list[tuple[bytes, bytes]] = []
        if ext:
            cors = [(b"access-control-allow-origin", origin.encode("latin-1")), (b"vary", b"Origin"),
                    (b"access-control-allow-methods", _CORS_METHODS),
                    (b"access-control-allow-headers", b"Content-Type"),
                    (b"access-control-max-age", b"600")]
        if scope["method"] == "OPTIONS":
            if headers.get("access-control-request-private-network") == "true" and ext:
                cors.append((b"access-control-allow-private-network", b"true"))
            await send({"type": "http.response.start", "status": 204, "headers": cors})
            await send({"type": "http.response.body", "body": b""})
            return
        if not cors:
            await self.app(scope, receive, send)
            return

        async def send_with_cors(msg):
            if msg["type"] == "http.response.start":
                msg = dict(msg)
                msg["headers"] = [h for h in msg.get("headers", []) if h[0].lower() != b"vary"] + cors
            await send(msg)

        await self.app(scope, receive, send_with_cors)


_WARM = threading.Event()


def _warm_up() -> None:
    """Chạy nền sau khi server đã nhận request: nạp model OCR (RapidOCR det / rec / cls + model Hàn),
    làm nóng Tesseract, dữ liệu Hán-Việt, preset glossary, OpenCC. Request đầu tiên khỏi trả giá nạp.
    /api/meta báo `warm: true` khi xong. Lỗi từng bước bị bỏ qua (chỉ là tối ưu)."""
    steps = (
        lambda: importlib.import_module("app.ocr").warm_up(),
        lambda: hanviet.to_hanviet("萧炎看着天空，林动说道。"),
        lambda: (_translator._surnames(), _translator._stoplist()),
        lambda: [glossary.load_base(lang) for lang in ("zh", "ja", "ko")],
        lambda: importlib.import_module("opencc").OpenCC("t2s").convert("體"),
    )
    for step in steps:
        try:
            step()
        except Exception as e:  # pragma: no cover
            log.info("warm-up bước lỗi: %s", e)
    _WARM.set()


@asynccontextmanager
async def _lifespan(_: FastAPI):
    if not TESTING:
        threading.Thread(target=_warm_up, name="warm-up", daemon=True).start()
    yield


app = FastAPI(title="TranslaterArtSup", version=__version__, docs_url="/api/docs", redoc_url=None,
              openapi_url="/api/openapi.json", lifespan=_lifespan)
# add_middleware: thêm sau = bọc ngoài. Thứ tự chạy: TrustedHost -> OriginGuard -> BodyLimit -> route.
app.add_middleware(_BodyLimit)
app.add_middleware(_OriginGuard)
app.add_middleware(TrustedHostMiddleware,
                   allowed_hosts=[*LOCAL_HOSTS, *(["testserver"] if TESTING else [])])


# ---------------------------------------------------------------- lỗi -> HTTP

def _json_error(status: int, detail: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"detail": detail})


@app.exception_handler(RequestValidationError)
async def _validation_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
    msgs = []
    for err in exc.errors():
        loc = ".".join(str(x) for x in err.get("loc", []) if x not in ("body", "query", "form"))
        msgs.append(f"{loc}: {err.get('msg')}" if loc else str(err.get("msg")))
    return _json_error(400, "; ".join(msgs) or "dữ liệu gửi lên không hợp lệ")


@app.exception_handler(ValueError)
async def _value_handler(_: Request, exc: ValueError) -> JSONResponse:
    return _json_error(400, str(exc) or "dữ liệu không hợp lệ")


@app.exception_handler(EngineError)
async def _engine_handler(_: Request, exc: EngineError) -> JSONResponse:
    return _json_error(502, str(exc) or "engine dịch lỗi")


@app.exception_handler(httpx.HTTPError)
async def _httpx_handler(_: Request, exc: httpx.HTTPError) -> JSONResponse:
    return _json_error(502, f"lỗi mạng: {type(exc).__name__}")


try:  # FetchError của netsafe (lỗi tải site / ảnh) -> 502
    from app.netsafe import FetchError as _FetchError

    @app.exception_handler(_FetchError)
    async def _fetch_handler(_: Request, exc: Exception) -> JSONResponse:
        return _json_error(502, str(exc) or "không tải được trang")
except Exception:  # pragma: no cover - netsafe chưa có
    _FetchError = None  # type: ignore[assignment]


def _module(name: str) -> ModuleType:
    try:
        return importlib.import_module(f"app.{name}")
    except Exception as e:  # ImportError, SyntaxError...
        log.error("không import được app.%s: %s", name, e)
        raise HTTPException(status_code=503, detail=f"chức năng chưa sẵn sàng (app.{name}: {type(e).__name__})")


# ---------------------------------------------------------------- translator (tương thích ngược)

def _accepts(fn: Callable, name: str) -> bool:
    try:
        params = inspect.signature(fn).parameters
    except (TypeError, ValueError):
        return False
    return name in params or any(p.kind is inspect.Parameter.VAR_KEYWORD for p in params.values())


def _opt_kwargs(fn: Callable, **opts: Any) -> dict[str, Any]:
    """Chỉ truyền tham số tuỳ chọn mà translator hiện tại nhận (agent khác có thể thêm sau)."""
    return {k: v for k, v in opts.items() if _accepts(fn, k)}


async def _translate_text(text: str, source: str, target: str, engine: str, gl, **opts):
    fn = _translator.translate_text
    return await fn(text, source, target, engine, gl, **_opt_kwargs(fn, **opts))


async def _translate_items(items: list[str], source: str, target: str, engine: str, gl,
                           **opts) -> tuple[list[str], str, str, list[str]]:
    """Dịch danh sách đoạn, trả (bản dịch cùng độ dài, engine đã dùng, ngôn ngữ nhận diện, cờ QA).

    translate_paragraphs có `stats` -> dùng. Không thì dàn phẳng các dòng, gọi translate_text một lần
    (cùng số lời gọi engine như translate_paragraphs, có thêm engine / flags), rồi cắt lại theo đoạn.
    """
    if not items:
        return [], engine, source, []
    fn = _translator.translate_paragraphs
    if _accepts(fn, "stats"):
        stats: dict[str, Any] = {}
        out = await fn(items, source, target, engine, gl, stats=stats, **_opt_kwargs(fn, **opts))
        return (list(out), str(stats.get("engine") or engine), str(stats.get("detected") or source),
                list(stats.get("flags") or []))
    flat: list[str] = []
    spans: list[tuple[int, int]] = []
    for p in items:
        sub = (p or "").replace("\r\n", "\n").replace("\r", "\n").split("\n")
        spans.append((len(flat), len(sub)))
        flat.extend(sub)
    res = await _translate_text("\n".join(flat), source, target, engine, gl, **opts)
    lines = res.translation.split("\n")
    if len(lines) != len(flat):  # không nên xảy ra; giữ đúng hợp đồng độ dài
        out = await fn(items, source, target, engine, gl, **_opt_kwargs(fn, **opts))
        return list(out), res.engine, res.detected, list(res.flags)
    return ["\n".join(lines[s:s + n]) for s, n in spans], res.engine, res.detected, list(res.flags)


def _merge_engine(a: str, b: str) -> str:
    seen: list[str] = []
    for part in (a + "+" + b).split("+"):
        if part and part not in seen:
            seen.append(part)
    return "+".join(seen)


# ---------------------------------------------------------------- validate

def _check_langs(source: str, target: str) -> None:
    if source not in LANGS:
        raise ValueError(f"ngôn ngữ nguồn không hỗ trợ: {source}")
    if target not in LANGS or target == "auto":
        raise ValueError(f"ngôn ngữ đích không hỗ trợ: {target}")


def _check_engine(engine: str) -> None:
    if engine not in ENGINES:
        raise ValueError(f"engine không tồn tại: {engine}")


async def _load_glossary(slug: str | None) -> dict[str, str] | None:
    if slug is None or not slug.strip():
        return None
    s = glossary.safe_slug(slug)
    return await run_in_threadpool(glossary.load, s)


# ---------------------------------------------------------------- models

class TranslateReq(BaseModel):
    text: str = Field(max_length=MAX_TEXT_CHARS)
    source: str = "auto"
    target: str = "vi"
    engine: str = "google"
    glossary_slug: str | None = None
    glossary: str | None = None  # bí danh cũ của glossary_slug
    auto_names: bool = True


class BatchReq(BaseModel):
    texts: list[str] = Field(max_length=MAX_BATCH_ITEMS)
    source: str = "auto"
    target: str = "vi"
    engine: str = "google"
    glossary_slug: str | None = None
    auto_names: bool = True


class UrlReq(BaseModel):
    url: str = Field(min_length=1, max_length=4096)


class NovelTranslateReq(UrlReq):
    source: str = "auto"
    target: str = "vi"
    engine: str = "google"
    glossary_slug: str | None = None
    auto_names: bool = True


class GlossaryEntryReq(BaseModel):
    src: str = Field(min_length=1, max_length=glossary.MAX_SRC)
    dst: str = Field(min_length=1, max_length=glossary.MAX_DST)


# ---------------------------------------------------------------- routes

@app.get("/api/meta")
async def meta() -> dict:
    try:
        ocr = _module("ocr")
        ocr_info = await run_in_threadpool(ocr.available_backends)
    except Exception:
        ocr_info = {"rapidocr": False, "tesseract": False}
    return {
        "langs": [{"code": k, "name": v} for k, v in LANGS.items()],
        "engines": engine_list(),
        "ocr": ocr_info,
        "warm": _WARM.is_set(),
        "version": __version__,
    }


@app.post("/api/translate")
async def api_translate(req: TranslateReq) -> dict:
    _check_langs(req.source, req.target)
    _check_engine(req.engine)
    gl = await _load_glossary(req.glossary_slug or req.glossary)
    res = await _translate_text(req.text, req.source, req.target, req.engine, gl, auto_names=req.auto_names)
    return {"translation": res.translation, "engine": res.engine, "detected": res.detected, "flags": res.flags}


@app.post("/api/translate/batch")
async def api_translate_batch(req: BatchReq) -> dict:
    """Nhiều đoạn một lần (extension trình duyệt dịch cả trang). len(translations) == len(texts)."""
    _check_langs(req.source, req.target)
    _check_engine(req.engine)
    total = sum(len(t) for t in req.texts)
    if total > MAX_BATCH_CHARS:
        raise ValueError(f"tổng độ dài quá lớn: {total} ký tự (tối đa {MAX_BATCH_CHARS})")
    gl = await _load_glossary(req.glossary_slug)
    out, eng, det, flags = await _translate_items(list(req.texts), req.source, req.target, req.engine, gl,
                                                  auto_names=req.auto_names)
    if len(out) != len(req.texts):  # hợp đồng: luôn cùng độ dài
        out = (list(out) + [""] * len(req.texts))[:len(req.texts)]
    # mục CJK / Hangul còn nguyên văn nguồn (engine lỗi / nhận diện sai): client không được cache bản "dịch" này
    tb = _base_lang(req.target)
    untranslated = [i for i, (a, b) in enumerate(zip(req.texts, out))
                    if _translator.still_source(a, b) and _base_lang(detect_lang(a)) != tb]
    if untranslated and "untranslated" not in flags:
        flags = list(flags) + ["untranslated"]
    return {"translations": out, "engine": eng, "detected": det, "flags": flags, "untranslated": untranslated}


@app.post("/api/novel/fetch")
async def novel_fetch(req: UrlReq) -> dict:
    novel = _module("novel")
    chapter = await novel.fetch_chapter(req.url.strip())
    return asdict(chapter)


@app.post("/api/novel/translate")
async def novel_translate(req: NovelTranslateReq) -> dict:
    _check_langs(req.source, req.target)
    _check_engine(req.engine)
    gl = await _load_glossary(req.glossary_slug)
    novel = _module("novel")
    chapter = await novel.fetch_chapter(req.url.strip())
    items = [chapter.title or ""] + list(chapter.paragraphs)
    out, eng, det, flags = await _translate_items(items, req.source, req.target, req.engine, gl,
                                                  auto_names=req.auto_names)
    data = asdict(chapter)
    data["title_translation"] = out[0]
    data["translations"] = out[1:]
    data["engine"] = eng
    data["detected"] = det
    data["flags"] = flags
    return data


async def _read_image(file: UploadFile | None, image_url: str | None, referer: str | None) -> bytes:
    if file is not None and (file.filename or file.size):
        data = await file.read(MAX_IMAGE_BYTES + 1)
        if len(data) > MAX_IMAGE_BYTES:
            raise ValueError("ảnh quá lớn (tối đa 20 MB)")
        if not data:
            raise ValueError("file ảnh rỗng")
        return data
    if image_url and image_url.strip():
        comic = _module("comic")
        data, _ = await comic.fetch_image(image_url.strip(), (referer or "").strip() or None)
        return data
    raise ValueError("cần gửi `file` hoặc `image_url`")


def _check_ocr_lang(lang: str) -> None:
    if lang not in OCR_LANGS:
        raise ValueError(f"ngôn ngữ OCR không hỗ trợ: {lang} (chọn {', '.join(sorted(OCR_LANGS))})")


@app.post("/api/ocr")
async def api_ocr(file: UploadFile | None = File(None), image_url: str | None = Form(None),
                  referer: str | None = Form(None), lang: str = Form("auto")) -> dict:
    _check_ocr_lang(lang)
    ocr = _module("ocr")
    data = await _read_image(file, image_url, referer)
    blocks, width, height = await run_in_threadpool(ocr.ocr_image, data, lang)
    return {"width": width, "height": height, "blocks": [asdict(b) for b in blocks]}


_SENT_END = tuple("。！？!?」』】）)…‥〜~♪.")
# Đuôi câu tiếng Nhật gần như chắc chắn kết câu -> chèn "。". Không gồm "か" / "な" / "の" (hay đứng
# giữa câu: 誰か・静かな・私の), đo trên Microsoft 2026-11-29: "誰か。いるのか" dịch sai, "誰か、いるのか" đúng.
_JA_FINALS = ("よ", "ね", "ぞ", "ぜ", "わ", "だ", "です", "ます", "ました", "でした", "ません", "でしょう")


def _block_text_for_mt(text: str, lang: str) -> str:
    """Ghép các dòng / cột của một khối OCR thành một đoạn trước khi dịch.

    ocr.py đặt "\\n" sau dấu kết câu và giữa các cột chữ dọc (E2E F3). Ghép:
    - dòng trước đã có dấu kết câu -> nối liền ("" với CJK, " " với chữ Latin);
    - ja: dòng trước kết bằng đuôi câu (よ/ね/です/ます…) -> "。", còn lại "、" (ranh giới cụm từ —
      "、" không làm hỏng câu bị ngắt cột, mà vẫn tách được câu không có dấu);
    - zh: nối liền (chữ Hán ngắt cột tuỳ ý, chèn dấu dễ cắt đôi từ: "北，京");
    - ngôn ngữ khác: " ".
    """
    lines = [ln.strip() for ln in (text or "").splitlines() if ln.strip()]
    if not lines:
        return ""
    code = lang if lang != "auto" else detect_lang(" ".join(lines))
    if code not in NO_SPACE_LANGS:
        return " ".join(lines)
    out = lines[0]
    for prev, cur in zip(lines, lines[1:]):
        if prev.endswith(_SENT_END) or code != "ja":
            sep = ""
        elif prev.endswith(_JA_FINALS):
            sep = "。"
        else:
            sep = "、"
        out += sep + cur
    return out


@app.post("/api/comic/translate")
async def comic_translate(file: UploadFile | None = File(None), image_url: str | None = Form(None),
                          referer: str | None = Form(None), lang: str = Form("auto"),
                          target: str = Form("vi"), engine: str = Form("google"),
                          glossary_slug: str | None = Form(None), auto_names: bool = Form(True)) -> dict:
    _check_ocr_lang(lang)
    _check_langs(lang, target)
    _check_engine(engine)
    gl = await _load_glossary(glossary_slug)
    ocr = _module("ocr")
    data = await _read_image(file, image_url, referer)
    blocks, width, height = await run_in_threadpool(ocr.ocr_image, data, lang)
    texts = [_block_text_for_mt(b.text, lang) for b in blocks]
    translations = [""] * len(texts)
    used_engine, detected, flags = engine, lang, []
    if texts:
        # auto: ảnh chụp màn hình thường lẫn chữ giao diện (Anh) với nội dung (Nhật / Trung) -> dịch theo
        # từng nhóm ngôn ngữ của khối, để engine không "nhận diện" cả lô theo ngôn ngữ chiếm đa số.
        groups: dict[str, list[int]] = {}
        for i, t in enumerate(texts):
            groups.setdefault(detect_lang(t) if lang == "auto" and t else lang, []).append(i)
        used_engine = ""
        for src, idx in groups.items():
            out, eng, det, fl = await _translate_items([texts[i] for i in idx], src, target, engine, gl,
                                                       auto_names=auto_names)
            for i, t in zip(idx, out):
                translations[i] = t
            used_engine = _merge_engine(used_engine, eng)
            flags += [f for f in fl if f not in flags]
        if len(groups) == 1:
            detected = det
        else:
            detected = "auto"
    out_blocks = []
    for b, t in zip(blocks, translations):
        d = asdict(b)
        d["translation"] = t
        out_blocks.append(d)
    return {"width": width, "height": height, "blocks": out_blocks, "engine": used_engine or engine,
            "detected": detected, "flags": flags}


@app.get("/api/glossary")
async def glossary_list() -> dict:
    return {"glossaries": await run_in_threadpool(glossary.list_glossaries)}


@app.get("/api/glossary/{slug}")
async def glossary_get(slug: str) -> dict:
    s = glossary.safe_slug(slug)
    return {"slug": s, "entries": await run_in_threadpool(glossary.load, s)}


@app.post("/api/glossary/{slug}")
async def glossary_add(slug: str, req: GlossaryEntryReq) -> dict:
    s = glossary.safe_slug(slug)
    return {"slug": s, "entries": await run_in_threadpool(glossary.save_entry, s, req.src, req.dst)}


@app.delete("/api/glossary/{slug}")
async def glossary_delete(slug: str, src: str = Query(..., min_length=1, max_length=glossary.MAX_SRC)) -> dict:
    s = glossary.safe_slug(slug)
    return {"slug": s, "entries": await run_in_threadpool(glossary.delete_entry, s, src)}


@app.get("/api/hanviet")
async def api_hanviet(text: str = Query("", max_length=MAX_HANVIET_CHARS)) -> dict:
    return {"text": text, "hanviet": await run_in_threadpool(hanviet.to_hanviet, text)}


# ---------------------------------------------------------------- web tĩnh (đăng ký SAU route API)

_PLACEHOLDER = """<!doctype html><html lang="vi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>TranslaterArtSup</title></head>
<body style="font-family:system-ui,sans-serif;max-width:40rem;margin:3rem auto;padding:0 1rem">
<h1>TranslaterArtSup</h1><p>Backend đang chạy, nhưng chưa có giao diện <code>web/index.html</code>.</p>
<p>API: <a href="/api/meta">/api/meta</a> · tài liệu: <a href="/api/docs">/api/docs</a></p></body></html>"""


@app.get("/", include_in_schema=False)
async def index() -> Response:
    page = config.WEB_DIR / "index.html"
    if page.is_file():
        return FileResponse(page, media_type="text/html; charset=utf-8")
    return HTMLResponse(_PLACEHOLDER)


@app.api_route("/api/{rest:path}", methods=["GET", "POST", "DELETE", "PUT", "PATCH"], include_in_schema=False)
async def api_not_found(rest: str) -> JSONResponse:
    return _json_error(404, f"không có endpoint /api/{rest}")


app.mount("/", StaticFiles(directory=str(config.WEB_DIR), html=True, check_dir=False), name="web")


if __name__ == "__main__":  # python -m app.main
    import uvicorn

    logging.basicConfig(level=logging.INFO)
    uvicorn.run(app, host="127.0.0.1", port=config.settings.port)
