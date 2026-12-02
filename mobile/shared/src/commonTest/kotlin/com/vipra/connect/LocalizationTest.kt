package com.vipra.connect

import com.vipra.connect.core.localization.AppLanguage
import com.vipra.connect.core.localization.Strings
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class LocalizationTest {
    @Test
    fun englishAndHindiStringsArePopulated() {
        val en = Strings.forLanguage(AppLanguage.EN)
        val hi = Strings.forLanguage(AppLanguage.HI)

        assertEquals("VIPRA Connect", en.appTitle)
        assertTrue(hi.appTitle.isNotBlank())
        assertTrue(en.statusVerified.isNotBlank())
        assertTrue(hi.statusVerified.isNotBlank())
    }
}
