"""A day is a sequence of marks, not one check-in/check-out pair.

An employee can legitimately check out and back in on the same shift. Folding
that as a single pair produced a check-out timestamped BEFORE the check-in,
which made the dashboard show "Mark Check-In" while they were on shift, and
wrapped the negative duration into a ~23.7 hour day.
"""

import datetime as dt
import uuid
from types import SimpleNamespace

from app.api.routes.attendance import _fold
from app.models.enums import AttendanceStatus, MarkType, VerificationStatus

EMPLOYEE = uuid.uuid4()
SITE = uuid.uuid4()
SHIFT = uuid.uuid4()
DAY = dt.date(2026, 8, 12)


def _mark(hour, minute, mark_type, verified=True):
    """One row shaped like the query in _rows()."""
    attendance = SimpleNamespace(
        attendance_id=uuid.uuid4(),
        employee_id=EMPLOYEE,
        site_id=SITE,
        shift_id=SHIFT,
        mark_type=mark_type,
        mark_time=dt.datetime(2026, 8, 12, hour, minute, tzinfo=dt.timezone.utc),
        attendance_status=(
            AttendanceStatus.PRESENT if verified else AttendanceStatus.ABSENT
        ),
        verification_status=(
            VerificationStatus.VERIFIED if verified else VerificationStatus.FAILED
        ),
    )
    employee = SimpleNamespace(name="Ali Ahmad", phone_no="0300-0000000")
    profile = SimpleNamespace(employee_code="EMP014", designation="Guard")
    site = SimpleNamespace(
        site_name="Home", address="Somewhere", geofence_radius_meters=100
    )
    return (attendance, employee, profile, site, None, None)


def _only(rows):
    folded = _fold(rows)
    assert len(folded) == 1, folded
    return next(iter(folded.values()))


def test_a_simple_day_folds_to_one_pair():
    record = _only([
        _mark(9, 0, MarkType.CHECK_IN),
        _mark(17, 0, MarkType.CHECK_OUT),
    ])
    assert record.check_in_time == "09:00"
    assert record.check_out_time == "17:00"
    assert record.total_hours == 8.0
    assert record.status == AttendanceStatus.COMPLETED


def test_checking_back_in_reopens_the_day():
    """The exact live sequence. Checking in again must clear the check-out."""
    record = _only([
        _mark(9, 16, MarkType.CHECK_IN),
        _mark(9, 18, MarkType.CHECK_OUT),
        _mark(9, 58, MarkType.CHECK_IN),
    ])
    assert record.check_in_time == "09:16", "arrival time must not move"
    assert record.check_out_time is None, "still on shift"
    assert record.total_hours is None
    assert record.status != AttendanceStatus.COMPLETED


def test_a_reopened_day_closes_again_on_the_next_check_out():
    record = _only([
        _mark(9, 0, MarkType.CHECK_IN),
        _mark(9, 30, MarkType.CHECK_OUT),
        _mark(10, 0, MarkType.CHECK_IN),
        _mark(17, 0, MarkType.CHECK_OUT),
    ])
    # Measured from arrival to final departure.
    assert record.check_in_time == "09:00"
    assert record.check_out_time == "17:00"
    assert record.total_hours == 8.0


def test_the_arrival_time_is_the_first_verified_check_in():
    """A later check-in must not overwrite when the employee actually arrived."""
    record = _only([
        _mark(9, 0, MarkType.CHECK_IN),
        _mark(11, 0, MarkType.CHECK_IN),
    ])
    assert record.check_in_time == "09:00"


def test_a_failed_check_in_does_not_become_the_arrival_time():
    record = _only([
        _mark(8, 55, MarkType.CHECK_IN, verified=False),
        _mark(9, 0, MarkType.CHECK_IN),
    ])
    assert record.check_in_time == "09:00"
    assert record.status == AttendanceStatus.PRESENT


def test_a_failed_check_out_does_not_end_the_day():
    record = _only([
        _mark(9, 0, MarkType.CHECK_IN),
        _mark(17, 0, MarkType.CHECK_OUT, verified=False),
    ])
    assert record.check_out_time is None
    assert record.total_hours is None


def test_no_day_is_ever_folded_with_check_out_before_check_in():
    """The defect itself: an impossible ordering, wrapped into ~23.7 hours."""
    record = _only([
        _mark(9, 16, MarkType.CHECK_IN),
        _mark(9, 18, MarkType.CHECK_OUT),
        _mark(9, 58, MarkType.CHECK_IN),
    ])
    if record.check_in_time and record.check_out_time:
        assert record.check_out_time > record.check_in_time
    assert record.total_hours is None or record.total_hours < 24


def test_an_overnight_shift_still_measures_correctly():
    """Cross-midnight is the one case where check-out < check-in is legitimate."""
    record = _only([
        _mark(22, 0, MarkType.CHECK_IN),
        _mark(6, 0, MarkType.CHECK_OUT),
    ])
    assert record.total_hours == 8.0
