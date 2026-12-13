import uuid
from datetime import date as date_type

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.orm import Session, aliased

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.attendance import (
    Attendance,
    AttendanceEvidence,
    FaceTemplate,
    FaceVerification,
    LivenessCheck,
)
from app.models.enums import AlertStatus, AttendanceStatus, MarkType, Role, VerificationStatus
from app.models.operations import Alert, AlertResponse
from app.models.site import Site
from app.models.user import EmployeeProfile, User
from app.api.responses import evidence_response
from app.services.alert_status import effective_alert_status
from app.schemas.attendance import AttendanceDetail, AttendanceOut, MarkOut, TimelineEvent

router = APIRouter(prefix="/attendance", tags=["attendance"])


def _hhmm(dt) -> str | None:
    return dt.strftime("%H:%M") if dt else None


def _is_synthetic(key: str | None) -> bool:
    """Seeded demo captures live under a `seed-` path segment.

    They are generated placeholders, not photographs of anyone, so the detail
    screen labels them rather than presenting them as evidence. Matched on the
    segment rather than the string start because a Cloudinary key is a full URL
    with the folder in the middle of it.
    """
    return bool(key and ("/seed-" in key or key.startswith("seed-")))


def _ampm(dt) -> str:
    return dt.strftime("%I:%M %p") if dt else "--:--"


def _rows(db: Session, user: User, employee_id=None, site_id=None,
          date_from=None, date_to=None):
    """Marks joined to everything the monitoring table and detail screen need.

    face_verification and liveness_check are outer-joined so the per-check
    columns can be tri-state: absent employees have no verification rows at all,
    which is different from having failed one.
    """
    employee = aliased(User)
    stmt = (
        select(Attendance, employee, EmployeeProfile, Site, FaceVerification, LivenessCheck)
        .join(employee, employee.user_id == Attendance.employee_id)
        .outerjoin(EmployeeProfile, EmployeeProfile.employee_id == Attendance.employee_id)
        .join(Site, Site.site_id == Attendance.site_id)
        .outerjoin(FaceVerification, FaceVerification.attendance_id == Attendance.attendance_id)
        .outerjoin(LivenessCheck, LivenessCheck.verification_id == FaceVerification.verification_id)
    )
    if user.role == Role.EMPLOYEE:
        stmt = stmt.where(Attendance.employee_id == user.user_id)
    elif employee_id:
        stmt = stmt.where(Attendance.employee_id == employee_id)
    if site_id:
        stmt = stmt.where(Attendance.site_id == site_id)
    if date_from:
        stmt = stmt.where(Attendance.mark_time >= date_from)
    if date_to:
        stmt = stmt.where(Attendance.mark_time <= date_to)
    return db.execute(stmt.order_by(Attendance.mark_time)).all()


def _fold(rows) -> dict[tuple, AttendanceDetail]:
    """Fold per-mark rows into one record per employee/site/shift/day.

    The table stores one row per mark (check-in, check-out) but the monitoring
    screen shows one row per day with both times on it.

    A day is a *sequence*, not one pair. An employee can legitimately check out
    and check back in on the same shift, and marks arrive in time order, so:

    * the first VERIFIED check-in is the arrival time and does not move
    * a later verified check-in CLEARS the check-out — they are back on shift
    * only verified marks count; a failed attempt is an attempt, not an event

    Treating it as a single pair produced a check-out timestamped before the
    check-in, which read as "not checked in" on the employee's dashboard and
    wrapped the negative duration into a ~23.7 hour shift.
    """
    grouped: dict[tuple, AttendanceDetail] = {}
    # Bookkeeping the response model has no place for.
    seen_verified_check_in: set[tuple] = set()

    for att, employee, profile, site, verification, liveness in rows:
        day = att.mark_time.date()
        key = (att.employee_id, att.site_id, att.shift_id, day)
        record = grouped.get(key)
        if record is None:
            record = AttendanceDetail(
                id=att.attendance_id,
                employee_id=att.employee_id,
                employee_name=employee.name if employee else None,
                employee_code=profile.employee_code if profile else None,
                designation=profile.designation if profile else None,
                phone=employee.phone_no if employee else None,
                site_id=att.site_id,
                site_name=site.site_name if site else None,
                site_address=site.address if site else None,
                site_radius=site.geofence_radius_meters if site else None,
                shift_id=att.shift_id,
                date=day,
                status=att.attendance_status,
            )
            grouped[key] = record

        verified = att.verification_status == VerificationStatus.VERIFIED

        if att.mark_type == MarkType.CHECK_IN:
            first_verified = verified and key not in seen_verified_check_in
            # A successful retry defines the day; without this a failed earlier
            # attempt would leave the record looking absent.
            if first_verified or record.check_in_time is None:
                record.check_in_time = _hhmm(att.mark_time)
                record.id = att.attendance_id
                record.status = att.attendance_status
                record.location_verified = verified
                # Real per-check results where a verification row exists.
                record.face_verified = (
                    verification.verification_result == VerificationStatus.VERIFIED
                    if verification else verified
                )
                record.liveness_verified = (
                    liveness.liveness_result if liveness else verified
                )
                record.match_score = verification.match_score if verification else None
            if verified:
                seen_verified_check_in.add(key)
                # Back on shift, so any earlier check-out no longer ends the day.
                record.check_out_time = None
                record.total_hours = None
                if record.status == AttendanceStatus.COMPLETED:
                    record.status = att.attendance_status
        elif verified:
            # Failed check-outs do not end a shift.
            record.check_out_time = _hhmm(att.mark_time)

        if record.check_in_time and record.check_out_time:
            h, m = (int(x) for x in record.check_in_time.split(":"))
            h2, m2 = (int(x) for x in record.check_out_time.split(":"))
            minutes = (h2 * 60 + m2) - (h * 60 + m)
            if minutes < 0:
                minutes += 24 * 60
            record.total_hours = round(minutes / 60, 1)
            # Checked in and out means the day is done.
            if record.status in (AttendanceStatus.PRESENT, AttendanceStatus.LATE):
                record.status = AttendanceStatus.COMPLETED

        # Any failed check makes the day's outcome "failed".
        if False in (record.location_verified, record.face_verified, record.liveness_verified):
            record.status = AttendanceStatus.FAILED

    return grouped


@router.get("", response_model=list[AttendanceOut], summary="Attendance, one record per day")
def list_attendance(
    employee_id: uuid.UUID | None = None,
    site_id: uuid.UUID | None = None,
    date_from: date_type | None = None,
    date_to: date_type | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[AttendanceOut]:
    rows = _rows(db, user, employee_id, site_id, date_from, date_to)
    records = _fold(rows)
    return sorted(records.values(), key=lambda r: r.date, reverse=True)


@router.get("/marks", response_model=list[MarkOut],
            summary="Raw per-mark rows, unaggregated")
def list_marks(
    employee_id: uuid.UUID | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[MarkOut]:
    rows = _rows(db, user, employee_id)
    return [
        MarkOut(
            id=a.attendance_id,
            employee_id=a.employee_id,
            employee_name=employee.name if employee else None,
            site_id=a.site_id,
            mark_type=a.mark_type.value,
            mark_time=a.mark_time,
            latitude=float(a.latitude),
            longitude=float(a.longitude),
            gps_accuracy=a.gps_accuracy,
            attendance_status=a.attendance_status,
            verification_status=a.verification_status.value,
        )
        for a, employee, _p, _s, _v, _l in reversed(rows)
    ][:500]


@router.get("/marks/{attendance_id}/evidence",
            summary="The frame captured for one check-in or check-out")
def mark_evidence(
    attendance_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Response:
    mark = db.get(Attendance, attendance_id)
    if mark is None:
        raise HTTPException(status_code=404, detail="Mark not found")
    # Employees may only see their own capture; admins may see anyone's.
    if user.role != Role.ADMIN and mark.employee_id != user.user_id:
        raise HTTPException(status_code=404, detail="Mark not found")

    evidence = db.scalar(
        select(AttendanceEvidence)
        .where(
            AttendanceEvidence.attendance_id == attendance_id,
            AttendanceEvidence.image_url.is_not(None),
        )
        .order_by(AttendanceEvidence.uploaded_at)
    )
    if evidence is None or not evidence.image_url:
        raise HTTPException(status_code=404, detail="No image stored for this mark")
    return evidence_response(evidence.image_url)


@router.get("/{attendance_id}", response_model=AttendanceDetail,
            summary="One day's attendance with its event timeline")
def get_attendance(
    attendance_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> AttendanceDetail:
    anchor = db.get(Attendance, attendance_id)
    if anchor is None:
        raise HTTPException(status_code=404, detail="Attendance record not found")
    if user.role == Role.EMPLOYEE and anchor.employee_id != user.user_id:
        raise HTTPException(status_code=404, detail="Attendance record not found")

    rows = _rows(db, user, employee_id=anchor.employee_id)
    day = anchor.mark_time.date()
    key = (anchor.employee_id, anchor.site_id, anchor.shift_id, day)
    record = _fold(rows).get(key)
    if record is None:
        raise HTTPException(status_code=404, detail="Attendance record not found")

    record.timeline = _build_timeline(db, rows, key)
    # Counted on the derived status, not the column: an alert that was never
    # answered still reads PENDING in the database, so a SQL count on
    # alert_status under-reported every unanswered alert as not missed.
    record.missed_alerts = sum(
        1
        for alert in db.scalars(select(Alert).where(Alert.shift_id == anchor.shift_id)).all()
        if effective_alert_status(
            alert.alert_status, alert.response_deadline, alert.response_time
        ) == AlertStatus.MISSED
    ) if anchor.shift_id else 0
    return record


def _build_timeline(db: Session, rows, key) -> list[TimelineEvent]:
    """Assemble the day's events from its marks and the shift's alerts.

    Built from real rows rather than a fixed script, so a day with no alerts or
    no check-out simply has fewer entries.
    """
    employee_id, site_id, shift_id, day = key
    events: list[tuple] = []

    # The enrolled reference is per employee, so it is fetched once and attached
    # to every capture in this day's timeline.
    reference = db.scalar(
        select(FaceTemplate.face_template_id).where(
            FaceTemplate.employee_id == employee_id,
            FaceTemplate.enrolled_image_url.is_not(None),
        )
    )
    reference_url = f"/employees/{employee_id}/face-reference" if reference else None

    for att, _e, _p, _s, verification, liveness in rows:
        if (att.employee_id, att.site_id, att.shift_id, att.mark_time.date()) != key:
            continue
        verified = att.verification_status == VerificationStatus.VERIFIED
        checks = []
        checks.append("Location verified" if verified else "Location not verified")
        if verification:
            checks.append(
                "Face matched"
                if verification.verification_result == VerificationStatus.VERIFIED
                else "Face not matched"
            )
        if liveness:
            checks.append("Liveness passed" if liveness.liveness_result else "Liveness failed")

        evidence = db.scalar(
            select(AttendanceEvidence)
            .where(
                AttendanceEvidence.attendance_id == att.attendance_id,
                AttendanceEvidence.image_url.is_not(None),
            )
            .order_by(AttendanceEvidence.uploaded_at)
        )
        is_check_in = att.mark_type == MarkType.CHECK_IN
        events.append((
            att.mark_time,
            TimelineEvent(
                time=_ampm(att.mark_time),
                event="Check-In" if is_check_in else "Check-Out",
                detail=" · ".join(checks),
                ok=verified,
                has_picture=evidence is not None,
                picture_type="check-in" if is_check_in else "check-out",
                picture_url=(
                    f"/attendance/marks/{att.attendance_id}/evidence" if evidence else None
                ),
                reference_url=reference_url,
                picture_synthetic=bool(evidence and _is_synthetic(evidence.image_url)),
                match_score=verification.match_score if verification else None,
            ),
        ))
        if is_check_in and verified:
            events.append((
                att.mark_time,
                TimelineEvent(
                    time=_ampm(att.mark_time),
                    event="Attendance Marked",
                    detail=f"Employee marked as {att.attendance_status.value.title()}",
                    ok=True,
                ),
            ))

    if shift_id:
        alerts = db.scalars(
            select(Alert).where(Alert.shift_id == shift_id).order_by(Alert.scheduled_time)
        ).all()
        for index, alert in enumerate(alerts, start=1):
            # Same derived status the alerts list shows, so the timeline cannot
            # call an alert "awaiting response" hours after its deadline.
            alert_status = effective_alert_status(
                alert.alert_status, alert.response_deadline, alert.response_time
            )
            answered = alert_status == AlertStatus.VERIFIED
            when = alert.response_time or alert.scheduled_time or alert.alert_time
            if answered and alert.response_time and alert.scheduled_time:
                seconds = int((alert.response_time - alert.scheduled_time).total_seconds())
                detail = (
                    f"Alert sent — responded in {seconds // 60} min "
                    f"{seconds % 60:02d} sec · all verifications passed"
                )
            elif alert_status == AlertStatus.MISSED:
                detail = "Alert sent — no response within the deadline"
            elif alert_status == AlertStatus.FAILED:
                detail = "Alert sent — responded but verification failed"
            else:
                detail = "Alert sent — awaiting response"
            # A missed alert has no response and therefore no photo; only a
            # capture that actually reached the server gets a button.
            response = db.scalar(
                select(AlertResponse)
                .where(
                    AlertResponse.alert_id == alert.alert_id,
                    AlertResponse.image_url.is_not(None),
                )
                .order_by(AlertResponse.response_time.desc())
            )
            events.append((
                when,
                TimelineEvent(
                    time=_ampm(when),
                    event=f"Session Alert #{index} — {alert_status.value.title()}",
                    detail=detail,
                    ok=answered,
                    has_picture=response is not None,
                    picture_type="alert",
                    picture_url=(
                        f"/alerts/{alert.alert_id}/evidence" if response else None
                    ),
                    reference_url=reference_url,
                    picture_synthetic=bool(response and _is_synthetic(response.image_url)),
                    match_score=response.match_score if response else None,
                ),
            ))

    events.sort(key=lambda pair: pair[0])
    return [event for _when, event in events]
