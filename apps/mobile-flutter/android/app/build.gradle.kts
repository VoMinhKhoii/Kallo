import java.util.Properties

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// Play upload key. android/key.properties and the .jks it points at are
// gitignored and never committed; see apps/docs/mobile/releasing-android.md.
// Without the file a release build falls back to the debug key, so
// `flutter run --release` still works locally. Play refuses that bundle, and
// the release lane checks for the file before it builds.
val keystoreProperties = Properties().apply {
    val file = rootProject.file("key.properties")
    if (file.exists()) file.inputStream().use { load(it) }
}
val hasUploadKey = keystoreProperties.getProperty("storeFile") != null
val firebaseApiKey = System.getenv("KALLO_FIREBASE_ANDROID_API_KEY").orEmpty()

android {
    namespace = "fit.kallo.app"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        // Permanent once the app is on Google Play: Play, RevenueCat and the
        // Android Google OAuth client are all keyed on it.
        applicationId = "fit.kallo.app"
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
        if (firebaseApiKey.isNotEmpty()) {
            resValue("string", "google_api_key", firebaseApiKey)
            resValue("string", "google_app_id", "1:714321235532:android:33492dc2ae8700d0176ee9")
            resValue("string", "gcm_defaultSenderId", "714321235532")
            resValue("string", "project_id", "cal-487315")
        }
    }

    buildFeatures {
        resValues = true
    }

    signingConfigs {
        if (hasUploadKey) {
            create("upload") {
                storeFile = rootProject.file(keystoreProperties.getProperty("storeFile"))
                storePassword = keystoreProperties.getProperty("storePassword")
                keyAlias = keystoreProperties.getProperty("keyAlias")
                keyPassword = keystoreProperties.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.getByName(if (hasUploadKey) "upload" else "debug")
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}

dependencies {
    implementation("androidx.health.connect:connect-client:1.1.0")
    implementation("com.google.firebase:firebase-messaging:26.0.3")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.7.3")
}
