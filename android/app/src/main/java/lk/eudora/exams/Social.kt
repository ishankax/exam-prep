package lk.eudora.exams

import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material.icons.automirrored.rounded.ExitToApp
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import org.json.JSONObject

// ---------- Avatars: "<icon>|<#colour>" from fixed lists (the same ones as the website) ----------
val AVATAR_ICONS: List<Pair<String, ImageVector>> = listOf("star" to Icons.Rounded.Star, "flame" to Icons.Rounded.LocalFireDepartment, "rocket" to Icons.Rounded.RocketLaunch, "bolt" to Icons.Rounded.Bolt,
    "trophy" to Icons.Rounded.EmojiEvents, "target" to Icons.Rounded.GpsFixed, "bulb" to Icons.Rounded.Lightbulb, "spark" to Icons.Rounded.AutoAwesome, "shield" to Icons.Rounded.Shield,
    "globe" to Icons.Rounded.Public, "route" to Icons.Rounded.Route, "cards" to Icons.Rounded.Style)
val AVATAR_COLORS = listOf("#4f46e5", "#0e7490", "#15803d", "#c2410c", "#be123c", "#7c3aed", "#b45309", "#0f766e")

@Composable
fun AvatarBadge(av: String?, name: String, size: Int = 40) {
    val (ic, col) = (av ?: "").split("|").let { it.getOrNull(0).orEmpty() to it.getOrNull(1).orEmpty() }
    val icon = AVATAR_ICONS.firstOrNull { it.first == ic }?.second
    val c = runCatching { Color(android.graphics.Color.parseColor(col)) }.getOrDefault(MaterialTheme.colorScheme.primary)
    Box(Modifier.size(size.dp).clip(CircleShape).background(c), contentAlignment = Alignment.Center) {
        if (icon != null) Icon(icon, null, tint = Color.White, modifier = Modifier.size((size * .55f).dp))
        else Text(name.trim().take(1).uppercase(), color = Color.White, fontWeight = FontWeight.Black, fontSize = (size * .42f).sp)
    }
}

// ---------- Profile: avatar and leaderboard privacy, both saved to the account (/api/settings) ----------
@Composable
fun ProfileScreen(vm: AppViewModel, back: () -> Unit) {
    val f = vm.f
    LaunchedEffect(Unit) { f.loadMe() }
    var ic by remember(f.avatar) { mutableStateOf((f.avatar ?: "star|#4f46e5").substringBefore("|")) }
    var col by remember(f.avatar) { mutableStateOf((f.avatar ?: "star|#4f46e5").substringAfter("|", "#4f46e5")) }
    val scope = rememberCoroutineScope()
    var err by remember { mutableStateOf<String?>(null) }
    val save = { scope.launch { runCatching { f.saveAvatar("$ic|$col") }.onFailure { err = it.message ?: "Could not save. Are you online?" }.onSuccess { err = null } }; Unit }
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding().verticalScroll(rememberScrollState())) {
        ScreenTop("Profile", back)
        Column(Modifier.padding(16.dp)) {
            ClayCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    AvatarBadge("$ic|$col", vm.user?.name ?: "?", 64); Spacer(Modifier.width(14.dp))
                    Column { Text(vm.user?.name ?: "", fontWeight = FontWeight.ExtraBold, fontSize = 18.sp); Text("Shown on the leaderboard, in groups and in challenges.", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                }
                Text("Icon", fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 14.dp, bottom = 4.dp))
                Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    AVATAR_ICONS.forEach { (k, v) ->
                        Box(Modifier.size(48.dp).clip(CircleShape).background(if (k == ic) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceVariant).border(2.dp, if (k == ic) MaterialTheme.colorScheme.primary else Color.Transparent, CircleShape)
                            .selectable(k == ic, role = Role.RadioButton, onClick = { ic = k; save() }).semantics { contentDescription = "Avatar icon $k" }, contentAlignment = Alignment.Center) { Icon(v, null, tint = MaterialTheme.colorScheme.primary) }
                    }
                }
                Text("Colour", fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 12.dp, bottom = 4.dp))
                Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    AVATAR_COLORS.forEach { c ->
                        Box(Modifier.size(48.dp).clip(CircleShape).background(Color(android.graphics.Color.parseColor(c))).border(3.dp, if (c == col) MaterialTheme.colorScheme.onSurface else Color.Transparent, CircleShape)
                            .selectable(c == col, role = Role.RadioButton, onClick = { col = c; save() }).semantics { contentDescription = "Avatar colour $c" }, contentAlignment = Alignment.Center) { if (c == col) Icon(Icons.Rounded.Check, null, tint = Color.White) }
                    }
                }
                err?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(top = 8.dp)) }
            }
            ClayCard {
                Row(Modifier.fillMaxWidth().heightIn(min = 48.dp).toggleable(f.hideBoard, role = Role.Switch) { on -> scope.launch { runCatching { f.saveHide(on) }.onFailure { err = it.message ?: "Could not save. Are you online?" } } }, verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) { Text("Hide me from the leaderboard", fontWeight = FontWeight.SemiBold); Text("Other people will not see your name or XP. Saved to your account.", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                    Switch(f.hideBoard, null)
                }
            }
        }
    }
}

// ---------- Study groups ----------
data class GroupRow(val id: String, val name: String, val code: String, val owner: Boolean, val members: Int)

@Composable
fun GroupsScreen(vm: AppViewModel, back: () -> Unit, open: (String) -> Unit) {
    var groups by remember { mutableStateOf<List<GroupRow>?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    var create by remember { mutableStateOf(false) }
    var name by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val load = { scope.launch { runCatching { Api.obj("/api/groups").getJSONArray("groups") }.onSuccess { a -> groups = (0 until a.length()).map { a.getJSONObject(it) }.map { GroupRow(it.optString("id"), it.optString("name"), it.optString("code"), it.optBoolean("owner"), it.optInt("members")) }; err = null }
        .onFailure { err = it.message ?: "Groups need an internet connection." } }; Unit }
    LaunchedEffect(Unit) { load() }
    if (create) AlertDialog({ create = false }, title = { Text("New study group") },
        text = { OutlinedTextField(name, { name = it.take(60) }, label = { Text("Group name") }, singleLine = true) },
        confirmButton = { TextButton({ busy = true; scope.launch { runCatching { Api.obj("/api/groups", JSONObject().put("name", name)).getString("id") }.onSuccess { id -> busy = false; create = false; name = ""; open(id) }.onFailure { busy = false; vm.message = it.message ?: "Could not create the group." } } }, Modifier.heightIn(min = 48.dp), enabled = name.trim().length >= 2 && !busy) { Text("Create") } },
        dismissButton = { TextButton({ create = false }, Modifier.heightIn(min = 48.dp)) { Text("Cancel") } })
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding()) {
        ScreenTop("Study groups", back) { IconButton({ create = true }) { Icon(Icons.Rounded.Add, "Create a group") } }
        LazyColumn(contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 24.dp)) {
            item {
                Text("Study with your class or friends: a weekly XP board, answers and active days for everyone in the group.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                ClayCard(Modifier.padding(top = 8.dp)) {
                    Text("Join with a code", fontWeight = FontWeight.ExtraBold)
                    Row(Modifier.padding(top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(code, { code = it.take(80) }, Modifier.weight(1f), label = { Text("Group code or invite link") }, singleLine = true, keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters))
                        Spacer(Modifier.width(8.dp))
                        val c = Regex("[A-Fa-f0-9]{8}").findAll(code.substringAfterLast("join/")).lastOrNull()?.value?.uppercase()
                        Button({ busy = true; scope.launch { runCatching { Api.obj("/api/groups/join", JSONObject().put("code", c)).getString("id") }.onSuccess { id -> busy = false; code = ""; open(id) }.onFailure { busy = false; vm.message = it.message ?: "Could not join." } } },
                            Modifier.heightIn(min = 56.dp), enabled = c != null && !busy) { Text("Join") }
                    }
                }
            }
            if (err != null) item { EmptyState(Icons.Rounded.CloudOff, "Groups need internet", err!!) }
            else if (groups == null) item { SkeletonCard(80) }
            else if (groups!!.isEmpty()) item { EmptyState(Icons.Rounded.Groups, "No groups yet", "Create one and share the code, or join a friend's group.") }
            items(groups.orEmpty(), key = { it.id }) { g ->
                ClayCard(onClick = { open(g.id) }) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Rounded.Groups, null, tint = MaterialTheme.colorScheme.primary); Spacer(Modifier.width(12.dp))
                        Column(Modifier.weight(1f)) { Text(g.name, fontWeight = FontWeight.ExtraBold, maxLines = 1, overflow = TextOverflow.Ellipsis); Text("${g.members} member${if (g.members == 1) "" else "s"} · code ${g.code}${if (g.owner) " · you organise" else ""}", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                        Icon(Icons.Rounded.ChevronRight, null)
                    }
                }
            }
        }
    }
}

@Composable
fun GroupScreen(vm: AppViewModel, id: String, back: () -> Unit) {
    var d by remember { mutableStateOf<JSONObject?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    var confirm by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val ctx = LocalContext.current
    LaunchedEffect(id) { runCatching { Api.obj("/api/groups/$id") }.onSuccess { d = it }.onFailure { err = it.message ?: "Could not load the group." } }
    val o = d
    if (confirm && o != null) AlertDialog({ confirm = false }, title = { Text(if (o.optBoolean("owner")) "Delete this group?" else "Leave this group?") },
        text = { Text(if (o.optBoolean("owner")) "You organise this group. Leaving deletes it for everyone." else "You can join again with the code.") },
        confirmButton = { TextButton({ confirm = false; scope.launch { runCatching { Api.call("/api/groups/$id/leave", JSONObject()) }.onSuccess { vm.message = if (o.optBoolean("owner")) "Group deleted" else "You left the group"; back() }.onFailure { vm.message = it.message ?: "Could not leave." } } }, Modifier.heightIn(min = 48.dp)) { Text(if (o.optBoolean("owner")) "Delete" else "Leave", color = Bad) } },
        dismissButton = { TextButton({ confirm = false }, Modifier.heightIn(min = 48.dp)) { Text("Cancel") } })
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding()) {
        ScreenTop(o?.optString("name") ?: "Group", back)
        when {
            err != null -> EmptyState(Icons.Rounded.CloudOff, "Group not available", err!!)
            o == null -> Column(Modifier.padding(16.dp)) { SkeletonCard(120); SkeletonCard(200) }
            else -> {
                val members = o.getJSONArray("members"); val t = o.optJSONObject("totals")
                LazyColumn(contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 24.dp)) {
                    item {
                        ClayCard {
                            Text("Invite code", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text(o.optString("code"), fontSize = 30.sp, fontWeight = FontWeight.Black, letterSpacing = 3.sp, color = MaterialTheme.colorScheme.primary)
                            Text("${t?.optInt("xp") ?: 0} XP this week · ${t?.optInt("answers") ?: 0} answers · ${t?.optInt("active") ?: 0} of ${members.length()} active", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            PushButton("Share the invite", { ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "Join my study group \"${o.optString("name")}\" on Eudora Exam Prep: code ${o.optString("code")} or ${Api.SITE}/#/join/${o.optString("code")}"), "Invite to group")) }, Modifier.fillMaxWidth().padding(top = 10.dp), icon = Icons.Rounded.Share)
                        }
                    }
                    item { Text("This week", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(top = 14.dp, bottom = 2.dp)) }
                    items(members.length(), key = { "m$it" }) { i ->
                        val m = members.getJSONObject(i)
                        Row(Modifier.padding(vertical = 4.dp).fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(if (m.optBoolean("me")) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surface).heightIn(min = 60.dp).padding(horizontal = 12.dp).semantics(mergeDescendants = true) {},
                            verticalAlignment = Alignment.CenterVertically) {
                            Text("${i + 1}", Modifier.width(26.dp), fontWeight = FontWeight.Black); AvatarBadge(m.optString("avatar").ifBlank { null }, m.optString("name"), 38); Spacer(Modifier.width(10.dp))
                            Column(Modifier.weight(1f)) {
                                Text(m.optString("name") + (if (m.optBoolean("me")) " (you)" else "") + (if (m.optBoolean("owner")) " · organiser" else ""), fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text("${m.optInt("answers")} answers · ${m.optInt("daysActive")} day${if (m.optInt("daysActive") == 1) "" else "s"} active", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            Text("${m.optInt("xp")} XP", fontWeight = FontWeight.ExtraBold, color = MaterialTheme.colorScheme.primary)
                        }
                    }
                    item { OutlinedButton({ confirm = true }, Modifier.fillMaxWidth().padding(top = 16.dp).heightIn(min = 48.dp)) { Icon(if (o.optBoolean("owner")) Icons.Rounded.Delete else Icons.AutoMirrored.Rounded.ExitToApp, null); Spacer(Modifier.width(8.dp)); Text(if (o.optBoolean("owner")) "Delete group" else "Leave group") } }
                }
            }
        }
    }
}

// ---------- Friend challenges ----------
@Composable
fun ChallengesScreen(vm: AppViewModel, back: () -> Unit, openCode: (String) -> Unit, started: () -> Unit) {
    var code by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf<String?>(null) }
    var msg by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    val exams = vm.overview?.exams?.filter { !it.locked && !it.id.endsWith("-practice") }.orEmpty()
    val c = Regex("[A-Fa-f0-9]{10}").findAll(code.substringAfterLast("challenge/")).lastOrNull()?.value?.lowercase()
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding()) {
        ScreenTop("Challenges", back)
        LazyColumn(contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 24.dp)) {
            item {
                Text("Play the same questions as a friend and compare scores.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                ClayCard(Modifier.padding(top = 8.dp)) {
                    Text("Open a challenge", fontWeight = FontWeight.ExtraBold)
                    Row(Modifier.padding(top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(code, { code = it.take(120) }, Modifier.weight(1f), label = { Text("Code or link from a friend") }, singleLine = true)
                        Spacer(Modifier.width(8.dp)); Button({ openCode(c!!) }, Modifier.heightIn(min = 56.dp), enabled = c != null) { Text("Open") }
                    }
                }
                Text("Start a challenge", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(top = 16.dp))
                Text("Play an online round, then tap “Challenge a friend” on the result to get a link.", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                msg?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(top = 6.dp)) }
            }
            items(exams, key = { it.id }) { e ->
                ClayCard(onClick = { busy = e.id; msg = null; scope.launch { val r = startOnlineRound(vm, e.id, "same"); busy = null; if (r.error != null) msg = r.error else started() } }) {
                    Row(verticalAlignment = Alignment.CenterVertically) { Text(e.name, Modifier.weight(1f), fontWeight = FontWeight.Bold, maxLines = 2); if (busy == e.id) CircularProgressIndicator(Modifier.size(24.dp), strokeWidth = 2.dp) else Icon(Icons.Rounded.PlayArrow, "Start") }
                }
            }
        }
    }
}

@Composable
fun ChallengeScreen(vm: AppViewModel, code: String, back: () -> Unit, play: () -> Unit) {
    var d by remember { mutableStateOf<JSONObject?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val ctx = LocalContext.current
    LaunchedEffect(code) { runCatching { Api.obj("/api/challenges/$code") }.onSuccess { d = it }.onFailure { err = it.message ?: "Could not load the challenge." } }
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding()) {
        ScreenTop("Challenge", back)
        val o = d
        when {
            err != null -> EmptyState(Icons.Rounded.CloudOff, "Challenge not available", err!!)
            o == null -> Column(Modifier.padding(16.dp)) { SkeletonCard(120); SkeletonCard(160) }
            else -> {
                val rows = o.getJSONArray("results")
                LazyColumn(contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 24.dp)) {
                    item {
                        ClayCard {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                AvatarBadge(o.optString("ownerAvatar").ifBlank { null }, o.optString("owner"), 44); Spacer(Modifier.width(12.dp))
                                Column { Text("${o.optString("owner")}'s challenge", fontWeight = FontWeight.ExtraBold); Text("${o.optString("examName")} · ${o.optInt("questions")} questions", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                            }
                            when {
                                o.optBoolean("locked") -> Text("This exam needs an access key.", Modifier.padding(top = 10.dp), color = MaterialTheme.colorScheme.error)
                                o.optBoolean("finished") -> Chip("You have played this challenge", Ok.copy(alpha = .15f), Ok)
                                else -> PushButton(if (busy) "Preparing…" else if (o.optBoolean("played")) "Continue the challenge" else "Play the challenge", {
                                    busy = true
                                    scope.launch {
                                        if (o.optBoolean("played") && !o.isNull("roundId")) {
                                            runCatching { Api.obj("/api/rounds/${o.getString("roundId")}") }.onSuccess { r -> vm.f.online = OnlineRound(r.getString("id"), o.optString("exam"), o.optString("examName"), "challenge", parseOQs(r.optJSONArray("questions")), null, code); vm.f.onlineResult = null; busy = false; play() }
                                                .onFailure { busy = false; vm.message = it.message ?: "Could not continue." }
                                        } else {
                                            val r = startOnlineRound(vm, o.optString("exam"), "challenge", code); busy = false
                                            if (r.error != null) vm.message = r.error else if (r.already != null) vm.message = "You have already played this one." else play()
                                        }
                                    }
                                }, Modifier.fillMaxWidth().padding(top = 10.dp), enabled = !busy, icon = Icons.Rounded.PlayArrow)
                            }
                            OutlinedButton({ shareChallenge(ctx, o.optString("examName"), o.optInt("questions"), code) }, Modifier.fillMaxWidth().padding(top = 8.dp).heightIn(min = 48.dp)) { Icon(Icons.Rounded.Share, null); Spacer(Modifier.width(8.dp)); Text("Share this challenge") }
                        }
                    }
                    item { Text("Scores", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(top = 14.dp, bottom = 2.dp)) }
                    if (rows.length() == 0) item { Text("Nobody has finished yet.", color = MaterialTheme.colorScheme.onSurfaceVariant) }
                    items(rows.length(), key = { "r$it" }) { i ->
                        val r = rows.getJSONObject(i)
                        Row(Modifier.padding(vertical = 4.dp).fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(if (r.optBoolean("me")) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surface).heightIn(min = 60.dp).padding(horizontal = 12.dp).semantics(mergeDescendants = true) {}, verticalAlignment = Alignment.CenterVertically) {
                            Text("${i + 1}", Modifier.width(26.dp), fontWeight = FontWeight.Black); AvatarBadge(r.optString("avatar").ifBlank { null }, r.optString("name"), 36); Spacer(Modifier.width(10.dp))
                            Text(r.optString("name") + if (r.optBoolean("me")) " (you)" else "", Modifier.weight(1f), fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Column(horizontalAlignment = Alignment.End) { Text("${r.optInt("score")}/${r.optInt("total")}", fontWeight = FontWeight.ExtraBold, color = MaterialTheme.colorScheme.primary); Text("${r.optInt("seconds")} s", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                        }
                    }
                }
            }
        }
    }
}
