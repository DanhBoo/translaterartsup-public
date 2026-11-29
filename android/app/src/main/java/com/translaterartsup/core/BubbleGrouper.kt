package com.translaterartsup.core

data class Box(val left: Int, val top: Int, val right: Int, val bottom: Int) {
    val width get() = right - left
    val height get() = bottom - top
    fun union(o: Box) = Box(minOf(left, o.left), minOf(top, o.top), maxOf(right, o.right), maxOf(bottom, o.bottom))
    fun intersects(o: Box) = left < o.right && o.left < right && top < o.bottom && o.top < bottom
}

/** Một dòng chữ do OCR trả về. */
data class OcrLine(val text: String, val box: Box, val conf: Float = 1f)

/** Một bong bóng thoại (nhiều dòng gộp lại). */
data class Bubble(val text: String, val box: Box, val vertical: Boolean, val lineCount: Int)

/** Gom các dòng OCR gần nhau thành bong bóng, đúng thứ tự đọc (ngang: trên->dưới; dọc: phải->trái). */
object BubbleGrouper {
    private fun isVertical(l: OcrLine) = l.box.height > l.box.width * 1.5 && l.text.trim().length > 1
    private fun thickness(l: OcrLine) = if (isVertical(l)) l.box.width else l.box.height

    fun meaningful(text: String): Boolean {
        val t = text.trim()
        if (t.isEmpty()) return false
        return t.any { it.isLetterOrDigit() }
    }

    private fun letters(l: OcrLine) = l.text.count { it.isLetterOrDigit() }

    /** Mảnh chữ ngắn (<= 3 chữ) còn sót khi dòng bị ngắt giữa từ ("를", "nbae"...). */
    private fun orphan(l: OcrLine) = letters(l) in 1..3

    /** Hai dòng ngang kề nhau theo chiều dọc và trùm nhau theo chiều ngang: cùng bong bóng, mọi cỡ chữ gần nhau. */
    private fun wrappedPair(a: OcrLine, b: OcrLine): Boolean {
        if (isVertical(a) || isVertical(b)) return false
        val ta = a.box.height.coerceAtLeast(1); val tb = b.box.height.coerceAtLeast(1)
        val t = minOf(ta, tb)
        val overlapX = minOf(a.box.right, b.box.right) - maxOf(a.box.left, b.box.left)
        val gapY = maxOf(0, maxOf(a.box.top, b.box.top) - minOf(a.box.bottom, b.box.bottom))
        val gapX = maxOf(0, -overlapX)
        if (orphan(a) != orphan(b)) {   // một mảnh sót + một dòng thường: gom rộng tay hơn, bỏ qua chênh cỡ chữ
            val big = if (orphan(a)) tb else ta
            return gapY <= big * 1.2 && gapX <= big * 1.0 && maxOf(ta, tb) <= 3.5 * t
        }
        return overlapX > 0 && gapY <= t * 0.5 && maxOf(ta, tb) <= 2.2 * t
    }

    private fun mergeable(a: OcrLine, b: OcrLine): Boolean {
        if (wrappedPair(a, b)) return true
        val ta = thickness(a).coerceAtLeast(1)
        val tb = thickness(b).coerceAtLeast(1)
        val t = minOf(ta, tb)
        if (maxOf(ta, tb) > 2.2 * t) return false      // chữ to (SFX / tiêu đề) khác cỡ chữ thoại
        if (isVertical(a) != isVertical(b)) return false
        val gapX = maxOf(0, maxOf(a.box.left, b.box.left) - minOf(a.box.right, b.box.right))
        val gapY = maxOf(0, maxOf(a.box.top, b.box.top) - minOf(a.box.bottom, b.box.bottom))
        if (gapX == 0 && gapY == 0) return true
        if (isVertical(a)) return gapX <= t * 0.9 && gapY <= t * 1.5
        return (gapX <= t * 0.3 && gapY <= t * 0.9) || (gapY == 0 && gapX <= t * 0.9)
    }

    /** Ghép dòng không CJK: mảnh sót ngắn nối liền vào từ dở dòng trên; dòng kết thúc bằng gạch nối thì bỏ gạch. */
    internal fun joinWrapped(sorted: List<OcrLine>): String {
        val sb = StringBuilder()
        for (l in sorted) {
            val t = l.text.trim()
            if (t.isEmpty()) continue
            if (sb.isEmpty()) { sb.append(t); continue }
            val last = sb.last()
            if (last == '-' && sb.length >= 2 && sb[sb.length - 2].isLetter() && t[0].isLowerCase()) sb.setLength(sb.length - 1)
            else if (orphan(l) && last.isLetter() && (t[0].isLowerCase() || Lang.isHangul(t[0].code))) { /* nối liền */ }
            else sb.append(' ')
            sb.append(t)
        }
        return sb.toString()
    }

    fun group(lines: List<OcrLine>): List<Bubble> {
        val ls = lines.filter { meaningful(it.text) }
        val parent = IntArray(ls.size) { it }
        fun find(x: Int): Int { var r = x; while (parent[r] != r) { parent[r] = parent[parent[r]]; r = parent[r] }; return r }
        for (i in ls.indices) for (j in i + 1 until ls.size) if (mergeable(ls[i], ls[j])) parent[find(i)] = find(j)
        val groups = LinkedHashMap<Int, MutableList<OcrLine>>()
        ls.indices.forEach { groups.getOrPut(find(it)) { ArrayList() }.add(ls[it]) }
        val bubbles = groups.values.map { g ->
            val vertical = g.count { isVertical(it) } * 2 > g.size
            val sorted = if (vertical) g.sortedByDescending { it.box.left + it.box.width / 2 }
            else g.sortedWith(compareBy({ it.box.top + it.box.height / 2 }, { it.box.left }))
            val all = sorted.joinToString("") { it.text }
            val cjk = Lang.count(all) { Lang.isHan(it) || Lang.isKana(it) } * 2 > all.length
            val text = if (cjk) sorted.joinToString("") { it.text.trim() } else joinWrapped(sorted)
            Bubble(text, sorted.map { it.box }.reduce { a, b -> a.union(b) }, vertical, sorted.size)
        }
        // thứ tự đọc: trên->dưới (hàng), cùng hàng thì phải->trái nếu dọc, trái->phải nếu ngang
        return bubbles.sortedWith(compareBy<Bubble> { it.box.top / 80 }.thenBy { if (it.vertical) -it.box.right else it.box.left })
    }
}
