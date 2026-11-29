import asyncio
from pathlib import Path

import httpx
import pytest

from app import netsafe
from app.netsafe import FetchError
from app.novel import (JUNK_SUBSTRINGS, decode_html, extract_chapter, fetch_chapter,
                       normalize_encoding, split_paragraphs)

FIX = Path(__file__).parent / "fixtures"


def load(name: str, content_type: str | None = None) -> str:
    return decode_html((FIX / name).read_bytes(), content_type)


# ------------------------------------------------------------------ encoding
def test_normalize_encoding_aliases():
    assert normalize_encoding("GB2312") == "gb18030"
    assert normalize_encoding("gbk") == "gb18030"
    assert normalize_encoding("Shift_JIS") == "cp932"
    assert normalize_encoding("big5") == "big5hkscs"
    assert normalize_encoding("no-such-charset") is None


def test_decode_order_header_meta_chardet():
    text = "第一章 若是有来生，伴君天下舞。楚阳说道：“走吧。”" * 5
    gbk = ("<html><head><meta charset='gb2312'></head><body>" + text + "</body></html>").encode("gb18030")
    assert text in decode_html(gbk)                                   # meta
    assert text in decode_html(gbk, "text/html; charset=GBK")         # header
    # header khai sai (utf-8) -> strict decode lỗi -> thử meta
    assert text in decode_html(gbk, "text/html; charset=utf-8")
    sjis = ("<html><body>" + "俺は34歳住所不定無職。人生を後悔している。" * 20 + "</body></html>").encode("cp932")
    assert "住所不定無職" in decode_html(sjis)                         # chardet
    assert decode_html("﻿xin chào".encode("utf-8")) == "xin chào"  # BOM


def test_piaotia_fixture_is_gbk_bytes():
    raw = (FIX / "novel_piaotia_gbk.html").read_bytes()
    with pytest.raises(UnicodeDecodeError):
        raw.decode("utf-8")
    assert "灯塔少女" in decode_html(raw, "text/html")


# ------------------------------------------------------------------ paragraphs
def test_split_paragraphs_drops_junk():
    text = "\n".join([
        "　　他笑了。", "", "天才一秒记住本站地址：www.xxbiquge.com", "本章未完，请点击下一页继续阅读",
        "  “走吧。”  ", "上一章", "手机阅读：m.example.cc", "www.piaotia.net", "Next Chapter",
    ])
    assert split_paragraphs(text) == ["他笑了。", "“走吧。”"]
    assert "最新网址" in JUNK_SUBSTRINGS


# ------------------------------------------------------------------ site rules (offline)
def test_syosetu():
    ch = extract_chapter(load("novel_syosetu.html"), "https://ncode.syosetu.com/n0000aa/1/")
    assert ch.site == "ncode.syosetu.com"
    assert ch.title == "序章"
    assert ch.paragraphs[0] == "港町の外れに、古い灯台が一本だけ立っていた。"
    assert len(ch.paragraphs) >= 25
    assert ch.next_url == "https://ncode.syosetu.com/n0000aa/2/"
    assert ch.prev_url is None
    assert ch.lang_guess == "ja"


def test_kakuyomu():
    url = "https://kakuyomu.jp/works/1111111111111111111/episodes/2222222222222222222"
    ch = extract_chapter(load("novel_kakuyomu.html"), url)
    assert ch.site == "kakuyomu.jp"
    assert ch.title == "雨の日の届けもの"
    assert ch.paragraphs[0] == "「灯里」"
    assert len(ch.paragraphs) >= 20
    assert ch.next_url == "https://kakuyomu.jp/works/1111111111111111111/episodes/3333333333333333333"
    assert ch.lang_guess == "ja"


def test_royalroad_drops_hidden_antitheft_line():
    url = "https://www.royalroad.com/fiction/00000/sample-tale/chapter/100001/1-the-lantern-shop"
    ch = extract_chapter(load("novel_royalroad.html"), url)
    assert ch.site == "royalroad.com"
    assert ch.title == "1. The Lantern Shop"
    assert any(p.startswith("Mira’s eyes snapped open") for p in ch.paragraphs)
    assert not any("Amazon" in p for p in ch.paragraphs)
    assert ch.next_url == "https://www.royalroad.com/fiction/00000/sample-tale/chapter/100002/2-a-customer-without-a-home"
    assert ch.prev_url is None
    assert ch.lang_guess == "en"


def test_piaotia_gbk_loose_text():
    ch = extract_chapter(load("novel_piaotia_gbk.html", "text/html"),
                         "https://www.piaotia.com/html/9/9999/200001.html")
    assert ch.site == "piaotia.com"
    assert ch.title == "第一部 起航 第一章 灯塔下的少女"
    assert ch.paragraphs[0] == "海风吹过灯塔，浪花拍打着黑色的礁石。"
    assert len(ch.paragraphs) >= 25
    joined = "\n".join(ch.paragraphs)
    assert "飘天文学" not in joined and "重要声明" not in joined and "上一章" not in joined
    assert ch.next_url == "https://www.piaotia.com/html/9/9999/200002.html"
    assert ch.prev_url is None   # chương 1: "上一章" trỏ index.html (mục lục) -> bỏ (CR#12)
    assert ch.lang_guess == "zh-CN"


def test_ixdzs8():
    ch = extract_chapter(load("novel_ixdzs8.html"), "https://ixdzs8.com/read/100001/p1.html")
    assert ch.site == "ixdzs8.com"
    assert ch.title == "第1章 归途"
    assert ch.paragraphs[0] == "林晚抵达北城车站时，已经傍晚六点多了。"
    assert ch.next_url == "https://ixdzs8.com/read/100001/p2.html"
    assert ch.lang_guess == "zh-CN"


@pytest.mark.parametrize("fixture,url,first", [
    ("novel_syosetu.html", "https://ncode.syosetu.com/n0000aa/1/", "港町の外れに、古い灯台が一本だけ立っていた。"),
    ("novel_piaotia_gbk.html", "https://www.piaotia.com/html/9/9999/200001.html", "海风吹过灯塔，浪花拍打着黑色的礁石。"),
    ("novel_ixdzs8.html", "https://ixdzs8.com/read/100001/p1.html", "林晚抵达北城车站时，已经傍晚六点多了。"),
])
def test_generic_fallback(fixture, url, first):
    """Cùng HTML nhưng domain lạ -> generic vẫn tách được nội dung + link chương kế."""
    unknown = url.replace("://", "://reader.example.org/")
    ch = extract_chapter(load(fixture, "text/html"), unknown)
    assert ch.site == "generic"
    assert first in ch.paragraphs[:3]
    assert ch.next_url


def test_generic_next_prev_by_anchor_text():
    html = """<html><head><title>第3章 风起 - 某小说网</title></head><body>
    <div class="nav"><a href="2.html">上一章</a> <a href="/book/">目录</a> <a href="4.html">下一章</a></div>
    <div id="txt">林动握紧拳头。<br/><br/>“走！”<br/>请收藏本站最新网址<br/>他转身离去。<br/>
    这是一段足够长的正文，用来让启发式选中这个容器。这是一段足够长的正文，用来让启发式选中这个容器。
    这是一段足够长的正文，用来让启发式选中这个容器。这是一段足够长的正文，用来让启发式选中这个容器。</div>
    </body></html>"""
    ch = extract_chapter(html, "https://novel.example/book/3.html")
    assert ch.title == "第3章 风起"
    assert ch.paragraphs[:3] == ["林动握紧拳头。", "“走！”", "他转身离去。"]
    assert ch.next_url == "https://novel.example/book/4.html"
    assert ch.prev_url == "https://novel.example/book/2.html"
    html_en = '<html><body><h1>Ch 1</h1><p>' + "Some text here. " * 30 + \
              '</p><a rel="next" href="/c/2">›</a><a href="/c/0">Previous</a></body></html>'
    ch = extract_chapter(html_en, "https://en.example/c/1")
    assert ch.next_url == "https://en.example/c/2" and ch.prev_url == "https://en.example/c/0"


# ------------------------------------------------------------------ fetch (offline, mock transport)
_REAL_ASYNC_CLIENT = httpx.AsyncClient


def test_fetch_chapter_mocked_gbk(monkeypatch):
    raw = (FIX / "novel_piaotia_gbk.html").read_bytes()
    seen = {}

    def handler(request):
        seen["ua"] = request.headers.get("user-agent", "")
        seen["lang"] = request.headers.get("accept-language", "")
        return httpx.Response(200, content=raw, headers={"content-type": "text/html"})

    def factory(*a, **kw):
        kw["transport"] = httpx.MockTransport(handler)
        return _REAL_ASYNC_CLIENT(*a, **kw)

    monkeypatch.setattr(netsafe.httpx, "AsyncClient", factory)
    monkeypatch.setattr(netsafe, "_resolve", lambda host, port: ["93.184.215.14"])
    ch = asyncio.run(fetch_chapter("https://www.piaotia.com/html/9/9999/200001.html"))
    assert ch.paragraphs[0] == "海风吹过灯塔，浪花拍打着黑色的礁石。"
    assert "Mozilla/5.0" in seen["ua"] and "zh" in seen["lang"]


def test_fetch_chapter_rejects_private():
    with pytest.raises(ValueError):
        asyncio.run(fetch_chapter("http://127.0.0.1:8765/"))


# ------------------------------------------------------------------ live (pytest -m network)
LIVE = [
    ("https://ncode.syosetu.com/n9669bk/2/", "ncode.syosetu.com", "ja", False),
    ("https://kakuyomu.jp/works/16817330655924246542/episodes/16817330655925319603", "kakuyomu.jp", "ja", False),
    ("https://www.piaotia.com/html/1/1705/762994.html", "piaotia.com", "zh-CN", False),
    # Bị chặn bot khi kiểm 2026-11-29: royalroad (Cloudflare challenge), ixdzs8 (chặn vân tay TLS httpx).
    ("https://www.royalroad.com/fiction/21220/mother-of-learning/chapter/301781/2-lifes-little-problems",
     "royalroad.com", "en", True),
    ("https://ixdzs8.com/read/100001/p2.html", "ixdzs8.com", "zh-CN", True),
]


@pytest.mark.network
@pytest.mark.parametrize("url,site,lang,may_block", LIVE)
def test_live_fetch(url, site, lang, may_block):
    try:
        ch = asyncio.run(fetch_chapter(url))
    except FetchError as exc:
        if may_block:
            pytest.xfail(f"site chặn bot: {exc}")
        raise
    assert ch.site == site
    assert len(ch.paragraphs) >= 10
    assert ch.title
    assert ch.next_url and ch.prev_url
    assert ch.lang_guess == lang
