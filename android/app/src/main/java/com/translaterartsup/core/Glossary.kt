package com.translaterartsup.core

/**
 * Glossary bằng mã giữ chỗ: thay mục thuật ngữ bằng token (vd ZX3Z) trước khi gửi engine,
 * khôi phục sau khi dịch. Port _Glossary / _key_regex của app/translator.py (ranh giới theo từng khoá).
 */
const val GLOSS_MARK = ''

private const val LAT = "A-Za-z0-9À-ɏḀ-ỿ"
private val LATIN_ONE = Regex("[$LAT]")
private const val HANGUL_C = "가-힯"
private val HANGUL_ONE = Regex("[$HANGUL_C]")
private const val KO_SUFFIX = "에게서|에게|에서|한테|으로|부터|까지|처럼|보다|이다|입니다|은|는|이|가|을|를|도|의|아|야|께|와|과|랑|만|로|에|씨|님|군|양"
private val TOKEN_FORMS = listOf("ZXZ", "QJQ", "XQX", "VKV", "JZJ", "KQK")

private const val KATA = "ァ-ヺーヽヾ"
private val KATA_SFX = Regex("^[$KATA]{1,4}$")
private const val LEFT_BLOCK = KATA + "一-鿿"

/** Đơn vị lặp nhỏ nhất của khoá katakana: "ゴゴゴ" -> ("ゴ", 3), "ドン" -> ("ドン", 1). */
internal fun kataUnit(key: String): Pair<String, Int> {
    val n = key.length
    for (p in 1..n) if (n % p == 0 && key == key.substring(0, p).repeat(n / p)) return key.substring(0, p) to n / p
    return key to 1
}

private val KANA_ONLY = Regex("^[ぁ-ゟァ-ヺー]{2,6}$")
private val NOT_SFX = setOf("ハロワ", "ハローワーク")
private const val PUNCT_EDGE = "\\s「『（(\\[【“\"'、。！？!?…・―—:：,，」』）)\\]】”"

/** Khoá tượng thanh / tượng hình của preset nền ja (kana thuần 2–6 ký tự, trừ ハロワ và お…): chỉ khớp khi đứng riêng. */
fun sfxKeysOf(baseJa: Map<String, String>?): Set<String> =
    baseJa?.keys?.filter { KANA_ONLY.matches(it) && it !in NOT_SFX && !it.startsWith("お") }?.toSet() ?: emptySet()

/**
 * Regex của một khoá. Latin: ranh giới từ. Hangul: khớp theo TỪ (đứng sau không phải Hangul, theo sau là hết từ hoặc
 * một trợ từ rồi hết từ). Katakana ngắn (<= 4, tượng thanh): không dính trong từ ghép và nuốt đoạn lặp.
 */
internal fun keyRegex(key: String, sfx: Boolean = false): String {
    if (KATA_SFX.matches(key) || sfx) {
        val (unit, k) = kataUnit(key)
        if (sfx) return "(?<![^$PUNCT_EDGE])(?:${Regex.escape(unit)}){$k,}(?=[$PUNCT_EDGE]|$)"
        return "(?<![$LEFT_BLOCK])(?:${Regex.escape(unit)}){$k,}(?![$KATA])"
    }
    var rx = Regex.escape(key)
    val first = key[0].toString()
    val last = key[key.length - 1].toString()
    if (LATIN_ONE.matches(first)) rx = "(?<![$LAT])$rx"
    else if (HANGUL_ONE.matches(first)) rx = "(?<![$HANGUL_C])$rx"
    if (LATIN_ONE.matches(last)) rx += "(?![$LAT])"
    else if (HANGUL_ONE.matches(last)) rx += "(?=(?:$KO_SUFFIX)?(?![$HANGUL_C]))"
    return rx
}

private fun tokenRe(f: String) =
    Regex("(?<![A-Za-z])${f[0]}\\s?${f[1]}\\s?(\\d+)\\s?${f[2]}(?![A-Za-z])", RegexOption.IGNORE_CASE)

class Glossary(rawEntries: Map<String, String>, sourceText: String, private val sfx: Set<String> = emptySet()) {
    val entries: Map<String, String> = rawEntries.entries
        .map { it.key.trim() to it.value.trim() }.filter { it.first.isNotEmpty() && it.second.isNotEmpty() }.toMap()
    val keys: List<String> = entries.keys.sortedByDescending { it.length }
    private val index: Map<String, Int> = keys.withIndex().associate { it.value to it.index }
    private val rep: List<Triple<String, Int, String>> =
        keys.filter { KATA_SFX.matches(it) || it in sfx }.map { val (u, k) = kataUnit(it); Triple(u, k, it) }
    private val rx: Regex? = if (keys.isEmpty()) null else Regex(keys.joinToString("|") { keyRegex(it, it in sfx) })
    private val secondKeys = keys.filter { !LATIN_ONE.matches(it[0].toString()) && !LATIN_ONE.matches(it[it.length - 1].toString()) }
    private val rx2: Regex? = if (secondKeys.isEmpty()) null else Regex(secondKeys.joinToString("|") { keyRegex(it, it in sfx) })
    private val form: String = TOKEN_FORMS.firstOrNull { !tokenRe(it).containsMatchIn(sourceText) } ?: TOKEN_FORMS.last()
    private val tokRe = tokenRe(form)
    private val tk = "${form[0]}${form[1]}\\d+${form[2]}"
    private val gluedAfter = Regex("($tk)(?=[$LAT])", RegexOption.IGNORE_CASE)
    private val gluedBefore = Regex("(?<=[$LAT])($tk)", RegexOption.IGNORE_CASE)
    val active get() = rx != null

    private fun tok(i: Int) = "${form[0]}${form[1]}$i${form[2]}"

    /** Khoá gốc của một đoạn khớp (ゴゴゴゴ -> ゴゴゴ). */
    fun canon(text: String): String {
        if (entries.containsKey(text)) return text
        for ((unit, k, key) in rep) {
            val n = text.length / unit.length
            if (n >= k && text == unit.repeat(n)) return key
        }
        return text
    }

    fun protect(text: String): String {
        val r = rx ?: return text
        return r.replace(text) { m -> index[canon(m.value)]?.let { tok(it) } ?: m.value }
    }

    fun restore(text: String, mark: Boolean): String {
        if (rx == null) return text
        return tokRe.replace(text) { m ->
            val k = keys.getOrNull(m.groupValues[1].toInt())
            if (k == null) m.value else (if (mark) GLOSS_MARK.toString() else "") + entries[k]
        }
    }

    /** Engine hay dính token vào chữ bên cạnh: tách ra bằng khoảng trắng. */
    fun space(text: String): String {
        if (rx == null) return text
        return gluedBefore.replace(gluedAfter.replace(text, "$1 "), " $1")
    }

    /** Khoá không phải chữ Latin còn sót nguyên trong bản dịch. */
    fun secondPass(text: String, mark: Boolean): String {
        val r = rx2 ?: return text
        val pre = if (mark) GLOSS_MARK.toString() else ""
        return r.replace(text) { m -> entries[canon(m.value)]?.let { pre + it } ?: m.value }
    }

    fun tokens(text: String): Set<String> {
        if (rx == null) return emptySet()
        return tokRe.findAll(text).map { it.groupValues[1] }.toSet()
    }
}
