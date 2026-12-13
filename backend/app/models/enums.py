"""Postgres ENUM types.

Values mirror src/constants/enums.ts and src/types/index.ts EXACTLY — the API
serialises these straight to the frontend, so any drift breaks the UI.

NOTE ON values_callable: by default SQLAlchemy persists Python enum *names*
("EMPLOYEE"), not values ("employee"). values_callable forces the value, which
is what the frontend expects. Do not remove it.

Backend-only types (no TS counterpart) are marked as such. Fields the doc names
but gives no value set for (alert_type, report_type, risk_status) are plain
VARCHAR rather than invented enums — an enum is expensive to change later.
"""

import enum

import sqlalchemy as sa

_use_values = lambda enum_cls: [member.value for member in enum_cls]  # noqa: E731


# ─── Identity / location / scheduling (migration 519aab0640fd) ──────────


class Role(str, enum.Enum):
    """Mirrors UserRole in src/types/index.ts."""

    EMPLOYEE = "employee"
    ADMIN = "admin"


class Status(str, enum.Enum):
    """Mirrors AccountStatus and SiteStatus in src/constants/enums.ts.

    Those are two separate types on the frontend but carry identical values,
    so one Postgres type backs user, employee_profile and site.
    """

    ACTIVE = "active"
    INACTIVE = "inactive"


class ShiftStatus(str, enum.Enum):
    """Mirrors ShiftStatus in src/constants/enums.ts."""

    ACTIVE = "active"
    UPCOMING = "upcoming"
    COMPLETED = "completed"
    MISSED = "missed"
    # Called off by an admin. Shifts are cancelled rather than deleted so their
    # alerts, attendance and audit entries remain as evidence.
    CANCELLED = "cancelled"


# ─── Attendance & verification ─────────────────────────────────────────


class MarkType(str, enum.Enum):
    """Backend-only. Doc §5.2 names attendance.mark_type but §5.4 defines no
    value set; these are the two marks the check-in UI produces."""

    CHECK_IN = "check-in"
    CHECK_OUT = "check-out"


class AttendanceStatus(str, enum.Enum):
    """Mirrors AttendanceStatus in src/constants/enums.ts."""

    PRESENT = "present"
    ABSENT = "absent"
    LATE = "late"
    ON_LEAVE = "on-leave"
    # Checked in and out — the shift is finished.
    COMPLETED = "completed"
    # Marked, but a verification check did not pass.
    FAILED = "failed"


class VerificationStatus(str, enum.Enum):
    """Mirrors VerificationStatus in src/constants/enums.ts."""

    PENDING = "pending"
    PROCESSING = "processing"
    VERIFIED = "verified"
    FAILED = "failed"


# ─── Operations ────────────────────────────────────────────────────────


class AlertStatus(str, enum.Enum):
    """Mirrors AlertStatus in src/constants/enums.ts."""

    PENDING = "pending"
    VERIFIED = "verified"
    MISSED = "missed"
    FAILED = "failed"


class LeaveStatus(str, enum.Enum):
    """Mirrors LeaveStatus in src/constants/enums.ts."""

    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


class LeaveType(str, enum.Enum):
    """Mirrors LeaveType in src/constants/enums.ts."""

    SICK = "sick"
    PERSONAL = "personal"
    EMERGENCY = "emergency"
    OTHER = "other"


class IncidentStatus(str, enum.Enum):
    """Mirrors IncidentStatus in src/constants/enums.ts."""

    SUBMITTED = "submitted"
    UNDER_REVIEW = "under-review"
    RESOLVED = "resolved"


class IncidentSeverity(str, enum.Enum):
    """Mirrors IncidentSeverity in src/constants/enums.ts."""

    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class NotificationCategory(str, enum.Enum):
    """Mirrors NotificationCategory in src/constants/enums.ts."""

    ATTENDANCE = "attendance"
    ALERT = "alert"
    LEAVE = "leave"
    INCIDENT = "incident"
    SHIFT = "shift"
    SYSTEM = "system"


class NotificationPriority(str, enum.Enum):
    """Mirrors NotificationPriority in src/constants/enums.ts."""

    LOW = "low"
    NORMAL = "normal"
    HIGH = "high"
    URGENT = "urgent"


class AuditAction(str, enum.Enum):
    """Mirrors AuditAction in src/constants/enums.ts."""

    SHIFT_ASSIGNED = "shift-assigned"
    LEAVE_APPROVED = "leave-approved"
    LEAVE_REJECTED = "leave-rejected"
    EMPLOYEE_UPDATED = "employee-updated"
    EMPLOYEE_CREATED = "employee-created"
    INCIDENT_RESOLVED = "incident-resolved"
    SITE_UPDATED = "site-updated"
    SITE_CREATED = "site-created"
    ALERT_SENT = "alert-sent"
    LIVENESS_FAILED = "liveness-failed"
    FACE_ENROLLED = "face-enrolled"


# Single shared instances — reused across tables so Postgres gets one type each.
role_enum = sa.Enum(Role, name="role_enum", values_callable=_use_values)
status_enum = sa.Enum(Status, name="status_enum", values_callable=_use_values)
shift_status_enum = sa.Enum(ShiftStatus, name="shift_status_enum", values_callable=_use_values)

mark_type_enum = sa.Enum(MarkType, name="mark_type_enum", values_callable=_use_values)
attendance_status_enum = sa.Enum(
    AttendanceStatus, name="attendance_status_enum", values_callable=_use_values
)
verification_status_enum = sa.Enum(
    VerificationStatus, name="verification_status_enum", values_callable=_use_values
)

alert_status_enum = sa.Enum(AlertStatus, name="alert_status_enum", values_callable=_use_values)
leave_status_enum = sa.Enum(LeaveStatus, name="leave_status_enum", values_callable=_use_values)
leave_type_enum = sa.Enum(LeaveType, name="leave_type_enum", values_callable=_use_values)
incident_status_enum = sa.Enum(
    IncidentStatus, name="incident_status_enum", values_callable=_use_values
)
incident_severity_enum = sa.Enum(
    IncidentSeverity, name="incident_severity_enum", values_callable=_use_values
)
notification_category_enum = sa.Enum(
    NotificationCategory, name="notification_category_enum", values_callable=_use_values
)
notification_priority_enum = sa.Enum(
    NotificationPriority, name="notification_priority_enum", values_callable=_use_values
)
audit_action_enum = sa.Enum(AuditAction, name="audit_action_enum", values_callable=_use_values)
