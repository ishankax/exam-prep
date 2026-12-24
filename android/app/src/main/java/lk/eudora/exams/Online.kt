package lk.eudora.exams

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

// Rounds that live on the server (daily challenge, friend challenges, harder rounds, rounds written from your own
// material, lesson checks). The server grades and explains each answer, so they need the internet.
data class OQ(val id: String, val domain: String, val type: String, val question: String, val options: LinkedHashMap<String, String>) { val multi get() = type == "multi_select" }
data class OnlineRound(val id: String, val examId: String, val examName: String, val mode: String, val questions: List<OQ>, val note: String?, val challenge: String?)
data class StartResult(val round: OnlineRound? = null, val already: String? = null, val error: String? = null)

fun parseOQ(q: JSONObject): OQ {
    val o = LinkedHashMap<String, String>(); val oo = q.optJSONObject("options") ?: JSONObject(); oo.keys().asSequence().sorted().forEach { o[it] = oo.optString(it) }
    return OQ(q.optString("id"), q.optString("domain"), q.optString("type"), q.optString("question"), o)
}
fun parseOQs(a: JSONArray?) = (0 until (a?.length() ?: 0)).map { parseOQ(a!!.getJSONObject(it)) }

suspend fun startOnlineRound(vm: AppViewModel, examId: String, mode: String, challenge: String? = null, domain: String? = null): StartResult = runCatching {
    val body = JSONObject().put("exam", examId).put("mode", mode); challenge?.let { body.put("challenge", it) }; domain?.let { body.put("domain", it) }
    val o = Api.obj("/api/rounds", body)
    if (o.optBoolean("already")) return@runCatching StartResult(already = o.optString("id"))
    val qs = parseOQs(o.optJSONArray("questions"))
    if (qs.isEmpty()) return@runCatching StartResult(error = "No questions came back. Try again.")
    val r = OnlineRound(o.getString("id"), examId, o.optString("examName"), mode, qs, o.optString("note").ifBlank { null }, challenge)
    vm.f.online = r; vm.f.onlineResult = null
    StartResult(r)
}.getOrElse { StartResult(error = if (it is ApiError) it.message else "Needs an internet connection.") }

// One answer checked by the server: right or wrong, the explanation, how often you saw this question, and the matching study notes.
data class Fb(val correct: Boolean, val answer: List<String>, val rationale: String, val whyFails: List<String>, val seen: Int, val wrong: Int, val theoryTitle: String?, val theoryMd: String?, val evidence: String?)

suspend fun checkOnline(roundId: String, qid: String, chosen: List<String>, guessed: Boolean): Fb {
    val o = Api.obj("/api/rounds/$roundId/check", JSONObject().put("questionId", qid).put("answer", JSONArray(chosen)).put("guessed", guessed))
    fun list(a: JSONArray?) = (0 until (a?.length() ?: 0)).map { a!!.getString(it) }
    val th = o.optJSONObject("theory"); val b = o.optJSONObject("before")
    return Fb(o.optBoolean("correct"), list(o.optJSONArray("correctAnswer")), o.optString("rationale"), list(o.optJSONArray("whyYoursFails")), b?.optInt("seen") ?: 0, b?.optInt("wrong") ?: 0,
        th?.optString("title")?.ifBlank { null }, th?.optString("md")?.ifBlank { null }, o.optString("evidence").ifBlank { null })
}

// A server question with options, an optional confidence picker and "I'm guessing" tick, and the explanation after checking.
@Composable
fun ServerQuestion(vm: AppViewModel, roundId: String, q: OQ, retry: Boolean = false, withConfidence: Boolean = true, onChecked: (chosen: List<String>, fb: Fb, conf: String?) -> Unit,
                   actions: @Composable ColumnScope.(Fb?) -> Unit) {
    var chosen by remember(q.id, retry) { mutableStateOf(listOf<String>()) }
    var fb by remember(q.id, retry) { mutableStateOf<Fb?>(null) }
    var busy by remember(q.id, retry) { mutableStateOf(false) }
    var err by remember(q.id, retry) { mutableStateOf<String?>(null) }
    var guess by remember(q.id, retry) { mutableStateOf(false) }
    var conf by remember(q.id, retry) { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    val fx = rememberFx(vm)
    val check = {
        busy = true; err = null
        scope.launch {
            runCatching { checkOnline(roundId, q.id, chosen, guess) }.onSuccess { fb = it; busy = false; if (it.correct) fx.correct() else fx.wrong(); vm.f.logHour(); onChecked(chosen, it, conf) }
                .onFailure { busy = false; err = it.message ?: "Could not check. Try again." }
        }
    }
    Column(Modifier.fillMaxWidth()) {
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) { Chip(q.domain); if (q.multi) Chip("Choose all that apply", MaterialTheme.colorScheme.secondaryContainer, MaterialTheme.colorScheme.onSecondaryContainer); if (retry) Chip("Second try") }
        Spacer(Modifier.height(10.dp))
        Text(q.question, style = MaterialTheme.typography.titleMedium, lineHeight = 26.sp)
        Spacer(Modifier.height(10.dp))
        q.options.entries.forEachIndexed { i, (k, v) ->
            val sel = k in chosen
            val state = when { fb == null -> if (sel) 1 else 0; k in fb!!.answer -> 2; sel -> 3; else -> 0 }
            val cs = MaterialTheme.colorScheme
            val border = when (state) { 1 -> cs.primary; 2 -> Ok; 3 -> Bad; else -> cs.outlineVariant }
            val bg = when (state) { 1 -> cs.primaryContainer; 2 -> Ok.copy(alpha = .12f); 3 -> Bad.copy(alpha = .1f); else -> cs.surface }
            Row(Modifier.padding(vertical = 5.dp).fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(bg).border(2.dp, border, RoundedCornerShape(18.dp))
                .selectable(sel, enabled = fb == null && !busy, role = if (q.multi) Role.Checkbox else Role.RadioButton) {
                    fx.tap()
                    if (q.multi) chosen = if (sel) chosen - k else chosen + k else { chosen = listOf(k); check() }
                }.heightIn(min = 48.dp).padding(14.dp), verticalAlignment = Alignment.Top) {
                Box(Modifier.size(32.dp).clip(RoundedCornerShape(10.dp)).background(if (state == 0) cs.surfaceVariant else border), contentAlignment = Alignment.Center) {
                    when (state) { 2 -> Icon(Icons.Rounded.Check, "Correct", tint = OnStatus, modifier = Modifier.size(18.dp)); 3 -> Icon(Icons.Rounded.Close, "Wrong", tint = OnStatus, modifier = Modifier.size(18.dp))
                        else -> Text(Logic.letter(i), fontWeight = FontWeight.Black, color = if (state == 1) cs.onPrimary else cs.onSurfaceVariant) }
                }
                Spacer(Modifier.width(12.dp)); Text(v, Modifier.weight(1f).padding(top = 4.dp), lineHeight = 22.sp)
            }
        }
        if (fb == null) {
            if (withConfidence) ConfidencePicker(conf) { conf = it }
            Row(Modifier.fillMaxWidth().heightIn(min = 48.dp).toggleable(guess, role = Role.Checkbox) { guess = it }, verticalAlignment = Alignment.CenterVertically) {
                Checkbox(guess, null); Spacer(Modifier.width(8.dp)); Text("I'm guessing", fontSize = 14.sp)
                Text("  (a lucky right answer still becomes a flashcard)", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.weight(1f))
            }
            if (q.multi) PushButton(if (busy) "Checking…" else "Check answer", { check() }, Modifier.fillMaxWidth().padding(top = 6.dp), enabled = chosen.isNotEmpty() && !busy, icon = Icons.Rounded.Check)
            else if (busy) LinearProgressIndicator(Modifier.fillMaxWidth().padding(top = 8.dp))
        }
        err?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(top = 6.dp)) }
        AnimatedVisibility(fb != null) { fb?.let { ServerFeedback(q, it) } }
        actions(fb)
    }
}

@Composable
private fun ServerFeedback(q: OQ, fb: Fb) {
    val letters = fb.answer.map { Logic.letter(q.options.keys.indexOf(it).coerceAtLeast(0)) }.sorted().joinToString(", ")
    var theory by remember { mutableStateOf(false) }
    Column(Modifier.padding(top = 10.dp).fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(if (fb.correct) Ok.copy(alpha = .1f) else Bad.copy(alpha = .08f))
        .border(2.dp, if (fb.correct) Ok else Bad, RoundedCornerShape(18.dp)).padding(16.dp).semantics { contentDescription = if (fb.correct) "Correct" else "Not quite, the answer is $letters" }) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(if (fb.correct) Icons.Rounded.CheckCircle else Icons.Rounded.Cancel, null, tint = if (fb.correct) Ok else Bad); Spacer(Modifier.width(8.dp))
            Text(if (fb.correct) "Correct!" else "Not quite: the answer is $letters", fontWeight = FontWeight.ExtraBold, color = if (fb.correct) Ok else Bad)
        }
        if (fb.rationale.isNotBlank()) Text(reflow(fb.rationale), Modifier.padding(top = 8.dp), lineHeight = 22.sp)
        fb.whyFails.forEach { Text(it, Modifier.padding(top = 6.dp), fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
        fb.evidence?.let { Text("From the source: “$it”", Modifier.padding(top = 8.dp), fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
        if (fb.seen > 0) Text("You have seen this question ${fb.seen} time${if (fb.seen == 1) "" else "s"} and missed it ${fb.wrong}.", Modifier.padding(top = 8.dp), fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (fb.theoryMd != null) {
            TextButton({ theory = !theory }, Modifier.heightIn(min = 48.dp)) { Icon(Icons.Rounded.MenuBook, null); Spacer(Modifier.width(6.dp)); Text(if (theory) "Hide the notes" else "From the notes: ${fb.theoryTitle ?: "this topic"}") }
            AnimatedVisibility(theory) { Text(fb.theoryMd.replace(Regex("[#*`]"), ""), fontSize = 14.sp, lineHeight = 20.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
        }
    }
}

// ---------- AI tutor chat about one question of a server round (uses the daily AI quota) ----------
@Composable
fun TutorBox(roundId: String, qid: String) {
    var open by remember(qid) { mutableStateOf(false) }
    val msgs = remember(qid) { mutableStateListOf<Pair<String, String>>() } // role to text
    var busy by remember(qid) { mutableStateOf(false) }
    var err by remember(qid) { mutableStateOf<String?>(null) }
    var input by remember(qid) { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val reduce = LocalReduceMotion.current
    var typed by remember(qid) { mutableIntStateOf(Int.MAX_VALUE) }
    fun ask(text: String) {
        if (text.isBlank() || busy) return
        msgs += "user" to text; input = ""; busy = true; err = null
        scope.launch {
            runCatching {
                val arr = JSONArray(); msgs.forEach { (r, c) -> arr.put(JSONObject().put("role", r).put("content", c)) }
                Api.obj("/api/tutor", JSONObject().put("roundId", roundId).put("questionId", qid).put("messages", arr)).optString("reply")
            }.onSuccess { r -> msgs += "assistant" to r; busy = false; if (!reduce) { typed = 0; while (typed < r.length) { typed += 12; delay(30) } }; typed = Int.MAX_VALUE }
                .onFailure { busy = false; msgs.removeLastOrNull(); err = it.message ?: "The tutor could not answer." }
        }
    }
    if (!open) { OutlinedButton({ open = true; ask("Explain why the correct answer is right and why mine is wrong, simply.") }, Modifier.heightIn(min = 48.dp)) { Icon(Icons.Rounded.Chat, null); Spacer(Modifier.width(6.dp)); Text("Ask the tutor") }; return }
    Column(Modifier.fillMaxWidth().padding(top = 6.dp).clip(RoundedCornerShape(18.dp)).background(MaterialTheme.colorScheme.surfaceVariant).padding(12.dp)) {
        msgs.forEachIndexed { i, (role, text) ->
            val shown = if (role == "assistant" && i == msgs.lastIndex && typed < text.length) text.take(typed) else text
            Text(shown, Modifier.padding(vertical = 4.dp).fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(if (role == "user") MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surface).padding(10.dp), fontSize = 14.sp, lineHeight = 20.sp,
                color = if (role == "user") MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onSurface)
        }
        if (busy) Row(verticalAlignment = Alignment.CenterVertically) { CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp); Spacer(Modifier.width(8.dp)); Text("Thinking…", fontSize = 13.sp) }
        err?.let { Text(it, color = MaterialTheme.colorScheme.error, fontSize = 13.sp) }
        Row(verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(input, { input = it.take(1500) }, Modifier.weight(1f), label = { Text("Ask the tutor") }, placeholder = { Text("e.g. Why is B not enough here?") }, maxLines = 3)
            IconButton({ ask(input) }, enabled = input.isNotBlank() && !busy, modifier = Modifier.size(48.dp)) { Icon(Icons.AutoMirrored.Rounded.Send, "Send") }
        }
    }
}

// ---------- Report a question ----------
private val REASONS = listOf("wrong-answer" to "The marked answer is wrong", "unclear" to "Unclear or two answers fit", "outdated" to "Outdated (service or feature changed)", "typo" to "Typo or formatting", "other" to "Other")

@Composable
fun ReportDialog(examId: String, qid: String, onDismiss: () -> Unit, onDone: (String) -> Unit) {
    var reason by remember { mutableStateOf("wrong-answer") }
    var note by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    AlertDialog(onDismiss, title = { Text("Report this question") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                REASONS.forEach { (k, t) -> Row(Modifier.fillMaxWidth().heightIn(min = 48.dp).selectable(reason == k, role = Role.RadioButton) { reason = k }, verticalAlignment = Alignment.CenterVertically) { RadioButton(reason == k, null); Spacer(Modifier.width(8.dp)); Text(t, fontSize = 15.sp) } }
                OutlinedTextField(note, { note = it.take(500) }, Modifier.fillMaxWidth().padding(top = 8.dp), label = { Text("Details (optional)") }, minLines = 2, maxLines = 4, supportingText = { Text("A link to the docs helps.") })
                err?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            }
        },
        confirmButton = { TextButton({
            busy = true; err = null
            scope.launch { runCatching { Api.call("/api/reports", JSONObject().put("exam", examId).put("questionId", qid).put("reason", reason).put("note", note)) }
                .onSuccess { onDone("Thanks, reported."); onDismiss() }.onFailure { busy = false; err = it.message ?: "Could not send. Are you online?" } }
        }, Modifier.heightIn(min = 48.dp), enabled = !busy) { Text(if (busy) "Sending…" else "Send report") } },
        dismissButton = { TextButton(onDismiss, Modifier.heightIn(min = 48.dp)) { Text("Cancel") } })
}
