package com.vipra.connect.data.remote

import com.vipra.connect.data.remote.dto.ApiErrorResponse
import com.vipra.connect.data.remote.dto.AuthTokensResponse
import com.vipra.connect.data.remote.dto.RefreshTokenRequest
import com.vipra.connect.data.storage.TokenStorage
import io.ktor.client.*
import io.ktor.client.call.*
import io.ktor.client.plugins.*
import io.ktor.client.plugins.contentnegotiation.*
import io.ktor.client.plugins.logging.*
import io.ktor.client.request.*
import io.ktor.client.statement.*
import io.ktor.http.*
import io.ktor.serialization.kotlinx.json.*
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.json.Json

/**
 * Base URL is injected per build variant — never hardcoded in business logic.
 * Dev → http://localhost:3000/api/v1
 * Staging → https://staging-api.vipraconnect.in/api/v1
 * Prod → https://api.vipra.org/api/v1
 *
 * Includes single-flight automatic 401 token refresh & request retry via Ktor HttpSend.
 */
fun createHttpClient(
    baseUrl: String,
    tokenStorage: TokenStorage,
    enableLogging: Boolean = false
): HttpClient {
    val jsonConfig = Json {
        ignoreUnknownKeys = true   // future-proof against API additions
        isLenient = true
        encodeDefaults = false     // don't send null fields
    }

    val refreshMutex = Mutex()
    val normalizedBase = baseUrl.trimEnd('/')

    // Dedicated lightweight client for refresh calls so interceptors never recurse
    val refreshClient = HttpClient {
        install(ContentNegotiation) { json(jsonConfig) }
        install(HttpTimeout) {
            requestTimeoutMillis = 15_000
            connectTimeoutMillis = 10_000
            socketTimeoutMillis  = 15_000
        }
    }

    val client = HttpClient {
        // ── JSON serialization ────────────────────────────────────────────────
        install(ContentNegotiation) {
            json(jsonConfig)
        }

        // ── Logging (DEV only — NEVER in prod; OTPs/tokens must not be logged) ─
        if (enableLogging) {
            install(Logging) {
                logger = object : Logger {
                    override fun log(message: String) {
                        co.touchlab.kermit.Logger.d("Ktor", null, message)
                    }
                }
                level = LogLevel.INFO   // INFO = headers + status, no body (avoids token leaks)
            }
        }

        // ── Default request settings ──────────────────────────────────────────
        defaultRequest {
            url("$normalizedBase/")
            contentType(ContentType.Application.Json)
            accept(ContentType.Application.Json)

            // Attach Bearer token if available — anonymous endpoints work without it
            val token = tokenStorage.getAccessToken()
            if (!token.isNullOrBlank()) {
                header(HttpHeaders.Authorization, "Bearer $token")
            }
        }

        // ── Request timeout ───────────────────────────────────────────────────
        install(HttpTimeout) {
            requestTimeoutMillis = 30_000
            connectTimeoutMillis = 15_000
            socketTimeoutMillis  = 30_000
        }
    }

    // ── Single-flight 401 Token Refresh Interceptor ───────────────────────────
    client.plugin(HttpSend).intercept { request ->
        val originalToken = tokenStorage.getAccessToken()
        val originalCall = execute(request)

        val path = request.url.encodedPath
        val isAuthRoute = path.contains("/auth/otp/") || path.contains("/auth/token/refresh")

        if (originalCall.response.status != HttpStatusCode.Unauthorized || isAuthRoute) {
            return@intercept originalCall
        }

        val freshToken: String? = refreshMutex.withLock {
            // Another coroutine may have already rotated the token while we waited
            val latestToken = tokenStorage.getAccessToken()
            if (!latestToken.isNullOrBlank() && latestToken != originalToken) {
                latestToken
            } else {
                val refreshToken = tokenStorage.getRefreshToken()
                if (refreshToken.isNullOrBlank()) {
                    tokenStorage.clearAll()
                    null
                } else {
                    runCatching {
                        val refreshResp = refreshClient.post("$normalizedBase/auth/token/refresh") {
                            contentType(ContentType.Application.Json)
                            setBody(RefreshTokenRequest(refreshToken))
                        }
                        if (refreshResp.status.isSuccess()) {
                            val tokens = refreshResp.body<AuthTokensResponse>()
                            tokenStorage.saveTokens(tokens.accessToken, tokens.refreshToken)
                            tokens.accessToken
                        } else {
                            tokenStorage.clearAll()
                            null
                        }
                    }.getOrElse {
                        null
                    }
                }
            }
        }

        if (freshToken.isNullOrBlank()) {
            return@intercept originalCall
        }

        // Retry original request once with the newly rotated access token
        request.headers.remove(HttpHeaders.Authorization)
        request.header(HttpHeaders.Authorization, "Bearer $freshToken")
        execute(request)
    }

    return client
}

// ─────────────────────────────────────────────────────────────────────────────
// Extension: parse API error body into structured error response
// ─────────────────────────────────────────────────────────────────────────────

private val errorJson = Json { ignoreUnknownKeys = true }

suspend fun HttpResponse.parseErrorBody(): ApiErrorResponse? = runCatching {
    errorJson.decodeFromString<ApiErrorResponse>(bodyAsText())
}.getOrNull()
