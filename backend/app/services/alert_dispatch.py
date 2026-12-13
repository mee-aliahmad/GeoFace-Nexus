"""When a session alert becomes visible to the employee, and how they hear about it.

A session alert exists to catch someone who is not where they should be. Listing
it before it fires defeats that entirely — the employee can see the next check
coming and be back on site in time for it. So a scheduled alert stays hidden
from them until its moment arrives, and arrives as a notification.

There is no scheduler in this project, so dispatch happens lazily: whenever the
employee's app asks for their alerts or notifications, anything that has come
due since the last look is notified then. The notification row itself is the
record of dispatch (`related_entity_id`), so this is idempotent and needs no
extra column.

Admins are unaffected. They schedule the alerts and must see the whole plan.
"""

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.enums import AlertStatus, NotificationCategory, NotificationPriority
from app.models.operations import Alert, Notification

RELATED_TYPE = "alert"


def is_visible_to_employee(alert: Alert, now: datetime | None = None) -> bool:
    """False while a pending alert is still in the future.

    Anything already decided (verified, failed, missed) stays visible — that is
    the employee's own history and hiding it would be dishonest. An alert with
    no scheduled time is a manual one, which is due the moment it is sent.
    """
    if alert.alert_status != AlertStatus.PENDING:
        return True
    if alert.scheduled_time is None:
        return True
    return alert.scheduled_time <= (now or datetime.now(timezone.utc))


def dispatch_due_alerts(db: Session, employee_id) -> int:
    """Notify the employee about alerts that have come due. Returns how many.

    Only alerts still inside their response window produce a notification:
    telling someone to "verify your presence now" for a deadline that expired
    hours ago would be an instruction they cannot act on. Expired ones are
    already visible in the alerts list, marked missed.
    """
    now = datetime.now(timezone.utc)

    due = db.scalars(
        select(Alert).where(
            Alert.employee_id == employee_id,
            Alert.alert_status == AlertStatus.PENDING,
            Alert.scheduled_time.is_not(None),
            Alert.scheduled_time <= now,
        )
    ).all()
    actionable = [
        alert for alert in due
        if alert.response_deadline is None or alert.response_deadline >= now
    ]
    if not actionable:
        return 0

    # One query rather than one per alert: this runs on every poll.
    already_sent = set(
        db.scalars(
            select(Notification.related_entity_id).where(
                Notification.related_entity_type == RELATED_TYPE,
                Notification.related_entity_id.in_([a.alert_id for a in actionable]),
            )
        ).all()
    )

    created = 0
    for alert in actionable:
        if alert.alert_id in already_sent:
            continue
        db.add(
            Notification(
                user_id=employee_id,
                title="Session alert",
                message=alert.message or "Verify your presence now.",
                notification_type=NotificationCategory.ALERT,
                # These expire in minutes; they are the one thing that should
                # interrupt whatever the employee is doing.
                priority=NotificationPriority.HIGH,
                related_entity_id=alert.alert_id,
                related_entity_type=RELATED_TYPE,
            )
        )
        created += 1

    if created:
        db.commit()
    return created
