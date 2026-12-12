from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from curripath_api.main import create_app


@pytest.fixture()
def client(tmp_path: Path) -> TestClient:
    db_path = tmp_path / "test_curripath.db"
    app = create_app(db_path=db_path)
    with TestClient(app) as tc:
        yield tc


def _login(client: TestClient, username: str, password: str) -> str:
    resp = client.post("/api/v1/auth/login", json={"username": username, "password": password})
    assert resp.status_code == 200, resp.text
    return str(resp.json()["access_token"])


def test_health_and_seeded_curricula(client: TestClient) -> None:
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    cur_list = client.get("/api/v1/curricula")
    assert cur_list.status_code == 200
    items = cur_list.json()
    assert len(items) >= 4
    slugs = {item["id"] for item in items}
    assert {"vju_cse", "vju_emjm", "uet_cs", "hust_it1"} <= slugs

    detail = client.get("/api/v1/curricula/vju_cse")
    assert detail.status_code == 200
    body = detail.json()
    assert body["id"] == "vju_cse"
    assert len(body["courses"]) >= 40
    assert len(body["elective_groups"]) >= 2


def test_ephemeral_validate_cycle_and_malformed_csv(client: TestClient) -> None:
    # Cyclic CSV returns explicit cycle path without 500
    cyclic_csv = (
        "code,name,credits,prereqs\n"
        "A,Môn A,3,B\n"
        "B,Môn B,3,A\n"
    ).encode("utf-8")
    res = client.post(
        "/api/v1/curricula/validate",
        files={"file": ("cyclic.csv", cyclic_csv, "text/csv")},
        data={"name": "Cyclic", "institution": "Test"},
    )
    assert res.status_code == 200
    payload = res.json()
    assert payload["valid"] is False
    assert payload["cycle"] is not None
    assert len(payload["cycle"]) >= 3
    assert payload["cycle"][0] == payload["cycle"][-1]

    # Malformed CSV returns structured 422 (never 500)
    bad_csv = b"code,name,credits\nA,Bad,-5\n"
    bad_res = client.post(
        "/api/v1/curricula/validate",
        files={"file": ("bad.csv", bad_csv, "text/csv")},
        data={"name": "Bad", "institution": "Test"},
    )
    assert bad_res.status_code == 422
    assert "issues" in bad_res.json()["detail"]

    # Valid UTF-8 BOM CSV returns valid=True with Hasse layers
    good_csv = (
        "\ufeffcode,name,credits,prereqs\n"
        "A,Toán 1,3,\n"
        "B,Toán 2,3,A\n"
    ).encode("utf-8")
    ok_res = client.post(
        "/api/v1/curricula/validate",
        files={"file": ("good.csv", good_csv, "text/csv")},
        data={"name": "Good", "institution": "Test"},
    )
    assert ok_res.status_code == 200
    ok_data = ok_res.json()
    assert ok_data["valid"] is True
    assert ok_data["hasse"]["layers"]["A"] == 0
    assert ok_data["hasse"]["layers"]["B"] == 1


def test_rbac_auth_curricula_crud_and_personal_plans(client: TestClient) -> None:
    valid_csv = b"code,name,credits,prereqs\nX1,Co so,3,\nX2,Nang cao,3,X1\n"

    # Guest cannot create shared curriculum -> 401
    r_guest = client.post(
        "/api/v1/curricula",
        files={"file": ("new.csv", valid_csv, "text/csv")},
        data={"name": "Custom CTĐT", "institution": "VJU"},
    )
    assert r_guest.status_code == 401

    # Student cannot create shared curriculum -> 403
    student_token = _login(client, "student", "student123")
    r_student = client.post(
        "/api/v1/curricula",
        headers={"Authorization": f"Bearer {student_token}"},
        files={"file": ("new.csv", valid_csv, "text/csv")},
        data={"name": "Custom CTĐT", "institution": "VJU"},
    )
    assert r_student.status_code == 403

    # Staff can create and delete shared curriculum -> 201 then 200
    staff_token = _login(client, "staff", "staff123")
    r_staff = client.post(
        "/api/v1/curricula",
        headers={"Authorization": f"Bearer {staff_token}"},
        files={"file": ("new.csv", valid_csv, "text/csv")},
        data={"name": "CTĐT Mới", "institution": "VJU"},
    )
    assert r_staff.status_code == 201
    created_id = r_staff.json()["id"]

    # Student can register a new account and save personal plan
    reg = client.post(
        "/api/v1/auth/register",
        json={"username": "sv_new", "password": "password123"},
    )
    assert reg.status_code == 201
    new_token = reg.json()["access_token"]

    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {new_token}"})
    assert me.status_code == 200
    assert me.json()["role"] == "student"

    save_plan = client.post(
        "/api/v1/plans",
        headers={"Authorization": f"Bearer {new_token}"},
        json={
            "title": "Lộ trình K2026",
            "curriculum_id": "vju_cse",
            "passed_courses": ["VJU2002", "CSE1002"],
            "semesters": [["CSE2002", "CSE3003"]],
        },
    )
    assert save_plan.status_code == 201

    plans = client.get("/api/v1/plans", headers={"Authorization": f"Bearer {new_token}"})
    assert plans.status_code == 200
    assert len(plans.json()) == 1
    assert plans.json()[0]["title"] == "Lộ trình K2026"

    # Staff deletes custom curriculum
    del_res = client.delete(
        f"/api/v1/curricula/{created_id}",
        headers={"Authorization": f"Bearer {staff_token}"},
    )
    assert del_res.status_code == 200


def test_hasse_schedule_electives_impact_and_pdf_export(client: TestClient) -> None:
    # Hasse (F2)
    h_res = client.post(
        "/api/v1/curricula/vju_cse/hasse",
        json={"passed": ["PHI1006", "VJU1001", "VJU2002", "VJU2003", "CSE1001", "CSE1002"]},
    )
    assert h_res.status_code == 200
    h_data = h_res.json()
    assert h_data["status"]["CSE1002"] == "completed"
    assert h_data["status"]["CSE2002"] == "eligible"
    assert h_data["status"]["CSE4090"] == "locked"

    # Schedule (F3 + N1 comparison)
    s_res = client.post(
        "/api/v1/curricula/vju_cse/schedule",
        json={
            "algorithm": "list_heuristic",
            "max_courses": 7,
            "max_credits": 22,
            "start_term_parity": "odd",
            "use_parity": True,
            "use_coreqs": True,
            "passed": [],
        },
    )
    assert s_res.status_code == 200
    s_data = s_res.json()
    assert s_data["status"] in ("optimal", "feasible")
    assert s_data["total_semesters"] >= 6
    assert s_data["official_comparison"]["official_semesters"] == 8

    # Electives (F4)
    e_res = client.post(
        "/api/v1/curricula/vju_cse/electives",
        json={
            "target_skills": ["deep_learning", "nlp", "docker", "nonexistent_skill"],
            "passed": ["CSE1002"],
            "electives_only": True,
        },
    )
    assert e_res.status_code == 200
    e_data = e_res.json()
    assert "nonexistent_skill" in e_data["exact"]["uncoverable_skills"]
    assert len(e_data["exact"]["selected_courses"]) >= 2
    assert len(e_data["missing_prerequisites"]) >= 1
    assert len(e_data["bipartite_edges"]) >= 2

    # Impact (F5)
    i_res = client.post(
        "/api/v1/curricula/vju_cse/impact",
        json={
            "baseline_semesters": s_data["semesters"],
            "failed_courses": ["CSE1002"],
            "max_courses": 7,
            "max_credits": 22,
            "start_term_parity": "odd",
            "use_parity": True,
            "use_coreqs": True,
            "allow_elective_substitution": False,
            "algorithm": "list_heuristic",
        },
    )
    assert i_res.status_code == 200
    i_data = i_res.json()
    assert i_data["fail_term"] == 1
    assert i_data["delay_semesters"] >= 1
    assert len(i_data["affected_courses"]) >= 1

    # PDF Export (F6) — verify valid Vietnamese PDF bytes
    pdf_res = client.post(
        "/api/v1/export/pdf",
        json={
            "title": "Lộ trình học tập BCSE – Nguyễn Văn Ánh",
            "curriculum_id": "vju_cse",
            "semesters": s_data["semesters"],
            "passed": [],
            "algorithm": s_data["algorithm"],
            "total_semesters": s_data["total_semesters"],
        },
    )
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"].startswith("application/pdf")
    assert pdf_res.content.startswith(b"%PDF-")
    assert len(pdf_res.content) > 1500


def test_review_regressions_pdf_xml_escape_api_422_and_jwt_hardening(client: TestClient) -> None:
    """Regression for review #2 (PDF XML escape), #4 (electives cycle & impact unknown 422), #6 (JWT)."""
    # #2: Special XML/HTML characters in PDF fields must not crash ReportLab (no 500)
    pdf_special = client.post(
        "/api/v1/export/pdf",
        json={
            "title": "<b>Unclosed & <script>Lộ trình A < B",
            "curriculum_id": "vju_cse",
            "semesters": [["CSE1002"]],
            "passed": ["VJU2002"],
            "student_name": "Nguyễn <A> & B",
        },
    )
    assert pdf_special.status_code == 200
    assert pdf_special.content.startswith(b"%PDF-")

    # #4: Electives on cyclic custom CSV returns 422 (never 500)
    cyclic_csv = "code,name,credits,prereqs,elective_group,skills\nA,A,3,B,G1,ml\nB,B,3,A,G1,nlp\n"
    e_cyc = client.post(
        "/api/v1/curricula/custom/electives",
        json={"target_skills": ["ml"], "passed": [], "electives_only": True, "custom_csv": cyclic_csv},
    )
    assert e_cyc.status_code == 422

    # #4: Impact with unknown course code in baseline_semesters returns 422 (never 500)
    imp_bad = client.post(
        "/api/v1/curricula/vju_cse/impact",
        json={
            "baseline_semesters": [["CSE1002", "UNKNOWN_COURSE"]],
            "failed_courses": ["CSE1002"],
        },
    )
    assert imp_bad.status_code == 422

    # #6: Malformed JWT (alg=none or non-dict payload) returns 401 cleanly
    import base64, json
    bad_hdr = base64.urlsafe_b64encode(json.dumps({"alg": "none"}).encode()).decode().rstrip("=")
    bad_pay = base64.urlsafe_b64encode(b"[]").decode().rstrip("=")
    r_bad_jwt = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {bad_hdr}.{bad_pay}.sig"},
    )
    assert r_bad_jwt.status_code == 401
