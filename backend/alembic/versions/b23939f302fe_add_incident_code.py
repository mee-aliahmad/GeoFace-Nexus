"""add incident_code

Revision ID: b23939f302fe
Revises: 8c02c8e55c14
Create Date: 2026-08-06 12:42:59.657309

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b23939f302fe'
down_revision: Union[str, Sequence[str], None] = '8c02c8e55c14'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Nullable -> backfill -> constrain, so existing rows are not rejected.
    op.add_column("incident_report", sa.Column("incident_code", sa.String(length=16), nullable=True))
    op.execute(
        """
        UPDATE incident_report AS i SET incident_code = numbered.code
        FROM (
            SELECT incident_id,
                   'INC' || LPAD(ROW_NUMBER() OVER (ORDER BY incident_time)::text, 3, '0') AS code
            FROM incident_report
        ) AS numbered
        WHERE i.incident_id = numbered.incident_id
        """
    )
    op.alter_column("incident_report", "incident_code", nullable=False)
    op.create_unique_constraint("uq_incident_report_incident_code", "incident_report", ["incident_code"])


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint("uq_incident_report_incident_code", "incident_report", type_="unique")
    op.drop_column("incident_report", "incident_code")
