import uuid
from datetime import date, datetime

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import Role, Status, role_enum, status_enum


class User(Base):
    """Identity root. Both profile tables hang off this 1:1."""

    __tablename__ = "user"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=sa.text("gen_random_uuid()"),
    )
    name: Mapped[str] = mapped_column(sa.String(255), nullable=False)
    email: Mapped[str] = mapped_column(sa.String(255), nullable=False, unique=True)
    # Nullable: employees may be provisioned by an admin before they set a password.
    password_hash: Mapped[str | None] = mapped_column(sa.String(255), nullable=True)
    phone_no: Mapped[str | None] = mapped_column(sa.String(32), nullable=True)
    avatar_url: Mapped[str | None] = mapped_column(sa.String(1024), nullable=True)
    role: Mapped[Role] = mapped_column(role_enum, nullable=False)
    status: Mapped[Status] = mapped_column(status_enum, nullable=False, default=Status.ACTIVE)
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
    )

    admin_profile: Mapped["AdminProfile | None"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    employee_profile: Mapped["EmployeeProfile | None"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )


class AdminProfile(Base):
    """1:1 with user — PK is also the FK, so a user can have at most one."""

    __tablename__ = "admin_profile"

    admin_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("user.user_id", ondelete="CASCADE"),
        primary_key=True,
    )
    designation: Mapped[str | None] = mapped_column(sa.String(255), nullable=True)
    department: Mapped[str | None] = mapped_column(sa.String(255), nullable=True)

    user: Mapped["User"] = relationship(back_populates="admin_profile")


class EmployeeProfile(Base):
    """1:1 with user — PK is also the FK, so a user can have at most one."""

    __tablename__ = "employee_profile"

    employee_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("user.user_id", ondelete="CASCADE"),
        primary_key=True,
    )
    # Human-readable code ("EMP001"). This is what the frontend calls Employee.id.
    employee_code: Mapped[str] = mapped_column(sa.String(64), nullable=False, unique=True)
    designation: Mapped[str | None] = mapped_column(sa.String(255), nullable=True)
    department: Mapped[str | None] = mapped_column(sa.String(255), nullable=True)
    joining_date: Mapped[date | None] = mapped_column(sa.Date, nullable=True)
    # Home site. SET NULL so deleting a site does not delete its employees.
    assigned_site_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("site.site_id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    status: Mapped[Status] = mapped_column(status_enum, nullable=False, default=Status.ACTIVE)

    user: Mapped["User"] = relationship(back_populates="employee_profile")
    assigned_site: Mapped["Site | None"] = relationship(foreign_keys=[assigned_site_id])
