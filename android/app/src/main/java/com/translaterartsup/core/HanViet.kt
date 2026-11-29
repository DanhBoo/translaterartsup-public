package com.translaterartsup.core

import com.google.gson.JsonElement
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import java.text.Normalizer

/**
 * Hán-Việt + tự nhận tên riêng tiếng Trung (port userscript/src/translate.js, app/hanviet.py).
 * Chỉ xử lý chữ Hán trong BMP (chữ ngoài BMP hiếm trong truyện, được giữ nguyên).
 */
class HanViet(private val data: DataSource) {
    private var chars: Map<String, List<String>> = emptyMap()
    private var over: Map<String, List<String>> = emptyMap()
    private var hand: Map<String, List<String>> = emptyMap()
    private var auto: Map<String, List<String>> = emptyMap()
    private var mh = 0
    private var ma = 0
    private var loaded = false
    private var surSingle: Set<String> = emptySet()
    private var surDouble: Set<String> = emptySet()
    private var stop: Set<String> = emptySet()
    private var namesLoaded = false
    private var words: Set<String> = emptySet()

    companion object {
        private const val TONES = "̣̀́̉̃"

        /** hoà -> hòa: đặt dấu kiểu cũ cho oa/oe/uy (khớp userscript). */
        fun oldStyle(syl: String): String {
            val d = Normalizer.normalize(syl, Normalizer.Form.NFD)
            val marks = d.filter { TONES.indexOf(it) >= 0 }
            if (marks.isEmpty()) return syl
            val base = Normalizer.normalize(d.filter { TONES.indexOf(it) < 0 }, Normalizer.Form.NFC)
            if (base.startsWith("qu") || !Regex("(oa|oe|uy)$").containsMatchIn(base)) return syl
            val r = base.substring(0, base.length - 2) + base.substring(base.length - 2, base.length - 1) + marks[0] + base.substring(base.length - 1)
            return Normalizer.normalize(r, Normalizer.Form.NFC)
        }

        fun norm(s: String) = oldStyle(Normalizer.normalize(s.trim().lowercase(), Normalizer.Form.NFC))

        fun isHan(c: Char): Boolean {
            val x = c.code
            return x in 0x4E00..0x9FFF || x in 0x3400..0x4DBF || x in 0xF900..0xFAFF || x == 0x3007
        }

        private fun asList(v: JsonElement?): List<String> {
            if (v == null) return emptyList()
            if (v.isJsonPrimitive) return v.asString.let { if (it.isBlank()) emptyList() else listOf(norm(it)) }
            if (v.isJsonArray) return v.asJsonArray.filter { it.isJsonPrimitive && it.asString.isNotBlank() }.map { norm(it.asString) }
            return emptyList()
        }

        private val SINGLE_CTX = "说道笑问".toSet()
        private val NOT_NAME_END = "地得".toSet()
        private val TITLE_VI: Map<String, Pair<String, Boolean>> = linkedMapOf(
            "长老" to ("trưởng lão" to true), "掌门" to ("chưởng môn" to true), "宗主" to ("tông chủ" to true),
            "将军" to ("tướng quân" to true), "队长" to ("đội trưởng" to true), "医生" to ("bác sĩ" to true), "先生" to ("ông" to true),
            "管事" to ("quản sự" to false), "大哥" to ("đại ca" to false), "师兄" to ("sư huynh" to false), "师姐" to ("sư tỷ" to false),
            "师弟" to ("sư đệ" to false), "师妹" to ("sư muội" to false), "师父" to ("sư phụ" to false), "师尊" to ("sư tôn" to false),
            "公子" to ("công tử" to false), "小姐" to ("tiểu thư" to false), "少爷" to ("thiếu gia" to false),
            "大人" to ("đại nhân" to false), "夫人" to ("phu nhân" to false), "前辈" to ("tiền bối" to false),
            "道友" to ("đạo hữu" to false), "姑娘" to ("cô nương" to false),
        )
        private val NAME_CTX = "说道笑看问的和与对把被".toSet()
        private val NAME_CTX_ALL = NAME_CTX + "：，。！？".toSet()
        private val SUFFIXES = listOf("学院", "宗", "门", "派", "谷", "峰", "山", "城", "殿", "阁", "宫", "楼", "崖", "台", "府", "岛", "国",
            "镇", "村", "寺", "庙", "堂", "洞", "诀", "丹", "功")
        private val SFX_LONG = setOf("诀", "丹", "功")
        private val FUNC_FIRST = "的了在是入进去到从被把和与对也都就还又".toSet()
        private val WEAK_GIVEN = "经自是不的了在有也都就还又和与对把被说道笑看问为之而以其此这那他她它你我着过吗呢吧啊么什者上下中里内外前后".toSet()
        private val PRON = "他她它你我".toSet()
        private val TERM_END = "级阶尊境层重界".toSet()
        private val TITLES = setOf("大哥", "管事", "大叔", "大爷", "哥哥", "姐姐", "弟弟", "妹妹", "师兄", "师姐", "师弟", "师妹", "师父", "师尊", "长老", "公子", "小姐", "少爷", "掌门", "宗主", "将军",
            "大人", "姑娘", "道友", "前辈", "先生", "老师", "夫人", "老板", "总裁", "队长", "同学", "医生")
        private val PREFIX_NICK = mapOf('小' to "Tiểu", '老' to "lão", '阿' to "A")
    }

    private fun readJson(name: String): JsonElement? =
        try { data.readText(name)?.let { JsonParser.parseString(it) } } catch (e: Exception) { null }

    private fun phraseMap(raw: JsonElement?): Pair<Map<String, List<String>>, Int> {
        val o = HashMap<String, List<String>>()
        var max = 0
        val obj = raw as? JsonObject ?: return o to 0
        for ((k, v) in obj.entrySet()) {
            if (k.startsWith("_")) continue
            val syl = if (v.isJsonPrimitive) v.asString.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }.map { norm(it) } else asList(v)
            if (k.length >= 2 && syl.size == k.length && k.all { isHan(it) }) {
                o[k] = syl
                if (k.length > max) max = k.length
            }
        }
        return o to max
    }

    @Synchronized
    fun load() {
        if (loaded) return
        val base = readJson("hanviet.json") as? JsonObject
        val ov = readJson("hanviet_overrides.json") as? JsonObject
        val ph = readJson("hanviet_phrases.json") as? JsonObject
        val au = readJson("hanviet_phrases_auto.json") as? JsonObject
        val c = HashMap<String, List<String>>()
        base?.entrySet()?.forEach { (k, v) -> if (k.length == 1) c[k] = asList(v) }
        chars = c
        val o = HashMap<String, List<String>>()
        (ov?.get("chars") as? JsonObject)?.entrySet()?.forEach { (k, v) ->
            val l = asList(v)
            if (k.length == 1 && l.isNotEmpty()) o[k] = l
        }
        over = o
        val (h1, m1) = phraseMap(ov?.get("phrases"))
        val (h2, m2) = phraseMap(ph?.get("phrases"))
        val h = HashMap<String, List<String>>(h1)
        h.putAll(h2)
        hand = h
        mh = minOf(6, maxOf(m1, m2, h.keys.maxOfOrNull { it.length } ?: 0))
        val (a0, ma0) = phraseMap(au?.get("phrases"))
        auto = a0.filterKeys { it !in h }
        ma = ma0
        loaded = true
    }

    private fun readings(ch: Char): List<String> {
        val r = ArrayList<String>()
        val k = ch.toString()
        for (l in listOf(over[k], chars[k])) if (l != null) for (s in l) if (s !in r) r.add(s)
        return r
    }

    private fun forward(s: String, table: Map<String, *>, maxlen: Int): List<IntArray> {
        val segs = ArrayList<IntArray>()
        var i = 0
        val n = s.length
        while (i < n) {
            var hit = false
            var ln = minOf(maxlen, n - i)
            while (ln > 1) {
                if (s.substring(i, i + ln) in table) { segs.add(intArrayOf(i, i + ln)); i += ln; hit = true; break }
                ln--
            }
            if (!hit) i++
        }
        return segs
    }

    private fun backward(s: String, table: Map<String, *>, maxlen: Int): List<IntArray> {
        val segs = ArrayList<IntArray>()
        var j = s.length
        while (j > 0) {
            var hit = false
            var ln = minOf(maxlen, j)
            while (ln > 1) {
                if (s.substring(j - ln, j) in table) { segs.add(intArrayOf(j - ln, j)); j -= ln; hit = true; break }
                ln--
            }
            if (!hit) j--
        }
        segs.reverse()
        return segs
    }

    private fun score(segs: List<IntArray>, n: Int): Pair<Int, Int> {
        val cov = segs.sumOf { it[1] - it[0] }
        val sg = n - cov
        return (segs.size + sg) to sg
    }

    private fun bimm(s: String, table: Map<String, *>, maxlen: Int): List<IntArray> {
        if (maxlen < 2 || s.length < 2) return emptyList()
        val fw = forward(s, table, maxlen)
        val bw = backward(s, table, maxlen)
        val a = score(fw, s.length)
        val b = score(bw, s.length)
        return if (a.first < b.first || (a.first == b.first && a.second < b.second)) fw else bw
    }

    private fun runSyllables(run: String): Array<String?> {
        val out = arrayOfNulls<String>(run.length)
        val done = BooleanArray(run.length)
        if (run.length >= 2) {
            if (mh >= 2) for ((a, b) in forward(run, hand, mh).map { it[0] to it[1] }) {
                val sy = hand[run.substring(a, b)]!!
                for (k in a until b) { out[k] = sy[k - a]; done[k] = true }
            }
            if (ma >= 2) {
                var i = 0
                while (i < run.length) {
                    if (done[i]) { i++; continue }
                    var j = i
                    while (j < run.length && !done[j]) j++
                    for (seg in bimm(run.substring(i, j), auto, ma)) {
                        val sy = auto[run.substring(i + seg[0], i + seg[1])]!!
                        for (k in i + seg[0] until i + seg[1]) { out[k] = sy[k - i - seg[0]]; done[k] = true }
                    }
                    i = j
                }
            }
        }
        for (k in run.indices) if (!done[k]) { val r = readings(run[k]); out[k] = r.firstOrNull() }
        return out
    }

    /** "林动" -> "Lâm Động". */
    fun toHanViet(text: String): String {
        load()
        val out = ArrayList<String>()
        var prevHan = false
        var i = 0
        while (i < text.length) {
            if (isHan(text[i])) {
                var j = i
                while (j < text.length && isHan(text[j])) j++
                val run = text.substring(i, j)
                val syl = runSyllables(run)
                for (k in run.indices) {
                    val s = syl[k]
                    val piece = if (s != null) s.substring(0, 1).uppercase() + s.substring(1) else run[k].toString()
                    if (out.isNotEmpty() && (prevHan || out.last().last().isLetterOrDigit())) out.add(" ")
                    out.add(piece)
                    prevHan = true
                }
                i = j
                continue
            }
            if (prevHan && text[i].isLetterOrDigit()) out.add(" ")
            out.add(text[i].toString())
            prevHan = false
            i++
        }
        return out.joinToString("")
    }

    private fun loadNames() {
        if (namesLoaded) return
        val sn = readJson("zh_surnames.json") as? JsonObject
        surSingle = (sn?.getAsJsonArray("single"))?.map { it.asString }?.toSet() ?: emptySet()
        surDouble = (sn?.getAsJsonArray("double"))?.map { it.asString }?.toSet() ?: emptySet()
        stop = (readJson("zh_name_stoplist.json") as? com.google.gson.JsonArray)?.map { it.asString }?.toSet() ?: emptySet()
        words = try { data.readText("zh_words.txt")?.split(Regex("\\s+"))?.filter { it.isNotEmpty() }?.toHashSet() ?: HashSet() } catch (e: Exception) { HashSet() }
        namesLoaded = true
    }

    private fun singleCtx(text: String, end: Int): Boolean {
        val nxt = if (end < text.length) text[end] else return false
        return nxt in SINGLE_CTX || (nxt == '：' && end + 1 < text.length && text[end + 1] in "“「\"‘")
    }

    private fun vocCtx(text: String, start: Int, end: Int): Boolean =
        start > 0 && text[start - 1] in "“「『\"" && end < text.length && text[end] in "，,"

    /** "王腾长老" / "赵管事" / "王长老" -> một mục "trưởng lão Vương Đằng" / "Triệu quản sự" (kể cả chỉ 1 lần). */
    private fun titleCompounds(text: String, skip: Set<String>): Map<String, String> {
        val out = LinkedHashMap<String, String>()
        for ((title, tv) in TITLE_VI) {
            var from = 0
            while (true) {
                val p = text.indexOf(title, from)
                if (p < 0) break
                from = p + 1
                val end = p + title.length
                if (skip.any { it.length > title.length && it.endsWith(title) && text.substring(0, end).endsWith(it) }) continue
                for (len in 3 downTo 1) {
                    if (p - len < 0) continue
                    val cand = text.substring(p - len, p)
                    if (!cand.all { isHan(it) }) continue
                    val sl = if (cand.length >= 2 && cand.substring(0, 2) in surDouble) 2 else if (cand[0].toString() in surSingle) 1 else 0
                    if (sl == 0 || len - sl > 2) continue
                    val given = cand.substring(sl)
                    if (cand in stop || (len == 2 && cand in words) || (len == 3 && cand.substring(0, 2) in words)) continue
                    if (given.any { it in WEAK_GIVEN || it in TERM_END || it in NOT_NAME_END }) continue
                    if (p - len > 0 && (text[p - len - 1].toString() + cand[0]) in words) continue
                    val hv = toHanViet(cand)
                    if (hv.isEmpty() || hv.any { isHan(it) }) continue
                    out[cand + title] = if (tv.second) "${tv.first} $hv" else "$hv ${tv.first}"
                    break
                }
            }
        }
        return out
    }

    private fun countOcc(text: String, sub: String): Int {
        if (sub.isEmpty()) return 0
        var n = 0
        var i = text.indexOf(sub)
        while (i >= 0) { n++; i = text.indexOf(sub, i + sub.length) }
        return n
    }

    /**
     * Tự nhận tên người / địa danh trong văn bản Trung -> {tên Hán: Hán-Việt}. Port detect_names của app/translator.py:
     * họ + 1-2 chữ; loại ứng viên trùng từ điển 2 chữ (zh_words.txt), tiền tố chữ chức năng, chức danh; nhận khi >= 2 lần
     * (hoặc lời gọi đầu câu thoại); 小/老/阿 + họ; 《tên》; địa danh / môn phái = 2-4 chữ + hậu tố >= 2 lần.
     */
    fun detectNames(text: String, userKeys: Set<String>): Map<String, String> {
        loadNames()
        if (surSingle.isEmpty() && surDouble.isEmpty()) return emptyMap()
        val total = HashMap<String, Int>()
        val strong = HashMap<String, Int>()
        val voc = HashSet<String>()
        val single = HashSet<String>()   // 1 lần nhưng ngay trước 说 / 道 / 笑 / 问 / ：“ -> tên người
        val found = LinkedHashSet<String>()
        class Run(val s: String, val start: Int, val end: Int)
        val runs = ArrayList<Run>()
        var idx = 0
        while (idx < text.length) {
            if (isHan(text[idx])) {
                var j = idx
                while (j < text.length && isHan(text[j])) j++
                runs.add(Run(text.substring(idx, j), idx, j))
                idx = j
            } else idx++
        }
        val openQuotes = "“「『\""
        for (r in runs) {
            val run = r.s
            val n = run.length
            val beforeOpen = r.start == 0 || text[r.start - 1] in openQuotes
            for (i in 0 until n) {
                val sl = if (i + 2 <= n && run.substring(i, i + 2) in surDouble) 2 else if (run[i].toString() in surSingle) 1 else 0
                if (sl == 0) continue
                if (i > 0 && run.substring(i - 1, i + 1) in words) continue
                val prev2 = run.substring(maxOf(0, i - 2), i)
                for (g in 1..2) {
                    val j = i + sl + g
                    if (j > n) break
                    val cand = run.substring(i, j)
                    val given = cand.substring(sl)
                    if (cand.last() in NAME_CTX || cand in stop || (cand.length == 3 && cand.substring(0, 2) in stop)) continue
                    if (given.any { it in WEAK_GIVEN || it in TERM_END } || (cand.length == 2 && cand in words)) continue
                    if (TITLES.any { cand.endsWith(it) }) continue
                    val inside = j < n
                    val nxt = if (inside) run[j].toString() else if (r.end < text.length) text[r.end].toString() else ""
                    if (inside && (cand.last().toString() + nxt) in words) continue
                    total[cand] = (total[cand] ?: 0) + 1
                    val nxt2 = run.substring(minOf(j, n), minOf(n, j + 2))
                    if ((nxt.isNotEmpty() && nxt[0] in NAME_CTX_ALL) || i == 0 || prev2 in TITLES || nxt2 in TITLES) strong[cand] = (strong[cand] ?: 0) + 1
                    if ((if (inside) nxt.isNotEmpty() && nxt[0] in SINGLE_CTX else singleCtx(text, r.end)) && given.none { it in NOT_NAME_END } &&
                        !(cand.length == 4 && cand.substring(0, 2) in words) && !(cand.length == 3 && sl == 1 && cand.substring(0, 2) in words)) single.add(cand)
                    if (i == 0 && beforeOpen && !inside && (nxt.isEmpty() || nxt == "，" || nxt == "：" || nxt == "," || nxt == ":")) voc.add(cand)
                }
            }
        }
        for ((cand, t) in total) {
            if (t >= 2 || cand in voc || cand in single) {
                if (cand.length == 3 && cand.substring(1) in words && cand !in voc && cand !in single && (strong[cand] ?: 0) < 2 && t < 3) continue
                found.add(cand)
            }
        }
        for (cand in found.sortedByDescending { it.length }) {
            for (other in found.toList()) {
                if (other != cand && other.length < cand.length && cand.startsWith(other) &&
                    (total[cand] ?: 0) >= 0.8 * (total[other] ?: 0)) found.remove(other)
            }
        }
        for (cand in found.toList()) {
            if (cand.length == 3 && cand[0].toString() in surSingle && cand.substring(0, 2) !in surDouble) {
                val g2 = cand.substring(1)
                if (g2 !in stop && g2 !in words && g2[0] !in WEAK_GIVEN && countOcc(text, g2) - countOcc(text, cand) >= 2) found.add(g2)
            }
        }
        for (m in Regex("《([\u4e00-\u9fff]{2,10})》").findAll(text)) if (m.groupValues[1] !in stop) found.add(m.groupValues[1])
        for (m in Regex("([小老阿])([\u4e00-\u9fff])([\u4e00-\u9fff]?)").findAll(text)) {
            val (pre, sn, gv) = m.destructured
            if (sn !in surSingle) continue
            for (nm in listOf(if (gv.isNotEmpty()) sn + gv else sn, sn)) {
                val key = pre + nm
                if ((countOcc(text, key) >= 2 || singleCtx(text, m.range.first + key.length) || vocCtx(text, m.range.first, m.range.first + key.length)) && key !in stop && key !in words && nm.last() !in WEAK_GIVEN) { found.add(key); break }
            }
        }
        val sfx = HashMap<String, Int>()
        for (r in runs) {
            val run = r.s
            for (s in SUFFIXES) {
                var st = run.indexOf(s)
                while (st != -1) {
                    for (k in 2..4) {
                        if (st - k < 0) break
                        val pre = run.substring(st - k, st)
                        val key = pre + s
                        if (pre[0] in FUNC_FIRST || pre.any { it in NAME_CTX || it in PRON } || key in stop) continue
                        if (s in SFX_LONG && k < 3) continue
                        sfx[key] = (sfx[key] ?: 0) + 1
                    }
                    st = run.indexOf(s, st + 1)
                }
            }
        }
        val good = sfx.filterValues { it >= 2 }
        for ((k, c) in good) {
            if (good.keys.none { it != k && it.endsWith(k) && good[it]!! >= 0.8 * c }) found.add(k)
        }
        val sfxChars = SUFFIXES.joinToString("")
        for (k in found.toList()) {
            if (found.any { it != k && it.length > k.length && it.endsWith(k) && it.last() in sfxChars }) found.remove(k)
        }
        val out = LinkedHashMap<String, String>()
        out.putAll(titleCompounds(text, userKeys))
        for (cand in found.sorted()) {
            if (cand in userKeys) continue
            val v: String = if (cand[0] in PREFIX_NICK && cand.length <= 3) {
                val hv = toHanViet(cand.substring(1))
                if (hv.isNotEmpty()) PREFIX_NICK[cand[0]] + " " + hv else hv
            } else toHanViet(cand)
            if (v.isNotEmpty() && v.none { isHan(it) }) out[cand] = v
        }
        return out
    }
}
