import uuid
from datetime import date as date_type
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, aliased

from app.api.deps import get_current_user, require_admin
from app.db.session import get_db
from app.models.enums import AuditAction, Role, ShiftStatus
from app.models.enums import AlertStatus
from app.models.operations import Alert
from app.models.shift import Shift
from app.models.site import Site
from app.models.user import User
from app.schemas.shift import ShiftCreate, ShiftOut, ShiftUpdate
from app.services.audit import record_audit
from app.services.codes import next_code
from app.services.shift_status import effective_status, shift_window
from app.core.config import get_settings
from zoneinfo import ZoneInfo

router = APIRouter(prefix="/shifts", tags=["shifts"])


def _hours(start, end) -> float:
    """Duration in hours, wrapping past midnight for night shifts."""
    s = start.hour * 60 + start.minute
    e = end.hour * 60 + end.minute
    if e <= s:
        e += 24 * 60
    return round((e - s) / 60, 1)


def _minutes(t) -> int:
    return t.hour * 60 + t.minute


def _absolute_span(on_date: date_type, start, end) -> tuple[int, int]:
    """Occupied minutes on an absolute timeline anchored to the date.

    Absolute rather than minutes-within-a-day because a shift can run past
    midnight: 22:00-06:00 on Monday occupies Monday 22:00 to *Tuesday* 06:00.
    Comparing times-of-day alone would both miss that real collision and
    invent a false one with Monday morning.
    """
    base = on_date.toordinal() * 24 * 60
    s = base + _minutes(start)
    e = base + _minutes(end)
    if e <= s:
        e += 24 * 60  # wraps into the following day
    return s, e


def find_conflicting_shift(
    db: Session,
    employee_id: uuid.UUID,
    on_date: date_type,
    start,
    end,
    exclude_shift_id: uuid.UUID | None = None,
) -> Shift | None:
    """Return an existing shift for this employee whose hours overlap the
    proposed ones. Two ranges overlap when each starts before the other ends.

    Enforced here rather than by a DB constraint: the comparison spans dates
    once shifts cross midnight, which a unique index cannot express.
    """
    new_start, new_end = _absolute_span(on_date, start, end)

    # A neighbouring day is enough: the longest shift still finishes within 24h
    # of starting, so nothing further out can reach this one.
    stmt = select(Shift).where(
        Shift.assigned_to == employee_id,
        Shift.shift_date >= on_date - timedelta(days=1),
        Shift.shift_date <= on_date + timedelta(days=1),
        Shift.shift_status.notin_([ShiftStatus.MISSED, ShiftStatus.CANCELLED]),
    )
    if exclude_shift_id:
        stmt = stmt.where(Shift.shift_id != exclude_shift_id)

    for existing in db.scalars(stmt):
        cur_start, cur_end = _absolute_span(
            existing.shift_date, existing.start_time, existing.end_time
        )
        if new_start < cur_end and cur_start < new_end:
            return existing
    return None


def _generate_session_alerts(db: Session, shift: Shift, count: int, response_minutes: int) -> None:
    """Create `count` session alerts spread through the shift.

    Spaced at even fractions of the shift rather than at its edges: an alert
    landing exactly on the start or end would be unanswerable in practice. For
    two alerts on an 08:00-16:00 shift that puts them near 10:40 and 13:20.

    Times are built in APP_TIMEZONE — shift_date/start_time are naive wall clock,
    so anchoring them to UTC would schedule the alerts hours off.
    """
    if count <= 0:
        return

    tz = ZoneInfo(get_settings().APP_TIMEZONE)
    begins, ends = shift_window(shift.shift_date, shift.start_time, shift.end_time, tz)
    span = (ends - begins) / (count + 1)

    for index in range(1, count + 1):
        scheduled = begins + span * index
        db.add(
            Alert(
                alert_code=next_code(db, Alert.alert_code, "AL"),
                employee_id=shift.assigned_to,
                site_id=shift.site_id,
                shift_id=shift.shift_id,
                alert_type="session",
                message="Please verify your presence",
                alert_time=scheduled,
                scheduled_time=scheduled,
                response_deadline=scheduled + timedelta(minutes=response_minutes),
                alert_status=AlertStatus.PENDING,
            )
        )
        # Flushed each loop so next_code sees the previous one and does not
        # hand out the same number twice.
        db.flush()


def _base_query():
    employee = aliased(User)
    alert_count = (
        select(func.count(Alert.alert_id))
        .where(Alert.shift_id == Shift.shift_id)
        .scalar_subquery()
    )
    # Response window in minutes, read back from the alerts themselves rather
    # than stored twice on the shift.
    response_window = (
        select(
            func.round(
                func.extract("epoch", Alert.response_deadline - Alert.scheduled_time) / 60
            )
        )
        .where(Alert.shift_id == Shift.shift_id)
        .limit(1)
        .scalar_subquery()
    )
    return (
        select(Shift, employee.name, Site.site_name, alert_count, response_window)
        .join(employee, employee.user_id == Shift.assigned_to)
        .join(Site, Site.site_id == Shift.site_id)
    )


def _row_to_out(shift: Shift, employee_name, site_name, alert_count, response_window=None) -> ShiftOut:
    return ShiftOut(
        id=shift.shift_id,
        shift_code=shift.shift_code,
        employee_id=shift.assigned_to,
        employee_name=employee_name,
        site_id=shift.site_id,
        site_name=site_name,
        date=shift.shift_date,
        start_time=shift.start_time,
        end_time=shift.end_time,
        total_hours=_hours(shift.start_time, shift.end_time),
        alert_count=alert_count or 0,
        alert_response_time=int(response_window) if response_window else 0,
        # Derived, not the stored column: a shift assigned as "upcoming" stayed
        # that way through its own start time. See services/shift_status.py.
        status=effective_status(
            shift.shift_status, shift.shift_date, shift.start_time, shift.end_time
        ),
        notes=shift.notes,
    )


@router.get("", response_model=list[ShiftOut], summary="List shifts")
def list_shifts(
    employee_id: uuid.UUID | None = None,
    site_id: uuid.UUID | None = None,
    date_from: date_type | None = None,
    date_to: date_type | None = None,
    status_filter: ShiftStatus | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[ShiftOut]:
    stmt = _base_query()
    # Employees only ever see their own shifts, whatever they ask for.
    if user.role == Role.EMPLOYEE:
        stmt = stmt.where(Shift.assigned_to == user.user_id)
    elif employee_id:
        stmt = stmt.where(Shift.assigned_to == employee_id)
    if site_id:
        stmt = stmt.where(Shift.site_id == site_id)
    if date_from:
        stmt = stmt.where(Shift.shift_date >= date_from)
    if date_to:
        stmt = stmt.where(Shift.shift_date <= date_to)
    if status_filter:
        stmt = stmt.where(Shift.shift_status == status_filter)
    rows = db.execute(stmt.order_by(Shift.shift_date.desc(), Shift.start_time)).all()
    return [_row_to_out(*r) for r in rows]


@router.get("/{shift_id}", response_model=ShiftOut)
def get_shift(
    shift_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ShiftOut:
    row = db.execute(_base_query().where(Shift.shift_id == shift_id)).first()
    if row is None:
        raise HTTPException(status_code=404, detail="Shift not found")
    if user.role == Role.EMPLOYEE and row[0].assigned_to != user.user_id:
        raise HTTPException(status_code=404, detail="Shift not found")
    return _row_to_out(*row)


@router.post("/assign", response_model=ShiftOut, status_code=status.HTTP_201_CREATED,
             summary="Assign a shift to an employee")
def assign_shift(
    payload: ShiftCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> ShiftOut:
    employee = db.get(User, payload.employee_id)
    if employee is None or employee.role != Role.EMPLOYEE:
        raise HTTPException(status_code=400, detail="assigned_to must be an employee")
    if db.get(Site, payload.site_id) is None:
        raise HTTPException(status_code=400, detail="Site not found")

    clash = find_conflicting_shift(
        db, payload.employee_id, payload.date, payload.start_time, payload.end_time
    )
    if clash:
        raise HTTPException(
            status_code=409,
            detail=(
                f"{employee.name} already has a shift on {payload.date} from "
                f"{clash.start_time.strftime('%H:%M')} to "
                f"{clash.end_time.strftime('%H:%M')}"
            ),
        )

    shift = Shift(
        shift_code=next_code(db, Shift.shift_code, 'SH'),
        site_id=payload.site_id,
        assigned_by=admin.user_id,
        assigned_to=payload.employee_id,
        shift_date=payload.date,
        start_time=payload.start_time,
        end_time=payload.end_time,
        shift_status=payload.status,
        notes=payload.notes,
    )
    db.add(shift)
    db.flush()
    _generate_session_alerts(db, shift, payload.alert_count, payload.alert_response_time)
    record_audit(db, admin, AuditAction.SHIFT_ASSIGNED, "shifts", employee.name, "shift",
                 f"Assigned shift on {payload.date}"
                 + (f" with {payload.alert_count} session alerts" if payload.alert_count else ""))
    db.commit()
    row = db.execute(_base_query().where(Shift.shift_id == shift.shift_id)).first()
    return _row_to_out(*row)


# Alias so the collection also accepts a plain POST.
router.add_api_route("", assign_shift, methods=["POST"], response_model=ShiftOut,
                     status_code=status.HTTP_201_CREATED, include_in_schema=False)


@router.patch("/{shift_id}", response_model=ShiftOut)
def update_shift(
    shift_id: uuid.UUID,
    payload: ShiftUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> ShiftOut:
    shift = db.get(Shift, shift_id)
    if shift is None:
        raise HTTPException(status_code=404, detail="Shift not found")
    data = payload.model_dump(exclude_unset=True)
    mapping = {
        "employee_id": "assigned_to",
        "site_id": "site_id",
        "date": "shift_date",
        "start_time": "start_time",
        "end_time": "end_time",
        "status": "shift_status",
        "notes": "notes",
    }
    for field, column in mapping.items():
        if field in data:
            setattr(shift, column, data[field])

    # Regenerate pending alerts when the policy is supplied. Answered alerts
    # are left alone — they are evidence of what actually happened.
    if payload.alert_count is not None:
        for stale in db.scalars(
            select(Alert).where(
                Alert.shift_id == shift.shift_id,
                Alert.alert_status == AlertStatus.PENDING,
            )
        ):
            db.delete(stale)
        db.flush()
        _generate_session_alerts(
            db, shift, payload.alert_count, payload.alert_response_time or 10
        )

    # Re-check after applying the edit: moving a shift's time or date can put it
    # on top of another one just as easily as creating it there.
    clash = find_conflicting_shift(
        db, shift.assigned_to, shift.shift_date, shift.start_time, shift.end_time,
        exclude_shift_id=shift.shift_id,
    )
    if clash:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail=(
                f"That clashes with an existing shift from "
                f"{clash.start_time.strftime('%H:%M')} to "
                f"{clash.end_time.strftime('%H:%M')} on {clash.shift_date}"
            ),
        )
    db.commit()
    row = db.execute(_base_query().where(Shift.shift_id == shift_id)).first()
    return _row_to_out(*row)


@router.post("/{shift_id}/cancel", response_model=ShiftOut, summary="Cancel a shift")
def cancel_shift(
    shift_id: uuid.UUID,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> ShiftOut:
    """Mark a shift cancelled instead of deleting it.

    Deleting would take its session alerts, attendance marks and audit entries
    with it (or orphan them), destroying the record of what was scheduled. The
    row is kept so that history survives; cancelled shifts are excluded from
    conflict checks so the slot can be reassigned.
    """
    shift = db.get(Shift, shift_id)
    if shift is None:
        raise HTTPException(status_code=404, detail="Shift not found")
    if shift.shift_status == ShiftStatus.CANCELLED:
        raise HTTPException(status_code=409, detail="Shift is already cancelled")

    shift.shift_status = ShiftStatus.CANCELLED

    # Pending alerts for a cancelled shift should not keep nagging the employee.
    pending = db.scalars(
        select(Alert).where(
            Alert.shift_id == shift_id, Alert.alert_status == AlertStatus.PENDING
        )
    ).all()
    for alert in pending:
        alert.alert_status = AlertStatus.MISSED

    employee = db.get(User, shift.assigned_to)
    record_audit(
        db, admin, AuditAction.SHIFT_ASSIGNED, "shifts",
        employee.name if employee else str(shift.assigned_to), "shift",
        f"Cancelled shift {shift.shift_code} on {shift.shift_date}",
    )
    db.commit()
    row = db.execute(_base_query().where(Shift.shift_id == shift_id)).first()
    return _row_to_out(*row)


@router.delete("/{shift_id}", status_code=status.HTTP_204_NO_CONTENT,
               summary="Hard delete — prefer /cancel, which preserves the record")
def delete_shift(
    shift_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(require_admin)
) -> None:
    shift = db.get(Shift, shift_id)
    if shift is None:
        raise HTTPException(status_code=404, detail="Shift not found")
    db.delete(shift)
    db.commit()
