"""Demo seed — reproduces src/data/*.ts against the real database.

Run:  python -m app.seed          (idempotent: skips if already seeded)
      python -m app.seed --reset  (wipes seeded data first)

Two deliberate departures from the mock files:

* Shift dates are anchored RELATIVE TO TODAY. src/data/shifts.ts hardcodes
  2026-06-18..22, which were "today" when it was written; against a live
  database those are just past dates and the dashboard's "today's shift" panel
  would render empty.
* src/data/sites.ts stores `supervisor` as free text ("Mr. Irfan (0300-1111111)").
  The schema has supervisor_id FK->user, so each supervisor is created as a real
  user and linked. The UI gets the same name back through the join.
"""

import argparse
import datetime as dt
import json
import sys

from sqlalchemy import delete, select

from app.core.crypto import encrypt_embedding
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models import (
    Alert,
    AdminProfile,
    Attendance,
    AuditLog,
    EmployeeProfile,
    FaceTemplate,
    IncidentReport,
    LeaveRequest,
    Notification,
    Shift,
    Site,
    User,
)
from app.models.attendance import AttendanceEvidence, FaceVerification, LivenessCheck
from app.models.operations import AlertResponse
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
from app.services.audit import record_audit
from app.services.face import get_face_engine
from app.services.placeholder import placeholder_capture
from app.services.storage import store_frame


def _seed_capture(seed: str, kind: str) -> str | None:
    """Store a generated placeholder under the `seed-` prefix.

    The prefix is load-bearing: app/api/routes/attendance.py keys
    `pictureSynthetic` off it so the UI can say these are not real photos.
    """
    return store_frame(placeholder_capture(seed), kind=f"seed-{kind}", content_type="image/png")

ADMIN_EMAIL = "admin@geofacenexus.com"
ADMIN_PASSWORD = "admin123"
EMPLOYEE_PASSWORD = "employee123"

# (code, name, address, lat, lng, radius, status, supervisor_name, supervisor_phone)
SITES = [
    ("S001", "City Bank HQ", "Mall Road, Lahore", 31.5204, 74.3587, 100, "active", "Irfan Sheikh", "0300-1111111"),
    ("S002", "Gulberg Mall", "Gulberg III, Lahore", 31.5012, 74.3428, 150, "active", "Asim Javed", "0301-2222222"),
    ("S003", "DHA Warehouse", "DHA Phase 6, Lahore", 31.4739, 74.4116, 200, "active", "Naveed Anwar", "0333-3333333"),
    ("S004", "Askari Tower", "Askari 11, Rawalpindi", 33.6844, 73.0479, 80, "active", "Tahir Iqbal", "0321-4444444"),
    ("S005", "Plaza Hotel", "Shahrah-e-Quaid, Karachi", 24.8607, 67.0011, 120, "inactive", "Saeed Akhtar", "0345-5555555"),
    ("S006", "Expo Center", "Johar Town, Lahore", 31.4629, 74.2688, 300, "active", "Amna Riaz", "0311-6666666"),
    ("S007", "Tech Park Office Complex", "Blue Area, Islamabad", 33.7294, 73.0931, 100, "active", "Usman Ghani", "0312-7777777"),
    ("S008", "Central Plaza Shopping Mall", "Fortress Stadium, Lahore", 31.5100, 74.3500, 100, "active", "Waqas Nadeem", "0323-8888888"),
]

# (code, name, email, phone, designation, department, site, face_enrolled, status, join_date)
EMPLOYEES = [
    ("EMP001", "Ali Rahman", "ali.rahman@geofacenexus.com", "0300-1234567", "Security Guard", "Security Operations", "S001", True, "active", "2024-01-15"),
    ("EMP002", "Ahmed Raza", "ahmed.raza@geofacenexus.com", "0301-2345678", "Security Guard", "Security Operations", "S001", True, "active", "2024-02-01"),
    ("EMP003", "Bilal Khan", "bilal.khan@geofacenexus.com", "0333-3456789", "Senior Guard", "Security Operations", "S002", True, "active", "2023-11-10"),
    ("EMP004", "Farrukh Ali", "farrukh.ali@geofacenexus.com", "0321-4567890", "Supervisor", "Field Operations", "S003", False, "active", "2023-08-20"),
    ("EMP005", "Zara Malik", "zara.malik@geofacenexus.com", "0345-5678901", "Field Officer", "Field Operations", "S004", True, "active", "2024-03-05"),
    ("EMP006", "Hassan Mir", "hassan.mir@geofacenexus.com", "0311-6789012", "Security Guard", "Security Operations", "S005", False, "inactive", "2023-06-15"),
    ("EMP007", "Sara Ahmed", "sara.ahmed@geofacenexus.com", "0312-7890123", "Site Supervisor", "Field Operations", "S006", True, "active", "2024-01-20"),
    ("EMP008", "Kamran Ali", "kamran.ali@geofacenexus.com", "0323-8901234", "Security Guard", "Security Operations", "S006", True, "active", "2024-04-10"),
    ("EMP009", "Nadia Hasan", "nadia.hasan@geofacenexus.com", "0334-9012345", "Field Officer", "Field Operations", "S003", False, "active", "2024-05-01"),
    ("EMP010", "Tariq Mehmood", "tariq.mehmood@geofacenexus.com", "0315-0123456", "Senior Guard", "Security Operations", "S002", True, "active", "2023-09-12"),
]

# (employee, site, day_offset, start, end, status, notes)
SHIFTS = [
    ("EMP001", "S008", 0, "08:00", "20:00", "active", "Main entrance duty"),
    ("EMP002", "S001", 0, "08:00", "16:00", "active", None),
    ("EMP003", "S002", 0, "09:00", "17:00", "active", None),
    ("EMP005", "S004", 0, "12:00", "20:00", "active", None),
    ("EMP007", "S006", 0, "08:00", "16:00", "active", None),
    ("EMP001", "S007", 1, "09:00", "18:00", "upcoming", None),
    ("EMP004", "S003", 1, "10:00", "18:00", "upcoming", None),
    ("EMP008", "S006", 1, "07:00", "15:00", "upcoming", None),
    ("EMP003", "S002", 1, "09:00", "17:00", "upcoming", None),
    ("EMP001", "S008", 2, "08:00", "20:00", "upcoming", None),
    ("EMP010", "S002", 2, "09:00", "17:00", "upcoming", None),
    ("EMP001", "S008", -1, "08:00", "20:00", "completed", None),
    ("EMP002", "S001", -1, "08:00", "16:00", "completed", None),
    ("EMP003", "S002", -1, "09:00", "17:00", "completed", None),
    ("EMP007", "S006", -1, "08:00", "16:00", "completed", None),
    ("EMP008", "S006", -1, "07:00", "15:00", "completed", None),
    ("EMP001", "S008", -2, "08:00", "20:00", "completed", None),
    ("EMP005", "S004", -2, "12:00", "20:00", "completed", None),
    ("EMP006", "S005", -1, "08:00", "16:00", "missed", None),
    ("EMP009", "S003", -2, "10:00", "18:00", "missed", None),
]


def _t(hhmm: str) -> dt.time:
    h, m = hhmm.split(":")
    return dt.time(int(h), int(m))


def wipe(db) -> None:
    """Delete in FK-safe order. Only touches tables this script populates."""
    for model in (
        AuditLog, Notification, Alert, IncidentReport, LeaveRequest,
        Attendance, FaceTemplate, Shift, EmployeeProfile, AdminProfile, Site, User,
    ):
        db.execute(delete(model))
    db.commit()


def seed(db) -> None:
    today = dt.date.today()
    engine = get_face_engine()

    admin = User(
        name="System Admin", email=ADMIN_EMAIL, password_hash=hash_password(ADMIN_PASSWORD),
        role=Role.ADMIN, status=Status.ACTIVE, phone_no="0300-0000000",
    )
    db.add(admin)
    db.flush()
    db.add(AdminProfile(admin_id=admin.user_id, designation="System Administrator",
                        department="IT"))

    # Supervisors first — sites reference them.
    supervisors: dict[str, User] = {}
    for idx, (code, *_rest) in enumerate(SITES, start=1):
        name, phone = _rest[6], _rest[7]
        sup = User(
            name=name, email=f"supervisor{idx}@geofacenexus.com",
            password_hash=hash_password(EMPLOYEE_PASSWORD), phone_no=phone,
            role=Role.EMPLOYEE, status=Status.ACTIVE,
        )
        db.add(sup)
        db.flush()
        db.add(EmployeeProfile(employee_id=sup.user_id, employee_code=f"SUP{idx:03d}",
                               designation="Site Supervisor", department="Field Operations",
                               joining_date=dt.date(2023, 1, 10), status=Status.ACTIVE))
        supervisors[code] = sup

    sites: dict[str, Site] = {}
    for code, name, address, lat, lng, radius, status, *_ in SITES:
        site = Site(
            site_code=code,
            site_name=name, address=address, latitude=lat, longitude=lng,
            geofence_radius_meters=radius, supervisor_id=supervisors[code].user_id,
            status=Status(status),
        )
        db.add(site)
        db.flush()
        sites[code] = site

    employees: dict[str, User] = {}
    for code, name, email, phone, desig, dept, site_code, enrolled, status, join in EMPLOYEES:
        user = User(
            name=name, email=email, phone_no=phone,
            password_hash=hash_password(EMPLOYEE_PASSWORD),
            role=Role.EMPLOYEE, status=Status(status),
        )
        db.add(user)
        db.flush()
        db.add(EmployeeProfile(
            employee_id=user.user_id, employee_code=code, designation=desig, department=dept,
            joining_date=dt.date.fromisoformat(join),
            assigned_site_id=sites[site_code].site_id, status=Status(status),
        ))
        employees[code] = user

        if enrolled:
            # A real template, so seeded employees can actually pass /check-in.
            # The stub engine keys identity off the first bytes, so the frame
            # to present at check-in is b"FACE-<code>-..." (see tests).
            embedding = engine.embed(f"FACE-{code}-ANGLE-1".encode())
            db.add(FaceTemplate(
                employee_id=user.user_id,
                template_data=encrypt_embedding(embedding),
                # Reference photo for the detail screen's side-by-side. Also a
                # placeholder — nobody was photographed to seed this database.
                enrolled_image_url=_seed_capture(f"enrolled-{code}", "enrolled"),
            ))

    shifts: list[Shift] = []
    for index, (emp_code, site_code, offset, start, end, status, notes) in enumerate(SHIFTS, start=1):
        shift = Shift(
            shift_code=f'SH{index:03d}',
            site_id=sites[site_code].site_id, assigned_by=admin.user_id,
            assigned_to=employees[emp_code].user_id, shift_date=today + dt.timedelta(days=offset),
            start_time=_t(start), end_time=_t(end), shift_status=ShiftStatus(status), notes=notes,
        )
        db.add(shift)
        shifts.append(shift)
    db.flush()

    # Attendance for completed shifts, so history and the dashboard are populated.
    for shift in shifts:
        if shift.shift_status != ShiftStatus.COMPLETED:
            continue
        site = db.get(Site, shift.site_id)
        for mark_type, clock in ((MarkType.CHECK_IN, shift.start_time),
                                 (MarkType.CHECK_OUT, shift.end_time)):
            mark = Attendance(
                employee_id=shift.assigned_to, shift_id=shift.shift_id, site_id=shift.site_id,
                mark_type=mark_type,
                mark_time=dt.datetime.combine(shift.shift_date, clock, tzinfo=dt.timezone.utc),
                latitude=site.latitude, longitude=site.longitude, gps_accuracy=8.0,
                attendance_status=AttendanceStatus.PRESENT,
                verification_status=VerificationStatus.VERIFIED,
            )
            db.add(mark)
            db.flush()
            # A generated placeholder, stored under the `seed-` prefix so the
            # detail screen labels it as synthetic rather than passing it off
            # as a real capture.
            key = _seed_capture(f"{shift.assigned_to}-{shift.shift_date}-{mark_type.value}",
                                mark_type.value)
            db.add(AttendanceEvidence(
                attendance_id=mark.attendance_id,
                image_url=key,
                location_proof=json.dumps(
                    {"lat": float(site.latitude), "lng": float(site.longitude), "accuracy": 8.0}
                ),
                device_info="Seed data — no real device",
            ))
            verification = FaceVerification(
                attendance_id=mark.attendance_id,
                captured_image_url=key,
                match_score=0.21,
                verification_result=VerificationStatus.VERIFIED,
            )
            db.add(verification)
            db.flush()
            db.add(LivenessCheck(
                verification_id=verification.verification_id,
                blink_detected=True, movement_detected=True,
                liveness_score=0.95, liveness_result=True,
            ))

    db.add(LeaveRequest(
        employee_id=employees["EMP003"].user_id, leave_type=LeaveType.SICK,
        start_date=today + dt.timedelta(days=3), end_date=today + dt.timedelta(days=3),
        reason="Fever and flu", leave_status=LeaveStatus.PENDING,
    ))
    db.add(LeaveRequest(
        employee_id=employees["EMP005"].user_id, leave_type=LeaveType.PERSONAL,
        start_date=today - dt.timedelta(days=5), end_date=today - dt.timedelta(days=5),
        reason="Family function", leave_status=LeaveStatus.APPROVED,
        admin_remarks="Approved", reviewed_by=admin.user_id,
    ))
    db.add(IncidentReport(
        incident_code="INC001",
        employee_id=employees["EMP001"].user_id, site_id=sites["S008"].site_id,
        title="Broken CCTV camera", description="Camera 3 at the west entrance is offline.",
        severity=IncidentSeverity.MEDIUM, report_status=IncidentStatus.SUBMITTED,
        location="West entrance",
    ))
    db.add(IncidentReport(
        incident_code="INC002",
        employee_id=employees["EMP007"].user_id, site_id=sites["S006"].site_id,
        title="Unauthorised access attempt",
        description="Individual attempted entry without a pass at 14:20.",
        severity=IncidentSeverity.HIGH, report_status=IncidentStatus.UNDER_REVIEW,
        location="Gate 2", reviewed_by=admin.user_id,
    ))
    # Six alerts spanning every state the admin table renders: verified,
    # missed (no response), failed on face only, failed on liveness only, and
    # still pending. The per-check columns are tri-state, so a face failure can
    # sit alongside a passing location and liveness.
    now = dt.datetime.now(dt.timezone.utc)

    def _alert(idx, emp_code, site_code, sched_min, status, loc, face, live, responded_min):
        scheduled = now + dt.timedelta(minutes=sched_min)
        # Link the alert to that employee's shift at the site where one exists,
        # so the detail screen can show the shift code.
        linked = next(
            (s for s in shifts
             if s.assigned_to == employees[emp_code].user_id
             and s.site_id == sites[site_code].site_id),
            None,
        )
        alert = Alert(
            alert_code=f"AL{idx:03d}",
            employee_id=employees[emp_code].user_id,
            site_id=sites[site_code].site_id,
            shift_id=linked.shift_id if linked else None,
            alert_type="session",
            message="Please verify your presence",
            alert_time=scheduled,
            scheduled_time=scheduled,
            response_deadline=scheduled + dt.timedelta(minutes=10),
            response_time=(scheduled + dt.timedelta(minutes=responded_min)
                           if responded_min is not None else None),
            location_verified=loc,
            face_verified=face,
            liveness_verified=live,
            alert_status=status,
        )
        db.add(alert)
        db.flush()
        # Only an alert that was actually answered has a capture. A missed one
        # has nothing, which is the whole point of it being missed.
        if responded_min is not None:
            db.add(AlertResponse(
                alert_id=alert.alert_id,
                employee_id=employees[emp_code].user_id,
                response_time=scheduled + dt.timedelta(minutes=responded_min),
                response_status=status,
                image_url=_seed_capture(f"alert-{idx}-{emp_code}", "alert"),
                match_score=0.24 if face else 0.62,
            ))

    _alert(1, "EMP002", "S001", -240, AlertStatus.VERIFIED, True, True, True, 4)
    _alert(2, "EMP003", "S002", -195, AlertStatus.VERIFIED, True, True, True, 7)
    _alert(3, "EMP004", "S003", -150, AlertStatus.MISSED, None, None, None, None)
    _alert(4, "EMP006", "S005", -90, AlertStatus.FAILED, True, False, True, 8)
    _alert(5, "EMP007", "S006", -60, AlertStatus.FAILED, True, True, False, 13)
    _alert(6, "EMP008", "S007", 30, AlertStatus.PENDING, None, None, None, None)

    db.add(Notification(
        user_id=employees["EMP001"].user_id, title="Shift assigned",
        message="You have a shift today at Central Plaza Shopping Mall.",
        notification_type=NotificationCategory.SHIFT, priority=NotificationPriority.NORMAL,
    ))

    # Audit entries for the actions this seed represents. Without these the
    # /admin/audit-log screen renders empty, since the trail is only written by
    # the API routes and the seed bypasses them.
    for code, name, *_ in EMPLOYEES:
        record_audit(db, admin, AuditAction.EMPLOYEE_CREATED, "employees", name, "employee",
                     f"Created employee {code}")
    for code, name, *_ in SITES:
        record_audit(db, admin, AuditAction.SITE_CREATED, "sites", name, "site",
                     f"Created site {name}")
    for emp_code, site_code, offset, *_ in SHIFTS:
        record_audit(db, admin, AuditAction.SHIFT_ASSIGNED, "shifts",
                     employees[emp_code].name, "shift",
                     f"Assigned shift at {sites[site_code].site_name}")
    record_audit(db, admin, AuditAction.LEAVE_APPROVED, "leave",
                 employees["EMP005"].name, "leave_request", "Approved")

    db.commit()


def main() -> int:
    parser = argparse.ArgumentParser(description="Seed demo data")
    parser.add_argument("--reset", action="store_true", help="wipe seeded tables first")
    args = parser.parse_args()

    db = SessionLocal()
    try:
        existing = db.scalar(select(User).where(User.email == ADMIN_EMAIL))
        if existing and not args.reset:
            print("Already seeded — pass --reset to rebuild.")
            return 0
        if args.reset:
            print("Wiping seeded tables...")
            wipe(db)
        seed(db)
        print(
            f"Seeded {len(SITES)} sites, {len(SITES)} supervisors, {len(EMPLOYEES)} employees, "
            f"{len(SHIFTS)} shifts.\n"
            f"  admin    {ADMIN_EMAIL} / {ADMIN_PASSWORD}\n"
            f"  employee EMP001 / {EMPLOYEE_PASSWORD}"
        )
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    sys.exit(main())
