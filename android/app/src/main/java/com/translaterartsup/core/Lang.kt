package com.translaterartsup.core

/** Nhận diện ngôn ngữ (port app/langs.detect_lang / userscript detectLang). */
object Lang {
    fun isHan(c: Int) = c in 0x3400..0x4DBF || c in 0x4E00..0x9FFF || c in 0xF900..0xFAFF
    fun isKana(c: Int) = c in 0x3040..0x309F || c in 0x30A0..0x30FF || c in 0x31F0..0x31FF || c in 0xFF66..0xFF9D
    fun isHangul(c: Int) = c in 0xAC00..0xD7AF || c in 0x1100..0x11FF || c in 0x3130..0x318F
    fun isLatin(c: Int) = c in 0x41..0x5A || c in 0x61..0x7A || c in 0xC0..0x24F || c in 0x1E00..0x1EFF

    private const val VI_ONLY =
        "ăắằẳẵặấầẩẫậđếềểễệốồổỗộơớờởỡợưứừửữựạảẹẻẽịỉĩọỏụủũỵỷỹỳĂẮẰẲẴẶẤẦẨẪẬĐẾỀỂỄỆỐỒỔỖỘƠỚỜỞỠỢƯỨỪỬỮỰẠẢẸẺẼỊỈĨỌỎỤỦŨỴỶỸỲ"

    fun count(s: String, f: (Int) -> Boolean): Int {
        var n = 0
        var i = 0
        while (i < s.length) {
            val cp = s.codePointAt(i)
            if (f(cp)) n++
            i += Character.charCount(cp)
        }
        return n
    }

    fun detect(text: String): String {
        val s = text.take(3000)
        val kana = count(s, ::isKana)
        val hangul = count(s, ::isHangul)
        val han = count(s, ::isHan)
        val latin = count(s, ::isLatin)
        if (kana > 0 && kana * 10 >= kana + han) return "ja"
        if (hangul > 0 && hangul >= kana && hangul * 2 >= han) return "ko"
        if (han > 0 && han * 3 >= latin) return "zh"
        if (kana > 0) return "ja"
        val vi = s.count { VI_ONLY.indexOf(it) >= 0 }
        if (vi > 0 && vi * 50 >= latin) return "vi"
        return "en"
    }
}
