"""Delete the employees the test suite created, and everything hanging off them.

    python -m app.purge_test_data            # report only
    python -m app.purge_test_data --apply    # delete

The suite runs against the real database (there is no separate test database),
and tests/test_enrolment.py::_new_employee creates a throwaway employee per
test. Those accumulate: 150 of them at the time this was written, each with a
face template, and some with attendance and alerts.

Identification is deliberately narrow — an account only counts as test data if
it matches ALL of:

    * name is exactly "New Hire"           (the fixture's hardcoded name)
    * email ends in @example.com           (RFC 2606 reserved, never real)
    * employee_code matches EMP + 6 hex    (the fixture's uuid4 slice)

A real employee would have to satisfy all three to be caught. Anything failing
one is left alone and listed, so a near-miss is visible rather than silently
deleted.

Children (face_template, attendance, alerts, notifications, ...) cascade from
the user row via ON DELETE CASCADE, so removing the user is enough.
"""

import argparse
import re
import sys

from sqlalchemy import delete, func, select

from app.db.session import SessionLocal
from app.models.attendance import Attendance, FaceTemplate
from app.models.operations import Alert, Notification
from app.models.user import EmployeeProfile, User

# The fixture builds codes as f"EMP{uuid4().hex[:6].upper()}".
TEST_CODE = re.compile(r"^EMP[0-9A-F]{6}$")
TEST_NAME = "New Hire"
TEST_EMAIL_DOMAIN = "@example.com"


def _is_test_account(code: str, name: str, email: str) -> bool:
    return (
        name == TEST_NAME
        and (email or "").endswith(TEST_EMAIL_DOMAIN)
        and bool(TEST_CODE.match(code or ""))
    )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="actually delete")
    args = parser.parse_args()

    db = SessionLocal()
    try:
        rows = db.execute(
            select(EmployeeProfile.employee_code, User.name, User.email, User.user_id)
            .join(User, User.user_id == EmployeeProfile.employee_id)
        ).all()

        doomed = [r for r in rows if _is_test_account(r[0], r[1], r[2])]
        # Anything that looks test-ish but fails a check: never deleted, always
        # shown, so a mis-identification is caught by a human and not by luck.
        suspicious = [
            r for r in rows
            if not _is_test_account(r[0], r[1], r[2])
            and (r[1] == TEST_NAME or (r[2] or "").endswith(TEST_EMAIL_DOMAIN))
        ]

        print(f"{len(rows)} employees total")
        print(f"{len(doomed)} match every test-account rule")
        print(f"{len(rows) - len(doomed)} will be kept\n")

        if suspicious:
            print("Partial matches — NOT deleted, check these yourself:")
            for code, name, email, _ in suspicious:
                print(f"  {code:12} {name:20} {email}")
            print()

        if not doomed:
            print("Nothing to remove.")
            return 0

        ids = [r[3] for r in doomed]

        def count(model, column):
            return db.scalar(
                select(func.count()).select_from(model).where(column.in_(ids))
            )

        print("Rows that will go with them:")
        print(f"  face_template : {count(FaceTemplate, FaceTemplate.employee_id)}")
        print(f"  attendance    : {count(Attendance, Attendance.employee_id)}")
        print(f"  alerts        : {count(Alert, Alert.employee_id)}")
        print(f"  notifications : {count(Notification, Notification.user_id)}")

        print("\nKeeping, among others:")
        for code, name, email, _ in sorted(
            (r for r in rows if not _is_test_account(r[0], r[1], r[2])),
            key=lambda r: r[0] or "",
        )[:12]:
            print(f"  {code:12} {name:20} {email}")

        if not args.apply:
            print("\nReport only. Re-run with --apply to delete.")
            return 0

        # Children cascade from user; employee_profile too.
        deleted = db.execute(delete(User).where(User.user_id.in_(ids))).rowcount
        db.commit()
        print(f"\nDeleted {deleted} test employees and their dependent rows.")
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    sys.exit(main())
