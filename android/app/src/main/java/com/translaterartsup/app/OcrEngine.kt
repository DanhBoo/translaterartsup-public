package com.translaterartsup.app

import android.graphics.Bitmap
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions
import com.google.mlkit.vision.text.japanese.JapaneseTextRecognizerOptions
import com.google.mlkit.vision.text.korean.KoreanTextRecognizerOptions
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import com.translaterartsup.core.Box
import com.translaterartsup.core.OcrLine
import com.translaterartsup.core.OcrSelect

/** OCR trên máy bằng ML Kit Text Recognition v2 (mô hình đóng gói sẵn, không cần mạng). */
class OcrEngine {
    private val recs = HashMap<String, TextRecognizer>()
    @Volatile private var closed = false

    private fun rec(script: String): TextRecognizer = synchronized(recs) {
        if (closed) throw IllegalStateException("OCR đã đóng")
        recs.getOrPut(script) {
            when (script) {
                "ja" -> TextRecognition.getClient(JapaneseTextRecognizerOptions.Builder().build())
                "zh" -> TextRecognition.getClient(ChineseTextRecognizerOptions.Builder().build())
                "ko" -> TextRecognition.getClient(KoreanTextRecognizerOptions.Builder().build())
                else -> TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
            }
        }
    }

    private fun run(bmp: Bitmap, script: String): List<OcrLine> {
        val res = Tasks.await(rec(script).process(InputImage.fromBitmap(bmp, 0)))
        val out = ArrayList<OcrLine>()
        for (b in res.textBlocks) for (l in b.lines) {
            val r = l.boundingBox ?: continue
            out.add(OcrLine(l.text, Box(r.left, r.top, r.right, r.bottom), l.confidence))
        }
        return out
    }

    /** Gọi trên luồng nền. source: auto | ja | zh | ko | en. */
    fun recognize(bmp: Bitmap, source: String): List<OcrLine> {
        when (source) {
            "ja", "zh", "ko" -> return run(bmp, source)
            "en" -> return run(bmp, "latin")
        }
        // Tự nhận: chạy bộ Trung (đọc cả Latin), Nhật, Hàn rồi chọn bộ khớp hệ chữ cho TỪNG vùng (OcrSelect).
        val zh = run(bmp, "zh")
        val ja = run(bmp, "ja")
        val ko = run(bmp, "ko")
        val sel = OcrSelect.select(zh, ja, ko)
        return if (sel.isNotEmpty()) sel else run(bmp, "latin")
    }

    fun close() = synchronized(recs) { closed = true; recs.values.forEach { try { it.close() } catch (_: Exception) {} }; recs.clear() }
}
