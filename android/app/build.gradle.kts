import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Release signing comes from kiro/.secrets/exams-android/keystore.properties (git-ignored):
// storeFile=<absolute path to upload.jks>, storePassword=..., keyAlias=upload, keyPassword=...
val signingProps = Properties().apply {
    val f = rootProject.file("../../.secrets/exams-android/keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

android {
    namespace = "lk.eudora.exams"
    compileSdk = 36

    defaultConfig {
        applicationId = "lk.eudora.exams"
        minSdk = 26
        targetSdk = 36
        versionCode = 6
        versionName = "2.2.1"
    }

    signingConfigs {
        if (signingProps.getProperty("storeFile") != null) {
            create("release") {
                storeFile = file(signingProps.getProperty("storeFile"))
                storePassword = signingProps.getProperty("storePassword")
                keyAlias = signingProps.getProperty("keyAlias")
                keyPassword = signingProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        // Debug builds open the live site too, side by side with release.
        debug {
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
            buildConfigField("String", "SITE_URL", "\"https://exams.eudora.lk\"")
        }
        release {
            buildConfigField("String", "SITE_URL", "\"https://exams.eudora.lk\"")
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    // The site is English only; do not ship the ~80 languages the libraries bring.
    androidResources {
        localeFilters += listOf("en")
    }

    buildFeatures {
        buildConfig = true
        compose = true
    }
}

// Native app (2.0): Kotlin + Jetpack Compose + Material 3. Versions match what is already in the Gradle cache.
dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.12.01")
    implementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.animation:animation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.navigation:navigation-compose:2.8.5")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.7")
    implementation("androidx.core:core-splashscreen:1.2.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    // Visual Lab: serves the bundled web lab over https://appassets.androidplatform.net (ES modules need http(s)).
    implementation("androidx.webkit:webkit:1.18.0")
}

// Visual Lab: copy the website's lab files from exams/public into a generated assets dir (assets/web/),
// so they work offline and are never committed twice. A missing file (e.g. lab.html not written yet) only warns.
abstract class LabAssetsTask : DefaultTask() {
    @get:Internal abstract val publicDir: DirectoryProperty
    @get:Input abstract val names: ListProperty<String>
    @get:InputFiles @get:PathSensitive(PathSensitivity.RELATIVE) abstract val sources: ConfigurableFileCollection
    @get:OutputDirectory abstract val outputDir: DirectoryProperty

    @TaskAction fun copy() {
        val out = outputDir.get().asFile.resolve("web")
        out.deleteRecursively()
        for (name in names.get()) {
            val src = publicDir.get().asFile.resolve(name)
            if (src.isFile) src.copyTo(out.resolve(name), overwrite = true)
            else logger.warn("Visual Lab: $src is missing, skipped (the in-app lab shows a 'not bundled' note).")
        }
    }
}
val labFiles = listOf("lab.html", "lab.js", "lab.css", "lab-x1.js", "lab-x2.js", "lab-x1.css", "lab-x2.css", "icons.js", "style.css", "img/lab.jpg")
val labAssets = tasks.register<LabAssetsTask>("copyLabAssets") {
    val pub = rootProject.layout.projectDirectory.dir("../public")
    publicDir.set(pub)
    names.set(labFiles)
    sources.from(labFiles.map { pub.file(it) })
}
androidComponents {
    onVariants { variant -> variant.sources.assets?.addGeneratedSourceDirectory(labAssets, LabAssetsTask::outputDir) }
}
