# VIPRA Connect — Android R8 / ProGuard Release Rules
# Prevents release minification from stripping kotlinx.serialization DTOs,
# Ktor HTTP client classes, Koin DI factories, or Jetpack Security keystore classes.

# ── kotlinx.serialization ─────────────────────────────────────────────────────
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.AnnotationsKt

-keepclassmembers class kotlinx.serialization.json.** {
    *** Companion;
}
-keepclasseswithmembers class kotlinx.serialization.json.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class com.vipra.connect.**$$serializer { *; }
-keepclassmembers class com.vipra.connect.** {
    *** Companion;
}
-keepclasseswithmembers class com.vipra.connect.** {
    kotlinx.serialization.KSerializer serializer(...);
}

# Keep all VIPRA remote DTOs and domain models
-keep class com.vipra.connect.data.remote.dto.** { *; }
-keep class com.vipra.connect.domain.model.** { *; }

# ── Ktor Client ───────────────────────────────────────────────────────────────
-keep class io.ktor.** { *; }
-dontwarn io.ktor.**
-dontwarn org.slf4j.**
-dontwarn kotlinx.atomicfu.**

# ── Kotlin Coroutines ─────────────────────────────────────────────────────────
-keepnames class kotlinx.coroutines.internal.MainDispatcherFactory {}
-keepnames class kotlinx.coroutines.CoroutineExceptionHandler {}
-keepclassmembers class kotlinx.coroutines.** {
    volatile <fields>;
}

# ── Koin DI ───────────────────────────────────────────────────────────────────
-keep class org.koin.** { *; }
-dontwarn org.koin.**

# ── Android Keystore / EncryptedSharedPreferences (Tink) ─────────────────────
-keep class androidx.security.crypto.** { *; }
-keep class com.google.crypto.tink.** { *; }
-dontwarn com.google.crypto.tink.**

# ── Strip debug log calls in release builds ───────────────────────────────────
-assumenosideeffects class android.util.Log {
    public static int v(...);
    public static int d(...);
    public static int i(...);
}
