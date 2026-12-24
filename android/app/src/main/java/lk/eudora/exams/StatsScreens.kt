package lk.eudora.exams

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.FileProvider
import kotlinx.coroutines.delay
import java.io.File
import java.time.LocalDate

// ---------- Mistake journal: misses from rounds on this phone, grouped by exam and domain ----------
@Composable
fun MistakesScreen(vm: AppViewModel, back: () -> Unit, startRound: () -> Unit) {
    val log = vm.f.journal
    var msg by remember { mutableStateOf<String?>(null) }
    val byExam = log.groupBy { it.exam }
    val fx = rememberFx(vm)
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding()) {
        ScreenTop("Mistake journal", back)
        LazyColumn(contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 24.dp)) {
            item {
                Text(if (log.isEmpty()) "Questions you miss land here, grouped by domain." else "${log.size} question${if (log.size == 1) "" else "s"} to fix. A question leaves the journal when you get it right in a later round.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                msg?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(top = 6.dp)) }
            }
            if (log.isEmpty()) item { EmptyState(Icons.Rounded.EditNote, "No mistakes logged", "Finish a practice round and every question you miss will wait here with the right answer and why.") }
            byExam.forEach { (exam, list) ->
                item(key = "h-$exam") {
                    Row(Modifier.padding(top = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(list.first().examName, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
                        if (vm.store.hasPack(exam)) OutlinedButton({ msg = vm.startRound(exam, Mode.MISTAKES); if (msg == null) startRound() }, Modifier.heightIn(min = 48.dp)) { Icon(Icons.Rounded.Replay, null); Spacer(Modifier.width(6.dp)); Text("Retry these (${list.size})") }
                    }
                }
                list.groupBy { it.domain }.entries.sortedByDescending { it.value.size }.forEach { (dom, items) ->
                    item(key = "d-$exam-$dom") {
                        var open by rememberSaveable(exam, dom) { mutableStateOf(false) }
                        ClayCard(onClick = { open = !open }) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(dom, Modifier.weight(1f), fontWeight = FontWeight.Bold); Chip("${items.size} missed", Bad.copy(alpha = .14f), Bad)
                                Icon(if (open) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore, if (open) "Collapse" else "Expand")
                            }
                            AnimatedVisibility(open) {
                                Column {
                                    items.forEach { m ->
                                        HorizontalDivider(Modifier.padding(vertical = 10.dp))
                                        Text(m.q, fontWeight = FontWeight.SemiBold)
                                        if (m.your.isNotEmpty()) Text("Your answer: ${m.your.joinToString("; ")}", color = Bad, fontSize = 14.sp, modifier = Modifier.padding(top = 6.dp)) else Text("Not answered", fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                        Text("Right answer: ${m.right.joinToString("; ")}", color = Ok, fontSize = 14.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 4.dp))
                                        if (m.why.isNotBlank()) Text(m.why, fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 4.dp), lineHeight = 20.sp)
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            Text(java.text.DateFormat.getDateInstance(java.text.DateFormat.MEDIUM).format(java.util.Date(m.at)), Modifier.weight(1f), fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                            TextButton({ vm.f.gotIt(m.id); fx.correct() }, Modifier.heightIn(min = 48.dp)) { Icon(Icons.Rounded.Check, null); Spacer(Modifier.width(4.dp)); Text("Got it now") }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

// ---------- Extra cards on the result screen of a practice round on this phone ----------
@Composable
fun ResultExtras(vm: AppViewModel, res: Result, r: Round?, challengeFriend: () -> Unit) {
    val meta = vm.f.lastMeta?.takeIf { it.exam == r?.examId }
    Column(Modifier.padding(top = 4.dp), verticalArrangement = Arrangement.spacedBy(0.dp)) {
        DomainDonut(res.domains, res.pct)
        if (meta != null && r != null) {
            val wrong = res.missed.map { it.first.q.id }.toSet()
            TimeStrip(meta.order.map { ((meta.ms[it] ?: 0L) / 1000).toInt() }, meta.order.map { it in wrong })
            val round = meta.conf.entries.groupBy { it.value }.mapValues { (_, l) -> l.count { it.key !in wrong } to l.size }
            CalibrationCard(round, vm.f.calib())
        }
        val pack by produceState<Pack?>(null, r?.examId, r?.examId?.let { vm.packVersion[it] }) { value = r?.let { vm.packOf(it.examId) } }
        pack?.let { p -> if (res.total > 0 && res.seconds > 0) PaceGauge(res.seconds / res.total, (p.mockMinutes * 60) / p.mockQuestions.coerceAtLeast(1)) }
        if (r != null && vm.online) OutlinedButton(challengeFriend, Modifier.fillMaxWidth().padding(top = 8.dp).heightIn(min = 48.dp)) { Icon(Icons.Rounded.Groups, null); Spacer(Modifier.width(8.dp)); Text("Challenge a friend") }
    }
}

// ---------- Level-up dialog, milestone toast, daily-plan confetti ----------
@Composable
fun FeatHost(vm: AppViewModel) {
    val lvl = vm.overview?.level
    var show by remember { mutableStateOf<Level?>(null) }
    var confetti by remember { mutableIntStateOf(0) }
    val fx = rememberFx(vm)
    LaunchedEffect(lvl?.level) {
        val l = lvl ?: return@LaunchedEffect
        val before = vm.f.lastLevel(); vm.f.setLevel(l.level)
        if (before > 0 && l.level > before) { show = l; confetti++; fx.done() }
    }
    val answered = vm.overview?.exams?.sumOf { it.answered } ?: 0
    LaunchedEffect(answered) {
        if (vm.overview == null) return@LaunchedEffect
        val marks = listOf(100, 250, 500, 1000, 2500, 5000)
        val last = vm.f.lastMilestone()
        val hit = marks.filter { answered >= it && it > last }.maxOrNull()
        if (last == 0) { vm.f.setMilestone(marks.filter { answered >= it }.maxOrNull() ?: 1); return@LaunchedEffect }
        if (hit != null) { vm.f.setMilestone(hit); confetti++; vm.message = "$hit questions answered!" }
    }
    show?.let { l ->
        AlertDialog({ show = null }, confirmButton = { TextButton({ show = null }, Modifier.heightIn(min = 48.dp)) { Text("Nice!") } },
            icon = { LevelBadge(l.level, 72) }, title = { Text("Level up!") },
            text = { Text("You reached level ${l.level} with ${l.xp} XP. Level ${l.level + 1} is ${l.next - l.xp} XP away.") })
    }
    Confetti(confetti)
}

// ---------- Weekly report card: a 1080x1350 image to share ----------
fun shareWeekReport(ctx: Context, vm: AppViewModel) {
    val o = vm.overview
    val mon = mondayKey()
    val answers = o?.calendar.orEmpty().filter { it.key >= mon }.values.sum()
    val w = vm.f.week()
    val wc = w.values.sumOf { it.first }; val wt = w.values.sumOf { it.second }
    val allAns = o?.exams?.sumOf { it.answered } ?: 0
    val acc = if (wt > 0) 100 * wc / wt else if (allAns > 0) (o!!.exams.sumOf { (it.accuracy ?: 0) * it.answered } / allAns) else 0
    val top = w.filter { it.value.second >= 3 }.maxByOrNull { it.value.first.toFloat() / it.value.second }
    val bmp = Bitmap.createBitmap(1080, 1350, Bitmap.Config.ARGB_8888)
    val c = Canvas(bmp)
    c.drawRect(0f, 0f, 1080f, 1350f, Paint().apply { shader = LinearGradient(0f, 0f, 1080f, 1350f, 0xFF4F46E5.toInt(), 0xFFEA580C.toInt(), Shader.TileMode.CLAMP) })
    c.drawRect(0f, 0f, 1080f, 1350f, Paint().apply { color = 0x2E000000 })
    val white = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0xFFFFFFFF.toInt() }
    fun txt(s: String, x: Float, y: Float, px: Float, bold: Boolean = true, a: Int = 255) = c.drawText(s, x, y, Paint(white).apply { textSize = px; typeface = if (bold) Typeface.create(Typeface.DEFAULT, Typeface.BOLD) else Typeface.DEFAULT; alpha = a })
    txt("MY STUDY WEEK", 90f, 150f, 44f)
    val start = LocalDate.parse(mon)
    txt("${start.dayOfMonth} ${start.month.name.take(3)} to ${start.plusDays(6).dayOfMonth} ${start.plusDays(6).month.name.take(3)} · ${vm.user?.name ?: ""}", 90f, 205f, 34f, false, 220)
    val tiles = listOf("$answers" to "answers this week", "$acc%" to (if (wt > 0) "accuracy this week" else "overall accuracy"), "${o?.streak ?: 0}" to "day streak", (o?.level?.let { "Lv ${it.level}" } ?: "–") to (o?.level?.let { "${it.xp} XP" } ?: "level"))
    tiles.forEachIndexed { i, (n, t) ->
        val tx = 90f + (i % 2) * 460f; val ty = 290f + (i / 2) * 300f
        c.drawRoundRect(RectF(tx, ty, tx + 430f, ty + 260f), 36f, 36f, Paint(white).apply { alpha = 40 })
        txt(n, tx + 40f, ty + 150f, 110f); txt(t, tx + 40f, ty + 215f, 32f, false, 235)
    }
    txt("Top domain", 90f, 990f, 40f)
    txt(top?.let { "${it.key} · ${100 * it.value.first / it.value.second}%" } ?: "Finish rounds this week to find it", 90f, 1050f, 36f, false, 235)
    txt("Eudora Exam Prep · practice stats, not official exam results", 90f, 1270f, 28f, false, 200)
    val dir = File(ctx.cacheDir, "shared").apply { mkdirs() }
    val f = File(dir, "study-week.png")
    f.outputStream().use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }; bmp.recycle()
    val uri = FileProvider.getUriForFile(ctx, ctx.packageName + ".files", f)
    ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, uri).putExtra(Intent.EXTRA_TEXT, "My study week on Eudora Exam Prep").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), "Share my week"))
}
