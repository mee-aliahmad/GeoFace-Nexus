"""A pending alert past its deadline is missed.

Nothing runs on a timer in this project, so the stored column says PENDING
forever. A two-day-old unanswered alert was still reported as awaiting a
response, and every count built on the column was wrong with it.
"""

import datetime as dt

from app.models.enums import AlertStatus
from app.services.alert_status import effective_alert_status

NOW = dt.datetime(2026, 8, 11, 12, 0, tzinfo=dt.timezone.utc)


def _at(minutes: int) -> dt.datetime:
    return NOW + dt.timedelta(minutes=minutes)


def test_pending_before_the_deadline_stays_pending():
    assert effective_alert_status(
        AlertStatus.PENDING, response_deadline=_at(5), response_time=None, now=NOW
    ) == AlertStatus.PENDING


def test_pending_after_the_deadline_becomes_missed():
    assert effective_alert_status(
        AlertStatus.PENDING, response_deadline=_at(-1), response_time=None, now=NOW
    ) == AlertStatus.MISSED


def test_the_deadline_itself_is_not_yet_missed():
    """Strictly after, so an alert answered on the exact second still counts."""
    assert effective_alert_status(
        AlertStatus.PENDING, response_deadline=NOW, response_time=None, now=NOW
    ) == AlertStatus.PENDING


def test_an_alert_with_no_deadline_is_never_missed():
    assert effective_alert_status(
        AlertStatus.PENDING, response_deadline=None, response_time=None, now=NOW
    ) == AlertStatus.PENDING


def test_a_recorded_response_is_left_alone():
    assert effective_alert_status(
        AlertStatus.PENDING, response_deadline=_at(-60), response_time=_at(-70), now=NOW
    ) == AlertStatus.PENDING


def test_decided_statuses_are_never_overruled_by_the_clock():
    """VERIFIED and FAILED are verdicts someone reached; the clock does not
    reopen them just because the deadline has since passed."""
    for decided in (AlertStatus.VERIFIED, AlertStatus.FAILED, AlertStatus.MISSED):
        assert effective_alert_status(
            decided, response_deadline=_at(-60), response_time=None, now=NOW
        ) == decided


def test_the_api_reports_overdue_alerts_as_missed(client, employee_headers):
    """No alert may be returned as pending once its deadline has passed."""
    now = dt.datetime.now(dt.timezone.utc)
    for alert in client.get("/alerts", headers=employee_headers).json():
        if alert["status"] != "pending" or not alert.get("responseDeadline"):
            continue
        deadline = dt.datetime.fromisoformat(alert["responseDeadline"])
        if deadline.tzinfo is None:
            deadline = deadline.replace(tzinfo=dt.timezone.utc)
        assert deadline > now, f"{alert['alertCode']} is pending but overdue"
