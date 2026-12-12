import { PRESET_SPECS, chapterRank, resolveExam, roundPoints } from '../data/exams.ts';
import type { CodeProblem, Exam, ExamSpec, TheoryItem } from '../data/exams.ts';
import { DEFAULT_LANGUAGE, isExamLanguage } from '../data/languages.ts';
import { LEGACY_OPTION_ORDER, THEORY_VERSION } from '../data/theoryBank.ts';
import type { ExamLanguage } from '../data/languages.ts';
import { EXAM_SESSION_KEY } from './examSession.ts';
import { hasValidSeal, withSeal } from './proctoring.ts';

export type TestVerdict = 'AC' | 'WA' | 'TLE' | 'CE' | 'RE' | 'ERR';

export interface ProblemResult {
  code: string; // code đã chấm, để biết có cần chấm lại không
  verdicts: TestVerdict[];
  score: number;
  message?: string;
  /** Ngôn ngữ đã chấm; không có = C++ (các lần chấm trước khi hỗ trợ nhiều ngôn ngữ). */
  language?: ExamLanguage;
}

export interface ExamSession {
  version: 3;
  spec: ExamSpec;
  startedAt: number;
  endsAt: number;
  codes: Record<string, string>;
  /** Ngôn ngữ đang dùng cho từng bài; bài không có trong đây dùng C++. */
  langs?: Record<string, ExamLanguage>;
  results: Record<string, ProblemResult>;
  /** Câu lý thuyết đã chọn: id câu → chỉ số lựa chọn trong options gốc (không phải thứ tự hiển thị). */
  answers?: Record<string, number>;
  violations: { at: number; reason: string }[];
  flags: string[]; // id bài được đánh dấu "xem lại"
  submittedAt?: number;
  submitReason?: 'manual' | 'timeout' | 'violations' | 'tampered';
  /** Dữ liệu đọc lại từ storage không khớp chữ ký (bị sửa ngoài ứng dụng). Giữ nguyên khi lưu lại. */
  tampered?: boolean;
  /** Số ms bù cho đồng hồ máy bị chỉnh lùi (xem ExamClock). */
  clockOffset?: number;
  /** Mốc giờ hiệu lực lớn nhất đã thấy, để phát hiện chỉnh lùi giờ trong lúc trang đóng. */
  lastSeenAt?: number;
}

export { EXAM_SESSION_KEY };
export const EXAM_HISTORY_KEY = 'codelens.exam-history.v1';
export const EXAM_HISTORY_LIMIT = 30;

/**
 * So sánh đầu ra kiểu chấm thi: bỏ khoảng trắng cuối dòng và dòng trống cuối.
 * Phải giống normalizeOutput trong backend/src/routes/judge.ts.
 */
export function normalizeOutput(text: string): string {
  return text.replace(/\r\n?/g, '\n').split('\n').map(line => line.replace(/\s+$/, '')).join('\n').replace(/\n+$/, '');
}

export function outputsMatch(actual: string, expected: string): boolean {
  return normalizeOutput(actual) === normalizeOutput(expected);
}

/** Điểm chính xác (không làm tròn) để tổng các bài vẫn đúng 10 khi chia lẻ, ví dụ 3 bài × 10/3. */
export function scoreProblem(problem: CodeProblem, verdicts: TestVerdict[]): number {
  const passed = verdicts.filter(v => v === 'AC').length;
  return problem.points * passed / problem.tests.length;
}

type Graded = Pick<ExamSession, 'results' | 'codes' | 'langs' | 'answers'>;

export function questionScore(q: TheoryItem, session: Pick<ExamSession, 'answers'>): number {
  return session.answers?.[q.id] === q.answer ? q.points : 0;
}

export function theoryScore(exam: Exam, session: Pick<ExamSession, 'answers'>): number {
  return exam.questions.reduce((sum, q) => sum + questionScore(q, session), 0);
}

export function problemLanguage(session: Pick<ExamSession, 'langs'>, problemId: string): ExamLanguage {
  return session.langs?.[problemId] ?? DEFAULT_LANGUAGE;
}

/** Kết quả chấm ứng với đúng code và ngôn ngữ hiện tại của bài. */
export function resultIsFresh(r: ProblemResult | undefined, code: string, language: ExamLanguage): r is ProblemResult {
  return !!r && r.code === code && (r.language ?? DEFAULT_LANGUAGE) === language;
}

/** Điểm một bài chỉ tính khi kết quả chấm ứng với đúng code (và ngôn ngữ) hiện tại. */
export function problemScore(p: CodeProblem, session: Graded): number {
  const r = session.results[p.id];
  return resultIsFresh(r, session.codes[p.id] ?? p.starterCode, problemLanguage(session, p.id)) ? r.score : 0;
}

export function totalScore(exam: Exam, session: Graded): number {
  return roundPoints(exam.problems.reduce((sum, p) => sum + problemScore(p, session), 0) + theoryScore(exam, session));
}

export interface ChapterScore {
  chapter: string;
  got: number;
  max: number;
}

export function chapterBreakdown(exam: Exam, session: Graded): ChapterScore[] {
  const map = new Map<string, ChapterScore>();
  for (const q of exam.questions) {
    const row = map.get(q.chapter) ?? { chapter: q.chapter, got: 0, max: 0 };
    row.got += questionScore(q, session);
    row.max += q.points;
    map.set(q.chapter, row);
  }
  for (const p of exam.problems) {
    const row = map.get(p.chapter) ?? { chapter: p.chapter, got: 0, max: 0 };
    row.got += problemScore(p, session);
    row.max += p.points;
    map.set(p.chapter, row);
  }
  // Giữ giá trị chính xác (làm tròn khi hiển thị) để cộng dồn qua nhiều lần thi không lệch.
  return [...map.values()].sort((a, b) => chapterRank(a.chapter) - chapterRank(b.chapter));
}

export function createSession(spec: ExamSpec, now = Date.now()): ExamSession {
  const exam = resolveExam(spec);
  return {
    version: 3, spec: spec.theoryIds?.length ? { ...spec, theoryVersion: THEORY_VERSION } : spec,
    startedAt: now, endsAt: now + spec.durationMinutes * 60_000,
    codes: Object.fromEntries((exam?.problems ?? []).map(p => [p.id, p.starterCode])),
    results: {}, violations: [], flags: [],
  };
}

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function storage(): KeyValueStore | null {
  try { return typeof window === 'undefined' ? null : window.localStorage; } catch { return null; }
}

/**
 * Kiểm tra và chuẩn hóa spec đọc từ storage. Đề của bản rất cũ có phần trắc nghiệm (questionIds, khác với
 * theoryIds hiện nay): bỏ trắc nghiệm và chia lại thang 10 cho các bài lập trình.
 */
export function normalizeSpec(raw: unknown): ExamSpec | null {
  const s = raw as Record<string, unknown> | null;
  if (!s || typeof s !== 'object' || typeof s.id !== 'string' || typeof s.title !== 'string' ||
    typeof s.durationMinutes !== 'number' || !Array.isArray(s.problemIds)) return null;
  const preset = PRESET_SPECS.find(p => p.id === s.id);
  if (preset) return preset;
  const problemIds = s.problemIds.filter((x): x is string => typeof x === 'string');
  const legacy = 'questionIds' in s;
  const theoryIds = !legacy && Array.isArray(s.theoryIds) ? s.theoryIds.filter((x): x is string => typeof x === 'string') : [];
  if (!problemIds.length && !theoryIds.length) return null;
  const theory = theoryIds.length && typeof s.theoryPoints === 'number'
    ? { theoryIds, theoryPoints: s.theoryPoints, ...(typeof s.theoryVersion === 'number' ? { theoryVersion: s.theoryVersion } : {}) }
    : {};
  return {
    id: s.id,
    title: s.title,
    description: typeof s.description === 'string' ? s.description : '',
    durationMinutes: s.durationMinutes,
    maxViolations: typeof s.maxViolations === 'number' ? s.maxViolations : 3,
    proctored: s.proctored !== false,
    problemIds,
    problemPoints: !legacy && typeof s.problemPoints === 'number' ? s.problemPoints : problemIds.length ? 10 / problemIds.length : 0,
    ...theory,
  };
}

/**
 * Đề lưu từ bản 1 của ngân hàng lý thuyết (đáp án đúng luôn ở chỉ số 0): đổi các lựa chọn đã lưu sang thứ tự hiện tại.
 * Gọi sau khi đã kiểm tra chữ ký trên dữ liệu gốc; lần lưu sau sẽ ký lại.
 */
export function upgradeTheory<T extends { spec: ExamSpec; answers?: Record<string, number> }>(value: T): T {
  if (!value.spec.theoryIds?.length || (value.spec.theoryVersion ?? 1) >= THEORY_VERSION) return value;
  const answers = value.answers && Object.fromEntries(Object.entries(value.answers).map(([id, k]) => [id, LEGACY_OPTION_ORDER[id]?.[k] ?? k]));
  return { ...value, spec: { ...value.spec, theoryVersion: THEORY_VERSION }, ...(answers ? { answers } : {}) };
}

export function loadSession(store = storage()): ExamSession | null {
  try {
    const raw = store?.getItem(EXAM_SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Record<string, unknown>;
    if (typeof s.endsAt !== 'number' || typeof s.startedAt !== 'number' || !s.codes || typeof s.codes !== 'object' ||
      !s.results || typeof s.results !== 'object' || !Array.isArray(s.violations)) return null;
    const spec = s.version === 1 && typeof s.examId === 'string'
      ? PRESET_SPECS.find(p => p.id === s.examId) ?? null // phiên của bản đầu tiên
      : normalizeSpec(s.spec);
    if (!spec || !resolveExam(spec)) return null;
    const session: ExamSession = {
      version: 3, spec, startedAt: s.startedAt, endsAt: s.endsAt,
      codes: s.codes as ExamSession['codes'],
      results: s.results as ExamSession['results'],
      violations: s.violations as ExamSession['violations'],
      flags: Array.isArray(s.flags) ? s.flags.filter((x): x is string => typeof x === 'string') : [],
    };
    const langs = languageRecord(s.langs);
    if (langs) session.langs = langs;
    // Chỉ nhận câu trả lời của câu lý thuyết trong đề (phiên của bản cũ dùng `answers` cho trắc nghiệm đã bỏ).
    const theory = new Set(spec.theoryIds ?? []);
    const answers = answerRecord(s.answers, id => theory.has(id));
    if (answers) session.answers = answers;
    if (typeof s.submittedAt === 'number') session.submittedAt = s.submittedAt;
    if (s.submitReason === 'manual' || s.submitReason === 'timeout' || s.submitReason === 'violations' || s.submitReason === 'tampered') session.submitReason = s.submitReason;
    if (typeof s.clockOffset === 'number' && s.clockOffset > 0) session.clockOffset = s.clockOffset;
    if (typeof s.lastSeenAt === 'number') session.lastSeenAt = s.lastSeenAt;
    // Chữ ký sai/thiếu, hoặc giờ kết thúc bị kéo dài quá thời lượng đề: đánh dấu và cắt về đúng thời lượng.
    const maxEnd = session.startedAt + spec.durationMinutes * 60_000;
    if (s.tampered === true || !hasValidSeal(s) || session.endsAt > maxEnd + 1000) session.tampered = true;
    if (session.endsAt > maxEnd) session.endsAt = maxEnd;
    return upgradeTheory(session);
  } catch { return null; }
}

export function saveSession(session: ExamSession, store = storage()): boolean {
  try { store?.setItem(EXAM_SESSION_KEY, JSON.stringify(withSeal(session))); return !!store; } catch { return false; }
}

export function clearSession(store = storage()): void {
  try { store?.removeItem(EXAM_SESSION_KEY); } catch { /* Storage may be blocked. */ }
}

// ---------------- Lịch sử làm bài ----------------

export interface ExamHistoryEntry {
  id: string; // `${spec.id}@${startedAt}`
  at: number; // thời điểm nộp
  title: string;
  proctored: boolean;
  score: number;
  max: number;
  durationMs: number;
  byChapter: ChapterScore[];
  spec: ExamSpec; // để "làm lại đề này"
  /** Code đã nộp và kết quả từng test, để xem lại (không có ở các lần làm trước khi có tính năng này). */
  codes?: Record<string, string>;
  verdicts?: Record<string, TestVerdict[]>;
  /** Ngôn ngữ của từng bài đã nộp (bài không có = C++). */
  langs?: Record<string, ExamLanguage>;
  /** Lựa chọn của từng câu lý thuyết (chỉ số trong options gốc). */
  answers?: Record<string, number>;
  /** Không xác minh được: phiên thi bị sửa, hoặc bản ghi thiếu/sai chữ ký (sửa tay, hay lưu từ bản cũ). */
  unverified?: boolean;
}

/** Giới hạn mỗi bài để lịch sử 30 lần làm vẫn vừa localStorage. */
export const HISTORY_CODE_LIMIT = 20_000;

export function historyEntry(exam: Exam, session: ExamSession, max: number): ExamHistoryEntry {
  const at = session.submittedAt ?? Date.now();
  return {
    id: `${session.spec.id}@${session.startedAt}`,
    at,
    title: exam.title,
    proctored: exam.proctored,
    score: totalScore(exam, session),
    max,
    durationMs: at - session.startedAt,
    byChapter: chapterBreakdown(exam, session),
    spec: session.spec,
    codes: Object.fromEntries(exam.problems.map(p => [p.id, (session.codes[p.id] ?? p.starterCode).slice(0, HISTORY_CODE_LIMIT)])),
    verdicts: Object.fromEntries(exam.problems.flatMap(p => {
      const r = session.results[p.id];
      return resultIsFresh(r, session.codes[p.id] ?? p.starterCode, problemLanguage(session, p.id)) ? [[p.id, r.verdicts]] : [];
    })),
    ...(languageRecord(session.langs) ? { langs: languageRecord(session.langs) } : {}),
    ...(answerRecord(session.answers) ? { answers: answerRecord(session.answers) } : {}),
    ...(session.tampered ? { unverified: true } : {}),
  };
}

export function loadHistory(store = storage()): ExamHistoryEntry[] {
  try {
    const raw = store?.getItem(EXAM_HISTORY_KEY);
    const list: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) return [];
    return list.flatMap((e: Partial<ExamHistoryEntry> | null) => {
      const spec = e && normalizeSpec(e.spec);
      if (!e || !spec || typeof e.id !== 'string' || typeof e.score !== 'number' || typeof e.at !== 'number' || !Array.isArray(e.byChapter)) return [];
      const entry: ExamHistoryEntry & { seal?: unknown } = { ...(e as ExamHistoryEntry), spec };
      delete entry.seal;
      if (e.unverified === true || !hasValidSeal(e)) entry.unverified = true; else delete entry.unverified;
      const codes = stringRecord(e.codes);
      const verdicts = verdictRecord(e.verdicts);
      if (codes) entry.codes = codes; else delete entry.codes;
      if (verdicts) entry.verdicts = verdicts; else delete entry.verdicts;
      const langs = languageRecord(e.langs);
      if (langs) entry.langs = langs; else delete entry.langs;
      const answers = answerRecord(e.answers);
      if (answers) entry.answers = answers; else delete entry.answers;
      return [upgradeTheory(entry)];
    });
  } catch { return []; }
}

const VERDICT_SET = new Set<TestVerdict>(['AC', 'WA', 'TLE', 'CE', 'RE', 'ERR']);

function stringRecord(value: unknown): Record<string, string> | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const entries = Object.entries(value as Record<string, unknown>).filter((kv): kv is [string, string] => typeof kv[1] === 'string');
  return Object.fromEntries(entries);
}

function languageRecord(value: unknown): Record<string, ExamLanguage> | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const entries = Object.entries(value as Record<string, unknown>).filter((kv): kv is [string, ExamLanguage] => isExamLanguage(kv[1]));
  return entries.length ? Object.fromEntries(entries) : undefined;
}

function answerRecord(value: unknown, keep: (id: string) => boolean = () => true): Record<string, number> | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter((kv): kv is [string, number] => keep(kv[0]) && Number.isInteger(kv[1]) && (kv[1] as number) >= 0 && (kv[1] as number) < 4);
  return entries.length ? Object.fromEntries(entries) : undefined;
}

function verdictRecord(value: unknown): Record<string, TestVerdict[]> | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter((kv): kv is [string, TestVerdict[]] => Array.isArray(kv[1]) && kv[1].every(v => VERDICT_SET.has(v as TestVerdict)));
  return Object.fromEntries(entries);
}

/** Thêm hoặc cập nhật (theo id) một lần làm bài; giữ tối đa EXAM_HISTORY_LIMIT lần gần nhất. */
export function recordHistory(entry: ExamHistoryEntry, store = storage()): ExamHistoryEntry[] {
  const list = [entry, ...loadHistory(store).filter(e => e.id !== entry.id)]
    .sort((a, b) => b.at - a.at)
    .slice(0, EXAM_HISTORY_LIMIT);
  // Bộ nhớ đầy: bỏ dần code của các lần làm cũ nhất (vẫn giữ điểm) rồi thử lại.
  for (let keep = list.length; keep >= 0; keep--) {
    const trimmed = list.map((e, i) => (i < keep ? e : { ...e, codes: undefined }));
    try { store?.setItem(EXAM_HISTORY_KEY, JSON.stringify(trimmed.map(e => withSeal(e)))); return trimmed; }
    catch { /* Storage may be blocked or full. */ }
  }
  return list;
}

export function clearHistory(store = storage()): void {
  try { store?.removeItem(EXAM_HISTORY_KEY); } catch { /* Storage may be blocked. */ }
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60), s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatPoints(n: number): string {
  return String(roundPoints(n)).replace('.', ',');
}
