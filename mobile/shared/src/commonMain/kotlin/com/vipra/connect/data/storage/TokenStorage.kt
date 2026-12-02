package com.vipra.connect.data.storage

/**
 * Platform-agnostic token storage interface.
 * Android: EncryptedSharedPreferences (Jetpack Security)
 * iOS:     Keychain via multiplatform-settings + KeychainSwift (or NSUserDefaults for dev)
 *
 * IMPORTANT SECURITY CONTRACT:
 * - accessToken and refreshToken MUST be stored in encrypted / secure storage
 * - NEVER store tokens in plain SharedPreferences, UserDefaults, or a file
 * - multiplatform-settings-no-arg is used for non-sensitive prefs only
 */
interface TokenStorage {
    /** Persist the full token pair after OTP verify or token refresh */
    fun saveTokens(accessToken: String, refreshToken: String)

    /** Returns the current access token, or null if not logged in */
    fun getAccessToken(): String?

    /** Returns the current refresh token for rotation */
    fun getRefreshToken(): String?

    /** Remove all tokens — called on logout or session expiry */
    fun clearAll()

    /** True if both tokens are present (does NOT validate expiry — server validates that) */
    fun hasSession(): Boolean = getAccessToken() != null && getRefreshToken() != null
}
