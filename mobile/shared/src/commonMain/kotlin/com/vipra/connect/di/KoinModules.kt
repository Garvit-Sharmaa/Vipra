package com.vipra.connect.di

import com.russhwolf.settings.Settings
import com.vipra.connect.data.remote.createHttpClient
import com.vipra.connect.data.repository.*
import com.vipra.connect.data.storage.InMemoryTokenStorage
import com.vipra.connect.data.storage.TokenStorage
import com.vipra.connect.domain.repository.*
import com.vipra.connect.presentation.viewmodel.*
import org.koin.core.module.dsl.viewModelOf
import org.koin.dsl.module

/**
 * Koin DI modules for the shared KMP layer.
 * Platform-specific modules (Android/iOS) extend these by providing
 * platform-native implementations (e.g., EncryptedSharedPreferences on Android).
 *
 * Usage in Android Application class:
 *   startKoin { modules(sharedModules + androidModule) }
 */

fun sharedModules(
    baseUrl: String,
    enableLogging: Boolean = false,
) = listOf(
    storageModule,
    networkModule(baseUrl, enableLogging),
    repositoryModule,
    viewModelModule,
)

// ─── Storage ─────────────────────────────────────────────────────────────────

val storageModule = module {
    single<Settings> { Settings() }    // multiplatform-settings no-arg factory
    single<TokenStorage> { InMemoryTokenStorage(get()) }  // override per platform in prod
}

// ─── Network ─────────────────────────────────────────────────────────────────

fun networkModule(baseUrl: String, enableLogging: Boolean) = module {
    single {
        createHttpClient(
            baseUrl = baseUrl,
            tokenStorage = get(),
            enableLogging = enableLogging,
        )
    }
}

// ─── Repositories ─────────────────────────────────────────────────────────────

val repositoryModule = module {
    single<AuthRepository>       { AuthRepositoryImpl(get(), get()) }
    single<MemberRepository>     { MemberRepositoryImpl(get()) }
    single<MasterDataRepository> { MasterDataRepositoryImpl(get()) }
    single<AttributionRepository>{ AttributionRepositoryImpl(get()) }
}

// ─── ViewModels ───────────────────────────────────────────────────────────────

val viewModelModule = module {
    viewModelOf(::AuthViewModel)
    viewModelOf(::ProfileViewModel)
    viewModelOf(::MasterDataViewModel)
}
