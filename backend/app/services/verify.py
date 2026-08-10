"""The three checks, in one place.

Check-in and session-alert responses ask exactly the same question — is this
enrolled employee, live, inside the fence, right now — so they share one
implementation. Before this existed, /alerts/{id}/respond set all three flags
to True without looking at anything, which made a "verified" alert worthless as
evidence.

Each result is tri-state to match the columns it lands in: None means the check
never ran because an earlier gate already failed.
"""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.crypto import decrypt_embedding
from app.models.attendance import FaceTemplate
from app.models.site import Site
from app.services.face import FaceError, get_face_engine
from app.services.geofence import check_geofence


@dataclass
class VerifyOutcome:
    location_verified: bool | None = None
    face_verified: bool | None = None
    liveness_verified: bool | None = None
    match_score: float | None = None
    distance_m: float = 0.0
    radius_m: int = 0
    reason: str | None = None

    @property
    def passed(self) -> bool:
        return bool(self.location_verified and self.face_verified and self.liveness_verified)


def run_checks(
    db: Session,
    *,
    site: Site,
    employee_id,
    image: bytes,
    latitude: float,
    longitude: float,
    liveness_hint: bool,
) -> VerifyOutcome:
    """Geofence, then anti-spoof, then match. Ordered cheapest-first.

    Gates short-circuit: there is no point matching a face against a template
    when the device is two kilometres from the site, and leaving the later
    checks as None records honestly that they were never attempted.
    """
    fence = check_geofence(
        float(site.latitude), float(site.longitude), site.geofence_radius_meters,
        latitude, longitude,
    )
    outcome = VerifyOutcome(
        location_verified=fence.inside,
        distance_m=fence.distance_m,
        radius_m=fence.radius_m,
    )
    if not fence.inside:
        outcome.reason = f"{fence.distance_m}m from site, limit {fence.radius_m}m"
        return outcome

    engine = get_face_engine()
    try:
        spoof = engine.antispoof(image)
        # The client's own liveness result is a hint; the server's passive
        # anti-spoof on the frame that actually arrived is the verdict
        # (doc §3.1). A client claiming success cannot override a spoof.
        outcome.liveness_verified = bool(spoof.is_real)
        if not spoof.is_real:
            outcome.reason = "Anti-spoof check failed"
            return outcome

        template_row = db.scalar(
            select(FaceTemplate).where(FaceTemplate.employee_id == employee_id)
        )
        if template_row is None:
            outcome.face_verified = False
            outcome.reason = "No enrolled face template"
            return outcome

        match = engine.compare(engine.embed(image), decrypt_embedding(template_row.template_data))
    except FaceError as exc:
        outcome.face_verified = False
        outcome.reason = str(exc)
        return outcome

    outcome.match_score = match.distance
    outcome.face_verified = bool(match.matched)
    if not match.matched:
        outcome.reason = "Face did not match enrolled template"
    return outcome
