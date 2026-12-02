package com.vipra.connect.data.storage

import kotlinx.cinterop.ExperimentalForeignApi
import kotlinx.cinterop.alloc
import kotlinx.cinterop.memScoped
import kotlinx.cinterop.ptr
import kotlinx.cinterop.value
import platform.CoreFoundation.CFDictionaryAddValue
import platform.CoreFoundation.CFDictionaryCreateMutable
import platform.CoreFoundation.CFTypeRefVar
import platform.CoreFoundation.kCFBooleanTrue
import platform.Foundation.CFBridgingRelease
import platform.Foundation.CFBridgingRetain
import platform.Foundation.NSData
import platform.Foundation.NSString
import platform.Foundation.NSUTF8StringEncoding
import platform.Foundation.create
import platform.Foundation.dataUsingEncoding
import platform.Security.SecItemAdd
import platform.Security.SecItemCopyMatching
import platform.Security.SecItemDelete
import platform.Security.errSecSuccess
import platform.Security.kSecAttrAccessible
import platform.Security.kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
import platform.Security.kSecAttrAccount
import platform.Security.kSecAttrService
import platform.Security.kSecClass
import platform.Security.kSecClassGenericPassword
import platform.Security.kSecMatchLimit
import platform.Security.kSecMatchLimitOne
import platform.Security.kSecReturnData
import platform.Security.kSecValueData

/**
 * Apple Keychain-backed TokenStorage for iOS.
 */
@OptIn(ExperimentalForeignApi::class)
class KeychainTokenStorage(
    private val service: String = "com.vipra.connect.tokens",
) : TokenStorage {

    private var cachedAccessToken: String? = null

    override fun saveTokens(accessToken: String, refreshToken: String) {
        cachedAccessToken = accessToken
        writeKeychain(KEY_REFRESH, refreshToken)
    }

    override fun getAccessToken(): String? = cachedAccessToken

    override fun getRefreshToken(): String? = readKeychain(KEY_REFRESH)

    override fun clearAll() {
        cachedAccessToken = null
        deleteKeychain(KEY_REFRESH)
    }

    private fun writeKeychain(account: String, value: String) {
        deleteKeychain(account)
        val data = (value as NSString).dataUsingEncoding(NSUTF8StringEncoding) ?: return
        val query = CFDictionaryCreateMutable(null, 5, null, null)
        CFDictionaryAddValue(query, kSecClass, kSecClassGenericPassword)
        CFDictionaryAddValue(query, kSecAttrService, CFBridgingRetain(service))
        CFDictionaryAddValue(query, kSecAttrAccount, CFBridgingRetain(account))
        CFDictionaryAddValue(query, kSecAttrAccessible, kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly)
        CFDictionaryAddValue(query, kSecValueData, CFBridgingRetain(data))
        SecItemAdd(query, null)
    }

    private fun readKeychain(account: String): String? = memScoped {
        val query = CFDictionaryCreateMutable(null, 5, null, null)
        CFDictionaryAddValue(query, kSecClass, kSecClassGenericPassword)
        CFDictionaryAddValue(query, kSecAttrService, CFBridgingRetain(service))
        CFDictionaryAddValue(query, kSecAttrAccount, CFBridgingRetain(account))
        CFDictionaryAddValue(query, kSecReturnData, kCFBooleanTrue)
        CFDictionaryAddValue(query, kSecMatchLimit, kSecMatchLimitOne)

        val result = alloc<CFTypeRefVar>()
        val status = SecItemCopyMatching(query, result.ptr)
        if (status != errSecSuccess) return null

        val data = CFBridgingRelease(result.value) as? NSData ?: return null
        NSString.create(data = data, encoding = NSUTF8StringEncoding) as? String
    }

    private fun deleteKeychain(account: String) {
        val query = CFDictionaryCreateMutable(null, 3, null, null)
        CFDictionaryAddValue(query, kSecClass, kSecClassGenericPassword)
        CFDictionaryAddValue(query, kSecAttrService, CFBridgingRetain(service))
        CFDictionaryAddValue(query, kSecAttrAccount, CFBridgingRetain(account))
        SecItemDelete(query)
    }

    companion object {
        private const val KEY_REFRESH = "vipra_refresh_token"
    }
}
