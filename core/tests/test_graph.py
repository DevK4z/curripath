from __future__ import annotations

import networkx as nx
import pytest
from hypothesis import given, settings
from hypothesis import strategies as st

from curripath_core.graph import (
    CycleError,
    compute_hasse_layers,
    dag_closure_bitset,
    dag_reduction_bitset,
    find_cycle,
    find_mixed_cycle,
    topo_sort_dfs,
    topo_sort_kahn,
    warshall_bitset,
    warshall_matrix,
)
from curripath_core.models import Course, Curriculum


def _dag_strategy(max_n: int = 10) -> st.SearchStrategy[tuple[int, list[tuple[int, int]]]]:
    @st.composite
    def build(draw: st.DrawFn) -> tuple[int, list[tuple[int, int]]]:
        n = draw(st.integers(min_value=1, max_value=max_n))
        perm = draw(st.permutations(range(n)))
        edges: list[tuple[int, int]] = []
        for i in range(n):
            for j in range(i + 1, n):
                if draw(st.booleans()):
                    edges.append((perm[i], perm[j]))
        return n, edges

    return build()


def _digraph_strategy(max_n: int = 8) -> st.SearchStrategy[tuple[int, list[tuple[int, int]]]]:
    @st.composite
    def build(draw: st.DrawFn) -> tuple[int, list[tuple[int, int]]]:
        n = draw(st.integers(min_value=1, max_value=max_n))
        edges: list[tuple[int, int]] = []
        for u in range(n):
            for v in range(n):
                if u != v and draw(st.floats(min_value=0.0, max_value=1.0)) < 0.25:
                    edges.append((u, v))
        return n, edges

    return build()


def test_cycle_detection_and_topo_error() -> None:
    nodes = ["A", "B", "C", "D"]
    edges = [("A", "B"), ("B", "C"), ("C", "A"), ("C", "D")]
    cycle = find_cycle(nodes, edges)
    assert cycle is not None
    assert cycle[0] == cycle[-1]
    assert len(cycle) >= 3
    edge_set = set(edges)
    for a, b in zip(cycle, cycle[1:]):
        assert (a, b) in edge_set

    with pytest.raises(CycleError) as exc_kahn:
        topo_sort_kahn(nodes, edges)
    assert exc_kahn.value.cycle[0] == exc_kahn.value.cycle[-1]

    with pytest.raises(CycleError) as exc_dfs:
        topo_sort_dfs(nodes, edges)
    assert exc_dfs.value.cycle[0] == exc_dfs.value.cycle[-1]


def test_mixed_strict_and_coreq_cycle_detection() -> None:
    """Review Focus #1: R acyclic alone, but R + Q creates impossible cycle s(A) < s(B) <= s(A)."""
    nodes = ["A", "B", "C"]
    # Case 1: strict A -> B and weak coreq B <= A is impossible
    assert find_cycle(nodes, [("A", "B")]) is None
    mixed = find_mixed_cycle(nodes, [("A", "B")], [("B", "A")])
    assert mixed is not None
    assert mixed[0] == mixed[-1]
    assert {"A", "B"}.issubset(set(mixed))

    # Case 2: mutual coreq A <-> B with no strict edge inside SCC is valid (same semester)
    assert find_mixed_cycle(nodes, [("B", "C")], [("A", "B"), ("B", "A")]) is None


def test_hasse_layers_and_student_status() -> None:
    cur = Curriculum(
        name="Mini",
        institution="VJU",
        courses=(
            Course(code="A", name="A", credits=3),
            Course(code="B", name="B", credits=3, prereqs=("A",)),
            Course(code="C", name="C", credits=3, prereqs=("A", "B")),  # A->C is redundant
            Course(code="D", name="D", credits=3, prereqs=("B",)),
        ),
    )
    layout = compute_hasse_layers(cur, passed={"A"})
    assert set(layout.hasse_edges) == {("A", "B"), ("B", "C"), ("B", "D")}
    assert layout.layers == {"A": 0, "B": 1, "C": 2, "D": 2}
    assert layout.status == {"A": "completed", "B": "eligible", "C": "locked", "D": "locked"}


@settings(max_examples=80, deadline=None)
@given(_digraph_strategy(max_n=8))
def test_property_topo_iff_acyclic_m2(graph: tuple[int, list[tuple[int, int]]]) -> None:
    """M2 Invariant #1: directed graph has topological order iff it has no cycle."""
    n, edges = graph
    nodes = [str(i) for i in range(n)]
    str_edges = [(str(u), str(v)) for u, v in edges]
    cycle = find_cycle(nodes, str_edges)
    if cycle is None:
        order_kahn = topo_sort_kahn(nodes, str_edges)
        order_dfs = topo_sort_dfs(nodes, str_edges)
        for order in (order_kahn, order_dfs):
            assert set(order) == set(nodes)
            pos = {node: idx for idx, node in enumerate(order)}
            for u, v in str_edges:
                assert pos[u] < pos[v]
    else:
        assert cycle[0] == cycle[-1]
        edge_set = set(str_edges)
        for a, b in zip(cycle, cycle[1:]):
            assert (a, b) in edge_set
        with pytest.raises(CycleError):
            topo_sort_kahn(nodes, str_edges)
        with pytest.raises(CycleError):
            topo_sort_dfs(nodes, str_edges)


@settings(max_examples=60, deadline=None)
@given(_dag_strategy(max_n=10))
def test_property_closure_reduction_and_uniqueness_m2(dag: tuple[int, list[tuple[int, int]]]) -> None:
    """M2 Invariants #2 & #3 (T1, T7): closure equivalence, Hasse minimality, NetworkX match, uniqueness."""
    n, edges = dag
    mat = warshall_matrix(n, edges)
    w_bits = warshall_bitset(n, edges)
    d_bits = dag_closure_bitset(n, edges)
    hasse_edges, r_bits = dag_reduction_bitset(n, edges)

    # All three closure algorithms agree
    assert w_bits == d_bits == r_bits
    for u in range(n):
        for v in range(n):
            assert mat[u][v] == bool((d_bits[u] >> v) & 1)

    # Matches NetworkX oracle
    g_nx: nx.DiGraph[int] = nx.DiGraph()
    g_nx.add_nodes_from(range(n))
    g_nx.add_edges_from(edges)
    nx_closure = nx.transitive_closure_dag(g_nx)
    nx_reduction = nx.transitive_reduction(g_nx)
    assert set(hasse_edges) == set(nx_reduction.edges())
    for u in range(n):
        for v in range(n):
            assert mat[u][v] == nx_closure.has_edge(u, v)

    # Closure of reduction equals closure of original, and removing any edge shrinks closure
    assert dag_closure_bitset(n, hasse_edges) == d_bits
    for i in range(len(hasse_edges)):
        without_i = hasse_edges[:i] + hasse_edges[i + 1 :]
        assert dag_closure_bitset(n, without_i) != d_bits

    # T7 Uniqueness: reversing node indices yields isomorphic Hasse edges
    rev_edges = [(n - 1 - u, n - 1 - v) for u, v in edges]
    rev_hasse, _ = dag_reduction_bitset(n, rev_edges)
    mapped_back = {(n - 1 - u, n - 1 - v) for u, v in rev_hasse}
    assert mapped_back == set(hasse_edges)
