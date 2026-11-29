import pytest
from fastapi.testclient import TestClient

from app import cache, glossary
from app.engines import ENGINES, Engine, EngineError
from app.main import app


class FakeEngine(Engine):
    def __init__(self, name, fail=False):
        self.name = name
        self.label = name
        self.max_chars = 1000
        self.fail = fail

    async def translate(self, text, source, target):
        if self.fail:
            raise EngineError("hỏng")
        return "\n".join(f"VI<{ln}>" for ln in text.split("\n"))


@pytest.fixture()
def client(tmp_path, monkeypatch):
    cache.close()
    monkeypatch.setattr(cache, "DB_PATH", tmp_path / "cache.sqlite")
    monkeypatch.setattr(glossary, "GLOSSARY_DIR", tmp_path / "glossary")
    monkeypatch.setitem(ENGINES, "google", FakeEngine("google"))
    monkeypatch.setitem(ENGINES, "mymemory", FakeEngine("mymemory"))
    with TestClient(app) as c:
        yield c
    cache.close()


def test_meta(client):
    r = client.get("/api/meta")
    assert r.status_code == 200
    data = r.json()
    codes = {x["code"] for x in data["langs"]}
    assert {"auto", "vi", "zh-CN", "zh-TW", "ja", "en"} <= codes
    names = {e["name"] for e in data["engines"]}
    assert {"google", "mymemory", "llm"} <= names
    assert set(data["engines"][0]) >= {"name", "label", "available", "needs_key"}
    assert set(data["ocr"]) == {"rapidocr", "tesseract"}


def test_translate(client):
    r = client.post("/api/translate", json={"text": "林动\n\n萧炎", "source": "zh-CN"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body == {"translation": "VI<林动>\n\nVI<萧炎>", "engine": "google", "detected": "zh-CN",
                    "flags": body["flags"]}
    assert "cjk_left" in body["flags"]


def test_translate_with_glossary(client):
    client.post("/api/glossary/truyen", json={"src": "林动", "dst": "Lâm Động"})
    r = client.post("/api/translate", json={"text": "林动", "glossary_slug": "truyen"})
    assert r.json()["translation"] == "VI<Lâm Động>"


@pytest.mark.parametrize("payload", [
    {"text": "x", "target": "auto"},
    {"text": "x", "source": "xx"},
    {"text": "x", "engine": "nope"},
    {"text": "x", "glossary_slug": "../evil"},
    {"source": "en"},
])
def test_translate_bad_input_400(client, payload):
    r = client.post("/api/translate", json=payload)
    assert r.status_code == 400, r.text
    assert "detail" in r.json()


def test_translate_all_engines_fail_502(client, monkeypatch):
    monkeypatch.setitem(ENGINES, "google", FakeEngine("google", fail=True))
    monkeypatch.setitem(ENGINES, "mymemory", FakeEngine("mymemory", fail=True))
    r = client.post("/api/translate", json={"text": "hello"})
    assert r.status_code == 502
    assert r.json()["detail"]


def test_glossary_crud(client):
    assert client.get("/api/glossary").json() == {"glossaries": []}
    r = client.post("/api/glossary/my-novel", json={"src": "萧炎", "dst": "Tiêu Viêm"})
    assert r.status_code == 200
    assert r.json() == {"slug": "my-novel", "entries": {"萧炎": "Tiêu Viêm"}}
    assert client.get("/api/glossary").json() == {"glossaries": ["my-novel"]}
    assert client.get("/api/glossary/my-novel").json()["entries"] == {"萧炎": "Tiêu Viêm"}
    r = client.delete("/api/glossary/my-novel", params={"src": "萧炎"})
    assert r.json() == {"slug": "my-novel", "entries": {}}


@pytest.mark.parametrize("slug", ["a.b", "..", "con", "x" * 65, "%2e%2e"])
def test_glossary_bad_slug(client, slug):
    assert client.get(f"/api/glossary/{slug}").status_code in (400, 404, 405)
    assert client.post(f"/api/glossary/{slug}", json={"src": "a", "dst": "b"}).status_code in (400, 404, 405)


def test_glossary_traversal_encoded(client, tmp_path):
    r = client.post("/api/glossary/..%2F..%2Fevil", json={"src": "a", "dst": "b"})
    assert r.status_code in (400, 404, 405)
    assert not list(tmp_path.rglob("evil*"))


def test_hanviet(client):
    r = client.get("/api/hanviet", params={"text": "林动"})
    assert r.json() == {"text": "林动", "hanviet": "Lâm Động"}


def test_index_served(client):
    r = client.get("/")
    assert r.status_code == 200
    assert "html" in r.headers["content-type"]


def test_unknown_api_404(client):
    assert client.get("/api/khong-co").status_code == 404


def test_untrusted_host_rejected():
    with TestClient(app, base_url="http://evil.example") as c:
        assert c.get("/api/meta").status_code == 400


def test_ocr_requires_input(client):
    r = client.post("/api/ocr", data={"lang": "auto"})
    assert r.status_code in (400, 503)


def test_comic_translate_joins_block_lines(client, monkeypatch):
    ocr = pytest.importorskip("app.ocr")

    def fake_ocr(data, lang="auto"):
        return [ocr.TextBlock(bbox=[1, 2, 3, 4], text="彼は静かに\n笑った", vertical=True, score=0.9),
                ocr.TextBlock(bbox=[5, 6, 7, 8], text="I DON'T\nKNOW", vertical=False, score=0.8)], 100, 200

    monkeypatch.setattr(ocr, "ocr_image", fake_ocr)
    r = client.post("/api/comic/translate", files={"file": ("a.png", b"PNG-FAKE-BYTES", "image/png")},
                    data={"lang": "auto", "target": "vi"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["width"] == 100 and body["height"] == 200
    # cột dọc tiếng Nhật -> "、" (translator đổi dấu CJK sang ", " cho tiếng Việt); Latin -> khoảng trắng
    assert [b["translation"] for b in body["blocks"]] == ["VI<彼は静かに, 笑った>", "VI<I DON'T KNOW>"]
    assert body["blocks"][0]["bbox"] == [1, 2, 3, 4]
    assert body["engine"] == "google" and isinstance(body["flags"], list)


def test_comic_translate_bad_lang(client):
    r = client.post("/api/comic/translate", files={"file": ("a.png", b"x", "image/png")}, data={"lang": "xx"})
    assert r.status_code == 400


def test_meta_reports_warm_flag(client):
    r = client.get("/api/meta")
    assert r.status_code == 200 and isinstance(r.json()["warm"], bool)


def test_removed_comic_endpoints_are_gone(client):
    assert client.post("/api/comic/list", json={"url": "https://x.example/"}).status_code == 404
    assert client.get("/api/comic/proxy", params={"url": "https://x.example/a.png"}).status_code == 404
