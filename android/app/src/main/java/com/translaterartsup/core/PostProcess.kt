package com.translaterartsup.core

/** Hậu xử lý bản dịch (port app/translator.postprocess): ngoặc kép + cân bằng, dấu câu, kính ngữ gạch nối. */
object PostProcess {
    private const val GM = GLOSS_MARK
    private val FW = mapOf(
        '，' to ", ", '。' to ". ", '！' to "! ", '？' to "? ", '：' to ": ", '；' to "; ", '、' to ", ",
        '（' to " (", '）' to ") ", '【' to " [", '】' to "] ", '～' to "~",
    )
    private val OPEN_CTX = " \t ([{“‘«—–-:/".toSet()
    private val SQ_OPEN_CTX = (" \t ([{“‘«—–-:/\"".toSet()) + GM
    private const val SENT_END = ".!?…,;:"
    private const val W = "[\\p{L}\\p{M}]"

    private val SPACE_BEFORE_PUNCT = Regex("[ \\t\\u00A0]+([,.!?;:…%)\\]}”’])")
    private val SPACE_AFTER_OPEN = Regex("([(\\[{“‘])[ \\t\\u00A0]+")
    private val MULTI_SPACE = Regex("[ \\t\\u00A0]{2,}")
    private val HONORIFIC = Regex("\\b([A-ZÀ-Ỹ][\\p{L}]*) (san|kun|chan|sama|senpai|sensei|dono)\\b")
    private val KO_HONORIFIC = Regex("\\b([A-ZÀ-Ỹ][\\p{L}]*(?:-[\\p{L}]+)*) (ssi|nim)\\b")
    private val KO_NIM = Regex("\\b(hyung|noona|unnie|oppa|sunbae|hoobae) nim\\b")
    private val MARK_CAP = Regex("(^\\s*|[.!?…][\"”’)]?\\s+|[“‘(]\\s*)$GM([\\p{L}\\p{M}\\p{N}_]+)")
    private val ENDS = Regex("[.!?…]\\s+")

    fun straightQuotes(text: String): String {
        if (!text.contains('"')) return text
        val out = StringBuilder()
        var depth = 0
        for (i in text.indices) {
            val ch = text[i]
            if (ch != '"') { out.append(ch); continue }
            val prev = if (i > 0) text[i - 1] else null
            val nxt = if (i + 1 < text.length) text[i + 1] else null
            val prevOpen = prev == null || prev in OPEN_CTX || prev == GM
            val nextSpace = nxt == null || nxt.isWhitespace()
            val open = if (prevOpen && !nextSpace) true
            else if (!prevOpen && (nextSpace || !nxt!!.isLetterOrDigit())) false
            else depth == 0
            if (open) { depth++; out.append('“') } else { depth = maxOf(0, depth - 1); out.append('”') }
        }
        return out.toString()
    }

    /** Số cặp ngoặc kép của dòng nguồn (「 『 “ mở + nửa số " thẳng); null khi không biết nguồn. */
    fun countSrcPairs(srcLine: String?): Int? {
        if (srcLine.isNullOrEmpty()) return null
        return srcLine.count { it == '「' || it == '『' || it == '“' } + (srcLine.count { it == '"' } + 1) / 2
    }

    private fun blank(s: String) = s.isEmpty() || s.all { it.isWhitespace() }

    /**
     * Cân bằng “ ” trên một dòng (chạy SAU khi chuẩn hoá khoảng trắng). Xem docstring `_balance_quotes` của Python:
     * bỏ ” thừa sát ” khác; engine đóng ngoặc sớm -> xoá ” sớm (nguồn 1 cặp) hoặc mở lại “ (nguồn nhiều cặp);
     * “ lồng không có ” giữa -> bỏ “ thứ hai; mở mà không đóng -> thêm ” cuối dòng.
     */
    fun balanceQuotes(text: String, srcPairs: Int?): String {
        if (!text.contains('“') && !text.contains('”')) return text
        val out = text.map { it.toString() }.toMutableList()
        var excess = text.count { it == '“' } - text.count { it == '”' }
        var depth = 0
        var lastClose = -1
        var lastOpen0 = -1
        var closedSinceOpen = true
        for (i in text.indices) {
            val ch = text[i]
            if (ch == '“') {
                if (depth >= 1 && !closedSinceOpen && excess > 0) { out[i] = ""; excess--; continue }
                if (depth == 0) lastOpen0 = i
                depth++
                closedSinceOpen = false
            } else if (ch == '”') {
                closedSinceOpen = true
                if (depth > 0) {
                    depth--
                    if (depth == 0) lastClose = i
                    continue
                }
                var j = i - 1
                while (j >= 0 && blank(out[j])) j--
                val prev = if (j >= 0) out[j] else ""
                val gap = if (lastClose >= 0) text.substring(lastClose + 1, i) else ""
                val hasWords = gap.any { it.isLetterOrDigit() }
                if (prev == "”" || (lastClose >= 0 && !hasWords) || (lastClose < 0 && i == 0)) { out[i] = ""; continue }
                if (lastClose >= 0) {
                    val inner = text.substring(lastOpen0 + 1, lastClose).trimEnd()
                    val early = if (srcPairs != null) srcPairs == 1 else inner.isNotEmpty() && SENT_END.indexOf(inner.last()) >= 0
                    if (early) {
                        out[lastClose] = ""
                        lastClose = -1
                    } else if (srcPairs != null && srcPairs >= 2) {
                        val ends = ENDS.findAll(gap).map { it.range.last + 1 }.toList()
                        var pos = lastClose + 1 + (ends.lastOrNull() ?: 0)
                        while (pos < i && blank(out[pos])) pos++
                        out[pos] = "“" + out[pos]
                    } else {
                        out[i] = ""
                    }
                    continue
                }
                var k = 0
                while (k < out.size && (blank(out[k]) || out[k] == "(" || out[k] == "[" || out[k] == "{")) k++
                if (k < i) out[k] = "“" + out[k]
            }
        }
        var res = out.joinToString("")
        if (depth > 0) {
            val stripped = res.trimEnd()
            res = if (stripped.endsWith("'") || stripped.endsWith("’")) stripped.dropLast(1) + "”"
            else stripped + "”" + res.substring(stripped.length)
        }
        return res
    }

    /** '…' thẳng (Microsoft cho 《》 / 『』 lồng) -> ‘…’. Nháy giữa từ (Wan'er, Lin's) và ' lẻ giữ nguyên. */
    fun singleQuotes(text: String): String {
        if (!text.contains('\'')) return text
        val chars = text.toCharArray()
        val opens = ArrayList<Int>()
        for (i in chars.indices) {
            if (chars[i] != '\'') continue
            val prev = if (i > 0) chars[i - 1] else null
            val nxt = if (i + 1 < chars.size) chars[i + 1] else null
            if ((prev == null || prev in SQ_OPEN_CTX) && nxt != null && !nxt.isWhitespace()) opens.add(i)
            else if (opens.isNotEmpty() && !(prev != null && prev.isLetterOrDigit() && nxt != null && nxt.isLetterOrDigit())) {
                chars[opens.removeAt(opens.size - 1)] = '‘'
                chars[i] = '’'
            }
        }
        return String(chars)
    }

    private fun capWord(w: String): String =
        if (!w[0].isLowerCase() || w.substring(1).any { it.isUpperCase() }) w else w[0].uppercase() + w.substring(1)

    private val CJK_TARGET = setOf("zh", "zh-CN", "zh-TW", "ja", "ko")

    fun postprocess(textIn: String, target: String, source: String, srcLine: String? = null): String {
        var text = textIn
        if (target in CJK_TARGET) return text.replace(GM.toString(), "").trim()
        if (target == "vi") {
            text = text.replace(Regex("[「『]"), "“").replace(Regex("[」』]"), "”")
                .replace(Regex("``|‘‘|„"), "“").replace(Regex("''|’’"), "”")
            text = straightQuotes(text)
            text = text.replace(Regex("[，。！？：；、（）【】～]")) { FW[it.value[0]]!! }
            text = SPACE_BEFORE_PUNCT.replace(text, "$1")
            text = SPACE_AFTER_OPEN.replace(text, "$1")
            text = balanceQuotes(text, countSrcPairs(srcLine))
            text = singleQuotes(text)
            text = text.replace(Regex("…{2,}"), "…").replace(Regex("\\.{3,}"), "…").replace(Regex("[.。]\\s*…"), "…")
            text = text.replace(Regex("($W)([,;!?])(?=$W)"), "$1$2 ")
            text = text.replace(Regex("([^\\s“‘(\\[])…(?=\\p{L})"), "$1… ")
            text = text.replace(Regex("(”)(?=[\\p{L}\\p{M}])"), "$1 ").replace(Regex("($W)(“)"), "$1 $2").replace("”“", "” “")
            if (text.contains(GM)) {
                text = MARK_CAP.replace(text) { m -> m.groupValues[1] + capWord(m.groupValues[2]) }
            }
            text = text.replace(GM.toString(), "")   // bỏ mark TRƯỚC khi nối gạch kính ngữ: "Hayato <mark>senpai" -> "Hayato-senpai"
            if (source == "ja") {
                text = HONORIFIC.replace(text, "$1-$2")
            } else if (source == "ko") {
                text = KO_HONORIFIC.replace(text) { m -> m.groupValues[1] + "-" + m.groupValues[2].lowercase() }
                text = KO_NIM.replace(text, "$1-nim")
            }
        }
        text = text.replace(GM.toString(), "")
        text = MULTI_SPACE.replace(text, " ").trim()
        if (target == "vi") {
            val m = Regex("^([\"“‘'«-]*\\s*)([\\p{L}\\p{N}_]+)").find(text)
            if (m != null) {
                val w = m.groupValues[2]
                if (w[0].isLowerCase() && w.substring(1).none { it.isUpperCase() }) {
                    text = text.substring(0, m.groupValues[1].length) + w[0].uppercase() + text.substring(m.groupValues[1].length + 1)
                }
            }
        }
        return text
    }

    private val LEAD_RE = Regex("^([\"“‘(«\\s]*)([\\p{L}\\p{M}]+)")
    private val VI_SYLLABLE = Regex("^(?:ngh|ng|nh|ph|th|tr|ch|gh|gi|kh|qu|[bcdghklmnpqrstvx])?[aeiouy]+(?:ng|nh|ch|[cmnpt])?$")

    /** Từ có dạng một âm tiết tiếng Việt ("Trà", "Hôm"): khác tên Latin ("Sunbae", "Hayato", "Oppa"). */
    internal fun viLike(word: String): Boolean {
        val d = java.text.Normalizer.normalize(word.lowercase().replace("đ", "d"), java.text.Normalizer.Form.NFD)
        val base = d.filter { Character.getType(it) != Character.NON_SPACING_MARK.toInt() }
        return VI_SYLLABLE.matches(base) && base.none { it in "fjwz" }
    }

    /**
     * Hạ chữ hoa đầu câu của bản dịch đứng sau lời gọi ("Tiểu thư, Trà ..." -> "Tiểu thư, trà ..."), trừ khi từ đó là
     * tên đã biết (trong giá trị glossary), viết hoa toàn bộ, có gạch nối (Mizuki-chan) hoặc không có dạng âm tiết Việt.
     */
    fun lowerLead(text: String, names: Set<String> = emptySet()): String {
        if (text.startsWith(GM)) return text
        val m = LEAD_RE.find(text) ?: return text
        val g2 = m.groups[2]!!
        val w = g2.value
        if (!w[0].isUpperCase() || (w.length > 1 && w.all { !it.isLowerCase() }) || text.getOrNull(g2.range.last + 1) == '-') return text
        if (w in names || !viLike(w)) return text
        return text.substring(0, g2.range.first) + w[0].lowercase() + text.substring(g2.range.first + 1)
    }
}
