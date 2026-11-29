package com.translaterartsup.app

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import android.graphics.Rect
import android.view.MotionEvent
import android.view.View
import com.translaterartsup.core.Box

fun Context.dp(v: Float) = v * resources.displayMetrics.density

/** Nút nổi kiểu AssistiveTouch: ô bo góc mờ, hai vòng tròn trắng. */
class FloatingButtonView(ctx: Context) : View(ctx) {
    enum class State { IDLE, BUSY, SHOWN, ERROR }

    var state = State.IDLE
        set(v) { field = v; invalidate() }
    private val bg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(150, 28, 28, 34) }
    private val ring = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; color = Color.argb(235, 255, 255, 255) }
    private val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(235, 255, 255, 255) }
    private val dot = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(255, 69, 58) }
    private val txt = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE; typeface = Typeface.DEFAULT_BOLD; textAlign = Paint.Align.CENTER }
    private val rect = RectF()
    private var angle = 0f

    override fun onDraw(c: Canvas) {
        val w = width.toFloat(); val h = height.toFloat()
        rect.set(0f, 0f, w, h)
        c.drawRoundRect(rect, w * 0.28f, w * 0.28f, bg)
        val cx = w / 2; val cy = h / 2
        ring.strokeWidth = w * 0.06f
        when (state) {
            State.BUSY -> {
                rect.set(cx - w * 0.28f, cy - w * 0.28f, cx + w * 0.28f, cy + w * 0.28f)
                c.drawArc(rect, angle, 270f, false, ring)
                angle = (angle + 14f) % 360f
                postInvalidateOnAnimation()
            }
            State.SHOWN -> {
                txt.textSize = w * 0.38f
                c.drawText("Vi", cx, cy + txt.textSize * 0.35f, txt)
            }
            else -> {
                c.drawCircle(cx, cy, w * 0.30f, ring)
                c.drawCircle(cx, cy, w * 0.14f, fill)
            }
        }
        if (state == State.ERROR) c.drawCircle(w * 0.84f, h * 0.16f, w * 0.09f, dot)
    }
}

/** Mục tiêu "ⓧ" ở giữa đáy màn hình: kéo nút vào đây để tắt. */
class CloseTargetView(ctx: Context) : View(ctx) {
    var hot = false
        set(v) { if (field != v) { field = v; invalidate() } }
    private val bg = Paint(Paint.ANTI_ALIAS_FLAG)
    private val x = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE; style = Paint.Style.STROKE; strokeCap = Paint.Cap.ROUND }

    override fun onDraw(c: Canvas) {
        val cx = width / 2f; val cy = height / 2f
        val r = minOf(width, height) / 2f * (if (hot) 0.95f else 0.78f)
        bg.color = if (hot) Color.argb(235, 255, 69, 58) else Color.argb(170, 40, 40, 46)
        c.drawCircle(cx, cy, r, bg)
        x.strokeWidth = r * 0.14f
        val d = r * 0.38f
        c.drawLine(cx - d, cy - d, cx + d, cy + d, x)
        c.drawLine(cx + d, cy - d, cx - d, cy + d, x)
    }
}

data class OverlayItem(val box: Box, val text: String, val vertical: Boolean, val lines: Int)

/**
 * Một bong bóng dịch = một cửa sổ nhỏ riêng (khung trắng bo góc, chữ tự co cho vừa).
 * Dùng nhiều cửa sổ nhỏ thay vì một cửa sổ toàn màn hình: Android 12+ ép cửa sổ "chạm xuyên" có độ đặc tối đa 0,8,
 * còn cửa sổ nhỏ nhận chạm thì vẽ đặc 100% được. Chạm ra ngoài (FLAG_WATCH_OUTSIDE_TOUCH) hoặc chạm vào bong bóng: ẩn hết.
 */
class BubbleView(ctx: Context, private val item: OverlayItem, private val opacity: Int, private val onHide: () -> Unit) : View(ctx) {
    private val bg = Paint(Paint.ANTI_ALIAS_FLAG)
    private val tp = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(20, 20, 24); typeface = Typeface.DEFAULT }
    private val r = RectF()
    private var lay: StaticLayout? = null
    private val pad = ctx.dp(5f)

    private fun layoutOf(w: Int, size: Float): StaticLayout {
        tp.textSize = size
        return StaticLayout.Builder.obtain(item.text, 0, item.text.length, tp, w.coerceAtLeast(8))
            .setAlignment(Layout.Alignment.ALIGN_CENTER).setLineSpacing(0f, 1.0f).setIncludePad(false).build()
    }

    /** Tính cỡ chữ + khung; trả vị trí / kích thước cửa sổ trên màn hình (px). */
    fun prepare(sw: Int, sh: Int): Rect {
        val ex = maxOf(context.dp(4f).toInt(), (item.box.width * 0.04f).toInt())
        val b = com.translaterartsup.core.Box(item.box.left - ex, item.box.top - ex / 2, item.box.right + ex, item.box.bottom + ex / 2)
        val minSize = context.dp(9f)
        val cx = (b.left + b.right) / 2f; val cy = (b.top + b.bottom) / 2f
        val allowW = maxOf(b.width + 2 * pad, minOf(sw * 0.6f, b.width * 1.8f + 2 * pad)).coerceAtMost(sw - 8f)
        val allowH = maxOf(b.height + 2 * pad, minOf(b.height * 1.6f, sh * 0.4f)).coerceAtMost(sh - 8f)
        val maxSize = if (item.vertical) minOf(b.width * 0.8f, context.dp(22f))
        else (b.height / maxOf(1, item.lines) * 0.8f).coerceIn(minSize + 1, context.dp(24f))
        var size = maxSize.coerceAtLeast(minSize)
        var l = layoutOf((allowW - 2 * pad).toInt(), size)
        while (l.height > allowH - 2 * pad && size > minSize) {
            size = (size - 1f).coerceAtLeast(minSize)
            l = layoutOf((allowW - 2 * pad).toInt(), size)
        }
        lay = l
        var textW = 0f
        for (i in 0 until l.lineCount) textW = maxOf(textW, l.getLineWidth(i))
        val boxW = maxOf(b.width.toFloat(), textW + 2 * pad).coerceAtMost(sw - 8f)
        val boxH = maxOf(b.height.toFloat() + pad, l.height + 2 * pad).coerceAtMost(sh - 8f)
        val left = (cx - boxW / 2).coerceIn(4f, sw - boxW - 4f)
        val top = (cy - boxH / 2).coerceIn(4f, sh - boxH - 4f)
        return Rect(left.toInt(), top.toInt(), (left + boxW).toInt() + 1, (top + boxH).toInt() + 1)
    }

    override fun onDraw(c: Canvas) {
        val l = lay ?: return
        bg.color = Color.argb((opacity * 255 / 100).coerceIn(0, 255), 255, 255, 255)
        r.set(0f, 0f, width.toFloat(), height.toFloat())
        c.drawRoundRect(r, context.dp(10f), context.dp(10f), bg)
        c.save()
        c.translate((width - l.width) / 2f, (height - l.height) / 2f)
        l.draw(c)
        c.restore()
    }

    override fun onTouchEvent(e: MotionEvent): Boolean {
        if (e.actionMasked == MotionEvent.ACTION_OUTSIDE || e.actionMasked == MotionEvent.ACTION_DOWN) onHide()
        return true
    }
}
