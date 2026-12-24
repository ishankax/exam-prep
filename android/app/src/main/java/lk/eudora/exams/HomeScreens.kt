package lk.eudora.exams

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.*
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material.icons.automirrored.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.util.Calendar
import androidx.compose.foundation.clickable
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.saveable.rememberSaveable

// ---------- Sign in ----------
@Composable
fun LoginScreen(vm: AppViewModel) {
    var name by remember { mutableStateOf("") }
    var pin by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    val go = { create: Boolean -> busy = true; error = null; vm.login(name, pin, create) { busy = false; error = it } }
    // Scrolls so the keyboard never squeezes the Sign in button.
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding().imePadding()
        .verticalScroll(androidx.compose.foundation.rememberScrollState()).padding(16.dp)) {
        PhotoHeader(VendorLook(Brand, Accent, R.drawable.photo_login, ""), 230) {
            Column(Modifier.align(Alignment.BottomStart).padding(20.dp)) {
                Chip("Huawei · AWS · Azure · Kubernetes · Google · Terraform", Color.White.copy(alpha = .2f), Color.White)
                Spacer(Modifier.height(10.dp))
                Text("Pass your cloud certification", color = Color.White, style = MaterialTheme.typography.headlineMedium)
                Text("Practice offline, learn with simple notes, and track your readiness.", color = Color.White.copy(alpha = .9f))
            }
        }
        Spacer(Modifier.height(18.dp))
        ClayCard {
            OutlinedTextField(name, { name = it }, label = { Text("Your name") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            Spacer(Modifier.height(10.dp))
            OutlinedTextField(pin, { pin = it }, label = { Text("PIN or passphrase") }, singleLine = true, visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password), modifier = Modifier.fillMaxWidth(),
                supportingText = { Text("At least 4 characters. New here? Type a name and PIN, then Create account.") })
            error?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(vertical = 6.dp)) }
            Spacer(Modifier.height(8.dp))
            PushButton(if (busy) "Signing in…" else "Sign in", { go(false) }, Modifier.fillMaxWidth(), enabled = !busy && name.length >= 2 && pin.length >= 4)
            Spacer(Modifier.height(6.dp))
            TextButton({ go(true) }, Modifier.fillMaxWidth(), enabled = !busy && name.length >= 2 && pin.length >= 4) { Text("Create account", fontWeight = FontWeight.Bold) }
        }
    }
}

// ---------- Home ----------
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(vm: AppViewModel, go: (String) -> Unit = {}, openExam: (String) -> Unit) {
    var addExam by remember { mutableStateOf(false) }
    if (addExam) AddExamDialog(vm) { addExam = false }
    val o = vm.overview
    val hour = remember { Calendar.getInstance().get(Calendar.HOUR_OF_DAY) }
    PullToRefreshBox(vm.refreshing, { vm.refresh() }, Modifier.fillMaxSize()) {
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(16.dp, 8.dp, 16.dp, 24.dp)) {
        item {
            PhotoHeader(VendorLook(MaterialTheme.colorScheme.primary, MaterialTheme.colorScheme.primary.copy(alpha = .7f), R.drawable.photo_home, ""), 190) {
                Row(Modifier.fillMaxSize().padding(20.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.padding(end = 12.dp).clip(CircleShape).clickable(onClickLabel = "Change avatar") { go("profile") }) { AvatarBadge(vm.f.avatar, vm.user?.name ?: "?", 52) }
                    Column(Modifier.weight(1f)) {
                        Text(if (hour < 12) "Good morning" else if (hour < 18) "Good afternoon" else "Good evening", color = Color.White.copy(alpha = .9f))
                        Text(vm.user?.name ?: "", color = Color.White, style = MaterialTheme.typography.headlineMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Spacer(Modifier.height(10.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Stat("${o?.exams?.sumOf { it.answered } ?: 0}", "answered")
                            Stat("${o?.streak ?: 0}", "day streak", flame = (o?.streak ?: 0) > 0)
                            Stat("${o?.exams?.filter { !it.locked }?.sumOf { it.dueCards } ?: 0}", "cards due")
                        }
                    }
                }
            }
        }
        if (!vm.online || vm.pendingCount > 0) item {
            Row(Modifier.padding(top = 10.dp).fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(MaterialTheme.colorScheme.secondaryContainer).padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(if (vm.online) Icons.Rounded.CloudSync else Icons.Rounded.CloudOff, null, tint = MaterialTheme.colorScheme.secondary)
                Spacer(Modifier.width(10.dp))
                Text(if (!vm.online) "Offline. Downloaded exams still work; answers sync later." else "${vm.pendingCount} answers waiting to sync.", Modifier.weight(1f), fontSize = 14.sp)
                if (vm.online && vm.pendingCount > 0) TextButton({ vm.syncNow() }) { Text("Sync") }
            }
        }
        o?.level?.let { lv -> item {
            ClayCard(Modifier.padding(top = 8.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    LevelBadge(lv.level)
                    Spacer(Modifier.width(14.dp))
                    Column(Modifier.weight(1f)) {
                        Row { Text("${lv.xp} XP", fontWeight = FontWeight.ExtraBold, modifier = Modifier.weight(1f)); Text("${lv.next - lv.xp} to level ${lv.level + 1}", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp) }
                        Spacer(Modifier.height(6.dp)); XpBar(lv.pct)
                        if ((o.dailyStreak) > 0) Text("${o.dailyStreak}-day challenge streak", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 6.dp))
                    }
                }
            }
        } }
        item { HomeExtras(vm, go) }
        item { QuestionOfTheDay(vm) }
        item { Row(Modifier.padding(top = 18.dp, bottom = 4.dp), verticalAlignment = Alignment.CenterVertically) { Text("Your exams", style = MaterialTheme.typography.titleLarge, modifier = Modifier.weight(1f)); TextButton({ addExam = true }, Modifier.heightIn(min = 48.dp), enabled = vm.online) { Icon(Icons.Rounded.Add, null); Spacer(Modifier.width(4.dp)); Text("Add a certificate") } } }
        if (o == null) { if (vm.online) items(3) { SkeletonCard(190) } else item { ClayCard { Text("Connect once to load your exams.") } } }
        itemsIndexed(o?.exams.orEmpty(), key = { _, e -> e.id }) { i, e ->
            var shown by remember { mutableStateOf(false) }
            LaunchedEffect(Unit) { kotlinx.coroutines.delay(40L * minOf(i, 8)); shown = true }
            AnimatedVisibility(shown || LocalReduceMotion.current, enter = fadeIn(tween(300)) + slideInVertically(spring(dampingRatio = .7f)) { it / 3 }) { ExamCard(vm, e) { openExam(e.id) } }
        }
    }
    }
}

// Question of the day: one question per date from a downloaded exam, the same all day. Tap an option to check it.
@Composable
private fun QuestionOfTheDay(vm: AppViewModel) {
    val exam = vm.lastExam ?: return
    val pack by produceState<Pack?>(null, exam, vm.packVersion[exam]) { value = vm.packOf(exam) }
    val p = pack ?: return
    val day = remember { java.time.LocalDate.now().toEpochDay() }
    val q = p.questions.getOrNull(Logic.dailyIndex(day, exam, p.questions.size)) ?: return
    var pick by rememberSaveable(q.id) { mutableStateOf<String?>(null) }
    val fx = rememberFx(vm)
    ClayCard(Modifier.padding(top = 8.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Rounded.WbSunny, null, tint = MaterialTheme.colorScheme.secondary)
            Spacer(Modifier.width(8.dp))
            Text("Question of the day", fontWeight = FontWeight.ExtraBold, modifier = Modifier.weight(1f))
            Chip(p.name.take(18))
        }
        Text(q.question, Modifier.padding(top = 8.dp), maxLines = if (pick == null) 5 else Int.MAX_VALUE, overflow = TextOverflow.Ellipsis, fontWeight = FontWeight.SemiBold)
        if (q.multi) Text("Choose ${q.correct.size}: shown answer is the full set.", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
        q.options.entries.forEachIndexed { i, (k, v) ->
            val c = when { pick == null -> MaterialTheme.colorScheme.surfaceVariant; k in q.correct -> Ok.copy(alpha = .18f); k == pick -> Bad.copy(alpha = .15f); else -> MaterialTheme.colorScheme.surfaceVariant }
            Row(Modifier.padding(top = 6.dp).fillMaxWidth().heightIn(min = 48.dp).clip(RoundedCornerShape(14.dp)).background(c)
                .clickable(enabled = pick == null, role = androidx.compose.ui.semantics.Role.RadioButton) { pick = k; if (k in q.correct) fx.correct() else fx.wrong() }.padding(12.dp)) {
                Text(Logic.letter(i), fontWeight = FontWeight.Black, modifier = Modifier.width(24.dp)); Text(v, Modifier.weight(1f), fontSize = 14.sp)
            }
        }
        AnimatedVisibility(pick != null) {
            Text((if (pick in q.correct) "Correct! " else "Not quite. ") + q.rationale, Modifier.padding(top = 8.dp), fontSize = 14.sp, lineHeight = 20.sp)
        }
    }
}

@Composable
private fun Stat(n: String, label: String, flame: Boolean = false) {
    Column(Modifier.clip(RoundedCornerShape(14.dp)).background(Color.White.copy(alpha = .18f)).padding(horizontal = 12.dp, vertical = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            if (flame) { val s by rememberInfiniteTransition(label = "f").animateFloat(1f, 1.18f, infiniteRepeatable(tween(700), RepeatMode.Reverse), label = "fs"); Icon(Icons.Rounded.LocalFireDepartment, null, tint = Color(0xFFFDBA74), modifier = Modifier.size(16.dp).scale(s)) }
            Text(n, color = Color.White, fontWeight = FontWeight.Black, fontSize = 18.sp)
        }
        Text(label, color = Color.White.copy(alpha = .85f), fontSize = 11.sp)
    }
}

@Composable
fun LevelBadge(level: Int, size: Int = 58) {
    Box(Modifier.size(size.dp).clip(RoundedCornerShape(18.dp)).background(androidx.compose.ui.graphics.Brush.sweepGradient(listOf(Color(0xFFFACC15), Color(0xFFF97316), Brand, Color(0xFFFACC15)))), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text("LEVEL", color = Color.White, fontSize = 9.sp, fontWeight = FontWeight.Black, letterSpacing = 1.sp)
            Text("$level", color = Color.White, fontSize = (size / 2.4).sp, fontWeight = FontWeight.Black, lineHeight = (size / 2.4).sp)
        }
    }
}

@Composable
private fun ExamCard(vm: AppViewModel, e: ExamSummary, onClick: () -> Unit) {
    val look = vendorLook(e.vendor, e.name)
    val ver = vm.packVersion[e.id]
    val saved = remember(ver) { vm.store.hasPack(e.id) }
    ClayCard(onClick = onClick) {
        PhotoHeader(look, 96) {
            Text(look.mono, color = Color.White, fontWeight = FontWeight.Black, fontSize = 20.sp, modifier = Modifier.align(Alignment.BottomStart).padding(14.dp)
                .clip(RoundedCornerShape(12.dp)).background(Color.White.copy(alpha = .2f)).padding(horizontal = 10.dp, vertical = 6.dp))
            Row(Modifier.align(Alignment.TopEnd).padding(10.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                if (e.locked) Chip("Locked", Color.White.copy(alpha = .9f), Color(0xFF171A2E))
                else if (saved) Chip("Offline ready", Color.White.copy(alpha = .9f), Ok)
                if (e.daily != null) Chip("Daily done", Color.White.copy(alpha = .9f), Ok)
            }
        }
        Spacer(Modifier.height(12.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(e.vendor, color = MaterialTheme.colorScheme.primary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                Text(e.name, style = MaterialTheme.typography.titleMedium, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Text("${e.level} · pass ${e.passPct}% · ${if (e.answered > 0) "${e.answered} answered" else "not started"}", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Ring(e.readiness, if (e.readiness != null) "${e.readiness}%" else "–", 60, color = if ((e.readiness ?: 0) >= e.passPct) Ok else MaterialTheme.colorScheme.primary)
        }
    }
}

// ---------- Exam page ----------
@Composable
fun ExamScreen(vm: AppViewModel, examId: String, back: () -> Unit, startRound: () -> Unit, openCards: () -> Unit, openTheory: () -> Unit, openRedeem: () -> Unit = {}, go: (String) -> Unit = {}) {
    val e = vm.overview?.exams?.find { it.id == examId }
    val packState by produceState<Pack?>(null, examId, vm.packVersion[examId]) { value = vm.packOf(examId) }
    val pack = packState
    val look = vendorLook(e?.vendor ?: pack?.vendor ?: "", e?.name ?: pack?.name ?: "")
    var msg by remember { mutableStateOf<String?>(null) }
    val start = { mode: Mode, domain: String? -> msg = vm.startRound(examId, mode, domain); if (msg == null) startRound() }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(16.dp, 8.dp, 16.dp, 32.dp)) {
        item {
            PhotoHeader(look, 200) {
                IconButton(back, Modifier.padding(6.dp).clip(CircleShape).background(Color.White.copy(alpha = .2f))) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, "Back", tint = Color.White) }
                Column(Modifier.align(Alignment.BottomStart).padding(18.dp).fillMaxWidth(.7f)) {
                    Chip(e?.vendor ?: pack?.vendor ?: "", Color.White.copy(alpha = .2f), Color.White)
                    Spacer(Modifier.height(8.dp))
                    Text(e?.name ?: pack?.name ?: examId, color = Color.White, style = MaterialTheme.typography.titleLarge, maxLines = 3)
                }
                Box(Modifier.align(Alignment.BottomEnd).padding(16.dp)) { Ring(e?.readiness, if (e?.readiness != null) "${e.readiness}%" else "–", 74, Color.White, Color.White.copy(alpha = .25f), Color.White) }
            }
        }
        if (e?.locked == true) item { ClayCard { Text("This exam needs an access key."); PushButton("Redeem an access key", openRedeem, Modifier.fillMaxWidth().padding(top = 10.dp), icon = Icons.Rounded.Key) } }
        e?.examDate?.let { d -> runCatching { java.time.temporal.ChronoUnit.DAYS.between(java.time.LocalDate.now(), java.time.LocalDate.parse(d.take(10))) }.getOrNull()?.takeIf { it >= 0 }?.let { days ->
            item { Row(Modifier.padding(top = 8.dp).fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(MaterialTheme.colorScheme.secondaryContainer).padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Rounded.Event, null, tint = MaterialTheme.colorScheme.onSecondaryContainer); Spacer(Modifier.width(8.dp))
                Text(if (days == 0L) "Exam day is today. Good luck!" else "$days day${if (days == 1L) "" else "s"} to your exam", color = MaterialTheme.colorScheme.onSecondaryContainer, fontWeight = FontWeight.Bold) } } } }
        item {
            ClayCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(if (pack != null) Icons.Rounded.OfflinePin else Icons.Rounded.CloudDownload, null, tint = if (pack != null) Ok else MaterialTheme.colorScheme.primary)
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text(if (pack != null) "Saved for offline" else "Download for offline", fontWeight = FontWeight.Bold)
                        Text(if (pack != null) "${pack.questions.size} questions · ${pack.theory.size} chapters · ${vm.store.packSize(examId) / 1024} KB" else "Questions and theory on your phone; practise without internet.",
                            fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    if (vm.downloading[examId] == true) CircularProgressIndicator(Modifier.size(28.dp), strokeWidth = 3.dp)
                    else TextButton({ vm.download(examId) }, enabled = vm.online && e?.locked != true) { Text(if (pack != null) "Update" else "Download") }
                }
            }
        }
        msg?.let { item { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(8.dp)) } }
        item { Text("Practise", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(top = 12.dp)) }
        item {
            val tiles = listOf(
                Triple(Icons.Rounded.PlayArrow, Mode.PRACTICE, "10 questions across the syllabus"),
                Triple(Icons.Rounded.Timer, Mode.MOCK, pack?.let { "${it.mockQuestions} questions · ${it.mockMinutes} min, real exam style" } ?: "Real exam length and timer"),
                Triple(Icons.Rounded.Replay, Mode.MISTAKES, "Only questions you got wrong"),
                Triple(Icons.Rounded.Bolt, Mode.LIGHTNING, "10 questions, 30 seconds each"),
            )
            Column(verticalArrangement = Arrangement.spacedBy(0.dp)) {
                tiles.chunked(2).forEach { row ->
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        row.forEach { (ic, mode, sub) -> ModeTile(ic, mode.label, sub, Modifier.weight(1f), enabled = pack != null) { start(mode, null) } }
                    }
                }
                val savedN = (vm.saved + vm.serverSaved).count { it.exam == examId }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    ModeTile(Icons.Rounded.Bookmark, Mode.SAVED.label, "$savedN saved · practise them again", Modifier.weight(1f), enabled = pack != null && savedN > 0) { start(Mode.SAVED, null) }
                    ModeTile(Icons.AutoMirrored.Rounded.TrendingUp, Mode.WEAK.label, "More questions from domains you miss", Modifier.weight(1f), enabled = pack != null) { start(Mode.WEAK, null) }
                }
                val net = vm.online && e?.locked != true
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    ModeTile(Icons.Rounded.LocalFireDepartment, "Daily challenge", if (e?.daily != null) "Done today · ${e.daily.score}/${e.daily.total}" else "5 questions · +20 XP", Modifier.weight(1f), enabled = net && e?.daily == null) { go("ostart/$examId/daily") }
                    ModeTile(Icons.Rounded.Bolt, "True/False blitz", "60 seconds, build a combo", Modifier.weight(1f), enabled = net) { go("blitz/$examId") }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    ModeTile(Icons.Rounded.Route, "Learn step by step", "Short lessons, each with a quick check", Modifier.weight(1f), enabled = net && (e?.theory ?: 0) > 0) { go("learn/$examId") }
                    ModeTile(Icons.AutoMirrored.Rounded.TrendingUp, "Harder round", "60% on your weak domains, new questions", Modifier.weight(1f), enabled = net && (e?.answered ?: 0) > 0) { go("ostart/$examId/harder") }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    ModeTile(Icons.Rounded.AutoAwesome, "Online round", "Fresh questions, AI tutor, guess tick", Modifier.weight(1f), enabled = net) { go("ostart/$examId/same") }
                    ModeTile(Icons.Rounded.Groups, "Challenge a friend", "Play online, share a link", Modifier.weight(1f), enabled = net) { go("ostart/$examId/same") }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    ModeTile(Icons.Rounded.Description, "From my material", "Upload notes, get questions", Modifier.weight(1f), enabled = net) { go("materials/$examId") }
                    ModeTile(Icons.Rounded.EditNote, "Mistake journal", "${vm.f.journal.count { it.exam == examId }} to fix", Modifier.weight(1f)) { go("mistakes") }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    ModeTile(Icons.Rounded.Style, "Flashcards", "${e?.dueCards ?: 0} due · swipe to review", Modifier.weight(1f)) { openCards() }
                    ModeTile(Icons.AutoMirrored.Rounded.MenuBook, "Theory", "${pack?.theory?.size ?: e?.theory ?: 0} chapters, readable offline", Modifier.weight(1f), enabled = pack != null) { openTheory() }
                }
            }
        }
        val hist = vm.history.filter { it.exam == examId }.takeLast(20)
        if (hist.isNotEmpty()) item {
            Text("Your scores", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(top = 16.dp))
            ClayCard {
                Text("Last ${hist.size} round${if (hist.size == 1) "" else "s"} · dashed line = pass mark ${pack?.passPct ?: e?.passPct ?: 70}%", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(Modifier.height(8.dp))
                HistoryChart(hist.map { it.pct }, pack?.passPct ?: e?.passPct ?: 70)
            }
        }
        item { Spacer(Modifier.height(10.dp)); ExamExtras(vm, examId, pack?.passPct ?: e?.passPct ?: 70, go) }
        pack?.let { p -> item { Text("By domain", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(top = 16.dp)) }
            items(p.domains.keys.toList().size) { i -> val d = p.domains.keys.toList()[i]
                ClayCard(onClick = { start(Mode.DOMAIN, d) }) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(d, Modifier.weight(1f), fontWeight = FontWeight.SemiBold)
                        Text("${p.questions.count { it.domain == d }} q", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp)
                        Icon(Icons.AutoMirrored.Rounded.KeyboardArrowRight, null)
                    }
                }
            }
        }
    }
}


@Composable
fun ModeTile(icon: androidx.compose.ui.graphics.vector.ImageVector, title: String, sub: String, modifier: Modifier = Modifier, enabled: Boolean = true, onClick: () -> Unit) {
    ClayCard(modifier.alpha(if (enabled) 1f else .5f), onClick = if (enabled) onClick else null) {
        Box(Modifier.size(44.dp).clip(RoundedCornerShape(14.dp)).background(MaterialTheme.colorScheme.primaryContainer), contentAlignment = Alignment.Center) { Icon(icon, null, tint = MaterialTheme.colorScheme.primary) }
        Spacer(Modifier.height(8.dp))
        Text(title, fontWeight = FontWeight.ExtraBold)
        Text(sub, fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, minLines = 2)
    }
}
