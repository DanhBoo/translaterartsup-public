# Bản điện thoại (userscript) — iPhone + Android

Một file userscript tự chứa: **đọc chữ trong ảnh ngay trên điện thoại (OCR)** và **dịch trực tiếp** qua Google Dịch / Microsoft (Edge). Không cần máy tính, không cần máy chủ riêng. Cùng trải nghiệm với extension Chrome: nút nổi, dịch chữ trên trang, dịch ảnh truyện, Hán-Việt, bộ thuật ngữ.

**Link cài (raw):** `https://raw.githubusercontent.com/DanhBoo/translaterartsup-public/main/userscript/translaterartsup.user.js`

## Cài trên iPhone (Safari)
1. Cài app **Userscripts** (App Store, miễn phí, tác giả quoid). Mở app, bấm "Set Directory" chọn một thư mục lưu script (iOS 15.1+; bản mới tự đặt sẵn).
2. Cài đặt iPhone > Safari > Tiện ích mở rộng > **Userscripts** > Bật; cho phép "Mọi trang web" (hoặc từng trang).
3. Trong Safari mở link raw ở trên. Chạm biểu tượng tiện ích (aA) > Userscripts > thấy lời nhắc cài script, bấm **Install**. Cách khác: tải file `.user.js` về và chép vào thư mục Userscripts (Files).
4. Mở trang truyện > nút tròn "文" xuất hiện cạnh phải màn hình.
- Userscripts chỉ chạy script khi bạn đã mở popup của tiện ích ít nhất một lần sau khi sửa file.

## Cài trên Android
- **Firefox**: cài tiện ích **Violentmonkey** (hoặc Tampermonkey) từ trang tiện ích Firefox, rồi mở link raw > bấm *Confirm installation*.
- **Edge Android / Chrome Android**: Chrome Android không hỗ trợ tiện ích; dùng **Firefox** hoặc **Edge** (Edge Android hỗ trợ một số tiện ích, nếu không có Violentmonkey thì dùng Firefox).
- Máy tính (để thử): Violentmonkey / Tampermonkey trên Chrome, Edge, Firefox cũng chạy được.

## Dùng
- **Chạm nút**: dịch trang (chữ + ảnh truyện, ảnh gần màn hình trước, rồi cả trang). Nút hiện `đã xong/tổng` ảnh. Chạm lần nữa: tắt, chữ trả về nguyên văn.
- **Giữ nút (~0,5 s)**: xem bản gốc, thả ra là về bản dịch. **Kéo nút**: đổi chỗ, tự dính mép trái/phải (nhớ theo từng trang web).
- **Ẩn nút**: kéo nút xuống **ⓧ** hiện ở giữa đáy màn hình (nút bị hút khi cách ≤ 70 px, máy rung nhẹ nếu hỗ trợ) rồi thả. Trang trả về y hệt bản gốc (chữ nguyên văn, bỏ lớp phủ ảnh, dừng hàng đợi), nút + bánh răng biến mất, "Dịch web" không tự bật lại tới khi tải lại trang. Toast 3 giây có **Hoàn tác** (hiện lại nút, dịch lại nếu trước đó đang dịch). Không cần tải lại cũng hiện lại được: menu trình quản lý userscript (Violentmonkey/Tampermonkey) → **Hiện nút dịch** hoặc **Dịch trang này** (cần `GM.registerMenuCommand`; app Userscripts trên iOS không có menu này thì tải lại trang). Trạng thái ẩn không lưu: tải lại là có nút lại. Kéo ngắn rồi thả xa ⓧ chỉ đổi chỗ như trước.
- **Bánh răng nhỏ** trên nút: cài đặt — dịch sang (mặc định Việt), **Dịch web** (tự dịch chữ trang không phải tiếng Việt, mặc định bật; trang ngân hàng, mail... đã loại sẵn), máy dịch Google/Microsoft, ngôn ngữ chữ trong ảnh (tự nhận / Nhật / Trung / Hàn / Anh), bộ thuật ngữ (tiên hiệp, võ lâm), độ đục khung dịch, chất lượng OCR, **Xoá bộ nhớ dịch**.
- Tự dịch chỉ dịch **chữ**; ảnh chỉ dịch khi bạn chạm nút (hoặc bật "Tự dịch cả ảnh khi tự dịch") vì OCR tốn pin và dữ liệu.
- Lần đầu dùng OCR trên mỗi trang web: tải bộ chạy 11 MB + model 18–21 MB (lưu trong trình duyệt, lần sau không tải lại; mỗi tên miền một bản vì trình duyệt tách kho lưu trữ). Kết quả dịch ảnh được nhớ lâu dài theo (địa chỉ ảnh, cỡ ảnh, ngôn ngữ đích): mở lại chương là hiện ngay.

## Giới hạn
- OCR đọc tốt chữ in / chữ bóng thoại; chữ viết tay, chữ nghệ thuật, chữ nghiêng nhiều có thể sai. Chữ dọc tiếng Nhật được hỗ trợ ở mức cơ bản (tách từng ô chữ).
- Ảnh rất dài (hàng chục nghìn px) cắt lát 1600 px; điện thoại yếu có thể mất vài giây mỗi lát. Dùng "Chất lượng OCR" = Nhanh (960 px) nếu máy chậm.
- Ảnh trên nền tối: khung dịch màu trắng (chưa tự đổi màu).
- Trang chặn Web Worker / blob bằng CSP: OCR tự chuyển sang luồng chính (trang giật hơn) hoặc báo lỗi — thử bật "OCR trên luồng chính" ở Nâng cao. Chưa kiểm trên thiết bị thật: Safari iOS (Userscripts), Firefox/Violentmonkey Android, Edge — chỉ kiểm trên Chrome giả lập iPhone.
- Userscripts (iOS) chỉ có GM API bất đồng bộ (`GM.*`); script đã viết theo kiểu đó.
- Máy dịch miễn phí không chính thức, có thể bị giới hạn tốc độ (script tự nghỉ 2 phút rồi thử máy kia).

## Quyền riêng tư
- OCR chạy **trên điện thoại**: ảnh không bị gửi đi để đọc chữ.
- Chữ trên trang và chữ đọc từ ảnh được **gửi tới Google Dịch hoặc Microsoft (Edge)** để dịch. Ảnh cần tải qua `GM.xmlHttpRequest` (có Referer của trang) từ chính máy chủ ảnh.
- Model và dữ liệu Hán-Việt tải từ jsDelivr (CDN của kho GitHub công khai). Không có máy chủ riêng, không thu thập dữ liệu.

## Ghi công
OCR: PaddleOCR PP-OCRv5 (Apache-2.0) qua RapidOCR; chạy bằng onnxruntime-web (MIT). Hán-Việt: Thiều Chửu / Trần Văn Chánh, hanviet-pinyin-wordlist (MIT), CC-CEDICT (CC BY-SA 4.0). Chi tiết: `userscript/models/LICENSES.md`.

## Cho người phát triển
- Mã nguồn `userscript/src/*.js`; `node userscript/build.mjs [--repo owner/repo] [--ref main|tag]` ghép thành `translaterartsup.user.js` (kèm `ort.wasm.min.js`) và chép `data/` cần dùng. jsDelivr cache `@main` tới ~12 giờ: khi phát hành hãy tag rồi build với `--ref <tag>`.
- Test: `python userscript/test/serve.py 8837 userscript` rồi `node userscript/test/run.mjs fixtures|text|auto|ui|live <url> [--mobile] [--cpu 4]` (Chrome riêng, cổng 9340, profile tạm). Ảnh: `docs/qc/screens/mobile-*.png`.
