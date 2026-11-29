# Kiến trúc

```
web/ (index.html, app.js, style.css)        ← UI tĩnh, gọi /api/*
  │
app/main.py  (FastAPI, port 8765)            ← routes, serve web/
  ├── translator.py   chia đoạn, bảo vệ glossary, fallback engine, cache
  │     └── engines/  google.py · mymemory.py · llm.py (OpenAI-compatible: Ollama/Gemini/Groq)
  ├── glossary.py     glossary JSON theo bộ truyện  (data/glossary/<slug>.json)
  ├── hanviet.py      tra âm Hán-Việt từng chữ    (data/hanviet.json, build từ Unihan)
  ├── novel.py        fetch URL → decode → tách nội dung chương + link chương trước/sau
  ├── comic.py        tải một ảnh theo URL (Referer, chặn SSRF) cho `image_url`
  ├── ocr.py          RapidOCR (zh/en) · Tesseract (ja, ja dọc, vi) → khối chữ + bbox
  └── cache.py        SQLite cache bản dịch (data/cache.sqlite)
```

## API

| Method | Path | Việc |
| --- | --- | --- |
| GET | `/api/meta` | danh sách ngôn ngữ, engine khả dụng, OCR khả dụng, `warm` (đã nạp xong model nền chưa) |
| POST | `/api/translate` | `{text, source, target, engine, glossary}` → `{translation, engine, detected}` |
| POST | `/api/novel/fetch` | `{url}` → `{title, paragraphs[], next_url, prev_url, lang_guess}` |
| POST | `/api/novel/translate` | `{url, target, engine, glossary}` → song ngữ theo đoạn |
| POST | `/api/ocr` | multipart `file` hoặc `image_url` + `lang` → khối chữ + bbox |
| POST | `/api/comic/translate` | OCR + dịch từng khối → `{blocks:[{bbox, text, translation}]}` |
| GET/POST/DELETE | `/api/glossary/{slug}` | đọc / thêm / xoá mục glossary |
| GET | `/api/hanviet?text=` | phiên âm Hán-Việt từng chữ |

## Luồng dịch (translator.py)

1. Chuẩn hoá text, chia đoạn theo dòng, gom thành chunk ≤ `MAX_CHARS` của engine.
2. Thay mục glossary trong source bằng bản dịch đích (tên riêng Latin hoá giữ nguyên qua MT).
3. Tra cache (key = engine + source + target + hash chunk + hash glossary).
4. Gọi engine; lỗi / quota → engine kế trong chuỗi fallback.
5. Hậu xử lý: sửa khoảng trắng dấu câu, khôi phục xuống dòng, áp glossary lần 2 cho bản dịch.

## Dữ liệu

- `data/hanviet.json` — sinh bằng `scripts/build_hanviet.py` từ `data/raw/Unihan.zip`.
- `data/tessdata/` — model Tesseract (tessdata_fast). Biến `TESSDATA_PREFIX` trỏ vào đây.
- `data/glossary/*.json` — user data, giữ khi cập nhật code.
- `data/cache.sqlite` — xoá được bất cứ lúc nào.

## Khởi động và nạp ngầm

- `uvicorn` lên ngay (import nhẹ: ~0.3 s). Sau khi nhận request, một thread nền `warm-up` nạp RapidOCR (det / cls / rec + model Hàn) và chạy thử một ảnh nhỏ, đọc sẵn tessdata, Hán-Việt, preset glossary, OpenCC. `/api/meta` trả `warm: true` khi xong (~2 s sau khi lên). Request đến trước đó vẫn chạy, chỉ trả giá nạp như cũ.
- onnxruntime dùng 4 luồng intra-op (`OCR_THREADS` đổi được). DirectML (onnxruntime-directml) đã đo trên RTX 4070 Ti: chậm hơn CPU 4 luồng 1.5-3 lần (ảnh nhiều kích thước -> biên dịch lại đồ thị) nên không dùng.
- `run.bat`: bỏ qua pip khi `requirements.txt` không đổi (`.venv/.req-hash`), chỉ tải model Hàn khi thiếu, mở trình duyệt khi cổng đã mở (`scripts/open_when_ready.py`).
