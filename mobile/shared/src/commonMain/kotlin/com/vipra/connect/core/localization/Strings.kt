package com.vipra.connect.core.localization

enum class AppLanguage(val code: String, val displayName: String) {
    EN("en", "English"),
    HI("hi", "हिन्दी"),
}

data class LocalizedStrings(
    val appTitle: String,
    val phoneEntryTitle: String,
    val phoneEntrySubtitle: String,
    val sendOtp: String,
    val verifyOtp: String,
    val resendOtp: String,
    val statusDraft: String,
    val statusSubmitted: String,
    val statusNeedsUpdate: String,
    val statusVerified: String,
    val submitProfile: String,
    val saveDraft: String,
    val editProfile: String,
    val logout: String,
)

object Strings {
    private val en = LocalizedStrings(
        appTitle = "VIPRA Connect",
        phoneEntryTitle = "Verify your mobile number",
        phoneEntrySubtitle = "We will send a 6-digit one-time password",
        sendOtp = "Send OTP",
        verifyOtp = "Verify & Continue",
        resendOtp = "Resend OTP",
        statusDraft = "Draft",
        statusSubmitted = "Submitted for Verification",
        statusNeedsUpdate = "Action Required: Update Needed",
        statusVerified = "VIPRA Verified",
        submitProfile = "Submit Profile",
        saveDraft = "Save Draft",
        editProfile = "Edit Profile",
        logout = "Sign Out",
    )

    private val hi = LocalizedStrings(
        appTitle = "विप्रा कनेक्ट",
        phoneEntryTitle = "अपना मोबाइल नंबर सत्यापित करें",
        phoneEntrySubtitle = "हम 6 अंकों का ओटीपी भेजेंगे",
        sendOtp = "ओटीपी भेजें",
        verifyOtp = "सत्यापित करें और आगे बढ़ें",
        resendOtp = "ओटीपी पुनः भेजें",
        statusDraft = "ड्राफ्ट",
        statusSubmitted = "सत्यापन के लिए सबमिट",
        statusNeedsUpdate = "अपडेट आवश्यक",
        statusVerified = "विप्रा सत्यापित",
        submitProfile = "प्रोफ़ाइल सबमिट करें",
        saveDraft = "ड्राफ्ट सहेजें",
        editProfile = "प्रोफ़ाइल संपादित करें",
        logout = "लॉग आउट",
    )

    fun forLanguage(language: AppLanguage): LocalizedStrings = when (language) {
        AppLanguage.EN -> en
        AppLanguage.HI -> hi
    }
}

