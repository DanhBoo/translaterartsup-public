---
name: cross-review
description: Vòng truy xét chéo của đội agent — lấy mọi task trạng thái `review` trong TASKS.md, giao reviewer độc lập (code-reviewer, test-runner, translation-qa) chạy song song, gộp kết quả, chuyển done hoặc trả về owner. Gọi khi user gõ /cross-review hoặc khi lead vừa nhận xong một đợt code.
---

# Cross-review

1. Đọc `TASKS.md`, lọc task `review`. Không có → báo user, dừng.
2. Với mỗi task, chọn reviewer theo `.claude/rules/agent-team.md` (owner ≠ reviewer). Gom theo reviewer để mỗi reviewer chạy một lần cho nhiều task.
3. Giao song song (một message, nhiều Agent call): `code-reviewer`, `test-runner`, và `translation-qa` nếu có task chạm chất lượng dịch. Prompt nêu task ID, file, tiêu chí PASS.
4. Gộp kết quả:
   - PASS từ mọi reviewer → `done`.
   - FAIL → `doing`, ghi lý do + file:dòng vào cột bằng chứng, giao lại owner với danh sách lỗi.
5. Sau khi owner sửa → chạy lại bước 3 chỉ cho điểm đã FAIL + pytest toàn bộ.
6. Báo user: bảng task → trạng thái mới, số lỗi còn mở.

Lead không tự chấm PASS cho code của chính mình viết.
