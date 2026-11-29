package com.translaterartsup.app

import android.content.Context
import com.translaterartsup.core.DataSource
import com.translaterartsup.core.Http
import com.translaterartsup.core.HttpResp
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.util.concurrent.TimeUnit

/** Gọi mạng bằng OkHttp. Chỉ gửi văn bản đã nhận dạng, không bao giờ gửi ảnh. */
class OkHttpHttp : Http {
    private val client = OkHttpClient.Builder()
        .connectTimeout(5, TimeUnit.SECONDS)
        .readTimeout(12, TimeUnit.SECONDS)
        .callTimeout(15, TimeUnit.SECONDS)
        .build()
    private val calls = java.util.Collections.synchronizedSet(HashSet<okhttp3.Call>())
    @Volatile private var cancelled = false
    @Volatile private var deadline = Long.MAX_VALUE

    /** Bắt đầu một lượt dịch: hạn tổng [totalMs] cho mọi request trong lượt. */
    fun begin(totalMs: Long) { cancelled = false; deadline = System.currentTimeMillis() + totalMs }

    /** Huỷ mọi request đang chạy và từ chối request tiếp theo của lượt này. */
    fun cancelAll() {
        cancelled = true
        synchronized(calls) { calls.toList() }.forEach { it.cancel() }
    }

    override fun send(method: String, url: String, headers: Map<String, String>, body: String?): HttpResp {
        val ct = headers.entries.firstOrNull { it.key.equals("Content-Type", true) }?.value ?: "text/plain; charset=utf-8"
        val rb = body?.toRequestBody(ct.toMediaType())
        val b = Request.Builder().url(url).method(method, rb)
        headers.forEach { (k, v) -> if (!k.equals("Content-Type", true)) b.header(k, v) }
        b.header("User-Agent", "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36")
        if (cancelled) throw java.io.IOException("đã huỷ")
        if (System.currentTimeMillis() > deadline) throw java.io.IOException("quá hạn dịch")
        val call = client.newCall(b.build())
        calls.add(call)
        try {
            call.execute().use { r ->
                return HttpResp(r.code, r.body?.string() ?: "", r.header("Content-Type") ?: "")
            }
        } finally { calls.remove(call) }
    }
}

/** Dữ liệu glossary / Hán-Việt đóng gói trong assets (sao từ data/ của repo lúc build). */
class AssetData(private val ctx: Context) : DataSource {
    override fun readText(name: String): String? = try {
        ctx.assets.open(name).bufferedReader(Charsets.UTF_8).use { it.readText() }
    } catch (e: Exception) { null }
}
