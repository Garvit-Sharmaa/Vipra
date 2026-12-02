package com.vipra.connect.presentation.navigation

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.vipra.connect.presentation.screen.*
import com.vipra.connect.presentation.viewmodel.AuthViewModel
import com.vipra.connect.presentation.viewmodel.MasterDataViewModel
import com.vipra.connect.presentation.viewmodel.ProfileViewModel
import org.koin.compose.koinInject

@Composable
fun AppNavGraph(isAuthenticated: Boolean) {
    val navController = rememberNavController()
    val startDestination = if (isAuthenticated) Screen.Home.route else Screen.PhoneEntry.route

    val authViewModel: AuthViewModel = koinInject()
    val profileViewModel: ProfileViewModel = koinInject()
    val masterDataViewModel: MasterDataViewModel = koinInject()

    LaunchedEffect(Unit) {
        masterDataViewModel.preloadAll()
    }

    NavHost(navController = navController, startDestination = startDestination) {

        // ── Auth ──────────────────────────────────────────────────────────────
        composable(Screen.PhoneEntry.route) {
            PhoneEntryScreen(
                viewModel = authViewModel,
                onOtpSent = { navController.navigate(Screen.OtpVerify.route) },
            )
        }

        composable(Screen.OtpVerify.route) {
            OtpVerifyScreen(
                viewModel = authViewModel,
                onAuthenticated = { isNew ->
                    profileViewModel.loadProfile()
                    if (isNew) {
                        navController.navigate(Screen.RegIdentity.route) {
                            popUpTo(Screen.PhoneEntry.route) { inclusive = true }
                        }
                    } else {
                        navController.navigate(Screen.Home.route) {
                            popUpTo(Screen.PhoneEntry.route) { inclusive = true }
                        }
                    }
                },
                onBack = { navController.popBackStack() },
            )
        }

        // ── Home / Profile ────────────────────────────────────────────────────
        composable(Screen.Home.route) {
            HomeScreen(
                profileViewModel = profileViewModel,
                onEditProfile = { navController.navigate(Screen.ProfileEdit.route) },
                onViewHistory = { navController.navigate(Screen.StatusHistory.route) },
                onPreferences = { navController.navigate(Screen.Preferences.route) },
                onStartRegistration = { navController.navigate(Screen.RegIdentity.route) },
            )
        }

        // ── Registration steps ────────────────────────────────────────────────
        composable(Screen.RegIdentity.route) {
            RegIdentityScreen(
                profileViewModel = profileViewModel,
                onNext = { navController.navigate(Screen.RegLocation.route) },
                onBack = { navController.popBackStack() },
            )
        }

        composable(Screen.RegLocation.route) {
            RegLocationScreen(
                profileViewModel = profileViewModel,
                masterDataViewModel = masterDataViewModel,
                onNext = { navController.navigate(Screen.RegDemographics.route) },
                onBack = { navController.popBackStack() },
            )
        }

        composable(Screen.RegDemographics.route) {
            RegDemographicsScreen(
                profileViewModel = profileViewModel,
                onNext = { navController.navigate(Screen.RegCommunity.route) },
                onBack = { navController.popBackStack() },
            )
        }

        composable(Screen.RegCommunity.route) {
            RegCommunityScreen(
                profileViewModel = profileViewModel,
                masterDataViewModel = masterDataViewModel,
                onNext = { navController.navigate(Screen.RegEducation.route) },
                onBack = { navController.popBackStack() },
            )
        }

        composable(Screen.RegEducation.route) {
            RegEducationScreen(
                profileViewModel = profileViewModel,
                masterDataViewModel = masterDataViewModel,
                onNext = { navController.navigate(Screen.RegProfessional.route) },
                onBack = { navController.popBackStack() },
            )
        }

        composable(Screen.RegProfessional.route) {
            RegProfessionalScreen(
                profileViewModel = profileViewModel,
                masterDataViewModel = masterDataViewModel,
                onNext = { navController.navigate(Screen.RegExperience.route) },
                onBack = { navController.popBackStack() },
            )
        }

        composable(Screen.RegExperience.route) {
            RegExperienceScreen(
                profileViewModel = profileViewModel,
                onNext = { navController.navigate(Screen.RegConsent.route) },
                onBack = { navController.popBackStack() },
            )
        }

        composable(Screen.RegConsent.route) {
            RegConsentScreen(
                profileViewModel = profileViewModel,
                onSubmitSuccess = {
                    navController.navigate(Screen.RegSuccess.route) {
                        popUpTo(Screen.RegIdentity.route) { inclusive = true }
                    }
                },
                onBack = { navController.popBackStack() },
            )
        }

        composable(Screen.RegSuccess.route) {
            RegSuccessScreen(
                profileViewModel = profileViewModel,
                onDone = {
                    navController.navigate(Screen.Home.route) {
                        popUpTo(Screen.RegSuccess.route) { inclusive = true }
                    }
                },
            )
        }

        // ── Profile management ────────────────────────────────────────────────
        composable(Screen.ProfileEdit.route) {
            ProfileEditScreen(
                profileViewModel = profileViewModel,
                onBack = { navController.popBackStack() },
            )
        }

        composable(Screen.StatusHistory.route) {
            StatusHistoryScreen(
                profileViewModel = profileViewModel,
                onBack = { navController.popBackStack() },
            )
        }

        composable(Screen.Preferences.route) {
            PreferencesScreen(
                profileViewModel = profileViewModel,
                onBack = { navController.popBackStack() },
                onLogout = {
                    authViewModel.logout {
                        navController.navigate(Screen.PhoneEntry.route) {
                            popUpTo(0) { inclusive = true }
                        }
                    }
                },
            )
        }
    }
}
