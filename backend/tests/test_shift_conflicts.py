"""Double-booking guard.

Assigning two overlapping shifts to one employee used to succeed silently,
producing a roster where somebody is in two places at once.
"""

import datetime as dt

import pytest


@pytest.fixture
def ctx(client, admin_headers):
    employees = client.get("/employees", headers=admin_headers).json()
    sites = client.get("/sites", headers=admin_headers).json()
    # A supervisor: they carry no seeded shifts, so these tests start clean.
    employee = next(e for e in employees if e["employeeCode"].startswith("SUP"))
    return {"employee_id": employee["id"], "site_id": sites[0]["id"],
            "date": (dt.date.today() + dt.timedelta(days=90)).isoformat()}


def _assign(client, headers, ctx, start, end):
    return client.post("/shifts/assign", headers=headers, json={
        "employeeId": ctx["employee_id"], "siteId": ctx["site_id"],
        "date": ctx["date"], "startTime": start, "endTime": end, "status": "upcoming",
    })


def _cleanup(client, headers, ctx):
    for s in client.get("/shifts", headers=headers).json():
        if s["employeeId"] == ctx["employee_id"] and s["date"] == ctx["date"]:
            client.delete(f"/shifts/{s['id']}", headers=headers)


def test_identical_start_time_is_rejected(client, admin_headers, ctx):
    """The reported case: same employee, same date, same start time."""
    try:
        assert _assign(client, admin_headers, ctx, "08:00", "16:00").status_code == 201
        second = _assign(client, admin_headers, ctx, "08:00", "16:00")
        assert second.status_code == 409
        assert "already has a shift" in second.json()["detail"]
    finally:
        _cleanup(client, admin_headers, ctx)


def test_partial_overlap_is_rejected(client, admin_headers, ctx):
    try:
        assert _assign(client, admin_headers, ctx, "08:00", "16:00").status_code == 201
        # Starts before the first ends.
        assert _assign(client, admin_headers, ctx, "15:00", "23:00").status_code == 409
    finally:
        _cleanup(client, admin_headers, ctx)


def test_shift_fully_inside_another_is_rejected(client, admin_headers, ctx):
    try:
        assert _assign(client, admin_headers, ctx, "08:00", "20:00").status_code == 201
        assert _assign(client, admin_headers, ctx, "10:00", "12:00").status_code == 409
    finally:
        _cleanup(client, admin_headers, ctx)


def test_back_to_back_shifts_are_allowed(client, admin_headers, ctx):
    """Ending exactly when the next begins is not an overlap."""
    try:
        assert _assign(client, admin_headers, ctx, "08:00", "16:00").status_code == 201
        assert _assign(client, admin_headers, ctx, "16:00", "23:00").status_code == 201
    finally:
        _cleanup(client, admin_headers, ctx)


def test_overnight_shift_blocks_the_next_morning(client, admin_headers, ctx):
    """22:00-06:00 on day D runs into D+1, so an 05:00 start on D+1 collides.
    The check therefore has to span dates, not just compare times of day."""
    next_day = dict(ctx, date=(dt.date.fromisoformat(ctx["date"]) + dt.timedelta(days=1)).isoformat())
    try:
        assert _assign(client, admin_headers, ctx, "22:00", "06:00").status_code == 201
        assert _assign(client, admin_headers, next_day, "05:00", "09:00").status_code == 409
        # ...but the same morning on day D is untouched by that night shift.
        assert _assign(client, admin_headers, ctx, "05:00", "09:00").status_code == 201
    finally:
        _cleanup(client, admin_headers, ctx)
        _cleanup(client, admin_headers, next_day)


def test_same_times_on_a_different_date_are_fine(client, admin_headers, ctx):
    other = dict(ctx, date=(dt.date.today() + dt.timedelta(days=91)).isoformat())
    try:
        assert _assign(client, admin_headers, ctx, "08:00", "16:00").status_code == 201
        assert _assign(client, admin_headers, other, "08:00", "16:00").status_code == 201
    finally:
        _cleanup(client, admin_headers, ctx)
        _cleanup(client, admin_headers, other)
