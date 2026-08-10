"""CSV and PDF rendering for the admin reports screen.

Every report reduces to the same shape — a title, column headings and rows of
strings — so one renderer serves all seven rather than seven bespoke ones.

The PDF is written by hand. reportlab and fpdf both lack cp314 wheels on this
machine (the same wall DeepFace hit), and a paginated table of text needs only
a fraction of what those libraries do.
"""

from __future__ import annotations

import csv
import io
from dataclasses import dataclass, field
from datetime import datetime


@dataclass
class Report:
    key: str
    title: str
    columns: list[str]
    rows: list[list[str]] = field(default_factory=list)
    generated_at: datetime = field(default_factory=datetime.now)
    # Human-readable summary of the filters used, printed on the PDF so an
    # exported page is self-describing once it is out of the browser.
    filters: str = ""


def to_csv(report: Report) -> bytes:
    buffer = io.StringIO(newline="")
    writer = csv.writer(buffer)
    writer.writerow([report.title])
    if report.filters:
        writer.writerow([report.filters])
    writer.writerow([f"Generated {report.generated_at:%Y-%m-%d %H:%M}"])
    writer.writerow([])
    writer.writerow(report.columns)
    writer.writerows(report.rows)
    # BOM so Excel opens UTF-8 without mangling names.
    return b"\xef\xbb\xbf" + buffer.getvalue().encode("utf-8")


# ─── PDF ───────────────────────────────────────────────────────────────
PAGE_W, PAGE_H = 842, 595  # A4 landscape: these tables are wide.
MARGIN = 36
LINE = 15
ROWS_PER_PAGE = 28


def _escape(text: str) -> str:
    return text.replace("\\", r"\\").replace("(", r"\(").replace(")", r"\)")


def _latin1(text: str) -> str:
    """The base-14 fonts are Latin-1. Anything outside it (— · ✓) would render
    as noise, so substitute rather than emit invalid bytes."""
    swaps = {"—": "-", "–": "-", "·": "-", "✓": "Y", "✗": "N", "…": "..."}
    for bad, good in swaps.items():
        text = text.replace(bad, good)
    return text.encode("latin-1", "replace").decode("latin-1")


def _widths(columns: list[str], rows: list[list[str]]) -> list[float]:
    """Share the page across columns in proportion to their widest cell."""
    usable = PAGE_W - 2 * MARGIN
    longest = [len(c) for c in columns]
    for row in rows:
        for i, cell in enumerate(row[: len(longest)]):
            longest[i] = max(longest[i], min(len(cell), 40))
    total = sum(longest) or 1
    return [usable * n / total for n in longest]


def _page_stream(report: Report, rows: list[list[str]], widths: list[float],
                 page_no: int, page_count: int) -> bytes:
    out: list[str] = []
    y = PAGE_H - MARGIN

    def text(x: float, y: float, value: str, size: int = 9, bold: bool = False) -> None:
        out.append(
            f"BT /{'F2' if bold else 'F1'} {size} Tf 1 0 0 1 {x:.1f} {y:.1f} Tm "
            f"({_escape(_latin1(value))}) Tj ET"
        )

    if page_no == 1:
        text(MARGIN, y, report.title, 15, bold=True)
        y -= 18
        if report.filters:
            text(MARGIN, y, report.filters, 9)
            y -= 12
        text(MARGIN, y, f"Generated {report.generated_at:%Y-%m-%d %H:%M} - "
                        f"{len(report.rows)} rows", 9)
        y -= 20
    else:
        text(MARGIN, y, f"{report.title} (continued)", 11, bold=True)
        y -= 20

    # Header row, underlined.
    x = MARGIN
    for heading, width in zip(report.columns, widths):
        text(x, y, heading.upper(), 8, bold=True)
        x += width
    y -= 4
    out.append(f"0.7 w 0.6 0.6 0.6 RG {MARGIN} {y:.1f} m {PAGE_W - MARGIN} {y:.1f} l S")
    y -= LINE

    for row in rows:
        x = MARGIN
        for cell, width in zip(row, widths):
            # Truncate rather than overlap the next column.
            limit = max(4, int(width / 4.9))
            value = cell if len(cell) <= limit else cell[: limit - 1] + "…"
            text(x, y, value, 8)
            x += width
        y -= LINE

    text(MARGIN, MARGIN - 14, f"GeoFace Nexus - page {page_no} of {page_count}", 8)
    return "\n".join(out).encode("latin-1", "replace")


def to_pdf(report: Report) -> bytes:
    rows = report.rows or [["No records match these filters"] + [""] * (len(report.columns) - 1)]
    widths = _widths(report.columns, rows)
    pages = [rows[i:i + ROWS_PER_PAGE] for i in range(0, len(rows), ROWS_PER_PAGE)]

    objects: list[bytes] = []

    def add(body: bytes) -> int:
        objects.append(body)
        return len(objects)

    font_regular = add(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica "
                       b"/Encoding /WinAnsiEncoding >>")
    font_bold = add(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold "
                    b"/Encoding /WinAnsiEncoding >>")
    # The pages object refers to its kids and vice versa, so its id is reserved
    # now and its body filled in once the page ids are known.
    pages_id = add(b"")

    page_ids: list[int] = []
    for index, chunk in enumerate(pages, start=1):
        stream = _page_stream(report, chunk, widths, index, len(pages))
        content_id = add(b"<< /Length %d >>\nstream\n%s\nendstream" % (len(stream), stream))
        page_ids.append(add(
            b"<< /Type /Page /Parent %d 0 R /MediaBox [0 0 %d %d] "
            b"/Resources << /Font << /F1 %d 0 R /F2 %d 0 R >> >> /Contents %d 0 R >>"
            % (pages_id, PAGE_W, PAGE_H, font_regular, font_bold, content_id)
        ))

    kids = b" ".join(b"%d 0 R" % pid for pid in page_ids)
    objects[pages_id - 1] = (
        b"<< /Type /Pages /Count %d /Kids [%s] >>" % (len(page_ids), kids)
    )
    catalog_id = add(b"<< /Type /Catalog /Pages %d 0 R >>" % pages_id)

    out = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for number, body in enumerate(objects, start=1):
        offsets.append(len(out))
        out += b"%d 0 obj\n" % number + body + b"\nendobj\n"

    xref_at = len(out)
    out += b"xref\n0 %d\n" % (len(objects) + 1)
    out += b"0000000000 65535 f \n"
    for offset in offsets[1:]:
        out += b"%010d 00000 n \n" % offset
    out += (
        b"trailer\n<< /Size %d /Root %d 0 R >>\nstartxref\n%d\n%%%%EOF\n"
        % (len(objects) + 1, catalog_id, xref_at)
    )
    return bytes(out)
