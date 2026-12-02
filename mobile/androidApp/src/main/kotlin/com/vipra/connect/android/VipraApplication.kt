package com.vipra.connect.android

import android.app.Application
import com.vipra.connect.data.storage.AndroidKeystoreTokenStorage
import com.vipra.connect.data.storage.TokenStorage
import com.vipra.connect.di.sharedModules
import org.koin.android.ext.koin.androidContext
import org.koin.core.context.startKoin
import org.koin.dsl.module

class VipraApplication : Application() {
    override fun onCreate() {
        super.onCreate()

        // Override default InMemoryTokenStorage with AES-GCM AndroidKeyStore storage
        val androidSecurityModule = module {
            single<TokenStorage> { AndroidKeystoreTokenStorage(androidContext()) }
        }

        startKoin {
            androidContext(this@VipraApplication)
            allowOverride(true)
            modules(
                sharedModules(
                    baseUrl = BuildConfig.API_BASE_URL,
                    enableLogging = BuildConfig.ENABLE_LOGGING,
                ) + androidSecurityModule
            )
        }
    }
}
