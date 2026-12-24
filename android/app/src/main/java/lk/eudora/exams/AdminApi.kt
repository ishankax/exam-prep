package lk.eudora.exams

import androidx.compose.runtime.*
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

// ---------- Admin console: data helpers (the screens are in Admin.kt) ----------
// The HTTP calls go through Api (session cookie), exactly like the rest of the app. Never log request bodies: they hold PINs and key codes.

internal fun JSONObject.str(k: String): String = if (isNull(k)) "" else optString(k)
internal fun JSONObject.strOrNull(k: String): String? = if (isNull(k) || !has(k)) null else optString(k).takeIf { it.isNotBlank() }
internal fun JSONObject.arr(k: String): List<JSONObject> = optJSONArray(k).objects()
internal fun JSONArray?.objects(): List<JSONObject> = if (this == null) emptyList() else (0 until length()).mapNotNull { optJSONObject(it) }
internal fun JSONArray?.strings(): List<String> = if (this == null) emptyList() else (0 until length()).map { optString(it) }
internal fun JSONObject.sub(k: String): JSONObject = optJSONObject(k) ?: JSONObject()

/** accuracy7d may arrive as 0..1 or 0..100; show a percentage either way. */
internal fun pctOf(v: Double): Int = (if (v in 0.0..1.0) v * 100 else v).let { Math.round(it).toInt() }

// ---------- Times: relative plus Sri Lanka time ----------
private val LK = ZoneId.of("Asia/Colombo")
private val LK_FMT = DateTimeFormatter.ofPattern("d MMM, HH:mm", Locale.ENGLISH).withZone(LK)
private val LK_DAY = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH).withZone(LK)

/** Admin routes mix units: the new monitoring API uses unix seconds, the older key/grant routes use milliseconds. */
internal fun toSec(t: Long): Long = if (t > 100_000_000_000L) t / 1000 else t
internal fun relTime(t: Long, nowSec: Long = System.currentTimeMillis() / 1000): String {
    if (t <= 0) return "never"
    val d = nowSec - toSec(t)
    return when {
        d < -60 -> "in " + span(-d)
        d < 45 -> "just now"
        else -> span(d) + " ago"
    }
}
private fun span(s: Long) = when {
    s < 3600 -> "${maxOf(1, s / 60)} min"
    s < 86400 -> "${s / 3600} h"
    s < 86400 * 60 -> "${s / 86400} d"
    else -> "${s / (86400 * 30)} mo"
}
internal fun lkTime(t: Long): String = if (t <= 0) "-" else LK_FMT.format(Instant.ofEpochSecond(toSec(t))) + " (Sri Lanka)"
internal fun lkDay(t: Long): String = if (t <= 0) "-" else LK_DAY.format(Instant.ofEpochSecond(toSec(t)))
internal fun fullTime(t: Long): String = if (t <= 0) "never" else relTime(t) + ", " + lkTime(t)

internal fun num(n: Number): String = String.format(Locale.US, "%,d", n.toLong())

// ---------- Calls ----------
internal fun errText(e: Throwable): String = when {
    e is ApiError && e.status == 404 -> "Needs the latest server."
    e is ApiError && e.status == 403 -> "Admins only."
    e is ApiError -> e.message ?: "Error ${e.status}"
    else -> "Could not reach the server."
}

internal suspend fun adminPost(path: String, body: JSONObject): kotlin.Result<JSONObject> =
    try { kotlin.Result.success(Api.obj(path, body)) } catch (e: CancellationException) { throw e } catch (e: Exception) { kotlin.Result.failure(e) }

internal suspend fun adminGet(path: String): JSONObject = Api.obj(path)

/** One loadable server result: data, loading flag, error text, and a "404 = server not updated yet" flag. */
internal class Res<T>(private val scope: CoroutineScope, private val fetch: suspend () -> T) {
    var data by mutableStateOf<T?>(null); private set
    var loading by mutableStateOf(false); private set
    var error by mutableStateOf<String?>(null); private set
    var missing by mutableStateOf(false); private set

    /** [silent] refreshes in the background without the pull indicator (auto-refresh). */
    fun reload(silent: Boolean = false) {
        scope.launch {
            if (!silent) loading = true
            try { data = fetch(); error = null; missing = false }
            catch (e: CancellationException) { throw e }
            catch (e: ApiError) { if (e.status == 404) missing = true else error = errText(e) }
            catch (e: Exception) { error = errText(e) }
            loading = false
        }
    }
}

@Composable
internal fun <T> rememberRes(key: Any? = null, fetch: suspend () -> T): Res<T> {
    val scope = rememberCoroutineScope()
    val r = remember(key) { Res(scope, fetch) }
    LaunchedEffect(r) { r.reload() }
    return r
}

internal data class ExamInfo(val id: String, val name: String, val premium: Boolean)
internal fun parseExams(o: JSONObject): List<ExamInfo> = o.arr("exams").map { ExamInfo(it.str("id"), it.str("name").ifBlank { it.str("id") }, it.optBoolean("premium")) }
