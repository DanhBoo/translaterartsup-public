# TranslaterArtSup — App dịch miễn phí đa ngôn ngữ ↔ tiếng Việt

App web chạy local (FastAPI + HTML/JS thuần). Ưu tiên chất lượng **Trung / Anh / Nhật → Việt**, dịch được mọi chiều. Ba chế độ: văn bản, truyện chữ từ URL, truyện tranh / ảnh (OCR + overlay).

Chạy: `run.bat` → mở http://localhost:8765 · Test: `.venv\Scripts\python -m pytest -q`

Chi tiết rule xem:

- [project-overview](.claude/rules/project-overview.md) — mục tiêu, phạm vi, ngôn ngữ trả lời, tiêu chí "miễn phí"
- [architecture](.claude/rules/architecture.md) — sơ đồ module, luồng dữ liệu, API endpoint
- [coding-conventions](.claude/rules/coding-conventions.md) — Python/JS style, venv, test, cách thêm engine / site
- [translation-quality](.claude/rules/translation-quality.md) — chuẩn bản dịch tiếng Việt: Hán-Việt, xưng hô, tên riêng, glossary
- [free-resources](.claude/rules/free-resources.md) — danh sách engine, dữ liệu, thư viện miễn phí + giấy phép
- [agent-team](.claude/rules/agent-team.md) — đội agent, vai trò, quy trình giao việc và **truy xét chéo**
- [ignore-list](.claude/rules/ignore-list.md) — phạm vi bỏ qua

Bảng việc chung của đội: [TASKS.md](TASKS.md) — mọi agent đọc trước khi làm, cập nhật sau khi xong.
