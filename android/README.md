# Eudora Exam Prep for Android (`lk.eudora.exams`)

Native Android app (Java, AndroidX, Material 3) that shows https://exams.eudora.lk in a full-screen WebView. The site
has its own bottom tabs, themes and sign-in, so the app only adds native touches: splash screen, back button through
the site's history, file picker for course-material uploads, external links in the phone's browser, offline screen
and a loading bar. Version 1.0.0 (versionCode 1, uploaded 30 Nov 2026 as a draft on the internal track), Android 8.0+ (minSdk 26), targetSdk 36. The package name can never
change once on Play. User agent ends with `EudoraExamsApp/<version> (Android)`.

## App features (2.x, Compose)

- Tabs: Home, Practice, Cards, Theory, Me (badges: due cards, unread inbox). Onboarding on first launch, splash exit animation.
- Settings: theme (system/light/dark), 5 colour palettes (`PALETTES` in `Ui.kt`, as the website themes), text size, vibration, sounds (ToneGenerator, off by default), daily reminder.
- Rounds: mark for review and the question grid in every mode, long-press to strike out an option, mock timer ring, save (bookmark) a question, "+10 XP" float, shake/glow.
- Results: Canvas domain bars, share the score as an image (`Share.kt`, FileProvider `${applicationId}.files`).
- Offline: question of the day, search over downloaded packs, saved questions (local; the website's list is shown and can be removed), score history chart (local `history.json`).
- Online screens: leaderboard, inbox, redeem an access key, plus achievements, study heatmap and a 25/5 focus timer.
- Launcher shortcuts in `res/xml/shortcuts.xml`; the debug copy in `src/debug/res/xml/` targets `lk.eudora.exams.debug`.
- "Remove animations" (animator scale 0) turns off screen transitions and decorative motion (`LocalReduceMotion`).

## Build
```sh
export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
cd exams/android && echo "sdk.dir=$ANDROID_HOME" > local.properties
./gradlew assembleDebug bundleRelease
```
- Debug (`lk.eudora.exams.debug`, "Exam Prep (test)") also opens the live site.
- Release is shrunk with R8 and signed with the upload key in `kiro/.secrets/exams-android/` (`upload.jks` +
  `keystore.properties`, git-ignored, created 30 Nov 2026). **Back the key up**: Play needs the same upload key for
  every update.

Upload key SHA-256: `19:1C:89:FB:EF:AD:D6:73:C0:6F:8A:D1:7F:6B:03:3C:BC:3E:05:22:99:44:29:CA:DE:93:33:C0:EF:0F:DF:CC`

## Store assets
`node exams/android/store/make_store_assets.mjs` (with `wrangler dev --port 8799` running in `exams/` and an empty
local D1) renders the icon, feature graphic and six phone screenshots. Listing texts: `store/listing.md`.

## Publish on Google Play
Owner's one-time steps (the API cannot create apps):
1. Play Console → Create app: "Exam Prep: Cloud Certifications", app, free. The package `lk.eudora.exams` is set by
   the first upload.
2. Users and permissions → give the service account (e-mail in `kiro/.secrets/google-service-account.json`,
   field `client_email`) release rights for this app (or account-wide, as for Udarata).

Then `python3 exams/android/play_upload.py` (dry run) and `--yes` for a draft internal-testing release; roll it out
in Play Console. Complete the store listing, App content (privacy policy, ads, data safety, target audience) and, for
production, Google's testing requirement for new personal developer accounts if it applies.
