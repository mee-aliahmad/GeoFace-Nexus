"""The API must return exactly the field names src/types/index.ts declares.

The UI is fixed (doc §5.5), so a renamed or missing key is a broken screen.
These lists are transcribed from src/types/index.ts — update them only when that
file changes.
"""

EMPLOYEE_FIELDS = {
    "id", "name", "email", "phone", "designation", "department",
    "assignedSiteId", "faceEnrolled", "status", "joinDate",
}
SITE_FIELDS = {"id", "name", "address", "latitude", "longitude", "radius", "status",
               "employeeCount"}
SHIFT_FIELDS = {"id", "employeeId", "employeeName", "siteId", "siteName", "date",
                "startTime", "endTime", "totalHours", "alertCount", "alertResponseTime",
                "status"}
ATTENDANCE_FIELDS = {"id", "employeeId", "employeeName", "siteId", "siteName", "shiftId",
                     "date", "checkInTime", "checkOutTime", "totalHours", "locationVerified",
                     "faceVerified", "livenessVerified", "status"}
INCIDENT_FIELDS = {"id", "title", "description", "employeeId", "employeeName", "siteId",
                   "siteName", "severity", "status", "date", "time", "hasPhoto"}
NOTIFICATION_FIELDS = {"id", "title", "description", "category", "priority", "read",
                       "timestamp"}
AUDIT_FIELDS = {"id", "action", "actor", "actorRole", "targetEntity", "targetEntityType",
                "details", "timestamp"}


def _assert_contract(rows: list[dict], required: set[str], label: str) -> None:
    assert rows, f"no {label} returned - seed the database first"
    missing = required - rows[0].keys()
    assert not missing, f"{label} is missing {sorted(missing)}"


def test_employees_contract(client, admin_headers):
    rows = client.get("/employees", headers=admin_headers).json()
    _assert_contract(rows, EMPLOYEE_FIELDS, "employees")


def test_sites_contract(client, admin_headers):
    rows = client.get("/sites", headers=admin_headers).json()
    _assert_contract(rows, SITE_FIELDS, "sites")


def test_site_coordinates_are_json_numbers(client, admin_headers):
    """Numeric columns arrive as Decimal and would serialise as strings; the UI
    declares `latitude: number` and does arithmetic on it."""
    site = client.get("/sites", headers=admin_headers).json()[0]
    assert isinstance(site["latitude"], (int, float))
    assert isinstance(site["longitude"], (int, float))
    assert not isinstance(site["latitude"], str)


def test_shifts_contract(client, admin_headers):
    rows = client.get("/shifts", headers=admin_headers).json()
    _assert_contract(rows, SHIFT_FIELDS, "shifts")


def test_shift_times_are_hh_mm(client, admin_headers):
    """The UI renders these raw; Python's default would be "08:00:00"."""
    shift = client.get("/shifts", headers=admin_headers).json()[0]
    assert len(shift["startTime"]) == 5 and shift["startTime"][2] == ":"


def test_attendance_contract(client, admin_headers):
    rows = client.get("/attendance", headers=admin_headers).json()
    _assert_contract(rows, ATTENDANCE_FIELDS, "attendance")


def test_incidents_contract(client, admin_headers):
    rows = client.get("/incidents", headers=admin_headers).json()
    _assert_contract(rows, INCIDENT_FIELDS, "incidents")


def test_notifications_contract(client, employee_headers):
    rows = client.get("/notifications", headers=employee_headers).json()
    _assert_contract(rows, NOTIFICATION_FIELDS, "notifications")


def test_audit_contract(client, admin_headers):
    rows = client.get("/audit-log", headers=admin_headers).json()
    _assert_contract(rows, AUDIT_FIELDS, "audit log")


def test_admin_summary_shape(client, admin_headers):
    body = client.get("/admin/summary", headers=admin_headers).json()
    assert body["totalEmployees"] >= 10
    assert body["totalSites"] >= 8
    assert all(isinstance(v, int) for v in body.values())


def test_employees_see_only_their_own_shifts(client, employee_headers):
    me = client.get("/auth/me", headers=employee_headers).json()
    rows = client.get("/shifts", headers=employee_headers).json()
    assert rows, "EMP001 should have seeded shifts"
    assert {r["employeeId"] for r in rows} == {me["id"]}
