package com.translaterartsup.core

/**
 * Chọn kết quả OCR theo từng vùng chữ khi ngôn ngữ ảnh là "Tự nhận".
 * Chạy cả ba bộ nhận dạng (zh đọc luôn Latin, ja, ko) rồi với MỖI vùng chọn bộ có kết quả khớp hệ chữ của nó:
 * kana -> ja; Hangul thật, đủ tin cậy -> ko; còn lại (Hán, Latin) -> zh. Màn hình lẫn Nhật + Hàn giữ được cả hai.
 */
object OcrSelect {
    private class Stats(val lines: List<OcrLine>) {
        var han = 0; var kana = 0; var hangul = 0; var latin = 0
        var conf = 0f
        init {
            var w = 0f; var c = 0f
            for (l in lines) {
                han += Lang.count(l.text, Lang::isHan); kana += Lang.count(l.text, Lang::isKana)
                hangul += Lang.count(l.text, Lang::isHangul); latin += Lang.count(l.text, Lang::isLatin)
                val n = l.text.count { it.isLetterOrDigit() }.coerceAtLeast(1)
                w += n; c += n * l.conf
            }
            conf = if (w > 0f) c / w else 0f
        }
        val letters get() = han + kana + hangul + latin
        val any get() = letters > 0
    }

    private fun overlaps(a: Box, b: Box): Boolean {
        val iw = minOf(a.right, b.right) - maxOf(a.left, b.left)
        val ih = minOf(a.bottom, b.bottom) - maxOf(a.top, b.top)
        if (iw <= 0 || ih <= 0) return false
        val inter = iw.toLong() * ih
        val small = minOf(a.width.toLong() * a.height, b.width.toLong() * b.height).coerceAtLeast(1)
        return inter * 10 >= small * 4
    }

    /** Chọn bộ nhận dạng thắng cho một vùng; trả "zh" | "ja" | "ko". */
    private fun pick(zh: Stats?, ja: Stats?, ko: Stats?): String {
        // Nhật: có kana thật (kana của bộ ja; bộ Hàn/Trung không tạo được kana đáng tin trên chữ Hán/Hangul)
        val jaScore = if (ja != null && ja.kana >= 1) (ja.kana + ja.han * 0.3f) * ja.conf else 0f
        // Hàn: Hangul chiếm phần lớn chữ trong vùng và đủ tin cậy
        var koScore = 0f
        if (ko != null && ko.hangul >= 2 && ko.hangul >= 0.6f * ko.letters && ko.conf >= 0.5f) koScore = ko.hangul * ko.conf
        // trang Trung sạch (>= 3 chữ Hán, không kana/Hangul) mà bộ Hàn không tin cậy hơn: bỏ Hàn
        if (koScore > 0f && zh != null && zh.han >= 3 && zh.kana == 0 && zh.hangul == 0 && zh.conf >= 0.6f && ko!!.conf <= zh.conf) koScore = 0f
        val zhScore = if (zh != null && zh.han >= 1) zh.han * zh.conf * (if (zh.hangul > 0 || zh.kana > 0) 0.5f else 1f) else 0f
        if (jaScore > 0f && jaScore >= koScore && jaScore >= zhScore * 0.8f) return "ja"
        if (koScore > 0f && koScore >= zhScore) return "ko"
        if (zhScore > 0f) return "zh"
        // không có chữ CJK: Latin / ký hiệu, ưu tiên bộ Trung (đọc Latin tốt), rồi bộ có nhiều chữ hơn
        if (zh != null && zh.any) return "zh"
        if (ja != null && ja.any && ja.conf >= 0.5f) return "ja"
        if (ko != null && ko.any && ko.conf >= 0.5f) return "ko"
        return ""   // rác độ tin cậy thấp: bỏ vùng
    }

    /** zh / ja / ko: dòng OCR của từng bộ nhận dạng (có thể rỗng). */
    fun select(zh: List<OcrLine>, ja: List<OcrLine>, ko: List<OcrLine>): List<OcrLine> {
        val all = ArrayList<Pair<String, OcrLine>>()
        zh.forEach { all.add("zh" to it) }; ja.forEach { all.add("ja" to it) }; ko.forEach { all.add("ko" to it) }
        val parent = IntArray(all.size) { it }
        fun find(x: Int): Int { var r = x; while (parent[r] != r) { parent[r] = parent[parent[r]]; r = parent[r] }; return r }
        for (i in all.indices) for (j in i + 1 until all.size) {
            if (all[i].first != all[j].first && overlaps(all[i].second.box, all[j].second.box)) parent[find(i)] = find(j)
        }
        val clusters = LinkedHashMap<Int, MutableList<Pair<String, OcrLine>>>()
        all.indices.forEach { clusters.getOrPut(find(it)) { ArrayList() }.add(all[it]) }
        val out = ArrayList<OcrLine>()
        for (c in clusters.values) {
            fun st(k: String): Stats? = c.filter { it.first == k }.map { it.second }.takeIf { it.isNotEmpty() }?.let { Stats(it) }
            val z = st("zh"); val j = st("ja"); val k = st("ko")
            val w = pick(z, j, k)
            if (w.isEmpty()) continue
            val chosen = when (w) { "ja" -> j; "ko" -> k; else -> z } ?: (z ?: j ?: k)
            chosen?.lines?.let { out.addAll(it) }
        }
        return out
    }
}
