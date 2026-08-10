"""attendance completed and failed statuses

Revision ID: 3a93ef77f666
Revises: aede04bdca6b
Create Date: 2026-08-08 22:33:03.145082

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '3a93ef77f666'
down_revision: Union[str, Sequence[str], None] = 'aede04bdca6b'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # ALTER TYPE ... ADD VALUE cannot run inside Alembic's transaction.
    with op.get_context().autocommit_block():
        op.execute("ALTER TYPE attendance_status_enum ADD VALUE IF NOT EXISTS 'completed'")
        op.execute("ALTER TYPE attendance_status_enum ADD VALUE IF NOT EXISTS 'failed'")


def downgrade() -> None:
    """Downgrade schema."""
    # Postgres cannot drop a single enum value, so the type is rebuilt. The two
    # new values map back to their closest surviving meaning.
    op.execute("UPDATE attendance SET attendance_status = 'present' WHERE attendance_status = 'completed'")
    op.execute("UPDATE attendance SET attendance_status = 'absent' WHERE attendance_status = 'failed'")
    op.execute("ALTER TYPE attendance_status_enum RENAME TO attendance_status_enum_old")
    op.execute(
        "CREATE TYPE attendance_status_enum AS ENUM ('present', 'absent', 'late', 'on-leave')"
    )
    op.execute(
        "ALTER TABLE attendance ALTER COLUMN attendance_status TYPE attendance_status_enum "
        "USING attendance_status::text::attendance_status_enum"
    )
    op.execute("DROP TYPE attendance_status_enum_old")
