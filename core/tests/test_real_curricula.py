from __future__ import annotations

from pathlib import Path

from curripath_core.graph import compute_hasse_layers, find_mixed_cycle
from curripath_core.io import load_curriculum_csv, validate_curriculum
from curripath_core.models import ScheduleConstraints
from curripath_core.scheduling import schedule_list_heuristic, schedule_unbounded

DATA_DIR = Path(__file__).resolve().parents[2] / "data"

REAL_CURRICULA_FILES = [
    ("vju_cse.csv", "Khoa học và Kỹ thuật máy tính (BCSE)", "ĐH Việt Nhật - ĐHQGHN"),
    ("vju_emjm.csv", "Cơ điện tử thông minh (EMJM)", "ĐH Việt Nhật - ĐHQGHN"),
    ("uet_cs.csv", "Khoa học máy tính (UET)", "ĐH Công nghệ - ĐHQGHN"),
    ("hust_it1.csv", "Khoa học máy tính (IT1)", "ĐH Bách khoa Hà Nội"),
]


def test_all_four_real_curricula_valid_acyclic_and_schedulable() -> None:
    """N1 & R5: All 4 public university curricula parse cleanly, span >= 2 institutions, and schedule validly."""
    institutions: set[str] = set()
    for filename, name, institution in REAL_CURRICULA_FILES:
        path = DATA_DIR / filename
        assert path.exists(), f"Missing dataset {path}"
        cur = load_curriculum_csv(path.read_bytes(), name=name, institution=institution)
        institutions.add(cur.institution)

        assert len(cur.courses) >= 40
        assert validate_curriculum(cur) == []

        nodes = [c.code for c in cur.courses]
        strict = [(p, c.code) for c in cur.courses for p in c.prereqs]
        weak = [(co, c.code) for c in cur.courses for co in c.coreqs]
        assert find_mixed_cycle(nodes, strict, weak) is None

        layout = compute_hasse_layers(cur)
        assert len(layout.hasse_edges) > 0
        assert max(layout.layers.values()) >= 4

        dp_res = schedule_unbounded(cur)
        assert dp_res.status == "optimal"
        assert dp_res.total_semesters >= 5

        heur = schedule_list_heuristic(
            cur, ScheduleConstraints(max_credits=20, max_courses=7, start_term_parity="odd")
        )
        assert heur.status in ("optimal", "feasible")
        assert 6 <= heur.total_semesters <= 10

    assert len(institutions) >= 3
    assert (DATA_DIR / "SOURCES.md").exists()
