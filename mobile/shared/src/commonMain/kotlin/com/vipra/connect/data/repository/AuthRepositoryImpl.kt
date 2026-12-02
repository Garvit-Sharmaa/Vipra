package com.vipra.connect.data.repository

import com.vipra.connect.core.model.AppError
import com.vipra.connect.core.model.FieldError
import com.vipra.connect.core.model.Result
import com.vipra.connect.data.remote.dto.*
import com.vipra.connect.data.remote.parseErrorBody
import com.vipra.connect.data.storage.TokenStorage
import com.vipra.connect.domain.model.AuthTokens
import com.vipra.connect.domain.model.OtpChallenge
import com.vipra.connect.domain.repository.AuthRepository
import io.ktor.client.*
import io.ktor.client.call.*
import io.ktor.client.request.*
import io.ktor.http.*

class AuthRepositoryImpl(
    private val httpClient: HttpClient,
    private val tokenStorage: TokenStorage,
) : AuthRepository {

    override suspend fun requestOtp(countryCode: String, phoneNumber: String): Result<OtpChallenge> =
        safeApiCall {
            val response = httpClient.post("auth/otp/request") {
                setBody(RequestOtpRequest(countryCode, phoneNumber))
            }
            when (response.status) {
                HttpStatusCode.OK -> {
                    val dto: RequestOtpResponse = response.body()
                    Result.Success(OtpChallenge(dto.requestId, dto.expiresInSeconds, dto.resendAfterSeconds))
                }
                HttpStatusCode.TooManyRequests -> Result.Error(AppError.OtpRateLimited(response.parseErrorBody()?.correlationId))
                else -> errorFromResponse(response.status.value, response.parseErrorBody())
            }
        }

    override suspend fun verifyOtp(requestId: String, otp: String): Result<AuthTokens> =
        safeApiCall {
            val response = httpClient.post("auth/otp/verify") {
                setBody(VerifyOtpRequest(requestId, otp))
            }
            when (response.status) {
                HttpStatusCode.OK -> {
                    val dto: AuthTokensResponse = response.body()
                    val tokens = AuthTokens(dto.accessToken, dto.refreshToken, dto.expiresIn, dto.isNewAccount)
                    tokenStorage.saveTokens(dto.accessToken, dto.refreshToken)
                    Result.Success(tokens)
                }
                HttpStatusCode.Unauthorized -> Result.Error(AppError.OtpInvalid(response.parseErrorBody()?.correlationId))
                HttpStatusCode.TooManyRequests -> Result.Error(AppError.OtpRateLimited(response.parseErrorBody()?.correlationId))
                else -> errorFromResponse(response.status.value, response.parseErrorBody())
            }
        }

    override suspend fun refreshToken(refreshToken: String): Result<AuthTokens> =
        safeApiCall {
            val response = httpClient.post("auth/token/refresh") {
                setBody(RefreshTokenRequest(refreshToken))
            }
            when (response.status) {
                HttpStatusCode.OK -> {
                    val dto: AuthTokensResponse = response.body()
                    tokenStorage.saveTokens(dto.accessToken, dto.refreshToken)
                    Result.Success(AuthTokens(dto.accessToken, dto.refreshToken, dto.expiresIn, dto.isNewAccount))
                }
                HttpStatusCode.Unauthorized -> {
                    tokenStorage.clearAll()
                    Result.Error(AppError.SessionExpired())
                }
                else -> errorFromResponse(response.status.value, response.parseErrorBody())
            }
        }

    override suspend fun logout(): Result<Unit> =
        safeApiCall {
            runCatching { httpClient.post("auth/logout") }
            tokenStorage.clearAll()
            Result.Success(Unit)
        }

    override fun isAuthenticated(): Boolean = tokenStorage.hasSession()

    override fun clearSession() = tokenStorage.clearAll()
}

// ─────────────────────────────────────────────────────────────────────────────
// Shared API error handling utilities
// ─────────────────────────────────────────────────────────────────────────────

internal suspend fun <T> safeApiCall(block: suspend () -> Result<T>): Result<T> = runCatching {
    block()
}.getOrElse { throwable ->
    when {
        throwable.message?.contains("Unable to resolve host") == true ||
        throwable.message?.contains("ConnectException") == true ||
        throwable.message?.contains("SocketException") == true ->
            Result.Error(AppError.NoInternet())
        else ->
            Result.Error(AppError.Unknown(throwable.message ?: "Unknown error"))
    }
}

internal fun errorFromResponse(status: Int, error: ApiErrorResponse?): Result<Nothing> {
    val correlationId = error?.correlationId
    return Result.Error(
        when {
            status == 401 -> AppError.Unauthorized(correlationId)
            status == 429 -> AppError.OtpRateLimited(correlationId)
            error?.errorCode == "REQUIRED_FIELDS_MISSING" -> AppError.RequiredFieldsMissing(
                fieldErrors = error.fieldErrors?.map { FieldError(it.field, it.message) } ?: emptyList(),
                correlationId = correlationId
            )
            error?.errorCode == "PROFILE_LOCKED" -> AppError.ProfileLocked(correlationId)
            status in 500..599 -> AppError.ServerError(status, correlationId)
            else -> AppError.Unknown(error?.message ?: "HTTP $status", correlationId)
        }
    )
}
