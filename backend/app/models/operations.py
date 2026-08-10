"""Operations cluster — doc §5.3.

Several columns here are additions beyond the doc's field lists, added because
the fixed UI renders them and doc §5.5 forbids changing the UI. Each is marked
"UI:" with the src/types/index.ts field it backs.
"""

import uuid
from datetime import date, datetime

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import (
    AlertStatus,
    AuditAction,
    IncidentSeverity,
    IncidentStatus,
    LeaveStatus,
    LeaveType,
    NotificationCategory,
    NotificationPriority,
    alert_status_enum,
    audit_action_enum,
    incident_severity_enum,
    incident_status_enum,
    leave_status_enum,
    leave_type_enum,
    notification_category_enum,
    notification_priority_enum,
)


def _pk() -> Mapped[uuid.UUID]:
    return mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=sa.text("gen_random_uuid()"),
    )


class Alert(Base):
    __tablename__ = "alert"

    alert_id: Mapped[uuid.UUID] = _pk()
    # Human-readable code ("AL001"), shown in the admin table.
    alert_code: Mapped[str] = mapped_column(sa.String(16), nullable=False, unique=True)
    employee_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("user.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    attendance_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("attendance.attendance_id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    # UI: Alert.siteId / Alert.shiftId — the alerts list groups by site and shift.
    site_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), sa.ForeignKey("site.site_id", ondelete="SET NULL"), nullable=True
    )
    shift_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), sa.ForeignKey("shift.shift_id", ondelete="SET NULL"), nullable=True
    )
    # Plain VARCHAR: doc names alert_type but defines no value set.
    alert_type: Mapped[str | None] = mapped_column(sa.String(64), nullable=True)
    message: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    alert_time: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
    )
    # UI: Alert.scheduledTime / Alert.responseDeadline — the countdown timer.
    scheduled_time: Mapped[datetime | None] = mapped_column(
        sa.DateTime(timezone=True), nullable=True
    )
    response_deadline: Mapped[datetime | None] = mapped_column(
        sa.DateTime(timezone=True), nullable=True
    )
    # When the employee actually answered. NULL until they do.
    response_time: Mapped[datetime | None] = mapped_column(
        sa.DateTime(timezone=True), nullable=True
    )
    # Per-check outcomes, tri-state on purpose:
    #   NULL  = not attempted (the admin table renders "—")
    #   True  = passed
    #   False = failed, e.g. "Face Not Matched" while location still passed
    # A single overall status could not express that combination.
    location_verified: Mapped[bool | None] = mapped_column(sa.Boolean, nullable=True)
    face_verified: Mapped[bool | None] = mapped_column(sa.Boolean, nullable=True)
    liveness_verified: Mapped[bool | None] = mapped_column(sa.Boolean, nullable=True)
    alert_status: Mapped[AlertStatus] = mapped_column(
        alert_status_enum, nullable=False, default=AlertStatus.PENDING
    )

    responses: Mapped[list["AlertResponse"]] = relationship(
        back_populates="alert", cascade="all, delete-orphan"
    )


class AlertResponse(Base):
    __tablename__ = "alert_response"

    response_id: Mapped[uuid.UUID] = _pk()
    alert_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("alert.alert_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    employee_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), sa.ForeignKey("user.user_id", ondelete="CASCADE"), nullable=False
    )
    response_time: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
    )
    response_message: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    response_status: Mapped[AlertStatus] = mapped_column(alert_status_enum, nullable=False)
    # Storage key for the frame captured answering the alert, served through
    # GET /alerts/{id}/evidence so the role check still applies. NULL when the
    # frame could not be stored — the response still counts, it just has no photo.
    image_url: Mapped[str | None] = mapped_column(sa.String(1024), nullable=True)
    match_score: Mapped[float | None] = mapped_column(sa.Float, nullable=True)

    alert: Mapped["Alert"] = relationship(back_populates="responses")


class LeaveRequest(Base):
    __tablename__ = "leave_request"

    leave_id: Mapped[uuid.UUID] = _pk()
    employee_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("user.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    # UI: LeaveRequest.shiftId — optional link to the shift being covered.
    shift_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), sa.ForeignKey("shift.shift_id", ondelete="SET NULL"), nullable=True
    )
    leave_type: Mapped[LeaveType] = mapped_column(leave_type_enum, nullable=False)
    # The UI sends a single leaveDate; the API maps it onto start_date == end_date.
    start_date: Mapped[date] = mapped_column(sa.Date, nullable=False)
    end_date: Mapped[date] = mapped_column(sa.Date, nullable=False)
    reason: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    leave_status: Mapped[LeaveStatus] = mapped_column(
        leave_status_enum, nullable=False, default=LeaveStatus.PENDING
    )
    # UI: LeaveRequest.adminRemarks — shown on the approve/reject screen.
    admin_remarks: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    submitted_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
    )
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), sa.ForeignKey("user.user_id", ondelete="SET NULL"), nullable=True
    )

    employee: Mapped["User"] = relationship(foreign_keys=[employee_id])
    reviewer: Mapped["User | None"] = relationship(foreign_keys=[reviewed_by])


class IncidentReport(Base):
    __tablename__ = "incident_report"

    incident_id: Mapped[uuid.UUID] = _pk()
    # Human-readable code ("INC001"), shown in the admin table.
    incident_code: Mapped[str] = mapped_column(sa.String(16), nullable=False, unique=True)
    employee_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("user.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    site_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), sa.ForeignKey("site.site_id", ondelete="SET NULL"), nullable=True
    )
    title: Mapped[str] = mapped_column(sa.String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    # UI: Incident.severity — drives the severity badge colour.
    severity: Mapped[IncidentSeverity] = mapped_column(
        incident_severity_enum, nullable=False, default=IncidentSeverity.LOW
    )
    incident_time: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
    )
    location: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    report_status: Mapped[IncidentStatus] = mapped_column(
        incident_status_enum, nullable=False, default=IncidentStatus.SUBMITTED
    )
    # UI: Incident.hasPhoto / Incident.adminRemarks
    has_photo: Mapped[bool] = mapped_column(sa.Boolean, nullable=False, default=False)
    admin_remarks: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), sa.ForeignKey("user.user_id", ondelete="SET NULL"), nullable=True
    )

    employee: Mapped["User"] = relationship(foreign_keys=[employee_id])
    reviewer: Mapped["User | None"] = relationship(foreign_keys=[reviewed_by])


class Report(Base):
    __tablename__ = "report"

    report_id: Mapped[uuid.UUID] = _pk()
    generated_by: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("user.user_id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    # Plain VARCHAR: doc names report_type but defines no value set.
    report_type: Mapped[str] = mapped_column(sa.String(64), nullable=False)
    start_date: Mapped[date | None] = mapped_column(sa.Date, nullable=True)
    end_date: Mapped[date | None] = mapped_column(sa.Date, nullable=True)
    generated_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
    )
    report_file_url: Mapped[str | None] = mapped_column(sa.String(1024), nullable=True)


class Notification(Base):
    __tablename__ = "notification"

    notification_id: Mapped[uuid.UUID] = _pk()
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("user.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    # UI: Notification.title — the feed renders title and description separately;
    # the doc only had `message`, which maps to description.
    title: Mapped[str] = mapped_column(sa.String(255), nullable=False)
    message: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    notification_type: Mapped[NotificationCategory] = mapped_column(
        notification_category_enum, nullable=False
    )
    # UI: Notification.priority — drives the urgency styling.
    priority: Mapped[NotificationPriority] = mapped_column(
        notification_priority_enum, nullable=False, default=NotificationPriority.NORMAL
    )
    sent_time: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
    )
    read_status: Mapped[bool] = mapped_column(sa.Boolean, nullable=False, default=False)
    # UI: Notification.relatedEntityId / relatedEntityType — deep-links the feed item.
    related_entity_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    related_entity_type: Mapped[str | None] = mapped_column(sa.String(64), nullable=True)


class AuditLog(Base):
    """Append-only. Doc §9 calls for a tamper-evident server-side trail."""

    __tablename__ = "audit_log"

    log_id: Mapped[uuid.UUID] = _pk()
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("user.user_id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    action: Mapped[AuditAction] = mapped_column(audit_action_enum, nullable=False, index=True)
    module_name: Mapped[str | None] = mapped_column(sa.String(64), nullable=True)
    description: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    # UI: AuditLogEntry.targetEntity / targetEntityType — the log table's
    # "target" column; module_name alone could not populate it.
    target_entity: Mapped[str | None] = mapped_column(sa.String(255), nullable=True)
    target_entity_type: Mapped[str | None] = mapped_column(sa.String(64), nullable=True)
    timestamp: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now(), index=True
    )

    user: Mapped["User | None"] = relationship()
