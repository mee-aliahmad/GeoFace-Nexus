"""Effective shift status, derived from the clock.

shift.shift_status is what an admin *assigned*; it is a stored value that never
changes on its own. So a shift created as "upcoming" stayed "upcoming" through
its own start time and beyond -- the roster only ever looked right immediately
after someone edited it.

This computes the status a shift actually has right now. MISSED and COMPLETED
are treated as terminal: an admin (or a future job) has made a judgement the
clock should not overturn.
"""

from datetime import date as date_type
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

from app.core.config import get_settings
from app.models.enums import ShiftStatus

# Set by an admin/job; never recomputed from the clock. A cancelled shift
# must not drift back to 'active' when its start time arrives.
TERMINAL = {ShiftStatus.MISSED, ShiftStatus.COMPLETED, ShiftStatus.CANCELLED}


def now_local() -> datetime:
    """Wall-clock 'now' in the configured zone.

    The shift columns are DATE + TIME with no offset, i.e. local wall clock.
    Comparing them against a UTC now would be wrong by the zone offset -- five
    hours in Asia/Karachi, which is enough to mislabel most of a working day.
    """
    settings = get_settings()
    return datetime.now(ZoneInfo(settings.APP_TIMEZONE))


def shift_window(on_date: date_type, start: time, end: time, tz: ZoneInfo) -> tuple[datetime, datetime]:
    """Absolute start/end, rolling the end into the next day when it wraps."""
    begins = datetime.combine(on_date, start, tzinfo=tz)
    ends = datetime.combine(on_date, end, tzinfo=tz)
    if ends <= begins:
        ends += timedelta(days=1)
    return begins, ends


def effective_status(
    stored: ShiftStatus,
    on_date: date_type,
    start: time,
    end: time,
    now: datetime | None = None,
) -> ShiftStatus:
    """Status the shift actually has at `now`."""
    if stored in TERMINAL:
        return stored

    settings = get_settings()
    tz = ZoneInfo(settings.APP_TIMEZONE)
    current = now or datetime.now(tz)
    begins, ends = shift_window(on_date, start, end, tz)

    # Active a few minutes early, so someone arriving before the hour can
    # check in rather than being told their shift has not started.
    grace = timedelta(minutes=settings.SHIFT_ACTIVE_GRACE_MINUTES)

    if current < begins - grace:
        return ShiftStatus.UPCOMING
    if current <= ends:
        return ShiftStatus.ACTIVE
    # Past its end and nobody marked it done. Reported as completed rather than
    # missed: whether it was actually missed depends on attendance, which is
    # the attendance record's job to say, not the roster's.
    return ShiftStatus.COMPLETED
