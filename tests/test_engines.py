"""Engine microsoft / google (cooldown) / mymemory — mock HTTP, cộng test mạng thật (pytest -m network)."""
import asyncio
import json
import time

import httpx
import pytest

from app import engines
from app.engines import EngineError
from app.engines import google as google_mod
from app.engines import microsoft as ms_mod
from app.engines import mymemory as mm_mod

_REAL_ASYNC_CLIENT = httpx.AsyncClient


def run(coro):
    return asyncio.run(coro)


def _mock(monkeypatch, module, handler):
    def factory(*a, **kw):
        kw["transport"] = httpx.MockTransport(handler)
        return _REAL_ASYNC_CLIENT(*a, **kw)

    monkeypatch.setattr(module.httpx, "AsyncClient", factory)


# ---------------------------------------------------------------- registry
def test_registry_and_fallback_order():
    assert engines.FALLBACK_ORDER == ["google", "microsoft", "mymemory"]
    assert "microsoft" in engines.ENGINES      # (conftest thay bằng engine offline trong test thường)
    info = ms_mod.MicrosoftEngine().info()
    assert info == {"name": "microsoft", "label": "Microsoft (Edge, miễn phí)", "available": True,
                    "needs_key": False}


# ---------------------------------------------------------------- microsoft
def test_ms_code_mapping():
    assert ms_mod.to_ms_code("zh-CN") == "zh-Hans"
    assert ms_mod.to_ms_code("zh-TW") == "zh-Hant"
    assert ms_mod.to_ms_code("ja") == "ja" and ms_mod.to_ms_code("vi") == "vi"
    assert ms_mod.to_ms_code("auto") == ""
    assert ms_mod.from_ms_code("zh-Hans") == "zh-CN" and ms_mod.from_ms_code("zh-Hant") == "zh-TW"
    assert ms_mod.from_ms_code("ja") == "ja" and ms_mod.from_ms_code(None) is None


def test_ms_translate_edge_endpoint_auto(monkeypatch):
    seen = []

    def handler(req: httpx.Request):
        seen.append(req)
        body = json.loads(req.content)
        return httpx.Response(200, json=[{"detectedLanguage": {"language": "zh-Hans", "score": 1.0},
                                          "translations": [{"text": f"VI:{t}", "to": "vi"}]} for t in body])

    _mock(monkeypatch, ms_mod, handler)
    eng = ms_mod.MicrosoftEngine()
    assert run(eng.translate_detect("他笑了笑。\n没有说话。", "auto", "vi")) == ("VI:他笑了笑。\n没有说话。", "zh-CN")
    req = seen[0]
    assert str(req.url).startswith(ms_mod.EDGE_URL)
    assert req.url.params["from"] == "" and req.url.params["to"] == "vi"
    assert "Edg/" in req.headers["user-agent"]


def test_ms_long_text_split_and_batched(monkeypatch):
    calls = []

    def handler(req):
        body = json.loads(req.content)
        calls.append(body)
        return httpx.Response(200, json=[{"translations": [{"text": f"<{len(t.strip())}>"}]} for t in body])

    _mock(monkeypatch, ms_mod, handler)
    para = ("一" * 99 + "。") * 100          # 10 000 ký tự -> 3 mảnh <= 4500
    out = run(ms_mod.MicrosoftEngine().translate_batch([para, "", "短。"], "zh-CN", "vi"))
    assert len(calls) == 1                                   # một request cho cả lô
    assert all(len(t) <= ms_mod.ITEM_CHARS for t in calls[0])
    assert len(calls[0]) == 4                                # 3 mảnh + "短。" (mục rỗng không gửi)
    assert out[1] == ("", None) and out[2][0] == "<2>"
    assert out[0][0] == "".join(f"<{len(t)}>" for t in calls[0][:3])


def test_ms_batches_respect_total_chars(monkeypatch):
    calls = []

    def handler(req):
        body = json.loads(req.content)
        calls.append(sum(map(len, body)))
        return httpx.Response(200, json=[{"translations": [{"text": "x"}]} for _ in body])

    _mock(monkeypatch, ms_mod, handler)
    texts = ["字" * 4000 for _ in range(12)]                 # 48 000 ký tự
    out = run(ms_mod.MicrosoftEngine().translate_batch(texts, "zh-CN", "vi"))
    assert len(out) == 12 and len(calls) >= 3 and max(calls) <= ms_mod.BATCH_CHARS


@pytest.mark.parametrize("resp", [
    httpx.Response(429, text="slow"),
    httpx.Response(400, text="Request exceeds the maximum allowed translation size."),
    httpx.Response(200, text="<html>oops</html>"),
    httpx.Response(200, json={"error": "x"}),
    httpx.Response(200, json=[{"translations": []}]),
])
def test_ms_errors_are_engine_errors(monkeypatch, resp):
    _mock(monkeypatch, ms_mod, lambda req: resp if str(req.url).startswith(ms_mod.EDGE_URL)
          else httpx.Response(404))
    with pytest.raises(EngineError):
        run(ms_mod.MicrosoftEngine().translate("hello", "en", "vi"))


def test_ms_network_error(monkeypatch):
    def boom(req):
        raise httpx.ConnectError("down", request=req)

    _mock(monkeypatch, ms_mod, boom)
    with pytest.raises(EngineError):
        run(ms_mod.MicrosoftEngine().translate("hello", "en", "vi"))


def test_ms_same_language_noop(monkeypatch):
    _mock(monkeypatch, ms_mod, lambda req: (_ for _ in ()).throw(AssertionError("không được gọi mạng")))
    assert run(ms_mod.MicrosoftEngine().translate("Xin chào", "vi", "vi")) == "Xin chào"


# ---------------------------------------------------------------- google cooldown (E2E F1)
def test_google_all_cooling_fails_fast_without_sleep(monkeypatch):
    eng = google_mod.GoogleEngine()
    calls = []

    async def limited(self, client, url, cl, text, sl, tl):
        calls.append(cl)
        raise google_mod._RateLimited("HTTP 429")

    async def no_sleep(*a, **k):
        raise AssertionError("không được ngủ / thử lại")

    monkeypatch.setattr(google_mod.GoogleEngine, "_request", limited)
    monkeypatch.setattr(asyncio, "sleep", no_sleep)
    with pytest.raises(EngineError):
        run(eng.translate_detect("hello", "auto", "vi"))
    assert calls == ["gtx", "dict-chrome-ex"]            # mỗi endpoint đúng một lần
    assert not eng._ordered_endpoints()
    t = time.perf_counter()
    with pytest.raises(EngineError, match="giới hạn"):
        run(eng.translate_detect("hello", "auto", "vi"))
    assert calls == ["gtx", "dict-chrome-ex"]            # đang nguội -> không gọi mạng
    assert time.perf_counter() - t < 0.5


def test_google_cooldown_expires(monkeypatch):
    eng = google_mod.GoogleEngine()
    now = time.monotonic()
    eng._cool_until = {google_mod.ENDPOINTS[0][0]: now - 1, google_mod.ENDPOINTS[1][0]: now + 100}
    assert eng._ordered_endpoints() == [google_mod.ENDPOINTS[0]]


def test_google_302_sorry_is_rate_limit(monkeypatch):
    def handler(req):
        return httpx.Response(302, headers={"location": "https://www.google.com/sorry/index?continue=x"})

    _mock(monkeypatch, google_mod, handler)
    eng = google_mod.GoogleEngine()
    with pytest.raises(EngineError):
        run(eng.translate_detect("hello", "en", "vi"))
    assert not eng._ordered_endpoints()


# ---------------------------------------------------------------- mymemory (CR#18)
@pytest.mark.parametrize("payload", [["a", "b"], "error page", 42, None])
def test_mymemory_non_dict_json_is_engine_error(monkeypatch, payload):
    _mock(monkeypatch, mm_mod, lambda req: httpx.Response(200, json=payload))
    with pytest.raises(EngineError):
        run(mm_mod.MyMemoryEngine().translate("hello", "en", "vi"))


# ---------------------------------------------------------------- mạng thật
LIVE_MS = [
    ("林动缓缓睁开眼睛，望着窗外的明月。", "zh-CN", ["mắt"]),
    ("港に34隻の船が泊まっている。", "ja", ["34"]),
    ("The old wizard raised his staff.", "en", ["gậy"]),
]


@pytest.mark.network
@pytest.mark.parametrize("text,src,expect", LIVE_MS)
def test_microsoft_live(text, src, expect):
    out, det = run(ms_mod.MicrosoftEngine().translate_detect(text, "auto", "vi"))
    assert det == src
    for w in expect:
        assert w in out.lower() or w in out, out
