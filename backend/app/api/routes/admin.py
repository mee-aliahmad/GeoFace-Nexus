"""Dashboard aggregation — backs /admin/dashboard's summary cards."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.db.session import get_db
from app.models.attendance import Attendance
from app.models.enums import (
    AlertStatus,
    AttendanceStatus,
    IncidentStatus,
    LeaveStatus,
    MarkType,
    Status,
    VerificationStatus,
)
from app.models.operations import Alert, IncidentReport, LeaveRequest
from app.models.shift import Shift
from app.models.site import Site
from app.models.user import EmployeeProfile, User
from app.schemas.operations import AdminSummary

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/summary", response_model=AdminSummary)
def summary(db: Session = Depends(get_db), _: User = Depends(require_admin)) -> AdminSummary:
    today = datetime.now(timezone.utc).date()

    def count(stmt) -> int:
        return db.scalar(stmt) or 0

    total_employees = count(select(func.count(EmployeeProfile.employee_id)))
    active_employees = count(
        select(func.count(EmployeeProfile.employee_id)).where(
            EmployeeProfile.status == Status.ACTIVE
        )
    )
    shifts_today = count(
        select(func.count(Shift.shift_id)).where(Shift.shift_date == today)
    )
    present_today = count(
        select(func.count(func.distinct(Attendance.employee_id))).where(
            func.date(Attendance.mark_time) == today,
            Attendance.mark_type == MarkType.CHECK_IN,
            Attendance.attendance_status.in_(
                [AttendanceStatus.PRESENT, AttendanceStatus.LATE]
            ),
        )
    )

    return AdminSummary(
        total_employees=total_employees,
        active_employees=active_employees,
        total_sites=count(select(func.count(Site.site_id))),
        shifts_today=shifts_today,
        present_today=present_today,
        # Scheduled but not yet marked present — never negative.
        absent_today=max(shifts_today - present_today, 0),
        pending_leaves=count(
            select(func.count(LeaveRequest.leave_id)).where(
                LeaveRequest.leave_status == LeaveStatus.PENDING
            )
        ),
        open_incidents=count(
            select(func.count(IncidentReport.incident_id)).where(
                IncidentReport.report_status != IncidentStatus.RESOLVED
            )
        ),
        pending_alerts=count(
            select(func.count(Alert.alert_id)).where(Alert.alert_status == AlertStatus.PENDING)
        ),
        verification_failures_today=count(
            select(func.count(Attendance.attendance_id)).where(
                func.date(Attendance.mark_time) == today,
                Attendance.verification_status == VerificationStatus.FAILED,
            )
        ),
    )
