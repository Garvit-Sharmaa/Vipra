package com.vipra.connect.presentation.navigation

import androidx.navigation.NavHostController

/**
 * Type-safe navigation routes for the VIPRA Connect mobile app.
 *
 * Phase 1 screens: REGISTER → VERIFY → PROFILE (multi-step) → STATUS
 * Explicitly NOT included: job portal, matrimonial, marketplace, social
 */
sealed class Screen(val route: String) {
    // Auth
    object PhoneEntry : Screen("auth/phone")
    object OtpVerify  : Screen("auth/otp")

    // Main (post-auth)
    object Home       : Screen("home")

    // Registration (multi-step)
    object RegIdentity    : Screen("register/identity")
    object RegLocation    : Screen("register/location")
    object RegDemographics: Screen("register/demographics")
    object RegCommunity   : Screen("register/community")
    object RegEducation   : Screen("register/education")
    object RegProfessional: Screen("register/professional")
    object RegExperience  : Screen("register/experience")
    object RegConsent     : Screen("register/consent")
    object RegSuccess     : Screen("register/success")

    // Profile management
    object ProfileView    : Screen("profile")
    object ProfileEdit    : Screen("profile/edit")
    object StatusHistory  : Screen("profile/status-history")
    object Preferences    : Screen("profile/preferences")
}

// Ordered list of registration steps — drives progress indicator
val REGISTRATION_STEPS = listOf(
    Screen.RegIdentity,
    Screen.RegLocation,
    Screen.RegDemographics,
    Screen.RegCommunity,
    Screen.RegEducation,
    Screen.RegProfessional,
    Screen.RegExperience,
    Screen.RegConsent,
)

fun NavHostController.stepIndex(screen: Screen): Int = REGISTRATION_STEPS.indexOfFirst { it.route == screen.route }
