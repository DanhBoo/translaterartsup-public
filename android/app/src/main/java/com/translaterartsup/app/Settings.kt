package com.translaterartsup.app

import android.content.Context
import com.translaterartsup.core.TranslateOptions

/** Cài đặt người dùng (SharedPreferences). Đọc mới mỗi lần dùng để đổi cài đặt có hiệu lực ngay. */
class Settings(ctx: Context) {
    private val p = ctx.applicationContext.getSharedPreferences("settings", Context.MODE_PRIVATE)

    var target: String
        get() = p.getString("target", "vi") ?: "vi"
        set(v) = p.edit().putString("target", v).apply()
    var source: String
        get() = p.getString("source", "auto") ?: "auto"
        set(v) = p.edit().putString("source", v).apply()
    var engine: String
        get() = p.getString("engine", "google") ?: "google"
        set(v) = p.edit().putString("engine", v).apply()
    var glossary: String
        get() = p.getString("glossary", "") ?: ""
        set(v) = p.edit().putString("glossary", v).apply()
    /** Độ đặc của khung dịch, 30..100 (%). */
    var opacity: Int
        get() = p.getInt("opacity", 92)
        set(v) = p.edit().putInt("opacity", v.coerceIn(30, 100)).apply()
    var auto: Boolean
        get() = p.getBoolean("auto", false)
        set(v) = p.edit().putBoolean("auto", v).apply()

    fun options() = TranslateOptions(target = target, engine = engine, source = source, glossary = glossary)

    companion object {
        val TARGETS = listOf("vi" to "Tiếng Việt", "en" to "English", "zh-CN" to "中文 (giản thể)", "ja" to "日本語", "ko" to "한국어")
        val SOURCES = listOf("auto" to "Tự nhận", "ja" to "Nhật", "zh" to "Trung", "ko" to "Hàn", "en" to "Anh / Latin")
        val ENGINES = listOf("google" to "Google Dịch", "microsoft" to "Microsoft (Edge)")
        val GLOSSARIES = listOf("" to "Không (chỉ bộ cơ bản Nhật/Hàn)", "tien-hiep" to "Tiên hiệp", "murim" to "Võ lâm (murim)")
    }
}
