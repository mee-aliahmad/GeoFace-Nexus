"""Challenge-response liveness: request/response shapes (camelCase on the wire)."""

import uuid
from datetime import datetime
from typing import Literal

from app.schemas.base import APIModel

ChallengePurpose = Literal["check_in", "check_out", "alert_response", "enrolment"]
ChallengeStep = Literal["turn_left", "turn_right", "look_up", "look_down"]


class ChallengeRequest(APIModel):
    purpose: ChallengePurpose
    # Required for alert_response: the alert being answered.
    alert_id: uuid.UUID | None = None
    # Admins only, enrolment only: the employee being enrolled.
    employee_id: uuid.UUID | None = None


class ChallengeOut(APIModel):
    nonce: str
    steps: list[ChallengeStep]
    expires_at: datetime


class LivenessFailure(APIModel):
    """Body of a 422 from /enroll when the liveness checks fail."""

    failure_reason: str
    message: str | None = None
    expected_steps: list[str] | None = None
    observed_sequence: list[str] | None = None
