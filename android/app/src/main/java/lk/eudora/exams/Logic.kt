package lk.eudora.exams

import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.random.Random

enum class Mode(val label: String) { PRACTICE("Practice round"), MOCK("Mock exam"), WEAK("Weak domains"), MISTAKES("Retry my mistakes"), LIGHTNING("Lightning round"), DOMAIN("Domain round"), SAVED("Saved questions") }

data class RoundQ(val q: Question, val order: List<String>) // order: option keys as shown
data class Round(val examId: String, val examName: String, val mode: Mode, val questions: List<RoundQ>, val passPct: Int, val minutes: Int?, val learn: Boolean)
data class DomainScore(val domain: String, val correct: Int, val total: Int) { val pct get() = if (total == 0) 0 else (100.0 * correct / total).roundToInt() }
data class Result(val score: Int, val total: Int, val passPct: Int, val domains: List<DomainScore>, val missed: List<Pair<RoundQ, List<String>>>, val seconds: Int) {
    val pct get() = if (total == 0) 0 else (100.0 * score / total).roundToInt()
    val passed get() = pct >= passPct
    val xp get() = score * 10 + (total - score) * 2
}

object Logic {
    // Questions spread across domains by syllabus weight, unseen-in-this-device first, shuffled options unless the set keeps them.
    fun build(pack: Pack, mode: Mode, wrong: Set<String>, recent: Set<String>, domain: String? = null, rnd: Random = Random.Default, learn: Boolean = true, saved: Set<String> = emptySet()): Round? {
        val size = when (mode) { Mode.MOCK -> pack.mockQuestions; else -> 10 }
        var pool = pack.questions
        pool = when (mode) {
            Mode.MISTAKES -> pool.filter { it.id in wrong }
            Mode.DOMAIN -> pool.filter { it.domain == domain }
            Mode.SAVED -> pool.filter { it.id in saved }
            Mode.WEAK -> { val weak = pool.filter { it.id in wrong }.map { it.domain }.toSet(); if (weak.isEmpty()) pool else pool.filter { it.domain in weak } }
            else -> pool
        }
        if (pool.isEmpty()) return null
        val weights = pack.domains.ifEmpty { pool.map { it.domain }.toSet().associateWith { 1.0 } }
        val total = weights.values.sum()
        val picked = mutableListOf<Question>()
        val byDomain = pool.groupBy { it.domain }.mapValues { (_, l) -> l.shuffled(rnd).sortedBy { if (it.id in recent) 1 else 0 } }
        for ((d, w) in weights) {
            val n = max(if (mode == Mode.DOMAIN || mode == Mode.SAVED) size else 0, (size * w / total).roundToInt())
            picked += byDomain[d].orEmpty().take(n)
        }
        if (picked.size < size) picked += pool.filter { it !in picked }.shuffled(rnd).sortedBy { if (it.id in recent) 1 else 0 }.take(size - picked.size)
        val qs = picked.distinctBy { it.id }.shuffled(rnd).take(size).map { q -> RoundQ(q, if (q.keepOrder) q.options.keys.toList() else q.options.keys.shuffled(rnd)) }
        return Round(pack.examId, pack.name, mode, qs, pack.passPct, if (mode == Mode.MOCK) pack.mockMinutes else null, learn && mode != Mode.MOCK)
    }

    fun isRight(q: Question, mine: List<String>) = mine.sorted() == q.correct.sorted()

    fun grade(r: Round, answers: Map<String, List<String>>, seconds: Int): Result {
        val doms = linkedMapOf<String, IntArray>()
        val missed = mutableListOf<Pair<RoundQ, List<String>>>()
        var score = 0
        for (rq in r.questions) {
            val mine = answers[rq.q.id].orEmpty()
            val ok = isRight(rq.q, mine)
            val d = doms.getOrPut(rq.q.domain) { IntArray(2) }
            d[1]++; if (ok) { d[0]++; score++ } else missed += rq to mine
        }
        return Result(score, r.questions.size, r.passPct, doms.map { (k, v) -> DomainScore(k, v[0], v[1]) }.sortedBy { it.pct }, missed, seconds)
    }

    // Shown letters are A, B, C... in display order; the stored keys stay the original ones.
    fun letter(i: Int) = ('A' + i).toString()

    // Level n starts at 50*n*(n-1) XP (same formula as the site).
    fun levelFor(xp: Int): Level {
        val level = ((1 + kotlin.math.sqrt(1 + 8.0 * max(0, xp) / 100)) / 2).toInt()
        val start = 50 * level * (level - 1); val next = 50 * (level + 1) * level
        return Level(level, xp, start, next, (100.0 * (xp - start) / (next - start)).roundToInt())
    }

    // Question of the day: the same question for everyone on this device's pack for a given date.
    fun dailyIndex(epochDay: Long, examId: String, size: Int) = if (size == 0) -1 else ((epochDay * 2654435761L + examId.hashCode()).mod(size.toLong())).toInt()

    // Access key input: keep only the key alphabet (no 0/O/1/I), drop a typed "EXAM" prefix, group as XXXX-XXXX-XXXX.
    private const val KEY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    fun keyBody(input: String): String {
        val s = input.uppercase().filter { it.isLetterOrDigit() }.removePrefix("EXAM")
        return s.filter { it in KEY_ALPHABET }.take(12).chunked(4).joinToString("-")
    }
}
