import test from 'node:test';
import assert from 'node:assert/strict';
import { dropNearDuplicates, quoteInSource, answerByLength, chunkText, pickChunks, distribute, planRound, pickLevel, pickQuestions, shortfall, shuffleQuestion, grade, nextCard, validateQuestion } from '../src/lib.js';
import { EXAMS } from '../src/exams.js';

test('distribute sums to n and follows weights', () => {
  const d = distribute(EXAMS['hccda-cloud-native'].domains, 10);
  assert.equal(Object.values(d).reduce((a, b) => a + b, 0), 10);
  assert.ok(d.Kubernetes >= 2);
});

test('harder plan puts 60% on weak domains', () => {
  const domains = { A: 50, B: 50 };
  const p = planRound(domains, { A: { correct: 1, total: 5 }, B: { correct: 5, total: 5 } }, 10, 'harder');
  assert.equal(p.A + p.B, 10);
  assert.ok(p.A >= 8, JSON.stringify(p));
  assert.deepEqual(planRound(domains, {}, 10, 'harder'), { A: 5, B: 5 });
});

test('pickLevel escalates on >80% and harder mode', () => {
  assert.equal(pickLevel('Associate', { total: 10, correct: 9 }, 'same'), 'Professional');
  assert.equal(pickLevel('Associate', { total: 10, correct: 3 }, 'same'), 'Foundational');
  assert.equal(pickLevel('Foundational', { total: 0, correct: 0 }, 'harder'), 'Associate');
});

test('pickQuestions prefers unseen, then missed, and dedupes concepts', () => {
  const pool = [
    { id: 'a', domain: 'X', concept: 'c1' }, { id: 'b', domain: 'X', concept: 'c1' },
    { id: 'c', domain: 'X', concept: 'c2' }, { id: 'd', domain: 'X', concept: 'c3' },
  ];
  const picked = pickQuestions(pool, { X: 2 }, { c: { wrong: false }, d: { wrong: true } }, () => 0.5);
  assert.deepEqual(picked.map((q) => q.id), ['a', 'd']);
  assert.deepEqual(shortfall(pool, { X: 3 }, { c: {}, d: {} }), { X: 1 });
});

test('shuffle keeps the right answer attached to the right text', { skip: !EXAMS['hccda-cloud-native'].bank.questions.length && 'question bank not included' }, () => {
  const q = EXAMS['hccda-cloud-native'].bank.questions.find((x) => x.type === 'multi_select');
  const s = shuffleQuestion(q, Math.random);
  assert.deepEqual(s.correctAnswer.map((k) => s.options[k]).sort(), q.correctAnswer.map((k) => q.options[k]).sort());
  for (const [k, v] of Object.entries(s.distractorAnalysis)) assert.ok(!s.correctAnswer.includes(k) && v);
});

test('practice-set questions keep their option order; the practice exam is key-only and AI-free', () => {
  const q = { options: { A: 'a', B: 'b', C: 'c' }, correctAnswer: ['B'], keepOrder: true };
  assert.equal(shuffleQuestion(q, () => 0.1), q);
  const e = EXAMS['aws-saa-c03-practice'];
  assert.ok(e.keyOnly && e.noAI);
});

test('grade: exact match for multi-select, pass mark, deep-dive text', () => {
  const qs = [
    { id: '1', domain: 'D', concept: 'k', question: 'q', options: { A: 'a', B: 'b', C: 'c', D: 'd' }, correctAnswer: ['A'], rationale: 'r', distractorAnalysis: { B: 'no b' } },
    { id: '2', domain: 'D', concept: 'm', question: 'q', options: { A: 'a', B: 'b', C: 'c', D: 'd' }, correctAnswer: ['A', 'C'], rationale: 'r', distractorAnalysis: {} },
  ];
  const r = grade(qs, { 1: ['A'], 2: ['A'] }, 60);
  assert.equal(r.score, 1); assert.equal(r.pct, 50); assert.equal(r.passed, false);
  assert.match(r.missed[0].whyYoursFails[0], /C was also correct/);
  const r2 = grade(qs, { 1: ['B'], 2: ['C', 'A'] }, 50);
  assert.equal(r2.score, 1); assert.equal(r2.passed, true);
  assert.equal(r2.missed[0].whyYoursFails[0], 'B: no b');
  assert.equal(r2.breakdown[0].status, 'Weak');
});

test('nextCard: Leitner boxes', () => {
  assert.equal(nextCard(0, true, 0).box, 1);
  assert.equal(nextCard(3, true, 0).due, 8 * 86_400_000);
  assert.deepEqual(nextCard(5, false, 0), { box: 1, due: 60_000 });
});

test('validateQuestion rejects bad AI output and keeps good output', () => {
  const good = { domain: 'storage', concept: 'x', question: 'A long enough scenario question?', options: { A: '1', B: '2', C: '3', D: '4' }, correctAnswer: ['B'], rationale: 'because', distractorAnalysis: { A: 'n' } };
  const v = validateQuestion(good, ['Storage']);
  assert.equal(v.domain, 'Storage'); assert.equal(v.type, 'single_choice');
  assert.equal(validateQuestion({ ...good, correctAnswer: ['E'] }, ['Storage']), null);
  assert.equal(validateQuestion({ ...good, domain: 'Other' }, ['Storage']), null);
  assert.equal(validateQuestion({ ...good, options: { A: '1', B: '2' } }, ['Storage']), null);
  assert.equal(validateQuestion({ ...good, options: { A: '1', B: 'a much longer answer', C: '3', D: '4' } }, ['Storage']), null);
});

test('bank is well formed', () => {
  const { questions, flashcards } = EXAMS['hccda-cloud-native'].bank;
  const domains = Object.keys(EXAMS['hccda-cloud-native'].domains);
  const ids = new Set();
  for (const q of questions) {
    assert.ok(!ids.has(q.id), q.id); ids.add(q.id);
    assert.ok(domains.includes(q.domain), q.id);
    assert.ok(q.correctAnswer.every((k) => k in q.options), q.id);
    assert.equal(q.type, q.correctAnswer.length > 1 ? 'multi_select' : 'single_choice', q.id);
    for (const k of Object.keys(q.options)) if (!q.correctAnswer.includes(k)) assert.ok(q.distractorAnalysis[k], `${q.id} ${k}`);
    assert.ok(!answerByLength(q.options, q.correctAnswer), `${q.id}: correct option is much longer than the others`);
  }
  assert.ok(flashcards.every((c) => domains.includes(c.domain)));
});

test('chunkText splits on paragraphs and keeps all text', () => {
  const para = 'word '.repeat(300).trim();
  const chunks = chunkText([para, para, para, para].join('\n\n'), 4000);
  assert.ok(chunks.length >= 2);
  assert.ok(chunks.every((c) => c.length <= 4000));
  assert.equal(chunks.join(' ').split(/\s+/).length, 1200);
});

test('pickChunks prefers chunks that mention the domain', () => {
  const chunks = [{ text: 'about storage classes', title: 'a' }, { text: 'kubernetes networking and services networking', title: 'b' }];
  assert.equal(pickChunks(chunks, ['Services and Networking'], 1)[0].title, 'b');
});

test('pickQuestions prefers the round level among unseen questions', () => {
  const pool = [{ id: 'a', domain: 'X', concept: 'a', level: 'Foundational' }, { id: 'b', domain: 'X', concept: 'b', level: 'Professional' }];
  assert.equal(pickQuestions(pool, { X: 1 }, {}, () => 0.5, 'Professional')[0].id, 'b');
});

test('pickChunks prefers material titled with the domain', () => {
  const chunks = [{ text: 'kubernetes kubernetes kubernetes', title: 'Course slides: Containers' }, { text: 'pods', title: 'Course slides: Kubernetes' }];
  assert.equal(pickChunks(chunks, ['Kubernetes'], 1)[0].title, 'Course slides: Kubernetes');
});

test('true/false questions validate and evidence must be in the source', () => {
  const tf = { domain: 'Storage', concept: 'x', question: 'Pods are the smallest deployable unit.', options: { A: 'True', B: 'False' }, correctAnswer: ['A'], rationale: 'r', distractorAnalysis: { B: 'n' }, evidence: 'Pods are the smallest deployable units of computing' };
  assert.equal(validateQuestion(tf, ['Storage']).trueFalse, true);
  assert.ok(quoteInSource('Pods are the smallest deployable units of computing', 'In K8s, pods are the smallest deployable units of computing that you create.'));
  assert.ok(!quoteInSource('Pods are the largest deployable units of computing', 'pods are the smallest deployable units of computing'));
});

test('dropNearDuplicates removes reworded repeats', () => {
  const a = { question: 'Which registry centers does Spring Cloud Huawei support?', options: { A: 'ServiceComb', B: 'Nacos' }, correctAnswer: ['A', 'B'] };
  const b = { question: 'Which registry centers are supported by Spring Cloud Huawei?', options: { A: 'Nacos', B: 'ServiceComb' }, correctAnswer: ['A', 'B'] };
  const c = { question: 'Which Service type is internal only?', options: { A: 'ClusterIP' }, correctAnswer: ['A'] };
  assert.deepEqual(dropNearDuplicates([b, c], [a]), [c]);
});

test('pickChunks mixes domain material with one other chunk when n > 1', () => {
  const chunks = [{ text: 'a', title: 'Course slides: Kubernetes' }, { text: 'b', title: 'Course slides: Kubernetes' }, { text: 'kubernetes', title: 'Overview' }];
  const got = pickChunks(chunks, ['Kubernetes'], 2).map((c) => c.title);
  assert.deepEqual(got.sort(), ['Course slides: Kubernetes', 'Overview']);
});

import { readiness, streak, studyPlan, mockSpec } from '../src/lib.js';

test('readiness weights domains and shrinks thin evidence toward chance', () => {
  const r = readiness({ A: 60, B: 40 }, { A: { correct: 45, total: 50 }, B: { correct: 0, total: 0 } });
  assert.equal(r.coverage, 60);
  assert.ok(r.pct > 55 && r.pct < 65, String(r.pct)); // A ~84%, B 25% (prior only)
  assert.equal(readiness({ A: 1 }, {}).pct, 25);
});

test('streak counts back from today, or from yesterday before today is studied', () => {
  assert.equal(streak(['2026-12-01', '2026-11-30', '2026-11-28'], '2026-12-01'), 2);
  assert.equal(streak(['2026-11-30', '2026-11-29'], '2026-12-01'), 2);
  assert.equal(streak(['2026-11-28'], '2026-12-01'), 0);
});

test('study plan spreads theory and rounds over the days left', () => {
  const p = studyPlan('2026-12-11', '2026-12-01', { chaptersLeft: 7, answered: 100, dueCards: 4 });
  assert.equal(p.daysLeft, 10);
  assert.equal(p.chaptersPerDay, 1);
  assert.equal(p.roundsPerDay, 2);
  assert.deepEqual(mockSpec({ id: 'x', vendor: 'Microsoft Azure' }), [50, 100]);
});

import { theorySnippet } from '../src/lib.js';
test('theorySnippet picks the section that matches the question', () => {
  const md = '# Ch\n\n## Security groups\nSecurity groups are stateful firewalls for instances.\n\n```mermaid\nflowchart LR\n```\n\n## Network ACLs\nNetwork ACLs are stateless and apply to subnets. Return traffic needs an explicit rule.\n\n## Key terms\nNetwork ACLs stateless subnets subnets';
  const s = theorySnippet(md, 'Which control is stateless and applied at the subnet level? Network ACLs');
  assert.equal(s.title, 'Network ACLs');
  assert.ok(!s.md.includes('mermaid'));
  assert.equal(theorySnippet(md, 'Kubernetes etcd backup'), null);
});

import { lessonsOf, matchQuestions } from '../src/lib.js';
test('lessonsOf splits simple notes into bite-size lessons', () => {
  const md = '# Ch\n\n## In one minute\n* big idea\n\n## Key ideas\n\n### 1. Security groups\nStateful firewall.\n\n### Network ACLs\nStateless, subnet level.\n\n## Remember for the exam\n* tip\n\n## Quick check\n1. q?';
  assert.deepEqual(lessonsOf(md).map((l) => l.id), ['the-big-picture', 'security-groups', 'network-acls', 'exam-tips']);
});
test('matchQuestions prefers questions about the lesson topic', () => {
  const mk = (id, concept, question, right) => ({ id, concept, question, options: { A: right, B: 'x' }, correctAnswer: ['A'] });
  const pool = [mk('1', 'Network ACL stateless rules', 'Which control is stateless at the subnet?', 'Network ACL'), mk('2', 'S3 lifecycle', 'Archive objects cheaply?', 'Glacier')];
  const got = matchQuestions(pool, { title: 'Network ACLs', md: 'Network ACLs are stateless and apply at the subnet level.' });
  assert.deepEqual(got.map((q) => q.id), ['1']);
});

test('access keys: codes, normalising, extending and validity', async () => {
  const { makeKeyCode, normalizeKeyCode, extendEnds, keyProblem, keyStatus } = await import('../src/lib.js');
  const code = makeKeyCode(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 31]));
  assert.equal(code, 'EXAM-ABCD-EFGH-JKL9');
  assert.equal(normalizeKeyCode(' exam abcd efgh jkl9 '), code);
  assert.equal(normalizeKeyCode('ABCDEFGHJKL9'), code);
  assert.equal(normalizeKeyCode('EXAM-ABCD-EFGH-JKL0'), null); // 0 is not in the alphabet
  const day = 86_400_000;
  assert.equal(extendEnds(0, 30, 1000), 1000 + 30 * day);
  assert.equal(extendEnds(5000 + day, 1, 5000), 5000 + 2 * day); // adds to running access
  assert.equal(extendEnds(10, 1, 5000), 5000 + day); // expired access starts from now
  const k = { uses: 0, max_uses: 1, redeem_by: null, revoked_at: null };
  assert.equal(keyProblem(k, 1, false), null);
  assert.match(keyProblem(null, 1, false), /not valid/);
  assert.match(keyProblem({ ...k, uses: 1 }, 1, false), /already been used/);
  assert.match(keyProblem(k, 1, true), /already used this key/);
  assert.match(keyProblem({ ...k, redeem_by: 5 }, 9, false), /expired/);
  assert.match(keyProblem({ ...k, revoked_at: 3 }, 9, false), /cancelled/);
  assert.equal(keyStatus({ ...k, uses: 1, max_uses: 3 }, 1), 'partly used');
});

test('XP, levels, daily challenge and leaderboard week', async () => {
  const { xpFrom, levelFor, dailyXp, seededShuffle, weekStart } = await import('../src/lib.js');
  assert.equal(xpFrom({ correct: 3, wrong: 2, lessons: 1, bonus: 5 }), 30 + 4 + 25 + 5);
  assert.deepEqual([0, 99, 100, 299, 300, 600].map((x) => levelFor(x).level), [1, 1, 2, 2, 3, 4]);
  assert.equal(levelFor(200).pct, 50);
  assert.equal(dailyXp(5, 5, 1), 50); assert.equal(dailyXp(3, 5, 1), 20); assert.equal(dailyXp(3, 5, 9), 70);
  const a = seededShuffle([1, 2, 3, 4, 5, 6, 7, 8], '2026-12-07:az-900');
  assert.deepEqual(a, seededShuffle([1, 2, 3, 4, 5, 6, 7, 8], '2026-12-07:az-900'));
  assert.notDeepEqual(a, seededShuffle([1, 2, 3, 4, 5, 6, 7, 8], '2026-12-08:az-900'));
  assert.deepEqual(a.slice().sort(), [1, 2, 3, 4, 5, 6, 7, 8]);
  // Mon 7 Dec 2026 00:00 Colombo = Sun 6 Dec 18:30 UTC; a Wednesday maps back to it.
  assert.equal(weekStart(Date.UTC(2026, 11, 9, 12)), Date.UTC(2026, 11, 6, 18, 30));
  assert.equal(weekStart(Date.UTC(2026, 11, 6, 18, 31)), Date.UTC(2026, 11, 6, 18, 30));
  assert.equal(weekStart(Date.UTC(2026, 11, 6, 18, 29)), Date.UTC(2026, 10, 29, 18, 30));
});

test('coach: rule-based week, AI plan cleaning, VAPID token', async () => {
  const { coachFallback, cleanCoachPlan, vapidJwt, b64url } = await import('../src/lib.js');
  const exams = [{ id: 'az-900', name: 'AZ-900', daysLeft: 20, readiness: 55, weak: [{ domain: 'Describe cloud concepts', pct: 40 }], dueCards: 3, theory: 3 }];
  const p = coachFallback(exams);
  assert.equal(p.days.length, 7);
  assert.ok(p.days.every((d) => d.tasks.length >= 2));
  assert.ok(p.days[5].tasks.some((t) => t.type === 'mock'));
  assert.match(p.summary, /Describe cloud concepts at 40%/);
  assert.equal(coachFallback([]).days.length, 7);
  const ai = { summary: 'x', days: Array.from({ length: 7 }, () => ({ focus: 'F', tasks: [{ type: 'round', exam: 'az-900', domain: 'Nope', text: 'Do it', minutes: 999 }, { type: 'hack', exam: 'az-900', text: 'bad' }, { type: 'round', exam: 'other', text: 'bad exam' }] })) };
  const c = cleanCoachPlan(ai, ['az-900'], { 'az-900': ['Describe cloud concepts'] });
  assert.equal(c.days[0].tasks.length, 1); assert.equal(c.days[0].tasks[0].minutes, 120); assert.equal(c.days[0].tasks[0].domain, undefined);
  assert.equal(cleanCoachPlan({ days: [] }, ['az-900']), null);
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
  const jwt = await vapidJwt(jwk, 'https://push.example', 'https://exams.eudora.lk', 0);
  const [h, b, s] = jwt.split('.');
  assert.equal(JSON.parse(atob(b.replace(/-/g, '+').replace(/_/g, '/'))).aud, 'https://push.example');
  const sig = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '=='.slice((s.length + 2) % 4 || 2)), (ch) => ch.charCodeAt(0));
  assert.equal(sig.length, 64);
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, kp.publicKey, sig, new TextEncoder().encode(`${h}.${b}`)));
  assert.equal(b64url(new Uint8Array([255, 254])), '__4');
});
