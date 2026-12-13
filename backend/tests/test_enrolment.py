"""First-login face enrolment — the flow behind /setup-photo."""

import uuid

from app.services.placeholder import placeholder_capture

# A real, decodable PNG. A bare magic-number prefix gets past the local store's
# sniff but is rejected by anything that actually decodes the image — Cloudinary
# answers "Invalid image file" — so using one here would pass only by accident.
FRAME = placeholder_capture("test-enrolment")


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

    response = client.post(
        "/enroll", headers=headers, files={"frames": ("enrol.png", FRAME, "image/png")}
    )
    assert response.status_code == 201, response.text
    assert response.json()["enrolled"] is True

    assert client.get("/auth/me", headers=headers).json()["faceEnrolled"] is True


def test_enrolment_stores_a_reference_photo(client, admin_headers):
    """The captured frame has to be retrievable, or the admin detail screen has
    nothing to compare a later capture against."""
    employee_id, headers = _new_employee(client, admin_headers)
    client.post("/enroll", headers=headers, files={"frames": ("enrol.png", FRAME, "image/png")})

    photo = client.get(f"/employees/{employee_id}/face-reference", headers=admin_headers)
    assert photo.status_code == 200
    assert photo.content == FRAME
    # Biometric data must not sit in a shared cache.
    assert "no-store" in photo.headers.get("cache-control", "")


def test_employee_cannot_re_enrol_over_their_own_template(client, admin_headers):
    """Enrolment is the root of trust for every later face check. If an employee
    could re-enrol at will, anyone holding the credentials could swap in their
    own face and then pass check-in as that employee."""
    _, headers = _new_employee(client, admin_headers)
    client.post("/enroll", headers=headers, files={"frames": ("enrol.png", FRAME, "image/png")})

    second = client.post(
        "/enroll", headers=headers, files={"frames": ("enrol.png", FRAME, "image/png")}
    )
    assert second.status_code == 409
    assert "administrator" in second.json()["detail"]


def test_admin_can_re_enrol_an_employee(client, admin_headers):
    """The documented escape hatch: a genuine re-enrolment goes through an admin."""
    employee_id, headers = _new_employee(client, admin_headers)
    client.post("/enroll", headers=headers, files={"frames": ("enrol.png", FRAME, "image/png")})

    redo = client.post(
        "/enroll",
        headers=admin_headers,
        files={"frames": ("enrol.png", FRAME, "image/png")},
        data={"employee_id": employee_id},
    )
    assert redo.status_code == 201
    assert redo.json()["employeeId"] == employee_id


def test_enrolment_needs_a_frame(client, admin_headers):
    _, headers = _new_employee(client, admin_headers)
    assert client.post("/enroll", headers=headers).status_code == 422


def test_enrolment_requires_authentication(client):
    response = client.post("/enroll", files={"frames": ("enrol.png", FRAME, "image/png")})
    assert response.status_code == 401


def test_an_unenrolled_employee_cannot_check_in(client, admin_headers, head_office_id):
    """Why the setup screen is unskippable: without a template there is nothing
    to match against, so the check-in is refused."""
    _, headers = _new_employee(client, admin_headers)
    response = client.post(
        "/check-in",
        headers=headers,
        files={"frame": ("frame.png", FRAME, "image/png")},
        data={
            "location": '{"lat": 31.5204, "lng": 74.3587}',
            "context": f'{{"siteId": "{head_office_id}"}}',
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "failed"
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
