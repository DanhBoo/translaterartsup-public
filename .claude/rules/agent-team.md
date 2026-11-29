# Đội agent và quy trình truy xét chéo

Main session (Claude chính) là **lead**: chia việc, giao agent, gộp kết quả, quyết định cuối. Agent định nghĩa trong `.claude/agents/`.

## Vai trò

| Agent | Làm | Không làm |
| --- | --- | --- |
| `backend-dev` | code `app/`, `scripts/`, test Python | sửa UI |
| `frontend-dev` | code `web/` | sửa logic dịch |
| `translation-qa` | chấm bản dịch thật theo [translation-quality](translation-quality.md), viết QC report | sửa code |
| `code-reviewer` | review diff: bug, bảo mật (SSRF, path traversal), lỗi xử lý mạng | viết tính năng |
| `test-runner` | chạy pytest + smoke test qua mạng + kiểm UI bằng browser MCP | sửa code |
| `researcher` | tìm engine / site / dữ liệu miễn phí, kiểm giấy phép | sửa code |

## Bảng việc — [TASKS.md](../../TASKS.md)

Mỗi task một dòng: `ID | việc | owner | reviewer | trạng thái | bằng chứng`.

Trạng thái: `todo` → `doing` → `review` → `done` (hoặc `rejected` kèm lý do → quay lại `doing`).

## Luật truy xét chéo

1. **Owner ≠ reviewer.** Task do `backend-dev` làm thì `code-reviewer` (và `test-runner` nếu có test) duyệt; task dịch thuật thì `translation-qa` duyệt.
2. **Bằng chứng bắt buộc** khi chuyển sang `review`: output `pytest -q`, hoặc request/response thật, hoặc screenshot UI. "Trông ổn" không phải bằng chứng.
3. Reviewer **chạy lại** bằng chứng (không chỉ đọc), ghi kết luận `PASS` / `FAIL: <lý do + file:dòng>` vào cột bằng chứng.
4. `FAIL` → owner sửa → reviewer kiểm lại đúng điểm đã FAIL + chạy lại test.
5. Lead chỉ chuyển `done` khi reviewer `PASS`.
6. Mỗi vòng QC dịch thuật ghi `docs/qc/QC_<ngày>.md`: mẫu kiểm, lỗi, mức độ, trạng thái so với vòng trước (như QC_REPORT của dự án Mongol).

## Cách lead giao việc

- Prompt cho agent nêu: task ID, file liên quan, tiêu chí PASS, thứ đã loại trừ.
- Việc độc lập giao song song; việc phụ thuộc giao tuần tự.
- Agent trả về: thay đổi gì (file:dòng), bằng chứng, rủi ro còn lại.
