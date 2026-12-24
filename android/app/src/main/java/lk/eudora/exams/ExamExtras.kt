package lk.eudora.exams

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

// Exam page sections from /api/exams/:id: study plan with exam date, target gauge, journey, radar, "Where next?".
private val NEXT_EXAMS = mapOf("az-900" to listOf("az-104", "ai-901", "dp-900"), "ai-901" to listOf("ai-103", "ai-200"), "dp-900" to listOf("az-104"), "az-104" to listOf("az-305", "az-700", "az-400", "sc-500"),
    "aws-clf-c02" to listOf("aws-saa-c03", "aws-dva-c03", "aws-soa-c03"), "aws-saa-c03" to listOf("aws-dva-c03", "aws-soa-c03"), "aws-dva-c03" to listOf("aws-soa-c03"),
    "cka" to listOf("cks", "ckad"), "ckad" to listOf("cka"), "hcia-cloud-service" to listOf("hcip-cloud-architect", "hccda-cloud-native"), "hcia-datacom" to listOf("hcia-cloud-service"),
    "gcp-ace" to listOf("gcp-pca"), "terraform-004" to listOf("cka", "aws-saa-c03"))

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ExamExtras(vm: AppViewModel, examId: String, passPct: Int, go: (String) -> Unit) {
    var d by remember(examId) { mutableStateOf<JSONObject?>(null) }
    var reload by remember { mutableIntStateOf(0) }
    val scope = rememberCoroutineScope()
    LaunchedEffect(examId, reload, vm.online, vm.overview?.exams?.find { it.id == examId }?.answered) { if (vm.online) runCatching { Api.obj("/api/exams/${java.net.URLEncoder.encode(examId, "UTF-8")}") }.onSuccess { d = it } }
    var picking by remember { mutableStateOf(false) }
    val o = d
    Column {
        // Study plan (exam date -> daily targets)
        val plan = o?.optJSONObject("plan")
        ClayCard {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Rounded.CalendarMonth, null, tint = MaterialTheme.colorScheme.primary); Spacer(Modifier.width(8.dp)); Text("Study plan", Modifier.weight(1f), fontWeight = FontWeight.ExtraBold)
                if (plan != null) Chip("${plan.optInt("daysLeft")} day${if (plan.optInt("daysLeft") == 1) "" else "s"} to exam", if (plan.optInt("daysLeft") <= 7) MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.primaryContainer)
            }
            if (plan != null) {
                val read = o.optJSONArray("chaptersRead")?.length() ?: 0; val total = o.optJSONObject("exam")?.optInt("theory") ?: 0
                Column(Modifier.padding(top = 6.dp)) {
                    if (total > 0) Text("• Theory: $read/$total chapters read" + if (plan.optInt("chaptersPerDay") > 0) " · read ${plan.optInt("chaptersPerDay")} a day" else " · done", fontSize = 14.sp)
                    Text("• Practice: ${plan.optInt("roundsPerDay")} round${if (plan.optInt("roundsPerDay") > 1) "s" else ""} a day", fontSize = 14.sp)
                    Text("• Flashcards: ${plan.optInt("cardsToday")} due today", fontSize = 14.sp)
                    if (plan.optInt("daysLeft") <= 10) Text("• Take a mock exam this week and drill the weak domains it shows.", fontSize = 14.sp)
                }
            } else Text("Set your exam date and get daily targets for theory, practice and flashcards.", Modifier.padding(top = 4.dp), fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Row(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton({ picking = true }, Modifier.heightIn(min = 48.dp), enabled = vm.online) { Icon(Icons.Rounded.Event, null); Spacer(Modifier.width(6.dp)); Text(if (plan != null) "Change date" else "Set exam date") }
                if (plan != null) TextButton({ scope.launch { runCatching { Api.call("/api/plan", JSONObject().put("exam", examId).put("examDate", "")) }.onSuccess { reload++; vm.refresh() }.onFailure { vm.message = it.message ?: "Could not clear." } } }, Modifier.heightIn(min = 48.dp)) { Text("Clear") }
            }
        }
        if (picking) {
            val tomorrow = LocalDate.now().plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli()
            val st = rememberDatePickerState(selectableDates = object : SelectableDates { override fun isSelectableDate(utcTimeMillis: Long) = utcTimeMillis >= tomorrow - 1 && utcTimeMillis < tomorrow + 729L * 86_400_000 })
            DatePickerDialog({ picking = false }, confirmButton = { TextButton({
                val ms = st.selectedDateMillis; picking = false
                if (ms != null) { val day = Instant.ofEpochMilli(ms).atZone(ZoneOffset.UTC).toLocalDate().toString()
                    scope.launch { runCatching { Api.call("/api/plan", JSONObject().put("exam", examId).put("examDate", day)) }.onSuccess { reload++; vm.refresh(); vm.message = "Exam date saved" }.onFailure { vm.message = it.message ?: "Could not save the date." } } }
            }, Modifier.heightIn(min = 48.dp)) { Text("Save") } }, dismissButton = { TextButton({ picking = false }, Modifier.heightIn(min = 48.dp)) { Text("Cancel") } }) { DatePicker(st) }
        }
        val readiness = o?.optJSONObject("readiness")?.optInt("pct") ?: vm.overview?.exams?.find { it.id == examId }?.readiness ?: 0
        val doms = o?.optJSONArray("domains")?.let { a -> (0 until a.length()).map { a.getJSONObject(it) }.map { DomStat(it.optString("domain"), it.optInt("correct"), it.optInt("total")) } }.orEmpty()
        val answered = doms.sumOf { it.total }.takeIf { o != null } ?: (vm.overview?.exams?.find { it.id == examId }?.answered ?: 0)
        val started = answered > 0
        val opts = remember(passPct) { (listOf(passPct) + listOf(70, 75, 80, 85, 90, 95, 100).filter { it > passPct }).distinct() }
        var target by remember(examId) { mutableIntStateOf(vm.f.target(examId, passPct)) }
        TargetGauge(readiness, passPct, started, target, opts) { target = it; vm.f.setTarget(examId, it) }
        if (o != null) {
            val rounds = o.optJSONArray("rounds"); val theory = o.optJSONObject("exam")?.optInt("theory") ?: 0; val read = o.optJSONArray("chaptersRead")?.length() ?: 0
            val mockPassed = (0 until (rounds?.length() ?: 0)).any { rounds!!.getJSONObject(it).let { r -> r.optString("mode") == "mock" && r.optBoolean("passed") } }
            val firstRound = (0 until (rounds?.length() ?: 0)).any { !rounds!!.getJSONObject(it).isNull("pct") }
            val steps = listOfNotNull(JStep("First round", firstRound), if (theory > 0) JStep("All chapters read", read >= theory) else null, JStep("100 answers", answered >= 100), JStep("Readiness $passPct%+", answered > 0 && readiness >= passPct), JStep("Mock exam passed", mockPassed))
            JourneyCard(steps)
            RadarCard(doms, passPct)
        }
        val list = (NEXT_EXAMS[examId] ?: emptyList()).mapNotNull { id -> vm.overview?.exams?.find { it.id == id } }
        if (list.isNotEmpty()) {
            Text("Where next?", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(top = 14.dp))
            list.forEach { e -> ClayCard(onClick = { go(if (e.locked) "redeem" else "exam/${e.id}") }) { Row(verticalAlignment = Alignment.CenterVertically) { Column(Modifier.weight(1f)) { Text(e.name, fontWeight = FontWeight.Bold); Text(if (e.locked) "Needs a key" else if (e.answered > 0) "${e.answered} answered" else "${e.level} · not started", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }; Icon(Icons.Rounded.ChevronRight, null) } } }
        }
    }
}

// ---------- Your own course material for an exam (list, add by file or pasted text, delete) ----------
data class Material(val id: String, val title: String, val chars: Int, val mine: Boolean, val owner: String)

// Same-origin multipart upload, as the website does it. Only this app's session cookie is sent; nothing is logged.
suspend fun uploadMaterial(exam: String, title: String, text: String, fileName: String?, bytes: ByteArray?, mime: String?): String = withContext(Dispatchers.IO) {
    val boundary = "----eudora" + System.currentTimeMillis()
    val c = URL(Api.SITE + "/api/materials").openConnection() as HttpURLConnection
    c.connectTimeout = 15_000; c.readTimeout = 180_000; c.requestMethod = "POST"; c.doOutput = true
    c.setRequestProperty("Content-Type", "multipart/form-data; boundary=$boundary"); c.setRequestProperty("Origin", Api.SITE)
    c.setRequestProperty("User-Agent", "EudoraExamsApp/${BuildConfig.VERSION_NAME} (Android)")
    Api.cookie?.let { c.setRequestProperty("Cookie", it) }
    val out = ByteArrayOutputStream()
    fun field(n: String, v: String) { out.write("--$boundary\r\nContent-Disposition: form-data; name=\"$n\"\r\n\r\n$v\r\n".toByteArray()) }
    field("exam", exam); if (title.isNotBlank()) field("title", title); if (text.isNotBlank()) field("text", text)
    if (bytes != null && fileName != null) { out.write("--$boundary\r\nContent-Disposition: form-data; name=\"file\"; filename=\"${fileName.replace("\"", "")}\"\r\nContent-Type: ${mime ?: "application/octet-stream"}\r\n\r\n".toByteArray()); out.write(bytes); out.write("\r\n".toByteArray()) }
    out.write("--$boundary--\r\n".toByteArray())
    c.outputStream.use { it.write(out.toByteArray()) }
    val code = c.responseCode
    val body = (if (code in 200..299) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
    if (code !in 200..299) throw ApiError(code, runCatching { JSONObject(body).optString("error") }.getOrNull()?.takeIf { it.isNotBlank() } ?: "Upload failed ($code)")
    runCatching { JSONObject(body).optString("title") }.getOrDefault("")
}

@Composable
fun MaterialsScreen(vm: AppViewModel, examId: String, back: () -> Unit, writeQuestions: () -> Unit) {
    var list by remember { mutableStateOf<List<Material>?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    var title by remember { mutableStateOf("") }
    var text by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var reload by remember { mutableIntStateOf(0) }
    val scope = rememberCoroutineScope()
    val ctx = LocalContext.current
    val name = vm.overview?.exams?.find { it.id == examId }?.name ?: examId
    LaunchedEffect(examId, reload) { runCatching { Api.obj("/api/materials?exam=${java.net.URLEncoder.encode(examId, "UTF-8")}").getJSONArray("materials") }.onSuccess { a -> list = (0 until a.length()).map { a.getJSONObject(it) }.map { Material(it.optString("id"), it.optString("title"), it.optInt("chars"), it.optBoolean("mine"), it.optString("owner")) }; err = null }.onFailure { err = it.message ?: "Needs an internet connection." } }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        busy = true
        scope.launch {
            runCatching {
                val cr = ctx.contentResolver
                val fname = cr.query(uri, null, null, null, null)?.use { c -> if (c.moveToFirst()) c.getString(c.getColumnIndexOrThrow(android.provider.OpenableColumns.DISPLAY_NAME)) else null } ?: "material"
                val bytes = withContext(Dispatchers.IO) { cr.openInputStream(uri)?.use { it.readBytes() } } ?: throw IllegalStateException("Could not read the file.")
                if (bytes.size > 15 * 1024 * 1024) throw IllegalStateException("File is larger than 15 MB. Split it or upload the chapters separately.")
                uploadMaterial(examId, title, "", fname, bytes, cr.getType(uri))
            }.onSuccess { busy = false; title = ""; vm.message = "Material added"; reload++ }.onFailure { busy = false; vm.message = it.message ?: "Upload failed" }
        }
    }
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding()) {
        ScreenTop("My material", back)
        LazyColumn(contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 24.dp)) {
            item {
                Text(name, fontWeight = FontWeight.Bold)
                Text("Upload PDF, Word, HTML, Excel or text, or paste notes. Questions for this exam are then written from it. Files are not stored, and your text is never shown to other people.", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                ClayCard(Modifier.padding(top = 8.dp)) {
                    OutlinedTextField(title, { title = it.take(120) }, Modifier.fillMaxWidth(), label = { Text("Title (optional)") }, singleLine = true)
                    OutlinedTextField(text, { text = it }, Modifier.fillMaxWidth().padding(top = 8.dp), label = { Text("Paste notes") }, minLines = 4, maxLines = 8, supportingText = { Text("At least 200 characters.") })
                    Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        PushButton(if (busy) "Adding…" else "Add pasted text", { busy = true; scope.launch { runCatching { uploadMaterial(examId, title, text, null, null, null) }.onSuccess { busy = false; title = ""; text = ""; vm.message = "Material added"; reload++ }.onFailure { busy = false; vm.message = it.message ?: "Upload failed" } } }, Modifier.weight(1f), enabled = text.length >= 200 && !busy && vm.online, icon = Icons.Rounded.NoteAdd)
                        PushButton("Choose a file", { pick.launch(arrayOf("*/*")) }, Modifier.weight(1f), MaterialTheme.colorScheme.surfaceVariant, MaterialTheme.colorScheme.onSurface, enabled = !busy && vm.online, icon = Icons.Rounded.UploadFile)
                    }
                }
                if ((list?.size ?: 0) > 0) PushButton("Write 10 questions from my material", writeQuestions, Modifier.fillMaxWidth().padding(top = 10.dp), icon = Icons.Rounded.AutoAwesome)
                Text("Sources", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(top = 14.dp))
            }
            if (err != null) item { EmptyState(Icons.Rounded.CloudOff, "Needs internet", err!!) }
            else if (list == null) item { SkeletonCard(80) }
            else if (list!!.isEmpty()) item { Text("No sources yet.", color = MaterialTheme.colorScheme.onSurfaceVariant) }
            items(list.orEmpty(), key = { it.id }) { m ->
                ClayCard {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Rounded.Description, null, tint = MaterialTheme.colorScheme.primary); Spacer(Modifier.width(10.dp))
                        Column(Modifier.weight(1f)) { Text(m.title, fontWeight = FontWeight.Bold, maxLines = 2); Text("${m.chars / 1000} k characters" + if (m.mine) "" else " · added by ${m.owner}", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                        if (m.mine) IconButton({ scope.launch { runCatching { Api.call("/api/materials/${m.id}/delete", JSONObject()) }.onSuccess { reload++ }.onFailure { vm.message = it.message ?: "Could not delete." } } }) { Icon(Icons.Rounded.Delete, "Delete ${m.title}") }
                    }
                }
            }
        }
    }
}

// ---------- Add any certificate as your own exam (/api/exams POST) ----------
@Composable
fun AddExamDialog(vm: AppViewModel, onDismiss: () -> Unit) {
    var name by remember { mutableStateOf("") }; var vendor by remember { mutableStateOf("") }; var pass by remember { mutableStateOf("70") }; var domains by remember { mutableStateOf("") }
    var level by remember { mutableStateOf("Associate") }
    var busy by remember { mutableStateOf(false) }; var err by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    AlertDialog(onDismiss, title = { Text("Add a certificate") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                OutlinedTextField(name, { name = it.take(120) }, Modifier.fillMaxWidth(), label = { Text("Certificate name") }, singleLine = true)
                OutlinedTextField(vendor, { vendor = it.take(60) }, Modifier.fillMaxWidth().padding(top = 6.dp), label = { Text("Vendor") }, singleLine = true)
                Row(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) { listOf("Foundational", "Associate", "Professional").forEach { l -> FilterChip(level == l, { level = l }, { Text(l, fontSize = 12.sp) }, Modifier.heightIn(min = 48.dp)) } }
                OutlinedTextField(pass, { pass = it.filter(Char::isDigit).take(3) }, Modifier.fillMaxWidth().padding(top = 6.dp), label = { Text("Pass mark %") }, singleLine = true)
                OutlinedTextField(domains, { domains = it }, Modifier.fillMaxWidth().padding(top = 6.dp), label = { Text("Domains, one per line") }, minLines = 3, maxLines = 8, supportingText = { Text("Like \"Networking: 20\" (the number is the weight).") })
                err?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            }
        },
        confirmButton = { TextButton({ busy = true; err = null
            scope.launch { runCatching { Api.obj("/api/exams", JSONObject().put("name", name).put("vendor", vendor).put("level", level).put("passPct", pass.toIntOrNull() ?: 70).put("domains", domains)) }
                .onSuccess { busy = false; vm.message = "Certificate added"; vm.refresh(); onDismiss() }.onFailure { busy = false; err = it.message ?: "Could not add it. Are you online?" } } }, Modifier.heightIn(min = 48.dp), enabled = name.trim().length >= 3 && domains.isNotBlank() && !busy) { Text(if (busy) "Adding…" else "Add") } },
        dismissButton = { TextButton(onDismiss, Modifier.heightIn(min = 48.dp)) { Text("Cancel") } })
}
