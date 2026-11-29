package com.translaterartsup.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class TranslationDataTest {
    private val hv = HanViet(RepoData())

    @Test fun hanVietNames() {
        assertEquals("Lâm Động", hv.toHanViet("林动"))
        assertEquals("Tiêu Viêm", hv.toHanViet("萧炎"))
        assertEquals("Thiên Huyền Tông", hv.toHanViet("天玄宗"))
    }

    @Test fun hanVietSeparatesLatin() {
        assertEquals("Lâm Động Bob", hv.toHanViet("林动Bob"))
    }

    @Test fun detectLang() {
        assertEquals("ja", Lang.detect("こんにちは、元気ですか"))
        assertEquals("zh", Lang.detect("你好,今天天气很好"))
        assertEquals("ko", Lang.detect("안녕하세요 반갑습니다"))
        assertEquals("en", Lang.detect("Hello world"))
        assertEquals("vi", Lang.detect("Xin chào các bạn, hôm nay thật đẹp"))
    }

    @Test fun glossaryProtectRestoreRoundTrip() {
        val g = Glossary(mapOf("冒険者ギルド" to "Hội Mạo hiểm giả", "先生" to "thầy"), "冒険者ギルドの先生")
        val p = g.protect("冒険者ギルドの先生")
        assertFalse(p.contains("冒険者"))
        assertEquals(setOf("0", "1"), g.tokens(p))
        assertEquals("Hội Mạo hiểm giảのthầy", g.restore(p, false))
    }

    @Test fun glossaryRestoreSurvivesEngineSpacing() {
        val g = Glossary(mapOf("先生" to "thầy"), "x")
        val p = g.protect("先生が来た")
        val n = g.tokens(p).first()
        assertTrue(g.restore("Z X $n Z đã đến", false).contains("thầy"))
    }

    @Test fun baseJapaneseGlossaryApplied() {
        val http = FakeHttp { _, _, body ->
            val q = java.net.URLDecoder.decode(body!!.removePrefix("q="), "UTF-8")
            HttpResp(200, googleJson(q.replace("が来た", " đã đến")), "application/json")
        }
        val tr = Translator(Engines(http), RepoData())
        val out = tr.translateLines(listOf("先生が来た"), TranslateOptions(source = "ja"))
        assertEquals("Thầy đã đến", out[0])
    }

    @Test fun chineseAutoNamesUseHanViet() {
        val names = hv.detectNames("林动说道：我是林动。林动笑了。林动走了。", emptySet())
        assertEquals("Lâm Động", names["林动"])
    }

    @Test fun translateLinesKeepsCountAndBlank() {
        val http = FakeHttp { _, _, _ -> HttpResp(200, googleJson("Xin chào\\nTạm biệt"), "application/json") }
        val out = Translator(Engines(http), RepoData()).translateLines(listOf("Hello", "", "Bye"), TranslateOptions(source = "en"))
        assertEquals(listOf("Xin chào", "", "Tạm biệt"), out)
    }
}
