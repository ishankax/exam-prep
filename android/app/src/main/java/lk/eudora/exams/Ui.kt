package lk.eudora.exams

import android.os.Build
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Density
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random

// ---------- Theme: indigo + orange brand, claymorphism-lite (same direction as the web app) ----------
val Brand = Color(0xFF4F46E5)
val Accent = Color(0xFFEA580C)
// Status colours lighten in dark mode so text and icons keep 4.5:1 on dark surfaces.
val LocalDark = staticCompositionLocalOf { false }
val LocalReduceMotion = staticCompositionLocalOf { false }
val Ok: Color @Composable @ReadOnlyComposable get() = if (LocalDark.current) Color(0xFF4ADE80) else Color(0xFF15803D)
val Bad: Color @Composable @ReadOnlyComposable get() = if (LocalDark.current) Color(0xFFFF8A80) else Color(0xFFC2261D)
val OnStatus: Color @Composable @ReadOnlyComposable get() = if (LocalDark.current) Color(0xFF0C0F1A) else Color.White

// Accent palettes, matching the website themes (default, ocean, sunset, forest, midnight). Dark variants are lighter for contrast.
data class Palette(val id: String, val label: String, val light: Color, val lightAccent: Color, val dark: Color, val darkAccent: Color)
val PALETTES = listOf(
    Palette("indigo", "Indigo", Brand, Accent, Color(0xFF8B85FF), Color(0xFFFF9A5C)),
    Palette("ocean", "Ocean", Color(0xFF0E7490), Color(0xFFDB2777), Color(0xFF22D3EE), Color(0xFFF472B6)),
    Palette("sunset", "Sunset", Color(0xFFC2410C), Color(0xFF7C3AED), Color(0xFFFB923C), Color(0xFFA78BFA)),
    Palette("forest", "Forest", Color(0xFF15803D), Color(0xFFB45309), Color(0xFF4ADE80), Color(0xFFFBBF24)),
    Palette("midnight", "Midnight", Color(0xFFA16207), Color(0xFF0F766E), Color(0xFFF5C542), Color(0xFF5EEAD4)),
)

private fun lightScheme(p: Palette) = lightColorScheme(primary = p.light, onPrimary = Color.White, primaryContainer = lerp(p.light, Color.White, .88f), onPrimaryContainer = lerp(p.light, Color.Black, .62f),
    secondary = p.lightAccent, onSecondary = Color.White, secondaryContainer = lerp(p.lightAccent, Color.White, .9f), onSecondaryContainer = lerp(p.lightAccent, Color.Black, .6f),
    background = Color(0xFFF4F5FB), surface = Color.White, surfaceVariant = Color(0xFFECEFFA), onSurface = Color(0xFF171A2E), onSurfaceVariant = Color(0xFF5B6178),
    outline = Color(0xFFD6DAEA), outlineVariant = Color(0xFFE1E4F0))
private fun darkScheme(p: Palette) = darkColorScheme(primary = p.dark, onPrimary = lerp(p.dark, Color.Black, .85f), primaryContainer = lerp(p.dark, Color.Black, .72f), onPrimaryContainer = lerp(p.dark, Color.White, .8f),
    secondary = p.darkAccent, onSecondary = lerp(p.darkAccent, Color.Black, .85f), secondaryContainer = lerp(p.dark, Color.Black, .6f), onSecondaryContainer = lerp(p.dark, Color.White, .85f),
    background = if (p.id == "midnight") Color(0xFF07070C) else Color(0xFF0C0F1A), surface = if (p.id == "midnight") Color(0xFF14141F) else Color(0xFF161B2E),
    surfaceVariant = Color(0xFF1F2540), onSurface = Color(0xFFE8EAF6), onSurfaceVariant = Color(0xFFA6ADC8), outline = Color(0xFF353C5C), outlineVariant = Color(0xFF2A3050))

// System "Remove animations" (developer or accessibility setting) sets the animator scale to 0.
fun animationsOff(ctx: android.content.Context) = android.provider.Settings.Global.getFloat(ctx.contentResolver, android.provider.Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f

@Composable
fun ExamTheme(mode: String, dynamic: Boolean, palette: String = "indigo", textScale: Float = 1f, content: @Composable () -> Unit) {
    // "Sunrise/sunset": light from 06:00 to 18:00 and dark at night (local time), re-checked every few minutes.
    var hour by remember { mutableIntStateOf(java.util.Calendar.getInstance().get(java.util.Calendar.HOUR_OF_DAY)) }
    if (mode == "sun") LaunchedEffect(Unit) { while (true) { kotlinx.coroutines.delay(180_000); hour = java.util.Calendar.getInstance().get(java.util.Calendar.HOUR_OF_DAY) } }
    val dark = when (mode) { "dark" -> true; "light" -> false; "sun" -> hour !in 6..17; else -> isSystemInDarkTheme() }
    val ctx = LocalContext.current
    val p = PALETTES.find { it.id == palette } ?: PALETTES[0]
    val scheme = when {
        dynamic && Build.VERSION.SDK_INT >= 31 -> if (dark) dynamicDarkColorScheme(ctx) else dynamicLightColorScheme(ctx)
        dark -> darkScheme(p)
        else -> lightScheme(p)
    }
    val view = androidx.compose.ui.platform.LocalView.current
    // Status/nav bar icons follow the app's theme, not the system's (dark icons on a light app).
    if (!view.isInEditMode) androidx.compose.runtime.SideEffect {
        (view.context as? android.app.Activity)?.window?.let { w ->
            androidx.core.view.WindowCompat.getInsetsController(w, view).run { isAppearanceLightStatusBars = !dark; isAppearanceLightNavigationBars = !dark }
        }
    }
    val base = Typography()
    val type = base.copy(
        headlineLarge = base.headlineLarge.copy(fontWeight = FontWeight.Black, letterSpacing = (-0.5).sp),
        headlineMedium = base.headlineMedium.copy(fontWeight = FontWeight.Black),
        headlineSmall = base.headlineSmall.copy(fontWeight = FontWeight.ExtraBold),
        titleLarge = base.titleLarge.copy(fontWeight = FontWeight.ExtraBold),
        titleMedium = base.titleMedium.copy(fontWeight = FontWeight.Bold),
        labelLarge = base.labelLarge.copy(fontWeight = FontWeight.ExtraBold),
    )
    val d = LocalDensity.current
    val reduce = remember { animationsOff(ctx) }
    // Text size setting multiplies the system font scale, so every sp in the app follows it.
    CompositionLocalProvider(LocalDark provides dark, LocalReduceMotion provides reduce, LocalDensity provides Density(d.density, d.fontScale * textScale)) {
        MaterialTheme(colorScheme = scheme, typography = type, shapes = Shapes(small = RoundedCornerShape(12.dp), medium = RoundedCornerShape(18.dp), large = RoundedCornerShape(24.dp)), content = content)
    }
}

// ---------- Components ----------
// A chunky card with a solid bottom edge.
@Composable
fun ClayCard(modifier: Modifier = Modifier, onClick: (() -> Unit)? = null, color: Color = MaterialTheme.colorScheme.surface, content: @Composable ColumnScope.() -> Unit) {
    val edge = MaterialTheme.colorScheme.outline
    val src = remember { MutableInteractionSource() }
    val pressed by src.collectIsPressedAsState()
    val drop by animateDpAsState(if (pressed) 1.dp else 4.dp, spring(stiffness = Spring.StiffnessHigh), label = "drop")
    Box(modifier.padding(vertical = 6.dp)) {
        Box(Modifier.matchParentSize().padding(top = 4.dp).clip(RoundedCornerShape(24.dp)).background(edge))
        Column(Modifier.fillMaxWidth().offset(y = 4.dp - drop).clip(RoundedCornerShape(24.dp)).background(color)
            .border(2.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(24.dp))
            .then(if (onClick != null) Modifier.clickable(src, LocalIndication.current, role = Role.Button) { onClick() } else Modifier)
            .padding(18.dp), content = content)
    }
}

// Duolingo-style 3D button: presses down onto its own shadow.
@Composable
fun PushButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, color: Color = MaterialTheme.colorScheme.primary, contentColor: Color = MaterialTheme.colorScheme.onPrimary,
               enabled: Boolean = true, icon: androidx.compose.ui.graphics.vector.ImageVector? = null) {
    val src = remember { MutableInteractionSource() }
    val pressed by src.collectIsPressedAsState()
    val drop by animateDpAsState(if (pressed) 0.dp else 4.dp, spring(stiffness = Spring.StiffnessHigh), label = "press")
    val c = if (enabled) color else color.copy(alpha = .45f)
    Box(modifier.heightIn(min = 52.dp)) {
        Box(Modifier.matchParentSize().padding(top = 4.dp).clip(RoundedCornerShape(16.dp)).background(lerp(c, Color.Black, .32f)))
        Row(Modifier.fillMaxWidth().padding(bottom = 4.dp).offset(y = 4.dp - drop).clip(RoundedCornerShape(16.dp)).background(c)
            .clickable(src, LocalIndication.current, enabled = enabled, role = Role.Button, onClick = onClick).padding(horizontal = 18.dp, vertical = 14.dp),
            horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
            if (icon != null) { Icon(icon, null, tint = contentColor, modifier = Modifier.size(20.dp)); Spacer(Modifier.width(8.dp)) }
            Text(text, color = contentColor, style = MaterialTheme.typography.labelLarge, fontSize = 16.sp)
        }
    }
}

// Animated progress ring with a label.
@Composable
fun Ring(pct: Int?, label: String, size: Int = 72, color: Color = MaterialTheme.colorScheme.primary, track: Color = MaterialTheme.colorScheme.surfaceVariant, textColor: Color = MaterialTheme.colorScheme.onSurface) {
    val target = (pct ?: 0).coerceIn(0, 100) / 100f
    val anim = remember { Animatable(0f) }
    LaunchedEffect(target) { anim.animateTo(target, tween(1100, easing = FastOutSlowInEasing)) }
    Box(Modifier.size(size.dp).semantics { contentDescription = label }, contentAlignment = Alignment.Center) {
        Canvas(Modifier.fillMaxSize().padding(4.dp)) {
            drawArc(track, 0f, 360f, false, style = Stroke(9.dp.toPx(), cap = StrokeCap.Round))
            drawArc(color, -90f, 360f * anim.value, false, style = Stroke(9.dp.toPx(), cap = StrokeCap.Round))
        }
        Text(label, fontWeight = FontWeight.Black, color = textColor, fontSize = (size / 4.2).sp)
    }
}

@Composable
fun XpBar(pct: Int, modifier: Modifier = Modifier) {
    val w by animateFloatAsState(pct.coerceIn(0, 100) / 100f, tween(1100, easing = FastOutSlowInEasing), label = "xp")
    Box(modifier.fillMaxWidth().height(12.dp).clip(RoundedCornerShape(99.dp)).background(MaterialTheme.colorScheme.surfaceVariant)) {
        Box(Modifier.fillMaxHeight().fillMaxWidth(w).clip(RoundedCornerShape(99.dp)).background(Brush.horizontalGradient(listOf(MaterialTheme.colorScheme.primary, MaterialTheme.colorScheme.secondary))))
    }
}

// Vendor photo (bundled AI images) with a colour overlay, as on the website.
data class VendorLook(val c1: Color, val c2: Color, val photo: Int?, val mono: String)
fun vendorLook(vendor: String, name: String = ""): VendorLook {
    val s = "$vendor $name".lowercase()
    return when {
        "aws" in s || "amazon" in s -> VendorLook(Color(0xFFF59E0B), Color(0xFFEA580C), R.drawable.photo_aws, "AWS")
        "azure" in s || "microsoft" in s -> VendorLook(Color(0xFF0EA5E9), Color(0xFF4F46E5), R.drawable.photo_azure, "AZ")
        "kubernetes" in s || "cncf" in s -> VendorLook(Color(0xFF14B8A6), Color(0xFF2563EB), R.drawable.photo_k8s, "K8s")
        "huawei" in s -> VendorLook(Color(0xFFF43F5E), Color(0xFF9F1239), R.drawable.photo_huawei, "HW")
        "google" in s -> VendorLook(Color(0xFF22C55E), Color(0xFF0EA5E9), R.drawable.photo_google, "GC")
        "terraform" in s || "hashicorp" in s -> VendorLook(Color(0xFF8B5CF6), Color(0xFF4338CA), R.drawable.photo_terraform, "TF")
        else -> VendorLook(Brand, Accent, null, vendor.take(2).uppercase())
    }
}
@Composable
fun PhotoHeader(look: VendorLook, height: Int, modifier: Modifier = Modifier, content: @Composable BoxScope.() -> Unit) {
    Box(modifier.fillMaxWidth().height(height.dp).clip(RoundedCornerShape(24.dp))) {
        look.photo?.let { Image(painterResource(it), null, contentScale = ContentScale.Crop, modifier = Modifier.matchParentSize()) }
        // Dark mode primaries are light, so darken them; a bottom scrim keeps white text above 4.5:1.
        val dk = LocalDark.current
        val ink = { c: Color -> if (dk) lerp(c, Color.Black, .5f) else c }
        Box(Modifier.matchParentSize().background(Brush.linearGradient(listOf(ink(look.c1).copy(alpha = .88f), ink(look.c2).copy(alpha = .72f)))))
        Box(Modifier.matchParentSize().background(Brush.verticalGradient(listOf(Color.Transparent, Color.Black.copy(alpha = .38f)))))
        content()
    }
}

// Short confetti burst over the screen.
@Composable
fun Confetti(trigger: Int) {
    if (trigger == 0 || LocalReduceMotion.current) return
    val colors = listOf(Brand, Accent, Ok, Color(0xFFFACC15), Color(0xFF38BDF8))
    val bits = remember(trigger) { List(90) { Triple(Random.nextFloat(), Random.nextFloat() * 6.28f, colors[it % colors.size]) } }
    val t = remember(trigger) { Animatable(0f) }
    LaunchedEffect(trigger) { t.animateTo(1f, tween(2200)) }
    if (t.value >= 1f) return
    Canvas(Modifier.fillMaxSize()) {
        bits.forEachIndexed { i, (x, a, c) ->
            val speed = 0.6f + (i % 7) / 10f
            val px = size.width * x + cos(a) * 60 * t.value
            val py = -40f + size.height * t.value * speed * 1.2f + sin(a + t.value * 9) * 18
            rotate(t.value * 720 * (if (i % 2 == 0) 1 else -1), Offset(px, py)) { drawRect(c.copy(alpha = 1 - t.value * 0.6f), Offset(px, py), Size(14f, 7f)) }
        }
    }
}

@Composable
fun Chip(text: String, color: Color = MaterialTheme.colorScheme.primaryContainer, content: Color = MaterialTheme.colorScheme.onPrimaryContainer) {
    Text(text, color = content, fontSize = 12.sp, fontWeight = FontWeight.Bold, modifier = Modifier.clip(RoundedCornerShape(99.dp)).background(color).padding(horizontal = 10.dp, vertical = 4.dp))
}
