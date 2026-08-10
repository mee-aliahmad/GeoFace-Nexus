"""Cancelling a shift preserves the record.

Deleting a shift takes its generated session alerts with it (or orphans them)
and leaves nothing showing what was scheduled. Cancelling keeps the row as
evidence while freeing the slot for reassignment.
"""

import datetime as dt

import pytest


@pytest.fixture
def ctx(client, admin_headers):
    employees = client.get("/employees", headers=admin_headers).json()
    sites = client.get("/sites", headers=admin_headers).json()
    employee = next(e for e in employees if e["employeeCode"].startswith("SUP"))
    return {"employee_id": employee["id"], "site_id": sites[0]["id"],
            "date": (dt.date.today() + dt.timedelta(days=200)).isoformat()}


def _assign(client, headers, ctx, start="08:00", end="16:00", alerts=0):
    return client.post("/shifts/assign", headers=headers, json={
        "employeeId": ctx["employee_id"], "siteId": ctx["site_id"], "date": ctx["date"],
        "startTime": start, "endTime": end, "status": "upcoming",
        "alertCount": alerts, "alertResponseTime": 5,
    })


def _cleanup(client, headers, ctx):
    for s in client.get("/shifts", headers=headers).json():
        if s["employeeId"] == ctx["employee_id"] and s["date"] == ctx["date"]:
            client.delete(f"/shifts/{s['id']}", headers=headers)


def test_cancel_keeps_the_shift(client, admin_headers, ctx):
    try:
        shift = _assign(client, admin_headers, ctx).json()
        response = client.post(f"/shifts/{shift['id']}/cancel", headers=admin_headers)
        assert response.status_code == 200
        assert response.json()["status"] == "cancelled"

        # Still listed — the whole point of cancelling rather than deleting.
        listed = client.get("/shifts", headers=admin_headers).json()
        assert any(s["id"] == shift["id"] for s in listed)
    finally:
        _cleanup(client, admin_headers, ctx)


def test_cancel_preserves_generated_alerts(client, admin_headers, ctx):
    try:
        shift = _assign(client, admin_headers, ctx, alerts=2).json()
        assert shift["alertCount"] == 2

        client.post(f"/shifts/{shift['id']}/cancel", headers=admin_headers)

        alerts = [a for a in client.get("/alerts", headers=admin_headers).json()
                  if a["shiftId"] == shift["id"]]
        assert len(alerts) == 2, "the alerts are the evidence; they must survive"
        # ...but they stop nagging the employee.
        assert all(a["status"] == "missed" for a in alerts)
    finally:
        _cleanup(client, admin_headers, ctx)


def test_cancelled_shift_frees_the_slot(client, admin_headers, ctx):
    """A cancelled shift must not block reassigning that time."""
    try:
        first = _assign(client, admin_headers, ctx).json()
        # Same slot is refused while the shift stands.
        assert _assign(client, admin_headers, ctx).status_code == 409

        client.post(f"/shifts/{first['id']}/cancel", headers=admin_headers)
        assert _assign(client, admin_headers, ctx).status_code == 201
    finally:
        _cleanup(client, admin_headers, ctx)


def test_cancelling_twice_is_rejected(client, admin_headers, ctx):
    try:
        shift = _assign(client, admin_headers, ctx).json()
        assert client.post(f"/shifts/{shift['id']}/cancel", headers=admin_headers).status_code == 200
        second = client.post(f"/shifts/{shift['id']}/cancel", headers=admin_headers)
        assert second.status_code == 409
    finally:
        _cleanup(client, admin_headers, ctx)


def test_cancelled_status_survives_its_start_time(client, admin_headers, ctx):
    """Status is derived from the clock, so cancelled has to be terminal or the
    shift would silently become 'active' when its window arrived."""
    today = dict(ctx, date=dt.date.today().isoformat())
    try:
        shift = _assign(client, admin_headers, today, start="00:01", end="23:59").json()
        client.post(f"/shifts/{shift['id']}/cancel", headers=admin_headers)
        again = client.get(f"/shifts/{shift['id']}", headers=admin_headers).json()
        assert again["status"] == "cancelled"
    finally:
        _cleanup(client, admin_headers, today)


def test_employee_cannot_cancel(client, employee_headers, admin_headers, ctx):
    try:
        shift = _assign(client, admin_headers, ctx).json()
        response = client.post(f"/shifts/{shift['id']}/cancel", headers=employee_headers)
        assert response.status_code == 403
    finally:
        _cleanup(client, admin_headers, ctx)
