---
name: dich-qa
description: Kiểm chất lượng bản dịch thật của app (zh/ja/en → vi) bằng agent translation-qa, xuất QC report theo ngày. Gọi khi user gõ /dich-qa, hoặc bảo "check chất lượng dịch", "dịch chương này có ổn không".
---

# Dịch QA

1. Đảm bảo server chạy ở http://localhost:8765 (`curl -s localhost:8765/api/meta`). Chưa chạy → bật nền bằng `.venv\Scripts\python -m uvicorn app.main:app --port 8765`.
2. Nếu user đưa URL / đoạn text → dùng làm mẫu. Không có → dùng bộ mẫu `tests/samples/` (zh, ja, en).
3. Giao agent `translation-qa` với mẫu + đường dẫn QC report vòng trước mới nhất trong `docs/qc/` (để so sánh).
4. Đọc tóm tắt agent trả về. Lỗi sửa được bằng code → thêm task mới vào `TASKS.md` (owner `backend-dev`, reviewer `translation-qa`).
5. Báo user: số lỗi theo mức, link QC report, task mới đã tạo.
