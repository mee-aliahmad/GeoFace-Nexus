"""Attendance & verification cluster — doc §5.2."""

import uuid
from datetime import datetime
from decimal import Decimal

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import (
    AttendanceStatus,
    MarkType,
    VerificationStatus,
    attendance_status_enum,
    mark_type_enum,
    verification_status_enum,
)


def _pk() -> Mapped[uuid.UUID]:
    return mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=sa.text("gen_random_uuid()"),
    )


class Attendance(Base):
    """One check-in or check-out mark. The hot-path table."""

    __tablename__ = "attendance"

    attendance_id: Mapped[uuid.UUID] = _pk()
    employee_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("user.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    # Nullable: an ad-hoc mark may not belong to a scheduled shift.
    shift_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("shift.shift_id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    site_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("site.site_id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    mark_type: Mapped[MarkType] = mapped_column(mark_type_enum, nullable=False)
    mark_time: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True), nullable=False)
    latitude: Mapped[Decimal] = mapped_column(sa.Numeric(9, 6), nullable=False)
    longitude: Mapped[Decimal] = mapped_column(sa.Numeric(9, 6), nullable=False)
    gps_accuracy: Mapped[float | None] = mapped_column(sa.Float, nullable=True)
    attendance_status: Mapped[AttendanceStatus] = mapped_column(
        attendance_status_enum, nullable=False
    )
    verification_status: Mapped[VerificationStatus] = mapped_column(
        verification_status_enum, nullable=False, default=VerificationStatus.PENDING
    )
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
    )

    face_verification: Mapped["FaceVerification | None"] = relationship(
        back_populates="attendance", uselist=False, cascade="all, delete-orphan"
    )
    tamper_checks: Mapped[list["AntiTamperCheck"]] = relationship(
        back_populates="attendance", cascade="all, delete-orphan"
    )
    evidence: Mapped[list["AttendanceEvidence"]] = relationship(
        back_populates="attendance", cascade="all, delete-orphan"
    )


class FaceVerification(Base):
    __tablename__ = "face_verification"

    verification_id: Mapped[uuid.UUID] = _pk()
    attendance_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("attendance.attendance_id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    )
    captured_image_url: Mapped[str | None] = mapped_column(sa.String(1024), nullable=True)
    match_score: Mapped[float | None] = mapped_column(sa.Float, nullable=True)
    verification_result: Mapped[VerificationStatus] = mapped_column(
        verification_status_enum, nullable=False
    )
    verified_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
    )

    attendance: Mapped["Attendance"] = relationship(back_populates="face_verification")
    liveness_check: Mapped["LivenessCheck | None"] = relationship(
        back_populates="face_verification", uselist=False, cascade="all, delete-orphan"
    )


class LivenessCheck(Base):
    """What the server observed during a challenge-response liveness check.

    Belongs to exactly one parent — a check-in's face_verification or an alert
    response — enforced by ck_liveness_check_one_parent in the database.
    blink_detected / movement_detected predate server-side liveness; movement
    now records whether the challenge's movements were seen, and blink is no
    longer tested (always False).
    """

    __tablename__ = "liveness_check"
    __table_args__ = (
        sa.CheckConstraint(
            "num_nonnulls(verification_id, alert_response_id) = 1",
            name="ck_liveness_check_one_parent",
        ),
    )

    liveness_id: Mapped[uuid.UUID] = _pk()
    verification_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("face_verification.verification_id", ondelete="CASCADE"),
        nullable=True,
        unique=True,
    )
    alert_response_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("alert_response.response_id", ondelete="CASCADE"),
        nullable=True,
        unique=True,
    )
    blink_detected: Mapped[bool] = mapped_column(sa.Boolean, nullable=False, default=False)
    movement_detected: Mapped[bool] = mapped_column(sa.Boolean, nullable=False, default=False)
    liveness_score: Mapped[float | None] = mapped_column(sa.Float, nullable=True)
    liveness_result: Mapped[bool] = mapped_column(sa.Boolean, nullable=False, default=False)

    challenge_steps: Mapped[list | None] = mapped_column(JSONB, nullable=True)
    observed_sequence: Mapped[list | None] = mapped_column(JSONB, nullable=True)
    pose_source: Mapped[str | None] = mapped_column(sa.String(20), nullable=True)
    frames_received: Mapped[int | None] = mapped_column(sa.Integer, nullable=True)
    # Per-frame {"i", "yaw", "pitch", "label"} — enough to see why a burst failed.
    pose_trace: Mapped[list | None] = mapped_column(JSONB, nullable=True)
    failure_reason: Mapped[str | None] = mapped_column(sa.String(40), nullable=True)

    face_verification: Mapped["FaceVerification | None"] = relationship(
        back_populates="liveness_check"
    )


class LivenessChallenge(Base):
    """A one-time, server-issued liveness challenge.

    `steps` is JSONB and `purpose` a checked VARCHAR rather than Postgres
    ENUMs, so a new movement or purpose never needs an ALTER TYPE migration.
    Superseded challenges are expired (expires_at set to now), not deleted.
    """

    __tablename__ = "liveness_challenge"
    __table_args__ = (
        sa.CheckConstraint(
            "purpose IN ('check_in', 'check_out', 'alert_response', 'enrolment')",
            name="ck_liveness_challenge_purpose",
        ),
        sa.Index("ix_liveness_challenge_user_created", "user_id", "created_at"),
    )

    challenge_id: Mapped[uuid.UUID] = _pk()
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), sa.ForeignKey("user.user_id", ondelete="CASCADE"), nullable=False
    )
    nonce: Mapped[str] = mapped_column(sa.String(64), nullable=False, unique=True, index=True)
    steps: Mapped[list] = mapped_column(JSONB, nullable=False)
    purpose: Mapped[str] = mapped_column(sa.String(20), nullable=False)
    # The alert being answered, or the employee an admin is enrolling.
    related_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
    )
    expires_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True), nullable=False)
    used_at: Mapped[datetime | None] = mapped_column(sa.DateTime(timezone=True), nullable=True)


class AntiTamperCheck(Base):
    """Device-vs-server clock skew and GPS quality — guards replay/spoofing."""

    __tablename__ = "anti_tamper_check"

    tamper_check_id: Mapped[uuid.UUID] = _pk()
    attendance_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("attendance.attendance_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    device_time: Mapped[datetime | None] = mapped_column(sa.DateTime(timezone=True), nullable=True)
    server_time: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
    )
    time_difference_sec: Mapped[int | None] = mapped_column(sa.Integer, nullable=True)
    gps_accuracy: Mapped[float | None] = mapped_column(sa.Float, nullable=True)
    # Plain VARCHAR: doc §5.3 names risk_status but defines no value set, and
    # there is no TS counterpart to mirror.
    risk_status: Mapped[str | None] = mapped_column(sa.String(32), nullable=True)
    remarks: Mapped[str | None] = mapped_column(sa.Text, nullable=True)

    attendance: Mapped["Attendance"] = relationship(back_populates="tamper_checks")


class AttendanceEvidence(Base):
    __tablename__ = "attendance_evidence"

    evidence_id: Mapped[uuid.UUID] = _pk()
    attendance_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("attendance.attendance_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    image_url: Mapped[str | None] = mapped_column(sa.String(1024), nullable=True)
    location_proof: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    device_info: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    uploaded_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
    )

    attendance: Mapped["Attendance"] = relationship(back_populates="evidence")


class FaceTemplate(Base):
    """Enrolled biometric template. template_data is encrypted at the
    application layer before it reaches this column (doc §9)."""

    __tablename__ = "face_template"

    face_template_id: Mapped[uuid.UUID] = _pk()
    employee_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        sa.ForeignKey("user.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    template_data: Mapped[bytes] = mapped_column(sa.LargeBinary, nullable=False)
    enrolled_image_url: Mapped[str | None] = mapped_column(sa.String(1024), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
    )
