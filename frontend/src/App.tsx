import { useCallback, useEffect, useState } from 'react';
import {
  apiClient,
  type CurriculumDetail,
  type CurriculumSummary,
  type HasseResponse,
  type SavedPlan,
  type ScheduleResponse,
  type TermParity,
  type TokenResponse,
  type UserInfo,
} from './api/client';
import { AuthModal } from './components/AuthModal';
import { CareerTab } from './components/CareerTab';
import { CurriculumTab } from './components/CurriculumTab';
import { Header, type ActiveTab } from './components/Header';
import { ImpactTab } from './components/ImpactTab';
import { PlannerTab, type PlannerConfig } from './components/PlannerTab';

const TOKEN_KEY = 'curripath_jwt';
const THEME_KEY = 'curripath_theme';

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' ? 'light' : 'dark';
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>('curriculum');
  const [backendOnline, setBackendOnline] = useState(true);
  const [apiUrlInput, setApiUrlInput] = useState(() => apiClient.getBaseUrl());
  const [user, setUser] = useState<UserInfo | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  const [curricula, setCurricula] = useState<CurriculumSummary[]>([]);
  const [activeCurriculum, setActiveCurriculum] = useState<CurriculumDetail | null>(null);
  const [hasse, setHasse] = useState<HasseResponse | null>(null);
  const [cycle, setCycle] = useState<string[] | null>(null);
  const [passed, setPassed] = useState<string[]>([]);
  const [forcedCourses, setForcedCourses] = useState<string[]>([]);
  const [schedule, setSchedule] = useState<ScheduleResponse | null>(null);
  const [scheduledStartParity, setScheduledStartParity] = useState<TermParity>('odd');
  const [savedPlans, setSavedPlans] = useState<SavedPlan[]>([]);

  const [plannerConfig, setPlannerConfig] = useState<PlannerConfig>({
    algorithm: 'list_heuristic',
    maxCourses: 7,
    maxCredits: 22,
    startParity: 'odd',
    useParity: true,
    useCoreqs: true,
  });

  // Sync Dark / Light class on <html> (identical to CodeLens)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const refreshPlans = useCallback(async () => {
    if (!apiClient.getToken()) {
      setSavedPlans([]);
      return;
    }
    try {
      const list = await apiClient.listPlans();
      setSavedPlans(list);
    } catch {
      setSavedPlans([]);
    }
  }, []);

  const loadCurriculumById = useCallback(async (id: string) => {
    try {
      const detail = await apiClient.getCurriculum(id);
      setActiveCurriculum(detail);
      setPassed([]);
      setForcedCourses([]);
      setSchedule(null);
      setCycle(null);
      const h = await apiClient.hasse(id, { passed: [] });
      setHasse(h);
    } catch {
      // Keep UI responsive
    }
  }, []);

  const loadCatalog = useCallback(
    async (selectId?: string) => {
      try {
        const list = await apiClient.listCurricula();
        setCurricula(list);
        setBackendOnline(true);
        const target = selectId ?? (list[0]?.id || 'vju_cse');
        if (target) {
          await loadCurriculumById(target);
        }
      } catch {
        setBackendOnline(false);
      }
    },
    [loadCurriculumById],
  );

  // Restore JWT session & load initial catalog
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      apiClient.setToken(token);
      apiClient
        .me()
        .then((u) => {
          setUser(u);
          void refreshPlans();
        })
        .catch(() => {
          localStorage.removeItem(TOKEN_KEY);
          apiClient.setToken(null);
        });
    }
    void loadCatalog();
  }, [loadCatalog, refreshPlans]);

  // Refresh Hasse diagram whenever `passed` changes for valid curricula
  useEffect(() => {
    if (!activeCurriculum || cycle) return;
    let cancelled = false;
    apiClient
      .hasse(activeCurriculum.id, {
        passed,
        custom_csv: activeCurriculum.id === 'custom' ? activeCurriculum.csv_content : null,
        custom_name: activeCurriculum.name,
        custom_institution: activeCurriculum.institution,
      })
      .then((h) => {
        if (!cancelled) setHasse(h);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeCurriculum, passed, cycle]);

  const handleTogglePassed = useCallback((code: string) => {
    setPassed((prev) =>
      prev.includes(code) ? prev.filter((x) => x !== code) : [...prev, code],
    );
  }, []);

  function handleAuthenticated(resp: TokenResponse) {
    apiClient.setToken(resp.access_token);
    localStorage.setItem(TOKEN_KEY, resp.access_token);
    setUser(resp.user);
    void refreshPlans();
  }

  function handleLogout() {
    apiClient.setToken(null);
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
    setSavedPlans([]);
  }

  function handleSendToPlanner(courses: string[]) {
    setForcedCourses((prev) => Array.from(new Set([...prev, ...courses])));
    setSchedule(null);
    setActiveTab('planner');
  }

  async function handleLoadSavedPlan(plan: SavedPlan) {
    try {
      let detail = activeCurriculum;
      if (!detail || detail.id !== plan.curriculum_id) {
        detail = await apiClient.getCurriculum(plan.curriculum_id);
        setActiveCurriculum(detail);
        setCycle(null);
      }
      setPassed(plan.passed_courses);
      const cmap = new Map(detail.courses.map((c) => [c.code, c]));
      const perTermCredits = plan.semesters.map((sem) =>
        sem.reduce((acc, code) => acc + (cmap.get(code)?.credits ?? 0), 0),
      );
      const officialTerms = detail.courses
        .map((c) => c.recommended_term)
        .filter((t): t is number => t != null);
      const officialMax = officialTerms.length > 0 ? Math.max(...officialTerms) : null;
      setSchedule({
        status: 'feasible',
        semesters: plan.semesters,
        total_semesters: plan.semesters.length,
        lb: plan.semesters.length,
        ub: plan.semesters.length,
        gap: 0,
        runtime_ms: 0,
        algorithm: 'saved_plan',
        stop_reason: `Khôi phục: ${plan.title}`,
        nodes_explored: 0,
        warning: null,
        official_comparison: {
          official_semesters: officialMax,
          optimized_semesters: plan.semesters.length,
          saved_semesters: officialMax != null ? officialMax - plan.semesters.length : null,
          per_term_credits: perTermCredits,
          total_scheduled_credits: perTermCredits.reduce((a, b) => a + b, 0),
        },
      });
      setScheduledStartParity(plannerConfig.startParity);
    } catch {
      // Ignore if custom curriculum no longer exists
    }
  }

  return (
    <div className="app-shell">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        theme={theme}
        toggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        backendOnline={backendOnline}
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
      />

      {!backendOnline && (
        <div className="notice-amber px-4 py-2 text-xs flex flex-wrap items-center gap-2 border-b border-amber-500/40">
          <span>
            <b>Chưa kết nối được CurriPath API</b> (nếu mới mở máy chủ Render miễn phí có thể cần ~30–50 giây để đánh thức, hoặc nhập địa chỉ API):
          </span>
          <input
            type="url"
            value={apiUrlInput}
            onChange={(e) => setApiUrlInput(e.target.value)}
            placeholder="https://curripath-api.onrender.com"
            className="h-7 px-2 rounded-md border border-amber-500/50 bg-[var(--bg-panel)] text-[var(--text-primary)] text-xs min-w-[240px]"
          />
          <button
            type="button"
            onClick={() => {
              apiClient.setBaseUrl(apiUrlInput);
              void loadCatalog();
            }}
            className="notice-action h-7 px-3 rounded-md text-xs font-semibold"
          >
            Kết nối lại
          </button>
        </div>
      )}

      {activeTab === 'curriculum' && (
        <CurriculumTab
          curricula={curricula}
          activeCurriculum={activeCurriculum}
          hasse={hasse}
          passed={passed}
          theme={theme}
          user={user}
          onSelectCurriculum={(id) => void loadCurriculumById(id)}
          onCustomValidated={(cur, h, cyc) => {
            setActiveCurriculum(cur);
            setHasse(h);
            setCycle(cyc);
            setPassed([]);
            setForcedCourses([]);
            setSchedule(null);
          }}
          onCatalogChanged={(id) => void loadCatalog(id)}
          onTogglePassed={handleTogglePassed}
          onSetPassed={setPassed}
          cycle={cycle}
        />
      )}

      {activeTab === 'planner' && (
        <PlannerTab
          curriculum={activeCurriculum}
          passed={passed}
          forcedCourses={forcedCourses}
          config={plannerConfig}
          schedule={schedule}
          scheduledStartParity={scheduledStartParity}
          user={user}
          savedPlans={savedPlans}
          onConfigChange={setPlannerConfig}
          onRemoveForced={(code) =>
            setForcedCourses((prev) => prev.filter((c) => c !== code))
          }
          onScheduleComputed={(res, parityUsed) => {
            setSchedule(res);
            setScheduledStartParity(parityUsed);
          }}
          onLoadPlan={(plan) => void handleLoadSavedPlan(plan)}
          onPlansChanged={() => void refreshPlans()}
          onOpenAuth={() => setAuthOpen(true)}
        />
      )}

      {activeTab === 'career' && (
        <CareerTab
          curriculum={activeCurriculum}
          passed={passed}
          theme={theme}
          onSendToPlanner={handleSendToPlanner}
        />
      )}

      {activeTab === 'impact' && (
        <ImpactTab
          curriculum={activeCurriculum}
          baseline={schedule}
          passed={passed}
          forcedCourses={forcedCourses}
          config={plannerConfig}
          onGoToPlanner={() => setActiveTab('planner')}
        />
      )}

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}
