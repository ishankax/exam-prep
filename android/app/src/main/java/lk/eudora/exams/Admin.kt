package lk.eudora.exams

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.animation.core.animateIntAsState
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Login
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

// ---------- Admin console ----------
// Entry point: AdminScreen(onBack, selfId). Only reachable for admins (the lead gates it on isAdmin from /api/me);
// the server enforces it again with 403. Talks to Api with the stored session, so no extra auth is needed.

private val TAB_NAMES = listOf("Dashboard", "Live", "Users", "Keys", "Sales", "Premium", "Reports", "Broadcast", "Health", "Audit")

private val LocalToast = staticCompositionLocalOf<(String) -> Unit> { {} }
private val LocalExams = staticCompositionLocalOf<List<ExamInfo>> { emptyList() }
private val LocalSelf = staticCompositionLocalOf<String?> { null }

/** @param selfId the signed-in admin's user id (User.id from /api/me). Optional: only used to hide "disable" and "remove admin" on yourself. */
@Composable
fun AdminScreen(onBack: () -> Unit, selfId: Int? = null) {
    val snack = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()
    var tab by rememberSaveable { mutableIntStateOf(0) }
    // The exam list (id, name, premium) comes with the keys route; a search that matches nothing keeps the payload small.
    val exams = rememberRes { parseExams(adminGet("/api/admin/keys?q=~none~")) }
    CompositionLocalProvider(
        LocalToast provides { m: String -> scope.launch { snack.currentSnackbarData?.dismiss(); snack.showSnackbar(m) }; Unit },
        LocalExams provides (exams.data ?: emptyList()),
        LocalSelf provides selfId?.toString(),
    ) {
        Box(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
            Column(Modifier.fillMaxSize()) {
                ScreenTop("Admin console", onBack)
                ScrollableTabRow(tab, edgePadding = 8.dp, containerColor = Color.Transparent, divider = { HorizontalDivider() }) {
                    TAB_NAMES.forEachIndexed { i, t -> Tab(tab == i, { tab = i }, Modifier.heightIn(min = 48.dp), text = { Text(t, fontWeight = FontWeight.Bold) }) }
                }
                Box(Modifier.weight(1f)) {
                    when (tab) {
                        0 -> DashboardTab(); 1 -> ActivityTab(); 2 -> UsersTab(); 3 -> KeysTab(); 4 -> SalesTab(); 5 -> PremiumTab()
                        6 -> ReportsTab(); 7 -> BroadcastTab(); 8 -> HealthTab(); else -> AuditTab()
                    }
                }
            }
            SnackbarHost(snack, Modifier.align(Alignment.BottomCenter))
        }
    }
}

// ---------- Shared building blocks ----------
@Composable
private fun Panel(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    Column(modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(MaterialTheme.colorScheme.surface)
        .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(16.dp)).padding(14.dp), content = content)
}

@Composable
private fun SectionTitle(text: String) {
    Text(text, style = MaterialTheme.typography.titleMedium, modifier = Modifier.padding(top = 14.dp, bottom = 6.dp).semantics { heading() })
}

@Composable
private fun Muted(text: String, modifier: Modifier = Modifier, maxLines: Int = Int.MAX_VALUE) {
    Text(text, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp, modifier = modifier, maxLines = maxLines, overflow = TextOverflow.Ellipsis)
}

@Composable
private fun Tag(text: String, color: Color = MaterialTheme.colorScheme.secondaryContainer, on: Color = MaterialTheme.colorScheme.onSecondaryContainer) = Chip(text, color, on)

@Composable
private fun NeedsServer() {
    Panel {
        Text("Needs the latest server", style = MaterialTheme.typography.titleMedium)
        Muted("This part of the console uses admin routes that are not deployed yet. It will work after the next server deploy.")
    }
}

@Composable
private fun ErrorCard(text: String, retry: () -> Unit) {
    Panel {
        Text(text, color = Bad, fontWeight = FontWeight.Bold)
        TextButton(retry, Modifier.heightIn(min = 48.dp)) { Text("Try again") }
    }
}

/** Pull-to-refresh scrolling column that shows skeleton, "needs latest server", error or the data. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun <T> ResBox(r: Res<T>, modifier: Modifier = Modifier, content: @Composable ColumnScope.(T) -> Unit) {
    PullToRefreshBox(r.loading && r.data != null, { r.reload() }, modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 8.dp)) {
            val d = r.data
            if (d != null) {
                r.error?.let { Text(it, color = Bad, fontWeight = FontWeight.Bold, modifier = Modifier.padding(bottom = 8.dp)) }
                content(d)
            } else when {
                r.missing -> NeedsServer()
                r.error != null -> ErrorCard(r.error!!) { r.reload() }
                else -> repeat(3) { SkeletonCard(110) }
            }
            Spacer(Modifier.height(24.dp))
        }
    }
}

private class Ask(val title: String, val text: String, val label: String, val run: () -> Unit)

/** Every destructive action goes through this dialog. */
@Composable
private fun AskHost(ask: Ask?, dismiss: () -> Unit) {
    if (ask == null) return
    AlertDialog(
        onDismissRequest = dismiss,
        title = { Text(ask.title) }, text = { Text(ask.text) },
        confirmButton = { TextButton({ dismiss(); ask.run() }, Modifier.heightIn(min = 48.dp)) { Text(ask.label, color = Bad, fontWeight = FontWeight.ExtraBold) } },
        dismissButton = { TextButton(dismiss, Modifier.heightIn(min = 48.dp)) { Text("Cancel") } },
    )
}

/** POST helper: runs the call, toasts success or the error, then calls [then]. */
@Composable
private fun rememberPost(): (String, JSONObject, String, () -> Unit) -> Unit {
    val scope = rememberCoroutineScope()
    val toast = LocalToast.current
    return remember(scope) {
        { path, body, ok, then ->
            scope.launch { adminPost(path, body).onSuccess { toast(ok); then() }.onFailure { toast(errText(it)) } }
            Unit
        }
    }
}

@Composable
private fun CountUp(value: Int, style: androidx.compose.ui.text.TextStyle, suffix: String = "") {
    var shown by remember { mutableIntStateOf(0) }
    LaunchedEffect(value) { shown = value }
    val v by animateIntAsState(shown, if (LocalReduceMotion.current) snap() else tween(900), label = "count")
    Text(num(v) + suffix, style = style, fontWeight = FontWeight.Black)
}

@Composable
private fun Kpi(label: String, value: Int, modifier: Modifier = Modifier, suffix: String = "", warn: Boolean = false) {
    Panel(modifier.semantics(mergeDescendants = true) { contentDescription = "$label: ${num(value)}$suffix" }) {
        CountUp(value, MaterialTheme.typography.headlineSmall, suffix)
        Muted(label)
        if (warn && value > 0) Text("Check the Health tab", color = Bad, fontSize = 12.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun KpiGrid(items: List<Triple<String, Int, String>>, warnLast: Boolean = false) {
    items.chunked(2).forEachIndexed { ri, row ->
        Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            row.forEachIndexed { ci, (l, v, s) -> Kpi(l, v, Modifier.weight(1f).fillMaxHeight(), s, warnLast && ri * 2 + ci == items.lastIndex) }
            if (row.size == 1) Spacer(Modifier.weight(1f))
        }
    }
}

@Composable
private fun SearchField(value: String, onChange: (String) -> Unit, hint: String, modifier: Modifier = Modifier) {
    OutlinedTextField(value, onChange, modifier.fillMaxWidth().heightIn(min = 56.dp), singleLine = true, label = { Text(hint) },
        leadingIcon = { Icon(Icons.Rounded.Search, null) },
        trailingIcon = { if (value.isNotEmpty()) IconButton({ onChange("") }) { Icon(Icons.Rounded.Close, "Clear search") } })
}

private fun copyText(c: Context, label: String, text: String) {
    c.getSystemService(ClipboardManager::class.java)?.setPrimaryClip(ClipData.newPlainText(label, text))
}
private fun shareText(c: Context, text: String) {
    c.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), "Share").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}

// ---------- Dashboard ----------
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun DashboardTab() {
    val m = rememberRes { adminGet("/api/admin/metrics") }
    // The older overview route is already live, so the dashboard still shows something before the new server is deployed.
    val o = rememberRes { adminGet("/api/admin/overview") }
    PullToRefreshBox(m.loading || o.loading, { m.reload(); o.reload() }, Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 8.dp)) {
            val d = m.data
            when {
                d != null -> MetricsBody(d)
                m.missing -> { NeedsServer(); OverviewBody(o.data) }
                m.error != null -> ErrorCard(m.error!!) { m.reload() }
                else -> repeat(3) { SkeletonCard(110) }
            }
            Spacer(Modifier.height(24.dp))
        }
    }
}

@Composable
private fun OverviewBody(o: JSONObject?) {
    if (o == null) return
    SectionTitle("Overview")
    KpiGrid(listOf(Triple("Users", o.optInt("users"), ""), Triple("Active this week", o.optInt("activeWeek"), ""),
        Triple("Rounds this week", o.optInt("roundsWeek"), ""), Triple("AI calls today", o.optInt("aiToday"), "")))
}

@Composable
private fun MetricsBody(d: JSONObject) {
    val u = d.sub("users"); val a = d.sub("answers"); val r = d.sub("rounds"); val k = d.sub("keys"); val ai = d.sub("ai")
    SectionTitle("People")
    KpiGrid(listOf(Triple("Users", u.optInt("total"), ""), Triple("Active today", u.optInt("active1d"), ""), Triple("Active 7 days", u.optInt("active7d"), ""),
        Triple("New in 7 days", u.optInt("new7d"), ""), Triple("Disabled", u.optInt("disabled"), "")))
    SectionTitle("Practice")
    KpiGrid(listOf(Triple("Answers today", a.optInt("today"), ""), Triple("Answers 7 days", a.optInt("d7"), ""), Triple("Accuracy 7 days", pctOf(a.optDouble("accuracy7d")), "%"),
        Triple("Rounds today", r.optInt("today"), ""), Triple("Rounds 7 days", r.optInt("d7"), ""), Triple("Mocks 7 days", r.optInt("mocks7d"), "")))
    SectionTitle("Access and AI")
    KpiGrid(listOf(Triple("Keys redeemed 7 days", k.optInt("redeemed7d"), ""), Triple("Active grants", k.optInt("activeGrants"), ""),
        Triple("AI calls today", ai.optInt("calls1d"), ""), Triple("AI calls 7 days", ai.optInt("calls7d"), ""), Triple("AI errors today", ai.optInt("errors1d"), "")), warnLast = true)

    val daily = d.arr("daily")
    if (daily.isNotEmpty()) {
        SectionTitle("Last 30 days")
        val days = daily.map { it.str("day") }
        TrendChart("Answers per day", days, daily.map { it.optInt("answers") }, MaterialTheme.colorScheme.primary, bars = true)
        TrendChart("Active users per day", days, daily.map { it.optInt("activeUsers") }, Ok, bars = false)
        TrendChart("Rounds per day", days, daily.map { it.optInt("rounds") }, Accent, bars = true)
        TrendChart("New users per day", days, daily.map { it.optInt("newUsers") }, MaterialTheme.colorScheme.tertiary, bars = true)
    }
    val exams = d.arr("exams")
    if (exams.isNotEmpty()) {
        SectionTitle("Accuracy by exam (7 days)")
        Panel {
            exams.sortedByDescending { it.optInt("answers7d") }.forEach { e ->
                val p = pctOf(e.optDouble("accuracy7d"))
                Column(Modifier.padding(vertical = 6.dp).semantics(mergeDescendants = true) {
                    contentDescription = "${e.str("name")}: $p percent accuracy, ${e.optInt("answers7d")} answers, ${e.optInt("users7d")} users"
                }) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(e.str("name").ifBlank { e.str("exam") }, Modifier.weight(1f), fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text("$p%", fontWeight = FontWeight.Black, color = if (p >= 70) Ok else MaterialTheme.colorScheme.onSurface)
                    }
                    Box(Modifier.fillMaxWidth().padding(vertical = 4.dp).height(10.dp).clip(RoundedCornerShape(99.dp)).background(MaterialTheme.colorScheme.surfaceVariant)) {
                        Box(Modifier.fillMaxWidth(p.coerceIn(0, 100) / 100f).fillMaxHeight().clip(RoundedCornerShape(99.dp)).background(if (p >= 70) Ok else MaterialTheme.colorScheme.primary))
                    }
                    Muted("${num(e.optInt("answers7d"))} answers, ${num(e.optInt("users7d"))} users")
                }
            }
        }
    }
}

/** 30-day chart on a Canvas: bars or a line, with three gridlines and the first/last date underneath. */
@Composable
private fun TrendChart(title: String, days: List<String>, values: List<Int>, color: Color, bars: Boolean) {
    val max = (values.maxOrNull() ?: 0).coerceAtLeast(1)
    val peakAt = values.indexOf(values.maxOrNull() ?: 0).coerceAtLeast(0)
    val grid = MaterialTheme.colorScheme.outlineVariant
    val summary = "$title. Total ${num(values.sum())}, peak ${num(values.maxOrNull() ?: 0)} on ${days.getOrNull(peakAt) ?: ""}."
    Panel(Modifier.padding(vertical = 4.dp).semantics(mergeDescendants = true) { contentDescription = summary }) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(title, Modifier.weight(1f), fontWeight = FontWeight.Bold)
            Muted("total ${num(values.sum())}, peak ${num(max)}")
        }
        Canvas(Modifier.fillMaxWidth().padding(top = 10.dp).height(110.dp).clearAndSetSemantics { }) {
            for (i in 0..2) { val y = size.height * i / 2f; drawLine(grid, Offset(0f, y), Offset(size.width, y), 1.dp.toPx()) }
            if (values.isEmpty()) return@Canvas
            val step = size.width / values.size
            if (bars) {
                val bw = (step * .62f).coerceAtLeast(2f)
                values.forEachIndexed { i, v ->
                    val h = size.height * v / max
                    drawRoundRect(color, Offset(i * step + (step - bw) / 2, size.height - h), Size(bw, h.coerceAtLeast(if (v > 0) 2f else 0f)), CornerRadius(3.dp.toPx()))
                }
            } else {
                val pts = values.mapIndexed { i, v -> Offset(i * step + step / 2, size.height - size.height * v / max) }
                val path = androidx.compose.ui.graphics.Path().apply { pts.forEachIndexed { i, p -> if (i == 0) moveTo(p.x, p.y) else lineTo(p.x, p.y) } }
                drawPath(path, color, style = Stroke(3.dp.toPx(), cap = StrokeCap.Round))
                pts.lastOrNull()?.let { drawCircle(color, 4.dp.toPx(), it) }
            }
        }
        Row(Modifier.fillMaxWidth().padding(top = 4.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Muted(days.firstOrNull()?.drop(5) ?: ""); Muted(days.lastOrNull()?.drop(5) ?: "")
        }
    }
}

// ---------- Live activity ----------
private data class ActType(val id: String, val label: String, val icon: ImageVector)
private val ACT_TYPES = listOf(
    ActType("login", "Sign-ins", Icons.AutoMirrored.Rounded.Login), ActType("round", "Rounds", Icons.Rounded.Quiz), ActType("mock", "Mocks", Icons.Rounded.Timer),
    ActType("redeem", "Keys", Icons.Rounded.VpnKey), ActType("signup", "Sign-ups", Icons.Rounded.PersonAdd), ActType("report", "Reports", Icons.Rounded.Flag),
    ActType("group", "Groups", Icons.Rounded.Groups), ActType("challenge", "Challenges", Icons.Rounded.EmojiEvents),
)

@Composable
private fun ActivityTab() {
    val r = rememberRes { adminGet("/api/admin/activity?limit=150") }
    var filter by rememberSaveable { mutableStateOf("") }
    // Refresh every 20 s, but only while this tab is on screen and the app is in the foreground.
    val owner = LocalLifecycleOwner.current
    LaunchedEffect(owner, r) {
        owner.lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) { while (true) { delay(20_000); r.reload(silent = true) } }
    }
    ResBox(r) { d ->
        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(bottom = 8.dp)) {
            item { FilterChip(filter == "", { filter = "" }, { Text("All") }, Modifier.heightIn(min = 48.dp)) }
            items(ACT_TYPES.size) { i ->
                val t = ACT_TYPES[i]
                FilterChip(filter == t.id, { filter = if (filter == t.id) "" else t.id }, { Text(t.label) }, Modifier.heightIn(min = 48.dp), leadingIcon = { Icon(t.icon, null, Modifier.size(18.dp)) })
            }
        }
        Muted("Updates every 20 seconds. Pull down to refresh now.")
        val events = d.arr("events").filter { filter == "" || it.str("type") == filter }
        if (events.isEmpty()) Panel(Modifier.padding(top = 8.dp)) { Text("Nothing here yet.") }
        events.forEach { e ->
            val t = ACT_TYPES.find { it.id == e.str("type") }
            val at = e.optLong("at")
            Row(Modifier.fillMaxWidth().padding(vertical = 6.dp).semantics(mergeDescendants = true) {}, verticalAlignment = Alignment.Top) {
                Box(Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(MaterialTheme.colorScheme.primaryContainer), contentAlignment = Alignment.Center) {
                    Icon(t?.icon ?: Icons.Rounded.Bolt, null, tint = MaterialTheme.colorScheme.onPrimaryContainer)
                }
                Column(Modifier.padding(start = 12.dp).weight(1f)) {
                    Text("${e.str("userName").ifBlank { "Someone" }} · ${t?.label ?: e.str("type")}", fontWeight = FontWeight.Bold)
                    val extra = listOfNotNull(e.strOrNull("exam"), e.strOrNull("detail")).joinToString(" · ")
                    if (extra.isNotBlank()) Muted(extra)
                    Muted(relTime(at) + ", " + lkTime(at))
                }
            }
        }
    }
}

// ---------- Users ----------
private const val PAGE = 50

@Composable
private fun UsersTab() {
    var q by rememberSaveable { mutableStateOf("") }
    var applied by rememberSaveable { mutableStateOf("") }
    var offset by rememberSaveable { mutableIntStateOf(0) }
    var open by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(q) { if (q != applied) { delay(350); applied = q; offset = 0 } }
    val r = rememberRes(applied to offset) { adminGet("/api/admin/users?q=${Uri.encode(applied)}&limit=$PAGE&offset=$offset") }
    Column(Modifier.fillMaxSize()) {
        SearchField(q, { q = it }, "Search users by name", Modifier.padding(horizontal = 16.dp, vertical = 8.dp))
        Box(Modifier.weight(1f)) {
            ResBox(r) { d ->
                val total = d.optInt("total")
                Muted("${num(total)} users" + if (total > PAGE) ", showing ${offset + 1} to ${minOf(offset + PAGE, total)}" else "")
                d.arr("users").forEach { u ->
                    Panel(Modifier.padding(vertical = 4.dp).clickable(onClickLabel = "Open ${u.str("name")}") { open = u.str("id") }) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(u.str("name"), Modifier.weight(1f, fill = false), fontWeight = FontWeight.ExtraBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            if (u.optBoolean("isAdmin")) { Spacer(Modifier.width(6.dp)); Tag("Admin") }
                            if (u.optBoolean("disabled")) { Spacer(Modifier.width(6.dp)); Tag("Disabled", MaterialTheme.colorScheme.errorContainer, MaterialTheme.colorScheme.onErrorContainer) }
                        }
                        Muted("Last seen ${relTime(u.optLong("lastSeen"))}")
                        Muted("${num(u.optInt("answers"))} answers, ${num(u.optInt("xp"))} XP, ${u.optInt("streak")} day streak")
                        val g = u.arr("grants").size
                        if (g > 0) Muted("$g exam access grant" + if (g > 1) "s" else "")
                    }
                }
                if (total > PAGE) Row(Modifier.fillMaxWidth().padding(top = 8.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                    OutlinedButton({ offset = maxOf(0, offset - PAGE) }, Modifier.heightIn(min = 48.dp), enabled = offset > 0) { Text("Previous") }
                    OutlinedButton({ offset += PAGE }, Modifier.heightIn(min = 48.dp), enabled = offset + PAGE < total) { Text("Next") }
                }
            }
        }
    }
    open?.let { id -> UserSheet(id, { open = null }, { r.reload(silent = true) }) }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun UserSheet(id: String, close: () -> Unit, changed: () -> Unit) {
    val det = rememberRes(id) { adminGet("/api/admin/user?id=${Uri.encode(id)}") }
    val post = rememberPost()
    val exams = LocalExams.current
    val self = LocalSelf.current == id
    var ask by remember { mutableStateOf<Ask?>(null) }
    var pinDialog by remember { mutableStateOf(false) }
    var grantDialog by remember { mutableStateOf(false) }
    val sheet = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    fun act(body: JSONObject, ok: String) = post("/api/admin/users/update", body.put("userId", id), ok) { det.reload(silent = true); changed() }

    ModalBottomSheet(close, sheetState = sheet) {
        Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp).padding(bottom = 32.dp)) {
            val u = det.data
            if (u == null) {
                when { det.missing -> NeedsServer(); det.error != null -> ErrorCard(det.error!!) { det.reload() }; else -> repeat(2) { SkeletonCard(90) } }
                return@Column
            }
            val name = u.str("name")
            val disabled = u.optBoolean("disabled"); val admin = u.optBoolean("isAdmin")
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(name, style = MaterialTheme.typography.headlineSmall, modifier = Modifier.weight(1f, fill = false).semantics { heading() })
                if (admin) { Spacer(Modifier.width(8.dp)); Tag("Admin") }
                if (disabled) { Spacer(Modifier.width(8.dp)); Tag("Disabled", MaterialTheme.colorScheme.errorContainer, MaterialTheme.colorScheme.onErrorContainer) }
            }
            Muted("Joined ${fullTime(u.optLong("createdAt"))}")
            Muted("Last seen ${fullTime(u.optLong("lastSeen"))}")
            Muted("${num(u.optInt("answers"))} answers, ${num(u.optInt("xp"))} XP, ${u.optInt("streak")} day streak, ${u.optInt("sessions")} active sessions")

            SectionTitle("Exam access")
            val grants = u.arr("grants")
            if (grants.isEmpty()) Muted("No grants.")
            grants.forEach { g ->
                val ex = g.str("exam"); val en = exams.find { it.id == ex }?.name ?: ex
                Row(Modifier.fillMaxWidth().heightIn(min = 48.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) { Text(en, fontWeight = FontWeight.Bold); Muted("Ends ${lkDay(g.optLong("endsAt"))} (${relTime(g.optLong("endsAt"))})") }
                    TextButton({ ask = Ask("End access?", "$name will lose access to $en right away.", "End access") { act(JSONObject().put("revokeGrant", ex), "Access ended") } },
                        Modifier.heightIn(min = 48.dp)) { Text("End", color = Bad, fontWeight = FontWeight.Bold) }
                }
            }
            OutlinedButton({ grantDialog = true }, Modifier.heightIn(min = 48.dp)) { Icon(Icons.Rounded.Add, null); Spacer(Modifier.width(6.dp)); Text("Grant exam access") }

            SectionTitle("Recent rounds")
            val recent = u.arr("recent")
            if (recent.isEmpty()) Muted("No rounds yet.")
            recent.forEach { x ->
                val en = exams.find { it.id == x.str("exam") }?.name ?: x.str("exam")
                Row(Modifier.fillMaxWidth().padding(vertical = 4.dp).semantics(mergeDescendants = true) {}) {
                    Column(Modifier.weight(1f)) { Text(en, maxLines = 1, overflow = TextOverflow.Ellipsis); Muted("${x.str("mode")}, ${relTime(x.optLong("at"))}") }
                    Text("${x.optInt("score")}%", fontWeight = FontWeight.Black)
                }
            }

            SectionTitle("Actions")
            if (self) Muted("This is you. You cannot disable or demote yourself.")
            if (!self) {
                ActionRow(if (disabled) "Enable account" else "Disable account", if (disabled) Icons.Rounded.CheckCircle else Icons.Rounded.Block, !disabled) {
                    ask = Ask(if (disabled) "Enable $name?" else "Disable $name?",
                        if (disabled) "They will be able to sign in again." else "They cannot sign in and all their sessions end.", if (disabled) "Enable" else "Disable") {
                        act(JSONObject().put("disabled", !disabled), if (disabled) "Account enabled" else "Account disabled")
                    }
                }
                ActionRow(if (admin) "Remove admin" else "Make admin", Icons.Rounded.AdminPanelSettings, admin) {
                    ask = Ask(if (admin) "Remove admin from $name?" else "Make $name an admin?",
                        if (admin) "They lose access to this console." else "They get full access to this console, including keys, users and broadcasts.", if (admin) "Remove admin" else "Make admin") {
                        act(JSONObject().put("isAdmin", !admin), if (admin) "Admin removed" else "Admin added")
                    }
                }
            }
            ActionRow("Reset PIN", Icons.Rounded.Password, false) { pinDialog = true }
            ActionRow("Sign out everywhere", Icons.Rounded.Logout, true) {
                ask = Ask("Sign $name out everywhere?", "All their sessions end. They sign in again with their PIN.", "Sign out") { act(JSONObject().put("signOut", true), "Signed out everywhere") }
            }
        }
    }
    AskHost(ask) { ask = null }
    if (pinDialog) PinDialog({ pinDialog = false }) { pin -> pinDialog = false; act(JSONObject().put("resetPin", pin), "PIN reset") }
    if (grantDialog) GrantDialog({ grantDialog = false }) { ex, days -> grantDialog = false; act(JSONObject().put("grant", JSONObject().put("exam", ex).put("days", days)), "Access granted") }
}

@Composable
private fun ActionRow(label: String, icon: ImageVector, destructive: Boolean, onClick: () -> Unit) {
    TextButton(onClick, Modifier.fillMaxWidth().heightIn(min = 48.dp), contentPadding = PaddingValues(horizontal = 4.dp)) {
        val c = if (destructive) Bad else MaterialTheme.colorScheme.primary
        Icon(icon, null, tint = c); Spacer(Modifier.width(12.dp))
        Text(label, Modifier.weight(1f), color = c, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun PinDialog(dismiss: () -> Unit, ok: (String) -> Unit) {
    var pin by remember { mutableStateOf("") }
    var show by remember { mutableStateOf(false) }
    val valid = pin.length in 4..12
    AlertDialog(dismiss, title = { Text("Reset PIN") },
        text = {
            Column {
                Text("Type a new PIN of 4 to 12 characters and tell the user. Their current sessions stay signed in unless you also sign them out.")
                OutlinedTextField(pin, { pin = it.take(12) }, Modifier.padding(top = 12.dp).fillMaxWidth(), singleLine = true, label = { Text("New PIN") },
                    visualTransformation = if (show) androidx.compose.ui.text.input.VisualTransformation.None else PasswordVisualTransformation(),
                    trailingIcon = { IconButton({ show = !show }) { Icon(if (show) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility, if (show) "Hide PIN" else "Show PIN") } })
            }
        },
        confirmButton = { TextButton({ ok(pin) }, Modifier.heightIn(min = 48.dp), enabled = valid) { Text("Reset PIN", fontWeight = FontWeight.ExtraBold) } },
        dismissButton = { TextButton(dismiss, Modifier.heightIn(min = 48.dp)) { Text("Cancel") } })
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun GrantDialog(dismiss: () -> Unit, ok: (String, Int) -> Unit) {
    val exams = LocalExams.current
    var exam by remember { mutableStateOf<String?>(null) }
    var days by remember { mutableStateOf("30") }
    val d = days.toIntOrNull() ?: 0
    AlertDialog(dismiss, title = { Text("Grant exam access") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                if (exams.isEmpty()) Muted("Loading the exam list...")
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    exams.sortedByDescending { it.premium }.forEach { e -> FilterChip(exam == e.id, { exam = e.id }, { Text(e.name) }, Modifier.heightIn(min = 48.dp)) }
                }
                OutlinedTextField(days, { days = it.filter(Char::isDigit).take(4) }, Modifier.padding(top = 12.dp).fillMaxWidth(), singleLine = true, label = { Text("Days (1 to 3650)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number))
            }
        },
        confirmButton = { TextButton({ ok(exam!!, d) }, Modifier.heightIn(min = 48.dp), enabled = exam != null && d in 1..3650) { Text("Grant", fontWeight = FontWeight.ExtraBold) } },
        dismissButton = { TextButton(dismiss, Modifier.heightIn(min = 48.dp)) { Text("Cancel") } })
}

// ---------- Access keys ----------
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun KeysTab() {
    var q by rememberSaveable { mutableStateOf("") }
    var applied by rememberSaveable { mutableStateOf("") }
    LaunchedEffect(q) { if (q != applied) { delay(350); applied = q } }
    val r = rememberRes(applied) { adminGet("/api/admin/keys?q=${Uri.encode(applied)}") }
    val ctx = LocalContext.current
    val toast = LocalToast.current
    val post = rememberPost()
    var ask by remember { mutableStateOf<Ask?>(null) }
    var revoke by remember { mutableStateOf<JSONObject?>(null) }
    var created by remember { mutableStateOf<JSONObject?>(null) }
    var form by rememberSaveable { mutableStateOf(false) }
    ResBox(r) { d ->
        val exams = parseExams(d)
        val names = exams.associate { it.id to it.name }
        Button({ form = !form }, Modifier.heightIn(min = 48.dp)) { Icon(if (form) Icons.Rounded.ExpandLess else Icons.Rounded.Add, null); Spacer(Modifier.width(6.dp)); Text(if (form) "Close form" else "Create keys") }
        if (form) CreateKeysForm(exams) { res -> created = res; form = false; r.reload(silent = true) }
        SearchField(q, { q = it }, "Search code or note", Modifier.padding(top = 12.dp))
        val keys = d.arr("keys")
        Muted("${keys.size} keys shown (newest first, up to 300)", Modifier.padding(top = 8.dp))
        keys.forEach { k ->
            val code = k.str("code"); val status = k.str("status")
            Panel(Modifier.padding(vertical = 4.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(code, Modifier.weight(1f), fontWeight = FontWeight.ExtraBold, fontFamily = androidx.compose.ui.text.font.FontFamily.Monospace)
                    Tag(status.replaceFirstChar { it.uppercase() }.ifBlank { "Key" },
                        if (status == "active") MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceVariant,
                        if (status == "active") MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onSurfaceVariant)
                }
                val ex = (k.optJSONArray("exams").strings()).joinToString(", ") { names[it] ?: it }
                Muted(ex)
                Muted("${k.optInt("days")} days, used ${k.optInt("uses")} of ${k.optInt("maxUses")}" + (k.opt("redeemBy")?.takeIf { !k.isNull("redeemBy") }?.let { ", redeem by ${lkDay(k.optLong("redeemBy"))}" } ?: ""))
                k.strOrNull("users")?.let { Muted("Redeemed by $it") }
                k.strOrNull("note")?.let { Muted("Note: $it") }
                Row(Modifier.padding(top = 4.dp)) {
                    IconButton({ copyText(ctx, "Access key", code); toast("Copied $code") }) { Icon(Icons.Rounded.ContentCopy, "Copy key $code") }
                    IconButton({ shareText(ctx, "Eudora Exam Prep access key: $code\nRedeem it at exams.eudora.lk or in the app (Me, then Redeem a key).") }) { Icon(Icons.Rounded.Share, "Share key $code") }
                    Spacer(Modifier.weight(1f))
                    if (status != "revoked") TextButton({ revoke = k }, Modifier.heightIn(min = 48.dp)) { Text("Revoke", color = Bad, fontWeight = FontWeight.Bold) }
                }
            }
        }
    }
    AskHost(ask) { ask = null }
    revoke?.let { k ->
        var endAccess by remember(k) { mutableStateOf(false) }
        AlertDialog({ revoke = null }, title = { Text("Revoke ${k.str("code")}?") },
            text = {
                Column {
                    Text("The key can no longer be redeemed.")
                    Row(Modifier.fillMaxWidth().heightIn(min = 48.dp).clickable(role = androidx.compose.ui.semantics.Role.Checkbox) { endAccess = !endAccess }, verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(endAccess, null); Spacer(Modifier.width(8.dp)); Text("Also end access already granted by this key")
                    }
                }
            },
            confirmButton = { TextButton({ revoke = null; post("/api/admin/keys/revoke", JSONObject().put("id", k.str("id")).put("endAccess", endAccess), "Key revoked") { r.reload(silent = true) } },
                Modifier.heightIn(min = 48.dp)) { Text("Revoke", color = Bad, fontWeight = FontWeight.ExtraBold) } },
            dismissButton = { TextButton({ revoke = null }, Modifier.heightIn(min = 48.dp)) { Text("Cancel") } })
    }
    created?.let { c ->
        val codes = c.optJSONArray("codes").strings()
        val text = codes.joinToString("\n")
        AlertDialog({ created = null }, title = { Text("${codes.size} key${if (codes.size == 1) "" else "s"} created") },
            text = {
                Column(Modifier.verticalScroll(rememberScrollState())) {
                    Muted("Copy them now or find them later in the list. Batch ${c.str("batch")}.")
                    Text(text, Modifier.padding(top = 8.dp), fontFamily = androidx.compose.ui.text.font.FontFamily.Monospace)
                }
            },
            confirmButton = { TextButton({ copyText(ctx, "Access keys", text); toast("Copied ${codes.size} keys") }, Modifier.heightIn(min = 48.dp)) { Text("Copy all") } },
            dismissButton = {
                Row {
                    TextButton({ shareText(ctx, text) }, Modifier.heightIn(min = 48.dp)) { Text("Share") }
                    TextButton({ created = null }, Modifier.heightIn(min = 48.dp)) { Text("Done") }
                }
            })
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun CreateKeysForm(exams: List<ExamInfo>, done: (JSONObject) -> Unit) {
    val scope = rememberCoroutineScope()
    val toast = LocalToast.current
    var picked by remember { mutableStateOf(setOf<String>()) }
    var days by remember { mutableStateOf("30") }
    var count by remember { mutableStateOf("1") }
    var uses by remember { mutableStateOf("1") }
    var price by remember { mutableStateOf("0") }
    var by by remember { mutableStateOf("") }
    var note by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    val dateOk = by.isBlank() || Regex("""\d{4}-\d{2}-\d{2}""").matches(by)
    val valid = picked.isNotEmpty() && (days.toIntOrNull() ?: 0) in 1..3650 && (count.toIntOrNull() ?: 0) in 1..500 && (uses.toIntOrNull() ?: 0) in 1..1000 && dateOk
    val num = KeyboardOptions(keyboardType = KeyboardType.Number)
    Panel(Modifier.padding(top = 12.dp)) {
        Text("Exams (pick one or more)", fontWeight = FontWeight.Bold)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            exams.sortedByDescending { it.premium }.forEach { e ->
                FilterChip(e.id in picked, { picked = if (e.id in picked) picked - e.id else picked + e.id },
                    { Text(e.name + if (e.premium) " (premium)" else "") }, Modifier.heightIn(min = 48.dp))
            }
        }
        Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(days, { days = it.filter(Char::isDigit).take(4) }, Modifier.weight(1f), singleLine = true, label = { Text("Days") }, keyboardOptions = num)
            OutlinedTextField(count, { count = it.filter(Char::isDigit).take(3) }, Modifier.weight(1f), singleLine = true, label = { Text("Keys") }, keyboardOptions = num)
        }
        Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(uses, { uses = it.filter(Char::isDigit).take(4) }, Modifier.weight(1f), singleLine = true, label = { Text("Uses per key") }, keyboardOptions = num)
            OutlinedTextField(price, { price = it.filter(Char::isDigit).take(7) }, Modifier.weight(1f), singleLine = true, label = { Text("Price (LKR)") }, keyboardOptions = num)
        }
        OutlinedTextField(by, { by = it.take(10) }, Modifier.padding(top = 8.dp).fillMaxWidth(), singleLine = true, label = { Text("Redeem by (YYYY-MM-DD, optional)") },
            isError = !dateOk, supportingText = { if (!dateOk) Text("Use the format 2026-12-31") })
        OutlinedTextField(note, { note = it.take(120) }, Modifier.padding(top = 8.dp).fillMaxWidth(), singleLine = true, label = { Text("Note (optional)") })
        Button({
            busy = true
            val body = JSONObject().put("exams", JSONArray(picked.toList())).put("days", days.toInt()).put("count", count.toInt()).put("maxUses", uses.toInt())
                .put("price", price.toIntOrNull() ?: 0).put("note", note)
            if (by.isNotBlank()) body.put("redeemBy", by)
            scope.launch { adminPost("/api/admin/keys", body).onSuccess(done).onFailure { toast(errText(it)) }; busy = false }
        }, Modifier.padding(top = 12.dp).fillMaxWidth().heightIn(min = 48.dp), enabled = valid && !busy) { Text(if (busy) "Creating..." else "Create") }
    }
}

// ---------- Grants and sales ----------
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun SalesTab() {
    val sales = rememberRes { adminGet("/api/admin/sales") }
    val grants = rememberRes { adminGet("/api/admin/grants") }
    val post = rememberPost()
    val exams = LocalExams.current
    var ask by remember { mutableStateOf<Ask?>(null) }
    var name by remember { mutableStateOf("") }
    var exam by remember { mutableStateOf<String?>(null) }
    var days by remember { mutableStateOf("30") }
    ResBox(sales) { s ->
        SectionTitle("Sales")
        KpiGrid(listOf(Triple("Revenue (LKR)", s.optInt("revenue"), ""), Triple("Redemptions", s.optInt("redemptions"), ""), Triple("Keys made", s.optInt("keys"), ""),
            Triple("Seats", s.optInt("seats"), ""), Triple("Revoked keys", s.optInt("revoked"), ""), Triple("People with access", s.optInt("activeUsers"), "")))
        val months = s.arr("months")
        if (months.isNotEmpty()) {
            TrendChart("Revenue per month (LKR)", months.map { it.str("month") }, months.map { it.optInt("revenue") }, MaterialTheme.colorScheme.primary, bars = true)
            TrendChart("Redemptions per month", months.map { it.str("month") }, months.map { it.optInt("redemptions") }, Ok, bars = true)
        }
        s.arr("byExam").takeIf { it.isNotEmpty() }?.let { list ->
            SectionTitle("Redemptions by exam")
            Panel { list.take(12).forEach { e -> Row(Modifier.fillMaxWidth().padding(vertical = 4.dp)) { Text(e.str("name"), Modifier.weight(1f)); Text(num(e.optInt("redemptions")), fontWeight = FontWeight.Black) } } }
        }

        SectionTitle("Give access by hand")
        Panel {
            OutlinedTextField(name, { name = it }, Modifier.fillMaxWidth(), singleLine = true, label = { Text("User name") })
            FlowRow(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                exams.sortedByDescending { it.premium }.forEach { e -> FilterChip(exam == e.id, { exam = e.id }, { Text(e.name) }, Modifier.heightIn(min = 48.dp)) }
            }
            OutlinedTextField(days, { days = it.filter(Char::isDigit).take(4) }, Modifier.padding(top = 8.dp).fillMaxWidth(), singleLine = true, label = { Text("Days (1 to 3650)") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number))
            val ok = name.isNotBlank() && exam != null && (days.toIntOrNull() ?: 0) in 1..3650
            Button({
                post("/api/admin/grants", JSONObject().put("name", name.trim()).put("exam", exam).put("days", days.toInt()), "Access granted") { grants.reload(silent = true); sales.reload(silent = true) }
            }, Modifier.padding(top = 8.dp).heightIn(min = 48.dp), enabled = ok) { Text("Grant access") }
        }

        val g = grants.data?.arr("grants").orEmpty()
        SectionTitle("People with access (${g.count { it.optBoolean("active") }} active)")
        if (grants.missing) NeedsServer()
        g.forEach { r ->
            val active = r.optBoolean("active")
            Panel(Modifier.padding(vertical = 4.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(r.str("name"), fontWeight = FontWeight.ExtraBold)
                        Muted(r.str("examName").ifBlank { r.str("exam") })
                        Muted((if (active) "Ends " else "Ended ") + lkDay(r.optLong("endsAt")) + " (" + relTime(r.optLong("endsAt")) + ")" + (r.strOrNull("code")?.let { ", key $it" } ?: ""))
                    }
                    if (active) TextButton({
                        ask = Ask("End access?", "${r.str("name")} loses access to ${r.str("examName")} right away.", "End access") {
                            post("/api/admin/grants", JSONObject().put("userId", r.optInt("userId")).put("exam", r.str("exam")).put("days", 0), "Access ended") { grants.reload(silent = true) }
                        }
                    }, Modifier.heightIn(min = 48.dp)) { Text("End", color = Bad, fontWeight = FontWeight.Bold) }
                    else Tag("Ended", MaterialTheme.colorScheme.surfaceVariant, MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
    }
    AskHost(ask) { ask = null }
}

// ---------- Premium toggles ----------
@Composable
private fun PremiumTab() {
    val r = rememberRes { adminGet("/api/admin/keys?q=~none~") }
    val toast = LocalToast.current
    val scope = rememberCoroutineScope()
    val flips = remember { mutableStateMapOf<String, Boolean>() }
    var ask by remember { mutableStateOf<Ask?>(null) }
    fun set(e: ExamInfo, on: Boolean) {
        flips[e.id] = on
        scope.launch {
            adminPost("/api/admin/premium", JSONObject().put("exam", e.id).put("premium", on))
                .onSuccess { toast(e.name + if (on) " now needs a key" else " is free for everyone") }
                .onFailure { flips.remove(e.id); toast(errText(it)) }
        }
    }
    ResBox(r) { d ->
        Muted("Premium exams need an access key. Everything else is free for everyone.")
        parseExams(d).forEach { e ->
            val on = flips[e.id] ?: e.premium
            Row(Modifier.fillMaxWidth().heightIn(min = 56.dp).padding(vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) { Text(e.name, fontWeight = FontWeight.Bold); Muted(if (on) "Needs a key" else "Free") }
                Switch(on, { v ->
                    // Turning premium on locks people out, so ask first; turning it off only opens access.
                    if (v) ask = Ask("Make ${e.name} premium?", "People without an access key lose access to it.", "Make premium") { set(e, true) } else set(e, false)
                }, Modifier.semantics { contentDescription = "${e.name} needs a key" })
            }
            HorizontalDivider()
        }
    }
    AskHost(ask) { ask = null }
}

// ---------- Reports moderation ----------
@Composable
private fun ReportsTab() {
    var status by rememberSaveable { mutableStateOf("open") }
    val r = rememberRes(status) { adminGet("/api/admin/reports?status=$status") }
    val queue = rememberRes { adminGet("/api/admin/overview") }
    val post = rememberPost()
    var ask by remember { mutableStateOf<Ask?>(null) }
    ResBox(r) { d ->
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(status == "open", { status = "open" }, { Text("Open") }, Modifier.heightIn(min = 48.dp))
            FilterChip(status == "resolved", { status = "resolved" }, { Text("Resolved") }, Modifier.heightIn(min = 48.dp))
        }
        val reports = d.arr("reports")
        if (reports.isEmpty()) Panel(Modifier.padding(top = 8.dp)) { Text("No $status reports.") }
        reports.forEach { x ->
            Panel(Modifier.padding(vertical = 4.dp)) {
                Text(x.str("question").ifBlank { x.str("questionId") }, maxLines = 4, overflow = TextOverflow.Ellipsis, fontWeight = FontWeight.Bold)
                Muted("${x.str("exam")} · reported by ${x.str("userName")} · ${relTime(x.optLong("at"))}")
                Text("Reason: " + x.str("reason"), Modifier.padding(top = 4.dp))
                if (x.str("status") == "open" || status == "open") Row(Modifier.padding(top = 4.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    fun go(action: String, ok: String) = post("/api/admin/reports/resolve", JSONObject().put("id", x.str("id")).put("action", action), ok) { r.reload(silent = true); queue.reload(silent = true) }
                    TextButton({ go("resolve", "Report resolved") }, Modifier.heightIn(min = 48.dp)) { Text("Resolve") }
                    TextButton({ go("dismiss", "Report dismissed") }, Modifier.heightIn(min = 48.dp)) { Text("Dismiss") }
                    TextButton({ ask = Ask("Hide this question?", "It disappears from rounds for everyone until an admin restores it.", "Hide question") { go("hide-question", "Question hidden") } },
                        Modifier.heightIn(min = 48.dp)) { Text("Hide question", color = Bad, fontWeight = FontWeight.Bold) }
                }
            }
        }
        val items = queue.data?.arr("queue").orEmpty()
        if (status == "open" && items.isNotEmpty()) {
            SectionTitle("Question review queue")
            Muted("Questions with reports or flags. Keep clears the flag, Hide removes it from rounds.")
            items.forEach { it0 ->
                val qid = it0.str("id"); val ex = it0.str("exam")
                fun review(action: String, ok: String) = post("/api/admin/question", JSONObject().put("id", qid).put("exam", ex).put("action", action), ok) { queue.reload(silent = true) }
                Panel(Modifier.padding(vertical = 4.dp)) {
                    Text(it0.str("question").ifBlank { qid }, maxLines = 5, overflow = TextOverflow.Ellipsis, fontWeight = FontWeight.Bold)
                    Muted("$ex · ${it0.optInt("reports")} reports" + (it0.strOrNull("status")?.let { s -> " · $s" } ?: "") + (if (it0.str("source") == "ai") " · AI written" else ""))
                    it0.strOrNull("reasons")?.let { Muted("Reasons: $it", maxLines = 3) }
                    it0.optJSONArray("correctAnswer")?.let { Muted("Marked correct: " + it.strings().joinToString(", ")) }
                    Row(Modifier.padding(top = 4.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        TextButton({ review("keep", "Question kept") }, Modifier.heightIn(min = 48.dp)) { Text("Keep") }
                        TextButton({ ask = Ask("Hide this question?", "It is removed from rounds for everyone.", "Hide question") { review("hide", "Question hidden") } },
                            Modifier.heightIn(min = 48.dp)) { Text("Hide", color = Bad, fontWeight = FontWeight.Bold) }
                        if (it0.str("source") == "ai") TextButton({ ask = Ask("Delete this question?", "AI questions are deleted for good, with their reports.", "Delete") { review("delete", "Question deleted") } },
                            Modifier.heightIn(min = 48.dp)) { Text("Delete", color = Bad, fontWeight = FontWeight.Bold) }
                    }
                }
            }
        }
    }
    AskHost(ask) { ask = null }
}

// ---------- Broadcast ----------
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun BroadcastTab() {
    val scope = rememberCoroutineScope()
    val toast = LocalToast.current
    var title by rememberSaveable { mutableStateOf("") }
    var body by rememberSaveable { mutableStateOf("") }
    var everyone by rememberSaveable { mutableStateOf(true) }
    var picked by remember { mutableStateOf(linkedMapOf<String, String>()) }
    var q by remember { mutableStateOf("") }
    var applied by remember { mutableStateOf("") }
    var ask by remember { mutableStateOf<Ask?>(null) }
    var busy by remember { mutableStateOf(false) }
    LaunchedEffect(q) { if (q != applied) { delay(350); applied = q } }
    val found = rememberRes(applied) { adminGet("/api/admin/users?q=${Uri.encode(applied)}&limit=20&offset=0") }
    val ready = title.isNotBlank() && body.isNotBlank() && (everyone || picked.isNotEmpty())

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 8.dp)) {
        Muted("Sends a message to the in-app inbox. People see it under Me, Inbox.")
        OutlinedTextField(title, { title = it.take(80) }, Modifier.padding(top = 8.dp).fillMaxWidth(), singleLine = true, label = { Text("Title") }, supportingText = { Text("${title.length}/80") })
        OutlinedTextField(body, { body = it.take(500) }, Modifier.fillMaxWidth().heightIn(min = 120.dp), label = { Text("Message") }, supportingText = { Text("${body.length}/500") })
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(vertical = 4.dp)) {
            FilterChip(everyone, { everyone = true }, { Text("Everyone") }, Modifier.heightIn(min = 48.dp))
            FilterChip(!everyone, { everyone = false }, { Text("Selected users") }, Modifier.heightIn(min = 48.dp))
        }
        if (!everyone) {
            if (picked.isNotEmpty()) FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                picked.forEach { (id, n) -> InputChip(true, { picked = LinkedHashMap(picked).also { it.remove(id) } }, { Text(n) }, Modifier.heightIn(min = 48.dp),
                    trailingIcon = { Icon(Icons.Rounded.Close, "Remove $n") }) }
            }
            SearchField(q, { q = it }, "Find users", Modifier.padding(top = 4.dp))
            found.data?.arr("users")?.forEach { u ->
                val id = u.str("id"); val on = id in picked
                Row(Modifier.fillMaxWidth().heightIn(min = 48.dp).clickable(role = androidx.compose.ui.semantics.Role.Checkbox) {
                    picked = LinkedHashMap(picked).also { if (on) it.remove(id) else it[id] = u.str("name") }
                }, verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(on, null); Spacer(Modifier.width(8.dp)); Text(u.str("name"), Modifier.weight(1f)); if (u.optBoolean("disabled")) Muted("disabled")
                }
            }
            if (found.missing) NeedsServer()
        }
        SectionTitle("Preview")
        Panel {
            Row(verticalAlignment = Alignment.Top) {
                Icon(Icons.Rounded.Notifications, null, tint = MaterialTheme.colorScheme.primary); Spacer(Modifier.width(10.dp))
                Column {
                    Text(title.ifBlank { "Title" }, fontWeight = FontWeight.ExtraBold, color = if (title.isBlank()) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.onSurface)
                    Text(body.ifBlank { "Your message appears here." }, color = if (body.isBlank()) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.onSurface)
                    Muted("just now")
                }
            }
        }
        Button({
            val who = if (everyone) "every user" else "${picked.size} user" + if (picked.size == 1) "" else "s"
            ask = Ask("Send to $who?", "This cannot be unsent.", "Send") {
                busy = true
                val b = JSONObject().put("title", title.trim()).put("body", body.trim())
                if (!everyone) b.put("userIds", JSONArray(picked.keys.toList()))
                scope.launch {
                    adminPost("/api/admin/broadcast", b)
                        .onSuccess { toast("Sent to ${it.optInt("sent")} people"); title = ""; body = ""; picked = linkedMapOf() }
                        .onFailure { toast(errText(it)) }
                    busy = false
                }
            }
        }, Modifier.padding(top = 12.dp).fillMaxWidth().heightIn(min = 52.dp), enabled = ready && !busy) {
            Icon(Icons.AutoMirrored.Rounded.Send, null); Spacer(Modifier.width(8.dp)); Text(if (busy) "Sending..." else "Send message")
        }
        Spacer(Modifier.height(24.dp))
    }
    AskHost(ask) { ask = null }
}

// ---------- System health ----------
@Composable
private fun HealthTab() {
    val r = rememberRes { adminGet("/api/admin/health") }
    ResBox(r) { h ->
        val lat = h.optInt("dbLatencyMs")
        KpiGrid(listOf(Triple("Database latency (ms)", lat, ""), Triple("AI errors today", h.optInt("aiErrors1d"), "")), warnLast = true)
        Panel(Modifier.padding(top = 4.dp)) {
            Text(if (h.optBoolean("ok", true)) "Server is healthy" else "Server reports a problem", fontWeight = FontWeight.ExtraBold, color = if (h.optBoolean("ok", true)) Ok else Bad)
            Muted("Checked ${fullTime(h.optLong("time"))}")
            h.strOrNull("version")?.let { Muted("Version $it") }
            Muted("Nightly job last ran " + fullTime(h.sub("cron").optLong("lastRun")))
        }
        val tables = h.arr("tables")
        if (tables.isNotEmpty()) {
            SectionTitle("Table rows")
            Panel { tables.forEach { t -> Row(Modifier.fillMaxWidth().padding(vertical = 3.dp)) { Text(t.str("name"), Modifier.weight(1f)); Text(num(t.optLong("rows")), fontWeight = FontWeight.Bold) } } }
        }
        SectionTitle("Recent errors")
        val errs = h.arr("errors")
        if (errs.isEmpty()) Panel { Text("No errors in the last 7 days.") }
        errs.forEach { e ->
            Panel(Modifier.padding(vertical = 4.dp)) {
                Text(e.str("path"), fontWeight = FontWeight.Bold, color = Bad)
                Text(e.str("message"), maxLines = 6, overflow = TextOverflow.Ellipsis, fontSize = 13.sp)
                Muted(fullTime(e.optLong("at")))
            }
        }
    }
}

// ---------- Audit log ----------
@Composable
private fun AuditTab() {
    val r = rememberRes { adminGet("/api/admin/audit?limit=100") }
    ResBox(r) { d ->
        val entries = d.arr("entries")
        if (entries.isEmpty()) Panel { Text("No admin actions recorded yet.") }
        entries.forEach { e ->
            Column(Modifier.fillMaxWidth().padding(vertical = 6.dp).semantics(mergeDescendants = true) {}) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(e.str("adminName"), fontWeight = FontWeight.ExtraBold); Spacer(Modifier.width(8.dp)); Tag(e.str("action"))
                }
                e.strOrNull("detail")?.let { Text(it, fontSize = 14.sp) }
                Muted(relTime(e.optLong("at")) + ", " + lkTime(e.optLong("at")))
                HorizontalDivider(Modifier.padding(top = 6.dp))
            }
        }
    }
}
