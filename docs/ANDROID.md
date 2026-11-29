# Bản Android (app nút nổi dịch màn hình)

App Android gốc (Kotlin) cho TranslaterArtSup: một **nút nổi mờ** (kiểu AssistiveTouch) nằm trên **mọi ứng dụng** (trình duyệt, app đọc truyện tranh, game). Chạm nút: chụp màn hình, nhận dạng chữ (OCR) ngay trên máy, dịch, rồi vẽ bản dịch đè lên đúng bong bóng thoại. Miễn phí, không cần máy chủ riêng.

Mã nguồn: `android/` (một module, Views thuần, minSdk 26, targetSdk 35). Cùng logic dịch với userscript: Google web (gtx, dự phòng dict-chrome-ex), Microsoft Edge dự phòng, chia lô, cooldown, hậu xử lý tiếng Việt (ngoặc kép, gạch nối kính ngữ -san/-ssi), bộ thuật ngữ `_base-ja` / `_base-ko` / tiên hiệp / murim, Hán-Việt + tự nhận tên riêng cho tiếng Trung (dữ liệu lấy từ `data/` lúc build).

## Cài đặt
1. Tải `TranslaterArtSup-<phiên bản>.apk` từ trang Release của dự án về điện thoại.
2. Mở file APK. Android sẽ hỏi quyền **cài ứng dụng không rõ nguồn gốc**: bấm *Cài đặt* > bật *Cho phép từ nguồn này* (cho trình duyệt hoặc app Tệp bạn đang dùng) > quay lại > *Cài đặt*.
3. Nếu Play Protect cảnh báo (app chưa lên cửa hàng) chọn *Vẫn cài đặt*.
4. Cần Android 8.0 (API 26) trở lên. File khoảng 48 MB vì có sẵn bốn mô hình OCR (Trung, Nhật, Hàn, Latin) chạy offline.

## Cấp quyền (lần đầu)
1. Mở app **TranslaterArtSup**. Bấm **1. Cấp quyền hiển thị trên ứng dụng khác** > bật cho TranslaterArtSup (quyền vẽ nút nổi và bản dịch lên trên app khác).
2. Bấm **2. Bật nút nổi**. Android 13+ hỏi quyền thông báo (cần cho thông báo "đang chạy"); chọn *Cho phép*.
3. Hộp thoại **chụp màn hình** hiện ra, bấm **Bắt đầu / Start**. Trên Android 14+ app ép chọn "Toàn màn hình" (nếu chỉ chia sẻ một app thì chỉ dịch được app đó). Quyền này hết hiệu lực khi tắt nút nổi hoặc khởi động lại máy; lần sau bật lại sẽ hỏi lại, đó là quy định của Android.
4. Nút nổi xuất hiện ở cạnh phải màn hình. Chuyển sang app cần dịch.

Máy Xiaomi / Oppo / Vivo / Huawei...: nếu nút bị tắt khi khóa màn hình hoặc bị "dọn app", vào Cài đặt > Pin > cho TranslaterArtSup chạy nền / bỏ giới hạn pin, và bật "Hiển thị cửa sổ bật lên khi chạy nền" nếu có.

## Cách dùng
- **Chạm nút**: dịch màn hình hiện tại. Nút quay vòng khi đang làm (lần đầu mất vài giây vì nạp mô hình OCR), xong hiện chữ `Vi` và bản dịch phủ lên các bong bóng.
- **Ẩn bản dịch**: cuộn / vuốt / chuyển trang (bản dịch tự ẩn khi màn hình đổi), hoặc chạm ra ngoài bong bóng, hoặc chạm nút nổi lần nữa. Cú chạm ra ngoài vẫn đến app bên dưới nên cuộn truyện bình thường.
- **Kéo nút**: giữ và kéo đi đâu cũng được, thả ra nút hít vào mép trái / phải. Khi kéo, dấu **ⓧ** hiện ở giữa đáy màn hình; **thả nút lên ⓧ để tắt hẳn** (dịch vụ dừng, quyền chụp màn hình trả lại). Cũng tắt được bằng nút *Dừng* trong thông báo hoặc nút *Tắt nút nổi* trong app.
- **Chế độ tự động** (bật trong app): khoảng 0,8 giây sau khi màn hình ngừng đổi, app tự chụp và dịch; cuộn tiếp thì bản dịch ẩn và lại dịch trang mới. Video / màn hình luôn chuyển động sẽ không kích hoạt. Tốn pin và lượt gọi Google hơn chế độ chạm tay.
- **Cài đặt** trong app: dịch sang (mặc định Tiếng Việt), ngôn ngữ trong ảnh (tự nhận / Nhật / Trung / Hàn / Anh), engine (Google hoặc Microsoft, cái còn lại là dự phòng), bộ thuật ngữ (tiên hiệp, murim; bộ cơ bản Nhật/Hàn luôn áp dụng), độ đặc khung dịch 30–100%, chế độ tự động.

## Giới hạn
- **App chặn chụp màn hình (FLAG_SECURE)** như ngân hàng, ví điện tử, Netflix, một số app đọc sách DRM: Android trả ảnh **đen**, app báo "Màn hình trống/đen" và không dịch được. Đây là hạn chế của hệ điều hành, không vượt được.
- Trang truyện chữ rất nhỏ / ảnh mờ / chữ viết tay / chữ nghệ thuật: OCR sai thì bản dịch sai. Chữ dọc tiếng Nhật được gom theo cột phải sang trái nhưng bong bóng nhiều cột sát nhau có thể bị gộp sai.
- Bản dịch dùng dịch máy miễn phí: chất lượng bằng Google Dịch / Microsoft, tên riêng nhờ bộ thuật ngữ + Hán-Việt. Các endpoint web miễn phí có thể bị giới hạn tốc độ (app tự nghỉ rồi thử lại, hoặc chuyển engine dự phòng).
- Cần Internet để dịch (OCR thì offline).
- Chữ Hán hiếm ngoài BMP (Ext-B trở lên, vd 𠀾) chưa được Hán-Việt xử lý: tên riêng chứa chữ đó giữ nguyên chữ Hán.
- Lõi dịch đã đồng bộ với `app/translator.py` (đợt T24): cân bằng ngoặc kép theo dòng nguồn, tượng thanh katakana, lời gọi trong ngoặc, nhận tên Trung (từ điển `zh_words.txt`) và tên Hàn Latin hoá RR (`ko_surnames.json`), ghim ngôn ngữ nguồn khi dịch lại.
- Mỗi lượt dịch có hạn tổng 45 giây (mỗi request tối đa 15 giây, kết nối 5 giây). Khi Google bị chặn / giới hạn (302 sang /sorry, 429, HTML thay JSON, timeout) app chuyển sang Microsoft ngay trong lượt đó; nếu cả hai hỏng hiện thông báo "Không dịch được — kiểm tra mạng / thử Microsoft trong cài đặt"; **chạm nút lúc đang quay để huỷ**.
- Dùng chung một lúc với app quay màn hình khác có thể bị Android ngắt phiên chụp; bật lại nút nổi.

## Giấy phép và ghi công
Từ màn cài đặt, nút **Giới thiệu & giấy phép** liệt kê: giấy phép của app (MIT); dữ liệu `hanviet.json`, `hanviet_phrases_auto.json`, `zh_words.txt` (CC BY-SA 4.0, từ Wiktionary / kaikki.org và CC-CEDICT); hanviet-pinyin-wordlist (MIT); Unihan (Unicode License v3); thư viện OkHttp, Gson, AndroidX (Apache-2.0) và ML Kit (Google APIs Terms), kèm liên kết và toàn văn giấy phép trong app.

## Riêng tư
- **Ảnh chụp màn hình không bao giờ rời máy**: chụp, OCR, vẽ đều chạy trên điện thoại; ảnh không lưu ra bộ nhớ và bị giải phóng ngay sau khi nhận dạng.
- Chỉ **đoạn chữ đã nhận dạng** được gửi tới Google (`translate.googleapis.com`, `clients5.google.com`) hoặc Microsoft (`edge.microsoft.com`) để dịch. Không có máy chủ của dự án, không quảng cáo, không đăng nhập, app không tự thu thập số liệu. Lưu ý: thư viện ML Kit (OCR) đóng gói sẵn có thể gửi số liệu sử dụng / chẩn đoán ẩn danh cho Google (không gửi ảnh chụp).
- Cẩn thận khi bật nút nổi lúc có mật khẩu, tin nhắn riêng hay thông tin thanh toán trên màn hình: chỉ chạm nút khi cần dịch; app không tự gửi gì khi bạn không chạm (trừ chế độ tự động, hãy tắt khi xem nội dung nhạy cảm).

## Build lại từ mã nguồn
Cần JDK 17+ (dùng JBR của Android Studio: `C:\Program Files\Android\Android Studio\jbr`) và Android SDK (có `platforms;android-35`, mặc định `%LOCALAPPDATA%\Android\Sdk`).

```bat
cd android
set JAVA_HOME=C:\Program Files\Android\Android Studio\jbr
set ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk
echo sdk.dir=%ANDROID_HOME:\=/% > local.properties
gradlew testDebugUnitTest assembleDebug assembleRelease
```
- Dữ liệu glossary / Hán-Việt được sao từ `data/` vào assets tự động lúc build (task `copyDataAssets`).
- APK: `app/build/outputs/apk/debug/app-debug.apk` (ký khóa debug) và `app/build/outputs/apk/release/app-release.apk`. `versionCode` tự suy từ `appVersion` (0.1.2 → 102). Bản phát hành đặt tên `android/dist/TranslaterArtSup-<phiên bản>.apk` (thư mục `dist/` nằm trong `.gitignore`). Đổi phiên bản trong `app/build.gradle.kts` (`appVersion`).
- **Khóa ký release nằm ngoài repo**: `%LOCALAPPDATA%\TranslaterArtSup\release.jks` và `keystore.properties` cùng thư mục (`storeFile`, `storePassword`, `keyAlias`, `keyPassword`). Tuyệt đối không commit. Nếu mất khóa, tạo lại bằng `keytool -genkeypair -keystore release.jks -alias translaterartsup -keyalg RSA -keysize 2048 -validity 10000` rồi ghi lại `keystore.properties`; lưu ý APK ký bằng khóa mới không cập nhật đè được bản cũ (phải gỡ rồi cài lại). Thiếu `keystore.properties` thì `assembleRelease` báo lỗi (không ra APK chưa ký).
- Kiểm chữ ký: `%ANDROID_HOME%\build-tools\<ver>\apksigner verify --print-certs app-release.apk`.
- Thử trên giả lập: `emulator -avd <tên AVD google_apis x86_64 android-35>`, `adb install -r ...apk`, cấp quyền overlay bằng `adb shell appops set com.translaterartsup SYSTEM_ALERT_WINDOW allow`. Ảnh chụp thử nằm ở `docs/qc/screens/android-*.png`. App **Cài đặt** của hệ thống tự ẩn mọi cửa sổ nổi (chống tapjacking) nên nút không hiện ở đó; thử trên app khác.

## Cấu trúc mã
- `core/` (Kotlin thuần, test JVM): `Engines` (Google/Microsoft, lô, cooldown), `Translator`, `Glossary`, `HanViet`, `PostProcess`, `BubbleGrouper`, `Lang`.
- `app/`: `MainActivity` (cài đặt), `OverlayService` (nút nổi, luồng chụp/dịch/hiện/ẩn, chế độ tự động; cửa sổ overlay đặt `fitInsetsTypes=0` + cutout `ALWAYS`/`SHORT_EDGES` để toạ độ khớp khung chụp toàn màn hình; xoay màn hình tạo lại reader và đặt lại nút + ⓧ), `ScreenCapturer` (MediaProjection, chép từng dòng bỏ đệm rowStride + chữ ký lưới 24x48 để phát hiện màn hình đổi), `OcrEngine` + `core/OcrSelect` (ML Kit Text Recognition v2; "Tự nhận" chạy cả bộ Trung/Nhật/Hàn rồi chọn bộ khớp hệ chữ cho từng vùng: kana → Nhật, Hangul thật đủ tin cậy → Hàn, còn lại → Trung/Latin; màn hình lẫn Nhật + Hàn giữ cả hai; cần ~3 lần OCR nên chậm hơn khi ghim ngôn ngữ), `LicensesActivity` (màn "Giới thiệu & giấy phép", toàn văn ở `assets/licenses/`), `core/ButtonPlacement` (nút nổi sau xoay: dính mép gần nhất, giữ tỉ lệ dọc), `Views` (nút, ⓧ, bong bóng).
- Test: `android/app/src/test/` — chép dòng ảnh có đệm (`PackRowsTest`), gom bong bóng, parse phản hồi Google/Microsoft, chia lô, cooldown + dự phòng, hậu xử lý, glossary, Hán-Việt (đọc dữ liệu thật từ `data/`).
