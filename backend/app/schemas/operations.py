"""Alerts, leave, incidents, notifications, audit, reports.

Field names mirror src/types/index.ts: Alert, LeaveRequest, Incident,
Notification, AuditLogEntry.
"""

import uuid
from datetime import date as date_type
from datetime import datetime

from pydantic import Field

from app.models.enums import (
    AlertStatus,
    AuditAction,
    IncidentSeverity,
    IncidentStatus,
    LeaveStatus,
    LeaveType,
    NotificationCategory,
    NotificationPriority,
    Role,
)
from app.schemas.base import APIModel


# ─── Alerts ────────────────────────────────────────────────────────────
class AlertOut(APIModel):
    id: uuid.UUID
    # Human-readable code shown in the admin table.
    alert_code: str | None = None
    employee_id: uuid.UUID
    employee_name: str | None = None
    employee_code: str | None = None
    # Joined for the detail screen's Employee card.
    designation: str | None = None
    phone: str | None = None
    site_id: uuid.UUID | None = None
    site_name: str | None = None
    # Joined for the detail screen's Site card.
    site_address: str | None = None
    site_radius: int | None = None
    site_latitude: float | None = None
    site_longitude: float | None = None
    shift_id: uuid.UUID | None = None
    shift_code: str | None = None
    # alert.message — rendered as the Notes panel.
    message: str | None = None
    scheduled_time: datetime | None = None
    response_deadline: datetime | None = None
    response_time: datetime | None = None
    status: AlertStatus
    # Tri-state: None renders "—" (never attempted), True/False pass/fail.
    location_verified: bool | None = None
    face_verified: bool | None = None
    liveness_verified: bool | None = None
    date: date_type | None = None
    # Only on the response to POST /alerts/{id}/respond: why it failed.
    failure_reason: str | None = None
    expected_steps: list[str] | None = None
    observed_sequence: list[str] | None = None


class AlertCreate(APIModel):
    employee_id: uuid.UUID
    site_id: uuid.UUID | None = None
    shift_id: uuid.UUID | None = None
    alert_type: str | None = "session"
    message: str | None = None
    scheduled_time: datetime | None = None
    response_deadline: datetime | None = None


# ─── Leave ─────────────────────────────────────────────────────────────
class LeaveOut(APIModel):
    id: uuid.UUID
    employee_id: uuid.UUID
    employee_name: str | None = None
    # The leave table shows the employee's code, not the UUID.
    employee_code: str | None = None
    designation: str | None = None
    shift_id: uuid.UUID | None = None
    # Resolved for the detail screen's "SH001 · 08:00-16:00" line.
    shift_code: str | None = None
    shift_time: str | None = None
    # Was declared but never populated, so it always came back null.
    site_name: str | None = None
    # The UI models a single day; start_date is the canonical value.
    leave_date: date_type
    end_date: date_type
    leave_type: LeaveType
    reason: str | None = None
    status: LeaveStatus
    admin_remarks: str | None = None
    submitted_at: datetime


class LeaveCreate(APIModel):
    leave_date: date_type
    end_date: date_type | None = None
    leave_type: LeaveType
    reason: str | None = Field(default=None, max_length=2000)
    shift_id: uuid.UUID | None = None


class LeaveReview(APIModel):
    status: LeaveStatus
    admin_remarks: str | None = None


# ─── Incidents ─────────────────────────────────────────────────────────
class IncidentOut(APIModel):
    id: uuid.UUID
    # Human-readable code shown in the admin table.
    incident_code: str | None = None
    title: str
    description: str | None = None
    employee_id: uuid.UUID
    employee_name: str | None = None
    # Joined for the detail screen's "Ahmed Raza (EMP001)" line.
    employee_code: str | None = None
    designation: str | None = None
    site_id: uuid.UUID | None = None
    site_name: str | None = None
    location: str | None = None
    severity: IncidentSeverity
    status: IncidentStatus
    date: date_type
    time: str
    admin_remarks: str | None = None
    has_photo: bool = False


class IncidentCreate(APIModel):
    title: str = Field(min_length=1, max_length=255)
    description: str | None = None
    site_id: uuid.UUID | None = None
    severity: IncidentSeverity = IncidentSeverity.LOW
    location: str | None = None
    has_photo: bool = False


class IncidentReview(APIModel):
    status: IncidentStatus
    admin_remarks: str | None = None


# ─── Notifications ─────────────────────────────────────────────────────
class NotificationOut(APIModel):
    id: uuid.UUID
    title: str
    # DB `message` -> UI `description`.
    description: str | None = None
    category: NotificationCategory
    priority: NotificationPriority
    read: bool
    timestamp: datetime
    related_entity_id: uuid.UUID | None = None
    related_entity_type: str | None = None


# ─── Audit ─────────────────────────────────────────────────────────────
class AuditOut(APIModel):
    id: uuid.UUID
    action: AuditAction
    actor: str | None = None
    actor_role: Role | None = None
    target_entity: str | None = None
    target_entity_type: str | None = None
    # DB `description` -> UI `details`.
    details: str | None = None
    timestamp: datetime


# ─── Admin dashboard ───────────────────────────────────────────────────
class AdminSummary(APIModel):
    total_employees: int
    active_employees: int
    total_sites: int
    shifts_today: int
    present_today: int
    absent_today: int
    pending_leaves: int
    open_incidents: int
    pending_alerts: int
    verification_failures_today: int
