package com.translaterartsup.core

import com.google.gson.JsonObject
import com.google.gson.JsonParser

/** Tên người Hàn: nhận diện trong Hangul + Latin hoá Revised Romanization (port app/korean.py, dữ liệu ko_surnames.json). */
class Korean(private val data: DataSource) {
    private var loaded = false
    private var singles: Map<String, String> = emptyMap()
    private var doubles: Map<String, String> = emptyMap()
    private var stop: Set<String> = emptySet()

    companion object {
        private val INITIALS = listOf("g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h")
        private val VOWELS = listOf("a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi",
            "yu", "eu", "ui", "i")
        private val FINALS = listOf("", "k", "k", "k", "n", "n", "n", "t", "l", "k", "m", "l", "l", "l", "p", "l", "m", "p", "p", "t", "t",
            "ng", "t", "t", "k", "t", "p", "t")
        private val POPULAR_GIVEN = mapOf('우' to "woo", '준' to "joon", '훈' to "hoon", '현' to "hyun", '영' to "young",
            '혁' to "hyuk", '빈' to "bin", '혜' to "hye", '유' to "yoo", '연' to "yeon")
        private val RUN = Regex("[가-힣]+")
        private val TAILS = setOf("", "씨", "님", "아", "야", "이", "이가", "이는", "이를", "이도", "이의", "이랑", "이한테", "이에게", "은", "는",
            "가", "를", "을", "도", "의", "와", "과", "랑", "한테", "에게", "군", "양")
        private val EVIDENCE = setOf("씨", "님", "아", "야", "이", "이가", "이는", "이를", "이도", "이의", "이랑", "이한테", "이에게", "한테", "에게", "군", "양")
        private val HONOR_AHEAD = Regex("[ ]+(씨|님)(?=(?:가|를|는|은|도|의|에게|한테|와|과|께서|께)?(?![가-힣]))")

        fun romanizeSyllable(ch: Char): String {
            val code = ch.code - 0xAC00
            if (code !in 0 until 11172) return ch.toString()
            return INITIALS[code / 588] + VOWELS[(code % 588) / 28] + FINALS[code % 28]
        }

        fun romanizeGiven(given: String, popular: Boolean = true): String {
            val s = given.map { if (popular && it in POPULAR_GIVEN) POPULAR_GIVEN[it]!! else romanizeSyllable(it) }.joinToString("-")
            return s.take(1).uppercase() + s.drop(1)
        }
    }

    /** "진우 씨": 씨 / 님 nằm ở cụm Hangul kế tiếp; trả về chữ 씨 / 님 hoặc null. */
    private fun aheadAt(text: String, pos: Int): Ahead? {
        val mt = HONOR_AHEAD.toPattern().matcher(text).region(pos, text.length)
        return if (mt.lookingAt()) Ahead(mt.group(1)!!) else null
    }

    private class Ahead(val h: String)

    @Synchronized
    private fun load() {
        if (loaded) return
        try {
            val o = data.readText("ko_surnames.json")?.let { JsonParser.parseString(it) } as? JsonObject
            fun map(k: String) = (o?.getAsJsonObject(k))?.entrySet()?.associate { it.key to it.value.asString } ?: emptyMap()
            singles = map("single"); doubles = map("double")
            stop = o?.getAsJsonArray("stop")?.map { it.asString }?.toSet() ?: emptySet()
        } catch (_: Exception) { }
        loaded = true
    }

    fun romanizeSurname(surname: String): String {
        load()
        (doubles[surname] ?: singles[surname])?.let { return it }
        val s = surname.map { romanizeSyllable(it) }.joinToString("")
        return s.take(1).uppercase() + s.drop(1)
    }

    fun romanizeName(name: String, surnameLen: Int = 1) =
        "${romanizeSurname(name.take(surnameLen))} ${romanizeGiven(name.drop(surnameLen))}"

    /** Tên người Hàn lặp lại trong job -> bản Latin ("성진우" -> "Sung Jin-woo", "진우 씨" -> "Jin-woo-ssi"). */
    fun detectNames(text: String, userKeys: Set<String> = emptySet()): Map<String, String> {
        load()
        val total = HashMap<Pair<String, Int>, Int>()
        val evid = HashMap<Pair<String, Int>, Int>()
        val bare = LinkedHashSet<String>()
        for (m in RUN.findAll(text)) {
            val run = m.value
            val ahead = aheadAt(text, m.range.last + 1)
            if (ahead != null && run.length == 2 && ahead.h == "씨" && run.substring(0, 1) !in singles && run !in stop) bare.add(run)
            for (sl in intArrayOf(2, 1)) {
                if (run.length < sl || run.substring(0, sl) !in (if (sl == 2) doubles else singles)) continue
                val rest = run.substring(sl)
                for (g in intArrayOf(2, 1)) {
                    if (rest.length < g) continue
                    val given = rest.substring(0, g)
                    val tail = rest.substring(g)
                    if (tail !in TAILS) continue
                    val name = run.substring(0, sl + g)
                    if (name in stop || name.length < 2) continue
                    val key = name to sl
                    total[key] = (total[key] ?: 0) + 1
                    if (tail in EVIDENCE || (tail.isEmpty() && ahead != null)) evid[key] = (evid[key] ?: 0) + 1
                }
            }
        }
        val found = LinkedHashMap<String, Int>()
        for ((key, t) in total) if (t >= 2 && (evid[key] ?: 0) >= 1) found[key.first] = key.second
        for (g in bare) found.putIfAbsent(g, 0)
        for (name in found.keys.sortedByDescending { it.length }) {
            for (other in found.keys.toList()) {
                if (other != name && other.length < name.length && name.startsWith(other) && name in found &&
                    (total[name to found[name]!!] ?: 0) >= 0.8 * (total[other to (found[other] ?: 0)] ?: 0)) found.remove(other)
            }
        }
        val out = LinkedHashMap<String, String>()
        for ((name, sl) in found.toSortedMap()) {
            if (name in userKeys) continue
            val latin = if (sl > 0) romanizeName(name, sl) else romanizeGiven(name)
            val given = name.drop(sl)
            val gl = romanizeGiven(given)
            out[name] = latin
            if (given !in userKeys && given !in out && given !in stop) out[given] = gl
            for ((koH, latH) in listOf("씨" to "ssi", "님" to "nim")) {
                for ((src, v) in listOf(name to latin, given to gl)) {
                    for (sep in listOf(" ", "")) {
                        val k = "$src$sep$koH"
                        if (k !in userKeys) out[k] = "$v-$latH"
                    }
                }
            }
        }
        return out
    }
}
