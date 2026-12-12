import { Dices, LoaderCircle, RotateCcw, ShieldAlert } from 'lucide-react';
import { ExamReview } from '../ExamReview';
import { chapterTitle, examTotalPoints } from '../../data/exams';
import type { Exam } from '../../data/exams';
import {
  chapterBreakdown, formatClock, formatPoints, problemLanguage, problemScore, resultIsFresh, theoryScore, totalScore,
} from '../../engine/examGrading';
import type { ExamSession } from '../../engine/examGrading';
import { IN_SEB } from '../../engine/fullscreen';
import { ChapterBars, SebQuitLink, TheoryReview } from './ExamParts';

export function ResultsView({ exam, session, grading, onRegrade, onRetake, onNew, onExit, startError }: {
  exam: Exam; session: ExamSession; grading: string | null; startError: string | null;
  onRegrade: () => void; onRetake: () => void; onNew: () => void; onExit: () => void;
}) {
  const total = totalScore(exam, session);
  const max = examTotalPoints(exam);
  const breakdown = chapterBreakdown(exam, session);
  const weak = breakdown.filter(r => r.max > 0 && r.got / r.max < 0.5);
  const hasErr = exam.problems.some(p => session.results[p.id]?.verdicts.includes('ERR'));
  const reasonText = session.submitReason === 'tampered' ? 'Dữ liệu bài thi bị chỉnh sửa ngoài ứng dụng — hệ thống tự nộp.' :
    session.submitReason === 'timeout' ? 'Hết giờ — hệ thống tự nộp.' :
    session.submitReason === 'violations' ? `Vi phạm quy chế ${session.violations.length} lần — hệ thống tự nộp.` : 'Bạn đã nộp bài.';

  return (
    <div className="max-w-4xl w-full mx-auto p-4 md:p-8 flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">{exam.title}</h2>
          <p className="text-sm text-[var(--text-secondary)]">{reasonText} Thời gian làm: {formatClock((session.submittedAt ?? session.startedAt) - session.startedAt)}</p>
        </div>
        <div className="text-right">
          <div className="text-4xl font-bold text-[var(--accent)]">{formatPoints(total)}<span className="text-lg text-[var(--text-secondary)]">/{formatPoints(max)}</span></div>
          {exam.questions.length > 0 && exam.problems.length > 0 && (
            <p className="text-xs text-[var(--text-secondary)]">Lý thuyết {formatPoints(theoryScore(exam, session))} · Lập trình {formatPoints(total - theoryScore(exam, session))}</p>
          )}
        </div>
      </header>
      {session.tampered && (
        <p role="alert" className="p-3 rounded bg-red-500/15 text-red-500 text-sm flex items-center gap-2">
          <ShieldAlert size={16} className="shrink-0" /> Kết quả chưa được xác minh: dữ liệu phiên thi đã bị chỉnh sửa ngoài ứng dụng (localStorage, DevTools hoặc tiện ích).
        </p>
      )}
      {startError && <p role="alert" className="p-3 rounded bg-red-500/15 text-red-500 text-sm">{startError}</p>}
      {grading && <p className="flex items-center gap-2 text-sm"><LoaderCircle className="animate-spin" size={16} /> {grading}</p>}
      {hasErr && !grading && (
        <div role="alert" className="p-3 rounded bg-red-500/15 text-sm flex flex-wrap items-center justify-between gap-3">
          <span>Một số bài chưa chấm được vì backend không phản hồi (đã tự thử lại nhiều lần). Bài làm đã được lưu — bấm Chấm lại khi máy chủ sẵn sàng.</span>
          <button onClick={onRegrade} className="px-3 py-1 rounded bg-red-500 text-white">Chấm lại</button>
        </div>
      )}

      {breakdown.length > 1 && (
        <section className="rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] p-4 flex flex-col gap-3">
          <h3 className="font-semibold">Điểm theo chương</h3>
          <ChapterBars rows={breakdown} />
        </section>
      )}
      {weak.length > 0 && (
        <p className="text-sm text-orange-500">Nên ôn lại: {weak.map(r => `${r.chapter} (${chapterTitle(r.chapter)})`).join(', ')} — có thể mở Ngân hàng bài tập của chương đó để luyện thêm.</p>
      )}

      <section className="flex flex-col gap-3" aria-label="Xem lại bài làm">
        <h3 className="font-semibold">Xem lại bài làm</h3>
        {exam.questions.length > 0 && <TheoryReview questions={exam.questions} answers={session.answers ?? {}} seed={session.startedAt} />}
        {exam.problems.length > 0 && <ExamReview items={exam.problems.map(p => {
          const code = session.codes[p.id] ?? p.starterCode;
          const language = problemLanguage(session, p.id);
          const r = session.results[p.id];
          const fresh = resultIsFresh(r, code, language);
          return { problem: p, code, language, verdicts: fresh ? r.verdicts : undefined, score: problemScore(p, session), message: fresh ? r.message : undefined };
        })} />}
      </section>

      {session.violations.length > 0 && (
        <section className="text-sm">
          <h3 className="font-semibold mb-2">Nhật ký vi phạm</h3>
          <ul className="list-disc pl-5 text-[var(--text-secondary)]">
            {session.violations.map((v, i) => <li key={i}>{new Date(v.at).toLocaleTimeString('vi-VN')} — {v.reason}</li>)}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap gap-3">
        <button onClick={onRetake} disabled={!!grading} className="flex items-center gap-2 px-4 py-2 rounded border border-[var(--accent)] text-[var(--accent)] disabled:opacity-50">
          <RotateCcw size={16} /> Làm lại đề này
        </button>
        <button onClick={onNew} disabled={!!grading} className="flex items-center gap-2 px-4 py-2 rounded bg-[var(--accent)] text-white disabled:opacity-50">
          <Dices size={16} /> Tạo đề mới / chọn đề khác
        </button>
        <button onClick={onExit} disabled={!!grading} className="px-4 py-2 rounded border border-[var(--border)] disabled:opacity-50">Quay về CodeLens</button>
        {IN_SEB && !grading && <SebQuitLink />}
      </div>
    </div>
  );
}
