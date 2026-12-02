package com.vipra.connect.data.storage

import com.russhwolf.settings.Settings

/**
 * Development-only token storage using multiplatform-settings.
 * NOT secure for production — replace with EncryptedSharedPreferences (Android)
 * or Keychain (iOS) before shipping.
 *
 * This class is provided so the app can run locally without platform setup.
 */
class InMemoryTokenStorage(private val settings: Settings) : TokenStorage {
    companion object {
        private const val KEY_ACCESS  = "access_token"
        private const val KEY_REFRESH = "refresh_token"
    }

    override fun saveTokens(accessToken: String, refreshToken: String) {
        settings.putString(KEY_ACCESS, accessToken)
        settings.putString(KEY_REFRESH, refreshToken)
    }

    override fun getAccessToken(): String? =
        settings.getStringOrNull(KEY_ACCESS)

    override fun getRefreshToken(): String? =
        settings.getStringOrNull(KEY_REFRESH)

    override fun clearAll() {
        settings.remove(KEY_ACCESS)
        settings.remove(KEY_REFRESH)
    }
}
