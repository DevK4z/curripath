import { useCallback, useEffect, useRef, useState } from 'react';
import type { ExamSpec } from '../data/exams';
import { EXAM_SESSION_KEY, loadSession } from '../engine/examGrading';
import type { ExamSession } from '../engine/examGrading';
import { IN_SEB, enterFullscreen, fullscreenElement, inFullscreen } from '../engine/fullscreen';
import { InsertGuard, TabLock, devtoolsLikelyOpen, hasExtendedScreen } from '../engine/proctoring';
import type { ExamSessionApi } from './useExamSession';

export type AddViolation = (reason: string, options?: { force?: boolean; patch?: Partial<ExamSession> }) => void;

/** Giám sát phiên thi: toàn màn hình, một tab, rời cửa sổ, phím tắt, chèn code, Safe Exam Browser. */
export function useProctoring({ session, exam, running, owner, setLock, setSession, submit, sessionRef, submittingRef, clockRef }: ExamSessionApi) {
  const proctored = !!exam?.proctored;
  const watching = running && proctored && owner;
  const [needFullscreen, setNeedFullscreen] = useState(() => {
    const s = loadSession();
    return !IN_SEB && !!s && !s.submittedAt && s.spec.proctored;
  });
  const [warning, setWarning] = useState<string | null>(null);
  const guardsRef = useRef(new Map<string, InsertGuard>());
  const lastViolationRef = useRef(0);

  /** `force`: vi phạm độc lập (chỉnh giờ, sửa dữ liệu), không gộp với vi phạm vừa xảy ra. `patch`: thay đổi kèm theo. */
  const addViolation: AddViolation = useCallback((reason: string, { force = false, patch = {} }: { force?: boolean; patch?: Partial<ExamSession> } = {}) => {
    const s = sessionRef.current;
    if (!s || s.submittedAt || !s.spec.proctored || submittingRef.current) return;
    const t = Date.now();
    if (!force && t - lastViolationRef.current < 1500) return; // blur + visibilitychange cùng lúc chỉ tính 1 lần
    lastViolationRef.current = t;
    const violations = [...s.violations, { at: clockRef.current?.now ?? t, reason }];
    const next = { ...s, ...patch, violations };
    sessionRef.current = next;
    setSession(next);
    const max = s.spec.maxViolations || 3;
    if (violations.length >= max) {
      setWarning(`Vi phạm ${violations.length}/${max}: ${reason}. Bài thi được nộp tự động.`);
      void submit('violations');
    } else {
      setWarning(`Cảnh báo vi phạm ${violations.length}/${max}: ${reason}. Đủ ${max} lần bài sẽ tự động nộp.`);
    }
  }, [submit, sessionRef, clockRef, submittingRef, setSession]);

  // Tiếp tục phiên thi có giám sát sau khi tải lại trang: tính là rời trang thi.
  const resumedRef = useRef(false);
  useEffect(() => {
    if (resumedRef.current || !owner) return;
    resumedRef.current = true;
    if (!session || session.submittedAt) return;
    if (session.tampered) {
      // Phiên thi bị sửa ngoài ứng dụng: thi có giám sát thì nộp ngay, luyện tập thì chỉ đánh dấu kết quả.
      if (session.spec.proctored) {
        setWarning('Dữ liệu bài thi đã bị chỉnh sửa ngoài ứng dụng. Bài thi được nộp ngay và kết quả không được xác nhận.');
        void submit('tampered');
      }
      return;
    }
    if (session.spec.proctored && !inFullscreen()) addViolation('Tải lại hoặc rời trang thi');
  }, [owner]); // eslint-disable-line react-hooks/exhaustive-deps

  const addViolationRef = useRef(addViolation);
  addViolationRef.current = addViolation;
  useEffect(() => {
    if (!running) return;
    const tabLock = new TabLock();
    tabLock.acquire({
      onOwned: () => setLock('owner'),
      onLocked: () => setLock('locked'),
      onIntruder: () => addViolationRef.current('Mở bài thi ở một tab khác'),
    });
    return () => tabLock.release();
  }, [running, setLock]);

  // Giám sát (chỉ khi thi có giám sát): thoát toàn màn hình, chuyển tab, rời cửa sổ, phím tắt, dán, chuột phải.
  useEffect(() => {
    if (!watching) return;
    const onFs = () => {
      if (!inFullscreen() && !submittingRef.current) {
        setNeedFullscreen(true);
        addViolation('Thoát chế độ toàn màn hình');
      }
    };
    const onVisibility = () => { if (document.hidden) addViolation('Chuyển tab hoặc thu nhỏ cửa sổ'); };
    const onBlur = () => addViolation('Rời khỏi cửa sổ làm bài');
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      const blocked = k === 'f12' || (mod && e.shiftKey && ['i', 'j', 'c'].includes(k)) || (mod && e.altKey && ['i', 'j', 'c'].includes(k)) ||
        (mod && ['u', 'p', 's', 'o'].includes(k));
      if (blocked) { e.preventDefault(); e.stopPropagation(); setWarning('Phím tắt này bị khóa trong khi thi.'); }
      // Phím chụp màn hình của macOS thường bị hệ điều hành giữ lại; bắt được thì vẫn tính.
      if (e.metaKey && e.shiftKey && ['3', '4', '5'].includes(k)) addViolation('Dùng phím tắt chụp màn hình');
    };
    const onKeyUp = (e: KeyboardEvent) => { if (e.key === 'PrintScreen') addViolation('Nhấn phím chụp màn hình (PrintScreen)'); };
    const block = (e: Event) => { e.preventDefault(); e.stopPropagation(); setWarning('Không được dán hoặc kéo thả nội dung trong khi thi.'); };
    const noCopy = (e: Event) => { e.preventDefault(); e.stopPropagation(); setWarning('Không được sao chép hoặc cắt nội dung trong khi thi.'); };
    // Con trỏ rời khỏi trang thi (sang màn hình khác) quá 3 giây.
    let leaveTimer: number | undefined;
    const onLeave = () => { window.clearTimeout(leaveTimer); leaveTimer = window.setTimeout(() => addViolation('Con trỏ chuột rời khỏi màn hình thi quá 3 giây'), 3000); };
    const onEnter = () => window.clearTimeout(leaveTimer);
    // DevTools gắn vào cửa sổ và màn hình phụ: kiểm tra định kỳ, mỗi lần xuất hiện tính một vi phạm.
    const baseRatio = window.devicePixelRatio || 1;
    let devtoolsHits = 0, devtoolsFlagged = false, screenFlagged = hasExtendedScreen(window.screen);
    const probe = window.setInterval(() => {
      const open = !IN_SEB && !!fullscreenElement() && devtoolsLikelyOpen(window, baseRatio);   // SEB không có DevTools
      devtoolsHits = open ? devtoolsHits + 1 : 0;
      if (!open) devtoolsFlagged = false;
      if (devtoolsHits >= 2 && !devtoolsFlagged) { devtoolsFlagged = true; addViolation('Mở công cụ nhà phát triển (DevTools)'); }
      const extended = hasExtendedScreen(window.screen);
      if (extended && !screenFlagged) addViolation('Kết nối thêm màn hình phụ');
      screenFlagged = extended;
    }, 1000);
    const noMenu = (e: Event) => e.preventDefault();
    // Kéo chữ (đề bài, code) ra ứng dụng khác.
    const noDrag = (e: Event) => { e.preventDefault(); e.stopPropagation(); };
    // localStorage của phiên thi bị sửa từ ngoài trang (DevTools, tiện ích, tab khác): ghi nhận và đánh dấu.
    // Bản trong bộ nhớ sẽ được lưu đè lại ngay sau đó.
    const onStorage = (e: StorageEvent) => {
      if (e.key !== EXAM_SESSION_KEY && e.key !== null) return;
      addViolation('Dữ liệu bài thi bị sửa từ bên ngoài trang thi', { force: true, patch: { tampered: true } });
    };
    const beforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    document.addEventListener('fullscreenchange', onFs);
    document.addEventListener('webkitfullscreenchange', onFs);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('paste', block, true);
    window.addEventListener('copy', noCopy, true);
    window.addEventListener('cut', noCopy, true);
    document.documentElement.addEventListener('mouseleave', onLeave);
    document.documentElement.addEventListener('mouseenter', onEnter);
    window.addEventListener('drop', block, true);
    window.addEventListener('contextmenu', noMenu, true);
    window.addEventListener('dragstart', noDrag, true);
    window.addEventListener('storage', onStorage);
    window.addEventListener('beforeunload', beforeUnload);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      document.removeEventListener('webkitfullscreenchange', onFs);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('paste', block, true);
      window.removeEventListener('copy', noCopy, true);
      window.removeEventListener('cut', noCopy, true);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      document.documentElement.removeEventListener('mouseenter', onEnter);
      window.clearTimeout(leaveTimer);
      window.clearInterval(probe);
      window.removeEventListener('drop', block, true);
      window.removeEventListener('contextmenu', noMenu, true);
      window.removeEventListener('dragstart', noDrag, true);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('beforeunload', beforeUnload);
    };
  }, [watching, addViolation, submittingRef]);

  // Ở ngoài toàn màn hình: cứ mỗi 15 giây chưa quay lại thì thêm một vi phạm.
  useEffect(() => {
    if (!watching || !needFullscreen) return;
    const id = window.setInterval(() => addViolation('Chưa quay lại toàn màn hình sau 15 giây'), 15_000);
    return () => window.clearInterval(id);
  }, [watching, needFullscreen, addViolation]);

  useEffect(() => {
    if (!warning) return;
    const id = window.setTimeout(() => setWarning(null), 6000);
    return () => window.clearTimeout(id);
  }, [warning]);

  /** Trả về lý do chưa thể bắt đầu, hoặc null khi đã sẵn sàng. */
  const prepare = async (spec: ExamSpec): Promise<string | null> => {
    if (!spec.proctored) return null;
    if (hasExtendedScreen(window.screen)) return 'Máy đang dùng nhiều màn hình. Hãy ngắt màn hình phụ (hoặc chuyển sang chế độ chỉ một màn hình) rồi bắt đầu lại.';
    if (IN_SEB) return null;
    if (!await enterFullscreen()) {
      return 'Trình duyệt không cho phép bật toàn màn hình nên chưa thể bắt đầu bài thi có giám sát. Hãy dùng Chrome/Edge/Firefox trên máy tính và cho phép toàn màn hình, hoặc chọn chế độ Luyện tập.';
    }
    lastViolationRef.current = Date.now(); // bỏ qua blur do hộp thoại toàn màn hình
    return null;
  };

  const backToFullscreen = async () => {
    lastViolationRef.current = Date.now();
    if (IN_SEB) { setNeedFullscreen(false); return; }
    if (await enterFullscreen()) setNeedFullscreen(false);
  };

  const reset = () => { guardsRef.current.clear(); setWarning(null); setNeedFullscreen(false); };
  const clearWarning = () => setWarning(null);

  /** Code mới của một bài: null nếu hợp lệ, hoặc code trước lần chèn nếu là một khối dán vào. */
  const checkInsert = (problemId: string, before: string, code: string): { inserted: number; kept: string } | null => {
    if (!proctored) return null;
    let guard = guardsRef.current.get(problemId);
    if (!guard) { guard = new InsertGuard(before); guardsRef.current.set(problemId, guard); }
    const inserted = guard.check(code);
    return inserted > 0 ? { inserted, kept: guard.accepted } : null;
  };
  // Thay code không phải do gõ phím (đổi ngôn ngữ): đặt lại mốc, tránh bị tính là dán code.
  const acceptCode = (problemId: string, code: string) => { guardsRef.current.set(problemId, new InsertGuard(code)); };

  return {
    proctored, warning, clearWarning, addViolation, prepare, backToFullscreen, reset, checkInsert, acceptCode,
    // Nộp xong thì không còn đòi quay lại toàn màn hình.
    needFullscreen: needFullscreen && running,
  };
}

/** Có bài thi đang chạy ở tab khác không. */
export function examOpenElsewhere(): Promise<boolean> {
  return new Promise(resolve => {
    const probe = new TabLock();
    probe.acquire({ onOwned: () => { probe.release(); resolve(false); }, onLocked: () => { probe.release(); resolve(true); }, onIntruder: () => {} });
  });
}
