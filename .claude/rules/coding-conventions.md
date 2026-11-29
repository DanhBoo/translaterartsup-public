# Quy ước code

## Môi trường

- Python 3.10 trong venv riêng `.venv/`. Python global của máy có ComfyUI / torch — giữ nguyên, mọi `pip install` chạy qua `.venv\Scripts\pip`.
- Gói mới thêm vào `requirements.txt` kèm ghi chú giấy phép nếu khác MIT/BSD/Apache.
- Frontend: HTML/CSS/JS thuần, không bundler, không framework. Mở được bằng mọi trình duyệt.

## Python

- Type hint cho hàm public. `httpx` cho HTTP (timeout luôn đặt, User-Agent trình duyệt).
- Engine mới: subclass `engines.base.Engine`, khai `name`, `max_chars`, `needs_key`, hàm `translate(text, source, target)`. Đăng ký trong `engines/__init__.py`.
- Site truyện mới: thêm entry vào `SITE_RULES` trong `novel.py` (domain → selector nội dung, selector tiêu đề, regex link chương kế). Kèm 1 fixture HTML trong `tests/fixtures/` + 1 test.
- Lỗi mạng / quota trả `EngineError` để translator fallback; không nuốt lỗi im lặng.

## Test

- `tests/` dùng pytest. Test mặc định chạy offline (fixture HTML, mock engine).
- Test gọi mạng thật đánh dấu `@pytest.mark.network`; chạy bằng `pytest -m network`.
- Trước khi báo "xong" một task: chạy `pytest -q` và dán kết quả vào TASKS.md.

## Git

- Commit nhỏ, message tiếng Anh dạng `area: change` (vd `novel: add kakuyomu rules`).
- `.venv/`, `data/cache.sqlite`, `data/raw/`, `data/tessdata/` nằm trong `.gitignore`.
- Hai repo: `origin` = DanhBoo/translaterartsup (private, đủ lịch sử); `public` = DanhBoo/translaterartsup-public (mỗi lần phát hành là một commit snapshot). Đẩy public bằng `tools/publish_public.sh "message"` sau khi đã push origin. Trước khi publish: không có nội dung bản quyền của bên thứ ba (trang truyện thật, ảnh truyện) trong cây file.
- Secret (API key) đặt trong `.env`, đọc qua `config.py`, `.env` nằm trong `.gitignore`.
