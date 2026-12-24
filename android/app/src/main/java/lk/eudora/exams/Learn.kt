package lk.eudora.exams

import androidx.activity.compose.BackHandler
import androidx.compose.animation.*
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.ui.graphics.Color
import androidx.compose.material.icons.automirrored.rounded.MenuBook
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

// ---------- Learn path: chapters -> lessons -> slides -> a 3-question check (all from the website's /api/learn) ----------
data class LessonRef(val id: String, val title: String, val status: String?, val score: Int, val total: Int)
data class PathChapter(val id: String, val title: String, val lessons: List<LessonRef>)

@Composable
fun LearnPathScreen(vm: AppViewModel, examId: String, back: () -> Unit, openLesson: (String, String) -> Unit, openTheory: () -> Unit) {
    var name by remember { mutableStateOf("") }
    var chapters by remember { mutableStateOf<List<PathChapter>?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(examId, vm.online) {
        runCatching { Api.obj("/api/learn?exam=${java.net.URLEncoder.encode(examId, "UTF-8")}") }.onSuccess { o ->
            name = o.getJSONObject("exam").optString("name")
            val a = o.getJSONArray("chapters")
            chapters = (0 until a.length()).map { a.getJSONObject(it) }.map { c ->
                val l = c.getJSONArray("lessons")
                PathChapter(c.optString("id"), c.optString("title"), (0 until l.length()).map { l.getJSONObject(it) }.map { x -> LessonRef(x.optString("id"), x.optString("title"), x.optString("status").ifBlank { null }, x.optInt("score"), x.optInt("total")) })
            }
        }.onFailure { err = it.message ?: "The learning path needs an internet connection." }
    }
    val all = chapters.orEmpty().flatMap { c -> c.lessons.map { c.id to it } }
    val done = all.count { it.second.status == "done" }
    val next = all.firstOrNull { it.second.status != "done" }
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding()) {
        ScreenTop("Learning path", back)
        when {
            err != null -> EmptyState(Icons.Rounded.CloudOff, "Learning path needs internet", err!!)
            chapters == null -> Column(Modifier.padding(16.dp)) { repeat(3) { SkeletonCard(100) } }
            else -> LazyColumn(contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 28.dp)) {
                item {
                    PhotoHeader(VendorLook(MaterialTheme.colorScheme.primary, MaterialTheme.colorScheme.secondary, R.drawable.photo_focus, ""), 170) {
                        Row(Modifier.fillMaxSize().padding(18.dp), verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text(name, color = Color.White, fontWeight = FontWeight.Bold, maxLines = 2)
                                Text("Short lessons. After each one, 3 questions check what stuck; a miss takes you back to the part you need.", color = Color.White.copy(alpha = .92f), fontSize = 13.sp)
                            }
                            Ring(if (all.isEmpty()) 0 else 100 * done / all.size, "$done/${all.size}", 78, Color.White, Color.White.copy(alpha = .25f), Color.White)
                        }
                    }
                }
                item {
                    Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        if (next != null) PushButton(if (done > 0) "Continue" else "Start the first lesson", { openLesson(next.first, next.second.id) }, Modifier.weight(1f), icon = Icons.Rounded.PlayArrow)
                        else Chip("Every lesson done", Ok.copy(alpha = .15f), Ok)
                        PushButton("Full notes", openTheory, Modifier.weight(1f), MaterialTheme.colorScheme.surfaceVariant, MaterialTheme.colorScheme.onSurface, icon = Icons.AutoMirrored.Rounded.MenuBook)
                    }
                }
                chapters.orEmpty().forEachIndexed { ci, c ->
                    val cd = c.lessons.count { it.status == "done" }
                    item(key = "c${c.id}") {
                        ClayCard(Modifier.padding(top = 8.dp)) {
                            Chip("Chapter ${ci + 1}"); Text(c.title.replace(Regex("^(Chapter|Domain) \\d+:\\s*"), ""), style = MaterialTheme.typography.titleMedium, modifier = Modifier.padding(top = 6.dp))
                            Text("$cd of ${c.lessons.size} lessons", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            LinearProgressIndicator({ if (c.lessons.isEmpty()) 0f else cd.toFloat() / c.lessons.size }, Modifier.fillMaxWidth().padding(top = 6.dp).height(8.dp).clip(RoundedCornerShape(99.dp)))
                        }
                    }
                    items(c.lessons.size, key = { "l${c.id}-${c.lessons[it].id}" }) { li ->
                        val l = c.lessons[li]
                        val isNext = next != null && next.first == c.id && next.second.id == l.id
                        val state = when { l.status == "done" -> "done"; l.status == "review" -> "needs review"; isNext -> "up next"; else -> "not started" }
                        Row(Modifier.padding(start = 12.dp, top = 4.dp).fillMaxWidth().heightIn(min = 56.dp).clip(RoundedCornerShape(16.dp)).background(if (isNext) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surface)
                            .clickable(onClickLabel = "Open lesson") { openLesson(c.id, l.id) }.padding(horizontal = 12.dp).semantics(mergeDescendants = true) { contentDescription = "${l.title}: $state" }, verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.size(36.dp).clip(CircleShape).background(when (l.status) { "done" -> Ok; "review" -> MaterialTheme.colorScheme.secondary; else -> MaterialTheme.colorScheme.surfaceVariant }), contentAlignment = Alignment.Center) {
                                Icon(if (l.status == "done") Icons.Rounded.Check else if (l.status == "review") Icons.Rounded.Replay else Icons.Rounded.PlayArrow, null, tint = if (l.status == null) MaterialTheme.colorScheme.onSurfaceVariant else OnStatus, modifier = Modifier.size(20.dp))
                            }
                            Spacer(Modifier.width(12.dp))
                            Column(Modifier.weight(1f)) { Text(l.title, fontWeight = FontWeight.SemiBold, maxLines = 2); if (l.total > 0) Text("${l.score}/${l.total} right", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) else if (isNext) Text("Up next", fontSize = 12.sp, color = MaterialTheme.colorScheme.primary) }
                        }
                    }
                }
            }
        }
    }
}

// Split a lesson into short slides: a heading starts a slide, tables and diagrams get their own, text is grouped up to ~450 characters.
fun lessonSlides(md: String): List<String> {
    val lines = md.replace("\r", "").split("\n")
    data class B(val kind: String, val md: String)
    val blocks = mutableListOf<B>(); var i = 0
    val listRe = Regex("^\\s*([-*]|\\d+\\.)\\s")
    while (i < lines.size) {
        val l = lines[i]
        if (l.isBlank()) { i++; continue }
        val start = i; var kind = "text"
        when {
            l.trimStart().startsWith("```") -> { kind = if (l.contains("mermaid", true)) "visual" else "text"; i++; while (i < lines.size && !lines[i].trimStart().startsWith("```")) i++; i++ }
            l.trimStart().startsWith("|") -> { kind = "visual"; while (i < lines.size && lines[i].trimStart().startsWith("|")) i++ }
            Regex("^#{3,6}\\s").containsMatchIn(l) -> { kind = "heading"; i++ }
            listRe.containsMatchIn(l) -> { while (i < lines.size && (listRe.containsMatchIn(lines[i]) || Regex("^\\s{2,}\\S").containsMatchIn(lines[i]))) i++ }
            else -> { while (i < lines.size && lines[i].isNotBlank() && !Regex("^(#|\\s*```|\\s*\\||\\s*([-*]|\\d+\\.)\\s)").containsMatchIn(lines[i])) i++ }
        }
        blocks += B(kind, lines.subList(start, minOf(i, lines.size)).joinToString("\n"))
    }
    val slides = mutableListOf<String>(); var cur = mutableListOf<String>(); var size = 0
    fun flush() { if (cur.isNotEmpty()) slides += cur.joinToString("\n\n"); cur = mutableListOf(); size = 0 }
    blocks.forEachIndexed { n, b ->
        if (b.kind == "heading") { flush(); cur += b.md; return@forEachIndexed }
        if (b.kind == "visual") { if (size > 260) flush(); cur += b.md; flush(); return@forEachIndexed }
        if (size > 0 && size + b.md.length > 450 && blocks.getOrNull(n - 1)?.kind != "heading") flush()
        cur += b.md; size += b.md.length
    }
    flush()
    return slides
}

private val KEYWORD = Regex("[a-z0-9][a-z0-9.-]{3,}")
private fun keyWords(t: String) = KEYWORD.findAll(t.lowercase()).map { it.value }.toSet()

@Composable
fun LessonScreen(vm: AppViewModel, examId: String, chId: String, lessonId: String, back: () -> Unit, openNext: (String, String) -> Unit) {
    var d by remember(examId, chId, lessonId) { mutableStateOf<JSONObject?>(null) }
    var err by remember(examId, chId, lessonId) { mutableStateOf<String?>(null) }
    LaunchedEffect(examId, chId, lessonId) {
        runCatching { Api.obj("/api/learn?exam=${java.net.URLEncoder.encode(examId, "UTF-8")}&ch=${java.net.URLEncoder.encode(chId, "UTF-8")}&lesson=${java.net.URLEncoder.encode(lessonId, "UTF-8")}") }
            .onSuccess { d = it }.onFailure { err = it.message ?: "Lessons need an internet connection." }
    }
    val o = d
    if (o == null) { Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding()) { ScreenTop("Lesson", back); if (err != null) EmptyState(Icons.Rounded.CloudOff, "Lesson not available", err!!) else Column(Modifier.padding(16.dp)) { SkeletonCard(200) } }; return }
    val lesson = o.getJSONObject("lesson")
    val slides = remember(o) { lessonSlides(lesson.optString("md")).ifEmpty { listOf(lesson.optString("md")) } }
    val title = lesson.optString("title")
    val next = o.optJSONObject("next")
    var cur by remember(o) { mutableIntStateOf(0) }
    var phase by remember(o) { mutableStateOf("read") }       // read, quiz, done
    var returnTo by remember(o) { mutableStateOf<Int?>(null) }  // set when a missed question sent the learner back to a slide
    var quiz by remember(o) { mutableStateOf<Pair<String, List<OQ>>?>(null) }
    var qi by remember(o) { mutableIntStateOf(0) }
    var retry by remember(o) { mutableIntStateOf(0) }
    var score by remember(o) { mutableIntStateOf(0) }
    val first = remember(o) { mutableStateMapOf<String, List<String>>() }
    var status by remember(o) { mutableStateOf("done") }
    var busy by remember(o) { mutableStateOf(false) }
    var confetti by remember { mutableIntStateOf(0) }
    val scope = rememberCoroutineScope()
    val reduceM = LocalReduceMotion.current
    val fx = rememberFx(vm)
    val finish = { total: Int ->
        phase = "done"
        scope.launch {
            quiz?.let { q -> runCatching { val a = JSONObject(); q.second.forEach { x -> a.put(x.id, JSONArray(first[x.id].orEmpty())) }; Api.call("/api/rounds/${q.first}/submit", JSONObject().put("answers", a)) } }
            runCatching { Api.obj("/api/learn/progress", JSONObject().put("exam", examId).put("ch", chId).put("lesson", lessonId).put("score", score).put("total", total)).optString("status") }.onSuccess { status = it.ifBlank { "done" } }
            if (status == "done") { confetti++; fx.done() }
            vm.refresh()
        }
    }
    val startQuiz = {
        phase = "quiz"; busy = true
        scope.launch {
            runCatching { Api.obj("/api/learn/quiz", JSONObject().put("exam", examId).put("ch", chId).put("lesson", lessonId)) }.onSuccess { r ->
                busy = false
                if (r.isNull("id") || r.optString("id").isBlank()) finish(0) else quiz = r.getString("id") to parseOQs(r.optJSONArray("questions"))
            }.onFailure { busy = false; err = it.message; phase = "read" }
        }
    }
    BackHandler(phase == "read" && cur > 0 && returnTo == null) { cur-- }
    Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding().navigationBarsPadding()) {
            Row(Modifier.padding(horizontal = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(back) { Icon(Icons.Rounded.Close, "Close lesson") }
                Column(Modifier.weight(1f)) {
                    Text(title, fontWeight = FontWeight.ExtraBold, maxLines = 1)
                    Text("Lesson ${o.optInt("index") + 1} of ${o.optInt("count")} · " + if (phase == "read") "Slide ${cur + 1} of ${slides.size}" else if (phase == "quiz") "Quick check" else "Done", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            Row(Modifier.padding(horizontal = 16.dp, vertical = 4.dp).semantics { contentDescription = "Progress" }, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                (0..slides.size).forEach { k -> Box(Modifier.weight(1f).height(6.dp).clip(RoundedCornerShape(99.dp)).background(if (k < cur || (phase != "read" && k <= slides.size) || (k == cur && phase == "read")) MaterialTheme.colorScheme.primary.copy(alpha = if (k == cur && phase == "read") 1f else .6f) else MaterialTheme.colorScheme.surfaceVariant)) }
            }
            when (phase) {
                "read" -> {
                    returnTo?.let { Text("Review this part, then go back to the question.", Modifier.padding(horizontal = 16.dp, vertical = 4.dp), color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.SemiBold) }
                    AnimatedContent(cur, Modifier.weight(1f), transitionSpec = { if (reduceM) EnterTransition.None togetherWith ExitTransition.None else (slideInHorizontally(tween(260)) { it / 4 * (if (targetState > initialState) 1 else -1) } + fadeIn(tween(220))) togetherWith fadeOut(tween(120)) }, label = "slide") { k ->
                        Column(Modifier.fillMaxSize()) {
                            if (k == 0 && returnTo == null) Text(o.getJSONObject("chapter").optString("title").replace(Regex("^(Chapter|Domain) \\d+:\\s*"), ""), Modifier.padding(horizontal = 16.dp, vertical = 4.dp), fontSize = 13.sp, color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold)
                            Markdown(slides[k.coerceIn(0, slides.size - 1)])
                        }
                    }
                    Row(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface).padding(12.dp), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                        OutlinedButton({ cur-- }, enabled = cur > 0 && returnTo == null, modifier = Modifier.height(52.dp)) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, "Previous slide") }
                        val rt = returnTo
                        if (rt != null) PushButton("Back to the question", { phase = "quiz"; returnTo = null; retry++ }, Modifier.weight(1f), icon = Icons.Rounded.GpsFixed)
                        else PushButton(if (cur < slides.size - 1) "Next" else "Quick check", { if (cur < slides.size - 1) cur++ else startQuiz() }, Modifier.weight(1f), icon = if (cur < slides.size - 1) Icons.AutoMirrored.Rounded.ArrowForward else Icons.Rounded.GpsFixed)
                    }
                }
                "quiz" -> {
                    val qz = quiz
                    if (qz == null || busy) Column(Modifier.padding(16.dp)) { Text("Picking questions for this lesson…", color = MaterialTheme.colorScheme.onSurfaceVariant); LinearProgressIndicator(Modifier.fillMaxWidth().padding(top = 8.dp)) }
                    else {
                        val q = qz.second[qi]
                        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 16.dp)) {
                            Text("Question ${qi + 1} of ${qz.second.size}", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(bottom = 6.dp))
                            key(q.id, retry) {
                                ServerQuestion(vm, qz.first, q, retry = retry > 0 && q.id in first, withConfidence = false, onChecked = { chosen, fb, _ -> if (q.id !in first) { first[q.id] = chosen; if (fb.correct) score++ } }) { fb ->
                                    if (fb != null) {
                                        Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                            if (!fb.correct) {
                                                val kw = keyWords(q.question + " " + fb.answer.joinToString(" ") { q.options[it].orEmpty() })
                                                OutlinedButton({ returnTo = slides.indices.maxByOrNull { s -> keyWords(slides[s]).count { it in kw } } ?: 0; cur = returnTo!!; phase = "read" }, Modifier.heightIn(min = 48.dp)) { Icon(Icons.AutoMirrored.Rounded.MenuBook, null); Spacer(Modifier.width(6.dp)); Text("Review the lesson") }
                                            }
                                            PushButton(if (qi < qz.second.size - 1) "Next question" else "See my result", { if (qi < qz.second.size - 1) { qi++ } else finish(qz.second.size) }, Modifier.weight(1f), icon = Icons.AutoMirrored.Rounded.ArrowForward)
                                        }
                                    }
                                }
                            }
                            Spacer(Modifier.height(40.dp))
                        }
                    }
                }
                else -> Column(Modifier.fillMaxSize().padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    val total = quiz?.second?.size ?: 0
                    ClayCard(Modifier.fillMaxWidth()) {
                        Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                            if (total > 0) Row(Modifier.semantics { contentDescription = "$score of $total right first time" }) { repeat(total) { k -> Icon(Icons.Rounded.Star, null, tint = if (k < score) Color(0xFFFACC15) else MaterialTheme.colorScheme.outline, modifier = Modifier.size(40.dp)) } }
                            Text(if (status == "done") (if (total > 0 && score == total) "Nailed it" else "Lesson done") else "Worth another look", style = MaterialTheme.typography.headlineSmall, modifier = Modifier.padding(top = 8.dp))
                            Text(if (total > 0) "$score of $total right first time. ${if (status == "done") "Missed questions are now flashcards." else "Read it once more, then try the check again."}" else "No questions for this lesson yet. Marked as read.", textAlign = TextAlign.Center, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 4.dp))
                            Row(Modifier.padding(top = 14.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                if (status == "done" && next != null && next.optString("lesson").isNotBlank()) PushButton("Next lesson", { openNext(next.optString("ch"), next.optString("lesson")) }, Modifier.weight(1f), icon = Icons.AutoMirrored.Rounded.ArrowForward)
                                else PushButton("Read it again", { cur = 0; qi = 0; score = 0; first.clear(); quiz = null; retry = 0; phase = "read" }, Modifier.weight(1f), icon = Icons.Rounded.Replay)
                                PushButton("Learning path", back, Modifier.weight(1f), MaterialTheme.colorScheme.surfaceVariant, MaterialTheme.colorScheme.onSurface, icon = Icons.Rounded.Route)
                            }
                        }
                    }
                }
            }
        }
        Confetti(confetti)
    }
}
