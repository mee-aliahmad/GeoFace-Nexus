"""add cancelled shift status

Revision ID: aede04bdca6b
Revises: 8f83e8f68ff1
Create Date: 2026-08-07 16:39:45.509976

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'aede04bdca6b'
down_revision: Union[str, Sequence[str], None] = '8f83e8f68ff1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # ALTER TYPE ... ADD VALUE cannot run inside the transaction Alembic opens,
    # hence the autocommit block.
    with op.get_context().autocommit_block():
        op.execute("ALTER TYPE shift_status_enum ADD VALUE IF NOT EXISTS 'cancelled'")


def downgrade() -> None:
    """Downgrade schema."""
    # Postgres cannot drop a single enum value, so the type is rebuilt without
    # it. Any cancelled shift becomes "missed" — the closest surviving meaning.
    op.execute("UPDATE shift SET shift_status = 'missed' WHERE shift_status = 'cancelled'")
    op.execute("ALTER TYPE shift_status_enum RENAME TO shift_status_enum_old")
    op.execute(
        "CREATE TYPE shift_status_enum AS ENUM ('active', 'upcoming', 'completed', 'missed')"
    )
    op.execute(
        "ALTER TABLE shift ALTER COLUMN shift_status TYPE shift_status_enum "
        "USING shift_status::text::shift_status_enum"
    )
    op.execute("DROP TYPE shift_status_enum_old")
