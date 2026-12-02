package com.vipra.connect.presentation.screen

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.vipra.connect.core.localization.AppLanguage
import com.vipra.connect.core.localization.Strings
import com.vipra.connect.domain.model.*
import com.vipra.connect.domain.repository.MemberPreferences
import com.vipra.connect.domain.repository.ProfileDraft
import com.vipra.connect.presentation.components.*
import com.vipra.connect.presentation.viewmodel.MasterDataViewModel
import com.vipra.connect.presentation.viewmodel.ProfileViewModel
import kotlinx.datetime.LocalDate

// ─────────────────────────────────────────────────────────────────────────────
// Home Screen (dashboard after auth)
// ─────────────────────────────────────────────────────────────────────────────

private data class StatusCardMeta(
    val icon: String,
    val headline: String,
    val subtitle: String,
    val color: Color,
)

@Composable
fun HomeScreen(
    profileViewModel: ProfileViewModel,
    onEditProfile: () -> Unit,
    onViewHistory: () -> Unit,
    onPreferences: () -> Unit,
    onStartRegistration: () -> Unit,
) {
    val uiState by profileViewModel.uiState.collectAsState()
    val profile = uiState.profile
    val lang = if (profile?.vipraConnection?.preferredLanguage == "hi") AppLanguage.HI else AppLanguage.EN
    val strings = Strings.forLanguage(lang)

    LazyColumn(
        modifier = Modifier.fillMaxSize().background(VipraTheme.Background),
        contentPadding = PaddingValues(24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        item {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(Modifier.weight(1f)) {
                    Text(strings.appTitle, color = VipraTheme.TextSecondary, fontSize = 13.sp)
                    Text(
                        profile?.identity?.fullName ?: "Member",
                        color = Color.White,
                        fontSize = 22.sp,
                        fontWeight = FontWeight.Bold,
                    )
                }
                profile?.memberId?.let { id ->
                    Surface(shape = RoundedCornerShape(8.dp), color = VipraTheme.PurpleDeep.copy(alpha = 0.5f)) {
                        Text(
                            id,
                            color = VipraTheme.Purple,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 13.sp,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                        )
                    }
                }
            }
        }

        // Profile Status Card
        item {
            profile?.let { p ->
                ProfileStatusCard(p.profileStatus, onEditProfile, onStartRegistration)
            } ?: run {
                if (uiState.isLoading) {
                    Box(Modifier.fillMaxWidth().height(120.dp), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(color = VipraTheme.Purple)
                    }
                }
            }
        }

        // Profile Summary Card (when profile has data)
        if (profile != null && profile.identity.fullName != null) {
            item {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    color = VipraTheme.Surface,
                ) {
                    Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(
                            Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text("My Profile", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                            TextButton(onClick = onEditProfile) {
                                Text(strings.editProfile, color = VipraTheme.Purple, fontSize = 13.sp)
                            }
                        }
                        ProfileInfoRow("Mobile", profile.identity.mobile)
                        profile.identity.email?.let { ProfileInfoRow("Email", it) }
                        listOfNotNull(profile.location.city, profile.location.state, profile.location.country)
                            .takeIf { it.isNotEmpty() }
                            ?.let { ProfileInfoRow("Location", it.joinToString(", ")) }
                        profile.professional.profession?.let { ProfileInfoRow("Profession", it) }
                        profile.professional.company?.let { ProfileInfoRow("Organization", it) }
                    }
                }
            }
        }

        // Quick Actions
        item {
            Text("Quick Actions", color = VipraTheme.TextSecondary, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
        }

        item {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                QuickActionCard(
                    modifier = Modifier.weight(1f),
                    icon = "📋",
                    title = "Status History",
                    subtitle = "Track your verification",
                    onClick = onViewHistory,
                )
                QuickActionCard(
                    modifier = Modifier.weight(1f),
                    icon = "⚙️",
                    title = "Preferences",
                    subtitle = "Language & privacy",
                    onClick = onPreferences,
                )
            }
        }
    }
}

@Composable
private fun ProfileInfoRow(label: String, value: String) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, color = VipraTheme.TextMuted, fontSize = 13.sp)
        Text(value, color = VipraTheme.TextPrimary, fontSize = 13.sp, fontWeight = FontWeight.Medium)
    }
}

@Composable
private fun ProfileStatusCard(
    status: ProfileStatus,
    onEdit: () -> Unit,
    onStartRegistration: () -> Unit,
) {
    val meta = when (status) {
        ProfileStatus.DRAFT -> StatusCardMeta(
            "📝", "Complete your profile", "Submit to get your VIPRA Member ID", VipraTheme.Purple
        )
        ProfileStatus.SUBMITTED -> StatusCardMeta(
            "⏳", "Profile under review", "Our team is verifying your details", VipraTheme.Warning
        )
        ProfileStatus.NEEDS_UPDATE -> StatusCardMeta(
            "⚠️", "Update required", "Please review status history and update your profile", VipraTheme.Error
        )
        ProfileStatus.VERIFIED -> StatusCardMeta(
            "✅", "VIPRA Verified Member", "Your profile is verified", VipraTheme.Success
        )
    }

    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        color = meta.color.copy(alpha = 0.12f),
    ) {
        Column(Modifier.padding(20.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(meta.icon, fontSize = 32.sp)
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text(meta.headline, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                    Text(meta.subtitle, color = VipraTheme.TextSecondary, fontSize = 13.sp)
                }
            }

            if (status == ProfileStatus.DRAFT || status == ProfileStatus.NEEDS_UPDATE) {
                Spacer(Modifier.height(16.dp))
                Button(
                    onClick = if (status == ProfileStatus.DRAFT) onStartRegistration else onEdit,
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = meta.color),
                ) {
                    Text(
                        if (status == ProfileStatus.DRAFT) "Complete Registration →" else "Update Profile →",
                        fontWeight = FontWeight.SemiBold,
                    )
                }
            }
        }
    }
}

@Composable
private fun QuickActionCard(
    modifier: Modifier = Modifier,
    icon: String,
    title: String,
    subtitle: String,
    onClick: () -> Unit,
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(14.dp),
        color = VipraTheme.Surface,
        onClick = onClick,
    ) {
        Column(Modifier.padding(16.dp)) {
            Text(icon, fontSize = 24.sp)
            Spacer(Modifier.height(8.dp))
            Text(title, color = Color.White, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
            Text(subtitle, color = VipraTheme.TextMuted, fontSize = 12.sp)
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Step 1 — Identity
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun RegIdentityScreen(
    profileViewModel: ProfileViewModel,
    onNext: () -> Unit,
    onBack: () -> Unit,
) {
    val uiState by profileViewModel.uiState.collectAsState()
    val draft by profileViewModel.currentDraft.collectAsState()

    var fullName by remember(draft.identity) { mutableStateOf(draft.identity?.fullName ?: "") }
    var whatsapp by remember(draft.identity) { mutableStateOf(draft.identity?.whatsappNumber ?: "") }
    var email by remember(draft.identity) { mutableStateOf(draft.identity?.email ?: "") }
    var nameError by remember { mutableStateOf<String?>(null) }
    var emailError by remember { mutableStateOf<String?>(null) }

    RegStepScaffold(
        step = 1,
        title = "Your Identity",
        subtitle = "Tell us how the community knows you",
        uiState = uiState,
        onBack = onBack,
        onNext = {
            val trimmedName = fullName.trim()
            val trimmedEmail = email.trim()
            nameError = if (trimmedName.length < 2) "Full name is required" else null
            emailError = if (trimmedEmail.isNotEmpty() && !trimmedEmail.contains("@")) "Enter a valid email address" else null
            if (nameError == null && emailError == null) {
                profileViewModel.updateIdentityDraft(
                    IdentityFields(
                        fullName = trimmedName,
                        mobile = draft.identity?.mobile ?: uiState.profile?.identity?.mobile ?: "",
                        whatsappNumber = whatsapp.trim().ifBlank { null },
                        email = trimmedEmail.ifBlank { null },
                    )
                )
                profileViewModel.saveDraft()
                onNext()
            }
        },
    ) {
        VipraTextField(
            value = fullName,
            onValueChange = { fullName = it; nameError = null },
            label = "Full Name",
            placeholder = "e.g. Rajesh Kumar Sharma",
            required = true,
            error = nameError,
        )
        Spacer(Modifier.height(16.dp))
        VipraTextField(
            value = whatsapp,
            onValueChange = { whatsapp = it.filter { c -> c.isDigit() || c == '+' }.take(15) },
            label = "WhatsApp Number (Optional)",
            placeholder = "Leave blank if same as mobile",
            keyboardType = KeyboardType.Phone,
        )
        Spacer(Modifier.height(16.dp))
        VipraTextField(
            value = email,
            onValueChange = { email = it; emailError = null },
            label = "Email Address (Optional)",
            placeholder = "name@example.com",
            keyboardType = KeyboardType.Email,
            capitalization = KeyboardCapitalization.None,
            error = emailError,
        )
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Step 2 — Location
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun RegLocationScreen(
    profileViewModel: ProfileViewModel,
    masterDataViewModel: MasterDataViewModel,
    onNext: () -> Unit,
    onBack: () -> Unit,
) {
    LaunchedEffect(Unit) {
        masterDataViewModel.loadCategory("countries")
        masterDataViewModel.loadCategory("states")
        masterDataViewModel.loadCategory("cities")
    }

    val uiState by profileViewModel.uiState.collectAsState()
    val draft by profileViewModel.currentDraft.collectAsState()

    val countries by masterDataViewModel.getCategoryItems("countries").collectAsState()
    val states by masterDataViewModel.getCategoryItems("states").collectAsState()
    val cities by masterDataViewModel.getCategoryItems("cities").collectAsState()

    var selectedCountry by remember(draft.location, countries) {
        mutableStateOf(countries.firstOrNull { it.id == draft.location?.countryId })
    }
    var selectedState by remember(draft.location, states) {
        mutableStateOf(states.firstOrNull { it.id == draft.location?.stateId })
    }
    var selectedCity by remember(draft.location, cities) {
        mutableStateOf(cities.firstOrNull { it.id == draft.location?.cityId })
    }
    var nativePlace by remember(draft.location) { mutableStateOf(draft.location?.nativePlace ?: "") }

    var countryError by remember { mutableStateOf<String?>(null) }
    var stateError by remember { mutableStateOf<String?>(null) }
    var cityError by remember { mutableStateOf<String?>(null) }

    val filteredStates = remember(states, selectedCountry) {
        selectedCountry?.let { c -> states.filter { it.parentId == null || it.parentId == c.id } } ?: states
    }
    val filteredCities = remember(cities, selectedState) {
        selectedState?.let { s -> cities.filter { it.parentId == null || it.parentId == s.id } } ?: cities
    }

    RegStepScaffold(
        step = 2,
        title = "Your Location",
        subtitle = "Where do you currently reside?",
        uiState = uiState,
        onBack = onBack,
        onNext = {
            countryError = if (selectedCountry == null) "Country is required" else null
            stateError = if (selectedState == null) "State is required" else null
            cityError = if (selectedCity == null) "City is required" else null
            if (countryError == null && stateError == null && cityError == null) {
                profileViewModel.updateLocationDraft(
                    LocationFields(
                        countryId = selectedCountry?.id,
                        country = selectedCountry?.name,
                        stateId = selectedState?.id,
                        state = selectedState?.name,
                        cityId = selectedCity?.id,
                        city = selectedCity?.name,
                        nativePlace = nativePlace.trim().ifBlank { null },
                    )
                )
                profileViewModel.saveDraft()
                onNext()
            }
        },
    ) {
        VipraDropdown(
            label = "Country",
            selectedItem = selectedCountry,
            items = countries,
            onItemSelected = {
                selectedCountry = it
                selectedState = null
                selectedCity = null
                countryError = null
            },
            required = true,
            error = countryError,
        )
        Spacer(Modifier.height(16.dp))
        VipraDropdown(
            label = "State / Province",
            selectedItem = selectedState,
            items = filteredStates,
            onItemSelected = {
                selectedState = it
                selectedCity = null
                stateError = null
            },
            required = true,
            error = stateError,
        )
        Spacer(Modifier.height(16.dp))
        VipraDropdown(
            label = "City",
            selectedItem = selectedCity,
            items = filteredCities,
            onItemSelected = {
                selectedCity = it
                cityError = null
            },
            required = true,
            error = cityError,
        )
        Spacer(Modifier.height(16.dp))
        VipraTextField(
            value = nativePlace,
            onValueChange = { nativePlace = it },
            label = "Native Place / Hometown (Optional)",
            placeholder = "e.g. Jaipur, Varanasi",
        )
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Step 3 — Demographics
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun RegDemographicsScreen(
    profileViewModel: ProfileViewModel,
    onNext: () -> Unit,
    onBack: () -> Unit,
) {
    val uiState by profileViewModel.uiState.collectAsState()
    val draft by profileViewModel.currentDraft.collectAsState()

    var gender by remember(draft.demographics) { mutableStateOf(draft.demographics?.gender) }
    var birthYear by remember(draft.demographics) {
        mutableStateOf(draft.demographics?.dateOfBirth?.year?.toString() ?: "")
    }
    var ageGroup by remember(draft.demographics) { mutableStateOf(draft.demographics?.ageGroup ?: "") }
    var yearError by remember { mutableStateOf<String?>(null) }

    val ageGroups = listOf("18-25", "26-35", "36-45", "46-55", "56-65", "65+")

    RegStepScaffold(
        step = 3,
        title = "Demographics",
        subtitle = "Optional details for community analytics",
        uiState = uiState,
        onBack = onBack,
        onNext = {
            val yearInt = birthYear.trim().toIntOrNull()
            yearError = if (birthYear.isNotBlank() && (yearInt == null || yearInt !in 1920..2015)) {
                "Enter a valid 4-digit year (1920–2015)"
            } else null

            if (yearError == null) {
                profileViewModel.updateDemographicsDraft(
                    DemographicsFields(
                        gender = gender,
                        dateOfBirth = yearInt?.let { LocalDate(it, 1, 1) },
                        ageGroup = ageGroup.ifBlank { null },
                    )
                )
                profileViewModel.saveDraft()
                onNext()
            }
        },
    ) {
        VipraRadioGroup(
            label = "Gender",
            options = listOf(
                Gender.MALE to "Male",
                Gender.FEMALE to "Female",
                Gender.OTHER to "Other",
                Gender.PREFER_NOT_TO_SAY to "Prefer not to say",
            ),
            selected = gender,
            onSelect = { gender = it },
        )
        Spacer(Modifier.height(16.dp))
        VipraTextField(
            value = birthYear,
            onValueChange = { birthYear = it.filter(Char::isDigit).take(4); yearError = null },
            label = "Birth Year (Optional)",
            placeholder = "e.g. 1988",
            keyboardType = KeyboardType.Number,
            error = yearError,
        )
        Spacer(Modifier.height(16.dp))
        VipraChipGroup(
            label = "Age Group (Optional)",
            chips = ageGroups,
            selected = if (ageGroup.isNotBlank()) listOf(ageGroup) else emptyList(),
            onToggle = { chip -> ageGroup = if (ageGroup == chip) "" else chip },
        )
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Step 4 — Community
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun RegCommunityScreen(
    profileViewModel: ProfileViewModel,
    masterDataViewModel: MasterDataViewModel,
    onNext: () -> Unit,
    onBack: () -> Unit,
) {
    LaunchedEffect(Unit) {
        masterDataViewModel.loadCategory("communities")
        masterDataViewModel.loadCategory("sub-communities")
        masterDataViewModel.loadCategory("organizations")
    }

    val uiState by profileViewModel.uiState.collectAsState()
    val draft by profileViewModel.currentDraft.collectAsState()

    val communities by masterDataViewModel.getCategoryItems("communities").collectAsState()
    val subCommunities by masterDataViewModel.getCategoryItems("sub-communities").collectAsState()
    val organizations by masterDataViewModel.getCategoryItems("organizations").collectAsState()

    var selectedCommunity by remember(draft.community, communities) {
        mutableStateOf(communities.firstOrNull { it.id == draft.community?.communityId })
    }
    var selectedSubCommunity by remember(draft.community, subCommunities) {
        mutableStateOf(subCommunities.firstOrNull { it.id == draft.community?.subCommunityId })
    }
    val existingOrg = draft.community?.organizations?.firstOrNull()
    var selectedOrg by remember(draft.community, organizations) {
        mutableStateOf(organizations.firstOrNull { it.id == existingOrg?.organizationId })
    }
    var orgRole by remember(draft.community) { mutableStateOf(existingOrg?.role ?: "") }
    var isOfficeBearer by remember(draft.community) { mutableStateOf(existingOrg?.isOfficeBearer ?: false) }

    RegStepScaffold(
        step = 4,
        title = "Community & Organizations",
        subtitle = "Connect your community and VIPRA chapter associations",
        uiState = uiState,
        onBack = onBack,
        onNext = {
            val orgList = selectedOrg?.let { org ->
                listOf(
                    OrganizationAssociation(
                        organizationId = org.id,
                        organizationName = org.name,
                        role = orgRole.trim().ifBlank { null },
                        isOfficeBearer = isOfficeBearer,
                    )
                )
            } ?: emptyList()

            profileViewModel.updateCommunityDraft(
                CommunityFields(
                    communityId = selectedCommunity?.id,
                    community = selectedCommunity?.name,
                    subCommunityId = selectedSubCommunity?.id,
                    subCommunity = selectedSubCommunity?.name,
                    organizations = orgList,
                )
            )
            profileViewModel.saveDraft()
            onNext()
        },
    ) {
        VipraDropdown(
            label = "Community",
            selectedItem = selectedCommunity,
            items = communities,
            onItemSelected = { selectedCommunity = it; selectedSubCommunity = null },
        )
        Spacer(Modifier.height(16.dp))
        VipraDropdown(
            label = "Sub-Community (Optional)",
            selectedItem = selectedSubCommunity,
            items = subCommunities,
            onItemSelected = { selectedSubCommunity = it },
        )
        Spacer(Modifier.height(16.dp))
        VipraDropdown(
            label = "Affiliated Organization / Chapter (Optional)",
            selectedItem = selectedOrg,
            items = organizations,
            onItemSelected = { selectedOrg = it },
        )
        AnimatedVisibility(selectedOrg != null) {
            Column {
                Spacer(Modifier.height(16.dp))
                VipraTextField(
                    value = orgRole,
                    onValueChange = { orgRole = it },
                    label = "Role in Organization",
                    placeholder = "e.g. Secretary, Committee Member",
                )
                Spacer(Modifier.height(12.dp))
                VipraToggle(
                    label = "Office Bearer",
                    subtitle = "Are you an elected or appointed office bearer?",
                    checked = isOfficeBearer,
                    onCheckedChange = { isOfficeBearer = it },
                )
            }
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Step 5 — Education
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun RegEducationScreen(
    profileViewModel: ProfileViewModel,
    masterDataViewModel: MasterDataViewModel,
    onNext: () -> Unit,
    onBack: () -> Unit,
) {
    LaunchedEffect(Unit) { masterDataViewModel.loadCategory("qualifications") }

    val uiState by profileViewModel.uiState.collectAsState()
    val draft by profileViewModel.currentDraft.collectAsState()
    val qualifications by masterDataViewModel.getCategoryItems("qualifications").collectAsState()

    var selectedQualification by remember(draft.education, qualifications) {
        mutableStateOf(qualifications.firstOrNull { it.id == draft.education?.qualificationId })
    }
    var fieldOfStudy by remember(draft.education) { mutableStateOf(draft.education?.fieldOfStudy ?: "") }

    RegStepScaffold(
        step = 5,
        title = "Education",
        subtitle = "Your highest academic qualification",
        uiState = uiState,
        onBack = onBack,
        onNext = {
            profileViewModel.updateEducationDraft(
                EducationFields(
                    qualificationId = selectedQualification?.id,
                    qualification = selectedQualification?.name,
                    fieldOfStudy = fieldOfStudy.trim().ifBlank { null },
                )
            )
            profileViewModel.saveDraft()
            onNext()
        },
    ) {
        VipraDropdown(
            label = "Highest Qualification",
            selectedItem = selectedQualification,
            items = qualifications,
            onItemSelected = { selectedQualification = it },
        )
        Spacer(Modifier.height(16.dp))
        VipraTextField(
            value = fieldOfStudy,
            onValueChange = { fieldOfStudy = it },
            label = "Field of Study (Optional)",
            placeholder = "e.g. Engineering, Commerce, Medicine",
        )
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Step 6 — Professional Details
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun RegProfessionalScreen(
    profileViewModel: ProfileViewModel,
    masterDataViewModel: MasterDataViewModel,
    onNext: () -> Unit,
    onBack: () -> Unit,
) {
    LaunchedEffect(Unit) {
        masterDataViewModel.loadCategory("professions")
        masterDataViewModel.loadCategory("industries")
    }

    val uiState by profileViewModel.uiState.collectAsState()
    val draft by profileViewModel.currentDraft.collectAsState()
    val professions by masterDataViewModel.getCategoryItems("professions").collectAsState()
    val industries by masterDataViewModel.getCategoryItems("industries").collectAsState()

    var selectedProfession by remember(draft.professional, professions) {
        mutableStateOf(professions.firstOrNull { it.id == draft.professional?.professionId })
    }
    var selectedIndustry by remember(draft.professional, industries) {
        mutableStateOf(industries.firstOrNull { it.id == draft.professional?.industryId })
    }
    var workStatus by remember(draft.professional) { mutableStateOf(draft.professional?.workStatus) }
    var designation by remember(draft.professional) { mutableStateOf(draft.professional?.designation ?: "") }
    var company by remember(draft.professional) { mutableStateOf(draft.professional?.company ?: "") }

    var professionError by remember { mutableStateOf<String?>(null) }
    var workStatusError by remember { mutableStateOf<String?>(null) }

    RegStepScaffold(
        step = 6,
        title = "Professional Details",
        subtitle = "Help VIPRA map community expertise",
        uiState = uiState,
        onBack = onBack,
        onNext = {
            professionError = if (selectedProfession == null) "Profession is required" else null
            workStatusError = if (workStatus == null) "Work status is required" else null
            if (professionError == null && workStatusError == null) {
                profileViewModel.updateProfessionalDraft(
                    ProfessionalFields(
                        professionId = selectedProfession?.id,
                        profession = selectedProfession?.name,
                        designation = designation.trim().ifBlank { null },
                        company = company.trim().ifBlank { null },
                        industryId = selectedIndustry?.id,
                        industry = selectedIndustry?.name,
                        workStatus = workStatus,
                    )
                )
                profileViewModel.saveDraft()
                onNext()
            }
        },
    ) {
        VipraDropdown(
            label = "Profession",
            selectedItem = selectedProfession,
            items = professions,
            onItemSelected = { selectedProfession = it; professionError = null },
            required = true,
            error = professionError,
        )
        Spacer(Modifier.height(16.dp))
        VipraRadioGroup(
            label = "Work Status",
            options = listOf(
                WorkStatus.EMPLOYEE to "Employee",
                WorkStatus.BUSINESS_OWNER to "Business Owner",
                WorkStatus.SELF_EMPLOYED to "Self-Employed",
                WorkStatus.STUDENT to "Student",
                WorkStatus.RETIRED to "Retired",
                WorkStatus.OTHER to "Other",
            ),
            selected = workStatus,
            onSelect = { workStatus = it; workStatusError = null },
            required = true,
        )
        AnimatedVisibility(workStatusError != null) {
            Text(workStatusError ?: "", color = VipraTheme.Error, fontSize = 12.sp)
        }
        Spacer(Modifier.height(16.dp))
        VipraTextField(
            value = designation,
            onValueChange = { designation = it },
            label = "Designation (Optional)",
            placeholder = "e.g. Senior Manager, Doctor",
        )
        Spacer(Modifier.height(16.dp))
        VipraTextField(
            value = company,
            onValueChange = { company = it },
            label = "Company / Practice (Optional)",
            placeholder = "e.g. Tata Consultancy Services",
        )
        Spacer(Modifier.height(16.dp))
        VipraDropdown(
            label = "Industry (Optional)",
            selectedItem = selectedIndustry,
            items = industries,
            onItemSelected = { selectedIndustry = it },
        )
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Step 7 — Experience & Online Profile
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun RegExperienceScreen(
    profileViewModel: ProfileViewModel,
    onNext: () -> Unit,
    onBack: () -> Unit,
) {
    val uiState by profileViewModel.uiState.collectAsState()
    val draft by profileViewModel.currentDraft.collectAsState()

    var years by remember(draft.experience) {
        mutableStateOf(draft.experience?.yearsOfExperience?.toString() ?: "")
    }
    var selectedSkills by remember(draft.experience) {
        mutableStateOf(draft.experience?.skills ?: emptyList())
    }
    var linkedInUrl by remember(draft.onlineProfile) {
        mutableStateOf(draft.onlineProfile?.linkedInUrl ?: "")
    }
    var websiteUrl by remember(draft.onlineProfile) {
        mutableStateOf(draft.onlineProfile?.websiteUrl ?: "")
    }

    val suggestedSkills = listOf(
        "Leadership", "Finance", "Technology", "Healthcare", "Education",
        "Legal", "Entrepreneurship", "Operations", "Social Service", "Mentoring"
    )

    RegStepScaffold(
        step = 7,
        title = "Experience & Skills",
        subtitle = "Optional skills and professional links",
        uiState = uiState,
        onBack = onBack,
        onNext = {
            profileViewModel.updateExperienceDraft(
                ExperienceFields(
                    yearsOfExperience = years.toIntOrNull(),
                    skills = selectedSkills,
                )
            )
            profileViewModel.updateOnlineProfileDraft(
                OnlineProfileFields(
                    linkedInUrl = linkedInUrl.trim().ifBlank { null },
                    websiteUrl = websiteUrl.trim().ifBlank { null },
                )
            )
            profileViewModel.saveDraft()
            onNext()
        },
    ) {
        VipraTextField(
            value = years,
            onValueChange = { years = it.filter(Char::isDigit).take(2) },
            label = "Years of Experience (Optional)",
            placeholder = "e.g. 8",
            keyboardType = KeyboardType.Number,
        )
        Spacer(Modifier.height(16.dp))
        VipraChipGroup(
            label = "Key Skills",
            chips = suggestedSkills,
            selected = selectedSkills,
            onToggle = { skill ->
                selectedSkills = if (skill in selectedSkills) selectedSkills - skill else selectedSkills + skill
            },
        )
        Spacer(Modifier.height(16.dp))
        VipraTextField(
            value = linkedInUrl,
            onValueChange = { linkedInUrl = it },
            label = "LinkedIn URL (Optional)",
            placeholder = "https://linkedin.com/in/yourname",
            keyboardType = KeyboardType.Uri,
            capitalization = KeyboardCapitalization.None,
        )
        Spacer(Modifier.height(16.dp))
        VipraTextField(
            value = websiteUrl,
            onValueChange = { websiteUrl = it },
            label = "Website (Optional)",
            placeholder = "https://example.com",
            keyboardType = KeyboardType.Uri,
            capitalization = KeyboardCapitalization.None,
        )
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Step 8 — Consent & Submission
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun RegConsentScreen(
    profileViewModel: ProfileViewModel,
    onSubmitSuccess: () -> Unit,
    onBack: () -> Unit,
) {
    val uiState by profileViewModel.uiState.collectAsState()
    val draft by profileViewModel.currentDraft.collectAsState()

    var consentGiven by remember { mutableStateOf(false) }
    var smsOptIn by remember { mutableStateOf(true) }
    var whatsappOptIn by remember { mutableStateOf(true) }
    var emailOptIn by remember { mutableStateOf(false) }
    var willingToContribute by remember { mutableStateOf(draft.vipraConnection?.willingnessToContribute ?: false) }
    var consentError by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(uiState.submitResult) {
        if (uiState.submitResult != null) onSubmitSuccess()
    }

    RegStepScaffold(
        step = 8,
        title = "Review & Submit",
        subtitle = "Confirm privacy notice and submit for verification",
        uiState = uiState,
        onBack = onBack,
        nextLabel = if (uiState.isSubmitting) "Submitting…" else "Submit Profile",
        nextEnabled = !uiState.isSubmitting,
        onNext = {
            if (!consentGiven) {
                consentError = "Please accept the VIPRA privacy notice to continue"
                return@RegStepScaffold
            }
            profileViewModel.updateVipraConnectionDraft(
                VipraConnectionFields(
                    preferredLanguage = draft.vipraConnection?.preferredLanguage ?: "en",
                    communicationOptIns = CommunicationOptIns(
                        sms = smsOptIn,
                        email = emailOptIn,
                        whatsapp = whatsappOptIn,
                    ),
                    willingnessToContribute = willingToContribute,
                )
            )
            profileViewModel.submitProfile(
                consentVersion = "1.0",
                communicationConsent = CommunicationOptIns(
                    sms = smsOptIn,
                    email = emailOptIn,
                    whatsapp = whatsappOptIn,
                ),
            )
        },
    ) {
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(12.dp),
            color = VipraTheme.Surface,
        ) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Privacy Notice (v1.0)", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                Text(
                    "Your profile is stored securely in the private VIPRA Global Alliance Foundation member registry. " +
                        "It is never displayed in any public directory. Authorized VIPRA verifiers review your profile " +
                        "to issue and verify your unique Member ID.",
                    color = VipraTheme.TextSecondary,
                    fontSize = 13.sp,
                    lineHeight = 19.sp,
                )
            }
        }

        Spacer(Modifier.height(16.dp))

        VipraToggle(
            label = "I accept the Privacy Notice *",
            subtitle = "Required to register and generate your VIPRA Member ID",
            checked = consentGiven,
            onCheckedChange = { consentGiven = it; consentError = null },
        )
        AnimatedVisibility(consentError != null) {
            Text(consentError ?: "", color = VipraTheme.Error, fontSize = 12.sp, modifier = Modifier.padding(top = 4.dp))
        }

        Spacer(Modifier.height(16.dp))
        VipraToggle(
            label = "Willing to contribute to VIPRA initiatives",
            subtitle = "Volunteering, mentoring, or community programs",
            checked = willingToContribute,
            onCheckedChange = { willingToContribute = it },
        )

        Spacer(Modifier.height(16.dp))
        Text("Communication Preferences (Optional)", color = VipraTheme.TextSecondary, fontSize = 13.sp, fontWeight = FontWeight.Medium)
        Spacer(Modifier.height(8.dp))
        VipraToggle(label = "SMS Updates", checked = smsOptIn, onCheckedChange = { smsOptIn = it })
        Spacer(Modifier.height(8.dp))
        VipraToggle(label = "WhatsApp Updates", checked = whatsappOptIn, onCheckedChange = { whatsappOptIn = it })
        Spacer(Modifier.height(8.dp))
        VipraToggle(label = "Email Updates", checked = emailOptIn, onCheckedChange = { emailOptIn = it })

        AnimatedVisibility(uiState.error != null) {
            Text(
                uiState.error?.toUserMessage() ?: "",
                color = VipraTheme.Error,
                fontSize = 13.sp,
                modifier = Modifier.padding(top = 12.dp),
            )
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Registration Success
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun RegSuccessScreen(profileViewModel: ProfileViewModel, onDone: () -> Unit) {
    val uiState by profileViewModel.uiState.collectAsState()
    Box(Modifier.fillMaxSize().background(VipraTheme.Background), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(32.dp)) {
            Text("🎉", fontSize = 72.sp)
            Spacer(Modifier.height(16.dp))
            Text("Profile Submitted!", color = Color.White, fontSize = 24.sp, fontWeight = FontWeight.Bold)
            uiState.submitResult?.memberId?.let { id ->
                Spacer(Modifier.height(8.dp))
                Text("Your VIPRA Member ID:", color = VipraTheme.TextSecondary, fontSize = 14.sp)
                Text(id, color = VipraTheme.Purple, fontSize = 28.sp, fontWeight = FontWeight.Black)
            }
            Spacer(Modifier.height(8.dp))
            Text("Our team will review your profile shortly.", color = VipraTheme.TextMuted, fontSize = 14.sp)
            Spacer(Modifier.height(32.dp))
            VipraButton("Go to Home", onClick = onDone)
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Profile Edit Screen (PATCH /api/v1/members/me — permitted fields only)
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun ProfileEditScreen(
    profileViewModel: ProfileViewModel,
    onBack: () -> Unit,
) {
    val uiState by profileViewModel.uiState.collectAsState()
    val profile = uiState.profile

    var whatsapp by remember(profile) { mutableStateOf(profile?.identity?.whatsappNumber ?: "") }
    var email by remember(profile) { mutableStateOf(profile?.identity?.email ?: "") }
    var designation by remember(profile) { mutableStateOf(profile?.professional?.designation ?: "") }
    var company by remember(profile) { mutableStateOf(profile?.professional?.company ?: "") }
    var linkedIn by remember(profile) { mutableStateOf(profile?.onlineProfile?.linkedInUrl ?: "") }
    var website by remember(profile) { mutableStateOf(profile?.onlineProfile?.websiteUrl ?: "") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(VipraTheme.Background)
            .padding(24.dp),
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            TextButton(onBack) { Text("← Back", color = VipraTheme.Purple) }
            SaveIndicator(savedAt = uiState.savedAt, isSaving = uiState.isSaving)
        }
        Text("Edit Profile", color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Bold)
        Text(
            if (profile?.profileStatus == ProfileStatus.VERIFIED)
                "Verified profiles allow updating contact & professional links only."
            else "Update your permitted profile fields.",
            color = VipraTheme.TextSecondary,
            fontSize = 13.sp,
            modifier = Modifier.padding(top = 4.dp, bottom = 16.dp),
        )

        Column(
            modifier = Modifier.weight(1f).verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            VipraTextField(
                value = whatsapp,
                onValueChange = { whatsapp = it.filter { c -> c.isDigit() || c == '+' }.take(15) },
                label = "WhatsApp Number",
                keyboardType = KeyboardType.Phone,
            )
            VipraTextField(
                value = email,
                onValueChange = { email = it },
                label = "Email",
                keyboardType = KeyboardType.Email,
                capitalization = KeyboardCapitalization.None,
            )
            VipraTextField(
                value = designation,
                onValueChange = { designation = it },
                label = "Designation",
            )
            VipraTextField(
                value = company,
                onValueChange = { company = it },
                label = "Company / Practice",
            )
            VipraTextField(
                value = linkedIn,
                onValueChange = { linkedIn = it },
                label = "LinkedIn URL",
                keyboardType = KeyboardType.Uri,
                capitalization = KeyboardCapitalization.None,
            )
            VipraTextField(
                value = website,
                onValueChange = { website = it },
                label = "Website URL",
                keyboardType = KeyboardType.Uri,
                capitalization = KeyboardCapitalization.None,
            )

            AnimatedVisibility(uiState.error != null) {
                Text(uiState.error?.toUserMessage() ?: "", color = VipraTheme.Error, fontSize = 13.sp)
            }
        }

        Spacer(Modifier.height(16.dp))
        VipraButton(
            label = if (uiState.isSaving) "Saving…" else "Save Changes",
            loading = uiState.isSaving,
            onClick = {
                val mobile = profile?.identity?.mobile ?: ""
                profileViewModel.updateProfile(
                    ProfileDraft(
                        identity = IdentityFields(
                            fullName = profile?.identity?.fullName,
                            mobile = mobile,
                            whatsappNumber = whatsapp.trim().ifBlank { null },
                            email = email.trim().ifBlank { null },
                        ),
                        professional = ProfessionalFields(
                            professionId = profile?.professional?.professionId,
                            designation = designation.trim().ifBlank { null },
                            company = company.trim().ifBlank { null },
                            industryId = profile?.professional?.industryId,
                            workStatus = profile?.professional?.workStatus,
                        ),
                        onlineProfile = OnlineProfileFields(
                            linkedInUrl = linkedIn.trim().ifBlank { null },
                            websiteUrl = website.trim().ifBlank { null },
                        ),
                    ),
                    onSuccess = onBack,
                )
            },
        )
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Status History
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun StatusHistoryScreen(profileViewModel: ProfileViewModel, onBack: () -> Unit) {
    LaunchedEffect(Unit) { profileViewModel.loadStatusHistory() }
    val uiState by profileViewModel.uiState.collectAsState()
    Column(Modifier.fillMaxSize().background(VipraTheme.Background).padding(24.dp)) {
        TextButton(onBack) { Text("← Back", color = VipraTheme.Purple) }
        Text("Status History", color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(vertical = 12.dp))
        if (uiState.statusHistory.isEmpty()) {
            Text("No status events yet.", color = VipraTheme.TextMuted)
        } else {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                uiState.statusHistory.forEach { entry ->
                    Surface(modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(12.dp), color = VipraTheme.Surface) {
                        Column(Modifier.padding(16.dp)) {
                            Text(entry.status.name, color = Color.White, fontWeight = FontWeight.SemiBold)
                            Text(entry.changedAt, color = VipraTheme.TextSecondary, fontSize = 12.sp)
                            entry.reason?.let {
                                Text(it, color = VipraTheme.Error, fontSize = 13.sp, modifier = Modifier.padding(top = 4.dp))
                            }
                        }
                    }
                }
            }
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Preferences & Privacy / Account Deactivation / Sign Out
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun PreferencesScreen(
    profileViewModel: ProfileViewModel,
    onBack: () -> Unit,
    onLogout: () -> Unit = {},
) {
    val uiState by profileViewModel.uiState.collectAsState()
    val conn = uiState.profile?.vipraConnection

    var selectedLang by remember(conn) {
        mutableStateOf(if (conn?.preferredLanguage == "hi") AppLanguage.HI else AppLanguage.EN)
    }
    var smsOptIn by remember(conn) { mutableStateOf(conn?.communicationOptIns?.sms ?: false) }
    var whatsappOptIn by remember(conn) { mutableStateOf(conn?.communicationOptIns?.whatsapp ?: false) }
    var emailOptIn by remember(conn) { mutableStateOf(conn?.communicationOptIns?.email ?: false) }
    var willing by remember(conn) { mutableStateOf(conn?.willingnessToContribute ?: false) }

    var showDeactivateDialog by remember { mutableStateOf(false) }
    var deactivateReason by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(VipraTheme.Background)
            .padding(24.dp),
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            TextButton(onBack) { Text("← Back", color = VipraTheme.Purple) }
            SaveIndicator(savedAt = uiState.savedAt, isSaving = uiState.isSaving)
        }
        Text("Preferences & Privacy", color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(vertical = 8.dp))

        Column(
            modifier = Modifier.weight(1f).verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            VipraRadioGroup(
                label = "App Language",
                options = listOf(AppLanguage.EN to "English", AppLanguage.HI to "हिन्दी"),
                selected = selectedLang,
                onSelect = { selectedLang = it },
            )

            VipraToggle(label = "SMS Notifications", checked = smsOptIn, onCheckedChange = { smsOptIn = it })
            VipraToggle(label = "WhatsApp Notifications", checked = whatsappOptIn, onCheckedChange = { whatsappOptIn = it })
            VipraToggle(label = "Email Notifications", checked = emailOptIn, onCheckedChange = { emailOptIn = it })
            VipraToggle(
                label = "Willing to Contribute",
                subtitle = "Community volunteering & mentorship",
                checked = willing,
                onCheckedChange = { willing = it },
            )

            Spacer(Modifier.height(8.dp))
            VipraButton(
                label = "Save Preferences",
                loading = uiState.isSaving,
                onClick = {
                    profileViewModel.updatePreferences(
                        MemberPreferences(
                            preferredLanguage = selectedLang.code,
                            communicationOptIns = CommunicationOptIns(sms = smsOptIn, email = emailOptIn, whatsapp = whatsappOptIn),
                            willingnessToContribute = willing,
                        )
                    )
                },
            )

            Spacer(Modifier.height(16.dp))
            HorizontalDivider(color = VipraTheme.Border)
            Spacer(Modifier.height(8.dp))

            if (uiState.deactivationRequested) {
                Text(
                    "Account deactivation request submitted. Our admin team will process it shortly.",
                    color = VipraTheme.Warning,
                    fontSize = 13.sp,
                )
            } else {
                OutlinedButton(
                    onClick = { showDeactivateDialog = true },
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                ) {
                    Text("Request Account Deactivation", color = VipraTheme.Error)
                }
            }

            OutlinedButton(
                onClick = onLogout,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
            ) {
                Text(Strings.forLanguage(selectedLang).logout, color = VipraTheme.TextSecondary)
            }
        }
    }

    if (showDeactivateDialog) {
        AlertDialog(
            onDismissRequest = { showDeactivateDialog = false },
            containerColor = VipraTheme.Surface,
            title = { Text("Request Account Deactivation", color = Color.White, fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(
                        "An administrator will review and process your deactivation request. Your record will be retained per VIPRA's privacy policy.",
                        color = VipraTheme.TextSecondary,
                        fontSize = 13.sp,
                    )
                    VipraTextField(
                        value = deactivateReason,
                        onValueChange = { deactivateReason = it },
                        label = "Reason (Optional)",
                        placeholder = "Tell us why you're leaving",
                        singleLine = false,
                        maxLines = 3,
                    )
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    showDeactivateDialog = false
                    profileViewModel.requestDeactivation(deactivateReason.trim().ifBlank { null }, true)
                }) {
                    Text("Confirm Request", color = VipraTheme.Error, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showDeactivateDialog = false }) {
                    Text("Cancel", color = VipraTheme.TextSecondary)
                }
            },
        )
    }
}

// ─── Shared step scaffold ──────────────────────────────────────────────────────

@Composable
private fun RegStepScaffold(
    step: Int,
    title: String,
    subtitle: String? = null,
    uiState: com.vipra.connect.presentation.viewmodel.ProfileUiState,
    onNext: () -> Unit,
    onBack: () -> Unit,
    nextLabel: String = "Next →",
    nextEnabled: Boolean = true,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(VipraTheme.Background)
            .padding(24.dp),
    ) {
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Spacer(Modifier.width(1.dp))
            SaveIndicator(savedAt = uiState.savedAt, isSaving = uiState.isSaving)
        }
        RegistrationHeader(
            step = step,
            totalSteps = 8,
            title = title,
            subtitle = subtitle,
            onBack = onBack,
        )
        Spacer(Modifier.height(16.dp))

        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState()),
            content = content,
        )

        Spacer(Modifier.height(16.dp))
        VipraButton(
            label = nextLabel,
            enabled = nextEnabled,
            loading = uiState.isSubmitting,
            onClick = onNext,
        )
    }
}
