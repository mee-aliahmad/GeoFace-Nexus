"""Admin reports (doc §7) — preview in the browser, download as CSV or PDF.

Every report is built by a function returning the same `Report` shape, so the
preview endpoint, the CSV writer and the PDF writer all consume one structure
and the screen renders any of the seven with one table component.

Rows are strings by the time they leave here: these feed a table and two file
formats, and formatting them once server-side keeps a date looking the same in
all three.
"""

import uuid
from datetime import date as date_type

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session, aliased

from app.api.deps import require_admin
from app.db.session import get_db
from app.models.attendance import Attendance
from app.models.enums import AlertStatus, AttendanceStatus, MarkType, VerificationStatus
from app.models.operations import Alert, IncidentReport, LeaveRequest
from app.models.site import Site
from app.models.user import EmployeeProfile, User
from app.services.alert_status import effective_alert_status
from app.services.reportgen import Report, to_csv, to_pdf

router = APIRouter(prefix="/reports", tags=["reports"])

DASH = "—"

REPORT_TITLES = {
    "daily": "Daily Attendance Report",
    "monthly": "Monthly Attendance Report",
    "employee": "Employee-wise Report",
    "site": "Site-wise Report",
    "alerts": "Missed Alert Report",
    "leave": "Leave Report",
    "incident": "Incident Report",
}


class Filters:
    """The four filters the screen exposes, shared by every report."""

    def __init__(self, date_from, date_to, employee_id, site_id):
        self.date_from = date_from
        self.date_to = date_to
        self.employee_id = employee_id
        self.site_id = site_id

    def describe(self, db: Session) -> str:
        parts = []
        if self.date_from or self.date_to:
            parts.append(f"{self.date_from or 'start'} to {self.date_to or 'today'}")
        if self.employee_id:
            user = db.get(User, self.employee_id)
            parts.append(f"Employee: {user.name if user else self.employee_id}")
        if self.site_id:
            site = db.get(Site, self.site_id)
            parts.append(f"Site: {site.site_name if site else self.site_id}")
        return " · ".join(parts) or "All employees, all sites, all dates"


def _hhmm(value) -> str:
    return value.strftime("%H:%M") if value else DASH


def _fold_marks(rows) -> list[dict]:
    """One row per employee/site/day, with both times on it.

    Same reason as the attendance screen: the table stores a row per mark, and
    a report of "who worked what" wants a row per day.
    """
    days: dict[tuple, dict] = {}
    for mark, employee, site in rows:
        day = mark.mark_time.date()
        key = (mark.employee_id, mark.site_id, day)
        record = days.setdefault(key, {
            "employee": employee.name if employee else DASH,
            "site": site.site_name if site else DASH,
            "date": day,
            "in": None, "out": None,
            "status": mark.attendance_status,
            "verified": mark.verification_status == VerificationStatus.VERIFIED,
        })
        if mark.mark_type == MarkType.CHECK_IN:
            if record["in"] is None or mark.verification_status == VerificationStatus.VERIFIED:
                record["in"] = mark.mark_time
                record["status"] = mark.attendance_status
        else:
            record["out"] = mark.mark_time

    for record in days.values():
        if record["in"] and record["out"]:
            minutes = int((record["out"] - record["in"]).total_seconds() // 60)
            if minutes < 0:
                minutes += 24 * 60
            record["hours"] = round(minutes / 60, 1)
        else:
            record["hours"] = None
    return sorted(days.values(), key=lambda r: (r["date"], r["employee"]), reverse=True)


def _attendance_rows(db: Session, filters: Filters):
    employee = aliased(User)
    stmt = (
        select(Attendance, employee, Site)
        .join(employee, employee.user_id == Attendance.employee_id)
        .join(Site, Site.site_id == Attendance.site_id)
    )
    if filters.employee_id:
        stmt = stmt.where(Attendance.employee_id == filters.employee_id)
    if filters.site_id:
        stmt = stmt.where(Attendance.site_id == filters.site_id)
    if filters.date_from:
        stmt = stmt.where(Attendance.mark_time >= filters.date_from)
    if filters.date_to:
        stmt = stmt.where(func.date(Attendance.mark_time) <= filters.date_to)
    return db.execute(stmt.order_by(Attendance.mark_time)).all()


# ─── The seven reports ────────────────────────────────────────────────
def _daily(db: Session, filters: Filters) -> Report:
    records = _fold_marks(_attendance_rows(db, filters))
    return Report(
        key="daily", title=REPORT_TITLES["daily"],
        columns=["Employee", "Date", "Site", "Check-In", "Check-Out", "Hours", "Status"],
        rows=[
            [r["employee"], str(r["date"]), r["site"], _hhmm(r["in"]), _hhmm(r["out"]),
             f"{r['hours']}h" if r["hours"] is not None else DASH,
             r["status"].value.title()]
            for r in records
        ],
    )


def _monthly(db: Session, filters: Filters) -> Report:
    """Per employee per month, so trends are visible without reading every day."""
    records = _fold_marks(_attendance_rows(db, filters))
    buckets: dict[tuple, dict] = {}
    for record in records:
        key = (record["employee"], record["date"].strftime("%Y-%m"))
        bucket = buckets.setdefault(key, {"days": 0, "present": 0, "late": 0,
                                          "absent": 0, "hours": 0.0})
        bucket["days"] += 1
        status = record["status"]
        if status == AttendanceStatus.LATE:
            bucket["late"] += 1
        elif status == AttendanceStatus.ABSENT:
            bucket["absent"] += 1
        else:
            bucket["present"] += 1
        bucket["hours"] += record["hours"] or 0.0

    return Report(
        key="monthly", title=REPORT_TITLES["monthly"],
        columns=["Employee", "Month", "Days Marked", "Present", "Late", "Absent",
                 "Total Hours", "Avg Hours/Day"],
        rows=[
            [employee, month, str(b["days"]), str(b["present"]), str(b["late"]),
             str(b["absent"]), f"{b['hours']:.1f}h",
             f"{b['hours'] / b['days']:.1f}h" if b["days"] else DASH]
            for (employee, month), b in sorted(buckets.items())
        ],
    )


def _employee(db: Session, filters: Filters) -> Report:
    records = _fold_marks(_attendance_rows(db, filters))
    return Report(
        key="employee", title=REPORT_TITLES["employee"],
        columns=["Employee", "Date", "Site", "Check-In", "Check-Out", "Hours", "Status"],
        rows=[
            [r["employee"], str(r["date"]), r["site"], _hhmm(r["in"]), _hhmm(r["out"]),
             f"{r['hours']}h" if r["hours"] is not None else DASH,
             r["status"].value.title()]
            for r in sorted(records, key=lambda r: (r["employee"], r["date"]))
        ],
    )


def _site(db: Session, filters: Filters) -> Report:
    records = _fold_marks(_attendance_rows(db, filters))
    buckets: dict[str, dict] = {}
    for record in records:
        bucket = buckets.setdefault(
            record["site"], {"employees": set(), "days": 0, "verified": 0, "hours": 0.0}
        )
        bucket["employees"].add(record["employee"])
        bucket["days"] += 1
        bucket["verified"] += 1 if record["verified"] else 0
        bucket["hours"] += record["hours"] or 0.0

    return Report(
        key="site", title=REPORT_TITLES["site"],
        columns=["Site", "Employees", "Days Marked", "Verified", "Failed",
                 "Verification Rate", "Total Hours"],
        rows=[
            [site, str(len(b["employees"])), str(b["days"]), str(b["verified"]),
             str(b["days"] - b["verified"]),
             f"{100 * b['verified'] / b['days']:.0f}%" if b["days"] else DASH,
             f"{b['hours']:.1f}h"]
            for site, b in sorted(buckets.items())
        ],
    )


def _alerts(db: Session, filters: Filters) -> Report:
    """Missed and failed only — a report of alerts that went well would be a
    list of every alert ever sent, which is the alerts screen."""
    employee = aliased(User)
    stmt = (
        select(Alert, employee, Site)
        .join(employee, employee.user_id == Alert.employee_id)
        .outerjoin(Site, Site.site_id == Alert.site_id)
        # Not filtered in SQL: a pending alert past its deadline is missed but
        # the column still says pending, so the rows are filtered below on the
        # derived status instead.
    )
    if filters.employee_id:
        stmt = stmt.where(Alert.employee_id == filters.employee_id)
    if filters.site_id:
        stmt = stmt.where(Alert.site_id == filters.site_id)
    if filters.date_from:
        stmt = stmt.where(func.date(Alert.scheduled_time) >= filters.date_from)
    if filters.date_to:
        stmt = stmt.where(func.date(Alert.scheduled_time) <= filters.date_to)

    def verdict(value: bool | None) -> str:
        return DASH if value is None else ("Pass" if value else "Fail")

    rows = []
    for alert, emp, site in db.execute(stmt.order_by(Alert.scheduled_time.desc())).all():
        status = effective_alert_status(
            alert.alert_status, alert.response_deadline, alert.response_time
        )
        if status not in (AlertStatus.MISSED, AlertStatus.FAILED):
            continue
        rows.append([
            alert.alert_code or DASH, emp.name if emp else DASH,
            site.site_name if site else DASH,
            alert.scheduled_time.strftime("%Y-%m-%d %H:%M") if alert.scheduled_time else DASH,
            alert.response_time.strftime("%H:%M") if alert.response_time else "No response",
            verdict(alert.location_verified), verdict(alert.face_verified),
            verdict(alert.liveness_verified), status.value.title(),
        ])

    return Report(
        key="alerts", title=REPORT_TITLES["alerts"],
        columns=["Alert", "Employee", "Site", "Scheduled", "Responded",
                 "Location", "Face", "Liveness", "Status"],
        rows=rows,
    )


def _leave(db: Session, filters: Filters) -> Report:
    employee = aliased(User)
    reviewer = aliased(User)
    stmt = (
        select(LeaveRequest, employee, reviewer)
        .join(employee, employee.user_id == LeaveRequest.employee_id)
        .outerjoin(reviewer, reviewer.user_id == LeaveRequest.reviewed_by)
    )
    if filters.employee_id:
        stmt = stmt.where(LeaveRequest.employee_id == filters.employee_id)
    if filters.date_from:
        stmt = stmt.where(LeaveRequest.end_date >= filters.date_from)
    if filters.date_to:
        stmt = stmt.where(LeaveRequest.start_date <= filters.date_to)

    return Report(
        key="leave", title=REPORT_TITLES["leave"],
        columns=["Employee", "Type", "From", "To", "Days", "Status", "Reviewed By", "Reason"],
        rows=[
            [emp.name if emp else DASH, leave.leave_type.value.title(),
             str(leave.start_date), str(leave.end_date),
             str((leave.end_date - leave.start_date).days + 1),
             leave.leave_status.value.title(),
             rev.name if rev else DASH, leave.reason or DASH]
            for leave, emp, rev in db.execute(
                stmt.order_by(LeaveRequest.start_date.desc())
            ).all()
        ],
    )


def _incident(db: Session, filters: Filters) -> Report:
    employee = aliased(User)
    stmt = (
        select(IncidentReport, employee, Site)
        .join(employee, employee.user_id == IncidentReport.employee_id)
        .outerjoin(Site, Site.site_id == IncidentReport.site_id)
    )
    if filters.employee_id:
        stmt = stmt.where(IncidentReport.employee_id == filters.employee_id)
    if filters.site_id:
        stmt = stmt.where(IncidentReport.site_id == filters.site_id)
    if filters.date_from:
        stmt = stmt.where(func.date(IncidentReport.incident_time) >= filters.date_from)
    if filters.date_to:
        stmt = stmt.where(func.date(IncidentReport.incident_time) <= filters.date_to)

    return Report(
        key="incident", title=REPORT_TITLES["incident"],
        columns=["Code", "Employee", "Site", "Title", "Severity", "Status", "Reported"],
        rows=[
            [incident.incident_code or DASH, emp.name if emp else DASH,
             site.site_name if site else DASH, incident.title,
             incident.severity.value.title(), incident.report_status.value.title(),
             incident.incident_time.strftime("%Y-%m-%d") if incident.incident_time else DASH]
            for incident, emp, site in db.execute(
                stmt.order_by(IncidentReport.incident_time.desc())
            ).all()
        ],
    )


BUILDERS = {
    "daily": _daily, "monthly": _monthly, "employee": _employee, "site": _site,
    "alerts": _alerts, "leave": _leave, "incident": _incident,
}


def _build(db: Session, report_type: str, filters: Filters) -> Report:
    builder = BUILDERS.get(report_type)
    if builder is None:
        raise HTTPException(
            status_code=404,
            detail=f"Unknown report type. Expected one of: {', '.join(BUILDERS)}",
        )
    report = builder(db, filters)
    report.filters = filters.describe(db)
    return report


def _filters(date_from, date_to, employee_id, site_id) -> Filters:
    if date_from and date_to and date_from > date_to:
        raise HTTPException(status_code=422, detail="From date is after the To date")
    return Filters(date_from, date_to, employee_id, site_id)


@router.get("/{report_type}", summary="Report preview rows")
def preview(
    report_type: str,
    date_from: date_type | None = None,
    date_to: date_type | None = None,
    employee_id: uuid.UUID | None = None,
    site_id: uuid.UUID | None = None,
    limit: int = Query(default=100, le=1000),
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> dict:
    report = _build(db, report_type, _filters(date_from, date_to, employee_id, site_id))
    return {
        "type": report.key,
        "title": report.title,
        "columns": report.columns,
        # Capped: the preview is a sample, and the export carries everything.
        "rows": report.rows[:limit],
        "totalRows": len(report.rows),
        "truncated": len(report.rows) > limit,
        "filters": report.filters,
        "generatedAt": report.generated_at.isoformat(),
    }


@router.get("/{report_type}/export", summary="Download the report as CSV or PDF")
def export(
    report_type: str,
    format: str = Query(default="csv", pattern="^(csv|pdf)$"),
    date_from: date_type | None = None,
    date_to: date_type | None = None,
    employee_id: uuid.UUID | None = None,
    site_id: uuid.UUID | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> Response:
    report = _build(db, report_type, _filters(date_from, date_to, employee_id, site_id))
    stamp = report.generated_at.strftime("%Y%m%d-%H%M")
    filename = f"geoface-{report.key}-{stamp}.{format}"
    body = to_csv(report) if format == "csv" else to_pdf(report)
    return Response(
        content=body,
        media_type="text/csv" if format == "csv" else "application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
