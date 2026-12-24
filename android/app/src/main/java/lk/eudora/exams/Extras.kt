package lk.eudora.exams

import android.text.format.DateUtils
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.MenuBook
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
fun ScreenTop(title: String, back: (() -> Unit)?, actions: @Composable RowScope.() -> Unit = {}) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        if (back != null) IconButton(back) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, "Back") } else Spacer(Modifier.width(12.dp))
        Text(title, style = MaterialTheme.typography.headlineSmall, modifier = Modifier.weight(1f).semantics { heading() }, maxLines = 1, overflow = TextOverflow.Ellipsis)
        actions()
    }
}

// ---------- Onboarding: three photo pages, first launch only ----------
@Composable
fun OnboardingScreen(done: () -> Unit) {
    val pages = listOf(
        Triple(R.drawable.photo_onboard1, "Practise like the real exam", "Scenario questions weighted by the official syllabus, mock exams with the real timer, and clear explanations."),
        Triple(R.drawable.photo_onboard2, "Learn anywhere, even offline", "Download an exam once: questions, simple notes and flashcards work without internet and sync later."),
        Triple(R.drawable.photo_onboard3, "Build a streak, earn badges", "Daily questions, XP and levels, a study calendar and a focus timer keep you going to exam day."),
    )
    val state = rememberPagerState { pages.size }
    val scope = rememberCoroutineScope()
    Box(Modifier.fillMaxSize().background(Color.Black)) {
        HorizontalPager(state, Modifier.fillMaxSize()) { i ->
            val (img, title, body) = pages[i]
            Box(Modifier.fillMaxSize()) {
                Image(painterResource(img), null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize()
                    .graphicsLayer { val off = (state.currentPage - i) + state.currentPageOffsetFraction; translationX = off * size.width * .3f })
                Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color.Black.copy(alpha = .1f), Color.Black.copy(alpha = .55f), Color.Black.copy(alpha = .92f)))))
                Column(Modifier.align(Alignment.BottomStart).navigationBarsPadding().padding(start = 24.dp, end = 24.dp, bottom = 150.dp)) {
                    Text(title, color = Color.White, style = MaterialTheme.typography.headlineMedium)
                    Spacer(Modifier.height(10.dp))
                    Text(body, color = Color.White.copy(alpha = .92f), fontSize = 17.sp, lineHeight = 25.sp)
                }
            }
        }
        TextButton(done, Modifier.align(Alignment.TopEnd).statusBarsPadding().padding(8.dp).heightIn(min = 48.dp)) { Text("Skip", color = Color.White, fontWeight = FontWeight.Bold) }
        Column(Modifier.align(Alignment.BottomCenter).navigationBarsPadding().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Row(Modifier.padding(bottom = 18.dp).semantics { contentDescription = "Page ${state.currentPage + 1} of ${pages.size}" }, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                repeat(pages.size) { i ->
                    val w by animateDpAsState(if (state.currentPage == i) 28.dp else 10.dp, spring(dampingRatio = .6f), label = "dot")
                    Box(Modifier.height(10.dp).width(w).clip(CircleShape).background(if (state.currentPage == i) Color.White else Color.White.copy(alpha = .45f)))
                }
            }
            val last = state.currentPage == pages.size - 1
            PushButton(if (last) "Get started" else "Next", { if (last) done() else scope.launch { state.animateScrollToPage(state.currentPage + 1) } }, Modifier.fillMaxWidth(), Brand, Color.White,
                icon = if (last) Icons.Rounded.Check else null)
        }
    }
}

// ---------- Practice tab: quick start per downloaded exam, plus study tools ----------
@Composable
fun PracticeHub(vm: AppViewModel, go: (String) -> Unit, startRound: () -> Unit) {
    var msg by remember { mutableStateOf<String?>(null) }
    val exams = vm.overview?.exams?.filter { !it.locked }.orEmpty()
    val ids = remember(vm.packVersion.toMap()) { vm.store.packIds().toSet() }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(16.dp, 8.dp, 16.dp, 24.dp)) {
        item {
            PhotoHeader(VendorLook(MaterialTheme.colorScheme.primary, MaterialTheme.colorScheme.secondary, R.drawable.photo_lab, ""), 130) {
                Column(Modifier.align(Alignment.BottomStart).padding(20.dp)) {
                    Text("Practice", color = Color.White, style = MaterialTheme.typography.headlineMedium, modifier = Modifier.semantics { heading() })
                    Text("Quick rounds, tools and focus time.", color = Color.White.copy(alpha = .92f))
                }
            }
        }
        item { Box(Modifier.padding(top = 8.dp)) { LabCard(onOpen = { go("lab") }) } }
        item {
            Column(Modifier.padding(top = 8.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    ModeTile(Icons.Rounded.Search, "Search", "Questions and notes, offline", Modifier.weight(1f)) { go("search") }
                    ModeTile(Icons.Rounded.Bookmark, "Saved", "${(vm.saved + vm.serverSaved).distinctBy { it.q.id }.size} saved questions", Modifier.weight(1f)) { go("saved") }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    ModeTile(Icons.Rounded.HourglassTop, "Focus timer", "25 minutes study, 5 minutes break", Modifier.weight(1f)) { go("focus") }
                    ModeTile(Icons.Rounded.Leaderboard, "Leaderboard", "This week's XP", Modifier.weight(1f), enabled = vm.online) { go("leaderboard") }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    ModeTile(Icons.Rounded.EditNote, "Mistake journal", "${vm.f.journal.size} to fix, by domain", Modifier.weight(1f)) { go("mistakes") }
                    ModeTile(Icons.Rounded.Lightbulb, "Study coach", "A 7-day plan for you", Modifier.weight(1f), enabled = vm.online) { go("coach") }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    ModeTile(Icons.Rounded.Groups, "Study groups", "Class and friends board", Modifier.weight(1f), enabled = vm.online) { go("groups") }
                    ModeTile(Icons.Rounded.Groups, "Challenges", "Beat a friend's score", Modifier.weight(1f), enabled = vm.online) { go("challenges") }
                }
            }
        }
        msg?.let { item { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(8.dp)) } }
        item { Text("Start a round", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(top = 14.dp)) }
        if (exams.isEmpty()) item { ClayCard { Text("Your exams appear here after you sign in online.") } }
        items(exams, key = { it.id }) { e ->
            ClayCard(onClick = { go("exam/${e.id}") }) {
                Text(e.name, fontWeight = FontWeight.Bold, maxLines = 2)
                if (e.id !in ids) Text("Download it on the exam page to practise offline.", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                else Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    PushButton("Quick round", { msg = vm.startRound(e.id, Mode.PRACTICE); if (msg == null) startRound() }, Modifier.weight(1f), icon = Icons.Rounded.PlayArrow)
                    PushButton("Mistakes", { msg = vm.startRound(e.id, Mode.MISTAKES); if (msg == null) startRound() }, Modifier.weight(1f), MaterialTheme.colorScheme.surfaceVariant, MaterialTheme.colorScheme.onSurface, icon = Icons.Rounded.Replay)
                }
            }
        }
    }
}

// ---------- Me tab: level, streak calendar, links ----------
@Composable
fun MeScreen(vm: AppViewModel, go: (String) -> Unit) {
    val o = vm.overview
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(16.dp, 8.dp, 16.dp, 24.dp)) {
        item {
            PhotoHeader(VendorLook(MaterialTheme.colorScheme.primary, MaterialTheme.colorScheme.secondary, R.drawable.photo_streak, ""), 170) {
                Row(Modifier.fillMaxSize().padding(20.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box { LevelBadge(o?.level?.level ?: 1, 64); Box(Modifier.align(Alignment.BottomEnd).offset(8.dp, 8.dp).clip(CircleShape).background(Color.White).padding(2.dp)) { AvatarBadge(vm.f.avatar, vm.user?.name ?: "?", 26) } }
                    Spacer(Modifier.width(20.dp))
                    Column(Modifier.weight(1f)) {
                        Text(vm.user?.name ?: "", color = Color.White, style = MaterialTheme.typography.headlineSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text("${o?.level?.xp ?: 0} XP · ${o?.streak ?: 0}-day streak", color = Color.White.copy(alpha = .92f))
                    }
                    IconButton({ go("settings") }, Modifier.clip(CircleShape).background(Color.White.copy(alpha = .2f))) { Icon(Icons.Rounded.Settings, "Settings", tint = Color.White) }
                }
            }
        }
        item {
            ClayCard(Modifier.padding(top = 8.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    val flame = if (LocalReduceMotion.current) 1f else rememberInfiniteTransition(label = "mf").animateFloat(1f, 1.15f, infiniteRepeatable(tween(700), RepeatMode.Reverse), label = "mfs").value
                    Icon(Icons.Rounded.LocalFireDepartment, null, tint = Color(0xFFF97316), modifier = Modifier.size(34.dp).graphicsLayer { scaleX = flame; scaleY = flame })
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        Text("${o?.streak ?: 0}-day streak", fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
                        Text(if ((o?.streak ?: 0) > 0) "Answer a question today to keep it going." else "Answer a question today to start one.", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
                if (streakShields(o?.streak ?: 0) > 0) { Spacer(Modifier.height(8.dp)); ShieldChip(o?.streak ?: 0) }
                Spacer(Modifier.height(12.dp))
                Heatmap(o?.calendar.orEmpty())
            }
        }
        item {
            val links = listOf(
                Triple(Icons.Rounded.EmojiEvents, "Achievements", "badges"), Triple(Icons.Rounded.Inbox, "Inbox", "inbox"),
                Triple(Icons.Rounded.Leaderboard, "Leaderboard", "leaderboard"), Triple(Icons.Rounded.Key, "Redeem an access key", "redeem"),
                Triple(Icons.Rounded.Bookmark, "Saved questions", "saved"), Triple(Icons.Rounded.HourglassTop, "Focus timer", "focus"),
                Triple(Icons.Rounded.Face, "Profile and avatar", "profile"), Triple(Icons.Rounded.EditNote, "Mistake journal", "mistakes"), Triple(Icons.Rounded.Lightbulb, "Study coach", "coach"),
                Triple(Icons.Rounded.Groups, "Study groups", "groups"), Triple(Icons.Rounded.Groups, "Friend challenges", "challenges"), Triple(Icons.Rounded.Search, "Search notes", "search"),
                Triple(Icons.Rounded.Science, "Visual Lab", "lab"),
                Triple(Icons.Rounded.Settings, "Settings", "settings"),
            ) + if (vm.user?.isAdmin == true) listOf(Triple(Icons.Rounded.AdminPanelSettings, "Admin console", "admin")) else emptyList()
            ClayCard {
                links.forEach { (ic, t, r) ->
                    Row(Modifier.fillMaxWidth().heightIn(min = 52.dp).clip(RoundedCornerShape(12.dp)).clickable { go(r) }.padding(horizontal = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(ic, null, tint = MaterialTheme.colorScheme.primary)
                        Spacer(Modifier.width(14.dp))
                        Text(t, Modifier.weight(1f), fontWeight = FontWeight.SemiBold)
                        if (r == "inbox" && vm.unread > 0) Badge { Text("${vm.unread}") }
                        Icon(Icons.Rounded.ChevronRight, null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        }
    }
}

// ---------- Saved questions (app + website) ----------
@Composable
fun SavedScreen(vm: AppViewModel, back: () -> Unit) {
    LaunchedEffect(Unit) { vm.loadServerSaved() }
    val list = (vm.saved + vm.serverSaved).distinctBy { it.q.id }.sortedByDescending { it.ts }
    val names = vm.overview?.exams?.associate { it.id to it.name }.orEmpty()
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding()) {
        val ctx = androidx.compose.ui.platform.LocalContext.current
        ScreenTop("Saved questions", back) {
            if (list.isNotEmpty()) IconButton({ sharePdf(ctx, "Saved questions", list.flatMap { s -> listOf("## ${names[s.exam] ?: s.exam}", s.q.question) + s.q.options.entries.mapIndexed { i, (k, v) -> "- ${Logic.letter(i)}. $v" + if (k in s.q.correct) "  (correct)" else "" } + listOf(s.q.rationale, "") }, "saved-questions.pdf", "Eudora Exam Prep · study aid, not official exam content") }) { Icon(Icons.Rounded.PictureAsPdf, "Share saved questions as PDF") }
        }
        if (list.isEmpty()) EmptyState(Icons.Rounded.BookmarkBorder, "Nothing saved yet", "Tap the bookmark in a round or on a result to keep a question here.")
        LazyColumn(contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 24.dp)) {
            items(list, key = { it.q.id }) { s -> QuestionCard(s.q, names[s.exam] ?: s.exam, saved = true) { vm.toggleSaved(s.exam, s.q) } }
        }
    }
}

@Composable
private fun QuestionCard(q: Question, exam: String, saved: Boolean? = null, toggle: () -> Unit = {}) {
    var open by rememberSaveable(q.id) { mutableStateOf(false) }
    ClayCard(onClick = { open = !open }) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) { Text(exam, fontSize = 12.sp, color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold, maxLines = 1); if (q.domain.isNotBlank()) Text(q.domain, fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1) }
            if (saved != null) IconButton(toggle) { Icon(if (saved) Icons.Rounded.Bookmark else Icons.Rounded.BookmarkBorder, if (saved) "Remove from saved" else "Save question", tint = MaterialTheme.colorScheme.primary) }
        }
        Text(q.question, Modifier.padding(top = 6.dp), maxLines = if (open) Int.MAX_VALUE else 3, overflow = TextOverflow.Ellipsis, fontWeight = FontWeight.SemiBold)
        AnimatedVisibility(open) {
            Column(Modifier.padding(top = 8.dp)) {
                q.options.entries.forEachIndexed { i, (k, v) ->
                    val right = k in q.correct
                    Text("${Logic.letter(i)}. $v", Modifier.padding(vertical = 2.dp), color = if (right) Ok else MaterialTheme.colorScheme.onSurface, fontWeight = if (right) FontWeight.Bold else FontWeight.Normal, fontSize = 14.sp)
                }
                if (q.rationale.isNotBlank()) Text(q.rationale, Modifier.padding(top = 6.dp), fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, lineHeight = 20.sp)
            }
        }
    }
}

@Composable
fun EmptyState(icon: ImageVector, title: String, body: String) {
    Column(Modifier.fillMaxWidth().padding(32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.size(88.dp).clip(CircleShape).background(MaterialTheme.colorScheme.primaryContainer), contentAlignment = Alignment.Center) { Icon(icon, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(40.dp)) }
        Text(title, style = MaterialTheme.typography.titleMedium, modifier = Modifier.padding(top = 14.dp))
        Text(body, textAlign = TextAlign.Center, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 4.dp))
    }
}

// ---------- Offline search across downloaded questions and theory ----------
private data class Hit(val exam: String, val examName: String, val q: Question?, val ch: Chapter?, val snippet: String)

@Composable
fun SearchScreen(vm: AppViewModel, back: () -> Unit, openChapter: (String, String) -> Unit) {
    var text by rememberSaveable { mutableStateOf("") }
    var hits by remember { mutableStateOf<List<Hit>?>(null) }
    LaunchedEffect(text) {
        val words = text.lowercase().split(Regex("\\s+")).filter { it.length > 1 }
        if (words.isEmpty()) { hits = null; return@LaunchedEffect }
        delay(250) // debounce typing
        hits = withContext(Dispatchers.Default) {
            val out = mutableListOf<Hit>()
            for (id in vm.store.packIds()) {
                val p = vm.packOf(id) ?: continue
                for (c in p.theory) { val body = (c.simple ?: c.md); val l = (c.title + " " + body).lowercase()
                    if (words.all { it in l }) out += Hit(id, p.name, null, c, snippet(body, words[0])) }
                for (q in p.questions) { val l = (q.question + " " + q.options.values.joinToString(" ")).lowercase()
                    if (words.all { it in l }) out += Hit(id, p.name, q, null, "") ; if (out.size > 80) break }
            }
            out.sortedBy { if (it.ch != null) 0 else 1 }.take(60)
        }
    }
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding()) {
        ScreenTop("Search", back)
        OutlinedTextField(text, { text = it }, Modifier.fillMaxWidth().padding(horizontal = 16.dp), label = { Text("Search questions and notes") }, singleLine = true,
            leadingIcon = { Icon(Icons.Rounded.Search, null) }, trailingIcon = { if (text.isNotEmpty()) IconButton({ text = "" }) { Icon(Icons.Rounded.Close, "Clear search") } },
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search))
        var onlineMode by rememberSaveable { mutableStateOf(false) }
        FilterChip(onlineMode, { onlineMode = !onlineMode }, { Text("Search every exam online") }, Modifier.padding(horizontal = 16.dp).heightIn(min = 48.dp), enabled = vm.online, leadingIcon = { Icon(Icons.Rounded.Cloud, null, Modifier.size(18.dp)) })
        if (onlineMode) { OnlineSearch(text, openChapter); return@Column }
        val h = hits
        when {
            vm.store.packIds().isEmpty() -> EmptyState(Icons.Rounded.CloudDownload, "Nothing downloaded", "Search works on downloaded exams. Open an exam and tap Download.")
            h == null -> Text("Works offline on your downloaded exams.", Modifier.padding(16.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
            h.isEmpty() -> EmptyState(Icons.Rounded.SearchOff, "No matches", "Try fewer or different words.")
            else -> LazyColumn(contentPadding = PaddingValues(16.dp, 8.dp, 16.dp, 24.dp)) {
                item { Text("${h.size} result${if (h.size == 1) "" else "s"}", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                items(h) { hit ->
                    if (hit.ch != null) ClayCard(onClick = { openChapter(hit.exam, hit.ch.id) }) {
                        Row(verticalAlignment = Alignment.CenterVertically) { Icon(Icons.AutoMirrored.Rounded.MenuBook, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp)); Text("  ${hit.examName}", fontSize = 12.sp, color = MaterialTheme.colorScheme.primary, maxLines = 1) }
                        Text(hit.ch.title, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 4.dp))
                        Text(hit.snippet, fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 3)
                    } else hit.q?.let { QuestionCard(it, hit.examName) }
                }
            }
        }
    }
}
private fun snippet(body: String, w: String): String {
    val i = body.lowercase().indexOf(w).coerceAtLeast(0)
    return "…" + body.substring((i - 60).coerceAtLeast(0), (i + 120).coerceAtMost(body.length)).replace(Regex("[#*`|]"), "").replace('\n', ' ') + "…"
}

// ---------- Leaderboard (weekly XP, from the website) ----------
@Composable
fun LeaderboardScreen(vm: AppViewModel, back: () -> Unit) {
    var data by remember { mutableStateOf<Pair<List<LeaderRow>, LeaderRow?>?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(Unit) { runCatching { vm.leaderboard() }.onSuccess { data = it }.onFailure { err = it.message ?: "Could not load" } }
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding()) {
        ScreenTop("Leaderboard", back)
        Text("XP earned this week (since Monday, Sri Lanka time). Names only.", Modifier.padding(horizontal = 16.dp), fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
        val d = data
        when {
            err != null -> EmptyState(Icons.Rounded.CloudOff, "Leaderboard needs internet", err!!)
            d == null -> Column(Modifier.padding(16.dp)) { repeat(5) { SkeletonCard(64) } }
            else -> LazyColumn(contentPadding = PaddingValues(16.dp, 8.dp, 16.dp, 24.dp)) {
                if (d.first.isEmpty()) item { EmptyState(Icons.Rounded.Leaderboard, "No XP yet this week", "Finish a round to get on the board.") }
                items(d.first) { r -> LeaderLine(r) }
                d.second?.takeIf { me -> d.first.none { it.me } }?.let { me -> item { Text("You", Modifier.padding(top = 12.dp), fontWeight = FontWeight.Bold); LeaderLine(me) } }
            }
        }
    }
}
@Composable
private fun LeaderLine(r: LeaderRow) {
    val medal = when (r.rank) { 1 -> Color(0xFFF5C542); 2 -> Color(0xFFB8C2CC); 3 -> Color(0xFFD08A4E); else -> null }
    Row(Modifier.padding(vertical = 4.dp).fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(if (r.me) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surface)
        .heightIn(min = 56.dp).padding(horizontal = 14.dp).semantics(mergeDescendants = true) {}, verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(36.dp).clip(CircleShape).background(medal ?: MaterialTheme.colorScheme.surfaceVariant), contentAlignment = Alignment.Center) {
            Text("${r.rank}", fontWeight = FontWeight.Black, color = if (medal != null) Color(0xFF171A2E) else MaterialTheme.colorScheme.onSurface)
        }
        Spacer(Modifier.width(12.dp))
        Text(r.name + if (r.me) " (you)" else "", Modifier.weight(1f), fontWeight = if (r.me) FontWeight.ExtraBold else FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis,
            color = if (r.me) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onSurface)
        Text("${r.xp} XP", fontWeight = FontWeight.Bold, color = if (r.me) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.primary)
    }
}

// ---------- Inbox (website notifications) ----------
@Composable
fun InboxScreen(vm: AppViewModel, back: () -> Unit, go: (String) -> Unit) {
    var items by remember { mutableStateOf<List<InboxItem>?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    val load = { scope.launch { runCatching { vm.inbox() }.onSuccess { items = it; err = null }.onFailure { err = it.message ?: "Could not load" } } }
    LaunchedEffect(Unit) { load() }
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding()) {
        ScreenTop("Inbox", back) {
            if (items?.any { !it.read } == true) TextButton({ scope.launch { runCatching { vm.markRead(null) }; load() } }, Modifier.heightIn(min = 48.dp)) { Text("Mark all read") }
        }
        val l = items
        when {
            err != null -> EmptyState(Icons.Rounded.CloudOff, "Inbox needs internet", err!!)
            l == null -> Column(Modifier.padding(16.dp)) { repeat(4) { SkeletonCard(80) } }
            l.isEmpty() -> EmptyState(Icons.Rounded.Inbox, "No messages", "Streak reminders, due cards and challenge news show up here.")
            else -> LazyColumn(contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 24.dp)) {
                items(l, key = { it.id }) { n ->
                    ClayCard(onClick = {
                        if (!n.read) scope.launch { runCatching { vm.markRead(n.id) }; load() }
                        when { n.url?.contains("redeem") == true -> go("redeem"); n.url?.contains("cards") == true -> go("cardsHub") }
                    }) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            if (!n.read) Box(Modifier.size(10.dp).clip(CircleShape).background(MaterialTheme.colorScheme.secondary).semantics { contentDescription = "Unread" })
                            if (!n.read) Spacer(Modifier.width(8.dp))
                            Text(n.title, Modifier.weight(1f), fontWeight = if (n.read) FontWeight.SemiBold else FontWeight.ExtraBold)
                        }
                        Text(n.body, fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 4.dp))
                        Text(DateUtils.getRelativeTimeSpanString(n.createdAt).toString(), fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 4.dp))
                    }
                }
            }
        }
    }
}

// ---------- Redeem an access key (EXAM-XXXX-XXXX-XXXX) ----------
@Composable
fun RedeemScreen(vm: AppViewModel, back: () -> Unit) {
    var field by remember { mutableStateOf(TextFieldValue("")) }
    var busy by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf<String?>(null) }
    var unlocked by remember { mutableStateOf<List<String>?>(null) }
    var confetti by remember { mutableIntStateOf(0) }
    val fx = rememberFx(vm)
    val scope = rememberCoroutineScope()
    val body = field.text
    val ready = body.length == 14
    val submit = {
        busy = true; err = null
        scope.launch {
            runCatching { vm.redeem("EXAM-$body") }.onSuccess { unlocked = it; confetti++; fx.done() }.onFailure { err = it.message ?: "Could not redeem"; fx.wrong() }
            busy = false
        }
    }
    Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding().imePadding()) {
            ScreenTop("Redeem an access key", back)
            Column(Modifier.padding(16.dp)) {
                val open = unlocked != null
                val turn by animateFloatAsState(if (open) 1f else 0f, spring(dampingRatio = .45f, stiffness = 120f), label = "lock")
                Box(Modifier.align(Alignment.CenterHorizontally).size(120.dp).graphicsLayer { scaleX = 1f + .15f * turn; scaleY = scaleX; rotationZ = -12f * turn }
                    .clip(CircleShape).background(if (open) Ok.copy(alpha = .18f) else MaterialTheme.colorScheme.primaryContainer), contentAlignment = Alignment.Center) {
                    Icon(if (open) Icons.Rounded.LockOpen else Icons.Rounded.Lock, if (open) "Unlocked" else null, tint = if (open) Ok else MaterialTheme.colorScheme.primary, modifier = Modifier.size(56.dp))
                }
                Spacer(Modifier.height(16.dp))
                if (open) {
                    Text("Unlocked!", style = MaterialTheme.typography.headlineSmall, modifier = Modifier.align(Alignment.CenterHorizontally))
                    unlocked!!.forEach { Text(it, Modifier.align(Alignment.CenterHorizontally).padding(top = 4.dp), fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center) }
                    PushButton("Done", back, Modifier.fillMaxWidth().padding(top = 16.dp))
                } else {
                    Text("Enter the key you bought. It unlocks the exams on it for a number of days, added on top of any access you still have.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Spacer(Modifier.height(12.dp))
                    OutlinedTextField(field, { v -> val t = Logic.keyBody(v.text); field = TextFieldValue(t, TextRange(t.length)); err = null },
                        Modifier.fillMaxWidth(), label = { Text("Access key") }, prefix = { Text("EXAM-", fontFamily = FontFamily.Monospace) }, singleLine = true,
                        textStyle = LocalTextStyle.current.copy(fontFamily = FontFamily.Monospace, fontSize = 18.sp, letterSpacing = 1.sp), isError = err != null,
                        supportingText = { Text(err ?: "12 letters and digits. 0, O, 1 and I are never used.") },
                        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters, autoCorrectEnabled = false, imeAction = ImeAction.Done),
                        keyboardActions = KeyboardActions(onDone = { if (ready && !busy) submit() }))
                    PushButton(if (busy) "Checking…" else "Redeem", { submit() }, Modifier.fillMaxWidth().padding(top = 8.dp), enabled = ready && !busy && vm.online, icon = Icons.Rounded.Key)
                    if (!vm.online) Text("Redeeming needs internet.", Modifier.padding(top = 8.dp), color = MaterialTheme.colorScheme.error)
                }
            }
        }
        Confetti(confetti)
    }
}

// ---------- Focus timer: 25 min focus, 5 min break (no notification; keeps the screen on while running) ----------
@Composable
fun FocusScreen(vm: AppViewModel, back: () -> Unit) {
    val fx = rememberFx(vm)
    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
    val running = vm.focusEndsAt != null
    LaunchedEffect(running) { while (vm.focusEndsAt != null) { now = System.currentTimeMillis(); if (now >= vm.focusEndsAt!!) { fx.done(); vm.focusReset(!vm.focusBreak) }; delay(250) } }
    val view = LocalView.current
    DisposableEffect(running) { view.keepScreenOn = running; onDispose { view.keepScreenOn = false } }
    val left = vm.focusEndsAt?.let { (it - now).coerceAtLeast(0) } ?: vm.focusLeftMs
    val frac = left.toFloat() / vm.focusTotal()
    val color = if (vm.focusBreak) Ok else MaterialTheme.colorScheme.primary
    val track = MaterialTheme.colorScheme.surfaceVariant
    val breathe = if (running && !LocalReduceMotion.current) rememberInfiniteTransition(label = "fb").animateFloat(1f, 1.03f, infiniteRepeatable(tween(2000), RepeatMode.Reverse), label = "fbs").value else 1f
    val sec = left / 1000
    val label = "%d:%02d".format(sec / 60, sec % 60)
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding()) {
        ScreenTop("Focus timer", back)
        PhotoHeader(VendorLook(color, color.copy(alpha = .6f), R.drawable.photo_focus, ""), 110, Modifier.padding(horizontal = 16.dp)) {
            Column(Modifier.align(Alignment.CenterStart).padding(20.dp)) {
                Text(if (vm.focusBreak) "Break time" else "Focus time", color = Color.White, style = MaterialTheme.typography.titleLarge)
                Text(if (vm.focusBreak) "Stand up, stretch, drink some water." else "One topic, phone face down, no tabs.", color = Color.White.copy(alpha = .92f))
            }
        }
        Box(Modifier.fillMaxWidth().weight(1f).padding(24.dp), contentAlignment = Alignment.Center) {
            Canvas(Modifier.fillMaxWidth(.8f).aspectRatio(1f).graphicsLayer { scaleX = breathe; scaleY = breathe }.semantics { contentDescription = "${if (vm.focusBreak) "Break" else "Focus"}, $label left" }) {
                drawArc(track, 0f, 360f, false, style = Stroke(18.dp.toPx()))
                drawArc(color, -90f, 360f * frac, false, style = Stroke(18.dp.toPx(), cap = StrokeCap.Round))
            }
            Text(label, fontSize = 56.sp, fontWeight = FontWeight.Black, color = MaterialTheme.colorScheme.onSurface)
        }
        Row(Modifier.padding(16.dp).navigationBarsPadding(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            PushButton(if (running) "Pause" else if (left < vm.focusTotal()) "Resume" else "Start", { if (running) vm.focusPause() else vm.focusStart(); fx.tap() }, Modifier.weight(1f),
                icon = if (running) Icons.Rounded.Pause else Icons.Rounded.PlayArrow)
            PushButton("Reset", { vm.focusReset(); fx.tap() }, Modifier.weight(1f), MaterialTheme.colorScheme.surfaceVariant, MaterialTheme.colorScheme.onSurface, icon = Icons.Rounded.RestartAlt)
        }
        Row(Modifier.padding(horizontal = 16.dp).padding(bottom = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(!vm.focusBreak, { vm.focusReset(false) }, { Text("Focus 25 min") }, Modifier.heightIn(min = 48.dp))
            FilterChip(vm.focusBreak, { vm.focusReset(true) }, { Text("Break 5 min") }, Modifier.heightIn(min = 48.dp))
        }
    }
}

// ---------- Achievements: locked silhouettes, unlock animation for newly earned ones ----------
data class Award(val id: String, val icon: ImageVector, val title: String, val how: String, val have: Int, val need: Int) { val got get() = have >= need }

fun badgesFor(o: Overview?, history: List<HistoryItem>): List<Award> {
    val answered = o?.exams?.sumOf { it.answered } ?: 0
    val rounds = maxOf(o?.exams?.sumOf { it.rounds } ?: 0, history.size)
    val level = o?.level?.level ?: 1
    val lightning = maxOf(o?.lightning ?: 0, history.count { it.mode == Mode.LIGHTNING.name })
    return listOf(
        Award("r1", Icons.Rounded.PlayArrow, "First round", "Finish a practice round", rounds, 1),
        Award("r10", Icons.Rounded.GpsFixed, "Ten rounds", "Finish 10 rounds", rounds, 10),
        Award("a100", Icons.Rounded.CheckCircle, "100 answers", "Answer 100 questions", answered, 100),
        Award("a500", Icons.Rounded.EmojiEvents, "500 answers", "Answer 500 questions", answered, 500),
        Award("s3", Icons.Rounded.LocalFireDepartment, "3-day streak", "Study 3 days in a row", o?.streak ?: 0, 3),
        Award("s7", Icons.Rounded.Whatshot, "7-day streak", "Study a whole week", o?.streak ?: 0, 7),
        Award("l5", Icons.Rounded.Route, "Learner", "Finish 5 lessons", o?.lessonsDone ?: 0, 5),
        Award("l25", Icons.Rounded.Lightbulb, "Scholar", "Finish 25 lessons", o?.lessonsDone ?: 0, 25),
        Award("pd", Icons.Rounded.Verified, "Perfect day", "Score 5/5 in a daily challenge", o?.perfectDailies ?: 0, 1),
        Award("d7", Icons.Rounded.CalendarMonth, "Daily devotee", "Finish 7 daily challenges", o?.dailies ?: 0, 7),
        Award("lt1", Icons.Rounded.Bolt, "Lightning fast", "Finish a lightning round", lightning, 1),
        Award("lt10", Icons.Rounded.FlashOn, "Storm chaser", "Finish 10 lightning rounds", lightning, 10),
        Award("v5", Icons.Rounded.Star, "Level 5", "Reach level 5", level, 5),
        Award("v10", Icons.Rounded.WorkspacePremium, "Level 10", "Reach level 10", level, 10),
        Award("m30", Icons.Rounded.Event, "Month of study", "Study on 30 different days", o?.studyDays ?: 0, 30),
        Award("m100", Icons.Rounded.RocketLaunch, "Centurion", "Study on 100 different days", o?.studyDays ?: 0, 100),
        Award("p100", Icons.Rounded.MilitaryTech, "Perfect round", "Score 100% in a round on this phone", history.count { it.pct == 100 }, 1),
    )
}

@Composable
fun AchievementsScreen(vm: AppViewModel, back: () -> Unit) {
    val list = badgesFor(vm.overview, vm.history)
    val seen = remember { vm.badgesSeen() }
    val fresh = list.filter { it.got && it.id !in seen }.map { it.id }.toSet()
    var confetti by remember { mutableIntStateOf(0) }
    val fx = rememberFx(vm)
    LaunchedEffect(Unit) { if (fresh.isNotEmpty()) { delay(300); confetti++; fx.done() }; vm.markBadgesSeen(list.filter { it.got }.map { it.id }.toSet()) }
    Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding()) {
            ScreenTop("Achievements", back)
            Text("${list.count { it.got }} of ${list.size} earned", Modifier.padding(horizontal = 16.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
            LazyVerticalGrid(GridCells.Adaptive(104.dp), contentPadding = PaddingValues(16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                items(list, key = { it.id }) { b -> BadgeTile(b, b.id in fresh) }
            }
        }
        Confetti(confetti)
    }
}

@Composable
private fun BadgeTile(b: Award, isNew: Boolean) {
    val reduce = LocalReduceMotion.current
    val pop = remember { Animatable(if (isNew && !reduce) 0f else 1f) }
    LaunchedEffect(isNew) { if (isNew && !reduce) { delay(250); pop.animateTo(1f, spring(dampingRatio = .4f, stiffness = 200f)) } }
    val gold = listOf(Color(0xFFFACC15), Color(0xFFF97316))
    Column(Modifier.clip(RoundedCornerShape(20.dp)).background(MaterialTheme.colorScheme.surface).padding(12.dp)
        .semantics(mergeDescendants = true) { contentDescription = "${b.title}: ${if (b.got) "earned" else "locked, ${minOf(b.have, b.need)} of ${b.need}"}. ${b.how}" },
        horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.size(64.dp).graphicsLayer { scaleX = .4f + .6f * pop.value; scaleY = scaleX; rotationZ = (1 - pop.value) * -90f }, contentAlignment = Alignment.Center) {
            Box(Modifier.fillMaxSize().clip(CircleShape).background(if (b.got) Brush.linearGradient(gold) else Brush.linearGradient(listOf(MaterialTheme.colorScheme.surfaceVariant, MaterialTheme.colorScheme.outlineVariant))))
            Icon(b.icon, null, tint = if (b.got) Color.White else MaterialTheme.colorScheme.outline, modifier = Modifier.size(32.dp))
            if (!b.got) Icon(Icons.Rounded.Lock, null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.align(Alignment.BottomEnd).size(18.dp).clip(CircleShape).background(MaterialTheme.colorScheme.surface).padding(2.dp))
        }
        Text(b.title, fontWeight = FontWeight.ExtraBold, fontSize = 13.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 8.dp), maxLines = 2)
        Text(if (b.got) (if (isNew) "New!" else "Earned") else "${minOf(b.have, b.need)}/${b.need}", fontSize = 12.sp, color = if (b.got) Ok else MaterialTheme.colorScheme.onSurfaceVariant, fontWeight = FontWeight.Bold)
        if (!b.got) LinearProgressIndicator({ minOf(b.have, b.need).toFloat() / b.need }, Modifier.padding(top = 6.dp).fillMaxWidth().height(6.dp).clip(CircleShape))
    }
}
