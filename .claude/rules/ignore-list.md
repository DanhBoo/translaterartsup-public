# Phạm vi bỏ qua

Mặc định không đọc / không quét để tiết kiệm context:

- `.venv/`, `__pycache__/`, `.pytest_cache/`
- `data/raw/` (Unihan.zip gốc), `data/tessdata/` (model nhị phân), `data/cache.sqlite`
- `data/hanviet.json` (file sinh tự động, lớn) — đọc qua `hanviet.py` hoặc `grep` một chữ cụ thể
- Ảnh trong `tests/fixtures/` — chỉ mở khi đang debug OCR ảnh đó
