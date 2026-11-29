"""T9: ghim IP (DNS rebinding), hạn tổng, middleware Origin/CORS/giới hạn body, /api/translate/batch,
ảnh bom giải nén, ghép cột OCR, giải mã Latin-1 sai, link mục lục."""
import asyncio
import io
import os
import subprocess
import sys
from pathlib import Path

import httpcore
import httpx
import pytest
from fastapi.testclient import TestClient
from PIL import Image
from starlette.applications import Starlette
from starlette.requests import Request
from starlette.responses import JSONResponse
from starlette.routing import Route

from app import cache, glossary, main, netsafe, novel, ocr
from app import translator as tr
from app.engines import ENGINES, Engine
from app.netsafe import FetchError, fetch_bytes

ROOT = Path(__file__).resolve().parent.parent
FIX = Path(__file__).parent / "fixtures"
_REAL_ASYNC_CLIENT = httpx.AsyncClient


def run(coro):
    return asyncio.run(coro)


# ================================================================ netsafe: ghim IP (CR#2)
def _recording_connect(connected: list):
    """connect_tcp thay cho backend mặc định: ghi lại IP được kết nối rồi ngắt (không ra mạng)."""

    async def connect_tcp(self, host, port, timeout=None, local_address=None, socket_options=None):
        connected.append((host, port))
        raise httpcore.ConnectError("test: không kết nối thật")

    return connect_tcp


def test_connection_pinned_to_checked_ip(monkeypatch):
    """DNS lần 1 trả IP công khai, lần 2 trả 127.0.0.1: kết nối phải dùng IP lần 1, không phân giải lại."""
    answers = iter([["93.184.215.14"], ["127.0.0.1"], ["127.0.0.1"]])
    lookups = []

    def resolve(host, port):
        lookups.append(host)
        return next(answers)

    connected = []
    monkeypatch.setattr(netsafe, "_resolve", resolve)
    from httpcore._backends.auto import AutoBackend
    monkeypatch.setattr(AutoBackend, "connect_tcp", _recording_connect(connected))
    with pytest.raises(FetchError):
        run(fetch_bytes("http://rebind.example/x"))
    assert connected == [("93.184.215.14", 80)]
    assert lookups == ["rebind.example"]


def test_pinned_backend_resolves_and_blocks_private_when_not_pinned(monkeypatch):
    monkeypatch.setattr(netsafe, "_resolve", lambda host, port: ["10.0.0.7"])
    calls = []

    class Inner(httpcore.AsyncNetworkBackend):
        async def connect_tcp(self, *a, **k):
            calls.append(a)
            raise AssertionError("không được kết nối")

    backend = netsafe._PinnedBackend(Inner(), {})
    with pytest.raises(netsafe.BlockedAddressError):
        run(backend.connect_tcp("evil.example", 443))
    with pytest.raises(ValueError):
        run(backend.connect_tcp("127.0.0.1", 80))
    with pytest.raises(ValueError):
        run(backend.connect_unix_socket("/tmp/x"))
    assert calls == []


def test_pinned_transport_hooks_httpcore():
    t = netsafe.pinned_transport({})
    assert isinstance(t._pool._network_backend, netsafe._PinnedBackend)


def test_redirect_to_host_resolving_private_is_blocked(monkeypatch):
    monkeypatch.setattr(netsafe, "_resolve",
                        lambda host, port: ["192.168.1.1"] if host == "router.example" else ["93.184.215.14"])

    def factory(*a, **kw):
        kw["transport"] = httpx.MockTransport(
            lambda req: httpx.Response(302, headers={"location": "http://router.example/admin"}))
        return _REAL_ASYNC_CLIENT(*a, **kw)

    monkeypatch.setattr(netsafe.httpx, "AsyncClient", factory)
    with pytest.raises(ValueError):
        run(fetch_bytes("http://public.example/"))


def test_total_timeout(monkeypatch):
    async def slow(req):
        await asyncio.sleep(2)
        return httpx.Response(200, content=b"late")

    def factory(*a, **kw):
        kw["transport"] = httpx.MockTransport(slow)
        return _REAL_ASYNC_CLIENT(*a, **kw)

    monkeypatch.setattr(netsafe.httpx, "AsyncClient", factory)
    with pytest.raises(FetchError, match="Quá thời gian"):
        run(fetch_bytes("http://93.184.215.14/", total_timeout=0.2))


def test_check_public_url_async_fills_pins(monkeypatch):
    monkeypatch.setattr(netsafe, "_resolve", lambda host, port: ["93.184.215.14"])
    pins = {}
    assert run(netsafe.check_public_url_async("https://Site.Example/a", pins)) == "https://site.example/a"
    assert pins == {("site.example", 443): ["93.184.215.14"]}


@pytest.mark.network
def test_live_https_through_pinned_transport():
    res = run(fetch_bytes("https://example.com/"))   # SNI + kiểm chứng chỉ theo tên miền
    assert res.status == 200 and b"Example Domain" in res.content


# ================================================================ main: client + fake engine
class RecEngine(Engine):
    def __init__(self, name):
        self.name = name
        self.label = name
        self.max_chars = 2000
        self.calls = []

    async def translate(self, text, source, target):
        self.calls.append((source, text))
        return "\n".join(f"VI<{ln}>" for ln in text.split("\n"))


@pytest.fixture()
def eng(tmp_path, monkeypatch):
    cache.close()
    monkeypatch.setattr(cache, "DB_PATH", tmp_path / "cache.sqlite")
    monkeypatch.setattr(glossary, "GLOSSARY_DIR", tmp_path / "glossary")
    g = RecEngine("google")
    monkeypatch.setitem(ENGINES, "google", g)
    monkeypatch.setitem(ENGINES, "mymemory", RecEngine("mymemory"))
    yield g
    cache.close()


@pytest.fixture()
def client(eng):
    with TestClient(main.app) as c:
        yield c


@pytest.fixture()
def local_client(eng):
    with TestClient(main.app, base_url="http://127.0.0.1:8765") as c:
        yield c


# ---------------------------------------------------------------- Origin / CORS (CR#8 + extension)
EXT = "chrome-extension://abcdefghijklmnopabcdefghijklmnop"


def test_evil_origin_blocked(client):
    r = client.post("/api/translate", json={"text": "x"}, headers={"Origin": "https://evil.com"})
    assert r.status_code == 403
    r = client.post("/api/ocr", data={"lang": "auto", "image_url": "https://x.example/a.png"},
                    headers={"Origin": "http://evil.example"})
    assert r.status_code == 403
    r = client.options("/api/translate", headers={"Origin": "https://evil.com",
                                                  "Access-Control-Request-Method": "POST"})
    assert r.status_code == 403 and "access-control-allow-origin" not in r.headers


def test_cross_site_get_blocked(client):
    r = client.get("/api/hanviet", params={"text": "x"},
                   headers={"Sec-Fetch-Site": "cross-site", "Referer": "https://evil.com/page"})
    assert r.status_code == 403


def test_null_origin_and_foreign_referer_blocked(client):
    assert client.post("/api/translate", json={"text": "x"}, headers={"Origin": "null"}).status_code == 403
    r = client.post("/api/translate", json={"text": "x"}, headers={"Referer": "https://evil.com/a"})
    assert r.status_code == 403


def test_same_origin_and_no_origin_allowed(local_client):
    r = local_client.post("/api/translate", json={"text": "林动", "source": "zh-CN"},
                          headers={"Origin": "http://127.0.0.1:8765", "Sec-Fetch-Site": "same-origin"})
    assert r.status_code == 200, r.text
    assert local_client.post("/api/translate", json={"text": "x"}).status_code == 200
    # localhost:khác cổng không phải cùng gốc
    r = local_client.post("/api/translate", json={"text": "x"}, headers={"Origin": "http://127.0.0.1:3000"})
    assert r.status_code == 403


def test_extension_preflight_and_cors(client):
    r = client.options("/api/translate/batch", headers={
        "Origin": EXT, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type",
        "Access-Control-Request-Private-Network": "true"})
    assert r.status_code == 204
    assert r.headers["access-control-allow-origin"] == EXT
    assert "POST" in r.headers["access-control-allow-methods"]
    assert "Content-Type" in r.headers["access-control-allow-headers"]
    assert r.headers["access-control-allow-private-network"] == "true"
    r = client.post("/api/translate", json={"text": "hello", "source": "en"},
                    headers={"Origin": EXT, "Sec-Fetch-Site": "cross-site"})
    assert r.status_code == 200 and r.headers["access-control-allow-origin"] == EXT
    r = client.post("/api/translate", json={"text": "hello"}, headers={"Origin": "moz-extension://1234-5678"})
    assert r.status_code == 200 and r.headers["access-control-allow-origin"] == "moz-extension://1234-5678"


def test_origin_policy_unit():
    allow = main.origin_allowed
    assert allow(None, None, "127.0.0.1:8765", None)
    assert allow("http://localhost:8765", None, "localhost:8765", "same-origin")
    assert not allow("http://localhost:8765", None, "127.0.0.1:8765", None)
    assert not allow("https://127.0.0.1.nip.io:8765", None, "127.0.0.1:8765", None)
    assert allow(EXT, None, "127.0.0.1:8765", "cross-site")
    assert not allow(None, None, "127.0.0.1:8765", "cross-site")
    assert allow(None, "http://127.0.0.1:8765/#comic", "127.0.0.1:8765", None)


def test_testserver_host_only_when_testing():
    code = ("from app.main import app; from starlette.middleware.trustedhost import TrustedHostMiddleware;"
            "m=[x for x in app.user_middleware if x.cls is TrustedHostMiddleware][0];"
            "print('testserver' in m.kwargs['allowed_hosts'])")
    env = {k: v for k, v in os.environ.items() if k != "TAS_TESTING"}
    out = subprocess.run([sys.executable, "-c", code], cwd=ROOT, env=env, capture_output=True, text=True,
                         timeout=120)
    assert out.stdout.strip() == "False", out.stderr


# ---------------------------------------------------------------- giới hạn body (CR#7)
def _echo_app(limit):
    async def echo(request: Request):
        body = await request.body()
        return JSONResponse({"n": len(body)})

    return TestClient(main._BodyLimit(Starlette(routes=[Route("/", echo, methods=["POST"])]), limit=limit))


def test_body_limit_content_length_and_stream():
    c = _echo_app(100)
    assert c.post("/", content=b"x" * 100).json() == {"n": 100}
    assert c.post("/", content=b"x" * 101).status_code == 413

    def gen():
        for _ in range(10):
            yield b"y" * 50          # không khai Content-Length (chunked)

    r = c.post("/", content=gen())
    assert r.status_code == 413 and "quá lớn" in r.json()["detail"]


def test_upload_over_limit_rejected(client, monkeypatch):
    big = b"\x00" * (main.MAX_REQUEST_BYTES + 10)
    r = client.post("/api/ocr", files={"file": ("a.png", big, "image/png")}, data={"lang": "auto"})
    assert r.status_code == 413


# ---------------------------------------------------------------- /api/translate/batch
def test_batch_same_length(client, eng):
    texts = ["林动", "", "第一行\n第二行", "  ", "萧炎"]
    r = client.post("/api/translate/batch", json={"texts": texts, "source": "zh-CN"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert len(body["translations"]) == len(texts)
    assert body["translations"][0] == "VI<林动>" and body["translations"][2] == "VI<第一行>\nVI<第二行>"
    assert body["translations"][1] == "" and body["engine"] == "google" and body["detected"] == "zh-CN"
    assert isinstance(body["flags"], list)
    assert client.post("/api/translate/batch", json={"texts": []}).json()["translations"] == []


def test_batch_limits(client):
    assert client.post("/api/translate/batch", json={"texts": ["a"] * 501}).status_code == 400
    assert client.post("/api/translate/batch", json={"texts": ["a" * 30_000, "b" * 30_000]}).status_code == 400
    assert client.post("/api/translate/batch", json={"texts": "abc"}).status_code == 400


# ---------------------------------------------------------------- auto_names / engine + flags
def test_auto_names_passed_only_when_supported(client, monkeypatch):
    seen = {}
    real = tr.translate_text

    async def with_flag(text, source="auto", target="vi", engine="google", glossary=None, *, auto_names=True):
        seen["auto_names"] = auto_names
        return await real(text, source, target, engine, glossary)

    monkeypatch.setattr(tr, "translate_text", with_flag)
    assert client.post("/api/translate", json={"text": "x", "auto_names": False}).status_code == 200
    assert seen == {"auto_names": False}

    async def without(text, source="auto", target="vi", engine="google", glossary=None):
        return await real(text, source, target, engine, glossary)

    monkeypatch.setattr(tr, "translate_text", without)
    assert client.post("/api/translate", json={"text": "x", "auto_names": True}).status_code == 200


def test_novel_translate_has_engine_and_flags(client, monkeypatch):
    async def fake_fetch(url):
        return novel.Chapter(url=url, title="第一章", paragraphs=["林动来了", "萧炎"], next_url=None,
                             prev_url=None, lang_guess="zh-CN", site="generic")

    monkeypatch.setattr(novel, "fetch_chapter", fake_fetch)
    r = client.post("/api/novel/translate", json={"url": "https://x.example/1", "source": "zh-CN"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["title_translation"] == "VI<第一章>" and body["translations"] == ["VI<林动来了>", "VI<萧炎>"]
    assert body["engine"] == "google" and isinstance(body["flags"], list)


def test_novel_translate_reports_fallback(client, monkeypatch):
    from app.engines import EngineError

    class Down(Engine):
        name = label = "google"

        async def translate(self, text, source, target):
            raise EngineError("429")

    monkeypatch.setitem(ENGINES, "google", Down())

    async def fake_fetch(url):
        return novel.Chapter(url=url, title="T", paragraphs=["a"], next_url=None, prev_url=None,
                             lang_guess="en", site="generic")

    monkeypatch.setattr(novel, "fetch_chapter", fake_fetch)
    body = client.post("/api/novel/translate", json={"url": "https://x.example/1", "source": "en"}).json()
    assert body["engine"] == "mymemory" and "fallback" in body["flags"]


# ---------------------------------------------------------------- comic: ghép khối + tách ngôn ngữ (F3)
@pytest.mark.parametrize("text,lang,expected", [
    ("どこへ行くの\n待ってよ!", "ja", "どこへ行くの、待ってよ!"),
    ("明日は雨らしいよ\n傘を持って行こう\nそうだね", "ja", "明日は雨らしいよ。傘を持って行こう、そうだね"),
    ("今日はいい天気ですね。\n散歩に行きましょう。", "ja", "今日はいい天気ですね。散歩に行きましょう。"),
    ("彼は静かに\n笑った", "auto", "彼は静かに、笑った"),
    ("你終於來了\n我等你很久", "zh-TW", "你終於來了我等你很久"),
    ("I DON'T\nKNOW", "en", "I DON'T KNOW"),
    ("", "ja", ""),
])
def test_block_text_for_mt(text, lang, expected):
    assert main._block_text_for_mt(text, lang) == expected


def test_comic_auto_translates_per_language_group(client, eng, monkeypatch):
    def fake_ocr(data, lang="auto"):
        return [ocr.TextBlock([0, 0, 10, 10], "Home Library Settings", False, 0.9),
                ocr.TextBlock([0, 20, 10, 10], "どこへ行くの\n待ってよ!", True, 0.9)], 100, 100

    monkeypatch.setattr(ocr, "ocr_image", fake_ocr)
    r = client.post("/api/comic/translate", files={"file": ("a.png", b"PNG", "image/png")},
                    data={"lang": "auto", "target": "vi"})
    assert r.status_code == 200, r.text
    blocks = r.json()["blocks"]
    assert blocks[0]["translation"] == "VI<Home Library Settings>"
    assert "どこへ行くの" in blocks[1]["translation"]
    sources = sorted({s for s, _ in eng.calls})
    assert sources == ["en", "ja"]                        # mỗi nhóm ngôn ngữ một lượt, nguồn rõ ràng


# ================================================================ OCR: bom giải nén (CR#1)
def _png(size, mode="1"):
    buf = io.BytesIO()
    Image.new(mode, size).save(buf, "PNG", optimize=False)
    return buf.getvalue()


def test_decompression_bomb_rejected_before_decode():
    data = _png((7000, 7000))                 # 49 MP, vài trăm KB
    assert len(data) < 2_000_000
    with pytest.raises(ValueError, match="quá lớn"):
        ocr._load_image(data)
    with pytest.raises(ValueError):
        ocr.ocr_image(data, "auto")


def test_bomb_via_api_is_400(client):
    r = client.post("/api/ocr", files={"file": ("bomb.png", _png((7000, 7000)), "image/png")},
                    data={"lang": "auto"})
    assert r.status_code in (400, 503)


def test_truncated_huge_header_rejected():
    data = _png((9000, 9000))[:200]             # chỉ còn header
    with pytest.raises(ValueError):
        ocr._load_image(data)


def test_load_image_downscales_and_keeps_original_size():
    buf = io.BytesIO()
    Image.new("P", (3000, 1000)).save(buf, "PNG")
    img, size = ocr._load_image(buf.getvalue())
    assert size == (3000, 1000) and max(img.size) <= ocr.MAX_SIDE and img.mode == "RGB"
    assert Image.MAX_IMAGE_PIXELS == ocr.MAX_PIXELS


# ================================================================ OCR: nối cột (F3)
def test_join_rules():
    assert ocr._join(["どこへ行くの", "待ってよ!"], vertical=True) == "どこへ行くの\n待ってよ!"
    assert ocr._join(["今日は天気。", "散歩"], vertical=False) == "今日は天気。\n散歩"
    assert ocr._join(["駅の前で", "待っています。"], vertical=False) == "駅の前で待っています。"
    assert ocr._join(["WHERE ARE YOU GOING?", "WAIT"], vertical=False) == "WHERE ARE YOU GOING? WAIT"


def _ln(x0, y0, x1, y1, text="字"):
    return ocr._Line(x0, y0, x1, y1, text, 1.0, ocr._orientation(x1 - x0, y1 - y0))


def test_split_far_columns():
    # 3 cột sát nhau (khe 10px) + 1 cột cách 34px nhưng vẫn bị union-find nối -> tách
    cols = [_ln(600, 100, 640, 400), _ln(550, 100, 590, 380), _ln(500, 100, 540, 300), _ln(426, 120, 466, 400)]
    parts = ocr._split_far_columns(cols)
    assert [len(p) for p in parts] == [3, 1]
    # hai cột kề nhau gần như không chồng theo chiều dọc -> tách
    parts = ocr._split_far_columns([_ln(600, 100, 640, 300), _ln(550, 290, 590, 500)])
    assert len(parts) == 2
    # bóng thoại bình thường giữ nguyên
    same = [_ln(600, 100, 640, 400), _ln(550, 100, 590, 300)]
    assert ocr._split_far_columns(same) == [same]


BACKENDS = ocr.available_backends()
needs_both = pytest.mark.skipif(not (BACKENDS["rapidocr"] and BACKENDS["tesseract"]),
                                reason="cần cả RapidOCR và Tesseract")


@needs_both
def test_ja_vertical_columns_separated_by_newline():
    blocks, _, _ = ocr.ocr_image((FIX / "ocr_ja_manga.png").read_bytes(), "ja")
    assert blocks[2].text.split("\n") == ["明日は雨らしいよ", "傘を持って行こう", "そうだね"]
    assert main._block_text_for_mt(blocks[2].text, "ja") == "明日は雨らしいよ。傘を持って行こう、そうだね"


_FONTS = Path(r"C:\Windows\Fonts")


@needs_both
@pytest.mark.skipif(not ((_FONTS / "arial.ttf").is_file() and (_FONTS / "YuGothM.ttc").is_file()),
                    reason="thiếu font Windows")
def test_auto_on_screenshot_with_ui_text():
    from PIL import ImageDraw, ImageFont
    img = Image.new("RGB", (1600, 900), (245, 245, 245))
    d = ImageDraw.Draw(img)
    ui = ImageFont.truetype(str(_FONTS / "arial.ttf"), 22)
    d.rectangle((0, 0, 1600, 50), fill=(40, 40, 60))
    d.text((20, 12), "Home     Library     Settings     Sign in", fill="white", font=ui)
    f = ImageFont.truetype(str(_FONTS / "YuGothM.ttc"), 34)
    for ci, col in enumerate(["どこへ行くの", "待ってよ！"]):
        for ri, ch in enumerate(col):
            d.text((900 - ci * 48, 200 + ri * 38), ch, fill="black", font=f)
    d.text((200, 500), "今日はいい天気ですね。", fill="black", font=f)
    buf = io.BytesIO()
    img.save(buf, "PNG")
    blocks, w, h = ocr.ocr_image(buf.getvalue(), "auto")
    texts = [b.text for b in blocks]
    assert (w, h) == (1600, 900)
    assert any("Settings" in t for t in texts), texts
    assert any("どこへ行く" in t and "待って" in t for t in texts), texts
    assert any("天気" in t for t in texts), texts


# ================================================================ novel (CR#11, CR#12)
def test_gbk_with_wrong_latin1_header():
    raw = (FIX / "novel_piaotia_gbk.html").read_bytes()
    text = novel.decode_html(raw, "text/html; charset=ISO-8859-1")
    assert "灯塔少女" in text
    no_meta = raw.replace(b"charset=gbk", b"").replace(b"charset=GBK", b"")
    assert "灯塔少女" in novel.decode_html(no_meta, "text/html; charset=iso-8859-1")
    assert novel.decode_html("café".encode("cp1252"), "text/html; charset=iso-8859-1") == "café"
    assert novel.decode_html("Tiếng Việt".encode(), "text/html; charset=us-ascii") == "Tiếng Việt"


@pytest.mark.parametrize("link,page,toc", [
    ("https://www.piaotia.com/html/1/1705/index.html", "https://www.piaotia.com/html/1/1705/762992.html", True),
    ("https://www.piaotia.com/html/1/1705/", "https://www.piaotia.com/html/1/1705/762992.html", True),
    ("https://ncode.syosetu.com/n9669bk/", "https://ncode.syosetu.com/n9669bk/2/", True),
    ("https://ncode.syosetu.com/n9669bk/1/", "https://ncode.syosetu.com/n9669bk/2/", False),
    ("https://ncode.syosetu.com/n9669bk/3/", "https://ncode.syosetu.com/n9669bk/2/", False),
    ("https://x.example/", "https://x.example/book/1.html", True),
    ("https://x.example/book/2.html", "https://x.example/book/1.html", False),
    ("https://x.example/read?id=5", "https://x.example/read?id=4", False),
])
def test_looks_like_toc(link, page, toc):
    assert novel.looks_like_toc(link, page) is toc


def test_prev_link_with_toc_text_dropped():
    html = """<html><body><h1>第二章</h1><div id="c">""" + "内容很长。" * 80 + """</div>
    <a href="/book/toc.html">目录</a> <a href="/book/toc.html">上一章</a> <a href="/book/3.html">下一章</a>
    </body></html>"""
    ch = novel.extract_chapter(html, "https://novel.example/book/2.html")
    assert ch.prev_url is None and ch.next_url == "https://novel.example/book/3.html"


# ================================================================ config / run.bat (CR#16, CR#5)
def test_env_port_inline_comment(tmp_path, monkeypatch):
    from app import config
    monkeypatch.delenv("PORT", raising=False)
    env = tmp_path / ".env"
    env.write_text("PORT=9000  # dev\n", encoding="utf-8")
    assert config.load_settings(env).port == 9000
    env.write_text("PORT=9001\t# tab comment\n", encoding="utf-8")
    assert config.load_settings(env).port == 9001
    env.write_text("PORT=abc\n", encoding="utf-8")
    assert config.load_settings(env).port == 8765
    env.write_text("PORT=99999\n", encoding="utf-8")
    assert config.load_settings(env).port == 8765


def test_run_bat_python_version_and_port():
    bat = (ROOT / "run.bat").read_text(encoding="utf-8")
    assert "for %%v in (3.12 3.11 3.10)" in bat and "py -%%v" in bat
    assert "launch_info.py" in bat          # PORT + hash requirements đọc qua scripts/launch_info.py (config.py)
    assert ".req-hash" in bat and "pip install" in bat   # chỉ cài lại khi requirements.txt đổi
    out = subprocess.run([sys.executable, str(ROOT / "scripts" / "launch_info.py")], capture_output=True, text=True,
                         check=True).stdout.split()
    assert len(out[0]) == 40 and out[1].isdigit()
    assert "3.13" in bat                    # cảnh báo / từ chối 3.13+


# ================================================================ các dạng URL vòng qua SSRF (CR review)
BYPASS_FORMS = [
    "http://2130706433/", "http://0x7f.1/", "http://0177.0.0.1/", "http://127.1/", "http://0x7f000001/",
    "http://[::ffff:127.0.0.1]/", "http://[::ffff:7f00:1]/", "http://[::127.0.0.1]/", "http://[::1]:8765/",
    "http://[64:ff9b::7f00:1]/", "http://[64:ff9b::a00:1]/", "http://[2002:7f00:1::]/", "http://[2002:c0a8:101::]/",
    "http://[fe80::1%25eth0]/", "http://0.0.0.0/", "http://0/", "http://[::]/",
    "http://93.184.215.14\\@127.0.0.1/", "http://user@127.0.0.1/", "http://127.0.0.1#@93.184.215.14/",
    "http://93.184.215.14@127.0.0.1/", "http://１２７.０.０.１/", "http://①②⑦.⓪.⓪.①/", "http://127。0。0。1/",
    "http://127.0.0.1.nip.io/", "http://localtest.me/", "http://LOCALHOST/", "http://localhost./",
    "http://a.localhost/", "file:///etc/passwd", "http://169.254.169.254/", "http://[fd00::1]/",
    "http://100.100.100.200/", "http://198.18.0.1/", "http://192.0.0.1/", "http://240.0.0.1/",
    "http://255.255.255.255/",
]


@pytest.mark.parametrize("url", BYPASS_FORMS)
def test_bypass_forms_blocked(url):
    with pytest.raises(ValueError):
        netsafe.check_public_url(url)
    with pytest.raises(ValueError):
        run(netsafe.check_public_url_async(url))
