from __future__ import annotations

import json
import platform
import sys
from pathlib import Path

from curripath_core import (
    ScheduleConstraints,
    analyze_failure_impact,
    compute_hasse_layers,
    load_curriculum_csv,
    recommend_electives_exact,
    recommend_electives_greedy,
    schedule_branch_and_bound,
    schedule_list_heuristic,
    schedule_unbounded,
)

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
RESULTS_DIR = ROOT / "benchmarks" / "results"

CURRICULA = [
    ("vju_cse", "vju_cse.csv", "VJU — BCSE", "Trường ĐH Việt Nhật – ĐHQGHN", ["deep_learning", "nlp", "docker"], "CSE1002"),
    ("vju_emjm", "vju_emjm.csv", "VJU — EMJM", "Trường ĐH Việt Nhật – ĐHQGHN", ["robotics", "ros", "iot"], "VJU2002"),
    ("uet_cs", "uet_cs.csv", "UET — CS", "Trường ĐH Công nghệ – ĐHQGHN", ["deep_learning", "nlp", "cloud"], "INT1008"),
    ("hust_it1", "hust_it1.csv", "HUST — IT1", "ĐH Bách khoa Hà Nội", ["deep_learning", "big_data", "cloud"], "IT1110"),
]


def main() -> None:
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    rows: list[dict[str, object]] = []

    for cid, fname, label, inst, target_skills, fail_probe in CURRICULA:
        cur = load_curriculum_csv((DATA_DIR / fname).read_bytes(), name=label, institution=inst)
        layout = compute_hasse_layers(cur)
        raw_edges = sum(len(c.prereqs) for c in cur.courses)
        hasse_edges = len(layout.hasse_edges)
        max_layer = max(layout.layers.values()) + 1
        official_terms = max((c.recommended_term or 0) for c in cur.courses)

        dp = schedule_unbounded(cur)
        constraints = ScheduleConstraints(max_courses=7, max_credits=22, start_term_parity="odd")
        heur = schedule_list_heuristic(cur, constraints)
        bnb = schedule_branch_and_bound(cur, constraints, time_limit_s=3.0)

        wsc_g = recommend_electives_greedy(cur, set(target_skills), electives_only=True)
        wsc_e = recommend_electives_exact(cur, set(target_skills), electives_only=True)

        imp = analyze_failure_impact(cur, heur, [fail_probe], constraints, algorithm="list_heuristic")
        first_chain_course = fail_probe

        rows.append(
            {
                "id": cid,
                "label": label,
                "institution": inst,
                "courses": len(cur.courses),
                "total_credits": sum(c.credits for c in cur.courses),
                "raw_edges": raw_edges,
                "hasse_edges": hasse_edges,
                "hasse_layers": max_layer,
                "official_semesters": official_terms,
                "unbounded_dp_semesters": dp.total_semesters,
                "list_heuristic_semesters": heur.total_semesters,
                "list_runtime_ms": round(heur.runtime_ms, 3),
                "bnb_semesters": bnb.total_semesters,
                "bnb_status": bnb.status,
                "bnb_lb": bnb.lb,
                "bnb_ub": bnb.ub,
                "bnb_gap": round(bnb.gap, 4) if bnb.gap is not None else None,
                "bnb_runtime_ms": round(bnb.runtime_ms, 3),
                "saved_vs_official": official_terms - bnb.total_semesters,
                "wsc_greedy_credits": wsc_g.total_credits,
                "wsc_exact_credits": wsc_e.total_credits,
                "sample_fail_course": first_chain_course,
                "sample_fail_delay": imp.delay_semesters,
                "sample_fail_affected": len(imp.affected_courses),
            }
        )

    report = {
        "benchmark": "N1_real_curricula",
        "system": {
            "python": sys.version.split()[0],
            "platform": platform.platform(),
            "machine": platform.machine(),
        },
        "curricula": rows,
    }
    (RESULTS_DIR / "n1_curricula.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    lines = [
        "# N1: Đánh giá trên 4 Chương trình đào tạo đại học thực tế",
        "",
        "| CTĐT | Môn | Cạnh gốc → Hasse | Kỳ chuẩn | Unbounded DP | List Heur | B&B (LB/UB) | Tiết kiệm | F5 Trượt môn (trễ) |",
        "|---|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for r in rows:
        lines.append(
            f"| {r['label']} | {r['courses']} | {r['raw_edges']} → {r['hasse_edges']} | "
            f"{r['official_semesters']} | {r['unbounded_dp_semesters']} | "
            f"{r['list_heuristic_semesters']} | {r['bnb_semesters']} ({r['bnb_lb']}/{r['bnb_ub']}, {r['bnb_status']}) | "
            f"{r['saved_vs_official']} kỳ | {r['sample_fail_course']} (+{r['sample_fail_delay']} kỳ, {r['sample_fail_affected']} môn) |"
        )
    md = "\n".join(lines) + "\n"
    (RESULTS_DIR / "n1_curricula.md").write_text(md, encoding="utf-8")
    print(md)


if __name__ == "__main__":
    main()
