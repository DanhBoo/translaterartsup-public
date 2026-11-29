package com.translaterartsup.core

import java.io.File

/** Đọc glossary / Hán-Việt thật từ data/ của repo (app/ -> ../../data). */
class RepoData : DataSource {
    private val dir = File("../../data").absoluteFile
    override fun readText(name: String): String? = File(dir, name).takeIf { it.exists() }?.readText(Charsets.UTF_8)
}

class FakeHttp(private val handler: (String, String, String?) -> HttpResp) : Http {
    val calls = ArrayList<Triple<String, String, String?>>()
    override fun send(method: String, url: String, headers: Map<String, String>, body: String?): HttpResp {
        calls.add(Triple(method, url, body))
        return handler(method, url, body)
    }
}

fun googleJson(vararg parts: String) =
    "[[" + parts.joinToString(",") { "[\"$it\",\"src\",null,null,1]" } + "],null,\"auto\"]"
