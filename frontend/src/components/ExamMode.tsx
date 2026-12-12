import { useState } from 'react';
import { BookOpen, Clock, Flag, LoaderCircle, Maximize, Send, ShieldAlert, TriangleAlert } from 'lucide-react';
import { chapterTitle, difficultyLabel, resolveExam } from '../data/exams';
import type { CodeProblem, ExamSpec, TheoryItem } from '../data/exams';
import { isStarterCode, starterFor } from '../data/languages';
import type { ExamLanguage } from '../data/languages';
import { formatClock, problemLanguage } from '../engine/examGrading';
import type { ThemeMode } from '../engine/types';
import { sessionCode } from '../engine/proctoring';
import { useExamClock, useExamSession } from '../hooks/useExamSession';
import { examOpenElsewhere, useProctoring } from '../hooks/useProctoring';
import { leaveFullscreen } from '../engine/fullscreen';
import { ExamLobby } from './exam/ExamLobby';
import { Watermark } from './exam/ExamParts';
import { ProblemView, TheoryView } from './exam/ExamQuestions';
import { ResultsView } from './exam/ExamResults';

interface ExamModeProps {
  theme: ThemeMode;
  onExit: () => void;
  /** Đề soạn sẵn hiện ở phòng chờ (vd. mở từ link Lộ trình học); người học vẫn bấm Bắt đầu. */
  initialDraft?: ExamSpec | null;
}

export function ExamMode({ theme, onExit, initialDraft = null }: ExamModeProps) {
  const api = useExamSession();
  const { session, exam, running, lock, grading, history, confirmSubmit, setConfirmSubmit, update, submit, regrade, forgetHistory, sessionRef } = api;
  const proctoring = useProctoring(api);
  const { proctored, needFullscreen, warning, addViolation } = proctoring;
  const now = useExamClock(api, addViolation);
  const [startError, setStartError] = useState<string | null>(null);
  // Chỉ số bài lập trình đang mở; -1: trang lý thuyết (đề không có lý thuyết thì về bài 1).
  const [current, setCurrent] = useState(-1);
  const [editorRevision, setEditorRevision] = useState(0);

  const start = async (nextSpec: ExamSpec) => {
    setStartError(null);
    if (!resolveExam(nextSpec)) {
      setStartError('Đề này không còn bài nào trong ngân hàng.');
      return;
    }
    const obstacle = await proctoring.prepare(nextSpec);
    if (obstacle) { setStartError(obstacle); return; }
    if (await examOpenElsewhere()) {
      await leaveFullscreen();
      setStartError('Đang có một bài thi chạy ở tab khác. Hãy làm tiếp ở tab đó hoặc đóng nó trước.');
      return;
    }
    proctoring.reset();
    api.begin(nextSpec);
    setCurrent(-1);
  };

  const resetAll = () => { api.discard(); setCurrent(-1); proctoring.clearWarning(); };

  const shell = 'fixed inset-0 z-[100] flex flex-col bg-[var(--bg-primary)] text-[var(--text-primary)]';

  if (running && lock !== 'owner') {
    return (
      <div className={`${shell} items-center justify-center p-4`} role="dialog" aria-label="Phiên thi">
        {lock === 'checking'
          ? <p className="flex items-center gap-2"><LoaderCircle className="animate-spin" /> Đang kiểm tra phiên thi…</p>
          : <div className="max-w-md rounded-lg border border-red-500/50 bg-[var(--bg-panel)] p-6 flex flex-col gap-4 text-center">
              <ShieldAlert size={40} className="mx-auto text-red-500" />
              <h3 className="text-lg font-bold">Bài thi đang mở ở tab khác</h3>
              <p className="text-sm text-[var(--text-secondary)]">Mỗi bài thi chỉ được làm trong một tab. Việc mở thêm tab đã được ghi nhận là vi phạm ở tab đang thi. Hãy đóng tab này.</p>
              <button onClick={onExit} className="px-4 py-2 rounded border border-[var(--border)]">Quay về CodeLens</button>
            </div>}
      </div>
    );
  }

  // ---------- Chọn / tạo đề ----------
  if (!session || !exam) {
    return (
      <div className={`${shell} overflow-auto`} role="dialog" aria-label="Chọn đề thi">
        <ExamLobby initialDraft={initialDraft} onStart={start} onExit={onExit} startError={startError} history={history}
          onClearHistory={forgetHistory} />
      </div>
    );
  }

  // ---------- Kết quả ----------
  if (session.submittedAt) {
    return (
      <div className={`${shell} overflow-auto`} role="dialog" aria-label="Kết quả bài thi">
        <ResultsView exam={exam} session={session} grading={grading} onRegrade={regrade} startError={startError}
          onRetake={() => { void start(session.spec); }} onNew={resetAll} onExit={() => { if (!grading) onExit(); }} />
      </div>
    );
  }

  // ---------- Đang làm bài ----------
  const hasTheory = exam.questions.length > 0;
  const onTheory = hasTheory && (current < 0 || exam.problems.length === 0);
  const index = Math.max(0, Math.min(current, exam.problems.length - 1));
  const problem = onTheory ? undefined : exam.problems[index];
  const remaining = session.endsAt - now;
  const touchedCount = exam.problems.filter(p => !isStarterCode(session.codes[p.id] ?? p.starterCode)).length;
  const answeredCount = exam.questions.filter(q => session.answers?.[q.id] !== undefined).length;
  const chooseAnswer = (q: TheoryItem, option: number) => update(s => ({ ...s, answers: { ...s.answers, [q.id]: option } }));
  const jumpToQuestion = (id: string) => {
    setCurrent(-1);
    window.setTimeout(() => document.getElementById(`theory-${id}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 0);
  };
  const flags = new Set(session.flags);
  const changeCode = (p: CodeProblem, i: number, code: string) => {
    const pasted = proctoring.checkInsert(p.id, sessionRef.current?.codes[p.id] ?? p.starterCode, code);
    if (pasted) {
      update(s => ({ ...s, codes: { ...s.codes, [p.id]: pasted.kept } }));
      setEditorRevision(v => v + 1); // dựng lại editor với code trước lần chèn
      addViolation(`Chèn một khối ${pasted.inserted} ký tự vào bài ${i + 1} (nghi dán code từ nguồn ngoài) — đã hoàn tác`);
      return;
    }
    update(s => ({ ...s, codes: { ...s.codes, [p.id]: code } }));
  };
  // Đổi ngôn ngữ thay code bằng khung mẫu của ngôn ngữ mới (ProblemView hỏi lại trước nếu đã viết code).
  // Không phải thao tác gõ phím nên đặt lại InsertGuard, tránh bị tính là dán code.
  const changeLanguage = (p: CodeProblem, language: ExamLanguage) => {
    const code = starterFor(language);
    proctoring.acceptCode(p.id, code);
    update(s => ({ ...s, codes: { ...s.codes, [p.id]: code }, langs: { ...s.langs, [p.id]: language } }));
    setEditorRevision(r => r + 1);
  };
  const toggleFlag = (id: string) => update(s => ({ ...s, flags: s.flags.includes(id) ? s.flags.filter(x => x !== id) : [...s.flags, id] }));

  return (
    <div className={shell} role="dialog" aria-label={`Đang thi: ${exam.title}`}>
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 border-b border-[var(--border)] bg-[var(--bg-panel)]">
        <strong className="truncate">{exam.title}</strong>
        <div className="flex items-center gap-4 text-sm">
          <span className={`flex items-center gap-1 font-mono text-lg ${remaining < 5 * 60_000 ? 'text-red-500 animate-pulse' : ''}`} aria-label="Thời gian còn lại">
            <Clock size={18} /> {formatClock(remaining)}
          </span>
          {proctored
            ? <span className={`flex items-center gap-1 ${session.violations.length ? 'text-red-500' : 'text-[var(--text-secondary)]'}`}>
                <ShieldAlert size={16} /> Vi phạm {session.violations.length}/{exam.maxViolations}
              </span>
            : <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-blue-500/15 text-blue-500"><BookOpen size={14} /> Luyện tập</span>}
          <button onClick={() => setConfirmSubmit(true)} disabled={!!grading} className="flex items-center gap-1 px-3 py-1.5 rounded bg-green-600 text-white hover:bg-green-700 disabled:opacity-50">
            <Send size={16} /> Nộp bài
          </button>
        </div>
      </header>

      {warning && <div role="alert" className="px-4 py-2 bg-red-500/15 text-red-500 text-sm flex items-center gap-2"><TriangleAlert size={16} /> {warning}</div>}

      <div className={`flex-1 flex flex-col md:flex-row min-h-0 ${needFullscreen || grading ? 'blur-sm pointer-events-none select-none' : ''}`} aria-hidden={needFullscreen || !!grading}>
        <nav className="md:w-60 shrink-0 border-b md:border-b-0 md:border-r border-[var(--border)] bg-[var(--bg-secondary)] p-3 flex flex-col gap-2 overflow-auto text-sm" aria-label="Danh sách bài">
          {hasTheory && (
            <>
              <button onClick={() => setCurrent(-1)} aria-current={onTheory}
                className={`text-left font-semibold px-2 py-1.5 rounded border ${onTheory ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]' : 'border-[var(--border)]'} bg-[var(--bg-panel)]`}>
                Lý thuyết ({answeredCount}/{exam.questions.length} đã trả lời)
              </button>
              <div className="grid grid-cols-6 gap-1" aria-label="Câu lý thuyết">
                {exam.questions.map((q, i) => {
                  const done = session.answers?.[q.id] !== undefined;
                  return (
                    <button key={q.id} onClick={() => jumpToQuestion(q.id)} aria-label={`Câu ${i + 1}${done ? ' (đã trả lời)' : ''}`}
                      className={`relative h-7 rounded border text-xs ${done ? 'bg-[var(--accent)] text-white border-[var(--accent)]' : 'bg-[var(--bg-panel)] border-[var(--border)]'}`}>
                      {i + 1}
                      {flags.has(q.id) && <Flag size={9} className="absolute -top-1 -right-1 text-orange-500 fill-orange-500" aria-label="đã đánh dấu" />}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {exam.problems.length > 0 && <p className="font-semibold">Bài lập trình ({touchedCount}/{exam.problems.length} đã viết)</p>}
          <div className="flex md:flex-col gap-1.5 overflow-x-auto">
            {exam.problems.map((p, i) => {
              const touched = !isStarterCode(session.codes[p.id] ?? p.starterCode);
              const active = !onTheory && index === i;
              return (
                <button key={p.id} onClick={() => setCurrent(i)} aria-current={active} title={`${p.chapter} · ${chapterTitle(p.chapter)} · ${difficultyLabel(p.difficulty)}`}
                  className={`relative px-2 py-1.5 rounded border text-left text-xs whitespace-nowrap md:whitespace-normal ${active ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]' : 'border-[var(--border)]'} ${touched ? 'bg-[var(--accent)] text-white' : 'bg-[var(--bg-panel)]'}`}>
                  Bài {i + 1}. {p.title}
                  {flags.has(p.id) && <Flag size={10} className="absolute -top-1 -right-1 text-orange-500 fill-orange-500" aria-label="đã đánh dấu" />}
                </button>
              );
            })}
          </div>
          {flags.size > 0 && <p className="text-xs text-orange-500 flex items-center gap-1"><Flag size={12} /> {flags.size} mục đánh dấu xem lại</p>}
        </nav>

        <main className="flex-1 min-h-0 overflow-auto">
          {onTheory || !problem ? (
            <TheoryView questions={exam.questions} seed={session.startedAt} answers={session.answers ?? {}} onAnswer={chooseAnswer}
              flags={flags} onToggleFlag={toggleFlag} />
          ) : (
          <ProblemView key={problem.id} problem={problem} index={index} theme={theme}
            flagged={flags.has(problem.id)} onToggleFlag={() => toggleFlag(problem.id)}
            code={session.codes[problem.id] ?? problem.starterCode}
            language={problemLanguage(session, problem.id)} onLanguageChange={language => changeLanguage(problem, language)}
            editorRevision={editorRevision} onChange={code => changeCode(problem, index, code)} />
          )}
        </main>
      </div>

      {proctored && <Watermark code={sessionCode(session.spec.id, session.startedAt)} at={now} theme={theme} />}

      {needFullscreen && !grading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/70 p-4" role="alertdialog" aria-label="Yêu cầu toàn màn hình">
          <div className="max-w-md w-full rounded-lg bg-[var(--bg-panel)] border border-red-500/50 p-6 flex flex-col gap-4 text-center">
            <ShieldAlert size={40} className="mx-auto text-red-500" />
            <h3 className="text-lg font-bold">Bạn đã rời chế độ toàn màn hình</h3>
            <p className="text-sm text-[var(--text-secondary)]">Đã ghi nhận vi phạm {session.violations.length}/{exam.maxViolations}. Đồng hồ vẫn đang chạy. Quay lại toàn màn hình để tiếp tục làm bài.</p>
            <button onClick={proctoring.backToFullscreen} className="flex items-center justify-center gap-2 px-4 py-2 rounded bg-[var(--accent)] text-white font-medium">
              <Maximize size={16} /> Quay lại toàn màn hình
            </button>
          </div>
        </div>
      )}

      {grading && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/60 p-4" role="status">
          <div className="rounded-lg bg-[var(--bg-panel)] p-6 flex items-center gap-3"><LoaderCircle className="animate-spin" /> {grading}</div>
        </div>
      )}

      {confirmSubmit && !grading && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/60 p-4" role="alertdialog" aria-label="Xác nhận nộp bài">
          <div className="max-w-md w-full rounded-lg bg-[var(--bg-panel)] border border-[var(--border)] p-6 flex flex-col gap-4">
            <h3 className="text-lg font-bold">Nộp bài?</h3>
            <p className="text-sm text-[var(--text-secondary)]">
              {hasTheory && <>Đã trả lời {answeredCount}/{exam.questions.length} câu lý thuyết. </>}
              {exam.problems.length > 0 && <>Đã viết {touchedCount}/{exam.problems.length} bài. Bài lập trình sẽ được chấm bằng toàn bộ test (kể cả test ẩn). </>}
              Sau khi nộp không sửa được nữa.
            </p>
            {flags.size > 0 && (
              <p className="text-sm text-orange-500 flex items-center gap-2"><Flag size={14} /> Còn {flags.size} mục bạn đánh dấu xem lại.</p>
            )}
            <div className="flex justify-end gap-3">
              <button onClick={() => setConfirmSubmit(false)} className="px-4 py-2 rounded border border-[var(--border)]">Tiếp tục làm</button>
              <button onClick={() => submit('manual')} className="px-4 py-2 rounded bg-green-600 text-white">Nộp bài</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
