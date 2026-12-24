package lk.eudora.exams

import android.app.Application
import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.time.temporal.ChronoUnit

// Feature state that the website keeps in localStorage or in the account (/api/settings, /api/me).
// Kept apart from AppViewModel so the older files stay small. No tokens are stored or logged here.
data class Mistake(val id: String, val exam: String, val examName: String, val domain: String, val q: String, val right: List<String>, val your: List<String>, val why: String, val at: Long)
class RoundMeta(val conf: Map<String, String>, val ms: Map<String, Long>, val order: List<String>, val exam: String)

class Feat(private val app: Application, private val scope: CoroutineScope) {
    private val sp = app.getSharedPreferences("feat", Context.MODE_PRIVATE)

    // ----- Account settings (synced through /api/settings) -----
    var avatar by mutableStateOf(sp.getString("avatar", null))
    var hideBoard by mutableStateOf(sp.getBoolean("hideBoard", false))
    fun loadMe() = scope.launch {
        runCatching {
            val u = Api.obj("/api/me").optJSONObject("user") ?: return@runCatching
            avatar = if (u.isNull("avatar")) null else u.optString("avatar").ifBlank { null }
            hideBoard = u.optBoolean("hideLeaderboard")
            sp.edit().putString("avatar", avatar).putBoolean("hideBoard", hideBoard).apply()
        }
    }
    suspend fun saveAvatar(v: String) { Api.call("/api/settings", JSONObject().put("avatar", v)); avatar = v; sp.edit().putString("avatar", v).apply() }
    suspend fun saveHide(on: Boolean) { Api.call("/api/settings", JSONObject().put("hideLeaderboard", on)); hideBoard = on; sp.edit().putBoolean("hideBoard", on).apply() }

    // ----- Mistake journal (same rules as the website: a miss leaves when answered right in a later round) -----
    var journal by mutableStateOf(readJournal())
    private fun readJournal(): List<Mistake> = runCatching {
        val a = JSONArray(sp.getString("mistakes", "[]"))
        (0 until a.length()).map { a.getJSONObject(it) }.map { o ->
            fun list(k: String) = o.optJSONArray(k)?.let { x -> (0 until x.length()).map { x.getString(it) } }.orEmpty()
            Mistake(o.getString("id"), o.optString("exam"), o.optString("examName"), o.optString("domain"), o.optString("q"), list("right"), list("your"), o.optString("why"), o.optLong("at"))
        }
    }.getOrDefault(emptyList())
    private fun saveJournal(l: List<Mistake>) {
        val keep = l.take(200); journal = keep
        val a = JSONArray(); keep.forEach { m -> a.put(JSONObject().put("id", m.id).put("exam", m.exam).put("examName", m.examName).put("domain", m.domain).put("q", m.q)
            .put("right", JSONArray(m.right)).put("your", JSONArray(m.your)).put("why", m.why).put("at", m.at)) }
        sp.edit().putString("mistakes", a.toString()).apply()
    }
    fun gotIt(id: String) = saveJournal(journal.filter { it.id != id })

    // ----- Per-round meta: confidence, time per question -----
    var lastMeta: RoundMeta? = null

    fun recordRound(r: Round, res: Result, conf: Map<String, String>, ms: Map<String, Long>) {
        val missedIds = res.missed.map { it.first.q.id }.toSet()
        val inRound = r.questions.map { it.q.id }.toSet()
        var log = journal.filter { !(it.id in inRound && it.id !in missedIds) }
        for ((rq, mine) in res.missed) {
            val q = rq.q
            fun opt(keys: List<String>) = keys.map { k -> "${Logic.letter(rq.order.indexOf(k).coerceAtLeast(0))}. ${q.options[k] ?: ""}" }
            log = log.filter { it.id != q.id }
            log = listOf(Mistake(q.id, r.examId, r.examName, q.domain, q.question, opt(q.correct), opt(mine), q.rationale.take(700), System.currentTimeMillis())) + log
        }
        saveJournal(log)
        // This week's domain tallies (weekly report card) and confidence totals.
        val wk = "wk-${mondayKey()}"
        val w = runCatching { JSONObject(sp.getString(wk, "{}")) }.getOrDefault(JSONObject())
        for (d in res.domains) { val x = w.optJSONArray(d.domain) ?: JSONArray().put(0).put(0); w.put(d.domain, JSONArray().put(x.optInt(0) + d.correct).put(x.optInt(1) + d.total)) }
        val cal = runCatching { JSONObject(sp.getString("calib", "{}")) }.getOrDefault(JSONObject())
        for ((qid, c) in conf) { val x = cal.optJSONArray(c) ?: JSONArray().put(0).put(0); cal.put(c, JSONArray().put(x.optInt(0) + if (qid !in missedIds) 1 else 0).put(x.optInt(1) + 1)) }
        sp.edit().putString(wk, w.toString()).putString("calib", cal.toString()).apply()
        lastMeta = RoundMeta(conf, ms, r.questions.map { it.q.id }, r.examId)
    }
    // Online (server) rounds feed the same journal and tallies.
    fun recordOnline(examId: String, examName: String, res: JSONObject, conf: Map<String, String>) {
        val missed = res.optJSONArray("missed") ?: JSONArray()
        val ids = (0 until missed.length()).map { missed.getJSONObject(it).optString("id") }.toSet()
        var log = journal
        for (i in 0 until missed.length()) {
            val m = missed.getJSONObject(i); val opts = m.optJSONObject("options") ?: JSONObject()
            fun keys(k: String) = m.optJSONArray(k)?.let { x -> (0 until x.length()).map { x.getString(it) } }.orEmpty()
            fun opt(l: List<String>) = l.map { "$it. ${opts.optString(it)}" }
            log = log.filter { it.id != m.optString("id") }
            log = listOf(Mistake(m.optString("id"), examId, examName, m.optString("domain"), m.optString("question"), opt(keys("correctAnswer")), opt(keys("yourAnswer")), m.optString("rationale").take(700), System.currentTimeMillis())) + log
        }
        saveJournal(log)
        val wk = "wk-${mondayKey()}"
        val w = runCatching { JSONObject(sp.getString(wk, "{}")) }.getOrDefault(JSONObject())
        val br = res.optJSONArray("breakdown") ?: JSONArray()
        for (i in 0 until br.length()) { val b = br.getJSONObject(i); val d = b.optString("domain"); val x = w.optJSONArray(d) ?: JSONArray().put(0).put(0); w.put(d, JSONArray().put(x.optInt(0) + b.optInt("correct")).put(x.optInt(1) + b.optInt("total"))) }
        val cal = runCatching { JSONObject(sp.getString("calib", "{}")) }.getOrDefault(JSONObject())
        for ((qid, c) in conf) { val x = cal.optJSONArray(c) ?: JSONArray().put(0).put(0); cal.put(c, JSONArray().put(x.optInt(0) + if (qid !in ids) 1 else 0).put(x.optInt(1) + 1)) }
        sp.edit().putString(wk, w.toString()).putString("calib", cal.toString()).apply()
    }
    fun calib(): Map<String, Pair<Int, Int>> = runCatching { val o = JSONObject(sp.getString("calib", "{}")); o.keys().asSequence().associateWith { k -> o.getJSONArray(k).let { it.optInt(0) to it.optInt(1) } } }.getOrDefault(emptyMap())
    fun week(): Map<String, Pair<Int, Int>> = runCatching { val o = JSONObject(sp.getString("wk-${mondayKey()}", "{}")); o.keys().asSequence().associateWith { k -> o.getJSONArray(k).let { it.optInt(0) to it.optInt(1) } } }.getOrDefault(emptyMap())

    // ----- Study hours (answers per hour of day) -----
    fun hours(): List<Int> = runCatching { val a = JSONArray(sp.getString("hours", "[]")); List(24) { a.optInt(it) } }.getOrDefault(List(24) { 0 })
    fun logHour() {
        val h = hours().toMutableList(); val hr = java.util.Calendar.getInstance().get(java.util.Calendar.HOUR_OF_DAY); h[hr] = h[hr] + 1
        sp.edit().putString("hours", JSONArray(h).toString()).apply()
    }

    // ----- Target score per exam, weekly goal, blitz best -----
    fun target(exam: String, passPct: Int): Int = sp.getInt("target-$exam", listOf(70, 75, 80, 85, 90, 95, 100).firstOrNull { it > passPct } ?: passPct)
    fun setTarget(exam: String, v: Int) = sp.edit().putInt("target-$exam", v).apply()
    var weeklyGoal by mutableStateOf(sp.getInt("weeklyGoal", 0))
    fun setGoal(n: Int) { weeklyGoal = n; sp.edit().putInt("weeklyGoal", n).apply() }
    fun goalCelebrated() = sp.getString("goalDone", "") == mondayKey()
    fun markGoalCelebrated() = sp.edit().putString("goalDone", mondayKey()).apply()
    fun blitzBest(exam: String) = sp.getInt("blitz-best-$exam", 0)
    fun setBlitzBest(exam: String, v: Int) = sp.edit().putInt("blitz-best-$exam", v).apply()
    fun planDoneToday() = sp.getString("planDone", "") == LocalDate.now().toString()
    fun markPlanDone() = sp.edit().putString("planDone", LocalDate.now().toString()).apply()
    fun recapHidden(start: Long) = sp.getLong("recapHidden", 0) == start
    fun hideRecap(start: Long) = sp.edit().putLong("recapHidden", start).apply()

    // ----- Level-up and milestones (first run only records, as on the site) -----
    fun lastLevel() = sp.getInt("level", 0)
    fun setLevel(v: Int) = sp.edit().putInt("level", v).apply()
    fun lastMilestone() = sp.getInt("milestone", 0)
    fun setMilestone(v: Int) = sp.edit().putInt("milestone", v).apply()

    // ----- Highlights in theory (local, per chapter and view) -----
    fun highlights(exam: String, ch: String, mode: String): Set<String> = runCatching { val a = JSONArray(sp.getString("hl-$exam-$ch-$mode", "[]")); (0 until a.length()).map { a.getString(it) }.toSet() }.getOrDefault(emptySet())
    fun setHighlights(exam: String, ch: String, mode: String, s: Set<String>) = sp.edit().putString("hl-$exam-$ch-$mode", JSONArray(s.toList()).toString()).apply()

    // ----- Online round in progress (daily, challenge, harder, material) -----
    var online by mutableStateOf<OnlineRound?>(null)
    var onlineResult by mutableStateOf<JSONObject?>(null)
    var onlineConf: Map<String, String> = emptyMap()

    fun clear() { sp.edit().clear().apply(); avatar = null; hideBoard = false; journal = emptyList(); lastMeta = null; online = null; onlineResult = null; weeklyGoal = 0 }
}

fun mondayKey(): String { val d = LocalDate.now(); return d.minusDays(((d.dayOfWeek.value + 6) % 7).toLong()).toString() }
fun daysUntil(date: String?): Long? = date?.let { runCatching { ChronoUnit.DAYS.between(LocalDate.now(), LocalDate.parse(it.take(10))) }.getOrNull() }
fun streakShields(streak: Int) = minOf(2, streak / 7)
