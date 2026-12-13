"""Alerts stay hidden from the employee until they fire, then notify.

A session alert exists to catch someone who is not on site. Listing it in
advance defeats that: the employee can see the next check coming and simply be
back in time for it.
"""

import datetime as dt
import uuid

from app.models.enums import AlertStatus
from app.services.alert_dispatch import is_visible_to_employee

NOW = dt.datetime(2026, 8, 11, 12, 0, tzinfo=dt.timezone.utc)


class _FakeAlert:
    """Only the three fields the visibility rule reads."""

    def __init__(self, status, scheduled_offset_min=None):
        self.alert_status = status
        self.scheduled_time = (
            None if scheduled_offset_min is None
            else NOW + dt.timedelta(minutes=scheduled_offset_min)
        )


def test_a_future_pending_alert_is_hidden():
    assert is_visible_to_employee(_FakeAlert(AlertStatus.PENDING, 30), NOW) is False


def test_a_due_pending_alert_is_visible():
    assert is_visible_to_employee(_FakeAlert(AlertStatus.PENDING, -1), NOW) is True


def test_an_alert_due_this_instant_is_visible():
    assert is_visible_to_employee(_FakeAlert(AlertStatus.PENDING, 0), NOW) is True


def test_a_manual_alert_with_no_schedule_is_visible():
    assert is_visible_to_employee(_FakeAlert(AlertStatus.PENDING, None), NOW) is True


def test_decided_alerts_stay_visible_even_if_scheduled_ahead():
    """Their own history: hiding a missed or verified alert would be dishonest."""
    for status in (AlertStatus.VERIFIED, AlertStatus.FAILED, AlertStatus.MISSED):
        assert is_visible_to_employee(_FakeAlert(status, 30), NOW) is True


def _schedule_alert(client, admin_headers, employee_headers, head_office_id, minutes: int):
    """Schedule an alert `minutes` from now for the signed-in employee."""
    me = client.get("/auth/me", headers=employee_headers).json()
    now = dt.datetime.now(dt.timezone.utc)
    scheduled = now + dt.timedelta(minutes=minutes)
    response = client.post(
        "/alerts",
        headers=admin_headers,
        json={
            "employeeId": me["id"],
            "siteId": head_office_id,
            "alertType": "session",
            "message": "Verify your presence",
            "scheduledTime": scheduled.isoformat(),
            "responseDeadline": (scheduled + dt.timedelta(minutes=10)).isoformat(),
        },
    )
    assert response.status_code == 201, response.text
    return response.json()["id"]


def test_a_future_alert_is_withheld_from_the_employee(
    client, admin_headers, employee_headers, head_office_id
):
    alert_id = _schedule_alert(client, admin_headers, employee_headers, head_office_id, 60)

    visible = {a["id"] for a in client.get("/alerts", headers=employee_headers).json()}
    assert alert_id not in visible

    # The admin scheduled it and must still see the whole plan.
    admin_visible = {a["id"] for a in client.get("/alerts", headers=admin_headers).json()}
    assert alert_id in admin_visible


def test_a_due_alert_reaches_the_employee_with_a_notification(
    client, admin_headers, employee_headers, head_office_id
):
    alert_id = _schedule_alert(client, admin_headers, employee_headers, head_office_id, -1)

    visible = {a["id"] for a in client.get("/alerts", headers=employee_headers).json()}
    assert alert_id in visible

    notifications = client.get("/notifications", headers=employee_headers).json()
    linked = [n for n in notifications if n.get("relatedEntityId") == alert_id]
    assert linked, "a due alert must announce itself"
    assert linked[0]["relatedEntityType"] == "alert"
    # These expire in minutes; they should interrupt.
    assert linked[0]["priority"] == "high"


def test_dispatch_does_not_duplicate_notifications(
    client, admin_headers, employee_headers, head_office_id
):
    """Dispatch runs on every poll, so it has to be idempotent."""
    alert_id = _schedule_alert(client, admin_headers, employee_headers, head_office_id, -1)

    for _ in range(3):
        client.get("/alerts", headers=employee_headers)
        client.get("/notifications", headers=employee_headers)

    notifications = client.get("/notifications", headers=employee_headers).json()
    linked = [n for n in notifications if n.get("relatedEntityId") == alert_id]
    assert len(linked) == 1, f"{len(linked)} notifications for one alert"


def test_an_expired_alert_does_not_ask_for_a_response(
    client, admin_headers, employee_headers, head_office_id
):
    """Telling someone to verify now, for a deadline that passed hours ago, is
    an instruction they cannot act on. It is already listed as missed."""
    me = client.get("/auth/me", headers=employee_headers).json()
    now = dt.datetime.now(dt.timezone.utc)
    scheduled = now - dt.timedelta(hours=3)
    created = client.post(
        "/alerts",
        headers=admin_headers,
        json={
            "employeeId": me["id"],
            "siteId": head_office_id,
            "alertType": "session",
            "scheduledTime": scheduled.isoformat(),
            "responseDeadline": (scheduled + dt.timedelta(minutes=10)).isoformat(),
        },
    )
    alert_id = created.json()["id"]

    listed = {a["id"]: a for a in client.get("/alerts", headers=employee_headers).json()}
    assert listed[alert_id]["status"] == "missed"

    notifications = client.get("/notifications", headers=employee_headers).json()
    assert not [n for n in notifications if n.get("relatedEntityId") == alert_id]


def test_creating_an_alert_does_not_notify_immediately(
    client, admin_headers, employee_headers, head_office_id
):
    """Announcing a check scheduled hours ahead is what makes it worthless."""
    alert_id = _schedule_alert(client, admin_headers, employee_headers, head_office_id, 120)
    notifications = client.get("/notifications", headers=employee_headers).json()
    assert not [n for n in notifications if n.get("relatedEntityId") == alert_id]


def test_an_unknown_employee_id_is_rejected(client, admin_headers):
    response = client.post(
        "/alerts", headers=admin_headers,
        json={"employeeId": str(uuid.uuid4()), "alertType": "session"},
    )
    assert response.status_code == 400
