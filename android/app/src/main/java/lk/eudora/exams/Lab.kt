package lk.eudora.exams

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.view.ViewGroup
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.webkit.WebViewAssetLoader

// ---------- Visual Lab ----------
// The website's lab (public/lab.html, bundled into assets/web/ by the copyLabAssets Gradle task) in a WebView.
// Served from https://appassets.androidplatform.net/assets/web/ because ES modules do not load from file://.

private const val LAB_HOST = "appassets.androidplatform.net"
private const val LAB_URL = "https://$LAB_HOST/assets/web/lab.html"

/** The twelve lab pages (ids match PAGES in public/lab.js) for the quick-jump menu. */
private val LAB_PAGES = listOf(
    "patterns" to "Architecture patterns", "dr" to "Disaster recovery", "s3" to "S3 storage classes", "db" to "Database chooser",
    "elb" to "Load balancers", "msg" to "Messaging chooser", "sg" to "SG vs NACL", "iam" to "IAM policy logic",
    "ec2" to "EC2 cost optimizer", "cidr" to "VPC CIDR planner", "icons" to "Service icon quiz", "keywords" to "Exam keyword decoder",
)

private fun labBundled(ctx: android.content.Context) = runCatching { ctx.assets.list("web")?.contains("lab.html") == true }.getOrDefault(false)

/**
 * Full-screen Visual Lab.
 * @param page optional lab page id to open ("patterns", "dr", "s3", ... or "patterns/3"); null opens the lab hub.
 * @param theme optional app palette id (vm.palette) passed to the page as ?theme=; dark/light follows LocalDark.
 */
@OptIn(ExperimentalMaterial3Api::class)
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun LabScreen(onBack: () -> Unit, page: String? = null, theme: String? = null) {
    val ctx = LocalContext.current
    val dark = LocalDark.current
    val bundled = remember { labBundled(ctx) }
    var loading by remember { mutableStateOf(true) }
    var web by remember { mutableStateOf<WebView?>(null) }
    var menu by remember { mutableStateOf(false) }
    var canBack by remember { mutableStateOf(false) }
    var crashed by remember { mutableStateOf(false) }
    var attempt by remember { mutableIntStateOf(0) }
    val url = remember(dark, theme) {
        val q = buildList { if (dark) add("dark=1"); if (!theme.isNullOrBlank()) add("theme=" + Uri.encode(theme)) }
        LAB_URL + (if (q.isEmpty()) "" else "?" + q.joinToString("&")) + (page?.takeIf { it.isNotBlank() }?.let { "#" + Uri.encode(it, "/") } ?: "")
    }
    BackHandler { if (canBack && web?.canGoBack() == true) web?.goBack() else onBack() }
    DisposableEffect(Unit) { onDispose { web?.let { (it.parent as? ViewGroup)?.removeView(it); it.destroy() } } }

    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        ScreenTop("Visual Lab", onBack) {
            if (bundled) Box {
                IconButton({ menu = true }) { Icon(Icons.Rounded.MoreVert, "Jump to a lab page") }
                DropdownMenu(menu, { menu = false }) {
                    DropdownMenuItem({ Text("Lab home") }, { menu = false; web?.evaluateJavascript("location.hash=''", null) })
                    HorizontalDivider()
                    LAB_PAGES.forEach { (id, label) ->
                        DropdownMenuItem({ Text(label) }, { menu = false; web?.evaluateJavascript("location.hash='$id'", null) }, Modifier.heightIn(min = 48.dp))
                    }
                }
            }
        }
        if (!bundled) {
            Column(Modifier.fillMaxSize().padding(24.dp), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
                Text("The Visual Lab is not bundled in this build.", style = MaterialTheme.typography.titleMedium)
                Text("Rebuild the app after public/lab.html exists.", color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        } else if (crashed) {
            Column(Modifier.fillMaxSize().padding(24.dp), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
                Text("The Visual Lab stopped unexpectedly.", style = MaterialTheme.typography.titleMedium)
                Button({ crashed = false; loading = true; attempt++ }, Modifier.padding(top = 12.dp).heightIn(min = 48.dp)) { Text("Reload the lab") }
            }
        } else Box(Modifier.fillMaxSize()) {
            key(attempt) { AndroidView(modifier = Modifier.fillMaxSize(), factory = { c ->
                val loader = WebViewAssetLoader.Builder().addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(c)).build()
                WebView(c).also { w ->
                    w.settings.apply {
                        javaScriptEnabled = true
                        domStorageEnabled = true
                        allowFileAccess = false
                        allowContentAccess = false
                        mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                        setSupportZoom(false)
                    }
                    w.setBackgroundColor(if (dark) 0xFF0C0F1A.toInt() else 0xFFFFFFFF.toInt())
                    w.webViewClient = object : WebViewClient() {
                        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest) = loader.shouldInterceptRequest(request.url)
                        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                            val u = request.url
                            if (u.host == LAB_HOST) return false
                            if (u.scheme == "https" || u.scheme == "http") runCatching { c.startActivity(Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
                            return true
                        }
                        override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) { loading = true }
                        override fun onPageFinished(view: WebView, url: String?) { loading = false; canBack = view.canGoBack() }
                        override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) { canBack = view.canGoBack() }
                        // Renderer crash or OOM kill: drop this WebView (otherwise the whole app dies) and offer a reload.
                        override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean {
                            (view.parent as? ViewGroup)?.removeView(view); view.destroy()
                            if (web === view) web = null
                            canBack = false; loading = false; crashed = true
                            return true
                        }
                    }
                    web = w
                    w.tag = url; w.loadUrl(url)
                }
            }, update = { w -> if (w.tag != url) { w.tag = url; w.loadUrl(url) } }) } // reload when the app's dark mode or palette changes
            if (loading) Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).padding(16.dp).semantics { contentDescription = "Loading the Visual Lab" }) {
                SkeletonCard(120); SkeletonCard(200); SkeletonCard(200)
            }
        }
    }
}

/** Home/Practice card that opens the Visual Lab. Uses the bundled lab photo when it is in the assets. */
@Composable
fun LabCard(onOpen: () -> Unit) {
    val ctx = LocalContext.current
    val photo = remember { runCatching { ctx.assets.open("web/img/lab.jpg").use { BitmapFactory.decodeStream(it) }?.asImageBitmap() }.getOrNull() }
    Box(
        Modifier.padding(vertical = 6.dp).fillMaxWidth().heightIn(min = 140.dp).clip(RoundedCornerShape(24.dp))
            .background(Brush.linearGradient(listOf(Brand, Accent)))
            .clickable(role = Role.Button, onClickLabel = "Open the Visual Lab") { onOpen() },
    ) {
        if (photo != null) Image(photo, null, Modifier.matchParentSize(), contentScale = ContentScale.Crop)
        Box(Modifier.matchParentSize().background(Brush.verticalGradient(listOf(Color.Black.copy(alpha = .35f), Color.Black.copy(alpha = .78f)))))
        Column(Modifier.align(Alignment.BottomStart).padding(18.dp)) {
            Text("Visual Lab", color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.ExtraBold)
            Text("47 interactive labs: architecture patterns, packet tracer, cost maps, failover, Kubernetes and more. Works offline.",
                color = Color.White.copy(alpha = .95f), fontSize = 14.sp, modifier = Modifier.padding(top = 4.dp))
        }
    }
}
