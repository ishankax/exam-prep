package lk.eudora.exams

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID

// ---------- Models (parsed from the site's JSON API) ----------
data class Level(val level: Int, val xp: Int, val start: Int, val next: Int, val pct: Int)
data class Daily(val score: Int, val total: Int)
data class ExamSummary(
    val id: String, val name: String, val vendor: String, val level: String, val passPct: Int,
    val answered: Int, val accuracy: Int?, val readiness: Int?, val theory: Int, val dueCards: Int,
    val locked: Boolean, val premium: Boolean, val accessEnds: Long?, val daily: Daily?, val examDate: String?, val rounds: Int = 0,
)
data class Overview(val exams: List<ExamSummary>, val streak: Int, val dailyStreak: Int, val level: Level?, val lessonsDone: Int,
    val calendar: Map<String, Int> = emptyMap(), val studyDays: Int = 0, val dailies: Int = 0, val perfectDailies: Int = 0, val lightning: Int = 0)
data class Question(
    val id: String, val domain: String, val type: String, val concept: String?, val question: String,
    val options: LinkedHashMap<String, String>, val correct: List<String>, val rationale: String,
    val why: Map<String, String>, val evidence: String?, val keepOrder: Boolean,
) { val multi get() = correct.size > 1 }
data class Chapter(val id: String, val domain: String, val title: String, val md: String, val simple: String?)
data class Pack(
    val examId: String, val name: String, val vendor: String, val passPct: Int, val domains: Map<String, Double>,
    val mockQuestions: Int, val mockMinutes: Int, val questions: List<Question>, val theory: List<Chapter>, val version: String, val packedAt: Long,
)
data class Card(val id: String, val domain: String?, val front: String, val back: String, val kind: String)
data class User(val id: Int, val name: String, val isAdmin: Boolean)

private fun JSONObject.optIntOrNull(k: String) = if (isNull(k) || !has(k)) null else optInt(k)
private fun JSONObject.optStr(k: String) = if (isNull(k) || !has(k)) null else optString(k)

fun parseOverview(o: JSONObject): Overview {
    val arr = o.optJSONArray("exams") ?: JSONArray()
    val exams = (0 until arr.length()).map { i ->
        val e = arr.getJSONObject(i)
        ExamSummary(
            e.getString("id"), e.getString("name"), e.optString("vendor"), e.optString("level"), e.optInt("passPct", 70),
            e.optInt("answered"), e.optIntOrNull("accuracy"), e.optIntOrNull("readiness"), e.optInt("theory"), e.optInt("dueCards"),
            e.optBoolean("locked"), e.optBoolean("premium"), if (e.isNull("accessEnds")) null else e.optLong("accessEnds").takeIf { it > 0 },
            e.optJSONObject("daily")?.let { Daily(it.optInt("score"), it.optInt("total")) }, e.optStr("examDate"), e.optInt("rounds"),
        )
    }
    val x = o.optJSONObject("xp")
    val cal = o.optJSONObject("calendar") ?: JSONObject()
    val counts = o.optJSONObject("counts") ?: JSONObject()
    return Overview(exams, o.optInt("streak"), o.optInt("dailyStreak"),
        x?.let { Level(it.optInt("level", 1), it.optInt("xp"), it.optInt("start"), it.optInt("next", 100), it.optInt("pct")) }, o.optInt("lessonsDone"),
        cal.keys().asSequence().associateWith { cal.optInt(it) }, o.optJSONArray("studyDays")?.length() ?: 0,
        counts.optInt("dailies"), counts.optInt("perfectDailies"), counts.optInt("lightning"))
}

fun parseQuestion(q: JSONObject, id: String = q.optString("id")): Question {
    val opts = LinkedHashMap<String, String>()
    val oo = q.optJSONObject("options") ?: JSONObject(); oo.keys().asSequence().sorted().forEach { opts[it] = oo.getString(it) }
    val ca = q.optJSONArray("correctAnswer") ?: JSONArray()
    val da = q.optJSONObject("distractorAnalysis") ?: JSONObject()
    return Question(id, q.optString("domain"), q.optString("type"), q.optStr("concept"), q.optString("question"), opts,
        (0 until ca.length()).map { ca.getString(it) }, reflow(q.optString("rationale")), da.keys().asSequence().associateWith { da.getString(it) },
        q.optStr("evidence"), q.optBoolean("keepOrder"))
}
fun Question.toJson(): JSONObject = JSONObject().put("id", id).put("domain", domain).put("type", type).put("concept", concept).put("question", question)
    .put("options", JSONObject(options as Map<*, *>)).put("correctAnswer", JSONArray(correct)).put("rationale", rationale)
    .put("distractorAnalysis", JSONObject(why as Map<*, *>)).put("evidence", evidence).put("keepOrder", keepOrder)

data class HistoryItem(val exam: String, val pct: Int, val total: Int, val mode: String, val ts: Long)
data class Saved(val exam: String, val q: Question, val ts: Long, val server: Boolean)
data class InboxItem(val id: Long, val title: String, val body: String, val url: String?, val createdAt: Long, val read: Boolean)
data class LeaderRow(val rank: Int, val name: String, val xp: Int, val me: Boolean)

fun parsePack(o: JSONObject): Pack {
    val e = o.getJSONObject("exam")
    val qs = o.getJSONArray("questions")
    val questions = (0 until qs.length()).map { i -> parseQuestion(qs.getJSONObject(i)) }
    val th = o.optJSONArray("theory") ?: JSONArray()
    val theory = (0 until th.length()).map { i -> th.getJSONObject(i).let { Chapter(it.getString("id"), it.optString("domain"), it.optString("title"), it.optString("md"), it.optStr("simple")) } }
    val doms = e.optJSONObject("domains") ?: JSONObject()
    return Pack(e.getString("id"), e.getString("name"), e.optString("vendor"), e.optInt("passPct", 70), doms.keys().asSequence().associateWith { doms.getDouble(it) },
        e.optInt("mockQuestions", 60), e.optInt("mockMinutes", 90), questions, theory, o.optString("version"), o.optLong("packedAt"))
}

class ApiError(val status: Int, message: String) : Exception(message)

// ---------- HTTP client (session cookie kept in app-private preferences) ----------
object Api {
    const val SITE = "https://exams.eudora.lk"
    private lateinit var ctx: Context
    fun init(c: Context) { ctx = c.applicationContext }
    private val prefs get() = ctx.getSharedPreferences("session", Context.MODE_PRIVATE)
    var cookie: String?
        get() = prefs.getString("sid", null)
        set(v) { prefs.edit().putString("sid", v).apply() }

    fun online(): Boolean {
        val cm = ctx.getSystemService(ConnectivityManager::class.java) ?: return true
        val caps = cm.getNetworkCapabilities(cm.activeNetwork) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
    }

    suspend fun call(path: String, body: JSONObject? = null): String = withContext(Dispatchers.IO) {
        val c = URL(SITE + path).openConnection() as HttpURLConnection
        c.connectTimeout = 15_000; c.readTimeout = 60_000
        c.setRequestProperty("User-Agent", "EudoraExamsApp/${BuildConfig.VERSION_NAME} (Android)")
        cookie?.let { c.setRequestProperty("Cookie", it) }
        if (body != null) {
            c.requestMethod = "POST"; c.doOutput = true
            c.setRequestProperty("Content-Type", "application/json")
            c.outputStream.use { it.write(body.toString().toByteArray()) }
        }
        val code = c.responseCode
        c.headerFields["Set-Cookie"]?.firstOrNull { it.startsWith("sid=") }?.let { cookie = it.substringBefore(';').takeIf { v -> v.length > 4 } }
        val text = (if (code in 200..299) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
        if (code !in 200..299) throw ApiError(code, runCatching { JSONObject(text).optString("error") }.getOrNull()?.takeIf { it.isNotBlank() } ?: "Error $code")
        text
    }
    suspend fun obj(path: String, body: JSONObject? = null) = JSONObject(call(path, body))
}

// ---------- Offline store: exam packs, overview cache, queued answers and card reviews ----------
class Store(ctx: Context) {
    private val dir = File(ctx.filesDir, "offline").apply { mkdirs() }
    private val packs = File(dir, "packs").apply { mkdirs() }
    private fun f(name: String) = File(dir, name)
    @Synchronized private fun readArr(name: String) = runCatching { JSONArray(f(name).readText()) }.getOrDefault(JSONArray())
    @Synchronized private fun writeArr(name: String, a: JSONArray) = f(name).writeText(a.toString())

    fun saveOverview(json: String) = f("overview.json").writeText(json)
    fun overview(): Overview? = runCatching { parseOverview(JSONObject(f("overview.json").readText())) }.getOrNull()
    fun saveUser(u: User?) { if (u == null) f("user.json").delete() else f("user.json").writeText(JSONObject().put("id", u.id).put("name", u.name).put("isAdmin", u.isAdmin).toString()) }
    fun user(): User? = runCatching { JSONObject(f("user.json").readText()).let { User(it.getInt("id"), it.getString("name"), it.optBoolean("isAdmin")) } }.getOrNull()

    fun savePack(examId: String, json: String) = File(packs, "$examId.json").writeText(json)
    fun pack(examId: String): Pack? = runCatching { parsePack(JSONObject(File(packs, "$examId.json").readText())) }.getOrNull()
    fun hasPack(examId: String) = File(packs, "$examId.json").exists()
    fun packSize(examId: String) = File(packs, "$examId.json").length()
    fun deletePack(examId: String) = File(packs, "$examId.json").delete()
    fun packIds() = packs.listFiles()?.map { it.nameWithoutExtension }.orEmpty()

    // Offline answers wait here until /api/offline/answers accepts them (ids make re-sends safe).
    fun queueAnswer(exam: String, questionId: String, answer: List<String>) {
        val a = readArr("pending.json")
        a.put(JSONObject().put("id", UUID.randomUUID().toString()).put("exam", exam).put("questionId", questionId).put("answer", JSONArray(answer)).put("ts", System.currentTimeMillis()))
        writeArr("pending.json", a)
    }
    fun pending() = readArr("pending.json")
    @Synchronized fun dropPending(ids: Set<String>) { val a = readArr("pending.json"); val keep = JSONArray(); for (i in 0 until a.length()) if (a.getJSONObject(i).optString("id") !in ids) keep.put(a.get(i)); writeArr("pending.json", keep) }

    fun queueReview(exam: String, cardId: String, knew: Boolean) { val a = readArr("reviews.json"); a.put(JSONObject().put("exam", exam).put("cardId", cardId).put("knew", knew)); writeArr("reviews.json", a) }
    fun reviews() = readArr("reviews.json")
    fun clearReviews() = writeArr("reviews.json", JSONArray())
    fun saveCards(exam: String, json: String) = f("cards-$exam.json").writeText(json)
    fun dropCard(exam: String, id: String) = runCatching {
        val o = JSONObject(f("cards-$exam.json").readText()); val a = o.getJSONArray("cards"); val keep = JSONArray()
        for (i in 0 until a.length()) if (a.getJSONObject(i).optString("id") != id) keep.put(a.get(i))
        f("cards-$exam.json").writeText(o.put("cards", keep).toString())
    }
    fun cards(exam: String): List<Card> = runCatching {
        val a = JSONObject(f("cards-$exam.json").readText()).getJSONArray("cards")
        (0 until a.length()).map { a.getJSONObject(it).let { c -> Card(c.getString("id"), c.optStr("domain"), reflow(c.getString("front")).replace(PRACTICE_TAG, ""), reflow(c.getString("back")), c.optString("kind")) } }
    }.getOrDefault(emptyList())

    // Local record of wrong answers (for "Retry my mistakes" offline).
    fun markResult(exam: String, qid: String, ok: Boolean) {
        val o = runCatching { JSONObject(f("wrong-$exam.json").readText()) }.getOrDefault(JSONObject())
        if (ok) o.remove(qid) else o.put(qid, System.currentTimeMillis())
        f("wrong-$exam.json").writeText(o.toString())
    }
    fun wrongIds(exam: String): Set<String> = runCatching { JSONObject(f("wrong-$exam.json").readText()).keys().asSequence().toSet() }.getOrDefault(emptySet())

    // Finished rounds on this device (score chart, achievements).
    fun addHistory(h: HistoryItem) { val a = readArr("history.json"); a.put(JSONObject().put("exam", h.exam).put("pct", h.pct).put("total", h.total).put("mode", h.mode).put("ts", h.ts))
        val keep = JSONArray(); for (i in maxOf(0, a.length() - 500) until a.length()) keep.put(a.get(i)); writeArr("history.json", keep) }
    fun history(): List<HistoryItem> = readArr("history.json").let { a -> (0 until a.length()).map { a.getJSONObject(it).let { o -> HistoryItem(o.optString("exam"), o.optInt("pct"), o.optInt("total"), o.optString("mode"), o.optLong("ts")) } } }

    // Questions saved in the app (full question kept, so the Saved list works offline).
    fun saved(): List<Saved> = readArr("saved.json").let { a -> (0 until a.length()).mapNotNull { runCatching { a.getJSONObject(it).let { o -> Saved(o.getString("exam"), parseQuestion(o.getJSONObject("q")), o.optLong("ts"), false) } }.getOrNull() } }
    @Synchronized fun setSaved(exam: String, q: Question, on: Boolean) {
        val a = readArr("saved.json"); val keep = JSONArray()
        for (i in 0 until a.length()) if (a.getJSONObject(i).optJSONObject("q")?.optString("id") != q.id) keep.put(a.get(i))
        if (on) keep.put(JSONObject().put("exam", exam).put("q", q.toJson()).put("ts", System.currentTimeMillis()))
        writeArr("saved.json", keep)
    }

    fun clearAll() { dir.deleteRecursively(); dir.mkdirs(); packs.mkdirs() }
}

// PDF-imported explanations keep the PDF's line breaks mid-sentence; join those, keep paragraphs and list items.
private val MID_BREAK = Regex("(?<=[^.:!?\\n])\\n(?!\\n|[A-F][.)] |[-•*] |\\d+[.)] )")
fun reflow(s: String) = s.replace("\r", "").replace(MID_BREAK, " ")
// Missed practice-set questions become cards titled "[Practice set question N] ..."; the number means nothing to users.
private val PRACTICE_TAG = Regex("^\\[Practice set question \\d+] ")
