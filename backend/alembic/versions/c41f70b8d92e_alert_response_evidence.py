"""Alert response evidence: captured frame and match score.

A session alert used to be answered by a bare POST that set every verification
flag to True. It now carries the same frame + location the check-in does, so
these columns hold that response's own proof rather than borrowing the
attendance record's.

Revision ID: c41f70b8d92e
Revises: 3a93ef77f666
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "c41f70b8d92e"
down_revision: str | None = "3a93ef77f666"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Storage key, not a public URL: the bytes are served through
    # GET /alerts/{id}/evidence so the role check still applies.
    op.add_column("alert_response", sa.Column("image_url", sa.String(1024), nullable=True))
    op.add_column("alert_response", sa.Column("match_score", sa.Float(), nullable=True))


def downgrade() -> None:
    op.drop_column("alert_response", "match_score")
    op.drop_column("alert_response", "image_url")
