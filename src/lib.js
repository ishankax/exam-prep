// Pure helpers (no bindings), unit-tested in test/lib.test.js.

export const LEVELS = ['Foundational', 'Associate', 'Professional'];
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

// Split n slots across weighted keys with the largest-remainder method.
export function distribute(weights, n) {
  const keys = Object.keys(weights).filter((k) => weights[k] > 0);
  const total = keys.reduce((s, k) => s + weights[k], 0);
  if (!keys.length || n <= 0) return {};
  const raw = keys.map((k) => ({ k, v: (weights[k] / total) * n }));
  const out = Object.fromEntries(raw.map(({ k, v }) => [k, Math.floor(v)]));
  let left = n - Object.values(out).reduce((a, b) => a + b, 0);
  raw.sort((a, b) => (b.v % 1) - (a.v % 1));
  for (let i = 0; left > 0; i = (i + 1) % raw.length, left--) out[raw[i].k]++;
  return out;
}

// Domain counts for a round. 'harder': 60% on weak domains (accuracy < 80%), 40% by syllabus weight.
export function planRound(domains, stats, n, mode) {
  const weak = Object.keys(domains)
    .map((d) => ({ d, acc: stats[d]?.total ? stats[d].correct / stats[d].total : null }))
    .filter((x) => x.acc !== null && x.acc < 0.8)
    .sort((a, b) => a.acc - b.acc)
    .slice(0, 3);
  if (mode !== 'harder' || !weak.length) return distribute(domains, n);
  const weakN = Math.round(n * 0.6);
  // Weaker domains get more of the 60%.
  const weakPlan = distribute(Object.fromEntries(weak.map((x) => [x.d, 1.05 - x.acc])), weakN);
  const rest = distribute(domains, n - weakN);
  for (const [d, c] of Object.entries(weakPlan)) rest[d] = (rest[d] || 0) + c;
  return rest;
}

// Adaptive difficulty: start at the exam level, go up when recent accuracy > 80%, down when < 50%.
export function pickLevel(baseLevel, recent, mode) {
  let i = Math.max(0, LEVELS.indexOf(baseLevel));
  if (recent.total >= 5) {
    const acc = recent.correct / recent.total;
    if (acc > 0.8) i++;
    else if (acc < 0.5) i--;
  }
  if (mode === 'harder') i++;
  return LEVELS[Math.min(2, Math.max(0, i))];
}

// Choose questions per domain (see rank below). One concept per round.
export function pickQuestions(pool, plan, history, rand = Math.random, level = null) {
  const usedConcepts = new Set();
  const picked = [];
  // Unseen first, then missed, then seen; within each, questions at the round's level first.
  const rank = (q) => (!history[q.id] ? 0 : history[q.id].wrong ? 2 : 4) + (level && q.level !== level ? 1 : 0);
  for (const [domain, count] of Object.entries(plan)) {
    const cands = pool.filter((q) => q.domain === domain)
      .map((q) => ({ q, r: rank(q), t: rand() }))
      .sort((a, b) => a.r - b.r || a.t - b.t);
    let got = 0;
    for (const { q } of cands) {
      if (got >= count) break;
      const c = (q.concept || q.id).toLowerCase();
      if (usedConcepts.has(c)) continue;
      usedConcepts.add(c);
      picked.push(q);
      got++;
    }
  }
  return picked;
}

// How many fresh (unseen) questions each domain is short of for this plan.
export function shortfall(pool, plan, history) {
  const out = {};
  for (const [d, n] of Object.entries(plan)) {
    const fresh = pool.filter((q) => q.domain === d && !history[q.id]).length;
    if (fresh < n) out[d] = n - fresh;
  }
  return out;
}

// Shuffle option order so the correct letter (and "all of A,B,C" patterns) give no hint.
export function shuffleQuestion(q, rand = Math.random) {
  if (q.keepOrder) return q; // fixed practice sets: explanations refer to the original letters
  const keys = Object.keys(q.options);
  const order = keys.map((k) => ({ k, t: rand() })).sort((a, b) => a.t - b.t).map((x) => x.k);
  const map = Object.fromEntries(order.map((oldK, i) => [oldK, LETTERS[i]]));
  const remap = (obj) => Object.fromEntries(Object.entries(obj || {}).map(([k, v]) => [map[k], v]));
  return {
    ...q,
    options: Object.fromEntries(order.map((k) => [map[k], q.options[k]])),
    correctAnswer: q.correctAnswer.map((k) => map[k]).sort(),
    distractorAnalysis: remap(q.distractorAnalysis),
  };
}

const statusOf = (pct) => (pct >= 80 ? 'Strong' : pct >= 60 ? 'Borderline' : 'Weak');

// Grade a round. answers: { questionId: ['A', ...] }. Multi-select needs the exact set.
export function grade(questions, answers, passPct) {
  const domains = {};
  const missed = [];
  let correct = 0;
  for (const q of questions) {
    const mine = [...new Set(answers[q.id] || [])].sort();
    const ok = mine.length === q.correctAnswer.length && mine.every((x, i) => x === q.correctAnswer[i]);
    domains[q.domain] ??= { correct: 0, total: 0 };
    domains[q.domain].total++;
    if (ok) { correct++; domains[q.domain].correct++; continue; }
    missed.push({
      id: q.id, domain: q.domain, concept: q.concept, question: q.question, options: q.options,
      yourAnswer: mine, correctAnswer: q.correctAnswer, rationale: q.rationale, evidence: q.evidence, basedOn: q.basedOn,
      whyYoursFails: mine.length
        ? mine.filter((k) => !q.correctAnswer.includes(k)).map((k) => `${k}: ${q.distractorAnalysis?.[k] || 'Not a correct option.'}`)
          .concat(q.correctAnswer.length > 1 ? q.correctAnswer.filter((k) => !mine.includes(k)).map((k) => `${k} was also correct and was not selected.`) : [])
        : ['No answer given.'],
    });
  }
  const pct = Math.round((correct / questions.length) * 100);
  const breakdown = Object.entries(domains).map(([domain, s]) => {
    const p = Math.round((s.correct / s.total) * 100);
    return { domain, correct: s.correct, total: s.total, pct: p, status: statusOf(p) };
  });
  const byDomain = {};
  for (const m of missed) (byDomain[m.domain] ??= []).push(m.concept || 'see deep-dive');
  const weakSpots = Object.entries(byDomain)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 3)
    .map(([d, cs]) => `${d}: ${[...new Set(cs)].join('; ')}`);
  return { score: correct, total: questions.length, pct, passPct, passed: pct >= passPct, breakdown, missed, weakSpots };
}

// Leitner spaced repetition: box 1..6, interval in days. "Again" goes back to box 1 and is due in 1 minute.
const INTERVAL_DAYS = [0, 1, 2, 4, 8, 16, 32];
export function nextCard(box, knew, now = Date.now()) {
  if (!knew) return { box: 1, due: now + 60_000 };
  const b = Math.min(6, (box || 0) + 1);
  return { box: b, due: now + INTERVAL_DAYS[b] * 86_400_000 };
}

// Split extracted text into chunks of about `size` characters on paragraph (then line, then space) boundaries.
export function chunkText(text, size = 4000) {
  const clean = String(text).replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  const out = [];
  let rest = clean;
  while (rest.length > size) {
    let cut = rest.lastIndexOf('\n\n', size);
    if (cut < size / 2) cut = rest.lastIndexOf('\n', size);
    if (cut < size / 2) cut = rest.lastIndexOf(' ', size);
    if (cut < size / 2) cut = size;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out.filter((c) => c.length >= 40);
}

// Pick up to `n` chunks most related to the given domains (keyword overlap), ties broken at random.
export function pickChunks(chunks, domains, n = 2, rand = Math.random) {
  const words = [...new Set(domains.join(' ').toLowerCase().match(/[a-z0-9]{4,}/g) || [])];
  return chunks
    .map((c) => {
      const t = c.text.toLowerCase();
      // Material titled with the domain name (e.g. "Course slides: Kubernetes") wins outright.
      const named = c.title && domains.some((d) => c.title.includes(d)) ? 1000 : 0;
      return { c, s: named + words.reduce((s, w) => s + (t.split(w).length - 1), 0), r: rand() };
    })
    .sort((a, b) => b.s - a.s || a.r - b.r)
    .reduce((acc, x, _i, all) => {
      // Up to n-1 chunks from the domain's own material, plus the best other chunk (e.g. a service overview).
      if (acc.length >= n) return acc;
      const named = acc.filter((y) => y.s >= 1000).length;
      if (n > 1 && x.s >= 1000 && named >= n - 1 && all.some((y) => y.s < 1000)) return acc;
      return acc.concat(x);
    }, [])
    .map((x) => x.c);
}

// True when a single-answer question gives itself away: the correct option is >25% longer than every wrong one.
export function answerByLength(options, correct) {
  if (correct.length !== 1) return false;
  const others = Object.entries(options).filter(([k]) => k !== correct[0]).map(([, v]) => String(v).length);
  return String(options[correct[0]]).length > 1.25 * Math.max(...others);
}

// Validate one AI-generated question; returns a clean question or null.
export function validateQuestion(q, domains) {
  if (!q || typeof q !== 'object') return null;
  const opts = q.options && typeof q.options === 'object' ? q.options : null;
  if (!opts) return null;
  const keys = Object.keys(opts).filter((k) => LETTERS.includes(k) && typeof opts[k] === 'string' && opts[k].trim());
  // True/false questions have exactly two options, True and False.
  const isTF = keys.length === 2 && /^true$/i.test(opts[keys[0]].trim()) && /^false$/i.test(opts[keys[1]].trim());
  if (!isTF && (keys.length < 4 || keys.length > 6)) return null;
  const correct = [...new Set((Array.isArray(q.correctAnswer) ? q.correctAnswer : [q.correctAnswer]).map(String))].sort();
  if (!correct.length || !correct.every((k) => keys.includes(k))) return null;
  const type = correct.length > 1 ? 'multi_select' : 'single_choice';
  const domain = domains.find((d) => d.toLowerCase() === String(q.domain || '').toLowerCase());
  if (!domain || typeof q.question !== 'string' || q.question.length < 20 || typeof q.rationale !== 'string') return null;
  if (!isTF && answerByLength(opts, correct)) return null;
  const str = (s, max) => String(s).slice(0, max);
  return {
    domain, type,
    concept: str(q.concept || q.question.slice(0, 60), 120),
    question: str(q.question, 2000),
    options: Object.fromEntries(keys.map((k) => [k, str(opts[k], 500)])),
    correctAnswer: correct,
    rationale: str(q.rationale, 2000),
    distractorAnalysis: Object.fromEntries(keys.filter((k) => !correct.includes(k)).map((k) => [k, str(q.distractorAnalysis?.[k] || '', 800)])),
    ...(isTF ? { trueFalse: true } : {}),
    ...(q.evidence ? { evidence: str(q.evidence, 400) } : {}),
  };
}

// True when `quote` appears in `source` (case, punctuation and spacing ignored). Used to reject AI questions whose
// cited evidence is not really in the course material.
export function quoteInSource(quote, source) {
  const norm = (x) => String(x).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const q = norm(quote);
  return q.split(' ').length >= 5 && norm(source).includes(q);
}

// Near-duplicate check: word overlap (Jaccard) of stem plus correct answer text above `limit`.
const qTokens = (q) => new Set(`${q.question} ${q.correctAnswer.map((k) => q.options[k]).join(' ')}`.toLowerCase().match(/[a-z0-9]{3,}/g) || []);
export function dropNearDuplicates(fresh, pool, limit = 0.55) {
  const seen = pool.map(qTokens);
  const out = [];
  for (const q of fresh) {
    const t = qTokens(q);
    if (seen.some((s) => { let i = 0; for (const x of t) if (s.has(x)) i++; return i / (t.size + s.size - i) > limit; })) continue;
    seen.push(t); out.push(q);
  }
  return out;
}

// Predicted exam score from per-domain stats, weighted by the syllabus. Each domain's accuracy is pulled toward
// chance (25%) with a prior of 5 answers, so a domain with 1 lucky answer does not look mastered.
export function readiness(domains, stats) {
  let sum = 0, wsum = 0, covered = 0;
  for (const [d, w] of Object.entries(domains)) {
    const s = stats[d] || { correct: 0, total: 0 };
    sum += w * ((s.correct + 1.25) / (s.total + 5));
    wsum += w;
    if (s.total >= 5) covered += w;
  }
  return wsum ? { pct: Math.round((100 * sum) / wsum), coverage: Math.round((100 * covered) / wsum) } : { pct: 0, coverage: 0 };
}

// Consecutive study days ending today (or yesterday, so the streak is not lost before today's session).
export function streak(days, today) {
  const set = new Set(days);
  const d = new Date(`${today}T00:00:00Z`);
  if (!set.has(today)) d.setUTCDate(d.getUTCDate() - 1);
  let n = 0;
  while (set.has(d.toISOString().slice(0, 10))) { n++; d.setUTCDate(d.getUTCDate() - 1); }
  return n;
}

// Daily targets to finish theory and reach `goal` answered questions by the exam date.
export function studyPlan(examDate, today, { chaptersLeft, answered, goal = 300, dueCards }) {
  const days = Math.max(1, Math.round((Date.parse(`${examDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000));
  return {
    daysLeft: days,
    chaptersPerDay: chaptersLeft ? Math.ceil(chaptersLeft / Math.max(1, days - 3)) : 0, // finish theory 3 days early
    roundsPerDay: Math.max(1, Math.ceil(Math.max(0, goal - answered) / 10 / days)),
    cardsToday: dueCards,
  };
}

// Full-length mock exam: real question count and minutes where known, else a vendor default.
// shortcut: per-exam numbers live here, not in exams.js; move them there when every exam has them.
// [questions, minutes] from the official exam pages. Microsoft publishes only "40-60 questions", so its exams use 50.
const MOCK = {
  'aws-saa-c03': [65, 130], 'aws-saa-c03-practice': [65, 130], 'az-104': [50, 100], cka: [40, 120], 'hccda-cloud-native': [60, 90],
  'az-900': [50, 45], 'ai-901': [50, 45], 'dp-900': [50, 45], 'az-305': [50, 100], 'az-400': [50, 100],
  'az-700': [50, 100], 'ai-103': [50, 120], 'ai-200': [50, 120], 'sc-500': [50, 120],
  'aws-clf-c02': [65, 90], 'aws-dva-c03': [65, 130], 'aws-soa-c03': [65, 130],
  'ckad': [40, 120],
  cks: [40, 120],
  // terraform-004: HashiCorp publishes the 60-minute length but not the question count (57 is the usual report).
  'terraform-004': [57, 60],
  'gcp-ace': [55, 120],
  'gcp-pca': [55, 120],
};
export function mockSpec(exam) {
  return MOCK[exam.id] || (exam.vendor === 'AWS' ? [65, 130] : exam.vendor?.startsWith('Microsoft') ? [50, 100] : [60, 90]);
}

// The study-notes section that best matches a question: split notes at ## / ### headings, score each section by
// the question's key words it contains, return the best one trimmed to about `max` characters (whole lines,
// diagrams and code dropped). Used for the short theory shown right after answering.
const STOP = new Set('which what when where that this with from your have their they them then than into will would should could does about after before using used uses only also more most each such while there these those over under within without other another being been were'.split(' '));
const words = (s) => (String(s).toLowerCase().match(/[a-z0-9][a-z0-9.-]{2,}/g) || []).filter((w) => !STOP.has(w));
export function theorySnippet(md, text, max = 900, focus = '') {
  const keys = new Set(words(text));
  const strong = new Set(words(focus)); // concept and correct answer: count double
  const clean = String(md).replace(/```[\s\S]*?```/g, '');
  const sections = clean.split(/\n(?=#{2,3}\s)/).slice(1);
  let best = null, bestScore = 0;
  for (const sec of sections) {
    const [head, ...rest] = sec.split('\n');
    const title = head.replace(/^#+\s*/, '').trim();
    if (/^(key terms|exam focus|self-check|summary)/i.test(title)) continue;
    const body = rest.join('\n').trim();
    const ws = words(`${title} ${title} ${body}`);
    const hits = new Set(ws.filter((w) => keys.has(w) || strong.has(w)));
    const score = [...hits].reduce((n, w) => n + (strong.has(w) ? 2 : 1), 0) + ws.filter((w) => keys.has(w)).length / 20;
    if (body && score > bestScore) { bestScore = score; best = { title, body }; }
  }
  if (!best || bestScore < 2) return null;
  let out = '';
  for (const line of best.body.split('\n')) {
    if (out.length + line.length > max && out) break;
    out += `${line}\n`;
  }
  return { title: best.title, md: out.trim() };
}

// Micro-lessons: the simple notes' "In one minute" overview, each "###" key idea, and "Remember for the exam".
// Self-check sections are left out (the lesson quiz replaces them). Ids are title slugs, stable across edits.
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
export function lessonsOf(md) {
  const out = [];
  const parts = String(md).replace(/\r/g, '').split(/\n(?=##\s)/).slice(1);
  for (const part of parts) {
    const [head, ...rest] = part.split('\n');
    const h2 = head.replace(/^##\s*/, '').trim();
    if (/^(quick check|self-check|key terms)/i.test(h2)) continue;
    const body = rest.join('\n');
    const subs = body.split(/\n(?=###\s)/);
    if (subs.length > 1) {
      for (const sub of subs.slice(1)) {
        const [sh, ...srest] = sub.split('\n');
        const title = sh.replace(/^###\s*/, '').replace(/^\d+\.\s*/, '').trim();
        out.push({ id: slug(title), title, md: srest.join('\n').trim() });
      }
    } else if (body.trim()) {
      const title = /^in one minute/i.test(h2) ? 'The big picture' : /^remember/i.test(h2) ? 'Exam tips' : h2;
      out.push({ id: slug(title), title, md: body.trim() });
    }
  }
  return out;
}

// Questions that test a lesson: rank by how many of the question's key words (concept and correct answer count
// double) appear in the lesson. Unseen questions first, then missed, then the rest.
export function matchQuestions(pool, lesson, n = 3, history = {}) {
  const stem = (t) => words(t).map((w) => (w.length > 3 ? w.replace(/(es|s)$/, '') : w));
  const have = new Set(stem(`${lesson.title} ${lesson.md}`));
  // The lesson's key terms: its title and the **bold** terms. A match must share a title word or two rare key terms.
  const titleW = new Set(stem(lesson.title.replace(/^(the big picture|exam tips)$/i, '')));
  const key = new Set([...titleW, ...stem((lesson.md.match(/\*\*[^*]+\*\*/g) || []).join(' '))]);
  const docs = pool.map((q) => ({
    q,
    strong: new Set(stem(`${q.concept || ''} ${(q.correctAnswer || []).map((k) => q.options[k]).join(' ')}`)),
    rest: new Set(stem(q.question)),
  }));
  // Rarity weights: a word in most questions of the domain ("pod", "cluster") says little about the topic.
  const df = {};
  for (const d of docs) for (const w of new Set([...d.strong, ...d.rest])) df[w] = (df[w] || 0) + 1;
  const N = docs.length || 1;
  const idf = (w) => Math.log((N + 1) / (1 + (df[w] || 0)));
  const rare = (w) => (df[w] || 0) <= 2 || (df[w] || 0) / N < 0.12;
  const scored = docs.map(({ q, strong, rest }) => {
    let score = 0, keyHits = 0, titleHit = false;
    for (const w of strong) if (have.has(w)) { score += 2 * idf(w); if (key.has(w) && rare(w)) keyHits++; if (titleW.has(w) && ((df[w] || 0) <= 2 || (df[w] || 0) / N < 0.35)) titleHit = true; }
    for (const w of rest) if (have.has(w) && !strong.has(w)) score += idf(w);
    const seen = history[q.id] ? (history[q.id].wrong ? 1 : 2) : 0;
    return { q, score: score / Math.sqrt(strong.size + rest.size + 1), seen, ok: titleHit || keyHits >= 2 };
  }).filter((x) => x.ok);
  // Best matches first; among close scores prefer unseen, then missed questions.
  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, Math.max(n * 3, 6)).sort((a, b) => a.seen - b.seen || b.score - a.score);
  const out = [], concepts = new Set();
  for (const { q } of top) {
    const c = (q.concept || q.id).toLowerCase();
    if (concepts.has(c)) continue;
    concepts.add(c); out.push(q);
    if (out.length >= n) break;
  }
  return out;
}

// ---------- Access keys (premium exams) ----------
const KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I
// EXAM-XXXX-XXXX-XXXX from 12 random bytes (60 bits of the alphabet), so codes cannot be guessed.
export function makeKeyCode(bytes) {
  const s = Array.from(bytes.slice(0, 12), (b) => KEY_ALPHABET[b % 32]).join('');
  return `EXAM-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}
// Accepts what people type: lower case, spaces, missing dashes or the EXAM- prefix.
export function normalizeKeyCode(input) {
  const s = String(input || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^EXAM/, '');
  return s.length === 12 && [...s].every((c) => KEY_ALPHABET.includes(c)) ? `EXAM-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}` : null;
}
// Redeeming adds the key's days on top of any access still running.
export function extendEnds(currentEnds, days, t) {
  return Math.max(currentEnds || 0, t) + days * 86_400_000;
}
export function keyProblem(k, t, alreadyRedeemed) {
  if (!k) return 'That key is not valid. Check it and try again.';
  if (k.revoked_at) return 'This key has been cancelled.';
  if (alreadyRedeemed) return 'You have already used this key.';
  if (k.uses >= k.max_uses) return 'This key has already been used.';
  if (k.redeem_by && t > k.redeem_by) return 'This key has expired.';
  return null;
}
export function keyStatus(k, t) {
  return k.revoked_at ? 'revoked' : k.uses >= k.max_uses ? 'used' : k.redeem_by && t > k.redeem_by ? 'expired' : k.uses ? 'partly used' : 'unused';
}

// ---------- XP, levels, daily challenge, leaderboard week ----------
export const XP = { correct: 10, wrong: 2, lesson: 25, daily: 20, perfect: 30 };
export const xpFrom = ({ correct = 0, wrong = 0, lessons = 0, bonus = 0 }) => correct * XP.correct + wrong * XP.wrong + lessons * XP.lesson + bonus;
// Level n starts at 50*n*(n-1) XP: 0, 100, 300, 600, 1000 ... each level needs 100 more than the last.
export function levelFor(xp) {
  const level = Math.floor((1 + Math.sqrt(1 + (8 * Math.max(0, xp)) / 100)) / 2);
  const start = 50 * level * (level - 1), next = 50 * (level + 1) * level;
  return { level, xp, start, next, pct: Math.round((100 * (xp - start)) / (next - start)) };
}
// Daily challenge XP: 20 for finishing, 30 more for a perfect score, plus 10 per day of daily-challenge streak (max 50).
export const dailyXp = (score, total, streakDays) => XP.daily + (total && score === total ? XP.perfect : 0) + Math.min(50, 10 * Math.max(0, streakDays - 1));
// Same 5 questions for everyone on the same day and exam: a shuffle seeded by the day and exam id.
export function seededShuffle(items, seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const rand = () => { h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5) >>> 0; return h / 2 ** 32; };
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// Leaderboard weeks start Monday 00:00 in Sri Lanka (UTC+5:30).
export function weekStart(t) {
  const off = 5.5 * 3_600_000, d = new Date(t + off);
  const day = (d.getUTCDay() + 6) % 7;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day) - off;
}

// ---------- AI study coach ----------
// exams: [{ id, name, daysLeft, readiness, weak: [{ domain, pct }], dueCards, theory }] (most urgent first).
const COACH_TYPES = ['lesson', 'round', 'cards', 'mock', 'blitz', 'daily'];
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
// Rule-based week: weakest domains get focused rounds, lessons early in the week, a mock near the end, cards daily.
export function coachFallback(exams) {
  const list = exams.slice(0, 2);
  if (!list.length) return { summary: 'Pick an exam and do a first round; your coach plans from your results.', days: DAY_NAMES.map((day) => ({ day, focus: 'Get started', tasks: [{ type: 'daily', exam: null, text: 'Do a daily challenge', minutes: 5 }] })) };
  const days = DAY_NAMES.map((day, i) => {
    const e = list[i % list.length], weak = e.weak[i % Math.max(1, e.weak.length)];
    const tasks = [{ type: 'daily', exam: e.id, text: `Daily challenge: ${e.name}`, minutes: 5 }];
    if (i === 5 && (e.readiness ?? 0) >= 50) tasks.push({ type: 'mock', exam: e.id, text: `Mock exam: ${e.name}`, minutes: 90 });
    else if (weak) tasks.push({ type: 'round', exam: e.id, domain: weak.domain, text: `10 questions on ${weak.domain}`, minutes: 15 });
    else tasks.push({ type: 'round', exam: e.id, text: `Practice round: ${e.name}`, minutes: 15 });
    if (e.theory && i % 2 === 0) tasks.push({ type: 'lesson', exam: e.id, text: `2 lessons in ${weak ? weak.domain : 'the next chapter'}`, minutes: 15 });
    if (e.dueCards) tasks.push({ type: 'cards', exam: e.id, text: 'Review your due flashcards', minutes: 10 });
    if (i === 6) tasks.push({ type: 'blitz', exam: e.id, text: 'True/False blitz for fun', minutes: 2 });
    return { day, focus: weak ? weak.domain : e.name, tasks };
  });
  const e = list[0];
  return { summary: `Focus on ${e.name}${e.daysLeft != null ? ` (${e.daysLeft} days to go)` : ''}: ${e.weak.length ? `your weakest area is ${e.weak[0].domain} at ${e.weak[0].pct}%.` : 'build a base with daily rounds.'}`, days };
}
// Keep only well-formed AI output: 7 days, known task types, exam ids the user has, short text.
export function cleanCoachPlan(plan, examIds, domainsByExam = {}) {
  if (!plan || !Array.isArray(plan.days)) return null;
  const days = DAY_NAMES.map((day, i) => {
    const d = plan.days[i] || {};
    const tasks = (Array.isArray(d.tasks) ? d.tasks : []).slice(0, 4).map((t) => ({
      type: COACH_TYPES.includes(t?.type) ? t.type : null,
      exam: examIds.includes(t?.exam) ? t.exam : null,
      domain: t?.domain && (domainsByExam[t?.exam] || []).includes(t.domain) ? t.domain : undefined,
      text: /\b(watch|video|youtube|book|website)\b/i.test(String(t?.text || '')) ? '' : String(t?.text || '').replace(/\s+/g, ' ').trim().slice(0, 120),
      minutes: Math.max(2, Math.min(120, Math.round(+t?.minutes || 10))),
    })).filter((t) => t.type && t.text && (t.exam || t.type === 'daily'));
    const focus = String(d.focus || '').trim().slice(0, 60);
    return { day, focus: focus && !/^(short|<.*>|focus)$/i.test(focus) ? focus : tasks.find((t) => t.domain)?.domain || 'Practice', tasks };
  });
  if (days.filter((d) => d.tasks.length).length < 5) return null;
  return { summary: String(plan.summary || '').trim().slice(0, 300), days };
}

// ---------- Web push (VAPID, no payload) ----------
export const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
// ES256 JWT for the push service at `aud`; WebCrypto ECDSA signatures are already raw r||s as JWT needs.
export async function vapidJwt(privateJwk, aud, sub, now = Date.now()) {
  const key = await crypto.subtle.importKey('jwk', privateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const enc = (o) => b64url(new TextEncoder().encode(JSON.stringify(o)));
  const data = `${enc({ typ: 'JWT', alg: 'ES256' })}.${enc({ aud, exp: Math.floor(now / 1000) + 12 * 3600, sub })}`;
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(data)));
  return `${data}.${b64url(sig)}`;
}

// ---------- Admin monitoring helpers ----------
const SL_OFFSET = 5.5 * 3_600_000;
// Calendar day (YYYY-MM-DD) of a millisecond timestamp in Sri Lanka time.
export const dayKeyLK = (t) => new Date(t + SL_OFFSET).toISOString().slice(0, 10);
// Midnight (ms) that starts the Sri Lanka day containing t.
export const dayStartLK = (t) => Math.floor((t + SL_OFFSET) / 86_400_000) * 86_400_000 - SL_OFFSET;
// The last n Sri Lanka days ending with the day of t, oldest first.
export function lastDaysLK(t, n) {
  const start = dayStartLK(t);
  return Array.from({ length: n }, (_, i) => dayKeyLK(start - (n - 1 - i) * 86_400_000 + 12 * 3_600_000));
}
// Admin-set PIN: 4 to 12 characters, no control characters. Returns an error text or null.
export function pinProblem(pin) {
  if (typeof pin !== 'string') return 'PIN must be text.';
  if (pin.length < 4 || pin.length > 12) return 'PIN must be 4 to 12 characters.';
  if (/[\u0000-\u001f\u007f]/.test(pin)) return 'PIN has invalid characters.';
  return null;
}
// Title and body of an admin broadcast, trimmed and length-limited; null when invalid.
export function cleanBroadcast(body) {
  const title = String(body?.title ?? '').trim().replace(/\s+/g, ' ');
  const text = String(body?.body ?? '').trim();
  if (title.length < 1 || title.length > 80) return { error: 'Title must be 1 to 80 characters.' };
  if (text.length < 1 || text.length > 500) return { error: 'Message must be 1 to 500 characters.' };
  return { title, body: text };
}
// Report ids look like "<userId>:<questionId>".
export function parseReportId(id) {
  const m = /^(\d{1,12}):(\S{1,160})$/.exec(String(id ?? ''));
  return m ? { userId: +m[1], questionId: m[2] } : null;
}
// Positive integer from user input within [min, max], else null.
export function intIn(v, min, max, dflt = null) {
  if (v === undefined || v === null || v === '') return dflt;
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}
// Escape LIKE wildcards in a search term (use with ESCAPE '\').
export const likeTerm = (q) => `%${String(q).trim().slice(0, 40).replace(/[\\%_]/g, '\\$&')}%`;
// Short single-line text for logs.
export const clip = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
