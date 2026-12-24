package lk.eudora.exams

import android.content.Context
import android.content.Intent
import android.graphics.Paint
import android.graphics.pdf.PdfDocument
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.FileProvider
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.io.File

// ---------- Glossary: terms taken from the exam's flashcards, shown as underlined words in the notes ----------
data class GTerm(val term: String, val front: String, val back: String)

private val QW = Regex("^(What|When|Why|How|Who|Which|Where|Does|Do|Is|Are|Can|Should|In|For|The|A|An)\\s+")
private val WHAT_IS = Regex("^what (?:is|are) (?:an? |the )?([^?]{3,40})\\?$", RegexOption.IGNORE_CASE)
private val CAPS = Regex("\\b[A-Z0-9][\\w-]*(?:\\s+[A-Z0-9][\\w-]*){1,3}")

fun glossaryTerms(cards: List<Card>): Map<String, GTerm> {
    val terms = LinkedHashMap<String, GTerm>()
    for (c in cards) {
        val f = c.front.trim(); val found = mutableListOf<String>()
        val m = WHAT_IS.find(f)
        if (m != null) found += m.groupValues[1]
        else if (!f.contains('?') && !f.contains('.') && f.split(Regex("\\s+")).size <= 5) found += f.split(Regex("\\s+vs\\.?\\s+|:\\s*", RegexOption.IGNORE_CASE))
        for (x in CAPS.findAll(f)) found += x.value.replace(QW, "").replace(QW, "")
        for (t0 in found) {
            val t = t0.trim().replace("(", "").replace(")", "")
            if (t.length in 3..40 && Regex("\\s|[A-Z]{2}").containsMatchIn(t) && t.lowercase() !in terms) terms[t.lowercase()] = GTerm(t, f, c.back)
        }
    }
    return terms
}

// The first occurrence of each term in the text, up to 40 per chapter: (start, end, term key) per text.
fun glossLinks(texts: List<String?>, terms: Map<String, GTerm>): List<List<Triple<Int, Int, String>>> {
    if (terms.isEmpty()) return texts.map { emptyList() }
    val re = Regex("\\b(" + terms.values.sortedByDescending { it.term.length }.take(80).joinToString("|") { Regex.escape(it.term) } + ")\\b", RegexOption.IGNORE_CASE)
    val used = HashSet<String>()
    return texts.map { t ->
        val out = mutableListOf<Triple<Int, Int, String>>()
        if (t != null) for (m in re.findAll(t)) { val k = m.value.lowercase(); if (used.size >= 40) break; if (k in used || k !in terms) continue; used += k; out += Triple(m.range.first, m.range.last + 1, k) }
        out
    }
}

@Composable
fun GlossaryDialog(t: GTerm, onDismiss: () -> Unit) {
    AlertDialog(onDismiss, icon = { Icon(Icons.Rounded.Style, null) }, title = { Text(t.front.ifBlank { t.term }, fontSize = 18.sp) },
        text = { Column(Modifier.verticalScroll(rememberScrollState())) { Text("Flashcard", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant); Text(if (t.back.length > 600) t.back.take(600) + "…" else t.back, Modifier.padding(top = 4.dp)) } },
        confirmButton = { TextButton(onDismiss, Modifier.heightIn(min = 48.dp)) { Text("Close") } })
}

// ---------- Chapter tools: my notes (saved to the account), highlights, glossary, cheat sheet ----------
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TheoryTools(vm: AppViewModel, examId: String, ch: Chapter, simple: Boolean, highlights: Set<String>, terms: Map<String, GTerm>, onHighlight: (String) -> Unit, onTerm: (GTerm) -> Unit) {
    var sheet by remember(ch.id) { mutableStateOf<String?>(null) }
    val ctx = androidx.compose.ui.platform.LocalContext.current
    val md = if (simple && ch.simple != null) ch.simple else ch.md
    Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 12.dp, vertical = 2.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        AssistChip({ sheet = "notes" }, { Text("My notes") }, Modifier.heightIn(min = 48.dp), leadingIcon = { Icon(Icons.Rounded.EditNote, null, Modifier.size(18.dp)) })
        AssistChip({ sheet = "hl" }, { Text("Highlights (${highlights.size})") }, Modifier.heightIn(min = 48.dp), leadingIcon = { Icon(Icons.Rounded.Highlight, null, Modifier.size(18.dp)) })
        AssistChip({ sheet = "gloss" }, { Text("Glossary (${terms.size})") }, Modifier.heightIn(min = 48.dp), leadingIcon = { Icon(Icons.Rounded.Style, null, Modifier.size(18.dp)) })
        AssistChip({ shareCheatSheet(ctx, ch.title, md) }, { Text("Cheat sheet PDF") }, Modifier.heightIn(min = 48.dp), leadingIcon = { Icon(Icons.Rounded.PictureAsPdf, null, Modifier.size(18.dp)) })
    }
    if (sheet != null) ModalBottomSheet({ sheet = null }) {
        Column(Modifier.padding(horizontal = 16.dp).padding(bottom = 24.dp).heightIn(max = 520.dp)) {
            when (sheet) {
                "notes" -> NotesPane(vm, examId, ch.id)
                "hl" -> {
                    Text("My highlights", style = MaterialTheme.typography.titleLarge)
                    Text("Press and hold a paragraph in the notes to highlight it. They are kept on this phone.", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    if (highlights.isEmpty()) Text("Nothing highlighted yet.", Modifier.padding(top = 12.dp))
                    LazyColumn { items(highlights.toList()) { h -> Row(Modifier.padding(vertical = 6.dp), verticalAlignment = Alignment.Top) { Text(h.replace(Regex("[#*`]"), ""), Modifier.weight(1f), fontSize = 14.sp); IconButton({ onHighlight(h) }) { Icon(Icons.Rounded.Close, "Remove highlight") } } } }
                }
                "gloss" -> {
                    Text("Glossary", style = MaterialTheme.typography.titleLarge)
                    Text("Terms from this exam's flashcards. Underlined words in the notes open the same cards.", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    if (terms.isEmpty()) Text("Download the exam and open Flashcards once to build the glossary.", Modifier.padding(top = 12.dp))
                    LazyColumn { items(terms.values.toList().sortedBy { it.term.lowercase() }) { t -> TextButton({ sheet = null; onTerm(t) }, Modifier.fillMaxWidth().heightIn(min = 48.dp)) { Text(t.term, Modifier.fillMaxWidth()) } } }
                }
            }
        }
    }
}

@Composable
private fun NotesPane(vm: AppViewModel, examId: String, chId: String) {
    var text by remember(chId) { mutableStateOf("") }
    var status by remember(chId) { mutableStateOf("") }
    var loaded by remember(chId) { mutableStateOf(false) }
    LaunchedEffect(chId) { runCatching { Api.obj("/api/notes?exam=${java.net.URLEncoder.encode(examId, "UTF-8")}&ch=${java.net.URLEncoder.encode(chId, "UTF-8")}").optString("text") }.onSuccess { text = it; loaded = true }.onFailure { status = "Notes need an internet connection."; loaded = true } }
    LaunchedEffect(text) { if (!loaded || status == "Notes need an internet connection.") return@LaunchedEffect; status = "Saving…"; delay(800)
        status = runCatching { Api.call("/api/notes", JSONObject().put("exam", examId).put("chapter", chId).put("text", text)); "Saved" }.getOrElse { it.message ?: "Could not save" } }
    Text("My notes", style = MaterialTheme.typography.titleLarge)
    OutlinedTextField(text, { text = it.take(20000) }, Modifier.fillMaxWidth().padding(top = 8.dp), label = { Text("Mnemonics, gotchas, links…") }, minLines = 5, maxLines = 10, supportingText = { Text(status.ifBlank { "Saved to your account, also on the website." }) })
}

// ---------- Cheat sheet: the chapter's key ideas as a PDF (PdfDocument), shared through the Android share sheet ----------
fun cheatSheetLines(md: String): List<String> {
    val keep = Regex("one minute|key idea|remember|exam|tip|focus|summary|trap|compare", RegexOption.IGNORE_CASE)
    val out = mutableListOf<String>(); var on = false
    for (line in md.lines()) {
        if (Regex("^#{1,2}\\s").containsMatchIn(line)) { on = keep.containsMatchIn(line); if (on) out += line.replace(Regex("^#\\s"), "## "); continue }
        if (!on) { if (Regex("^###\\s").containsMatchIn(line)) out += line; continue }
        if (line.trimStart().startsWith("```") || line.trimStart().startsWith("|")) continue
        out += if (line.length > 260 && !Regex("^\\s*[-*]").containsMatchIn(line)) line.take(260) + "…" else line
    }
    return out.ifEmpty { md.lines().filterNot { it.trimStart().startsWith("```") || it.trimStart().startsWith("|") }.take(80) }
}

// Writes a simple text PDF (A4, headings bold, bullets) into the share cache and opens the share sheet.
fun sharePdf(ctx: Context, title: String, lines: List<String>, fileName: String, footer: String) {
    val w = 595; val h = 842; val m = 44f
    val doc = PdfDocument()
    val body = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { textSize = 11f; color = 0xFF171A2E.toInt() }
    val h1 = TextPaint(body).apply { textSize = 20f; isFakeBoldText = true; color = 0xFF4F46E5.toInt() }
    val h2 = TextPaint(body).apply { textSize = 14f; isFakeBoldText = true }
    val h3 = TextPaint(body).apply { textSize = 12f; isFakeBoldText = true; color = 0xFF4F46E5.toInt() }
    val foot = TextPaint(body).apply { textSize = 8f; color = 0xFF6B7280.toInt() }
    var page = 0; var y = m; var pg: PdfDocument.Page? = null
    fun newPage() { pg?.let { p -> p.canvas.drawText(footer, m, h - 20f, foot); doc.finishPage(p) }; page++; pg = doc.startPage(PdfDocument.PageInfo.Builder(w, h, page).create()); y = m }
    fun draw(text: String, paint: TextPaint, indent: Float = 0f, gap: Float = 4f) {
        val width = (w - 2 * m - indent).toInt()
        val l = StaticLayout.Builder.obtain(text, 0, text.length, paint, width).setAlignment(Layout.Alignment.ALIGN_NORMAL).setLineSpacing(2f, 1f).build()
        if (pg == null || y + l.height > h - 40f) newPage()
        pg!!.canvas.save(); pg!!.canvas.translate(m + indent, y); l.draw(pg!!.canvas); pg!!.canvas.restore(); y += l.height + gap
    }
    newPage(); draw(title, h1, gap = 8f)
    for (raw in lines) {
        val line = raw.replace(Regex("\\*\\*|`"), "")
        when {
            line.isBlank() -> y += 4f
            line.startsWith("### ") -> draw(line.drop(4), h3, gap = 3f)
            line.startsWith("## ") -> { y += 6f; draw(line.drop(3), h2, gap = 4f) }
            line.startsWith("# ") -> draw(line.drop(2), h2)
            Regex("^\\s*([-*]|\\d+\\.)\\s+").containsMatchIn(line) -> draw("•  " + line.replace(Regex("^\\s*([-*]|\\d+\\.)\\s+"), ""), body, 8f, 3f)
            else -> draw(line.trim(), body)
        }
    }
    pg?.let { p -> p.canvas.drawText(footer, m, h - 20f, foot); doc.finishPage(p) }
    val dir = File(ctx.cacheDir, "shared").apply { mkdirs() }
    val f = File(dir, fileName)
    f.outputStream().use { doc.writeTo(it) }; doc.close()
    val uri = FileProvider.getUriForFile(ctx, ctx.packageName + ".files", f)
    ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("application/pdf").putExtra(Intent.EXTRA_STREAM, uri).putExtra(Intent.EXTRA_SUBJECT, title).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), "Share PDF"))
}

fun shareCheatSheet(ctx: Context, chapterTitle: String, md: String) {
    val t = chapterTitle.replace(Regex("^(Chapter|Domain) \\d+:\\s*"), "")
    sharePdf(ctx, "$t: cheat sheet", cheatSheetLines(md), "cheat-sheet.pdf", "Eudora Exam Prep · study aid, not official exam content")
}

// ---------- Online theory search across all exams (/api/search) ----------
data class OnlineHit(val exam: String, val examName: String, val chapter: String, val title: String, val snippet: String)

@Composable
fun OnlineSearch(query: String, openChapter: (String, String) -> Unit) {
    var hits by remember { mutableStateOf<List<OnlineHit>?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(query) {
        if (query.trim().length < 2) { hits = null; return@LaunchedEffect }
        delay(350); err = null
        runCatching { Api.obj("/api/search?q=${java.net.URLEncoder.encode(query.trim(), "UTF-8")}").getJSONArray("results") }.onSuccess { a ->
            hits = (0 until a.length()).map { a.getJSONObject(it) }.map { OnlineHit(it.optString("exam"), it.optString("examName"), it.optString("chapter"), it.optString("title"), it.optString("snippet")) }
        }.onFailure { err = it.message ?: "Online search needs an internet connection." }
    }
    val h = hits
    when {
        err != null -> EmptyState(Icons.Rounded.CloudOff, "Search needs internet", err!!)
        h == null -> Text("Searches the notes of every exam you can open. Words match at word starts.", Modifier.padding(16.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
        h.isEmpty() -> EmptyState(Icons.Rounded.SearchOff, "No matches", "Try fewer or different words.")
        else -> LazyColumn(contentPadding = PaddingValues(16.dp, 8.dp, 16.dp, 24.dp)) {
            item { Text("${h.size} chapter${if (h.size == 1) "" else "s"}", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
            items(h) { x -> ClayCard(onClick = { openChapter(x.exam, x.chapter) }) {
                Text(x.examName, fontSize = 12.sp, color = MaterialTheme.colorScheme.primary, maxLines = 1); Text(x.title, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 2.dp))
                Text(x.snippet, fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 3) } }
        }
    }
}
