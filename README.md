# TranslaterArtSup

App dịch **miễn phí, chạy trên máy** (FastAPI + HTML/JS thuần) giữa mọi ngôn ngữ và tiếng Việt. Chất lượng tốt nhất cho **Trung / Nhật / Anh → Việt**.

## Chạy

1. Cài **Python 3.10, 3.11 hoặc 3.12** (https://www.python.org/downloads/). Python 3.13 trở lên chưa chạy được vì thư viện OCR `rapidocr-onnxruntime` yêu cầu Python < 3.13; `run.bat` tự chọn `py -3.12` → `-3.11` → `-3.10` và báo lỗi nếu chỉ có bản mới hơn.
2. Nháy đúp `run.bat`. Lần đầu script tạo `.venv`, cài thư viện (và tải model OCR tiếng Hàn ~13 MB), rồi tự mở trình duyệt tại http://127.0.0.1:8765 ngay khi server sẵn sàng. Các lần sau `run.bat` không gọi pip nữa (chỉ cài lại khi `requirements.txt` đổi — hash lưu ở `.venv/.req-hash`), server lên trong chưa đầy 1 giây; model OCR được nạp ngầm sau đó (`/api/meta` báo `warm: true`).

Chạy tay:

```bat
.venv\Scripts\pip install -r requirements.txt
set TESSDATA_PREFIX=%CD%\data\tessdata
.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8765
```

App chỉ mở trên `127.0.0.1`, máy khác trong mạng không truy cập được. API từ chối request do trang web khác gửi tới (kiểm `Origin` / `Referer`); extension trình duyệt (`chrome-extension://`, `moz-extension://`) được phép. Body gửi lên tối đa 21 MB, ảnh tối đa 40 megapixel.

Tốc độ OCR: RapidOCR chạy onnxruntime với 4 luồng (mặc định của ORT dùng hết nhân và chậm gấp ~2 lần với model nhỏ này); đổi bằng biến môi trường `OCR_THREADS`. GPU DirectML đã thử, chậm hơn CPU với ảnh có kích thước thay đổi nên không dùng.

OCR tiếng Nhật / Việt cần **Tesseract 5** (cài bản Windows từ https://github.com/UB-Mannheim/tesseract/wiki, hoặc đặt biến `TESSERACT_CMD` trỏ tới `tesseract.exe`). Model đã nằm sẵn trong `data/tessdata/`. Không có Tesseract thì OCR Trung / Anh (RapidOCR) vẫn chạy.

## Tính năng

- **Văn bản**: dán đoạn văn, tự nhận diện ngôn ngữ, giữ nguyên số đoạn và dòng trống.
- **Truyện chữ từ URL**: tải chương (syosetu, kakuyomu, royalroad, một số site Trung, hoặc trang bất kỳ), hiện song ngữ theo đoạn, có link chương trước/sau.
- **Truyện tranh / ảnh**: OCR (RapidOCR cho Trung/Anh, Tesseract cho Nhật dọc/ngang và Việt), dịch từng bóng thoại rồi phủ bản dịch lên ảnh. Nhận ảnh tải lên / dán / URL ảnh. (Duyệt cả trang web và dịch ảnh tại chỗ: dùng extension trình duyệt, xem `docs/EXTENSION.md`.)
- **Glossary theo bộ truyện**: tên riêng, thuật ngữ (`data/glossary/<tên>.json`). Có sẵn bộ mẫu `tien-hiep` (sư huynh, Trúc Cơ, Kim Đan...) và `murim` (사형 / 사제 → sư huynh / sư đệ cho truyện võ lâm Hàn — tách khỏi preset nền vì 사형 còn nghĩa "tử hình", 사제 là "linh mục"). Glossary luôn thắng engine.
- **Hán-Việt**: phiên âm từng chữ (`林动` → `Lâm Động`), lấy từ Unihan kèm bảng chọn tay cho tên và thuật ngữ thường gặp.
- **Kiểm chất lượng tự động**: cảnh báo khi bản dịch còn chữ Hán/kana, độ dài bất thường, lệch số đoạn, hoặc phải chuyển engine dự phòng.

## Engine dịch (miễn phí)

| Engine | Cần key | Ghi chú |
| --- | --- | --- |
| Google Dịch (endpoint web) | Không | Mặc định. Bị giới hạn tốc độ (429 / chuyển tới `/sorry`) thì tạm bỏ qua endpoint đó 2 phút và chuyển engine ngay |
| Microsoft (dịch tích hợp của Edge) | Không | Endpoint không chính thức của trình duyệt Edge, có thể đổi bất cứ lúc nào. Dự phòng thứ nhất |
| MyMemory | Không | Dự phòng tự động. Điền `MYMEMORY_EMAIL` để tăng quota ngày |
| LLM OpenAI-compatible | Tuỳ | Tắt mặc định. Ollama chạy local (vd `qwen2.5:7b`, mạnh Trung → Việt), hoặc Gemini / Groq free tier |

Khi engine đang chọn lỗi hoặc hết quota, app tự chuyển theo thứ tự: engine đã chọn → Google → Microsoft → MyMemory. Bản dịch được lưu cache trong `data/cache.sqlite` (xoá lúc nào cũng được).

### Bật LLM (tuỳ chọn)

Chép `.env.example` thành `.env` rồi sửa:

```ini
# Ollama local (cài Ollama, chạy: ollama pull qwen2.5:7b)
LLM_BASE_URL=http://localhost:11434/v1
LLM_MODEL=qwen2.5:7b
LLM_API_KEY=

# hoặc Groq / Gemini (endpoint OpenAI-compatible, cần key)
# LLM_BASE_URL=https://api.groq.com/openai/v1
# LLM_MODEL=llama-3.3-70b-versatile
# LLM_API_KEY=gsk_...

MYMEMORY_EMAIL=
PORT=8765
```

Engine LLM chỉ hiện "khả dụng" khi có `LLM_BASE_URL` và `LLM_MODEL`, và có thêm `LLM_API_KEY` nếu server không nằm trên máy. Prompt yêu cầu: tên Trung đọc Hán-Việt, tên Nhật dùng romaji, xưng hô theo thể loại, giữ đúng số đoạn.

## Cấu trúc thư mục

```
app/                 backend FastAPI
  main.py            route /api/* + serve web/
  translator.py      chia đoạn, glossary, cache, fallback, hậu xử lý, cờ QA
  engines/           google.py · microsoft.py · mymemory.py · llm.py
  glossary.py        glossary JSON theo bộ truyện
  hanviet.py         tra âm Hán-Việt
  novel.py · comic.py · ocr.py · netsafe.py   truyện chữ, tải ảnh theo URL, OCR, chặn SSRF
web/                 giao diện (HTML/CSS/JS thuần)
data/
  glossary/          glossary của bạn (giữ khi cập nhật code)
  hanviet.json       sinh bằng scripts/build_hanviet.py từ data/raw/Unihan.zip
  hanviet_overrides.json   âm Hán-Việt chọn tay (thắng hanviet.json)
  tessdata/          model Tesseract
  cache.sqlite       cache bản dịch
scripts/             build_hanviet.py · download_models.py · launch_info.py · open_when_ready.py (run.bat)
tests/               pytest
```

## Test

```bat
.venv\Scripts\python -m pytest -q            :: offline (mặc định bỏ qua test mạng)
.venv\Scripts\python -m pytest -q -m network :: gọi Google / site truyện thật
```

## Dữ liệu và giấy phép

Unihan (Unicode License v3), OpenCC (Apache-2.0), RapidOCR (Apache-2.0), Tesseract + tessdata (Apache-2.0). Thư viện web: FastAPI, uvicorn, httpx, trafilatura, BeautifulSoup, lxml, Pillow, chardet (LGPL, chỉ import).
