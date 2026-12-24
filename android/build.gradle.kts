plugins {
    id("com.android.application") version "9.5.1" apply false
    // AGP 9 builds Kotlin itself (Kotlin 2.2.10); the Compose compiler plugin must match that Kotlin version.
    id("org.jetbrains.kotlin.plugin.compose") version "2.2.10" apply false
}
