package com.translaterartsup.core

import com.google.gson.Gson
import com.google.gson.JsonElement
import com.google.gson.JsonObject
import com.google.gson.JsonParser

/**
 * Engine dịch miễn phí: Google web (gtx -> dict-chrome-ex) và Microsoft Edge, có cooldown, chia lô.
 * Port userscript/src/translate.js (googleOne / msBatch / runEngine / translateUnits).
 */
class Engines(private val http: Http, private val now: () -> Long = System::currentTimeMillis) {
    private val google = listOf(
        "https://translate.googleapis.com/translate_a/single" to "gtx",
        "https://clients5.google.com/translate_a/single" to "dict-chrome-ex",
    )
    private val edgeUrl = "https://edge.microsoft.com/translate/translatetext"
    private val cooldownMs = 120_000L
    private val netCooldownMs = 30_000L
    private val cool = HashMap<String, Long>()

    companion object {
        /** Phản hồi Google: [[["dịch","gốc",...],...],...] -> ghép các mảnh. null nếu sai dạng. */
        fun parseGoogle(text: String): String? {
            val root = try { JsonParser.parseString(text) } catch (e: Exception) { return null }
            if (!root.isJsonArray) return null
            val arr = root.asJsonArray
            if (arr.size() == 0 || !arr[0].isJsonArray) return null
            val sb = StringBuilder()
            for (seg in arr[0].asJsonArray) {
                if (seg.isJsonArray && seg.asJsonArray.size() > 0) {
                    val f = seg.asJsonArray[0]
                    if (f.isJsonPrimitive && f.asJsonPrimitive.isString) sb.append(f.asString)
                }
            }
            return sb.toString()
        }

        /** Phản hồi Microsoft: [{"translations":[{"text":"..."}]}, ...]. */
        fun parseMicrosoft(text: String, n: Int): List<String> {
            val d: JsonElement = try { JsonParser.parseString(text) } catch (e: Exception) { throw TranslateException("Microsoft: không phải JSON") }
            if (!d.isJsonArray || d.asJsonArray.size() != n) throw TranslateException("Microsoft: phản hồi lạ")
            return d.asJsonArray.map { it ->
                val tr = (it as? JsonObject)?.get("translations")
                val t = if (tr != null && tr.isJsonArray && tr.asJsonArray.size() > 0 && tr.asJsonArray[0].isJsonObject)
                    tr.asJsonArray[0].asJsonObject.get("text") else null
                if (t == null || !t.isJsonPrimitive) throw TranslateException("Microsoft: thiếu bản dịch")
                t.asString
            }
        }

        /** Cắt đoạn dài thành mảnh <= max ký tự, ưu tiên cắt sau dấu kết câu. */
        fun splitLimit(text: String, max: Int): List<String> {
            if (text.length <= max) return listOf(text)
            val out = ArrayList<String>()
            var s = text
            val enders = "。！？!?.…\n"
            while (s.length > max) {
                var cut = -1
                val win = s.substring(0, max)
                val last = win.indexOfLast { enders.indexOf(it) >= 0 }
                if (last >= 0 && last + 1 > max * 0.4) cut = last + 1
                if (cut < 0) cut = max
                out.add(s.substring(0, cut))
                s = s.substring(cut)
            }
            if (s.isNotEmpty()) out.add(s)
            return out
        }

        fun splitResult(out: String, n: Int): List<String>? {
            val parts = out.trim('\n').split('\n')
            if (parts.size == n) return parts
            val ne = parts.filter { it.isNotBlank() }
            if (ne.size == n) return ne
            if (n == 1) return listOf(ne.joinToString(" "))
            return null
        }
    }

    private fun googleOne(text: String, sl: String, tl: String): String {
        val t = now()
        val eps = google.filter { (cool[it.first] ?: 0L) <= t }
        if (eps.isEmpty()) throw TranslateException("Google đang bị giới hạn tốc độ, tạm nghỉ")
        val errs = ArrayList<String>()
        for ((url, cl) in eps) {
            val r = try {
                http.send(
                    "POST",
                    "$url?client=$cl&sl=${enc(sl)}&tl=${enc(tl)}&dt=t",
                    mapOf("Content-Type" to "application/x-www-form-urlencoded;charset=UTF-8"),
                    "q=" + enc(text),
                )
            } catch (e: Exception) {
                // chặn mạng / timeout: nhiều khả năng cả hai endpoint cùng chết -> nghỉ ngắn rồi nhường Microsoft ngay
                for ((u, _) in google) cool[u] = now() + netCooldownMs
                errs.add("mạng: " + e.message)
                break
            }
            // 302 sang /sorry, 429, 503, HTML thay JSON: bị chặn / giới hạn tốc độ
            val blocked = r.status == 429 || r.status == 503 || r.status in 300..399 ||
                ((r.status == 200 || r.status == 403) && (r.contentType.contains("html", true) || r.text.trimStart().startsWith("<")))
            if (blocked) {
                cool[url] = now() + cooldownMs
                errs.add("HTTP ${r.status}")
                continue
            }
            if (r.status != 200) { errs.add("HTTP ${r.status}"); continue }
            val parsed = parseGoogle(r.text)
            if (parsed == null) { errs.add("phản hồi lạ"); continue }
            cool.remove(url)
            return parsed
        }
        throw TranslateException("Google: " + errs.takeLast(2).joinToString("; "))
    }

    private val msMap = mapOf("zh" to "zh-Hans", "zh-CN" to "zh-Hans", "zh-TW" to "zh-Hant")

    private fun msBatch(texts: List<String>, sl: String, tl: String): List<String> {
        val frm = if (sl == "auto") "" else (msMap[sl] ?: sl)
        val to = msMap[tl] ?: tl
        val r = http.send(
            "POST", "$edgeUrl?from=${enc(frm)}&to=${enc(to)}&isEnterpriseClient=false",
            mapOf("Content-Type" to "application/json", "Accept" to "application/json"), Gson().toJson(texts),
        )
        if (r.status == 429) throw TranslateException("Microsoft: bị giới hạn tốc độ")
        if (r.status in 300..399) throw TranslateException("Microsoft: chuyển hướng HTTP ${r.status}")
        if (r.status != 200) throw TranslateException("Microsoft: HTTP ${r.status}")
        return parseMicrosoft(r.text, texts.size)
    }

    private class Piece(val i: Int, val t: String)

    /** Dịch nhiều đoạn (không rỗng, không chứa \n) bằng một engine; trả mảng cùng độ dài. */
    fun runEngine(engine: String, units: List<String>, sl: String, tl: String): List<String> {
        val max = if (engine == "microsoft") 4500 else 4000
        val pieces = ArrayList<Piece>()
        units.forEachIndexed { i, u -> for (p in splitLimit(u, max)) if (p.isNotBlank()) pieces.add(Piece(i, p.trim())) }
        val outPieces = Array(pieces.size) { "" }
        if (engine == "microsoft") {
            val groups = ArrayList<List<Int>>()
            var cur = ArrayList<Int>(); var size = 0
            pieces.forEachIndexed { j, p ->
                if (cur.isNotEmpty() && (size + p.t.length > 20000 || cur.size >= 100)) { groups.add(cur); cur = ArrayList(); size = 0 }
                cur.add(j); size += p.t.length
            }
            if (cur.isNotEmpty()) groups.add(cur)
            for (g in groups) {
                val res = msBatch(g.map { pieces[it].t }, sl, tl)
                g.forEachIndexed { k, j -> outPieces[j] = res[k].trim() }
            }
        } else {
            val chunks = ArrayList<List<Int>>()
            var cur = ArrayList<Int>(); var size = 0
            pieces.forEachIndexed { j, p ->
                val add = p.t.length + (if (cur.isNotEmpty()) 1 else 0)
                if (cur.isNotEmpty() && (size + add > max || cur.size >= 60)) { chunks.add(cur); cur = ArrayList(); size = 0 }
                cur.add(j); size += p.t.length + 1
            }
            if (cur.isNotEmpty()) chunks.add(cur)
            for (c in chunks) {
                val out = googleOne(c.joinToString("\n") { pieces[it].t }, sl, tl)
                var parts = splitResult(out, c.size)
                if (parts == null) {  // engine gộp/tách dòng: dịch lẻ để giữ đúng số đoạn
                    parts = c.map { googleOne(pieces[it].t, sl, tl).replace('\n', ' ').trim() }
                }
                c.forEachIndexed { k, j -> outPieces[j] = parts[k].trim() }
            }
        }
        val joiner = if (tl == "zh" || tl == "zh-CN" || tl == "zh-TW" || tl == "ja") "" else " "
        val res = units.map { ArrayList<String>() }
        pieces.forEachIndexed { j, p -> if (outPieces[j].isNotEmpty()) res[p.i].add(outPieces[j]) }
        return res.map { it.joinToString(joiner) }
    }

    fun translateUnits(units: List<String>, sl: String, tl: String, engine: String): List<String> {
        val chain = if (engine == "microsoft") listOf("microsoft", "google") else listOf("google", "microsoft")
        val errs = ArrayList<String>()
        for (eng in chain) {
            try { return runEngine(eng, units, sl, tl) } catch (e: Exception) { errs.add(e.message ?: e.toString()) }
        }
        throw TranslateException("Mọi engine dịch đều lỗi: " + errs.joinToString("; "))
    }

    private fun enc(s: String) = java.net.URLEncoder.encode(s, "UTF-8")
}
