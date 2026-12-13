"""Server-issued liveness challenges and per-attempt pose traces.

The phone used to show scripted prompts the server never checked. Now the
server issues a one-time challenge (random head movements), the phone uploads a
burst of frames, and the server verifies the movements happened. This adds:

* `liveness_challenge` — the issued nonce and its steps. Steps are JSONB and
  purpose is VARCHAR + CHECK rather than Postgres ENUMs, so adding a movement
  or a purpose never needs an `ALTER TYPE` migration.
* columns on `liveness_check` recording what the server saw, so an admin can
  tell why an attempt failed.
* `liveness_check.alert_response_id`, so alert responses get a trace too. A row
  belongs to exactly one parent, enforced in the database.
* two audit actions: `liveness-failed` and `face-enrolled`.

Revision ID: e7a1c9d40b52
Revises: c41f70b8d92e
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB, UUID

revision: str = "e7a1c9d40b52"
down_revision: str | None = "c41f70b8d92e"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

PURPOSES = ("check_in", "check_out", "alert_response", "enrolment")
OLD_AUDIT_ACTIONS = (
    "shift-assigned", "leave-approved", "leave-rejected", "employee-updated",
    "employee-created", "incident-resolved", "site-updated", "site-created", "alert-sent",
)
NEW_AUDIT_ACTIONS = ("liveness-failed", "face-enrolled")


def upgrade() -> None:
    op.create_table(
        "liveness_challenge",
        sa.Column(
            "challenge_id", UUID(as_uuid=True), primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "user_id", UUID(as_uuid=True),
            sa.ForeignKey("user.user_id", ondelete="CASCADE"), nullable=False,
        ),
        sa.Column("nonce", sa.String(64), nullable=False),
        sa.Column("steps", JSONB(), nullable=False),
        sa.Column("purpose", sa.String(20), nullable=False),
        # The alert being answered, or the employee an admin is enrolling.
        sa.Column("related_id", UUID(as_uuid=True), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint(
            "purpose IN (" + ", ".join(f"'{p}'" for p in PURPOSES) + ")",
            name="ck_liveness_challenge_purpose",
        ),
    )
    op.create_index(
        "ix_liveness_challenge_nonce", "liveness_challenge", ["nonce"], unique=True
    )
    op.create_index(
        "ix_liveness_challenge_user_created", "liveness_challenge", ["user_id", "created_at"]
    )

    # ─── liveness_check: what the server observed ──────────────────────
    op.add_column("liveness_check", sa.Column("challenge_steps", JSONB(), nullable=True))
    op.add_column("liveness_check", sa.Column("observed_sequence", JSONB(), nullable=True))
    op.add_column("liveness_check", sa.Column("pose_source", sa.String(20), nullable=True))
    op.add_column("liveness_check", sa.Column("frames_received", sa.Integer(), nullable=True))
    op.add_column("liveness_check", sa.Column("pose_trace", JSONB(), nullable=True))
    op.add_column("liveness_check", sa.Column("failure_reason", sa.String(40), nullable=True))

    # Exactly one parent: a check-in's face_verification, or an alert response.
    op.alter_column("liveness_check", "verification_id", nullable=True)
    op.add_column(
        "liveness_check",
        sa.Column(
            "alert_response_id", UUID(as_uuid=True),
            sa.ForeignKey("alert_response.response_id", ondelete="CASCADE"),
            nullable=True, unique=True,
        ),
    )
    op.create_check_constraint(
        "ck_liveness_check_one_parent",
        "liveness_check",
        "num_nonnulls(verification_id, alert_response_id) = 1",
    )

    # ALTER TYPE ... ADD VALUE cannot run inside a transaction.
    with op.get_context().autocommit_block():
        for value in NEW_AUDIT_ACTIONS:
            op.execute(f"ALTER TYPE audit_action_enum ADD VALUE IF NOT EXISTS '{value}'")


def downgrade() -> None:
    # Postgres cannot drop single enum values, so the type is rebuilt without
    # them. Entries using the new actions have no older equivalent and go.
    op.execute(
        "DELETE FROM audit_log WHERE action::text IN ("
        + ", ".join(f"'{v}'" for v in NEW_AUDIT_ACTIONS) + ")"
    )
    op.execute("ALTER TYPE audit_action_enum RENAME TO audit_action_enum_old")
    op.execute(
        "CREATE TYPE audit_action_enum AS ENUM ("
        + ", ".join(f"'{v}'" for v in OLD_AUDIT_ACTIONS) + ")"
    )
    op.execute(
        "ALTER TABLE audit_log ALTER COLUMN action TYPE audit_action_enum "
        "USING action::text::audit_action_enum"
    )
    op.execute("DROP TYPE audit_action_enum_old")

    # Alert-response traces have no home once verification_id is required again.
    op.execute("DELETE FROM liveness_check WHERE verification_id IS NULL")
    op.drop_constraint("ck_liveness_check_one_parent", "liveness_check", type_="check")
    op.drop_column("liveness_check", "alert_response_id")
    op.alter_column("liveness_check", "verification_id", nullable=False)

    for column in (
        "failure_reason", "pose_trace", "frames_received", "pose_source",
        "observed_sequence", "challenge_steps",
    ):
        op.drop_column("liveness_check", column)

    op.drop_index("ix_liveness_challenge_user_created", table_name="liveness_challenge")
    op.drop_index("ix_liveness_challenge_nonce", table_name="liveness_challenge")
    op.drop_table("liveness_challenge")
