from __future__ import annotations

import math
import pytest
from hypothesis import given, settings
from hypothesis import strategies as st
from ortools.sat.python import cp_model

from curripath_core.models import (
    Course,
    Curriculum,
    ElectiveGroup,
    ScheduleConstraints,
)
from curripath_core.scheduling import (
    is_intree_forest,
    is_outtree_forest,
    schedule_branch_and_bound,
    schedule_coffman_graham,
    schedule_hu,
    schedule_list_heuristic,
    schedule_unbounded,
)


def _solve_cpsat_unit(n: int, edges: list[tuple[int, int]], k: int) -> int:
    """Reference OR-Tools CP-SAT oracle for P | prec, p_j=1 | C_max."""
    model = cp_model.CpModel()
    terms = [model.new_int_var(1, n, f"t_{i}") for i in range(n)]
    cmax = model.new_int_var(1, n, "cmax")
    for i in range(n):
        model.add(terms[i] <= cmax)
    for u, v in edges:
        model.add(terms[u] < terms[v])
    for t in range(1, n + 1):
        in_t = []
        for i in range(n):
            b = model.new_bool_var(f"x_{i}_{t}")
            model.add(terms[i] == t).only_enforce_if(b)
            model.add(terms[i] != t).only_enforce_if(b.Not())
            in_t.append(b)
        model.add(sum(in_t) <= k)
    model.minimize(cmax)
    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = 5.0
    status = solver.solve(model)
    assert status == cp_model.OPTIMAL
    return int(solver.value(cmax))


def _make_unit_curriculum(n: int, edges: list[tuple[int, int]]) -> Curriculum:
    prereqs: dict[int, list[str]] = {i: [] for i in range(n)}
    for u, v in edges:
        prereqs[v].append(f"C{u}")
    courses = tuple(
        Course(code=f"C{i}", name=f"Course {i}", credits=3, prereqs=tuple(prereqs[i]))
        for i in range(n)
    )
    return Curriculum(name="UnitDAG", institution="Test", courses=courses)


def _assert_valid_schedule(
    cur: Curriculum,
    semesters: tuple[tuple[str, ...], ...],
    constraints: ScheduleConstraints,
    passed: set[str] | None = None,
) -> None:
    passed_set = passed or set()
    cmap = cur.course_map()
    term_of: dict[str, int] = {}
    for t_idx, sem in enumerate(semesters, start=1):
        if constraints.max_courses is not None:
            assert len(sem) <= constraints.max_courses
        if constraints.max_credits is not None:
            assert sum(cmap[c].credits for c in sem) <= constraints.max_credits
        term_parity = (
            constraints.start_term_parity
            if t_idx % 2 == 1
            else ("even" if constraints.start_term_parity == "odd" else "odd")
        )
        for code in sem:
            assert code not in passed_set
            assert code not in term_of
            if constraints.use_parity and cmap[code].parity != "any":
                assert cmap[code].parity == term_parity
            if code in constraints.min_term_for_course:
                assert t_idx >= constraints.min_term_for_course[code]
            term_of[code] = t_idx

    # All mandatory and forced courses scheduled
    for c in cur.courses:
        if c.code in passed_set:
            continue
        if c.elective_group is None or c.code in constraints.forced_courses:
            assert c.code in term_of

    # Elective group quotas satisfied
    for g in cur.elective_groups:
        taken_in_group = sum(
            1 for c in cur.courses if c.elective_group == g.group_id and (c.code in passed_set or c.code in term_of)
        )
        assert taken_in_group >= g.required_count

    # Precedence & corequisite constraints
    for code, t in term_of.items():
        for pre in cmap[code].prereqs:
            if pre not in passed_set:
                assert pre in term_of and term_of[pre] < t
        if constraints.use_coreqs:
            for co in cmap[code].coreqs:
                if co not in passed_set:
                    assert co in term_of and term_of[co] <= t


def test_unbounded_dp_and_hu_in_out_trees() -> None:
    # In-tree: 0->2, 1->2, 2->4, 3->4
    in_edges = [(0, 2), (1, 2), (2, 4), (3, 4)]
    nodes = [f"C{i}" for i in range(5)]
    str_in = [(f"C{u}", f"C{v}") for u, v in in_edges]
    assert is_intree_forest(nodes, str_in)
    assert not is_outtree_forest(nodes, str_in)

    cur = _make_unit_curriculum(5, in_edges)
    dp_res = schedule_unbounded(cur)
    assert dp_res.status == "optimal"
    assert dp_res.total_semesters == 3

    hu_res = schedule_hu(cur, max_courses=2)
    assert hu_res.status == "optimal"
    assert hu_res.total_semesters == _solve_cpsat_unit(5, in_edges, 2)

    # Out-tree (reversed): 4->2, 4->3, 2->0, 2->1
    out_edges = [(4, 2), (4, 3), (2, 0), (2, 1)]
    str_out = [(f"C{u}", f"C{v}") for u, v in out_edges]
    assert is_outtree_forest(nodes, str_out)
    cur_out = _make_unit_curriculum(5, out_edges)
    hu_out = schedule_hu(cur_out, max_courses=2)
    assert hu_out.status == "optimal"
    assert hu_out.total_semesters == _solve_cpsat_unit(5, out_edges, 2)
    _assert_valid_schedule(cur_out, hu_out.semesters, ScheduleConstraints(max_courses=2))


def test_full_constraints_parity_coreqs_credits_and_simultaneous_electives() -> None:
    """F3 + Review Focus #4: parity, coreqs, credits, and partial passed elective group."""
    cur = Curriculum(
        name="Full",
        institution="VJU",
        courses=(
            Course(code="A", name="A", credits=3, parity="odd"),
            Course(code="B", name="B", credits=3, prereqs=("A",), parity="even"),
            Course(code="C", name="C", credits=3, coreqs=("B",), parity="any"),
            Course(code="E1", name="E1", credits=4, prereqs=("A",), parity="odd", elective_group="G1"),
            Course(code="E2", name="E2", credits=3, prereqs=("B",), parity="any", elective_group="G1"),
            Course(code="E3", name="E3", credits=3, parity="even", elective_group="G1"),
        ),
        elective_groups=(ElectiveGroup(group_id="G1", required_count=2),),
    )
    constraints = ScheduleConstraints(max_courses=2, max_credits=6, start_term_parity="odd")
    res = schedule_branch_and_bound(cur, constraints, passed={"E1"})
    assert res.status == "optimal"
    # Passed E1 satisfies 1 of 2 in G1, so only 1 more elective is needed (E3 in term 2 even, alongside B? B+E3=6 credits, C in term 3!)
    _assert_valid_schedule(cur, res.semesters, constraints, passed={"E1"})
    flat = [c for sem in res.semesters for c in sem]
    assert "E1" not in flat
    assert ("E2" in flat) ^ ("E3" in flat) or len({"E2", "E3"} & set(flat)) >= 1


def test_infeasible_credit_or_parity_or_group_constraints() -> None:
    """Review Focus #2: single course > max_credits or impossible elective quota returns infeasible."""
    cur = Curriculum(
        name="Infeasible",
        institution="X",
        courses=(Course(code="BIG", name="Big", credits=10),),
    )
    res_bb = schedule_branch_and_bound(cur, ScheduleConstraints(max_credits=6))
    res_heur = schedule_list_heuristic(cur, ScheduleConstraints(max_credits=6))
    assert res_bb.status == "infeasible"
    assert res_heur.status == "infeasible"

    cur_bad_group = Curriculum(
        name="BadGroup",
        institution="X",
        courses=(Course(code="E1", name="E1", credits=3, elective_group="G1"),),
        elective_groups=(ElectiveGroup(group_id="G1", required_count=2),),
    )
    assert schedule_branch_and_bound(cur_bad_group, ScheduleConstraints(max_courses=2)).status == "infeasible"


@st.composite
def _small_dag(draw: st.DrawFn) -> tuple[int, list[tuple[int, int]], int]:
    n = draw(st.integers(min_value=2, max_value=10))
    edges: list[tuple[int, int]] = []
    for i in range(n):
        for j in range(i + 1, n):
            if draw(st.floats(min_value=0.0, max_value=1.0)) < 0.35:
                edges.append((i, j))
    k = draw(st.integers(min_value=1, max_value=4))
    return n, edges, k


@settings(max_examples=40, deadline=None)
@given(_small_dag())
def test_property_scheduling_optimality_graham_and_cg_m2(case: tuple[int, list[tuple[int, int]], int]) -> None:
    """M2 Invariants #4 & #5: B&B matches CP-SAT, list <= (2 - 1/k) OPT, CG optimal at k=2."""
    n, edges, k = case
    cur = _make_unit_curriculum(n, edges)
    constraints = ScheduleConstraints(max_courses=k)

    bb = schedule_branch_and_bound(cur, constraints, time_limit_s=5.0)
    assert bb.status == "optimal"
    assert bb.ub == bb.total_semesters
    assert bb.lb <= bb.total_semesters
    assert bb.gap == 0.0
    _assert_valid_schedule(cur, bb.semesters, constraints)

    opt = _solve_cpsat_unit(n, edges, k)
    assert bb.total_semesters == opt

    heur = schedule_list_heuristic(cur, constraints)
    _assert_valid_schedule(cur, heur.semesters, constraints)
    # Graham (1966) bound: H_list <= (2 - 1/k) * OPT
    assert heur.total_semesters <= math.floor((2 - 1 / k) * opt + 1e-9)

    if k == 2:
        cg = schedule_coffman_graham(cur, max_courses=2)
        _assert_valid_schedule(cur, cg.semesters, constraints)
        assert cg.total_semesters == opt


@st.composite
def _random_forest(draw: st.DrawFn) -> tuple[int, list[tuple[int, int]], int, bool]:
    n = draw(st.integers(min_value=2, max_value=14))
    is_in = draw(st.booleans())
    edges: list[tuple[int, int]] = []
    for i in range(n - 1):
        if draw(st.floats(min_value=0.0, max_value=1.0)) < 0.75:
            parent = draw(st.integers(min_value=i + 1, max_value=n - 1))
            if is_in:
                edges.append((i, parent))
            else:
                edges.append((parent, i))
    k = draw(st.integers(min_value=1, max_value=4))
    return n, edges, k, is_in


@settings(max_examples=30, deadline=None)
@given(_random_forest())
def test_property_hu_optimal_on_random_forests(case: tuple[int, list[tuple[int, int]], int, bool]) -> None:
    """T5: Hu matches exact CP-SAT on both in-tree and out-tree forests."""
    n, edges, k, _is_in = case
    cur = _make_unit_curriculum(n, edges)
    hu = schedule_hu(cur, max_courses=k)
    assert hu.status == "optimal"
    _assert_valid_schedule(cur, hu.semesters, ScheduleConstraints(max_courses=k))
    assert hu.total_semesters == _solve_cpsat_unit(n, edges, k)


def test_pure_bnb_k3_search_and_general_bnb_knapsack_and_coreq_sccs() -> None:
    """Exercise pure B&B search tree (k=3 non-forest), Coffman-Graham k=3, and general B&B credit packing."""
    # Classic k=3 non-forest where list heuristic can diverge from optimal and root_lb < ub
    # 12 nodes with diamond / cross dependencies
    edges = [
        (0, 4), (0, 5), (1, 4), (1, 6), (2, 5), (2, 7),
        (3, 8), (4, 9), (5, 9), (6, 10), (7, 10), (8, 11),
        (9, 11), (10, 11),
    ]
    cur = _make_unit_curriculum(12, edges)
    bb = schedule_branch_and_bound(cur, ScheduleConstraints(max_courses=3), time_limit_s=5.0)
    assert bb.status == "optimal"
    assert bb.total_semesters == _solve_cpsat_unit(12, edges, 3)

    cg3 = schedule_coffman_graham(cur, max_courses=3)
    _assert_valid_schedule(cur, cg3.semesters, ScheduleConstraints(max_courses=3))

    # Non-forest should raise ValueError in Hu
    with pytest.raises(ValueError):
        schedule_hu(cur, max_courses=3)

    # Pure unit B&B where list heuristic is suboptimal (k=3):
    # Chain of length 4 (0->1->2->3) plus 5 parallel roots (4..8) where 4,5 feed 9,10,11 (length 2 each)
    # and 6,7,8 are leaves with higher out_deg trap, ensuring root_lb < ub and deep search runs.
    trap_edges = [
        (0, 3), (0, 4), (0, 5),
        (1, 3), (1, 4), (1, 6),
        (2, 5), (2, 6),
        (7, 8), (8, 9),
        (3, 10), (4, 10), (5, 11), (6, 11), (10, 12), (11, 12),
    ]
    cur_trap = _make_unit_curriculum(13, trap_edges)
    bb_trap = schedule_branch_and_bound(cur_trap, ScheduleConstraints(max_courses=3), time_limit_s=5.0)
    assert bb_trap.status == "optimal"
    assert bb_trap.total_semesters == _solve_cpsat_unit(13, trap_edges, 3)
    _assert_valid_schedule(cur_trap, bb_trap.semesters, ScheduleConstraints(max_courses=3))

    # K_{4,4,4} layered complete bipartite DAG (12 nodes, k=3): root_lb=4 < OPT=6 -> exercises full IDA* search
    k444_edges = [(i, j) for i in range(4) for j in range(4, 8)] + [
        (i, j) for i in range(4, 8) for j in range(8, 12)
    ]
    cur_k444 = _make_unit_curriculum(12, k444_edges)
    bb_k444 = schedule_branch_and_bound(cur_k444, ScheduleConstraints(max_courses=3), time_limit_s=5.0)
    assert bb_k444.status == "optimal"
    assert bb_k444.total_semesters == 6
    assert bb_k444.total_semesters == _solve_cpsat_unit(12, k444_edges, 3)
    assert bb_k444.nodes_explored > 1

    # General B&B credit-packing trap: 6 independent courses with credits [4, 3, 3, 2, 2, 2] (sum=16, L=8)
    # Optimal packing into 2 terms of 8 credits: {4,2,2} and {3,3,2}.
    # Greedy descending credits picks {4,3} (7cr), then {3,2,2} (7cr), then {2} -> 3 terms!
    # General B&B MUST find 2 terms (optimal)!
    knap_cur = Curriculum(
        name="Knapsack",
        institution="T",
        courses=(
            Course(code="K1", name="K1", credits=4),
            Course(code="K2", name="K2", credits=3),
            Course(code="K3", name="K3", credits=3),
            Course(code="K4", name="K4", credits=2),
            Course(code="K5", name="K5", credits=2),
            Course(code="K6", name="K6", credits=2),
        ),
    )
    knap_c = ScheduleConstraints(max_credits=8)
    heur_k = schedule_list_heuristic(knap_cur, knap_c)
    bb_k = schedule_branch_and_bound(knap_cur, knap_c, time_limit_s=5.0)
    assert heur_k.total_semesters == 3
    assert bb_k.status == "optimal"
    assert bb_k.total_semesters == 2
    _assert_valid_schedule(knap_cur, bb_k.semesters, knap_c)

    # Mutual coreq SCC with conflicting parity -> infeasible
    cur_conflict = Curriculum(
        name="CoConflict",
        institution="T",
        courses=(
            Course(code="X", name="X", credits=3, coreqs=("Y",), parity="odd"),
            Course(code="Y", name="Y", credits=3, coreqs=("X",), parity="even"),
        ),
    )
    assert schedule_branch_and_bound(cur_conflict, ScheduleConstraints(max_courses=3)).status == "infeasible"

    # Mutual coreq SCC with compatible parity -> scheduled together
    cur_co = Curriculum(
        name="CoOK",
        institution="T",
        courses=(
            Course(code="X", name="X", credits=3, coreqs=("Y",), parity="odd"),
            Course(code="Y", name="Y", credits=2, coreqs=("X",), parity="any"),
            Course(code="Z", name="Z", credits=3, prereqs=("X",), parity="even"),
        ),
    )
    co_res = schedule_branch_and_bound(cur_co, ScheduleConstraints(max_courses=2, max_credits=6))
    assert co_res.status == "optimal"
    assert set(co_res.semesters[0]) == {"X", "Y"}
    assert co_res.semesters[1] == ("Z",)

    # Empty remaining courses & invalid max_courses=0
    assert schedule_unbounded(cur_co, passed={"X", "Y", "Z"}).total_semesters == 0
    assert schedule_branch_and_bound(cur_co, ScheduleConstraints(max_courses=2), passed={"X", "Y", "Z"}).total_semesters == 0
    assert schedule_branch_and_bound(cur_co, ScheduleConstraints(max_courses=0)).status == "infeasible"
    assert schedule_list_heuristic(cur_co, ScheduleConstraints(max_credits=0)).status == "infeasible"


def test_review_regression_min_term_parity_and_wide_term_no_false_optimality() -> None:
    """Regression for review #1 (no false optimal under subset cap) & #3 (min_term parity deadlock)."""
    # #3: single odd-only course with min_term=2 under odd start -> valid in term 3 (odd)!
    cur_min = Curriculum(
        name="MinTermParity",
        institution="T",
        courses=(Course(code="X", name="OddOnly", credits=3, parity="odd"),),
    )
    c_min = ScheduleConstraints(
        max_courses=2,
        start_term_parity="odd",
        min_term_for_course={"X": 2},
        use_parity=True,
    )
    h_min = schedule_list_heuristic(cur_min, c_min)
    b_min = schedule_branch_and_bound(cur_min, c_min)
    assert h_min.status == "optimal"
    assert h_min.total_semesters == 3
    assert h_min.semesters == ((), (), ("X",))
    assert b_min.status == "optimal"
    assert b_min.total_semesters == 3
    assert b_min.semesters == ((), (), ("X",))

    # #1: wide term (>128 maximal subsets) must NEVER falsely certify optimal with LB > true OPT (5)
    courses_wide = [Course(code=f"P{i}", name=f"P{i}", credits=2) for i in range(14)] + [
        Course(code="Z1a", name="Z1a", credits=2),
        Course(code="Z1b", name="Z1b", credits=2),
        Course(code="Z2", name="Z2", credits=2, prereqs=("Z1a", "Z1b")),
        Course(code="Q0", name="Q0", credits=12, parity="odd"),
        Course(code="Q1", name="Q1", credits=2, prereqs=("Q0",), parity="odd"),
        Course(code="Q2", name="Q2", credits=2, prereqs=("Q1",), parity="odd"),
    ]
    cur_wide = Curriculum(name="WideTerm", institution="T", courses=tuple(courses_wide))
    c_wide = ScheduleConstraints(max_courses=10, max_credits=20, start_term_parity="odd", use_parity=True)
    res_wide = schedule_branch_and_bound(cur_wide, c_wide, time_limit_s=1.0)
    assert res_wide.status in ("optimal", "feasible")
    # Admissible LB must NEVER exceed true optimum (5)!
    assert res_wide.lb <= 5
    if res_wide.status == "optimal":
        assert res_wide.total_semesters == 5
        assert res_wide.gap == 0.0
    else:
        assert res_wide.lb < res_wide.total_semesters
