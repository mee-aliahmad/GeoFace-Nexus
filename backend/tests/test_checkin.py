"""The check-in loop — every verdict the endpoint can return (doc §7.1).

Frames are stub frames, not real photos: a synthetic header describes the pose
and the payload's first bytes are the identity, so b"FACE-EMP001-..." is
"EMP001's face" and matches the template the seed enrolled. Every request
follows a fresh server-issued challenge (tests/liveness_helpers.py). Switching
FACE_ENGINE to a real model makes these tests require real images, which is
why the stub is the CI engine.
"""

import time

import pytest
from sqlalchemy import delete, select

from app.db.session import SessionLocal
from app.models import Attendance
from tests.liveness_helpers import ALI, IMPOSTOR, burst_files, get_challenge, perform

# City Bank HQ, the seeded site EMP001 is assigned to.
SITE_LAT, SITE_LNG = 31.5204, 74.3587
ALI_FRAME = ALI
IMPOSTOR_FRAME = IMPOSTOR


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


def _check_in(client, headers, site_id, payload, lat, lng, *, timestamp_ms=None,
              mark_type="check-in", steps_override=None):
    """Ask for a challenge, perform it with `payload`'s face, post the burst."""
    purpose = "check_out" if mark_type == "check-out" else "check_in"
    challenge = get_challenge(client, headers, purpose)
    frames = perform(steps_override or challenge["steps"], payload)
    stamp = f',"timestamp":{timestamp_ms}' if timestamp_ms is not None else ""
    return client.post(
        "/check-in",
        headers=headers,
        files=burst_files(frames),
        data={
            "nonce": challenge["nonce"],
            "location": f'{{"lat":{lat},"lng":{lng},"accuracy":8{stamp}}}',
            "context": f'{{"siteId":"{site_id}"}}',
            "mark_type": mark_type,
        },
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
    body = _check_in(
        client, employee_headers, head_office_id, ALI_FRAME, SITE_LAT, SITE_LNG,
        timestamp_ms=stale_ms,
    ).json()
    assert body["status"] == "failed"
    assert body["failureReason"] == "clock_skew"
    assert "clock" in body["reason"].lower()


def test_the_client_cannot_claim_liveness(client, employee_headers, head_office_id):
    """The old livenessPassed hint is gone: a frame burst that does not perform
    the issued challenge fails no matter what else the client sends."""
    challenge = get_challenge(client, employee_headers, "check_in")
    response = client.post(
        "/check-in",
        headers=employee_headers,
        files=burst_files(perform([], ALI_FRAME, lead=20)),  # frontal only
        data={
            "nonce": challenge["nonce"],
            "location": f'{{"lat":{SITE_LAT},"lng":{SITE_LNG},"accuracy":8}}',
            "context": f'{{"siteId":"{head_office_id}"}}',
            "livenessPassed": "true",
        },
    )
    body = response.json()
    assert body["status"] == "failed"
    assert body["failureReason"] == "wrong_movement"
    assert body["expectedSteps"] == challenge["steps"]
    assert body["observedSequence"] == []


def test_check_in_requires_authentication(client, head_office_id):
    response = client.post(
        "/check-in",
        files=burst_files(perform(["turn_left", "look_up"])),
        data={
            "nonce": "x",
            "location": f'{{"lat":{SITE_LAT},"lng":{SITE_LNG}}}',
            "context": f'{{"siteId":"{head_office_id}"}}',
        },
    )
    assert response.status_code == 401


def test_malformed_location_is_a_422(client, employee_headers, head_office_id):
    response = client.post(
        "/check-in",
        headers=employee_headers,
        files=burst_files(perform(["turn_left", "look_up"])),
        data={
            "nonce": "x",
            "location": "not json",
            "context": f'{{"siteId":"{head_office_id}"}}',
        },
    )
    assert response.status_code == 422
