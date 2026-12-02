package com.vipra.connect.core.model

/**
 * Sealed result type for all repository/use-case operations.
 * Keeps domain layer free of Ktor, Compose, or platform imports.
 */
sealed class Result<out T> {
    data class Success<T>(val data: T) : Result<T>()
    data class Error(val error: AppError) : Result<Nothing>()

    val isSuccess get() = this is Success
    val isError get() = this is Error

    fun getOrNull(): T? = (this as? Success)?.data

    fun <R> map(transform: (T) -> R): Result<R> = when (this) {
        is Success -> Success(transform(data))
        is Error   -> this
    }
}

/**
 * Application-level errors — never expose raw exception messages to the UI.
 * Each error has a stable code for analytics/debugging and a user-safe message.
 */
sealed class AppError(open val correlationId: String? = null) {
    // Auth errors
    data class OtpExpired(override val correlationId: String? = null) : AppError(correlationId)
    data class OtpInvalid(override val correlationId: String? = null) : AppError(correlationId)
    data class OtpRateLimited(override val correlationId: String? = null) : AppError(correlationId)
    data class SessionExpired(override val correlationId: String? = null) : AppError(correlationId)
    data class Unauthorized(override val correlationId: String? = null) : AppError(correlationId)

    // Profile errors
    data class RequiredFieldsMissing(
        val fieldErrors: List<FieldError> = emptyList(),
        override val correlationId: String? = null
    ) : AppError(correlationId)

    data class ProfileAlreadySubmitted(override val correlationId: String? = null) : AppError(correlationId)
    data class ProfileLocked(override val correlationId: String? = null) : AppError(correlationId)

    // Network errors
    data class NoInternet(override val correlationId: String? = null) : AppError(correlationId)
    data class ServerError(val httpStatus: Int? = null, override val correlationId: String? = null) : AppError(correlationId)
    data class Unknown(val message: String = "", override val correlationId: String? = null) : AppError(correlationId)
}

data class FieldError(val field: String, val message: String)

/**
 * Pagination wrapper for list responses.
 */
data class Page<T>(
    val items: List<T>,
    val total: Int,
    val page: Int,
    val pageSize: Int,
    val hasMore: Boolean = (page * pageSize) < total
)
