"""Shared fixtures.

These run against the real configured database with the seeded demo data —
there is no separate test database, so the suite is read-mostly and any write
it does is either idempotent or scoped to its own record. Run `python -m
app.seed --reset` first if the data has drifted.
"""

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.seed import ADMIN_EMAIL, ADMIN_PASSWORD, EMPLOYEE_PASSWORD


@pytest.fixture(scope="session", autouse=True)
def _stub_face_engine():
    """Keep the suite on the deterministic engine.

    These tests assert on exact verdicts using synthetic frames that contain no
    face at all, so a real model would (correctly) reject every one of them.
    UniFace is covered separately by tests/test_uniface_integration.py, which
    needs real photographs and skips without them.
    """
    from app.core.config import get_settings
    from app.services import face

    settings = get_settings()
    previous = settings.FACE_ENGINE
    settings.FACE_ENGINE = "stub"
    face.get_face_engine.cache_clear()
    yield
    settings.FACE_ENGINE = previous
    face.get_face_engine.cache_clear()


@pytest.fixture(scope="session", autouse=True)
def _purge_challenges_created_here():
    """Delete the liveness challenges this session issued (real database)."""
    from datetime import datetime, timezone

    from sqlalchemy import delete

    from app.db.session import SessionLocal
    from app.models.attendance import LivenessChallenge

    started = datetime.now(timezone.utc)
    yield
    with SessionLocal() as db:
        db.execute(delete(LivenessChallenge).where(LivenessChallenge.created_at >= started))
        db.commit()


@pytest.fixture(scope="session", autouse=True)
def _no_challenge_rate_limit():
    """Most tests ask for challenges back to back as the same employee.

    The per-user minimum interval would turn those into 429s, so it is off for
    the suite; test_liveness_challenge.py switches it back on to test it.
    """
    from app.core.config import get_settings

    settings = get_settings()
    previous = settings.CHALLENGE_MIN_INTERVAL_SECONDS
    settings.CHALLENGE_MIN_INTERVAL_SECONDS = 0
    yield
    settings.CHALLENGE_MIN_INTERVAL_SECONDS = previous


@pytest.fixture(scope="session", autouse=True)
def _local_storage(tmp_path_factory):
    """Keep captures on disk for the duration of the suite.

    Without this the tests upload to whatever STORAGE_BACKEND points at — which
    for a configured deployment is a real Cloudinary account, so running the
    suite would litter it with junk and make every test need the network.
    """
    from app.core.config import get_settings
    from app.services import storage

    settings = get_settings()
    previous = settings.STORAGE_BACKEND
    settings.STORAGE_BACKEND = "local"
    settings.STORAGE_LOCAL_DIR = str(tmp_path_factory.mktemp("evidence"))
    storage.reset_evidence_store()
    yield
    settings.STORAGE_BACKEND = previous
    storage.reset_evidence_store()


@pytest.fixture(scope="session", autouse=True)
def _purge_employees_created_here():
    """Delete the throwaway employees these tests create.

    The suite runs against the real database and several tests provision an
    employee each. Without this they accumulate: 150 "New Hire" accounts had
    built up, each with a face template, cluttering the admin screens and the
    regeneration script's output.

    Scoped by user id captured before and after, so it only ever removes rows
    this session created — never anything that was already there. Children
    cascade from the user row.
    """
    from sqlalchemy import delete, select

    from app.db.session import SessionLocal
    from app.models.user import User

    with SessionLocal() as db:
        before = set(db.scalars(select(User.user_id)).all())
    yield
    with SessionLocal() as db:
        created = set(db.scalars(select(User.user_id)).all()) - before
        if created:
            db.execute(delete(User).where(User.user_id.in_(created)))
            db.commit()


@pytest.fixture(scope="session")
def client() -> TestClient:
    return TestClient(app)


def _login(client: TestClient, payload: dict) -> str:
    response = client.post("/auth/login", json=payload)
    assert response.status_code == 200, response.text
    return response.json()["accessToken"]


@pytest.fixture(scope="session")
def admin_headers(client: TestClient) -> dict[str, str]:
    token = _login(client, {"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="session")
def employee_headers(client: TestClient) -> dict[str, str]:
    token = _login(client, {"employeeCode": "EMP001", "password": EMPLOYEE_PASSWORD})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="session")
def head_office_id(client: TestClient, admin_headers) -> str:
    sites = client.get("/sites", headers=admin_headers).json()
    return next(s["id"] for s in sites if s["name"] == "City Bank HQ")
