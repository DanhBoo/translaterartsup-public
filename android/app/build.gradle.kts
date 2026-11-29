import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val appVersion = "0.1.2"
// versionCode suy từ versionName: major*10000 + minor*100 + patch (0.1.1 -> 101)
val appVersionCode = appVersion.split(".").let { it[0].toInt() * 10000 + it[1].toInt() * 100 + it[2].toInt() }

// Dữ liệu dùng chung (glossary, Hán-Việt) lấy thẳng từ thư mục data/ của repo, không nhân bản vào source.
val copyData = tasks.register<Copy>("copyDataAssets") {
    val dataDir = rootProject.projectDir.resolve("../data")
    into(layout.buildDirectory.dir("generated/data-assets"))
    from(dataDir) {
        include("hanviet.json", "hanviet_overrides.json", "hanviet_phrases.json", "hanviet_phrases_auto.json",
            "zh_surnames.json", "zh_name_stoplist.json", "zh_words.txt", "ko_surnames.json")
    }
    from(dataDir.resolve("glossary")) {
        include("*.json")
        into("glossary")
    }
}

android {
    namespace = "com.translaterartsup"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.translaterartsup"
        minSdk = 26
        targetSdk = 35
        versionCode = appVersionCode
        versionName = appVersion
    }

    // Khoá ký release: đọc từ %LOCALAPPDATA%\TranslaterArtSup\keystore.properties (NGOÀI repo), xem docs/ANDROID.md
    val ksProps = Properties()
    val ksFile = File(System.getenv("LOCALAPPDATA") ?: System.getProperty("user.home"), "TranslaterArtSup/keystore.properties")
    if (ksFile.exists()) ksFile.inputStream().use { ksProps.load(it) }
    gradle.taskGraph.whenReady {
        if (hasTask(":app:assembleRelease") && ksProps.getProperty("storeFile") == null) {
            throw GradleException("Thiếu keystore.properties: không build release chưa ký (xem docs/ANDROID.md)")
        }
    }

    signingConfigs {
        if (ksProps.getProperty("storeFile") != null) {
            create("release") {
                storeFile = file(ksProps.getProperty("storeFile"))
                storePassword = ksProps.getProperty("storePassword")
                keyAlias = ksProps.getProperty("keyAlias")
                keyPassword = ksProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfigs.findByName("release")?.let { signingConfig = it }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }

    sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("generated/data-assets"))
    packaging { resources.excludes += "/META-INF/{AL2.0,LGPL2.1}" }
    testOptions { unitTests.isReturnDefaultValues = true }
}

tasks.named("preBuild") { dependsOn(copyData) }

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.activity:activity-ktx:1.9.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("com.google.code.gson:gson:2.10.1")
    implementation("com.google.mlkit:text-recognition:16.0.1")
    implementation("com.google.mlkit:text-recognition-chinese:16.0.1")
    implementation("com.google.mlkit:text-recognition-japanese:16.0.1")
    implementation("com.google.mlkit:text-recognition-korean:16.0.1")

    testImplementation("junit:junit:4.13.2")
}
