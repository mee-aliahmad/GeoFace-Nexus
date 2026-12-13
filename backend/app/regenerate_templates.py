"""Re-embed every enrolled face with the currently configured engine.

    python -m app.regenerate_templates            # show what would change
    python -m app.regenerate_templates --apply    # write the new templates

Why this exists: face_template.template_data holds a vector produced by
whichever engine was active at enrolment. A stub embedding is not an ArcFace
embedding — different length, different space, no relationship between them.
After switching FACE_ENGINE, every stored template is meaningless, and
check-in fails for everyone until they are rebuilt.

Rebuilding needs the original photo, which is why enrolment stores one
(face_template.enrolled_image_url). An employee whose enrolment predates that
column has nothing to re-embed from and must enrol again in person — the script
lists them rather than quietly skipping.
"""

import argparse
import sys

from sqlalchemy import select

from app.core.crypto import encrypt_embedding
from app.db.session import SessionLocal
from app.models.attendance import FaceTemplate
from app.models.user import EmployeeProfile, User
from app.services.face import FaceError, get_face_engine
from app.services.storage import StorageError, load_evidence


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--apply", action="store_true",
        help="write the regenerated templates (otherwise this is a dry run)",
    )
    args = parser.parse_args()

    engine = get_face_engine()
    if engine.name == "stub":
        print("FACE_ENGINE=stub - regenerating would produce stub embeddings again.")
        print("Set FACE_ENGINE=uniface in backend/.env first.")
        return 1

    print(f"Engine: {engine.name}")
    print("Dry run - nothing will be written. Re-run with --apply.\n" if not args.apply
          else "Applying changes.\n")

    db = SessionLocal()
    rebuilt, skipped, failed = 0, [], []

    try:
        rows = db.execute(
            select(FaceTemplate, User, EmployeeProfile)
            .join(User, User.user_id == FaceTemplate.employee_id)
            .outerjoin(EmployeeProfile, EmployeeProfile.employee_id == FaceTemplate.employee_id)
        ).all()

        if not rows:
            print("No enrolled templates found.")
            return 0

        for template, user, profile in rows:
            label = f"{profile.employee_code if profile else '?':10} {user.name}"

            if not template.enrolled_image_url:
                skipped.append(f"{label} - no enrolment photo stored")
                continue

            try:
                data, _content_type = load_evidence(template.enrolled_image_url)
            except StorageError as exc:
                failed.append(f"{label} - photo unreadable: {exc}")
                continue

            try:
                embedding = engine.embed(data)
            except FaceError as exc:
                # Most likely a seeded placeholder graphic, which contains no
                # face by design.
                failed.append(f"{label} - {exc}")
                continue

            if args.apply:
                template.template_data = encrypt_embedding(embedding)
            rebuilt += 1
            print(f"  OK   {label} -> {len(embedding)}-dim embedding")

        if args.apply and rebuilt:
            db.commit()
    finally:
        db.close()

    print()
    for line in skipped:
        print(f"  SKIP {line}")
    for line in failed:
        print(f"  FAIL {line}")

    print(f"\n{rebuilt} rebuilt, {len(skipped)} skipped, {len(failed)} failed.")
    if not args.apply and rebuilt:
        print("Nothing was written. Re-run with --apply to commit.")
    if skipped or failed:
        print(
            "\nEmployees listed above cannot be migrated automatically and must "
            "enrol again: an admin can re-enrol them from the employee detail "
            "screen. Until then their check-ins will fail on the face match."
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
