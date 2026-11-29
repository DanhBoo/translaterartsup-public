# Hợp đồng interface giữa các module

Mọi agent giữ đúng chữ ký dưới đây. Đổi chữ ký → cập nhật file này + báo lead trong kết quả trả về.

## app/config.py

```python
ROOT: Path            # thư mục dự án
DATA_DIR: Path        # ROOT / "data"
TESSDATA_DIR: Path    # DATA_DIR / "tessdata"
GLOSSARY_DIR: Path    # DATA_DIR / "glossary"
settings: Settings    # đọc .env (parser tự viết, không cần python-dotenv)
# Settings: llm_base_url, llm_api_key, llm_model, mymemory_email, port (mặc định 8765)
```

## app/langs.py

```python
LANGS: dict[str, str]          # code -> tên tiếng Việt. Có "auto", "vi", "zh-CN", "zh-TW", "ja", "en", "ko", "fr", "de", "es", "ru", "th", "id", "pt", "it"
def detect_lang(text: str) -> str   # heuristic: kana->ja, hangul->ko, Hán phồn/giản->zh-TW/zh-CN, dấu tiếng Việt->vi, còn lại->en
```

## app/netsafe.py

```python
def check_public_url(url: str) -> str   # trả url đã chuẩn hoá; raise ValueError nếu không phải http/https, host là localhost / IP private / loopback / link-local (resolve DNS rồi kiểm)
class FetchError(Exception)            # (bổ sung T4) lỗi tải từ site ngoài: mạng, HTTP >= 400, Cloudflare, quá lớn, không phải ảnh -> main.py trả 502
async def fetch_bytes(url, headers=None, max_bytes=5MB, timeout=20.0, max_redirects=5,
                      total_timeout=30.0) -> FetchResult  # (bổ sung) redirect thủ công, kiểm từng bước; hạn tổng (T9)
# (T9) bổ sung:
async def check_public_url_async(url: str, pins: dict | None = None) -> str   # như trên, DNS chạy ngoài event loop; ghi IP đã kiểm vào pins
class BlockedAddressError(ValueError)  # host ra IP không công khai (cả khi phát hiện lúc kết nối)
def pinned_transport(pins) -> httpx.AsyncHTTPTransport   # kết nối TCP chỉ tới IP đã kiểm (chống DNS rebinding); SNI + chứng chỉ theo tên miền gốc; nhiều IP thì đua kiểu Happy Eyeballs (xen kẽ v6/v4, +250 ms, mỗi IP tối đa 10 s, IP đầu tiên nối được thắng); 64:ff9b::/96 chỉ cho khi IPv4 nhúng là công khai
```

novel.* / comic.*: URL bị chặn -> `ValueError` (400); site lỗi -> `FetchError` (502). `ocr_image`: ảnh hỏng -> `ValueError` (400), không có backend -> `RuntimeError`.

## app/engines/

```python
class EngineError(Exception): ...

class Engine:
    name: str          # "google" | "microsoft" | "mymemory" | "llm"
    label: str         # tên hiển thị
    max_chars: int     # độ dài tối đa một request
    needs_key: bool
    def available(self) -> bool
    async def translate(self, text: str, source: str, target: str) -> str   # source có thể là "auto"; lỗi -> EngineError
    # bổ sung (không phá chữ ký cũ, base class có mặc định):
    concurrency: int        # số request song song tối đa (google 4, mymemory 2, llm 1)
    supports_auto: bool     # False -> translator nhận diện ngôn ngữ trước khi gọi (mymemory)
    glossary_inline: bool   # True -> nhận mục glossary viết thẳng (llm); False -> mã giữ chỗ ZX<n>Z (google, mymemory)
    async def translate_detect(self, text, source, target) -> tuple[str, str | None]   # kèm mã ngôn ngữ engine nhận diện

ENGINES: dict[str, Engine]                 # engines/__init__.py
FALLBACK_ORDER: list[str]                  # (T9) ["google", "microsoft", "mymemory"] — translator thử engine đã chọn rồi lần lượt các engine này
def get_engine(name: str) -> Engine        # KeyError nếu không có
def engine_list() -> list[dict]            # [{name, label, available, needs_key}]
def register(engine: Engine) -> None       # thêm / thay engine (test, plugin)
```

| Engine | max_chars | concurrency | supports_auto | Ghi chú |
| --- | --- | --- | --- | --- |
| `google` | 4500 | 4 | có | Bị giới hạn (429 / 503 / HTML / 302 → `/sorry`) → endpoint đó nguội 120 s và bị **bỏ qua**; mọi endpoint đang nguội → `EngineError` ngay, không ngủ (T9, E2E F1). |
| `microsoft` | 4500 | 4 | có | (T9) Dịch tích hợp của Edge, không key. Thêm `async translate_batch(texts, source, target) -> list[tuple[str, str \| None]]` — gom nhiều đoạn vào một request (≤ 20 000 ký tự, ≤ 100 mục). Mã `zh-CN`↔`zh-Hans`, `zh-TW`↔`zh-Hant`; `auto` → bỏ trống `from`; giữ nguyên `\n` |
| `mymemory` | 450 byte | 2 | không | JSON không phải object → `EngineError` (T9) |
| `llm` | — | 1 | có | `glossary_inline=True` |

## app/translator.py

```python
@dataclass
class TranslateResult:
    translation: str
    engine: str          # engine thực sự dùng (sau fallback)
    detected: str        # mã ngôn ngữ nguồn
    flags: list[str]     # cảnh báo QA: "cjk_left", "length_ratio", "paragraph_mismatch", "fallback",
                         #   "hangul_left" (bản dịch còn Hangul, đích ≠ ko; T15), "pinyin_left" (vi từ nguồn Trung còn >= 2 từ pinyin viết hoa liền nhau), "register_mismatch",
                         #   "quote_unbalanced" (T24: dòng vi còn số “ ≠ số ” sau hậu xử lý), "english_left" (T24: vi từ nguồn zh/ja/ko còn từ Anh thông dụng
                         #   — data/en_common_words.txt — mà nguồn / glossary không có)
    names: dict[str, str] = {}  # CUỐI dataclass: tên riêng tự nhận diện (nguồn Trung -> Hán-Việt; nguồn Hàn -> RR, app/korean.py, T24) thực sự được áp;
                                #   glossary người dùng thắng; preset nền data/glossary/_base-<lang>.json thua cả hai
                                #   (T18) _base-<lang> chỉ chứa mục không mơ hồ; 사형 / 사제 nằm ở glossary tuỳ chọn `murim`.
                                #   ko / ja -> vi: lời gọi đầu dòng ('선배, ...') cạnh mục glossary khác được tách khỏi mã giữ chỗ để MT không gộp bằng "và";
                                #   đích zh / ja: bỏ khoảng trắng MT chèn quanh mục glossary khôi phục

# T24: postprocess(text, target, source=None, src_line=None) — src_line (dòng nguồn) chỉ dùng để đếm số cặp ngoặc cho _balance_quotes.
# app/korean.py: romanize_name(name, surname_len=1) -> "Sung Jin-woo"; detect_names_ko(text, user_keys=None) -> {hangul: latin}.
async def translate_text(text: str, source: str = "auto", target: str = "vi",
                         engine: str = "google", glossary: dict[str, str] | None = None) -> TranslateResult

async def translate_paragraphs(paragraphs: list[str], source: str = "auto", target: str = "vi",
                               engine: str = "google", glossary: dict[str, str] | None = None) -> list[str]
    # len(output) == len(paragraphs), luôn luôn
```

## app/glossary.py

```python
def safe_slug(s: str) -> str                      # chỉ [a-z0-9_-], 1..64 ký tự; sai -> ValueError
def list_glossaries() -> list[str]
def load(slug: str) -> dict[str, str]             # {} nếu chưa có
def save_entry(slug: str, src: str, dst: str) -> dict[str, str]
def delete_entry(slug: str, src: str) -> dict[str, str]
```

## app/hanviet.py

```python
def char_readings(ch: str) -> list[str]           # âm Hán-Việt của 1 chữ (giản hoặc phồn), âm ưu tiên đứng đầu
def to_hanviet(text: str, capitalize: bool = True, phrases: bool = True) -> str
    # "林动" -> "Lâm Động"; ký tự không phải Hán giữ nguyên
```

`phrases=True` (mặc định): mỗi dãy chữ Hán liền nhau được đọc theo bảng cụm trước, rồi mới đọc từng chữ. Bảng cụm gồm `data/hanviet_phrases.json` (chọn tay, khớp dài nhất từ trái sang, tối đa 6 chữ), sau đó `data/hanviet_phrases_auto.json` (tự sinh, 2–4 chữ, khớp cực đại hai chiều). Ví dụ 投降 → "Đầu Hàng", 宰相 → "Tể Tướng", 一行长老 → "Nhất Hành Trưởng Lão". Khi tra cụm, văn bản được đổi sang giản thể bằng OpenCC, nên đầu vào phồn thể vẫn khớp. `phrases=False` chỉ đọc từng chữ theo âm ưu tiên. Thứ tự ưu tiên âm từng chữ: `hanviet_overrides.json` > `hanviet.json`.

## app/cache.py

```python
def make_key(*parts: str) -> str
def get(key: str) -> str | None
def set(key: str, value: str) -> None             # SQLite data/cache.sqlite, thread-safe
```

## app/novel.py

```python
@dataclass
class Chapter:
    url: str
    title: str
    paragraphs: list[str]
    next_url: str | None
    prev_url: str | None
    lang_guess: str
    site: str            # domain rule đã dùng, hoặc "generic"

def extract_chapter(html: str, url: str) -> Chapter                 # hàm thuần, test bằng fixture
async def fetch_chapter(url: str) -> Chapter
```

## app/comic.py

```python
# chỉ còn tải ảnh theo URL (image_url của /api/ocr, /api/comic/translate); không còn liệt kê ảnh / proxy
async def fetch_image(url: str, referer: str | None = None) -> tuple[bytes, str]   # (bytes, content_type); giới hạn 20 MB
```

## app/ocr.py  (đồng bộ, CPU — main.py gọi qua run_in_threadpool)

```python
@dataclass
class TextBlock:
    bbox: list[int]      # [x, y, w, h] theo pixel ảnh gốc
    text: str
    vertical: bool
    score: float

def available_backends() -> dict[str, bool]                         # {"rapidocr": bool, "tesseract": bool}
def ocr_image(data: bytes, lang: str = "auto") -> tuple[list[TextBlock], int, int]
    # (blocks, width, height). lang: "auto" | "zh-CN" | "zh-TW" | "ja" | "en" | "ko" | "vi"
    # Gộp các dòng gần nhau thành một khối (một bóng thoại / đoạn).
    # (T9) TextBlock.text: CJK nối liền, nhưng có "\n" sau dấu kết câu và giữa các cột chữ dọc; Latin nối " ".
    # (T9) Ảnh > 40 megapixel (đọc từ header, trước khi decode) -> ValueError.
```

## Response JSON của app/main.py

| Endpoint | Request | Response |
| --- | --- | --- |
| `GET /api/meta` | — | `{langs:[{code,name}], engines:[{name,label,available,needs_key}], ocr:{rapidocr,tesseract}, warm:bool, version}` |
| `POST /api/translate` | `{text, source="auto", target="vi", engine="google", glossary_slug?, auto_names=true}` | `{translation, engine, detected, flags}` |
| `POST /api/translate/batch` | `{texts:[str] (≤ 500 mục, tổng ≤ 50 000 ký tự), source="auto", target="vi", engine="google", glossary_slug?, auto_names=true}` | `{translations:[str] (cùng độ dài texts), engine, detected, flags, untranslated:[int]}` — source=auto nhận diện từng mục; mục đã ở ngôn ngữ đích giữ nguyên; `untranslated` = chỉ số mục CJK / Hangul còn nguyên văn nguồn sau khi thử lại (kèm cờ `untranslated`): client KHÔNG cache các mục này |
| `POST /api/novel/fetch` | `{url}` | Chapter dạng dict |
| `POST /api/novel/translate` | `{url, source="auto", target="vi", engine="google", glossary_slug?, auto_names=true}` | Chapter dict + `{title_translation, translations:[str], engine, detected, flags}` |
| `POST /api/ocr` | multipart: `file` hoặc `image_url`, `referer?`, `lang` | `{width, height, blocks:[{bbox,text,vertical,score}]}` |
| `POST /api/comic/translate` | multipart: `file` hoặc `image_url`, `referer?`, `lang`, `target`, `engine`, `glossary_slug?`, `auto_names=false` | `{width, height, blocks:[{bbox,text,vertical,score,translation}], engine, detected, flags}` — `lang=auto`: dịch theo nhóm ngôn ngữ của từng khối (ảnh chụp màn hình lẫn chữ giao diện) |
| `GET /api/glossary` | — | `{glossaries:[slug]}` |
| `GET /api/glossary/{slug}` | — | `{slug, entries:{src:dst}}` |
| `POST /api/glossary/{slug}` | `{src, dst}` | `{slug, entries}` |
| `DELETE /api/glossary/{slug}` | `?src=` | `{slug, entries}` |
| `GET /api/hanviet` | `?text=` | `{text, hanviet}` |

Lỗi: HTTP 400 `{detail}` cho input sai / URL bị chặn / ảnh quá lớn, 502 `{detail}` khi mọi engine / site lỗi.

Bảo vệ (T9): 403 khi request `/api/*` đến từ web origin khác (Origin không phải cùng gốc `127.0.0.1` / `localhost` / `[::1]`,
`Origin: null`, Referer site khác, hoặc `Sec-Fetch-Site: cross-site|same-site` mà không có Origin). Không có Origin
(curl, cùng trang) → cho qua. Origin `chrome-extension://` / `moz-extension://` / `safari-web-extension://` → cho qua kèm CORS
(`Access-Control-Allow-Origin` = origin, methods `GET, POST, DELETE, OPTIONS`, headers `Content-Type`, preflight `OPTIONS` → 204,
`Access-Control-Allow-Private-Network: true` khi được hỏi). 413 khi body > 21 MB (Content-Length hoặc đếm khi stream).
Host header vẫn chỉ nhận 127.0.0.1 / localhost / [::1] (`testserver` chỉ khi `TAS_TESTING=1`).

Tham số tuỳ chọn `auto_names` (và `stats` nếu có) chỉ được main.py truyền khi `translator.translate_text` /
`translate_paragraphs` khai báo nó (kiểm bằng `inspect.signature`). Không có `stats`, engine / flags của danh sách đoạn lấy từ
một lần `translate_text` trên các dòng đã dàn phẳng (cùng số lời gọi engine).
