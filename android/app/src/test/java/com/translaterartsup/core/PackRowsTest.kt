package com.translaterartsup.core

import com.translaterartsup.app.packRows
import java.nio.ByteBuffer
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Test

class PackRowsTest {
    /** w=3, h=2, rowStride=16 (đệm 4 byte/dòng), dòng cuối không đệm (buffer = 16 + 12 byte). */
    @Test fun stripsRowPaddingAndShortLastRow() {
        val w = 3; val h = 2; val rs = 16
        val buf = ByteBuffer.allocate(rs * (h - 1) + w * 4)
        for (y in 0 until h) for (i in 0 until w * 4) buf.put(y * rs + i, (y * 50 + i + 1).toByte())
        for (i in w * 4 until rs) buf.put(i, 99)   // đệm dòng 0
        val out = packRows(buf, w, h, rs, 4)
        val exp = ByteArray(w * h * 4) { i -> ((i / (w * 4)) * 50 + i % (w * 4) + 1).toByte() }
        assertEquals(w * h * 4, out.remaining())
        assertArrayEquals(exp, out.array())
        assertEquals(0, buf.position())   // không đổi buffer gốc
    }

    @Test fun noPaddingIsIdentity() {
        val b = ByteArray(2 * 2 * 4) { it.toByte() }
        assertArrayEquals(b, packRows(ByteBuffer.wrap(b), 2, 2, 8, 4).array())
    }
}
