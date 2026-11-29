# Nguồn dữ liệu Hán-Việt và ghi công

Các file `data/hanviet.json` và `data/hanviet_phrases_auto.json` do `scripts/build_hanviet.py` sinh ra từ các nguồn dưới đây. Hai file này có chứa dữ liệu CC BY-SA 4.0, nên **được phân phối theo CC BY-SA 4.0** (https://creativecommons.org/licenses/by-sa/4.0/). Ai chia sẻ lại hoặc sửa hai file này phải giữ ghi công ở đây và dùng cùng giấy phép. Mã nguồn của dự án không chịu giấy phép này.

`data/hanviet_overrides.json` và `data/hanviet_phrases.json` do dự án chọn tay.

| Nguồn | Phiên bản đã dùng | Giấy phép | Lấy gì | Ghi công bắt buộc |
| --- | --- | --- | --- | --- |
| [hanviet-pinyin-wordlist](https://github.com/ph0ngp/hanviet-pinyin-wordlist) — Phong Phan | commit `b9923df` (main, tải 2026-11-29), file `hanviet.csv` | MIT | Âm Hán-Việt của 10.5k chữ phồn thể, tách theo từng pinyin. Đây là nguồn chính cho âm từng chữ, dùng thêm để chọn âm trong cụm | Giữ dòng "Copyright (c) 2024 Phong Phan" và toàn văn MIT (xem bên dưới) |
| Wiktionary tiếng Anh, mục chữ Hán tiếng Việt, trích qua [kaikki.org](https://kaikki.org/dictionary/Vietnamese/) (Wiktextract, Tatu Ylonen) | bản trích ngày 2026-10-30 | CC BY-SA 4.0 và GFDL | Âm có nhãn `han-viet-reading` / `nom-reading` của khoảng 2.1k chữ, dùng để bổ sung âm và để nhận diện âm Nôm trong Unihan | "Dữ liệu từ Wiktionary (https://en.wiktionary.org), các tác giả Wiktionary, CC BY-SA 4.0. Trích xuất bởi Wiktextract / kaikki.org." Đã biến đổi: chỉ giữ âm đọc, sắp xếp lại, chuẩn hoá vị trí dấu thanh |
| [CC-CEDICT](https://www.mdbg.net/chinese/dictionary?page=cc-cedict) — MDBG và cộng đồng CC-CEDICT | bản 2026-11-29 (`cedict_1_0_ts_utf-8_mdbg.zip`) | CC BY-SA 4.0 | Chỉ lấy mặt chữ và pinyin của từ (không lấy nghĩa), để chọn âm Hán-Việt cho chữ đa âm trong cụm. Kết quả nằm ở `hanviet_phrases_auto.json` | "Dựa trên CC-CEDICT (https://cc-cedict.org), CC BY-SA 4.0. Referenced works: CEDICT — Copyright (C) 1997, 1998 Paul Andrew Denisowski." Đã biến đổi: thay pinyin bằng âm Hán-Việt, chỉ giữ cụm có chữ đa âm |
| [Unihan](https://www.unicode.org/charts/unihan.html) (`kVietnamese`, `kMandarin`, `kHanyuPinlu`, biến thể giản/phồn) — Unicode, Inc. | Unicode 18.0.0 (`Unihan.zip`, 2026-07-31) | [Unicode License v3](https://www.unicode.org/license.txt) | Âm dự phòng cho chữ hiếm, sau khi lọc âm Nôm; tần suất pinyin để xếp âm; bảng giản ↔ phồn | "© Unicode, Inc. Dữ liệu Unicode dùng theo Unicode License v3." |

Tải lại nguồn vào `data/raw/` (thư mục này không commit):

```
data/raw/Unihan.zip                                     https://www.unicode.org/Public/UCD/latest/ucd/Unihan.zip
data/raw/hanviet-pinyin-wordlist/hanviet.csv            https://raw.githubusercontent.com/ph0ngp/hanviet-pinyin-wordlist/main/hanviet.csv
data/raw/kaikki/kaikki.org-dictionary-Vietnamese.jsonl  https://kaikki.org/dictionary/Vietnamese/kaikki.org-dictionary-Vietnamese.jsonl
data/raw/cedict/cedict.zip                              https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.zip
```

Sau đó chạy `.venv\Scripts\python scripts\build_hanviet.py`.

## Giấy phép MIT — hanviet-pinyin-wordlist

```
Copyright (c) 2024 Phong Phan

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
associated documentation files (the "Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the
following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial
portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT
LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO
EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE
USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## data/zh_words.txt

Danh sách từ tiếng Trung thông dụng, sinh bằng `scripts/build_zh_words.py` từ CC-CEDICT (https://cc-cedict.org, CC BY-SA 4.0). Dùng để loại từ thường khi tự nhận tên riêng. File này theo giấy phép CC BY-SA 4.0.
