# Tổng quan dự án

## Mục tiêu

App dịch thuật cá nhân, **chi phí 0 đồng**, chạy trên máy user (Windows 11, có GPU NVIDIA).

| Ưu tiên | Cặp ngôn ngữ |
| --- | --- |
| 1 | Trung (giản + phồn) → Việt |
| 1 | Nhật → Việt |
| 1 | Anh → Việt |
| 1 | Hàn → Việt (webtoon / manhwa) |
| 3 | Việt → Trung / Nhật / Anh / Hàn (dịch ngược — chạy cơ bản, tạm dừng cải thiện theo yêu cầu user 2026-11-29) |
| 3 | Mọi cặp ngôn ngữ khác mà engine hỗ trợ |

## Chế độ chính — Extension "nút nổi" đọc lướt

UX chuẩn của app, giống các app dịch truyện:

- Lướt web bất kỳ bình thường (đọc webtoon, web truyện chữ). Không bấm thì trang giữ nguyên.
- Bấm nút nổi (kiểu AssistiveTouch iPhone, kéo được) → dịch phần đang thấy trên màn hình: ảnh qua OCR ảnh chụp khung nhìn, chữ qua DOM. Bản dịch đè lên trang.
- Kéo / cuộn đi, bấm lại nút, hoặc Esc → bỏ bản dịch, trang trở lại như cũ.
- Tuỳ chọn: tự dịch khi dừng cuộn, giữ bản dịch khi cuộn, nhấn giữ nút để xem bản gốc.

Code ở `extension/` (Manifest V3, Chrome/Edge), gọi backend local. Hướng dẫn: `docs/EXTENSION.md`.

## Web app (công cụ phụ) — ba tab

1. **Văn bản** — dán text, tự nhận diện ngôn ngữ, đổi chiều bằng nút ⇄.
2. **Truyện chữ** — dán URL chương truyện (syosetu, kakuyomu, royalroad, web truyện Trung…) → tách nội dung chương, dịch song ngữ, nút sang chương kế.
3. **Truyện tranh / ảnh** — upload ảnh hoặc dán URL ảnh / URL trang chương → OCR từng khung chữ → dịch → vẽ đè bản dịch lên ảnh.

Xuyên suốt: **glossary** (tên nhân vật, thuật ngữ) theo từng bộ truyện + gợi ý âm **Hán-Việt** cho tên Trung.

## Tiêu chí "miễn phí"

- Engine mặc định chạy được ngay, không cần đăng ký, không cần API key.
- Engine cần key (Gemini free tier, Groq…) hay cần cài thêm (Ollama) là **tuỳ chọn**, tắt mặc định.
- Dữ liệu / thư viện dùng giấy phép tự do (MIT, Apache-2.0, BSD, Unicode License). Ghi rõ trong [free-resources](free-resources.md).

## Ngôn ngữ

- User viết tiếng Việt → trả lời tiếng Việt.
- Code, tên biến, commit message: tiếng Anh. Text hiển thị trên UI: tiếng Việt.

## Bản quyền nội dung truyện

App là công cụ đọc cá nhân. Nội dung chương được fetch theo yêu cầu của user và chỉ cache local. App không tải hàng loạt, không phát tán lại bản dịch.
