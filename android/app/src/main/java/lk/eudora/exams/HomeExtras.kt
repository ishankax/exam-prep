package lk.eudora.exams

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.json.JSONObject
import java.time.LocalDate
import java.util.Calendar

// Cards that the website shows on its home page, added below the level card: streak nudge, coach, today's plan, recap,
// countdown, daily challenge strip, quick quiz, weekly goal, report card and study-hours chart.
@Composable
fun HomeExtras(vm: AppViewModel, nav: (String) -> Unit) {
    val o = vm.overview
    val ctx = LocalContext.current
    val today = remember { LocalDate.now().toString() }
    val exams = o?.exams?.filter { !it.locked }.orEmpty()
    val hour = remember { Calendar.getInstance().get(Calendar.HOUR_OF_DAY) }
    var quiz by remember { mutableStateOf(false) }
    var confetti by remember { mutableIntStateOf(0) }
    if (quiz) QuickQuizDialog(vm.lastExam ?: exams.firstOrNull { it.answered > 0 }?.id ?: exams.firstOrNull()?.id ?: "") { quiz = false }
    Column {
        // Streak at risk after 18:00: one daily challenge keeps it going.
        val streak = o?.streak ?: 0
        if (streak > 0 && (o?.calendar?.get(today) ?: 0) == 0 && hour >= 18) {
            val target = exams.firstOrNull { it.daily == null }
            ClayCard(Modifier.padding(top = 8.dp), color = MaterialTheme.colorScheme.secondaryContainer) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Rounded.LocalFireDepartment, null, tint = Color(0xFFF97316), modifier = Modifier.size(32.dp)); Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) { Text("Your $streak-day streak ends at midnight", fontWeight = FontWeight.ExtraBold, color = MaterialTheme.colorScheme.onSecondaryContainer); Text("A 5-question daily challenge keeps it going.", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSecondaryContainer)
                        if (streakShields(streak) > 0) Text("You have ${streakShields(streak)} streak shield${if (streakShields(streak) > 1) "s" else ""} (shown for fun; the server streak is unchanged).", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSecondaryContainer) }
                }
                PushButton(if (target != null) "Save my streak" else "Review flashcards", { nav(if (target != null) "ostart/${target.id}/daily" else "cardsHub") }, Modifier.fillMaxWidth().padding(top = 8.dp), icon = Icons.Rounded.LocalFireDepartment)
            }
        }
        if (streakShields(streak) > 0) Box(Modifier.padding(top = 8.dp)) { ShieldChip(streak) }
        if (vm.online) CoachHomeCard(vm, nav)
        // Today's plan: daily challenge, 20 answers, clear due cards.
        if (o != null && exams.isNotEmpty()) {
            val daily = exams.any { it.daily != null }; val n = o.calendar[today] ?: 0; val due = exams.sumOf { it.dueCards }
            val items = listOf(Triple("Do a daily challenge", daily, null as String?), Triple("Answer 20 questions", n >= 20, "${minOf(20, n)}/20"), Triple("Clear your due flashcards", due == 0, "cardsHub"))
            val doneN = items.count { it.second }
            LaunchedEffect(doneN) { if (doneN == items.size && !vm.f.planDoneToday()) { vm.f.markPlanDone(); confetti++ } }
            ClayCard(Modifier.padding(top = 8.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) { Icon(Icons.Rounded.Checklist, null, tint = MaterialTheme.colorScheme.primary); Spacer(Modifier.width(8.dp)); Text("Today's plan", Modifier.weight(1f), fontWeight = FontWeight.ExtraBold); Text("$doneN/${items.size} done", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                items.forEach { (t, ok, extra) ->
                    Row(Modifier.fillMaxWidth().heightIn(min = 40.dp).semantics(mergeDescendants = true) { contentDescription = "$t, ${if (ok) "done" else "not done"}" }, verticalAlignment = Alignment.CenterVertically) {
                        Icon(if (ok) Icons.Rounded.CheckCircle else Icons.Rounded.RadioButtonUnchecked, null, tint = if (ok) Ok else MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(20.dp)); Spacer(Modifier.width(8.dp))
                        Text(t, Modifier.weight(1f), fontSize = 14.sp)
                        if (!ok && extra != null) { if (extra.contains("/")) Text(extra, fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) else TextButton({ nav(extra) }, Modifier.heightIn(min = 48.dp)) { Text("Open") } }
                    }
                }
            }
        }
        if (vm.online) RecapCard(vm)
        // Exam countdown for the nearest exam date.
        exams.mapNotNull { e -> daysUntil(e.examDate)?.takeIf { it >= 0 }?.let { e to it } }.minByOrNull { it.second }?.let { (e, days) ->
            val perDay = if (days > 0) Math.ceil(maxOf(0, 300 - e.answered) / days.toDouble()).toInt() else 0
            ClayCard(Modifier.padding(top = 8.dp), onClick = { nav("exam/${e.id}") }) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.clip(RoundedCornerShape(14.dp)).background(MaterialTheme.colorScheme.primaryContainer).padding(horizontal = 14.dp, vertical = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) { Text("$days", fontSize = 28.sp, fontWeight = FontWeight.Black, color = MaterialTheme.colorScheme.onPrimaryContainer); Text(if (days == 1L) "day" else "days", fontSize = 11.sp, color = MaterialTheme.colorScheme.onPrimaryContainer) }
                    Spacer(Modifier.width(14.dp))
                    Column(Modifier.weight(1f)) { Text(if (days == 0L) "Exam day is today" else "until ${e.name}", fontWeight = FontWeight.ExtraBold, maxLines = 2); if (perDay > 0) Text("About $perDay questions a day gets you to 300 answers.", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                }
            }
        }
        // Daily challenge strip: one 5-question set per exam per day, the same for everyone.
        if (exams.isNotEmpty() && vm.online) {
            Text("Daily challenge", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(top = 16.dp, bottom = 2.dp))
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                exams.forEach { e ->
                    val d = e.daily
                    ClayCard(Modifier.width(220.dp), onClick = if (d == null) ({ nav("ostart/${e.id}/daily") }) else null) {
                        Text(e.name, fontWeight = FontWeight.Bold, maxLines = 2, minLines = 2, fontSize = 14.sp)
                        if (d != null) Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(top = 6.dp)) { Icon(Icons.Rounded.CheckCircle, null, tint = Ok, modifier = Modifier.size(18.dp)); Spacer(Modifier.width(6.dp)); Text("Done · ${d.score}/${d.total}", color = Ok, fontWeight = FontWeight.Bold, fontSize = 13.sp) }
                        else Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(top = 6.dp).heightIn(min = 24.dp)) { Icon(Icons.Rounded.LocalFireDepartment, null, tint = MaterialTheme.colorScheme.secondary, modifier = Modifier.size(18.dp)); Spacer(Modifier.width(6.dp)); Text("5 questions · +20 XP", fontSize = 13.sp, fontWeight = FontWeight.Bold) }
                    }
                }
            }
            Row(Modifier.padding(top = 4.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedButton({ quiz = true }, Modifier.weight(1f).heightIn(min = 48.dp)) { Icon(Icons.Rounded.Quiz, null); Spacer(Modifier.width(6.dp)); Text("Quick quiz") }
                OutlinedButton({ nav("redeem") }, Modifier.weight(1f).heightIn(min = 48.dp)) { Icon(Icons.Rounded.Key, null); Spacer(Modifier.width(6.dp)); Text("Have a key?") }
            }
        }
        // Study links
        Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            ModeTile(Icons.Rounded.Groups, "Study groups", "Class leaderboard and progress", Modifier.weight(1f), enabled = vm.online) { nav("groups") }
            ModeTile(Icons.Rounded.EditNote, "Mistake journal", "${vm.f.journal.size} to fix, by domain", Modifier.weight(1f)) { nav("mistakes") }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            ModeTile(Icons.Rounded.Lightbulb, "Study coach", "A 7-day plan for you", Modifier.weight(1f), enabled = vm.online) { nav("coach") }
            ModeTile(Icons.Rounded.Groups, "Challenges", "Beat a friend's score", Modifier.weight(1f), enabled = vm.online) { nav("challenges") }
        }
        // Weekly goal
        val mon = mondayKey()
        val week = o?.calendar.orEmpty().filter { it.key >= mon }.values.sum()
        val goal = vm.f.weeklyGoal
        LaunchedEffect(week, goal) { if (goal > 0 && week >= goal && !vm.f.goalCelebrated()) { vm.f.markGoalCelebrated(); confetti++ } }
        Text("This week", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(top = 16.dp, bottom = 2.dp))
        ClayCard {
            Text(if (goal > 0) "Weekly goal: $week of $goal answers" else "Set a weekly goal: $week answers so far", fontWeight = FontWeight.ExtraBold)
            if (goal > 0) LinearProgressIndicator({ minOf(1f, week.toFloat() / goal) }, Modifier.fillMaxWidth().padding(top = 6.dp).height(10.dp).clip(RoundedCornerShape(99.dp)))
            Row(Modifier.padding(top = 8.dp).horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(50, 100, 200, 300).forEach { g -> FilterChip(goal == g, { vm.f.setGoal(if (goal == g) 0 else g) }, { Text("$g") }, Modifier.heightIn(min = 48.dp)) }
            }
            TextButton({ shareWeekReport(ctx, vm) }, Modifier.heightIn(min = 48.dp)) { Icon(Icons.Rounded.Share, null); Spacer(Modifier.width(6.dp)); Text("Share my week (report card image)") }
        }
        Text("When you study", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(top = 12.dp, bottom = 2.dp))
        HoursChart(vm.f.hours())
    }
    Confetti(confetti)
}

@Composable
private fun RecapCard(vm: AppViewModel) {
    var d by remember { mutableStateOf<JSONObject?>(null) }
    var hidden by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { runCatching { Api.obj("/api/recap") }.onSuccess { d = it } }
    val r = d ?: return
    if (hidden || r.optInt("answered") == 0 || vm.f.recapHidden(r.optLong("end"))) return
    ClayCard(Modifier.padding(top = 8.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Rounded.BarChart, null, tint = MaterialTheme.colorScheme.primary); Spacer(Modifier.width(8.dp)); Text("Your last week", Modifier.weight(1f), fontWeight = FontWeight.ExtraBold)
            IconButton({ vm.f.hideRecap(r.optLong("end")); hidden = true }) { Icon(Icons.Rounded.Close, "Hide recap") }
        }
        Row(Modifier.fillMaxWidth().padding(top = 4.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            listOf("${r.optInt("answered")}" to "answers", (if (r.isNull("accuracy")) "–" else "${r.optInt("accuracy")}%") to "accuracy", "${r.optInt("days")}" to if (r.optInt("days") == 1) "day studied" else "days studied", "+${r.optInt("xp")}" to "XP").forEach { (n, t) ->
                Column(horizontalAlignment = Alignment.CenterHorizontally) { Text(n, fontSize = 22.sp, fontWeight = FontWeight.Black, color = MaterialTheme.colorScheme.primary); Text(t, fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
            }
        }
        r.optJSONObject("topExam")?.let { Text("Most practised: ${it.optString("name")} (${it.optInt("answered")} answers).", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 8.dp)) }
    }
}

// Starts a server round (daily, harder, from material, plain online) and hands over to the player.
@Composable
fun StartOnlineScreen(vm: AppViewModel, examId: String, mode: String, ready: () -> Unit, back: () -> Unit) {
    var err by remember { mutableStateOf<String?>(null) }
    var tries by remember { mutableIntStateOf(0) }
    LaunchedEffect(examId, mode, tries) {
        err = null
        val r = startOnlineRound(vm, examId, mode)
        if (r.error != null) err = r.error else ready()
    }
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding().navigationBarsPadding()) {
        ScreenTop(when (mode) { "daily" -> "Daily challenge"; "harder" -> "Harder round"; "materials" -> "From my material"; else -> "Online round" }, back)
        Column(Modifier.fillMaxSize().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
            if (err == null) { CircularProgressIndicator(); Text(if (mode == "materials" || mode == "harder") "Writing your questions. This can take up to a minute." else "Preparing your round…", Modifier.padding(top = 16.dp)) }
            else { Icon(Icons.Rounded.ErrorOutline, null, tint = Bad, modifier = Modifier.size(40.dp)); Text(err!!, Modifier.padding(top = 12.dp)); Row(Modifier.padding(top = 16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) { PushButton("Try again", { tries++ }, Modifier.weight(1f)); PushButton("Back", back, Modifier.weight(1f), MaterialTheme.colorScheme.surfaceVariant, MaterialTheme.colorScheme.onSurface) } }
        }
    }
}
