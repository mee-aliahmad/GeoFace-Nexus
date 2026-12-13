"""Alert status derived from the clock.

An alert is stored PENDING when it is created and only written back on a
response or a shift cancellation. Nothing runs on a timer, so an unanswered
alert stayed "pending" forever — a two-day-old one still showed as awaiting a
response, and every count that trusted the stored value was wrong with it.

Derived at read time rather than swept by a background job, matching how
`shift_status.effective_status` handles the same problem for shifts. There is
no scheduler in this project, and adding one to keep a column honest would be a
lot of moving parts to compute something the deadline already tells us.
"""

from datetime import datetime, timezone

from app.models.enums import AlertStatus


def effective_alert_status(
    stored: AlertStatus,
    response_deadline: datetime | None,
    response_time: datetime | None,
    now: datetime | None = None,
) -> AlertStatus:
    """MISSED once a pending alert's deadline passes unanswered.

    Only PENDING is reinterpreted. VERIFIED, FAILED and an already-recorded
    MISSED are decisions someone made, and the clock does not overrule them.
    """
    if stored != AlertStatus.PENDING:
        return stored
    # Answered but somehow still pending: leave it alone rather than guess.
    if response_time is not None:
        return stored
    # No deadline means nothing to be late for.
    if response_deadline is None:
        return stored

    current = now or datetime.now(timezone.utc)
    return AlertStatus.MISSED if current > response_deadline else stored
