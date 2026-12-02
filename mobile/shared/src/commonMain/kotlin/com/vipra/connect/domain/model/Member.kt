package com.vipra.connect.domain.model

import kotlinx.datetime.LocalDate

// ─── Account / Auth ───────────────────────────────────────────────────────────

data class AuthTokens(
    val accessToken: String,
    val refreshToken: String,
    val expiresInSeconds: Int,
    val isNewAccount: Boolean
)

data class OtpChallenge(
    val requestId: String,
    val expiresInSeconds: Int,
    val resendAfterSeconds: Int
)

// ─── Member Profile ───────────────────────────────────────────────────────────

/**
 * Core member domain model.
 * No Ktor DTOs, no Compose state — pure Kotlin data class.
 * The mobile app can only view its OWN profile (no public directory).
 */
data class MemberProfile(
    val memberId: String?,             // null until profile is submitted
    val profileStatus: ProfileStatus,
    val accountStatus: AccountStatus,
    val identity: IdentityFields,
    val location: LocationFields,
    val demographics: DemographicsFields,
    val community: CommunityFields,
    val education: EducationFields,
    val professional: ProfessionalFields,
    val experience: ExperienceFields,
    val onlineProfile: OnlineProfileFields,
    val vipraConnection: VipraConnectionFields
)

enum class ProfileStatus { DRAFT, SUBMITTED, NEEDS_UPDATE, VERIFIED }
enum class AccountStatus { ACTIVE, DEACTIVATION_REQUESTED, DEACTIVATED }

data class IdentityFields(
    val fullName: String? = null,
    val mobile: String,                // verified — read-only after OTP
    val whatsappNumber: String? = null,
    val email: String? = null
)

data class LocationFields(
    val cityId: String? = null,
    val city: String? = null,
    val districtId: String? = null,
    val district: String? = null,
    val stateId: String? = null,
    val state: String? = null,
    val countryId: String? = null,
    val country: String? = null,
    val nativePlace: String? = null
)

data class DemographicsFields(
    val gender: Gender? = null,
    val dateOfBirth: LocalDate? = null,
    val ageGroup: String? = null
)

enum class Gender { MALE, FEMALE, OTHER, PREFER_NOT_TO_SAY }

data class CommunityFields(
    val communityId: String? = null,
    val community: String? = null,
    val subCommunityId: String? = null,
    val subCommunity: String? = null,
    val organizations: List<OrganizationAssociation> = emptyList()
)

data class OrganizationAssociation(
    val organizationId: String,
    val organizationName: String,
    val role: String? = null,
    val isOfficeBearer: Boolean = false
)

data class EducationFields(
    val qualificationId: String? = null,
    val qualification: String? = null,
    val fieldOfStudy: String? = null
)

data class ProfessionalFields(
    val professionId: String? = null,
    val profession: String? = null,
    val designation: String? = null,
    val company: String? = null,
    val industryId: String? = null,
    val industry: String? = null,
    val workStatus: WorkStatus? = null
)

enum class WorkStatus {
    EMPLOYEE, BUSINESS_OWNER, SELF_EMPLOYED, STUDENT, RETIRED, OTHER
}

data class ExperienceFields(
    val yearsOfExperience: Int? = null,
    val skills: List<String> = emptyList()
)

data class OnlineProfileFields(
    val linkedInUrl: String? = null,
    val websiteUrl: String? = null
)

data class VipraConnectionFields(
    val preferredLanguage: String? = null,
    val communicationOptIns: CommunicationOptIns = CommunicationOptIns(),
    val willingnessToContribute: Boolean? = null
)

data class CommunicationOptIns(
    val sms: Boolean = false,
    val email: Boolean = false,
    val whatsapp: Boolean = false
)

// ─── Profile Submission Result ────────────────────────────────────────────────

data class ProfileSubmitResult(
    val memberId: String,
    val profileStatus: ProfileStatus,
    val message: String
)

// ─── Status History ───────────────────────────────────────────────────────────

data class StatusHistoryEntry(
    val status: ProfileStatus,
    val changedAt: String,    // ISO-8601 string
    val reason: String?       // verifier-provided reason for NEEDS_UPDATE
)

// ─── Master Data ──────────────────────────────────────────────────────────────

data class MasterDataItem(
    val id: String,
    val name: String,
    val parentId: String? = null
)
