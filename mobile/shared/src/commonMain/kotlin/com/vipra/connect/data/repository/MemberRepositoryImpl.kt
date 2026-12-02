package com.vipra.connect.data.repository

import com.vipra.connect.core.model.Result
import com.vipra.connect.data.remote.dto.*
import com.vipra.connect.data.remote.parseErrorBody
import com.vipra.connect.domain.model.*
import com.vipra.connect.domain.repository.*
import io.ktor.client.*
import io.ktor.client.call.*
import io.ktor.client.request.*
import io.ktor.http.*
import kotlinx.datetime.LocalDate

class MemberRepositoryImpl(
    private val httpClient: HttpClient,
) : MemberRepository {

    override suspend fun getMyProfile(): Result<MemberProfile> = safeApiCall {
        val response = httpClient.get("members/me")
        when (response.status) {
            HttpStatusCode.OK -> Result.Success(response.body<MemberProfileResponse>().toDomain())
            HttpStatusCode.Unauthorized -> Result.Error(com.vipra.connect.core.model.AppError.SessionExpired())
            else -> errorFromResponse(response.status.value, response.parseErrorBody())
        }
    }

    override suspend fun saveDraft(draft: ProfileDraft): Result<Unit> = safeApiCall {
        val response = httpClient.put("members/me/draft") {
            setBody(draft.toDto())
        }
        when {
            response.status.isSuccess() -> Result.Success(Unit)
            else -> errorFromResponse(response.status.value, response.parseErrorBody())
        }
    }

    override suspend fun submitProfile(submission: ProfileSubmission): Result<ProfileSubmitResult> = safeApiCall {
        val response = httpClient.post("members/me/submit") {
            setBody(submission.toDto())
        }
        when (response.status) {
            HttpStatusCode.Created, HttpStatusCode.OK -> {
                val dto: ProfileSubmitResponse = response.body()
                Result.Success(ProfileSubmitResult(
                    memberId = dto.memberId,
                    profileStatus = ProfileStatus.valueOf(dto.profileStatus),
                    message = dto.message
                ))
            }
            else -> errorFromResponse(response.status.value, response.parseErrorBody())
        }
    }

    override suspend fun updateProfile(draft: ProfileDraft): Result<Unit> = safeApiCall {
        val response = httpClient.patch("members/me") { setBody(draft.toDto()) }
        when {
            response.status.isSuccess() -> Result.Success(Unit)
            else -> errorFromResponse(response.status.value, response.parseErrorBody())
        }
    }

    override suspend fun getStatusHistory(): Result<List<StatusHistoryEntry>> = safeApiCall {
        val response = httpClient.get("members/me/status-history")
        when (response.status) {
            HttpStatusCode.OK -> {
                val dto: StatusHistoryResponse = response.body()
                Result.Success(dto.entries.map {
                    StatusHistoryEntry(
                        status = ProfileStatus.valueOf(it.toStatus),
                        changedAt = it.changedAt,
                        reason = it.reason
                    )
                })
            }
            else -> errorFromResponse(response.status.value, response.parseErrorBody())
        }
    }

    override suspend fun updatePreferences(preferences: MemberPreferences): Result<Unit> = safeApiCall {
        val response = httpClient.put("members/me/preferences") {
            setBody(preferences.toDto())
        }
        when {
            response.status.isSuccess() -> Result.Success(Unit)
            else -> errorFromResponse(response.status.value, response.parseErrorBody())
        }
    }

    override suspend fun requestDeactivation(reason: String?, confirmedUnderstanding: Boolean): Result<Unit> = safeApiCall {
        val response = httpClient.post("members/me/deactivation-request") {
            setBody(mapOf("reason" to reason, "confirmedUnderstanding" to confirmedUnderstanding))
        }
        when {
            response.status.isSuccess() -> Result.Success(Unit)
            else -> errorFromResponse(response.status.value, response.parseErrorBody())
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// DTO ↔ Domain Mappers
// ─────────────────────────────────────────────────────────────────────────────

private fun MemberProfileResponse.toDomain() = MemberProfile(
    memberId = memberId,
    profileStatus = ProfileStatus.valueOf(profileStatus),
    accountStatus = AccountStatus.valueOf(accountStatus),
    identity = IdentityFields(
        fullName = identity.fullName,
        mobile = identity.mobile,
        whatsappNumber = identity.whatsappNumber,
        email = identity.email
    ),
    location = LocationFields(
        cityId = location.cityId,
        stateId = location.stateId,
        districtId = location.districtId,
        countryId = location.countryId,
        nativePlace = location.nativePlace
    ),
    demographics = DemographicsFields(
        gender = demographics.gender?.let { runCatching { Gender.valueOf(it) }.getOrNull() },
        dateOfBirth = demographics.dateOfBirth?.let { runCatching { LocalDate.parse(it) }.getOrNull() },
        ageGroup = demographics.ageGroup
    ),
    community = CommunityFields(
        communityId = community.communityId,
        subCommunityId = community.subCommunityId,
        organizations = community.organizations.map {
            OrganizationAssociation(it.organizationId, it.organizationName ?: "", it.role, it.isOfficeBearer)
        }
    ),
    education = EducationFields(
        qualificationId = education.qualificationId,
        fieldOfStudy = education.fieldOfStudy
    ),
    professional = ProfessionalFields(
        professionId = professional.professionId,
        designation = professional.designation,
        company = professional.company,
        industryId = professional.industryId,
        workStatus = professional.workStatus?.let { runCatching { WorkStatus.valueOf(it) }.getOrNull() }
    ),
    experience = ExperienceFields(
        yearsOfExperience = experience.yearsOfExperience,
        skills = experience.skills
    ),
    onlineProfile = OnlineProfileFields(
        linkedInUrl = onlineProfile.linkedInUrl,
        websiteUrl = onlineProfile.websiteUrl
    ),
    vipraConnection = VipraConnectionFields(
        preferredLanguage = vipraConnection.preferredLanguage,
        willingnessToContribute = vipraConnection.willingnessToContribute,
        communicationOptIns = CommunicationOptIns(
            sms = vipraConnection.communicationOptIns?.sms ?: false,
            email = vipraConnection.communicationOptIns?.email ?: false,
            whatsapp = vipraConnection.communicationOptIns?.whatsapp ?: false
        )
    )
)

// Draft → Request DTO conversion (only include non-null sections to support partial save)
private fun ProfileDraft.toDto(): Map<String, Any?> = buildMap {
    identity?.let { id ->
        put("identity", buildMap {
            id.fullName?.let { put("fullName", it) }
            id.whatsappNumber?.let { put("whatsappNumber", it) }
            id.email?.let { put("email", it) }
        })
    }
    location?.let { loc ->
        put("location", buildMap {
            loc.cityId?.let { put("cityId", it) }
            loc.districtId?.let { put("districtId", it) }
            loc.stateId?.let { put("stateId", it) }
            loc.countryId?.let { put("countryId", it) }
            loc.nativePlace?.let { put("nativePlace", it) }
        })
    }
    demographics?.let { dem ->
        put("demographics", buildMap {
            dem.gender?.let { put("gender", it.name) }
            dem.dateOfBirth?.let { put("dateOfBirth", it.toString()) }
            dem.ageGroup?.let { put("ageGroup", it) }
        })
    }
    community?.let { com ->
        put("community", buildMap {
            com.communityId?.let { put("communityId", it) }
            com.subCommunityId?.let { put("subCommunityId", it) }
            put("organizations", com.organizations.map { o ->
                buildMap {
                    put("organizationId", o.organizationId)
                    o.role?.let { put("role", it) }
                    put("isOfficeBearer", o.isOfficeBearer)
                }
            })
        })
    }
    education?.let { edu ->
        put("education", buildMap {
            edu.qualificationId?.let { put("qualificationId", it) }
            edu.fieldOfStudy?.let { put("fieldOfStudy", it) }
        })
    }
    professional?.let { pro ->
        put("professional", buildMap {
            pro.professionId?.let { put("professionId", it) }
            pro.designation?.let { put("designation", it) }
            pro.company?.let { put("company", it) }
            pro.industryId?.let { put("industryId", it) }
            pro.workStatus?.let { put("workStatus", it.name) }
        })
    }
    experience?.let { exp ->
        put("experience", buildMap {
            exp.yearsOfExperience?.let { put("yearsOfExperience", it) }
            put("skills", exp.skills)
        })
    }
    onlineProfile?.let { op ->
        put("onlineProfile", buildMap {
            op.linkedInUrl?.let { put("linkedInUrl", it) }
            op.websiteUrl?.let { put("websiteUrl", it) }
        })
    }
    vipraConnection?.let { vc ->
        put("vipraConnection", buildMap {
            vc.preferredLanguage?.let { put("preferredLanguage", it) }
            vc.willingnessToContribute?.let { put("willingnessToContribute", it) }
        })
    }
}

private fun ProfileSubmission.toDto(): Map<String, Any?> = buildMap {
    putAll(draft.toDto())
    put("consentVersion", consentVersion)
    put("consentGiven", consentGiven)
    communicationConsent?.let {
        put("communicationConsent", mapOf("sms" to it.sms, "email" to it.email, "whatsapp" to it.whatsapp))
    }
    idempotencyKey?.let { put("idempotencyKey", it) }
}

private fun MemberPreferences.toDto(): Map<String, Any?> = buildMap {
    preferredLanguage?.let { put("preferredLanguage", it) }
    willingnessToContribute?.let { put("willingnessToContribute", it) }
    communicationOptIns?.let {
        put("communicationOptIns", mapOf("sms" to it.sms, "email" to it.email, "whatsapp" to it.whatsapp))
    }
}
