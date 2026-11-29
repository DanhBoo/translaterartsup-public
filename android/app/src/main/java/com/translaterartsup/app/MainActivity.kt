package com.translaterartsup.app

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Typeface
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings as AndroidSettings
import android.view.View
import android.widget.AdapterView
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.Spinner
import android.widget.Switch
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts

/** Màn hình cài đặt (tiếng Việt): cấp quyền, bật/tắt nút nổi, ngôn ngữ, engine, độ mờ, chế độ tự động, glossary. */
class MainActivity : ComponentActivity() {
    private lateinit var st: Settings
    private lateinit var status: TextView
    private lateinit var toggle: Button

    private val capture = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        if (r.resultCode == Activity.RESULT_OK && r.data != null) {
            val i = Intent(this, OverlayService::class.java).setAction(OverlayService.ACTION_START)
                .putExtra(OverlayService.EXTRA_CODE, r.resultCode).putExtra(OverlayService.EXTRA_DATA, r.data)
            androidx.core.content.ContextCompat.startForegroundService(this, i)
            status.postDelayed({ refresh() }, 600)
        } else refresh()
    }
    private val notif = registerForActivityResult(ActivityResultContracts.RequestPermission()) { startCapture() }

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    private fun label(t: String, bold: Boolean = false) = TextView(this).apply {
        text = t; textSize = if (bold) 17f else 14f
        if (bold) setTypeface(null, Typeface.BOLD)
        setPadding(0, dp(if (bold) 18 else 10), 0, dp(4))
    }

    private fun spinner(opts: List<Pair<String, String>>, current: String, onPick: (String) -> Unit): Spinner {
        val s = Spinner(this)
        s.adapter = ArrayAdapter(this, android.R.layout.simple_spinner_dropdown_item, opts.map { it.second })
        s.setSelection(opts.indexOfFirst { it.first == current }.coerceAtLeast(0))
        s.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
            override fun onItemSelected(p: AdapterView<*>?, v: View?, pos: Int, id: Long) = onPick(opts[pos].first)
            override fun onNothingSelected(p: AdapterView<*>?) {}
        }
        return s
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        st = Settings(this)
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(20), dp(20), dp(20), dp(28)) }
        root.addView(TextView(this).apply { text = "TranslaterArtSup"; textSize = 24f; setTypeface(null, Typeface.BOLD) })
        root.addView(TextView(this).apply {
            text = "Nút nổi dịch màn hình trên mọi ứng dụng. Chạm nút: chụp, nhận dạng chữ, dịch và vẽ bản dịch đè lên. Miễn phí, ảnh không rời máy."
            textSize = 14f; setPadding(0, dp(6), 0, dp(6))
        })
        status = TextView(this).apply { textSize = 14f; setPadding(0, dp(8), 0, dp(8)) }
        root.addView(status)

        root.addView(Button(this).apply {
            text = "1. Cấp quyền hiển thị trên ứng dụng khác"
            setOnClickListener {
                startActivity(Intent(AndroidSettings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
            }
        })
        toggle = Button(this).apply { setOnClickListener { onToggle() } }
        root.addView(toggle)

        root.addView(label("Cài đặt dịch", true))
        root.addView(label("Dịch sang"))
        root.addView(spinner(Settings.TARGETS, st.target) { st.target = it })
        root.addView(label("Ngôn ngữ trong ảnh"))
        root.addView(spinner(Settings.SOURCES, st.source) { st.source = it })
        root.addView(label("Engine dịch (cái còn lại là dự phòng)"))
        root.addView(spinner(Settings.ENGINES, st.engine) { st.engine = it })
        root.addView(label("Bộ thuật ngữ (cho dịch sang tiếng Việt)"))
        root.addView(spinner(Settings.GLOSSARIES, st.glossary) { st.glossary = it })

        val op = label("Độ đặc của khung dịch: ${st.opacity}%")
        root.addView(op)
        root.addView(SeekBar(this).apply {
            max = 70; progress = st.opacity - 30
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(s: SeekBar?, p: Int, fromUser: Boolean) { st.opacity = p + 30; op.text = "Độ đặc của khung dịch: ${p + 30}%" }
                override fun onStartTrackingTouch(s: SeekBar?) {}
                override fun onStopTrackingTouch(s: SeekBar?) {}
            })
        })
        root.addView(Switch(this).apply {
            text = "Chế độ tự động (dịch lại ~0,8 giây sau khi màn hình ngừng đổi)"
            isChecked = st.auto
            setPadding(0, dp(16), 0, dp(8))
            setOnCheckedChangeListener { _, c -> st.auto = c }
        })
        root.addView(Button(this).apply {
            text = "Giới thiệu & giấy phép"
            setOnClickListener { startActivity(Intent(this@MainActivity, LicensesActivity::class.java)) }
        })
        root.addView(label("Mẹo", true))
        root.addView(TextView(this).apply {
            text = "• Cuộn / chuyển trang: bản dịch tự ẩn.\n• Chạm nút lần nữa khi đang hiện: ẩn bản dịch.\n• Kéo nút vào dấu ⓧ ở đáy màn hình: tắt nút.\n" +
                "• App chặn chụp màn hình (ngân hàng, Netflix…) sẽ hiện đen, không dịch được."
            textSize = 14f
        })
        setContentView(ScrollView(this).apply { addView(root) })
    }

    override fun onResume() { super.onResume(); refresh() }

    private fun hasOverlay() = AndroidSettings.canDrawOverlays(this)

    private fun refresh() {
        val run = OverlayService.running
        status.text = "Quyền hiển thị trên ứng dụng khác: " + (if (hasOverlay()) "ĐÃ CẤP" else "CHƯA CẤP") +
            "\nNút nổi: " + (if (run) "ĐANG BẬT" else "đang tắt")
        toggle.text = if (run) "Tắt nút nổi" else "2. Bật nút nổi (xin quyền chụp màn hình)"
    }

    private fun onToggle() {
        if (OverlayService.running) {
            startService(Intent(this, OverlayService::class.java).setAction(OverlayService.ACTION_STOP))
            status.postDelayed({ refresh() }, 400)
            return
        }
        if (!hasOverlay()) {
            startActivity(Intent(AndroidSettings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
            return
        }
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            notif.launch(Manifest.permission.POST_NOTIFICATIONS)
        } else startCapture()
    }

    private fun startCapture() {
        val mpm = getSystemService(MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        // Android 14+: ép chọn "toàn màn hình" (mặc định hộp thoại chỉ cho chụp một app)
        val intent = if (Build.VERSION.SDK_INT >= 34)
            mpm.createScreenCaptureIntent(android.media.projection.MediaProjectionConfig.createConfigForDefaultDisplay())
        else mpm.createScreenCaptureIntent()
        capture.launch(intent)
    }
}
