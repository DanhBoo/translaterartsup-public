package com.translaterartsup.app

import android.content.Intent
import android.graphics.Typeface
import android.net.Uri
import android.os.Bundle
import android.text.method.LinkMovementMethod
import android.text.util.Linkify
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity

/** Màn "Giới thiệu & giấy phép": giấy phép app, dữ liệu (CC BY-SA 4.0, MIT, Unicode) và thư viện mã nguồn mở, kèm toàn văn trong assets/licenses. */
class LicensesActivity : ComponentActivity() {
    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    private fun versionName(): String = try { packageManager.getPackageInfo(packageName, 0).versionName ?: "" } catch (_: Exception) { "" }

    private class Item(val title: String, val body: String, val links: List<Pair<String, String>>, val licenseAsset: String?)

    private fun buildItems() = listOf(
        Item(
            "TranslaterArtSup",
            "Phiên bản ${versionName()}. Mã nguồn của app theo giấy phép MIT, © 2026 DanhBoo. App miễn phí; ảnh chụp màn hình được nhận dạng ngay trên máy và không bao giờ rời máy, chỉ văn bản đã nhận dạng được gửi tới Google Dịch / Microsoft (Edge) để dịch.",
            listOf("Mã nguồn / giấy phép MIT" to "https://opensource.org/license/mit"),
            "MIT-TranslaterArtSup.txt",
        ),
        Item(
            "Dữ liệu Hán-Việt và từ điển (CC BY-SA 4.0)",
            "Các file dữ liệu hanviet.json, hanviet_phrases_auto.json và zh_words.txt đi kèm trong app được phân phối theo CC BY-SA 4.0 (Ghi công - Chia sẻ tương tự). " +
                "Chúng được sinh ra từ:\n" +
                "• Wiktionary tiếng Anh (các tác giả Wiktionary, CC BY-SA 4.0 và GFDL), trích bằng Wiktextract / kaikki.org. Đã biến đổi: chỉ giữ âm đọc, sắp xếp lại, chuẩn hoá vị trí dấu thanh.\n" +
                "• CC-CEDICT (https://cc-cedict.org), CC BY-SA 4.0. Referenced works: CEDICT — Copyright (C) 1997, 1998 Paul Andrew Denisowski. Đã biến đổi: chỉ lấy mặt chữ và pinyin, thay pinyin bằng âm Hán-Việt; zh_words.txt là danh sách từ thông dụng rút từ CC-CEDICT.\n" +
                "Ai chia sẻ lại hoặc sửa các file này phải giữ ghi công trên và dùng cùng giấy phép.",
            listOf(
                "CC BY-SA 4.0" to "https://creativecommons.org/licenses/by-sa/4.0/",
                "Wiktionary" to "https://en.wiktionary.org",
                "kaikki.org" to "https://kaikki.org/dictionary/Vietnamese/",
                "CC-CEDICT" to "https://cc-cedict.org",
            ),
            "CC-BY-SA-4.0.txt",
        ),
        Item(
            "hanviet-pinyin-wordlist (MIT)",
            "Âm Hán-Việt từng chữ lấy từ hanviet-pinyin-wordlist của Phong Phan, giấy phép MIT. Copyright (c) 2024 Phong Phan.",
            listOf("hanviet-pinyin-wordlist" to "https://github.com/ph0ngp/hanviet-pinyin-wordlist"),
            "MIT-hanviet-pinyin-wordlist.txt",
        ),
        Item(
            "Unihan (Unicode License v3)",
            "Âm dự phòng cho chữ hiếm và bảng giản ↔ phồn lấy từ cơ sở dữ liệu Unihan. © Unicode, Inc. Dữ liệu Unicode dùng theo Unicode License v3.",
            listOf("Unihan" to "https://www.unicode.org/charts/unihan.html", "Unicode License v3" to "https://www.unicode.org/license.txt"),
            "Unicode-License-v3.txt",
        ),
        Item(
            "Thư viện mã nguồn mở",
            "• OkHttp 4.12 (Square) — Apache-2.0\n• Gson 2.10 (Google) — Apache-2.0\n• AndroidX Core / Activity — Apache-2.0\n" +
                "• ML Kit Text Recognition (Google) — nhận dạng chữ trên máy, dùng theo Google APIs Terms of Service và ML Kit Terms of Service.",
            listOf(
                "OkHttp" to "https://square.github.io/okhttp/",
                "Gson" to "https://github.com/google/gson",
                "AndroidX" to "https://developer.android.com/jetpack/androidx",
                "ML Kit" to "https://developers.google.com/ml-kit",
                "ML Kit Terms of Service" to "https://developers.google.com/ml-kit/terms",
                "Google APIs Terms of Service" to "https://developers.google.com/terms",
                "Apache License 2.0" to "https://www.apache.org/licenses/LICENSE-2.0",
            ),
            "Apache-2.0.txt",
        ),
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        title = "Giới thiệu & giấy phép"
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(20), dp(20), dp(20), dp(28)) }
        root.addView(TextView(this).apply { text = "Giới thiệu & giấy phép"; textSize = 22f; setTypeface(null, Typeface.BOLD) })
        for (it in buildItems()) {
            root.addView(TextView(this).apply { text = it.title; textSize = 17f; setTypeface(null, Typeface.BOLD); setPadding(0, dp(20), 0, dp(4)) })
            root.addView(TextView(this).apply { text = it.body; textSize = 14f })
            for ((name, url) in it.links) {
                root.addView(TextView(this).apply {
                    text = "$name\n$url"; textSize = 13f; setPadding(0, dp(6), 0, dp(2))
                    autoLinkMask = Linkify.WEB_URLS; movementMethod = LinkMovementMethod.getInstance()
                    setOnClickListener { try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } catch (_: Exception) {} }
                })
            }
            val asset = it.licenseAsset ?: continue
            val full = TextView(this).apply { textSize = 11f; typeface = Typeface.MONOSPACE; setTextIsSelectable(true); visibility = android.view.View.GONE }
            val btn = Button(this)
            btn.text = "Xem toàn văn giấy phép"
            btn.setOnClickListener {
                if (full.visibility == android.view.View.VISIBLE) { full.visibility = android.view.View.GONE; btn.text = "Xem toàn văn giấy phép" }
                else {
                    if (full.text.isNullOrEmpty()) full.text = try { assets.open("licenses/$asset").bufferedReader(Charsets.UTF_8).use { r -> r.readText() } } catch (e: Exception) { "Không đọc được $asset" }
                    full.visibility = android.view.View.VISIBLE; btn.text = "Ẩn toàn văn"
                }
            }
            root.addView(btn); root.addView(full)
        }
        setContentView(ScrollView(this).apply { addView(root) })
    }
}
