package com.vipra.connect.android

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.ui.graphics.Color
import com.vipra.connect.domain.repository.AttributionRepository
import com.vipra.connect.domain.repository.AuthRepository
import com.vipra.connect.presentation.navigation.AppNavGraph
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import org.koin.android.ext.android.inject

class MainActivity : ComponentActivity() {
    private val authRepository: AuthRepository by inject()
    private val attributionRepository: AttributionRepository by inject()
    private val activityScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        handleDeepLink(intent)

        val isAuthenticated = authRepository.isAuthenticated()

        setContent {
            MaterialTheme(
                colorScheme = darkColorScheme(
                    primary    = Color(0xFF7C3AED),
                    secondary  = Color(0xFFF97316),
                    background = Color(0xFF0F0A1E),
                    surface    = Color(0xFF1A1033),
                )
            ) {
                AppNavGraph(isAuthenticated = isAuthenticated)
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleDeepLink(intent)
    }

    /**
     * Parses QR / deep-link registration attribution URLs:
     *   vipra://register?code=VIPRA_LAUNCH&source=QR
     *   https://join.vipraconnect.in/register?code=VIPRA_LAUNCH&source=WhatsApp
     */
    private fun handleDeepLink(intent: Intent?) {
        val uri = intent?.data ?: return
        val code = uri.getQueryParameter("code")?.trim()?.takeIf { it.isNotEmpty() } ?: return
        val source = uri.getQueryParameter("source")?.trim()?.ifEmpty { "QR" } ?: "QR"

        // Persist pending attribution so post-auth registration can also pick it up
        getSharedPreferences("vipra_attribution", MODE_PRIVATE)
            .edit()
            .putString("pending_campaign_code", code)
            .putString("pending_campaign_source", source)
            .apply()

        if (authRepository.isAuthenticated()) {
            activityScope.launch {
                attributionRepository.resolveAttribution(code, source)
            }
        }
    }
}
