package com.translaterartsup.core

/** Vị trí nút nổi sau khi xoay màn hình: dính mép gần nhất, giữ tỉ lệ chiều dọc, không bao giờ ở giữa. */
object ButtonPlacement {
    fun reclamp(x: Int, y: Int, size: Int, oldW: Int, oldH: Int, w: Int, h: Int): Pair<Int, Int> {
        val left = x + size / 2 < oldW / 2
        val nx = if (left) 0 else (w - size).coerceAtLeast(0)
        val ratio = (y + size / 2f) / oldH.coerceAtLeast(1)
        val ny = (ratio * h - size / 2f).toInt().coerceIn(0, (h - size).coerceAtLeast(0))
        return nx to ny
    }
}

/** Gợi ý ngôn ngữ cho từng bong bóng: chữ Hán thuần trên màn hình có kana là tiếng Nhật ("先輩" -> -senpai). */
object ScriptHints {
    fun forBubbles(texts: List<String>, source: String): List<String> {
        if (source != "auto") return texts.map { "" }
        val pageKana = texts.any { t -> Lang.count(t, Lang::isKana) > 0 }
        return texts.map { t ->
            val hanOnly = Lang.count(t, Lang::isHan) > 0 && Lang.count(t, Lang::isKana) == 0 && Lang.count(t, Lang::isHangul) == 0
            if (pageKana && hanOnly) "ja" else ""
        }
    }
}
