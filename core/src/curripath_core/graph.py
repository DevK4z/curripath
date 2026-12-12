from __future__ import annotations

from collections import deque
from dataclasses import dataclass
from typing import AbstractSet, Literal, Sequence

from .models import Curriculum

CourseStatus = Literal["completed", "eligible", "locked"]


class CycleError(ValueError):
    """Raised when a prerequisite graph contains a directed cycle."""

    def __init__(self, cycle: Sequence[str]) -> None:
        self.cycle = list(cycle)
        super().__init__(f"Phát hiện chu trình tiên quyết: {' → '.join(self.cycle)}")


@dataclass(frozen=True)
class HasseLayout:
    hasse_edges: tuple[tuple[str, str], ...]
    layers: dict[str, int]
    status: dict[str, CourseStatus]
    topo_order: tuple[str, ...]


def _build_adj(nodes: Sequence[str], edges: Sequence[tuple[str, str]]) -> dict[str, list[str]]:
    adj: dict[str, list[str]] = {u: [] for u in nodes}
    for u, v in edges:
        if u in adj and v in adj:
            adj[u].append(v)
    return adj


def find_cycle(nodes: Sequence[str], edges: Sequence[tuple[str, str]]) -> list[str] | None:
    """Iterative 3-color DFS returning an explicit closed cycle [v0, ..., v0] or None."""
    adj = _build_adj(nodes, edges)
    color: dict[str, int] = {u: 0 for u in nodes}  # 0=unvisited, 1=visiting, 2=done
    parent: dict[str, str | None] = {}

    for start in nodes:
        if color[start] != 0:
            continue
        color[start] = 1
        parent[start] = None
        stack: list[tuple[str, int]] = [(start, 0)]
        while stack:
            u, idx = stack[-1]
            neighbors = adj[u]
            if idx < len(neighbors):
                stack[-1] = (u, idx + 1)
                v = neighbors[idx]
                if color[v] == 1:
                    cycle = [v]
                    curr: str | None = u
                    while curr is not None and curr != v:
                        cycle.append(curr)
                        curr = parent.get(curr)
                    cycle.append(v)
                    cycle.reverse()
                    return cycle
                if color[v] == 0:
                    color[v] = 1
                    parent[v] = u
                    stack.append((v, 0))
            else:
                color[u] = 2
                stack.pop()
    return None


def tarjan_scc(nodes: Sequence[str], edges: Sequence[tuple[str, str]]) -> list[list[str]]:
    """Iterative Tarjan strongly connected components in O(|V| + |E|)."""
    adj = _build_adj(nodes, edges)
    index_counter = 0
    indices: dict[str, int] = {}
    lowlink: dict[str, int] = {}
    on_stack: set[str] = set()
    tarjan_stack: list[str] = []
    sccs: list[list[str]] = []

    for start in nodes:
        if start in indices:
            continue
        call_stack: list[tuple[str, int]] = [(start, 0)]
        indices[start] = lowlink[start] = index_counter
        index_counter += 1
        tarjan_stack.append(start)
        on_stack.add(start)

        while call_stack:
            u, idx = call_stack[-1]
            neighbors = adj[u]
            if idx < len(neighbors):
                call_stack[-1] = (u, idx + 1)
                v = neighbors[idx]
                if v not in indices:
                    indices[v] = lowlink[v] = index_counter
                    index_counter += 1
                    tarjan_stack.append(v)
                    on_stack.add(v)
                    call_stack.append((v, 0))
                elif v in on_stack:
                    if indices[v] < lowlink[u]:
                        lowlink[u] = indices[v]
            else:
                call_stack.pop()
                if call_stack:
                    p = call_stack[-1][0]
                    if lowlink[u] < lowlink[p]:
                        lowlink[p] = lowlink[u]
                if lowlink[u] == indices[u]:
                    comp: list[str] = []
                    while True:
                        w = tarjan_stack.pop()
                        on_stack.remove(w)
                        comp.append(w)
                        if w == u:
                            break
                    sccs.append(comp)
    return sccs


def find_mixed_cycle(
    nodes: Sequence[str],
    strict_edges: Sequence[tuple[str, str]],
    weak_edges: Sequence[tuple[str, str]],
) -> list[str] | None:
    """Detect any directed cycle in strict_edges ∪ weak_edges containing >= 1 strict edge.

    Strict edge (u, v) requires s(u) < s(v); weak edge (u, v) requires s(u) <= s(v).
    A mixed cycle is impossible to schedule and exists iff some SCC of (R ∪ Q) contains an edge of R.
    """
    all_edges = list(strict_edges) + list(weak_edges)
    sccs = tarjan_scc(nodes, all_edges)
    comp_id: dict[str, int] = {}
    for cid, comp in enumerate(sccs):
        for node in comp:
            comp_id[node] = cid

    adj = _build_adj(nodes, all_edges)
    for u, v in strict_edges:
        if u not in comp_id or v not in comp_id:
            continue
        if u == v:
            return [u, u]
        if comp_id[u] == comp_id[v]:
            # Shortest path from v back to u inside this SCC gives a concrete witness cycle.
            cid = comp_id[u]
            prev: dict[str, str | None] = {v: None}
            queue: deque[str] = deque([v])
            while queue:
                curr = queue.popleft()
                if curr == u:
                    path = [u]
                    p = prev[u]
                    while p is not None:
                        path.append(p)
                        p = prev[p]
                    path.reverse()
                    return [u] + path
                for nxt in adj[curr]:
                    if comp_id.get(nxt) == cid and nxt not in prev:
                        prev[nxt] = curr
                        queue.append(nxt)
    return None


def topo_sort_kahn(nodes: Sequence[str], edges: Sequence[tuple[str, str]]) -> list[str]:
    """Kahn's topological sort; raises CycleError with concrete cycle if cyclic."""
    adj = _build_adj(nodes, edges)
    indeg: dict[str, int] = {u: 0 for u in nodes}
    for u, v in edges:
        if u in indeg and v in indeg:
            indeg[v] += 1

    queue: deque[str] = deque(u for u in nodes if indeg[u] == 0)
    order: list[str] = []
    while queue:
        u = queue.popleft()
        order.append(u)
        for v in adj[u]:
            indeg[v] -= 1
            if indeg[v] == 0:
                queue.append(v)

    if len(order) != len(nodes):
        cycle = find_cycle(nodes, edges) or []
        raise CycleError(cycle)
    return order


def topo_sort_dfs(nodes: Sequence[str], edges: Sequence[tuple[str, str]]) -> list[str]:
    """Iterative post-order DFS topological sort; raises CycleError with cycle if cyclic."""
    adj = _build_adj(nodes, edges)
    color: dict[str, int] = {u: 0 for u in nodes}
    parent: dict[str, str | None] = {}
    postorder: list[str] = []

    for start in nodes:
        if color[start] != 0:
            continue
        color[start] = 1
        parent[start] = None
        stack: list[tuple[str, int]] = [(start, 0)]
        while stack:
            u, idx = stack[-1]
            neighbors = adj[u]
            if idx < len(neighbors):
                stack[-1] = (u, idx + 1)
                v = neighbors[idx]
                if color[v] == 1:
                    cycle = [v]
                    curr: str | None = u
                    while curr is not None and curr != v:
                        cycle.append(curr)
                        curr = parent.get(curr)
                    cycle.append(v)
                    cycle.reverse()
                    raise CycleError(cycle)
                if color[v] == 0:
                    color[v] = 1
                    parent[v] = u
                    stack.append((v, 0))
            else:
                color[u] = 2
                postorder.append(u)
                stack.pop()

    postorder.reverse()
    return postorder


def warshall_matrix(n: int, edges: Sequence[tuple[int, int]]) -> list[list[bool]]:
    """Textbook O(n^3) Warshall transitive closure."""
    reach: list[list[bool]] = [[False] * n for _ in range(n)]
    for u, v in edges:
        reach[u][v] = True
    for k in range(n):
        row_k = reach[k]
        for i in range(n):
            if reach[i][k]:
                row_i = reach[i]
                for j in range(n):
                    if row_k[j]:
                        row_i[j] = True
    return reach


def warshall_bitset(n: int, edges: Sequence[tuple[int, int]]) -> list[int]:
    """Bitset-accelerated Warshall transitive closure using Python arbitrary-precision ints."""
    reach: list[int] = [0] * n
    for u, v in edges:
        reach[u] |= 1 << v
    for k in range(n):
        bit_k = 1 << k
        rk = reach[k]
        if rk:
            for i in range(n):
                if reach[i] & bit_k:
                    reach[i] |= rk
    return reach


def _int_topo_order(n: int, adj: list[list[int]]) -> list[int]:
    indeg = [0] * n
    for u in range(n):
        for v in adj[u]:
            indeg[v] += 1
    queue = deque(u for u in range(n) if indeg[u] == 0)
    order: list[int] = []
    while queue:
        u = queue.popleft()
        order.append(u)
        for v in adj[u]:
            indeg[v] -= 1
            if indeg[v] == 0:
                queue.append(v)
    if len(order) != n:
        raise ValueError("Đồ thị có chu trình, không phải DAG.")
    return order


def dag_closure_bitset(
    n: int,
    edges: Sequence[tuple[int, int]],
    topo_order: Sequence[int] | None = None,
) -> list[int]:
    """Transitive closure of a DAG in reverse topological order via bitset OR."""
    adj: list[list[int]] = [[] for _ in range(n)]
    for u, v in edges:
        adj[u].append(v)
    order = list(topo_order) if topo_order is not None else _int_topo_order(n, adj)
    reach = [0] * n
    for u in reversed(order):
        mask = 0
        for v in adj[u]:
            mask |= reach[v] | (1 << v)
        reach[u] = mask
    return reach


def dag_reduction_bitset(
    n: int,
    edges: Sequence[tuple[int, int]],
    topo_order: Sequence[int] | None = None,
) -> tuple[list[tuple[int, int]], list[int]]:
    """Unique transitive reduction (Hasse edges) and closure bitmasks of a DAG."""
    adj_sets: list[set[int]] = [set() for _ in range(n)]
    for u, v in edges:
        adj_sets[u].add(v)
    adj: list[list[int]] = [sorted(s) for s in adj_sets]
    order = list(topo_order) if topo_order is not None else _int_topo_order(n, adj)

    reach = [0] * n
    hasse_edges: list[tuple[int, int]] = []
    for u in reversed(order):
        indirect = 0
        direct_mask = 0
        neighbors = adj[u]
        for v in neighbors:
            rv = reach[v]
            indirect |= rv
            direct_mask |= 1 << v
        reach[u] = direct_mask | indirect
        for v in neighbors:
            if not ((indirect >> v) & 1):
                hasse_edges.append((u, v))
    hasse_edges.sort()
    return hasse_edges, reach


def compute_hasse_layers(
    curriculum: Curriculum,
    passed: AbstractSet[str] = frozenset(),
) -> HasseLayout:
    """Compute Hasse diagram edges, topological layers, and course eligibility states (F2)."""
    nodes = [c.code for c in curriculum.courses]
    idx_of = {code: i for i, code in enumerate(nodes)}
    strict_edges: list[tuple[str, str]] = []
    int_edges: list[tuple[int, int]] = []
    for c in curriculum.courses:
        for p in c.prereqs:
            strict_edges.append((p, c.code))
            int_edges.append((idx_of[p], idx_of[c.code]))

    topo = topo_sort_kahn(nodes, strict_edges)
    int_topo = [idx_of[code] for code in topo]
    hasse_int, _ = dag_reduction_bitset(len(nodes), int_edges, topo_order=int_topo)
    hasse_edges = tuple((nodes[u], nodes[v]) for u, v in hasse_int)

    cmap = curriculum.course_map()
    layers: dict[str, int] = {}
    for code in topo:
        prereqs = cmap[code].prereqs
        layers[code] = 0 if not prereqs else 1 + max(layers[p] for p in prereqs)

    status: dict[str, CourseStatus] = {}
    for c in curriculum.courses:
        if c.code in passed:
            status[c.code] = "completed"
        elif all(p in passed for p in c.prereqs):
            status[c.code] = "eligible"
        else:
            status[c.code] = "locked"

    return HasseLayout(
        hasse_edges=hasse_edges,
        layers=layers,
        status=status,
        topo_order=tuple(topo),
    )
