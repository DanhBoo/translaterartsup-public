package com.translaterartsup.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test
import java.io.IOException
import java.net.SocketTimeoutException

/** Vòng sửa cuối 0.1.2: chọn OCR theo hệ chữ, dự phòng engine, nút nổi sau xoay, gom dòng ngắt từ, port tests/test_translator_r3.py. */
class FinalFixesTest {
    private val M = GLOSS_MARK
    private fun l(t: String, x: Int, y: Int, w: Int = 200, h: Int = 30, c: Float = 0.9f) = OcrLine(t, Box(x, y, x + w, y + h), c)

    // ------------------------------------------------------------ 1. chọn OCR theo hệ chữ
    @Test fun chinesePageKeepsChineseEvenWhenKoreanReadsGarbage() {
        val zh = listOf(l("林动看着前方的少年", 100, 100), l("这一刻他笑了", 100, 400))
        val ja = listOf(l("林动看着前方的少年", 100, 100, c = 0.8f), l("这一刻他笑了", 100, 400, c = 0.8f))
        val ko = listOf(l("Ý nghĩa:,tR*T", 100, 100, c = 0.3f), l("Rượu -,#를苳卝", 100, 400, c = 0.2f), l("ㅇ를이", 100, 700, c = 0.3f))
        val out = OcrSelect.select(zh, ja, ko)
        assertEquals(listOf("林动看着前方的少年", "这一刻他笑了"), out.map { it.text })
    }

    @Test fun chinesePageEvenIfKoreanGarbageIsPureHangulButLessConfident() {
        val zh = listOf(l("林动看着前方的少年", 100, 100, c = 0.9f))
        val ko = listOf(l("를이가는", 100, 100, c = 0.55f))
        assertEquals("林动看着前方的少年", OcrSelect.select(zh, emptyList(), ko).single().text)
    }

    @Test fun mixedJapaneseAndKoreanKeepsBoth() {
        val zh = listOf(l("先輩、おはよう", 100, 100), l("ABC", 100, 400))
        val ja = listOf(l("先輩、おはようございます", 100, 100, w = 260), l("ㅇ", 100, 400, c = 0.2f))
        val ko = listOf(l("Aㅏㅂ", 100, 100, c = 0.2f), l("선배, 안녕하세요", 100, 400, w = 260))
        val out = OcrSelect.select(zh, ja, ko).map { it.text }
        assertTrue(out.toString(), "先輩、おはようございます" in out)
        assertTrue(out.toString(), "선배, 안녕하세요" in out)
        assertEquals(2, out.size)
    }

    @Test fun koreanBubbleNeedsRealHangulAndConfidence() {
        assertEquals(listOf("선배"), OcrSelect.select(emptyList(), emptyList(), listOf(l("선배", 100, 100, c = 0.95f))).map { it.text })
        val weak = listOf(l("를xx", 100, 100, c = 0.9f))
        assertEquals("Hello", OcrSelect.select(listOf(l("Hello", 100, 100)), emptyList(), weak).single().text)
    }

    @Test fun englishPageComesFromChineseRecognizer() {
        val zh = listOf(l("Hello there", 100, 100))
        assertEquals("Hello there", OcrSelect.select(zh, listOf(l("Hello there", 100, 100)), listOf(l("Hello there", 100, 100, c = 0.5f))).single().text)
    }

    // ------------------------------------------------------------ 2. dự phòng engine
    private val msOk = """[{"translations":[{"text":"Chào"}]}]"""
    private fun rescue(google: (String) -> HttpResp) {
        val http = FakeHttp { _, url, _ ->
            if (url.contains("edge.microsoft.com")) HttpResp(200, msOk, "application/json") else google(url)
        }
        val e = Engines(http)
        assertEquals(listOf("Chào"), e.translateUnits(listOf("hello"), "en", "vi", "google"))
        val before = http.calls.count { it.second.contains("google") }
        assertEquals(listOf("Chào"), e.translateUnits(listOf("hello"), "en", "vi", "google"))
        assertEquals(before, http.calls.count { it.second.contains("google") })   // Google đang nghỉ -> thẳng Microsoft
    }

    @Test fun rescueFrom302Sorry() = rescue { HttpResp(302, "", "text/html") }
    @Test fun rescueFrom429() = rescue { HttpResp(429, "Too Many Requests", "text/plain") }
    @Test fun rescueFromHtmlInsteadOfJson() = rescue { HttpResp(200, "<html>sorry</html>", "text/html; charset=utf-8") }
    @Test fun rescueFromHtmlWithJsonContentType() = rescue { HttpResp(200, "<!doctype html><title>x</title>", "application/json") }
    @Test fun rescueFromTimeout() = rescue { throw SocketTimeoutException("timeout") }
    @Test fun rescueFromConnectionRefused() = rescue { throw IOException("Connection refused") }

    @Test fun timeoutDoesNotWasteSecondGoogleEndpoint() {
        val http = FakeHttp { _, url, _ ->
            if (url.contains("edge.microsoft.com")) HttpResp(200, msOk) else throw SocketTimeoutException("t")
        }
        Engines(http).translateUnits(listOf("hello"), "en", "vi", "google")
        assertEquals(1, http.calls.count { it.second.contains("google") })
    }

    @Test fun everythingBlockedThrowsTranslateException() {
        val http = FakeHttp { _, url, _ -> if (url.contains("edge.microsoft.com")) HttpResp(302, "", "text/html") else HttpResp(429, "") }
        try { Engines(http).translateUnits(listOf("hello"), "en", "vi", "google"); fail() } catch (e: TranslateException) {
            assertTrue(e.message!!.contains("Mọi engine"))
        }
    }

    // ------------------------------------------------------------ 3. nút nổi sau xoay
    @Test fun buttonSnapsToNearestEdgeWithProportionalY() {
        val (x, y) = ButtonPlacement.reclamp(1080 - 140, 800, 140, 1080, 2400, 2400, 1080)
        assertEquals(2400 - 140, x)
        assertEquals(((870f / 2400f) * 1080 - 70).toInt(), y)
        val (x2, _) = ButtonPlacement.reclamp(1000, 500, 140, 2400, 1080, 1080, 2400)
        assertEquals(0, x2)
        val (_, y3) = ButtonPlacement.reclamp(0, 2300, 140, 1080, 2400, 2400, 1080)
        assertTrue(y3 in 0..(1080 - 140))
    }

    // ------------------------------------------------------------ 4. dòng ngắt giữa từ
    @Test fun orphanFragmentsMergeIntoLineAbove() {
        val bs = BubbleGrouper.group(listOf(l("선배", 100, 100, 160, 40), l("를", 140, 150, 40, 36)))
        assertEquals(1, bs.size)
        assertEquals("선배를", bs[0].text)
    }

    @Test fun latinWrapsJoinProperly() {
        val bs = BubbleGrouper.group(listOf(l("I will tell the whole sto-", 100, 100, 300, 30), l("ry to you", 100, 134, 200, 30)))
        assertEquals("I will tell the whole story to you", bs.single().text)
        val b2 = BubbleGrouper.group(listOf(l("Please call me sen", 100, 100, 300, 30), l("pai", 140, 134, 60, 30)))
        assertEquals("Please call me senpai", b2.single().text)
    }

    @Test fun wrappedLinesWithOverlapMergeEvenIfHeightsDiffer() {
        assertEquals(1, BubbleGrouper.group(listOf(l("Hello there my", 100, 100, 300, 40), l("friend", 150, 142, 120, 30))).size)
    }

    // ------------------------------------------------------------ 5. tên Trung (mirror tests/test_translator_r3.py)
    private val hv = HanViet(RepoData())

    @Test fun r1NameTitleIsOneEntry() {
        val n = hv.detectNames("台下哗然。“那可是金丹期的王腾长老！”“王长老，承让了。”赵管事来了。", setOf("长老", "金丹"))
        assertEquals("trưởng lão Vương Đằng", n["王腾长老"])
        assertEquals("trưởng lão Vương", n["王长老"])
        assertEquals("Triệu quản sự", n["赵管事"])
    }

    @Test fun r1NoCompoundWhenPresetPhraseOrWordPrecedes() {
        val n = hv.detectNames("执法长老来了。宗门长老来了。", setOf("执法长老", "长老"))
        assertFalse(n.keys.any { it.endsWith("长老") })
    }

    @Test fun singleOccurrenceNamesWithStrongContext() {
        val n = hv.detectNames("陈嘉豪说，走吧。“小林，你来。”", emptySet())
        assertEquals("Trần Gia Hào", n["陈嘉豪"])
        assertEquals("Tiểu Lâm", n["小林"])
    }

    @Test fun singleOccurrenceNoFalsePositive() {
        assertEquals(emptyMap<String, String>(), hv.detectNames("他高兴地说：好。张开嘴说话。我们都说好。白天说了很多。高手说道。", emptySet()))
    }

    @Test fun r2LeitaiNotInBase() {
        assertFalse(RepoData().readText("glossary/_base-zh.json")!!.contains("擂台"))
        val base = RepoData().readText("glossary/_base-zh.json")!!
        assertTrue(base.contains("\"九劫剑\": \"Cửu Kiếp Kiếm\"") && base.contains("\"还魂丹\": \"Hoàn Hồn Đan\""))
    }

    // ------------------------------------------------------------ R3 đại từ
    private fun mapHttp(table: Map<String, String>, sent: MutableList<String>? = null) = FakeHttp { _, _, body ->
        var t = java.net.URLDecoder.decode(body!!.removePrefix("q="), "UTF-8")
        sent?.add(t)
        for ((k, v) in table) t = t.replace(k, v)
        HttpResp(200, googleJson(t), "application/json")
    }

    @Test fun r3PronounTermNotAPlaceholder() {
        val sent = ArrayList<String>()
        val t = Translator(Engines(mapHttp(mapOf("我" to "tôi ", "此子身上的" to "trên người: ", "倒是第一次见" to "lần đầu thấy"), sent)), RepoData())
        val out = t.translateLines(listOf("此子身上的剑，本座倒是第一次见"), TranslateOptions(source = "zh"))[0]
        assertTrue(sent[0], !sent[0].contains("本座") && sent[0].contains("我"))
        assertTrue(out, out.contains("bổn tọa") && !out.contains("tôi") && !out.contains("chiếc bổn tọa"))
    }

    @Test fun r3PronounSkippedWhenRealIInLine() {
        val t = Translator(Engines(mapHttp(mapOf("我" to "tôi "))), RepoData())
        val out = t.translateLines(listOf("本座和我"), TranslateOptions(source = "zh"))[0]
        assertFalse(out, out.contains("bổn tọa") && out.contains("tôi"))
    }

    @Test fun r3ZaiXiaGuard() {
        assertEquals("他在下面" to "", pronPre("他在下面", mapOf("在下" to "tại hạ")))
        assertEquals("我告辞" to "tại hạ", pronPre("在下告辞", mapOf("在下" to "tại hạ")))
        assertEquals("a ${M}tại hạ chúng ta", pronPost("a tôi chúng ta", "tại hạ"))
    }

    // ------------------------------------------------------------ R4 tượng thanh đứng riêng
    @Test fun r4SfxOnlyStandalone() {
        val sfx = sfxKeysOf(mapOf("ガサッ" to "x", "どさっ" to "x", "ドン" to "x", "ゴゴゴ" to "x", "ハロワ" to "x", "おはよう" to "x"))
        assertTrue("ガサッ" in sfx && "ハロワ" !in sfx && "おはよう" !in sfx)
        fun f(t: String) = Glossary(mapOf("ガサッ" to "Sột soạt", "どさっ" to "Phịch", "ドン" to "Đùng", "ゴゴゴ" to "Ầm", "リナ" to "Lina"), t, sfx).let { g -> g.restore(g.protect(t), false) }
        assertEquals("背後で、ガサッと茂みが揺れた", f("背後で、ガサッと茂みが揺れた"))
        assertEquals("机にどさっと置いた", f("机にどさっと置いた"))
        assertEquals("Sột soạt！茂み", f("ガサッ！茂み"))
        assertEquals("「Phịch」", f("「どさっ」"))
        assertEquals("Ầm…", f("ゴゴゴゴ…"))
        assertEquals("床ドン", f("床ドン"))
        assertEquals("Linaが来た", f("リナが来た"))
    }

    // ------------------------------------------------------------ R6 / R7
    @Test fun r6LowerLeadAfterVocative() {
        assertEquals("trà đã sẵn sàng.", PostProcess.lowerLead("Trà đã sẵn sàng."))
        assertEquals("hôm nay anh bận.", PostProcess.lowerLead("Hôm nay anh bận."))
        assertEquals("chưa thấy gì.", PostProcess.lowerLead("Chưa thấy gì."))
        assertEquals("Hayato đâu rồi?", PostProcess.lowerLead("Hayato đâu rồi?"))
        assertEquals("Sunbae đây rồi", PostProcess.lowerLead("Sunbae đây rồi"))
        assertEquals("Linh đâu?", PostProcess.lowerLead("Linh đâu?", setOf("Linh")))
        assertEquals("OK rồi", PostProcess.lowerLead("OK rồi"))
        assertEquals("Mizuki-chan đến", PostProcess.lowerLead("Mizuki-chan đến"))
    }

    @Test fun r7EnglishLeftFixed() {
        assertEquals("Thanh Kiếm Cửu Kiếp", enLeftFix("Thanh Kiếm Cửu Tribulation"))
        assertEquals("Tam Kiếp Diệt Tình Trảm", enLeftFix("Triple Tribulation Heart-Extinction Slash"))
    }

    @Test fun koreanDoubleSurnameBareAndFullNoCrash() {
        Korean(RepoData()).detectNames("독고 씨는 웃었다. 독고준이 말했다. 독고준이 갔다. 독고 씨가 왔다.", emptySet())
    }

    // ------------------------------------------------------------ 6. 先輩 -> senpai
    @Test fun senpaiKeptFromBaseJaPreset() {
        val t = Translator(Engines(mapHttp(emptyMap())), RepoData())
        val out = t.translateLines(listOf("先輩"), TranslateOptions(source = "ja"))[0]
        assertTrue(out, out.contains("senpai", true))
        assertFalse(out, out.contains("先輩"))
    }

    @Test fun hanOnlyBubbleOnKanaScreenIsHintedJapanese() {
        assertEquals(listOf("ja", "", "ja"), ScriptHints.forBubbles(listOf("先輩", "おはよう", "你好吗"), "auto"))
        assertEquals(listOf("", "", ""), ScriptHints.forBubbles(listOf("先輩", "おはよう", "你好"), "zh"))
        assertEquals(listOf("", ""), ScriptHints.forBubbles(listOf("先輩", "你好吗"), "auto"))
    }
}
