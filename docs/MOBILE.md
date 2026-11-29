# Bản điện thoại (userscript) — iPhone + Android

Một file userscript tự chứa: **đọc chữ trong ảnh ngay trên điện thoại (OCR)** và **dịch trực tiếp** qua Google Dịch / Microsoft (Edge). Không cần máy tính, không cần máy chủ riêng. Cùng trải nghiệm với extension Chrome: nút nổi, dịch chữ trên trang, dịch ảnh truyện, Hán-Việt, bộ thuật ngữ.

**Link cài (raw):** `https://raw.githubusercontent.com/DanhBoo/translaterartsup-public/main/userscript/translaterartsup.user.js`

## Cài trên iPhone (Safari)
1. Cài app **Userscripts** (App Store, miễn phí, tác giả quoid). Mở app, bấm "Set Directory" chọn một thư mục lưu script (iOS 15.1+; bản mới tự đặt sẵn). Script không dùng cú pháp mới hơn Safari 15.1 (build chặn lookbehind regex).
2. Cài đặt iPhone > Safari > Tiện ích mở rộng > **Userscripts** > Bật; cho phép "Mọi trang web" (hoặc từng trang).
3. Trong Safari mở link raw ở trên. Chạm biểu tượng tiện ích (aA) > Userscripts > thấy lời nhắc cài script, bấm **Install**. Cách khác: tải file `.user.js` về và chép vào thư mục Userscripts (Files).
4. Mở trang truyện > nút nổi (ô bo góc mờ kiểu AssistiveTouch, hai vòng tròn trắng) xuất hiện cạnh phải màn hình. Sau 3 giây không chạm nút mờ đi (45%), chạm là rõ lại.
- Userscripts chỉ chạy script khi bạn đã mở popup của tiện ích ít nhất một lần sau khi sửa file.

## Cài trên Android
- **Firefox**: cài tiện ích **Violentmonkey** (hoặc Tampermonkey) từ trang tiện ích Firefox, rồi mở link raw > bấm *Confirm installation*.
- **Edge Android / Chrome Android**: Chrome Android không hỗ trợ tiện ích; dùng **Firefox** hoặc **Edge** (Edge Android hỗ trợ một số tiện ích, nếu không có Violentmonkey thì dùng Firefox).
- Máy tính (để thử): Violentmonkey / Tampermonkey trên Chrome, Edge, Firefox cũng chạy được.

## Dùng
- **Chạm nút**: dịch trang (chữ + ảnh truyện, ảnh gần màn hình trước, rồi cả trang). Nút hiện `đã xong/tổng` ảnh (vòng cung trắng quay khi đang làm; chữ `Vi` + quầng sáng khi đã dịch; chấm đỏ nhỏ ở góc khi lỗi). Chạm lần nữa: tắt, chữ trả về nguyên văn.
- **Giữ nút (~0,5 s)**: xem bản gốc, thả ra là về bản dịch. **Kéo nút**: đổi chỗ, tự dính mép trái/phải (nhớ theo từng trang web).
- **Ẩn nút**: kéo nút xuống **ⓧ** hiện ở giữa đáy màn hình (nút bị hút khi cách ≤ 70 px, máy rung nhẹ nếu hỗ trợ) rồi thả. Trang trả về y hệt bản gốc (chữ nguyên văn, bỏ lớp phủ ảnh, dừng hàng đợi), nút + bánh răng biến mất, "Dịch web" không tự bật lại tới khi tải lại trang. Toast 3 giây có **Hoàn tác** (hiện lại nút, dịch lại nếu trước đó đang dịch). Không cần tải lại cũng hiện lại được: menu trình quản lý userscript (Violentmonkey/Tampermonkey) → **Hiện nút dịch** hoặc **Dịch trang này** (cần `GM.registerMenuCommand`; app Userscripts trên iOS không có menu này thì tải lại trang). Trạng thái ẩn không lưu: tải lại là có nút lại. Kéo ngắn rồi thả xa ⓧ chỉ đổi chỗ như trước.
- **Bánh răng nhỏ** trên nút: cài đặt — dịch sang (mặc định Việt), **Dịch web** (tự dịch chữ trang không phải tiếng Việt, mặc định bật; luôn bỏ qua thư/chat/ngân hàng/thanh toán, trang có ô mật khẩu, IP nội bộ `192.168.x.x`/`10.x`, `localhost`, `*.local`/`.lan`; danh sách riêng của bạn được cộng thêm, bấm nút tay vẫn dùng được), máy dịch Google/Microsoft, ngôn ngữ chữ trong ảnh (tự nhận / Nhật / Trung / Hàn / Anh), bộ thuật ngữ (tiên hiệp, võ lâm), độ đục khung dịch, chất lượng OCR, **Xoá bộ nhớ dịch**.
- Tự dịch chỉ dịch **chữ**; ảnh chỉ dịch khi bạn chạm nút (hoặc bật "Tự dịch cả ảnh khi tự dịch") vì OCR tốn pin và dữ liệu.
- Model (bộ chạy wasm 11 MB + det 4,8 MB + rec 13–17 MB) tải bằng `fetch` thường từ jsDelivr (không cookie, không Referer); nếu trang chặn thì tự chuyển sang `GM.xmlHttpRequest`. Mặc định **không** chép model vào IndexedDB của từng trang web (tránh 30 MB x số trang): lần sau lấy lại từ bộ nhớ đệm HTTP của trình duyệt/trình quản lý. Muốn dùng offline: Nâng cao > "Lưu model trong trang này". URL model có `?v=<phiên bản>` để đổi bản.
- OCR tự chọn model Hàn / Trung-Nhật **theo từng lát ảnh** (gợi ý theo ảnh trước, kết quả kém hoặc sai hệ chữ thì thử model kia) nên trang lẫn Nhật/Trung/Hàn vẫn đúng; model thứ hai chỉ tải khi cần.
- Kết quả dịch ảnh nhớ theo (địa chỉ ảnh, cỡ ảnh, ngôn ngữ đích), có giới hạn 3000 ảnh / 200 MB trong IndexedDB và 300 ảnh trong RAM (xoá cái cũ nhất); ảnh `blob:`/`data:` không lưu lâu dài. Ảnh lỗi tự thử lại 2 lần (sau 6 s, 25 s), sau đó bấm dấu đỏ để thử lại.

- **Lỗi dịch chữ**: tự thử lại 3 lần trong lượt (1,5 s, 4 s), sau đó hẹn giờ thử lại tối đa 3 lượt (~12 s một lượt). Còn đoạn chưa dịch được thì nút có **chấm đỏ** (tiêu đề nút ghi số đoạn); bấm tắt rồi bật, hoặc DOM đổi, là dịch bù. Ẩn / tắt nút giữa chừng dừng gửi ngay (không gửi thêm lô nào), Hoàn tác dịch lại phần còn thiếu.
- **Ẩn khi đang tải model**: tiến độ tải hiện ở khe riêng phía trên, không đè nút Hoàn tác; ẩn nút huỷ tải, dừng OCR, kết thúc worker, gỡ lớp phủ và nhả ảnh đã giải mã (dựng lại khi cần). Worker OCR cũng tự nhả sau 90 s không dùng.

## Giới hạn
- OCR đọc tốt chữ in / chữ bóng thoại; chữ viết tay, chữ nghệ thuật, chữ nghiêng nhiều có thể sai. Chữ dọc tiếng Nhật được hỗ trợ ở mức cơ bản (tách từng ô chữ).
- Ảnh rất dài (hàng chục nghìn px) cắt lát 1600 px; điện thoại yếu có thể mất vài giây mỗi lát. Dùng "Chất lượng OCR" = Nhanh (960 px) nếu máy chậm.
- Ảnh trên nền tối: khung dịch màu trắng (chưa tự đổi màu).
- OCR không còn dùng `import(blob:)`: glue của onnxruntime-web được nhúng sẵn, wasm đưa qua `wasmBinary`, đơn luồng. Web Worker (dựng từ blob) chỉ là tối ưu: không khởi động trong 4 s (CSP, Violentmonkey) thì chạy trên luồng chính, nhường luồng giữa các bước nên cuộn vẫn mượt hơn. Riêng trang có CSP `script-src` **không** có `'wasm-unsafe-eval'` thì trình duyệt cấm biên dịch WebAssembly trong thế giới của trang (đã thử: OCR báo lỗi). Content script của Violentmonkey/Userscripts dùng CSP của tiện ích nên thường không dính. Chưa kiểm trên thiết bị thật: Safari iOS (Userscripts), Firefox/Violentmonkey Android, Edge — chỉ kiểm trên Chrome giả lập iPhone (main world + isolated world).
- Userscripts (iOS) chỉ có GM API bất đồng bộ (`GM.*`); script đã viết theo kiểu đó.
- OCR trên luồng chính (khi trang chặn Web Worker / iOS): bộ phát hiện chữ chạy theo từng dải ảnh (224 hàng + lề 64), nhận dạng từng dòng một, nhường luồng giữa các bước. Đo trên Chrome giả lập iPhone: tác vụ dài nhất 161 ms ở tốc độ CPU 1x (0 tác vụ > 200 ms); ở CPU 4x vẫn có tác vụ dài (xem T25 trong TASKS.md), nên máy yếu thấy giật khi mới nạp model. Kết quả chữ hơi khác OCR bằng worker (chia dải, nhận dạng không gộp lô) nhưng cùng mức chất lượng trên ảnh thử.
- Máy dịch miễn phí không chính thức, có thể bị giới hạn tốc độ (script tự nghỉ 2 phút rồi thử máy kia).

## Quyền riêng tư
- OCR chạy **trên điện thoại**: ảnh không bị gửi đi để đọc chữ.
- Chữ trên trang và chữ đọc từ ảnh được **gửi tới Google Dịch hoặc Microsoft (Edge)** để dịch. Yêu cầu dịch gửi `anonymous` (không cookie Google/Microsoft, không Referer). Ảnh tải qua `GM.xmlHttpRequest` từ chính máy chủ ảnh với Referer chỉ là gốc trang (không lộ đường dẫn/query).
- **"Dịch web" mặc định BẬT** (chủ ý của người dùng): trang không phải tiếng đích — kể cả tiếng Anh — được tự động gửi chữ tới Google/Microsoft. Giảm rủi ro: danh sách loại trừ có sẵn (thư, chat, ngân hàng, thanh toán, IP nội bộ, `localhost`, `*.local`...) luôn áp dụng ở chế độ tự động; trang có ô mật khẩu / mã một lần không tự dịch và đang dịch tự mà ô mật khẩu hiện ra thì dừng; thêm tên miền riêng ở Cài đặt > "Không tự dịch các trang"; tắt hẳn bằng công tắc "Dịch web". Bấm nút tay vẫn dịch mọi trang.
- Model và dữ liệu Hán-Việt tải từ jsDelivr (CDN của kho GitHub công khai). Không có máy chủ riêng, không thu thập dữ liệu.

## Ghi công
OCR: PaddleOCR PP-OCRv5 (Apache-2.0) qua RapidOCR; chạy bằng onnxruntime-web (MIT). Dữ liệu: hanviet-pinyin-wordlist (MIT), Wiktionary qua kaikki.org (CC BY-SA 4.0), CC-CEDICT (CC BY-SA 4.0), Unihan (Unicode License). Chi tiết: `userscript/models/LICENSES.md`.

## Cho người phát triển
- Mã nguồn `userscript/src/*.js`; `node userscript/build.mjs [--repo owner/repo] [--ref main|tag]` ghép thành `translaterartsup.user.js` (kèm `ort.wasm.min.js` + glue wasm nhúng sẵn) và chép `data/` cần dùng. Giữ `@main` mặc định (SHA của kho công khai khác kho riêng); `--repo/--ref` ghim cả `CDN_BASE_DEFAULT` lẫn `UPDATE_URL`/`@downloadURL`; `@version` lấy từ `TAS_VERSION` trong `core.js`. Bản clone mới: `vendor/ort/ort-wasm-simd-threaded.mjs` (không nằm trong git) tự tải từ jsDelivr npm `onnxruntime-web@1.22.0` và kiểm SHA-256; `--fetch-wasm` tải thêm file `.wasm` (chỉ cần cho test). Wasm khi chạy cũng bị kiểm SHA-256 cố định (`ORT_WASM_SHA256`) trước khi dùng. `node userscript/test/unit.mjs`: kiểm hậu xử lý / glossary / tên riêng (cùng ca với `tests/test_translator_t24.py`; file model gắn `?v=<MODEL_VERSION>` để đổi bản. `node userscript/build.mjs --test` xuất `translaterartsup.test.user.js` có móc kiểm thử và cho nguồn `http://127.0.0.1`; bản phát hành bị cắt móc `__TAS_HARNESS__` và chỉ nhận nguồn model `https://`.
- Test: `node userscript/build.mjs --test`; `python userscript/test/serve.py 8837 userscript`; `TAS_PORT=9370 node userscript/test/run.mjs fixtures|text|auto|ui|dismiss|csp|mixed|button|peekdrag|inflight|texterr|dlclobber|longtask|idb|sha|connect|live <url> [--mobile] [--cpu 4] [--world iso]` (Chrome riêng, profile tạm). `csp`: trang CSP `script-src 'self' 'wasm-unsafe-eval'` không blob:; `mixed`: ảnh Nhật/Trung/Hàn lẫn nhau; `--world iso`: nạp script vào isolated world (mô phỏng content script); `button`: ảnh nút trên nền trắng/đen. Ảnh: `docs/qc/screens/mobile-*.png`, `button-*.png`.
