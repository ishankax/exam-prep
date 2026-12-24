package lk.eudora.exams

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.Calendar

// ---------- AI study coach: a 7-day plan from weak domains, exam date and due cards (/api/coach) ----------
data class CoachTask(val type: String, val exam: String?, val domain: String?, val text: String, val minutes: Int)
data class CoachDay(val day: String, val focus: String, val tasks: List<CoachTask>)
data class CoachPlan(val summary: String, val days: List<CoachDay>, val done: Set<String>, val source: String?)

fun parseCoach(o: JSONObject): CoachPlan? {
    val p = o.optJSONObject("plan") ?: return null
    val d = p.optJSONArray("days") ?: return null
    val days = (0 until d.length()).map { d.getJSONObject(it) }.map { x ->
        val t = x.optJSONArray("tasks")
        CoachDay(x.optString("day"), x.optString("focus"), (0 until (t?.length() ?: 0)).map { t!!.getJSONObject(it) }.map { k ->
            CoachTask(k.optString("type"), if (k.isNull("exam")) null else k.optString("exam").ifBlank { null }, if (k.isNull("domain")) null else k.optString("domain").ifBlank { null }, k.optString("text"), k.optInt("minutes", 10)) })
    }
    val done = o.optJSONArray("done")?.let { a -> (0 until a.length()).map { a.getString(it) }.toSet() }.orEmpty()
    return CoachPlan(p.optString("summary"), days, done, o.optString("source").ifBlank { null })
}
fun todayIdx() = (Calendar.getInstance().get(Calendar.DAY_OF_WEEK) + 5) % 7   // Monday = 0

private fun coachIcon(type: String): ImageVector = when (type) { "lesson" -> Icons.Rounded.Route; "round" -> Icons.Rounded.PlayArrow; "cards" -> Icons.Rounded.Style; "mock" -> Icons.Rounded.Timer; "blitz" -> Icons.Rounded.Bolt; "daily" -> Icons.Rounded.LocalFireDepartment; else -> Icons.Rounded.GpsFixed }

// What the "Go" button does for each task type.
fun coachGo(vm: AppViewModel, t: CoachTask, nav: (String) -> Unit) {
    val exam = t.exam ?: vm.overview?.exams?.firstOrNull { !it.locked }?.id ?: return
    when (t.type) {
        "lesson" -> nav("learn/$exam")
        "round" -> if (t.domain != null && vm.store.hasPack(exam) && vm.startRound(exam, Mode.DOMAIN, t.domain) == null) nav("round") else nav("exam/$exam")
        "cards" -> nav("cards/$exam")
        "blitz" -> nav("blitz/$exam")
        "daily" -> nav("ostart/$exam/daily")
        else -> nav("exam/$exam")
    }
}

@Composable
private fun TaskRow(task: CoachTask, key: String, done: Boolean, onTick: (Boolean) -> Unit, go: () -> Unit) {
    Row(Modifier.fillMaxWidth().heightIn(min = 52.dp), verticalAlignment = Alignment.CenterVertically) {
        Row(Modifier.weight(1f).heightIn(min = 48.dp).toggleable(done, role = Role.Checkbox) { onTick(it) }.semantics { contentDescription = "${task.text}, ${task.minutes} minutes, ${if (done) "done" else "not done"}" }, verticalAlignment = Alignment.CenterVertically) {
            Checkbox(done, null); Spacer(Modifier.width(6.dp))
            Icon(coachIcon(task.type), null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp)); Spacer(Modifier.width(6.dp))
            Text(task.text + "  ·  ${task.minutes} min", fontSize = 14.sp, textDecoration = if (done) androidx.compose.ui.text.style.TextDecoration.LineThrough else null, color = if (done) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.onSurface)
        }
        TextButton(go, Modifier.heightIn(min = 48.dp)) { Text("Go") }
    }
}

// Today's coach tasks on Home.
@Composable
fun CoachHomeCard(vm: AppViewModel, nav: (String) -> Unit) {
    var d by remember { mutableStateOf<CoachPlan?>(null) }
    var loaded by remember { mutableStateOf(false) }
    val done = remember { mutableStateListOf<String>() }
    val scope = rememberCoroutineScope()
    var confetti by remember { mutableIntStateOf(0) }
    LaunchedEffect(vm.online) { if (vm.online) runCatching { Api.obj("/api/coach") }.onSuccess { d = parseCoach(it); done.clear(); d?.done?.let { s -> done.addAll(s) }; loaded = true } }
    if (!loaded) return
    val plan = d
    ClayCard(Modifier.padding(top = 8.dp), onClick = { nav("coach") }) {
        if (plan == null) Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Rounded.Lightbulb, null, tint = MaterialTheme.colorScheme.secondary, modifier = Modifier.size(32.dp)); Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) { Text("Your study coach", fontWeight = FontWeight.ExtraBold); Text("Get a 7-day plan built from your weak areas and exam date.", fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
            Text("Plan my week", color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold)
        } else {
            val i = todayIdx(); val day = plan.days.getOrNull(i) ?: return@ClayCard
            Row(verticalAlignment = Alignment.CenterVertically) { Icon(Icons.Rounded.Lightbulb, null, tint = MaterialTheme.colorScheme.secondary); Spacer(Modifier.width(8.dp)); Text("Coach: ${day.day}", Modifier.weight(1f), fontWeight = FontWeight.ExtraBold); Text("Whole week", fontSize = 13.sp, color = MaterialTheme.colorScheme.primary) }
            Text("Focus: ${day.focus}", fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            day.tasks.forEachIndexed { j, t ->
                val key = "$i-$j"
                TaskRow(t, key, key in done, { on ->
                    if (on) done += key else done -= key
                    scope.launch { runCatching { Api.call("/api/coach/tick", JSONObject().put("key", key).put("done", on)) }.onFailure { if (on) done -= key else done += key }
                        if (on && day.tasks.indices.all { "$i-$it" in done }) confetti++ }
                }, { coachGo(vm, t, nav) })
            }
        }
    }
    Confetti(confetti)
}

@Composable
fun CoachScreen(vm: AppViewModel, back: () -> Unit, nav: (String) -> Unit) {
    var plan by remember { mutableStateOf<CoachPlan?>(null) }
    var loaded by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    val done = remember { mutableStateListOf<String>() }
    val scope = rememberCoroutineScope()
    var confetti by remember { mutableIntStateOf(0) }
    fun apply(o: JSONObject) { plan = parseCoach(o); done.clear(); plan?.done?.let { done.addAll(it) } }
    LaunchedEffect(Unit) { runCatching { Api.obj("/api/coach") }.onSuccess { apply(it); loaded = true }.onFailure { err = it.message ?: "The coach needs an internet connection."; loaded = true } }
    Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding()) {
            ScreenTop("Study coach", back)
            val p = plan
            when {
                !loaded -> Column(Modifier.padding(16.dp)) { SkeletonCard(120); SkeletonCard(200) }
                err != null -> EmptyState(Icons.Rounded.CloudOff, "Coach needs internet", err!!)
                p == null -> Column(Modifier.padding(16.dp)) {
                    EmptyState(Icons.Rounded.Lightbulb, "No plan for this week yet", "Your coach looks at your weakest domains, exam date and due cards, then plans 7 days. It uses one of your daily AI calls.")
                    PushButton(if (busy) "Planning…" else "Make my plan", { busy = true; scope.launch { runCatching { Api.obj("/api/coach", JSONObject()) }.onSuccess { apply(it); busy = false }.onFailure { busy = false; vm.message = it.message ?: "Could not make a plan." } } }, Modifier.fillMaxWidth(), enabled = !busy, icon = Icons.Rounded.AutoAwesome)
                }
                else -> LazyColumn(contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 24.dp)) {
                    item {
                        ClayCard { Text("This week", fontWeight = FontWeight.ExtraBold); Text(p.summary, Modifier.padding(top = 4.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
                            val total = p.days.sumOf { it.tasks.size }; Text("${done.size} of $total tasks done · ${if (p.source == "ai") "written by AI" else "made from rules"}", fontSize = 13.sp, modifier = Modifier.padding(top = 6.dp))
                            LinearProgressIndicator({ if (total == 0) 0f else done.size.toFloat() / total }, Modifier.fillMaxWidth().padding(top = 6.dp).height(8.dp).clip(RoundedCornerShape(99.dp))) }
                    }
                    val ti = todayIdx()
                    p.days.forEachIndexed { i, day ->
                        item(key = "day$i") {
                            ClayCard(color = if (i == ti) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surface) {
                                Row(verticalAlignment = Alignment.CenterVertically) { Text(day.day, Modifier.weight(1f), fontWeight = FontWeight.ExtraBold); if (i == ti) Chip("Today"); }
                                Text(day.focus, fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                day.tasks.forEachIndexed { j, t ->
                                    val key = "$i-$j"
                                    TaskRow(t, key, key in done, { on ->
                                        if (on) done += key else done -= key
                                        scope.launch { runCatching { Api.call("/api/coach/tick", JSONObject().put("key", key).put("done", on)) }.onFailure { if (on) done -= key else done += key }
                                            if (on && day.tasks.indices.all { "$i-$it" in done }) confetti++ }
                                    }, { coachGo(vm, t, nav) })
                                }
                            }
                        }
                    }
                    item { OutlinedButton({ busy = true; scope.launch { runCatching { Api.obj("/api/coach", JSONObject()) }.onSuccess { apply(it); busy = false }.onFailure { busy = false; vm.message = it.message ?: "Could not make a plan." } } }, Modifier.fillMaxWidth().padding(top = 8.dp).heightIn(min = 48.dp), enabled = !busy) { Icon(Icons.Rounded.Refresh, null); Spacer(Modifier.width(8.dp)); Text(if (busy) "Planning…" else "Make a new plan (uses an AI call)") } }
                }
            }
        }
        Confetti(confetti)
    }
}
