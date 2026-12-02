package com.vipra.connect.domain.repository

import com.vipra.connect.core.model.Result
import com.vipra.connect.domain.model.*

/**
 * Auth repository interface — implemented in the data layer using Ktor.
 * Domain layer never imports Ktor or platform classes.
 */
interface AuthRepository {
    /** Request OTP — returns a challenge the user must verify */
    suspend fun requestOtp(countryCode: String, phoneNumber: String): Result<OtpChallenge>

    /** Verify OTP — returns tokens on success */
    suspend fun verifyOtp(requestId: String, otp: String): Result<AuthTokens>

    /** Rotate tokens — should be called when access token expires */
    suspend fun refreshToken(refreshToken: String): Result<AuthTokens>

    /** Revoke all sessions */
    suspend fun logout(): Result<Unit>

    /** Returns true if a valid access token is stored */
    fun isAuthenticated(): Boolean

    /** Clears all stored tokens */
    fun clearSession()
}

/**
 * Member repository interface — all operations scoped to the authenticated member.
 * Server resolves member ID from JWT — client never passes member ID.
 */
interface MemberRepository {
    /** Load own profile */
    suspend fun getMyProfile(): Result<MemberProfile>

    /** Auto-save draft to server */
    suspend fun saveDraft(draft: ProfileDraft): Result<Unit>

    /** Final submission — idempotent, generates Member ID */
    suspend fun submitProfile(submission: ProfileSubmission): Result<ProfileSubmitResult>

    /** Partial update of permitted fields */
    suspend fun updateProfile(draft: ProfileDraft): Result<Unit>

    /** Status history — member-visible events only */
    suspend fun getStatusHistory(): Result<List<StatusHistoryEntry>>

    /** Update preferences (language, comms opt-ins) */
    suspend fun updatePreferences(preferences: MemberPreferences): Result<Unit>

    /** Submit deactivation request */
    suspend fun requestDeactivation(reason: String?, confirmedUnderstanding: Boolean): Result<Unit>
}

/**
 * Master data repository — provides dropdown values for form fields.
 * Responses are cached in-memory for the session.
 */
interface MasterDataRepository {
    suspend fun getMasterData(category: String): Result<List<MasterDataItem>>
}

/**
 * Attribution repository — resolves campaign codes from deep links.
 */
interface AttributionRepository {
    suspend fun resolveAttribution(campaignCode: String, source: String?): Result<Unit>
}

// ─── Input types for mutations ────────────────────────────────────────────────

data class ProfileDraft(
    val identity: IdentityFields? = null,
    val location: LocationFields? = null,
    val demographics: DemographicsFields? = null,
    val community: CommunityFields? = null,
    val education: EducationFields? = null,
    val professional: ProfessionalFields? = null,
    val experience: ExperienceFields? = null,
    val onlineProfile: OnlineProfileFields? = null,
    val vipraConnection: VipraConnectionFields? = null
)

data class ProfileSubmission(
    val draft: ProfileDraft,
    val consentVersion: String,
    val consentGiven: Boolean,
    val communicationConsent: CommunicationOptIns? = null,
    val idempotencyKey: String? = null
)

data class MemberPreferences(
    val preferredLanguage: String? = null,
    val communicationOptIns: CommunicationOptIns? = null,
    val willingnessToContribute: Boolean? = null
)
