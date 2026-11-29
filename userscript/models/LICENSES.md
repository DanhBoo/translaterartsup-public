# Giấy phép model / thư viện (userscript điện thoại)

| File | Nguồn | Kích thước | Giấy phép |
| --- | --- | --- | --- |
| `det_ppocrv5_mobile.onnx` | PaddleOCR PP-OCRv5 mobile det, bản ONNX của RapidOCR (modelscope RapidAI/RapidOCR v3.4.0 `onnx/PP-OCRv5/det/ch_PP-OCRv5_mobile_det.onnx`) | 4,8 MB | Apache-2.0 |
| `rec_ch_ppocrv5_mobile.onnx` + `dict_ch_ppocrv5.txt` | PP-OCRv5 mobile rec (Trung giản/phồn, Nhật, Anh), RapidOCR `onnx/PP-OCRv5/rec/ch_PP-OCRv5_rec_mobile_infer.onnx`; dict: PaddleOCR `ppocr/utils/dict/ppocrv5_dict.txt` | 16,6 MB + 74 KB | Apache-2.0 |
| `rec_ko_ppocrv5_mobile.onnx` + `dict_ko_ppocrv5.txt` | PP-OCRv5 korean rec (giống `data/models/`, xem `scripts/download_models.py`); dict: `ppocrv5_korean_dict.txt` | 13,5 MB + 47 KB | Apache-2.0 |

Mỗi ngôn ngữ tải: det 4,8 MB + rec (16,6 MB Trung/Nhật/Anh, hoặc 13,5 MB Hàn) = 18–21 MB. Mỗi file < 20 MB (giới hạn jsDelivr cho file GitHub).

Bộ chạy `onnxruntime-web` 1.22.0 (MIT, Microsoft) — `ort.wasm.min.js` được nhúng vào userscript; `ort-wasm-simd-threaded.{mjs,wasm}` (11 MB) tải từ jsDelivr npm (`vendor/ort/` là bản sao phục vụ test).

Dữ liệu dịch (`data/`): Hán-Việt xem `data/HANVIET_SOURCES.md` (CC-CEDICT: CC BY-SA 4.0; hanviet-pinyin-wordlist: MIT) — dữ liệu phái sinh phải giữ CC BY-SA 4.0.
