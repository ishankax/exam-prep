package lk.eudora.exams

import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.itemsIndexed
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material.icons.automirrored.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.draw.drawBehind
import androidx.compose.foundation.combinedClickable
import kotlinx.coroutines.launch
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay

@Composable
fun RoundScreen(vm: AppViewModel, done: () -> Unit, quit: () -> Unit) {
    val r = vm.round ?: return
    val answers = remember { mutableStateMapOf<String, List<String>>() }
    val revealed = remember { mutableStateMapOf<String, Boolean>() }
    val flags = remember { mutableStateListOf<String>() }
    var cur by remember { mutableIntStateOf(0) }
    var dir by remember { mutableIntStateOf(1) }
    var reviewing by remember { mutableStateOf(false) }
    val started = remember { System.currentTimeMillis() }
    val fx = rememberFx(vm)
    val struck = remember { mutableStateMapOf<String, Set<String>>() } // long-pressed (eliminated) options per question
    val conf = remember { mutableStateMapOf<String, String>() }         // Sure / Unsure / Guess per question (calibration chart)
    val ms = remember { HashMap<String, Long>() }                        // milliseconds spent per question (time-per-question bars)
    var qEnter by remember { mutableLongStateOf(System.currentTimeMillis()) }
    DisposableEffect(cur) { val t0 = System.currentTimeMillis(); qEnter = t0; val id = r.questions[cur].q.id; onDispose { ms[id] = (ms[id] ?: 0L) + (System.currentTimeMillis() - t0) } }
    var reportOpen by remember { mutableStateOf(false) }
    var xpBurst by remember { mutableIntStateOf(0) }
    val view = androidx.compose.ui.platform.LocalView.current
    DisposableEffect(Unit) { view.keepScreenOn = r.mode == Mode.MOCK; onDispose { view.keepScreenOn = false } }
    val judge: (Boolean) -> Unit = { ok -> if (ok) { fx.correct(); xpBurst++ } else fx.wrong() }
    val endsAt = remember { r.minutes?.let { started + it * 60_000L } }
    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(Unit) { while (true) { delay(1000); now = System.currentTimeMillis() } }
    val finish = {
        val m = HashMap(ms); val cid = r.questions[cur].q.id; m[cid] = (m[cid] ?: 0L) + (System.currentTimeMillis() - qEnter)
        vm.finishRound(answers.toMap(), ((System.currentTimeMillis() - started) / 1000).toInt(), conf.toMap(), m); done()
    }
    if (endsAt != null && now >= endsAt) LaunchedEffect(Unit) { finish() }
    val rq = r.questions[cur]
    val q = rq.q
    val mine = answers[q.id].orEmpty()
    val shown = revealed[q.id] == true
    // Lightning: 30 seconds per question, then the answer is revealed and the round moves on.
    var qStart by remember(cur) { mutableLongStateOf(System.currentTimeMillis()) }
    val lightLeft = if (r.mode == Mode.LIGHTNING && !shown) (30 - (now - qStart) / 1000).coerceAtLeast(0) else null
    if (lightLeft == 0L) LaunchedEffect(cur) { revealed[q.id] = true; fx.wrong(); delay(1400); if (cur < r.questions.size - 1) { dir = 1; cur++ } }
    val reveal: () -> Unit = {
        revealed[q.id] = true
        judge(Logic.isRight(q, answers[q.id].orEmpty()))
    }

    // Leaving drops the round, so ask first once anything is answered (Back and the close button).
    var askLeave by remember { mutableStateOf(false) }
    val leave = { if (answers.isEmpty()) quit() else askLeave = true }
    androidx.activity.compose.BackHandler { leave() }
    if (askLeave) AlertDialog({ askLeave = false },
        title = { Text(if (r.mode == Mode.MOCK) "Leave the exam?" else "Leave this round?") },
        text = { Text("Your ${answers.size} answer${if (answers.size == 1) "" else "s"} in this round will not be saved.") },
        confirmButton = { TextButton({ askLeave = false; quit() }) { Text("Leave") } },
        dismissButton = { TextButton({ askLeave = false }) { Text("Keep going") } })

    if (reportOpen) ReportDialog(r.examId, q.id, { reportOpen = false }) { vm.message = it }
    Box(Modifier.fillMaxSize()) {
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding().navigationBarsPadding()) {
        // Top bar: exit, mode, timer, progress
        Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(leave) { Icon(Icons.Rounded.Close, "Exit round") }
            Text(if (r.mode == Mode.MOCK) "Exam simulator" else r.mode.label, fontWeight = FontWeight.ExtraBold, modifier = Modifier.weight(1f))
            endsAt?.let { TimerRing(((it - now) / 1000).coerceAtLeast(0), (r.minutes ?: 1) * 60L) }
            lightLeft?.let { Chip("${it}s", if (it <= 5) Bad.copy(alpha = .15f) else MaterialTheme.colorScheme.primaryContainer, if (it <= 5) Bad else MaterialTheme.colorScheme.onPrimaryContainer) }
            val isSaved = vm.isSaved(q.id)
            IconButton({ vm.toggleSaved(r.examId, q); fx.tap() }) { Icon(if (isSaved) Icons.Rounded.Bookmark else Icons.Rounded.BookmarkBorder, if (isSaved) "Remove from saved" else "Save question", tint = if (isSaved) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant) }
            IconButton({ reportOpen = true }) { Icon(Icons.Rounded.Report, "Report a problem with this question", tint = MaterialTheme.colorScheme.onSurfaceVariant) }
            if (!reviewing) IconButton({ reviewing = true }) { Icon(Icons.Rounded.GridView, "All questions and marked ones") }
        }
        val prog by animateFloatAsState((answers.size.toFloat() / r.questions.size), tween(400), label = "p")
        LinearProgressIndicator({ prog }, Modifier.fillMaxWidth().padding(horizontal = 16.dp).height(8.dp).clip(RoundedCornerShape(99.dp)))
        Text("Question ${cur + 1} of ${r.questions.size}", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(horizontal = 16.dp, vertical = 6.dp))

        if (reviewing) { ReviewGrid(r, answers, flags, { reviewing = false; dir = 1; cur = it }, finish); return@Column }
        val reduce = LocalReduceMotion.current

        AnimatedContent(cur, Modifier.weight(1f), transitionSpec = {
            if (reduce) EnterTransition.None togetherWith ExitTransition.None else
            (slideInHorizontally(spring(dampingRatio = .82f, stiffness = 380f)) { it * dir } + fadeIn()) togetherWith (slideOutHorizontally(tween(200)) { -it * dir / 3 } + fadeOut(tween(150)))
        }, label = "q") { idx ->
            val item = r.questions[idx]
            val qq = item.q
            val mineHere = answers[qq.id].orEmpty()
            val shownHere = revealed[qq.id] == true
            Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) { Chip(qq.domain); if (qq.multi) Chip("Choose ${qq.correct.size}", MaterialTheme.colorScheme.secondaryContainer, MaterialTheme.colorScheme.secondary) }
                Spacer(Modifier.height(10.dp))
                Text(qq.question, style = MaterialTheme.typography.titleMedium, lineHeight = 26.sp)
                Spacer(Modifier.height(12.dp))
                item.order.forEachIndexed { i, key ->
                    val sel = key in mineHere
                    val state = when { !shownHere -> if (sel) 1 else 0; key in qq.correct -> 2; sel -> 3; else -> 0 }
                    val out = key in struck[qq.id].orEmpty()
                    OptionRow(Logic.letter(i), qq.options[key] ?: "", state, enabled = !shownHere, struck = out && !shownHere,
                        onLongClick = { struck[qq.id] = struck[qq.id].orEmpty().let { if (out) it - key else it + key }; fx.swipe() }) {
                        val next = if (qq.multi) (if (sel) mineHere - key else (mineHere + key).takeLast(qq.correct.size)) else listOf(key)
                        if (mineHere.isEmpty()) vm.f.logHour()
                        answers[qq.id] = next
                        struck[qq.id] = struck[qq.id].orEmpty() - key
                        if (r.learn && !qq.multi) { revealed[qq.id] = true; judge(Logic.isRight(qq, next)) } else fx.tap()
                    }
                }
                if (!shownHere && r.mode != Mode.LIGHTNING) ConfidencePicker(conf[qq.id]) { c -> if (c == null) conf.remove(qq.id) else conf[qq.id] = c }
                if (r.learn && qq.multi && !shownHere && mineHere.size == qq.correct.size) PushButton("Check answer", reveal, Modifier.fillMaxWidth().padding(top = 6.dp), icon = Icons.Rounded.Check)
                AnimatedVisibility(shownHere, enter = expandVertically(spring(dampingRatio = .75f)) + fadeIn()) { Feedback(qq, item.order, mineHere) }
                Spacer(Modifier.height(90.dp))
            }
        }
        // Bottom bar
        Row(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface).padding(12.dp), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
            OutlinedButton({ dir = -1; cur-- }, enabled = cur > 0, modifier = Modifier.height(52.dp)) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, null) }
            IconToggleButton(q.id in flags, { if (it) flags += q.id else flags -= q.id; fx.tap() }, Modifier.size(52.dp)) { Icon(if (q.id in flags) Icons.Rounded.Flag else Icons.Rounded.OutlinedFlag, "Mark for review", tint = if (q.id in flags) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.onSurfaceVariant) }
            val last = cur == r.questions.size - 1
            PushButton(if (last) (if (r.mode == Mode.MOCK) "Review" else "Finish") else "Next", {
                if (!last) { dir = 1; cur++ } else if (r.mode == Mode.MOCK || flags.isNotEmpty()) reviewing = true else finish()
            }, Modifier.weight(1f), icon = if (last) Icons.Rounded.Check else Icons.AutoMirrored.Rounded.ArrowForward)
        }
    }
    FloatingXp(xpBurst, modifier = Modifier.align(Alignment.Center))
    }
}

// Option row: 0 normal, 1 selected, 2 correct, 3 wrong. Correct answers pop; wrong ones shake.
@Composable
@OptIn(androidx.compose.foundation.ExperimentalFoundationApi::class)
private fun OptionRow(letter: String, text: String, state: Int, enabled: Boolean, struck: Boolean = false, onLongClick: (() -> Unit)? = null, onClick: () -> Unit) {
    val cs = MaterialTheme.colorScheme
    val reduce = LocalReduceMotion.current
    val glow = remember { Animatable(0f) }
    val border = when (state) { 1 -> cs.primary; 2 -> Ok; 3 -> Bad; else -> cs.outlineVariant }
    val bg = when (state) { 1 -> cs.primaryContainer; 2 -> Ok.copy(alpha = .12f); 3 -> Bad.copy(alpha = .1f); else -> cs.surface }
    val scale = remember { Animatable(1f) }
    val shake = remember { Animatable(0f) }
    LaunchedEffect(state) {
        if (reduce) return@LaunchedEffect
        if (state == 2) { launch { glow.animateTo(1f, tween(200)); glow.animateTo(.35f, tween(700)) }; scale.animateTo(1.04f, tween(120)); scale.animateTo(1f, spring(dampingRatio = .4f)) }
        if (state == 3) repeat(3) { shake.animateTo(8f, tween(45)); shake.animateTo(-8f, tween(45)) }.also { shake.animateTo(0f) }
    }
    val okC = Ok
    Row(Modifier.padding(vertical = 5.dp).fillMaxWidth().graphicsLayer { scaleX = scale.value; scaleY = scale.value; translationX = shake.value; alpha = if (struck) .55f else 1f }
        .drawBehind { if (glow.value > 0f) drawRoundRect(okC.copy(alpha = .35f * glow.value), topLeft = androidx.compose.ui.geometry.Offset(-6.dp.toPx(), -6.dp.toPx()),
            size = androidx.compose.ui.geometry.Size(size.width + 12.dp.toPx(), size.height + 12.dp.toPx()), cornerRadius = androidx.compose.ui.geometry.CornerRadius(22.dp.toPx())) }
        .clip(RoundedCornerShape(18.dp)).background(bg).border(2.dp, border, RoundedCornerShape(18.dp))
        .combinedClickable(enabled = enabled, role = Role.RadioButton, onLongClickLabel = if (struck) "Restore option" else "Strike out option", onLongClick = onLongClick, onClick = onClick)
        .heightIn(min = 48.dp).padding(14.dp), verticalAlignment = Alignment.Top) {
        Box(Modifier.size(32.dp).clip(RoundedCornerShape(10.dp)).background(if (state == 0) cs.surfaceVariant else border), contentAlignment = Alignment.Center) {
            when (state) { 2 -> Icon(Icons.Rounded.Check, "Correct", tint = OnStatus, modifier = Modifier.size(18.dp)); 3 -> Icon(Icons.Rounded.Close, "Wrong", tint = OnStatus, modifier = Modifier.size(18.dp))
                else -> Text(letter, fontWeight = FontWeight.Black, color = if (state == 1) cs.onPrimary else cs.onSurfaceVariant) }
        }
        Spacer(Modifier.width(12.dp))
        Text(text, Modifier.weight(1f).padding(top = 4.dp), lineHeight = 22.sp, textDecoration = if (struck) androidx.compose.ui.text.style.TextDecoration.LineThrough else null)
    }
}

@Composable
private fun Feedback(q: Question, order: List<String>, mine: List<String>) {
    val ok = Logic.isRight(q, mine)
    val letters = q.correct.map { Logic.letter(order.indexOf(it)) }.sorted().joinToString(", ")
    Column(Modifier.padding(top = 10.dp).fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(if (ok) Ok.copy(alpha = .1f) else Bad.copy(alpha = .08f))
        .border(2.dp, if (ok) Ok else Bad, RoundedCornerShape(18.dp)).padding(16.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(if (ok) Icons.Rounded.CheckCircle else Icons.Rounded.Cancel, null, tint = if (ok) Ok else Bad)
            Spacer(Modifier.width(8.dp))
            Text(if (ok) "Correct!  +10 XP" else "Not quite: the answer is $letters", fontWeight = FontWeight.ExtraBold, color = if (ok) Ok else Bad)
        }
        if (q.rationale.isNotBlank()) Text(q.rationale, Modifier.padding(top = 8.dp), lineHeight = 22.sp)
        mine.filter { it !in q.correct }.forEach { k -> q.why[k]?.let { Text("${Logic.letter(order.indexOf(k))}: $it", Modifier.padding(top = 6.dp), fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) } }
        q.evidence?.let { Text("From the source: “$it”", Modifier.padding(top = 8.dp), fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
    }
}

// Exam simulator: end-of-exam review grid.
@Composable
private fun ReviewGrid(r: Round, answers: Map<String, List<String>>, flags: List<String>, open: (Int) -> Unit, finish: () -> Unit) {
    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Text(if (r.mode == Mode.MOCK) "Review before you finish" else "All questions", style = MaterialTheme.typography.titleLarge)
        Text("${answers.count { it.value.isNotEmpty() }} answered · ${r.questions.count { answers[it.q.id].isNullOrEmpty() }} unanswered · ${flags.size} marked. Tap a number to go back.",
            color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(vertical = 8.dp))
        LazyVerticalGrid(GridCells.Adaptive(52.dp), Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            itemsIndexed(r.questions) { i, rq ->
                val done = !answers[rq.q.id].isNullOrEmpty()
                Box(Modifier.size(52.dp).clip(RoundedCornerShape(14.dp)).background(if (done) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surface)
                    .border(2.dp, if (done) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(14.dp))
                    .clickable(onClickLabel = "Go to question ${i + 1}${if (rq.q.id in flags) ", marked for review" else ""}") { open(i) }, contentAlignment = Alignment.Center) {
                    Text("${i + 1}", fontWeight = FontWeight.Black)
                    if (rq.q.id in flags) Icon(Icons.Rounded.Flag, null, tint = MaterialTheme.colorScheme.secondary, modifier = Modifier.align(Alignment.TopEnd).padding(2.dp).size(14.dp))
                }
            }
        }
        Row(Modifier.padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically) { Icon(Icons.Rounded.Flag, null, tint = MaterialTheme.colorScheme.secondary, modifier = Modifier.size(16.dp)); Text(" marked for review", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
        PushButton(if (r.mode == Mode.MOCK) "End exam and see my score" else "Finish and see my score", finish, Modifier.fillMaxWidth().padding(top = 12.dp), icon = Icons.Rounded.Check)
    }
}

// ---------- Results ----------
@Composable
fun ResultScreen(vm: AppViewModel, again: () -> Unit, home: () -> Unit, goOnline: () -> Unit = {}) {
    val scope = rememberCoroutineScope()
    val res = vm.lastResult ?: return
    val r = vm.round
    var confetti by remember { mutableIntStateOf(0) }
    val fx = rememberFx(vm)
    val ctx = androidx.compose.ui.platform.LocalContext.current
    LaunchedEffect(Unit) { if (res.passed) { delay(400); confetti++; fx.done() } }
    Box(Modifier.fillMaxSize()) {
        LazyColumn(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding(), contentPadding = PaddingValues(16.dp, 8.dp, 16.dp, 32.dp)) {
            item {
                PhotoHeader(VendorLook(if (res.passed) Ok else MaterialTheme.colorScheme.primary, if (res.passed) Color(0xFF0EA5E9) else MaterialTheme.colorScheme.secondary, if (res.passed) R.drawable.photo_summit else null, ""), 200) {
                    Row(Modifier.fillMaxSize().padding(20.dp), verticalAlignment = Alignment.CenterVertically) {
                        Ring(res.pct, "${res.pct}%", 104, Color.White, Color.White.copy(alpha = .25f), Color.White)
                        Spacer(Modifier.width(18.dp))
                        Column {
                            Text(if (res.passed) "Passed!" else "Not yet", color = Color.White, style = MaterialTheme.typography.headlineMedium)
                            Text("${res.score} of ${res.total} correct · pass ${res.passPct}%", color = Color.White.copy(alpha = .9f))
                            Text("%d min %d s".format(res.seconds / 60, res.seconds % 60), color = Color.White.copy(alpha = .8f), fontSize = 13.sp)
                        }
                    }
                }
            }
            item {
                ClayCard {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("+${res.xp} XP", fontSize = 28.sp, fontWeight = FontWeight.Black, color = MaterialTheme.colorScheme.primary, modifier = Modifier.weight(1f))
                        Text(if (vm.pendingCount > 0) "Syncs when online" else "Saved", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp)
                    }
                }
            }
            item { Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { PushButton("Next round", again, Modifier.weight(1f), icon = Icons.Rounded.PlayArrow); PushButton("Home", home, Modifier.weight(1f), MaterialTheme.colorScheme.surfaceVariant, MaterialTheme.colorScheme.onSurface) } }
            item { OutlinedButton({ shareResult(ctx, res, r?.examName ?: "", r?.mode?.label ?: "") }, Modifier.fillMaxWidth().padding(top = 8.dp).heightIn(min = 48.dp)) { Icon(Icons.Rounded.Share, null); Spacer(Modifier.width(8.dp)); Text("Share my score") } }
            item { Text("By domain", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(top = 16.dp)) }
            item { ClayCard { DomainBars(res.domains) } }
            item { ResultExtras(vm, res, r) { r?.let { rr -> scope.launch { val s = startOnlineRound(vm, rr.examId, "same"); if (s.error != null) vm.message = s.error else goOnline() } } } }
            if (res.missed.isNotEmpty()) item { Text("Review ${res.missed.size} missed", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(top = 16.dp)) }
            items(res.missed) { (rq, mine) ->
                var open by remember { mutableStateOf(false) }
                ClayCard(onClick = { open = !open }) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.weight(1f)) { Chip(rq.q.domain, Bad.copy(alpha = .12f), Bad) }
                        var rep by remember { mutableStateOf(false) }
                        if (rep && r != null) ReportDialog(r.examId, rq.q.id, { rep = false }) { vm.message = it }
                        IconButton({ rep = true }) { Icon(Icons.Rounded.Report, "Report a problem with this question", tint = MaterialTheme.colorScheme.onSurfaceVariant) }
                        val sv = vm.isSaved(rq.q.id)
                        IconButton({ r?.let { vm.toggleSaved(it.examId, rq.q) } }) { Icon(if (sv) Icons.Rounded.Bookmark else Icons.Rounded.BookmarkBorder, if (sv) "Remove from saved" else "Save question", tint = MaterialTheme.colorScheme.primary) }
                    }
                    Text(rq.q.question, Modifier.padding(top = 8.dp), maxLines = if (open) Int.MAX_VALUE else 3, fontWeight = FontWeight.SemiBold)
                    AnimatedVisibility(open) { Feedback(rq.q, rq.order, mine) }
                }
            }
        }
        Confetti(confetti)
    }
}
