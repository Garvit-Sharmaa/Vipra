package com.vipra.connect.presentation.screen

import androidx.compose.animation.*
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.vipra.connect.core.model.AppError
import com.vipra.connect.presentation.viewmodel.AuthUiState
import com.vipra.connect.presentation.viewmodel.AuthViewModel

// ─── VIPRA Design Tokens ──────────────────────────────────────────────────────
private val VipraDeepPurple = Color(0xFF4C1D95)
private val VipraPurple     = Color(0xFF7C3AED)
private val VipraOrange     = Color(0xFFF97316)
private val VipraBackground = Color(0xFF0F0A1E)
private val VipraCard       = Color(0xFF1A1033)
private val VipraTextPrimary   = Color(0xFFFFFFFF)
private val VipraTextSecondary = Color(0xFFB4A8CC)
private val VipraError      = Color(0xFFEF4444)

// ─────────────────────────────────────────────────────────────────────────────
// Phone Entry Screen
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun PhoneEntryScreen(
    viewModel: AuthViewModel,
    onOtpSent: () -> Unit,
) {
    val uiState by viewModel.uiState.collectAsState()
    val phoneNumber by viewModel.phoneNumber.collectAsState()

    LaunchedEffect(uiState) {
        if (uiState is AuthUiState.OtpSent) onOtpSent()
    }

    VipraScaffold {
        Column(
            modifier = Modifier.fillMaxSize().padding(24.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            // Brand
            VipraLogo()
            Spacer(Modifier.height(48.dp))

            // Card
            VipraCard {
                Column(Modifier.padding(24.dp)) {
                    Text(
                        "Enter your mobile number",
                        color = VipraTextPrimary,
                        fontSize = 20.sp,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        "We'll send a 6-digit OTP to verify your identity",
                        color = VipraTextSecondary,
                        fontSize = 14.sp,
                        modifier = Modifier.padding(top = 4.dp, bottom = 24.dp),
                    )

                    // Phone field
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        // Country code chip
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = VipraPurple.copy(alpha = 0.2f),
                            modifier = Modifier.height(56.dp),
                        ) {
                            Box(Modifier.padding(horizontal = 16.dp), contentAlignment = Alignment.Center) {
                                Text("+91", color = VipraPurple, fontWeight = FontWeight.SemiBold)
                            }
                        }
                        OutlinedTextField(
                            value = phoneNumber,
                            onValueChange = viewModel::onPhoneNumberChanged,
                            modifier = Modifier.weight(1f),
                            placeholder = { Text("9876543210", color = VipraTextSecondary.copy(alpha = 0.5f)) },
                            keyboardOptions = KeyboardOptions(
                                keyboardType = KeyboardType.Phone,
                                imeAction = ImeAction.Done,
                            ),
                            keyboardActions = KeyboardActions(onDone = { viewModel.requestOtp() }),
                            singleLine = true,
                            shape = RoundedCornerShape(12.dp),
                            colors = vipraTextFieldColors(),
                        )
                    }

                    Spacer(Modifier.height(16.dp))

                    // Error
                    AnimatedVisibility(uiState is AuthUiState.Error) {
                        val err = (uiState as? AuthUiState.Error)?.error
                        Text(
                            err?.toUserMessage() ?: "",
                            color = VipraError,
                            fontSize = 13.sp,
                            modifier = Modifier.padding(bottom = 8.dp),
                        )
                    }

                    // CTA
                    VipraButton(
                        label = if (uiState is AuthUiState.Loading) "Sending…" else "Send OTP",
                        enabled = phoneNumber.length >= 10 && uiState !is AuthUiState.Loading,
                        loading = uiState is AuthUiState.Loading,
                        onClick = viewModel::requestOtp,
                    )
                }
            }
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// OTP Verify Screen
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun OtpVerifyScreen(
    viewModel: AuthViewModel,
    onAuthenticated: (isNew: Boolean) -> Unit,
    onBack: () -> Unit,
) {
    val uiState by viewModel.uiState.collectAsState()
    val otp by viewModel.otp.collectAsState()
    val phone by viewModel.phoneNumber.collectAsState()
    val challenge = (uiState as? AuthUiState.OtpSent)
        ?: ((uiState as? AuthUiState.Loading)?.let { null })
        ?: ((uiState as? AuthUiState.Error)?.let { null })

    LaunchedEffect(uiState) {
        if (uiState is AuthUiState.Authenticated) {
            onAuthenticated((uiState as AuthUiState.Authenticated).isNewAccount)
        }
    }

    VipraScaffold {
        Column(
            modifier = Modifier.fillMaxSize().padding(24.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            VipraLogo()
            Spacer(Modifier.height(48.dp))

            VipraCard {
                Column(Modifier.padding(24.dp)) {
                    Text("Verify your number", color = VipraTextPrimary, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    Text(
                        "Enter the 6-digit code sent to +91 $phone",
                        color = VipraTextSecondary,
                        fontSize = 14.sp,
                        modifier = Modifier.padding(top = 4.dp, bottom = 24.dp),
                    )

                    // OTP field
                    OutlinedTextField(
                        value = otp,
                        onValueChange = viewModel::onOtpChanged,
                        modifier = Modifier.fillMaxWidth(),
                        placeholder = { Text("000000", color = VipraTextSecondary.copy(alpha = 0.4f), modifier = Modifier.fillMaxWidth(), textAlign = TextAlign.Center) },
                        textStyle = LocalTextStyle.current.copy(textAlign = TextAlign.Center, fontSize = 28.sp, letterSpacing = 8.sp),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword, imeAction = ImeAction.Done),
                        keyboardActions = KeyboardActions(onDone = { if (otp.length == 6) viewModel.verifyOtp() }),
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        colors = vipraTextFieldColors(),
                    )

                    Spacer(Modifier.height(16.dp))

                    AnimatedVisibility(uiState is AuthUiState.Error) {
                        Text(
                            (uiState as? AuthUiState.Error)?.error?.toUserMessage() ?: "",
                            color = VipraError, fontSize = 13.sp,
                            modifier = Modifier.padding(bottom = 8.dp),
                        )
                    }

                    VipraButton(
                        label = if (uiState is AuthUiState.Loading) "Verifying…" else "Verify & Continue",
                        enabled = otp.length == 6 && uiState !is AuthUiState.Loading,
                        loading = uiState is AuthUiState.Loading,
                        onClick = viewModel::verifyOtp,
                    )

                    Spacer(Modifier.height(12.dp))

                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        TextButton(onClick = onBack) {
                            Text("← Change number", color = VipraPurple, fontSize = 13.sp)
                        }
                        TextButton(onClick = viewModel::resendOtp) {
                            Text("Resend OTP", color = VipraPurple, fontSize = 13.sp)
                        }
                    }
                }
            }
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Shared Design Components
// ─────────────────────────────────────────────────────────────────────────────

@Composable
private fun VipraScaffold(content: @Composable BoxScope.() -> Unit) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Brush.verticalGradient(listOf(VipraBackground, Color(0xFF1A0B2E)))),
        content = content,
    )
}

@Composable
private fun VipraCard(content: @Composable () -> Unit) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        color = VipraCard,
        shadowElevation = 8.dp,
        content = content,
    )
}

@Composable
fun VipraLogo(modifier: Modifier = Modifier) {
    Column(modifier = modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        Surface(
            modifier = Modifier.size(72.dp),
            shape = RoundedCornerShape(20.dp),
            color = Color.Transparent,
        ) {
            Box(
                Modifier
                    .fillMaxSize()
                    .background(Brush.linearGradient(listOf(VipraPurple, VipraOrange))),
                contentAlignment = Alignment.Center,
            ) {
                Text("V", color = Color.White, fontSize = 36.sp, fontWeight = FontWeight.Black)
            }
        }
        Spacer(Modifier.height(12.dp))
        Text("VIPRA Connect", color = VipraTextPrimary, fontSize = 22.sp, fontWeight = FontWeight.Bold)
        Text("Member Registry", color = VipraTextSecondary, fontSize = 13.sp)
    }
}

@Composable
fun VipraButton(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
) {
    Button(
        onClick = onClick,
        modifier = modifier.fillMaxWidth().height(52.dp),
        enabled = enabled && !loading,
        shape = RoundedCornerShape(14.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = VipraPurple,
            disabledContainerColor = VipraPurple.copy(alpha = 0.4f),
        ),
    ) {
        if (loading) {
            CircularProgressIndicator(Modifier.size(20.dp), color = Color.White, strokeWidth = 2.dp)
        } else {
            Text(label, fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
        }
    }
}

@Composable
private fun vipraTextFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = VipraPurple,
    unfocusedBorderColor = VipraTextSecondary.copy(alpha = 0.3f),
    focusedTextColor = VipraTextPrimary,
    unfocusedTextColor = VipraTextPrimary,
    cursorColor = VipraPurple,
    focusedContainerColor = VipraCard,
    unfocusedContainerColor = VipraCard,
)

// ─────────────────────────────────────────────────────────────────────────────
// Error → User message mapping (never expose raw exceptions to UI)
// ─────────────────────────────────────────────────────────────────────────────

fun AppError.toUserMessage(): String = when (this) {
    is AppError.OtpInvalid       -> "Incorrect code. Please check and try again."
    is AppError.OtpExpired       -> "The code has expired. Please request a new one."
    is AppError.OtpRateLimited   -> "Too many requests. Please wait a moment before trying again."
    is AppError.SessionExpired   -> "Your session has expired. Please sign in again."
    is AppError.NoInternet       -> "No internet connection. Please check your network."
    is AppError.ServerError      -> "Something went wrong on our end. Please try again shortly."
    is AppError.ProfileLocked    -> "Your profile is locked for editing right now."
    is AppError.RequiredFieldsMissing -> "Please complete all required fields before continuing."
    is AppError.ProfileAlreadySubmitted -> "Your profile has already been submitted."
    else                         -> "Something went wrong. Please try again."
}
