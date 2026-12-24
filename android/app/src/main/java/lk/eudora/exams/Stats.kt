package lk.eudora.exams

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.clickable
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.roundToInt

// Charts and small study widgets. All are drawn on a Canvas, have a text description for TalkBack,
// and never rely on colour alone (values are written out next to the shapes).

@Composable
private fun statusColor(pct: Int): Color = if (pct >= 80) Ok else if (pct >= 60) MaterialTheme.colorScheme.secondary else Bad

@Composable
fun ChartCard(title: String, icon: androidx.compose.ui.graphics.vector.ImageVector, note: String? = null, content: @Composable ColumnScope.() -> Unit) {
    ClayCard(Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(icon, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(20.dp)); Spacer(Modifier.width(8.dp))
            Text(title, fontWeight = FontWeight.ExtraBold, modifier = Modifier.semantics { heading() })
        }
        Spacer(Modifier.height(10.dp))
        content()
        if (note != null) Text(note, fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 8.dp), lineHeight = 18.sp)
    }
}

// One ring, one arc per domain sized by its questions; the solid part is what was right.
@Composable
fun DomainDonut(domains: List<DomainScore>, pct: Int) {
    val ds = domains.filter { it.total > 0 }
    if (ds.isEmpty()) return
    val total = ds.sumOf { it.total }
    val cols = ds.map { statusColor(it.pct) }
    val track = MaterialTheme.colorScheme.surfaceVariant
    val reduce = LocalReduceMotion.current
    val t = remember(domains) { Animatable(if (reduce) 1f else 0f) }
    LaunchedEffect(domains) { if (!reduce) t.animateTo(1f, tween(900, easing = FastOutSlowInEasing)) }
    val desc = "Score by domain: " + ds.joinToString("; ") { "${it.domain} ${it.correct} of ${it.total}" }
    ChartCard("Score by domain", Icons.Rounded.DonutLarge, "Each arc is one domain, sized by its questions. The solid part is what you got right.") {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(128.dp).semantics { contentDescription = desc }, contentAlignment = Alignment.Center) {
                Canvas(Modifier.fillMaxSize().padding(8.dp)) {
                    val sw = 16.dp.toPx(); val gap = if (ds.size > 1) 4f else 0f
                    var at = -90f
                    ds.forEachIndexed { i, d ->
                        val sweep = 360f * d.total / total
                        val good = (sweep - gap).coerceAtLeast(0f) * d.correct / d.total * t.value
                        drawArc(track, at, (sweep - gap).coerceAtLeast(0f), false, style = Stroke(sw))
                        if (good > 0f) drawArc(cols[i], at, good, false, style = Stroke(sw))
                        at += sweep
                    }
                }
                Column(horizontalAlignment = Alignment.CenterHorizontally) { Text("$pct%", fontWeight = FontWeight.Black, fontSize = 22.sp); Text("overall", fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
            }
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                ds.forEachIndexed { i, d ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(10.dp).clip(RoundedCornerShape(3.dp)).background(cols[i])); Spacer(Modifier.width(6.dp))
                        Text(d.domain, Modifier.weight(1f), fontSize = 12.sp, maxLines = 2)
                        Text("${d.correct}/${d.total}", fontWeight = FontWeight.Bold, fontSize = 12.sp)
                    }
                }
            }
        }
    }
}

// Seconds per question; the two slowest are marked, wrong answers get a cross under the bar.
@Composable
fun TimeStrip(secs: List<Int>, wrong: List<Boolean>) {
    if (secs.count { it > 0 } < 2) return
    val n = secs.size; val max = secs.max().coerceAtLeast(1); val avg = secs.sum() / n
    val slow = secs.withIndex().sortedByDescending { it.value }.take(2).filter { it.value > avg }.map { it.index }
    val bar = MaterialTheme.colorScheme.primary; val hot = MaterialTheme.colorScheme.secondary; val axis = MaterialTheme.colorScheme.outline
    val desc = "Seconds per question: " + secs.mapIndexed { i, v -> "Q${i + 1} ${v} seconds${if (wrong[i]) ", wrong" else ""}" }.joinToString(", ")
    ChartCard("Time per question", Icons.Rounded.Timer, "Average $avg s per question (dashed line).${if (slow.isNotEmpty()) " Slowest: " + slow.joinToString(", ") { "Q${it + 1} (${secs[it]} s)" } + "." else ""} Numbers with a cross were wrong.") {
        Canvas(Modifier.fillMaxWidth().height(84.dp).semantics { contentDescription = desc }) {
            val w = size.width / n; val h = size.height - 6.dp.toPx()
            drawLine(axis, Offset(0f, size.height), Offset(size.width, size.height), 1.dp.toPx())
            val ay = size.height - (size.height - 14.dp.toPx()) * avg / max
            drawLine(axis, Offset(0f, ay), Offset(size.width, ay), 1.5.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(10f, 8f)))
            secs.forEachIndexed { i, v ->
                val bh = ((size.height - 14.dp.toPx()) * v / max).coerceAtLeast(3.dp.toPx())
                drawRoundRect(if (i in slow) hot else bar, Offset(i * w + w * .15f, size.height - bh), Size(w * .7f, bh), androidx.compose.ui.geometry.CornerRadius(4.dp.toPx()))
            }
        }
        Row(Modifier.fillMaxWidth()) { secs.forEachIndexed { i, _ -> Text(if (wrong[i]) "${i + 1}✕" else "${i + 1}", Modifier.weight(1f), textAlign = TextAlign.Center, fontSize = 10.sp, color = if (wrong[i]) Bad else MaterialTheme.colorScheme.onSurfaceVariant, fontWeight = if (wrong[i]) FontWeight.Bold else FontWeight.Normal) } }
    }
}

// Confidence (Sure / Unsure / Guess) against what was right.
val CONF = listOf("sure" to "Sure", "unsure" to "Unsure", "guess" to "Guess")

@Composable
fun ConfidencePicker(current: String?, onPick: (String?) -> Unit) {
    Row(Modifier.fillMaxWidth().padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Text("How sure?", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
        CONF.forEach { (k, t) ->
            FilterChip(current == k, { onPick(if (current == k) null else k) }, { Text(t) }, Modifier.heightIn(min = 48.dp).semantics { contentDescription = "Confidence: $t" })
        }
    }
}

@Composable
fun CalibrationCard(round: Map<String, Pair<Int, Int>>, all: Map<String, Pair<Int, Int>>) {
    if (round.isEmpty() && all.isEmpty()) {
        ChartCard("Confidence check", Icons.Rounded.GpsFixed) { Text("Tap Sure, Unsure or Guess on each question in your next round. This chart then shows how well your confidence matches your results.", fontSize = 14.sp) }
        return
    }
    val sure = all["sure"]?.let { if (it.second > 0) 100 * it.first / it.second else null }; val guess = all["guess"]?.let { if (it.second > 0) 100 * it.first / it.second else null }
    val tip = when {
        sure != null && all["sure"]!!.second >= 5 && sure < 70 -> "You are often wrong when you feel sure: slow down and read every option."
        guess != null && all["guess"]!!.second >= 5 && guess >= 60 -> "Your guesses are mostly right: you know more than you think."
        sure != null && all["sure"]!!.second >= 5 && sure >= 85 -> "Well calibrated: when you are sure, you are right."
        else -> "Accuracy for each confidence level. Well calibrated means Sure > Unsure > Guess."
    }
    ChartCard("Confidence check", Icons.Rounded.GpsFixed, tip) {
        @Composable fun rows(d: Map<String, Pair<Int, Int>>) = CONF.forEach { (k, t) ->
            val (ok, n) = d[k] ?: return@forEach
            if (n == 0) return@forEach
            val pct = 100 * ok / n
            Row(Modifier.padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(t, Modifier.width(64.dp), fontSize = 13.sp)
                LinearProgressIndicator({ pct / 100f }, Modifier.weight(1f).height(10.dp).clip(RoundedCornerShape(99.dp)).semantics { contentDescription = "$t: $pct percent right" }, color = statusColor(pct))
                Text("$pct%  $ok/$n", Modifier.width(84.dp), textAlign = TextAlign.End, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            }
        }
        if (round.isNotEmpty()) { Text("This round", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant); rows(round) }
        if (all.isNotEmpty()) { Text("All rounds on this phone", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 6.dp)); rows(all) }
    }
}

// Half-circle drawing helper: pct 0..100 maps to 180..360 degrees (left to right over the top).
private fun DrawScope.halfPoint(cx: Float, cy: Float, r: Float, pct: Float): Offset { val a = PI * (1 - pct / 100f); return Offset(cx + r * cos(a).toFloat(), cy - r * sin(a).toFloat()) }

// Pace: seconds per question against the real exam's pace.
@Composable
fun PaceGauge(perQ: Int, examPerQ: Int) {
    val ratio = perQ.toFloat() / examPerQ.coerceAtLeast(1)
    val verdict = when { ratio <= .8f -> "Comfortably inside exam pace"; ratio <= 1.05f -> "Right on exam pace"; ratio <= 1.5f -> "A little slower than exam pace"; else -> "Much slower than exam pace (fine while learning)" }
    val target = ((ratio - 1f) * 50f + 50f).coerceIn(0f, 100f)
    val reduceP = LocalReduceMotion.current
    val anim = remember { Animatable(if (reduceP) target else 50f) }
    LaunchedEffect(target) { anim.animateTo(target, tween(900, easing = FastOutSlowInEasing)) }
    val track = MaterialTheme.colorScheme.surfaceVariant; val needle = MaterialTheme.colorScheme.primary; val ok = Ok; val bad = Bad
    ChartCard("Your pace", Icons.Rounded.Speed) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Canvas(Modifier.width(140.dp).height(80.dp).semantics { contentDescription = "Pace gauge: $perQ seconds per question, the exam allows about $examPerQ. $verdict." }) {
                val cx = size.width / 2; val cy = size.height - 6.dp.toPx(); val r = size.width / 2 - 10.dp.toPx(); val sw = 12.dp.toPx()
                drawArc(track, 180f, 180f, false, Offset(cx - r, cy - r), Size(2 * r, 2 * r), style = Stroke(sw, cap = StrokeCap.Round))
                drawArc(ok, 180f, 60f, false, Offset(cx - r, cy - r), Size(2 * r, 2 * r), style = Stroke(sw))
                drawArc(bad, 300f, 60f, false, Offset(cx - r, cy - r), Size(2 * r, 2 * r), style = Stroke(sw))
                val tip = halfPoint(cx, cy, r - 6.dp.toPx(), anim.value)
                drawLine(needle, Offset(cx, cy), tip, 4.dp.toPx(), StrokeCap.Round); drawCircle(needle, 7.dp.toPx(), Offset(cx, cy))
            }
            Spacer(Modifier.width(12.dp))
            Column { Text("$perQ s per question", fontWeight = FontWeight.ExtraBold); Text("The real exam allows about $examPerQ s each. $verdict.", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
        }
    }
}

// Target score: half gauge with readiness, a target marker and the pass mark.
@Composable
fun TargetGauge(readiness: Int, passPct: Int, started: Boolean, target: Int, options: List<Int>, onTarget: (Int) -> Unit) {
    val v = if (started) readiness else 0
    val anim = remember { Animatable(0f) }
    val reduceT = LocalReduceMotion.current
    LaunchedEffect(v) { anim.animateTo(v.toFloat(), if (reduceT) tween(0) else tween(1000, easing = FastOutSlowInEasing)) }
    val track = MaterialTheme.colorScheme.surfaceVariant; val col = if (v >= target) Ok else MaterialTheme.colorScheme.primary
    val tcol = MaterialTheme.colorScheme.secondary; val pcol = MaterialTheme.colorScheme.onSurface
    var menu by remember { mutableStateOf(false) }
    ChartCard("Target score", Icons.Rounded.Flag) {
        Box(Modifier.fillMaxWidth()) {
            TextButton({ menu = true }, Modifier.align(Alignment.TopEnd).heightIn(min = 48.dp)) { Text("Target $target%") }
            DropdownMenu(menu, { menu = false }) { options.forEach { o -> DropdownMenuItem({ Text("$o%${if (o == passPct) " (pass mark)" else ""}") }, { onTarget(o); menu = false }) } }
            Canvas(Modifier.align(Alignment.Center).width(220.dp).height(124.dp).semantics { contentDescription = "Readiness ${if (started) "$readiness%" else "not started"}, target $target%, pass mark $passPct%" }) {
                val cx = size.width / 2; val cy = size.height - 8.dp.toPx(); val r = size.width / 2 - 14.dp.toPx(); val sw = 16.dp.toPx()
                drawArc(track, 180f, 180f, false, Offset(cx - r, cy - r), Size(2 * r, 2 * r), style = Stroke(sw, cap = StrokeCap.Round))
                if (anim.value > 0f) drawArc(col, 180f, 180f * anim.value / 100f, false, Offset(cx - r, cy - r), Size(2 * r, 2 * r), style = Stroke(sw, cap = StrokeCap.Round))
                drawLine(pcol, halfPoint(cx, cy, r - 18.dp.toPx(), passPct.toFloat()), halfPoint(cx, cy, r + 18.dp.toPx(), passPct.toFloat()), 3.dp.toPx())
                drawLine(tcol, halfPoint(cx, cy, r - 18.dp.toPx(), target.toFloat()), halfPoint(cx, cy, r + 18.dp.toPx(), target.toFloat()), 4.dp.toPx(), StrokeCap.Round)
            }
            Text(if (started) "$readiness%" else "–", Modifier.align(Alignment.BottomCenter), fontSize = 30.sp, fontWeight = FontWeight.Black)
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center) {
            Text("▌ Target $target%", color = tcol, fontSize = 13.sp, fontWeight = FontWeight.Bold); Spacer(Modifier.width(16.dp)); Text("▌ Pass mark $passPct%", fontSize = 13.sp, fontWeight = FontWeight.Bold)
        }
        Text(if (!started) "Finish a round to see your readiness on the gauge." else if (readiness >= target) "On target. Try a mock exam to confirm it." else "${target - readiness} points to go. Harder rounds on weak domains close the gap fastest.",
            fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(top = 6.dp))
    }
}

// Domain radar: filled shape = accuracy, dashed ring = pass mark. Domains are numbered; the key below names them.
data class DomStat(val domain: String, val correct: Int, val total: Int)

@Composable
fun RadarCard(domains: List<DomStat>, passPct: Int) {
    if (domains.size < 3 || domains.none { it.total > 0 }) return
    val grid = MaterialTheme.colorScheme.outlineVariant; val fill = MaterialTheme.colorScheme.primary; val passC = Ok
    val onSurf = MaterialTheme.colorScheme.onSurfaceVariant.toArgb()
    val reduce = LocalReduceMotion.current
    val t = remember(domains) { Animatable(if (reduce) 1f else 0f) }
    LaunchedEffect(domains) { if (!reduce) t.animateTo(1f, tween(900, easing = FastOutSlowInEasing)) }
    val n = domains.size
    val desc = "Accuracy by domain: " + domains.joinToString(", ") { "${it.domain} ${if (it.total > 0) 100 * it.correct / it.total else 0}%" }
    ChartCard("Domain radar", Icons.Rounded.Radar, "Filled shape: your accuracy per domain. Dashed line: the $passPct% pass mark.") {
        Canvas(Modifier.fillMaxWidth().height(250.dp).semantics { contentDescription = desc }) {
            val cx = size.width / 2; val cy = size.height / 2; val R = minOf(size.width, size.height) / 2 - 22.dp.toPx()
            fun pt(i: Int, f: Float): Offset { val a = -PI / 2 + 2 * PI * i / n; return Offset(cx + R * f * cos(a).toFloat(), cy + R * f * sin(a).toFloat()) }
            for (f in listOf(.25f, .5f, .75f, 1f)) { val p = Path(); for (i in 0 until n) { val o = pt(i, f); if (i == 0) p.moveTo(o.x, o.y) else p.lineTo(o.x, o.y) }; p.close(); drawPath(p, grid, style = Stroke(1.dp.toPx())) }
            for (i in 0 until n) drawLine(grid, Offset(cx, cy), pt(i, 1f), 1.dp.toPx())
            val pp = Path(); for (i in 0 until n) { val o = pt(i, passPct / 100f); if (i == 0) pp.moveTo(o.x, o.y) else pp.lineTo(o.x, o.y) }; pp.close()
            drawPath(pp, passC, style = Stroke(2.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(10f, 8f))))
            val ap = Path(); domains.forEachIndexed { i, d -> val f = (if (d.total > 0) d.correct.toFloat() / d.total else 0f).coerceAtLeast(.02f) * t.value; val o = pt(i, f); if (i == 0) ap.moveTo(o.x, o.y) else ap.lineTo(o.x, o.y) }; ap.close()
            drawPath(ap, fill.copy(alpha = .28f)); drawPath(ap, fill, style = Stroke(2.5.dp.toPx()))
            val paint = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply { color = onSurf; textSize = 13.sp.toPx(); textAlign = android.graphics.Paint.Align.CENTER; isFakeBoldText = true }
            for (i in 0 until n) { val o = pt(i, 1.17f); drawContext.canvas.nativeCanvas.drawText("${i + 1}", o.x, o.y + 5.dp.toPx(), paint) }
        }
        domains.forEachIndexed { i, d -> Row(Modifier.padding(vertical = 2.dp)) { Text("${i + 1}.", Modifier.width(24.dp), fontWeight = FontWeight.Bold, fontSize = 13.sp); Text(d.domain, Modifier.weight(1f), fontSize = 13.sp); Text(if (d.total > 0) "${100 * d.correct / d.total}%" else "–", fontWeight = FontWeight.Bold, fontSize = 13.sp) } }
    }
}

// Exam journey: five milestones on a winding path.
data class JStep(val label: String, val done: Boolean)

@Composable
fun JourneyCard(steps: List<JStep>) {
    if (steps.isEmpty()) return
    val done = steps.count { it.done }
    val line = MaterialTheme.colorScheme.outlineVariant; val on = Ok; val next = MaterialTheme.colorScheme.primary
    val reduce = LocalReduceMotion.current
    val t = remember(done) { Animatable(if (reduce) 1f else 0f) }
    LaunchedEffect(done) { if (!reduce) t.animateTo(1f, tween(900)) }
    ChartCard("Your journey", Icons.Rounded.Route, if (done == steps.size) "Journey complete. You look ready for the real exam!" else "$done of ${steps.size} milestones. Next: ${steps[done].label}.") {
        Canvas(Modifier.fillMaxWidth().height(64.dp).semantics { contentDescription = "Journey: $done of ${steps.size} milestones reached" }) {
            val pts = steps.indices.map { i -> Offset(24.dp.toPx() + i * (size.width - 48.dp.toPx()) / (steps.size - 1).coerceAtLeast(1), if (i % 2 == 0) size.height * .68f else size.height * .32f) }
            for (i in 1 until pts.size) drawLine(if (i < done) on else line, pts[i - 1], pts[i], 5.dp.toPx(), StrokeCap.Round)
            pts.forEachIndexed { i, p -> drawCircle(if (steps[i].done) on else if (i == done) next else line, if (i == done) 12.dp.toPx() * (.85f + .15f * t.value) else 10.dp.toPx(), p) }
        }
        steps.forEachIndexed { i, s ->
            Row(Modifier.padding(vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(if (s.done) Icons.Rounded.CheckCircle else if (i == done) Icons.Rounded.RadioButtonUnchecked else Icons.Rounded.Lock, null, tint = if (s.done) Ok else MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(8.dp)); Text(s.label, fontSize = 14.sp, fontWeight = if (i == done) FontWeight.Bold else FontWeight.Normal)
                if (s.done) Text("  done", fontSize = 12.sp, color = Ok)
            }
        }
    }
}

// Answers per hour of day (24 bars), logged on this phone.
@Composable
fun HoursChart(hours: List<Int>) {
    val total = hours.sum()
    if (total == 0) {
        ChartCard("When you study", Icons.Rounded.Schedule) { Text("No study times yet. Answer questions in a round and this chart shows the hours you study best.", fontSize = 14.sp) }
        return
    }
    val max = hours.max(); val peak = hours.indexOf(max)
    val bar = MaterialTheme.colorScheme.primary.copy(alpha = .55f); val hot = MaterialTheme.colorScheme.secondary; val axis = MaterialTheme.colorScheme.outline
    val part = when { peak < 5 -> "late at night"; peak < 12 -> "in the morning"; peak < 17 -> "in the afternoon"; peak < 21 -> "in the evening"; else -> "at night" }
    ChartCard("When you study", Icons.Rounded.Schedule, "You study most $part, around $peak:00. $total answer${if (total == 1) "" else "s"} logged on this phone.") {
        Canvas(Modifier.fillMaxWidth().height(90.dp).semantics { contentDescription = "Answers by hour of day. Most at $peak:00 with $max answers." }) {
            val w = size.width / 24; val h = size.height
            drawLine(axis, Offset(0f, h), Offset(size.width, h), 1.dp.toPx())
            hours.forEachIndexed { i, n -> if (n > 0) { val bh = (h - 6.dp.toPx()) * n / max; drawRoundRect(if (i == peak) hot else bar, Offset(i * w + w * .12f, h - bh), Size(w * .76f, bh), androidx.compose.ui.geometry.CornerRadius(3.dp.toPx())) } }
        }
        Row(Modifier.fillMaxWidth()) { listOf("0:00", "6:00", "12:00", "18:00").forEach { Text(it, Modifier.weight(1f), fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) } }
    }
}

// Streak shields: one for every 7 days in a row, up to 2 (display only, as on the website).
@Composable
fun ShieldChip(streak: Int) {
    val s = streakShields(streak); if (s == 0) return
    Row(Modifier.clip(RoundedCornerShape(99.dp)).background(MaterialTheme.colorScheme.secondaryContainer).padding(horizontal = 10.dp, vertical = 4.dp).semantics { contentDescription = "$s streak shield${if (s > 1) "s" else ""}" }, verticalAlignment = Alignment.CenterVertically) {
        Icon(Icons.Rounded.Shield, null, tint = MaterialTheme.colorScheme.onSecondaryContainer, modifier = Modifier.size(14.dp)); Spacer(Modifier.width(4.dp))
        Text("$s shield${if (s > 1) "s" else ""} · one per 7-day run", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSecondaryContainer)
    }
}
