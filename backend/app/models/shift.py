import uuid
from datetime import date, time

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import ShiftStatus, shift_status_enum


class Shift(Base):
    __tablename__ = "shift"

    shift_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=sa.text("gen_random_uuid()"),
    )
    # Human-readable code ("SH001"), shown in the shift table.
    shift_code: Mapped[str] = mapped_column(sa.String(16), nullable=False, unique=True)
    site_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("site.site_id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    # Both FK to user.user_id. The admin/employee distinction is carried by
    # user.role; the DB cannot enforce it without a trigger or composite FK.
    assigned_by: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("user.user_id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    assigned_to: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("user.user_id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    shift_date: Mapped[date] = mapped_column(sa.Date, nullable=False)
    # Time-of-day, not a timestamp — the frontend sends "08:00" / "16:00".
    start_time: Mapped[time] = mapped_column(sa.Time, nullable=False)
    end_time: Mapped[time] = mapped_column(sa.Time, nullable=False)
    shift_status: Mapped[ShiftStatus] = mapped_column(shift_status_enum, nullable=False)
    notes: Mapped[str | None] = mapped_column(sa.Text, nullable=True)

    site: Mapped["Site"] = relationship(back_populates="shifts")
    assigner: Mapped["User"] = relationship(foreign_keys=[assigned_by])
    assignee: Mapped["User"] = relationship(foreign_keys=[assigned_to])
