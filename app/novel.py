"""Truyện chữ từ URL: tải HTML (an toàn SSRF, tự giải mã GBK/Big5/Shift_JIS...) và tách chương.

Thêm site mới: thêm entry vào `SITE_RULES` (domain -> selector nội dung / tiêu đề / link
chương kế, chương trước) + 1 fixture HTML trong tests/fixtures/ + 1 test trong test_novel.py.
"""
from __future__ import annotations

import asyncio
import codecs
import re
from dataclasses import dataclass, field
from urllib.parse import urljoin, urlsplit

import chardet
from bs4 import BeautifulSoup, Comment, NavigableString, Tag

from app.netsafe import FetchError, browser_headers, fetch_bytes

MAX_HTML_BYTES = 5 * 1024 * 1024
FETCH_TIMEOUT = 20.0


@dataclass
class Chapter:
    url: str
    title: str
    paragraphs: list[str]
    next_url: str | None
    prev_url: str | None
    lang_guess: str
    site: str            # domain rule đã dùng, hoặc "generic"


# --------------------------------------------------------------------------- site rules
# Key: domain (khớp chính xác hoặc subdomain; "www." được bỏ qua khi so).
#   content: list selector CSS cho khối nội dung (lấy cái đầu tiên khớp)
#   title:   list selector cho tiêu đề chương
#   next / prev: list selector cho link chương kế / trước (thẻ <a> hoặc phần tử chứa <a>)
#   next_text: regex text của <a> là "chương kế" riêng cho site (vd royalroad "Next Chapter")
#   direct_text: True -> chỉ lấy text nằm trực tiếp trong khối (site để text rời trong <body>)
SITE_RULES: dict[str, dict] = {
    "ncode.syosetu.com": {
        "content": [".p-novel__body", "#novel_honbun"],
        "title": [".p-novel__title", ".novel_subtitle"],
        "next": ["a.c-pager__item--next", ".novel_bn a:-soup-contains('次へ')"],
        "prev": ["a.c-pager__item--before", ".novel_bn a:-soup-contains('前へ')"],
    },
    "novel18.syosetu.com": {
        "content": [".p-novel__body", "#novel_honbun"],
        "title": [".p-novel__title", ".novel_subtitle"],
        "next": ["a.c-pager__item--next"],
        "prev": ["a.c-pager__item--before"],
    },
    "kakuyomu.jp": {
        "content": [".widget-episodeBody"],
        "title": [".widget-episodeTitle"],
        "next": ["#contentMain-readNextEpisode", "link[rel=next]"],
        "prev": ["#contentMain-readPreviousEpisode", "link[rel=prev]"],
    },
    "royalroad.com": {
        "content": [".chapter-content"],
        "title": ["h1.font-white", ".fic-header h1", "h1"],
        "next": [],
        "prev": [],
        "next_text": r"^next\s*chapter",
        "prev_text": r"^previous\s*chapter",
    },
    # Trung, GBK, HTML tĩnh, không Cloudflare (kiểm 2026-11-29). Nội dung là text rời trong <body>.
    "piaotia.com": {
        "content": ["#content", "body"],
        "title": ["h1"],
        "next": [".bottomlink a:-soup-contains('下一章')", ".toplink a:-soup-contains('下一章')"],
        "prev": [".bottomlink a:-soup-contains('上一章')", ".toplink a:-soup-contains('上一章')"],
        "direct_text": True,
        "title_strip": r"^.*?\s+(?=第)",   # "灯塔少女 第一部 ..." -> bỏ tên truyện ở đầu
    },
    # Trung, UTF-8, HTML tĩnh (kiểm 2026-11-29). Curl tải được nhưng site chặn theo vân tay TLS
    # của Python (httpx -> 403), nên fetch trực tiếp hay lỗi; rule vẫn giữ cho HTML dán / tải tay.
    "ixdzs8.com": {
        "content": ["article.page-content section", "article.page-content"],
        "title": ["h1.page-d-name", "h1"],
        "title_strip": r"^.*?\s+(?=第)",
        "next": ["a.chapter-next", "a.read-prog-next", "link[rel=next]"],
        "prev": ["a.read-prog-prev"],
    },
}
SITE_RULES["ptwxz.com"] = SITE_RULES["piaotia.com"]

# Dòng rác do site chèn vào nội dung (so khớp chuỗi con, đã bỏ khoảng trắng).
JUNK_SUBSTRINGS: tuple[str, ...] = (
    "最新网址", "最新網址", "本章未完", "请收藏", "請收藏", "手机阅读", "手機閱讀", "手机版阅读",
    "天才一秒记住", "一秒记住", "一秒記住", "请记住本书首发域名", "請記住本書首發域名",
    "点击下一页继续阅读", "點擊下一頁繼續閱讀", "加入书签", "加入書簽", "章节错误", "章節錯誤",
    "笔趣阁", "筆趣閣", "免费小说阅读", "无弹窗", "無彈窗", "全文字更新", "求月票", "求推荐票",
    "chaptererror", "本站域名", "记住本站", "記住本站", "温馨提示：", "溫馨提示：",
    "飘天文学", "PT文学", "ptwxz", "piaotia",
)
# Dòng chỉ gồm điều hướng (so khớp toàn dòng sau khi bỏ khoảng trắng).
JUNK_LINES: frozenset[str] = frozenset({
    "上一章", "下一章", "返回目录", "目录", "目錄", "上一页", "下一页", "上一頁", "下一頁",
    "返回书页", "加入书架", "推荐本书", "(《》)", "()", "（）",
    "前へ", "次へ", "目次", "Next", "Previous", "Next Chapter", "Previous Chapter",
    "Chương sau", "Chương trước", "Mục lục",
})
_URLISH_RE = re.compile(r"(https?://|www\.)\S+|\b[\w-]+\.(com|net|org|cc|cn|co|tw|info|xyz|la)\b", re.I)

NEXT_TEXT_RE = re.compile(
    r"^(?:下一[章页頁节節话話回]|下[章页頁]|次へ|次の話|次のエピソード|次話|"
    r"next(?:\s+(?:chapter|page|episode|part))?|chương\s+sau|chương\s+tiếp|tiếp(?:\s+theo)?|[›»]+|>>)"
    r"(?:$|\s|[:：>»›→（(])",
    re.I,
)
PREV_TEXT_RE = re.compile(
    r"^(?:上一[章页頁节節话話回]|上[章页頁]|前へ|前の話|前のエピソード|前話|"
    r"prev(?:ious)?(?:\s+(?:chapter|page|episode|part))?|chương\s+trước|[‹«]+|<<)"
    r"(?:$|\s|[:：<«‹←（(])",
    re.I,
)

_BLOCK_TAGS = {"p", "div", "section", "article", "h1", "h2", "h3", "h4", "h5", "h6", "li",
               "blockquote", "pre", "tr", "dd", "dt", "header", "footer", "table"}
_STRIP_TAGS = ("script", "style", "noscript", "iframe", "form", "button", "select", "svg",
               "rt", "rp", "template", "ins")
_WS = " \t\r\n 　  ​﻿"


# --------------------------------------------------------------------------- encoding
_ENC_ALIASES = {
    "gb2312": "gb18030", "gbk": "gb18030", "x-gbk": "gb18030", "gb_2312-80": "gb18030",
    "gb_2312": "gb18030", "cp936": "gb18030", "936": "gb18030", "gb18030": "gb18030",
    "shift_jis": "cp932", "shift-jis": "cp932", "sjis": "cp932", "x-sjis": "cp932",
    "windows-31j": "cp932", "ms_kanji": "cp932", "cp932": "cp932",
    "big5": "big5hkscs", "big-5": "big5hkscs", "cn-big5": "big5hkscs", "x-x-big5": "big5hkscs",
    "euc-jp": "euc_jis_2004", "x-euc-jp": "euc_jis_2004", "eucjp": "euc_jis_2004",
    "euc-kr": "cp949", "ks_c_5601-1987": "cp949",
    "iso-8859-1": "cp1252", "latin1": "cp1252", "latin-1": "cp1252", "us-ascii": "cp1252",
    "ascii": "cp1252",
    "utf8": "utf-8", "unicode": "utf-8",
}
_HEADER_CHARSET_RE = re.compile(r"charset\s*=\s*[\"']?([\w.:-]+)", re.I)
_META_CHARSET_RE = re.compile(rb"<meta[^>]+charset\s*=\s*[\"']?\s*([\w.:-]+)", re.I)


def normalize_encoding(name: str | None) -> str | None:
    """Chuẩn hoá tên charset; trả None nếu Python không biết."""
    if not name:
        return None
    key = name.strip().strip("\"'").lower()
    key = _ENC_ALIASES.get(key, key)
    try:
        return codecs.lookup(key).name
    except LookupError:
        return None


_LATIN_FAMILY = frozenset({"cp1252", "latin_1", "iso8859-15", "ascii"})


def decode_html(content: bytes, content_type: str | None = None) -> str:
    """Giải mã HTML: BOM -> charset trong header -> <meta charset> -> chardet -> utf-8.

    Thử lần lượt (decode strict); charset khai báo sai (vd header utf-8 nhưng bytes GBK) sẽ bị
    bỏ qua để thử ứng viên kế. Hết ứng viên -> giải mã với ứng viên đầu, errors="replace".
    Header khai Latin-1 / ASCII (server mặc định sai rất hay gặp; cp1252 lại decode strict "thành công"
    hầu hết bytes GBK / Shift_JIS) -> ưu tiên <meta>, utf-8 và chardet trước header.
    """
    if content.startswith(codecs.BOM_UTF8):
        return content[len(codecs.BOM_UTF8):].decode("utf-8", errors="replace")
    if content.startswith((codecs.BOM_UTF16_LE, codecs.BOM_UTF16_BE)):
        return content.decode("utf-16", errors="replace")

    header_enc = meta_enc = None
    if content_type:
        m = _HEADER_CHARSET_RE.search(content_type)
        if m:
            header_enc = normalize_encoding(m.group(1))
    m = _META_CHARSET_RE.search(content[:8192])
    if m:
        meta_enc = normalize_encoding(m.group(1).decode("ascii", errors="ignore"))
    guess = normalize_encoding(chardet.detect(content[:200_000]).get("encoding"))

    if header_enc in _LATIN_FAMILY:
        order = [meta_enc if meta_enc not in _LATIN_FAMILY else None, "utf-8",
                 guess if guess not in _LATIN_FAMILY else None, header_enc, meta_enc, guess]
    else:
        order = [header_enc, meta_enc, guess, "utf-8"]
    candidates: list[str] = []
    for enc in order:
        if enc and enc not in candidates:
            candidates.append(enc)

    for enc in candidates:
        try:
            return content.decode(enc)
        except (UnicodeDecodeError, LookupError):
            continue
    return content.decode(candidates[0], errors="replace")


# --------------------------------------------------------------------------- fetch
async def _fetch_html_ex(url: str, referer: str | None = None) -> tuple[str, str]:
    """(html, final_url)."""
    res = await fetch_bytes(url, headers=browser_headers(referer=referer),
                            max_bytes=MAX_HTML_BYTES, timeout=FETCH_TIMEOUT)
    html = await asyncio.to_thread(decode_html, res.content, res.headers.get("content-type"))
    low = html[:20000].lower()
    if "<title>just a moment...</title>" in low or "cf_chl_opt" in low:
        raise FetchError("Site chặn bot bằng Cloudflare — không tải tự động được")
    return html, res.url


async def fetch_chapter(url: str) -> Chapter:
    html, final_url = await _fetch_html_ex(url)
    # BeautifulSoup / trafilatura tốn CPU (trang 5 MB ~ giây) -> chạy trong thread, không chặn event loop.
    chapter = await asyncio.to_thread(extract_chapter, html, final_url)
    if not chapter.paragraphs:
        raise FetchError("Không tách được nội dung chương từ trang này")
    return chapter


# --------------------------------------------------------------------------- extract helpers
def _find_rule(url: str) -> tuple[str, dict] | tuple[None, None]:
    host = (urlsplit(url).hostname or "").lower()
    bare = host[4:] if host.startswith("www.") else host
    for key, rule in SITE_RULES.items():
        k = key[4:] if key.startswith("www.") else key
        if bare == k or bare.endswith("." + k):
            return key, rule
    return None, None


def _hidden_classes(soup: BeautifulSoup) -> set[str]:
    """Class bị ẩn bằng CSS inline trong <style> (royalroad chèn câu chống copy kiểu này)."""
    hidden: set[str] = set()
    for style in soup.find_all("style"):
        css = style.get_text() or ""
        for m in re.finditer(r"([^{}]+)\{([^}]*)\}", css):
            body = m.group(2).replace(" ", "").lower()
            if "display:none" in body or "visibility:hidden" in body or "speak:never" in body:
                for cls in re.findall(r"\.([A-Za-z0-9_-]+)", m.group(1)):
                    hidden.add(cls)
    return hidden


def _clean_soup(soup: BeautifulSoup) -> None:
    hidden = _hidden_classes(soup)
    for tag in soup.find_all(_STRIP_TAGS):
        tag.decompose()
    for c in soup.find_all(string=lambda s: isinstance(s, Comment)):
        c.extract()
    for tag in soup.find_all(True):
        if tag.attrs is None:
            continue
        style = (tag.get("style") or "").replace(" ", "").lower()
        classes = tag.get("class") or []
        if "display:none" in style or "visibility:hidden" in style or (hidden and hidden.intersection(classes)):
            tag.decompose()


def _norm_ws(text: str) -> str:
    return re.sub(r"[ \t   ​]+", " ", text).strip(_WS)


def _element_text(el: Tag, direct_only: bool = False) -> str:
    """Text của phần tử, giữ ranh giới dòng ở <br> và thẻ khối."""
    out: list[str] = []

    def walk(node: Tag, depth: int) -> None:
        for child in node.children:
            if isinstance(child, NavigableString):
                if not isinstance(child, Comment):
                    out.append(str(child))
                continue
            if not isinstance(child, Tag):
                continue
            name = child.name
            if name == "br":
                out.append("\n")
                continue
            if name in ("img", "hr"):
                out.append("\n")
                continue
            if direct_only and depth == 0 and name in ("div", "table", "ul", "ol", "h1", "h2", "h3",
                                                        "center", "form", "nav", "header", "footer"):
                out.append("\n")
                continue
            block = name in _BLOCK_TAGS
            if block:
                out.append("\n")
            walk(child, depth + 1)
            if block:
                out.append("\n")

    walk(el, 0)
    return "".join(out)


def _is_junk(line: str) -> bool:
    compact = re.sub(r"\s+", "", line)
    if not compact:
        return True
    if compact in JUNK_LINES or line in JUNK_LINES:
        return True
    low = compact.lower()
    for s in JUNK_SUBSTRINGS:
        if s.lower() in low:
            return True
    # Dòng ngắn chủ yếu là URL / tên miền quảng cáo
    if len(compact) < 60 and _URLISH_RE.search(line):
        rest = _URLISH_RE.sub("", line)
        if len(re.sub(r"\W+", "", rest)) < 12:
            return True
    return False


def split_paragraphs(text: str) -> list[str]:
    paras: list[str] = []
    for raw in text.split("\n"):
        line = _norm_ws(raw)
        if not line or _is_junk(line):
            continue
        paras.append(line)
    return paras


def _select_first(soup: BeautifulSoup, selectors: list[str]) -> Tag | None:
    for sel in selectors:
        try:
            el = soup.select_one(sel)
        except Exception:  # selector không hợp lệ với soupsieve -> bỏ qua
            el = None
        if el is not None:
            return el
    return None


def _href_of(el: Tag | None) -> str | None:
    if el is None:
        return None
    a = el if el.name in ("a", "link") else el.find("a", href=True)
    if a is None:
        return None
    href = (a.get("href") or "").strip()
    if not href or href.startswith(("javascript:", "#", "mailto:")):
        return None
    return href


def _anchor_text(a: Tag) -> str:
    return _norm_ws(re.sub(r"\s+", " ", a.get_text(" ")))


# Chữ của link mục lục, so trên text đã bỏ mọi khoảng trắng.
TOC_TEXT_RE = re.compile(
    r"^(?:返回)?(?:章节|章節|作品|书|書)?(?:目录|目錄)$|^目次$|^(?:tableof)?contents$|^index$|^toc$|"
    r"^mụclục$|^chapterlist$",
    re.I,
)
_INDEX_FILE_RE = re.compile(r"^(?:index|default|list|mulu)\.\w{2,5}$", re.I)


def _toc_urls(soup: BeautifulSoup, base: str) -> set[str]:
    """URL của các link mang chữ "目录 / 目次 / Mục lục / Contents..." trên trang."""
    out: set[str] = set()
    for a in soup.find_all("a", href=True):
        if TOC_TEXT_RE.match(re.sub(r"\s+", "", _anchor_text(a))):
            href = _href_of(a)
            if href:
                out.add(urljoin(base, href).split("#", 1)[0])
    return out


def looks_like_toc(link: str, page_url: str, toc_urls: set[str] | frozenset[str] = frozenset()) -> bool:
    """Link chương trước/sau thật ra trỏ về mục lục: index.*, thư mục cha của trang, gốc site,
    hoặc trùng link "目录" trên trang (piaotia chương 1: "上一章" -> index.html)."""
    if link in toc_urls:
        return True
    lp, pp = urlsplit(link), urlsplit(page_url)
    if lp.netloc and pp.netloc and lp.netloc.lower() != pp.netloc.lower():
        return False
    path = lp.path or "/"
    if path == "/":
        return not lp.query
    name = path.rsplit("/", 1)[-1]
    if _INDEX_FILE_RE.match(name):
        return True
    page_path = pp.path or "/"
    parent = page_path.rstrip("/").rsplit("/", 1)[0] + "/"
    return path.rstrip("/") + "/" == parent and not lp.query


def _find_link(soup: BeautifulSoup, base: str, page_url: str, selectors: list[str], rel: str,
               text_re: re.Pattern, extra_re: str | None,
               toc_urls: set[str] | frozenset[str] = frozenset()) -> str | None:
    href = _href_of(_select_first(soup, selectors)) if selectors else None
    if not href and extra_re:
        rx = re.compile(extra_re, re.I)
        for a in soup.find_all("a", href=True):
            if rx.search(_anchor_text(a)) and _href_of(a):
                href = _href_of(a)
                break
    if not href:
        for tag in soup.find_all(["link", "a"], href=True):
            rels = [r.lower() for r in (tag.get("rel") or [])]
            if rel in rels and _href_of(tag):
                href = _href_of(tag)
                break
    if not href:
        for a in soup.find_all("a", href=True):
            text = _anchor_text(a)
            if text and len(text) <= 40 and text_re.match(text) and _href_of(a):
                href = _href_of(a)
                break
    if not href:
        return None
    absolute = urljoin(base, href).split("#", 1)[0]
    if absolute == page_url.split("#", 1)[0]:
        return None
    if urlsplit(absolute).scheme not in ("http", "https"):
        return None
    if looks_like_toc(absolute, page_url, toc_urls):
        return None
    return absolute


def _heuristic_container(soup: BeautifulSoup) -> Tag | None:
    """Phần tử có nhiều text trực tiếp nhất (text node + <p> con trực tiếp + <br>)."""
    best, best_score = None, 0.0
    for el in soup.find_all(["div", "article", "section", "td", "main", "body"]):
        direct_len = 0
        brs = 0
        ps = 0
        for child in el.children:
            if isinstance(child, NavigableString):
                if not isinstance(child, Comment):
                    direct_len += len(child.strip(_WS))
            elif isinstance(child, Tag):
                if child.name == "br":
                    brs += 1
                elif child.name == "p":
                    ps += 1
                    direct_len += len(child.get_text().strip(_WS))
        score = direct_len + 20 * (brs + ps)
        if score > best_score:
            best, best_score = el, score
    return best if best_score >= 200 else None


def _trafilatura_text(html: str, url: str) -> str:
    try:
        import trafilatura
    except ImportError:
        return ""
    try:
        text = trafilatura.extract(html, url=url, include_comments=False, include_tables=False,
                                   favor_recall=True, deduplicate=False, output_format="txt")
    except Exception:
        return ""
    return text or ""


def _guess_lang(text: str) -> str:
    """Heuristic nhỏ (dự phòng khi app.langs chưa có)."""
    sample = text[:5000]
    kana = len(re.findall(r"[぀-ヿ]", sample))
    hangul = len(re.findall(r"[가-힯ᄀ-ᇿ]", sample))
    han = len(re.findall(r"[一-鿿㐀-䶿]", sample))
    latin = len(re.findall(r"[A-Za-z]", sample))
    if kana >= 5 and kana >= 0.05 * (han + kana):
        return "ja"
    if hangul >= 5 and hangul >= 0.3 * (hangul + han + latin):
        return "ko"
    if han >= 5 and han >= 0.3 * (han + latin):
        try:
            from opencc import OpenCC  # type: ignore
            simp = OpenCC("t2s").convert(sample)
            changed = sum(1 for a, b in zip(sample, simp) if a != b)
            return "zh-TW" if changed > max(3, 0.03 * han) else "zh-CN"
        except Exception:
            return "zh-CN"
    if re.search(r"[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]", sample.lower()):
        return "vi"
    return "en"


def lang_guess(text: str) -> str:
    try:
        from app.langs import detect_lang  # type: ignore
        return detect_lang(text[:5000])
    except Exception:
        return _guess_lang(text)


def _page_title(soup: BeautifulSoup) -> str:
    if soup.title and soup.title.string:
        t = _norm_ws(soup.title.string)
        return re.split(r"\s+[-|–—_]\s+|_", t)[0].strip() or t
    return ""


# --------------------------------------------------------------------------- extract
def extract_chapter(html: str, url: str) -> Chapter:
    """Hàm thuần: tách tiêu đề, đoạn, link chương kế/trước từ HTML."""
    soup = BeautifulSoup(html, "lxml")
    base_tag = soup.find("base", href=True)
    base = urljoin(url, base_tag["href"]) if base_tag else url
    site_key, rule = _find_rule(url)

    # Link được tìm TRƯỚC khi dọn soup (nút điều hướng có thể nằm trong form/button bị xoá).
    rule = rule or {}
    toc = _toc_urls(soup, base)
    next_url = _find_link(soup, base, url, rule.get("next", []), "next", NEXT_TEXT_RE, rule.get("next_text"), toc)
    prev_url = _find_link(soup, base, url, rule.get("prev", []), "prev", PREV_TEXT_RE, rule.get("prev_text"), toc)

    _clean_soup(soup)

    title = ""
    if rule.get("title"):
        el = _select_first(soup, rule["title"])
        if el is not None:
            title = _norm_ws(el.get_text(" "))
            if rule.get("title_strip"):
                stripped = re.sub(rule["title_strip"], "", title, count=1)
                title = stripped.strip() or title
    if not title:
        h1 = soup.find("h1")
        title = _norm_ws(h1.get_text(" ")) if h1 else ""
    if not title:
        title = _page_title(soup)

    paragraphs: list[str] = []
    site = site_key or "generic"
    if rule.get("content"):
        el = _select_first(soup, rule["content"])
        if el is not None:
            paragraphs = split_paragraphs(_element_text(el, direct_only=bool(rule.get("direct_text"))))
    if not paragraphs:
        site = "generic"
        cont = _heuristic_container(soup)
        heur = split_paragraphs(_element_text(cont, direct_only=True)) if cont is not None else []
        traf = split_paragraphs(_trafilatura_text(html, url))
        # Chọn bản dài hơn rõ rệt; trafilatura hay bỏ sót dòng thoại ngắn của truyện CJK.
        heur_len = sum(map(len, heur))
        traf_len = sum(map(len, traf))
        paragraphs = traf if traf_len > heur_len * 1.2 else heur
        if not paragraphs:
            paragraphs = traf

    # Bỏ đoạn đầu trùng tiêu đề (nhiều site lặp lại tên chương trong nội dung).
    if paragraphs and title:
        first = re.sub(r"\W+", "", paragraphs[0])
        t = re.sub(r"\W+", "", title)
        if first and (first == t or (len(first) >= 4 and t.endswith(first)) or
                      (len(t) >= 4 and first.startswith(t) and len(first) - len(t) <= 4)):
            paragraphs = paragraphs[1:]

    lang = lang_guess(title + "\n" + "\n".join(paragraphs[:60]))
    return Chapter(url=url, title=title, paragraphs=paragraphs, next_url=next_url,
                   prev_url=prev_url, lang_guess=lang, site=site)
