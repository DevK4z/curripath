import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEGACY_OPTION_ORDER, THEORY_BANK, THEORY_MAP, THEORY_VERSION } from './src/data/theoryBank.ts';
import {
  DIFFICULTIES, EXAM_CHAPTERS, availableQuestions, roundPoints, examTotalPoints, generateExamSpec, optionOrder, resolveExam, splitPoints, suggestDuration,
} from './src/data/exams.ts';
import {
  EXAM_SESSION_KEY, chapterBreakdown, createSession, historyEntry, loadHistory, loadSession, normalizeSpec, recordHistory, saveSession,
  theoryScore, totalScore,
} from './src/engine/examGrading.ts';

function memoryStore() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); },
  };
}

test('theory bank is well-formed and covers every chapter at every difficulty', () => {
  assert.equal(THEORY_MAP.size, THEORY_BANK.length, 'ids are unique');
  for (const q of THEORY_BANK) {
    assert.ok(EXAM_CHAPTERS.some(c => c.id === q.chapter), `${q.id}: known chapter`);
    assert.equal(q.options.length, 4, `${q.id}: 4 options`);
    assert.equal(new Set(q.options.map(o => o.trim())).size, 4, `${q.id}: distinct options`);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4, `${q.id}: answer in range`);
    assert.ok(q.prompt.trim() && q.explanation.trim(), `${q.id}: prompt and explanation`);
  }
  for (const ch of EXAM_CHAPTERS.map(c => c.id)) {
    for (const d of DIFFICULTIES) assert.ok(availableQuestions([ch], [d.id]) >= 3, `${ch} has ${d.id} questions`);
    assert.ok(availableQuestions([ch]) >= 10, `${ch} has at least 10 questions`);
  }
  for (const ch of ['L8', 'L9']) assert.ok(availableQuestions([ch]) >= 20, `${ch} has at least 20 questions`);
});

test('the bank gives no answer-key cues: correct options are spread over A–D and are not the longest', () => {
  // Đáp án đúng không dồn vào một vị trí trong dữ liệu (đọc mã nguồn trang cũng không đoán ngay được).
  const counts = [0, 1, 2, 3].map(k => THEORY_BANK.filter(q => q.answer === k).length);
  for (const c of counts) assert.ok(c >= THEORY_BANK.length * 0.2 && c <= THEORY_BANK.length * 0.3, `answer positions ${counts.join('/')}`);
  for (const ch of EXAM_CHAPTERS.map(c => c.id)) {
    const qs = THEORY_BANK.filter(q => q.chapter === ch);
    for (let k = 0; k < 4; k++) assert.ok(qs.filter(q => q.answer === k).length >= 2, `${ch}: answer ${'ABCD'[k]} used at least twice`);
  }
  // "Chọn lựa chọn dài nhất" không phải mẹo đoán đúng.
  const longer = THEORY_BANK.filter(q => {
    const others = q.options.filter((_, k) => k !== q.answer).map(o => o.length);
    return q.options[q.answer].length > Math.max(...others);
  });
  assert.ok(longer.length <= THEORY_BANK.length * 0.15, `correct option is the longest in ${longer.length} questions`);
  for (const q of longer) {
    const others = q.options.filter((_, k) => k !== q.answer).map(o => o.length);
    assert.ok(q.options[q.answer].length <= 1.25 * Math.max(...others), `${q.id}: correct option is much longer than the others`);
  }
});

test('option order is a fixed permutation per session and question', () => {
  const a = optionOrder(123, 'T8-01');
  assert.deepEqual([...a].sort(), [0, 1, 2, 3]);
  assert.deepEqual(optionOrder(123, 'T8-01'), a, 'reproducible');
  // Correct answers are not always shown first.
  const firstPositions = new Set(THEORY_BANK.map(q => optionOrder(42, q.id).indexOf(q.answer)));
  assert.ok(firstPositions.size > 1);
});

test('generator mixes theory and code: 4 points theory + 6 points code, or 10 for a single part', () => {
  assert.deepEqual(splitPoints(3, 10), { problemPoints: 2, theoryPoints: 0.4 });
  assert.deepEqual(splitPoints(0, 8), { problemPoints: 0, theoryPoints: 1.25 });
  assert.deepEqual(splitPoints(2, 0), { problemPoints: 5, theoryPoints: 0 });

  const spec = generateExamSpec({ chapters: ['L8', 'L9'], problemCount: 2, questionCount: 10, proctored: true, seed: 7 });
  assert.equal(spec.theoryIds?.length, 10);
  assert.equal(new Set(spec.theoryIds).size, 10);
  const exam = resolveExam(spec)!;
  assert.equal(exam.questions.filter(q => q.chapter === 'L8').length, 5, 'spread across chapters');
  assert.equal(examTotalPoints(exam), 10);
  assert.equal(spec.durationMinutes, suggestDuration(2, 10));
  assert.deepEqual(generateExamSpec({ chapters: ['L8', 'L9'], problemCount: 2, questionCount: 10, proctored: true, seed: 7 }), spec, 'reproducible');

  const only = generateExamSpec({ chapters: ['L9'], difficulties: ['hard'], problemCount: 0, questionCount: 50, proctored: false, seed: 1 });
  const onlyExam = resolveExam(only)!;
  assert.equal(onlyExam.problems.length, 0);
  assert.equal(onlyExam.questions.length, availableQuestions(['L9'], ['hard']), 'clamped to the bank');
  assert.ok(onlyExam.questions.every(q => q.difficulty === 'hard' && q.chapter === 'L9'));
  assert.equal(examTotalPoints(onlyExam), 10);

  // 0 theory questions gives a code-only exam, as before.
  const codeOnly = generateExamSpec({ chapters: ['L5'], problemCount: 2, questionCount: 0, proctored: true, seed: 3 });
  assert.equal(codeOnly.theoryIds, undefined);
  assert.equal(codeOnly.theoryVersion, undefined);
  assert.equal(codeOnly.problemPoints, 5);
  // Every chapter now has theory questions, and new specs record the bank version.
  const l5 = generateExamSpec({ chapters: ['L5'], problemCount: 2, questionCount: 5, proctored: true, seed: 3 });
  assert.equal(l5.theoryIds?.length, 5);
  assert.equal(l5.theoryVersion, THEORY_VERSION);
});

test('theory answers are scored, broken down by chapter, saved, sealed and kept in history', () => {
  const store = memoryStore();
  const spec = generateExamSpec({ chapters: ['L8', 'L9'], problemCount: 0, questionCount: 4, proctored: true, seed: 11 });
  const exam = resolveExam(spec)!;
  const [q1, q2, q3] = exam.questions;
  const session = { ...createSession(spec, 1000), answers: { [q1.id]: q1.answer, [q2.id]: q2.answer, [q3.id]: (q3.answer + 1) % 4 } };
  assert.equal(theoryScore(exam, session), 5);
  assert.equal(totalScore(exam, session), 5);
  const rows = chapterBreakdown(exam, session);
  assert.equal(rows.reduce((s, r) => s + r.max, 0), 10);
  assert.equal(rows.reduce((s, r) => s + r.got, 0), 5);

  saveSession(session, store);
  const loaded = loadSession(store)!;
  assert.deepEqual(loaded.answers, session.answers);
  assert.deepEqual(loaded.spec.theoryIds, spec.theoryIds);
  assert.equal(loaded.tampered, undefined);

  // Changing an answer outside the app breaks the seal.
  const raw = JSON.parse(store.getItem(EXAM_SESSION_KEY)!);
  raw.answers[q3.id] = q3.answer;
  store.setItem(EXAM_SESSION_KEY, JSON.stringify(raw));
  assert.equal(loadSession(store)!.tampered, true);

  const entry = historyEntry(exam, { ...session, submittedAt: 5000 }, examTotalPoints(exam));
  recordHistory(entry, store);
  const [back] = loadHistory(store);
  assert.deepEqual(back.answers, session.answers);
  assert.equal(back.score, 5);
  assert.equal(back.unverified, undefined);
});

test('stored specs keep theory; invalid answers are dropped; very old multiple choice is still discarded', () => {
  const spec = normalizeSpec({ id: 'x', title: 't', durationMinutes: 10, problemIds: [], theoryIds: ['T8-01', 'T8-03', 3], theoryPoints: 5 });
  assert.deepEqual(spec?.theoryIds, ['T8-01', 'T8-03']);
  assert.equal(normalizeSpec({ id: 'x', title: 't', durationMinutes: 10, problemIds: [] }), null);
  const legacy = normalizeSpec({ id: 'y', title: 't', durationMinutes: 10, problemIds: ['A-P1'], questionIds: ['q1'], theoryIds: ['T8-01'] });
  assert.equal(legacy?.theoryIds, undefined);

  const store = memoryStore();
  const s = createSession(spec!, 1000);
  saveSession({ ...s, answers: { 'T8-01': 7, 'T8-02': 1, 'T8-03': 2, 'X': 1.5 } }, store);
  assert.deepEqual(loadSession(store)!.answers, { 'T8-03': 2 });
});

test('sessions and history saved with the version 1 bank are graded against the new option order', () => {
  // Bản 1: đáp án đúng luôn ở chỉ số 0 và đề không có theoryVersion.
  const v1 = { id: 'custom-1', title: 't', description: '', durationMinutes: 30, maxViolations: 3, proctored: false,
    problemIds: [], problemPoints: 0, theoryIds: ['T8-01', 'T8-02', 'T9-05'], theoryPoints: 10 / 3 };
  const store = memoryStore();
  const oldAnswers = { 'T8-01': 0, 'T8-02': 2, 'T9-05': 0 }; // đúng, sai, đúng
  saveSession({ ...createSession(v1, 1000), spec: v1, answers: oldAnswers }, store);
  const loaded = loadSession(store)!;
  assert.equal(loaded.tampered, undefined, 'the seal is checked on the stored data');
  assert.equal(loaded.spec.theoryVersion, THEORY_VERSION);
  assert.equal(loaded.answers!['T8-01'], THEORY_MAP.get('T8-01')!.answer);
  assert.equal(loaded.answers!['T9-05'], THEORY_MAP.get('T9-05')!.answer);
  assert.equal(loaded.answers!['T8-02'], LEGACY_OPTION_ORDER['T8-02'][2]);
  assert.notEqual(loaded.answers!['T8-02'], THEORY_MAP.get('T8-02')!.answer);
  const exam = resolveExam(loaded.spec)!;
  assert.equal(totalScore(exam, loaded), roundPoints(20 / 3));

  // Saved again, it is not converted a second time.
  saveSession(loaded, store);
  assert.deepEqual(loadSession(store)!.answers, loaded.answers);

  const hist = memoryStore();
  recordHistory({ id: 'custom-1@1000', at: 2000, title: 't', proctored: false, score: 20 / 3, max: 10, durationMs: 1000, byChapter: [], spec: v1, answers: oldAnswers }, hist);
  const [entry] = loadHistory(hist);
  assert.equal(entry.unverified, undefined);
  assert.deepEqual(entry.answers, loaded.answers);
  assert.equal(entry.spec.theoryVersion, THEORY_VERSION);
});

test('every version 1 question has a complete option mapping', () => {
  for (const [id, order] of Object.entries(LEGACY_OPTION_ORDER)) {
    const q = THEORY_MAP.get(id)!;
    assert.ok(q, `${id} still exists`);
    assert.deepEqual([...order].sort(), [0, 1, 2, 3], `${id}: a permutation`);
    assert.equal(order[0], q.answer, `${id}: the old correct option maps to the new answer`);
  }
  assert.equal(Object.keys(LEGACY_OPTION_ORDER).length, 49);
});

