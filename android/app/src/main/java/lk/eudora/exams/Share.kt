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
import androidx.core.content.FileProvider
import java.io.File

// Draws a 1080x1080 score card and opens the share sheet. The card says it is a practice score, as on the website.
fun shareResult(ctx: Context, res: Result, examName: String, mode: String) {
    val size = 1080
    val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
    val c = Canvas(bmp)
    val top = if (res.passed) 0xFF15803D.toInt() else 0xFF4F46E5.toInt()
    val bottom = if (res.passed) 0xFF0EA5E9.toInt() else 0xFFEA580C.toInt()
    c.drawRect(0f, 0f, size.toFloat(), size.toFloat(), Paint().apply { shader = LinearGradient(0f, 0f, size.toFloat(), size.toFloat(), top, bottom, Shader.TileMode.CLAMP) })
    val white = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0xFFFFFFFF.toInt() }
    val soft = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0x33FFFFFF }
    // Score ring
    val ring = RectF(340f, 230f, 740f, 630f)
    c.drawArc(ring, 0f, 360f, false, Paint(soft).apply { style = Paint.Style.STROKE; strokeWidth = 44f })
    c.drawArc(ring, -90f, 360f * res.pct / 100f, false, Paint(white).apply { style = Paint.Style.STROKE; strokeWidth = 44f; strokeCap = Paint.Cap.ROUND })
    val bold = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    fun text(s: String, y: Float, px: Float, b: Boolean = true, alpha: Int = 255) =
        c.drawText(s, size / 2f, y, Paint(white).apply { textSize = px; typeface = if (b) bold else Typeface.DEFAULT; textAlign = Paint.Align.CENTER; this.alpha = alpha })
    text("Eudora Exam Prep", 140f, 52f)
    text("${res.pct}%", 470f, 130f)
    text(if (res.passed) "Passed!" else "Keep going!", 740f, 76f)
    text("${res.score} of ${res.total} correct · $mode", 820f, 42f, false, 230)
    text(examName.take(48), 890f, 40f, false, 230)
    text("Practice score, not an official exam result · exams.eudora.lk", 1010f, 28f, false, 200)
    val dir = File(ctx.cacheDir, "shared").apply { mkdirs() }
    val f = File(dir, "score.png")
    f.outputStream().use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
    bmp.recycle()
    val uri = FileProvider.getUriForFile(ctx, ctx.packageName + ".files", f)
    val send = Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, uri)
        .putExtra(Intent.EXTRA_TEXT, "I scored ${res.pct}% on a $examName practice round in Eudora Exam Prep.").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    ctx.startActivity(Intent.createChooser(send, "Share your score"))
}
