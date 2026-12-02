package com.vipra.connect.data.remote.dto

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

// ─────────────────────────────────────────────────────────────────────────────
// Auth DTOs
// ─────────────────────────────────────────────────────────────────────────────

@Serializable
data class RequestOtpRequest(
    @SerialName("countryCode") val countryCode: String,
    @SerialName("phoneNumber") val phoneNumber: String
)

@Serializable
data class RequestOtpResponse(
    @SerialName("requestId") val requestId: String,
    @SerialName("expiresInSeconds") val expiresInSeconds: Int,
    @SerialName("resendAfterSeconds") val resendAfterSeconds: Int
)

@Serializable
data class VerifyOtpRequest(
    @SerialName("requestId") val requestId: String,
    @SerialName("otp") val otp: String
)

@Serializable
data class AuthTokensResponse(
    @SerialName("accessToken") val accessToken: String,
    @SerialName("refreshToken") val refreshToken: String,
    @SerialName("expiresIn") val expiresIn: Int,
    @SerialName("isNewAccount") val isNewAccount: Boolean
)

@Serializable
data class RefreshTokenRequest(
    @SerialName("refreshToken") val refreshToken: String
)

// ─────────────────────────────────────────────────────────────────────────────
// API Error response
// ─────────────────────────────────────────────────────────────────────────────

@Serializable
data class ApiErrorResponse(
    @SerialName("errorCode") val errorCode: String? = null,
    @SerialName("message") val message: String? = null,
    @SerialName("correlationId") val correlationId: String? = null,
    @SerialName("fieldErrors") val fieldErrors: List<FieldErrorDto>? = null
)

@Serializable
data class FieldErrorDto(
    @SerialName("field") val field: String,
    @SerialName("message") val message: String
)

// ─────────────────────────────────────────────────────────────────────────────
// Member DTOs
// ─────────────────────────────────────────────────────────────────────────────

@Serializable
data class MemberProfileResponse(
    @SerialName("memberId") val memberId: String? = null,
    @SerialName("profileStatus") val profileStatus: String,
    @SerialName("accountStatus") val accountStatus: String,
    @SerialName("identity") val identity: IdentityDto,
    @SerialName("location") val location: LocationDto,
    @SerialName("demographics") val demographics: DemographicsDto,
    @SerialName("community") val community: CommunityDto,
    @SerialName("education") val education: EducationDto,
    @SerialName("professional") val professional: ProfessionalDto,
    @SerialName("experience") val experience: ExperienceDto,
    @SerialName("onlineProfile") val onlineProfile: OnlineProfileDto,
    @SerialName("vipraConnection") val vipraConnection: VipraConnectionDto
)

@Serializable
data class IdentityDto(
    @SerialName("fullName") val fullName: String? = null,
    @SerialName("mobile") val mobile: String,
    @SerialName("whatsappNumber") val whatsappNumber: String? = null,
    @SerialName("email") val email: String? = null
)

@Serializable
data class LocationDto(
    @SerialName("cityId") val cityId: String? = null,
    @SerialName("districtId") val districtId: String? = null,
    @SerialName("stateId") val stateId: String? = null,
    @SerialName("countryId") val countryId: String? = null,
    @SerialName("nativePlace") val nativePlace: String? = null
)

@Serializable
data class DemographicsDto(
    @SerialName("gender") val gender: String? = null,
    @SerialName("dateOfBirth") val dateOfBirth: String? = null,
    @SerialName("ageGroup") val ageGroup: String? = null
)

@Serializable
data class CommunityDto(
    @SerialName("communityId") val communityId: String? = null,
    @SerialName("subCommunityId") val subCommunityId: String? = null,
    @SerialName("organizations") val organizations: List<OrganizationDto> = emptyList()
)

@Serializable
data class OrganizationDto(
    @SerialName("organizationId") val organizationId: String,
    @SerialName("organizationName") val organizationName: String? = null,
    @SerialName("role") val role: String? = null,
    @SerialName("isOfficeBearer") val isOfficeBearer: Boolean = false
)

@Serializable
data class EducationDto(
    @SerialName("qualificationId") val qualificationId: String? = null,
    @SerialName("fieldOfStudy") val fieldOfStudy: String? = null
)

@Serializable
data class ProfessionalDto(
    @SerialName("professionId") val professionId: String? = null,
    @SerialName("designation") val designation: String? = null,
    @SerialName("company") val company: String? = null,
    @SerialName("industryId") val industryId: String? = null,
    @SerialName("workStatus") val workStatus: String? = null
)

@Serializable
data class ExperienceDto(
    @SerialName("yearsOfExperience") val yearsOfExperience: Int? = null,
    @SerialName("skills") val skills: List<String> = emptyList()
)

@Serializable
data class OnlineProfileDto(
    @SerialName("linkedInUrl") val linkedInUrl: String? = null,
    @SerialName("websiteUrl") val websiteUrl: String? = null
)

@Serializable
data class VipraConnectionDto(
    @SerialName("preferredLanguage") val preferredLanguage: String? = null,
    @SerialName("willingnessToContribute") val willingnessToContribute: Boolean? = null,
    @SerialName("communicationOptIns") val communicationOptIns: CommunicationOptInsDto? = null
)

@Serializable
data class CommunicationOptInsDto(
    @SerialName("sms") val sms: Boolean? = null,
    @SerialName("email") val email: Boolean? = null,
    @SerialName("whatsapp") val whatsapp: Boolean? = null
)

@Serializable
data class ProfileSubmitResponse(
    @SerialName("memberId") val memberId: String,
    @SerialName("profileStatus") val profileStatus: String,
    @SerialName("message") val message: String
)

// ─────────────────────────────────────────────────────────────────────────────
// Master Data DTOs
// ─────────────────────────────────────────────────────────────────────────────

@Serializable
data class MasterDataResponse(
    @SerialName("category") val category: String,
    @SerialName("items") val items: List<MasterDataItemDto>
)

@Serializable
data class MasterDataItemDto(
    @SerialName("id") val id: String,
    @SerialName("name") val name: String,
    @SerialName("parentId") val parentId: String? = null
)

// ─────────────────────────────────────────────────────────────────────────────
// Status History
// ─────────────────────────────────────────────────────────────────────────────

@Serializable
data class StatusHistoryResponse(
    @SerialName("entries") val entries: List<StatusHistoryEntryDto>
)

@Serializable
data class StatusHistoryEntryDto(
    @SerialName("toStatus") val toStatus: String,
    @SerialName("changedAt") val changedAt: String,
    @SerialName("reason") val reason: String? = null
)
