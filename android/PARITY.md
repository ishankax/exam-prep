# Website vs Android app: feature parity (learner features)

Website: `public/app.js` (routes `#/...`). App: `app/src/main/java/lk/eudora/exams/`.
"Before" is the app as it was on 7 Dec 2026 (native 2.0 + big batch); "Now" is after the parity work (8 Dec 2026).
Admin screens and the Visual Lab belong to another agent (`Admin.kt`, `AdminApi.kt`, `Lab.kt`).

Counts (learner rows, 70): before yes 25 / partial 8 / no 37; now yes 66 / partial 4 / no 0.

| # | Website feature (route / widget) | Before | Now | Where in the app / what was done |
|---|---|---|---|---|
| 1 | Sign in / create account (name + PIN) | yes | yes | `LoginScreen` |
| 2 | Welcome slides / tour | yes | yes | `OnboardingScreen` (Settings > show tour again) |
| 3 | Home: greeting, stats, level card, XP bar | yes | yes | `HomeScreen` |
| 4 | Avatar picker (`users.avatar`, `/api/settings`) | no | yes | `Social.kt` `ProfileScreen`; tap the home greeting avatar or Me > Profile and avatar |
| 5 | Settings sync with the account (avatar, hide from leaderboard) | no | yes | `Feat.kt` (`/api/me`, `/api/settings`); switch on Profile screen |
| 6 | Exam countdown from the study-plan date | partial | yes | `HomeExtras.kt` countdown card, exam page banner |
| 7 | Daily challenge strip + daily challenge round (`mode: daily`) | no | yes | Home daily strip, exam page tile "Daily challenge"; `Online.kt`/`OnlineScreens.kt` server round |
| 8 | Today's plan (daily, 20 answers, due cards) | no | yes | `HomeExtras.kt` |
| 9 | Streak-at-risk nudge after 18:00 | no | yes | `HomeExtras.kt` ("Save my streak") |
| 10 | Flame size by streak | partial | yes | home stat flame |
| 11 | Streak shields (display) | no | yes | `ShieldChip` on Home and Me |
| 12 | Weekly goal (questions/week, confetti once a week) | no | yes | `HomeExtras.kt`, kept on the phone like the site |
| 13 | 26-week study calendar | yes | yes | Me tab `Heatmap` |
| 14 | Study-hours (24h) chart | no | yes | `HoursChart` (Home), hours logged on this phone |
| 15 | Weekly recap card (`/api/recap`) | no | yes | `RecapCard` on Home, hideable per week |
| 16 | Weekly report card image share | no | yes | `shareWeekReport` (recap card Share button) |
| 17 | Milestone toasts (100/250/.../5000 answers) | no | yes | `FeatHost` (`StatsScreens.kt`) |
| 18 | Level-up pop-up + confetti | no | yes | `FeatHost` dialog with `LevelBadge` |
| 19 | Question of the day | yes | yes | `QuestionOfTheDay` |
| 20 | Quick quiz (one True/False item) | no | yes | `QuickQuizDialog` from Home |
| 21 | AI study coach (7-day plan, tick tasks, today's tasks on home) | no | yes | `Coach.kt`: Practice tab tile, Home card, Me list |
| 22 | Exam list with vendor covers, readiness rings, locked/days-left chips | yes | yes | `ExamCard` |
| 23 | Add any certificate (`POST /api/exams`) | no | yes | `AddExamDialog` (Home "Your exams") |
| 24 | Exam page: practice modes (practice, mock, mistakes, lightning, saved, weak, domain) | yes | yes | `ExamScreen` (offline packs) |
| 25 | Harder round (`mode: harder`) | partial | yes | exam page tile, server round |
| 26 | Materials: upload course files / paste notes, list, delete; "materials" round | no | yes | `MaterialsScreen` (`ExamExtras.kt`), exam page |
| 27 | Study plan with exam date (`/api/plan`) | no | yes | `ExamExtras` plan card with date picker |
| 28 | Readiness radar per domain | no | yes | `RadarCard` on exam page |
| 29 | Journey map (first round ... mock passed) | no | yes | `JourneyCard` on exam page |
| 30 | Target score gauge per exam | no | yes | `TargetGauge` on exam page |
| 31 | "Where next?" suggested exams | no | yes | `ExamExtras` (exam page) and passed results |
| 32 | Official practice links per exam | no | yes | `ExamExtras` (opens browser) |
| 33 | Score chart | yes | yes | `HistoryChart` |
| 34 | One-question-per-screen rounds, swipe, cross-out | yes | yes | `RoundScreen` |
| 35 | Learn mode instant check + explanation | yes | yes | local; server rounds use `/api/rounds/:id/check` with theory excerpt |
| 36 | "I'm guessing" tick (guessed right still becomes a card) | no | yes | server rounds (`body.guessed`); local rounds record it for calibration |
| 37 | Confidence buttons (Sure/Unsure/Guess) + calibration chart | no | yes | `ConfidencePicker` in rounds, `CalibrationCard` on results |
| 38 | Mock exam simulator, timer, review grid | yes | yes | `RoundScreen`, `ReviewGrid` |
| 39 | Lightning round | yes | yes | `RoundScreen` |
| 40 | Sparkle, "+10 XP" floating, shake on wrong | yes | yes | `FloatingXp`, `OptionRow` |
| 41 | Save question (bookmark) | yes | yes | round top bar, results, `/api/bookmarks` for server rounds |
| 42 | Report a question (`/api/reports`) | no | yes | `ReportDialog`: round feedback, results, server rounds |
| 43 | AI tutor chat on a question (`/api/tutor`) | no | partial | `TutorBox` on server-round results (online, daily, challenge, harder, lesson). The server needs a round id, so offline/local rounds cannot use it |
| 44 | Results: score ring, domain table, missed deep dive, XP | yes | yes | `ResultScreen` / `OnlineResultScreen` |
| 45 | Domain donut | no | yes | `DomainDonut` on results |
| 46 | Time-per-question bars | no | yes | `TimeStrip` on results |
| 47 | Pace gauge vs real exam pace | no | yes | `PaceGauge` on results |
| 48 | Share score / score-card image | yes | yes | `shareResult` |
| 49 | Challenge a friend (create code) + play by code/link, scores board | no | yes | `Social.kt` `ChallengesScreen`/`ChallengeScreen`; result "Challenge a friend"; exam page tile |
| 50 | Study groups: create, join by code/link, board, leave, organiser delete | no | yes | `GroupsScreen`/`GroupScreen` (Practice tile, Home, Me) |
| 51 | Leaderboard (weekly XP) | yes | yes | `LeaderboardScreen` |
| 52 | Inbox | yes | yes | `InboxScreen` |
| 53 | Redeem access key, locked cards, expiry banner | yes | yes | `RedeemScreen` |
| 54 | True/False blitz (60 s, combo x5, best score) | no | yes | `BlitzScreen` (exam page tile) |
| 55 | Learn path: chapters -> lessons -> slides -> 3-question check, progress | no | yes | `Learn.kt` (exam page "Learn step by step") |
| 56 | Flashcards: due cards, swipe knew/again, shuffle/filter | yes | yes | `CardsScreen` |
| 57 | Theory: simple / full toggle | yes | yes | `TheoryScreen` |
| 58 | Online theory search (`/api/search`) | partial | yes | `OnlineSearch` in Search screen (offline search kept) |
| 59 | Chapter notes (`/api/notes`) | no | yes | `NotesPane` in theory tools |
| 60 | Highlights + "My highlights" (local) | no | yes | `TheoryTools` (long-press a paragraph), kept on the phone |
| 61 | Flashcard glossary popovers in theory | no | yes | `GlossaryDialog` (underlined terms) |
| 62 | Cheat sheet (chapter key ideas as PDF) | no | yes | `shareCheatSheet` (PdfDocument, share sheet) |
| 63 | Mark chapter read (`/api/theory/read`) | no | yes | `TheoryScreen` |
| 64 | Reading time, reading position restore, read aloud | yes | yes | `TheoryScreen` |
| 65 | Mermaid diagrams in theory | partial | partial | still a note "open on the website"; no Mermaid renderer natively |
| 66 | Print / save Saved questions as PDF | no | partial | saved list in the app; PDF export not added (cheat sheet PDF exists) |
| 67 | Mistake journal by exam and domain, "Got it now" | no | yes | `MistakesScreen` (Practice tile, exam page, Me) |
| 68 | Achievements / badge showcase | yes | yes | `AchievementsScreen` |
| 69 | Settings: themes, text size, sounds, vibration, reminder | yes | yes | `SettingsScreen` |
| 70 | Sunrise/sunset theme (auto light/dark by time) | no | yes | theme option "Sunrise/sunset" in Settings (light 06:00-18:00) (`Ui.kt`) |
| 71 | Focus timer 25/5 | yes | yes | `FocusScreen` |
| 72 | Offline banner, pull to refresh, shimmer skeletons | yes | yes | Home |
| 73 | Web push notifications | n/a | partial | WebView/native app cannot receive web push; inbox + daily reminder instead |
| - | Keyboard shortcuts, command palette, install card, mouse tilt | n/a | n/a | desktop/browser only |
| - | Admin page `#/admin/*` | other agent | other agent | `Admin.kt`, `AdminApi.kt` |
| - | Visual Lab `#/lab/*` | other agent | other agent | `Lab.kt` |
