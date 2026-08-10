import uuid
from decimal import Decimal

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import Status, status_enum


class Site(Base):
    """A work location.

    The geofence is folded in rather than a separate table: its centre is always
    this site's latitude/longitude, and a site has at most one radius.
    NULL geofence_radius_meters means no geofence is configured.
    """

    __tablename__ = "site"

    site_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=sa.text("gen_random_uuid()"),
    )
    # Human-readable code ("S001"). The UUID stays the key; this is what the UI
    # shows, mirroring employee_profile.employee_code.
    site_code: Mapped[str] = mapped_column(sa.String(16), nullable=False, unique=True)
    site_name: Mapped[str] = mapped_column(sa.String(255), nullable=False)
    address: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    # Numeric, not float: coordinates need exact round-tripping.
    latitude: Mapped[Decimal] = mapped_column(sa.Numeric(9, 6), nullable=False)
    longitude: Mapped[Decimal] = mapped_column(sa.Numeric(9, 6), nullable=False)
    geofence_radius_meters: Mapped[int | None] = mapped_column(sa.Integer, nullable=True)
    supervisor_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("user.user_id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    status: Mapped[Status] = mapped_column(status_enum, nullable=False, default=Status.ACTIVE)

    supervisor: Mapped["User | None"] = relationship(foreign_keys=[supervisor_id])
    shifts: Mapped[list["Shift"]] = relationship(back_populates="site")
