package com.translaterartsup.core

data class HttpResp(val status: Int, val text: String, val contentType: String = "")

/** Lớp mạng tối giản để test được bằng bản giả. */
interface Http {
    fun send(method: String, url: String, headers: Map<String, String>, body: String?): HttpResp
}

/** Nguồn dữ liệu (glossary, Hán-Việt): assets trên Android, thư mục data/ trong test. */
interface DataSource {
    fun readText(name: String): String?
}

class TranslateException(msg: String) : Exception(msg)
