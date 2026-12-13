"""Whether a mark is a legal next step for this employee, right now.

`mark_type` arrives as a form field, so without this the client decides
unilaterally what kind of mark to write. That allowed sequences the real world
does not have:

    check-in  FAILED
    check-in  FAILED
    check-out VERIFIED   <- checked out of a shift never checked into

and a second check-in on top of an open one, which overwrites the day's real
start time. Both were observed in live data.

Only VERIFIED marks move the state. A failed attempt is an attempt, not an
event: it must not leave the employee looking checked in.
"""

from datetime import date as date_type
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.attendance import Attendance
from app.models.enums import MarkType, VerificationStatus


def last_verified_mark(
    db: Session, employee_id, day: date_type, shift_id=None
) -> MarkType | None:
    """The employee's most recent successful mark that day, or None.

    Scoped to the shift when there is one, so an employee working two shifts in
    a day is not blocked from checking into the second by the first.
    """
    stmt = (
        select(Attendance.mark_type)
        .where(
            Attendance.employee_id == employee_id,
            Attendance.verification_status == VerificationStatus.VERIFIED,
            func.date(Attendance.mark_time) == day,
        )
        .order_by(Attendance.mark_time.desc())
        .limit(1)
    )
    if shift_id is not None:
        stmt = stmt.where(Attendance.shift_id == shift_id)
    return db.scalar(stmt)


def rejection_reason(
    db: Session, employee_id, mark_type: MarkType, when: datetime, shift_id=None
) -> str | None:
    """Why this mark cannot be accepted, or None if it can."""
    previous = last_verified_mark(db, employee_id, when.date(), shift_id)

    if mark_type == MarkType.CHECK_IN and previous == MarkType.CHECK_IN:
        return (
            "You are already checked in. Check out before checking in again."
        )
    if mark_type == MarkType.CHECK_OUT and previous != MarkType.CHECK_IN:
        # Covers both "never checked in" and "already checked out".
        return (
            "You are not checked in, so there is nothing to check out of."
            if previous is None
            else "You have already checked out of this shift."
        )
    return None
