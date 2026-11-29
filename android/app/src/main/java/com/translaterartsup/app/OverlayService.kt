package com.translaterartsup.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.provider.Settings as AndroidSettings
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.DisplayMetrics
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowManager
import android.widget.Toast
import androidx.core.app.NotificationCompat
import com.translaterartsup.R
import com.translaterartsup.core.Box
import com.translaterartsup.core.BubbleGrouper
import com.translaterartsup.core.ButtonPlacement
import com.translaterartsup.core.ScriptHints
import com.translaterartsup.core.Engines
import com.translaterartsup.core.Translator
import java.util.concurrent.Executors

/**
 * Dịch vụ nền: nút nổi trên mọi app. Chạm -> chụp màn hình -> OCR -> dịch -> vẽ bản dịch đè lên.
 * Kéo nút vào ⓧ ở đáy giữa để tắt. Chế độ Tự động: chụp lại ~0,8 s sau khi màn hình hết đổi.
 */
class OverlayService : Service() {
    companion object {
        const val ACTION_START = "com.translaterartsup.START"
        const val ACTION_STOP = "com.translaterartsup.STOP"
        const val EXTRA_CODE = "code"
        const val EXTRA_DATA = "data"
        private const val CHANNEL = "float"
        private const val NOTIF_ID = 17
        @Volatile var running = false
            private set
    }

    private enum class Mode { IDLE, BUSY, SHOWING }

    private val main = Handler(Looper.getMainLooper())
    private val bg = Executors.newSingleThreadExecutor()
    private lateinit var wm: WindowManager
    private lateinit var settings: Settings
    private lateinit var translator: Translator
    private val ocr = OcrEngine()
    private val http = OkHttpHttp()
    @Volatile private var destroyed = false
    @Volatile private var job = 0L          // token của lượt dịch hiện tại; đổi khi huỷ
    private var suppress = false            // người dùng vừa ẩn bản dịch: không tự dịch lại khung này
    private var suppressBase: IntArray? = null
    private var suppressSetAt = 0L

    private var projection: MediaProjection? = null
    private var capturer: ScreenCapturer? = null
    private var button: FloatingButtonView? = null
    private var buttonLp: WindowManager.LayoutParams? = null
    private var closeView: CloseTargetView? = null
    private var closeLp: WindowManager.LayoutParams? = null
    private val bubbles = ArrayList<BubbleView>()
    private var hiddenAt = 0L

    private var mode = Mode.IDLE
    private var baseline: IntArray? = null
    private var lastSig: IntArray? = null
    private var lastChange = 0L
    private var pendingAuto = false
    private var autoWasOn = false
    private val cache = object : LinkedHashMap<String, String>(64, 0.75f, true) {
        override fun removeEldestEntry(e: MutableMap.MutableEntry<String, String>?) = size > 300
    }

    private val ticker = object : Runnable {
        override fun run() { tick(); main.postDelayed(this, 150) }
    }

    override fun onBind(i: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        wm = getSystemService(WINDOW_SERVICE) as WindowManager
        settings = Settings(this)
        translator = Translator(Engines(http), AssetData(this))
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) { stopSelf(); return START_NOT_STICKY }
        if (intent?.action != ACTION_START || running) return START_NOT_STICKY
        startForegroundCompat()
        if (Build.VERSION.SDK_INT >= 23 && !AndroidSettings.canDrawOverlays(this)) {
            Toast.makeText(this, "Chưa cấp quyền hiện trên app khác", Toast.LENGTH_LONG).show()
            stopSelf(); return START_NOT_STICKY
        }
        val code = intent.getIntExtra(EXTRA_CODE, 0)
        @Suppress("DEPRECATION")
        val data: Intent? = intent.getParcelableExtra(EXTRA_DATA)
        if (data == null) { stopSelf(); return START_NOT_STICKY }
        try {
            val mpm = getSystemService(MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
            val mp = mpm.getMediaProjection(code, data)
            mp.registerCallback(object : MediaProjection.Callback() {
                override fun onStop() { main.post { stopSelf() } }
            }, main)
            projection = mp
            val (w, h, dpi) = realSize()
            capturer = ScreenCapturer(mp, main).also { it.start(w, h, dpi) }
        } catch (e: Throwable) {
            try { projection?.stop() } catch (_: Exception) {}
            projection = null
            Toast.makeText(this, "Không bật được chụp màn hình: ${e.message}", Toast.LENGTH_LONG).show()
            stopSelf(); return START_NOT_STICKY
        }
        running = true
        try { addButton() } catch (e: Exception) {
            Toast.makeText(this, "Không hiện được nút nổi: ${e.message}", Toast.LENGTH_LONG).show()
            stopSelf(); return START_NOT_STICKY
        }
        main.postDelayed(ticker, 150)
        return START_NOT_STICKY
    }

    // ------------------------------------------------------------------ foreground
    private fun startForegroundCompat() {
        val nm = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "Nút dịch nổi", NotificationManager.IMPORTANCE_LOW))
        val stop = PendingIntent.getService(this, 1, Intent(this, OverlayService::class.java).setAction(ACTION_STOP), PendingIntent.FLAG_IMMUTABLE)
        val open = PendingIntent.getActivity(this, 2, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        val n: Notification = NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat)
            .setContentTitle("TranslaterArtSup đang bật")
            .setContentText("Chạm nút nổi để dịch màn hình")
            .setContentIntent(open)
            .addAction(0, "Dừng", stop)
            .setOngoing(true).build()
        if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
        else startForeground(NOTIF_ID, n)
    }

    // ------------------------------------------------------------------ màn hình
    private fun realSize(): Triple<Int, Int, Int> {
        val m = DisplayMetrics()
        @Suppress("DEPRECATION") wm.defaultDisplay.getRealMetrics(m)
        return Triple(m.widthPixels, m.heightPixels, m.densityDpi)
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        syncSize()
        main.postDelayed({ syncSize() }, 400)   // một số máy báo kích thước mới trễ sau khi xoay
    }

    /** Kích thước màn hình thật đổi (xoay / đổi độ phân giải): tạo lại reader, đặt lại nút + ⓧ. */
    private fun syncSize() {
        if (destroyed) return
        val cap = capturer ?: return
        val (w, h, dpi) = realSize()
        if (w == cap.width && h == cap.height) return
        val oldW = cap.width.coerceAtLeast(1); val oldH = cap.height.coerceAtLeast(1)
        hideOverlay()
        if (mode == Mode.SHOWING) { mode = Mode.IDLE; button?.state = FloatingButtonView.State.IDLE }
        try { cap.resize(w, h, dpi) } catch (e: Exception) { Toast.makeText(this, "Lỗi đổi kích thước chụp: ${e.message}", Toast.LENGTH_LONG).show(); stopSelf(); return }
        buttonLp?.let { lp ->
            // giữ mép gần nhất (trái/phải) và vị trí dọc theo tỉ lệ; không bao giờ nằm giữa màn hình
            val p = ButtonPlacement.reclamp(lp.x, lp.y, lp.width, oldW, oldH, w, h)
            lp.x = p.first; lp.y = p.second
            button?.let { try { wm.updateViewLayout(it, lp) } catch (_: Exception) {} }
        }
        closeLp?.let { c ->
            c.x = (w - c.width) / 2; c.y = h - c.height - dp(56f)
            closeView?.let { try { wm.updateViewLayout(it, c) } catch (_: Exception) {} }
        }
    }

    /** Cửa sổ overlay gốc toạ độ = góc trên-trái của màn hình THẬT (khớp khung chụp), kể cả thanh hệ thống + tai thỏ. */
    private fun fullScreen(lp: WindowManager.LayoutParams): WindowManager.LayoutParams {
        if (Build.VERSION.SDK_INT >= 30) {
            lp.fitInsetsTypes = 0
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
        } else if (Build.VERSION.SDK_INT >= 28) {
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        }
        return lp
    }

    // ------------------------------------------------------------------ nút nổi + ⓧ
    private val type get() = WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
    private val baseFlags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS or
        WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN

    private fun addButton() {
        val size = dp(52f)
        val (sw, sh, _) = realSize()
        val b = FloatingButtonView(this)
        val lp = fullScreen(WindowManager.LayoutParams(size, size, type, baseFlags, PixelFormat.TRANSLUCENT))
        lp.gravity = Gravity.TOP or Gravity.START
        lp.x = sw - size; lp.y = sh / 3
        b.alpha = 0.95f
        wm.addView(b, lp)
        button = b; buttonLp = lp
        attachDrag(b, lp, size)
        dimLater()

        val cs = dp(84f)
        val cv = CloseTargetView(this)
        val clp = fullScreen(WindowManager.LayoutParams(cs, cs, type, baseFlags or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE, PixelFormat.TRANSLUCENT))
        clp.gravity = Gravity.TOP or Gravity.START
        clp.x = (sw - cs) / 2; clp.y = sh - cs - dp(56f)
        cv.visibility = View.GONE
        wm.addView(cv, clp)
        closeView = cv; closeLp = clp
    }

    private fun dp(v: Float) = (v * resources.displayMetrics.density).toInt()

    private val dim = Runnable { button?.animate()?.alpha(0.45f)?.setDuration(300)?.start() }
    private fun dimLater() { main.removeCallbacks(dim); button?.alpha = 0.95f; main.postDelayed(dim, 3000) }

    private fun attachDrag(v: FloatingButtonView, lp: WindowManager.LayoutParams, size: Int) {
        val slop = ViewConfiguration.get(this).scaledTouchSlop
        var dx = 0f; var dy = 0f; var sx = 0; var sy = 0; var moving = false
        v.setOnTouchListener { _, e ->
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    dx = e.rawX; dy = e.rawY; sx = lp.x; sy = lp.y; moving = false
                    main.removeCallbacks(dim); v.animate().cancel(); v.alpha = 0.95f
                }
                MotionEvent.ACTION_MOVE -> {
                    val mx = e.rawX - dx; val my = e.rawY - dy
                    if (!moving && (Math.abs(mx) > slop || Math.abs(my) > slop)) {
                        moving = true; closeView?.visibility = View.VISIBLE
                    }
                    if (moving) {
                        val (sw, sh, _) = realSize()
                        lp.x = (sx + mx).toInt().coerceIn(0, sw - size); lp.y = (sy + my).toInt().coerceIn(0, sh - size)
                        wm.updateViewLayout(v, lp)
                        closeView?.hot = overTarget(lp, size)
                    }
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    if (moving) {
                        val hit = e.actionMasked == MotionEvent.ACTION_UP && overTarget(lp, size)
                        closeView?.visibility = View.GONE; closeView?.hot = false
                        if (hit) { stopSelf(); return@setOnTouchListener true }
                        val (sw, _, _) = realSize()   // hít vào mép gần nhất
                        lp.x = if (lp.x + size / 2 < sw / 2) 0 else sw - size
                        wm.updateViewLayout(v, lp)
                    } else if (e.actionMasked == MotionEvent.ACTION_UP) onTap()
                    dimLater()
                }
            }
            true
        }
    }

    private fun overTarget(lp: WindowManager.LayoutParams, size: Int): Boolean {
        val c = closeLp ?: return false
        val bx = lp.x + size / 2; val by = lp.y + size / 2
        val tx = c.x + c.width / 2; val ty = c.y + c.height / 2
        val d = Math.hypot((bx - tx).toDouble(), (by - ty).toDouble())
        return d < c.width * 0.75
    }

    // ------------------------------------------------------------------ luồng chính: chạm / chụp / dịch
    private fun onTap() {
        when (mode) {
            Mode.SHOWING -> { hideOverlay(); mode = Mode.IDLE; button?.state = FloatingButtonView.State.IDLE; markDismissed() }
            Mode.IDLE -> if (System.currentTimeMillis() - hiddenAt > 700) capture()   // chạm nút làm bản dịch tự ẩn: coi là "tắt"
            Mode.BUSY -> cancelWork()
        }
    }

    private fun cancelWork() {
        job++; http.cancelAll()
        mode = Mode.IDLE; pendingAuto = false
        button?.state = FloatingButtonView.State.IDLE
        lastSig = capturer?.signature
        markDismissed()
        Toast.makeText(this, "Đã huỷ dịch", Toast.LENGTH_SHORT).show()
    }

    /** Người dùng chủ động ẩn / huỷ: không tự dịch lại tới khi màn hình thật sự đổi. */
    private fun markDismissed() {
        suppress = true; suppressBase = null; suppressSetAt = System.currentTimeMillis() + 400; pendingAuto = false
    }

    private fun capture() {
        if (mode == Mode.BUSY || destroyed) return
        mode = Mode.BUSY
        pendingAuto = false; suppress = false; suppressBase = null
        button?.state = FloatingButtonView.State.BUSY
        val lp = buttonLp
        val btnBox = lp?.let { Box(it.x - 4, it.y - 4, it.x + it.width + 4, it.y + it.height + 4) }
        val opts = settings.options()
        val myJob = ++job
        http.begin(45_000)
        fun alive() = !destroyed && job == myJob
        try {
            bg.execute {
                var bmp: Bitmap? = null
                try {
                    bmp = capturer?.snapshot()
                    if (bmp == null) { done(myJob, "Chưa có khung hình, thử lại", error = true); return@execute }
                    val lines = ocr.recognize(bmp, opts.source).filter { l -> btnBox == null || !l.box.intersects(btnBox) }
                    val blank = lines.isEmpty() && looksBlack(bmp)
                    bmp.recycle(); bmp = null
                    if (!alive()) return@execute
                    if (blank) { done(myJob, "Màn hình trống/đen: app này có thể chặn chụp màn hình (FLAG_SECURE)", error = true); return@execute }
                    val bubbles = BubbleGrouper.group(lines)
                    if (bubbles.isEmpty()) { done(myJob, null); return@execute }
                    val hints = ScriptHints.forBubbles(bubbles.map { it.text }, opts.source)
                    val prefix = "${opts.target}|${opts.source}|${opts.engine}|${opts.glossary}|"
                    fun key(i: Int) = prefix + hints[i] + "|" + bubbles[i].text
                    val todoIdx = bubbles.indices.distinctBy { key(it) }.filter { synchronized(cache) { cache[key(it)] } == null }
                    try {
                        for (hint in todoIdx.map { hints[it] }.distinct()) {   // hint "" = tự nhận; "ja" = chữ Hán trong màn hình có kana
                            val ids = todoIdx.filter { hints[it] == hint }
                            val o = if (hint.isEmpty()) opts else opts.copy(source = hint)
                            val tr = translator.translateLines(ids.map { bubbles[it].text }, o)
                            if (!alive()) return@execute
                            synchronized(cache) { ids.forEachIndexed { n, i -> cache[key(i)] = tr[n] } }
                        }
                    } catch (e: com.translaterartsup.core.TranslateException) {
                        if (alive()) done(myJob, "Không dịch được — kiểm tra mạng / thử Microsoft trong cài đặt", error = true)
                        return@execute
                    }
                    val items = bubbles.indices.mapNotNull { i ->
                        val b = bubbles[i]
                        val t = synchronized(cache) { cache[key(i)] }
                        if (t.isNullOrBlank() || t == b.text) null else OverlayItem(b.box, t, b.vertical, b.lineCount)
                    }
                    main.post { if (alive()) showOverlay(items) }
                } catch (t: Throwable) {
                    if (alive()) done(myJob, "Lỗi: ${t.message?.take(120)}", error = true)
                } finally {
                    try { bmp?.recycle() } catch (_: Exception) {}
                }
            }
        } catch (e: java.util.concurrent.RejectedExecutionException) { /* service đã dừng */ }
    }

    private fun looksBlack(b: Bitmap): Boolean {
        var dark = 0; var n = 0
        for (gy in 0 until 16) for (gx in 0 until 9) {
            val p = b.getPixel((gx * b.width / 9 + b.width / 18).coerceAtMost(b.width - 1), (gy * b.height / 16 + b.height / 32).coerceAtMost(b.height - 1))
            n++
            if (((p shr 16 and 0xFF) + (p shr 8 and 0xFF) + (p and 0xFF)) < 12) dark++
        }
        return dark == n
    }

    private fun done(myJob: Long, msg: String?, error: Boolean = false) {
        main.post { if (!destroyed && job == myJob) finish(msg, error) }
    }

    private fun finish(msg: String?, error: Boolean) {
        mode = Mode.IDLE
        pendingAuto = false
        lastSig = capturer?.signature
        button?.state = if (error) FloatingButtonView.State.ERROR else FloatingButtonView.State.IDLE
        if (msg != null) Toast.makeText(this, msg, if (error) Toast.LENGTH_LONG else Toast.LENGTH_SHORT).show()
        else if (!error && !settings.auto) Toast.makeText(this, "Không thấy chữ để dịch", Toast.LENGTH_SHORT).show()
    }

    private fun showOverlay(items: List<OverlayItem>) {
        if (destroyed) return
        if (items.isEmpty()) { finish(null, false); return }
        hideOverlay()
        val (sw, sh, _) = realSize()
        val flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
            WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS or
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
        for (it in items) {
            val v = BubbleView(this, it, settings.opacity) { onOutsideTouch() }
            val r = v.prepare(sw, sh)
            val lp = fullScreen(WindowManager.LayoutParams(r.width(), r.height(), type, flags, PixelFormat.TRANSLUCENT))
            lp.gravity = Gravity.TOP or Gravity.START
            lp.x = r.left; lp.y = r.top
            try { wm.addView(v, lp); bubbles.add(v) } catch (_: Exception) {}
        }
        // đưa nút nổi lên trên cùng
        button?.let { b -> buttonLp?.let { l -> try { wm.removeView(b); wm.addView(b, l) } catch (_: Exception) {} } }
        mode = Mode.SHOWING
        baseline = null
        button?.state = FloatingButtonView.State.SHOWN
        main.postDelayed({ if (mode == Mode.SHOWING) baseline = capturer?.signature }, 450)
    }

    /** Chạm ra ngoài / chạm vào bong bóng: ẩn bản dịch (lần chạm đó vẫn tới app bên dưới nếu ở ngoài). */
    private fun onOutsideTouch() {
        if (mode != Mode.SHOWING) return
        hideOverlay(); mode = Mode.IDLE
        button?.state = FloatingButtonView.State.IDLE
        lastSig = capturer?.signature; lastChange = System.currentTimeMillis()
        markDismissed()
    }

    private fun hideOverlay() {
        if (bubbles.isNotEmpty()) hiddenAt = System.currentTimeMillis()
        bubbles.forEach { try { wm.removeView(it) } catch (_: Exception) {} }
        bubbles.clear()
        baseline = null
    }

    /** 150 ms/lần: (1) bản dịch đang hiện mà màn hình đổi (cuộn, chuyển trang) -> ẩn; (2) chế độ Tự động. */
    private fun tick() {
        if (destroyed) return
        syncSize()
        val sig = capturer?.signature ?: return
        val now = System.currentTimeMillis()
        when (mode) {
            Mode.SHOWING -> {
                val base = baseline ?: return
                if (signatureDiff(sig, base) > 0.06) {
                    hideOverlay(); mode = Mode.IDLE
                    button?.state = FloatingButtonView.State.IDLE
                    lastSig = sig; lastChange = now; pendingAuto = settings.auto
                }
            }
            Mode.IDLE -> {
                if (suppress) {
                    val sb = suppressBase
                    if (sb == null) { if (now >= suppressSetAt) suppressBase = sig }
                    else if (signatureDiff(sig, sb) > 0.06) { suppress = false; suppressBase = null; lastChange = now; if (settings.auto) pendingAuto = true }
                    lastSig = sig; autoWasOn = settings.auto
                    return
                }
                if (settings.auto && !autoWasOn) { pendingAuto = true; lastChange = now }   // vừa bật Tự động: dịch màn hình hiện tại
                autoWasOn = settings.auto
                val prev = lastSig
                lastSig = sig
                if (prev != null && signatureDiff(sig, prev) > 0.02) { lastChange = now; if (settings.auto) pendingAuto = true }
                else if (settings.auto && pendingAuto && now - lastChange >= 800) { pendingAuto = false; capture() }
            }
            Mode.BUSY -> {}
        }
    }

    override fun onDestroy() {
        destroyed = true
        running = false
        job++
        http.cancelAll()
        main.removeCallbacksAndMessages(null)
        hideOverlay()
        listOf(button, closeView).forEach { v -> v?.let { try { wm.removeView(it) } catch (_: Exception) {} } }
        button = null; closeView = null
        try { capturer?.stop() } catch (_: Exception) {}
        capturer = null
        try { projection?.stop() } catch (_: Exception) {}
        projection = null
        bg.shutdownNow()
        Thread { try { bg.awaitTermination(5, java.util.concurrent.TimeUnit.SECONDS) } catch (_: Exception) {}; ocr.close() }.start()
        super.onDestroy()
    }
}
