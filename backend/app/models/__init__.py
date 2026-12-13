"""Model package.

Importing every model here means `from app.models import *` (and Alembic's
env.py) populates Base.metadata with all tables. Add new models to this list or
autogenerate will silently miss them.
"""

from app.models.attendance import (
    AntiTamperCheck,
    Attendance,
    AttendanceEvidence,
    FaceTemplate,
    FaceVerification,
    LivenessChallenge,
    LivenessCheck,
)
from app.models.enums import (
    AlertStatus,
    AttendanceStatus,
    AuditAction,
    IncidentSeverity,
    IncidentStatus,
    LeaveStatus,
    LeaveType,
    MarkType,
    NotificationCategory,
    NotificationPriority,
    Role,
    ShiftStatus,
    Status,
    VerificationStatus,
)
from app.models.operations import (
    Alert,
    AlertResponse,
    AuditLog,
    IncidentReport,
    LeaveRequest,
    Notification,
    Report,
)
from app.models.shift import Shift
from app.models.site import Site
from app.models.user import AdminProfile, EmployeeProfile, User

__all__ = [
    # enums
    "Role",
    "Status",
    "ShiftStatus",
    "MarkType",
    "AttendanceStatus",
    "VerificationStatus",
    "AlertStatus",
    "LeaveStatus",
    "LeaveType",
    "IncidentStatus",
    "IncidentSeverity",
    "NotificationCategory",
    "NotificationPriority",
    "AuditAction",
    # identity / location / scheduling
    "User",
    "AdminProfile",
    "EmployeeProfile",
    "Site",
    "Shift",
    # attendance & verification
    "Attendance",
    "FaceVerification",
    "LivenessChallenge",
    "LivenessCheck",
    "AntiTamperCheck",
    "AttendanceEvidence",
    "FaceTemplate",
    # operations
    "Alert",
    "AlertResponse",
    "LeaveRequest",
    "IncidentReport",
    "Report",
    "Notification",
    "AuditLog",
]
