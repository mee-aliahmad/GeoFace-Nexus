"""The check-in loop — every verdict the endpoint can return (doc §7.1).

Frames are byte strings, not real photos: the stub engine keys identity off the
first bytes, so b"FACE-EMP001-..." is "EMP001's face" and matches the template
the seed enrolled. Switching FACE_ENGINE to a real model makes these tests
require real images, which is why the stub is the CI engine.
"""

import time

import pytest
from sqlalchemy import delete, select

from app.db.session import SessionLocal
from app.models import Attendance

# City Bank HQ, the seeded site EMP001 is assigned to.
SITE_LAT, SITE_LNG = 31.5204, 74.3587
ALI_FRAME = b"FACE-EMP001-ANGLE-1"
IMPOSTOR_FRAME = b"FACE-IMPOSTOR-9999"


@pytest.fixture(autouse=True)
def purge_attendance_created_here():
    """Delete the attendance rows these tests create.

    They run against the real database, and every check-in leaves a mark. Left
    behind, the demo employee looks permanently checked in and the app hides the
    check-in screen entirely.
    """
    with SessionLocal() as db:
        before = {row for row in db.scalars(select(Attendance.attendance_id))}
    yield
    with SessionLocal() as db:
        after = {row for row in db.scalars(select(Attendance.attendance_id))}
        created = after - before
        if created:
            # Children cascade from attendance (face_verification, liveness,
            # anti_tamper, evidence), so deleting the parent is enough.
            db.execute(delete(Attendance).where(Attendance.attendance_id.in_(created)))
            db.commit()


def _check_in(client, headers, site_id, frame, lat, lng, **extra):
    data = {
        "location": f'{{"lat":{lat},"lng":{lng},"accuracy":8}}',
        "context": f'{{"siteId":"{site_id}"}}',
        "livenessPassed": "true",
    }
    data.update(extra)
    return client.post(
        "/check-in", headers=headers, files={"frame": ("f.jpg", frame, "image/jpeg")}, data=data
    )


def test_enrolled_face_at_the_site_is_verified(client, employee_headers, head_office_id):
    body = _check_in(
        client, employee_headers, head_office_id, ALI_FRAME, SITE_LAT, SITE_LNG
    ).json()
    assert body["status"] == "verified", body
    assert body["distanceM"] < 1
    assert body["matchScore"] < 0.40


def test_impostor_is_rejected(client, employee_headers, head_office_id):
    body = _check_in(
        client, employee_headers, head_office_id, IMPOSTOR_FRAME, SITE_LAT, SITE_LNG
    ).json()
    assert body["status"] == "failed"
    assert body["matchScore"] > 0.40
    assert "match" in body["reason"].lower()


def test_outside_the_fence_is_rejected_before_any_face_work(
    client, employee_headers, head_office_id
):
    body = _check_in(client, employee_headers, head_office_id, ALI_FRAME, 24.8607, 67.0011).json()
    assert body["status"] == "outside_geofence"
    assert body["distanceM"] > 1000
    # Geofence is the first gate, so no match is attempted.
    assert body["matchScore"] is None


def test_just_inside_the_radius_passes(client, employee_headers, head_office_id):
    body = _check_in(
        client, employee_headers, head_office_id, ALI_FRAME, SITE_LAT + 0.00045, SITE_LNG
    ).json()
    assert body["status"] == "verified"
    assert 30 < body["distanceM"] < 70


def test_skewed_device_clock_is_rejected(client, employee_headers, head_office_id):
    """Anti-tamper (doc §9): a back-dated device clock suggests a replay."""
    stale_ms = int((time.time() - 3600) * 1000)
    response = client.post(
        "/check-in",
        headers=employee_headers,
        files={"frame": ("f.jpg", ALI_FRAME, "image/jpeg")},
        data={
            "location": f'{{"lat":{SITE_LAT},"lng":{SITE_LNG},"accuracy":8,'
                        f'"timestamp":{stale_ms}}}',
            "context": f'{{"siteId":"{head_office_id}"}}',
            "livenessPassed": "true",
        },
    )
    body = response.json()
    assert body["status"] == "failed"
    assert "clock" in body["reason"].lower()


def test_liveness_flag_from_the_client_does_not_decide_the_outcome(
    client, employee_headers, head_office_id
):
    """Doc §3.1 — livenessPassed is a hint; the server re-runs its own check.

    The impostor goes first deliberately. A failed attempt leaves the employee
    not-checked-in, so the honest check-in that follows is still a legal
    transition; doing it the other way round now hits the duplicate-check-in
    guard rather than testing anything about liveness.
    """
    # Claiming liveness passed cannot rescue a face that does not match.
    lying = _check_in(
        client, employee_headers, head_office_id, IMPOSTOR_FRAME, SITE_LAT, SITE_LNG,
        livenessPassed="true",
    ).json()
    assert lying["status"] == "failed"

    # ...and denying it cannot sink a face that does.
    honest = _check_in(
        client, employee_headers, head_office_id, ALI_FRAME, SITE_LAT, SITE_LNG,
        livenessPassed="false",
    ).json()
    assert honest["status"] == "verified"


def test_check_in_requires_authentication(client, head_office_id):
    response = client.post(
        "/check-in",
        files={"frame": ("f.jpg", ALI_FRAME, "image/jpeg")},
        data={
            "location": f'{{"lat":{SITE_LAT},"lng":{SITE_LNG}}}',
            "context": f'{{"siteId":"{head_office_id}"}}',
        },
    )
    assert response.status_code == 401


def test_malformed_location_is_a_422(client, employee_headers, head_office_id):
    response = client.post(
        "/check-in",
        headers=employee_headers,
        files={"frame": ("f.jpg", ALI_FRAME, "image/jpeg")},
        data={"location": "not json", "context": f'{{"siteId":"{head_office_id}"}}'},
    )
    assert response.status_code == 422
