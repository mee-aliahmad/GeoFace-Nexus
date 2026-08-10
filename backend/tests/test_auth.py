"""Auth and role gating (doc §9: roles enforced server-side)."""

import jwt

from app.seed import ADMIN_EMAIL, ADMIN_PASSWORD, EMPLOYEE_PASSWORD


def test_health_reports_database_connected(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["database"] == "connected"


def test_admin_logs_in_with_email(client):
    response = client.post(
        "/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
    )
    assert response.status_code == 200
    body = response.json()
    assert body["user"]["role"] == "admin"
    assert body["tokenType"] == "bearer"


def test_employee_logs_in_with_employee_code(client):
    response = client.post(
        "/auth/login", json={"employeeCode": "EMP001", "password": EMPLOYEE_PASSWORD}
    )
    assert response.status_code == 200
    assert response.json()["user"]["role"] == "employee"


def test_login_requires_an_identifier(client):
    assert client.post("/auth/login", json={"password": "x"}).status_code == 422


def test_wrong_password_and_unknown_user_are_indistinguishable(client):
    """Otherwise the endpoint becomes an account-enumeration oracle."""
    wrong = client.post(
        "/auth/login", json={"email": ADMIN_EMAIL, "password": "not-the-password"}
    )
    unknown = client.post(
        "/auth/login", json={"email": "nobody@example.com", "password": "not-the-password"}
    )
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()


def test_me_requires_a_token(client):
    assert client.get("/auth/me").status_code == 401


def test_me_returns_the_profile(client, employee_headers):
    body = client.get("/auth/me", headers=employee_headers).json()
    assert body["email"] == "ali.rahman@geofacenexus.com"
    assert body["designation"] == "Security Guard"


def test_tampered_token_is_rejected(client, employee_headers):
    """Alter the payload, not the last signature character.

    A 32-byte HMAC encodes to 43 base64 chars, of which the last carries two
    spare bits that decoding discards — so swapping it can leave the signature
    bytes identical and the token still valid. Editing the payload segment
    always breaks the signature.
    """
    token = employee_headers["Authorization"].removeprefix("Bearer ")
    header, payload, signature = token.split(".")
    flipped = ("B" if payload[0] != "B" else "C") + payload[1:]
    bad = f"Bearer {header}.{flipped}.{signature}"

    assert client.get("/auth/me", headers={"Authorization": bad}).status_code == 401


def test_token_signed_with_another_secret_is_rejected(client):
    forged = jwt.encode(
        {"sub": "00000000-0000-0000-0000-000000000000", "role": "admin"},
        "an-attacker-secret-that-is-long-enough",
        algorithm="HS256",
    )
    response = client.get("/auth/me", headers={"Authorization": f"Bearer {forged}"})
    assert response.status_code == 401


def test_employee_cannot_reach_an_admin_route(client, employee_headers):
    response = client.get("/audit-log", headers=employee_headers)
    assert response.status_code == 403
    assert "admin" in response.json()["detail"].lower()


def test_employee_cannot_create_a_site(client, employee_headers):
    response = client.post(
        "/sites",
        headers=employee_headers,
        json={"name": "Unauthorised", "latitude": 0, "longitude": 0},
    )
    assert response.status_code == 403


def test_admin_can_read_the_audit_log(client, admin_headers):
    assert client.get("/audit-log", headers=admin_headers).status_code == 200
