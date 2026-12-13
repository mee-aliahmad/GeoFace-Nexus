"""Liveness challenges, check-in and enrolment — the core loop (doc §3.1, §7.1).

The server verdict is authoritative. Every mark and every enrolment starts
with POST /verification/challenge, which issues random head movements bound to
a one-time nonce; the phone then uploads a burst of frames and the server
checks — on those frames — that the movements happened, by one continuous,
live, (for marks) enrolled face. See app/services/liveness.py.
"""

import json
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_employee
from app.api.frames import read_burst
from app.core.config import get_settings
from app.core.crypto import encrypt_embedding
from app.db.session import get_db
from app.models.attendance import (
    AntiTamperCheck,
    Attendance,
    AttendanceEvidence,
    FaceTemplate,
    FaceVerification,
)
from app.models.enums import AttendanceStatus, AuditAction, MarkType, Role, VerificationStatus
from app.models.operations import Alert
from app.models.shift import Shift
from app.models.site import Site
from app.models.user import User
from app.schemas.base import APIModel
from app.schemas.liveness import ChallengeOut, ChallengeRequest, LivenessFailure
from app.services.attendance_state import rejection_reason
from app.services.audit import record_audit
from app.services.liveness import ChallengeRateLimited, issue_challenge
from app.services.storage import StorageError, get_evidence_store, store_frame
from app.services.verify import liveness_record, run_checks, run_enrolment_checks

router = APIRouter(tags=["verification"])


class CheckInResponse(APIModel):
    status: str  # verified | failed | outside_geofence
    distance_m: float
    match_score: float | None = None
    attendance_id: uuid.UUID | None = None
    reason: str | None = None
    # Machine-readable: challenge_expired, wrong_movement, spoof_detected, ...
    # (see app/services/liveness.py and verify.py). None when verified.
    failure_reason: str | None = None
    expected_steps: list[str] | None = None
    observed_sequence: list[str] | None = None


class EnrollResponse(APIModel):
    enrolled: bool
    employee_id: uuid.UUID


def _parse_json_field(raw: str, field: str) -> dict:
    try:
        value = json.loads(raw)
        if not isinstance(value, dict):
            raise ValueError
        return value
    except (json.JSONDecodeError, ValueError):
        raise HTTPException(status_code=422, detail=f"{field} must be a JSON object") from None


@router.post("/verification/challenge", response_model=ChallengeOut,
             status_code=status.HTTP_201_CREATED,
             summary="Issue a one-time liveness challenge (random head movements)")
def create_challenge(
    body: ChallengeRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ChallengeOut:
    """Employees ask for their own marks, alert answers and first enrolment.

    Admins may ask only for an enrolment, on behalf of a named employee (the
    admin face-enrol screen). Asking again supersedes the previous unused
    challenge; asking faster than CHALLENGE_MIN_INTERVAL_SECONDS is a 429.
    """
    related_id = None
    if user.role == Role.ADMIN:
        if body.purpose != "enrolment" or body.employee_id is None:
            raise HTTPException(
                status_code=403,
                detail="Admins may only request an enrolment challenge for an employee",
            )
        target = db.get(User, body.employee_id)
        if target is None or target.role != Role.EMPLOYEE:
            raise HTTPException(status_code=404, detail="Employee not found")
        related_id = target.user_id
    elif body.purpose == "alert_response":
        if body.alert_id is None:
            raise HTTPException(status_code=422, detail="alertId is required for alert_response")
        alert = db.get(Alert, body.alert_id)
        if alert is None or alert.employee_id != user.user_id:
            raise HTTPException(status_code=404, detail="Alert not found")
        related_id = alert.alert_id
    elif body.purpose == "enrolment":
        related_id = user.user_id

    try:
        challenge = issue_challenge(
            db, user_id=user.user_id, purpose=body.purpose, related_id=related_id
        )
    except ChallengeRateLimited as exc:
        raise HTTPException(
            status_code=429,
            detail=f"Too many challenge requests. Retry in {exc.retry_after}s.",
            headers={"Retry-After": str(exc.retry_after)},
        ) from None
    db.commit()
    return ChallengeOut(
        nonce=challenge.nonce, steps=challenge.steps, expires_at=challenge.expires_at
    )


@router.post("/enroll", response_model=EnrollResponse, status_code=status.HTTP_201_CREATED,
             summary="Enrol a face template from a liveness-challenge burst",
             responses={422: {"model": LivenessFailure}})
def enroll(
    frames: list[UploadFile] = File(..., description="Challenge burst, JPEG frames"),
    nonce: str = Form(..., description="From POST /verification/challenge (purpose enrolment)"),
    employee_id: uuid.UUID | None = Form(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> EnrollResponse:
    # Admins enrol on an employee's behalf (the /admin/employees/face-enroll
    # screen); an employee may only enrol themselves.
    target_id = employee_id if (employee_id and user.role == Role.ADMIN) else user.user_id
    target = db.get(User, target_id)
    if target is None or target.role != Role.EMPLOYEE:
        raise HTTPException(status_code=404, detail="Employee not found")

    existing = db.scalar(select(FaceTemplate).where(FaceTemplate.employee_id == target_id))
    # Enrolment is the root of trust for every later face check, so an employee
    # gets exactly one shot at it. Without this, anyone holding the credentials
    # could re-enrol their own face over the real employee's and then pass every
    # check-in as them. Replacing a template is an admin action.
    if existing is not None and user.role != Role.ADMIN:
        raise HTTPException(
            status_code=409,
            detail="A face is already enrolled. Ask an administrator to re-enrol you.",
        )

    burst = read_burst(frames)
    # The same challenge, pose, continuity and anti-spoof checks a check-in
    # gets. With no template to match yet, the frontal frames must instead all
    # match each other, so a burst stitched from two people is refused.
    outcome = run_enrolment_checks(
        db, actor=user, target_id=target_id, frames=burst, nonce=nonce
    )
    if not outcome.passed:
        # Commit first: the nonce is spent and the failure is audited even
        # though the request is refused.
        db.commit()
        raise HTTPException(
            status_code=422,
            detail=LivenessFailure(
                failure_reason=outcome.failure_reason or "verification_failed",
                message=outcome.reason,
                expected_steps=outcome.expected_steps,
                observed_sequence=outcome.observed_sequence,
            ).model_dump(by_alias=True),
        )

    # Re-enrolment replaces the previous template rather than accumulating.
    for old in db.scalars(select(FaceTemplate).where(FaceTemplate.employee_id == target_id)):
        db.delete(old)
    # Strict, unlike check-in. A check-in whose photo fails to upload should
    # still record attendance — the employee cannot fix a storage outage and
    # should not be marked absent for one. Enrolment is the opposite: the
    # reference photo is the point of the screen, and a template with no photo
    # leaves an admin unable to ever check who was enrolled.
    reference = burst[outcome.evidence_index]
    try:
        reference_key = get_evidence_store().save(
            reference, kind="enrolled", content_type="image/jpeg"
        )
    except StorageError as exc:
        raise HTTPException(
            status_code=502, detail=f"Could not save the photo: {exc}"
        ) from None

    db.add(FaceTemplate(
        employee_id=target_id,
        template_data=encrypt_embedding(outcome.template),
        enrolled_image_url=reference_key,
    ))
    record_audit(
        db, user, AuditAction.FACE_ENROLLED, "verification",
        target_entity=str(target_id), target_entity_type="user",
        description=(
            "Face enrolled" + (" by an administrator" if user.role == Role.ADMIN else "")
            + f" (challenge {', '.join(outcome.expected_steps)})"
        ),
    )
    db.commit()
    return EnrollResponse(enrolled=True, employee_id=target_id)


@router.post("/check-in", response_model=CheckInResponse, summary="Geofenced, face-verified mark")
def check_in(
    frames: list[UploadFile] = File(..., description="Challenge burst, JPEG frames"),
    nonce: str = Form(..., description="From POST /verification/challenge"),
    location: str = Form(..., description='{"lat":..,"lng":..,"accuracy":..,"timestamp":..}'),
    context: str = Form(..., description='{"siteId":"..","shiftId":".."}'),
    mark_type: MarkType = Form(default=MarkType.CHECK_IN),
    db: Session = Depends(get_db),
    user: User = Depends(require_employee),
) -> CheckInResponse:
    loc = _parse_json_field(location, "location")
    ctx = _parse_json_field(context, "context")

    try:
        device_lat = float(loc["lat"])
        device_lng = float(loc["lng"])
    except (KeyError, TypeError, ValueError):
        raise HTTPException(status_code=422, detail="location needs numeric lat and lng") from None
    accuracy = loc.get("accuracy")

    site = db.get(Site, uuid.UUID(str(ctx.get("siteId")))) if ctx.get("siteId") else None
    if site is None:
        raise HTTPException(status_code=422, detail="context.siteId does not resolve to a site")
    shift = db.get(Shift, uuid.UUID(str(ctx["shiftId"]))) if ctx.get("shiftId") else None

    now = datetime.now(timezone.utc)

    # Is this mark even a legal next step? Checked before anything is written,
    # because mark_type is a client-supplied form field: without this the app
    # could check out of a shift it never checked into, or check in twice and
    # overwrite the day's real start time.
    refusal = rejection_reason(
        db, user.user_id, mark_type, now, shift.shift_id if shift else None
    )
    if refusal:
        raise HTTPException(status_code=409, detail=refusal)

    # A malformed upload (too many frames, not JPEG, oversized) is refused
    # outright; everything after this is a recorded attempt.
    burst = read_burst(frames)

    attendance = Attendance(
        employee_id=user.user_id,
        shift_id=shift.shift_id if shift else None,
        site_id=site.site_id,
        mark_type=mark_type,
        mark_time=now,
        latitude=device_lat,
        longitude=device_lng,
        gps_accuracy=accuracy,
        attendance_status=AttendanceStatus.PRESENT,
        verification_status=VerificationStatus.PROCESSING,
    )
    db.add(attendance)
    db.flush()

    # Anti-tamper: device clock vs server clock (doc §9).
    skew = None
    device_time = None
    if loc.get("timestamp"):
        try:
            device_time = datetime.fromtimestamp(float(loc["timestamp"]) / 1000, tz=timezone.utc)
            skew = int(abs((now - device_time).total_seconds()))
        except (TypeError, ValueError, OSError):
            device_time = None
    settings = get_settings()
    db.add(
        AntiTamperCheck(
            attendance_id=attendance.attendance_id,
            device_time=device_time,
            time_difference_sec=skew,
            gps_accuracy=accuracy,
            risk_status=(
                "high" if skew is not None and skew > settings.MAX_CLOCK_SKEW_SECONDS else "low"
            ),
            remarks=None if skew is None else f"clock skew {skew}s",
        )
    )

    outcome = run_checks(
        db, actor=user, site=site, frames=burst, nonce=nonce,
        purpose="check_out" if mark_type == MarkType.CHECK_OUT else "check_in",
        latitude=device_lat, longitude=device_lng, clock_skew_seconds=skew,
    )

    # Evidence: ONE frame, the most frontal the analysis found (or the first,
    # which the protocol requires to be frontal, if it stopped earlier). Kept
    # even when the checks fail — a rejected attempt is the one an admin most
    # wants to look at. location_proof holds the raw fix rather than the
    # verdict, so it can be recomputed if a geofence radius is edited later.
    evidence_key = store_frame(
        burst[outcome.evidence_index], kind=mark_type.value, content_type="image/jpeg"
    )
    db.add(
        AttendanceEvidence(
            attendance_id=attendance.attendance_id,
            image_url=evidence_key,
            location_proof=json.dumps(
                {"lat": device_lat, "lng": device_lng, "accuracy": accuracy}
            ),
            device_info=None,
        )
    )

    # Past the fence with a burst analysed, so a face/liveness result exists
    # worth recording — including the pose trace an admin needs to see why.
    if outcome.burst is not None:
        verification = FaceVerification(
            attendance_id=attendance.attendance_id,
            captured_image_url=evidence_key,
            match_score=outcome.match_score,
            verification_result=(
                VerificationStatus.VERIFIED if outcome.face_verified
                else VerificationStatus.FAILED
            ),
        )
        db.add(verification)
        db.flush()
        db.add(liveness_record(outcome, verification_id=verification.verification_id))

    if outcome.passed:
        result = "verified"
    elif outcome.location_verified is False:
        result = "outside_geofence"
    else:
        result = "failed"

    attendance.verification_status = (
        VerificationStatus.VERIFIED if result == "verified" else VerificationStatus.FAILED
    )
    if result != "verified":
        attendance.attendance_status = AttendanceStatus.ABSENT
    db.commit()

    wrong = outcome.failure_reason in ("wrong_movement", "movement_not_held")
    return CheckInResponse(
        status=result,
        distance_m=outcome.distance_m,
        match_score=outcome.match_score,
        attendance_id=attendance.attendance_id,
        reason=outcome.reason,
        failure_reason=outcome.failure_reason,
        expected_steps=outcome.expected_steps if wrong else None,
        observed_sequence=outcome.observed_sequence if wrong else None,
    )
