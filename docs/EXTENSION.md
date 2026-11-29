# Extension "Dịch web" (Chrome / Edge)

Dịch web như Google Dịch: mở trang nào cũng tự dịch (chữ + ảnh truyện) sang **ngôn ngữ đích** bạn chọn (mặc định tiếng Việt, đổi tuỳ ý). Một nút vuông bo góc 44px, mờ trong suốt, nổi trên màn hình (kiểu AssistiveTouch của iPhone; mờ còn 45% sau 3 giây không dùng, rê chuột vào thì rõ lại; đang dịch có vòng cung trắng + "x/N", dịch xong có quầng sáng nhẹ, lỗi có chấm đỏ nhỏ) để bật / tắt cho trang đang xem.

- **Dịch web** (popup, mặc định **bật**): mọi trang bạn mở mà **chưa ở ngôn ngữ đích** được tự dịch. Nguồn tự nhận cho mọi ngôn ngữ máy chủ hỗ trợ. Trang đã ở ngôn ngữ đích thì bỏ qua (nhận bằng `<html lang>`; chữ viết riêng CJK / kana / Hangul / Cyrillic / Thái / Ả Rập; chữ Việt đặc trưng; với trang Latin không khai báo `lang` thì xét trường `detected` của lô dịch đầu tiên — trùng ngôn ngữ đích thì dừng và trả trang về nguyên văn).
- **Không tự dịch** các trang trong danh sách *Không dịch các trang:* (popup, sửa được; mặc định: `mail.google.com`, `accounts.google.com`, `*.bank`, vài ngân hàng / ví VN, `paypal.com`, `localhost`, `127.0.0.1`), trang đang hiện **ô mật khẩu**, tab nền (chờ tới khi bạn mở tab), trang `chrome://` / trang extension (extension không chạy ở đó). Bấm nút tay vẫn dịch được những trang này.
- **Bấm nút** trên trang đang dịch (kể cả trang tự dịch) → **tắt**: ẩn lớp phủ, chữ trả đúng nguyên văn, hàng đợi ảnh tạm dừng nhưng **giữ mọi kết quả**. Bấm lại → hiện ngay các ảnh / lát đã dịch, bộ đếm tiếp tục (vd. 4/113 → 5/113…), chỉ dịch phần còn thiếu. Trang tắt tay không tự bật lại cho tới khi bạn tải trang mới (hoặc bấm nút).
- Chế độ dịch web **không tự tắt** khi cuộn, đổi cỡ cửa sổ hay bấm vào trang. Chỉ **bấm nút lại / Esc / Alt+T / nút trong popup** mới tắt, và trang về y hệt trước khi bật.
- **Nội dung xuất hiện sau** (popup / menu mở bằng nút bấm, bình luận và danh sách tải thêm, chương kế (SPA), chữ bị React / Vue vẽ lại về bản gốc) được dịch dần: chỉ phần mới, không dịch lại cả trang. Chuỗi lặp lại lấy từ bộ nhớ, không gọi máy chủ.
- Chọn *Chỉ dịch khung đang nhìn* trong popup thì nút làm như bản đầu: dịch phần đang thấy, cuộn quá ~40px là bản dịch biến mất.
- **Ẩn nút bằng cách kéo vào ⓧ** (kiểu bong bóng chat): khi kéo nút, ⓧ hiện giữa đáy cửa sổ; thả vào đó → tắt dịch trang (chữ trả nguyên văn, bỏ lớp phủ ảnh, dừng hàng đợi + observer), ẩn nút, "Dịch web" không tự bật lại trên tab này tới khi tải lại. Toast 3 giây có **Hoàn tác**. Hiện lại không cần tải lại: popup → **Hiện nút dịch trên tab này**, menu chuột phải → **Hiện nút dịch**, hoặc **Alt+T** (hiện lại và dịch). Trạng thái ẩn không lưu qua lần tải lại.
- **Tắt hẳn extension cho một trang web** (popup → *Bật extension trên …* bỏ chọn): không chèn gì vào trang, không có nút, phím tắt / menu / tự dịch đều không làm gì.

Bản dịch do **máy chủ dịch chạy trên máy bạn** (`run.bat`, http://127.0.0.1:8765) làm. Extension chỉ gửi nội dung tới máy chủ local này.

## Cài đặt

1. Tải mã nguồn từ GitHub (nút **Code → Download ZIP**, giải nén) hoặc `git clone`.
2. Chạy máy chủ dịch: mở `run.bat` (cửa sổ đen phải mở suốt lúc dùng).
3. Chrome: vào `chrome://extensions` → bật **Developer mode** (góc phải trên) → **Load unpacked** → chọn thư mục `extension` trong mã nguồn.
   Edge: vào `edge://extensions` → bật **Developer mode** (cột trái) → **Load unpacked** → chọn thư mục `extension`.
4. Ghim icon extension lên thanh công cụ (biểu tượng mảnh ghép → ghim) để mở cài đặt nhanh.
5. Tab đã mở từ trước khi cài: tải lại trang (F5) để nút nổi hiện ra. (Phím tắt / menu chuột phải vẫn chạy được mà không cần tải lại.)

Cập nhật code mới: thay thư mục `extension`, vào `chrome://extensions` → bấm nút ⟳ (Reload) của extension → quay lại tab bấm **F5**. (Không F5 thì tab vẫn chạy bản content script cũ.) Bản này thêm quyền `unlimitedStorage` (lưu bộ nhớ dịch bền); Chrome có thể hỏi lại quyền khi nạp lại.

## Cách dùng

| Thao tác | Kết quả |
| --- | --- |
| Mở trang ngoại ngữ (Dịch web bật) | Tự dịch. Nút hiện tiến độ `5/23` (ảnh đã xong / tổng số ảnh), xoay khi còn đang dịch, viền xanh khi xong hết, đỏ khi lỗi. |
| Bấm nút nổi | Tắt dịch trang đang dịch; trang chưa dịch thì bật dịch (cả trang, hoặc phần đang thấy nếu chọn chế độ đó). |
| **Esc** | Tắt dịch. |
| Bấm dấu **!** đỏ ở góc một ảnh | Dịch lại ảnh đó (ảnh lỗi). Chấm xám / vòng xanh nhỏ ở góc ảnh = đang chờ / đang dịch. |
| Cuộn trang | Giữ nguyên bản dịch, khung dịch dính theo ảnh. (Chế độ khung nhìn: cuộn quá ~40px thì bỏ bản dịch.) |
| **Giữ nút ≥ 0,6 giây** | Xem bản gốc (ảnh + chữ) trong lúc giữ; thả tay là hiện lại bản dịch. |
| Bấm vào một khung dịch trên ảnh | Chế độ khung nhìn: ẩn / hiện riêng khung đó. (Chế độ cả trang: khung không chặn chuột; muốn xem gốc thì giữ nút.) |
| Kéo nút | Đổi chỗ; thả ra nút tự dính mép trái / phải. Vị trí nhớ riêng cho từng trang web. |
| **Alt+T** | Như bấm nút (bật / tắt dịch web). |
| **Alt+Y** | Bật / tắt "Tự dịch khi dừng cuộn" (chế độ khung nhìn). |
| Chuột phải → **Dịch vùng nhìn thấy** | Như bấm nút. |

Đổi phím tắt: popup → *Máy chủ dịch* → **Đổi phím tắt**, hoặc vào `chrome://extensions/shortcuts` (Edge: `edge://extensions/shortcuts`).
`Alt+Shift+T` không dùng được vì Chrome đã giữ tổ hợp này (đưa focus lên thanh công cụ), nên tự dịch dùng `Alt+Y`.

Dịch bằng tay trên một trang rồi bấm sang trang khác **cùng tab, cùng tên miền** → tự dịch tiếp (nhớ bằng `sessionStorage` của tab).

### Cài đặt (bấm icon extension)

- **Dịch web** (bật / tắt) + **sang** *ngôn ngữ đích* (cùng một hàng).
- **Không dịch các trang:** mỗi dòng một tên miền (`a.com` gồm cả subdomain; `*.bank` = mọi tên miền `.bank`).
- **Bật extension trên <trang này>**: tắt hẳn cho một trang web.
- **Chế độ bấm nút**: *Dịch cả trang (mặc định)* hoặc *Chỉ dịch khung đang nhìn* (đường chụp màn hình).
- **Chữ trên trang (nguồn)**, **Engine** (lấy từ máy chủ; Google / Microsoft / MyMemory / LLM), **Ngôn ngữ chữ trong ảnh (OCR)**, **Glossary** (tên riêng theo bộ truyện).
- **Dịch chữ trong ảnh** (mặc định bật), **Dịch chữ trên trang** (mặc định bật; bỏ qua ô nhập, vùng soạn thảo, code, `translate="no"` / `notranslate`, chữ đã ở ngôn ngữ đích khi đích là tiếng Việt).
- **Giữ khi cuộn** (mặc định tắt, chế độ khung nhìn), **Tự dịch khi dừng cuộn** (mặc định tắt, chế độ khung nhìn; dừng cuộn 0,7 giây là dịch phần mới thấy), **Độ đục khung dịch** (mặc định 96%).
- **Bộ nhớ dịch**: số ảnh / đoạn chữ / dung lượng đang lưu + nút **Xoá bộ nhớ dịch**.
- **Máy chủ dịch**: địa chỉ backend (mặc định `http://127.0.0.1:8765`; chỉ nhận 127.0.0.1 / localhost), nút mở web app đầy đủ.

## Quyền extension xin và lý do

| Quyền | Dùng để |
| --- | --- |
| `storage` | Lưu cài đặt (đồng bộ theo tài khoản trình duyệt) và vị trí nút theo từng trang (chỉ trên máy). |
| `unlimitedStorage` | Bộ nhớ dịch bền (`chrome.storage.local`): ảnh đã dịch (tối đa ~5000 ảnh / 50 MB, bỏ cũ nhất) và cặp chữ gốc → bản dịch (mỗi bộ cài đặt ≤ 3000 đoạn, ≤ 4 bộ). Mở lại chương cũ là có bản dịch ngay, không gọi máy chủ. Không lưu ảnh gốc, chỉ khung dịch + toạ độ. |
| `declarativeNetRequestWithHostAccess` | Đặt `Referer` = trang đang đọc cho request tải ảnh của extension (nhiều site truyện chặn ảnh nếu thiếu Referer). Chỉ áp cho request do extension tạo, quy tắc tạm theo phiên. |
| `activeTab` | Chụp tab khi bấm Alt+T / menu chuột phải / popup. |
| `contextMenus` | Mục "Dịch vùng nhìn thấy" khi chuột phải. |
| `scripting` | Nạp phần dịch (`content.js`, `pagemode.js`) vào trang **khi cần** (bấm nút / Alt+T / Dịch web quyết định dịch) và chèn nút vào tab mở từ trước khi cài. |
| `<all_urls>` (host) | Hiện nút nổi trên mọi trang, tự dịch và chụp khung nhìn khi bấm **nút trong trang** hoặc ở chế độ tự dịch. |
| `http://127.0.0.1/*`, `http://localhost/*` | Gọi máy chủ dịch local (mọi cổng). |

**Đánh đổi của `<all_urls>`:** `chrome.tabs.captureVisibleTab` chỉ chạy khi có `activeTab` (cấp tạm thời khi bạn bấm icon / phím tắt / menu chuột phải) hoặc `<all_urls>`. Cú bấm vào nút nằm **trong trang** không cấp `activeTab`, chế độ tự dịch khi dừng cuộn và "Dịch web" thì không có cú bấm nào — nên bắt buộc cần `<all_urls>`. Vì vậy Chrome sẽ cảnh báo "Đọc và thay đổi tất cả dữ liệu của bạn trên mọi trang web". Thực tế extension:

- chỉ gửi nội dung trang tới máy chủ dịch local đã cấu hình (địa chỉ ngoài 127.0.0.1 / localhost bị từ chối);
- máy chủ local sau đó gọi engine dịch bạn chọn (Google / Microsoft / MyMemory / LLM) — giống web app;
- trang trong danh sách loại trừ, trang có ô mật khẩu, trang bị tắt không bao giờ bị tự gửi đi.

Ảnh chụp màn hình chỉ nằm trong bộ nhớ của extension tới khi gửi cho máy chủ (tối đa 60 giây), không lưu ra đĩa.

## Nhẹ khi tải trang: nạp phần nặng theo yêu cầu

Chỉ **`boot.js`** (+ `common.js`) chạy trên mọi trang: dựng nút nổi nếu trang chưa bị tắt, quyết định tự dịch. Không MutationObserver / IntersectionObserver / scroll listener ở đó (chỉ `resize`, `visibilitychange`, `runtime.onMessage`, `storage.onChanged`, và `navigation.navigatesuccess` để bắt chuyển trang SPA). Khi cần dịch, `boot.js` nhờ background `chrome.scripting.executeScript` nạp `content.js` + `pagemode.js` (≈ 20–50 ms) rồi gọi. Đo bằng trace thật (Chrome 158, `test/measure.mjs load`; parse + chạy mỗi lần tải trang, trang thường):

| | Trước (3 file mọi trang) | Sau (`boot.js` + `common.js`) |
| --- | --- | --- |
| EvaluateScript tổng | ≈ 2,5 ms | ≈ 1,2–1,8 ms |
| Listener / observer đăng ký lúc tải | 10 listener window + MutationObserver + storage / message | resize + visibilitychange + storage / message (+ observer chỉ khi dịch) |
| Cửa sổ đo "bấm → khung dịch đầu tiên trong khung nhìn" (naver 신의 탑 3화 / 4화, ảnh 690×~14000 px) | 13,9 s / 11,8 s | 1,7 s / 2,1 s |

Phần lớn "chậm lúc đầu" nằm ở dịch ảnh dài chứ không ở nạp script: xem mục dưới.

## Chế độ dịch web (`pagemode.js`) hoạt động thế nào

1. **Tìm ảnh**: `<img>` (kể cả `srcset` / `currentSrc`; ảnh lazy-load chưa có `src` thật thì lấy thẳng `data-src`, `data-original`, `data-srcset`…), `<picture>`, phần tử có `background-image`, `<canvas>`. Bỏ ảnh hiển thị nhỏ hơn 200×150, ảnh ẩn, ảnh có class/id kiểu avatar / icon / logo / banner / ads; khi có ≥ 3 ảnh lớn thì bỏ ảnh hẹp hơn 40% độ rộng ảnh điển hình (cột đọc chính). Quét lại khi DOM đổi, ảnh load xong, mỗi 1,5 giây; URL trang đổi (SPA, sang chương khác) thì làm lại từ đầu.
2. **Hàng đợi**: dịch **tất cả** ảnh. Thứ tự: ảnh đang hiện (trên xuống) → ảnh phía dưới (gần trước) → ảnh phía trên. 2 ảnh song song (+1 chỗ riêng cho ảnh đang hiện). Cuộn tới đâu hàng đợi tự sắp lại; ảnh mới thêm (cuộn vô hạn) tự vào hàng. Tắt chế độ thì hàng đợi dừng, các yêu cầu đang chạy **vẫn chạy nốt** vào bộ nhớ.
3. **Lấy điểm ảnh**: service worker tải URL ảnh bằng `fetch(url, {credentials: "include"})` (mạng + cookie của trình duyệt), kèm `Referer` = trang đang đọc (declarativeNetRequest). `blob:` / `data:` / `<canvas>` thì content script đọc ngay trong trang. Không tải được hoặc canvas bị taint → **dự phòng**: khi ảnh đang hiện thì chụp khung nhìn rồi OCR (chỉ giữ khối nằm trong ảnh đó; phần mới cuộn tới được chụp tiếp, và chụp lại sau mỗi thao tác phím / bấm / chạm vì trình đọc lật trang vẽ trang mới lên cùng một phần tử).
4. **Ảnh dài — lát đang hiện trước, hiện dần**: cắt lát ~1600px cao, chồng 120px (ảnh rộng hơn 2400px thì thu nhỏ trước). Lát phủ **vùng đang nhìn** được dịch **đầu tiên** (đặt giữa vùng nhìn, không cắt đôi), rồi các lát còn lại từ gần tới xa. Mỗi lát xong là khung của nó hiện ngay (service worker gửi `tas:page-part` về tab), không chờ cả ảnh. Khối nằm trong vùng chồng được gộp (giao > 40% hoặc cùng chữ → giữ bản lớn hơn). Backend OCR xử lý tuần tự nên gửi 2 lát song song không nhanh hơn.
5. **Bộ nhớ dịch** (không bao giờ tính lại cái đã có):
   - *RAM của tab*: kết quả từng ảnh (kể cả ảnh dài dịch dở) giữ qua tắt / bật; yêu cầu đang chạy được nối lại thay vì gửi lại.
   - *Bền* (`chrome.storage.local`, LRU ≤ ~5000 ảnh / 50 MB): khoá = URL ảnh + (ngôn ngữ OCR | đích | engine | glossary); mỗi mục ghi các đoạn [y0, y1] đã dịch của ảnh nên **ảnh dài dịch dở chỉ dịch tiếp phần thiếu**; ảnh đổi kích thước thì làm lại. Khoá theo URL (chưa gồm kích thước ảnh vì kích thước chỉ biết sau khi tải); URL có token đổi mỗi lần thì không trúng bộ nhớ.
   - *Chữ*: cặp chữ gốc → bản dịch theo (nguồn | đích | engine | glossary | tự nhận tên), LRU ≤ 3000 đoạn; trong trang thêm một Map (≤ 4000) để chuỗi lặp hiện tức thì không qua service worker.
   Nút **Xoá bộ nhớ dịch** ở popup xoá phần bền (tab đang mở vẫn giữ RAM tới khi tải lại).
6. **Lớp phủ**: mỗi ảnh một khối `position:absolute` trong một lớp cố định của Shadow DOM, đặt theo `getBoundingClientRect()` (gom bằng `requestAnimationFrame`, `ResizeObserver`); khung đặt theo tỉ lệ ảnh nên co theo kích thước hiển thị; `pointer-events: none`. Chữ tự co (≥ 10px).
7. **Chữ trên trang và nội dung mới**: dịch dần từ 1 màn hình trên đến 3 màn hình dưới khung nhìn (lô qua `/api/translate/batch`). Một `MutationObserver` duy nhất (`childList` + `characterData` + thuộc tính ảnh lazy; chỉ tồn tại khi dịch web bật) gom phần thêm / đổi, đợi 300 ms rồi chỉ xét đúng các node đó: bỏ nút ta vừa ghi và chuỗi y hệt bản dịch ta đã tạo, nút bị trang đổi chữ (React / Vue vẽ lại chữ gốc) thì dịch lại từ bộ nhớ, ảnh mới vào hàng đợi ảnh. Bản ghi do chính ta ghi chữ bị bỏ (`takeRecords`), nút bị đổi liên tục (> 6 lần) bị bỏ, tối đa 300 gốc chờ / lượt (tràn thì quét lại theo khung nhìn). Click / chạm / Enter quét lại chữ sau 0,6 s (menu CSS ẩn / hiện không thêm node). Giới hạn: Shadow DOM mở của site chưa được duyệt.
8. **Tắt = trả nguyên văn**: kể cả nút dịch dần, nút bị trang tách / gộp (splitText / normalize), style font đã đổi.
9. **Độ bền**: MV3 tắt service worker nếu một request chờ > 30 giây; background gọi API extension mỗi 20 giây trong lúc còn việc để giữ sống. Hàng đợi nằm ở content script nên worker khởi động lại cũng không mất; "port closed" được đổi thành "Extension vừa khởi động lại — thử lại sau vài giây" và tự thử lại 2 lần. Mã request ghép theo tab.

## Giới hạn

- **Phải chạy máy chủ dịch trên PC** (`run.bat`). Không chạy → nút đỏ, báo "Chưa chạy server dịch — mở run.bat".
- **Điện thoại chưa hỗ trợ.** Chrome Android không cài được extension. Hướng tương lai: đưa máy chủ lên mạng (có xác thực) + userscript hoặc Firefox Android.
- Chụp màn hình: Chrome giới hạn 2 lần / giây; extension tự xếp hàng.
- Tốc độ dịch ảnh bị backend OCR giới hạn (~1,5 giây mỗi lát 1600px). Ảnh webtoon dài ngay màn hình đầu hiện bản dịch của vùng đang nhìn sau ~2 s, phần còn lại hiện dần.
- Nhận ngôn ngữ trang là ước lượng nhẹ ở máy bạn (không gửi mẫu chữ đi): trang Latin không khai báo `lang` phải dịch thử một lô rồi mới biết có cần dừng không. Cyrillic / Ả Rập chỉ phân biệt được các thứ tiếng trong cùng chữ viết qua `<html lang>`.
- Trình đọc lật trang dùng canvas bị taint (vd. Jump+): chỉ dịch được trang đang hiện (qua chụp màn hình), lật trang thì chờ ~1–2 giây để dịch lại.
- Ảnh bị cắt kiểu `object-fit: cover` hoặc xoay bằng CSS có thể lệch khung.
- Tự dịch khi dừng cuộn (chế độ khung nhìn) chỉ phản ứng với cuộn do người dùng, tối đa 6 lần / phút.
- Chữ trong ảnh: chất lượng phụ thuộc OCR (RapidOCR cho Trung / Anh / Hàn, Tesseract cho Nhật / Việt). Khối OCR mà bản dịch y hệt chữ gốc, hoặc độ tin < 0,5, bị bỏ để không che ảnh.
- Chỉ dịch khung chính (không dịch iframe, không dịch Shadow DOM của trang, không chạy trên `chrome://`, Chrome Web Store, trang PDF).
- Firefox: manifest có sẵn `background.scripts` cho Firefox MV3; chưa kiểm.

## Cấu trúc

```
extension/
  manifest.json        MV3: content script (chỉ boot), service worker, popup, phím tắt
  common.js            cài đặt mặc định + tên message + khớp tên miền loại trừ (nạp ở content / background / popup)
  boot.js              chạy mọi trang: nút nổi (closed Shadow DOM), nhận biết ngôn ngữ trang, quyết định tự dịch, nhờ background nạp phần nặng
  content.js           (nạp theo yêu cầu) dịch khung nhìn, dịch chữ trang, tự dịch khi dừng cuộn, hàm dùng chung (lọc khối OCR, co chữ, khôi phục chữ)
  pagemode.js          (nạp theo yêu cầu) dịch web: tìm ảnh, hàng đợi, lớp phủ, bộ nhớ, MutationObserver, chữ dần dần
  slices.js            lập kế hoạch cắt lát (lát đang hiện trước, làm tiếp phần thiếu) + gộp khối — thuần tính toán, có test node
  background.js        nạp phần nặng, chụp khung nhìn, tải ảnh (Referer qua DNR), cắt lát + gửi từng lát, bộ nhớ ảnh / chữ bền, gọi backend, phím tắt, menu
  popup.html/.css/.js  cài đặt tiếng Việt (chrome.storage.sync)
  icons/               PNG 16/32/48/128 — sinh bằng tools/make_icons.py
  test/                harness + kịch bản kiểm (xem dưới)
```

Backend dùng (chỉ các endpoint này): `POST /api/comic/translate` (multipart ảnh, `lang` = ngôn ngữ OCR), `POST /api/translate/batch` (`{texts[], source, target, engine, glossary_slug?, auto_names}`; trả `translations[]` + `detected`), `POST /api/translate`, `GET /api/meta`, `GET /api/glossary`.

## Kiểm thử

```bash
# 1. cú pháp
for f in extension/*.js extension/test/*.js extension/test/*.mjs; do node --check "$f"; done
# 2. kế hoạch cắt lát (thuần node)
node extension/test/run_slices.mjs
# 3. sinh lại ảnh test (tuỳ chọn)
.venv/Scripts/python extension/test/make_assets.py
# 4. server tĩnh cho trang test
.venv/Scripts/python -m http.server 8790 --bind 127.0.0.1 -d extension
```

**Harness (không cần cài extension)** — `chrome-shim.js` giả lập background (nạp `content.js` + `pagemode.js` khi `boot.js` gọi `tas:load`) và phản hồi backend; Chrome headless cổng 9223 với thư mục profile tạm:

```bash
chrome --headless=new --remote-debugging-port=9223 --user-data-dir=<thư mục tạm>
node extension/test/run_harness.mjs --shots docs/qc/screens      # 39 kiểm tra (chế độ khung nhìn, test/harness.html)
.venv/Scripts/python extension/test/make_tall.py                  # sinh 6 ảnh webtoon cao 800x5000 (một lần)
node extension/test/run_pagemode.mjs --shots docs/qc/screens     # 37 kiểm tra dịch cả trang (test/pagemode.html)
node extension/test/run_web.mjs                                   # 31 kiểm tra Dịch web: tự dịch / bỏ qua (Việt, loại trừ, mật khẩu, lang = đích, detected = đích), nội dung mới, bộ nhớ chữ, tắt / bật giữ kết quả, ảnh hiện dần (test/web.html)
```

**Extension thật + backend thật** — Chrome bản thương hiệu mới bỏ qua `--load-extension`, nên `tools/debug-chrome.mjs` nạp qua CDP `Extensions.loadUnpacked` vào Chrome riêng (cổng 9333, profile `.chrome-debug-profile`, không đụng Chrome thường):

```bash
node tools/debug-chrome.mjs                                   # mở + nạp lại extension
python -m http.server 8790 --bind 127.0.0.1 -d extension & node extension/test/refserver.mjs &   # trang test + máy chủ ảnh chống hotlink (8792)
node extension/test/run_pagemode_real.mjs --shots docs/qc/screens   # 15 kiểm tra: Referer, cắt lát, bộ nhớ bền sau tải lại, tắt giữa chừng giữ kết quả
node extension/test/measure.mjs load <url>                    # chi phí nạp script (trace) mỗi file extension
node extension/test/measure.mjs tap <url> --ocr=ko            # bấm nút -> khung dịch đầu tiên trong khung nhìn
node extension/test/live_page.mjs "<url truyện>" <tên> --ocr=ko --secs=70 --speed=400   # thử trang thật, ghi tiến độ + ảnh
```

Kiểm tay: cài extension → mở một trang ngoại ngữ (tự dịch) → bấm nút (tắt) → bấm lại (hiện ngay) → giữ nút → kéo nút → Alt+T / Alt+Y / chuột phải; popup: đổi ngôn ngữ đích, sửa danh sách loại trừ, **Xoá bộ nhớ dịch**.

**0.1.3 (T26):** đổi cài đặt khi đang ẩn bằng ⓧ không còn gỡ toast Hoàn tác; Hoàn tác trả lại phiên "Dịch web" tự bật đúng là tự bật (`pm.start({auto:true})`); popup **Hiện nút dịch** đi qua background (`tas:tab-show`) nên tab mở trước khi cài vẫn được chèn content script; dừng rồi bật lại ngay không để tick/job chữ của phiên cũ ghi đè `textJob`/`textBusy` của phiên mới.
