"""Audit trail writer (doc §9).

Adds the row to the session but does not commit — the caller commits so the
audit entry and the change it describes land in the same transaction. A failed
mutation therefore leaves no audit record claiming it happened.
"""

from sqlalchemy.orm import Session

from app.models.enums import AuditAction
from app.models.operations import AuditLog
from app.models.user import User


def record_audit(
    db: Session,
    actor: User | None,
    action: AuditAction,
    module: str,
    target_entity: str | None = None,
    target_entity_type: str | None = None,
    description: str | None = None,
) -> AuditLog:
    entry = AuditLog(
        user_id=actor.user_id if actor else None,
        action=action,
        module_name=module,
        target_entity=target_entity,
        target_entity_type=target_entity_type,
        description=description,
    )
    db.add(entry)
    return entry
