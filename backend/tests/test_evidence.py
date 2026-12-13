"""Capture evidence: stored on every mark, and readable only by the right people.

The "View Picture" button on the admin attendance detail screen is only
meaningful if the bytes behind it are the frame that was actually verified, so
these tests follow one from upload to display.

Frames are stub frames for the same reason as test_checkin.py. Each attempt
uploads a whole challenge burst, but only ONE frame is kept as evidence — the
most frontal — which for a burst from tests/liveness_helpers.py is its first.
"""

import datetime as dt

import pytest
from sqlalchemy import delete, select

from app.db.session import SessionLocal
from app.models import Alert, Attendance
from app.models.operations import AlertResponse
from app.services.face.stub import make_frame
from tests.liveness_helpers import ALI, IMPOSTOR, burst_files, get_challenge, perform

SITE_LAT, SITE_LNG = 31.5204, 74.3587
ALI_FRAME = ALI
IMPOSTOR_FRAME = IMPOSTOR


def first_frame(payload: bytes) -> bytes:
    """The frame kept as evidence: the burst's first, most frontal one."""
    return make_frame(payload + b"0000")
FAR_LAT, FAR_LNG = 31.7000, 74.5000


@pytest.fixture(autouse=True)
def purge_rows_created_here():
    """Same contract as test_checkin: leave the demo data as it was found."""
    with SessionLocal() as db:
        marks = set(db.scalars(select(Attendance.attendance_id)))
        alerts = set(db.scalars(select(Alert.alert_id)))
    yield
    with SessionLocal() as db:
        new_marks = set(db.scalars(select(Attendance.attendance_id))) - marks
        new_alerts = set(db.scalars(select(Alert.alert_id))) - alerts
        if new_marks:
            db.execute(delete(Attendance).where(Attendance.attendance_id.in_(new_marks)))
        if new_alerts:
            # alert_response cascades from alert.
            db.execute(delete(Alert).where(Alert.alert_id.in_(new_alerts)))
        db.commit()


def _check_in(client, headers, site_id, payload, lat=SITE_LAT, lng=SITE_LNG):
    challenge = get_challenge(client, headers, "check_in")
    return client.post(
        "/check-in",
        headers=headers,
        files=burst_files(perform(challenge["steps"], payload)),
        data={
            "nonce": challenge["nonce"],
            "location": f'{{"lat":{lat},"lng":{lng},"accuracy":8}}',
            "context": f'{{"siteId":"{site_id}"}}',
        },
    )


def _pending_alert(client, admin_headers, employee_headers, site_id, minutes=10):
    """Create a session alert addressed to EMP001."""
    me = client.get("/auth/me", headers=employee_headers).json()
    now = dt.datetime.now(dt.timezone.utc)
    response = client.post(
        "/alerts",
        headers=admin_headers,
        json={
            "employeeId": me["id"],
            "siteId": site_id,
            "message": "Verify your presence",
            "scheduledTime": now.isoformat(),
            "responseDeadline": (now + dt.timedelta(minutes=minutes)).isoformat(),
        },
    )
    assert response.status_code == 201, response.text
    return response.json()["id"]


def _respond(client, headers, alert_id, payload, lat=SITE_LAT, lng=SITE_LNG):
    challenge = get_challenge(client, headers, "alert_response", alertId=alert_id)
    return client.post(
        f"/alerts/{alert_id}/respond",
        headers=headers,
        files=burst_files(perform(challenge["steps"], payload)),
        data={
            "nonce": challenge["nonce"],
            "location": f'{{"lat":{lat},"lng":{lng},"accuracy":8}}',
        },
    )


# ─── Check-in captures ────────────────────────────────────────────────
def test_check_in_stores_the_frame_it_verified(client, employee_headers, head_office_id):
    attendance_id = _check_in(
        client, employee_headers, head_office_id, ALI_FRAME
    ).json()["attendanceId"]

    response = client.get(
        f"/attendance/marks/{attendance_id}/evidence", headers=employee_headers
    )
    assert response.status_code == 200
    assert response.content == first_frame(ALI_FRAME)
    assert response.headers["cache-control"] == "private, no-store"
    assert response.headers["x-content-type-options"] == "nosniff"


def test_rejected_check_in_still_keeps_its_evidence(client, employee_headers, head_office_id):
    """A failed attempt is the one worth looking at, so the frame is kept."""
    body = _check_in(client, employee_headers, head_office_id, IMPOSTOR_FRAME).json()
    assert body["status"] == "failed"

    response = client.get(
        f"/attendance/marks/{body['attendanceId']}/evidence", headers=employee_headers
    )
    assert response.status_code == 200
    assert response.content == first_frame(IMPOSTOR_FRAME)


def test_outside_the_geofence_still_keeps_its_evidence(client, employee_headers, head_office_id):
    body = _check_in(
        client, employee_headers, head_office_id, ALI_FRAME, FAR_LAT, FAR_LNG
    ).json()
    assert body["status"] == "outside_geofence"

    response = client.get(
        f"/attendance/marks/{body['attendanceId']}/evidence", headers=employee_headers
    )
    assert response.status_code == 200


def test_employee_cannot_read_another_employees_capture(
    client, employee_headers, admin_headers, head_office_id
):
    attendance_id = _check_in(
        client, employee_headers, head_office_id, ALI_FRAME
    ).json()["attendanceId"]

    # Someone else's mark, found through the admin view.
    others = [
        r for r in client.get("/attendance", headers=admin_headers).json()
        if r["employeeCode"] != "EMP001"
    ]
    assert others, "seed should contain attendance for more than one employee"
    blocked = client.get(
        f"/attendance/marks/{others[0]['id']}/evidence", headers=employee_headers
    )
    assert blocked.status_code == 404

    # ...while an admin can read the employee's.
    assert client.get(
        f"/attendance/marks/{attendance_id}/evidence", headers=admin_headers
    ).status_code == 200


def test_evidence_requires_authentication(client, employee_headers, head_office_id):
    attendance_id = _check_in(
        client, employee_headers, head_office_id, ALI_FRAME
    ).json()["attendanceId"]
    assert client.get(f"/attendance/marks/{attendance_id}/evidence").status_code == 401


def test_timeline_offers_a_picture_for_the_capture(client, employee_headers, head_office_id):
    attendance_id = _check_in(
        client, employee_headers, head_office_id, ALI_FRAME
    ).json()["attendanceId"]

    detail = client.get(f"/attendance/{attendance_id}", headers=employee_headers).json()
    captures = [e for e in detail["timeline"] if e["hasPicture"]]
    assert captures, detail["timeline"]
    for event in captures:
        assert event["pictureUrl"]
        # A live check-in is not seeded demo data.
        assert event["pictureSynthetic"] is False
        assert client.get(event["pictureUrl"], headers=employee_headers).status_code == 200

    # "Attendance Marked" is a derived event with no frame behind it.
    marked = [e for e in detail["timeline"] if e["event"] == "Attendance Marked"]
    assert marked and marked[0]["hasPicture"] is False
    assert marked[0]["pictureUrl"] is None


def test_seeded_captures_are_flagged_synthetic(client, admin_headers):
    """Demo placeholders must never be presented as real photographs."""
    records = client.get("/attendance", headers=admin_headers).json()
    # The oldest record, not records[0]: /attendance sorts newest first, and the
    # live check-in tests above insert a record dated today. Picking the first
    # one made this pass or fail depending on test order.
    oldest = min(records, key=lambda r: r["date"])
    detail = client.get(f"/attendance/{oldest['id']}", headers=admin_headers).json()

    captures = [e for e in detail["timeline"] if e["hasPicture"]]
    assert captures, "seed should store a placeholder per mark — re-run app.seed --reset"
    assert all(e["pictureSynthetic"] for e in captures)


# ─── Alert responses ──────────────────────────────────────────────────
def test_alert_response_requires_a_frame(
    client, admin_headers, employee_headers, head_office_id
):
    """The bare POST this endpoint used to accept marked alerts verified with
    no evidence whatsoever."""
    alert_id = _pending_alert(client, admin_headers, employee_headers, head_office_id)
    assert client.post(f"/alerts/{alert_id}/respond", headers=employee_headers).status_code == 422


def test_alert_response_verifies_and_stores_its_capture(
    client, admin_headers, employee_headers, head_office_id
):
    alert_id = _pending_alert(client, admin_headers, employee_headers, head_office_id)
    body = _respond(client, employee_headers, alert_id, ALI_FRAME).json()

    assert body["status"] == "verified"
    assert body["locationVerified"] is True
    assert body["faceVerified"] is True
    assert body["livenessVerified"] is True

    response = client.get(f"/alerts/{alert_id}/evidence", headers=admin_headers)
    assert response.status_code == 200
    assert response.content == first_frame(ALI_FRAME)


def test_alert_response_by_an_impostor_fails(
    client, admin_headers, employee_headers, head_office_id
):
    alert_id = _pending_alert(client, admin_headers, employee_headers, head_office_id)
    body = _respond(client, employee_headers, alert_id, IMPOSTOR_FRAME).json()

    assert body["status"] == "failed"
    # Location and liveness passed; only the face did not. A single overall
    # status could not express that.
    assert body["locationVerified"] is True
    assert body["faceVerified"] is False
    # The frame is still kept — it is the evidence of who actually answered.
    assert client.get(f"/alerts/{alert_id}/evidence", headers=admin_headers).status_code == 200


def test_alert_response_outside_the_geofence_fails(
    client, admin_headers, employee_headers, head_office_id
):
    alert_id = _pending_alert(client, admin_headers, employee_headers, head_office_id)
    body = _respond(client, employee_headers, alert_id, ALI_FRAME, FAR_LAT, FAR_LNG).json()

    assert body["status"] == "failed"
    assert body["locationVerified"] is False
    # Never attempted: the fence gate short-circuits before any model runs.
    assert body["faceVerified"] is None
    assert body["livenessVerified"] is None


def test_alert_answered_after_the_deadline_counts_as_missed(
    client, admin_headers, employee_headers, head_office_id
):
    """A correct answer that arrives too late is still a missed alert."""
    alert_id = _pending_alert(
        client, admin_headers, employee_headers, head_office_id, minutes=-1
    )
    body = _respond(client, employee_headers, alert_id, ALI_FRAME).json()
    assert body["status"] == "missed"
    # The checks still ran and are recorded, so the admin can see they were
    # where they claimed — just not in time.
    assert body["locationVerified"] is True
    assert body["faceVerified"] is True


def test_alert_response_is_not_an_attendance_mark(
    client, admin_headers, employee_headers, head_office_id
):
    """Answering an alert used to POST /check-in, filing a second check-in for
    the day and overwriting the real one's time."""
    before = len(client.get("/attendance/marks", headers=employee_headers).json())
    alert_id = _pending_alert(client, admin_headers, employee_headers, head_office_id)
    _respond(client, employee_headers, alert_id, ALI_FRAME)
    after = len(client.get("/attendance/marks", headers=employee_headers).json())
    assert after == before


def test_alert_cannot_be_answered_twice(
    client, admin_headers, employee_headers, head_office_id
):
    alert_id = _pending_alert(client, admin_headers, employee_headers, head_office_id)
    assert _respond(client, employee_headers, alert_id, ALI_FRAME).status_code == 200
    assert _respond(client, employee_headers, alert_id, ALI_FRAME).status_code == 409


def test_employee_cannot_answer_someone_elses_alert(client, admin_headers, employee_headers):
    """Answering as EMP001 an alert addressed to someone else must 404.

    The alert is created here rather than taken from the seed: a seeded
    "pending" alert only stays pending until its deadline passes, so this test
    used to depend on having reseeded recently.
    """
    import datetime as dt

    other = next(
        e for e in client.get("/employees", headers=admin_headers).json()
        if e["employeeCode"] != "EMP001"
    )
    now = dt.datetime.now(dt.timezone.utc)
    created = client.post(
        "/alerts",
        headers=admin_headers,
        json={
            "employeeId": other["id"],
            "alertType": "session",
            "scheduledTime": now.isoformat(),
            "responseDeadline": (now + dt.timedelta(minutes=30)).isoformat(),
        },
    )
    assert created.status_code == 201, created.text
    alert_id = created.json()["id"]

    # Refused at both doors: no challenge is issued for it...
    challenge = client.post(
        "/verification/challenge", headers=employee_headers,
        json={"purpose": "alert_response", "alertId": alert_id},
    )
    assert challenge.status_code == 404
    # ...and a response with any nonce is refused before verification.
    response = client.post(
        f"/alerts/{alert_id}/respond",
        headers=employee_headers,
        files=burst_files(perform(["turn_left", "look_up"])),
        data={"nonce": "x", "location": f'{{"lat":{SITE_LAT},"lng":{SITE_LNG}}}'},
    )
    assert response.status_code == 404


def test_missed_alert_has_no_picture(client, admin_headers):
    missed = [
        a for a in client.get("/alerts", headers=admin_headers).json()
        if a["status"] == "missed"
    ]
    assert missed, "seed should contain a missed alert"
    assert client.get(
        f"/alerts/{missed[0]['id']}/evidence", headers=admin_headers
    ).status_code == 404


def test_alert_response_rows_carry_their_key(client, admin_headers, employee_headers,
                                             head_office_id):
    """The image key lands on alert_response, not just on disk."""
    alert_id = _pending_alert(client, admin_headers, employee_headers, head_office_id)
    _respond(client, employee_headers, alert_id, ALI_FRAME)
    with SessionLocal() as db:
        row = db.scalar(select(AlertResponse).where(AlertResponse.alert_id == alert_id))
        assert row is not None and row.image_url
        assert row.match_score is not None
