package com.translaterartsup.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Phản chiếu tests/test_translator_t24.py (đợt sửa dịch T24) cho lõi Kotlin. */
class T24Test {
    private val M = GLOSS_MARK
    private val hv = HanViet(RepoData())
    private val ko = Korean(RepoData())

    private fun pp(text: String, src: String? = null) = PostProcess.postprocess(text, "vi", "en", src)

    // ---------------------------------------------------------------- 1. ngoặc
    @Test fun quotesDoubledCloserWithSpace() {
        assertEquals("Lục Trầm: “Ngươi có biết tội không?”", pp("Lục Trầm: \"Ngươi có biết tội không?\" ”"))
        assertEquals("“Chào.”", pp("“Chào.” ”"))
        assertEquals("“Chào”.", pp("“Chào”.””"))
    }

    @Test fun quotesEarlyCloseKeepsRealCloser() {
        val raw = "Lục Trầm: \"Đệ tử không ăn cắp.\" Cuốn sách đó được trao. ”"
        val want = "Lục Trầm: “Đệ tử không ăn cắp. Cuốn sách đó được trao.”"
        assertEquals(want, pp(raw))
        assertEquals(want, pp(raw, "陆沉：“弟子没有偷。那卷剑诀是师父给的。”"))
        val s = pp("\"Cảm ơn anh, Sebas.\" ...... Này, …à?\"")
        assertTrue(s, s.startsWith("“Cảm ơn anh, Sebas…"))
        assertTrue(s, s.endsWith("à?”"))
    }

    @Test fun quotesGenuinePairThenStrayCloserDropped() {
        assertEquals("Anh nói “đi” rồi.", pp("Anh nói “đi” rồi.”"))
        assertEquals("“A” và “B”", pp("“A” và “B”"))
    }

    @Test fun quotesManyPairsInSourceReopens() {
        assertEquals("“A,” hắn nói. “Rồi tôi đi.”", pp("“A,” hắn nói. Rồi tôi đi.”", "「A」と彼は言った。「もう行く」"))
    }

    @Test fun quotesUnclosedAndDoubleOpen() {
        assertEquals("Cô ấy nói: “Xin chào”", pp("Cô ấy nói: “Xin chào"))
        assertEquals("“Chào, Đây là gì?”", pp("“Chào, “Đây là gì?”"))
        assertEquals("“Đi đâu đó?”", pp("“Đi đâu đó?'"))
    }

    @Test fun quotesNestedBalancedUntouchedAndSingleQuotes() {
        assertEquals("“A “B” C”", pp("“A “B” C”"))
        assertEquals("Cô nói: “Anh hỏi ‘Thanh Vân’ rồi đi.”", pp("Cô nói: “Anh hỏi 'Thanh Vân' rồi đi.”"))
        assertEquals("Wan'er và Lin's", pp("Wan'er và Lin's"))
    }

    @Test fun r2UnbalancedSamplesAllFixed() {
        val raws = listOf(
            "“Sao anh dám!” Zhou Jing hét lên: \"Sư phụ của ngươi chỉ là kẻ thua cuộc.\" Thái Hư. Theo tôi, nó nên bị trục xuất!”",
            "Chị Hai: \"Em đi đây.\" ”",
            "\"Cảm ơn anh.\" ...... Này?\"",
            "“… “Đây là gì?”",
            "“Tôi không ăn cắp.” Cuốn sách… qua đời.”",
            "Hắn đọc 'Thái Hư' rồi đi.”",
            "“Chào bạn”.”",
        )
        for (r in raws) {
            val out = pp(r)
            assertEquals(r + " -> " + out, out.count { it == '“' }, out.count { it == '”' })
        }
    }

    // ---------------------------------------------------------------- 2. tên Trung
    @Test fun namesChuAndTwoOccurrence() {
        val text = "“楚阳，交出剑！”\n楚阳冷笑。\n周景怒喝一声。周景退下。\n叶尘缓缓抬头。叶尘才明白。慕容雪来了。慕容雪，你好。"
        val n = hv.detectNames(text, emptySet())
        assertEquals("Sở Dương", n["楚阳"])
        assertEquals("Chu Cảnh", n["周景"])
        assertEquals("Diệp Trần", n["叶尘"])
        assertEquals("Mộ Dung Tuyết", n["慕容雪"])
    }

    @Test fun namesCommonWordsNotNames() {
        assertEquals(emptyMap<String, String>(), hv.detectNames("他曾经去过。他曾经说过。曾经的事。曾经，很好。", emptySet()))
        assertFalse(hv.detectNames("何自己说。何自己看。何自己想。", emptySet()).containsKey("何自己"))
        assertEquals(emptyMap<String, String>(), hv.detectNames("非常高兴。非常高大。", emptySet()))
        assertEquals(emptyMap<String, String>(), hv.detectNames("陆沉默默地走。陆沉默默地来。", emptySet()))
    }

    @Test fun namesVocativeOnceAndNicknames() {
        assertEquals("Lâm Động", hv.detectNames("“林动，你终于来了”", emptySet())["林动"])
        assertNull(hv.detectNames("林动来了", emptySet())["林动"])
        val n = hv.detectNames("小陈来了。小陈走了。老王笑了。老王说话。", emptySet())
        assertEquals("Tiểu Trần", n["小陈"])
        assertEquals("lão Vương", n["老王"])
    }

    @Test fun namesTitlesAndTermsRejected() {
        val n = hv.detectNames("萧大哥来了。萧大哥走了。王级强者。王级武者。", emptySet())
        assertFalse(n.containsKey("王级"))
        assertFalse(n.containsKey("萧"))
        assertEquals("Tiêu đại ca", n["萧大哥"])   // mục gộp tên + chức danh, không phải tên trần
    }

    // ---------------------------------------------------------------- 3 + 4. lời gọi, kính ngữ
    @Test fun splitVocativeWithOpenBracketAndTwoTokens() {
        val g = Glossary(mapOf("선배" to "sunbae", "진우" to "Jin-woo", "씨" to "ssi"), "")
        assertEquals(Triple("레벨이 올랐어요!", "${M}sunbae", ""), splitVocative("선배, 레벨이 올랐어요!", g))
        assertEquals(Triple("레벨이 올랐어요!", "\"${M}sunbae", "\""), splitVocative("\"선배, 레벨이 올랐어요!\"", g))
        assertEquals(Triple("안녕", "「${M}sunbae", "」"), splitVocative("「선배, 안녕」", g))
        assertEquals("${M}Jin-woo ssi", splitVocative("진우 씨, 안녕", g).second)
        assertEquals(Triple("안녕, 선배", "", ""), splitVocative("안녕, 선배", g))
    }

    @Test fun vocativeInsideQuotesEndToEnd() {
        val http = FakeHttp { _, _, body ->
            val q = java.net.URLDecoder.decode(body!!.removePrefix("q="), "UTF-8")
            HttpResp(200, googleJson(q.split("\n").joinToString("\\n") { "T[$it]" }), "application/json")
        }
        val out = Translator(Engines(http), RepoData()).translateLines(listOf("「선배, 안녕하세요!」"), TranslateOptions(source = "ko"))
        assertEquals("“Sunbae, T[안녕하세요!]”", out[0])
    }

    @Test fun honorificHyphenSurvivesGlossMark() {
        assertEquals("Hayato-senpai cười", PostProcess.postprocess("Hayato ${M}senpai cười", "vi", "ja"))
        assertEquals("Jin-woo-ssi, chào", PostProcess.postprocess("Jin-woo ${M}ssi, chào", "vi", "ko"))
        assertEquals("Hyung-nim đâu", PostProcess.postprocess("${M}hyung ${M}nim đâu", "vi", "ko"))
    }

    // ---------------------------------------------------------------- 5. tượng thanh katakana
    @Test fun katakanaSfxNotInsideCompoundAndRunsCollapse() {
        val data = RepoData()
        val base = com.google.gson.JsonParser.parseString(data.readText("glossary/_base-ja.json")!!).asJsonObject
            .entrySet().associate { it.key to it.value.asString }
        val g = Glossary(base, "")
        assertEquals("床ドン", g.protect("床ドン"))
        assertEquals("ドンキホーテ", g.protect("ドンキホーテ"))
        val p = g.protect("ゴゴゴゴ！")
        assertTrue(p.endsWith("！"))
        assertEquals("Ầm ầm！", g.restore(p, false))
        assertEquals("Đùng", g.restore(g.protect("ドンドンドン"), false))
        assertEquals("「Đùng」", g.restore(g.protect("「ドン」"), false))
        assertEquals("Xoạtと", g.restore(g.protect("ザッと"), false))
    }

    @Test fun hangulWordParticleRuleKept() {
        val g = Glossary(mapOf("형" to "hyung"), "")
        assertEquals("사형제", g.protect("사형제"))
        assertTrue(g.protect("형이") != "형이")
        assertEquals("형제", g.protect("형제"))
    }

    // ---------------------------------------------------------------- 6. tên Hàn
    @Test fun romanizeNameRrAndPopular() {
        assertEquals("han", Korean.romanizeSyllable('한'))
        assertEquals("Sung Jin-woo", ko.romanizeName("성진우"))
        assertEquals("Kim Min-joon", ko.romanizeName("김민준"))
        assertEquals("Park Cheol-su", ko.romanizeName("박철수"))
        assertEquals("Han Ye-rin", ko.romanizeName("한예린"))
        assertEquals("Namgung Se", ko.romanizeName("남궁세", 2))
        assertEquals("Jin-u", Korean.romanizeGiven("진우", popular = false))
        for ((sn, lat) in mapOf("김" to "Kim", "이" to "Lee", "박" to "Park", "최" to "Choi", "정" to "Jung", "강" to "Kang"))
            assertEquals(lat, ko.romanizeSurname(sn))
    }

    @Test fun detectNamesKo() {
        val text = "진우 씨, 안녕하세요. 성진우는 웃었다. 성진우 씨가 말했다. 한국은 크다. 한국이 좋다. 이름이 뭐지. 이름이 뭐야. 예린 씨 왔다."
        val n = ko.detectNames(text)
        assertEquals("Sung Jin-woo", n["성진우"])
        assertEquals("Jin-woo", n["진우"])
        assertEquals("Jin-woo-ssi", n["진우 씨"])
        assertEquals("Sung Jin-woo-ssi", n["성진우 씨"])
        assertEquals("Ye-rin", n["예린"])
        assertEquals("Ye-rin-ssi", n["예린 씨"])
        assertFalse(n.containsKey("한국"))
        assertFalse(n.containsKey("이름"))
        assertEquals(emptyMap<String, String>(), ko.detectNames("성진우는 웃었다."))
        assertFalse(ko.detectNames(text, setOf("성진우")).containsKey("성진우"))
    }

    @Test fun koNamesProtectedInTranslate() {
        val sent = ArrayList<String>()
        val http = FakeHttp { _, _, body ->
            val q = java.net.URLDecoder.decode(body!!.removePrefix("q="), "UTF-8")
            sent.add(q)
            HttpResp(200, googleJson(q.split("\n").joinToString("\\n") { "T[$it]" }), "application/json")
        }
        val lines = listOf("성진우는 웃었다.", "성진우 씨가 말했다.", "진우 씨, 안녕.")
        val out = Translator(Engines(http), RepoData()).translateLines(lines, TranslateOptions(source = "auto")).joinToString("\n")
        assertTrue(out, out.contains("Sung Jin-woo"))
        assertTrue(out, out.contains("Jin-woo-ssi"))
        assertFalse(sent[0].contains("성진우"))
        assertFalse(sent[0].contains("진우"))
    }

    // ---------------------------------------------------------------- 7. ghim nguồn khi dịch lại / có mã
    private fun slOf(url: String) = Regex("[?&]sl=([^&]+)").find(url)!!.groupValues[1]

    @Test fun lostTokenRetranslatePinsSource() {
        val sls = ArrayList<String>()
        val http = FakeHttp { _, url, body ->
            sls.add(slOf(url))
            val q = java.net.URLDecoder.decode(body!!.removePrefix("q="), "UTF-8")
            val hasTok = Regex("ZX\\d+Z", RegexOption.IGNORE_CASE).containsMatchIn(q)
            val res = if (hasTok) q.replace(Regex("ZX\\d+Z", RegexOption.IGNORE_CASE), "") else q
            HttpResp(200, googleJson(res.split("\n").joinToString("\\n") { "T[$it]" }), "application/json")
        }
        Translator(Engines(http), RepoData()).translateLines(listOf("청운 선배는 화산파의 장문인이다"), TranslateOptions(source = "auto"))
        assertTrue(sls.toString(), sls.size >= 2)
        assertTrue(sls.toString(), sls.all { it == "ko" })
    }

    @Test fun autoSourcePinnedWhenGlossaryTokensPresent() {
        val sls = ArrayList<String>()
        val http = FakeHttp { _, url, body ->
            sls.add(slOf(url))
            val q = java.net.URLDecoder.decode(body!!.removePrefix("q="), "UTF-8")
            HttpResp(200, googleJson(q.split("\n").joinToString("\\n") { "T[$it]" }), "application/json")
        }
        Translator(Engines(http), RepoData()).translateLines(listOf("林动说话了。林动走了。"), TranslateOptions(source = "auto"))
        assertEquals("zh-CN", sls[0])
        sls.clear()
        Translator(Engines(http), RepoData()).translateLines(listOf("Hello there."), TranslateOptions(source = "auto"))
        assertEquals("auto", sls[0])
    }

    // ---------------------------------------------------------------- preset
    @Test fun baseZhPresetAppliedForZhSource() {
        val data = RepoData()
        val zh = com.google.gson.JsonParser.parseString(data.readText("glossary/_base-zh.json")!!).asJsonObject
        assertEquals("Trúc Cơ", zh.get("筑基").asString)
        assertEquals("tại hạ", zh.get("在下").asString)
        val http = FakeHttp { _, _, body ->
            val q = java.net.URLDecoder.decode(body!!.removePrefix("q="), "UTF-8")
            HttpResp(200, googleJson(q), "application/json")
        }
        val out = Translator(Engines(http), data).translateLines(listOf("他是筑基期的废物。"), TranslateOptions(source = "zh", autoNames = false))
        assertTrue(out[0], out[0].contains("Trúc Cơ"))
    }
}
