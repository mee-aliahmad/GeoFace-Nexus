"""The checks, in one place.

Check-in, check-out and session-alert responses ask exactly the same question —
is this enrolled employee, live, inside the fence, right now — so they share
one implementation (run_checks). Enrolment asks a narrower one — is this one
live, continuous person following the challenge — through run_enrolment_checks,
which reuses the same liveness analysis.

Before this module existed, /alerts/{id}/respond set all three flags to True
without looking at anything. Before the challenge-response rework, liveness
was a list of prompts the phone played to itself; the server never checked
them.

Each result is tri-state to match the columns it lands in: None means the check
never ran because an earlier gate already failed.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.crypto import decrypt_embedding
from app.models.attendance import FaceTemplate, LivenessCheck
from app.models.enums import AuditAction
from app.models.site import Site
from app.models.user import User
from app.services import liveness
from app.services.audit import record_audit
from app.services.face import FaceError, get_face_engine
from app.services.geofence import check_geofence

# Reasons outside the liveness service.
CLOCK_SKEW = "clock_skew"
OUTSIDE_GEOFENCE = "outside_geofence"
NO_TEMPLATE = "no_template"

# Failures worth an audit entry: anything that could be an attack on the
# biometric checks (replayed nonce, wrong movements, swapped face, spoof...).
# Geofence and clock failures are recorded on the attempt itself already.
_AUDITED = {
    liveness.CHALLENGE_INVALID, liveness.CHALLENGE_EXPIRED, liveness.CHALLENGE_REUSED,
    liveness.TOO_FEW_FRAMES, liveness.UNREADABLE_FRAME, liveness.NO_FACE,
    liveness.MULTIPLE_FACES, liveness.FACE_DISCONTINUITY, liveness.NO_FRONTAL_START,
    liveness.WRONG_MOVEMENT, liveness.MOVEMENT_NOT_HELD, liveness.IDENTITY_MISMATCH,
    liveness.SPOOF_DETECTED, liveness.POSE_UNAVAILABLE,
}


@dataclass
class VerifyOutcome:
    location_verified: bool | None = None
    face_verified: bool | None = None
    liveness_verified: bool | None = None
    match_score: float | None = None
    distance_m: float = 0.0
    radius_m: int = 0
    reason: str | None = None
    failure_reason: str | None = None
    expected_steps: list[str] = field(default_factory=list)
    observed_sequence: list[str] = field(default_factory=list)
    # Set once the burst was analysed — whether it passed or not. Its trace
    # and pose data go into liveness_check.
    burst: liveness.BurstResult | None = None
    # Which uploaded frame to keep as evidence: the most frontal one when the
    # analysis got that far, else the first (the protocol starts frontal).
    evidence_index: int = 0

    @property
    def passed(self) -> bool:
        return bool(self.location_verified and self.face_verified and self.liveness_verified)


def _fail(outcome: VerifyOutcome, code: str, message: str | None) -> VerifyOutcome:
    outcome.failure_reason = code
    outcome.reason = message or liveness.MESSAGES.get(code, code)
    return outcome


def _audit_failure(db: Session, actor: User, purpose: str, outcome: VerifyOutcome) -> None:
    if outcome.failure_reason not in _AUDITED:
        return
    detail = f"{purpose}: {outcome.failure_reason}"
    if outcome.failure_reason == liveness.WRONG_MOVEMENT:
        detail += (
            f" (expected {', '.join(outcome.expected_steps)}; "
            f"observed {', '.join(outcome.observed_sequence) or 'nothing'})"
        )
    record_audit(
        db, actor, AuditAction.LIVENESS_FAILED, "verification",
        target_entity=str(actor.user_id), target_entity_type="user", description=detail,
    )


def run_checks(
    db: Session,
    *,
    actor: User,
    site: Site,
    frames: list[bytes],
    nonce: str,
    purpose: str,
    related_id=None,
    latitude: float,
    longitude: float,
    clock_skew_seconds: int | None = None,
) -> VerifyOutcome:
    """Nonce -> clock -> geofence -> template -> burst (pose, identity, spoof).

    The nonce comes first so a bad or replayed one fails before any other
    work, and is consumed even if a later gate fails: a challenge is good for
    exactly one attempt. The expensive burst analysis runs last, after the
    cheap gates, so a device kilometres away never costs a model run.
    """
    outcome = VerifyOutcome()

    challenge, problem = liveness.consume_challenge(
        db, nonce=nonce, user_id=actor.user_id, purpose=purpose, related_id=related_id
    )
    if challenge is None:
        _fail(outcome, problem, None)
        _audit_failure(db, actor, purpose, outcome)
        return outcome
    outcome.expected_steps = list(challenge.steps)

    if (
        clock_skew_seconds is not None
        and clock_skew_seconds > get_settings().MAX_CLOCK_SKEW_SECONDS
    ):
        return _fail(
            outcome, CLOCK_SKEW, f"Device clock differs from server by {clock_skew_seconds}s"
        )

    fence = check_geofence(
        float(site.latitude), float(site.longitude), site.geofence_radius_meters,
        latitude, longitude,
    )
    outcome.location_verified = fence.inside
    outcome.distance_m = fence.distance_m
    outcome.radius_m = fence.radius_m
    if not fence.inside:
        return _fail(
            outcome, OUTSIDE_GEOFENCE,
            f"{fence.distance_m}m from site, limit {fence.radius_m}m",
        )

    template_row = db.scalar(
        select(FaceTemplate).where(FaceTemplate.employee_id == actor.user_id)
    )
    if template_row is None:
        outcome.face_verified = False
        return _fail(outcome, NO_TEMPLATE, "No enrolled face template")
    try:
        template = decrypt_embedding(template_row.template_data)
    except Exception:  # undecryptable: JWT_SECRET changed since enrolment
        outcome.face_verified = False
        return _fail(outcome, NO_TEMPLATE, "Enrolled face template could not be read")

    burst = liveness.analyze_burst(
        get_face_engine(), frames, list(challenge.steps), template=template
    )
    _apply_burst(outcome, burst)
    if not burst.passed:
        _audit_failure(db, actor, purpose, outcome)
    return outcome


@dataclass
class EnrolmentOutcome:
    passed: bool
    template: list[float] | None
    failure_reason: str | None = None
    reason: str | None = None
    expected_steps: list[str] = field(default_factory=list)
    observed_sequence: list[str] = field(default_factory=list)
    evidence_index: int = 0
    burst: liveness.BurstResult | None = None


def run_enrolment_checks(
    db: Session, *, actor: User, target_id, frames: list[bytes], nonce: str
) -> EnrolmentOutcome:
    """Challenge, pose, continuity and anti-spoof — no template to match yet.

    Instead of matching, every frontal frame must match every other one, so a
    burst stitched from two people cannot become anyone's template.
    """
    challenge, problem = liveness.consume_challenge(
        db, nonce=nonce, user_id=actor.user_id, purpose="enrolment", related_id=target_id
    )
    if challenge is None:
        out = EnrolmentOutcome(
            passed=False, template=None, failure_reason=problem,
            reason=liveness.MESSAGES.get(problem),
        )
        _audit_failure(db, actor, "enrolment", VerifyOutcome(failure_reason=problem))
        return out

    burst = liveness.analyze_burst(
        get_face_engine(), frames, list(challenge.steps), enrol=True
    )
    out = EnrolmentOutcome(
        passed=burst.passed,
        template=burst.template if burst.passed else None,
        failure_reason=burst.failure_reason,
        reason=burst.message,
        expected_steps=list(challenge.steps),
        observed_sequence=burst.observed_sequence,
        evidence_index=burst.best_index if burst.best_index is not None else 0,
        burst=burst,
    )
    if not burst.passed:
        _audit_failure(
            db, actor, "enrolment",
            VerifyOutcome(
                failure_reason=burst.failure_reason,
                expected_steps=out.expected_steps,
                observed_sequence=out.observed_sequence,
            ),
        )
    return out


def liveness_record(
    outcome: VerifyOutcome, *, verification_id=None, alert_response_id=None
) -> LivenessCheck | None:
    """The liveness_check row for an attempt whose burst was analysed.

    None when the burst never ran (bad nonce, outside the fence, ...): there is
    nothing pose-related to record, and the attempt's failure reason is on the
    response and in the audit log. Exactly one parent id must be given — the
    database enforces it too (ck_liveness_check_one_parent).
    """
    burst = outcome.burst
    if burst is None:
        return None
    return LivenessCheck(
        verification_id=verification_id,
        alert_response_id=alert_response_id,
        # Blink is no longer tested; movement records the challenge verdict.
        blink_detected=False,
        movement_detected=bool(burst.movement_ok),
        liveness_score=burst.spoof_score,
        liveness_result=bool(outcome.liveness_verified),
        challenge_steps=list(outcome.expected_steps),
        observed_sequence=list(burst.observed_sequence),
        pose_source=burst.pose_source,
        frames_received=burst.frames_received,
        pose_trace=burst.trace,
        failure_reason=burst.failure_reason,
    )


def _apply_burst(outcome: VerifyOutcome, burst: liveness.BurstResult) -> None:
    outcome.burst = burst
    outcome.observed_sequence = burst.observed_sequence
    outcome.match_score = burst.match_score
    if burst.best_index is not None:
        outcome.evidence_index = burst.best_index
    # Liveness = movements seen AND anti-spoof passed. Tri-state:
    #   spoof ran                    -> its verdict combined with the movement
    #   movement ok, spoof never ran -> None (identity failed first)
    #   anything earlier failed      -> False (the burst itself was not live-valid)
    if burst.spoof_ok is not None:
        outcome.liveness_verified = bool(burst.movement_ok and burst.spoof_ok)
    elif burst.movement_ok:
        outcome.liveness_verified = None
    else:
        outcome.liveness_verified = False
    outcome.face_verified = burst.identity_ok
    if burst.passed:
        outcome.reason = None
        outcome.failure_reason = None
    else:
        outcome.failure_reason = burst.failure_reason
        outcome.reason = burst.message


__all__ = [
    "VerifyOutcome", "EnrolmentOutcome", "run_checks", "run_enrolment_checks",
    "CLOCK_SKEW", "OUTSIDE_GEOFENCE", "NO_TEMPLATE", "FaceError",
]
