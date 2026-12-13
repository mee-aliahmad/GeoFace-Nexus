"""Check-in and enrolment — the core loop (doc §3.1, §7.1).

The server verdict is authoritative. `livenessPassed` from the client is
recorded but never trusted: the passive anti-spoof re-runs here on the frame
that actually arrived.
"""

import json
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_employee
from app.core.config import get_settings
from app.core.crypto import encrypt_embedding
from app.db.session import get_db
from app.models.attendance import (
    AntiTamperCheck,
    Attendance,
    AttendanceEvidence,
    FaceTemplate,
    FaceVerification,
    LivenessCheck,
)
from app.models.enums import AttendanceStatus, MarkType, Role, VerificationStatus
from app.models.shift import Shift
from app.models.site import Site
from app.models.user import User
from app.schemas.base import APIModel
from app.services.face import FaceError, get_face_engine
from app.services.attendance_state import rejection_reason
from app.services.storage import StorageError, get_evidence_store, store_frame
from app.services.verify import run_checks

router = APIRouter(tags=["verification"])


class CheckInResponse(APIModel):
    status: str  # verified | failed | outside_geofence
    distance_m: float
    match_score: float | None = None
    attendance_id: uuid.UUID | None = None
    reason: str | None = None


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


@router.post("/enroll", response_model=EnrollResponse, status_code=status.HTTP_201_CREATED,
             summary="Enrol face template from captured frames")
def enroll(
    frames: list[UploadFile] = File(..., description="Face frames, 3 angles"),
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
    if not frames:
        raise HTTPException(status_code=422, detail="At least one frame is required")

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

    engine = get_face_engine()
    embeddings = []
    reference: tuple[bytes, str | None] | None = None
    for frame in frames:
        data = frame.file.read()
        try:
            embeddings.append(engine.embed(data))
        except FaceError as exc:
            raise HTTPException(status_code=422, detail=f"Unusable frame: {exc}") from None
        # Keep the first usable angle as the reference photo, so an admin
        # reviewing a capture has something to compare it against.
        if reference is None:
            reference = (data, frame.content_type)

    # Average the per-angle embeddings into one template, then re-normalise so
    # cosine distance stays comparable with a single-frame embedding.
    dims = len(embeddings[0])
    mean = [sum(e[i] for e in embeddings) / len(embeddings) for i in range(dims)]
    norm = sum(v * v for v in mean) ** 0.5 or 1.0
    template = [v / norm for v in mean]

    # Re-enrolment replaces the previous template rather than accumulating.
    for old in db.scalars(select(FaceTemplate).where(FaceTemplate.employee_id == target_id)):
        db.delete(old)
    # Strict, unlike check-in. A check-in whose photo fails to upload should
    # still record attendance — the employee cannot fix a storage outage and
    # should not be marked absent for one. Enrolment is the opposite: the
    # reference photo is the point of the screen, and a template with no photo
    # leaves an admin unable to ever check who was enrolled.
    try:
        reference_key = (
            get_evidence_store().save(
                reference[0], kind="enrolled", content_type=reference[1]
            )
            if reference else None
        )
    except StorageError as exc:
        raise HTTPException(
            status_code=502, detail=f"Could not save the photo: {exc}"
        ) from None

    db.add(FaceTemplate(
        employee_id=target_id,
        template_data=encrypt_embedding(template),
        enrolled_image_url=reference_key,
    ))
    db.commit()
    return EnrollResponse(enrolled=True, employee_id=target_id)


@router.post("/check-in", response_model=CheckInResponse, summary="Geofenced, face-verified mark")
def check_in(
    frame: UploadFile = File(...),
    location: str = Form(..., description='{"lat":..,"lng":..,"accuracy":..,"timestamp":..}'),
    context: str = Form(..., description='{"siteId":"..","shiftId":".."}'),
    liveness_passed: bool = Form(default=False, alias="livenessPassed"),
    mark_type: MarkType = Form(default=MarkType.CHECK_IN),
    db: Session = Depends(get_db),
    user: User = Depends(require_employee),
) -> CheckInResponse:
    settings = get_settings()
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

    # Read the frame after that gate but before the verification ones. A
    # rejected verification is the attempt an admin most wants to look at, so
    # the image is kept even when the checks fail.
    image = frame.file.read()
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

    # Evidence, recorded up front so it survives every early return below.
    # location_proof holds the raw fix rather than the verdict: the verdict can
    # be recomputed from it if a geofence radius is edited later.
    evidence_key = store_frame(image, kind=mark_type.value, content_type=frame.content_type)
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

    # Anti-tamper: device clock vs server clock (doc §9).
    skew = None
    device_time = None
    if loc.get("timestamp"):
        try:
            device_time = datetime.fromtimestamp(float(loc["timestamp"]) / 1000, tz=timezone.utc)
            skew = int(abs((now - device_time).total_seconds()))
        except (TypeError, ValueError, OSError):
            device_time = None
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

    distance_m = 0.0

    def finish(result: str, reason: str | None, score: float | None) -> CheckInResponse:
        attendance.verification_status = (
            VerificationStatus.VERIFIED if result == "verified" else VerificationStatus.FAILED
        )
        if result != "verified":
            attendance.attendance_status = AttendanceStatus.ABSENT
        db.commit()
        return CheckInResponse(
            status=result, distance_m=distance_m, match_score=score,
            attendance_id=attendance.attendance_id, reason=reason,
        )

    if skew is not None and skew > settings.MAX_CLOCK_SKEW_SECONDS:
        return finish("failed", f"Device clock differs from server by {skew}s", None)

    outcome = run_checks(
        db, site=site, employee_id=user.user_id, image=image,
        latitude=device_lat, longitude=device_lng, liveness_hint=liveness_passed,
    )
    distance_m = outcome.distance_m

    if outcome.location_verified is False:
        return finish("outside_geofence", outcome.reason, None)

    # Past the fence, so a face check ran and has a result worth recording.
    verification = FaceVerification(
        attendance_id=attendance.attendance_id,
        captured_image_url=evidence_key,
        match_score=outcome.match_score,
        verification_result=(
            VerificationStatus.VERIFIED if outcome.face_verified else VerificationStatus.FAILED
        ),
    )
    db.add(verification)
    db.flush()
    db.add(
        LivenessCheck(
            verification_id=verification.verification_id,
            # The client's claim, kept for comparison against the server verdict.
            blink_detected=liveness_passed,
            movement_detected=liveness_passed,
            liveness_result=bool(outcome.liveness_verified),
        )
    )

    if not outcome.passed:
        return finish("failed", outcome.reason, outcome.match_score)
    return finish("verified", None, outcome.match_score)
