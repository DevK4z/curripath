import { Play, Loader2, Terminal, Sparkles, Code2, FlaskConical, BookOpen, X, CheckCircle2, AlertTriangle, CircleDashed, ChevronDown, ChevronUp } from 'lucide-react';
import { SampleSelector } from './components/SampleSelector';
import { lazy, useCallback, useMemo, useState, useEffect, useRef, type CSSProperties } from 'react';
import { Header } from './components/Header';
import { ExerciseItem, EXERCISES } from './data/exercises';
import { ExerciseStatement } from './components/ExerciseStatement';
import { CodeEditor } from './components/CodeEditor';
import { StdinInput } from './components/StdinInput';
import { TraceSummary } from './components/TraceSummary';
import { Splitter, useStoredChoice, useStoredNumber } from './components/Splitter';
import { ControlBar } from './components/ControlBar';
import { VisualizationPanel } from './components/VisualizationPanel';
import { BottomTabs } from './components/BottomTabs';
import { SimpleStepExplanation } from './components/SimpleStepExplanation';
import { executeCode, healthCheck, API_BASE } from './engine/api';
import { useTracePlayer } from './engine/tracePlayer';
import { TraceEvent, VariableRoleMap, ThemeMode } from './engine/types';
import { SAMPLES } from './data/samples';
import { EXERCISE_SOLUTIONS } from './data/exerciseSolutions';
import { SamplePreview, PreviewSample } from './components/SamplePreview';
import { withHeap } from './engine/heap';
import { compactTrace, dropDeletedNodes, hideUninitialized } from './engine/compact';
import { readOpenExercise, readSavedRun, saveOpenExercise, saveRun, type RunDraft } from './utils/savedRun';
import { analyzeTrace, frameLine, nextRunOf, runningCounts, stepOver } from './engine/traceFacts';
import { detectStructures, isContainer } from './engine/structures';
import { isSafeExamBrowser } from './engine/seb';
import { LazyBoundary } from './components/LazyBoundary';
import { hasOpenExam } from './engine/examSession';
import type { ExamSpec } from './data/exams';

// Nạp khi cần: ngân hàng đề, gia sư và bản ghi bài mẫu chiếm phần lớn dung lượng trang.
const ExamMode = lazy(() => import('./components/ExamMode').then(m => ({ default: m.ExamMode })));
const ExerciseBankModal = lazy(() => import('./components/ExerciseBankModal').then(m => ({ default: m.ExerciseBankModal })));
const TutorPanel = lazy(() => import('./components/TutorPanel').then(m => ({ default: m.TutorPanel })));
const CurriPathWorkspace = lazy(() => import('./curripath/CurriPathWorkspace'));
const loadDemoTraces = () => import('./data/demoTraces');

function App() {
  const [selectedExercise, setSelectedExercise] = useState<ExerciseItem | null>(() => {
    const id = readOpenExercise();
    return EXERCISES.find(e => e.id === id) ?? null;
  });
  // Bản lưu của bài đang mở (hoặc của code tự do khi không chọn bài nào).
  const [savedRun, setSavedRun] = useState(() => readSavedRun(undefined, selectedExercise?.id));
  // Code chưa ghi được vào trình duyệt, giữ tạm để đổi bài không làm mất.
  const unsavedDrafts = useRef(new Map<string, RunDraft>());
  const [saveFailed, setSaveFailed] = useState(false);
  const [previewSample, setPreviewSample] = useState<PreviewSample | null>(null);
  const [sampleWorkspace, setSampleWorkspace] = useState<string | null>(null);
  const mainDraft = useRef<{ code: string; stdin: string; mode: 'run' | 'visualize'; standard: 'gnu++17' | 'gnu++20'; roles: VariableRoleMap; exercise: ExerciseItem | null } | null>(null);
  const [executionMode, setExecutionMode] = useState<'run' | 'visualize'>(savedRun?.mode ?? 'run');
  const [standard, setStandard] = useState<'gnu++17' | 'gnu++20'>(savedRun?.standard ?? 'gnu++17');
  const [nativeResult, setNativeResult] = useState<{ stdout: string; stderr: string; success: boolean } | null>(null);

  const [code, setCode] = useState(savedRun?.code ?? SAMPLES[0].code);
  const [stdin, setStdin] = useState(savedRun?.stdin ?? SAMPLES[0].stdin);
  const [trace, setTrace] = useState<TraceEvent[]>([]);
  const [traceCode, setTraceCode] = useState(savedRun?.code ?? SAMPLES[0].code);
  const [traceStdin, setTraceStdin] = useState(savedRun?.stdin ?? SAMPLES[0].stdin);
  const runIdRef = useRef<number>(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const connectionCheckId = useRef(0);
  const [compilationError, setCompilationError] = useState<string | undefined>();
  const [runtimeError, setRuntimeError] = useState<string | undefined>();
  const [sandboxWarning, setSandboxWarning] = useState<string | undefined>();
  const [isDemo, setIsDemo] = useState(false);
  const [stdout, setStdout] = useState('');
  const [showProblem, setShowProblem] = useState(!savedRun);
  const [showHints, setShowHints] = useState(false);
  const [split, setSplit] = useStoredNumber('codelens.split', 45, 25, 75);
  const [explainChoice, setExplainChoice] = useStoredChoice('codelens.explain', 'open', ['open', 'closed']);
  const explainOpen = explainChoice === 'open';
  const [vizFocus, setVizFocus] = useState(false);
  // Phones show one pane at a time.
  const [mobilePane, setMobilePane] = useState<'code' | 'result'>('code');
  const [tutorOpen, setTutorOpen] = useState(false);
  // Why a run stopped early, so the tutor can point at an endless loop.
  const [runLimits, setRunLimits] = useState({ time: false, steps: false });

  // Giữ lại sau lần mở đầu để bộ lọc không bị mất khi đóng.
  const [bankLoaded, setBankLoaded] = useState(false);
  const [isExerciseBankOpen, setIsExerciseBankOpen] = useState(false);
  // Mở lại phòng thi nếu còn phiên thi chưa nộp (ví dụ sau khi tải lại trang).
  // Safe Exam Browser chỉ dùng để thi nên mở thẳng phòng thi.
  const [isExamOpen, setIsExamOpen] = useState(() => hasOpenExam() || isSafeExamBrowser());
  const [isCurriPathOpen, setIsCurriPathOpen] = useState(() => ['#ctdt', '#curripath'].includes(window.location.hash.toLowerCase()));
  const [examDraft, setExamDraft] = useState<ExamSpec | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('theme');
      return saved === 'light' ? 'light' : 'dark';
    } catch { return 'dark'; }
  });

  const [variableRoles, setVariableRoles] = useState<VariableRoleMap>(SAMPLES[0].suggestedRoles);
  const [backendAvailable, setBackendAvailable] = useState(false);

  const isStale = trace.length > 0 && (code !== traceCode || stdin !== traceStdin);

  const facts = useMemo(() => analyzeTrace(trace, traceCode), [trace, traceCode]);
  const readsInput = facts.some(f => f.input);
  const [skipInputChoice, setSkipInput] = useStoredChoice('codelens.skipInput', 'no', ['yes', 'no']);
  const skipInput = skipInputChoice === 'yes';
  const skipStep = useCallback((i: number) => skipInput && !!facts[i]?.input, [skipInput, facts]);
  // Variable under the mouse in the code or the canvas, and the call picked in the Call Stack tab.
  const [hoverName, setHoverName] = useState<string | undefined>();
  const [frame, setFrame] = useState<number | null>(null);
  const [runNotice, setRunNotice] = useState('');

  const {
    currentStep, currentEvent, isPlaying, speed, totalSteps,
    next, prev, reset, goToStep, togglePlay, setSpeed, setIsPlaying
  } = useTracePlayer(trace, skipStep);

  // Stop playing if code becomes stale
  useEffect(() => {
    if (isStale && isPlaying) {
      togglePlay();
    }
  }, [isStale, isPlaying, togglePlay]);

  useEffect(() => {
    document.documentElement.className = theme;
    try { localStorage.setItem('theme', theme); } catch { /* Storage may be blocked. */ }
  }, [theme]);

  const checkConnection = async (): Promise<boolean> => {
    const checkId = ++connectionCheckId.current;
    try {
      await healthCheck();
      if (checkId !== connectionCheckId.current) return false;
      setBackendAvailable(true);
      setConnectionError(null);
      return true;
    } catch (err: any) {
      if (checkId !== connectionCheckId.current) return false;
      setBackendAvailable(false);
      setConnectionError(err.message);
      return false;
    }
  };

  useEffect(() => { void checkConnection(); }, []);
  useEffect(() => { if (isStale) setIsPlaying(false); }, [isStale, setIsPlaying]);

  const invalidateRun = () => {
    runIdRef.current += 1;
    setNativeResult(null);
    setIsLoading(false);
    setIsPlaying(false);
  };
  const editCode = (value: string) => { invalidateRun(); setCode(value); };
  const editInput = (value: string) => { invalidateRun(); setStdin(value); };

  // Update stdout up to current step
  useEffect(() => {
    if (trace.length > 0 && currentStep >= 0) {
      const currentEvt = trace[currentStep];
      if (currentEvt && currentEvt.stdout !== undefined) {
        setStdout(currentEvt.stdout);
      } else {
        // Fallback: find the last event with stdout
        let out = '';
        for (let i = 0; i <= currentStep; i++) {
          if (trace[i].event === 'stdout' && trace[i].detail) {
            out += trace[i].detail;
          }
        }
        setStdout(out);
      }
    }
  }, [currentStep, trace]);

  // Link sâu từ Lộ trình học: #bai=L7-02 (bài trong ngân hàng bài tập), #bai=P-L7-01[,P-L7-02] (đề luyện tập), #mau=binary-search (bài mẫu).
  // #thi mở phòng thi (trang bắt đầu trong tệp cấu hình Safe Exam Browser).
  const selectExercise = useRef<(ex: ExerciseItem) => void>(() => {});
  useEffect(() => { selectExercise.current = handleSelectExercise; }); // bộ nghe hash chỉ gắn một lần nên cần bản mới nhất
  useEffect(() => {
    const openFromHash = () => {
      const params = new URLSearchParams(window.location.hash.slice(1));
      if (params.has('thi')) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        setIsExamOpen(true);
        return;
      }
      if (params.has('ctdt') || params.has('curripath')) {
        setIsCurriPathOpen(true);
        return;
      }
      const bai = params.get('bai'), mau = params.get('mau');
      if (!bai && !mau) return;
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      if (mau) {
        const sample = SAMPLES.find(s => s.id === mau);
        if (sample) setPreviewSample(sample);
        return;
      }
      const ids = (bai ?? '').split(',').map(x => x.trim()).filter(Boolean);
      const exercise = EXERCISES.find(e => e.id === ids[0]);
      if (exercise) { selectExercise.current(exercise); return; }
      import('./data/exams').then(({ practiceSpec }) => {
        const spec = practiceSpec(ids);
        if (spec) { setExamDraft(spec); setIsExamOpen(true); }
      }, () => setError('Không tải được ngân hàng đề. Hãy kiểm tra mạng rồi mở lại đường dẫn.'));
    };
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
    return () => window.removeEventListener('hashchange', openFromHash);
  }, []);

  // Xem trước bài mẫu thì tải sẵn bản ghi, để nhấn "Thử mẫu riêng" là có ngay.
  useEffect(() => { if (previewSample && SAMPLES.some(x => x.id === previewSample.id)) loadDemoTraces().catch(() => {}); }, [previewSample]);

  const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark');

  /** Cất code của bài đang mở rồi mở code riêng của bài kia (null: code tự do). */
  const openWorkspace = (ex: ExerciseItem | null) => {
    const blank = { code: SAMPLES[0].code, stdin: SAMPLES[0].stdin };
    let failed = false;
    // Trong vùng thử mẫu, code chính đã được lưu lúc vào; code mẫu thì bỏ.
    if (!sampleWorkspace) {
      const reference = savedRun ?? { ...blank, mode: executionMode, standard };
      const edited = code !== reference.code || stdin !== reference.stdin || executionMode !== reference.mode || standard !== reference.standard;
      if (edited) {
        const draft = { code, stdin, mode: executionMode, standard };
        failed = !saveRun(draft, undefined, selectedExercise?.id);
        if (failed) unsavedDrafts.current.set(selectedExercise?.id ?? '', draft);
      }
      if (!failed) unsavedDrafts.current.delete(selectedExercise?.id ?? '');
    }
    const saved = readSavedRun(undefined, ex?.id);
    const next = unsavedDrafts.current.get(ex?.id ?? '') ?? saved;
    invalidateRun();
    setSavedRun(saved); setSaveFailed(failed);
    setCode(next?.code ?? blank.code); setStdin(next?.stdin ?? blank.stdin);
    if (next) { setExecutionMode(next.mode); setStandard(next.standard); }
    setVariableRoles({});
    setTrace([]); setStdout(''); setIsDemo(false); setError(null);
    setCompilationError(undefined); setRuntimeError(undefined); setSandboxWarning(undefined);
    setRunLimits({ time: false, steps: false });
    setSampleWorkspace(null); mainDraft.current = null; reset();
    setSelectedExercise(ex); saveOpenExercise(ex?.id ?? null);
    setMobilePane('code');
    return !!next;
  };

  const handleSelectExercise = (ex: ExerciseItem) => {
    const same = !sampleWorkspace && selectedExercise?.id === ex.id;
    const hasCode = same ? !!savedRun : openWorkspace(ex);
    setShowHints(false);
    setShowProblem(!hasCode); // đã từng làm thì hiện luôn code, đề bài ở thẻ bên cạnh
  };

  const previewExercise = (ex: ExerciseItem) => {
    const solution = EXERCISE_SOLUTIONS[ex.id];
    if (!solution) return;
    setPreviewSample({ id: ex.id, name: `[${ex.id}] ${ex.title}`, description: ex.statement,
      code: solution.code, stdin: solution.stdin, suggestedRoles: ex.suggestedRoles as VariableRoleMap || {},
      note: solution.note, expectedOutput: solution.output });
  };

  const returnToMain = () => {
    const draft = mainDraft.current;
    if (!draft) return;
    invalidateRun();
    setCode(draft.code); setStdin(draft.stdin); setExecutionMode(draft.mode); setStandard(draft.standard);
    setVariableRoles(draft.roles); setSelectedExercise(draft.exercise);
    setTrace([]); setStdout(''); setIsDemo(false); setError(null);
    setCompilationError(undefined); setRuntimeError(undefined); setSandboxWarning(undefined);
    setSampleWorkspace(null); mainDraft.current = null; reset();
  };

  const handleSelectSample = (sample: PreviewSample): string | null => {
    if (!mainDraft.current) {
      const draft = { code, stdin, mode: executionMode, standard, roles: variableRoles, exercise: selectedExercise };
      const saved = saveRun(draft, undefined, selectedExercise?.id);
      if (!saved) return 'Không lưu được code chính trong trình duyệt nên chưa mở mẫu. Hãy sao chép mẫu hoặc sao lưu code chính trước.';
      mainDraft.current = draft;
      setSavedRun(saved); setSaveFailed(false);
    }
    setSampleWorkspace(sample.name);
    setMobilePane('result');
    setSelectedExercise(null);
    invalidateRun();
    setExecutionMode('visualize');
    setSandboxWarning(undefined);
    setIsDemo(false);
    setCode(sample.code);
    setStdin(sample.stdin);
    setVariableRoles(sample.suggestedRoles);
    setError(null);
    setCompilationError(undefined);
    setRuntimeError(undefined);
    setStdout('');
    setTrace([]);
    setTraceCode(sample.code);
    setTraceStdin(sample.stdin);
    reset();
    const runId = runIdRef.current;
    loadDemoTraces().then(({ getFallbackDemoTrace }) => {
      const fallback = getFallbackDemoTrace(sample.code, sample.stdin);
      const gdb = !!fallback?.trace?.[0]?.detail?.startsWith('GCC/GDB:');
      // Người học có thể đã sửa code, chạy hoặc rời mẫu trong lúc tải.
      if (!fallback?.trace || runId !== runIdRef.current) return;
      setTrace(gdb ? dropDeletedNodes(hideUninitialized(compactTrace(withHeap(fallback.trace), sample.code), sample.code), sample.code) : fallback.trace);
      setIsDemo(true);
      setSandboxWarning('Bản ghi bài mẫu: đúng với code và input gốc. Nhấn Chạy để thực thi trên backend.');
      reset();
    }, () => { if (runId === runIdRef.current) setError('Không tải được bản ghi của bài mẫu. Nhấn Chạy để thực thi trên backend.'); });
    return null;
  };

  const handleRoleChange = (varName: string, role: string) => {
    setVariableRoles(prev => ({ ...prev, [varName]: role as any }));
  };

  const handleRun = async () => {
    // Save synchronously before any backend request; failed runs are preserved too.
    if (!sampleWorkspace) {
      const saved = saveRun({ code, stdin, mode: executionMode, standard }, undefined, selectedExercise?.id);
      if (saved) { setSavedRun(saved); unsavedDrafts.current.delete(selectedExercise?.id ?? ''); }
      setSaveFailed(!saved);
    }
    setNativeResult(null);
    setMobilePane('result');
    setShowProblem(false);
    setIsLoading(true);
    setIsDemo(false);
    setError(null);
    setCompilationError(undefined);
    setRuntimeError(undefined);
    setSandboxWarning(undefined);
    setRunLimits({ time: false, steps: false });
    setStdout('');
    setTrace([]);
    reset();

    // Tạo ID cho lần chạy này
    runIdRef.current += 1;
    const currentRunId = runIdRef.current;

    try {
      if (!API_BASE) {
        await checkConnection();
        return;
      }
      const response = await executeCode(code, stdin, executionMode, standard);

      // Bỏ qua kết quả nếu người dùng đã nhấn Chạy lần khác
      if (currentRunId !== runIdRef.current) return;

      if (!response.success && response.compilationError) {
        setCompilationError(response.compilationError);
        setTrace([]);
        return;
      }
      if (!response.success && response.runtimeError) {
        setRuntimeError(response.runtimeError);
      }
      setRunLimits({ time: !!response.timeLimitExceeded, steps: !!response.stepLimitExceeded });

      setIsDemo(false);
      connectionCheckId.current += 1;
      setBackendAvailable(true);
      setConnectionError(null);
      setTrace(dropDeletedNodes(hideUninitialized(compactTrace(response.trace, code), code), code));
      setTraceCode(code);
      setTraceStdin(stdin);
      setStdout(response.stdout || '');
      if (response.executionMode === 'run') {
        setNativeResult({ stdout: response.stdout || '', stderr: response.stderr || '', success: response.success });
      }
      setSandboxWarning([response.sandboxWarning, response.visualizationWarning].filter(Boolean).join(" ") || undefined);

      // Auto-assign roles for custom code
      if (response.trace.length > 0) {
        const lastVars = [...response.trace].reverse().find(event => Object.keys(event.variables).length > 0)?.variables || {};
        const autoRoles: Record<string, string> = {};
        const kinds = detectStructures(code);
        let hasArray = false;

        for (const [key, val] of Object.entries(lastVars)) {
          if (Array.isArray(val)) {
            if (!hasArray && !isContainer(kinds[key]?.kind)) {
              autoRoles[key] = 'array'; // Only assign one main array
              hasArray = true;
            }
          } else if (typeof val === 'number') {
            const lower = key.toLowerCase();
            if (lower === 'left' || lower === 'l' || lower === 'start') autoRoles[key] = 'left-pointer';
            else if (lower === 'right' || lower === 'r' || lower === 'end') autoRoles[key] = 'right-pointer';
            else if (lower === 'mid' || (lower === 'm' && ('l' in lastVars || 'left' in lastVars))) autoRoles[key] = 'mid-pointer';
            else if (lower.includes('target') || lower === 'key' || lower === 'x') autoRoles[key] = 'target';
            else if (lower.includes('res') || lower === 'ans') autoRoles[key] = 'result';
          }
        }
        setVariableRoles(autoRoles as VariableRoleMap);
      }

      reset();
    } catch (err: any) {
      if (currentRunId !== runIdRef.current) return;

      setError(err.message || 'Không thể kết nối backend. Chọn bài mẫu để xem bản ghi có sẵn.');
      setTrace([]);
    } finally {
      if (currentRunId === runIdRef.current) {
        setIsLoading(false);
      }
    }
  };

  const runAction = useRef(handleRun);
  runAction.current = handleRun;
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat && !isLoading) void runAction.current();
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [isLoading]);
  const changeMode = (mode: 'run' | 'visualize') => {
    invalidateRun(); setExecutionMode(mode); setTrace([]); setStdout(''); setIsDemo(false);
  };

  const playable = executionMode === 'visualize' && trace.length > 0 && !isStale;
  useEffect(() => { setFrame(null); setRunNotice(''); }, [currentStep, trace]);
  const doStepOver = () => { setIsPlaying(false); goToStep(stepOver(trace, currentStep, traceCode)); };
  const runToLine = (line: number) => {
    const target = nextRunOf(trace, currentStep, line);
    setIsPlaying(false);
    if (target !== undefined) goToStep(target);
    else setRunNotice(trace.some(e => e.line === line && e.callStack.length) ? `Dòng ${line} không chạy thêm lần nào sau bước này.` : `Dòng ${line} không được chạy trong bản ghi này.`);
  };
  const shortcutKey = useRef<(e: KeyboardEvent) => void>(() => {});
  shortcutKey.current = e => {
    const target = e.target as HTMLElement | null;
    if (!playable || isExamOpen || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    const slider = target instanceof HTMLInputElement && target.type === 'range'; // moves by its own arrow keys
    if (slider ? e.key.startsWith('Arrow') : target?.closest?.('input, textarea, select, [contenteditable=true], .monaco-editor, [role=separator]')) return;
    if (document.querySelector('dialog[open]')) return;
    // Space presses the focused button; elsewhere it plays.
    if (e.key === ' ' && target?.closest?.('button, summary, a')) return;
    const key = e.key.toLowerCase();
    if (key === ' ') { if (currentStep < totalSteps - 1 || isPlaying) togglePlay(); }
    else if (key === 'arrowright') next();
    else if (key === 'arrowleft') prev();
    else if (key === 'r') reset();
    else if (key === 'o') doStepOver();
    else return;
    e.preventDefault();
  };
  useEffect(() => {
    const listen = (e: KeyboardEvent) => shortcutKey.current(e);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);

  const focusMode = vizFocus && executionMode === 'visualize';
  useEffect(() => {
    if (!focusMode) return;
    const leave = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) setVizFocus(false); };
    window.addEventListener('keydown', leave);
    return () => window.removeEventListener('keydown', leave);
  }, [focusMode]);

  const saveStatus = sampleWorkspace
    ? 'Bạn đang thử mẫu riêng. Code chính được giữ và lưu trên trình duyệt; chạy mẫu không ghi đè bản lưu chính.'
    : saveFailed
    ? 'Không lưu được trong trình duyệt. Hãy sao chép code để giữ lại.'
    : savedRun && code === savedRun.code && stdin === savedRun.stdin && executionMode === savedRun.mode && standard === savedRun.standard
    ? `Đã lưu code và input ${selectedExercise ? `của bài ${selectedExercise.id} ` : ''}trên trình duyệt lúc ${new Date(savedRun.savedAt).toLocaleTimeString('vi-VN')}. Mở lại ${selectedExercise ? 'bài này' : 'web'} sẽ khôi phục bản này.`
    : savedRun
    ? 'Thay đổi chưa lưu — nhấn Chạy để lưu bản mới.'
    : 'Code và input sẽ tự động lưu trên trình duyệt khi bạn nhấn Chạy.';
  // Short form for the toolbar; the full sentence stays in the tooltip and for screen readers.
  const saveBadge = saveFailed && !sampleWorkspace
    ? { icon: <AlertTriangle size={14} />, text: 'Không lưu được', tone: 'warn' }
    : savedRun && !sampleWorkspace && code === savedRun.code && stdin === savedRun.stdin && executionMode === savedRun.mode && standard === savedRun.standard
    ? { icon: <CheckCircle2 size={14} />, text: `Đã lưu ${new Date(savedRun.savedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`, tone: 'ok' }
    : { icon: <CircleDashed size={14} />, text: sampleWorkspace ? 'Bản thử không lưu' : savedRun ? 'Chưa lưu' : 'Tự lưu khi Chạy', tone: 'muted' };

  const counts = useMemo(() => runningCounts(trace, facts), [trace, facts]);
  const prevEvent = currentStep > 0 ? trace[currentStep - 1] : null;

  if (isCurriPathOpen) {
    return (
      <LazyBoundary what="Lộ trình CTĐT (CurriPath)" onClose={() => setIsCurriPathOpen(false)}>
        <CurriPathWorkspace
          theme={theme}
          toggleTheme={toggleTheme}
          onClose={() => {
            setIsCurriPathOpen(false);
            if (['#ctdt', '#curripath'].includes(window.location.hash.toLowerCase())) {
              window.history.replaceState(null, '', window.location.pathname + window.location.search);
            }
          }}
        />
      </LazyBoundary>
    );
  }

  return (
    <div className={`app-shell text-[var(--text-primary)] ${focusMode ? 'focus-viz' : ''}`}>
      {isExamOpen && <LazyBoundary what="phòng thi" onClose={() => setIsExamOpen(false)}>
        <ExamMode key={examDraft?.id ?? 'lobby'} theme={theme} initialDraft={examDraft} onExit={() => { setIsExamOpen(false); setExamDraft(null); }} />
      </LazyBoundary>}
      <SamplePreview sample={previewSample} onClose={() => setPreviewSample(null)} onTry={handleSelectSample} />
      {bankLoaded && <LazyBoundary what="ngân hàng bài tập" onClose={() => { setIsExerciseBankOpen(false); setBankLoaded(false); }}>
        <ExerciseBankModal
          isOpen={isExerciseBankOpen}
          onClose={() => setIsExerciseBankOpen(false)}
          onSelect={handleSelectExercise}
          onPreview={previewExercise}
        />
      </LazyBoundary>}
      <Header
        theme={theme}
        toggleTheme={toggleTheme}
        onSelectSample={setPreviewSample}
        onOpenExerciseBank={() => { setBankLoaded(true); setIsExerciseBankOpen(true); }}
        onOpenExam={() => setIsExamOpen(true)}
        onOpenCurriPath={() => setIsCurriPathOpen(true)}
        onOpenTutor={() => setTutorOpen(open => !open)}
        isBackendAvailable={backendAvailable}
        onCheckConnection={checkConnection}
        currentCode={code}
      />

      <div className="workspace-toolbar">
        <div className="mode-switch" role="group" aria-label="Chế độ chạy">
          <button aria-pressed={executionMode === 'visualize'} disabled={isLoading} onClick={() => changeMode('visualize')}><Sparkles size={16} />Trực quan hóa</button>
          <button aria-pressed={executionMode === 'run'} disabled={isLoading} onClick={() => changeMode('run')}><Terminal size={16} />Chạy C++</button>
        </div>
        {sampleWorkspace && <span className="sample-pill" title={saveStatus}>
          <FlaskConical size={14} aria-hidden="true" /><span><span className="sample-pill-label">Vùng thử mẫu: </span><b>{sampleWorkspace}</b></span>
          <button onClick={returnToMain}>Quay về code chính</button>
        </span>}
        <span role="status" aria-live="polite" className={`save-status save-${saveBadge.tone}`} title={saveStatus}>
          {saveBadge.icon}<span aria-hidden="true">{saveBadge.text}</span><span className="sr-only">{saveStatus}</span>
        </span>
        <div className="toolbar-end"><SampleSelector onSelect={setPreviewSample} currentCode={code} /></div>
      </div>
      {(connectionError || error) && (
        <div role="alert" className="p-3 bg-red-500/15 border-l-4 border-red-500 text-[var(--text-primary)] flex items-center justify-between text-sm">
          <div><strong>{connectionError ? 'Chưa kết nối máy chủ chạy code' : 'Không thể hoàn tất lần chạy'}</strong>
            <details className="text-xs mt-1"><summary>Chi tiết kỹ thuật</summary><p className="mt-2 break-words">{connectionError || error}</p></details>
          </div>
          <button onClick={checkConnection} className="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded text-xs transition-colors ml-4 whitespace-nowrap">
            Kiểm tra lại kết nối
          </button>
        </div>
      )}
      {(compilationError || runtimeError) && <div role="alert" className="p-3 bg-red-500/15 text-red-500 whitespace-pre-wrap">{compilationError || runtimeError}</div>}
      {isStale && (
        <div className="notice-amber px-4 py-2 text-sm flex justify-center items-center gap-4">
          <span>Code hoặc input đã thay đổi. Kết quả đã cũ — cần chạy lại.</span>
          <button onClick={handleRun} className="notice-action px-3 py-1 rounded text-xs font-semibold">
            Chạy lại để cập nhật
          </button>
        </div>
      )}

      <div className="pane-tabs" role="group" aria-label="Khung đang xem">
        <button aria-pressed={mobilePane === 'code'} onClick={() => setMobilePane('code')}><Code2 size={16} />Code</button>
        <button aria-pressed={mobilePane === 'result'} onClick={() => setMobilePane('result')}>{executionMode === 'run' ? <><Terminal size={16} />Kết quả</> : <><Sparkles size={16} />Trực quan</>}</button>
      </div>

      <div className="workspace-grid" data-pane={mobilePane} style={{ '--split': `${split}%` } as CSSProperties}>
        <div className="editor-pane workspace-pane">
          <div className="editor-toolbar">
            {selectedExercise ? <div className="pane-switch" role="tablist" aria-label="Khung bên trái">
              <button role="tab" aria-selected={showProblem} onClick={() => setShowProblem(true)}><BookOpen size={15} aria-hidden="true" />Đề bài</button>
              <button role="tab" aria-selected={!showProblem} onClick={() => setShowProblem(false)}><Code2 size={15} aria-hidden="true" />Code</button>
            </div> : <span className="file-label"><Code2 size={16} />{sampleWorkspace ? 'Mẫu đang thử.cpp' : 'Code của tôi.cpp'}</span>}
            {selectedExercise && <span className="exercise-chip" title={`[${selectedExercise.id}] ${selectedExercise.title}`}>{selectedExercise.id}</span>}
            <select aria-label="Chuẩn C++" value={standard} disabled={isLoading} onChange={e => { invalidateRun(); setStandard(e.target.value as 'gnu++17' | 'gnu++20'); setTrace([]); setStdout(''); }}>
              <option value="gnu++17">GNU++17</option><option value="gnu++20">GNU++20</option>
            </select>
            <button className="run-button" onClick={handleRun} disabled={isLoading} title="Chạy (Ctrl + Enter)" aria-label="Chạy">
              {isLoading ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
              {isLoading ? 'Đang chạy…' : 'Chạy'}
            </button>
          </div>
          {selectedExercise && <div className="problem-pane" role="tabpanel" aria-label="Đề bài" hidden={!showProblem}>
            <div className="problem-head">
              <h2>[{selectedExercise.id}] {selectedExercise.title}</h2>
              <button onClick={() => openWorkspace(null)} className="icon-button" aria-label="Ẩn đề bài" title="Bỏ chọn bài tập, quay về code tự do"><X size={16} /></button>
            </div>
            <ExerciseStatement key={selectedExercise.id} exercise={selectedExercise} onUseInput={value => { editInput(value); setShowProblem(false); }} />
            <div className="problem-actions">
              {selectedExercise.hints && selectedExercise.hints.length > 0 && (
                <button onClick={() => setShowHints(!showHints)} aria-expanded={showHints}>💡 {showHints ? 'Ẩn gợi ý' : `Xem gợi ý (${selectedExercise.hints.length})`}</button>
              )}
              {EXERCISE_SOLUTIONS[selectedExercise.id] && <button onClick={() => previewExercise(selectedExercise)}>📜 Xem code mẫu</button>}
              <button className="problem-go" onClick={() => setShowProblem(false)}><Code2 size={15} aria-hidden="true" />Viết code</button>
            </div>
            {showHints && selectedExercise.hints && selectedExercise.hints.length > 0 && (
              <div className="pl-4 border-l-2 border-[var(--accent)] text-xs text-[var(--text-primary)] flex flex-col gap-2">
                {selectedExercise.hints.map((hint, i) => <p key={i}><strong>Gợi ý {i + 1}:</strong> {hint}</p>)}
              </div>
            )}
          </div>}
          <div className="editor-content" hidden={!!selectedExercise && showProblem}>
            <CodeEditor
              code={code}
              onChange={editCode}
              theme={theme}
              executionStep={currentStep}
              currentLine={isStale || (currentEvent?.event === 'stdout' && currentEvent.callStack.length === 0) ? undefined : currentEvent?.line}
              error={compilationError}
              frameLine={playable && frame !== null ? frameLine(trace, currentStep, frame, traceCode) : undefined}
              highlightName={playable && hoverName && currentEvent && hoverName in currentEvent.variables ? hoverName : undefined}
              onHoverName={setHoverName}
              onLineNumber={playable ? runToLine : undefined}
            />
          </div>
          <div className="stdin-pane" hidden={!!selectedExercise && showProblem}>
            <StdinInput value={stdin} onChange={editInput} />
          </div>
        </div>

        <Splitter direction="columns" label="Độ rộng khung code" value={split} min={25} max={75} step={2} initial={45} onChange={setSplit}
          fromPointer={(x, _y, bar) => {
            const grid = bar.parentElement!.getBoundingClientRect();
            return (x - grid.left) / grid.width * 100;
          }} />

        <div className="result-pane workspace-pane">
          {executionMode === 'run' ? <section className="native-output" aria-label="Kết quả chạy C++">
            <div className="panel-heading"><Terminal size={17} /><h2>Kết quả chương trình</h2><span>{nativeResult ? (nativeResult.success ? 'Hoàn tất' : 'Có lỗi') : 'Sẵn sàng'}</span></div>
            {nativeResult ? <div className="output-body"><p className="eyebrow">STDOUT</p><pre>{nativeResult.stdout || '(Không có đầu ra)'}</pre>{nativeResult.stderr && <><p className="eyebrow mt-6">STDERR</p><pre>{nativeResult.stderr}</pre></>}</div> : <div className="empty-workspace">
              <div className="empty-icon"><Terminal size={30} /></div><p className="eyebrow">TỪ Ý TƯỞNG ĐẾN KẾT QUẢ</p><h2>Thử nghiệm ý tưởng của bạn</h2><p>Viết code, nhập dữ liệu và nhấn Chạy.<br />Kết quả sẽ xuất hiện tại đây.</p><kbd>Ctrl + Enter</kbd>
            </div>}
          </section> : <>
          <div className="viz-slot">
            <VisualizationPanel
              prevEvent={isStale ? null : prevEvent}
              nextEvent={isStale ? null : trace[currentStep + 1]}
              code={traceCode}
              event={isStale ? null : currentEvent}
              variableRoles={variableRoles}
              isDemo={isDemo}
              trace={trace}
              step={currentStep}
              facts={facts}
              hoverName={hoverName}
              onHoverName={setHoverName}
              focusMode={focusMode}
              onToggleFocus={() => setVizFocus(on => !on)}
            />
          </div>
          {currentEvent && !isStale && <div className={`step-explanation ${explainOpen ? 'is-open' : ''}`} aria-live="polite">
            <div className="step-explanation-head">
              <strong>{currentEvent.event === 'stdout' && currentEvent.callStack.length === 0 ? 'Đầu ra cuối bản ghi' : `Dòng ${currentEvent.line}`} · Bước {currentStep + 1}/{totalSteps}</strong>
              {currentStep === totalSteps - 1 && <span className="text-xs text-[var(--accent)]">Đã đến cuối bản ghi{runtimeError ? ' — chương trình có lỗi, xem thông báo phía trên.' : '.'}</span>}
              <button className="viz-tool ml-auto" aria-expanded={explainOpen} onClick={() => setExplainChoice(explainOpen ? 'closed' : 'open')}>
                {explainOpen ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronUp size={14} aria-hidden="true" />}{explainOpen ? 'Thu gọn giải thích' : 'Mở giải thích'}
              </button>
            </div>
            {explainOpen && <SimpleStepExplanation event={currentEvent} previous={prevEvent} nextEvent={trace[currentStep + 1]} code={traceCode} trace={trace} counts={counts[currentStep]} />}
          </div>}
          </>}
        </div>
      </div>

      {executionMode === 'visualize' && <>
      <BottomTabs
        leading={<ControlBar
        hideRun
        onRun={handleRun}
        isLoading={isLoading}
        isPlaying={isPlaying}
        togglePlay={togglePlay}
        onNext={next}
        onPrev={prev}
        onReset={reset}
        currentStep={currentStep}
        totalSteps={totalSteps}
        onSeek={goToStep}
        speed={speed}
        onSpeedChange={setSpeed}
        hasTrace={trace.length > 0 && !isStale}
        onStepOver={doStepOver}
        facts={facts}
        skipInput={readsInput ? skipInput : undefined}
        onSkipInput={on => setSkipInput(on ? 'yes' : 'no')}
        notice={runNotice}
        info={!isStale && trace.length > 0 ? <TraceSummary trace={trace} facts={facts} /> : undefined}
      />}
        event={isStale ? null : currentEvent}
        prevEvent={prevEvent}
        nextEvent={trace[currentStep + 1]}
        variableRoles={variableRoles}
        onRoleChange={handleRoleChange}
        stdout={isStale ? "" : stdout}
        compilationError={compilationError}
        runtimeError={runtimeError}
        sandboxWarning={sandboxWarning}
        code={code}
        trace={isStale ? [] : trace}
        step={currentStep}
        frame={frame}
        onSelectFrame={setFrame}
      />
      </>}

      {tutorOpen ? <LazyBoundary what="gia sư" onClose={() => setTutorOpen(false)}><TutorPanel onClose={() => setTutorOpen(false)} context={{
        code: trace.length && !isStale ? traceCode : code,
        trace: isStale ? [] : trace,
        step: currentStep,
        stdin: traceStdin,
        exercise: selectedExercise,
        runtimeError, compilationError,
        timeLimitExceeded: runLimits.time, stepLimitExceeded: runLimits.steps,
      }} /></LazyBoundary> : null}
    </div>
  );
}

export default App;
