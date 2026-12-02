package com.vipra.connect.presentation.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.vipra.connect.core.model.AppError
import com.vipra.connect.core.model.Result
import com.vipra.connect.domain.model.OtpChallenge
import com.vipra.connect.domain.repository.AuthRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

// ─────────────────────────────────────────────────────────────────────────────
// UI State
// ─────────────────────────────────────────────────────────────────────────────

sealed class AuthUiState {
    object Idle : AuthUiState()
    object Loading : AuthUiState()
    data class OtpSent(val challenge: OtpChallenge) : AuthUiState()
    data class Authenticated(val isNewAccount: Boolean) : AuthUiState()
    data class Error(val error: AppError) : AuthUiState()
}

// ─────────────────────────────────────────────────────────────────────────────
// ViewModel
// ─────────────────────────────────────────────────────────────────────────────

class AuthViewModel(
    private val authRepository: AuthRepository,
) : ViewModel() {

    private val _uiState = MutableStateFlow<AuthUiState>(AuthUiState.Idle)
    val uiState: StateFlow<AuthUiState> = _uiState.asStateFlow()

    // Input state — kept in ViewModel so it survives config changes
    private val _countryCode = MutableStateFlow("+91")
    val countryCode: StateFlow<String> = _countryCode.asStateFlow()

    private val _phoneNumber = MutableStateFlow("")
    val phoneNumber: StateFlow<String> = _phoneNumber.asStateFlow()

    private val _otp = MutableStateFlow("")
    val otp: StateFlow<String> = _otp.asStateFlow()

    // Preserved across verification error retries so user can re-enter OTP without requesting a new one
    private val _activeChallenge = MutableStateFlow<OtpChallenge?>(null)
    val activeChallenge: StateFlow<OtpChallenge?> = _activeChallenge.asStateFlow()

    fun onCountryCodeChanged(code: String) { _countryCode.value = code }
    fun onPhoneNumberChanged(phone: String) { _phoneNumber.value = phone.filter { it.isDigit() }.take(15) }
    fun onOtpChanged(value: String) { _otp.value = value.filter { it.isDigit() }.take(6) }

    fun requestOtp() {
        val phone = _phoneNumber.value.trim()
        if (phone.isBlank()) return

        _uiState.value = AuthUiState.Loading
        viewModelScope.launch {
            when (val result = authRepository.requestOtp(_countryCode.value, phone)) {
                is Result.Success -> {
                    _activeChallenge.value = result.data
                    _uiState.value = AuthUiState.OtpSent(result.data)
                }
                is Result.Error -> _uiState.value = AuthUiState.Error(result.error)
            }
        }
    }

    fun verifyOtp() {
        val otpValue = _otp.value.trim()
        val challenge = _activeChallenge.value
            ?: (_uiState.value as? AuthUiState.OtpSent)?.challenge
            ?: return
        if (otpValue.length < 6) return

        _uiState.value = AuthUiState.Loading
        viewModelScope.launch {
            when (val result = authRepository.verifyOtp(challenge.requestId, otpValue)) {
                is Result.Success -> {
                    _activeChallenge.value = null
                    _otp.value = ""
                    _uiState.value = AuthUiState.Authenticated(result.data.isNewAccount)
                }
                is Result.Error -> _uiState.value = AuthUiState.Error(result.error)
            }
        }
    }

    fun resendOtp() {
        _otp.value = ""
        requestOtp()
    }

    fun logout(onComplete: () -> Unit = {}) {
        viewModelScope.launch {
            authRepository.logout()
            authRepository.clearSession()
            _activeChallenge.value = null
            _otp.value = ""
            _phoneNumber.value = ""
            _uiState.value = AuthUiState.Idle
            onComplete()
        }
    }

    fun resetToIdle() {
        _uiState.value = AuthUiState.Idle
        _activeChallenge.value = null
        _otp.value = ""
    }

    /** Called at app start — checks if a stored session exists */
    fun checkExistingSession(): Boolean = authRepository.isAuthenticated()
}
