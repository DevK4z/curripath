import { JudgeUnsupported, executeCode, judgeCode } from './api';
import type { JudgeVerdict } from './api';
import { outputsMatch, scoreProblem } from './examGrading';
import type { ProblemResult, TestVerdict } from './examGrading';
import { languageInfo } from '../data/languages';
import type { ExamLanguage } from '../data/languages';
import type { CodeProblem } from '../data/exams';

const FROM_JUDGE: Record<JudgeVerdict, TestVerdict> = {
  accepted: 'AC', wrong_answer: 'WA', time_limit_exceeded: 'TLE', runtime_error: 'RE', finished: 'WA',
};

// Backend chưa có /v1/judge: chạy từng test bằng /v1/runs như trước.
async function gradeOneByOne(problem: CodeProblem, code: string, onProgress?: (text: string) => void): Promise<ProblemResult> {
  const verdicts: TestVerdict[] = [];
  let message: string | undefined;
  for (let i = 0; i < problem.tests.length; i++) {
    const test = problem.tests[i];
    try {
      const res = await executeCode(code, test.input, 'run', 'gnu++17');
      if (!res.success && res.compilationError) {
        message = res.compilationError;
        while (verdicts.length < problem.tests.length) verdicts.push('CE');
        break;
      }
      if (res.timeLimitExceeded) verdicts.push('TLE');
      else if (!res.success) verdicts.push('RE');
      else verdicts.push(outputsMatch(res.stdout || '', test.output) ? 'AC' : 'WA');
    } catch (err) {
      message = err instanceof Error ? err.message : String(err);
      while (verdicts.length < problem.tests.length) verdicts.push('ERR');
      break;
    }
    onProgress?.(`${i + 1}/${problem.tests.length} test`);
  }
  return { code, verdicts, score: scoreProblem(problem, verdicts), message };
}

/** Chấm cả bài trong một request; tự chờ và thử lại khi máy chủ giới hạn, bận hoặc đang ngủ. */
export async function gradeProblem(problem: CodeProblem, code: string, language: ExamLanguage, onProgress?: (text: string) => void): Promise<ProblemResult> {
  const graded = await gradeWith(problem, code, language, onProgress);
  return { ...graded, language };
}

async function gradeWith(problem: CodeProblem, code: string, language: ExamLanguage, onProgress?: (text: string) => void): Promise<ProblemResult> {
  try {
    const res = await judgeCode(code, problem.tests.map(t => ({ stdin: t.input, expected: t.output })), {
      language,
      onWait: (seconds, reason) => onProgress?.(seconds > 0 ? `${reason}, tự thử lại sau ${seconds} giây…` : `${reason}…`),
    });
    if (res.status === 'compile_error') {
      const verdicts = problem.tests.map((): TestVerdict => 'CE');
      return { code, verdicts, score: 0, message: res.error ?? 'Lỗi biên dịch.' };
    }
    const verdicts = res.tests.map(t => FROM_JUDGE[t.verdict]);
    const firstError = res.tests.find(t => t.verdict === 'runtime_error' && t.stderr.trim());
    return { code, verdicts, score: scoreProblem(problem, verdicts), message: firstError?.stderr.trim() || undefined };
  } catch (err) {
    if (err instanceof JudgeUnsupported) {
      if (language === 'cpp') return gradeOneByOne(problem, code, onProgress);
      return { code, verdicts: problem.tests.map((): TestVerdict => 'ERR'), score: 0, message: `Backend chưa hỗ trợ chấm ${languageInfo(language).label}.` };
    }
    const verdicts = problem.tests.map((): TestVerdict => 'ERR');
    return { code, verdicts, score: 0, message: err instanceof Error ? err.message : String(err) };
  }
}
