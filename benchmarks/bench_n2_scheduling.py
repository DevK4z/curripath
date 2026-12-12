from __future__ import annotations

import json
import math
import platform
import random
import statistics
import sys
import time
from pathlib import Path

from ortools.sat.python import cp_model

from curripath_core import (
    Course,
    Curriculum,
    ScheduleConstraints,
    recommend_electives_exact,
    recommend_electives_greedy,
    schedule_branch_and_bound,
    schedule_coffman_graham,
    schedule_hu,
    schedule_list_heuristic,
)

ROOT = Path(__file__).resolve().parents[1]
RESULTS_DIR = ROOT / "benchmarks" / "results"
SEED = 20261212


def _iqr(values: list[float]) -> tuple[float, float]:
    if not values:
        return 0.0, 0.0
    s = sorted(values)
    med = statistics.median(s)
    if len(s) < 4:
        return med, s[-1] - s[0]
    qs = statistics.quantiles(s, n=4)
    return med, qs[2] - qs[0]


def _harmonic(d: int) -> float:
    return sum(1.0 / i for i in range(1, max(1, d) + 1))


def _solve_cpsat_unit(n: int, edges: list[tuple[int, int]], k: int, time_limit: float = 5.0) -> tuple[int, float]:
    t0 = time.perf_counter()
    # Compute exact EST / tail for tight CP-SAT variable domains (purely redundant valid inequalities)
    preds: list[list[int]] = [[] for _ in range(n)]
    succs: list[list[int]] = [[] for _ in range(n)]
    for u, v in edges:
        preds[v].append(u)
        succs[u].append(v)
    est = [1] * n
    for i in range(n):
        if preds[i]:
            est[i] = 1 + max(est[p] for p in preds[i])
    tail = [1] * n
    for i in range(n - 1, -1, -1):
        if succs[i]:
            tail[i] = 1 + max(tail[s] for s in succs[i])
    lb_trivial = max(math.ceil(n / k), max(est) if est else 1)

    model = cp_model.CpModel()
    terms = [model.new_int_var(est[i], n, f"t_{i}") for i in range(n)]
    cmax = model.new_int_var(lb_trivial, n, "cmax")
    for i in range(n):
        model.add(terms[i] + tail[i] - 1 <= cmax)
    for u, v in edges:
        model.add(terms[u] < terms[v])

    intervals = [model.new_fixed_size_interval_var(terms[i], 1, f"iv_{i}") for i in range(n)]
    model.add_cumulative(intervals, [1] * n, k)
    model.minimize(cmax)

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = time_limit
    solver.parameters.num_search_workers = 1
    status = solver.solve(model)
    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    assert status == cp_model.OPTIMAL, f"CP-SAT non-optimal: {status}"
    return int(solver.value(cmax)), elapsed_ms


def _make_cur(n: int, edges: list[tuple[int, int]]) -> Curriculum:
    prereqs: dict[int, list[str]] = {i: [] for i in range(n)}
    for u, v in edges:
        prereqs[v].append(f"C{u}")
    return Curriculum(
        name="BenchDAG",
        institution="Bench",
        courses=tuple(
            Course(code=f"C{i}", name=f"C{i}", credits=3, prereqs=tuple(prereqs[i]))
            for i in range(n)
        ),
    )


def run_dag_benchmark(num_graphs: int = 1000) -> dict[str, object]:
    rng = random.Random(SEED)
    exact_matches = 0
    bnb_optimal_count = 0
    cg_k2_total = 0
    cg_k2_exact = 0
    graham_ratios: list[float] = []
    graham_violations = 0
    bnb_times_ms: list[float] = []
    cpsat_times_ms: list[float] = []
    list_times_ms: list[float] = []

    for idx in range(num_graphs):
        n = rng.randint(8, 30)
        p = rng.uniform(0.10, 0.35)
        k = rng.choice([2, 3, 4])
        edges: list[tuple[int, int]] = []
        for i in range(n):
            for j in range(i + 1, n):
                if rng.random() < p:
                    edges.append((i, j))

        cur = _make_cur(n, edges)
        opt, cp_ms = _solve_cpsat_unit(n, edges, k)
        cpsat_times_ms.append(cp_ms)

        constraints = ScheduleConstraints(max_courses=k, use_parity=False, use_coreqs=False)
        bb = schedule_branch_and_bound(cur, constraints, time_limit_s=1.0)
        bnb_times_ms.append(bb.runtime_ms)
        if bb.status == "optimal":
            bnb_optimal_count += 1
        if bb.total_semesters == opt:
            exact_matches += 1

        heur = schedule_list_heuristic(cur, constraints)
        list_times_ms.append(heur.runtime_ms)
        ratio = heur.total_semesters / opt
        graham_ratios.append(ratio)
        if ratio > (2.0 - 1.0 / k) + 1e-9:
            graham_violations += 1

        if k == 2:
            cg_k2_total += 1
            cg = schedule_coffman_graham(cur, max_courses=2)
            if cg.total_semesters == opt:
                cg_k2_exact += 1

    bnb_med, bnb_iqr = _iqr(bnb_times_ms)
    cp_med, cp_iqr = _iqr(cpsat_times_ms)
    list_med, list_iqr = _iqr(list_times_ms)
    return {
        "num_graphs": num_graphs,
        "node_range": [8, 30],
        "bnb_matches_cpsat": exact_matches,
        "bnb_match_rate_pct": round(100.0 * exact_matches / num_graphs, 2),
        "bnb_proved_optimal": bnb_optimal_count,
        "bnb_median_ms": round(bnb_med, 3),
        "bnb_iqr_ms": round(bnb_iqr, 3),
        "cpsat_median_ms": round(cp_med, 3),
        "cpsat_iqr_ms": round(cp_iqr, 3),
        "list_median_ms": round(list_med, 3),
        "list_iqr_ms": round(list_iqr, 3),
        "graham_max_ratio": round(max(graham_ratios), 4),
        "graham_median_ratio": round(statistics.median(graham_ratios), 4),
        "graham_violations": graham_violations,
        "cg_k2_total": cg_k2_total,
        "cg_k2_exact": cg_k2_exact,
        "cg_k2_exact_pct": round(100.0 * cg_k2_exact / max(1, cg_k2_total), 2),
    }


def run_hu_forest_benchmark(num_forests: int = 200) -> dict[str, object]:
    rng = random.Random(SEED + 1)
    matches = 0
    times_ms: list[float] = []
    for idx in range(num_forests):
        n = rng.randint(10, 30)
        is_intree = idx % 2 == 0
        k = rng.choice([2, 3, 4])
        edges: list[tuple[int, int]] = []
        for i in range(n - 1):
            if rng.random() < 0.8:
                parent = rng.randint(i + 1, n - 1)
                edges.append((i, parent) if is_intree else (parent, i))
        cur = _make_cur(n, edges)
        opt, _ = _solve_cpsat_unit(n, edges, k)
        hu = schedule_hu(cur, max_courses=k)
        times_ms.append(hu.runtime_ms)
        if hu.total_semesters == opt:
            matches += 1
    med, iqr = _iqr(times_ms)
    return {
        "num_forests": num_forests,
        "hu_matches_cpsat": matches,
        "hu_exact_pct": round(100.0 * matches / num_forests, 2),
        "hu_median_ms": round(med, 4),
        "hu_iqr_ms": round(iqr, 4),
    }


def run_wsc_benchmark(num_instances: int = 200) -> dict[str, object]:
    rng = random.Random(SEED + 2)
    ratios: list[float] = []
    bound_violations = 0
    exact_opt = 0
    greedy_times: list[float] = []
    exact_times: list[float] = []

    for _ in range(num_instances):
        n_skills = rng.randint(8, 16)
        n_courses = rng.randint(12, 24)
        all_skills = [f"s{i}" for i in range(n_skills)]
        courses: list[Course] = []
        for i in range(n_courses):
            cr = rng.randint(2, 5)
            sk = tuple(s for s in all_skills if rng.random() < 0.30)
            courses.append(Course(code=f"E{i}", name=f"E{i}", credits=cr, elective_group="G", skills=sk))
        cur = Curriculum(name="BenchWSC", institution="B", courses=tuple(courses))
        target = set(all_skills)

        g = recommend_electives_greedy(cur, target, electives_only=True)
        e = recommend_electives_exact(cur, target, electives_only=True, time_limit_s=2.0)
        greedy_times.append(g.runtime_ms)
        exact_times.append(e.runtime_ms)
        if e.status == "optimal":
            exact_opt += 1
        if e.total_credits > 0:
            r = g.total_credits / e.total_credits
            ratios.append(r)
            max_d = max((len(set(c.skills) & e.covered_skills) for c in cur.courses), default=1)
            if r > _harmonic(max_d) + 1e-9:
                bound_violations += 1

    g_med, g_iqr = _iqr(greedy_times)
    e_med, e_iqr = _iqr(exact_times)
    return {
        "num_instances": num_instances,
        "exact_proved_optimal": exact_opt,
        "greedy_max_ratio": round(max(ratios), 4) if ratios else 1.0,
        "greedy_median_ratio": round(statistics.median(ratios), 4) if ratios else 1.0,
        "chvatal_bound_violations": bound_violations,
        "greedy_median_ms": round(g_med, 4),
        "greedy_iqr_ms": round(g_iqr, 4),
        "exact_median_ms": round(e_med, 4),
        "exact_iqr_ms": round(e_iqr, 4),
    }


def main() -> None:
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    dag_stats = run_dag_benchmark(1000)
    hu_stats = run_hu_forest_benchmark(200)
    wsc_stats = run_wsc_benchmark(200)

    report = {
        "benchmark": "N2_scheduling_and_setcover",
        "seed": SEED,
        "system": {
            "python": sys.version.split()[0],
            "platform": platform.platform(),
            "machine": platform.machine(),
        },
        "random_dags_1000": dag_stats,
        "hu_forests_200": hu_stats,
        "weighted_set_cover_200": wsc_stats,
    }
    (RESULTS_DIR / "n2_scheduling.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    md = (
        "# N2: Thực nghiệm Lập lịch (1.000 đồ thị ngẫu nhiên) & Weighted Set Cover (200 bộ)\n\n"
        f"- **Seed cố định:** `{SEED}`\n"
        f"- **1.000 DAG ngẫu nhiên ($|C'| \\in [8, 30], k \\in \\{{2,3,4\\}}$):**\n"
        f"  - Branch & Bound khớp OR-Tools CP-SAT: **{dag_stats['bnb_matches_cpsat']}/{dag_stats['num_graphs']} ({dag_stats['bnb_match_rate_pct']}%)**, "
        f"median = **{dag_stats['bnb_median_ms']} ms** (IQR {dag_stats['bnb_iqr_ms']} ms) vs CP-SAT median = **{dag_stats['cpsat_median_ms']} ms** (IQR {dag_stats['cpsat_iqr_ms']} ms)\n"
        f"  - Coffman–Graham ($k=2$) tối ưu tuyệt đối: **{dag_stats['cg_k2_exact']}/{dag_stats['cg_k2_total']} ({dag_stats['cg_k2_exact_pct']}%)**\n"
        f"  - List Heuristic: tỉ lệ $H_{{\\text{{list}}}}/\\text{{OPT}}$ median = **{dag_stats['graham_median_ratio']}**, max = **{dag_stats['graham_max_ratio']}** (vi phạm cận Graham $(2-1/k)$: **{dag_stats['graham_violations']}**)\n"
        f"- **200 rừng in-tree / out-tree (Thuật toán Hu 1961):**\n"
        f"  - Khớp tối ưu CP-SAT: **{hu_stats['hu_matches_cpsat']}/{hu_stats['num_forests']} ({hu_stats['hu_exact_pct']}%)**, median = **{hu_stats['hu_median_ms']} ms**\n"
        f"- **200 bộ Weighted Set Cover (Chvátal Greedy vs Exact B&B):**\n"
        f"  - Exact B&B tối ưu: **{wsc_stats['exact_proved_optimal']}/{wsc_stats['num_instances']}**, median = **{wsc_stats['exact_median_ms']} ms** (IQR {wsc_stats['exact_iqr_ms']} ms)\n"
        f"  - Tỉ lệ Greedy/Exact: median = **{wsc_stats['greedy_median_ratio']}**, max = **{wsc_stats['greedy_max_ratio']}** (vi phạm cận $H(d)$: **{wsc_stats['chvatal_bound_violations']}**)\n"
    )
    (RESULTS_DIR / "n2_scheduling.md").write_text(md, encoding="utf-8")
    print(md)


if __name__ == "__main__":
    main()
