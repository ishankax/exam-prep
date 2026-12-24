import { EXAMS } from './exams.js';
import { THEORY, titleOf } from './theory/index.js';
import { LEVELS, chunkText, distribute, dropNearDuplicates, planRound, pickLevel, pickQuestions, pickChunks, shortfall, shuffleQuestion, grade, nextCard, readiness, streak, studyPlan, mockSpec, theorySnippet, lessonsOf, matchQuestions, makeKeyCode, normalizeKeyCode, extendEnds, keyProblem, keyStatus, xpFrom, levelFor, dailyXp, seededShuffle, weekStart, XP, coachFallback, cleanCoachPlan, vapidJwt, dayKeyLK, dayStartLK, lastDaysLK, pinProblem, cleanBroadcast, parseReportId, intIn, likeTerm, clip } from './lib.js';
import { generate, chat, checkQuestion } from './ai.js';

const BATCH = 10;
// Web push public key (VAPID); the private key is the VAPID_PRIVATE_JWK secret.
const VAPID_PUBLIC = 'BA2EWiqJrSu1JocooSirsPDJBC83W3sIzYoXHjykvsOENUYva9aIhpzmDdp38WiT_6dHJt0e6RWXnjlBMEkfuoY';
const SITE = 'https://exams.eudora.lk';
const DAILY_SIZE = 5;
const AI_CALLS_PER_DAY = 30;
const SESSION_DAYS = 30;
const LEVEL_NUM = { 1: 'Foundational', 2: 'Associate', 3: 'Professional' };

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
const fail = (status, error) => json({ error }, status);
const now = () => Date.now();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const randHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha256 = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

async function hashPin(pin, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000 }, key, 256);
  return hex(bits);
}

// Constant-time compare of two equal-length hex strings.
function sameHex(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// Session token from the sid cookie (site) or an Authorization: Bearer header (same 64-hex value, for the Android app).
function sessionToken(req) {
  const m = (req.headers.get('cookie') || '').match(/(?:^|;\s*)sid=([a-f0-9]{64})/) || (req.headers.get('authorization') || '').match(/^Bearer ([a-f0-9]{64})$/);
  return m ? m[1] : null;
}

async function currentUser(req, env) {
  const token = sessionToken(req);
  if (!token) return null;
  const u = await env.DB.prepare('SELECT u.id, u.name, u.is_admin, u.hide_leaderboard, u.avatar, u.last_seen FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ? AND u.disabled = 0')
    .bind(await sha256(token), now()).first();
  if (u && now() - u.last_seen > 300_000) await env.DB.prepare('UPDATE users SET last_seen = ? WHERE id = ?').bind(now(), u.id).run();
  return u;
}

// Flashcard front for a missed question. Practice-set concepts are just "Practice set question N", so they are left off.
const cardFront = (q) => `${q.concept && !String(q.id).startsWith('px-') ? `[${q.concept}] ` : ''}${q.question}`;

async function getExam(env, id, user) {
  if (EXAMS[id]) return (await access(env, id, user)).ok ? { id, ...EXAMS[id] } : null;
  const r = await env.DB.prepare('SELECT * FROM custom_exams WHERE id = ?').bind(id).first();
  return r && { id: r.id, name: r.name, vendor: r.vendor, domains: JSON.parse(r.domains), passPct: r.pass_pct, level: r.level, custom: true };
}

// Premium exams need an active grant (from an access key); admins always have access. keyOnly exams (the private
// practice set) are always premium, even without a premium_exams row, so they can never open by accident.
const KEY_ONLY = Object.keys(EXAMS).filter((id) => EXAMS[id].keyOnly);
const premiumSet = (rows) => new Set([...rows.map((r) => r.exam), ...KEY_ONLY]);
async function access(env, id, user) {
  if (user?.is_admin) return { ok: true };
  const r = await env.DB.prepare('SELECT (SELECT 1 FROM premium_exams WHERE exam = ?2) p, (SELECT ends_at FROM grants WHERE exam = ?2 AND user_id = ?1) ends_at')
    .bind(user?.id ?? 0, id).first();
  if (!r.p && !EXAMS[id]?.keyOnly) return { ok: true };
  return r.ends_at > now() ? { ok: true, endsAt: r.ends_at } : { ok: false, premium: true };
}

// Hidden: an admin or the nightly check hid it, or 2+ users reported it and no admin has kept it since.
async function hiddenIds(env, examId) {
  const { results } = await env.DB.prepare(`SELECT question_id id FROM question_flags WHERE exam = ?1 AND status = 'hidden'
    UNION SELECT r.question_id FROM reports r LEFT JOIN question_flags f ON f.question_id = r.question_id
    WHERE r.exam = ?1 AND (f.status IS NULL OR f.status <> 'ok' OR r.created_at > f.updated_at) GROUP BY r.question_id HAVING COUNT(*) >= 2`).bind(examId).all();
  return new Set(results.map((r) => r.id));
}

async function questionPool(env, exam, { withHidden = false } = {}) {
  const bank = (exam.bank?.questions || []).map((q) => ({ ...q, level: LEVEL_NUM[q.difficulty] || 'Associate', source: 'bank' }));
  const [{ results }, hidden] = await Promise.all([
    env.DB.prepare('SELECT id, level, data FROM questions WHERE exam = ?').bind(exam.id).all(),
    withHidden ? new Set() : hiddenIds(env, exam.id),
  ]);
  return bank.concat(results.map((r) => ({ ...JSON.parse(r.data), id: r.id, level: r.level, source: r.id.startsWith('px-') ? 'practice' : 'ai' }))).filter((q) => !hidden.has(q.id));
}

const ADMIN = { is_admin: 1 }; // for admin-key and review code paths that may see admin-only exams
const today = () => new Date().toISOString().slice(0, 10);
const touch = (env, userId) => env.DB.prepare('INSERT OR IGNORE INTO activity (user_id, day) VALUES (?, ?)').bind(userId, today());

async function userHistory(env, userId, examId) {
  const { results } = await env.DB.prepare('SELECT question_id, domain, concept, correct FROM answers WHERE user_id = ? AND exam = ? ORDER BY ts')
    .bind(userId, examId).all();
  const history = {}, stats = {};
  for (const r of results) {
    history[r.question_id] = { wrong: !r.correct };
    stats[r.domain] ??= { correct: 0, total: 0 };
    stats[r.domain].total++;
    stats[r.domain].correct += r.correct;
  }
  const last = results.slice(-20);
  const recent = { total: last.length, correct: last.reduce((s, r) => s + r.correct, 0) };
  return { history, stats, recent, concepts: [...new Set(results.map((r) => r.concept).filter(Boolean))] };
}

const publicQuestion = ({ id, domain, type, question, options, source, basedOn }) => ({ id, domain, type, question, options, source, basedOn });

async function useAi(env, userId) {
  const day = new Date().toISOString().slice(0, 10);
  const row = await env.DB.prepare('SELECT calls FROM ai_usage WHERE user_id = ? AND day = ?').bind(userId, day).first();
  if ((row?.calls || 0) >= AI_CALLS_PER_DAY) return false;
  await env.DB.prepare('INSERT INTO ai_usage (user_id, day, calls) VALUES (?, ?, 1) ON CONFLICT (user_id, day) DO UPDATE SET calls = calls + 1')
    .bind(userId, day).run();
  return true;
}

async function createRound(env, user, body) {
  const exam = await getExam(env, String(body.exam || ''), user);
  if (!exam) return fail(404, 'Unknown exam');
  const mode = ['harder', 'materials', 'domain', 'mock', 'daily', 'missed', 'saved', 'lightning', 'challenge'].includes(body.mode) ? body.mode : 'same';
  let challenge = null;
  if (mode === 'challenge') {
    challenge = await env.DB.prepare('SELECT * FROM challenges WHERE code = ? AND exam = ?').bind(String(body.challenge || ''), exam.id).first();
    if (!challenge) return fail(404, 'Challenge not found');
    const played = await env.DB.prepare('SELECT round_id FROM challenge_results WHERE code = ? AND user_id = ?').bind(challenge.code, user.id).first();
    if (played?.round_id) return json({ id: played.round_id, exam: exam.id, mode, already: true, questions: [] });
  }
  if (mode === 'daily' && await env.DB.prepare('SELECT 1 x FROM daily_challenges WHERE user_id = ? AND exam = ? AND day = ?').bind(user.id, exam.id, today()).first())
    return fail(409, "You have done today's challenge for this exam. A new one opens tomorrow.");
  if (mode === 'domain' && !(body.domain in exam.domains)) return fail(400, 'Unknown domain');
  // A random sample of uploaded material grounds every AI call for this exam.
  const { results: materials } = await env.DB.prepare(`SELECT c.text, m.title FROM material_chunks c JOIN materials m ON m.id = c.material_id
    WHERE m.exam = ? ORDER BY RANDOM() LIMIT 100`).bind(exam.id).all();
  if (mode === 'materials' && !materials.length) return fail(400, 'Upload course material for this exam first.');
  const { history, stats, recent, concepts } = await userHistory(env, user.id, exam.id);
  // A mock exam is the real exam's length, mixed levels, drawn only from the existing bank (no AI wait).
  const [mockN, mockMin] = mockSpec(exam);
  const size = mode === 'mock' ? mockN : mode === 'daily' ? DAILY_SIZE : BATCH;
  const level = mode === 'mock' ? null : pickLevel(exam.level, recent, mode);
  const plan = mode === 'domain' ? { [body.domain]: BATCH } : mode === 'mock' ? distribute(exam.domains, size) : planRound(exam.domains, stats, BATCH, mode);
  let pool = await questionPool(env, exam);

  // Top up with AI questions when a domain has run out of unseen questions (or in harder mode, always add fresh ones
  // at the harder level for the weak domains).
  // noAI exams (a fixed practice set) never get AI questions added.
  // Fixed-pool rounds never wait for AI: mock, daily, lightning (speed), missed and saved questions.
  let need = exam.noAI || ['mock', 'daily', 'lightning', 'missed', 'saved', 'challenge'].includes(mode) ? {} : mode === 'materials' ? { ...plan } : shortfall(pool, plan, history);
  if (mode === 'harder') {
    const weak = Object.entries(stats).filter(([, s]) => s.correct / s.total < 0.8).map(([d]) => d);
    for (const d of weak) if (plan[d]) need[d] = Math.max(need[d] || 0, Math.ceil(plan[d] / 2));
  }
  let aiNote = null;
  if (Object.keys(need).length) {
    if (!env.AI) aiNote = 'AI generation is not configured; questions may repeat.';
    else if (!(await useAi(env, user.id))) aiNote = `Daily AI limit (${AI_CALLS_PER_DAY}) reached; questions may repeat.`;
    else {
      const avoid = [...new Set(concepts.concat(pool.map((q) => q.concept)))];
      const fresh = dropNearDuplicates(await generate(env, exam, need, level, avoid, materials), pool);
      if (fresh.length) {
        const stmt = env.DB.prepare('INSERT INTO questions (id, exam, domain, level, data, created_for, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
        const rows = fresh.map((q) => ({ ...q, id: `ai-${randHex(8)}`, level, source: 'ai' }));
        await env.DB.batch(rows.map((q) => stmt.bind(q.id, exam.id, q.domain, level, JSON.stringify(q), user.id, now())));
        pool = pool.concat(rows);
      } else aiNote = 'AI generation failed this time; using the existing question pool.';
    }
  }

  // A materials round uses only the questions just written from the material.
  // Missed / saved rounds draw only from the questions you got wrong last time, or saved.
  if (mode === 'missed' || mode === 'saved') {
    const keep = mode === 'missed' ? new Set(Object.entries(history).filter(([, h]) => h.wrong).map(([q]) => q))
      : new Set((await env.DB.prepare('SELECT question_id FROM bookmarks WHERE user_id = ? AND exam = ?').bind(user.id, exam.id).all()).results.map((r) => r.question_id));
    pool = pool.filter((q) => keep.has(q.id));
    if (!pool.length) return fail(400, mode === 'missed' ? 'No missed questions to retry. Nice work!' : 'You have not saved any questions for this exam yet.');
  }
  // Daily challenge: the same questions for everyone that day (seeded by day and exam).
  if (challenge) { const ids = JSON.parse(challenge.question_ids); pool = ids.map((qid) => pool.find((q) => q.id === qid)).filter(Boolean); }
  let picked = challenge ? pool : mode === 'missed' || mode === 'saved' ? pool.sort(() => Math.random() - 0.5).slice(0, BATCH) : mode === 'daily' ? seededShuffle(pool.slice().sort((a, b) => (a.id < b.id ? -1 : 1)), `${today()}:${exam.id}`).slice(0, DAILY_SIZE) : pickQuestions(mode === 'materials' ? pool.filter((q) => q.basedOn && !history[q.id]) : pool, plan, history, Math.random, level);
  if (picked.length < size && !['missed', 'saved', 'challenge'].includes(mode)) {
    // Fill from anything left (concept de-duplication or a thin pool can leave gaps).
    const ids = new Set(picked.map((q) => q.id));
    picked = picked.concat(pool.filter((q) => !ids.has(q.id)).sort(() => Math.random() - 0.5).slice(0, size - picked.length));
  }
  if (!picked.length) return fail(503, aiNote || 'No questions available for this exam yet.');

  const snapshot = picked.map((q) => shuffleQuestion(q));
  const id = randHex(12);
  const endsAt = mode === 'mock' ? now() + mockMin * 60_000 : null;
  const roundLevel = level || 'Mixed';
  await env.DB.prepare('INSERT INTO rounds (id, user_id, exam, mode, level, snapshot, created_at, ends_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, user.id, exam.id, mode, roundLevel, JSON.stringify(snapshot), now(), endsAt).run();
  if (challenge) await env.DB.prepare('INSERT OR IGNORE INTO challenge_results (code, user_id, round_id, created_at) VALUES (?, ?, ?, ?)').bind(challenge.code, user.id, id, now()).run();
  return json({ id, exam: exam.id, examName: exam.name, level: roundLevel, mode, endsAt, note: aiNote, questions: snapshot.map(publicQuestion) });
}

async function getRound(env, user, id) {
  const r = await env.DB.prepare('SELECT * FROM rounds WHERE id = ? AND user_id = ?').bind(id, user.id).first();
  if (!r) return null;
  const exam = await getExam(env, r.exam, user);
  return { r, exam, snapshot: JSON.parse(r.snapshot) };
}

async function submitRound(env, user, id, body) {
  const got = await getRound(env, user, id);
  if (!got) return fail(404, 'Round not found');
  const { r, exam, snapshot } = got;
  if (r.result) return json({ id, result: JSON.parse(r.result) });
  const answers = {};
  for (const q of snapshot) {
    const a = body.answers?.[q.id];
    answers[q.id] = (Array.isArray(a) ? a : a ? [a] : []).map(String).filter((k) => k in q.options);
  }
  const result = grade(snapshot, answers, exam.passPct);
  result.level = r.level;
  const t = now();
  const missedIds = new Set(result.missed.map((m) => m.id));
  const ins = env.DB.prepare('INSERT INTO answers (user_id, exam, question_id, domain, concept, correct, ts) VALUES (?, ?, ?, ?, ?, ?, ?)');
  const card = env.DB.prepare(`INSERT INTO cards (user_id, exam, card_id, box, due, front, back, domain) VALUES (?, ?, ?, 1, ?, ?, ?, ?)
    ON CONFLICT (user_id, card_id) DO UPDATE SET box = 1, due = excluded.due`);
  const stmts = snapshot.map((q) => ins.bind(user.id, r.exam, q.id, q.domain, q.concept || null, missedIds.has(q.id) ? 0 : 1, t));
  for (const m of result.missed) {
    const back = `${m.correctAnswer.map((k) => `${k}. ${m.options[k]}`).join('\n')}\n\n${m.rationale}`;
    stmts.push(card.bind(user.id, r.exam, `q:${m.id}`, t, cardFront(m), back, m.domain));
  }
  result.xp = result.score * XP.correct + (result.total - result.score) * XP.wrong;
  // Pace: seconds per question against the real exam's pace (mock length and minutes).
  const [mockN, mockMin] = mockSpec(exam);
  result.seconds = Math.round((t - r.created_at) / 1000);
  result.pace = { perQ: Math.round(result.seconds / Math.max(1, result.total)), examPerQ: Math.round((mockMin * 60) / mockN) };
  if (r.mode === 'daily') {
    const { results: days } = await env.DB.prepare('SELECT DISTINCT day FROM daily_challenges WHERE user_id = ? ORDER BY day DESC LIMIT 60').bind(user.id).all();
    const streakDays = streak([...new Set([today(), ...days.map((d) => d.day)])], today());
    result.dailyXp = dailyXp(result.score, result.total, streakDays);
    result.dailyStreak = streakDays;
    result.xp += result.dailyXp;
    stmts.push(env.DB.prepare('INSERT OR IGNORE INTO daily_challenges (user_id, exam, day, score, total, xp, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(user.id, r.exam, today(), result.score, result.total, result.dailyXp, t));
  }
  if (r.mode === 'challenge') {
    stmts.push(env.DB.prepare('UPDATE challenge_results SET score = ?, total = ?, seconds = ? WHERE round_id = ?').bind(result.score, result.total, Math.round((t - r.created_at) / 1000), id));
    const c = await env.DB.prepare('SELECT c.code, c.owner_id FROM challenges c JOIN challenge_results cr ON cr.code = c.code WHERE cr.round_id = ?').bind(id).first();
    if (c && c.owner_id !== user.id) await notify(env, c.owner_id, `challenge-${c.code}-${user.id}`, `${user.name} took your challenge`, `They scored ${result.score}/${result.total}. See how you compare.`, `#/challenge/${c.code}`);
  }
  stmts.push(env.DB.prepare('UPDATE rounds SET result = ?, graded_at = ? WHERE id = ?').bind(JSON.stringify(result), t, id), touch(env, user.id));
  await env.DB.batch(stmts);
  return json({ id, result });
}

// Learn mode: check one answer right away and explain it, with the matching part of the study notes.
// Not available in mock exams (they show results only at the end).
async function checkAnswer(env, user, id, body) {
  const got = await getRound(env, user, id);
  if (!got) return fail(404, 'Round not found');
  if (got.r.mode === 'mock') return fail(400, 'Mock exams show answers at the end.');
  const q = got.snapshot.find((x) => x.id === String(body.questionId || ''));
  if (!q) return fail(404, 'Question not found');
  const mine = [...new Set((Array.isArray(body.answer) ? body.answer : []).map(String).filter((k) => k in q.options))].sort();
  const correct = mine.length === q.correctAnswer.length && mine.every((x, i) => x === q.correctAnswer[i]);
  const [before] = await Promise.all([
    env.DB.prepare('SELECT COUNT(*) n, COALESCE(SUM(correct = 0), 0) wrong FROM answers WHERE user_id = ? AND question_id = ?').bind(user.id, q.id).first(),
    // "I guessed": a lucky right answer still becomes a flashcard.
    correct && body.guessed ? env.DB.prepare(`INSERT INTO cards (user_id, exam, card_id, box, due, front, back, domain) VALUES (?, ?, ?, 1, ?, ?, ?, ?)
      ON CONFLICT (user_id, card_id) DO UPDATE SET box = 1, due = excluded.due`).bind(user.id, got.r.exam, `q:${q.id}`, now(), cardFront(q),
      `${q.correctAnswer.map((k) => `${k}. ${q.options[k]}`).join('\n')}\n\n${q.rationale || ''}`, q.domain).run() : null,
  ]);
  const ch = (THEORY[got.r.exam] || []).find((c) => c.domain === q.domain);
  const focus = `${q.concept || ''} ${q.correctAnswer.map((k) => q.options[k]).join(' ')}`;
  const snip = ch && (theorySnippet(ch.md, q.question, 900, focus) || (ch.simple && theorySnippet(ch.simple, q.question, 900, focus)));
  return json({
    correct, correctAnswer: q.correctAnswer, rationale: q.rationale, evidence: q.evidence, basedOn: q.basedOn, concept: q.concept,
    before: { seen: before.n, wrong: before.wrong }, carded: !!(correct && body.guessed),
    whyYoursFails: mine.filter((k) => !q.correctAnswer.includes(k)).map((k) => `${k}: ${q.distractorAnalysis?.[k] || 'Not a correct option.'}`),
    theory: snip ? { ...snip, chapter: ch.id, exam: got.r.exam } : null,
  });
}

async function listExams(env, user) {
  const { results: custom } = await env.DB.prepare('SELECT id FROM custom_exams ORDER BY created_at').all();
  const ids = Object.keys(EXAMS).concat(custom.map((c) => c.id));
  const [perDay, dailyStats, lightning, premium, myGrants, bonus, dailyToday, dailyDays, plans] = await Promise.all([
    env.DB.prepare(`SELECT strftime('%Y-%m-%d', ts / 1000, 'unixepoch') day, COUNT(*) n FROM answers WHERE user_id = ? AND ts > ? GROUP BY day`).bind(user.id, now() - 372 * 86_400_000).all(),
    env.DB.prepare('SELECT COUNT(*) n, COALESCE(SUM(score = total), 0) perfect FROM daily_challenges WHERE user_id = ?').bind(user.id).first(),
    env.DB.prepare("SELECT COUNT(*) n FROM rounds WHERE user_id = ? AND mode = 'lightning' AND result IS NOT NULL").bind(user.id).first(),
    env.DB.prepare('SELECT exam FROM premium_exams').all(),
    env.DB.prepare('SELECT exam, ends_at FROM grants WHERE user_id = ?').bind(user.id).all(),
    env.DB.prepare('SELECT COALESCE(SUM(xp), 0) n FROM daily_challenges WHERE user_id = ?').bind(user.id).first(),
    env.DB.prepare('SELECT exam, score, total FROM daily_challenges WHERE user_id = ? AND day = ?').bind(user.id, today()).all(),
    env.DB.prepare('SELECT DISTINCT day FROM daily_challenges WHERE user_id = ? ORDER BY day DESC LIMIT 60').bind(user.id).all(),
    env.DB.prepare('SELECT exam, exam_date FROM plans WHERE user_id = ?').bind(user.id).all(),
  ]);
  const daily = Object.fromEntries(dailyToday.results.map((r) => [r.exam, { score: r.score, total: r.total }]));
  const examDate = Object.fromEntries(plans.results.map((r) => [r.exam, r.exam_date]));
  const isPremium = premiumSet(premium.results);
  const ends = Object.fromEntries(myGrants.results.map((r) => [r.exam, r.ends_at]));
  const [ans, rounds, due, seenBank, byDomain, days, lessons] = await Promise.all([
    env.DB.prepare('SELECT exam, COUNT(*) n, SUM(correct) c FROM answers WHERE user_id = ? GROUP BY exam').bind(user.id).all(),
    env.DB.prepare('SELECT exam, COUNT(*) n FROM rounds WHERE user_id = ? AND result IS NOT NULL GROUP BY exam').bind(user.id).all(),
    env.DB.prepare('SELECT exam, COUNT(*) n FROM cards WHERE user_id = ? AND due <= ? GROUP BY exam').bind(user.id, now()).all(),
    env.DB.prepare("SELECT exam, COUNT(*) n FROM cards WHERE user_id = ? AND card_id LIKE 'b:%' GROUP BY exam").bind(user.id).all(),
    env.DB.prepare('SELECT exam, domain, COUNT(*) total, SUM(correct) correct FROM answers WHERE user_id = ? GROUP BY exam, domain').bind(user.id).all(),
    env.DB.prepare('SELECT day FROM activity WHERE user_id = ? ORDER BY day DESC LIMIT 400').bind(user.id).all(),
    env.DB.prepare("SELECT COUNT(*) n FROM lesson_progress WHERE user_id = ? AND status = 'done'").bind(user.id).first(),
  ]);
  const domStats = {};
  for (const r of byDomain.results) (domStats[r.exam] ??= {})[r.domain] = { correct: r.correct, total: r.total };
  const by = (rs) => Object.fromEntries(rs.results.map((x) => [x.exam, x]));
  const A = by(ans), R = by(rounds), D = by(due), S = by(seenBank);
  const out = [];
  for (const id of ids) {
    const b = EXAMS[id];
    if (b && isPremium.has(id) && !user.is_admin && !(ends[id] > now())) {
      out.push({ id, name: b.name, vendor: b.vendor, level: b.level, passPct: b.passPct, custom: false, locked: true, premium: true,
        accessEnds: ends[id] || null, domains: Object.keys(b.domains), bankQuestions: 0, answered: A[id]?.n || 0, accuracy: null,
        theory: (THEORY[id] || []).length, rounds: 0, readiness: null, dueCards: 0 });
      continue;
    }
    const e = b ? { id, ...b } : await getExam(env, id, user);
    if (!e) continue;
    const bankCards = e.bank?.flashcards?.length || 0;
    out.push({
      id, name: e.name, vendor: e.vendor, level: e.level, passPct: e.passPct, custom: !!e.custom,
      premium: isPremium.has(id), accessEnds: isPremium.has(id) && !user.is_admin ? ends[id] || null : null,
      daily: daily[id] || null, examDate: examDate[id] || null,
      domains: Object.keys(e.domains), bankQuestions: e.bank?.questions?.length || 0,
      answered: A[id]?.n || 0, accuracy: A[id]?.n ? Math.round((A[id].c / A[id].n) * 100) : null,
      theory: (THEORY[id] || []).length, rounds: R[id]?.n || 0, readiness: A[id]?.n ? readiness(e.domains, domStats[id] || {}).pct : null, dueCards: (D[id]?.n || 0) + Math.max(0, bankCards - (S[id]?.n || 0)),
    });
  }
  const totals = ans.results.reduce((s, r) => ({ c: s.c + (r.c || 0), n: s.n + r.n }), { c: 0, n: 0 });
  const xp = xpFrom({ correct: totals.c, wrong: totals.n - totals.c, lessons: lessons.n, bonus: bonus.n });
  return json({ exams: out, streak: streak(days.results.map((d) => d.day), today()), lessonsDone: lessons.n,
    xp: levelFor(xp), dailyStreak: streak(dailyDays.results.map((d) => d.day), today()), today: today(),
    calendar: Object.fromEntries(perDay.results.map((r) => [r.day, r.n])), studyDays: days.results.map((d) => d.day),
    counts: { dailies: dailyStats.n, perfectDailies: dailyStats.perfect, lightning: lightning.n } });
}

async function examDetail(env, user, id) {
  const exam = await getExam(env, id, user);
  if (!exam) return fail(404, 'Unknown exam');
  const { stats } = await userHistory(env, user.id, id);
  const [{ results }, recentAns, reads, plan, due, days] = await Promise.all([
    env.DB.prepare('SELECT id, mode, level, result, created_at FROM rounds WHERE user_id = ? AND exam = ? ORDER BY created_at DESC LIMIT 30').bind(user.id, id).all(),
    // Readiness uses each domain's last 40 answers, so old mistakes stop counting once fixed.
    env.DB.prepare(`SELECT domain, COUNT(*) total, SUM(correct) correct FROM (SELECT domain, correct, ROW_NUMBER() OVER (PARTITION BY domain ORDER BY ts DESC) n
      FROM answers WHERE user_id = ? AND exam = ?) WHERE n <= 40 GROUP BY domain`).bind(user.id, id).all(),
    env.DB.prepare('SELECT chapter FROM chapter_reads WHERE user_id = ? AND exam = ?').bind(user.id, id).all(),
    env.DB.prepare('SELECT exam_date FROM plans WHERE user_id = ? AND exam = ?').bind(user.id, id).first(),
    env.DB.prepare('SELECT COUNT(*) n FROM cards WHERE user_id = ? AND exam = ? AND due <= ?').bind(user.id, id, now()).first(),
    env.DB.prepare('SELECT day FROM activity WHERE user_id = ? ORDER BY day DESC LIMIT 400').bind(user.id).all(),
  ]);
  const recentStats = Object.fromEntries(recentAns.results.map((r) => [r.domain, { correct: r.correct, total: r.total }]));
  const chapters = (THEORY[id] || []).map((c) => c.id);
  const read = reads.results.map((r) => r.chapter).filter((c) => chapters.includes(c));
  const answered = Object.values(stats).reduce((a, x) => a + x.total, 0);
  const [mockQuestions, mockMinutes] = mockSpec(exam);
  const domains = Object.entries(exam.domains).map(([d, w]) => {
    const s = stats[d] || { correct: 0, total: 0 };
    const pct = s.total ? Math.round((s.correct / s.total) * 100) : null;
    return { domain: d, weight: w, correct: s.correct, total: s.total, pct, status: pct === null ? 'Not started' : pct >= 80 ? 'Strong' : pct >= 60 ? 'Borderline' : 'Weak' };
  });
  const rounds = results.map((r) => {
    const res = r.result && JSON.parse(r.result);
    return { id: r.id, mode: r.mode, level: r.level, created_at: r.created_at, pct: res?.pct ?? null, passed: res?.passed ?? null, score: res?.score, total: res?.total };
  });
  return json({
    exam: { id, name: exam.name, vendor: exam.vendor, level: exam.level, passPct: exam.passPct, custom: !!exam.custom, links: exam.links || [], theory: chapters.length, mockQuestions, mockMinutes },
    domains, rounds, readiness: readiness(exam.domains, recentStats), chaptersRead: read, streak: streak(days.results.map((d) => d.day), today()),
    plan: plan && { examDate: plan.exam_date, ...studyPlan(plan.exam_date, today(), { chaptersLeft: chapters.length - read.length, answered, dueCards: due.n }) },
  });
}

async function createExam(env, user, body) {
  const name = String(body.name || '').trim().slice(0, 120);
  const vendor = String(body.vendor || '').trim().slice(0, 60) || 'Other';
  const level = LEVELS.includes(body.level) ? body.level : 'Associate';
  const passPct = Math.min(100, Math.max(1, parseInt(body.passPct, 10) || 70));
  const domains = {};
  for (const line of String(body.domains || '').split('\n')) {
    const m = line.match(/^\s*(.+?)\s*[:=]\s*(\d+(?:\.\d+)?)\s*%?\s*$/) || line.match(/^\s*(.+?)\s*$/);
    if (m && m[1]) domains[m[1].slice(0, 120)] = m[2] ? parseFloat(m[2]) : 1;
  }
  if (name.length < 3) return fail(400, 'Give the exam a name.');
  const n = Object.keys(domains).length;
  if (n < 1 || n > 12) return fail(400, 'List 1 to 12 domains, one per line, like "Networking: 20".');
  const id = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)}-${randHex(3)}`;
  await env.DB.prepare('INSERT INTO custom_exams (id, owner_id, name, vendor, domains, pass_pct, level, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, user.id, name, vendor, JSON.stringify(domains), passPct, level, now()).run();
  return json({ id });
}

async function dueCards(env, user, examId, onlyMissed) {
  const exam = await getExam(env, examId, user);
  if (!exam) return fail(404, 'Unknown exam');
  const t = now();
  const { results } = await env.DB.prepare(`SELECT card_id, box, front, back, domain FROM cards WHERE user_id = ? AND exam = ? AND due <= ?
    ${onlyMissed ? "AND card_id LIKE 'q:%'" : ''} ORDER BY due LIMIT 40`).bind(user.id, examId, t).all();
  const bankById = Object.fromEntries((exam.bank?.flashcards || []).map((c) => [c.id, c]));
  const cards = results.map((r) => {
    if (r.card_id.startsWith('b:')) {
      const c = bankById[r.card_id.slice(2)];
      return c && { id: r.card_id, box: r.box, domain: c.domain, front: c.front, back: c.back, kind: 'core' };
    }
    return { id: r.card_id, box: r.box, domain: r.domain, front: r.front, back: r.back, kind: 'missed' };
  }).filter(Boolean);
  if (!onlyMissed && cards.length < 20 && exam.bank?.flashcards) {
    const { results: seen } = await env.DB.prepare("SELECT card_id FROM cards WHERE user_id = ? AND exam = ? AND card_id LIKE 'b:%'").bind(user.id, examId).all();
    const seenSet = new Set(seen.map((s) => s.card_id));
    for (const c of exam.bank.flashcards) {
      if (cards.length >= 20) break;
      if (!seenSet.has(`b:${c.id}`)) cards.push({ id: `b:${c.id}`, box: 0, domain: c.domain, front: c.front, back: c.back, kind: 'new' });
    }
  }
  return json({ exam: { id: examId, name: exam.name }, cards });
}

async function reviewCard(env, user, body) {
  const examId = String(body.exam || ''), cardId = String(body.cardId || '');
  if (!/^[bq]:[\w-]{1,80}$/.test(cardId) || !(await getExam(env, examId, user))) return fail(400, 'Bad card');
  const row = await env.DB.prepare('SELECT box FROM cards WHERE user_id = ? AND card_id = ?').bind(user.id, cardId).first();
  if (!row && cardId.startsWith('q:')) return fail(404, 'Card not found');
  const { box, due } = nextCard(row?.box || 0, !!body.knew);
  await env.DB.batch([env.DB.prepare(`INSERT INTO cards (user_id, exam, card_id, box, due) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (user_id, card_id) DO UPDATE SET box = excluded.box, due = excluded.due`).bind(user.id, examId, cardId, box, due), touch(env, user.id)]);
  return json({ box, due });
}

// Admin bulk fill: writes up to `count` questions toward an even bank of `target` per exam, filling the
// domains and levels that are furthest below their share. Protected by the ADMIN_KEY secret.
async function adminFill(env, req, body) {
  const key = req.headers.get('x-admin-key') || '';
  if (!env.ADMIN_KEY || !sameHex(await sha256(key), await sha256(env.ADMIN_KEY))) return fail(403, 'Forbidden');
  const exam = await getExam(env, String(body.exam || ''), ADMIN);
  if (exam?.noAI) return fail(400, 'This exam is a fixed practice set; it is not filled by AI.');
  if (!exam) return fail(404, 'Unknown exam');
  const target = Math.min(1000, parseInt(body.target, 10) || 300);
  const count = Math.min(10, Math.max(1, parseInt(body.count, 10) || 10));
  const pool = await questionPool(env, exam);
  const want = distribute(exam.domains, target);
  const have = {};
  for (const q of pool) have[q.domain] = (have[q.domain] || 0) + 1;
  const gaps = Object.fromEntries(Object.entries(want).map(([d, n]) => [d, Math.max(0, n - (have[d] || 0))]).filter(([, g]) => g > 0));
  if (!Object.keys(gaps).length) return json({ done: true, total: pool.length, have });
  const plan = distribute(gaps, Math.min(count, Object.values(gaps).reduce((a, b) => a + b, 0)));
  // Levels 30/40/30 across the bank.
  const lv = { Foundational: 0, Associate: 0, Professional: 0 };
  for (const q of pool) if (q.level in lv) lv[q.level]++;
  const share = { Foundational: 0.3, Associate: 0.4, Professional: 0.3 };
  const level = Object.keys(lv).sort((a, b) => lv[a] / share[a] - lv[b] / share[b])[0];
  const { results: materials } = await env.DB.prepare(`SELECT c.text, m.title FROM material_chunks c JOIN materials m ON m.id = c.material_id
    WHERE m.exam = ? ORDER BY RANDOM() LIMIT 100`).bind(exam.id).all();
  const concepts = pool.filter((q) => plan[q.domain]).map((q) => q.concept).filter(Boolean).sort(() => Math.random() - 0.5);
  const fresh = dropNearDuplicates(await generate(env, exam, plan, level, [...new Set(concepts)], materials), pool);
  if (fresh.length) {
    const stmt = env.DB.prepare('INSERT INTO questions (id, exam, domain, level, data, created_for, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?)');
    await env.DB.batch(fresh.map((q) => {
      const row = { ...q, id: `ai-${randHex(8)}`, level, source: 'ai' };
      return stmt.bind(row.id, exam.id, q.domain, level, JSON.stringify(row), now());
    }));
  }
  return json({ added: fresh.length, level, plan, total: pool.length + fresh.length });
}

const MAX_UPLOAD = 15 * 1024 * 1024;
const MAX_CHARS = 500_000;
const CONVERT = /\.(pdf|docx|odt|html?|xlsx|csv)$/i; // toMarkdown formats without image models (free)
const PLAIN = /\.(txt|md|markdown)$/i;

async function uploadMaterial(env, user, req) {
  const form = await req.formData().catch(() => null);
  if (!form) return fail(400, 'Send the upload as a form.');
  const exam = await getExam(env, String(form.get('exam') || ''), user);
  if (!exam) return fail(404, 'Unknown exam');
  const file = form.get('file');
  let title = String(form.get('title') || '').trim().slice(0, 120);
  let text = String(form.get('text') || '');
  if (file && typeof file === 'object' && file.size) {
    if (file.size > MAX_UPLOAD) return fail(413, 'File is larger than 15 MB. Split it or upload the chapters separately.');
    title ||= file.name.slice(0, 120);
    if (PLAIN.test(file.name)) text = await file.text();
    else if (CONVERT.test(file.name)) {
      const res = await env.AI.toMarkdown({ name: file.name, blob: new Blob([await file.arrayBuffer()], { type: file.type || 'application/octet-stream' }) });
      if (res.format === 'error') return fail(422, `Could not read the file: ${String(res.error).slice(0, 200)}`);
      text = res.data || '';
    } else return fail(415, 'Use PDF, Word (.docx), OpenDocument, HTML, Excel/CSV, text or Markdown.');
  }
  text = text.trim();
  if (text.length < 200) return fail(422, 'Not enough text found. A scanned PDF (pictures of pages) has no text layer; paste the text instead.');
  if (!title) title = text.slice(0, 60);
  const { n } = await env.DB.prepare('SELECT COUNT(*) n FROM materials WHERE exam = ? AND owner_id = ?').bind(exam.id, user.id).first();
  if (n >= 30) return fail(429, 'You already have 30 uploads for this exam. Delete some first.');
  const truncated = text.length > MAX_CHARS;
  const chunks = chunkText(text.slice(0, MAX_CHARS));
  const id = randHex(8);
  const ins = env.DB.prepare('INSERT INTO material_chunks (material_id, idx, text) VALUES (?, ?, ?)');
  const stmts = chunks.map((c, i) => ins.bind(id, i, c));
  for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50));
  await env.DB.prepare('INSERT INTO materials (id, exam, owner_id, title, chars, chunks, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(id, exam.id, user.id, title, Math.min(text.length, MAX_CHARS), chunks.length, now()).run();
  return json({ id, title, chunks: chunks.length, truncated });
}

async function listMaterials(env, user, examId) {
  const { results } = await env.DB.prepare(`SELECT m.id, m.title, m.chars, m.chunks, m.created_at, m.owner_id = ? mine, u.name owner
    FROM materials m LEFT JOIN users u ON u.id = m.owner_id WHERE m.exam = ? ORDER BY m.created_at DESC`).bind(user.id, examId).all();
  return json({ materials: results.map((r) => ({ ...r, mine: !!r.mine })) });
}

async function deleteMaterial(env, user, id) {
  const m = await env.DB.prepare('SELECT id FROM materials WHERE id = ? AND owner_id = ?').bind(id, user.id).first();
  if (!m) return fail(404, 'Not found, or not yours to delete.');
  await env.DB.batch([
    env.DB.prepare('DELETE FROM material_chunks WHERE material_id = ?').bind(id),
    env.DB.prepare('DELETE FROM materials WHERE id = ?').bind(id),
  ]);
  return json({ ok: true });
}

// ---------- Reports, bookmarks, notes, plans, tutor ----------
const REASONS = ['wrong-answer', 'unclear', 'outdated', 'typo', 'other'];

async function findQuestion(env, examId, qid, user) {
  const exam = await getExam(env, examId, user);
  if (!exam) return {};
  const pool = await questionPool(env, exam, { withHidden: true });
  return { exam, q: pool.find((x) => x.id === qid) };
}

async function reportQuestion(env, user, body) {
  const reason = REASONS.includes(body.reason) ? body.reason : null;
  if (!reason) return fail(400, 'Pick a reason.');
  const { q } = await findQuestion(env, String(body.exam || ''), String(body.questionId || ''), user);
  if (!q) return fail(404, 'Question not found');
  await env.DB.prepare(`INSERT INTO reports (user_id, question_id, exam, reason, note, created_at) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (user_id, question_id) DO UPDATE SET reason = excluded.reason, note = excluded.note, created_at = excluded.created_at`)
    .bind(user.id, q.id, String(body.exam), reason, String(body.note || '').trim().slice(0, 500) || null, now()).run();
  return json({ ok: true });
}

// The full question (with answer) from one of the user's own rounds.
async function roundQuestion(env, user, roundId, qid) {
  if (!/^[a-f0-9]{24}$/.test(String(roundId))) return {};
  const got = await getRound(env, user, String(roundId));
  return { got, q: got?.snapshot.find((x) => x.id === qid) };
}

async function bookmark(env, user, body) {
  const qid = String(body.questionId || '');
  if (body.action === 'remove') {
    await env.DB.prepare('DELETE FROM bookmarks WHERE user_id = ? AND question_id = ?').bind(user.id, qid).run();
    return json({ ok: true, saved: false });
  }
  if (body.action === 'note') {
    await env.DB.prepare('UPDATE bookmarks SET note = ? WHERE user_id = ? AND question_id = ?').bind(String(body.note || '').slice(0, 2000) || null, user.id, qid).run();
    return json({ ok: true });
  }
  const { got, q } = await roundQuestion(env, user, body.roundId, qid);
  if (!q) return fail(404, 'Question not found');
  const data = { domain: q.domain, concept: q.concept, type: q.type, question: q.question, options: q.options, correctAnswer: q.correctAnswer, rationale: q.rationale, evidence: q.evidence, basedOn: q.basedOn };
  await env.DB.prepare('INSERT OR REPLACE INTO bookmarks (user_id, question_id, exam, data, note, created_at) VALUES (?, ?, ?, ?, (SELECT note FROM bookmarks WHERE user_id = ? AND question_id = ?), ?)')
    .bind(user.id, qid, got.r.exam, JSON.stringify(data), user.id, qid, now()).run();
  return json({ ok: true, saved: true });
}

async function listBookmarks(env, user, examId) {
  const { results } = await env.DB.prepare(`SELECT question_id id, exam, data, note, created_at FROM bookmarks WHERE user_id = ? ${examId ? 'AND exam = ?' : ''} ORDER BY created_at DESC LIMIT 300`)
    .bind(...[user.id, examId].filter(Boolean)).all();
  return json({ bookmarks: results.map((r) => ({ ...r, data: JSON.parse(r.data) })) });
}

async function saveNote(env, user, body) {
  const exam = String(body.exam || ''), ch = String(body.chapter || '');
  if (!(THEORY[exam] || []).some((c) => c.id === ch)) return fail(404, 'Chapter not found');
  const text = String(body.text || '').slice(0, 20000);
  await (text.trim()
    ? env.DB.prepare('INSERT OR REPLACE INTO chapter_notes (user_id, exam, chapter, text, updated_at) VALUES (?, ?, ?, ?, ?)').bind(user.id, exam, ch, text, now())
    : env.DB.prepare('DELETE FROM chapter_notes WHERE user_id = ? AND exam = ? AND chapter = ?').bind(user.id, exam, ch)).run();
  return json({ ok: true });
}

async function markRead(env, user, body) {
  const exam = String(body.exam || ''), ch = String(body.chapter || '');
  if (!(THEORY[exam] || []).some((c) => c.id === ch)) return fail(404, 'Chapter not found');
  await env.DB.batch([env.DB.prepare('INSERT OR IGNORE INTO chapter_reads (user_id, exam, chapter, ts) VALUES (?, ?, ?, ?)').bind(user.id, exam, ch, now()), touch(env, user.id)]);
  return json({ ok: true });
}

async function savePlan(env, user, body) {
  const exam = await getExam(env, String(body.exam || ''), user);
  if (!exam) return fail(404, 'Unknown exam');
  const d = String(body.examDate || '');
  if (!d) {
    await env.DB.prepare('DELETE FROM plans WHERE user_id = ? AND exam = ?').bind(user.id, exam.id).run();
    return json({ ok: true });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d <= today() || Date.parse(d) - now() > 730 * 86_400_000) return fail(400, 'Pick an exam date in the next two years.');
  await env.DB.prepare('INSERT OR REPLACE INTO plans (user_id, exam, exam_date) VALUES (?, ?, ?)').bind(user.id, exam.id, d).run();
  return json({ ok: true });
}

// Tutor: explains one question from the user's round, grounded in the exam's source material for that domain.
async function tutor(env, user, body) {
  const { got, q } = await roundQuestion(env, user, body.roundId, String(body.questionId || ''));
  if (!q) return fail(404, 'Question not found');
  if (!env.AI) return fail(503, 'AI is not configured.');
  if (!(await useAi(env, user.id))) return fail(429, `Daily AI limit (${AI_CALLS_PER_DAY}) reached. Try again tomorrow.`);
  const { results: materials } = await env.DB.prepare(`SELECT c.text, m.title FROM material_chunks c JOIN materials m ON m.id = c.material_id
    WHERE m.exam = ? AND m.owner_id IN (0, ?) ORDER BY RANDOM() LIMIT 60`).bind(got.r.exam, user.id).all();
  const sources = materials.length ? pickChunks(materials, [q.domain], 2) : [];
  const history = (Array.isArray(body.messages) ? body.messages : []).slice(-6)
    .filter((m) => ['user', 'assistant'].includes(m?.role)).map((m) => ({ role: m.role, content: String(m.content || '').slice(0, 1500) }));
  if (!history.length || history[history.length - 1].role !== 'user') return fail(400, 'Ask a question.');
  const system = `You are a patient certification tutor for ${got.exam?.name || 'a cloud exam'}. Explain clearly and briefly (under 200 words unless asked for more), in plain text without Markdown tables.
The student is reviewing this practice question:
${q.question}
${Object.entries(q.options).map(([k, v]) => `${k}. ${v}`).join('\n')}
Marked correct: ${q.correctAnswer.join(', ')}. Rationale: ${q.rationale || ''}
${q.evidence ? `Source quote: "${q.evidence}"` : ''}
${sources.length ? `Reference material:\n${sources.map((c) => c.text.slice(0, 3000)).join('\n---\n')}` : ''}
If you believe the marked answer is wrong, say so plainly and suggest the student reports the question. Stay on this exam topic.`;
  const reply = await chat(env, [{ role: 'system', content: system }, ...history]);
  return reply ? json({ reply }) : fail(502, 'The tutor could not answer just now. Try again.');
}

// ---------- Learn path: micro-lessons from the simple notes, each followed by a 3-question check ----------
const chapterLessons = (c) => lessonsOf(c.simple || c.md);

async function learnPath(env, user, examId) {
  const exam = await getExam(env, examId, user);
  if (!exam) return fail(404, 'Unknown exam');
  const { results } = await env.DB.prepare('SELECT chapter, lesson, score, total, status FROM lesson_progress WHERE user_id = ? AND exam = ?').bind(user.id, examId).all();
  const prog = Object.fromEntries(results.map((r) => [`${r.chapter}/${r.lesson}`, r]));
  const chapters = (THEORY[examId] || []).map((c) => ({
    id: c.id, domain: c.domain, title: titleOf(c.md),
    lessons: chapterLessons(c).map((l) => ({ id: l.id, title: l.title, ...(prog[`${c.id}/${l.id}`] ? { status: prog[`${c.id}/${l.id}`].status, score: prog[`${c.id}/${l.id}`].score, total: prog[`${c.id}/${l.id}`].total } : {}) })),
  }));
  return json({ exam: { id: examId, name: exam.name }, chapters });
}

function findLesson(examId, chId, lessonId) {
  const chapters = THEORY[examId] || [];
  const c = chapters.find((x) => x.id === chId);
  if (!c) return {};
  const lessons = chapterLessons(c);
  const i = lessons.findIndex((l) => l.id === lessonId);
  return i < 0 ? {} : { c, lessons, i, lesson: lessons[i] };
}

async function learnLesson(env, user, examId, chId, lessonId) {
  const { c, lessons, i, lesson } = findLesson(examId, chId, lessonId);
  if (!lesson) return fail(404, 'Lesson not found');
  const chapters = THEORY[examId];
  const ci = chapters.indexOf(c);
  // Next stop: the next lesson, or the first lesson of the next chapter.
  const next = lessons[i + 1] ? { ch: c.id, lesson: lessons[i + 1].id, title: lessons[i + 1].title }
    : chapters[ci + 1] ? { ch: chapters[ci + 1].id, lesson: chapterLessons(chapters[ci + 1])[0]?.id, title: titleOf(chapters[ci + 1].md) } : null;
  return json({ exam: examId, chapter: { id: c.id, title: titleOf(c.md), domain: c.domain }, index: i, count: lessons.length, lesson, next });
}

async function learnQuiz(env, user, body) {
  const examId = String(body.exam || '');
  const { c, lesson } = findLesson(examId, String(body.ch || ''), String(body.lesson || ''));
  if (!lesson) return fail(404, 'Lesson not found');
  const exam = await getExam(env, examId, user);
  if (!exam) return fail(403, 'This exam needs an access key.');
  const [pool, { history }] = await Promise.all([questionPool(env, exam), userHistory(env, user.id, examId)]);
  let picked = matchQuestions(pool.filter((q) => q.domain === c.domain), lesson, 3, history);
  // Too few questions about this lesson: write the rest from the lesson text (quote-checked, then kept in the bank).
  if (picked.length < 2 && !exam.noAI && env.AI && (await useAi(env, user.id))) {
    const notes = [{ title: `Study notes: ${c.domain} - ${lesson.title}`, text: lesson.md }];
    const fresh = dropNearDuplicates(await generate(env, { ...exam, verify: true }, { [c.domain]: 3 - picked.length }, exam.level, [], notes), pool);
    if (fresh.length) {
      const stmt = env.DB.prepare('INSERT INTO questions (id, exam, domain, level, data, created_for, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
      const rows = fresh.map((q) => ({ ...q, id: `ai-${randHex(8)}`, level: exam.level, source: 'ai' }));
      await env.DB.batch(rows.map((q) => stmt.bind(q.id, examId, q.domain, exam.level, JSON.stringify(q), user.id, now())));
      picked = picked.concat(rows);
    }
  }
  if (!picked.length) return json({ id: null });
  const snapshot = picked.map((q) => shuffleQuestion(q));
  const id = randHex(12);
  await env.DB.prepare('INSERT INTO rounds (id, user_id, exam, mode, level, snapshot, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(id, user.id, examId, 'lesson', 'Mixed', JSON.stringify(snapshot), now()).run();
  return json({ id, questions: snapshot.map(publicQuestion) });
}

async function learnProgress(env, user, body) {
  const examId = String(body.exam || ''), chId = String(body.ch || '');
  const { lesson } = findLesson(examId, chId, String(body.lesson || ''));
  if (!lesson) return fail(404, 'Lesson not found');
  const total = Math.max(0, Math.min(10, parseInt(body.total, 10) || 0));
  const score = Math.max(0, Math.min(total, parseInt(body.score, 10) || 0));
  // No questions matched: reading the lesson completes it.
  const status = !total || score >= Math.ceil((total * 2) / 3) ? 'done' : 'review';
  await env.DB.batch([
    env.DB.prepare('INSERT OR REPLACE INTO lesson_progress (user_id, exam, chapter, lesson, score, total, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(user.id, examId, chId, lesson.id, score, total, status, now()),
    touch(env, user.id),
  ]);
  return json({ status });
}



// ---------- Native app: offline packs and answer sync ----------
// One exam's full question bank (with answers, for offline grading) and its theory. Same access rules as the web app.
async function offlinePack(env, user, examId) {
  const exam = await getExam(env, examId, user);
  if (!exam) return fail(404, 'Unknown exam');
  const pool = await questionPool(env, exam);
  const [mockN, mockMin] = mockSpec(exam);
  const questions = pool.filter((q) => q.options && q.correctAnswer?.length).map((q) => ({ id: q.id, domain: q.domain, type: q.type, level: q.level, concept: q.concept || null,
    question: q.question, options: q.options, correctAnswer: q.correctAnswer, rationale: q.rationale || '', distractorAnalysis: q.distractorAnalysis || {}, evidence: q.evidence || null, keepOrder: !!q.keepOrder }));
  const theory = (THEORY[exam.id] || []).map((c) => ({ id: c.id, domain: c.domain, title: titleOf(c.md), md: c.md, simple: c.simple || null }));
  const body = JSON.stringify({ exam: { id: exam.id, name: exam.name, vendor: exam.vendor, level: exam.level, passPct: exam.passPct, domains: exam.domains, mockQuestions: mockN, mockMinutes: mockMin },
    questions, theory, version: `${questions.length}-${theory.length}-${questions.at(-1)?.id || ''}`, packedAt: now() });
  return new Response(body, { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
// Answers given offline: { items: [{ id, exam, questionId, answer: ['A'], ts }] }. Graded here; re-sends are ignored by id.
async function syncAnswers(env, user, body) {
  const items = (Array.isArray(body.items) ? body.items : []).slice(0, 500);
  const t = now(), byExam = {};
  for (const it of items) (byExam[String(it.exam || '')] ??= []).push(it);
  let saved = 0, correctN = 0;
  const days = new Set();
  for (const [examId, list] of Object.entries(byExam)) {
    const exam = await getExam(env, examId, user);
    if (!exam) continue;
    const pool = new Map((await questionPool(env, exam, { withHidden: true })).map((q) => [q.id, q]));
    const ids = list.map((it) => String(it.id || '')).filter((x) => /^[\w-]{8,64}$/.test(x));
    const seen = new Set();
    for (let i = 0; i < ids.length; i += 90) {
      const chunk = ids.slice(i, i + 90);
      const { results } = await env.DB.prepare(`SELECT id FROM synced_answers WHERE id IN (${chunk.map(() => '?').join(',')})`).bind(...chunk).all();
      results.forEach((r) => seen.add(r.id));
    }
    const stmts = [];
    for (const it of list) {
      const id = String(it.id || ''), q = pool.get(String(it.questionId || ''));
      if (!/^[\w-]{8,64}$/.test(id) || seen.has(id) || !q) continue;
      seen.add(id);
      const mine = [...new Set((Array.isArray(it.answer) ? it.answer : []).map(String))].sort();
      const ok = mine.length === q.correctAnswer.length && mine.every((x, k) => x === [...q.correctAnswer].sort()[k]);
      const ts = Math.min(t, Math.max(t - 30 * 86_400_000, +it.ts || t));
      stmts.push(env.DB.prepare('INSERT INTO synced_answers (id, user_id, created_at) VALUES (?, ?, ?)').bind(id, user.id, t),
        env.DB.prepare('INSERT INTO answers (user_id, exam, question_id, domain, concept, correct, ts) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(user.id, exam.id, q.id, q.domain, q.concept || null, ok ? 1 : 0, ts));
      if (!ok) stmts.push(env.DB.prepare(`INSERT INTO cards (user_id, exam, card_id, box, due, front, back, domain) VALUES (?, ?, ?, 1, ?, ?, ?, ?)
        ON CONFLICT (user_id, card_id) DO UPDATE SET box = 1, due = excluded.due`).bind(user.id, exam.id, `q:${q.id}`, t, cardFront(q),
        `${q.correctAnswer.map((k) => `${k}. ${q.options[k]}`).join('\n')}\n\n${q.rationale || ''}`, q.domain));
      days.add(new Date(ts).toISOString().slice(0, 10));
      saved++; if (ok) correctN++;
    }
    for (let i = 0; i < stmts.length; i += 90) await env.DB.batch(stmts.slice(i, i + 90));
  }
  if (days.size) await env.DB.batch([...days].map((d) => env.DB.prepare('INSERT OR IGNORE INTO activity (user_id, day) VALUES (?, ?)').bind(user.id, d)));
  return json({ saved, correct: correctN, xp: correctN * XP.correct + (saved - correctN) * XP.wrong });
}

// ---------- Friend challenges: same questions, compare scores ----------
async function createChallenge(env, user, body) {
  const r = await env.DB.prepare('SELECT * FROM rounds WHERE id = ? AND user_id = ? AND result IS NOT NULL').bind(String(body.roundId || ''), user.id).first();
  if (!r) return fail(404, 'Finish the round first.');
  if (EXAMS[r.exam]?.keyOnly) return fail(400, 'The private practice set cannot be shared.');
  const existing = await env.DB.prepare('SELECT c.code FROM challenges c JOIN challenge_results cr ON cr.code = c.code WHERE cr.round_id = ?').bind(r.id).first()
    || await env.DB.prepare("SELECT code FROM challenges WHERE owner_id = ? AND question_ids = ?").bind(user.id, JSON.stringify(JSON.parse(r.snapshot).map((q) => q.id))).first();
  if (existing) return json({ code: existing.code });
  const code = randHex(5), res = JSON.parse(r.result), t = now();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO challenges (code, exam, question_ids, owner_id, created_at) VALUES (?, ?, ?, ?, ?)').bind(code, r.exam, JSON.stringify(JSON.parse(r.snapshot).map((q) => q.id)), user.id, t),
    env.DB.prepare('INSERT OR IGNORE INTO challenge_results (code, user_id, round_id, score, total, seconds, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(code, user.id, r.id, res.score, res.total, Math.round(((r.graded_at || t) - r.created_at) / 1000), t),
  ]);
  return json({ code });
}
async function getChallenge(env, user, code) {
  const c = await env.DB.prepare('SELECT c.*, u.name owner, u.avatar FROM challenges c JOIN users u ON u.id = c.owner_id WHERE c.code = ?').bind(code).first();
  if (!c) return fail(404, 'Challenge not found');
  const exam = await getExam(env, c.exam, user);
  const { results } = await env.DB.prepare(`SELECT u.name, u.avatar, cr.score, cr.total, cr.seconds, cr.user_id = ? me FROM challenge_results cr JOIN users u ON u.id = cr.user_id
    WHERE cr.code = ? AND cr.score IS NOT NULL ORDER BY cr.score DESC, cr.seconds LIMIT 50`).bind(user.id, code).all();
  const mine = await env.DB.prepare('SELECT round_id, score FROM challenge_results WHERE code = ? AND user_id = ?').bind(code, user.id).first();
  return json({ code, exam: c.exam, examName: EXAMS[c.exam]?.name || c.exam, locked: !exam, owner: c.owner, ownerAvatar: c.avatar, questions: JSON.parse(c.question_ids).length,
    results: results.map((r) => ({ ...r, me: !!r.me })), played: !!mine?.round_id, finished: mine?.score != null, roundId: mine?.round_id || null });
}

// ---------- True/False blitz: statements built from the question bank ----------
async function blitzItems(env, user, examId) {
  const exam = await getExam(env, examId, user);
  if (!exam) return fail(404, 'Unknown exam');
  const pool = (await questionPool(env, exam)).filter((q) => q.options && q.correctAnswer?.length);
  if (pool.length < 10) return fail(400, 'Not enough questions for this exam yet.');
  const items = pool.sort(() => Math.random() - 0.5).slice(0, 40).map((q) => {
    const truth = Math.random() < 0.5;
    const keys = Object.keys(q.options).filter((k) => q.correctAnswer.includes(k) === truth);
    const k = keys[Math.floor(Math.random() * keys.length)] || q.correctAnswer[0];
    return { q: q.question, claim: q.options[k], truth: q.correctAnswer.includes(k), domain: q.domain, why: q.correctAnswer.map((c) => q.options[c]).join(' / ') };
  });
  return json({ exam: exam.id, name: exam.name, items });
}

// Last week's numbers (Monday to Sunday, Sri Lanka time) for the recap card.
async function weeklyRecap(env, user) {
  const end = weekStart(now()), start = end - 7 * 86_400_000;
  const [a, l, d, top] = await Promise.all([
    env.DB.prepare('SELECT COUNT(*) n, COALESCE(SUM(correct), 0) c, COUNT(DISTINCT date(ts / 1000, \'unixepoch\')) days FROM answers WHERE user_id = ? AND ts >= ? AND ts < ?').bind(user.id, start, end).first(),
    env.DB.prepare("SELECT COUNT(*) n FROM lesson_progress WHERE user_id = ? AND status = 'done' AND updated_at >= ? AND updated_at < ?").bind(user.id, start, end).first(),
    env.DB.prepare('SELECT COALESCE(SUM(xp), 0) xp FROM daily_challenges WHERE user_id = ? AND completed_at >= ? AND completed_at < ?').bind(user.id, start, end).first(),
    env.DB.prepare('SELECT exam, COUNT(*) n FROM answers WHERE user_id = ? AND ts >= ? AND ts < ? GROUP BY exam ORDER BY n DESC LIMIT 1').bind(user.id, start, end).first(),
  ]);
  return json({ start, end, answered: a.n, correct: a.c, accuracy: a.n ? Math.round((100 * a.c) / a.n) : null, days: a.days, lessons: l.n,
    xp: xpFrom({ correct: a.c, wrong: a.n - a.c, lessons: l.n, bonus: d.xp }), topExam: top ? { id: top.exam, name: EXAMS[top.exam]?.name || top.exam, answered: top.n } : null });
}


// ---------- Weekly XP for a set of users (leaderboards, groups) ----------
async function weeklyXp(env, since, examId, userIds) {
  const hidden = Object.entries(EXAMS).filter(([, e]) => e.keyOnly).map(([id]) => `'${id.replace(/'/g, "''")}'`);
  const notHidden = hidden.length ? `AND exam NOT IN (${hidden.join(',')})` : '';
  const only = userIds ? `AND user_id IN (${userIds.map((n) => +n).join(',') || 0})` : '';
  const { results } = await env.DB.prepare(`WITH a AS (
      SELECT user_id, SUM(CASE WHEN correct = 1 THEN ${XP.correct} ELSE ${XP.wrong} END) xp, COUNT(*) answers FROM answers WHERE ts >= ?1 AND (?2 = '' OR exam = ?2) ${notHidden} ${only} GROUP BY user_id
      UNION ALL SELECT user_id, ${XP.lesson} * COUNT(*), 0 FROM lesson_progress WHERE status = 'done' AND updated_at >= ?1 AND (?2 = '' OR exam = ?2) ${notHidden} ${only} GROUP BY user_id
      UNION ALL SELECT user_id, SUM(xp), 0 FROM daily_challenges WHERE completed_at >= ?1 AND (?2 = '' OR exam = ?2) ${notHidden} ${only} GROUP BY user_id)
    SELECT u.id, u.name, u.avatar, u.hide_leaderboard hide, SUM(a.xp) xp, SUM(a.answers) answers FROM a JOIN users u ON u.id = a.user_id GROUP BY u.id ORDER BY xp DESC, u.id LIMIT 200`)
    .bind(since, examId || '').all();
  return results;
}

// ---------- Study groups ----------
async function myGroups(env, user) {
  const { results } = await env.DB.prepare(`SELECT g.id, g.name, g.code, g.owner_id = ? owner, (SELECT COUNT(*) FROM group_members m2 WHERE m2.group_id = g.id) members
    FROM study_groups g JOIN group_members m ON m.group_id = g.id WHERE m.user_id = ? ORDER BY g.created_at DESC`).bind(user.id, user.id).all();
  return json({ groups: results.map((g) => ({ ...g, owner: !!g.owner })) });
}
async function createGroup(env, user, body) {
  const name = String(body.name || '').trim().replace(/\s+/g, ' ').slice(0, 60);
  if (name.length < 2) return fail(400, 'Give the group a name.');
  const n = await env.DB.prepare('SELECT COUNT(*) n FROM study_groups WHERE owner_id = ?').bind(user.id).first();
  if (n.n >= 10) return fail(400, 'You can own up to 10 groups.');
  const id = randHex(8), code = randHex(4).toUpperCase(), t = now();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO study_groups (id, code, name, owner_id, created_at) VALUES (?, ?, ?, ?, ?)').bind(id, code, name, user.id, t),
    env.DB.prepare('INSERT INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)').bind(id, user.id, t),
  ]);
  return json({ id, code });
}
async function joinGroup(env, user, body) {
  const g = await env.DB.prepare('SELECT * FROM study_groups WHERE code = ?').bind(String(body.code || '').trim().toUpperCase()).first();
  if (!g) return fail(404, 'No group with that code.');
  const n = await env.DB.prepare('SELECT COUNT(*) n FROM group_members WHERE group_id = ?').bind(g.id).first();
  if (n.n >= 200) return fail(400, 'This group is full.');
  const res = await env.DB.prepare('INSERT OR IGNORE INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)').bind(g.id, user.id, now()).run();
  if (res.meta.changes && g.owner_id !== user.id) await notify(env, g.owner_id, `join-${g.id}-${user.id}`, `${user.name} joined ${g.name}`, 'Your study group has a new member.', `#/group/${g.id}`);
  return json({ id: g.id });
}
async function groupDetail(env, user, id) {
  const g = await env.DB.prepare('SELECT g.* FROM study_groups g JOIN group_members m ON m.group_id = g.id AND m.user_id = ? WHERE g.id = ?').bind(user.id, id).first();
  if (!g) return fail(404, 'Group not found');
  const { results: members } = await env.DB.prepare('SELECT u.id, u.name, u.avatar, m.joined_at FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ? ORDER BY m.joined_at').bind(id).all();
  const since = weekStart(now()), ids = members.map((m) => m.id);
  const [week, days] = await Promise.all([
    weeklyXp(env, since, '', ids),
    env.DB.prepare(`SELECT user_id, COUNT(*) n FROM activity WHERE user_id IN (${ids.join(',') || 0}) AND day >= ? GROUP BY user_id`).bind(new Date(since + 5.5 * 3_600_000).toISOString().slice(0, 10)).all(),
  ]);
  const xp = Object.fromEntries(week.map((r) => [r.id, r])), active = Object.fromEntries(days.results.map((r) => [r.user_id, r.n]));
  const rows = members.map((m) => ({ name: m.name, avatar: m.avatar, me: m.id === user.id, owner: m.id === g.owner_id, xp: xp[m.id]?.xp || 0, answers: xp[m.id]?.answers || 0, daysActive: active[m.id] || 0 }))
    .sort((a, b) => b.xp - a.xp);
  return json({ id: g.id, name: g.name, code: g.code, owner: g.owner_id === user.id, since, members: rows,
    totals: { xp: rows.reduce((a, r) => a + r.xp, 0), answers: rows.reduce((a, r) => a + r.answers, 0), active: rows.filter((r) => r.daysActive).length } });
}
async function leaveGroup(env, user, id) {
  const g = await env.DB.prepare('SELECT * FROM study_groups WHERE id = ?').bind(id).first();
  if (!g) return fail(404, 'Group not found');
  if (g.owner_id === user.id) await env.DB.batch([env.DB.prepare('DELETE FROM group_members WHERE group_id = ?').bind(id), env.DB.prepare('DELETE FROM study_groups WHERE id = ?').bind(id)]);
  else await env.DB.prepare('DELETE FROM group_members WHERE group_id = ? AND user_id = ?').bind(id, user.id).run();
  return json({ ok: true, deleted: g.owner_id === user.id });
}

// ---------- AI study coach ----------
const weekKey = () => new Date(weekStart(now()) + 5.5 * 3_600_000).toISOString().slice(0, 10);
async function coachInputs(env, user) {
  const ids = Object.keys(EXAMS).filter((id) => !EXAMS[id].keyOnly);
  const [plans, byDomain, due] = await Promise.all([
    env.DB.prepare('SELECT exam, exam_date FROM plans WHERE user_id = ?').bind(user.id).all(),
    env.DB.prepare(`SELECT exam, domain, COUNT(*) total, SUM(correct) correct FROM (SELECT exam, domain, correct, ROW_NUMBER() OVER (PARTITION BY exam, domain ORDER BY ts DESC) n
      FROM answers WHERE user_id = ?) WHERE n <= 40 GROUP BY exam, domain`).bind(user.id).all(),
    env.DB.prepare('SELECT exam, COUNT(*) n FROM cards WHERE user_id = ? AND due <= ? GROUP BY exam').bind(user.id, now()).all(),
  ]);
  const dates = Object.fromEntries(plans.results.map((r) => [r.exam, r.exam_date]));
  const stats = {};
  for (const r of byDomain.results) (stats[r.exam] ??= {})[r.domain] = { correct: r.correct, total: r.total };
  const dueBy = Object.fromEntries(due.results.map((r) => [r.exam, r.n]));
  const list = [];
  for (const id of ids) {
    if (!stats[id] && !dates[id]) continue;
    if (!(await getExam(env, id, user))) continue;
    const e = EXAMS[id], st = stats[id] || {};
    const weak = Object.keys(e.domains).map((d) => ({ domain: d, pct: st[d]?.total ? Math.round((100 * st[d].correct) / st[d].total) : 0, seen: st[d]?.total || 0 }))
      .sort((a, b) => a.pct - b.pct || a.seen - b.seen).slice(0, 3);
    const daysLeft = dates[id] ? Math.round((Date.parse(`${dates[id]}T00:00:00Z`) - Date.parse(`${today()}T00:00:00Z`)) / 86_400_000) : null;
    list.push({ id, name: e.name, daysLeft: daysLeft != null && daysLeft >= 0 ? daysLeft : null, readiness: stats[id] ? readiness(e.domains, st).pct : 0, weak, dueCards: dueBy[id] || 0, theory: (THEORY[id] || []).length });
  }
  return list.sort((a, b) => (a.daysLeft ?? 999) - (b.daysLeft ?? 999) || b.readiness - a.readiness);
}
async function getCoach(env, user) {
  const row = await env.DB.prepare('SELECT * FROM coach_plans WHERE user_id = ? AND week = ?').bind(user.id, weekKey()).first();
  return json({ week: weekKey(), plan: row ? JSON.parse(row.data) : null, done: row ? JSON.parse(row.done) : [], source: row?.source || null });
}
async function makeCoach(env, user) {
  const inputs = await coachInputs(env, user);
  let plan = null, source = 'rules';
  if (inputs.length && env.AI && (await useAi(env, user.id))) {
    const brief = inputs.slice(0, 3).map((e) => `- id "${e.id}", ${e.name}: ${e.daysLeft != null ? `${e.daysLeft} days to the exam` : 'no exam date'}, readiness ${e.readiness}%, weakest domains: ${e.weak.map((w) => `"${w.domain}" ${w.pct}%`).join(', ')}, ${e.dueCards} flashcards due, ${e.theory ? 'has lessons' : 'no lessons'}.`).join('\n');
    const prompt = `You are a friendly certification study coach. Plan this learner's next 7 days (Monday to Sunday).
Learner's exams:
${brief}
Rules: 2-4 short tasks per day, 20-60 minutes a day in total, focus on the weakest domains, put a mock exam late in the week only if readiness is 50% or more, include flashcards when cards are due, keep one lighter day.
Every task must be one of the task types below and happen inside this app (no videos, books, labs or other websites).
Task types: "lesson" (learn-path lessons), "round" (10 practice questions; add "domain" with an exact domain name from above), "cards", "mock", "blitz" (quick true/false game), "daily" (5-question daily challenge).
Reply with JSON only: {"summary": "one or two encouraging sentences", "days": [{"focus": "<the day's topic in 2-5 words>", "tasks": [{"type": "...", "exam": "<id>", "domain": "...", "text": "<instruction under 12 words>", "minutes": 15}]}]} with exactly 7 days.`;
    const raw = await chat(env, [{ role: 'user', content: prompt }], 1600);
    const m = raw.match(/\{[\s\S]*\}/);
    try { plan = cleanCoachPlan(JSON.parse(m?.[0] || 'null'), inputs.map((e) => e.id), Object.fromEntries(inputs.map((e) => [e.id, Object.keys(EXAMS[e.id].domains)]))); } catch { plan = null; }
    if (plan) source = 'ai';
  }
  plan ??= coachFallback(inputs);
  await env.DB.prepare('INSERT OR REPLACE INTO coach_plans (user_id, week, data, done, source, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(user.id, weekKey(), JSON.stringify(plan), '[]', source, now()).run();
  return json({ week: weekKey(), plan, done: [], source });
}
async function tickCoach(env, user, body) {
  const key = String(body.key || '');
  if (!/^\d-\d$/.test(key)) return fail(400, 'Bad task');
  const row = await env.DB.prepare('SELECT done FROM coach_plans WHERE user_id = ? AND week = ?').bind(user.id, weekKey()).first();
  if (!row) return fail(404, 'No plan this week');
  const done = new Set(JSON.parse(row.done));
  body.done === false ? done.delete(key) : done.add(key);
  await env.DB.prepare('UPDATE coach_plans SET done = ? WHERE user_id = ? AND week = ?').bind(JSON.stringify([...done]), user.id, weekKey()).run();
  return json({ done: [...done] });
}

// ---------- Notifications: inbox + web push (the push carries no data; the service worker reads the inbox) ----------
async function notify(env, userId, key, title, body, url) {
  const res = await env.DB.prepare('INSERT OR IGNORE INTO notifications (user_id, key, title, body, url, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(userId, key, title, body, url || null, now()).run();
  if (!res.meta.changes || !env.VAPID_PRIVATE_JWK) return;
  // Push problems must never break the action that caused the notification; the inbox row is already saved.
  let jwk, results;
  try { jwk = JSON.parse(env.VAPID_PRIVATE_JWK); ({ results } = await env.DB.prepare('SELECT endpoint FROM push_subscriptions WHERE user_id = ?').bind(userId).all()); }
  catch (e) { console.log(JSON.stringify({ msg: 'push_setup_error', error: String(e).slice(0, 200) })); return; }
  await Promise.all(results.map(async ({ endpoint }) => {
    try {
      const u = new URL(endpoint);
      const jwt = await vapidJwt(jwk, `${u.protocol}//${u.host}`, SITE);
      const r = await fetch(endpoint, { method: 'POST', headers: { TTL: '86400', Urgency: 'normal', Authorization: `vapid t=${jwt}, k=${VAPID_PUBLIC}`, 'content-length': '0' } });
      if (r.status === 404 || r.status === 410) await env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').bind(endpoint).run();
      else if (!r.ok) console.log(JSON.stringify({ msg: 'push_failed', status: r.status, host: u.host }));
    } catch (e) { console.log(JSON.stringify({ msg: 'push_error', error: String(e).slice(0, 200) })); }
  }));
}
async function inbox(env, user, unreadOnly) {
  const { results } = await env.DB.prepare(`SELECT id, title, body, url, created_at, read_at FROM notifications WHERE user_id = ? ${unreadOnly ? 'AND read_at IS NULL' : ''} ORDER BY created_at DESC LIMIT 50`).bind(user.id).all();
  const unread = await env.DB.prepare('SELECT COUNT(*) n FROM notifications WHERE user_id = ? AND read_at IS NULL').bind(user.id).first();
  return json({ items: results, unread: unread.n, vapidPublic: VAPID_PUBLIC });
}
// Evening reminders (18:00 Sri Lanka): streak at risk, many cards due, access ending. One of each per user per day.
async function eveningReminders(env) {
  const t = now(), day = today(), yesterday = new Date(t - 86_400_000).toISOString().slice(0, 10);
  const [risk, due, ending] = await Promise.all([
    env.DB.prepare(`SELECT a.user_id FROM activity a WHERE a.day = ? AND NOT EXISTS (SELECT 1 FROM activity b WHERE b.user_id = a.user_id AND b.day = ?)`).bind(yesterday, day).all(),
    env.DB.prepare('SELECT user_id, COUNT(*) n FROM cards WHERE due <= ? GROUP BY user_id HAVING n >= 10').bind(t).all(),
    env.DB.prepare('SELECT user_id, exam, ends_at FROM grants WHERE ends_at > ? AND ends_at < ?').bind(t, t + 3 * 86_400_000).all(),
  ]);
  for (const r of risk.results) await notify(env, r.user_id, `streak-${day}`, 'Your streak ends at midnight', 'A 5-question daily challenge keeps it going.', '#/');
  for (const r of due.results) await notify(env, r.user_id, `cards-${day}`, `${r.n} flashcards are due`, 'A few minutes of review keeps them fresh.', '#/cards');
  for (const r of ending.results) await notify(env, r.user_id, `access-${r.exam}-${day}`, `${EXAMS[r.exam]?.name || r.exam}: access ends soon`, `Your access ends in ${Math.max(1, Math.ceil((r.ends_at - t) / 86_400_000))} day(s). Redeem a new key to keep going.`, '#/redeem');
  console.log(JSON.stringify({ msg: 'evening_reminders', risk: risk.results.length, due: due.results.length, ending: ending.results.length }));
}

// ---------- Theory search ----------
async function searchTheory(env, user, q, examId) {
  const words = [...new Set(String(q || '').toLowerCase().split(/[^\p{L}\p{N}.-]+/u).filter((w) => w.length > 1))].slice(0, 6);
  if (!words.length) return json({ results: [] });
  const [premium, grants] = await Promise.all([
    env.DB.prepare('SELECT exam FROM premium_exams').all(),
    env.DB.prepare('SELECT exam FROM grants WHERE user_id = ? AND ends_at > ?').bind(user.id, now()).all(),
  ]);
  const locked = premiumSet(premium.results);
  for (const g of grants.results) locked.delete(g.exam);
  const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const res = words.map((w) => new RegExp(`(?<![\\p{L}\\p{N}])${esc(w)}`, 'giu'));
  const phrase = words.length > 1 ? String(q).toLowerCase().trim().replace(/\s+/g, ' ') : null;
  const results = [];
  for (const [id, chapters] of Object.entries(THEORY)) {
    if (examId && id !== examId) continue;
    if (!EXAMS[id] || locked.has(id) && !user.is_admin) continue;
    for (const c of chapters) {
      for (const [kind, md] of [['simple', c.simple], ['full', c.md]]) {
        if (!md) continue;
        const low = md.toLowerCase();
        const counts = res.map((re) => (low.match(re) || []).length);
        if (counts.some((n) => !n)) continue;
        const pAt = phrase ? low.indexOf(phrase) : -1;
        const at = pAt >= 0 ? pAt : low.search(res[0]);
        const from = Math.max(0, low.lastIndexOf('\n', Math.max(0, at - 140)) + 1);
        const snippet = md.slice(from, from + 280).replace(/```[\s\S]*?(```|$)/g, ' ').replace(/[#*`>|]/g, '').replace(/\s+/g, ' ').trim();
        results.push({ exam: id, examName: EXAMS[id].name, chapter: c.id, title: titleOf(c.md), kind, snippet,
          hits: (pAt >= 0 ? 1000 : 0) + counts.reduce((a, b) => a + b, 0) });
        break; // one result per chapter: the simple notes if they match
      }
    }
  }
  results.sort((a, b) => b.hits - a.hits);
  return json({ words, results: results.slice(0, 40) });
}

// ---------- Leaderboard (weekly XP, names only) ----------
async function leaderboard(env, user, examId) {
  if (examId && !(await getExam(env, examId, user))) return fail(404, 'Unknown exam');
  const since = weekStart(now());
  const results = await weeklyXp(env, since, examId);
  const shown = results.filter((r) => !r.hide || r.id === user.id);
  const rows = shown.map((r, i) => ({ rank: i + 1, name: r.name, avatar: r.avatar, xp: r.xp, me: r.id === user.id }));
  const mine = rows.find((r) => r.me);
  return json({ since, exam: examId || null, rows: rows.slice(0, 20), me: mine || { rank: null, xp: 0 }, hidden: !!user.hide_leaderboard });
}

// ---------- Access keys ----------
const keyExams = () => Object.entries(EXAMS).map(([id, e]) => ({ id, name: e.name, vendor: e.vendor }));

async function myAccess(env, user) {
  const [{ results: all }, premium] = await Promise.all([
    env.DB.prepare('SELECT exam, ends_at FROM grants WHERE user_id = ? ORDER BY ends_at').bind(user.id).all(),
    env.DB.prepare('SELECT exam FROM premium_exams').all(),
  ]);
  const prem = premiumSet(premium.results), results = all.filter((r) => prem.has(r.exam));
  return json({ grants: results.map((r) => ({ exam: r.exam, name: EXAMS[r.exam]?.name || r.exam, endsAt: r.ends_at, active: r.ends_at > now() })) });
}

async function redeemKey(env, user, body) {
  const t = now();
  const tries = await env.DB.prepare('SELECT COUNT(*) n FROM key_attempts WHERE user_id = ? AND at > ?').bind(user.id, t - 3_600_000).first();
  if (tries.n >= 10) return fail(429, 'Too many wrong keys. Try again in an hour.');
  const code = normalizeKeyCode(body.code);
  const k = code ? await env.DB.prepare('SELECT * FROM access_keys WHERE code = ?').bind(code).first() : null;
  const used = k ? await env.DB.prepare('SELECT 1 x FROM key_redemptions WHERE key_id = ? AND user_id = ?').bind(k.id, user.id).first() : null;
  const problem = keyProblem(k, t, !!used);
  if (problem) {
    if (!k) await env.DB.prepare('INSERT INTO key_attempts (user_id, at) VALUES (?, ?)').bind(user.id, t).run();
    return fail(400, problem);
  }
  const exams = JSON.parse(k.exams).filter((e) => EXAMS[e]);
  const { results: cur } = await env.DB.prepare(`SELECT exam, ends_at FROM grants WHERE user_id = ? AND exam IN (${exams.map(() => '?').join(',') || "''"})`)
    .bind(user.id, ...exams).all();
  const curEnds = Object.fromEntries(cur.map((r) => [r.exam, r.ends_at]));
  const granted = exams.map((e) => ({ exam: e, name: EXAMS[e].name, endsAt: extendEnds(curEnds[e], k.days, t) }));
  // One transaction: the use count only goes up while uses < max_uses, and the redemption and grants are written only
  // if that update changed a row (changes() = 1), so two people racing for the last use cannot both get it.
  await env.DB.batch([
    env.DB.prepare('UPDATE access_keys SET uses = uses + 1 WHERE id = ? AND uses < max_uses AND revoked_at IS NULL').bind(k.id),
    env.DB.prepare('INSERT INTO key_redemptions (key_id, user_id, price, redeemed_at) SELECT ?, ?, ?, ? WHERE changes() = 1').bind(k.id, user.id, k.price, t),
    ...granted.map((g) => env.DB.prepare(`INSERT INTO grants (user_id, exam, ends_at, key_id, updated_at) SELECT ?, ?, ?, ?, ?
      WHERE EXISTS (SELECT 1 FROM key_redemptions WHERE key_id = ? AND user_id = ? AND redeemed_at = ?)
      ON CONFLICT (user_id, exam) DO UPDATE SET ends_at = excluded.ends_at, key_id = excluded.key_id, updated_at = excluded.updated_at`)
      .bind(user.id, g.exam, g.endsAt, k.id, t, k.id, user.id, t)),
  ]);
  const ok = await env.DB.prepare('SELECT 1 x FROM key_redemptions WHERE key_id = ? AND user_id = ? AND redeemed_at = ?').bind(k.id, user.id, t).first();
  if (!ok) return fail(409, 'This key has already been used.');
  return json({ ok: true, days: k.days, granted });
}

async function adminKeys(env, url) {
  const batch = url.searchParams.get('batch') || '';
  const q = `%${(url.searchParams.get('q') || '').trim()}%`;
  const [keys, premium, batches] = await Promise.all([
    env.DB.prepare(`SELECT k.*, (SELECT GROUP_CONCAT(u.name, ', ') FROM key_redemptions r JOIN users u ON u.id = r.user_id WHERE r.key_id = k.id) users
      FROM access_keys k WHERE (?1 = '' OR k.batch = ?1) AND (k.code LIKE ?2 OR COALESCE(k.note, '') LIKE ?2) ORDER BY k.created_at DESC LIMIT 300`).bind(batch, q).all(),
    env.DB.prepare('SELECT exam FROM premium_exams').all(),
    env.DB.prepare('SELECT batch, COUNT(*) n, MAX(note) note, MAX(created_at) at FROM access_keys WHERE batch IS NOT NULL GROUP BY batch ORDER BY at DESC LIMIT 30').all(),
  ]);
  const t = now();
  return json({
    exams: keyExams().map((e) => ({ ...e, premium: premiumSet(premium.results).has(e.id) })),
    batches: batches.results,
    keys: keys.results.map((k) => ({ id: k.id, code: k.code, exams: JSON.parse(k.exams), days: k.days, price: k.price, uses: k.uses, maxUses: k.max_uses,
      redeemBy: k.redeem_by, batch: k.batch, note: k.note, createdAt: k.created_at, users: k.users, status: keyStatus(k, t) })),
  });
}

async function adminCreateKeys(env, user, body) {
  const valid = new Set(keyExams().map((e) => e.id));
  const exams = [...new Set((Array.isArray(body.exams) ? body.exams : []).map(String))].filter((e) => valid.has(e));
  const days = Math.floor(+body.days), price = Math.max(0, Math.floor(+body.price || 0));
  const count = Math.floor(+body.count || 1), maxUses = Math.floor(+body.maxUses || 1);
  if (!exams.length) return fail(400, 'Pick at least one exam.');
  if (!(days >= 1 && days <= 3650)) return fail(400, 'Days must be 1 to 3650.');
  if (!(count >= 1 && count <= 500)) return fail(400, 'Make 1 to 500 keys at a time.');
  if (!(maxUses >= 1 && maxUses <= 1000)) return fail(400, 'Uses per key must be 1 to 1000.');
  const redeemBy = body.redeemBy ? Date.parse(`${body.redeemBy}T23:59:59+05:30`) : null;
  if (body.redeemBy && !(redeemBy > now())) return fail(400, 'The redeem-by date must be in the future.');
  const note = String(body.note || '').trim().slice(0, 120) || null;
  const batch = `b-${new Date().toISOString().slice(0, 10)}-${randHex(3)}`, t = now();
  const codes = [];
  const stmt = env.DB.prepare(`INSERT OR IGNORE INTO access_keys (id, code, exams, days, price, max_uses, redeem_by, batch, note, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const rows = [];
  for (let i = 0; i < count; i++) {
    const code = makeKeyCode(crypto.getRandomValues(new Uint8Array(12)));
    codes.push(code);
    rows.push(stmt.bind(randHex(8), code, JSON.stringify(exams), days, price, maxUses, redeemBy, batch, note, user.id, t));
  }
  for (let i = 0; i < rows.length; i += 100) await env.DB.batch(rows.slice(i, i + 100));
  await audit(env, user, 'keys.create', `${count} key(s), batch ${batch}, ${exams.length} exam(s), ${days} days`);
  return json({ batch, codes, exams, days, price, maxUses, redeemBy, note });
}

async function adminRevokeKey(env, user, body) {
  const k = await env.DB.prepare('SELECT id FROM access_keys WHERE id = ?').bind(String(body.id || '')).first();
  if (!k) return fail(404, 'Key not found');
  const t = now();
  const stmts = [env.DB.prepare('UPDATE access_keys SET revoked_at = COALESCE(revoked_at, ?) WHERE id = ?').bind(t, k.id)];
  if (body.endAccess) stmts.push(env.DB.prepare('UPDATE grants SET ends_at = ?, updated_at = ? WHERE key_id = ? AND ends_at > ?').bind(t, t, k.id, t));
  await env.DB.batch(stmts);
  await audit(env, user, 'keys.revoke', `key ${k.id}${body.endAccess ? ', access ended' : ''}`);
  return json({ ok: true });
}

async function adminKeysCsv(env, url) {
  const batch = url.searchParams.get('batch') || '';
  const { results } = await env.DB.prepare(`SELECT * FROM access_keys WHERE (?1 = '' OR batch = ?1) ORDER BY created_at DESC LIMIT 5000`).bind(batch).all();
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const date = (ms) => (ms ? new Date(ms).toISOString().slice(0, 10) : '');
  const t = now();
  const lines = [['code', 'exams', 'days', 'price_lkr', 'uses', 'max_uses', 'redeem_by', 'status', 'batch', 'note', 'created'].join(',')]
    .concat(results.map((k) => [k.code, JSON.parse(k.exams).map((e) => EXAMS[e]?.name || e).join('; '), k.days, k.price, k.uses, k.max_uses,
      date(k.redeem_by), keyStatus(k, t), k.batch, k.note, date(k.created_at)].map(cell).join(',')));
  return new Response(lines.join('\n') + '\n', { headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store',
    'content-disposition': `attachment; filename="access-keys${batch ? '-' + batch : ''}.csv"` } });
}

async function adminPremium(env, user, body) {
  const exam = String(body.exam || '');
  if (!keyExams().some((e) => e.id === exam)) return fail(400, 'Unknown exam');
  await env.DB.prepare(body.premium ? 'INSERT OR REPLACE INTO premium_exams (exam, updated_at) VALUES (?, ?)' : 'DELETE FROM premium_exams WHERE exam = ? AND ? > 0')
    .bind(exam, now()).run();
  await audit(env, user, 'premium', `${exam} ${body.premium ? 'premium' : 'free'}`);
  return json({ ok: true });
}

async function adminGrants(env) {
  const { results } = await env.DB.prepare(`SELECT g.user_id, u.name, g.exam, g.ends_at, g.key_id, k.code FROM grants g JOIN users u ON u.id = g.user_id
    LEFT JOIN access_keys k ON k.id = g.key_id ORDER BY g.ends_at DESC LIMIT 500`).all();
  const t = now();
  return json({ grants: results.map((r) => ({ userId: r.user_id, name: r.name, exam: r.exam, examName: EXAMS[r.exam]?.name || r.exam, endsAt: r.ends_at, active: r.ends_at > t, code: r.code })) });
}

// Give, extend or end one user's access by hand: { name | userId, exam, days } (days 0 ends it now).
async function adminGrant(env, user, body) {
  const u = body.userId ? await env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(+body.userId).first()
    : await env.DB.prepare('SELECT id FROM users WHERE name = ?').bind(String(body.name || '').trim()).first();
  if (!u) return fail(404, 'No user with that name.');
  const exam = String(body.exam || '');
  if (!keyExams().some((e) => e.id === exam)) return fail(400, 'Unknown exam');
  const days = Math.floor(+body.days || 0), t = now();
  if (days < 0 || days > 3650) return fail(400, 'Days must be 0 to 3650.');
  const cur = await env.DB.prepare('SELECT ends_at FROM grants WHERE user_id = ? AND exam = ?').bind(u.id, exam).first();
  const ends = days ? extendEnds(cur?.ends_at, days, t) : t;
  await env.DB.prepare(`INSERT INTO grants (user_id, exam, ends_at, key_id, updated_at) VALUES (?, ?, ?, NULL, ?)
    ON CONFLICT (user_id, exam) DO UPDATE SET ends_at = excluded.ends_at, updated_at = excluded.updated_at`).bind(u.id, exam, ends, t).run();
  await audit(env, user, 'grants', `user ${u.id}, ${exam}, ${days ? `+${days} days` : 'ended'}`);
  return json({ ok: true, endsAt: ends });
}

async function adminSales(env) {
  const t = now();
  const [keys, red, active, months, perKey] = await Promise.all([
    env.DB.prepare('SELECT COUNT(*) n, COALESCE(SUM(max_uses), 0) seats, SUM(revoked_at IS NOT NULL) revoked FROM access_keys').first(),
    env.DB.prepare('SELECT COUNT(*) n, COALESCE(SUM(price), 0) revenue FROM key_redemptions').first(),
    env.DB.prepare('SELECT COUNT(DISTINCT user_id) n FROM grants WHERE ends_at > ?').bind(t).first(),
    env.DB.prepare(`SELECT strftime('%Y-%m', redeemed_at / 1000, 'unixepoch', '+05:30') month, COUNT(*) n, SUM(price) revenue
      FROM key_redemptions WHERE redeemed_at > ? GROUP BY month ORDER BY month`).bind(t - 400 * 86_400_000).all(),
    env.DB.prepare('SELECT k.exams, COUNT(*) n, SUM(r.price) revenue FROM key_redemptions r JOIN access_keys k ON k.id = r.key_id GROUP BY k.id').all(),
  ]);
  const byExam = {};
  for (const r of perKey.results) for (const e of JSON.parse(r.exams)) {
    const x = (byExam[e] ??= { exam: e, name: EXAMS[e]?.name || e, redemptions: 0 });
    x.redemptions += r.n;
  }
  // Last 12 months, including months with no sales.
  const m = Object.fromEntries(months.results.map((r) => [r.month, r]));
  const series = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(t + 5.5 * 3_600_000); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - i);
    const key = d.toISOString().slice(0, 7);
    series.push({ month: key, redemptions: m[key]?.n || 0, revenue: m[key]?.revenue || 0 });
  }
  return json({ keys: keys.n, seats: keys.seats, revoked: keys.revoked || 0, redemptions: red.n, revenue: red.revenue, activeUsers: active.n,
    months: series, byExam: Object.values(byExam).sort((a, b) => b.redemptions - a.redemptions) });
}

// ---------- Admin (users.is_admin = 1, set with a D1 command) ----------
async function adminOverview(env) {
  const week = now() - 7 * 86_400_000;
  const [users, active, rounds, ai, bank, queue] = await Promise.all([
    env.DB.prepare('SELECT COUNT(*) n FROM users').first(),
    env.DB.prepare('SELECT COUNT(DISTINCT user_id) n FROM activity WHERE day >= ?').bind(new Date(week).toISOString().slice(0, 10)).first(),
    env.DB.prepare('SELECT COUNT(*) n FROM rounds WHERE graded_at >= ?').bind(week).first(),
    env.DB.prepare('SELECT COALESCE(SUM(calls), 0) n FROM ai_usage WHERE day = ?').bind(today()).first(),
    env.DB.prepare(`SELECT q.exam, COUNT(*) n, SUM(q.checked_at IS NOT NULL) checked, SUM(f.status = 'hidden') hidden FROM questions q
      LEFT JOIN question_flags f ON f.question_id = q.id GROUP BY q.exam`).all(),
    env.DB.prepare(`SELECT id, exam, MAX(status) status, MAX(note) flag_note, SUM(reports) reports, GROUP_CONCAT(reason, ' | ') reasons FROM (
        SELECT question_id id, exam, NULL status, NULL note, 1 reports, reason || COALESCE(': ' || note, '') reason FROM reports r
          WHERE NOT EXISTS (SELECT 1 FROM question_flags f WHERE f.question_id = r.question_id AND f.status = 'ok' AND f.updated_at >= r.created_at)
        UNION ALL SELECT question_id, exam, status, note, 0, NULL FROM question_flags WHERE status IN ('hidden', 'review'))
      GROUP BY id ORDER BY reports DESC LIMIT 50`).all(),
  ]);
  const items = [];
  for (const it of queue.results) {
    const { q } = await findQuestion(env, it.exam, it.id, ADMIN);
    if (q) items.push({ ...it, question: q.question, options: q.options, correctAnswer: q.correctAnswer, rationale: q.rationale, evidence: q.evidence, source: q.source });
  }
  return json({ users: users.n, activeWeek: active.n, roundsWeek: rounds.n, aiToday: ai.n, bank: bank.results, queue: items });
}

async function adminQuestion(env, user, body) {
  const id = String(body.id || ''), exam = String(body.exam || '');
  const { q } = await findQuestion(env, exam, id, ADMIN);
  if (!q) return fail(404, 'Question not found');
  if (body.action === 'delete' && q.source === 'ai') {
    await env.DB.batch(['questions', 'reports', 'question_flags'].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE ${t === 'questions' ? 'id' : 'question_id'} = ?`).bind(id)));
    await audit(env, user, 'question.delete', `${exam} ${id}`);
    return json({ ok: true });
  }
  const status = body.action === 'keep' ? 'ok' : 'hidden';
  await env.DB.prepare('INSERT OR REPLACE INTO question_flags (question_id, exam, status, note, updated_at) VALUES (?, ?, ?, ?, ?)')
    .bind(id, exam, status, 'admin', now()).run();
  await audit(env, user, `question.${body.action === 'keep' ? 'keep' : 'hide'}`, `${exam} ${id}`);
  return json({ ok: true });
}

// Nightly: re-check the oldest unchecked AI questions with a second model call. 'wrong' hides the question,
// 'unclear' puts it in the admin queue. An admin's 'ok' is never overridden.
async function nightlyCheck(env, limit = 25) {
  const { results } = await env.DB.prepare('SELECT id, exam, data FROM questions WHERE checked_at IS NULL ORDER BY created_at LIMIT ?').bind(limit).all();
  let wrong = 0, unclear = 0;
  for (let i = 0; i < results.length; i += 5) {
    await Promise.all(results.slice(i, i + 5).map(async (r) => {
      const v = await checkQuestion(env, JSON.parse(r.data));
      if (!v) return;
      const stmts = [env.DB.prepare('UPDATE questions SET checked_at = ? WHERE id = ?').bind(now(), r.id)];
      if (v.verdict !== 'correct') {
        v.verdict === 'wrong' ? wrong++ : unclear++;
        stmts.push(env.DB.prepare(`INSERT INTO question_flags (question_id, exam, status, note, updated_at) VALUES (?, ?, ?, ?, ?)
          ON CONFLICT (question_id) DO UPDATE SET status = excluded.status, note = excluded.note, updated_at = excluded.updated_at WHERE question_flags.status <> 'ok'`)
          .bind(r.id, r.exam, v.verdict === 'wrong' ? 'hidden' : 'review', `AI check: ${v.reason}`, now()));
      }
      await env.DB.batch(stmts);
    }));
  }
  console.log(JSON.stringify({ msg: 'nightly_check', checked: results.length, wrong, unclear }));
}

// ---------- Admin monitoring and management ----------
const DAY = 86_400_000;
const sec = (ms) => (ms ? Math.floor(ms / 1000) : 0);
const pct1 = (c, n) => (n ? Math.round((1000 * c) / n) / 10 : 0);
const marks = (n) => Array(n).fill('?').join(',');
const examName = (id) => EXAMS[id]?.name || id;

async function audit(env, admin, action, detail) {
  await env.DB.prepare('INSERT INTO admin_audit (at, admin_id, admin_name, action, detail) VALUES (?, ?, ?, ?, ?)')
    .bind(now(), admin.id, admin.name, action, clip(detail, 300)).run();
}

// Unhandled errors are kept 7 days. Recording must never throw out of the top-level catch.
async function recordError(env, path, e) {
  try {
    const message = clip(e?.message || e, 300);
    const ai = /\bai\.js\b|env\.AI|Workers AI|\bAiError\b/i.test(`${e?.stack || ''} ${message}`) ? 1 : 0;
    await env.DB.batch([
      env.DB.prepare('INSERT INTO error_log (at, path, message, ai) VALUES (?, ?, ?, ?)').bind(now(), clip(path, 120), message, ai),
      env.DB.prepare('DELETE FROM error_log WHERE at < ?').bind(now() - 7 * DAY),
    ]);
  } catch { /* the error is already in the Worker log */ }
}

async function cronDone(env, job) {
  await env.DB.batch([
    env.DB.prepare('INSERT INTO cron_log (at, job) VALUES (?, ?)').bind(now(), job),
    env.DB.prepare('DELETE FROM cron_log WHERE at < ?').bind(now() - 30 * DAY),
    env.DB.prepare('DELETE FROM error_log WHERE at < ?').bind(now() - 7 * DAY),
    env.DB.prepare('DELETE FROM login_log WHERE at < ?').bind(now() - 30 * DAY),
  ]);
}

async function adminMetrics(env) {
  const t = now(), dayStart = dayStartLK(t), d7 = t - 7 * DAY, d1 = t - DAY;
  const days = lastDaysLK(t, 30), since = dayStart - 29 * DAY;
  const lkDay = (col) => `strftime('%Y-%m-%d', (${col} + 19800000) / 1000, 'unixepoch')`;
  const [u, active, ans, rnd, keys, grants, aiRows, aiErr, dAns, dRounds, dUsers, byExam] = await Promise.all([
    env.DB.prepare('SELECT COUNT(*) total, COALESCE(SUM(created_at >= ?1), 0) new7d, COALESCE(SUM(disabled), 0) disabled FROM users').bind(d7).first(),
    env.DB.prepare(`SELECT (SELECT COUNT(*) FROM (SELECT user_id FROM answers WHERE ts >= ?1 UNION SELECT id FROM users WHERE last_seen >= ?1)) a1,
      (SELECT COUNT(*) FROM (SELECT user_id FROM answers WHERE ts >= ?2 UNION SELECT id FROM users WHERE last_seen >= ?2)) a7`).bind(d1, d7).first(),
    env.DB.prepare('SELECT COALESCE(SUM(ts >= ?1), 0) today, COUNT(*) d7, COALESCE(SUM(correct), 0) ok FROM answers WHERE ts >= ?2').bind(dayStart, d7).first(),
    env.DB.prepare(`SELECT COALESCE(SUM(graded_at >= ?1), 0) today, COUNT(*) d7, COALESCE(SUM(mode = 'mock'), 0) mocks FROM rounds WHERE graded_at >= ?2`).bind(dayStart, d7).first(),
    env.DB.prepare('SELECT COUNT(*) n FROM key_redemptions WHERE redeemed_at >= ?').bind(d7).first(),
    env.DB.prepare('SELECT COUNT(*) n FROM grants WHERE ends_at > ?').bind(t).first(),
    env.DB.prepare('SELECT COALESCE(SUM(CASE WHEN day = ?1 THEN calls END), 0) d1, COALESCE(SUM(calls), 0) d7 FROM ai_usage WHERE day >= ?2')
      .bind(today(), new Date(t - 6 * DAY).toISOString().slice(0, 10)).first(),
    env.DB.prepare('SELECT COUNT(*) n FROM error_log WHERE ai = 1 AND at >= ?').bind(d1).first(),
    env.DB.prepare(`SELECT ${lkDay('ts')} day, COUNT(*) n, COUNT(DISTINCT user_id) u FROM answers WHERE ts >= ? GROUP BY day`).bind(since).all(),
    env.DB.prepare(`SELECT ${lkDay('graded_at')} day, COUNT(*) n FROM rounds WHERE graded_at >= ? GROUP BY day`).bind(since).all(),
    env.DB.prepare(`SELECT ${lkDay('created_at')} day, COUNT(*) n FROM users WHERE created_at >= ? GROUP BY day`).bind(since).all(),
    env.DB.prepare(`SELECT exam, COUNT(*) n, SUM(correct) ok, COUNT(DISTINCT user_id) u FROM answers WHERE ts >= ? GROUP BY exam ORDER BY n DESC LIMIT 50`).bind(d7).all(),
  ]);
  const by = (r) => Object.fromEntries(r.results.map((x) => [x.day, x]));
  const a = by(dAns), r = by(dRounds), n = by(dUsers);
  const custom = byExam.results.filter((e) => !EXAMS[e.exam]).map((e) => e.exam);
  const names = custom.length ? Object.fromEntries((await env.DB.prepare(`SELECT id, name FROM custom_exams WHERE id IN (${marks(custom.length)})`).bind(...custom).all()).results.map((x) => [x.id, x.name])) : {};
  return json({
    users: { total: u.total, active1d: active.a1, active7d: active.a7, new7d: u.new7d, disabled: u.disabled },
    answers: { today: ans.today, d7: ans.d7, accuracy7d: pct1(ans.ok, ans.d7) },
    rounds: { today: rnd.today, d7: rnd.d7, mocks7d: rnd.mocks },
    keys: { redeemed7d: keys.n, activeGrants: grants.n },
    ai: { calls1d: aiRows.d1, calls7d: aiRows.d7, errors1d: aiErr.n },
    daily: days.map((day) => ({ day, answers: a[day]?.n || 0, activeUsers: a[day]?.u || 0, rounds: r[day]?.n || 0, newUsers: n[day]?.n || 0 })),
    exams: byExam.results.map((e) => ({ exam: e.exam, name: EXAMS[e.exam]?.name || names[e.exam] || e.exam, answers7d: e.n, accuracy7d: pct1(e.ok, e.n), users7d: e.u })),
  });
}

async function adminActivity(env, url) {
  const limit = intIn(url.searchParams.get('limit'), 1, 200, 100);
  const beforeSec = intIn(url.searchParams.get('before'), 1, 4e10, null);
  if (limit === null || (url.searchParams.get('before') && beforeSec === null)) return fail(400, 'Bad limit or before.');
  const before = beforeSec ? beforeSec * 1000 : now() + 1000;
  // D1 allows few terms in one compound SELECT, so each source is its own query and the results are merged here.
  const q = (sql) => env.DB.prepare(`${sql} ORDER BY at DESC LIMIT ?2`).bind(before, limit).all();
  const parts = await Promise.all([
    q(`SELECT at, 'login' type, user_id, NULL exam, 'signed in' detail FROM login_log WHERE at < ?1`),
    q(`SELECT graded_at at, CASE WHEN mode = 'mock' THEN 'mock' ELSE 'round' END type, user_id, exam, mode || ' · ' || COALESCE(json_extract(result, '$.pct'), '?') || '%' detail FROM rounds WHERE graded_at < ?1`),
    q(`SELECT redeemed_at at, 'redeem' type, user_id, NULL exam, 'key redeemed · LKR ' || price detail FROM key_redemptions WHERE redeemed_at < ?1`),
    q(`SELECT created_at at, 'signup' type, id user_id, NULL exam, 'new account' detail FROM users WHERE created_at < ?1`),
    q(`SELECT created_at at, 'report' type, user_id, exam, reason || ' · ' || question_id detail FROM reports WHERE created_at < ?1`),
    q(`SELECT m.joined_at at, 'group' type, m.user_id, NULL exam, 'joined ' || g.name detail FROM group_members m JOIN study_groups g ON g.id = m.group_id WHERE m.joined_at < ?1`),
    q(`SELECT r.created_at at, 'challenge' type, r.user_id, c.exam, 'challenge ' || r.code || COALESCE(' · ' || r.score || '/' || r.total, '') detail FROM challenge_results r JOIN challenges c ON c.code = r.code WHERE r.created_at < ?1`),
  ]);
  const top = parts.flatMap((p) => p.results).sort((x, y) => y.at - x.at).slice(0, limit);
  const ids = [...new Set(top.map((e) => e.user_id))];
  const names = ids.length ? Object.fromEntries((await env.DB.prepare(`SELECT id, name FROM users WHERE id IN (${marks(ids.length)})`).bind(...ids).all()).results.map((u) => [u.id, u.name])) : {};
  const results = top.map((e) => ({ ...e, name: names[e.user_id] || 'deleted user' }));
  return json({ events: results.map((e) => ({ at: sec(e.at), type: e.type, userId: String(e.user_id), userName: e.name, exam: e.exam || null, detail: clip(e.detail, 120) })) });
}

// Rows for a page of users, with answers, xp, streak, last activity and active grants.
async function userCards(env, rows) {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id), q = marks(ids.length), t = now();
  const [ans, les, daily, days, last, grants] = await Promise.all([
    env.DB.prepare(`SELECT user_id, COUNT(*) n, SUM(correct) ok, MAX(ts) last FROM answers WHERE user_id IN (${q}) GROUP BY user_id`).bind(...ids).all(),
    env.DB.prepare(`SELECT user_id, COUNT(*) n FROM lesson_progress WHERE status = 'done' AND user_id IN (${q}) GROUP BY user_id`).bind(...ids).all(),
    env.DB.prepare(`SELECT user_id, SUM(xp) n FROM daily_challenges WHERE user_id IN (${q}) GROUP BY user_id`).bind(...ids).all(),
    env.DB.prepare(`SELECT user_id, day FROM activity WHERE user_id IN (${q}) AND day >= ?`).bind(...ids, new Date(t - 400 * DAY).toISOString().slice(0, 10)).all(),
    env.DB.prepare(`SELECT user_id, MAX(graded_at) last FROM rounds WHERE user_id IN (${q}) GROUP BY user_id`).bind(...ids).all(),
    env.DB.prepare(`SELECT user_id, exam, ends_at FROM grants WHERE ends_at > ? AND user_id IN (${q})`).bind(t, ...ids).all(),
  ]);
  const idx = (r, k = 'user_id') => Object.fromEntries(r.results.map((x) => [x[k], x]));
  const A = idx(ans), L = idx(les), D = idx(daily), R = idx(last);
  const dayMap = {};
  for (const d of days.results) (dayMap[d.user_id] ??= []).push(d.day);
  return rows.map((u) => ({
    id: String(u.id), name: u.name, isAdmin: !!u.is_admin, disabled: !!u.disabled, createdAt: sec(u.created_at),
    lastSeen: sec(Math.max(u.last_seen || 0, A[u.id]?.last || 0, R[u.id]?.last || 0)),
    answers: A[u.id]?.n || 0,
    xp: xpFrom({ correct: A[u.id]?.ok || 0, wrong: (A[u.id]?.n || 0) - (A[u.id]?.ok || 0), lessons: L[u.id]?.n || 0, bonus: D[u.id]?.n || 0 }),
    streak: streak(dayMap[u.id] || [], today()),
    grants: grants.results.filter((g) => g.user_id === u.id).map((g) => ({ exam: g.exam, endsAt: sec(g.ends_at) })),
  }));
}

const USER_COLS = 'id, name, is_admin, disabled, created_at, last_seen';

async function adminUsers(env, url) {
  const limit = intIn(url.searchParams.get('limit'), 1, 100, 50), offset = intIn(url.searchParams.get('offset'), 0, 1e6, 0);
  if (limit === null || offset === null) return fail(400, 'Bad limit or offset.');
  const q = (url.searchParams.get('q') || '').trim();
  const like = q ? likeTerm(q) : '%';
  const [total, { results }] = await Promise.all([
    env.DB.prepare(`SELECT COUNT(*) n FROM users WHERE name LIKE ?1 ESCAPE '\\' OR CAST(id AS TEXT) = ?2`).bind(like, q).first(),
    env.DB.prepare(`SELECT ${USER_COLS} FROM users WHERE name LIKE ?1 ESCAPE '\\' OR CAST(id AS TEXT) = ?2 ORDER BY last_seen DESC, id DESC LIMIT ?3 OFFSET ?4`).bind(like, q, limit, offset).all(),
  ]);
  return json({ total: total.n, users: await userCards(env, results) });
}

const userIdOf = (v) => (/^\d{1,12}$/.test(String(v ?? '')) ? +v : null);

async function adminUser(env, url) {
  const id = userIdOf(url.searchParams.get('id'));
  if (!id) return fail(400, 'Bad user id.');
  const row = await env.DB.prepare(`SELECT ${USER_COLS} FROM users WHERE id = ?`).bind(id).first();
  if (!row) return fail(404, 'No such user.');
  const [[card], recent, sessions] = await Promise.all([
    userCards(env, [row]),
    env.DB.prepare(`SELECT COALESCE(graded_at, created_at) at, exam, mode, json_extract(result, '$.pct') pct, json_extract(result, '$.score') score, json_extract(result, '$.total') total
      FROM rounds WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`).bind(id).all(),
    env.DB.prepare('SELECT COUNT(*) n FROM sessions WHERE user_id = ? AND expires_at > ?').bind(id, now()).first(),
  ]);
  return json({ ...card, sessions: sessions.n,
    recent: recent.results.map((r) => ({ at: sec(r.at), exam: r.exam, mode: r.mode, score: r.pct ?? null, correct: r.score ?? null, total: r.total ?? null })) });
}

async function adminUserUpdate(env, admin, body) {
  const id = userIdOf(body.userId);
  if (!id) return fail(400, 'Bad user id.');
  const u = await env.DB.prepare('SELECT id, name FROM users WHERE id = ?').bind(id).first();
  if (!u) return fail(404, 'No such user.');
  const self = id === admin.id;
  const known = ['disabled', 'isAdmin', 'resetPin', 'signOut', 'grant', 'revokeGrant'];
  if (!known.some((k) => k in body)) return fail(400, 'Nothing to change.');
  if ('disabled' in body && typeof body.disabled !== 'boolean') return fail(400, 'disabled must be true or false.');
  if ('isAdmin' in body && typeof body.isAdmin !== 'boolean') return fail(400, 'isAdmin must be true or false.');
  if (self && body.disabled === true) return fail(400, 'You cannot disable your own account.');
  if (self && body.isAdmin === false) return fail(400, 'You cannot remove your own admin rights.');
  if ('resetPin' in body) { const p = pinProblem(body.resetPin); if (p) return fail(400, p); }
  const valid = new Set(keyExams().map((e) => e.id));
  let days = 0;
  if ('grant' in body) {
    days = intIn(body.grant?.days, 1, 3650);
    if (!valid.has(String(body.grant?.exam))) return fail(400, 'Unknown exam.');
    if (days === null) return fail(400, 'Days must be 1 to 3650.');
  }
  if ('revokeGrant' in body && !valid.has(String(body.revokeGrant))) return fail(400, 'Unknown exam.');
  const t = now(), did = [], stmts = [];
  const killSessions = () => env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id);
  if ('disabled' in body) { stmts.push(env.DB.prepare('UPDATE users SET disabled = ? WHERE id = ?').bind(body.disabled ? 1 : 0, id)); if (body.disabled) stmts.push(killSessions()); did.push(body.disabled ? 'disabled' : 'enabled'); }
  if ('isAdmin' in body) { stmts.push(env.DB.prepare('UPDATE users SET is_admin = ? WHERE id = ?').bind(body.isAdmin ? 1 : 0, id)); did.push(body.isAdmin ? 'made admin' : 'removed admin'); }
  if ('resetPin' in body) {
    const salt = randHex(16);
    stmts.push(env.DB.prepare('UPDATE users SET pin_hash = ?, salt = ?, failed = 0, locked_until = 0 WHERE id = ?').bind(await hashPin(body.resetPin, salt), salt, id));
    if (!self) stmts.push(killSessions());
    did.push('PIN reset');
  }
  if (body.signOut === true) { stmts.push(killSessions()); did.push('signed out everywhere'); }
  if ('grant' in body) {
    const cur = await env.DB.prepare('SELECT ends_at FROM grants WHERE user_id = ? AND exam = ?').bind(id, body.grant.exam).first();
    stmts.push(env.DB.prepare(`INSERT INTO grants (user_id, exam, ends_at, key_id, updated_at) VALUES (?1, ?2, ?3, NULL, ?4)
      ON CONFLICT (user_id, exam) DO UPDATE SET ends_at = excluded.ends_at, updated_at = excluded.updated_at`).bind(id, body.grant.exam, extendEnds(cur?.ends_at, days, t), t));
    did.push(`granted ${body.grant.exam} +${days}d`);
  }
  if ('revokeGrant' in body) {
    stmts.push(env.DB.prepare('UPDATE grants SET ends_at = ?1, updated_at = ?1 WHERE user_id = ?2 AND exam = ?3 AND ends_at > ?1').bind(t, id, body.revokeGrant));
    did.push(`revoked ${body.revokeGrant}`);
  }
  stmts.push(env.DB.prepare('INSERT INTO admin_audit (at, admin_id, admin_name, action, detail) VALUES (?, ?, ?, ?, ?)')
    .bind(t, admin.id, admin.name, 'users.update', clip(`${u.name} (#${id}): ${did.join(', ')}`, 300)));
  await env.DB.batch(stmts);
  return json({ ok: true });
}

async function adminBroadcast(env, admin, body) {
  const c = cleanBroadcast(body);
  if (c.error) return fail(400, c.error);
  let ids;
  if (body.userIds !== undefined && body.userIds !== null) {
    if (!Array.isArray(body.userIds) || !body.userIds.length || body.userIds.length > 500) return fail(400, 'userIds must list 1 to 500 users.');
    const want = [...new Set(body.userIds.map(userIdOf))];
    if (want.includes(null)) return fail(400, 'Bad user id in userIds.');
    ids = (await env.DB.prepare(`SELECT id FROM users WHERE id IN (${marks(want.length)})`).bind(...want).all()).results.map((r) => r.id);
    if (!ids.length) return fail(404, 'None of those users exist.');
  } else {
    ids = (await env.DB.prepare('SELECT id FROM users WHERE disabled = 0').all()).results.map((r) => r.id);
  }
  const key = `bc-${randHex(6)}`, t = now();
  // Users with a push subscription go through notify() so the device wakes; the rest get inbox rows in batches.
  const pushIds = new Set((await env.DB.prepare('SELECT DISTINCT user_id FROM push_subscriptions').all()).results.map((r) => r.user_id));
  const withPush = ids.filter((i) => pushIds.has(i)).slice(0, 200), plain = ids.filter((i) => !withPush.includes(i));
  const ins = env.DB.prepare('INSERT OR IGNORE INTO notifications (user_id, key, title, body, url, created_at) VALUES (?, ?, ?, ?, ?, ?)');
  for (let i = 0; i < plain.length; i += 100) await env.DB.batch(plain.slice(i, i + 100).map((uid) => ins.bind(uid, key, c.title, c.body, '#/inbox', t)));
  for (let i = 0; i < withPush.length; i += 10) await Promise.all(withPush.slice(i, i + 10).map((uid) => notify(env, uid, key, c.title, c.body, '#/inbox')));
  await audit(env, admin, 'broadcast', `${ids.length} user(s): ${c.title}`);
  return json({ sent: ids.length });
}

async function adminReports(env, url) {
  const status = url.searchParams.get('status') || 'open';
  if (status !== 'open' && status !== 'resolved') return fail(400, 'status must be open or resolved.');
  const { results } = await env.DB.prepare(`SELECT r.user_id, r.question_id, r.exam, r.reason, r.note, r.created_at, r.status, u.name FROM reports r JOIN users u ON u.id = r.user_id
    WHERE r.status = ? ORDER BY r.created_at DESC LIMIT 100`).bind(status).all();
  const aiIds = [...new Set(results.map((r) => r.question_id))].slice(0, 100);
  const text = {};
  if (aiIds.length) for (const r of (await env.DB.prepare(`SELECT id, data FROM questions WHERE id IN (${marks(aiIds.length)})`).bind(...aiIds).all()).results) {
    try { text[r.id] = JSON.parse(r.data).question; } catch { /* skip */ }
  }
  const bankQ = (exam, id) => EXAMS[exam]?.bank?.questions?.find((q) => q.id === id)?.question;
  const flags = aiIds.length ? Object.fromEntries((await env.DB.prepare(`SELECT question_id, status FROM question_flags WHERE question_id IN (${marks(aiIds.length)})`).bind(...aiIds).all()).results.map((f) => [f.question_id, f.status])) : {};
  return json({ reports: results.map((r) => ({ id: `${r.user_id}:${r.question_id}`, at: sec(r.created_at), userName: r.name, exam: r.exam, questionId: r.question_id,
    question: clip(text[r.question_id] || bankQ(r.exam, r.question_id) || '(question no longer available)', 160), reason: clip(r.reason + (r.note ? `: ${r.note}` : ''), 300), status: r.status, hidden: flags[r.question_id] === 'hidden' })) });
}

// resolve: mark this report handled. dismiss: mark handled and keep the question visible. hide-question: hide it and close every report on it.
async function adminResolveReport(env, admin, body) {
  const p = parseReportId(body.id);
  if (!p) return fail(400, 'Bad report id.');
  if (!['resolve', 'dismiss', 'hide-question'].includes(body.action)) return fail(400, 'action must be resolve, dismiss or hide-question.');
  const r = await env.DB.prepare('SELECT exam FROM reports WHERE user_id = ? AND question_id = ?').bind(p.userId, p.questionId).first();
  if (!r) return fail(404, 'Report not found.');
  const t = now();
  const flag = (status) => env.DB.prepare('INSERT OR REPLACE INTO question_flags (question_id, exam, status, note, updated_at) VALUES (?, ?, ?, ?, ?)').bind(p.questionId, r.exam, status, 'admin', t);
  const stmts = body.action === 'hide-question'
    ? [env.DB.prepare(`UPDATE reports SET status = 'resolved', resolved_at = ? WHERE question_id = ?`).bind(t, p.questionId), flag('hidden')]
    : [env.DB.prepare(`UPDATE reports SET status = 'resolved', resolved_at = ? WHERE user_id = ? AND question_id = ?`).bind(t, p.userId, p.questionId)];
  if (body.action === 'dismiss') stmts.push(flag('ok'));
  stmts.push(env.DB.prepare('INSERT INTO admin_audit (at, admin_id, admin_name, action, detail) VALUES (?, ?, ?, ?, ?)')
    .bind(t, admin.id, admin.name, 'reports.resolve', clip(`${body.action}: ${r.exam} ${p.questionId} (report by #${p.userId})`, 300)));
  await env.DB.batch(stmts);
  return json({ ok: true });
}

const HEALTH_TABLES = ['users', 'sessions', 'rounds', 'answers', 'questions', 'cards', 'reports', 'notifications', 'grants', 'access_keys', 'key_redemptions', 'admin_audit', 'error_log'];
async function adminHealth(env) {
  const t = now(), t0 = Date.now();
  await env.DB.prepare('SELECT 1').first();
  const dbLatencyMs = Date.now() - t0;
  const [counts, errors, ai, cron] = await Promise.all([
    env.DB.batch(HEALTH_TABLES.map((n) => env.DB.prepare(`SELECT COUNT(*) n FROM ${n}`))), // names come from the fixed list above
    env.DB.prepare('SELECT at, path, message FROM error_log WHERE at >= ? ORDER BY at DESC LIMIT 50').bind(t - 7 * DAY).all(),
    env.DB.prepare('SELECT COUNT(*) n FROM error_log WHERE ai = 1 AND at >= ?').bind(t - DAY).first(),
    env.DB.prepare('SELECT MAX(at) at FROM cron_log').first(),
  ]);
  return json({ ok: true, time: sec(t), dbLatencyMs, version: env.CF_VERSION_METADATA?.id || 'unknown',
    tables: HEALTH_TABLES.map((name, i) => ({ name, rows: counts[i].results[0].n })),
    errors: errors.results.map((e) => ({ at: sec(e.at), path: e.path, message: e.message })), aiErrors1d: ai.n, cron: { lastRun: sec(cron?.at) } });
}

async function adminAudit(env, url) {
  const limit = intIn(url.searchParams.get('limit'), 1, 500, 100);
  if (limit === null) return fail(400, 'Bad limit.');
  const { results } = await env.DB.prepare('SELECT at, admin_name, action, detail FROM admin_audit ORDER BY at DESC, id DESC LIMIT ?').bind(limit).all();
  return json({ entries: results.map((e) => ({ at: sec(e.at), adminName: e.admin_name, action: e.action, detail: e.detail })) });
}

async function login(env, body) {
  const name = String(body.name || '').trim().replace(/\s+/g, ' ');
  const pin = String(body.pin || '');
  if (!/^[\p{L}\p{N} ._-]{2,40}$/u.test(name.replace(/_/g, '-'))) return fail(400, 'Name must be 2-40 letters, numbers, spaces, dots, dashes or underscores.');
  if (pin.length < 4 || pin.length > 64) return fail(400, 'PIN or passphrase must be 4-64 characters.');
  let user = await env.DB.prepare('SELECT * FROM users WHERE name = ?').bind(name).first();
  if (body.create) {
    if (user) return fail(409, 'That name is taken. Sign in instead, or pick another name.');
    const salt = randHex(16);
    const res = await env.DB.prepare('INSERT INTO users (name, pin_hash, salt, created_at) VALUES (?, ?, ?, ?)')
      .bind(name, await hashPin(pin, salt), salt, now()).run();
    user = { id: res.meta.last_row_id, name };
  } else {
    if (!user) return fail(404, 'No account with that name. Create one first.');
    if (user.locked_until > now()) return fail(429, 'Too many wrong attempts. Try again in 15 minutes.');
    if (!sameHex(await hashPin(pin, user.salt), user.pin_hash)) {
      const failed = user.failed + 1;
      await env.DB.prepare('UPDATE users SET failed = ?, locked_until = ? WHERE id = ?')
        .bind(failed >= 8 ? 0 : failed, failed >= 8 ? now() + 15 * 60_000 : 0, user.id).run();
      return fail(401, 'Wrong PIN.');
    }
    if (user.failed) await env.DB.prepare('UPDATE users SET failed = 0 WHERE id = ?').bind(user.id).run();
    if (user.disabled) return fail(403, 'This account has been disabled. Contact the administrator.');
  }
  await env.DB.prepare('INSERT INTO login_log (user_id, at) VALUES (?, ?)').bind(user.id, now()).run();
  const token = randHex(32);
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(await sha256(token), user.id, now() + SESSION_DAYS * 86_400_000).run();
  return json({ user: { id: user.id, name: user.name, isAdmin: !!user.is_admin } }, 200, {
    'set-cookie': `sid=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`,
  });
}

async function route(req, env) {
  const url = new URL(req.url);
  const p = url.pathname;
  const method = req.method;
  // CSRF: state-changing calls must be JSON, which a cross-site form cannot send.
  // Uploads are multipart, so they must come from this origin instead.
  const isUpload = p === '/api/materials' && method === 'POST';
  if (isUpload && req.headers.get('origin') !== url.origin) return fail(403, 'Bad origin');
  if (method === 'POST' && !isUpload && !(req.headers.get('content-type') || '').startsWith('application/json')) return fail(415, 'JSON only');
  const body = method === 'POST' && !isUpload ? await req.json().catch(() => ({})) : {};

  if (p === '/api/health') return json({ ok: true });
  if (p === '/api/login' && method === 'POST') return login(env, body);
  if (p === '/api/admin/fill' && method === 'POST') return adminFill(env, req, body);
  const user = await currentUser(req, env);
  if (p === '/api/me') return json({ user: user && { id: user.id, name: user.name, isAdmin: !!user.is_admin, hideLeaderboard: !!user.hide_leaderboard, avatar: user.avatar || null } });
  if (!user) return fail(401, 'Sign in first.');
  if (p === '/api/logout' && method === 'POST') {
    const token = sessionToken(req);
    if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
    return json({ ok: true }, 200, { 'set-cookie': 'sid=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' });
  }
  if (p === '/api/exams' && method === 'GET') return listExams(env, user);
  if (p === '/api/exams' && method === 'POST') return createExam(env, user, body);
  let m = p.match(/^\/api\/exams\/([\w-]+)$/);
  if (m && method === 'GET') return examDetail(env, user, m[1]);
  if (p === '/api/rounds' && method === 'POST') return createRound(env, user, body);
  m = p.match(/^\/api\/rounds\/([a-f0-9]{24})$/);
  if (m && method === 'GET') {
    const got = await getRound(env, user, m[1]);
    if (!got) return fail(404, 'Round not found');
    const { r, exam, snapshot } = got;
    return json({ id: r.id, exam: r.exam, examName: exam?.name, level: r.level, mode: r.mode, endsAt: r.ends_at, questions: snapshot.map(publicQuestion), result: r.result ? JSON.parse(r.result) : null });
  }
  m = p.match(/^\/api\/rounds\/([a-f0-9]{24})\/check$/);
  if (m && method === 'POST') return checkAnswer(env, user, m[1], body);
  m = p.match(/^\/api\/rounds\/([a-f0-9]{24})\/submit$/);
  if (m && method === 'POST') return submitRound(env, user, m[1], body);
  if (isUpload) return uploadMaterial(env, user, req);
  if (p === '/api/materials' && method === 'GET') return listMaterials(env, user, url.searchParams.get('exam') || '');
  m = p.match(/^\/api\/materials\/([a-f0-9]{16})\/delete$/);
  if (m && method === 'POST') return deleteMaterial(env, user, m[1]);
  if (p === '/api/theory' && method === 'GET') {
    const examId = url.searchParams.get('exam') || '';
    if (!(await getExam(env, examId, user))) return fail(403, 'This exam needs an access key.');
    const chapters = THEORY[examId] || [];
    const ch = url.searchParams.get('ch');
    if (ch) {
      const c = chapters.find((x) => x.id === ch);
      return c ? json({ id: c.id, domain: c.domain, title: titleOf(c.md), md: c.md, simple: c.simple }) : fail(404, 'Chapter not found');
    }
    return json({ chapters: chapters.map((c) => ({ id: c.id, domain: c.domain, title: titleOf(c.md), simple: !!c.simple })) });
  }
  if (p === '/api/cards' && method === 'GET') return dueCards(env, user, url.searchParams.get('exam') || '', url.searchParams.get('only') === 'missed');
  if (p === '/api/cards/review' && method === 'POST') return reviewCard(env, user, body);
  if (p === '/api/reports' && method === 'POST') return reportQuestion(env, user, body);
  if (p === '/api/bookmarks' && method === 'GET') return listBookmarks(env, user, url.searchParams.get('exam') || '');
  if (p === '/api/bookmarks' && method === 'POST') return bookmark(env, user, body);
  if (p === '/api/notes' && method === 'GET') {
    const n = await env.DB.prepare('SELECT text, updated_at FROM chapter_notes WHERE user_id = ? AND exam = ? AND chapter = ?')
      .bind(user.id, url.searchParams.get('exam') || '', url.searchParams.get('ch') || '').first();
    return json({ text: n?.text || '', updatedAt: n?.updated_at || null });
  }
  if (p === '/api/notes' && method === 'POST') return saveNote(env, user, body);
  if (p === '/api/theory/read' && method === 'POST') return markRead(env, user, body);
  if (p === '/api/plan' && method === 'POST') return savePlan(env, user, body);
  if (p === '/api/tutor' && method === 'POST') return tutor(env, user, body);
  if (p === '/api/learn' && method === 'GET') {
    const sp = url.searchParams;
    return sp.get('lesson') ? learnLesson(env, user, sp.get('exam') || '', sp.get('ch') || '', sp.get('lesson')) : learnPath(env, user, sp.get('exam') || '');
  }
  if (p === '/api/learn/quiz' && method === 'POST') return learnQuiz(env, user, body);
  if (p === '/api/learn/progress' && method === 'POST') return learnProgress(env, user, body);
  if (p === '/api/access' && method === 'GET') return myAccess(env, user);
  if (p === '/api/offline/pack' && method === 'GET') return offlinePack(env, user, url.searchParams.get('exam') || '');
  if (p === '/api/offline/answers' && method === 'POST') return syncAnswers(env, user, body);
  if (p === '/api/groups' && method === 'GET') return myGroups(env, user);
  if (p === '/api/groups' && method === 'POST') return createGroup(env, user, body);
  if (p === '/api/groups/join' && method === 'POST') return joinGroup(env, user, body);
  m = p.match(/^\/api\/groups\/([a-f0-9]{16})$/);
  if (m && method === 'GET') return groupDetail(env, user, m[1]);
  m = p.match(/^\/api\/groups\/([a-f0-9]{16})\/leave$/);
  if (m && method === 'POST') return leaveGroup(env, user, m[1]);
  if (p === '/api/coach' && method === 'GET') return getCoach(env, user);
  if (p === '/api/coach' && method === 'POST') return makeCoach(env, user);
  if (p === '/api/coach/tick' && method === 'POST') return tickCoach(env, user, body);
  if (p === '/api/inbox' && method === 'GET') return inbox(env, user, url.searchParams.get('unread') === '1');
  if (p === '/api/inbox/read' && method === 'POST') {
    await env.DB.prepare(`UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL ${body.id ? 'AND id = ?' : ''}`).bind(...[now(), user.id, body.id ? +body.id : null].filter((x) => x !== null)).run();
    return json({ ok: true });
  }
  if (p === '/api/push' && method === 'POST') {
    const ep = String(body.endpoint || '');
    if (!/^https:\/\/[^/]+\//.test(ep) || ep.length > 1000) return fail(400, 'Bad subscription');
    if (body.remove) await env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?').bind(ep, user.id).run();
    else await env.DB.prepare('INSERT OR REPLACE INTO push_subscriptions (endpoint, user_id, created_at) VALUES (?, ?, ?)').bind(ep, user.id, now()).run();
    if (!body.remove) await notify(env, user.id, `welcome-push`, 'Notifications are on', 'You will hear about streaks, due cards, challenges and access.', '#/inbox');
    return json({ ok: true });
  }
  if (p === '/api/challenges' && method === 'POST') return createChallenge(env, user, body);
  m = p.match(/^\/api\/challenges\/([a-f0-9]{10})$/);
  if (m && method === 'GET') return getChallenge(env, user, m[1]);
  if (p === '/api/blitz' && method === 'GET') return blitzItems(env, user, url.searchParams.get('exam') || '');
  if (p === '/api/recap' && method === 'GET') return weeklyRecap(env, user);
  if (p === '/api/search' && method === 'GET') return searchTheory(env, user, url.searchParams.get('q'), url.searchParams.get('exam') || '');
  if (p === '/api/leaderboard' && method === 'GET') return leaderboard(env, user, url.searchParams.get('exam') || '');
  if (p === '/api/settings' && method === 'POST') {
    if ('avatar' in body) {
      const a = String(body.avatar || '');
      if (a && !/^[a-z]{2,10}\|#[0-9a-f]{6}$/.test(a)) return fail(400, 'Bad avatar');
      await env.DB.prepare('UPDATE users SET avatar = ? WHERE id = ?').bind(a || null, user.id).run();
    }
    if ('hideLeaderboard' in body) await env.DB.prepare('UPDATE users SET hide_leaderboard = ? WHERE id = ?').bind(body.hideLeaderboard ? 1 : 0, user.id).run();
    return json({ ok: true });
  }
  if (p === '/api/redeem' && method === 'POST') return redeemKey(env, user, body);
  if (p.startsWith('/api/admin/')) {
    if (!user.is_admin) return fail(403, 'Admins only.');
    if (p === '/api/admin/keys' && method === 'GET') return adminKeys(env, url);
    if (p === '/api/admin/keys' && method === 'POST') return adminCreateKeys(env, user, body);
    if (p === '/api/admin/keys/revoke' && method === 'POST') return adminRevokeKey(env, user, body);
    if (p === '/api/admin/keys.csv' && method === 'GET') return adminKeysCsv(env, url);
    if (p === '/api/admin/premium' && method === 'POST') return adminPremium(env, user, body);
    if (p === '/api/admin/grants' && method === 'GET') return adminGrants(env);
    if (p === '/api/admin/grants' && method === 'POST') return adminGrant(env, user, body);
    if (p === '/api/admin/sales' && method === 'GET') return adminSales(env);
    if (p === '/api/admin/overview' && method === 'GET') return adminOverview(env);
    if (p === '/api/admin/question' && method === 'POST') return adminQuestion(env, user, body);
    if (p === '/api/admin/metrics' && method === 'GET') return adminMetrics(env);
    if (p === '/api/admin/activity' && method === 'GET') return adminActivity(env, url);
    if (p === '/api/admin/users' && method === 'GET') return adminUsers(env, url);
    if (p === '/api/admin/user' && method === 'GET') return adminUser(env, url);
    if (p === '/api/admin/users/update' && method === 'POST') return adminUserUpdate(env, user, body);
    if (p === '/api/admin/broadcast' && method === 'POST') return adminBroadcast(env, user, body);
    if (p === '/api/admin/reports' && method === 'GET') return adminReports(env, url);
    if (p === '/api/admin/reports/resolve' && method === 'POST') return adminResolveReport(env, user, body);
    if (p === '/api/admin/health' && method === 'GET') return adminHealth(env);
    if (p === '/api/admin/audit' && method === 'GET') return adminAudit(env, url);
  }
  return fail(404, 'Not found');
}

export default {
  async fetch(req, env) {
    try {
      return await route(req, env);
    } catch (e) {
      const path = new URL(req.url).pathname;
      console.log(JSON.stringify({ msg: 'unhandled', path, error: String(e?.stack || e).slice(0, 500) }));
      await recordError(env, path, e);
      return fail(500, 'Something went wrong.');
    }
  },
  async scheduled(event, env, ctx) {
    const evening = event.cron === '30 12 * * *';
    ctx.waitUntil((evening ? eveningReminders(env) : nightlyCheck(env)).finally(() => cronDone(env, evening ? 'evening' : 'nightly').catch(() => {})));
  },
};
