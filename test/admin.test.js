import test from 'node:test';
import assert from 'node:assert/strict';
import { dayKeyLK, dayStartLK, lastDaysLK, pinProblem, cleanBroadcast, parseReportId, intIn, likeTerm, clip } from '../src/lib.js';

test('Sri Lanka day buckets roll over at 18:30 UTC', () => {
  assert.equal(dayKeyLK(Date.UTC(2026, 11, 7, 18, 29)), '2026-12-07');
  assert.equal(dayKeyLK(Date.UTC(2026, 11, 7, 18, 30)), '2026-12-08');
  assert.equal(dayStartLK(Date.UTC(2026, 11, 7, 20, 0)), Date.UTC(2026, 11, 7, 18, 30));
});

test('lastDaysLK is oldest first, consecutive, and crosses month ends', () => {
  const d = lastDaysLK(Date.UTC(2026, 11, 2, 10), 5);
  assert.deepEqual(d, ['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02']);
  assert.equal(lastDaysLK(Date.now(), 30).length, 30);
});

test('pinProblem enforces 4 to 12 printable characters', () => {
  assert.equal(pinProblem('abcd'), null);
  assert.equal(pinProblem('a'.repeat(12)), null);
  assert.ok(pinProblem('abc'));
  assert.ok(pinProblem('a'.repeat(13)));
  assert.ok(pinProblem('ab\ncd'));
  assert.ok(pinProblem(1234));
});

test('cleanBroadcast trims and limits', () => {
  assert.deepEqual(cleanBroadcast({ title: '  Hi   there ', body: ' Hello ' }), { title: 'Hi there', body: 'Hello' });
  assert.ok(cleanBroadcast({ title: '', body: 'x' }).error);
  assert.ok(cleanBroadcast({ title: 'x', body: 'y'.repeat(501) }).error);
  assert.ok(cleanBroadcast({}).error);
});

test('parseReportId splits user and question', () => {
  assert.deepEqual(parseReportId('12:ai-ab34'), { userId: 12, questionId: 'ai-ab34' });
  assert.deepEqual(parseReportId('3:aws-saa:q1'), { userId: 3, questionId: 'aws-saa:q1' });
  assert.equal(parseReportId('x:abc'), null);
  assert.equal(parseReportId('12:'), null);
  assert.equal(parseReportId(null), null);
});

test('intIn validates integer ranges', () => {
  assert.equal(intIn('50', 1, 100), 50);
  assert.equal(intIn(undefined, 1, 100, 7), 7);
  assert.equal(intIn('0', 1, 100), null);
  assert.equal(intIn('1.5', 1, 100), null);
  assert.equal(intIn('abc', 1, 100), null);
});

test('likeTerm escapes wildcards; clip flattens whitespace', () => {
  assert.equal(likeTerm(' a%b_c\\ '), '%a\\%b\\_c\\\\%');
  assert.equal(clip('a\n  b', 10), 'a b');
  assert.equal(clip('abcdef', 3), 'abc');
});
