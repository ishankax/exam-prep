package lk.eudora.exams

import android.app.Application
import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

class AppViewModel(app: Application) : AndroidViewModel(app) {
    val store = Store(app)
    val f = Feat(app, viewModelScope) // study tools kept in the account or on this phone (Feat.kt)
    private val prefs = app.getSharedPreferences("settings", Context.MODE_PRIVATE)

    var user by mutableStateOf(store.user())
    var overview by mutableStateOf(store.overview())
    var online by mutableStateOf(true)
    var syncing by mutableStateOf(false)
    private var syncStarted = 0L
    var message by mutableStateOf<String?>(null)
    var pendingCount by mutableStateOf(store.pending().length())
    val downloading = mutableStateMapOf<String, Boolean>()
    val packVersion = mutableStateMapOf<String, Long>() // bumps when a pack changes, so screens reload it

    // Settings
    var themeMode by mutableStateOf(prefs.getString("theme", "system")!!)   // system, light, dark
    var dynamicColor by mutableStateOf(prefs.getBoolean("dynamic", false))
    var learnMode by mutableStateOf(prefs.getBoolean("learn", true))
    var haptics by mutableStateOf(prefs.getBoolean("haptics", true))
    var sound by mutableStateOf(prefs.getBoolean("sound", false))
    var palette by mutableStateOf(prefs.getString("palette", "indigo")!!)
    var textScale by mutableStateOf(prefs.getFloat("textScale", 1f))
    var onboarded by mutableStateOf(prefs.getBoolean("onboarded", false))
    fun setSetting(key: String, v: Any) {
        prefs.edit().apply { when (v) { is Boolean -> putBoolean(key, v); is String -> putString(key, v); is Float -> putFloat(key, v) } }.apply()
        when (key) { "theme" -> themeMode = v as String; "dynamic" -> dynamicColor = v as Boolean; "learn" -> learnMode = v as Boolean; "haptics" -> haptics = v as Boolean
            "sound" -> sound = v as Boolean; "palette" -> palette = v as String; "textScale" -> textScale = v as Float; "onboarded" -> onboarded = v as Boolean }
    }

    // Last exam and chapter used (app shortcuts: Quick round, Flashcards, Continue theory).
    var lastExam: String?
        get() = prefs.getString("lastExam", null)?.takeIf { store.hasPack(it) } ?: store.packIds().firstOrNull()
        set(v) { prefs.edit().putString("lastExam", v).apply() }
    fun lastChapter(exam: String): String? = prefs.getString("lastChapter-$exam", null)
    fun setLastChapter(exam: String, ch: String) = prefs.edit().putString("lastChapter-$exam", ch).putString("lastExam", exam).apply()
    fun scrollPos(key: String) = prefs.getInt("scroll-$key", 0) to prefs.getInt("scrollOff-$key", 0)
    fun saveScroll(key: String, index: Int, off: Int) = prefs.edit().putInt("scroll-$key", index).putInt("scrollOff-$key", off).apply()
    var shortcut by mutableStateOf<String?>(null) // set by MainActivity from a launcher shortcut
    fun badgesSeen(): Set<String> = prefs.getStringSet("badgesSeen", emptySet())!!
    fun markBadgesSeen(ids: Set<String>) = prefs.edit().putStringSet("badgesSeen", ids).apply()

    // Parsed packs are cached; parsing a 4 MB pack on the main thread would stutter.
    private val packCache = HashMap<String, Pair<Long?, Pack?>>()
    suspend fun packOf(id: String): Pack? = withContext(Dispatchers.IO) {
        val v = packVersion[id]
        synchronized(packCache) { packCache[id]?.takeIf { it.first == v }?.second } ?: store.pack(id).also { p -> synchronized(packCache) { packCache[id] = v to p } }
    }

    // Recently seen questions per exam, so new rounds prefer unseen ones.
    fun recent(exam: String): Set<String> = prefs.getStringSet("recent-$exam", emptySet())!!
    private fun addRecent(exam: String, ids: List<String>) = prefs.edit().putStringSet("recent-$exam", (ids + recent(exam)).take(400).toSet()).apply()

    var refreshing by mutableStateOf(false)
    var unread by mutableStateOf(0)
    var history by mutableStateOf(store.history())
    var saved by mutableStateOf(store.saved())
    var serverSaved by mutableStateOf<List<Saved>>(emptyList())

    init { refresh() }

    fun refresh() = viewModelScope.launch {
        online = Api.online()
        if (user == null || !online) return@launch
        refreshing = true
        runCatching { unread = Api.obj("/api/inbox?unread=1").optInt("unread") }
        f.loadMe()
        runCatching {
            sync()
            val json = Api.call("/api/exams")
            store.saveOverview(json); overview = parseOverview(JSONObject(json))
            // Keep due flashcards of downloaded exams fresh so they work offline.
            for (id in store.packIds()) runCatching { store.saveCards(id, Api.call("/api/cards?exam=$id")) }
        }.onFailure { if (it is ApiError && it.status == 401) signedOut() }
        refreshing = false
    }

    fun login(name: String, pin: String, create: Boolean, onDone: (String?) -> Unit) = viewModelScope.launch {
        runCatching {
            val o = Api.obj("/api/login", JSONObject().put("name", name.trim()).put("pin", pin).put("create", create))
            val u = o.getJSONObject("user"); User(u.getInt("id"), u.getString("name"), u.optBoolean("isAdmin"))
        }.onSuccess { user = it; store.saveUser(it); refresh(); onDone(null) }.onFailure { onDone(it.message ?: "Could not sign in") }
    }

    fun logout() = viewModelScope.launch {
        runCatching { Api.call("/api/logout", JSONObject()) }
        signedOut()
    }
    private fun signedOut() { f.clear(); Api.cookie = null; store.saveUser(null); store.clearAll(); user = null; overview = null; pendingCount = 0 }

    fun download(examId: String) = viewModelScope.launch {
        downloading[examId] = true
        runCatching { store.savePack(examId, Api.call("/api/offline/pack?exam=$examId")); runCatching { store.saveCards(examId, Api.call("/api/cards?exam=$examId")) } }
            .onSuccess { packVersion[examId] = System.currentTimeMillis(); message = "Saved for offline use" }
            .onFailure { message = it.message ?: "Download failed" }
        downloading.remove(examId)
    }
    fun deletePack(examId: String) { store.deletePack(examId); packVersion[examId] = System.currentTimeMillis() }

    // Send queued offline answers and card reviews; safe to call any time.
    suspend fun sync() {
        // A request cut off by a network change can hang; after 90 s a new sync may start (sent ids are idempotent).
        if (syncing && System.currentTimeMillis() - syncStarted < 90_000 || !Api.online()) return
        syncing = true; syncStarted = System.currentTimeMillis()
        try {
            while (true) {
                val p = store.pending(); if (p.length() == 0) break
                val batch = JSONArray(); for (i in 0 until minOf(200, p.length())) batch.put(p.get(i))
                Api.obj("/api/offline/answers", JSONObject().put("items", batch))
                store.dropPending((0 until batch.length()).map { batch.getJSONObject(it).optString("id") }.toSet())
            }
            val r = store.reviews()
            for (i in 0 until r.length()) runCatching { Api.call("/api/cards/review", r.getJSONObject(i)) }
            store.clearReviews()
        } catch (_: Exception) { } finally { syncing = false; pendingCount = store.pending().length() }
    }
    fun syncNow() = viewModelScope.launch { sync(); refresh() }

    // ---------- Rounds ----------
    var round by mutableStateOf<Round?>(null)
    var lastResult by mutableStateOf<Result?>(null)
    fun startRound(examId: String, mode: Mode, domain: String? = null): String? {
        val pack = store.pack(examId) ?: return "Download this exam first (it then works offline)."
        val savedIds = (saved + serverSaved).filter { it.exam == examId }.map { it.q.id }.toSet()
        val r = Logic.build(pack, mode, store.wrongIds(examId), recent(examId), domain, learn = learnMode, saved = savedIds)
            ?: return when (mode) { Mode.MISTAKES -> "No mistakes to retry. Nice work!"; Mode.SAVED -> "Save questions in a round first (bookmark icon)."; else -> "No questions for that yet." }
        round = r; lastResult = null; lastExam = examId
        return null
    }
    fun finishRound(answers: Map<String, List<String>>, seconds: Int, conf: Map<String, String> = emptyMap(), ms: Map<String, Long> = emptyMap()) {
        val r = round ?: return
        val res = Logic.grade(r, answers, seconds)
        for (rq in r.questions) {
            val mine = answers[rq.q.id].orEmpty()
            store.queueAnswer(r.examId, rq.q.id, mine)
            store.markResult(r.examId, rq.q.id, Logic.isRight(rq.q, mine))
        }
        addRecent(r.examId, r.questions.map { it.q.id })
        store.addHistory(HistoryItem(r.examId, res.pct, res.total, r.mode.name, System.currentTimeMillis())); history = store.history()
        pendingCount = store.pending().length()
        lastResult = res
        f.recordRound(r, res, conf, ms)
        viewModelScope.launch { sync(); refresh() }
    }

    // ---------- Flashcards (cached for offline; reviews queue when offline) ----------
    suspend fun loadCards(examId: String): List<Card> {
        if (Api.online()) runCatching { store.saveCards(examId, Api.call("/api/cards?exam=$examId")) }
        return store.cards(examId)
    }
    fun review(examId: String, cardId: String, knew: Boolean) = viewModelScope.launch {
        if (Api.online()) runCatching { Api.call("/api/cards/review", JSONObject().put("exam", examId).put("cardId", cardId).put("knew", knew)) }
            .onFailure { store.queueReview(examId, cardId, knew) }
        else store.queueReview(examId, cardId, knew)
        store.dropCard(examId, cardId) // reviewed: not due again until the server says so
    }

    // ---------- Saved questions: kept in the app; the website's saved list is shown too and can be removed from here ----------
    fun isSaved(qid: String) = saved.any { it.q.id == qid } || serverSaved.any { it.q.id == qid }
    fun toggleSaved(exam: String, q: Question) {
        val on = !isSaved(q.id)
        store.setSaved(exam, q, on); saved = store.saved()
        if (!on && serverSaved.any { it.q.id == q.id }) { serverSaved = serverSaved.filter { it.q.id != q.id }
            viewModelScope.launch { runCatching { Api.call("/api/bookmarks", JSONObject().put("questionId", q.id).put("action", "remove")) } } }
        message = if (on) "Saved" else "Removed from saved"
    }
    fun loadServerSaved() = viewModelScope.launch {
        if (!Api.online()) return@launch
        runCatching {
            val a = Api.obj("/api/bookmarks").getJSONArray("bookmarks")
            serverSaved = (0 until a.length()).map { a.getJSONObject(it) }.map { o -> Saved(o.getString("exam"), parseQuestion(o.getJSONObject("data"), o.getString("id")), o.optLong("created_at"), true) }
        }
    }

    // ---------- Online-only screens (inbox, leaderboard, access keys) ----------
    suspend fun inbox(): List<InboxItem> {
        val o = Api.obj("/api/inbox"); unread = o.optInt("unread")
        val a = o.getJSONArray("items")
        return (0 until a.length()).map { a.getJSONObject(it) }.map { InboxItem(it.getLong("id"), it.optString("title"), it.optString("body"), it.optString("url").ifBlank { null }, it.optLong("created_at"), !it.isNull("read_at")) }
    }
    suspend fun markRead(id: Long?) { Api.call("/api/inbox/read", JSONObject().apply { if (id != null) put("id", id) }); runCatching { unread = Api.obj("/api/inbox?unread=1").optInt("unread") } }
    suspend fun leaderboard(): Pair<List<LeaderRow>, LeaderRow?> {
        val o = Api.obj("/api/leaderboard"); val a = o.getJSONArray("rows")
        val rows = (0 until a.length()).map { a.getJSONObject(it) }.map { LeaderRow(it.optInt("rank"), it.optString("name"), it.optInt("xp"), it.optBoolean("me")) }
        val me = o.optJSONObject("me")?.let { m -> if (m.isNull("rank")) null else LeaderRow(m.optInt("rank"), user?.name ?: "", m.optInt("xp"), true) }
        return rows to me
    }
    // Returns the unlocked exam names, or throws ApiError with the server's message.
    suspend fun redeem(code: String): List<String> {
        val o = Api.obj("/api/redeem", JSONObject().put("code", code))
        val g = o.optJSONArray("granted") ?: JSONArray()
        refresh()
        return (0 until g.length()).map { g.getJSONObject(it).optString("name") }
    }

    // ---------- Focus timer (25 min focus / 5 min break); state lives here so it survives leaving the screen ----------
    var focusBreak by mutableStateOf(false)
    var focusEndsAt by mutableStateOf<Long?>(null)
    var focusLeftMs by mutableStateOf(25 * 60_000L)
    fun focusTotal() = if (focusBreak) 5 * 60_000L else 25 * 60_000L
    fun focusStart() { focusEndsAt = System.currentTimeMillis() + focusLeftMs }
    fun focusPause() { focusEndsAt?.let { focusLeftMs = (it - System.currentTimeMillis()).coerceAtLeast(0) }; focusEndsAt = null }
    fun focusReset(toBreak: Boolean = focusBreak) { focusBreak = toBreak; focusEndsAt = null; focusLeftMs = focusTotal() }
}
