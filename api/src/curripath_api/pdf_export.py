from __future__ import annotations

from io import BytesIO
from pathlib import Path
from typing import Sequence
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from curripath_core import Curriculum

_FONT_REGISTERED = False
_FONT_REGULAR = "Helvetica"
_FONT_BOLD = "Helvetica-Bold"


def _ensure_vietnamese_font() -> tuple[str, str]:
    """Register a Unicode TTF font capable of rendering full Vietnamese diacritics."""
    global _FONT_REGISTERED, _FONT_REGULAR, _FONT_BOLD
    if _FONT_REGISTERED:
        return _FONT_REGULAR, _FONT_BOLD

    pkg_fonts = Path(__file__).resolve().parent / "fonts"
    candidates: list[tuple[Path, Path | None]] = [
        (pkg_fonts / "DejaVuSans.ttf", pkg_fonts / "DejaVuSans-Bold.ttf"),
        (
            Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
            Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
        ),
        (
            Path("/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"),
            Path("/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"),
        ),
        (
            Path("/System/Library/Fonts/Supplemental/Arial.ttf"),
            Path("/System/Library/Fonts/Supplemental/Arial Bold.ttf"),
        ),
        (
            Path("/System/Library/Fonts/Supplemental/Tahoma.ttf"),
            Path("/System/Library/Fonts/Supplemental/Tahoma Bold.ttf"),
        ),
    ]

    for reg_path, bold_path in candidates:
        if reg_path.exists():
            pdfmetrics.registerFont(TTFont("CurriPathSans", str(reg_path)))
            _FONT_REGULAR = "CurriPathSans"
            if bold_path is not None and bold_path.exists():
                pdfmetrics.registerFont(TTFont("CurriPathSans-Bold", str(bold_path)))
                _FONT_BOLD = "CurriPathSans-Bold"
            else:
                _FONT_BOLD = "CurriPathSans"
            _FONT_REGISTERED = True
            return _FONT_REGULAR, _FONT_BOLD

    _FONT_REGISTERED = True
    return _FONT_REGULAR, _FONT_BOLD


def build_roadmap_pdf(
    title: str,
    curriculum: Curriculum,
    semesters: Sequence[Sequence[str]],
    passed: Sequence[str],
    algorithm: str,
    student_name: str = "",
) -> bytes:
    """Render a clean Vietnamese UTF-8 academic roadmap PDF (F6)."""
    font_reg, font_bold = _ensure_vietnamese_font()
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=title,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "CPTitle",
        parent=styles["Heading1"],
        fontName=font_bold,
        fontSize=15,
        leading=20,
        textColor=colors.HexColor("#1e293b"),
        spaceAfter=4,
    )
    meta_style = ParagraphStyle(
        "CPMeta",
        parent=styles["Normal"],
        fontName=font_reg,
        fontSize=9.5,
        leading=14,
        textColor=colors.HexColor("#475569"),
        spaceAfter=10,
    )
    section_style = ParagraphStyle(
        "CPSection",
        parent=styles["Heading2"],
        fontName=font_bold,
        fontSize=11,
        leading=15,
        textColor=colors.HexColor("#4f46e5"),
        spaceBefore=8,
        spaceAfter=4,
    )
    cell_style = ParagraphStyle(
        "CPCell",
        parent=styles["Normal"],
        fontName=font_reg,
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor("#0f172a"),
    )
    cell_bold = ParagraphStyle(
        "CPCellBold",
        parent=cell_style,
        fontName=font_bold,
    )

    cmap = curriculum.course_map()
    scheduled_credits = sum(
        cmap[code].credits for sem in semesters for code in sem if code in cmap
    )
    passed_credits = sum(cmap[code].credits for code in passed if code in cmap)

    story: list[object] = []
    story.append(Paragraph(escape(title), title_style))
    meta_lines = [
        f"<b>Chương trình đào tạo:</b> {escape(curriculum.name)} ({escape(curriculum.institution)})",
        f"<b>Thuật toán tối ưu:</b> {escape(algorithm)} &nbsp;|&nbsp; "
        f"<b>Tổng số kỳ dự kiến:</b> {len(semesters)} kỳ &nbsp;|&nbsp; "
        f"<b>Tín chỉ xếp lịch:</b> {scheduled_credits} TC &nbsp;|&nbsp; "
        f"<b>Đã hoàn thành:</b> {len(passed)} môn ({passed_credits} TC)",
    ]
    if student_name:
        meta_lines.insert(0, f"<b>Sinh viên:</b> {escape(student_name)}")
    story.append(Paragraph("<br/>".join(meta_lines), meta_style))

    for idx, sem in enumerate(semesters, start=1):
        sem_credits = sum(cmap[c].credits for c in sem if c in cmap)
        story.append(Paragraph(f"Học kỳ {idx} — {len(sem)} học phần ({sem_credits} tín chỉ)", section_style))
        if not sem:
            story.append(Paragraph("<i>Học kỳ trống (chờ mở lớp theo kỳ chẵn/lẻ).</i>", meta_style))
            continue

        rows: list[list[object]] = [
            [
                Paragraph("Mã HP", cell_bold),
                Paragraph("Tên học phần", cell_bold),
                Paragraph("TC", cell_bold),
                Paragraph("Tiên quyết", cell_bold),
                Paragraph("Kỳ mở", cell_bold),
            ]
        ]
        for code in sem:
            course = cmap.get(code)
            if course is None:
                esc_code = escape(code)
                rows.append([Paragraph(esc_code, cell_style), Paragraph(esc_code, cell_style), "0", "-", "-"])
                continue
            parity_label = {"odd": "Lẻ", "even": "Chẵn", "any": "Mọi kỳ"}[course.parity]
            prereqs_str = ", ".join(course.prereqs) if course.prereqs else "—"
            rows.append(
                [
                    Paragraph(escape(course.code), cell_bold),
                    Paragraph(escape(course.name), cell_style),
                    Paragraph(str(course.credits), cell_style),
                    Paragraph(escape(prereqs_str), cell_style),
                    Paragraph(parity_label, cell_style),
                ]
            )

        table = Table(rows, colWidths=[26 * mm, 76 * mm, 12 * mm, 44 * mm, 18 * mm])
        table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#eef2ff")),
                    ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                    ("LEFTPADDING", (0, 0), (-1, -1), 5),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        story.append(table)
        story.append(Spacer(1, 3 * mm))

    if passed:
        story.append(Paragraph("Học phần đã hoàn thành (bảng điểm hiện tại)", section_style))
        passed_labels = [
            escape(f"{code} ({cmap[code].name})" if code in cmap else code) for code in passed
        ]
        story.append(Paragraph(", ".join(passed_labels), cell_style))

    doc.build(story)
    return buffer.getvalue()
