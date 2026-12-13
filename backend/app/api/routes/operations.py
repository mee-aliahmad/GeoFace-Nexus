"""Alerts, leave, incidents, notifications and audit.

Grouped in one module because each is a thin list/mutate surface over a single
table; splitting them would be five near-identical files.
"""

import json
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session, aliased

from app.api.deps import get_current_user, require_admin, require_employee
from app.db.session import get_db
from app.models.enums import (
    AlertStatus,
    AuditAction,
    IncidentStatus,
    LeaveStatus,
    NotificationCategory,
    Role,
)
from app.models.operations import (
    Alert,
    AlertResponse,
    AuditLog,
    IncidentReport,
    LeaveRequest,
    Notification,
)
from app.models.shift import Shift
from app.models.site import Site
from app.models.user import EmployeeProfile, User
from app.schemas.operations import (
    AlertCreate,
    AlertOut,
    AuditOut,
    IncidentCreate,
    IncidentOut,
    IncidentReview,
    LeaveCreate,
    LeaveOut,
    LeaveReview,
    NotificationOut,
)
from app.api.responses import evidence_response
from app.services.alert_dispatch import dispatch_due_alerts, is_visible_to_employee
from app.services.alert_status import effective_alert_status
from app.services.audit import record_audit
from app.services.codes import next_code
from app.services.storage import store_frame
from app.api.frames import read_burst
from app.services.verify import liveness_record, run_checks

alerts_router = APIRouter(prefix="/alerts", tags=["alerts"])
leave_router = APIRouter(prefix="/leave", tags=["leave"])
incidents_router = APIRouter(prefix="/incidents", tags=["incidents"])
notifications_router = APIRouter(prefix="/notifications", tags=["notifications"])
audit_router = APIRouter(prefix="/audit-log", tags=["audit"])


def _parse_location(raw: str) -> dict:
    try:
        value = json.loads(raw)
        return {"lat": float(value["lat"]), "lng": float(value["lng"]),
                "accuracy": value.get("accuracy")}
    except (json.JSONDecodeError, KeyError, TypeError, ValueError):
        raise HTTPException(
            status_code=422, detail="location must be JSON with numeric lat and lng"
        ) from None


def _notify(db: Session, user_id, title, message, category: NotificationCategory) -> None:
    db.add(
        Notification(
            user_id=user_id, title=title, message=message, notification_type=category
        )
    )


# ═══ Alerts ═══════════════════════════════════════════════════════════
def _alert_rows(db: Session, user: User):
    emp = aliased(User)
    stmt = (
        select(Alert, emp, EmployeeProfile, Site, Shift.shift_code)
        .join(emp, emp.user_id == Alert.employee_id)
        .outerjoin(EmployeeProfile, EmployeeProfile.employee_id == Alert.employee_id)
        .outerjoin(Site, Site.site_id == Alert.site_id)
        .outerjoin(Shift, Shift.shift_id == Alert.shift_id)
    )
    if user.role == Role.EMPLOYEE:
        stmt = stmt.where(Alert.employee_id == user.user_id)
    return db.execute(stmt.order_by(Alert.alert_time.desc())).all()


def _alert_out(a: Alert, employee, profile, site, shift_code) -> AlertOut:
    return AlertOut(
        id=a.alert_id,
        alert_code=a.alert_code,
        employee_id=a.employee_id,
        employee_name=employee.name if employee else None,
        employee_code=profile.employee_code if profile else None,
        designation=profile.designation if profile else None,
        phone=employee.phone_no if employee else None,
        site_id=a.site_id,
        site_name=site.site_name if site else None,
        site_address=site.address if site else None,
        site_radius=site.geofence_radius_meters if site else None,
        site_latitude=float(site.latitude) if site else None,
        site_longitude=float(site.longitude) if site else None,
        shift_code=shift_code,
        message=a.message,
        shift_id=a.shift_id,
        scheduled_time=a.scheduled_time,
        response_deadline=a.response_deadline,
        response_time=a.response_time,
        # Derived, not stored: an unanswered alert past its deadline is missed,
        # and nothing writes that back on a timer.
        status=effective_alert_status(a.alert_status, a.response_deadline, a.response_time),
        # Straight from the row now — previously all three were derived from
        # alert_status, so a face-only failure was indistinguishable.
        location_verified=a.location_verified,
        face_verified=a.face_verified,
        liveness_verified=a.liveness_verified,
        date=a.alert_time.date() if a.alert_time else None,
    )


@alerts_router.get("", response_model=list[AlertOut])
def list_alerts(
    db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> list[AlertOut]:
    if user.role == Role.EMPLOYEE:
        # No scheduler, so due alerts are notified on the way past.
        dispatch_due_alerts(db, user.user_id)
        # Future alerts are withheld: seeing the next check coming would let an
        # employee who is off site simply be back in time for it.
        return [
            _alert_out(*row) for row in _alert_rows(db, user)
            if is_visible_to_employee(row[0])
        ]
    return [_alert_out(*row) for row in _alert_rows(db, user)]


@alerts_router.post("", response_model=AlertOut, status_code=status.HTTP_201_CREATED,
                    summary="Send a manual session alert")
def create_alert(
    payload: AlertCreate, db: Session = Depends(get_db), admin: User = Depends(require_admin)
) -> AlertOut:
    employee = db.get(User, payload.employee_id)
    if employee is None or employee.role != Role.EMPLOYEE:
        raise HTTPException(status_code=400, detail="employeeId must be an employee")
    alert = Alert(
        alert_code=next_code(db, Alert.alert_code, "AL"),
        employee_id=payload.employee_id,
        site_id=payload.site_id,
        shift_id=payload.shift_id,
        alert_type=payload.alert_type,
        message=payload.message,
        scheduled_time=payload.scheduled_time,
        response_deadline=payload.response_deadline,
        alert_status=AlertStatus.PENDING,
    )
    db.add(alert)
    # Deliberately no notification here: dispatch_due_alerts announces an alert
    # when it comes due. Notifying at creation would tell the employee about a
    # check scheduled hours ahead, which is exactly what makes it worthless.
    record_audit(db, admin, AuditAction.ALERT_SENT, "alerts", employee.name, "alert",
                 "Manual session alert sent")
    db.commit()
    row = next(r for r in _alert_rows(db, admin) if r[0].alert_id == alert.alert_id)
    return _alert_out(*row)


@alerts_router.post("/{alert_id}/respond", response_model=AlertOut,
                    summary="Answer a session alert with a liveness-challenge burst + fix")
def respond_to_alert(
    alert_id: uuid.UUID,
    frames: list[UploadFile] = File(..., description="Challenge burst, JPEG frames"),
    nonce: str = Form(..., description="From POST /verification/challenge (alert_response)"),
    location: str = Form(..., description='{"lat":..,"lng":..,"accuracy":..}'),
    db: Session = Depends(get_db),
    user: User = Depends(require_employee),
) -> AlertOut:
    """Runs the same checks a check-in does, through the same code path.

    This used to be a bare POST that set all three flags to True, which meant a
    "verified" alert proved only that someone holding the token pressed a
    button. The whole point of a session alert is confirming the *enrolled*
    person is still on site, so it demands the same evidence: a server-issued
    challenge performed live, by the enrolled face, inside the fence.
    """
    alert = db.get(Alert, alert_id)
    if alert is None or alert.employee_id != user.user_id:
        raise HTTPException(status_code=404, detail="Alert not found")
    if alert.alert_status == AlertStatus.VERIFIED:
        raise HTTPException(status_code=409, detail="Already verified")

    site = db.get(Site, alert.site_id) if alert.site_id else None
    if site is None:
        raise HTTPException(status_code=422, detail="Alert has no site to verify against")

    loc = _parse_location(location)
    burst = read_burst(frames)
    outcome = run_checks(
        db, actor=user, site=site, frames=burst, nonce=nonce,
        purpose="alert_response", related_id=alert.alert_id,
        latitude=loc["lat"], longitude=loc["lng"],
    )

    alert.response_time = datetime.now(timezone.utc)
    alert.location_verified = outcome.location_verified
    alert.face_verified = outcome.face_verified
    alert.liveness_verified = outcome.liveness_verified
    # A late-but-correct answer is still a failure to respond in time; the
    # deadline is what the alert exists to enforce.
    late = alert.response_deadline is not None and alert.response_time > alert.response_deadline
    if late:
        alert.alert_status = AlertStatus.MISSED
    else:
        alert.alert_status = AlertStatus.VERIFIED if outcome.passed else AlertStatus.FAILED

    response = AlertResponse(
        alert_id=alert.alert_id,
        employee_id=user.user_id,
        response_status=alert.alert_status,
        response_message=outcome.reason or ("Responded after the deadline" if late else None),
        # One frame — the most frontal one — not the whole burst.
        image_url=store_frame(
            burst[outcome.evidence_index], kind="alert", content_type="image/jpeg"
        ),
        match_score=outcome.match_score,
    )
    db.add(response)
    db.flush()
    trace = liveness_record(outcome, alert_response_id=response.response_id)
    if trace is not None:
        db.add(trace)
    db.commit()

    row = next(r for r in _alert_rows(db, user) if r[0].alert_id == alert.alert_id)
    out = _alert_out(*row)
    out.failure_reason = outcome.failure_reason
    if outcome.failure_reason in ("wrong_movement", "movement_not_held"):
        out.expected_steps = outcome.expected_steps
        out.observed_sequence = outcome.observed_sequence
    return out


@alerts_router.get("/{alert_id}/evidence", summary="The frame captured answering this alert")
def alert_evidence(
    alert_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> Response:
    alert = db.get(Alert, alert_id)
    if alert is None:
        raise HTTPException(status_code=404, detail="Alert not found")
    # Employees may only look at their own capture; admins at anyone's.
    if user.role != Role.ADMIN and alert.employee_id != user.user_id:
        raise HTTPException(status_code=404, detail="Alert not found")

    response = db.scalar(
        select(AlertResponse)
        .where(AlertResponse.alert_id == alert_id, AlertResponse.image_url.is_not(None))
        .order_by(AlertResponse.response_time.desc())
    )
    if response is None or not response.image_url:
        raise HTTPException(status_code=404, detail="No image stored for this alert")
    return evidence_response(response.image_url)


# ═══ Leave ════════════════════════════════════════════════════════════
def _leave_rows(db: Session, user: User):
    """Leave joined to everything the admin table and detail screen display.

    The site comes from the covered shift where there is one; otherwise from the
    employee's own assigned site, so the column is not blank for ad-hoc requests.
    """
    emp = aliased(User)
    shift_site = aliased(Site)
    home_site = aliased(Site)
    stmt = (
        select(LeaveRequest, emp.name, EmployeeProfile, Shift, shift_site.site_name,
               home_site.site_name)
        .join(emp, emp.user_id == LeaveRequest.employee_id)
        .outerjoin(EmployeeProfile, EmployeeProfile.employee_id == LeaveRequest.employee_id)
        .outerjoin(Shift, Shift.shift_id == LeaveRequest.shift_id)
        .outerjoin(shift_site, shift_site.site_id == Shift.site_id)
        .outerjoin(home_site, home_site.site_id == EmployeeProfile.assigned_site_id)
    )
    if user.role == Role.EMPLOYEE:
        stmt = stmt.where(LeaveRequest.employee_id == user.user_id)
    return db.execute(stmt.order_by(LeaveRequest.submitted_at.desc())).all()


def _leave_out(lr, name, profile, shift, shift_site_name, home_site_name) -> LeaveOut:
    return LeaveOut(
        id=lr.leave_id, employee_id=lr.employee_id, employee_name=name,
        employee_code=profile.employee_code if profile else None,
        designation=profile.designation if profile else None,
        shift_id=lr.shift_id,
        shift_code=shift.shift_code if shift else None,
        shift_time=(
            f"{shift.start_time.strftime('%H:%M')}-{shift.end_time.strftime('%H:%M')}"
            if shift else None
        ),
        site_name=shift_site_name or home_site_name,
        leave_date=lr.start_date, end_date=lr.end_date, leave_type=lr.leave_type,
        reason=lr.reason, status=lr.leave_status, admin_remarks=lr.admin_remarks,
        submitted_at=lr.submitted_at,
    )


@leave_router.get("", response_model=list[LeaveOut])
def list_leave(
    db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> list[LeaveOut]:
    return [_leave_out(*row) for row in _leave_rows(db, user)]


@leave_router.post("", response_model=LeaveOut, status_code=status.HTTP_201_CREATED)
def submit_leave(
    payload: LeaveCreate, db: Session = Depends(get_db), user: User = Depends(require_employee)
) -> LeaveOut:
    lr = LeaveRequest(
        employee_id=user.user_id,
        shift_id=payload.shift_id,
        leave_type=payload.leave_type,
        start_date=payload.leave_date,
        # The UI submits a single day; mirror it onto end_date.
        end_date=payload.end_date or payload.leave_date,
        reason=payload.reason,
        leave_status=LeaveStatus.PENDING,
    )
    db.add(lr)
    db.commit()
    # Re-read through the join so the response carries site/shift/profile too.
    row = next(r for r in _leave_rows(db, user) if r[0].leave_id == lr.leave_id)
    return _leave_out(*row)


@leave_router.patch("/{leave_id}", response_model=LeaveOut, summary="Approve or reject")
def review_leave(
    leave_id: uuid.UUID,
    payload: LeaveReview,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> LeaveOut:
    lr = db.get(LeaveRequest, leave_id)
    if lr is None:
        raise HTTPException(status_code=404, detail="Leave request not found")
    lr.leave_status = payload.status
    lr.admin_remarks = payload.admin_remarks
    lr.reviewed_by = admin.user_id
    action = (
        AuditAction.LEAVE_APPROVED
        if payload.status == LeaveStatus.APPROVED
        else AuditAction.LEAVE_REJECTED
    )
    record_audit(db, admin, action, "leave", str(lr.leave_id), "leave_request",
                 payload.admin_remarks)
    _notify(db, lr.employee_id, f"Leave {payload.status.value}",
            payload.admin_remarks, NotificationCategory.LEAVE)
    db.commit()
    row = next(r for r in _leave_rows(db, admin) if r[0].leave_id == lr.leave_id)
    return _leave_out(*row)


# ═══ Incidents ════════════════════════════════════════════════════════
def _incident_out(i: IncidentReport, name, profile, site_name) -> IncidentOut:
    return IncidentOut(
        id=i.incident_id, incident_code=i.incident_code, title=i.title,
        description=i.description, employee_id=i.employee_id, employee_name=name,
        employee_code=profile.employee_code if profile else None,
        designation=profile.designation if profile else None,
        site_id=i.site_id, site_name=site_name, location=i.location, severity=i.severity,
        status=i.report_status, date=i.incident_time.date(),
        time=i.incident_time.strftime("%H:%M"), admin_remarks=i.admin_remarks,
        has_photo=i.has_photo,
    )


def _incident_rows(db: Session, user: User):
    """Incidents joined to the employee profile and site the admin screens show."""
    emp = aliased(User)
    stmt = (
        select(IncidentReport, emp.name, EmployeeProfile, Site.site_name)
        .join(emp, emp.user_id == IncidentReport.employee_id)
        .outerjoin(EmployeeProfile, EmployeeProfile.employee_id == IncidentReport.employee_id)
        .outerjoin(Site, Site.site_id == IncidentReport.site_id)
    )
    if user.role == Role.EMPLOYEE:
        stmt = stmt.where(IncidentReport.employee_id == user.user_id)
    return db.execute(stmt.order_by(IncidentReport.incident_time.desc())).all()


@incidents_router.get("", response_model=list[IncidentOut])
def list_incidents(
    db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> list[IncidentOut]:
    return [_incident_out(*row) for row in _incident_rows(db, user)]


@incidents_router.post("", response_model=IncidentOut, status_code=status.HTTP_201_CREATED)
def create_incident(
    payload: IncidentCreate, db: Session = Depends(get_db), user: User = Depends(require_employee)
) -> IncidentOut:
    inc = IncidentReport(
        incident_code=next_code(db, IncidentReport.incident_code, "INC"),
        employee_id=user.user_id, site_id=payload.site_id, title=payload.title,
        description=payload.description, severity=payload.severity, location=payload.location,
        has_photo=payload.has_photo, report_status=IncidentStatus.SUBMITTED,
    )
    db.add(inc)
    db.commit()
    row = next(r for r in _incident_rows(db, user) if r[0].incident_id == inc.incident_id)
    return _incident_out(*row)


@incidents_router.patch("/{incident_id}", response_model=IncidentOut)
def review_incident(
    incident_id: uuid.UUID,
    payload: IncidentReview,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> IncidentOut:
    inc = db.get(IncidentReport, incident_id)
    if inc is None:
        raise HTTPException(status_code=404, detail="Incident not found")
    inc.report_status = payload.status
    inc.admin_remarks = payload.admin_remarks
    inc.reviewed_by = admin.user_id
    if payload.status == IncidentStatus.RESOLVED:
        record_audit(db, admin, AuditAction.INCIDENT_RESOLVED, "incidents", inc.title,
                     "incident", payload.admin_remarks)
    _notify(db, inc.employee_id, f"Incident {payload.status.value}", inc.title,
            NotificationCategory.INCIDENT)
    db.commit()
    row = next(r for r in _incident_rows(db, admin) if r[0].incident_id == inc.incident_id)
    return _incident_out(*row)


# ═══ Notifications ════════════════════════════════════════════════════
@notifications_router.get("", response_model=list[NotificationOut])
def list_notifications(
    db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> list[NotificationOut]:
    # Also dispatched here, not only from /alerts: opening the notifications
    # screen is the other way an employee would expect to find out.
    if user.role == Role.EMPLOYEE:
        dispatch_due_alerts(db, user.user_id)
    rows = db.scalars(
        select(Notification)
        .where(Notification.user_id == user.user_id)
        .order_by(Notification.sent_time.desc())
    ).all()
    return [
        NotificationOut(
            id=n.notification_id, title=n.title, description=n.message,
            category=n.notification_type, priority=n.priority, read=n.read_status,
            timestamp=n.sent_time, related_entity_id=n.related_entity_id,
            related_entity_type=n.related_entity_type,
        )
        for n in rows
    ]


@notifications_router.post("/{notification_id}/read", status_code=status.HTTP_204_NO_CONTENT)
def mark_read(
    notification_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> None:
    n = db.get(Notification, notification_id)
    if n is None or n.user_id != user.user_id:
        raise HTTPException(status_code=404, detail="Notification not found")
    n.read_status = True
    db.commit()


@notifications_router.post("/read-all", status_code=status.HTTP_204_NO_CONTENT)
def mark_all_read(
    db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> None:
    for n in db.scalars(
        select(Notification).where(
            Notification.user_id == user.user_id, Notification.read_status.is_(False)
        )
    ):
        n.read_status = True
    db.commit()


# ═══ Audit ════════════════════════════════════════════════════════════
@audit_router.get("", response_model=list[AuditOut], summary="Audit trail (admin only)")
def list_audit(
    db: Session = Depends(get_db), _: User = Depends(require_admin)
) -> list[AuditOut]:
    rows = db.execute(
        select(AuditLog, User.name, User.role)
        .outerjoin(User, User.user_id == AuditLog.user_id)
        .order_by(AuditLog.timestamp.desc())
        .limit(500)
    ).all()
    return [
        AuditOut(
            id=log.log_id, action=log.action, actor=name, actor_role=role,
            target_entity=log.target_entity, target_entity_type=log.target_entity_type,
            details=log.description, timestamp=log.timestamp,
        )
        for log, name, role in rows
    ]
