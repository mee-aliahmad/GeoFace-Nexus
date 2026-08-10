"""Attendance schemas — mirrors `AttendanceRecord` in src/types/index.ts.

Shape mismatch worth knowing: the DB stores one row per *mark* (check-in or
check-out, doc §5.2), while the UI expects one record per employee per day with
both times on it. The routes aggregate; nothing is renamed.
"""

import uuid
from datetime import date as date_type
from datetime import datetime

from app.models.enums import AttendanceStatus
from app.schemas.base import APIModel


class AttendanceOut(APIModel):
    id: uuid.UUID
    employee_id: uuid.UUID
    employee_name: str | None = None
    # The monitoring table shows the code, not the UUID.
    employee_code: str | None = None
    designation: str | None = None
    phone: str | None = None
    site_id: uuid.UUID
    site_name: str | None = None
    site_address: str | None = None
    site_radius: int | None = None
    shift_id: uuid.UUID | None = None
    date: date_type
    # "HH:MM" or null — the UI renders these directly.
    check_in_time: str | None = None
    check_out_time: str | None = None
    total_hours: float | None = None
    # Tri-state: None renders "—" (never attempted, e.g. absent), True/False
    # pass/fail. Booleans defaulting to False made an absent employee look like
    # they had failed every check.
    location_verified: bool | None = None
    face_verified: bool | None = None
    liveness_verified: bool | None = None
    match_score: float | None = None
    status: AttendanceStatus
    verification_session_id: uuid.UUID | None = None


class TimelineEvent(APIModel):
    """One row of the attendance detail timeline."""

    time: str
    event: str
    detail: str
    ok: bool
    # True when a frame was captured AND is still retrievable. The UI keys the
    # "View Picture" button off this, so it is never offered for an event with
    # nothing behind it.
    has_picture: bool = False
    picture_type: str | None = None
    # API path the image is fetched from — the bytes are served through an
    # authorised endpoint rather than exposed as a public storage URL.
    picture_url: str | None = None
    # The enrolled reference photo, for comparing against the capture.
    reference_url: str | None = None
    # True for seeded demo captures, which are generated placeholders and not
    # photographs of anyone. The modal labels them so they are never mistaken
    # for real evidence.
    picture_synthetic: bool = False
    match_score: float | None = None


class AttendanceDetail(AttendanceOut):
    timeline: list[TimelineEvent] = []
    missed_alerts: int = 0


class MarkOut(APIModel):
    """A single raw mark — used by the admin verification monitor, which wants
    per-event rows rather than the aggregated day view."""

    id: uuid.UUID
    employee_id: uuid.UUID
    employee_name: str | None = None
    site_id: uuid.UUID
    mark_type: str
    mark_time: datetime
    latitude: float
    longitude: float
    gps_accuracy: float | None = None
    attendance_status: AttendanceStatus
    verification_status: str
