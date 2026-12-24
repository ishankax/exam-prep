package lk.eudora.exams

import android.content.Intent
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

// ---------- Playing a server round ----------
@Composable
fun OnlineRoundScreen(vm: AppViewModel, done: () -> Unit, quit: () -> Unit) {
    val r = vm.f.online ?: run { LaunchedEffect(Unit) { quit() }; return }
    var cur by remember { mutableIntStateOf(0) }
    val first = remember { mutableStateMapOf<String, List<String>>() }   // first attempt per question, for grading
    val conf = remember { mutableStateMapOf<String, String>() }
    val checked = remember { mutableStateMapOf<String, Boolean>() }
    var finishing by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf<String?>(null) }
    var askLeave by remember { mutableStateOf(false) }
    var report by remember { mutableStateOf(false) }
    val saved = remember { mutableStateMapOf<String, Boolean>() }
    val scope = rememberCoroutineScope()
    val q = r.questions[cur]
    val leave = { if (first.isEmpty()) quit() else askLeave = true }
    BackHandler { leave() }
    val finish = {
        finishing = true; err = null
        scope.launch {
            runCatching {
                val ans = JSONObject(); r.questions.forEach { qq -> ans.put(qq.id, JSONArray(first[qq.id].orEmpty())) }
                Api.obj("/api/rounds/${r.id}/submit", JSONObject().put("answers", ans)).getJSONObject("result")
            }.onSuccess { res -> vm.f.onlineResult = res; vm.f.recordOnline(r.examId, r.examName, res, conf.toMap()); vm.refresh(); done() }
                .onFailure { finishing = false; err = it.message ?: "Could not submit. Check your connection and try again." }
        }
    }
    if (askLeave) AlertDialog({ askLeave = false }, title = { Text("Leave this round?") }, text = { Text("Answers you checked are already recorded as practice, but the round will not be scored.") },
        confirmButton = { TextButton({ askLeave = false; quit() }, Modifier.heightIn(min = 48.dp)) { Text("Leave") } }, dismissButton = { TextButton({ askLeave = false }, Modifier.heightIn(min = 48.dp)) { Text("Keep going") } })
    if (report) ReportDialog(r.examId, q.id, { report = false }) { vm.message = it }
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding().navigationBarsPadding()) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(leave) { Icon(Icons.Rounded.Close, "Exit round") }
            Text(when (r.mode) { "daily" -> "Daily challenge"; "challenge" -> "Friend challenge"; "harder" -> "Harder round"; "materials" -> "From my material"; else -> "Online round" }, fontWeight = FontWeight.ExtraBold, modifier = Modifier.weight(1f))
            val isSaved = saved[q.id] == true || vm.serverSaved.any { it.q.id == q.id }
            IconButton({ scope.launch { runCatching { Api.call("/api/bookmarks", JSONObject().put("roundId", r.id).put("questionId", q.id).apply { if (isSaved) put("action", "remove") }) }
                .onSuccess { saved[q.id] = !isSaved; vm.message = if (isSaved) "Removed from saved" else "Saved"; vm.loadServerSaved() }.onFailure { vm.message = "Could not save. Are you online?" } } }) {
                Icon(if (isSaved) Icons.Rounded.Bookmark else Icons.Rounded.BookmarkBorder, if (isSaved) "Remove from saved" else "Save question", tint = if (isSaved) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant) }
            IconButton({ report = true }) { Icon(Icons.Rounded.Report, "Report a problem with this question", tint = MaterialTheme.colorScheme.onSurfaceVariant) }
        }
        val prog by animateFloatAsState(checked.size.toFloat() / r.questions.size, tween(400), label = "op")
        LinearProgressIndicator({ prog }, Modifier.fillMaxWidth().padding(horizontal = 16.dp).height(8.dp).clip(RoundedCornerShape(99.dp)))
        Text("Question ${cur + 1} of ${r.questions.size}", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(horizontal = 16.dp, vertical = 6.dp))
        r.note?.let { Text(it, fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(horizontal = 16.dp)) }
        key(q.id) {
            Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 16.dp)) {
                ServerQuestion(vm, r.id, q, onChecked = { chosen, _, c -> first[q.id] = chosen; checked[q.id] = true; c?.let { conf[q.id] = it } }) { fb ->
                    if (fb != null) {
                        TutorBox(r.id, q.id)
                        Spacer(Modifier.height(8.dp))
                        err?.let { Text(it, color = MaterialTheme.colorScheme.error) }
                        val last = cur == r.questions.size - 1
                        PushButton(if (finishing) "Scoring…" else if (last) "See my result" else "Next", { if (last) finish() else cur++ }, Modifier.fillMaxWidth(), enabled = !finishing,
                            icon = if (last) Icons.Rounded.Check else Icons.AutoMirrored.Rounded.ArrowForward)
                    }
                }
                Spacer(Modifier.height(40.dp))
            }
        }
    }
}

// ---------- Result of a server round ----------
@Composable
fun OnlineResultScreen(vm: AppViewModel, home: () -> Unit, again: (() -> Unit)?, openChallenge: (String) -> Unit) {
    val res = vm.f.onlineResult ?: run { LaunchedEffect(Unit) { home() }; return }
    val r = vm.f.online
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val pct = res.optInt("pct"); val passed = res.optBoolean("passed"); val score = res.optInt("score"); val total = res.optInt("total")
    val domains = remember(res) { val b = res.optJSONArray("breakdown") ?: JSONArray(); (0 until b.length()).map { b.getJSONObject(it) }.map { DomainScore(it.optString("domain"), it.optInt("correct"), it.optInt("total")) } }
    val missed = remember(res) { val m = res.optJSONArray("missed") ?: JSONArray(); (0 until m.length()).map { m.getJSONObject(it) } }
    var confetti by remember { mutableIntStateOf(0) }
    val fx = rememberFx(vm)
    var busyCh by remember { mutableStateOf(false) }
    var report by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(Unit) { if (passed) { delay(400); confetti++; fx.done() } }
    report?.let { q -> ReportDialog(r?.examId ?: "", q, { report = null }) { vm.message = it } }
    Box(Modifier.fillMaxSize()) {
        LazyColumn(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding(), contentPadding = PaddingValues(16.dp, 8.dp, 16.dp, 32.dp)) {
            item {
                PhotoHeader(VendorLook(if (passed) Ok else MaterialTheme.colorScheme.primary, if (passed) Color(0xFF0EA5E9) else MaterialTheme.colorScheme.secondary, if (passed) R.drawable.photo_summit else null, ""), 200) {
                    Row(Modifier.fillMaxSize().padding(20.dp), verticalAlignment = Alignment.CenterVertically) {
                        Ring(pct, "$pct%", 104, Color.White, Color.White.copy(alpha = .25f), Color.White); Spacer(Modifier.width(18.dp))
                        Column {
                            Text(if (passed) "Passed!" else "Not yet", color = Color.White, style = MaterialTheme.typography.headlineMedium)
                            Text("$score of $total correct · pass ${res.optInt("passPct")}%", color = Color.White.copy(alpha = .9f))
                            val s = res.optInt("seconds"); Text("%d min %d s".format(s / 60, s % 60), color = Color.White.copy(alpha = .8f), fontSize = 13.sp)
                        }
                    }
                }
            }
            item {
                ClayCard {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("+${res.optInt("xp")} XP", fontSize = 28.sp, fontWeight = FontWeight.Black, color = MaterialTheme.colorScheme.primary, modifier = Modifier.weight(1f))
                        if (res.has("dailyXp")) Column(horizontalAlignment = Alignment.End) { Text("Daily bonus +${res.optInt("dailyXp")}", fontWeight = FontWeight.Bold); Text("${res.optInt("dailyStreak")}-day challenge streak", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                    }
                }
            }
            item {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    if (again != null) PushButton("Another round", again, Modifier.weight(1f), icon = Icons.Rounded.PlayArrow)
                    PushButton("Home", home, Modifier.weight(1f), MaterialTheme.colorScheme.surfaceVariant, MaterialTheme.colorScheme.onSurface)
                }
            }
            if (r != null && r.mode != "challenge") item {
                OutlinedButton({
                    busyCh = true
                    scope.launch {
                        runCatching { Api.obj("/api/challenges", JSONObject().put("roundId", r.id)).getString("code") }
                            .onSuccess { code -> busyCh = false; shareChallenge(ctx, r.examName, total, code) }.onFailure { busyCh = false; vm.message = it.message ?: "Could not create the challenge." }
                    }
                }, Modifier.fillMaxWidth().padding(top = 8.dp).heightIn(min = 48.dp), enabled = !busyCh) { Icon(Icons.Rounded.Groups, null); Spacer(Modifier.width(8.dp)); Text(if (busyCh) "Creating link…" else "Challenge a friend with these questions") }
            }
            if (r?.challenge != null) item { OutlinedButton({ openChallenge(r.challenge) }, Modifier.fillMaxWidth().padding(top = 8.dp).heightIn(min = 48.dp)) { Icon(Icons.Rounded.Leaderboard, null); Spacer(Modifier.width(8.dp)); Text("See the challenge scores") } }
            item { Spacer(Modifier.height(8.dp)); DomainDonut(domains, pct) }
            res.optJSONObject("pace")?.let { p -> item { PaceGauge(p.optInt("perQ"), p.optInt("examPerQ")) } }
            if (missed.isNotEmpty()) item { Text("Review ${missed.size} missed", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(top = 16.dp)) }
            items(missed, key = { it.optString("id") }) { m ->
                var open by remember { mutableStateOf(false) }
                val opts = m.optJSONObject("options") ?: JSONObject()
                fun keys(k: String) = m.optJSONArray(k)?.let { a -> (0 until a.length()).map { a.getString(it) } }.orEmpty()
                val order = opts.keys().asSequence().sorted().toList()
                ClayCard(onClick = { open = !open }) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.weight(1f)) { Chip(m.optString("domain"), Bad.copy(alpha = .12f), Bad) }
                        IconButton({ report = m.optString("id") }) { Icon(Icons.Rounded.Report, "Report this question") }
                    }
                    Text(m.optString("question"), Modifier.padding(top = 8.dp), maxLines = if (open) Int.MAX_VALUE else 3, fontWeight = FontWeight.SemiBold)
                    AnimatedVisibility(open) {
                        Column(Modifier.padding(top = 8.dp)) {
                            order.forEachIndexed { i, k -> val right = k in keys("correctAnswer"); val mine = k in keys("yourAnswer")
                                Text("${Logic.letter(i)}. ${opts.optString(k)}${if (mine && !right) "  (your answer)" else ""}", Modifier.padding(vertical = 2.dp), color = if (right) Ok else if (mine) Bad else MaterialTheme.colorScheme.onSurface, fontWeight = if (right) FontWeight.Bold else FontWeight.Normal, fontSize = 14.sp) }
                            if (m.optString("rationale").isNotBlank()) Text(reflow(m.optString("rationale")), Modifier.padding(top = 6.dp), fontSize = 14.sp, lineHeight = 20.sp)
                            if (r != null) TutorBox(r.id, m.optString("id"))
                        }
                    }
                }
            }
        }
        Confetti(confetti)
    }
}

fun shareChallenge(ctx: android.content.Context, examName: String, n: Int, code: String) {
    val url = "${Api.SITE}/#/challenge/$code"
    val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "Can you beat my score on $examName? Same $n questions. $url (challenge code $code)")
    ctx.startActivity(Intent.createChooser(send, "Challenge a friend"))
}

// ---------- True/False blitz: 60 seconds, combo up to x5 ----------
data class BlitzItem(val q: String, val claim: String, val truth: Boolean, val domain: String, val why: String)

@Composable
fun BlitzScreen(vm: AppViewModel, examId: String, back: () -> Unit) {
    var items by remember { mutableStateOf<List<BlitzItem>?>(null) }
    var name by remember { mutableStateOf("") }
    var err by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(examId) {
        runCatching { Api.obj("/api/blitz?exam=${java.net.URLEncoder.encode(examId, "UTF-8")}") }.onSuccess { o ->
            name = o.optString("name"); val a = o.getJSONArray("items")
            items = (0 until a.length()).map { a.getJSONObject(it) }.map { BlitzItem(it.optString("q"), it.optString("claim"), it.optBoolean("truth"), it.optString("domain"), it.optString("why")) }
        }.onFailure { err = it.message ?: "Needs an internet connection." }
    }
    val best = remember { mutableIntStateOf(vm.f.blitzBest(examId)) }
    var phase by remember { mutableStateOf("intro") }   // intro, play, over
    var score by remember { mutableIntStateOf(0) }; var combo by remember { mutableIntStateOf(0) }; var right by remember { mutableIntStateOf(0) }; var played by remember { mutableIntStateOf(0) }
    var idx by remember { mutableIntStateOf(0) }; var left by remember { mutableIntStateOf(60) }; var reveal by remember { mutableStateOf<BlitzItem?>(null) }
    var confetti by remember { mutableIntStateOf(0) }; var newBest by remember { mutableStateOf(false) }
    val fx = rememberFx(vm)
    LaunchedEffect(phase) { if (phase == "play") { left = 60; while (left > 0) { delay(1000); left-- }; phase = "over"
        if (score > best.intValue) { best.intValue = score; vm.f.setBlitzBest(examId, score); newBest = true; confetti++; fx.done() } } }
    BackHandler(phase == "play") { phase = "over" }
    fun answer(said: Boolean) {
        val list = items ?: return; val it = list[idx % list.size]; played++
        if (said == it.truth) { right++; combo = minOf(5, combo + 1); score += 10 * combo; fx.correct(); idx++ } else { combo = 0; fx.wrong(); reveal = it; idx++ }
    }
    LaunchedEffect(reveal) { if (reveal != null) { delay(1400); reveal = null } }
    Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding()) {
            ScreenTop("True/False blitz", back)
            Text(name, Modifier.padding(horizontal = 16.dp), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp)
            val list = items
            when {
                err != null -> EmptyState(Icons.Rounded.CloudOff, "Blitz needs internet", err!!)
                list == null -> Column(Modifier.padding(16.dp)) { SkeletonCard(200) }
                phase == "intro" -> Column(Modifier.padding(16.dp)) { ClayCard {
                    Text("T / F", fontSize = 44.sp, fontWeight = FontWeight.Black, color = MaterialTheme.colorScheme.primary)
                    Text("You see a question and one possible answer. Is it the right answer? Tap True or False.", Modifier.padding(top = 6.dp))
                    Text("60 seconds. Right answers build a combo up to x5. ${if (best.intValue > 0) "Your best: ${best.intValue}." else ""} Blitz gives no XP.", Modifier.padding(top = 6.dp), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 14.sp)
                    PushButton("Start", { score = 0; combo = 0; right = 0; played = 0; idx = 0; newBest = false; phase = "play" }, Modifier.fillMaxWidth().padding(top = 12.dp), icon = Icons.Rounded.PlayArrow)
                } }
                phase == "play" -> {
                    val it = list[idx % list.size]
                    Row(Modifier.padding(horizontal = 16.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text("${left}s", fontWeight = FontWeight.Black, fontSize = 22.sp, color = if (left <= 10) Bad else MaterialTheme.colorScheme.onSurface, modifier = Modifier.semantics { contentDescription = "$left seconds left" })
                        Spacer(Modifier.weight(1f)); if (combo > 1) Chip("x$combo combo", MaterialTheme.colorScheme.secondaryContainer, MaterialTheme.colorScheme.onSecondaryContainer); Spacer(Modifier.width(10.dp))
                        Text("Score $score", fontWeight = FontWeight.ExtraBold)
                    }
                    LinearProgressIndicator({ left / 60f }, Modifier.padding(horizontal = 16.dp).fillMaxWidth().height(8.dp).clip(RoundedCornerShape(99.dp)), color = if (left <= 10) Bad else MaterialTheme.colorScheme.primary)
                    Column(Modifier.padding(16.dp).weight(1f).verticalScroll(rememberScrollState())) {
                        ClayCard {
                            Chip(it.domain); Text(it.q, Modifier.padding(top = 8.dp), fontWeight = FontWeight.SemiBold, lineHeight = 22.sp)
                            Text("Answer:", Modifier.padding(top = 12.dp), fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant); Text(it.claim, fontWeight = FontWeight.ExtraBold, lineHeight = 22.sp)
                        }
                        AnimatedVisibility(reveal != null) { reveal?.let { rv -> Text(if (rv.truth) "It was TRUE." else "It was FALSE. Right answer: ${rv.why}", color = Bad, modifier = Modifier.padding(8.dp)) } }
                    }
                    Row(Modifier.padding(16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        PushButton("False", { answer(false) }, Modifier.weight(1f), Bad, OnStatus, icon = Icons.Rounded.Close)
                        PushButton("True", { answer(true) }, Modifier.weight(1f), Ok, OnStatus, icon = Icons.Rounded.Check)
                    }
                }
                else -> Column(Modifier.padding(16.dp)) { ClayCard {
                    Text("Time!", color = MaterialTheme.colorScheme.onSurfaceVariant); Text("$score", fontSize = 56.sp, fontWeight = FontWeight.Black, color = MaterialTheme.colorScheme.primary)
                    Text("$right of $played right${if (played > 0) " (${100 * right / played}%)" else ""}."); if (newBest) Text("New best!", color = Ok, fontWeight = FontWeight.ExtraBold) else if (best.intValue > 0) Text("Best: ${best.intValue}", color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Row(Modifier.padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) { PushButton("Play again", { phase = "intro" }, Modifier.weight(1f), icon = Icons.Rounded.Replay); PushButton("Done", back, Modifier.weight(1f), MaterialTheme.colorScheme.surfaceVariant, MaterialTheme.colorScheme.onSurface) }
                } }
            }
        }
        Confetti(confetti)
    }
}

// ---------- Quick quiz on Home: one True/False item ----------
@Composable
fun QuickQuizDialog(examId: String, onDismiss: () -> Unit) {
    var item by remember { mutableStateOf<BlitzItem?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    var said by remember { mutableStateOf<Boolean?>(null) }
    LaunchedEffect(examId) {
        runCatching { Api.obj("/api/blitz?exam=${java.net.URLEncoder.encode(examId, "UTF-8")}").getJSONArray("items").getJSONObject(0) }
            .onSuccess { item = BlitzItem(it.optString("q"), it.optString("claim"), it.optBoolean("truth"), it.optString("domain"), it.optString("why")) }.onFailure { err = it.message ?: "Needs an internet connection." }
    }
    AlertDialog(onDismiss, title = { Text("Quick quiz") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                val it = item
                when {
                    err != null -> Text(err!!)
                    it == null -> CircularProgressIndicator()
                    else -> {
                        Text(it.q, fontWeight = FontWeight.SemiBold); Text("Is this the right answer?", Modifier.padding(top = 8.dp), fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant); Text(it.claim, fontWeight = FontWeight.ExtraBold, modifier = Modifier.padding(top = 4.dp))
                        if (said == null) Row(Modifier.padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) { OutlinedButton({ said = false }, Modifier.heightIn(min = 48.dp)) { Text("False") }; Button({ said = true }, Modifier.heightIn(min = 48.dp)) { Text("True") } }
                        else Text(if (said == it.truth) "Correct! It is ${if (it.truth) "TRUE" else "FALSE"}." else "Not quite. It is ${if (it.truth) "TRUE" else "FALSE"}. Right answer: ${it.why}", Modifier.padding(top = 12.dp), color = if (said == it.truth) Ok else Bad, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }, confirmButton = { TextButton(onDismiss, Modifier.heightIn(min = 48.dp)) { Text(if (said == null) "Close" else "Done") } })
}
