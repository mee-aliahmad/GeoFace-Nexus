"""core data model: user, profiles, site, shift

Revision ID: 519aab0640fd
Revises:
Create Date: 2026-08-03 12:34:37.440684

Hand-adjusted after autogenerate to manage the Postgres ENUM types explicitly:

  * status_enum backs three tables, so leaving creation implicit made each
    create_table emit its own CREATE TYPE and the second one collided.
  * drop_table does not drop a type, so an unadjusted downgrade left all three
    enums behind — downgrade base was not clean, and re-upgrading then failed
    with "type already exists".

Both are handled by creating the types once at the top of upgrade() with
create_type=False on the columns, and dropping them at the end of downgrade().
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "519aab0640fd"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


# create_type=False: these are created/dropped explicitly below, never as a
# side effect of a create_table call.
role_enum = postgresql.ENUM("employee", "admin", name="role_enum", create_type=False)
status_enum = postgresql.ENUM("active", "inactive", name="status_enum", create_type=False)
shift_status_enum = postgresql.ENUM(
    "active", "upcoming", "completed", "missed", name="shift_status_enum", create_type=False
)


def upgrade() -> None:
    """Upgrade schema."""
    bind = op.get_bind()
    role_enum.create(bind, checkfirst=True)
    status_enum.create(bind, checkfirst=True)
    shift_status_enum.create(bind, checkfirst=True)

    op.create_table(
        "user",
        sa.Column(
            "user_id",
            sa.UUID(),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=True),
        sa.Column("phone_no", sa.String(length=32), nullable=True),
        sa.Column("avatar_url", sa.String(length=1024), nullable=True),
        sa.Column("role", role_enum, nullable=False),
        sa.Column("status", status_enum, nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("user_id"),
        sa.UniqueConstraint("email"),
    )
    op.create_table(
        "admin_profile",
        sa.Column("admin_id", sa.UUID(), nullable=False),
        sa.Column("designation", sa.String(length=255), nullable=True),
        sa.Column("department", sa.String(length=255), nullable=True),
        sa.ForeignKeyConstraint(["admin_id"], ["user.user_id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("admin_id"),
    )
    op.create_table(
        "site",
        sa.Column(
            "site_id",
            sa.UUID(),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("site_name", sa.String(length=255), nullable=False),
        sa.Column("address", sa.Text(), nullable=True),
        sa.Column("latitude", sa.Numeric(precision=9, scale=6), nullable=False),
        sa.Column("longitude", sa.Numeric(precision=9, scale=6), nullable=False),
        sa.Column("geofence_radius_meters", sa.Integer(), nullable=True),
        sa.Column("supervisor_id", sa.UUID(), nullable=True),
        sa.Column("status", status_enum, nullable=False),
        sa.ForeignKeyConstraint(["supervisor_id"], ["user.user_id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("site_id"),
    )
    op.create_index(op.f("ix_site_supervisor_id"), "site", ["supervisor_id"], unique=False)
    op.create_table(
        "employee_profile",
        sa.Column("employee_id", sa.UUID(), nullable=False),
        sa.Column("employee_code", sa.String(length=64), nullable=False),
        sa.Column("designation", sa.String(length=255), nullable=True),
        sa.Column("department", sa.String(length=255), nullable=True),
        sa.Column("joining_date", sa.Date(), nullable=True),
        sa.Column("assigned_site_id", sa.UUID(), nullable=True),
        sa.Column("status", status_enum, nullable=False),
        sa.ForeignKeyConstraint(["assigned_site_id"], ["site.site_id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["employee_id"], ["user.user_id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("employee_id"),
        sa.UniqueConstraint("employee_code"),
    )
    op.create_index(
        op.f("ix_employee_profile_assigned_site_id"),
        "employee_profile",
        ["assigned_site_id"],
        unique=False,
    )
    op.create_table(
        "shift",
        sa.Column(
            "shift_id",
            sa.UUID(),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("site_id", sa.UUID(), nullable=False),
        sa.Column("assigned_by", sa.UUID(), nullable=False),
        sa.Column("assigned_to", sa.UUID(), nullable=False),
        sa.Column("shift_date", sa.Date(), nullable=False),
        sa.Column("start_time", sa.Time(), nullable=False),
        sa.Column("end_time", sa.Time(), nullable=False),
        sa.Column("shift_status", shift_status_enum, nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["assigned_by"], ["user.user_id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["assigned_to"], ["user.user_id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["site_id"], ["site.site_id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("shift_id"),
    )
    op.create_index(op.f("ix_shift_assigned_by"), "shift", ["assigned_by"], unique=False)
    op.create_index(op.f("ix_shift_assigned_to"), "shift", ["assigned_to"], unique=False)
    op.create_index(op.f("ix_shift_site_id"), "shift", ["site_id"], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f("ix_shift_site_id"), table_name="shift")
    op.drop_index(op.f("ix_shift_assigned_to"), table_name="shift")
    op.drop_index(op.f("ix_shift_assigned_by"), table_name="shift")
    op.drop_table("shift")
    op.drop_index(op.f("ix_employee_profile_assigned_site_id"), table_name="employee_profile")
    op.drop_table("employee_profile")
    op.drop_index(op.f("ix_site_supervisor_id"), table_name="site")
    op.drop_table("site")
    op.drop_table("admin_profile")
    op.drop_table("user")

    # Types last: a type cannot be dropped while a column still uses it.
    bind = op.get_bind()
    shift_status_enum.drop(bind, checkfirst=True)
    status_enum.drop(bind, checkfirst=True)
    role_enum.drop(bind, checkfirst=True)
