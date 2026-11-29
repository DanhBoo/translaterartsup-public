# Chuẩn chất lượng bản dịch tiếng Việt

Dùng cho agent `translation-qa` và cho mọi prompt gửi LLM engine.

## Tên riêng

| Nguồn | Quy tắc | Ví dụ |
| --- | --- | --- |
| Trung | Âm Hán-Việt, viết hoa mỗi âm tiết | 林动 → Lâm Động · 萧炎 → Tiêu Viêm |
| Trung — địa danh, môn phái, công pháp | Hán-Việt | 天玄宗 → Thiên Huyền Tông |
| Nhật | Romaji Hepburn, giữ hậu tố kính ngữ khi có | 佐藤さん → Satou-san |
| Nhật — tên viết bằng kanji kiểu Trung cổ (truyện tiên hiệp Nhật) | Romaji mặc định; Hán-Việt khi glossary chỉ định | |
| Hàn | Romaja (Revised Romanization), họ trước tên, gạch nối tên 2 âm tiết | 성진우 → Sung Jin-woo · 김독자 → Kim Dok-ja |
| Hàn — truyện võ hiệp / murim viết bằng Hán tự | Hán-Việt khi glossary chỉ định | 화산파 → Hoa Sơn phái |
| Anh | Giữ nguyên | Klein Moretti |

Glossary bộ truyện thắng mọi quy tắc trên.

## Xưng hô

- Truyện Trung cổ trang / tiên hiệp: ta – ngươi, hắn, nàng, lão phu, tại hạ, sư phụ, sư huynh.
- Truyện Trung / Nhật hiện đại: tôi – cậu / anh / em theo quan hệ; tránh "ta – ngươi".
- Truyện Hàn: kính ngữ thân mật giữ nguyên dạng romaja khi là cách gọi (hyung, oppa, noona, unnie, sunbae); hậu tố -ssi → gạch nối (Jin-woo-ssi) hoặc "anh / cô" theo ngữ cảnh. Kính ngữ trang trọng (-nim) → "ngài", "tiền bối".
- Truyện Anh: theo quan hệ nhân vật; ngôi ba "anh ấy / cô ấy" trong văn kể hiện đại, "hắn / nàng" trong fantasy.
- Giữ nhất quán xưng hô của một cặp nhân vật suốt chương.

## Câu chữ

- Không sót câu, không thêm ý. Số đoạn bản dịch = số đoạn nguồn (UI song ngữ dựa vào điều này).
- Từ tượng thanh manga / manhwa (ドン, 砰, 쾅) → dịch ngắn hoặc giữ nguyên trong ngoặc.
- Dấu câu kiểu Việt: `「」『』“”` → `“ ”`; `……` → `…`; bỏ khoảng trắng thừa trước dấu câu.
- Không trộn chữ Hán / kana sót lại trong bản dịch (dấu hiệu MT bỏ sót).

## Kiểm tự động (translator / test)

- Bản dịch còn ký tự CJK hoặc Hangul → cờ "sót".
- Tỉ lệ độ dài dịch/nguồn bất thường (zh→vi thường 2.5–4× ký tự; ja→vi 1.8–3×; ko→vi 1.5–2.8×; en→vi 0.9–1.4×) → cờ.
- Số đoạn lệch → cờ.
