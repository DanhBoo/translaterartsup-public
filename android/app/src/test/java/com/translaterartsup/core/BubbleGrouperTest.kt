package com.translaterartsup.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class BubbleGrouperTest {
    private fun line(t: String, l: Int, tp: Int, r: Int, b: Int) = OcrLine(t, Box(l, tp, r, b))

    @Test fun mergesStackedLinesOfOneBubble() {
        val bs = BubbleGrouper.group(listOf(
            line("Hello there", 100, 100, 300, 130),
            line("how are you", 110, 138, 290, 168),
        ))
        assertEquals(1, bs.size)
        assertEquals("Hello there how are you", bs[0].text)
        assertEquals(Box(100, 100, 300, 168), bs[0].box)
    }

    @Test fun keepsDistantBubblesApart() {
        val bs = BubbleGrouper.group(listOf(
            line("First", 100, 100, 300, 130),
            line("Second", 100, 400, 300, 430),
            line("Third", 600, 100, 800, 130),
        ))
        assertEquals(3, bs.size)
    }

    @Test fun separatesDifferentFontSizes() {
        val bs = BubbleGrouper.group(listOf(
            line("BOOM", 100, 100, 400, 220),
            line("small talk", 100, 226, 300, 250),
        ))
        assertEquals(2, bs.size)
    }

    @Test fun verticalColumnsReadRightToLeft() {
        val bs = BubbleGrouper.group(listOf(
            line("こんにちは", 200, 100, 230, 260),
            line("元気ですか", 236, 100, 266, 260),
        ))
        assertEquals(1, bs.size)
        assertTrue(bs[0].vertical)
        assertEquals("元気ですかこんにちは", bs[0].text)
    }

    @Test fun dropsNoiseWithoutLettersAndOrdersTopDown() {
        val bs = BubbleGrouper.group(listOf(
            line("Lower", 100, 600, 300, 630),
            line("...", 100, 300, 140, 320),
            line("Upper", 100, 100, 300, 130),
        ))
        assertEquals(listOf("Upper", "Lower"), bs.map { it.text })
    }
}
