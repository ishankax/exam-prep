package lk.eudora.exams

import android.media.AudioManager
import android.media.ToneGenerator
import android.os.Build
import android.view.HapticFeedbackConstants
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.time.LocalDate

// ---------- Feedback: haptics (Settings > Vibration) and short generated tones (Settings > Sounds, off by default) ----------
object Tones {
    private var tg: ToneGenerator? = null
    fun play(tone: Int, ms: Int = 120) { runCatching { (tg ?: ToneGenerator(AudioManager.STREAM_MUSIC, 45).also { tg = it }).startTone(tone, ms) } }
}

class Fx(private val view: android.view.View, private val haptics: Boolean, private val sound: Boolean) {
    private fun buzz(c: Int) { if (haptics) view.performHapticFeedback(c) }
    fun tap() = buzz(HapticFeedbackConstants.KEYBOARD_TAP)
    fun correct() { buzz(if (Build.VERSION.SDK_INT >= 30) HapticFeedbackConstants.CONFIRM else HapticFeedbackConstants.VIRTUAL_KEY); if (sound) Tones.play(ToneGenerator.TONE_PROP_ACK) }
    fun wrong() { buzz(if (Build.VERSION.SDK_INT >= 30) HapticFeedbackConstants.REJECT else HapticFeedbackConstants.LONG_PRESS); if (sound) Tones.play(ToneGenerator.TONE_PROP_NACK) }
    fun swipe() { buzz(if (Build.VERSION.SDK_INT >= 27) HapticFeedbackConstants.KEYBOARD_RELEASE else HapticFeedbackConstants.VIRTUAL_KEY); if (sound) Tones.play(ToneGenerator.TONE_PROP_BEEP, 60) }
    fun done() { buzz(HapticFeedbackConstants.LONG_PRESS); if (sound) Tones.play(ToneGenerator.TONE_PROP_BEEP2, 300) }
}
@Composable fun rememberFx(vm: AppViewModel): Fx { val v = LocalView.current; return remember(vm.haptics, vm.sound) { Fx(v, vm.haptics, vm.sound) } }

// ---------- Shimmer skeleton (static under "Remove animations") ----------
fun Modifier.shimmer(): Modifier = composed {
    val base = MaterialTheme.colorScheme.surfaceVariant
    val hi = MaterialTheme.colorScheme.surface
    val x = if (LocalReduceMotion.current) 0f else rememberInfiniteTransition(label = "sh").animateFloat(-400f, 1400f, infiniteRepeatable(tween(1300, easing = LinearEasing)), label = "shx").value
    background(Brush.linearGradient(listOf(base, hi, base), start = Offset(x, 0f), end = Offset(x + 400f, 200f)), RoundedCornerShape(18.dp))
}
@Composable fun SkeletonCard(h: Int = 150) { Box(Modifier.padding(vertical = 6.dp).fillMaxWidth().height(h.dp).clip(RoundedCornerShape(24.dp)).shimmer()) }

// ---------- Countdown ring for the mock exam (warning colour in the last 5 minutes) ----------
@Composable
fun TimerRing(leftSec: Long, totalSec: Long, size: Int = 48) {
    val warn = leftSec < 300
    val color = if (warn) Bad else MaterialTheme.colorScheme.primary
    val frac by animateFloatAsState(if (totalSec <= 0) 0f else leftSec.toFloat() / totalSec, tween(900), label = "tr")
    val pulse = if (warn && !LocalReduceMotion.current) rememberInfiniteTransition(label = "tw").animateFloat(1f, 1.08f, infiniteRepeatable(tween(500), RepeatMode.Reverse), label = "tws").value else 1f
    val label = "%d:%02d".format(leftSec / 60, leftSec % 60)
    Row(Modifier.semantics { contentDescription = "Time left $label" }, verticalAlignment = Alignment.CenterVertically) {
        Canvas(Modifier.size(size.dp).graphicsLayer { scaleX = pulse; scaleY = pulse }.padding(4.dp)) {
            val track = color.copy(alpha = .18f)
            drawArc(track, 0f, 360f, false, style = Stroke(5.dp.toPx()))
            drawArc(color, -90f, 360f * frac, false, style = Stroke(5.dp.toPx(), cap = StrokeCap.Round))
        }
        Text(label, fontWeight = FontWeight.Black, color = color, fontSize = 15.sp, modifier = Modifier.padding(start = 4.dp))
    }
}

// ---------- Result: per-domain bars, drawn on a Canvas, filling one after another ----------
@Composable
fun DomainBars(domains: List<DomainScore>) {
    val reduce = LocalReduceMotion.current
    val track = MaterialTheme.colorScheme.surfaceVariant
    val ok = Ok; val bad = Bad; val mid = MaterialTheme.colorScheme.secondary
    Column {
        domains.forEachIndexed { i, d ->
            val anim = remember(d) { Animatable(if (reduce) d.pct / 100f else 0f) }
            LaunchedEffect(d) { if (!reduce) { kotlinx.coroutines.delay(120L * i); anim.animateTo(d.pct / 100f, tween(900, easing = FastOutSlowInEasing)) } }
            val c = if (d.pct >= 80) ok else if (d.pct >= 60) mid else bad
            Row(Modifier.padding(top = if (i == 0) 0.dp else 12.dp)) {
                Text(d.domain, Modifier.weight(1f), fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                Text("${d.correct}/${d.total} · ${d.pct}%", fontWeight = FontWeight.Bold, color = c, fontSize = 14.sp)
            }
            Canvas(Modifier.padding(top = 6.dp).fillMaxWidth().height(14.dp).semantics { contentDescription = "${d.domain}: ${d.pct} percent" }) {
                val r = CornerRadius(size.height / 2)
                drawRoundRect(track, cornerRadius = r)
                if (anim.value > 0f) drawRoundRect(c, size = Size(size.width * anim.value, size.height), cornerRadius = r)
            }
        }
    }
}

// ---------- Score history: line chart of round scores with the pass mark ----------
@Composable
fun HistoryChart(points: List<Int>, passPct: Int, modifier: Modifier = Modifier) {
    val line = MaterialTheme.colorScheme.primary
    val grid = MaterialTheme.colorScheme.outlineVariant
    val pass = Ok
    val reduce = LocalReduceMotion.current
    val t = remember(points) { Animatable(if (reduce) 1f else 0f) }
    LaunchedEffect(points) { if (!reduce) t.animateTo(1f, tween(1000, easing = FastOutSlowInEasing)) }
    val desc = "Score history, last ${points.size} rounds: ${points.joinToString(", ") { "$it%" }}. Pass mark $passPct%."
    Canvas(modifier.fillMaxWidth().height(150.dp).semantics { contentDescription = desc }) {
        val padY = 8.dp.toPx()
        fun y(p: Int) = padY + (size.height - 2 * padY) * (1 - p / 100f)
        for (g in listOf(0, 50, 100)) drawLine(grid, Offset(0f, y(g)), Offset(size.width, y(g)), 1.dp.toPx())
        drawLine(pass, Offset(0f, y(passPct)), Offset(size.width, y(passPct)), 2.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(12f, 10f)))
        if (points.isEmpty()) return@Canvas
        val step = if (points.size == 1) 0f else size.width / (points.size - 1)
        val path = Path()
        points.forEachIndexed { i, p -> val px = i * step; val py = y(p); if (i == 0) path.moveTo(px, py) else path.lineTo(px, py) }
        // Reveal left to right.
        clipRect(right = size.width * t.value) {
            drawPath(path, line, style = Stroke(3.dp.toPx(), cap = StrokeCap.Round))
            points.forEachIndexed { i, p -> drawCircle(if (p >= passPct) pass else line, 5.dp.toPx(), Offset(i * step, y(p))) }
        }
    }
}

// ---------- GitHub-style study calendar: 26 weeks, one square per day ----------
@Composable
fun Heatmap(calendar: Map<String, Int>, weeks: Int = 26) {
    val today = remember { LocalDate.now() }
    val start = remember(today) { today.minusDays((weeks - 1) * 7L + (today.dayOfWeek.value % 7)) }
    val empty = MaterialTheme.colorScheme.surfaceVariant
    val c = MaterialTheme.colorScheme.primary
    val days = calendar.count { it.value > 0 && it.key >= start.toString() }
    Column {
        Canvas(Modifier.fillMaxWidth().aspectRatio(weeks / 7f).semantics { contentDescription = "Study calendar: $days study days in the last $weeks weeks" }) {
            val cell = size.width / weeks
            val gap = cell * .18f
            for (w in 0 until weeks) for (d in 0 until 7) {
                val day = start.plusDays(w * 7L + d)
                if (day.isAfter(today)) continue
                val n = calendar[day.toString()] ?: 0
                val col = when { n == 0 -> empty; n < 10 -> c.copy(alpha = .3f); n < 25 -> c.copy(alpha = .55f); n < 50 -> c.copy(alpha = .8f); else -> c }
                drawRoundRect(col, Offset(w * cell + gap / 2, d * cell + gap / 2), Size(cell - gap, cell - gap), CornerRadius(cell * .2f))
            }
        }
        Row(Modifier.padding(top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("$days study days", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.weight(1f))
            Text("Less ", fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            listOf(empty, c.copy(alpha = .3f), c.copy(alpha = .55f), c.copy(alpha = .8f), c).forEach { Box(Modifier.padding(1.dp).size(10.dp).clip(RoundedCornerShape(2.dp)).background(it)) }
            Text(" More", fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

// ---------- "+10 XP" that floats up and fades ----------
@Composable
fun FloatingXp(trigger: Int, text: String = "+10 XP", modifier: Modifier = Modifier) {
    if (trigger == 0) return
    val t = remember(trigger) { Animatable(0f) }
    LaunchedEffect(trigger) { t.snapTo(0f); t.animateTo(1f, tween(1100, easing = LinearOutSlowInEasing)) }
    if (t.value >= 1f) return
    Text(text, modifier.graphicsLayer { translationY = -120f * t.value; alpha = 1f - t.value; scaleX = 1f + .3f * (1 - t.value); scaleY = scaleX },
        color = Ok, fontWeight = FontWeight.Black, fontSize = 26.sp)
}
