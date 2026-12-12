# CurriPath (Đề tài 05) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build **CurriPath** (Đề tài 05, Toán rời rạc) as a standalone 3-tier web application cloned from CodeLens's React/Vite/Tailwind Dark+Light UI shell at `/Users/kaztran/.gemini/antigravity/scratch/curripath`, satisfying `F1–F6`, `T1–T7`, `N1–N3`, `M1–M7` (including zero-`sorry` Lean 4 proof), and `R1–R9`.

**Architecture:** Three strictly separated layers: (1) pure-Python core library `curripath_core` (`core/`) implementing all graph, scheduling, set-cover, and impact algorithms from scratch with bitsets and Branch & Bound; (2) FastAPI + SQLite + ReportLab PDF service (`api/`) enforcing Guest/Student/Staff RBAC; (3) React 19 + Vite + Tailwind v4 + Cytoscape.js UI (`frontend/`) inheriting CodeLens's visual tokens and compact workspace shell, plus standalone Lean 4 proof (`lean/`) and fixed-seed benchmarks (`benchmarks/`).

**Tech Stack:** Python 3.11+ (`openpyxl`, `pytest`, `pytest-cov`, `hypothesis`, `mypy`, `mutmut`, dev oracles `networkx` & `ortools`), FastAPI, Uvicorn, SQLite, ReportLab (with Unicode Vietnamese TTF), React 19, TypeScript, Vite, Tailwind v4, Cytoscape.js, Lean 4 (`lake`), Docker Compose, GitHub Actions.

**Spec:** `/Users/kaztran/.gemini/antigravity/brain/75c85781-c2f9-474e-b977-0066a16a7f26/curripath_design.md` (copied into `docs/superpowers/specs/2026-12-12-curripath-design.md` in Task 1).

## Global Constraints

- **R1 (No external solver in core):** `core/src/curripath_core/` MUST NOT import `networkx`, `ortools`, `scipy`, or `pulp`; those live strictly in `tests/` and `benchmarks/` as reference oracles.
- **R2 (3-tier separation):** `core/` has zero FastAPI/HTTP/DB imports; `api/` delegates all algorithmic work to `curripath_core`; `frontend/` talks to `api/` only via HTTP JSON/PDF.
- **R3 (Testing gates):** `pytest --cov=curripath_core --cov-branch` MUST achieve **≥ 85% branch coverage**; all 7 M2 invariants MUST have `Hypothesis` property tests; `mutmut` MUST be run on at least `graph.py` with kill-rate reported.
- **M4 (Optimization metadata):** Every optimization solver returns `(status, lb, ub, gap, runtime_ms, stop_reason)` with `gap = (ub - lb) / max(1e-9, abs(ub))` for minimization (`lb <= ub`, reversed role from maximization per page 5 of PDF).
- **M6 (Lean 4):** `lean/CurriPath/TopoAcyclic.lean` MUST compile cleanly under `lake build` with **zero `sorry`** and no Mathlib download.
- **N3 (Performance bar):** Bitset DAG transitive closure + reduction on 5,000 nodes / 25,000 edges MUST finish in **< 60s** and be **≥ 10× faster than NetworkX**.
- **R4 / R5:** All random generators take an explicit fixed `seed`; `data/SOURCES.md` records URL, institution, license/public availability, and access date for all ≥ 4 real curricula.

## Review Focus

1. **Mixed strict-prereq + coreq cycle ($s(a) < s(b)$ and $s(b) \le s(a)$):** `R` alone is acyclic, yet the combined system is unsatisfiable — `find_cycle` / `validate_curriculum` must detect and report the cycle cleanly (pinned in Task 3).
2. **Infeasible constraints ($tc(c) > L$ or $m_j > |G_j|$ or parity conflict):** `schedule_branch_and_bound` and `schedule_list_heuristic` must return `status="infeasible"` with clear Vietnamese reason rather than looping or crashing (pinned in Task 4).
3. **Vietnamese Windows CSV UTF-8 BOM (`\ufeff`), extra whitespace, and blank Excel rows:** `load_curriculum_csv` / `load_curriculum_xlsx` must strip BOM/whitespace and ignore empty rows without throwing 500 (pinned in Task 2).
4. **Partial/complete satisfaction of elective groups $(G_j, m_j)$ by already-passed transcript courses:** Remaining quota must clamp at $\max(0, m_j - |\text{passed} \cap G_j|)$ and passed courses must never be re-scheduled (pinned in Task 4).
5. **Uncoverable target skills in F4 ($K^* \not\subseteq \bigcup K(c)$):** `recommend_electives_greedy` and `recommend_electives_exact` must terminate cleanly, cover all coverable skills optimally, and list `uncoverable_skills` (pinned in Task 5).

---

### Task 1: Project Scaffold (Clone CodeLens UI Shell & 3-Tier Setup)

**Files:**
- Create: `/Users/kaztran/.gemini/antigravity/scratch/curripath/` (cloned from `/Users/kaztran/.gemini/antigravity/scratch/codelens`, re-initialized with fresh git repo)
- Remove from clone: `backend/`, `runner/`, `seb/`, `scripts/`, CodeLens C++ components & data files
- Keep from clone: `frontend/package.json`, `frontend/vite.config.ts`, `frontend/tsconfig*.json`, `frontend/src/styles/globals.css`, `frontend/src/components/ThemeToggle.tsx`
- Create: `core/pyproject.toml`, `core/src/curripath_core/__init__.py`, `api/pyproject.toml`, `api/src/curripath_api/__init__.py`
- Create: `docs/superpowers/specs/2026-12-12-curripath-design.md`, `docs/superpowers/plans/2026-12-12-curripath-plan.md`

**Interfaces:**
- Produces: Working Python virtualenv `.venv/` with editable installs of `curripath_core` and `curripath_api`, plus clean `frontend/` ready for CurriPath components.

- [ ] **Step 1: Clone CodeLens into `/Users/kaztran/.gemini/antigravity/scratch/curripath` and reset git history**
  Copy `/Users/kaztran/.gemini/antigravity/scratch/codelens` (excluding `.git`, `node_modules`, `dist`, `backend`, `runner`, `seb`, `scripts`), remove CodeLens-specific C++ frontend files (`src/tutor/`, `src/engine/`, `src/data/`, `src/components/*` except `ThemeToggle.tsx`, `public/lo-trinh/`, `public/seb-quit.html`, `*.test.*`), copy spec & plan into `docs/superpowers/`, and run `git init -b main`.

- [ ] **Step 2: Create `core/pyproject.toml` and `api/pyproject.toml`**
  Configure `core` (`requires-python = ">=3.11"`, runtime dep `openpyxl>=3.1`, dev deps `pytest`, `pytest-cov`, `hypothesis`, `mypy`, `networkx`, `ortools`, `mutmut`) and `api` (runtime deps `curripath-core`, `fastapi>=0.115`, `uvicorn>=0.32`, `python-multipart`, `reportlab>=4.2`, dev dep `httpx`). Enable strict `mypy` and `branch = true` in `[tool.coverage.run]`.

- [ ] **Step 3: Provision `.venv` and verify tooling**
  Run: `python3 -m venv .venv && .venv/bin/pip install -e ./core[dev] -e ./api[dev] && .venv/bin/pytest --version && .venv/bin/mypy --version`
  (If host Python 3.15 lacks a prebuilt `ortools` wheel, install core+api+pytest+hypothesis+networkx+mypy in `.venv` and note `ortools` verified via Docker/CI Python 3.12.)
  Expected: `pytest`, `mypy`, `fastapi`, `reportlab`, `openpyxl`, `hypothesis`, `networkx` import cleanly.

- [ ] **Step 4: Commit scaffold**
  Run: `git add -A && git commit -m "chore: scaffold curripath 3-tier repo from CodeLens UI shell"`

---

### Task 2: Core Data Models & CSV/XLSX Curriculum I/O (`models.py`, `io.py`)

**Files:**
- Create: `core/src/curripath_core/models.py`
- Create: `core/src/curripath_core/io.py`
- Test: `core/tests/test_io.py`

**Interfaces:**
- Produces (`models.py`):
  - `Parity = Literal["any", "odd", "even"]`
  - `@dataclass(frozen=True) class Course(code: str, name: str, credits: int, prereqs: tuple[str, ...] = (), coreqs: tuple[str, ...] = (), parity: Parity = "any", elective_group: str | None = None, skills: tuple[str, ...] = (), recommended_term: int | None = None)`
  - `@dataclass(frozen=True) class ElectiveGroup(group_id: str, required_count: int, name: str = "")`
  - `@dataclass(frozen=True) class Curriculum(name: str, institution: str, courses: tuple[Course, ...], elective_groups: tuple[ElectiveGroup, ...] = ())` with helper `.course_map() -> dict[str, Course]`
  - `@dataclass(frozen=True) class ValidationIssue(row: int | None, field: str, message: str)`
  - `class CurriculumValidationError(ValueError)` holding `issues: tuple[ValidationIssue, ...]`
  - `@dataclass(frozen=True) class ScheduleConstraints(max_courses: int | None = None, max_credits: int | None = None, start_term_parity: Literal["odd", "even"] = "odd", forced_courses: frozenset[str] = frozenset(), min_term_for_course: dict[str, int] = field(default_factory=dict), use_parity: bool = True, use_coreqs: bool = True)`
  - `@dataclass(frozen=True) class ScheduleResult(status: Literal["optimal", "feasible", "infeasible", "timeout"], semesters: tuple[tuple[str, ...], ...], total_semesters: int, lb: int, ub: int | None, gap: float | None, runtime_ms: float, algorithm: str, stop_reason: str = "", nodes_explored: int = 0, warning: str | None = None)`
  - `@dataclass(frozen=True) class SkillCoverResult(status: Literal["optimal", "feasible", "infeasible", "timeout"], selected_courses: tuple[str, ...], total_credits: int, covered_skills: frozenset[str], uncoverable_skills: frozenset[str], lb: float, ub: float | None, gap: float | None, runtime_ms: float, algorithm: str)`
  - `@dataclass(frozen=True) class ImpactResult(failed_courses: tuple[str, ...], fail_term: int, baseline_semesters: int, new_semesters: int, delay_semesters: int, affected_courses: tuple[tuple[str, int, int], ...], new_schedule: ScheduleResult, warning: str | None = None)`
- Produces (`io.py`):
  - `load_curriculum_csv(content: str | bytes, name: str = "Uploaded", institution: str = "") -> Curriculum`
  - `load_curriculum_xlsx(data: bytes, name: str = "Uploaded", institution: str = "") -> Curriculum`
  - `validate_curriculum(curriculum: Curriculum) -> list[ValidationIssue]`
  - `curriculum_to_csv(curriculum: Curriculum) -> str`

- [ ] **Step 1: Write failing tests in `core/tests/test_io.py`**
  Include tests for: valid CSV with semicolons for `prereqs`/`coreqs`/`skills` and optional `elective_groups` column syntax (`G1:2`); **UTF-8 BOM (`\ufeff`) + whitespace + blank lines (Review Focus #3)**; XLSX round-trip with 2 sheets (`courses` + `elective_groups`); invalid credits (`<= 0`), unknown prereq code, duplicate course code, invalid parity, and `required_count > len(group)` all producing structured `CurriculumValidationError` with exact row & field.

- [ ] **Step 2: Run test to verify it fails**
  Run: `.venv/bin/pytest core/tests/test_io.py -v`
  Expected: FAIL (`ModuleNotFoundError`).

- [ ] **Step 3: Implement `models.py` and `io.py`**
  Use stdlib `csv` + `io.StringIO` for CSV and `openpyxl.load_workbook(BytesIO(data), data_only=True)` for XLSX. Strip BOM (`utf-8-sig`), trim headers/values, skip blank rows, validate all fields and cross-references via `validate_curriculum`.

- [ ] **Step 4: Verify tests and strict mypy pass**
  Run: `.venv/bin/pytest core/tests/test_io.py -v && .venv/bin/mypy core/src`
  Expected: PASS, 0 mypy errors.

- [ ] **Step 5: Commit**
  Run: `git add core/src/curripath_core/models.py core/src/curripath_core/io.py core/tests/test_io.py && git commit -m "feat(core): add curriculum models and resilient CSV/XLSX I/O"`

---

### Task 3: Graph Algorithms — Topo Sort, Cycle Extraction, Warshall & Bitset Hasse (`graph.py`)

**Files:**
- Create: `core/src/curripath_core/graph.py`
- Test: `core/tests/test_graph.py`

**Interfaces:**
- Consumes: `Curriculum`, `Course` from `curripath_core.models`.
- Produces (`graph.py`):
  - `find_cycle(nodes: Sequence[str], edges: Sequence[tuple[str, str]]) -> list[str] | None` — 3-color DFS returning closed cycle `[u, ..., u]` or `None`.
  - `find_mixed_cycle(nodes: Sequence[str], strict_edges: Sequence[tuple[str, str]], weak_edges: Sequence[tuple[str, str]]) -> list[str] | None` — detects any cycle containing ≥ 1 strict edge (`R`) combined with corequisites (`Q`) via Tarjan SCC (a mixed cycle exists iff some SCC of `R ∪ Q` contains an edge of `R`).
  - `topo_sort_kahn(nodes: Sequence[str], edges: Sequence[tuple[str, str]]) -> list[str]` (raises `CycleError(cycle: list[str])` if cyclic).
  - `topo_sort_dfs(nodes: Sequence[str], edges: Sequence[tuple[str, str]]) -> list[str]` (raises `CycleError(cycle: list[str])` if cyclic).
  - `warshall_matrix(n: int, edges: Sequence[tuple[int, int]]) -> list[list[bool]]` — textbook $O(n^3)$.
  - `warshall_bitset(n: int, edges: Sequence[tuple[int, int]]) -> list[int]` — $O(n^2 \cdot n/w)$ using Python `int` bitmasks.
  - `dag_closure_bitset(n: int, edges: Sequence[tuple[int, int]], topo_order: Sequence[int] | None = None) -> list[int]` — reverse-topological bitset OR (`reach[u] |= reach[v] | (1 << v)`).
  - `dag_reduction_bitset(n: int, edges: Sequence[tuple[int, int]], topo_order: Sequence[int] | None = None) -> tuple[list[tuple[int, int]], list[int]]` — returns `(hasse_edges, closure_bitmasks)` where `(u, v)` is kept iff `(v_bit & indirect_u) == 0` with `indirect_u = OR_{w in out[u]} reach[w]`.
  - `compute_hasse_layers(curriculum: Curriculum, passed: AbstractSet[str] = frozenset()) -> HasseLayout` returning Hasse edges, layer index per course (`0` for no prereqs, `1 + max(layer(p))`), and status (`"completed" | "eligible" | "locked"`).

- [ ] **Step 1: Write failing tests in `core/tests/test_graph.py`**
  Include:
  - Unit tests for Kahn, DFS, `find_cycle`, `warshall_matrix`, `warshall_bitset`, `dag_closure_bitset`, `dag_reduction_bitset`, `compute_hasse_layers`.
  - **Review Focus #1 test:** `R = [(A, B)]`, `Q = [(B, A)]` — `find_cycle(R)` is `None`, while `find_mixed_cycle(R, Q)` returns `[A, B, A]`; mutual coreq `Q = [(A, B), (B, A)]` with `R = []` returns `None`.
  - NetworkX oracle comparison on random DAGs (`nx.transitive_closure` & `nx.transitive_reduction`).
  - **Hypothesis property tests (M2 invariants #1, #2, #3):** random directed graphs (cyclic and acyclic) verifying: (a) acyclic iff Kahn & DFS succeed and every edge satisfies `pos[u] < pos[v]`; (b) cyclic returns a genuine cycle in `E`; (c) `warshall_matrix == warshall_bitset == dag_closure_bitset`; (d) `closure(reduction(G)) == closure(G)` and removing any edge from `reduction(G)` strictly shrinks closure; (e) permuting node indices yields the exact same Hasse edge set (T7 uniqueness).

- [ ] **Step 2: Run test to verify it fails**
  Run: `.venv/bin/pytest core/tests/test_graph.py -v`
  Expected: FAIL (`ModuleNotFoundError`).

- [ ] **Step 3: Implement `graph.py`**
  Implement all functions using iterative DFS (no Python recursion limit crash on 5,000-node chains!), Tarjan SCC for `find_mixed_cycle`, and Python `int` bitsets in `dag_closure_bitset` / `dag_reduction_bitset` (avoiding inner per-edge loops by computing `indirect_u = bitwise OR of reach[w]` for `w in adj[u]` once per node `u`, then filtering `v in adj[u]` where `not ((indirect_u >> v) & 1)`).

- [ ] **Step 4: Verify tests and mypy pass**
  Run: `.venv/bin/pytest core/tests/test_graph.py -v && .venv/bin/mypy core/src`
  Expected: PASS (all unit, NetworkX oracle, and Hypothesis tests).

- [ ] **Step 5: Commit**
  Run: `git add core/src/curripath_core/graph.py core/tests/test_graph.py && git commit -m "feat(core): implement graph algorithms, bitset Hasse reduction, and M2 property tests"`

---

### Task 4: Scheduling Engine (`scheduling.py`)

**Files:**
- Create: `core/src/curripath_core/scheduling.py`
- Test: `core/tests/test_scheduling.py`

**Interfaces:**
- Consumes: `Curriculum`, `ScheduleConstraints`, `ScheduleResult` from `models.py`; `topo_sort_kahn`, `find_mixed_cycle`, `dag_reduction_bitset` from `graph.py`.
- Produces (`scheduling.py`):
  - `schedule_unbounded(curriculum: Curriculum, passed: AbstractSet[str] = frozenset()) -> ScheduleResult` (T2: exact longest-path DP when $k=\infty, L=\infty$).
  - `is_intree_forest(nodes: Sequence[str], edges: Sequence[tuple[str, str]]) -> bool` and `is_outtree_forest(nodes: Sequence[str], edges: Sequence[tuple[str, str]]) -> bool`.
  - `schedule_hu(curriculum: Curriculum, max_courses: int, passed: AbstractSet[str] = frozenset()) -> ScheduleResult` (T5: optimal on in-trees and reversed out-trees; raises `ValueError` if not a forest).
  - `schedule_coffman_graham(curriculum: Curriculum, max_courses: int, passed: AbstractSet[str] = frozenset()) -> ScheduleResult` (T3: lexicographic labels on transitive reduction + list schedule; optimal when $k=2$).
  - `schedule_list_heuristic(curriculum: Curriculum, constraints: ScheduleConstraints, passed: AbstractSet[str] = frozenset()) -> ScheduleResult` (T3/T4: longest remaining chain priority, handles $k$, $L$, parity, coreq clusters, elective groups $(G_j, m_j)$).
  - `schedule_branch_and_bound(curriculum: Curriculum, constraints: ScheduleConstraints, passed: AbstractSet[str] = frozenset(), time_limit_s: float = 5.0) -> ScheduleResult` (T3/F3: exact B&B with EST/LFT propagation, admissible LB, memoized state dominance, simultaneous elective selection, M4 metadata).

- [ ] **Step 1: Write failing tests in `core/tests/test_scheduling.py`**
  Include:
  - Unit tests for T2 (`schedule_unbounded`), T5 (`schedule_hu` on in-tree & out-tree forests), T3 (`schedule_coffman_graham` on $k=2$), list heuristic, and B&B with parity odd/even, corequisites $Q$, credit limit $L$, and simultaneous elective selection $(G_j, m_j)$.
  - **Review Focus #2 test:** course with `credits > max_credits` and elective group with `required_count > len(group)` both return `status == "infeasible"`.
  - **Review Focus #4 test:** student already passed 2 of 3 electives in `G1` → schedule picks only 1 more course from `G1` and never re-schedules passed courses.
  - Brute-force / OR-Tools CP-SAT oracle tests (skipped gracefully if `ortools` absent on local Python 3.15, always executed in CI Python 3.12).
  - **Hypothesis property tests (M2 invariants #4, #5):** on random DAGs ($n \le 12$, $k \in \{1..4\}$): (a) every scheduled roadmap obeys all prereqs, coreqs, $k$, $L$, parity, and group quotas; (b) `ub >= lb` and `gap >= 0`; (c) list heuristic satisfies Graham bound $H_{\text{list}} \le (2 - 1/k) \cdot H_{\text{opt}}$ when $L = \infty$; (d) `schedule_coffman_graham` matches `schedule_branch_and_bound` at $k = 2$; (e) `schedule_hu` matches `schedule_branch_and_bound` on random in-tree and out-tree forests.

- [ ] **Step 2: Run test to verify it fails**
  Run: `.venv/bin/pytest core/tests/test_scheduling.py -v`
  Expected: FAIL (`ModuleNotFoundError`).

- [ ] **Step 3: Implement `scheduling.py`**
  - Precompute mandatory vs elective-group remaining courses (clamping `needed = max(0, m_j - passed_in_group)`).
  - Group mutual corequisites into atomic units and enforce directional coreqs $a \le b$ when packing a semester.
  - For `schedule_branch_and_bound`: compute initial UB via `schedule_list_heuristic`; compute admissible LB using `max(depth_lb, ceil(rem_count/k), ceil(rem_credits/L))`; prune when `term + lb >= best_ub`; generate valid maximal subsets of ready courses (preferring highest remaining-path depth first to close UB rapidly); memoize `best_term_for[(remaining_mask, term_parity)]` for dominance pruning; respect `time_limit_s` and populate M4 fields (`status`, `lb`, `ub`, `gap`, `runtime_ms`, `nodes_explored`).

- [ ] **Step 4: Verify tests and mypy pass**
  Run: `.venv/bin/pytest core/tests/test_scheduling.py -v && .venv/bin/mypy core/src`
  Expected: PASS.

- [ ] **Step 5: Commit**
  Run: `git add core/src/curripath_core/scheduling.py core/tests/test_scheduling.py && git commit -m "feat(core): implement DP, Hu, Coffman-Graham, list heuristic, and Branch & Bound schedulers"`

---

### Task 5: Career Electives Set Cover & What-If Impact Analysis (`electives.py`, `impact.py`)

**Files:**
- Create: `core/src/curripath_core/electives.py`
- Create: `core/src/curripath_core/impact.py`
- Test: `core/tests/test_electives_impact.py`

**Interfaces:**
- Consumes: `Curriculum`, `ScheduleConstraints`, `ScheduleResult`, `SkillCoverResult`, `ImpactResult` from `models.py`; `dag_closure_bitset` from `graph.py`; `schedule_branch_and_bound`, `schedule_list_heuristic` from `scheduling.py`.
- Produces (`electives.py`):
  - `recommend_electives_greedy(curriculum: Curriculum, target_skills: AbstractSet[str], passed: AbstractSet[str] = frozenset(), electives_only: bool = True) -> SkillCoverResult` (T6: Chvátal greedy $\min \text{tc}(c) / |K(c) \cap U|$).
  - `recommend_electives_exact(curriculum: Curriculum, target_skills: AbstractSet[str], passed: AbstractSet[str] = frozenset(), electives_only: bool = True, time_limit_s: float = 5.0) -> SkillCoverResult` (T6: self-implemented bitmask B&B with unique-cover unit propagation + fractional greedy-density LB).
  - `missing_prerequisites(curriculum: Curriculum, selected: AbstractSet[str], passed: AbstractSet[str]) -> list[str]` (helper for F4→F3 UI integration).
- Produces (`impact.py`):
  - `analyze_failure_impact(curriculum: Curriculum, baseline: ScheduleResult, failed_courses: Sequence[str], constraints: ScheduleConstraints, passed: AbstractSet[str] = frozenset(), allow_elective_substitution: bool = False, algorithm: Literal["branch_and_bound", "list_heuristic"] = "branch_and_bound", time_limit_s: float = 5.0) -> ImpactResult`

- [ ] **Step 1: Write failing tests in `core/tests/test_electives_impact.py`**
  Include:
  - Unit tests for Chvátal greedy vs exact B&B on classic Weighted Set Cover trap instances where greedy is suboptimal but $\le H(d) \cdot \text{OPT}$.
  - **Review Focus #5 test:** `target_skills` containing skills absent from all remaining courses → both greedy and exact terminate cleanly, return `uncoverable_skills`, and cover all coverable skills.
  - **F5 post-exam failure tests:** failing course $c$ at term $t_0$ keeps all other courses in terms $1 \dots t_0$ immutable (never pulls a future course backward into $t_0$!), reschedules $c$ at $\ge t_{\text{next}}(c)$ respecting parity (`t_0 + 2` for odd-only course!), computes exact `delay_semesters` and `affected_courses`; test elective substitution toggle (`allow_elective_substitution=True` vs `False`).
  - **Hypothesis property tests (M2 invariants #6, #7):** (a) greedy & exact cover all coverable skills and `greedy_cost <= H(d) * exact_cost`; (b) exact failure impact has `delay_semesters >= 0` and preserves all non-failed courses in terms $\le t_0$.

- [ ] **Step 2: Run test to verify it fails**
  Run: `.venv/bin/pytest core/tests/test_electives_impact.py -v`
  Expected: FAIL (`ModuleNotFoundError`).

- [ ] **Step 3: Implement `electives.py` and `impact.py`**
  Implement pure bitmask Weighted Set Cover in `electives.py` and post-exam rescheduling in `impact.py` (warning explicitly if `algorithm == "list_heuristic"` yields `delay_semesters < 0` due to Graham's anomaly).

- [ ] **Step 4: Run full core test suite with branch coverage check (R3)**
  Run: `.venv/bin/pytest core/tests --cov=curripath_core --cov-branch --cov-report=term-missing && .venv/bin/mypy core/src`
  Expected: ALL PASS, **branch coverage ≥ 85%**, 0 mypy errors.

- [ ] **Step 5: Commit**
  Run: `git add core/src/curripath_core/electives.py core/src/curripath_core/impact.py core/tests/test_electives_impact.py && git commit -m "feat(core): add weighted set-cover electives and post-exam impact analysis"`

---

### Task 6: Real Public University Curricula Dataset (N1, R5)

**Files:**
- Create: `data/vju_cse.csv` (ĐH Việt Nhật – Khoa học và Kỹ thuật máy tính)
- Create: `data/vju_fintech.csv` or `data/vju_ece.csv` (ĐH Việt Nhật – Chương trình thứ 2)
- Create: `data/uet_cs.csv` (ĐH Công nghệ, ĐHQGHN – Khoa học máy tính)
- Create: `data/hust_it1.csv` (ĐH Bách khoa Hà Nội – Khoa học máy tính IT1)
- Create: `data/SOURCES.md` (URL nguồn công khai, tên trường, năm ban hành, ngày truy cập, phạm vi cột chuẩn vs cột dẫn xuất `skills`/`parity`)
- Test: `core/tests/test_real_curricula.py`

**Interfaces:**
- Consumes: `load_curriculum_csv`, `validate_curriculum`, `find_mixed_cycle`, `compute_hasse_layers`, `schedule_unbounded`, `schedule_list_heuristic`.
- Produces: 4 verified public Vietnamese university curricula CSVs (≥ 2 universities, ~40–55 courses each, realistic prerequisites, credits, elective groups, recommended terms, and documented skill tags).

- [ ] **Step 1: Verify real public curriculum data via web search and author the 4 CSV files + `data/SOURCES.md`**
  Search official public curriculum portals for VJU (vju.vnu.edu.vn), UET-VNU (uet.vnu.edu.vn), and HUST (soict.hust.edu.vn) to populate accurate course codes, titles, credits, prerequisites, and standard semester plans; record exact URLs and access date `2026-12-12` in `data/SOURCES.md`.

- [ ] **Step 2: Write and run `core/tests/test_real_curricula.py`**
  Verify all 4 CSV files parse cleanly, pass `validate_curriculum` with 0 issues, have 0 strict or mixed cycles, produce non-empty Hasse layers, have distinct institutions ($\ge 2$), and schedule cleanly with both `schedule_unbounded` and `schedule_list_heuristic` ($L = 20$).
  Run: `.venv/bin/pytest core/tests/test_real_curricula.py -v`
  Expected: PASS (4/4 curricula valid).

- [ ] **Step 3: Commit**
  Run: `git add data/ core/tests/test_real_curricula.py && git commit -m "data: add 4 public Vietnamese university curricula with sources (N1)"`

---

### Task 7: FastAPI Service, SQLite Persistence, RBAC Auth & PDF Export (`api/`)

**Files:**
- Create: `api/src/curripath_api/schemas.py`
- Create: `api/src/curripath_api/db.py`
- Create: `api/src/curripath_api/auth.py`
- Create: `api/src/curripath_api/pdf_export.py`
- Create: `api/src/curripath_api/main.py`
- Create: `api/src/curripath_api/fonts/` (bundled DejaVuSans.ttf / NotoSans for Vietnamese PDF)
- Test: `api/tests/test_api.py`

**Interfaces:**
- Consumes: All public functions from `curripath_core`.
- Produces (HTTP REST `/api/v1/*`):
  - `GET /api/v1/health` → `{"status": "ok"}`
  - `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me` (roles: `student`, `staff`; pre-seeded `student`/`student123`, `staff`/`staff123`)
  - `GET /api/v1/curricula`, `GET /api/v1/curricula/{id}` (public read)
  - `POST /api/v1/curricula/validate` (public ephemeral CSV/XLSX upload → returns parsed curriculum + Hasse layers + cycle path if cyclic, without mutating shared catalog)
  - `POST /api/v1/curricula`, `DELETE /api/v1/curricula/{id}` (`staff` only; `401` if guest, `403` if `student`)
  - `POST /api/v1/curricula/{id}/hasse` (returns layered Hasse graph with completed/eligible/locked states)
  - `POST /api/v1/curricula/{id}/schedule` (runs selected algorithm: `unbounded_dp | hu | coffman_graham | list_heuristic | branch_and_bound`, returns `ScheduleResult` + N1 standard-plan comparison)
  - `POST /api/v1/curricula/{id}/electives` (runs greedy + exact Weighted Set Cover, returns both + missing prerequisites + Course–Skill edges)
  - `POST /api/v1/curricula/{id}/impact` (runs F5 post-exam failure impact analysis)
  - `POST /api/v1/plans`, `GET /api/v1/plans` (authenticated `student` or `staff` saves/loads personal transcript & roadmap)
  - `POST /api/v1/export/pdf` (returns `application/pdf` Vietnamese roadmap document)

- [ ] **Step 1: Write failing API tests in `api/tests/test_api.py`**
  Test: health check, seeded 4 curricula listed, ephemeral CSV upload with cycle returns explicit cycle array (`422` or `valid: false` with `cycle`), malformed CSV returns `422` (never `500`), RBAC (`student` gets `403` on `POST /api/v1/curricula`, `staff` gets `201`), Hasse / Schedule / Electives / Impact endpoints, student saving a plan, and PDF export returning `%PDF-` header with non-empty bytes.

- [ ] **Step 2: Run test to verify it fails**
  Run: `.venv/bin/pytest api/tests/test_api.py -v`
  Expected: FAIL (`ModuleNotFoundError`).

- [ ] **Step 3: Implement `schemas.py`, `db.py`, `auth.py`, `pdf_export.py`, `main.py`**
  Use stdlib `sqlite3`, `hashlib.pbkdf2_hmac`, `hmac`+base64url JWT (zero fragile crypto deps), auto-seed `data/*.csv` on startup, and register a Unicode TTF font (DejaVuSans or system/bundled Vietnamese-capable TTF) in ReportLab so Vietnamese characters render cleanly.

- [ ] **Step 4: Verify API tests and mypy pass**
  Run: `.venv/bin/pytest api/tests/test_api.py -v && .venv/bin/mypy api/src`
  Expected: PASS.

- [ ] **Step 5: Commit**
  Run: `git add api/ && git commit -m "feat(api): add FastAPI service, SQLite persistence, RBAC auth, and Vietnamese PDF export"`

---

### Task 8: React Frontend Cloned from CodeLens Shell (`frontend/`, F1–F6)

**Files:**
- Modify: `frontend/package.json` (add `cytoscape`, `@types/cytoscape`; remove `@monaco-editor/react`)
- Modify: `frontend/index.html`, `frontend/src/styles/globals.css`
- Create: `frontend/src/api/client.ts`
- Create: `frontend/src/components/Header.tsx`
- Create: `frontend/src/components/AuthModal.tsx`
- Create: `frontend/src/components/CurriculumTab.tsx` (F1)
- Create: `frontend/src/components/HasseView.tsx` (F2 — layered Cytoscape.js graph)
- Create: `frontend/src/components/PlannerTab.tsx` (F3 + N1 comparison + F6 PDF download)
- Create: `frontend/src/components/CareerTab.tsx` (F4 + bipartite Course–Skill graph + "Đưa vào lộ trình")
- Create: `frontend/src/components/ImpactTab.tsx` (F5)
- Modify: `frontend/src/App.tsx`
- Test: `frontend/src/api/client.test.ts`

**Interfaces:**
- Consumes: All `/api/v1/*` endpoints defined in Task 7.
- Produces: Production-built React SPA (`frontend/dist`) matching CodeLens Dark/Light visual aesthetic, full Vietnamese UI, responsive layout.

- [ ] **Step 1: Update `frontend/package.json` and install dependencies**
  Remove `@monaco-editor/react`, add `cytoscape`, `@types/cytoscape`. Run `npm install` inside `frontend/`.

- [ ] **Step 2: Implement typed API client (`frontend/src/api/client.ts`) and unit test (`client.test.ts`)**
  Cover all `/api/v1/*` calls, JWT storage/header attachment, PDF blob download, and friendly Vietnamese error parsing on HTTP 401/403/422.

- [ ] **Step 3: Implement UI components inheriting CodeLens Dark/Light design tokens**
  - `Header.tsx`: CodeLens compact 52px header adapted for **CurriPath** with ghost nav tabs (`CTĐT & Hasse`, `Lập lộ trình`, `Gợi ý nghề nghiệp`, `Phân tích trượt môn`), user role pill / Login button, and `ThemeToggle`.
  - `CurriculumTab.tsx` + `HasseView.tsx`: Switch between 4 seeded real curricula or upload `.csv`/`.xlsx` (staff can save to catalog; guest/student runs ephemeral validation); highlight exact cycle path if cyclic; interactive layered Cytoscape.js Hasse diagram with 3 color states (green = Đã học, blue = Đủ điều kiện, muted = Chưa đủ điều kiện), clicking a node toggles passed status in transcript!
  - `PlannerTab.tsx`: Constraints bar ($k$, $L$, start parity odd/even, use parity/coreqs toggles, algorithm selector), semester-by-semester cards, M4 badge (`status`, `LB`, `UB`, `gap`, `runtime_ms`), N1 comparison strip against official training plan, save plan button, and **Xuất PDF** button.
  - `CareerTab.tsx`: Skill multi-select $K^*$, side-by-side Greedy vs Exact table (credits, approximation ratio), unpassed prerequisite callout + **"Đưa vào lộ trình"** button, and Cytoscape bipartite Course–Skill graph.
  - `ImpactTab.tsx`: Pick course(s) from baseline schedule to fail + elective-substitution checkbox → big delay KPI badge (`+N kỳ`), impacted downstream courses table, and updated semester grid.

- [ ] **Step 4: Run frontend tests and production build**
  Run: `cd frontend && npm test && npm run build`
  Expected: 0 test failures, `tsc -b && vite build` succeeds cleanly.

- [ ] **Step 5: Commit**
  Run: `git add frontend/ && git commit -m "feat(frontend): build CurriPath React UI with Cytoscape Hasse/skill graphs on CodeLens shell"`

---

### Task 9: Lean 4 Formal Verification (`lean/CurriPath/TopoAcyclic.lean`, M6)

**Files:**
- Create: `lean/lean-toolchain`
- Create: `lean/lakefile.lean`
- Create: `lean/CurriPath/TopoAcyclic.lean`

**Interfaces:**
- Produces: Self-contained Lean 4 proof (pure Lean 4 core, no Mathlib download) of:
  - `inductive Reach (G : Fin n → Fin n → Bool) : Fin n → Fin n → Prop`
  - `def Acyclic (G : Fin n → Fin n → Bool) : Prop := ∀ u, ¬ Reach G u u`
  - `def HasTopoOrder (G : Fin n → Fin n → Bool) : Prop := ∃ pos : Fin n → Nat, ∀ u v, G u v = true → pos u < pos v`
  - `theorem hasTopoOrder_iff_acyclic {n : Nat} (G : Fin n → Fin n → Bool) : HasTopoOrder G ↔ Acyclic G`
  - Zero `sorry`, zero extra axioms (`#print axioms hasTopoOrder_iff_acyclic` uses only standard Lean axioms).

- [ ] **Step 1: Author `lean/lean-toolchain`, `lean/lakefile.lean`, and `lean/CurriPath/TopoAcyclic.lean`**
  Prove forward direction (`topoOrder_implies_acyclic`) by induction on `Reach` showing `Reach G u v → pos u < pos v` (hence `Reach G u u → pos u < pos u`, contradiction). Prove backward direction (`acyclic_implies_topoOrder`) by defining bounded path-length function `depth G k u` (max length of path starting at `u` of length $\le k$): on an acyclic graph of size $n$, every simple path has length $< n$ (by pigeonhole on `Fin n`), so `depth G n u` strictly increases along every edge `G u v = true → depth G n v < depth G n u` (setting `pos u = n - depth G n u` gives `pos u < pos v`!).

- [ ] **Step 2: Verify proof with `lake build` (install `elan` if possible, or verify via CI)**
  Ensure zero `sorry` (`! grep -rn "sorry" lean/CurriPath/`) and compile with Lean 4 `lake build` so every single tactic is machine-checked!

- [ ] **Step 3: Commit**
  Run: `git add lean/ && git commit -m "feat(lean): formalize DAG topological order iff acyclic in Lean 4 (M6)"`

---

### Task 10: Benchmarks (N1–N3, R8), Mutation Testing (R3), Math Notes, Docker & CI (R4, R7, R9)

**Files:**
- Create: `benchmarks/bench_n1_curricula.py` (N1: 4 real curricula vs official plans)
- Create: `benchmarks/bench_n2_scheduling.py` (N2: 1,000 random DAGs $|C'| \le 30$ vs OR-Tools CP-SAT, Graham ratio, Hu 100% on forests; 200 Weighted Set Cover instances)
- Create: `benchmarks/bench_n3_dag_perf.py` (N3 + R8: 5,000 nodes / 25,000 edges bitset vs NetworkX, repeated runs reporting median & IQR + machine specs + `cProfile` before/after)
- Create: `benchmarks/run_all.sh`
- Create: `docs/math-notes.md` (M1–M7 formal specification, proofs summary, complexity, M5 scope separation)
- Create: `api/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`, `README.md`
- Create: `.github/workflows/ci.yml` (runs `core` pytest + branch coverage ≥ 85% + `mypy`, `api` tests, `frontend` test + build, `lean` `lake build`, plus smoke benchmark check)

**Interfaces:**
- Produces: Reproducible fixed-seed experiment outputs in `benchmarks/results/`, verified N3 speedup ≥ 10× over NetworkX (< 60s), mutation testing kill-rate report, complete Docker setup and CI workflow.

- [ ] **Step 1: Implement `bench_n1_curricula.py`, `bench_n2_scheduling.py`, `bench_n3_dag_perf.py`, and `run_all.sh`**
  Use fixed `seed=20261212`, repeat timing runs, compute median & IQR, log CPU/OS/Python metadata, and assert N3 threshold (`< 60s` and `speedup >= 10.0`).

- [ ] **Step 2: Run benchmarks and mutation testing (`mutmut`) locally and verify thresholds**
  Run: `.venv/bin/python benchmarks/bench_n1_curricula.py && .venv/bin/python benchmarks/bench_n3_dag_perf.py`
  Expected: N1 prints comparison table for all 4 curricula; N3 completes in `< 60s` with `>= 10x` speedup over NetworkX. Run `bench_n2_scheduling.py` (verifying B&B vs CP-SAT / exact brute-force, Graham ratio, Hu 100% on forests, 200 set-cover instances) and `mutmut` on `graph.py` (recording kill-rate in `docs/math-notes.md` & `README.md`).

- [ ] **Step 3: Author `docs/math-notes.md`, `docker-compose.yml`, Dockerfiles, `README.md`, and `.github/workflows/ci.yml`**
  Verify `core` tests + branch coverage ≥ 85%, `mypy`, `api` tests, `frontend` build, and `lean` build all pass cleanly.

- [ ] **Step 4: Commit final deliverables**
  Run: `git add benchmarks/ docs/math-notes.md api/Dockerfile frontend/Dockerfile docker-compose.yml README.md .github/workflows/ci.yml && git commit -m "feat: add N1-N3 benchmarks, math notes, Docker Compose, and CI pipeline"`
