package com.translaterartsup.core

import com.google.gson.JsonObject
import com.google.gson.JsonParser

data class TranslateOptions(
    val target: String = "vi",
    val engine: String = "google",      // google | microsoft (cái còn lại là dự phòng)
    val source: String = "auto",        // auto | ja | zh | ko | en
    val glossary: String = "",          // "", "tien-hiep", "murim"
    val autoNames: Boolean = true,
)

private const val VOC_OPEN = "\"“‘「『(（[【《"
private const val VOC_CLOSE = "\"”’」』)）]】》"
private val VOCATIVE_RE = Regex("^([\"“‘「『(（\\[【《]*)([^\\s,、，]{1,12}(?:\\s[^\\s,、，]{1,6})?)\\s*[,、，]\\s*(\\S.*)$")

/**
 * Dòng ko / ja "선배, 레벨이 올랐어요!" -> ("레벨이 올랐어요!", MARK+"sunbae", "") khi mở đầu là mục glossary đứng riêng
 * (kể cả hai mục "진우 씨,") + dấu phẩy. Ngoặc mở nằm trong chuỗi lời gọi, ngoặc đóng ở phần thứ ba; ghép lại bằng
 * `"$voc, $rest$close"`. Không áp dụng -> (line, "", ""). Port `_split_vocative`.
 */
fun splitVocative(line: String, gloss: Glossary): Triple<String, String, String> {
    val m = VOCATIVE_RE.find(line) ?: return Triple(line, "", "")
    val (opener, head, restIn) = m.destructured
    val toks = head.split(Regex("\\s+")).filter { it.isNotEmpty() }
    if (toks.isEmpty() || !toks.all { it in gloss.entries }) return Triple(line, "", "")
    var rest = restIn
    var close = ""
    while (rest.isNotEmpty() && VOC_CLOSE.indexOf(rest.last()) >= 0) { close = rest.last() + close; rest = rest.dropLast(1) }
    rest = rest.trimEnd()
    if (rest.isEmpty()) return Triple(line, "", "")
    val voc = opener + GLOSS_MARK + toks.joinToString(" ") { gloss.entries[it]!! }
    return Triple(rest, voc, close)
}

// Đại từ xưng hô trong preset nền zh (zh -> vi): bọc mã giữ chỗ thì MT hiểu mã là danh từ ("một chiếc bổn tọa"). Thay bằng 我 trước
// khi gửi MT, rồi đổi đại từ ngôi 1 MT trả về ("tôi" / "ta") thành từ preset. Chỉ khi dòng có đúng một loại và không có 我/咱/吾/俺.
private val PRON_TERMS = linkedMapOf(
    "本座" to "", "老夫" to "(?![妻人])", "在下" to "(?![面方边来去一载])", "贫僧" to "", "贫道" to "", "晚辈" to "", "老朽" to "", "本宫" to "",
)
private val PRON_RX = PRON_TERMS.mapValues { (k, g) -> Regex(Regex.escape(k) + g) }
private val RX_REAL_I = Regex("[我咱吾俺]")
private val RX_VI_I = Regex("(?<![\\p{L}\\p{M}\\p{N}_])(?<!chúng )(?<!Chúng )(?:tôi|Tôi|ta|Ta|tao|Tao|tớ|Tớ)(?![\\p{L}\\p{M}\\p{N}_])")

/** (dòng đã thay đại từ bằng 我, giá trị Việt) hoặc (line, ""). */
internal fun pronPre(line: String, pron: Map<String, String>): Pair<String, String> {
    if (pron.isEmpty() || RX_REAL_I.containsMatchIn(line)) return line to ""
    val hit = pron.keys.filter { PRON_RX[it]!!.containsMatchIn(line) }
    if (hit.size != 1) return line to ""
    return PRON_RX[hit[0]]!!.replace(line, "我") to pron[hit[0]]!!
}

internal fun pronPost(text: String, value: String): String =
    if (value.isEmpty()) text else RX_VI_I.replace(text) { GLOSS_MARK + value }

// Từ tiếng Anh MT hay để sót trong tiên hiệp (nguồn zh): đổi sang thuật ngữ Hán-Việt.
private val ZH_EN_LEFT = listOf(
    Regex("\\bTriple Tribulation\\b") to "Tam Kiếp", Regex("\\bNine Tribulations?\\b", RegexOption.IGNORE_CASE) to "Cửu Kiếp",
    Regex("\\bHeart[- ]Extinction\\b") to "Diệt Tình", Regex("\\bTribulations?\\b") to "Kiếp",
    Regex("\\bFoundation Establishment\\b") to "Trúc Cơ", Regex("\\bQi Condensation\\b") to "Luyện Khí",
    Regex("\\bGolden Core\\b") to "Kim Đan", Regex("\\bNascent Soul\\b") to "Nguyên Anh",
    Regex("\\bSpirit Stones?\\b") to "linh thạch", Regex("\\bSlash\\b") to "Trảm",
)

internal fun enLeftFix(text: String): String = ZH_EN_LEFT.fold(text) { t, (rx, vi) -> rx.replace(t, vi) }

/** Điều phối dịch: nhóm theo ngôn ngữ nguồn, glossary + Hán-Việt / tên Hàn, engine, hậu xử lý. Port _translate_lines của app/translator.py. */
class Translator(private val engines: Engines, private val data: DataSource) {
    private val hanViet = HanViet(data)
    private val korean = Korean(data)
    private val glossCache = HashMap<String, Map<String, String>?>()

    private fun glossFile(name: String): Map<String, String>? = synchronized(glossCache) {
        glossCache.getOrPut(name) {
            try {
                val o = data.readText("glossary/$name.json")?.let { JsonParser.parseString(it) } as? JsonObject
                o?.entrySet()?.filter { it.value.isJsonPrimitive }?.associate { it.key to it.value.asString }
            } catch (e: Exception) { null }
        }
    }

    private var sfxCache: Set<String>? = null
    private fun sfxKeys(): Set<String> = sfxCache ?: sfxKeysOf(glossFile("_base-ja")).also { sfxCache = it }

    /** Glossary hiệu lực: preset nền `_base-<nguồn>` < tên tự nhận diện < glossary người chọn. */
    internal fun effectiveGlossary(joined: String, sl: String, tl: String, opts: TranslateOptions): Map<String, String> {
        val eff = LinkedHashMap<String, String>()
        if (tl != "vi") return eff
        glossFile("_base-$sl")?.let { eff.putAll(it) }
        val user = if (opts.glossary.isNotEmpty()) glossFile(opts.glossary) ?: emptyMap() else emptyMap()
        if (opts.autoNames && sl == "zh") {
            try { eff.putAll(hanViet.detectNames(joined, user.keys + eff.keys)) } catch (e: Exception) { /* bỏ qua */ }
        } else if (opts.autoNames && sl == "ko") {
            try { eff.putAll(korean.detectNames(joined, user.keys)) } catch (e: Exception) { /* bỏ qua */ }
        }
        eff.putAll(user)
        return eff
    }

    /** lines: mỗi phần tử một đoạn (có thể rỗng). Trả mảng cùng độ dài. */
    fun translateLines(lines: List<String>, opts: TranslateOptions): List<String> {
        val tl = opts.target
        val out = lines.map { if (it.isBlank()) "" else it }.toMutableList()
        val idx = lines.indices.filter { lines[it].isNotBlank() }
        if (idx.isEmpty()) return out
        val bySrc = LinkedHashMap<String, MutableList<Int>>()
        for (i in idx) {
            val sl = if (opts.source != "auto") opts.source else Lang.detect(lines[i])
            bySrc.getOrPut(sl) { ArrayList() }.add(i)
        }
        for ((sl, ids) in bySrc) {
            if (sl == tl) { for (i in ids) out[i] = lines[i]; continue }
            val joined = ids.joinToString("\n") { lines[it] }
            val eff = effectiveGlossary(joined, sl, tl, opts)
            // đại từ preset nền zh: mục người dùng đặt khác preset giữ là mục glossary thường; trùng giá trị thì theo lớp đại từ
            val pron = LinkedHashMap<String, String>()
            if (sl == "zh" && tl == "vi") {
                val base = glossFile("_base-zh") ?: emptyMap()
                val ukv = if (opts.glossary.isNotEmpty()) glossFile(opts.glossary) ?: emptyMap() else emptyMap()
                for (k in PRON_TERMS.keys) if (k in eff && (k !in ukv || ukv[k] == base[k])) pron[k] = eff.getValue(k)
                for (k in pron.keys) (eff as MutableMap).remove(k)
            }
            val g = Glossary(eff, joined, sfxKeys())
            val leadNames = eff.values.flatMap { v -> Regex("[\\p{L}\\p{M}]+").findAll(v).map { it.value }.toList() }.filter { it[0].isUpperCase() }.toSet()
            val prons = HashMap<Int, String>()
            val vocs = HashMap<Int, Pair<String, String>>()
            val units = ids.map { i ->
                var text = lines[i].trim()
                if (g.active && tl == "vi" && (sl == "ko" || sl == "ja")) {  // "선배, 레벨이…": lời gọi dịch riêng
                    val (rest, voc, close) = splitVocative(text, g)
                    if (voc.isNotEmpty()) { vocs[i] = voc to close; text = rest }
                }
                val (pt, pv) = pronPre(text, pron)
                if (pv.isNotEmpty()) prons[i] = pv
                g.protect(pt).split('\n').joinToString(" ") { it.trim() }
            }
            // Ngôn ngữ nguồn luôn gửi đã nhận diện; chỉ 'auto' cho tiếng Anh khi người dùng chưa ép và không có mã glossary
            // (Microsoft nhận 'auto' sai khi câu có mã ZX<n>Z, hoặc câu trộn Việt-Hàn).
            val forced = opts.source != "auto"
            val engSl = if (sl == "zh") "zh-CN" else if (sl == "en" && !forced && !g.active) "auto" else sl
            val tr = engines.translateUnits(units, engSl, tl, opts.engine).toMutableList()
            val lost = ArrayList<Int>()
            ids.indices.forEach { k ->
                if (g.active) {
                    val want = g.tokens(units[k])
                    val have = g.tokens(tr[k])
                    if (want.any { it !in have }) lost.add(k)
                }
            }
            if (lost.isNotEmpty()) {  // mã glossary bị engine làm mất: dịch lại với mục glossary viết thẳng, vẫn ghim ngôn ngữ nguồn
                val redo = engines.translateUnits(lost.map { g.restore(units[it], false) }, if (engSl == "auto") sl else engSl, tl, opts.engine)
                lost.forEachIndexed { j, k -> tr[k] = redo[j] }
            }
            ids.forEachIndexed { k, i ->
                var t = tr[k]
                if (g.active) t = g.space(t)
                if (sl == "zh" && tl == "vi") t = enLeftFix(t)
                prons[i]?.let { t = pronPost(t, it) }
                if (g.active) t = g.secondPass(g.restore(t, true), true)
                val v = vocs[i]
                if (v != null && t.isNotEmpty()) t = v.first + ", " + PostProcess.lowerLead(t, leadNames) + v.second
                t = PostProcess.postprocess(t, tl, sl, lines[i])
                out[i] = t
            }
        }
        return out
    }
}
