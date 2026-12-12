// Chế độ "Làm bài thi" (bài lập trình + phần lý thuyết trắc nghiệm): kiểu dữ liệu, danh sách chương, độ khó,
// đề có sẵn và trình tạo đề theo chương và độ khó. Nội dung bài nằm trong examBank.ts, câu lý thuyết trong theoryBank.ts.
import { PROBLEM_BANK } from './examBank.ts';
import { starterFor } from './languages.ts';
import { THEORY_BANK, THEORY_MAP, THEORY_VERSION } from './theoryBank.ts';
import type { TheoryQuestion } from './theoryBank.ts';

export interface ExamChapter {
  id: string;
  title: string;
  /** true: chương mở rộng, không có trong bài giảng. */
  extra?: boolean;
}

/** L1–L9 khớp với bài giảng (cùng mã chương với ngân hàng bài tập); MR1–MR3 là phần mở rộng. */
export const EXAM_CHAPTERS: ExamChapter[] = [
  { id: 'L1', title: 'Giới thiệu & độ phức tạp' },
  { id: 'L2', title: 'Đệ quy & quay lui' },
  { id: 'L3.1', title: 'Quy hoạch động' },
  { id: 'L3.2', title: 'Tham lam' },
  { id: 'L4', title: 'Danh sách liên kết' },
  { id: 'L5', title: 'Stack & Queue' },
  { id: 'L6', title: 'Cây' },
  { id: 'L7', title: 'Sắp xếp cơ bản' },
  { id: 'L8', title: 'Merge Sort & Quick Sort' },
  { id: 'L9', title: 'Tìm kiếm & bảng băm' },
  { id: 'MR1', title: 'Xâu ký tự', extra: true },
  { id: 'MR2', title: 'Heap & hàng đợi ưu tiên', extra: true },
  { id: 'MR3', title: 'Đồ thị', extra: true },
];

export const LECTURE_CHAPTER_IDS = EXAM_CHAPTERS.filter(c => !c.extra).map(c => c.id);
export const EXTRA_CHAPTER_IDS = EXAM_CHAPTERS.filter(c => c.extra).map(c => c.id);

export type Difficulty = 'easy' | 'medium' | 'hard';

export const DIFFICULTIES: { id: Difficulty; label: string }[] = [
  { id: 'easy', label: 'Dễ' },
  { id: 'medium', label: 'Trung bình' },
  { id: 'hard', label: 'Khó' },
];

export function difficultyLabel(d: Difficulty): string {
  return DIFFICULTIES.find(x => x.id === d)?.label ?? d;
}

export function isDifficulty(v: unknown): v is Difficulty {
  return v === 'easy' || v === 'medium' || v === 'hard';
}

export function chapterTitle(id: string): string {
  return EXAM_CHAPTERS.find(c => c.id === id)?.title ?? id;
}

export function chapterRank(id: string): number {
  const i = EXAM_CHAPTERS.findIndex(c => c.id === id);
  return i < 0 ? EXAM_CHAPTERS.length : i;
}

export interface ExamTestCase {
  input: string;
  output: string;
  hidden: boolean; // true: không hiển thị trong đề, chỉ dùng khi chấm
}

export interface BankProblem {
  id: string;
  chapter: string;
  difficulty: Difficulty;
  title: string;
  statement: string;
  inputFormat: string;
  outputFormat: string;
  constraints: string;
  tests: ExamTestCase[];
}

export interface CodeProblem extends BankProblem {
  points: number;
  starterCode: string;
}

/** Mô tả một đề (lưu trong phiên thi) — chỉ chứa id bài, nội dung được tra từ ngân hàng. */
export interface ExamSpec {
  id: string;
  title: string;
  description: string;
  durationMinutes: number;
  maxViolations: number;
  /** true: thi có giám sát (toàn màn hình, tính vi phạm). false: luyện tập. */
  proctored: boolean;
  problemIds: string[];
  problemPoints: number; // điểm mỗi bài
  /** Câu lý thuyết (trắc nghiệm). Không đặt tên questionIds: tên đó dành cho đề của bản rất cũ. */
  theoryIds?: string[];
  theoryPoints?: number; // điểm mỗi câu lý thuyết
  /** Phiên bản thứ tự lựa chọn của ngân hàng lý thuyết lúc tạo đề (không có: bản 1). Xem THEORY_VERSION. */
  theoryVersion?: number;
}

export interface TheoryItem extends TheoryQuestion {
  points: number;
}

export interface Exam {
  id: string;
  title: string;
  description: string;
  durationMinutes: number;
  maxViolations: number;
  proctored: boolean;
  chapters: string[];
  problems: CodeProblem[];
  questions: TheoryItem[];
}

/** Khung mẫu C++ (ngôn ngữ mặc định); khung của các ngôn ngữ khác nằm trong languages.ts. */
export const STARTER = starterFor('cpp');

const PROBLEM_MAP = new Map(PROBLEM_BANK.map(p => [p.id, p]));

export const PRESET_SPECS: ExamSpec[] = [
  {
    id: 'exam-a',
    title: 'Đề A — Kiểm tra giữa kỳ CTDL & GT',
    description: '3 bài lập trình: đệ quy, ngăn xếp, danh sách liên kết.',
    durationMinutes: 60,
    maxViolations: 3,
    proctored: true,
    problemIds: ['A-P1', 'A-P2', 'A-P3'],
    problemPoints: 10 / 3,
  },
  {
    id: 'exam-b',
    title: 'Đề B — Kiểm tra cuối kỳ (nâng cao)',
    description: '3 bài lập trình: quy hoạch động, tìm kiếm nhị phân, duyệt đồ thị trên lưới.',
    durationMinutes: 75,
    maxViolations: 3,
    proctored: true,
    problemIds: ['B-P1', 'B-P2', 'B-P3'],
    problemPoints: 10 / 3,
  },
];

/** Dựng đề hoàn chỉnh từ spec. Bỏ qua id không còn trong ngân hàng; null nếu đề rỗng (không bài, không câu). */
export function resolveExam(spec: ExamSpec): Exam | null {
  const problems: CodeProblem[] = spec.problemIds.flatMap(id => {
    const p = PROBLEM_MAP.get(id);
    return p ? [{ ...p, points: spec.problemPoints, starterCode: STARTER }] : [];
  });
  const questions: TheoryItem[] = (spec.theoryIds ?? []).flatMap(id => {
    const q = THEORY_MAP.get(id);
    return q ? [{ ...q, points: spec.theoryPoints ?? 0 }] : [];
  });
  if (!problems.length && !questions.length) return null;
  const chapters = [...new Set([...questions.map(q => q.chapter), ...problems.map(p => p.chapter)])].sort((a, b) => chapterRank(a) - chapterRank(b));
  return {
    id: spec.id, title: spec.title, description: spec.description, durationMinutes: spec.durationMinutes,
    maxViolations: spec.maxViolations, proctored: spec.proctored, chapters, problems, questions,
  };
}

export const PRESET_EXAMS: Exam[] = PRESET_SPECS.map(spec => resolveExam(spec)).filter((e): e is Exam => !!e);

export function roundPoints(n: number): number {
  return Math.round(n * 100) / 100;
}

export function examTotalPoints(exam: Exam): number {
  return roundPoints(exam.problems.reduce((sum, p) => sum + p.points, 0) + exam.questions.reduce((sum, q) => sum + q.points, 0));
}

/** Thang 10 khi đề có cả hai phần: lý thuyết 4 điểm, lập trình 6 điểm. Chỉ một phần thì phần đó 10 điểm. */
export const THEORY_SHARE = 4;

export function splitPoints(problemCount: number, questionCount: number): { problemPoints: number; theoryPoints: number } {
  const theoryTotal = questionCount > 0 ? (problemCount > 0 ? THEORY_SHARE : 10) : 0;
  return {
    problemPoints: problemCount > 0 ? (10 - theoryTotal) / problemCount : 0,
    theoryPoints: questionCount > 0 ? theoryTotal / questionCount : 0,
  };
}

/** Thứ tự hiển thị 4 lựa chọn của một câu: xáo cố định theo phiên (seed) và câu, không cần lưu thêm. */
export function optionOrder(seed: number, questionId: string, size = 4): number[] {
  let h = seed >>> 0;
  for (let i = 0; i < questionId.length; i++) h = Math.imul(h ^ questionId.charCodeAt(i), 0x01000193) >>> 0;
  return shuffled([...Array(size).keys()], seededRandom(h));
}

// ---------------- Trình tạo đề ----------------

/** Bài thuộc các chương đã chọn; difficulties rỗng hoặc không truyền nghĩa là mọi độ khó. */
function matching(chapters: string[], difficulties?: Difficulty[]): BankProblem[] {
  const set = new Set(chapters);
  const levels = difficulties && difficulties.length ? new Set(difficulties) : null;
  return PROBLEM_BANK.filter(p => set.has(p.chapter) && (!levels || levels.has(p.difficulty)));
}

export function availableProblems(chapters: string[], difficulties?: Difficulty[]): number {
  return matching(chapters, difficulties).length;
}

function matchingQuestions(chapters: string[], difficulties?: Difficulty[]): TheoryQuestion[] {
  const set = new Set(chapters);
  const levels = difficulties && difficulties.length ? new Set(difficulties) : null;
  return THEORY_BANK.filter(q => set.has(q.chapter) && (!levels || levels.has(q.difficulty)));
}

export function availableQuestions(chapters: string[], difficulties?: Difficulty[]): number {
  return matchingQuestions(chapters, difficulties).length;
}

/** Thời gian gợi ý: 20 phút/bài lập trình + 1,5 phút/câu lý thuyết, tối thiểu 15 phút. */
export function suggestDuration(problemCount: number, questionCount = 0): number {
  return Math.max(15, problemCount * 20 + Math.ceil(questionCount * 1.5));
}

/** PRNG có seed (mulberry32) để đề tạo ra tái lập được trong test. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: T[], rnd: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Lấy count mục, chia đều lần lượt qua các chương (chương hết thì nhường cho chương khác). */
function pickSpread<T extends { chapter: string }>(pool: T[], chapters: string[], count: number, rnd: () => number): T[] {
  const groups = shuffled(chapters, rnd).map(ch => shuffled(pool.filter(p => p.chapter === ch), rnd)).filter(g => g.length > 0);
  const out: T[] = [];
  while (out.length < count && groups.some(g => g.length > 0)) {
    for (const g of groups) {
      if (out.length >= count) break;
      const x = g.shift();
      if (x) out.push(x);
    }
  }
  return out.sort((a, b) => chapterRank(a.chapter) - chapterRank(b.chapter));
}

export interface GenerateOptions {
  chapters: string[];
  /** Rỗng hoặc không truyền: mọi độ khó. */
  difficulties?: Difficulty[];
  problemCount: number;
  /** Số câu lý thuyết (mặc định 0). */
  questionCount?: number;
  durationMinutes?: number;
  proctored: boolean;
  maxViolations?: number;
  seed?: number;
}

export function generateExamSpec(opts: GenerateOptions): ExamSpec {
  const seed = opts.seed ?? Math.floor(Math.random() * 2 ** 31);
  const rnd = seededRandom(seed);
  const chapters = [...new Set(opts.chapters)].filter(ch => EXAM_CHAPTERS.some(c => c.id === ch))
    .sort((a, b) => chapterRank(a) - chapterRank(b));
  const levels = DIFFICULTIES.map(d => d.id).filter(d => opts.difficulties?.includes(d));
  const problems = pickSpread(matching(chapters, levels), chapters, Math.max(0, Math.floor(opts.problemCount)), rnd);
  const questions = pickSpread(matchingQuestions(chapters, levels), chapters, Math.max(0, Math.floor(opts.questionCount ?? 0)), rnd);
  const { problemPoints, theoryPoints } = splitPoints(problems.length, questions.length);
  const parts = [
    ...(questions.length ? [`${questions.length} câu lý thuyết`] : []),
    ...(problems.length ? [`${problems.length} bài lập trình`] : []),
  ];
  const scope = chapters.length === EXAM_CHAPTERS.length ? 'tổng hợp'
    : chapters.join(',') === LECTURE_CHAPTER_IDS.join(',') ? 'tổng hợp L1–L9'
      : chapters.join(', ');
  // Chỉ ghi độ khó vào tên đề khi có lọc (chọn cả ba cũng như không lọc).
  const level = levels.length > 0 && levels.length < DIFFICULTIES.length ? ` · ${levels.map(difficultyLabel).join(', ')}` : '';
  return {
    id: `custom-${seed}`,
    title: `${opts.proctored ? 'Đề thi' : 'Luyện tập'} — ${scope}${level}`,
    description: `${parts.join(' + ') || '0 bài'} · ${chapters.map(chapterTitle).join(', ')}`,
    durationMinutes: Math.max(1, Math.round(opts.durationMinutes ?? suggestDuration(problems.length, questions.length))),
    maxViolations: opts.maxViolations ?? 3,
    proctored: opts.proctored,
    problemIds: problems.map(p => p.id),
    problemPoints,
    ...(questions.length ? { theoryIds: questions.map(q => q.id), theoryPoints, theoryVersion: THEORY_VERSION } : {}),
  };
}

/** Đề luyện tập (không giám sát) gồm đúng các bài được chọn, dùng khi mở link #bai=… từ Lộ trình học. Bỏ id lạ; null nếu không còn bài nào. */
export function practiceSpec(ids: string[]): ExamSpec | null {
  const valid = [...new Set(ids)].filter(id => PROBLEM_MAP.has(id));
  if (!valid.length) return null;
  const first = PROBLEM_MAP.get(valid[0])!;
  return {
    id: `practice-${valid.join('_')}`,
    title: valid.length === 1 ? `Luyện tập — ${first.title}` : `Luyện tập — ${valid.length} bài`,
    description: `${valid.length} bài lập trình · mở từ Lộ trình học`,
    durationMinutes: suggestDuration(valid.length),
    maxViolations: 3,
    proctored: false,
    problemIds: valid,
    problemPoints: 10 / valid.length,
  };
}
