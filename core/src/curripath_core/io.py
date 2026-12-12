from __future__ import annotations

import csv
from io import BytesIO, StringIO
from typing import Any, Mapping, Sequence, cast

import openpyxl

from .models import (
    Course,
    Curriculum,
    CurriculumValidationError,
    ElectiveGroup,
    Parity,
    ValidationIssue,
)

VALID_PARITIES: frozenset[str] = frozenset({"any", "odd", "even"})
REQUIRED_COLUMNS: frozenset[str] = frozenset({"code", "name", "credits"})


def _clean(value: Any) -> str:
    if value is None:
        return ""
    return str(value).strip()


def _split_list(value: str) -> tuple[str, ...]:
    if not value:
        return ()
    parts: list[str] = []
    seen: set[str] = set()
    for token in value.replace("|", ";").split(";"):
        item = token.strip()
        if item and item not in seen:
            seen.add(item)
            parts.append(item)
    return tuple(parts)


def validate_curriculum(curriculum: Curriculum) -> list[ValidationIssue]:
    issues: list[ValidationIssue] = []
    seen_codes: set[str] = set()
    codes: set[str] = {c.code for c in curriculum.courses}
    group_members: dict[str, int] = {}

    if not curriculum.courses:
        issues.append(ValidationIssue(row=None, field="courses", message="Chương trình đào tạo phải có ít nhất một học phần."))
        return issues

    for idx, course in enumerate(curriculum.courses, start=2):
        if not course.code:
            issues.append(ValidationIssue(row=idx, field="code", message="Thiếu mã học phần."))
        elif course.code in seen_codes:
            issues.append(ValidationIssue(row=idx, field="code", message=f"Trùng mã học phần '{course.code}'."))
        else:
            seen_codes.add(course.code)

        if not course.name:
            issues.append(ValidationIssue(row=idx, field="name", message=f"Học phần '{course.code}' thiếu tên."))

        if course.credits <= 0:
            issues.append(ValidationIssue(row=idx, field="credits", message=f"Số tín chỉ của '{course.code}' phải > 0."))

        if course.parity not in VALID_PARITIES:
            issues.append(
                ValidationIssue(row=idx, field="parity", message=f"Giá trị parity '{course.parity}' không hợp lệ (any/odd/even).")
            )

        if course.recommended_term is not None and course.recommended_term <= 0:
            issues.append(
                ValidationIssue(row=idx, field="recommended_term", message=f"Học kỳ chuẩn của '{course.code}' phải >= 1.")
            )

        for pre in course.prereqs:
            if pre == course.code:
                issues.append(ValidationIssue(row=idx, field="prereqs", message=f"Học phần '{course.code}' không thể tự tiên quyết chính nó."))
            elif pre not in codes:
                issues.append(ValidationIssue(row=idx, field="prereqs", message=f"Tiên quyết '{pre}' của '{course.code}' không tồn tại."))

        for co in course.coreqs:
            if co == course.code:
                issues.append(ValidationIssue(row=idx, field="coreqs", message=f"Học phần '{course.code}' không thể song hành chính nó."))
            elif co not in codes:
                issues.append(ValidationIssue(row=idx, field="coreqs", message=f"Môn song hành '{co}' của '{course.code}' không tồn tại."))

        if course.elective_group:
            group_members[course.elective_group] = group_members.get(course.elective_group, 0) + 1

    seen_groups: set[str] = set()
    for group in curriculum.elective_groups:
        if group.group_id in seen_groups:
            issues.append(ValidationIssue(row=None, field="elective_groups", message=f"Trùng mã nhóm tự chọn '{group.group_id}'."))
        seen_groups.add(group.group_id)
        member_count = group_members.get(group.group_id, 0)
        if group.required_count < 0:
            issues.append(ValidationIssue(row=None, field="elective_groups", message=f"Số môn yêu cầu của nhóm '{group.group_id}' phải >= 0."))
        elif group.required_count > member_count:
            issues.append(
                ValidationIssue(
                    row=None,
                    field="elective_groups",
                    message=f"Nhóm tự chọn '{group.group_id}' yêu cầu {group.required_count} môn nhưng chỉ có {member_count} môn.",
                )
            )

    return issues


def _parse_rows(
    headers: Sequence[str],
    rows: Sequence[Mapping[str, Any]],
    extra_groups: Sequence[ElectiveGroup],
    name: str,
    institution: str,
) -> Curriculum:
    norm_headers = {h.strip().lower() for h in headers if h and h.strip()}
    missing = REQUIRED_COLUMNS - norm_headers
    if missing:
        raise CurriculumValidationError(
            [ValidationIssue(row=1, field="header", message=f"Thiếu cột bắt buộc: {', '.join(sorted(missing))}.")]
        )

    issues: list[ValidationIssue] = []
    courses: list[Course] = []
    inferred_groups: dict[str, ElectiveGroup] = {g.group_id: g for g in extra_groups}

    for row_num, raw_row in enumerate(rows, start=2):
        row = {k.strip().lower(): _clean(v) for k, v in raw_row.items() if k is not None}
        if not any(row.values()):
            continue

        code = row.get("code", "")
        cname = row.get("name", "")
        credits_str = row.get("credits", "")
        try:
            credits_val = int(float(credits_str)) if credits_str else -1
        except ValueError:
            issues.append(ValidationIssue(row=row_num, field="credits", message=f"Số tín chỉ không hợp lệ: '{credits_str}'."))
            credits_val = 1

        parity_raw = (row.get("parity", "") or "any").lower()
        if parity_raw not in VALID_PARITIES:
            issues.append(ValidationIssue(row=row_num, field="parity", message=f"Parity '{parity_raw}' phải thuộc any/odd/even."))
            parity_val: Parity = "any"
        else:
            parity_val = cast(Parity, parity_raw)

        rec_str = row.get("recommended_term", "")
        rec_term: int | None = None
        if rec_str:
            try:
                rec_term = int(float(rec_str))
            except ValueError:
                issues.append(ValidationIssue(row=row_num, field="recommended_term", message=f"Học kỳ chuẩn không hợp lệ: '{rec_str}'."))

        group_id = row.get("elective_group", "") or None
        req_str = row.get("elective_required", "")
        if group_id and req_str:
            try:
                req_val = int(float(req_str))
            except ValueError:
                issues.append(ValidationIssue(row=row_num, field="elective_required", message=f"Số môn yêu cầu không hợp lệ: '{req_str}'."))
            else:
                if group_id not in inferred_groups:
                    inferred_groups[group_id] = ElectiveGroup(group_id=group_id, required_count=req_val)
                elif inferred_groups[group_id].required_count != req_val:
                    issues.append(
                        ValidationIssue(
                            row=row_num,
                            field="elective_required",
                            message=f"Nhóm '{group_id}' khai báo số môn yêu cầu không thống nhất ({inferred_groups[group_id].required_count} vs {req_val}).",
                        )
                    )

        courses.append(
            Course(
                code=code,
                name=cname,
                credits=credits_val,
                prereqs=_split_list(row.get("prereqs", "")),
                coreqs=_split_list(row.get("coreqs", "")),
                parity=parity_val,
                elective_group=group_id,
                skills=_split_list(row.get("skills", "")),
                recommended_term=rec_term,
            )
        )

    curriculum = Curriculum(
        name=name,
        institution=institution,
        courses=tuple(courses),
        elective_groups=tuple(inferred_groups.values()),
    )
    issues.extend(validate_curriculum(curriculum))
    if issues:
        raise CurriculumValidationError(issues)
    return curriculum


def load_curriculum_csv(content: str | bytes, name: str = "Uploaded", institution: str = "") -> Curriculum:
    text = content.decode("utf-8-sig") if isinstance(content, bytes) else content.lstrip("\ufeff")
    reader = csv.DictReader(StringIO(text))
    headers = list(reader.fieldnames or [])
    rows = list(reader)
    return _parse_rows(headers, rows, [], name=name, institution=institution)


def load_curriculum_xlsx(data: bytes, name: str = "Uploaded", institution: str = "") -> Curriculum:
    try:
        wb = openpyxl.load_workbook(BytesIO(data), data_only=True, read_only=True)
    except Exception as exc:
        raise CurriculumValidationError(
            [ValidationIssue(row=None, field="file", message=f"Không đọc được tệp Excel (.xlsx): {exc}")]
        ) from exc

    try:
        course_sheet = wb["courses"] if "courses" in wb.sheetnames else wb.worksheets[0]
        raw_iter = course_sheet.iter_rows(values_only=True)
        try:
            header_tuple = next(raw_iter)
        except StopIteration as exc:
            raise CurriculumValidationError([ValidationIssue(row=1, field="header", message="Trang tính rỗng.")]) from exc
        headers = [_clean(h) for h in header_tuple]
        rows: list[dict[str, Any]] = []
        for values in raw_iter:
            if not any(v is not None and str(v).strip() for v in values):
                continue
            rows.append({headers[i]: values[i] if i < len(values) else None for i in range(len(headers)) if headers[i]})

        extra_groups: list[ElectiveGroup] = []
        if "elective_groups" in wb.sheetnames:
            gs = wb["elective_groups"]
            g_iter = gs.iter_rows(values_only=True)
            g_headers = [_clean(h).lower() for h in next(g_iter, ())]
            for g_row_num, g_vals in enumerate(g_iter, start=2):
                if not any(v is not None and str(v).strip() for v in g_vals):
                    continue
                g_map = {g_headers[i]: _clean(g_vals[i]) if i < len(g_vals) else "" for i in range(len(g_headers))}
                gid = g_map.get("group_id", "")
                if not gid:
                    continue
                try:
                    req = int(float(g_map.get("required_count", "0") or "0"))
                except ValueError as exc:
                    raise CurriculumValidationError(
                        [ValidationIssue(row=g_row_num, field="elective_groups", message=f"Số môn yêu cầu không hợp lệ cho nhóm '{gid}'.")]
                    ) from exc
                extra_groups.append(ElectiveGroup(group_id=gid, required_count=req, name=g_map.get("name", "")))
    finally:
        wb.close()

    return _parse_rows(headers, rows, extra_groups, name=name, institution=institution)


def curriculum_to_csv(curriculum: Curriculum) -> str:
    buf = StringIO()
    group_req = {g.group_id: g.required_count for g in curriculum.elective_groups}
    fieldnames = [
        "code",
        "name",
        "credits",
        "prereqs",
        "coreqs",
        "parity",
        "elective_group",
        "elective_required",
        "skills",
        "recommended_term",
    ]
    writer = csv.DictWriter(buf, fieldnames=fieldnames, lineterminator="\n")
    writer.writeheader()
    for c in curriculum.courses:
        writer.writerow(
            {
                "code": c.code,
                "name": c.name,
                "credits": c.credits,
                "prereqs": ";".join(c.prereqs),
                "coreqs": ";".join(c.coreqs),
                "parity": c.parity,
                "elective_group": c.elective_group or "",
                "elective_required": group_req[c.elective_group] if c.elective_group in group_req else "",
                "skills": ";".join(c.skills),
                "recommended_term": c.recommended_term if c.recommended_term is not None else "",
            }
        )
    return buf.getvalue()
