package com.translaterartsup.app

import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.Image
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.os.Handler
import java.nio.ByteBuffer

/**
 * Chụp màn hình bằng MediaProjection. Giữ một VirtualDisplay suốt phiên (Android 14+ chỉ cho tạo một lần),
 * luôn giữ khung hình mới nhất chưa chuyển thành bitmap; đồng thời lấy "chữ ký" lưới 24x48 để phát hiện
 * màn hình đổi (cuộn / chuyển trang) mà không tốn CPU.
 */
class ScreenCapturer(private val projection: MediaProjection, private val handler: Handler) {
    companion object {
        const val GX = 24
        const val GY = 48
    }

    private var reader: ImageReader? = null
    private var display: VirtualDisplay? = null
    private val lock = Any()
    private var held: Image? = null
    @Volatile var signature: IntArray = IntArray(GX * GY)
        private set
    @Volatile var frames = 0L
        private set
    var width = 0; private set
    var height = 0; private set

    fun start(w: Int, h: Int, dpi: Int) {
        width = w; height = h
        val r = newReader(w, h)
        reader = r
        display = projection.createVirtualDisplay(
            "TranslaterArtSup", w, h, dpi, DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, r.surface, null, handler,
        )
    }

    /** Xoay màn hình: đổi kích thước và gắn bề mặt mới. */
    fun resize(w: Int, h: Int, dpi: Int) {
        if (w == width && h == height) return
        width = w; height = h
        val old = reader
        val r = newReader(w, h)
        reader = r
        display?.resize(w, h, dpi)
        display?.surface = r.surface
        synchronized(lock) { held?.close(); held = null }
        old?.close()
    }

    private fun newReader(w: Int, h: Int): ImageReader {
        val r = ImageReader.newInstance(w, h, PixelFormat.RGBA_8888, 3)
        r.setOnImageAvailableListener({ rd ->
            val img = try { rd.acquireLatestImage() } catch (e: Exception) { null }
            if (img != null) {
                updateSignature(img)
                synchronized(lock) { held?.close(); held = img }
                frames++
            }
        }, handler)
        return r
    }

    private fun updateSignature(img: Image) {
        try {
            val plane = img.planes[0]
            val buf = plane.buffer
            val rs = plane.rowStride
            val ps = plane.pixelStride
            val w = img.width; val h = img.height
            val sig = IntArray(GX * GY)
            for (gy in 0 until GY) {
                val y = (gy * h / GY) + h / (2 * GY)
                for (gx in 0 until GX) {
                    val x = (gx * w / GX) + w / (2 * GX)
                    val pos = y * rs + x * ps
                    if (pos + 2 < buf.limit()) {
                        sig[gy * GX + gx] = ((buf.get(pos).toInt() and 0xFF) * 3 + (buf.get(pos + 1).toInt() and 0xFF) * 6 +
                            (buf.get(pos + 2).toInt() and 0xFF)) / 10
                    }
                }
            }
            signature = sig
        } catch (_: Exception) { }
    }

    /** Bitmap của khung hình mới nhất, hoặc null nếu chưa có khung nào. Chép từng dòng, bỏ đệm rowStride. */
    fun snapshot(): Bitmap? = synchronized(lock) {
        val img = held ?: return null
        val plane = img.planes[0]
        val tight = packRows(plane.buffer, img.width, img.height, plane.rowStride, plane.pixelStride)
        val bmp = Bitmap.createBitmap(img.width, img.height, Bitmap.Config.ARGB_8888)
        bmp.copyPixelsFromBuffer(tight)
        bmp
    }

    fun stop() {
        try { display?.release() } catch (_: Exception) {}
        display = null
        synchronized(lock) { held?.close(); held = null }
        try { reader?.close() } catch (_: Exception) {}
        reader = null
        try { projection.stop() } catch (_: Exception) {}
    }
}

/** Tỉ lệ ô lưới khác nhau đáng kể giữa hai chữ ký (0..1). */
fun signatureDiff(a: IntArray, b: IntArray, threshold: Int = 20): Double {
    if (a.size != b.size || a.isEmpty()) return 1.0
    var n = 0
    for (i in a.indices) if (kotlin.math.abs(a[i] - b[i]) > threshold) n++
    return n.toDouble() / a.size
}

/**
 * Gom các dòng ảnh (có thể có đệm cuối dòng, dòng cuối có thể ngắn hơn rowStride) thành buffer liền w*h*4 byte RGBA.
 * Không đổi position/limit của [src].
 */
fun packRows(src: ByteBuffer, w: Int, h: Int, rowStride: Int, pixelStride: Int): ByteBuffer {
    val out = ByteArray(w * h * 4)
    val s = src.duplicate()
    val row = ByteArray(w * 4)
    for (y in 0 until h) {
        val base = y * rowStride
        if (pixelStride == 4) {
            val n = minOf(w * 4, s.limit() - base).coerceAtLeast(0)
            if (n > 0) { s.position(base); s.get(out, y * w * 4, n) }
        } else {
            for (x in 0 until w) {
                val pos = base + x * pixelStride
                if (pos + 3 >= s.limit()) break
                s.position(pos); s.get(row, 0, 4)
                System.arraycopy(row, 0, out, (y * w + x) * 4, 4)
            }
        }
    }
    return ByteBuffer.wrap(out)
}
