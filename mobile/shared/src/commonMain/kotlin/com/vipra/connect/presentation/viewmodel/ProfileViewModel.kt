package com.vipra.connect.presentation.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.vipra.connect.core.model.AppError
import com.vipra.connect.core.model.Result
import com.vipra.connect.domain.model.*
import com.vipra.connect.domain.repository.*
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import kotlinx.datetime.Clock

// ─────────────────────────────────────────────────────────────────────────────
// Profile UI State
// ─────────────────────────────────────────────────────────────────────────────

data class ProfileUiState(
    val profile: MemberProfile? = null,
    val isLoading: Boolean = false,
    val isSaving: Boolean = false,
    val isSubmitting: Boolean = false,
    val error: AppError? = null,
    val submitResult: ProfileSubmitResult? = null,
    val statusHistory: List<StatusHistoryEntry> = emptyList(),
    val savedAt: Long? = null,   // epoch ms of last successful draft save
    val deactivationRequested: Boolean = false,
    val profileUpdatedSuccess: Boolean = false,
)

// ─────────────────────────────────────────────────────────────────────────────
// Profile ViewModel
// ─────────────────────────────────────────────────────────────────────────────

class ProfileViewModel(
    private val memberRepository: MemberRepository,
) : ViewModel() {

    private val _uiState = MutableStateFlow(ProfileUiState())
    val uiState: StateFlow<ProfileUiState> = _uiState.asStateFlow()

    // Editable draft — accumulated across multi-step form without full re-fetch
    private val _currentDraft = MutableStateFlow(ProfileDraft())
    val currentDraft: StateFlow<ProfileDraft> = _currentDraft.asStateFlow()

    init {
        loadProfile()
    }

    fun loadProfile() {
        _uiState.update { it.copy(isLoading = true, error = null) }
        viewModelScope.launch {
            when (val result = memberRepository.getMyProfile()) {
                is Result.Success -> {
                    val p = result.data
                    _currentDraft.value = ProfileDraft(
                        identity = p.identity,
                        location = p.location,
                        demographics = p.demographics,
                        community = p.community,
                        education = p.education,
                        professional = p.professional,
                        experience = p.experience,
                        onlineProfile = p.onlineProfile,
                        vipraConnection = p.vipraConnection,
                    )
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            profile = p,
                            deactivationRequested = p.accountStatus == AccountStatus.DEACTIVATION_REQUESTED,
                        )
                    }
                }
                is Result.Error -> _uiState.update { it.copy(isLoading = false, error = result.error) }
            }
        }
    }

    // ─── Draft updates (called from each form step) ────────────────────────

    fun updateIdentityDraft(identity: IdentityFields) {
        _currentDraft.update { it.copy(identity = identity) }
    }

    fun updateLocationDraft(location: LocationFields) {
        _currentDraft.update { it.copy(location = location) }
    }

    fun updateDemographicsDraft(demographics: DemographicsFields) {
        _currentDraft.update { it.copy(demographics = demographics) }
    }

    fun updateCommunityDraft(community: CommunityFields) {
        _currentDraft.update { it.copy(community = community) }
    }

    fun updateEducationDraft(education: EducationFields) {
        _currentDraft.update { it.copy(education = education) }
    }

    fun updateProfessionalDraft(professional: ProfessionalFields) {
        _currentDraft.update { it.copy(professional = professional) }
    }

    fun updateExperienceDraft(experience: ExperienceFields) {
        _currentDraft.update { it.copy(experience = experience) }
    }

    fun updateOnlineProfileDraft(onlineProfile: OnlineProfileFields) {
        _currentDraft.update { it.copy(onlineProfile = onlineProfile) }
    }

    fun updateVipraConnectionDraft(vipraConnection: VipraConnectionFields) {
        _currentDraft.update { it.copy(vipraConnection = vipraConnection) }
    }

    // ─── Server-side auto-save ────────────────────────────────────────────

    fun saveDraft() {
        val draft = _currentDraft.value
        _uiState.update { it.copy(isSaving = true, error = null) }
        viewModelScope.launch {
            when (val result = memberRepository.saveDraft(draft)) {
                is Result.Success -> _uiState.update {
                    it.copy(isSaving = false, savedAt = Clock.System.now().toEpochMilliseconds())
                }
                is Result.Error -> _uiState.update { it.copy(isSaving = false, error = result.error) }
            }
        }
    }

    // ─── Update permitted fields on existing profile (PATCH /members/me) ──

    fun updateProfile(draft: ProfileDraft, onSuccess: () -> Unit = {}) {
        _uiState.update { it.copy(isSaving = true, error = null, profileUpdatedSuccess = false) }
        viewModelScope.launch {
            when (val result = memberRepository.updateProfile(draft)) {
                is Result.Success -> {
                    _uiState.update {
                        it.copy(
                            isSaving = false,
                            savedAt = Clock.System.now().toEpochMilliseconds(),
                            profileUpdatedSuccess = true,
                        )
                    }
                    loadProfile()
                    onSuccess()
                }
                is Result.Error -> _uiState.update { it.copy(isSaving = false, error = result.error) }
            }
        }
    }

    // ─── Final submission ─────────────────────────────────────────────────

    fun submitProfile(
        consentVersion: String,
        communicationConsent: CommunicationOptIns?,
        idempotencyKey: String? = null,
    ) {
        val effectiveKey = idempotencyKey ?: "sub_${Clock.System.now().toEpochMilliseconds()}"
        _uiState.update { it.copy(isSubmitting = true, error = null) }
        viewModelScope.launch {
            val submission = ProfileSubmission(
                draft = _currentDraft.value,
                consentVersion = consentVersion,
                consentGiven = true,
                communicationConsent = communicationConsent,
                idempotencyKey = effectiveKey,
            )
            when (val result = memberRepository.submitProfile(submission)) {
                is Result.Success -> {
                    _uiState.update {
                        it.copy(isSubmitting = false, submitResult = result.data)
                    }
                    loadProfile()
                }
                is Result.Error -> _uiState.update {
                    it.copy(isSubmitting = false, error = result.error)
                }
            }
        }
    }

    // ─── Status history ───────────────────────────────────────────────────

    fun loadStatusHistory() {
        viewModelScope.launch {
            when (val result = memberRepository.getStatusHistory()) {
                is Result.Success -> _uiState.update { it.copy(statusHistory = result.data) }
                is Result.Error   -> {} // non-critical — silent fail
            }
        }
    }

    // ─── Preferences ──────────────────────────────────────────────────────

    fun updatePreferences(preferences: MemberPreferences) {
        _uiState.update { it.copy(isSaving = true, error = null) }
        viewModelScope.launch {
            when (val result = memberRepository.updatePreferences(preferences)) {
                is Result.Success -> {
                    _uiState.update {
                        it.copy(isSaving = false, savedAt = Clock.System.now().toEpochMilliseconds())
                    }
                    loadProfile()
                }
                is Result.Error -> _uiState.update { it.copy(isSaving = false, error = result.error) }
            }
        }
    }

    // ─── Account deactivation request ─────────────────────────────────────

    fun requestDeactivation(reason: String?, confirmedUnderstanding: Boolean) {
        _uiState.update { it.copy(isSaving = true, error = null) }
        viewModelScope.launch {
            when (val result = memberRepository.requestDeactivation(reason, confirmedUnderstanding)) {
                is Result.Success -> {
                    _uiState.update { it.copy(isSaving = false, deactivationRequested = true) }
                    loadProfile()
                }
                is Result.Error -> _uiState.update { it.copy(isSaving = false, error = result.error) }
            }
        }
    }

    fun clearError() = _uiState.update { it.copy(error = null) }
}

// ─────────────────────────────────────────────────────────────────────────────
// Master Data ViewModel (shared across all form steps)
// ─────────────────────────────────────────────────────────────────────────────

class MasterDataViewModel(
    private val masterDataRepository: MasterDataRepository,
) : ViewModel() {

    private val _cache = MutableStateFlow<Map<String, List<MasterDataItem>>>(emptyMap())

    fun getCategoryItems(category: String): StateFlow<List<MasterDataItem>> =
        _cache.map { it[category] ?: emptyList() }.stateIn(viewModelScope, SharingStarted.Eagerly, emptyList())

    fun loadCategory(category: String) {
        if (_cache.value.containsKey(category)) return // already loaded
        viewModelScope.launch {
            when (val result = masterDataRepository.getMasterData(category)) {
                is Result.Success -> _cache.update { it + (category to result.data) }
                is Result.Error   -> {} // retry on next access
            }
        }
    }

    // Pre-load all categories needed for the registration form
    fun preloadAll() {
        listOf(
            "countries", "states", "districts", "cities",
            "qualifications", "professions", "industries",
            "communities", "sub-communities", "organizations", "languages"
        ).forEach { loadCategory(it) }
    }
}
