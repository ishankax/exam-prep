package lk.eudora.exams

import android.content.Intent
import android.os.Bundle
import android.view.animation.AnticipateInterpolator
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.animation.*
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.MenuBook
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument

class MainActivity : ComponentActivity() {
    private val vm: AppViewModel by viewModels()
    override fun onCreate(savedInstanceState: Bundle?) {
        Api.init(this)
        val splash = installSplashScreen()
        super.onCreate(savedInstanceState)
        // Splash exit: the brand mark grows and fades out (skipped when the system removes animations).
        if (!animationsOff(this)) splash.setOnExitAnimationListener { p ->
            runCatching {
                p.iconView.animate().scaleX(1.8f).scaleY(1.8f).alpha(0f).setInterpolator(AnticipateInterpolator()).setDuration(380).start()
                p.view.animate().alpha(0f).setStartDelay(120).setDuration(320).withEndAction { p.remove() }.start()
            }.onFailure { p.remove() }
        }
        enableEdgeToEdge()
        if (android.os.Build.VERSION.SDK_INT >= 33 && androidx.core.content.ContextCompat.checkSelfPermission(this, android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED && Reminder.get(this).isNotEmpty())
            requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 1)
        vm.shortcut = intent?.getStringExtra("go")
        setContent { ExamTheme(vm.themeMode, vm.dynamicColor, vm.palette, vm.textScale) { App(vm) } }
    }
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        intent.getStringExtra("go")?.let { vm.shortcut = it }
    }
}

private data class Tab(val route: String, val label: String, val icon: ImageVector)
private val TABS = listOf(Tab("home", "Home", Icons.Rounded.Home), Tab("practice", "Practice", Icons.Rounded.PlayCircle), Tab("cardsHub", "Cards", Icons.Rounded.Style),
    Tab("library", "Theory", Icons.AutoMirrored.Rounded.MenuBook), Tab("me", "Me", Icons.Rounded.Person))

@Composable
fun App(vm: AppViewModel) {
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { vm.refresh() }
    if (!vm.onboarded) { OnboardingScreen { vm.setSetting("onboarded", true) }; return }
    if (vm.user == null) { LoginScreen(vm); return }
    val nav = rememberNavController()
    val route = nav.currentBackStackEntryAsState().value?.destination?.route
    val snack = remember { SnackbarHostState() }
    val reduce = LocalReduceMotion.current
    LaunchedEffect(vm.message) { vm.message?.let { snack.showSnackbar(it); vm.message = null } }
    // Launcher shortcuts: Quick round, Flashcards, Continue theory.
    LaunchedEffect(vm.shortcut) {
        val go = vm.shortcut ?: return@LaunchedEffect
        vm.shortcut = null
        val exam = vm.lastExam
        when {
            go == "quick" && exam != null && vm.startRound(exam, Mode.PRACTICE) == null -> nav.navigate("round")
            go == "quick" -> nav.navigate("practice")
            go == "cards" && exam != null -> nav.navigate("cards/$exam")
            go == "cards" -> nav.navigate("cardsHub")
            go == "theory" && exam != null -> nav.navigate("theory/$exam" + (vm.lastChapter(exam)?.let { "?ch=$it" } ?: ""))
            go == "theory" -> nav.navigate("library")
        }
    }
    val dueCards = vm.overview?.exams?.filter { !it.locked }?.sumOf { it.dueCards } ?: 0
    Scaffold(
        snackbarHost = { SnackbarHost(snack) },
        bottomBar = {
            AnimatedVisibility(route in TABS.map { it.route }, enter = slideInVertically { it }, exit = slideOutVertically { it }) {
                NavigationBar {
                    TABS.forEach { t ->
                        val sel = route == t.route
                        val scale by animateFloatAsState(if (sel && !reduce) 1.18f else 1f, spring(dampingRatio = .35f, stiffness = Spring.StiffnessMediumLow), label = "tab")
                        val badge = when (t.route) { "cardsHub" -> dueCards; "me" -> vm.unread; else -> 0 }
                        NavigationBarItem(sel, { nav.navigate(t.route) { popUpTo("home") { saveState = true }; launchSingleTop = true; restoreState = true } },
                            {
                                BadgedBox({ if (badge > 0) Badge(Modifier.semantics { contentDescription = if (t.route == "me") "$badge unread" else "$badge due" }) { Text(if (badge > 99) "99+" else "$badge") } }) {
                                    Icon(t.icon, null, Modifier.graphicsLayer { scaleX = scale; scaleY = scale; translationY = if (sel && !reduce) -2f else 0f })
                                }
                            }, label = { Text(t.label) })
                    }
                }
            }
        },
    ) { pad ->
        val tabs = TABS.map { it.route }
        NavHost(nav, "home", Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).padding(pad).consumeWindowInsets(pad),
            // Deeper screens slide in from the right, going back slides from the left; tabs cross-fade. None at all under "Remove animations".
            enterTransition = { if (reduce) EnterTransition.None else if (targetState.destination.route in tabs) fadeIn(tween(180)) else fadeIn(tween(220)) + slideInHorizontally(tween(260)) { it / 6 } },
            exitTransition = { if (reduce) ExitTransition.None else fadeOut(tween(160)) },
            popEnterTransition = { if (reduce) EnterTransition.None else fadeIn(tween(220)) + slideInHorizontally(tween(260)) { -it / 6 } },
            popExitTransition = { if (reduce) ExitTransition.None else fadeOut(tween(160)) + slideOutHorizontally(tween(200)) { it / 6 } }) {
            val back: () -> Unit = { nav.popBackStack() }
            val go: (String) -> Unit = { nav.navigate(it) }
            composable("home") { Box(Modifier.statusBarsPadding()) { HomeScreen(vm, go) { nav.navigate("exam/$it") } } }
            composable("practice") { Box(Modifier.statusBarsPadding()) { PracticeHub(vm, go) { nav.navigate("round") } } }
            composable("me") { Box(Modifier.statusBarsPadding()) { MeScreen(vm, go) } }
            composable("admin") { Box(Modifier.statusBarsPadding()) { if (vm.user?.isAdmin == true) AdminScreen(onBack = back, selfId = vm.user?.id) } }
            composable("lab?page={page}", listOf(navArgument("page") { type = NavType.StringType; nullable = true; defaultValue = null })) { b -> Box(Modifier.statusBarsPadding()) { LabScreen(onBack = back, page = b.arguments?.getString("page"), theme = vm.palette) } }
            composable("exam/{id}") { b -> val id = b.arguments?.getString("id")!!
                Box(Modifier.statusBarsPadding()) { ExamScreen(vm, id, back, { nav.navigate("round") }, { nav.navigate("cards/$id") }, { nav.navigate("theory/$id") }, { nav.navigate("redeem") }, go) } }
            composable("round") { RoundScreen(vm, { nav.navigate("result") { popUpTo("round") { inclusive = true } } }, back) }
            composable("result") { ResultScreen(vm, goOnline = { nav.navigate("oround") }, again = { vm.round?.let { r -> if (vm.startRound(r.examId, if (r.mode == Mode.MOCK) Mode.PRACTICE else r.mode) == null) nav.navigate("round") { popUpTo("result") { inclusive = true } } } }, home = { nav.popBackStack("home", false) }) }
            composable("cards/{id}") { b -> CardsScreen(vm, b.arguments?.getString("id")!!, back) }
            composable("theory/{id}?ch={ch}", listOf(navArgument("ch") { type = NavType.StringType; nullable = true; defaultValue = null })) { b ->
                TheoryScreen(vm, b.arguments?.getString("id")!!, b.arguments?.getString("ch"), back) }
            composable("library") { Box(Modifier.statusBarsPadding()) { ExamPicker(vm, "Theory", "Simple notes you can read offline.") { nav.navigate("theory/$it") } } }
            composable("cardsHub") { Box(Modifier.statusBarsPadding()) { ExamPicker(vm, "Flashcards", "Spaced repetition; missed questions become cards.") { nav.navigate("cards/$it") } } }
            composable("settings") { Box(Modifier.statusBarsPadding()) { SettingsScreen(vm, back) } }
            composable("saved") { SavedScreen(vm, back) }
            composable("search") { SearchScreen(vm, back) { exam, ch -> nav.navigate("theory/$exam?ch=$ch") } }
            composable("leaderboard") { LeaderboardScreen(vm, back) }
            composable("inbox") { InboxScreen(vm, back, go) }
            composable("redeem") { RedeemScreen(vm, back) }
            composable("focus") { FocusScreen(vm, back) }
            composable("badges") { AchievementsScreen(vm, back) }
            // Study tools that match the website (see PARITY.md)
            composable("profile") { ProfileScreen(vm, back) }
            composable("groups") { GroupsScreen(vm, back) { nav.navigate("group/$it") } }
            composable("group/{id}") { b -> GroupScreen(vm, b.arguments?.getString("id")!!, back) }
            composable("challenges") { ChallengesScreen(vm, back, { nav.navigate("challenge/$it") }) { nav.navigate("oround") } }
            composable("challenge/{code}") { b -> ChallengeScreen(vm, b.arguments?.getString("code")!!, back) { nav.navigate("oround") } }
            composable("coach") { CoachScreen(vm, back, go) }
            composable("mistakes") { MistakesScreen(vm, back) { nav.navigate("round") } }
            composable("learn/{id}") { b -> val id = b.arguments?.getString("id")!!
                LearnPathScreen(vm, id, back, { ch, l -> nav.navigate("learn/$id/$ch/$l") }) { nav.navigate("theory/$id") } }
            composable("learn/{id}/{ch}/{lesson}") { b -> val id = b.arguments?.getString("id")!!
                LessonScreen(vm, id, b.arguments?.getString("ch")!!, b.arguments?.getString("lesson")!!, back) { ch, l -> nav.navigate("learn/$id/$ch/$l") { popUpTo("learn/$id") } } }
            composable("blitz/{id}") { b -> BlitzScreen(vm, b.arguments?.getString("id")!!, back) }
            composable("materials/{id}") { b -> val id = b.arguments?.getString("id")!!; MaterialsScreen(vm, id, back) { nav.navigate("ostart/$id/materials") } }
            composable("ostart/{id}/{mode}") { b -> StartOnlineScreen(vm, b.arguments?.getString("id")!!, b.arguments?.getString("mode")!!, { nav.navigate("oround") { popUpTo("ostart/{id}/{mode}") { inclusive = true } } }, back) }
            composable("oround") { OnlineRoundScreen(vm, { nav.navigate("oresult") { popUpTo("oround") { inclusive = true } } }, back) }
            composable("oresult") { OnlineResultScreen(vm, { nav.popBackStack("home", false) }, vm.f.online?.takeIf { it.mode != "challenge" }?.let { r -> { nav.navigate("ostart/${r.examId}/${if (r.mode == "daily") "same" else r.mode}") { popUpTo("oresult") { inclusive = true } } } }) { nav.navigate("challenge/$it") } }
        }
    }
    FeatHost(vm)
}

@Composable
private fun ExamPicker(vm: AppViewModel, title: String, sub: String, open: (String) -> Unit) {
    androidx.compose.foundation.lazy.LazyColumn(contentPadding = PaddingValues(16.dp)) {
        item { Text(title, style = MaterialTheme.typography.headlineMedium); Text(sub, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(bottom = 8.dp)) }
        val list = vm.overview?.exams?.filter { !it.locked }.orEmpty()
        if (vm.overview == null && vm.online) items(3) { SkeletonCard(80) }
        items(list.size) { i -> val e = list[i]
            ClayCard(onClick = { open(e.id) }) {
                Text(e.name, fontWeight = androidx.compose.ui.text.font.FontWeight.Bold)
                Text(if (title == "Theory") "${e.theory} chapters${if (vm.store.hasPack(e.id)) " · offline" else " · download the exam first"}" else "${e.dueCards} due", color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}
private val Int.dp get() = androidx.compose.ui.unit.Dp(this.toFloat())
