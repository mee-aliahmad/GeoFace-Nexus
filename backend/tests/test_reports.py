"""Reports: every type builds, filters bite, and both exports are real files."""

import csv
import io

import pytest

TYPES = ["daily", "monthly", "employee", "site", "alerts", "leave", "incident"]


@pytest.mark.parametrize("report_type", TYPES)
def test_every_report_type_builds(client, admin_headers, report_type):
    response = client.get(f"/reports/{report_type}", headers=admin_headers)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["type"] == report_type
    assert body["columns"], "a report with no columns renders an empty table"
    # Rows must line up with the headers or the preview table shifts.
    for row in body["rows"]:
        assert len(row) == len(body["columns"]), row


def test_unknown_report_type_is_rejected(client, admin_headers):
    response = client.get("/reports/nonsense", headers=admin_headers)
    assert response.status_code == 404
    # The message should say what is valid rather than just "not found".
    assert "daily" in response.json()["detail"]


def test_reports_are_admin_only(client, employee_headers):
    assert client.get("/reports/daily", headers=employee_headers).status_code == 403


def test_reports_require_authentication(client):
    assert client.get("/reports/daily").status_code == 401


def test_inverted_date_range_is_rejected(client, admin_headers):
    response = client.get(
        "/reports/daily?date_from=2026-12-01&date_to=2026-01-01", headers=admin_headers
    )
    assert response.status_code == 422


def test_site_filter_narrows_the_result(client, admin_headers, head_office_id):
    everything = client.get("/reports/daily", headers=admin_headers).json()
    filtered = client.get(
        f"/reports/daily?site_id={head_office_id}", headers=admin_headers
    ).json()
    assert filtered["totalRows"] <= everything["totalRows"]
    # Site is the third column of the daily report.
    assert {row[2] for row in filtered["rows"]} <= {"City Bank HQ"}


def test_employee_filter_narrows_the_result(client, admin_headers):
    employees = client.get("/employees", headers=admin_headers).json()
    target = next(e for e in employees if e["name"])
    filtered = client.get(
        f"/reports/daily?employee_id={target['id']}", headers=admin_headers
    ).json()
    assert {row[0] for row in filtered["rows"]} <= {target["name"]}


def test_a_far_future_range_returns_no_rows(client, admin_headers):
    body = client.get(
        "/reports/daily?date_from=2099-01-01&date_to=2099-12-31", headers=admin_headers
    ).json()
    assert body["totalRows"] == 0
    assert body["rows"] == []


def test_missed_alert_report_only_covers_missed_and_failed(client, admin_headers):
    body = client.get("/reports/alerts", headers=admin_headers).json()
    statuses = {row[-1] for row in body["rows"]}
    assert statuses <= {"Missed", "Failed"}, statuses


def test_csv_export_parses_and_carries_every_row(client, admin_headers):
    preview = client.get("/reports/daily", headers=admin_headers).json()
    response = client.get("/reports/daily/export?format=csv", headers=admin_headers)

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")
    assert ".csv" in response.headers["content-disposition"]
    # BOM, so Excel reads UTF-8 names correctly.
    assert response.content.startswith(b"\xef\xbb\xbf")

    rows = list(csv.reader(io.StringIO(response.content.decode("utf-8-sig"))))
    header_at = next(i for i, r in enumerate(rows) if r == preview["columns"])
    body_rows = [r for r in rows[header_at + 1:] if r]
    assert len(body_rows) == preview["totalRows"]


def test_pdf_export_is_a_well_formed_pdf(client, admin_headers):
    response = client.get("/reports/alerts/export?format=pdf", headers=admin_headers)

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    body = response.content
    # Hand-written PDF: check the parts a reader actually needs to open it.
    assert body.startswith(b"%PDF-1.4")
    assert body.rstrip().endswith(b"%%EOF")
    assert b"/Type /Catalog" in body
    assert b"/Type /Pages" in body
    assert b"startxref" in body
    # The xref offset must point at the real table or readers reject the file.
    offset = int(body.rsplit(b"startxref", 1)[1].split(b"%%EOF")[0].strip())
    assert body[offset:offset + 4] == b"xref"


def test_pdf_export_survives_an_empty_report(client, admin_headers):
    """A zero-row table still has to produce an openable file."""
    response = client.get(
        "/reports/daily/export?format=pdf&date_from=2099-01-01&date_to=2099-12-31",
        headers=admin_headers,
    )
    assert response.status_code == 200
    assert response.content.startswith(b"%PDF")
    assert b"No records match these filters" in response.content


def test_export_rejects_an_unknown_format(client, admin_headers):
    assert client.get(
        "/reports/daily/export?format=docx", headers=admin_headers
    ).status_code == 422


def test_export_is_admin_only(client, employee_headers):
    assert client.get(
        "/reports/daily/export?format=csv", headers=employee_headers
    ).status_code == 403
