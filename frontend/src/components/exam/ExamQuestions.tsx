import { useState } from 'react';
import { LoaderCircle, Play } from 'lucide-react';
import { CodeEditor } from '../CodeEditor';
import { DifficultyBadge } from '../DifficultyBadge';
import { chapterTitle, difficultyLabel, optionOrder } from '../../data/exams';
import type { CodeProblem, TheoryItem } from '../../data/exams';
import { LANGUAGES, isStarterCode, languageInfo } from '../../data/languages';
import type { ExamLanguage } from '../../data/languages';
import { JudgeUnsupported, executeCode, judgeCode } from '../../engine/api';
import { formatPoints, outputsMatch } from '../../engine/examGrading';
import type { ThemeMode } from '../../engine/types';
import { FlagButton } from './ExamParts';

/** Trang lý thuyết: mọi câu trắc nghiệm trên một trang; thứ tự lựa chọn xáo theo phiên thi. */
export function TheoryView({ questions, seed, answers, onAnswer, flags, onToggleFlag }: {
  questions: TheoryItem[]; seed: number; answers: Record<string, number>; onAnswer: (q: TheoryItem, option: number) => void;
  flags: Set<string>; onToggleFlag: (id: string) => void;
}) {
  return (
    <div className="max-w-3xl mx-auto p-4 md:p-6 flex flex-col gap-4 text-sm select-none" aria-label="Phần lý thuyết">
      <p className="text-[var(--text-secondary)]">Phần lý thuyết: {questions.length} câu trắc nghiệm, mỗi câu chọn 1 đáp án đúng, {formatPoints(questions[0]?.points ?? 0)} điểm/câu. Không trừ điểm câu sai.</p>
      {questions.map((q, i) => (
        <fieldset key={q.id} id={`theory-${q.id}`} className="rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] p-4 flex flex-col gap-3 scroll-mt-4">
          <legend className="sr-only">Câu {i + 1} · {q.chapter} {chapterTitle(q.chapter)} · {difficultyLabel(q.difficulty)}</legend>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex flex-wrap items-center gap-1.5 text-[var(--text-secondary)]" aria-hidden="true">
              <DifficultyBadge level={q.difficulty} /> Câu {i + 1} · {q.chapter} {chapterTitle(q.chapter)}
            </span>
            <FlagButton flagged={flags.has(q.id)} onToggle={() => onToggleFlag(q.id)} />
          </div>
          <p id={`theory-prompt-${q.id}`} className="font-medium whitespace-pre-wrap">{q.prompt}</p>
          {q.code && <pre className="rounded bg-[var(--bg-secondary)] border border-[var(--border)] p-3 font-mono text-xs whitespace-pre overflow-x-auto">{q.code}</pre>}
          <div className="flex flex-col gap-1.5" role="radiogroup" aria-label={`Câu ${i + 1}`} aria-describedby={`theory-prompt-${q.id}`}>
            {optionOrder(seed, q.id, q.options.length).map((k, pos) => {
              const on = answers[q.id] === k;
              return (
                <label key={k} className={`flex items-start gap-2 px-3 py-2 rounded border cursor-pointer ${on ? 'border-[var(--accent)] bg-[var(--accent)]/10' : 'border-[var(--border)] hover:bg-[var(--bg-secondary)]'}`}>
                  <input type="radio" name={`theory-${q.id}`} checked={on} onChange={() => onAnswer(q, k)} className="mt-0.5 accent-[var(--accent)]" />
                  <span><strong className="mr-1">{String.fromCharCode(65 + pos)}.</strong>{q.options[k]}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

export function ProblemView({ problem, index, code, onChange, theme, flagged, onToggleFlag, editorRevision, language, onLanguageChange }: {
  problem: CodeProblem; index: number; code: string; onChange: (code: string) => void; theme: ThemeMode;
  flagged: boolean; onToggleFlag: () => void; editorRevision: number;
  language: ExamLanguage; onLanguageChange: (language: ExamLanguage) => void;
}) {
  const info = languageInfo(language);
  // Ngôn ngữ đang chờ xác nhận (đã viết code nên đổi sẽ mất code). Không dùng window.confirm: hộp thoại
  // của trình duyệt làm mất focus và bị tính là vi phạm khi thi có giám sát.
  const [pendingLanguage, setPendingLanguage] = useState<ExamLanguage | null>(null);
  const pickLanguage = (next: ExamLanguage) => {
    if (next === language) return;
    if (isStarterCode(code)) { setPendingLanguage(null); setRunResults([]); onLanguageChange(next); }
    else setPendingLanguage(next);
  };
  const samples = problem.tests.filter(t => !t.hidden);
  const [running, setRunning] = useState(false);
  const [runResults, setRunResults] = useState<{ title: string; input: string; expected?: string; actual: string; ok?: boolean; error?: string }[]>([]);
  const [customInput, setCustomInput] = useState(samples[0]?.input ?? '');

  const runSamples = async () => {
    setRunning(true);
    try {
      const res = await judgeCode(code, samples.map(t => ({ stdin: t.input, expected: t.output })), {
        language,
        maxAttempts: 2,
        onWait: (seconds, reason) => setRunResults([{ title: 'Đang chờ máy chủ', input: '', actual: '', error: seconds > 0 ? `${reason}, tự thử lại sau ${seconds} giây…` : `${reason}…` }]),
      });
      setRunResults(res.status === 'compile_error'
        ? [{ title: 'Lỗi biên dịch', input: '', actual: '', ok: false, error: res.error ?? 'Lỗi biên dịch.' }]
        : res.tests.map((r, i) => ({
          title: `Ví dụ ${i + 1}`, input: samples[i].input, expected: samples[i].output, actual: r.stdout, ok: r.verdict === 'accepted',
          error: r.verdict === 'time_limit_exceeded' ? 'Chương trình chạy quá thời gian.' : r.verdict === 'runtime_error' ? r.stderr || 'Lỗi khi chạy' : undefined,
        })));
    } catch (err) {
      if (err instanceof JudgeUnsupported && language === 'cpp') await runSamplesOneByOne();
      else setRunResults([{ title: 'Không chạy được', input: '', actual: '', ok: false, error: err instanceof Error ? err.message : String(err) }]);
    }
    setRunning(false);
  };

  const runSamplesOneByOne = async () => {
    const out: typeof runResults = [];
    for (let i = 0; i < samples.length; i++) {
      const t = samples[i];
      try {
        const res = await executeCode(code, t.input, 'run', 'gnu++17');
        const error = res.compilationError || (!res.success ? res.runtimeError || res.stderr || 'Lỗi khi chạy' : undefined);
        out.push({ title: `Ví dụ ${i + 1}`, input: t.input, expected: t.output, actual: res.stdout || '', ok: !error && outputsMatch(res.stdout || '', t.output), error });
        if (res.compilationError) break;
      } catch (err) {
        out.push({ title: `Ví dụ ${i + 1}`, input: t.input, expected: t.output, actual: '', ok: false, error: err instanceof Error ? err.message : String(err) });
        break;
      }
    }
    setRunResults(out);
  };

  const runCustom = async () => {
    setRunning(true);
    const title = 'Input tự nhập';
    try {
      // /v1/judge không kèm expected chỉ chạy và trả output (verdict "finished"), cho mọi ngôn ngữ.
      const res = await judgeCode(code, [{ stdin: customInput }], { language, maxAttempts: 2 });
      const r = res.tests[0];
      setRunResults([res.status === 'compile_error' || !r
        ? { title, input: customInput, actual: '', error: res.error ?? 'Lỗi biên dịch.' }
        : { title, input: customInput, actual: r.stdout,
          error: r.verdict === 'time_limit_exceeded' ? 'Chương trình chạy quá thời gian.' : r.verdict === 'runtime_error' ? r.stderr || 'Lỗi khi chạy' : undefined }]);
    } catch (err) {
      if (err instanceof JudgeUnsupported && language === 'cpp') {
        try {
          const res = await executeCode(code, customInput, 'run', 'gnu++17');
          const error = res.compilationError || (!res.success ? res.runtimeError || res.stderr || 'Lỗi khi chạy' : undefined);
          setRunResults([{ title, input: customInput, actual: res.stdout || '', error }]);
        } catch (inner) {
          setRunResults([{ title, input: customInput, actual: '', error: inner instanceof Error ? inner.message : String(inner) }]);
        }
      } else {
        setRunResults([{ title, input: customInput, actual: '', error: err instanceof Error ? err.message : String(err) }]);
      }
    }
    setRunning(false);
  };

  return (
    <div className="h-full flex flex-col lg:flex-row min-h-0">
      <section className="lg:w-[42%] shrink-0 overflow-auto p-4 md:p-6 flex flex-col gap-3 text-sm border-b lg:border-b-0 lg:border-r border-[var(--border)] select-none">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[var(--text-secondary)] flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <DifficultyBadge level={problem.difficulty} />
            <span>Bài {index + 1} · {formatPoints(problem.points)} điểm · {problem.tests.length} test (có test ẩn) · {problem.chapter} {chapterTitle(problem.chapter)}</span>
          </p>
          <FlagButton flagged={flagged} onToggle={onToggleFlag} />
        </div>
        <h3 className="text-lg font-semibold">{problem.title}</h3>
        <p className="whitespace-pre-wrap">{problem.statement}</p>
        <p><strong>Input:</strong> {problem.inputFormat}</p>
        <p><strong>Output:</strong> {problem.outputFormat}</p>
        <p><strong>Ràng buộc:</strong> {problem.constraints}</p>
        {samples.map((t, i) => (
          <div key={i} className="grid grid-cols-2 gap-2">
            <div><p className="text-xs font-semibold mb-1">Ví dụ {i + 1} — Input</p><pre className="rounded bg-[var(--bg-secondary)] border border-[var(--border)] p-2 font-mono text-xs whitespace-pre-wrap">{t.input}</pre></div>
            <div><p className="text-xs font-semibold mb-1">Output</p><pre className="rounded bg-[var(--bg-secondary)] border border-[var(--border)] p-2 font-mono text-xs whitespace-pre-wrap">{t.output}</pre></div>
          </div>
        ))}
      </section>
      <section className="flex-1 min-h-0 flex flex-col">
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-[var(--border)] bg-[var(--bg-panel)] text-xs">
          <label className="flex items-center gap-2 font-semibold">
            Ngôn ngữ
            <select aria-label="Ngôn ngữ lập trình" value={pendingLanguage ?? language} onChange={e => pickLanguage(e.target.value as ExamLanguage)} disabled={running}
              className="px-2 py-1 rounded border border-[var(--border)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-normal">
              {LANGUAGES.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}
            </select>
          </label>
          {info.hint && !pendingLanguage && <span className="text-[var(--text-secondary)]">{info.hint}</span>}
          {pendingLanguage && (
            <span role="alert" className="flex flex-wrap items-center gap-2 text-orange-500">
              Đổi sang {languageInfo(pendingLanguage).label} sẽ thay code hiện tại bằng khung mẫu.
              <button onClick={() => { onLanguageChange(pendingLanguage); setPendingLanguage(null); setRunResults([]); }} className="px-2 py-0.5 rounded bg-orange-500 text-white">Đổi</button>
              <button onClick={() => setPendingLanguage(null)} className="px-2 py-0.5 rounded border border-[var(--border)] text-[var(--text-primary)]">Giữ code</button>
            </span>
          )}
        </div>
        <div className="flex-1 min-h-[300px]">
          <CodeEditor key={editorRevision} code={code} onChange={onChange} theme={theme} language={info.monaco} />
        </div>
        <div className="border-t border-[var(--border)] bg-[var(--bg-panel)] p-3 flex flex-col gap-2 max-h-[45%] overflow-auto text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={runSamples} disabled={running} className="flex items-center gap-1 px-3 py-1.5 rounded bg-[var(--accent)] text-white disabled:opacity-50">
              {running ? <LoaderCircle size={14} className="animate-spin" /> : <Play size={14} />} Chạy test ví dụ
            </button>
            <button onClick={runCustom} disabled={running} className="px-3 py-1.5 rounded border border-[var(--border)] disabled:opacity-50">Chạy với input tự nhập</button>
            <span className="text-xs text-[var(--text-secondary)]">Test ẩn chỉ chấm khi nộp bài.</span>
          </div>
          <textarea aria-label="Input tự nhập" value={customInput} onChange={e => setCustomInput(e.target.value)} rows={3}
            className="w-full font-mono text-xs bg-[var(--bg-primary)] border border-[var(--border)] rounded p-2" />
          {runResults.map((r, i) => (
            <div key={i} className={`rounded border p-2 ${r.ok === true ? 'border-green-500/40' : r.ok === false ? 'border-red-500/40' : 'border-[var(--border)]'}`}>
              <p className="font-semibold text-xs">{r.title}{r.ok === true ? ' — Đúng' : r.ok === false ? ' — Chưa đúng' : ''}</p>
              {r.error && <pre className="text-xs text-red-500 whitespace-pre-wrap break-words">{r.error}</pre>}
              <p className="text-xs mt-1">Output của bạn:</p>
              <pre className="font-mono text-xs whitespace-pre-wrap">{r.actual || '(trống)'}</pre>
              {r.expected !== undefined && <><p className="text-xs mt-1">Output mong đợi:</p><pre className="font-mono text-xs whitespace-pre-wrap">{r.expected}</pre></>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
