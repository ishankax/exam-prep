package lk.eudora.exams

import android.Manifest
import android.app.TimePickerDialog
import android.content.pm.PackageManager
import android.os.Build
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.border
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.core.content.ContextCompat
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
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
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import kotlin.math.abs

// ---------- Flashcards: tap to flip, swipe right = knew it, left = again ----------
@Composable
fun CardsScreen(vm: AppViewModel, examId: String, back: () -> Unit) {
    var all by remember { mutableStateOf<List<Card>?>(null) }
    var cards by remember { mutableStateOf<List<Card>?>(null) }
    var domain by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(examId) { all = vm.loadCards(examId); cards = all }
    var i by remember { mutableIntStateOf(0) }
    var known by remember { mutableIntStateOf(0) }
    var confetti by remember { mutableIntStateOf(0) }
    val fx = rememberFx(vm)
    val name = vm.overview?.exams?.find { it.id == examId }?.name ?: examId
    val restart = { l: List<Card>? -> cards = l; i = 0; known = 0 }
    Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding().padding(16.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(back) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, "Back") }
                Text(name, style = MaterialTheme.typography.titleMedium, maxLines = 1, modifier = Modifier.weight(1f))
                IconButton({ restart(cards?.drop(i)?.shuffled()); fx.swipe() }, enabled = (cards?.size ?: 0) - i > 1) { Icon(Icons.Rounded.Shuffle, "Shuffle cards") }
            }
            val domains = remember(all) { all.orEmpty().mapNotNull { it.domain }.distinct() }
            if (domains.size > 1 || all.orEmpty().any { it.id.startsWith("q:") }) Row(Modifier.horizontalScroll(rememberScrollState()).padding(bottom = 4.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                FilterChip(domain == null, { domain = null; restart(all) }, { Text("All") }, Modifier.heightIn(min = 48.dp))
                FilterChip(domain == "\u0000missed", { domain = "\u0000missed"; restart(all?.filter { it.id.startsWith("q:") }) }, { Text("Missed concepts") }, Modifier.heightIn(min = 48.dp))
                domains.forEach { d -> FilterChip(domain == d, { domain = d; restart(all?.filter { it.domain == d }) }, { Text(d, maxLines = 1) }, Modifier.heightIn(min = 48.dp)) }
            }
            val list = cards
            when {
                list == null -> CircularProgressIndicator(Modifier.align(Alignment.CenterHorizontally).padding(40.dp))
                i >= list.size -> { LaunchedEffect(Unit) { if (list.isNotEmpty()) confetti++ }
                    ClayCard { Text(if (list.isEmpty()) "Nothing due" else "All caught up!", style = MaterialTheme.typography.headlineSmall); Text(if (list.isEmpty()) "Cards come back on a spaced schedule. Missed questions become cards automatically." else "$known of ${list.size} known. Cards come back in 1, 2, 4, 8, 16 and 32 days.") } }
                else -> {
                    val c = list[i]
                    Row(Modifier.padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                        Ring(100 * i / list.size, "${100 * i / list.size}%", 52)
                        Spacer(Modifier.width(10.dp))
                        Text("Card ${i + 1} of ${list.size} · $known known", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    key(c.id + i) { SwipeCard(c, fx) { knew -> vm.review(examId, c.id, knew); if (knew) { known++; fx.correct() } else { cards = list + c; fx.wrong() }; i++ } }
                    Text("Tap to flip · swipe right if you knew it, left to see it again", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.align(Alignment.CenterHorizontally).padding(top = 12.dp))
                }
            }
        }
        Confetti(confetti)
    }
}

@Composable
private fun SwipeCard(c: Card, fx: Fx, onDone: (Boolean) -> Unit) {
    val scope = rememberCoroutineScope()
    val reduce = LocalReduceMotion.current
    val dx = remember { Animatable(0f) }
    val flip = remember { Animatable(0f) }
    var flipped by remember { mutableStateOf(false) }
    // Drag is read before the flip transform (a 180-degree flip mirrors x) and only horizontally, so long answers scroll.
    Box(Modifier.fillMaxWidth().height(380.dp)
        .pointerInput(c.id) {
            detectHorizontalDragGestures(onDragEnd = {
                scope.launch {
                    if (abs(dx.value) > 260 && flipped) { val knew = dx.value > 0; dx.animateTo(if (knew) 1400f else -1400f, tween(220)); onDone(knew) }
                    else dx.animateTo(0f, spring(dampingRatio = .6f))
                }
            }) { ch, amount -> ch.consume(); scope.launch { dx.snapTo(dx.value + amount) } }
        }
        .graphicsLayer { translationX = dx.value; rotationZ = dx.value / 30; rotationY = flip.value; cameraDistance = 14 * density }
        .clip(RoundedCornerShape(28.dp))
        .background(when { dx.value > 120 -> Ok.copy(alpha = .15f); dx.value < -120 -> Bad.copy(alpha = .12f); else -> MaterialTheme.colorScheme.surface })
        .clickable(onClickLabel = if (flipped) "Show question" else "Show answer") { flipped = !flipped; fx.swipe(); scope.launch { if (reduce) flip.snapTo(if (flipped) 180f else 0f) else flip.animateTo(if (flipped) 180f else 0f, spring(dampingRatio = .75f)) } }
        .padding(22.dp)) {
        val back = flip.value > 90
        Column(Modifier.fillMaxSize().graphicsLayer { rotationY = if (back) 180f else 0f }.verticalScroll(rememberScrollState())) {
            Chip(if (back) "Answer" else (c.domain ?: "Question"))
            Spacer(Modifier.height(12.dp))
            Text(if (back) c.back else c.front, fontSize = 17.sp, lineHeight = 25.sp, fontWeight = if (back) FontWeight.Normal else FontWeight.SemiBold)
        }
    }
    if (flipped) Row(Modifier.fillMaxWidth().padding(top = 14.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        PushButton("Again", { onDone(false) }, Modifier.weight(1f), Bad, icon = Icons.Rounded.Close)
        PushButton("I knew it", { onDone(true) }, Modifier.weight(1f), Ok, icon = Icons.Rounded.Check)
    }
}

// ---------- Theory (offline, from the exam pack) ----------
@Composable
fun TheoryScreen(vm: AppViewModel, examId: String, startChapter: String? = null, back: () -> Unit) {
    val pack by produceState<Pack?>(null, examId, vm.packVersion[examId]) { value = vm.packOf(examId) }
    var openId by rememberSaveable { mutableStateOf(startChapter) }
    var simple by rememberSaveable { mutableStateOf(true) }
    val ch = pack?.theory?.find { it.id == openId }
    val ctx = LocalContext.current
    // Read aloud with the phone's TextToSpeech engine.
    var speaking by remember { mutableStateOf(false) }
    val tts = remember { arrayOfNulls<TextToSpeech>(1) }
    DisposableEffect(Unit) {
        tts[0] = TextToSpeech(ctx) { }.apply {
            setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(id: String?) {}
                override fun onDone(id: String?) { if (id == "last") speaking = false }
                @Deprecated("old API") override fun onError(id: String?) { speaking = false }
            })
        }
        onDispose { tts[0]?.stop(); tts[0]?.shutdown() }
    }
    LaunchedEffect(openId, simple) { tts[0]?.stop(); speaking = false }
    BackHandler(ch != null) { openId = null }
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding()) {
        Row(Modifier.padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton({ if (ch != null) openId = null else back() }) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, "Back") }
            Text(ch?.title ?: "Theory", style = MaterialTheme.typography.titleMedium, maxLines = 1, modifier = Modifier.weight(1f))
            if (ch != null) IconButton({
                val t = tts[0] ?: return@IconButton
                if (speaking) { t.stop(); speaking = false } else {
                    val chunks = speechText(if (simple && ch.simple != null) ch.simple else ch.md).chunked(3500)
                    chunks.forEachIndexed { k, part -> t.speak(part, if (k == 0) TextToSpeech.QUEUE_FLUSH else TextToSpeech.QUEUE_ADD, null, if (k == chunks.size - 1) "last" else "p$k") }
                    speaking = chunks.isNotEmpty()
                }
            }) { Icon(if (speaking) Icons.Rounded.StopCircle else Icons.AutoMirrored.Rounded.VolumeUp, if (speaking) "Stop reading aloud" else "Read aloud") }
            if (ch?.simple != null) FilterChip(simple, { simple = !simple }, { Text(if (simple) "Simple" else "Full notes") })
        }
        val p = pack
        if (p == null) { Text(if (vm.store.hasPack(examId)) "Loading…" else "Download this exam first.", Modifier.padding(16.dp)); return@Column }
        if (ch == null) LazyColumn(contentPadding = PaddingValues(16.dp)) {
            val last = vm.lastChapter(examId)
            items(p.theory.size) { i -> val c = p.theory[i]
                ClayCard(onClick = { openId = c.id; vm.setLastChapter(examId, c.id) }) {
                    if (c.id == last) Chip("Continue reading", MaterialTheme.colorScheme.secondaryContainer, MaterialTheme.colorScheme.onSecondaryContainer)
                    Chip("Chapter ${i + 1}")
                    Text(c.title.replace(Regex("^(Chapter|Domain) \\d+:\\s*"), ""), style = MaterialTheme.typography.titleMedium, modifier = Modifier.padding(top = 8.dp))
                    Text("${maxOf(1, (c.simple ?: c.md).split(Regex("\\s+")).size / 200)} min read · simple + full notes", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        } else {
            val key = "$examId-${ch.id}-$simple"
            val start = remember(key) { vm.scrollPos(key) }
            val state = remember(key) { LazyListState(start.first, start.second) }
            DisposableEffect(key) { vm.setLastChapter(examId, ch.id); onDispose { vm.saveScroll(key, state.firstVisibleItemIndex, state.firstVisibleItemScrollOffset) } }
            // Reading progress: share of blocks scrolled past.
            val progress by remember(key) { derivedStateOf {
                val info = state.layoutInfo; val total = info.totalItemsCount
                if (total <= 1) 0f else ((state.firstVisibleItemIndex + (info.visibleItemsInfo.size - 1).coerceAtLeast(0)).toFloat() / (total - 1)).coerceIn(0f, 1f)
            } }
            val shown by animateFloatAsState(progress, tween(250), label = "rp")
            LinearProgressIndicator({ shown }, Modifier.fillMaxWidth().height(4.dp).semantics { contentDescription = "Reading progress ${(progress * 100).toInt()} percent" })
            // Chapter tools: notes (account), highlights (phone), glossary from flashcards, cheat sheet PDF.
            val mode = if (simple && ch.simple != null) "simple" else "full"
            var hl by remember(key) { mutableStateOf(vm.f.highlights(examId, ch.id, mode)) }
            val terms = remember(examId) { glossaryTerms(vm.store.cards(examId)) }
            var term by remember { mutableStateOf<GTerm?>(null) }
            LaunchedEffect(ch.id) { if (vm.online) runCatching { Api.call("/api/theory/read", org.json.JSONObject().put("exam", examId).put("chapter", ch.id)) } }
            val toggle = { t: String -> hl = if (t in hl) hl - t else hl + t; vm.f.setHighlights(examId, ch.id, mode, hl) }
            TheoryTools(vm, examId, ch, simple && ch.simple != null, hl, terms, toggle) { term = it }
            term?.let { GlossaryDialog(it) { term = null } }
            Markdown(if (simple && ch.simple != null) ch.simple else ch.md, state, terms, { term = it }, hl, toggle)
        }
    }
}
// Markdown to plain sentences for read-aloud.
private fun speechText(md: String) = md.lines().filterNot { it.trimStart().startsWith("```") || it.trimStart().startsWith("|") }
    .joinToString("\n") { it.replace(Regex("[#*`>_]"), "").replace(Regex("^\\s*[-*]\\s+"), "") }.replace(Regex("\n{2,}"), "\n")

// Small Markdown renderer: headings, lists, bold, inline code, code blocks, tables. Diagrams show their source label.
@Composable
@OptIn(androidx.compose.foundation.ExperimentalFoundationApi::class)
fun Markdown(md: String, state: LazyListState = rememberLazyListState(), gloss: Map<String, GTerm> = emptyMap(), onTerm: (GTerm) -> Unit = {},
             highlights: Set<String> = emptySet(), onHighlight: ((String) -> Unit)? = null) {
    val blocks = remember(md) { mdBlocks(md) }
    val code = MaterialTheme.colorScheme.surfaceVariant; val linkColor = MaterialTheme.colorScheme.primary
    val onTermNow by rememberUpdatedState(onTerm)
    // Plain inline text for every block, with the glossary words (first use only) turned into links that open the flashcard.
    val anns = remember(blocks, gloss, code, linkColor) {
        val base = blocks.map { (k, t) -> if (k == "code" || k == "mermaid" || k == "table") null else inlineAnn(t, code) }
        val links = glossLinks(base.mapIndexed { i, a -> if (blocks[i].first in listOf("p", "li")) a?.text else null }, gloss)
        base.mapIndexed { i, a -> if (a == null || links[i].isEmpty()) a else buildAnnotatedString {
            append(a)
            links[i].forEach { (st, en, key) -> addLink(androidx.compose.ui.text.LinkAnnotation.Clickable(key, androidx.compose.ui.text.TextLinkStyles(SpanStyle(color = linkColor, textDecoration = androidx.compose.ui.text.style.TextDecoration.Underline))) { gloss[key]?.let { onTermNow(it) } }, st, en) }
        } }
    }
    LazyColumn(state = state, contentPadding = PaddingValues(16.dp, 4.dp, 16.dp, 40.dp)) {
        items(blocks.size) { i -> val (kind, text) = blocks[i]
            val hlKey = text.take(160); val isHl = hlKey in highlights
            val hlMod = (if (isHl) Modifier.clip(RoundedCornerShape(8.dp)).background(Color(0xFFFACC15).copy(alpha = .28f)) else Modifier)
                .then(if (onHighlight != null && (kind == "p" || kind == "li")) Modifier.combinedClickable(onLongClickLabel = if (isHl) "Remove highlight" else "Highlight this paragraph", onLongClick = { onHighlight(hlKey) }, onClick = {}) else Modifier)
            Box(hlMod) {
            when (kind) {
                "h1" -> Text(anns[i] ?: inline(text), style = MaterialTheme.typography.headlineSmall, modifier = Modifier.padding(top = 10.dp, bottom = 6.dp))
                "h2" -> Text(anns[i] ?: inline(text), style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(top = 16.dp, bottom = 4.dp))
                "h3" -> Text(anns[i] ?: inline(text), style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary, modifier = Modifier.padding(top = 12.dp, bottom = 2.dp))
                "li" -> Row(Modifier.padding(vertical = 3.dp)) { Text("•", color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Black, modifier = Modifier.width(18.dp)); Text(anns[i] ?: inline(text), lineHeight = 23.sp) }
                "code" -> Text(text, fontFamily = FontFamily.Monospace, fontSize = 13.sp, modifier = Modifier.padding(vertical = 6.dp).fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(MaterialTheme.colorScheme.surfaceVariant).horizontalScroll(rememberScrollState()).padding(12.dp))
                "mermaid" -> Row(Modifier.padding(vertical = 6.dp).fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(MaterialTheme.colorScheme.primaryContainer).padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Rounded.AccountTree, null, tint = MaterialTheme.colorScheme.primary); Spacer(Modifier.width(8.dp)); Text("Diagram: open this chapter on the website to see it drawn.", fontSize = 13.sp) }
                "table" -> Text(text, fontFamily = FontFamily.Monospace, fontSize = 12.sp, modifier = Modifier.padding(vertical = 6.dp).fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(MaterialTheme.colorScheme.surface).horizontalScroll(rememberScrollState()).padding(12.dp))
                else -> Text(anns[i] ?: inline(text), lineHeight = 24.sp, modifier = Modifier.padding(vertical = 4.dp))
            }
            }
        }
    }
}
private fun mdBlocks(md: String): List<Pair<String, String>> {
    val out = mutableListOf<Pair<String, String>>()
    val lines = md.lines(); var i = 0
    while (i < lines.size) {
        val l = lines[i]
        when {
            l.trimStart().startsWith("```") -> { val lang = l.trim().removePrefix("```"); val buf = StringBuilder(); i++
                while (i < lines.size && !lines[i].trimStart().startsWith("```")) { buf.appendLine(lines[i]); i++ }
                out += (if (lang.startsWith("mermaid")) "mermaid" else "code") to buf.toString().trimEnd() }
            l.startsWith("### ") -> out += "h3" to l.drop(4)
            l.startsWith("## ") -> out += "h2" to l.drop(3)
            l.startsWith("# ") -> out += "h1" to l.drop(2)
            l.trimStart().startsWith("|") -> { val buf = StringBuilder(); while (i < lines.size && lines[i].trimStart().startsWith("|")) { if (!lines[i].contains("---")) buf.appendLine(lines[i].trim().trim('|').split("|").joinToString("  ·  ") { it.trim() }); i++ }; i--; out += "table" to buf.toString().trimEnd() }
            Regex("^\\s*([-*]|\\d+\\.)\\s+").containsMatchIn(l) -> out += "li" to l.replace(Regex("^\\s*([-*]|\\d+\\.)\\s+"), "")
            l.isBlank() -> {}
            else -> { if (out.isNotEmpty() && out.last().first == "p" && lines.getOrNull(i - 1)?.isNotBlank() == true) out[out.size - 1] = "p" to out.last().second + " " + l else out += "p" to l }
        }
        i++
    }
    return out
}
@Composable
private fun inline(s: String): AnnotatedString = inlineAnn(s, MaterialTheme.colorScheme.surfaceVariant)
private fun inlineAnn(s: String, code: Color): AnnotatedString {
    return buildAnnotatedString {
        var rest = s
        val re = Regex("\\*\\*(.+?)\\*\\*|`([^`]+)`")
        while (true) {
            val m = re.find(rest) ?: break
            append(rest.substring(0, m.range.first))
            if (m.groupValues[1].isNotEmpty()) withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append(m.groupValues[1]) }
            else withStyle(SpanStyle(fontFamily = FontFamily.Monospace, background = code)) { append(m.groupValues[2]) }
            rest = rest.substring(m.range.last + 1)
        }
        append(rest)
    }
}

// ---------- Settings ----------
@Composable
fun SettingsScreen(vm: AppViewModel, back: (() -> Unit)? = null) {
    val ctx = LocalContext.current
    var reminder by remember { mutableStateOf(Reminder.get(ctx)) }
    // Android 13+: the reminder needs the notification permission; ask when it is switched on.
    val perm = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok -> if (!ok) vm.message = "Notifications are off, so the reminder cannot show. Allow them in Android settings." }
    val askNotify = { if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) perm.launch(Manifest.permission.POST_NOTIFICATIONS) }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(16.dp, 8.dp, 16.dp, 32.dp)) {
        item { Row(verticalAlignment = Alignment.CenterVertically) { back?.let { IconButton(it) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, "Back") } }; Text("Settings", style = MaterialTheme.typography.headlineMedium, modifier = Modifier.padding(vertical = 8.dp)) } }
        item {
            ClayCard {
                Text("Appearance", fontWeight = FontWeight.ExtraBold)
                Row(Modifier.padding(top = 8.dp).horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("system" to "Auto", "light" to "Light", "dark" to "Dark", "sun" to "Sunrise/sunset").forEach { (k, t) -> FilterChip(vm.themeMode == k, { vm.setSetting("theme", k) }, { Text(t) }, Modifier.heightIn(min = 48.dp)) }
                }
                Text("Colour theme", fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 12.dp))
                Row(Modifier.padding(top = 6.dp).horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    PALETTES.forEach { p ->
                        val sel = vm.palette == p.id && !vm.dynamicColor
                        val dark = LocalDark.current
                        Column(Modifier.clip(RoundedCornerShape(16.dp)).clickable(onClickLabel = "Use ${p.label} colours") { vm.setSetting("palette", p.id); if (vm.dynamicColor) vm.setSetting("dynamic", false) }
                            .padding(6.dp).semantics { selected = sel }, horizontalAlignment = Alignment.CenterHorizontally) {
                            Box(Modifier.size(48.dp).clip(CircleShape).background(Brush.sweepGradient(listOf(if (dark) p.dark else p.light, if (dark) p.darkAccent else p.lightAccent, if (dark) p.dark else p.light)))
                                .border(3.dp, if (sel) MaterialTheme.colorScheme.onSurface else Color.Transparent, CircleShape), contentAlignment = Alignment.Center) {
                                if (sel) Icon(Icons.Rounded.Check, null, tint = Color.White)
                            }
                            Text(p.label, fontSize = 12.sp, modifier = Modifier.padding(top = 4.dp))
                        }
                    }
                }
                SwitchRow("Colours from my wallpaper", "Android 12 and later", vm.dynamicColor) { vm.setSetting("dynamic", it) }
                Text("Text size", fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 8.dp))
                Row(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(.9f to "Small", 1f to "Normal", 1.15f to "Large", 1.3f to "Huge").forEach { (v, t) -> FilterChip(vm.textScale == v, { vm.setSetting("textScale", v) }, { Text(t) }, Modifier.heightIn(min = 48.dp)) }
                }
            }
        }
        item {
            ClayCard {
                Text("Study", fontWeight = FontWeight.ExtraBold)
                SwitchRow("Learn mode", "Show the answer and explanation right after each question", vm.learnMode) { vm.setSetting("learn", it) }
                SwitchRow("Vibration", "A tap for answers, right and wrong, and card swipes", vm.haptics) { vm.setSetting("haptics", it) }
                SwitchRow("Sounds", "Short tones for right and wrong answers", vm.sound) { vm.setSetting("sound", it); if (it) Tones.play(android.media.ToneGenerator.TONE_PROP_ACK) }
                SwitchRow("Daily study reminder", if (reminder.isEmpty()) "Off" else "Every day at $reminder", reminder.isNotEmpty()) { on ->
                    if (on) { askNotify(); TimePickerDialog(ctx, { _, h, m -> Reminder.set(ctx, h, m); reminder = Reminder.get(ctx) }, 19, 0, true).show() }
                    else { Reminder.cancel(ctx); reminder = "" }
                }
            }
        }
        item {
            ClayCard {
                Text("Offline downloads", fontWeight = FontWeight.ExtraBold)
                val ids = remember(vm.packVersion.toMap()) { vm.store.packIds() }
                if (ids.isEmpty()) Text("No exams downloaded yet. Open an exam and tap Download.", fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                ids.forEach { id ->
                    Row(Modifier.padding(top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(vm.overview?.exams?.find { it.id == id }?.name ?: id, Modifier.weight(1f), fontSize = 14.sp, maxLines = 1)
                        Text("${vm.store.packSize(id) / 1024} KB", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        IconButton({ vm.deletePack(id) }) { Icon(Icons.Rounded.Delete, "Delete download") }
                    }
                }
                Row(Modifier.padding(top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(if (vm.pendingCount > 0) "${vm.pendingCount} answers waiting to sync" else "Everything is synced", Modifier.weight(1f), fontSize = 14.sp)
                    TextButton({ vm.syncNow() }, enabled = vm.online && !vm.syncing) { Text(if (vm.syncing) "Syncing…" else "Sync now") }
                }
            }
        }
        item {
            ClayCard {
                Text("Account", fontWeight = FontWeight.ExtraBold)
                Text("Signed in as ${vm.user?.name}", fontSize = 14.sp, modifier = Modifier.padding(vertical = 6.dp))
                Text("Avatar and leaderboard privacy are saved to your account.", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                TextButton({ vm.setSetting("onboarded", false) }, Modifier.heightIn(min = 48.dp)) { Text("Show the welcome tour again") }
                Spacer(Modifier.height(8.dp))
                OutlinedButton({ vm.logout() }, Modifier.fillMaxWidth()) { Icon(Icons.AutoMirrored.Rounded.Logout, null); Spacer(Modifier.width(8.dp)); Text("Sign out") }
            }
        }
        item { Text("Eudora Exam Prep ${BuildConfig.VERSION_NAME} · practice questions and notes are study aids, not official exam content.", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(8.dp)) }
    }
}

@Composable
private fun SwitchRow(title: String, sub: String, on: Boolean, change: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().heightIn(min = 48.dp).toggleable(on, role = Role.Switch) { change(it) }.padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) { Text(title, fontWeight = FontWeight.SemiBold); Text(sub, fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
        Switch(on, null)
    }
}
