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
