"""alert code and per-check results

Revision ID: 8f83e8f68ff1
Revises: b23939f302fe
Create Date: 2026-08-07 14:14:36.089245

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '8f83e8f68ff1'
down_revision: Union[str, Sequence[str], None] = 'b23939f302fe'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column("alert", sa.Column("alert_code", sa.String(length=16), nullable=True))
    op.add_column("alert", sa.Column("response_time", sa.DateTime(timezone=True), nullable=True))
    # Tri-state: NULL means the check was never attempted.
    op.add_column("alert", sa.Column("location_verified", sa.Boolean(), nullable=True))
    op.add_column("alert", sa.Column("face_verified", sa.Boolean(), nullable=True))
    op.add_column("alert", sa.Column("liveness_verified", sa.Boolean(), nullable=True))

    op.execute(
        """
        UPDATE alert AS a SET alert_code = numbered.code
        FROM (
            SELECT alert_id,
                   'AL' || LPAD(ROW_NUMBER() OVER (ORDER BY alert_time)::text, 3, '0') AS code
            FROM alert
        ) AS numbered
        WHERE a.alert_id = numbered.alert_id
        """
    )
    op.alter_column("alert", "alert_code", nullable=False)
    op.create_unique_constraint("uq_alert_alert_code", "alert", ["alert_code"])


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint("uq_alert_alert_code", "alert", type_="unique")
    for col in ("liveness_verified", "face_verified", "location_verified", "response_time", "alert_code"):
        op.drop_column("alert", col)
