# Tài nguyên miễn phí đang dùng

## Engine dịch

| Engine | Cần key | Giới hạn | Ghi chú |
| --- | --- | --- | --- |
| Google Translate (endpoint web `translate.googleapis.com/translate_a/single?client=gtx`) | Không | ~5000 ký tự/request, có thể bị rate-limit tạm thời nếu spam | Mặc định. zh/ja/en→vi tốt nhất trong nhóm free |
| Microsoft Translator qua Edge (`POST edge.microsoft.com/translate/translatetext?from=&to=vi&isEnterpriseClient=false`, body `["text"]`; không cần token) | Không | ~50 000 ký tự/request (app dùng ≤ 20 000, ≤ 4500/mục) | **Không chính thức, có thể đổi / bị tắt bất cứ lúc nào.** Kiểm 2026-11-29: `translatetext` chạy không cần token (~0.2–0.4 s); `/translate/auth` (token) trả 404 nên flow token đã bỏ khỏi code. Fallback thứ nhất sau Google. Tên Trung hay ra pinyin (`Lin Dong`) |
| MyMemory (`api.mymemory.translated.net`) | Không (email tuỳ chọn tăng quota) | 500 byte/request, ~5000 từ/ngày ẩn danh | Fallback |
| LLM OpenAI-compatible | Tuỳ | Tuỳ | Tắt mặc định. Ollama local (`qwen2.5:7b` mạnh zh→vi), Gemini free tier, Groq free tier. Cấu hình trong `.env` |

## OCR

| Thư viện | Giấy phép | Dùng cho |
| --- | --- | --- |
| RapidOCR (onnxruntime, model PP-OCR) | Apache-2.0 | Trung, Anh — có detect khung chữ |
| Tesseract 5 + tessdata_fast | Apache-2.0 | Nhật ngang / dọc (`jpn`, `jpn_vert`), Việt, fallback |
| PaddleOCR PP-OCRv5 korean rec (ONNX, RapidAI/RapidOCR trên ModelScope, ~13 MB, `data/models/`, tải bằng `scripts/download_models.py`) + bảng ký tự `ppocrv5_korean_dict.txt` | Apache-2.0 | Hàn (webtoon): detect của RapidOCR + nhận dạng model này, bỏ bộ phân loại góc. Thiếu model → Tesseract `kor` |

## Dữ liệu

| Dữ liệu | Giấy phép | Dùng cho |
| --- | --- | --- |
| hanviet-pinyin-wordlist (github.com/ph0ngp/hanviet-pinyin-wordlist, `hanviet.csv`) | MIT — giữ dòng copyright + toàn văn license | Nguồn chính cho âm Hán-Việt từng chữ (10.5k chữ phồn, tách theo pinyin), chọn âm chữ đa âm trong cụm |
| Wiktionary (en) qua kaikki.org (Wiktextract) — mục chữ Hán tiếng Việt | CC BY-SA 4.0 + GFDL — ghi công, chia sẻ cùng giấy phép | Âm có nhãn `han-viet-reading` / `nom-reading`: bổ sung âm, nhận diện âm Nôm trong Unihan |
| CC-CEDICT (mdbg.net) | CC BY-SA 4.0 — ghi công, chia sẻ cùng giấy phép | Chỉ dùng pinyin của từ để sinh `data/hanviet_phrases_auto.json` (cụm đa âm) |
| Unihan (`kVietnamese`, `kMandarin`, `kHanyuPinlu`, biến thể) — unicode.org | Unicode License v3 | Âm dự phòng cho chữ hiếm (đã lọc âm Nôm), tần suất pinyin, bảng giản ↔ phồn |
| OpenCC (opencc-python-reimplemented) | Apache-2.0 | Chuyển giản ↔ phồn khi tra Hán-Việt (wordlist và Unihan ghi âm chủ yếu trên chữ phồn) |

`data/hanviet.json` và `data/hanviet_phrases_auto.json` có dữ liệu CC BY-SA 4.0, nên hai file này dùng CC BY-SA 4.0. Ghi công và cách tải lại nguồn: [data/HANVIET_SOURCES.md](../../data/HANVIET_SOURCES.md). Nguồn thô nằm ở `data/raw/` (không commit).

## Thư viện web

FastAPI (MIT), uvicorn (BSD), httpx (BSD), trafilatura (Apache-2.0), BeautifulSoup (MIT), lxml (BSD), Pillow (HPND), chardet (LGPL — chỉ import, không sửa).

## Site truyện dùng để test

| Ngôn ngữ | Site | Ghi chú |
| --- | --- | --- |
| Nhật | ncode.syosetu.com, kakuyomu.jp | HTML tĩnh, dễ tách |
| Anh | royalroad.com | HTML tĩnh |
| Trung | site truyện tĩnh không Cloudflare (danh sách đang kiểm trong TASKS.md) | Nhiều site Trung chặn bot / mã hoá GBK |
| Truyện tranh | ảnh upload / URL ảnh trực tiếp | Site manga lazy-load + chặn hotlink → dùng proxy có Referer |
