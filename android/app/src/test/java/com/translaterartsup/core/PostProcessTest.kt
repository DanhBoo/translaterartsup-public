package com.translaterartsup.core

import org.junit.Assert.assertEquals
import org.junit.Test

class PostProcessTest {
    private fun vi(s: String, src: String = "en") = PostProcess.postprocess(s, "vi", src)

    @Test fun straightQuotesBecomeCurly() {
        assertEquals("Anh nói “xin chào” rồi đi.", vi("anh nói \"xin chào\" rồi đi."))
    }

    @Test fun cjkQuotesAndPunctuation() {
        assertEquals("“Chào bạn.” Tôi đi.", vi("「Chào bạn.」Tôi đi."))
        assertEquals("Xin chào, bạn khỏe không?", vi("Xin chào，bạn khỏe không？"))
    }

    @Test fun ellipsisNormalised() {
        assertEquals("Ừ… được rồi", vi("Ừ…… được rồi"))
        assertEquals("Ừ… được", vi("Ừ... được"))
    }

    @Test fun japaneseHonorificHyphen() {
        assertEquals("Tanaka-san đến rồi", vi("Tanaka san đến rồi", "ja"))
        assertEquals("Anh ấy gọi Yuki-chan", vi("Anh ấy gọi Yuki chan", "ja"))
    }

    @Test fun honorificAfterGlossMarkRemoval() {
        assertEquals("Hayato-senpai đến.", vi("Hayato ${GLOSS_MARK}senpai đến.", "ja"))
    }

    @Test fun koreanHonorific() {
        assertEquals("Jin-woo-ssi ở đâu?", vi("Jin-woo ssi ở đâu?", "ko"))
        assertEquals("Chào hyung-nim", vi("Chào hyung nim", "ko"))
    }

    @Test fun capitalisesFirstLetterAndGlossMark() {
        assertEquals("Tôi đi", vi("tôi đi"))
        assertEquals("Mạo hiểm giả đến.", vi("${GLOSS_MARK}mạo hiểm giả đến."))
    }

    @Test fun markRemovedForCjkTarget() {
        assertEquals("你好", PostProcess.postprocess("${GLOSS_MARK}你好", "zh-CN", "en"))
    }
}
