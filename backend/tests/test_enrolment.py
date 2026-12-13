"""First-login face enrolment — the flow behind /setup-photo.

Enrolment now passes the same challenge, pose, continuity and anti-spoof checks
a check-in does. With no template to match yet, the frontal frames must match
each other instead. Frames are stub frames (tests/liveness_helpers.py).
"""

import uuid

from app.services.face.stub import make_frame
from tests.liveness_helpers import burst_files, get_challenge, perform

NEW_FACE = b"FACE-NEWHIRE"
OTHER_FACE = b"FACE-SOMEONE"
SITE_LAT, SITE_LNG = 31.5204, 74.3587


def _enrol(client, headers, *, employee_id=None, payload=NEW_FACE, frames=None):
    """Challenge -> burst -> /enroll, the way the setup screen does it."""
    body = {"employeeId": employee_id} if employee_id else {}
    challenge = get_challenge(client, headers, "enrolment", **body)
    burst = frames if frames is not None else perform(challenge["steps"], payload)
    data = {"nonce": challenge["nonce"]}
    if employee_id:
        data["employee_id"] = employee_id
    return client.post("/enroll", headers=headers, files=burst_files(burst), data=data)


def _new_employee(client, admin_headers) -> tuple[str, dict]:
    """Create an employee the way the admin screen does, and sign in as them."""
    code = f"EMP{uuid.uuid4().hex[:6].upper()}"
    created = client.post(
        "/employees",
        headers=admin_headers,
        json={
            "employeeCode": code,
            "name": "New Hire", "email": f"{code.lower()}@example.com",
            "phone": "0300-1234567", "designation": "Guard",
            "department": "Security", "password": "newhire123",
        },
    )
    assert created.status_code == 201, created.text
    body = created.json()
    token = client.post(
        "/auth/login", json={"employeeCode": body["employeeCode"], "password": "newhire123"}
    ).json()["accessToken"]
    return body["id"], {"Authorization": f"Bearer {token}"}


def test_new_employee_is_not_enrolled(client, admin_headers):
    """The signal the app routes on. A fresh hire must report false, or they
    would land on the dashboard and every check-in would fail."""
    _, headers = _new_employee(client, admin_headers)
    me = client.get("/auth/me", headers=headers).json()
    assert me["faceEnrolled"] is False


def test_enrolling_flips_face_enrolled(client, admin_headers):
    _, headers = _new_employee(client, admin_headers)

    response = _enrol(client, headers)
    assert response.status_code == 201, response.text
    assert response.json()["enrolled"] is True

    assert client.get("/auth/me", headers=headers).json()["faceEnrolled"] is True


def test_enrolment_stores_a_reference_photo(client, admin_headers):
    """The captured frame has to be retrievable, or the admin detail screen has
    nothing to compare a later capture against."""
    employee_id, headers = _new_employee(client, admin_headers)
    assert _enrol(client, headers).status_code == 201

    photo = client.get(f"/employees/{employee_id}/face-reference", headers=admin_headers)
    assert photo.status_code == 200
    # One frame of the burst — the most frontal, i.e. the first.
    assert photo.content == make_frame(NEW_FACE + b"0000")
    # Biometric data must not sit in a shared cache.
    assert "no-store" in photo.headers.get("cache-control", "")


def test_employee_cannot_re_enrol_over_their_own_template(client, admin_headers):
    """Enrolment is the root of trust for every later face check. If an employee
    could re-enrol at will, anyone holding the credentials could swap in their
    own face and then pass check-in as that employee."""
    _, headers = _new_employee(client, admin_headers)
    assert _enrol(client, headers).status_code == 201

    second = _enrol(client, headers)
    assert second.status_code == 409
    assert "administrator" in second.json()["detail"]


def test_admin_can_re_enrol_an_employee(client, admin_headers):
    """The documented escape hatch: a genuine re-enrolment goes through an admin."""
    employee_id, headers = _new_employee(client, admin_headers)
    assert _enrol(client, headers).status_code == 201

    redo = _enrol(client, admin_headers, employee_id=employee_id)
    assert redo.status_code == 201, redo.text
    assert redo.json()["employeeId"] == employee_id


def test_enrolment_needs_frames(client, admin_headers):
    _, headers = _new_employee(client, admin_headers)
    challenge = get_challenge(client, headers, "enrolment")
    assert client.post(
        "/enroll", headers=headers, data={"nonce": challenge["nonce"]}
    ).status_code == 422


def test_enrolment_requires_authentication(client):
    response = client.post(
        "/enroll", files=burst_files(perform(["turn_left", "look_up"], NEW_FACE)),
        data={"nonce": "x"},
    )
    assert response.status_code == 401


def test_enrolment_requires_the_challenge_movements(client, admin_headers):
    """A burst that only looks straight ahead is a photo held still — refused,
    and the employee stays unenrolled."""
    _, headers = _new_employee(client, admin_headers)
    response = _enrol(client, headers, frames=perform([], NEW_FACE, lead=20))
    assert response.status_code == 422
    body = response.json()["detail"]
    assert body["failureReason"] == "wrong_movement"
    assert body["observedSequence"] == []
    assert len(body["expectedSteps"]) == 2
    assert client.get("/auth/me", headers=headers).json()["faceEnrolled"] is False


def test_enrolment_refuses_a_burst_from_two_people(client, admin_headers):
    """No template exists yet, so the frontal frames must match each other. A
    burst that starts as one person and returns to centre as another must not
    become anyone's template."""
    _, headers = _new_employee(client, admin_headers)
    challenge = get_challenge(client, headers, "enrolment")
    a = perform(challenge["steps"][:1], NEW_FACE, pause=0)
    b_rest = perform(challenge["steps"][1:], OTHER_FACE, lead=3)
    response = client.post(
        "/enroll", headers=headers, files=burst_files(a + b_rest),
        data={"nonce": challenge["nonce"]},
    )
    assert response.status_code == 422
    assert response.json()["detail"]["failureReason"] == "identity_mismatch"


def test_enrolment_refuses_a_spoof(client, admin_headers):
    _, headers = _new_employee(client, admin_headers)
    challenge = get_challenge(client, headers, "enrolment")
    response = client.post(
        "/enroll", headers=headers,
        files=burst_files(perform(challenge["steps"], NEW_FACE, base={"s": 0})),
        data={"nonce": challenge["nonce"]},
    )
    assert response.status_code == 422
    assert response.json()["detail"]["failureReason"] == "spoof_detected"


def test_an_enrolment_nonce_cannot_be_replayed(client, admin_headers):
    _, headers = _new_employee(client, admin_headers)
    challenge = get_challenge(client, headers, "enrolment")
    # First use fails on movement, which still spends the nonce...
    first = client.post(
        "/enroll", headers=headers, files=burst_files(perform([], NEW_FACE, lead=20)),
        data={"nonce": challenge["nonce"]},
    )
    assert first.json()["detail"]["failureReason"] == "wrong_movement"
    # ...so a correct burst on the same nonce is refused.
    second = client.post(
        "/enroll", headers=headers,
        files=burst_files(perform(challenge["steps"], NEW_FACE)),
        data={"nonce": challenge["nonce"]},
    )
    assert second.json()["detail"]["failureReason"] == "challenge_reused"


def test_a_check_in_nonce_cannot_be_used_to_enrol(client, admin_headers):
    _, headers = _new_employee(client, admin_headers)
    challenge = get_challenge(client, headers, "check_in")
    response = client.post(
        "/enroll", headers=headers,
        files=burst_files(perform(challenge["steps"], NEW_FACE)),
        data={"nonce": challenge["nonce"]},
    )
    assert response.status_code == 422
    assert response.json()["detail"]["failureReason"] == "challenge_invalid"


def test_enrolment_is_audited(client, admin_headers):
    employee_id, headers = _new_employee(client, admin_headers)
    assert _enrol(client, headers).status_code == 201
    entries = client.get("/audit-log", headers=admin_headers).json()
    assert any(
        e.get("action") == "face-enrolled" and e.get("targetEntity") == employee_id
        for e in entries
    ), entries[:3]


def test_an_enrolled_face_can_then_check_in(client, admin_headers, head_office_id):
    """End to end: the template enrolment builds is one check-in accepts."""
    _, headers = _new_employee(client, admin_headers)
    assert _enrol(client, headers).status_code == 201

    challenge = get_challenge(client, headers, "check_in")
    response = client.post(
        "/check-in", headers=headers,
        files=burst_files(perform(challenge["steps"], NEW_FACE)),
        data={
            "nonce": challenge["nonce"],
            "location": f'{{"lat": {SITE_LAT}, "lng": {SITE_LNG}}}',
            "context": f'{{"siteId": "{head_office_id}"}}',
        },
    )
    body = response.json()
    assert body["status"] == "verified", body


def test_an_unenrolled_employee_cannot_check_in(client, admin_headers, head_office_id):
    """Why the setup screen is unskippable: without a template there is nothing
    to match against, so the check-in is refused."""
    _, headers = _new_employee(client, admin_headers)
    challenge = get_challenge(client, headers, "check_in")
    response = client.post(
        "/check-in",
        headers=headers,
        files=burst_files(perform(challenge["steps"], NEW_FACE)),
        data={
            "nonce": challenge["nonce"],
            "location": '{"lat": 31.5204, "lng": 74.3587}',
            "context": f'{{"siteId": "{head_office_id}"}}',
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "failed"
    assert body["failureReason"] == "no_template"
    assert body["reason"] == "No enrolled face template"


def test_admin_can_reset_an_employee_password(client, admin_headers):
    """PATCH used to accept `password`, return 200, and change nothing — the
    field was absent from EmployeeUpdate, so Pydantic dropped it silently. An
    admin resetting a password had no way to tell it had not worked."""
    employee_id, _ = _new_employee(client, admin_headers)

    reset = client.patch(
        f"/employees/{employee_id}", headers=admin_headers, json={"password": "brandnew123"}
    )
    assert reset.status_code == 200

    code = client.get(f"/employees/{employee_id}", headers=admin_headers).json()["employeeCode"]
    assert client.post(
        "/auth/login", json={"employeeCode": code, "password": "brandnew123"}
    ).status_code == 200
    # The old password must stop working.
    assert client.post(
        "/auth/login", json={"employeeCode": code, "password": "newhire123"}
    ).status_code == 401


def test_password_reset_is_audited(client, admin_headers):
    employee_id, _ = _new_employee(client, admin_headers)
    client.patch(
        f"/employees/{employee_id}", headers=admin_headers, json={"password": "brandnew123"}
    )
    entries = client.get("/audit-log", headers=admin_headers).json()
    assert any("password reset" in (e.get("details") or "") for e in entries)


def test_a_short_password_is_rejected_on_update(client, admin_headers):
    employee_id, _ = _new_employee(client, admin_headers)
    assert client.patch(
        f"/employees/{employee_id}", headers=admin_headers, json={"password": "short"}
    ).status_code == 422
