import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { examTotalPoints, resolveExam } from '../data/exams';
import type { ExamSpec } from '../data/exams';
import { isStarterCode } from '../data/languages';
import { healthCheck } from '../engine/api';
import {
  clearHistory, clearSession, createSession, historyEntry, loadHistory, loadSession, problemLanguage, recordHistory, resultIsFresh, saveSession,
} from '../engine/examGrading';
import type { ExamHistoryEntry, ExamSession, ProblemResult } from '../engine/examGrading';
import { gradeProblem } from '../engine/examJudge';
import { leaveFullscreen } from '../engine/fullscreen';
import { ExamClock } from '../engine/proctoring';
import type { AddViolation } from './useProctoring';

/** Một phiên thi: lưu/khôi phục bài làm, nộp và chấm, lịch sử. Giám sát nằm ở useProctoring. */
export function useExamSession() {
  const [session, setSession] = useState<ExamSession | null>(() => loadSession());
  const spec = session?.spec;
  const exam = useMemo(() => (spec ? resolveExam(spec) : null), [spec]);
  const [grading, setGrading] = useState<string | null>(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [history, setHistory] = useState<ExamHistoryEntry[]>(() => loadHistory());
  // Phiên thi chỉ chạy ở một tab: tab mở sau bị khóa và không được ghi đè bài làm.
  const [lock, setLock] = useState<'owner' | 'checking' | 'locked'>(() => {
    const s = loadSession();
    return s && !s.submittedAt ? 'checking' : 'owner';
  });

  const sessionRef = useRef(session);
  sessionRef.current = session;
  const submittingRef = useRef(false);
  // Đồng hồ thi chống chỉnh giờ máy (tạo lại cho mỗi phiên đang chạy).
  const clockRef = useRef<ExamClock | null>(null);

  const running = !!session && !!exam && !session.submittedAt;
  const owner = lock === 'owner';

  useEffect(() => { if (session && owner) saveSession(session); }, [session, owner]);

  // Ghi lịch sử khi đã nộp và chấm xong (cập nhật lại nếu chấm lại).
  useEffect(() => {
    if (!session?.submittedAt || !exam || grading) return;
    setHistory(recordHistory(historyEntry(exam, session, examTotalPoints(exam))));
  }, [session, exam, grading]);

  const update = useCallback((fn: (s: ExamSession) => ExamSession) => {
    setSession(prev => (prev ? fn(prev) : prev));
  }, []);

  const submit = useCallback(async (reason: NonNullable<ExamSession['submitReason']>) => {
    const s = sessionRef.current;
    const ex = s && resolveExam(s.spec);
    if (!s || !ex || s.submittedAt || submittingRef.current) return;
    submittingRef.current = true;
    setConfirmSubmit(false);
    const results: Record<string, ProblemResult> = { ...s.results };
    for (const p of ex.problems) {
      const code = s.codes[p.id] ?? p.starterCode;
      const language = problemLanguage(s, p.id);
      if (isStarterCode(code)) {
        results[p.id] = { code, verdicts: p.tests.map(() => 'WA'), score: 0, message: 'Chưa làm bài.', language };
        continue;
      }
      const prev = results[p.id];
      if (resultIsFresh(prev, code, language) && !prev.verdicts.includes('ERR')) continue;
      setGrading(`Đang chấm ${p.title}…`);
      results[p.id] = await gradeProblem(p, code, language, text => setGrading(`Đang chấm ${p.title}: ${text}`));
    }
    setGrading(null);
    setSession(prev => prev && { ...prev, results, submittedAt: clockRef.current?.now ?? Date.now(), submitReason: reason });
    submittingRef.current = false;
    await leaveFullscreen();
  }, []);

  const regrade = async () => {
    const s = sessionRef.current;
    if (!s || !exam) return;
    const results = { ...s.results };
    for (const p of exam.problems) {
      const code = s.codes[p.id] ?? p.starterCode;
      if (isStarterCode(code) || !results[p.id]?.verdicts.includes('ERR')) continue;
      setGrading(`Đang chấm lại ${p.title}…`);
      results[p.id] = await gradeProblem(p, code, problemLanguage(s, p.id), text => setGrading(`Đang chấm lại ${p.title}: ${text}`));
    }
    setGrading(null);
    setSession(prev => prev && { ...prev, results });
  };

  const begin = (nextSpec: ExamSpec) => {
    // Đánh thức backend (Render free ngủ sau 15 phút) trong lúc thí sinh đọc đề.
    void healthCheck().catch(() => {});
    setLock('owner');
    clockRef.current = null;
    const s = createSession(nextSpec);
    sessionRef.current = s;
    setSession(s);
  };
  const discard = () => { clearSession(); setSession(null); };
  const forgetHistory = () => { clearHistory(); setHistory([]); };

  return {
    session, exam, running, lock, setLock, owner, grading, history, confirmSubmit, setConfirmSubmit,
    update, setSession, submit, regrade, begin, discard, forgetHistory, sessionRef, submittingRef, clockRef,
  };
}

export type ExamSessionApi = ReturnType<typeof useExamSession>;

/** Giờ của phiên thi. Gọi sau useProctoring để vi phạm khi mở lại trang được ghi trước vi phạm chỉnh giờ. */
export function useExamClock({ running, owner, sessionRef, clockRef, submit, update }: ExamSessionApi, addViolation: AddViolation) {
  const [now, setNow] = useState(Date.now());
  const addViolationRef = useRef(addViolation);
  addViolationRef.current = addViolation;

  // Đồng hồ + tự nộp khi hết giờ. Giờ máy bị chỉnh lùi (lúc đang thi hoặc lúc trang đóng) được bù lại
  // và tính vi phạm khi thi có giám sát, nên không thể kéo dài thời gian làm bài.
  useEffect(() => {
    if (!running || !owner) return;
    const first = sessionRef.current;
    const clock = new ExamClock(first?.clockOffset ?? 0);
    clockRef.current = clock;
    const onRewind = (ms: number) => {
      const patch = { clockOffset: clock.offset, lastSeenAt: clock.now };
      const reason = `Đồng hồ máy tính bị chỉnh lùi khoảng ${Math.round(ms / 1000)} giây`;
      if (sessionRef.current?.spec.proctored) addViolationRef.current(reason, { force: true, patch });
      else update(s => ({ ...s, ...patch }));
    };
    const behind = clock.catchUp(first?.lastSeenAt);
    if (behind) onRewind(behind);
    const id = window.setInterval(() => {
      const rewound = clock.tick();
      if (rewound) onRewind(rewound);
      const t = clock.now;
      setNow(t);
      const s = sessionRef.current;
      if (!s) return;
      if (t >= s.endsAt) { void submit('timeout'); return; }
      if (t - (s.lastSeenAt ?? 0) >= 5000) update(prev => ({ ...prev, lastSeenAt: Math.max(prev.lastSeenAt ?? 0, t) }));
    }, 500);
    return () => { window.clearInterval(id); if (clockRef.current === clock) clockRef.current = null; };
  }, [running, owner, submit, update, sessionRef, clockRef]);

  return now;
}
