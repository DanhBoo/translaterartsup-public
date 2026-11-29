package com.translaterartsup.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

class EnginesTest {
    @Test fun parseGoogleJoinsSegments() {
        assertEquals("Xin chào. Bạn khỏe không?", Engines.parseGoogle(googleJson("Xin chào. ", "Bạn khỏe không?")))
    }

    @Test fun parseGoogleRejectsGarbage() {
        assertNull(Engines.parseGoogle("<html>blocked</html>"))
        assertNull(Engines.parseGoogle("{\"a\":1}"))
        assertNull(Engines.parseGoogle("[]"))
    }

    @Test fun parseMicrosoft() {
        val r = Engines.parseMicrosoft("""[{"translations":[{"text":"A","to":"vi"}]},{"translations":[{"text":"B"}]}]""", 2)
        assertEquals(listOf("A", "B"), r)
        try { Engines.parseMicrosoft("""[{"translations":[]}]""", 1); fail() } catch (e: TranslateException) { }
        try { Engines.parseMicrosoft("""[]""", 1); fail() } catch (e: TranslateException) { }
    }

    @Test fun splitLimitPrefersSentenceEnd() {
        val s = "a".repeat(60) + "." + "b".repeat(60)
        val p = Engines.splitLimit(s, 100)
        assertEquals(2, p.size)
        assertTrue(p[0].endsWith("."))
        assertEquals(s, p.joinToString(""))
    }

    @Test fun splitResultHandlesMergedLines() {
        assertEquals(listOf("a", "b"), Engines.splitResult("a\nb", 2))
        assertEquals(listOf("a", "b"), Engines.splitResult("a\n\nb", 2))
        assertNull(Engines.splitResult("a b c", 2))
    }

    @Test fun batchesLinesIntoOneGoogleCallAndSplitsBack() {
        val http = FakeHttp { _, _, _ -> HttpResp(200, googleJson("Một\\nHai"), "application/json") }
        val out = Engines(http).translateUnits(listOf("one", "two"), "en", "vi", "google")
        assertEquals(listOf("Một", "Hai"), out)
        assertEquals(1, http.calls.size)
        assertTrue(http.calls[0].second.contains("client=gtx"))
    }

    @Test fun fallsBackToSecondGoogleEndpointThenCooldown() {
        var t = 0L
        val http = FakeHttp { _, url, _ ->
            if (url.contains("client=gtx")) HttpResp(429, "", "") else HttpResp(200, googleJson("Ok"), "application/json")
        }
        val e = Engines(http) { t }
        assertEquals(listOf("Ok"), e.translateUnits(listOf("x"), "en", "vi", "google"))
        assertEquals(2, http.calls.size)
        e.translateUnits(listOf("y"), "en", "vi", "google")
        assertEquals(3, http.calls.size)
        assertTrue(http.calls[2].second.contains("dict-chrome-ex"))
        t = 200_000
        e.translateUnits(listOf("z"), "en", "vi", "google")
        assertTrue(http.calls[3].second.contains("client=gtx"))
    }

    @Test fun fallsBackToMicrosoftWhenGoogleBlocked() {
        val http = FakeHttp { _, url, _ ->
            if (url.contains("edge.microsoft.com")) HttpResp(200, """[{"translations":[{"text":"Chào"}]}]""", "application/json")
            else HttpResp(200, "<html>captcha</html>", "text/html")
        }
        val out = Engines(http).translateUnits(listOf("hello"), "en", "vi", "google")
        assertEquals(listOf("Chào"), out)
        assertTrue(http.calls.last().second.contains("from=en&to=vi&isEnterpriseClient=false"))
    }

    @Test fun microsoftMapsChineseCodes() {
        val http = FakeHttp { _, _, _ -> HttpResp(200, """[{"translations":[{"text":"x"}]}]""") }
        Engines(http).translateUnits(listOf("你好"), "zh-CN", "vi", "microsoft")
        assertTrue(http.calls[0].second.contains("from=zh-Hans"))
    }

    @Test fun allEnginesFailThrows() {
        val http = FakeHttp { _, _, _ -> HttpResp(500, "") }
        try { Engines(http).translateUnits(listOf("x"), "en", "vi", "google"); fail() } catch (e: TranslateException) {
            assertTrue(e.message!!.contains("Mọi engine"))
        }
    }
}
