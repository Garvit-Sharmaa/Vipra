package com.vipra.connect

import androidx.compose.ui.window.ComposeUIViewController
import com.vipra.connect.data.storage.KeychainTokenStorage
import com.vipra.connect.data.storage.TokenStorage
import com.vipra.connect.di.sharedModules
import com.vipra.connect.presentation.navigation.AppNavGraph
import org.koin.core.context.startKoin
import org.koin.dsl.module
import platform.UIKit.UIViewController

private var koinStarted = false

fun MainViewController(): UIViewController {
    if (!koinStarted) {
        val iosModule = module {
            single<TokenStorage> { KeychainTokenStorage() }
        }
        startKoin {
            modules(sharedModules(baseUrl = "https://api.vipraconnect.in/api/v1", enableLogging = false) + iosModule)
        }
        koinStarted = true
    }

    return ComposeUIViewController {
        AppNavGraph(isAuthenticated = false)
    }
}
