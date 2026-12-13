"""Server-issued, server-verified challenge-response liveness.

The phone used to play scripted prompts ("blink twice", "turn left") that the
server never checked. Now:

1. The server issues a challenge: 2-3 distinct head movements in random order,
   bound to a one-time nonce that expires (issue_challenge).
2. The phone captures a burst of frames while the person follows it.
3. The server checks, on the frames that actually arrived, that the requested
   movements happened, in order, by one continuous live face — and (for
   check-in / alerts) that it is the enrolled person (analyze_burst).

Everything here is engine-agnostic; it talks to app/services/face through the
burst API (decode / detect / pose / embed_face / antispoof_face).

Pose
----
POSE_SOURCE picks where per-frame yaw/pitch come from, and is fixed for the
process (logged at startup, never switched at runtime):

* headpose  — uniface's head-pose model, degrees. Absolute.
* landmarks — ratios from the detector's 5 landmarks. Pitch is measured
  RELATIVE to the person's own baseline, taken from the frontal frames at the
  start of the burst, because neutral nose-to-mouth geometry varies a lot
  between people.

Sign conventions (which sign is left/right/up/down) live in
app/services/face/conventions.py with instructions for flipping them.

Every frame is classified as exactly one of frontal / left / right / up / down
/ ambiguous. A direction counts only when its axis clearly passes its
threshold AND dominates the other axis by POSE_DOMINANCE_RATIO (after each is
normalised by its own threshold) — so a diagonal or borderline frame is
ambiguous and ignored rather than counted.
"""

from __future__ import annotations

import logging
import math
import secrets
import statistics
import time
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.attendance import LivenessChallenge
from app.services.face.base import DetectedFace, FaceEngine, FaceError
from app.services.face.conventions import (
    HEADPOSE_PITCH_SIGN_UP,
    HEADPOSE_YAW_SIGN_USER_LEFT,
    LANDMARK_PITCH_SIGN_UP,
    LANDMARK_YAW_SIGN_USER_LEFT,
)

logger = logging.getLogger(__name__)

# ─── Vocabulary ────────────────────────────────────────────────────────
STEPS: tuple[str, ...] = ("turn_left", "turn_right", "look_up", "look_down")
STEP_LABEL = {"turn_left": "left", "turn_right": "right", "look_up": "up", "look_down": "down"}
LABEL_STEP = {v: k for k, v in STEP_LABEL.items()}
PURPOSES: tuple[str, ...] = ("check_in", "check_out", "alert_response", "enrolment")

FRONTAL, AMBIGUOUS = "frontal", "ambiguous"

# Machine-readable failure reasons, shared with the API and the frontend.
CHALLENGE_INVALID = "challenge_invalid"
CHALLENGE_EXPIRED = "challenge_expired"
CHALLENGE_REUSED = "challenge_reused"
TOO_FEW_FRAMES = "too_few_frames"
UNREADABLE_FRAME = "unreadable_frame"
NO_FACE = "no_face"
MULTIPLE_FACES = "multiple_faces"
FACE_DISCONTINUITY = "face_discontinuity"
NO_FRONTAL_START = "no_frontal_start"
WRONG_MOVEMENT = "wrong_movement"
MOVEMENT_NOT_HELD = "movement_not_held"
IDENTITY_MISMATCH = "identity_mismatch"
SPOOF_DETECTED = "spoof_detected"
POSE_UNAVAILABLE = "pose_unavailable"

MESSAGES = {
    CHALLENGE_INVALID: "This verification request is not valid. Start again.",
    CHALLENGE_EXPIRED: "The challenge expired. Start again.",
    CHALLENGE_REUSED: "This challenge was already used. Start again.",
    TOO_FEW_FRAMES: "Not enough frames were captured.",
    UNREADABLE_FRAME: "A captured frame could not be read.",
    NO_FACE: "No face was found in part of the capture.",
    MULTIPLE_FACES: "More than one face was in the frame.",
    FACE_DISCONTINUITY: "The face in the capture was not continuous.",
    NO_FRONTAL_START: "Start by looking straight at the camera.",
    WRONG_MOVEMENT: "The head movements did not match the instructions.",
    MOVEMENT_NOT_HELD: "A movement was too brief to count.",
    IDENTITY_MISMATCH: "The face did not match.",
    SPOOF_DETECTED: "The face did not pass the live-person check.",
    POSE_UNAVAILABLE: "Head pose could not be measured.",
}


# ═══ Challenges ════════════════════════════════════════════════════════
class ChallengeRateLimited(Exception):
    def __init__(self, retry_after: int) -> None:
        super().__init__(f"Retry after {retry_after}s")
        self.retry_after = retry_after


def _step_count() -> int:
    count = get_settings().CHALLENGE_STEP_COUNT
    if count not in (2, 3):
        raise ValueError(f"CHALLENGE_STEP_COUNT must be 2 or 3, got {count}")
    return count


def issue_challenge(
    db: Session, *, user_id, purpose: str, related_id=None
) -> LivenessChallenge:
    """Issue a fresh challenge, superseding any of the user's unused ones.

    Raises ChallengeRateLimited if the user asked less than
    CHALLENGE_MIN_INTERVAL_SECONDS ago. Does not commit.
    """
    if purpose not in PURPOSES:
        raise ValueError(f"Unknown purpose {purpose!r}")
    settings = get_settings()
    now = datetime.now(timezone.utc)

    last = db.scalar(
        select(func.max(LivenessChallenge.created_at)).where(
            LivenessChallenge.user_id == user_id
        )
    )
    if last is not None:
        waited = (now - last).total_seconds()
        if waited < settings.CHALLENGE_MIN_INTERVAL_SECONDS:
            raise ChallengeRateLimited(
                max(1, math.ceil(settings.CHALLENGE_MIN_INTERVAL_SECONDS - waited))
            )

    # Supersede: an older unused challenge simply expires now. Only the newest
    # one is ever live, so a captured nonce cannot be stockpiled.
    db.execute(
        update(LivenessChallenge)
        .where(
            LivenessChallenge.user_id == user_id,
            LivenessChallenge.used_at.is_(None),
            LivenessChallenge.expires_at > now,
        )
        .values(expires_at=now)
    )

    # Distinct steps in random order, from the OS CSPRNG — a predictable
    # challenge could be pre-recorded.
    steps = secrets.SystemRandom().sample(STEPS, _step_count())
    challenge = LivenessChallenge(
        user_id=user_id,
        nonce=secrets.token_urlsafe(32),
        steps=steps,
        purpose=purpose,
        related_id=related_id,
        created_at=now,
        expires_at=now + timedelta(seconds=settings.CHALLENGE_TTL_SECONDS),
    )
    db.add(challenge)
    db.flush()
    return challenge


def consume_challenge(
    db: Session, *, nonce: str, user_id, purpose: str, related_id=None
) -> tuple[LivenessChallenge | None, str | None]:
    """Atomically mark a challenge used. Returns (challenge, None) or (None, reason).

    One conditional UPDATE does both the check and the claim, so two
    concurrent submissions of the same nonce cannot both succeed: Postgres
    row-locks the first, and the second re-evaluates `used_at IS NULL` after
    it commits and matches nothing. A nonce for another user or purpose is
    never claimed — it is reported as invalid and left untouched.
    """
    now = datetime.now(timezone.utc)
    conditions = [
        LivenessChallenge.nonce == nonce,
        LivenessChallenge.user_id == user_id,
        LivenessChallenge.purpose == purpose,
        LivenessChallenge.used_at.is_(None),
        LivenessChallenge.expires_at > now,
    ]
    if purpose in ("alert_response", "enrolment"):
        conditions.append(LivenessChallenge.related_id == related_id)

    claimed = db.execute(
        update(LivenessChallenge)
        .where(*conditions)
        .values(used_at=now)
        .returning(LivenessChallenge.challenge_id)
        .execution_options(synchronize_session=False)
    ).scalar_one_or_none()
    if claimed is not None:
        return db.get(LivenessChallenge, claimed), None

    row = db.scalar(select(LivenessChallenge).where(LivenessChallenge.nonce == nonce))
    if (
        row is None
        or row.user_id != user_id
        or row.purpose != purpose
        or (purpose in ("alert_response", "enrolment") and row.related_id != related_id)
    ):
        return None, CHALLENGE_INVALID
    if row.used_at is not None:
        return None, CHALLENGE_REUSED
    return None, CHALLENGE_EXPIRED


# ═══ Burst analysis ════════════════════════════════════════════════════
@dataclass
class _Thresholds:
    """One source's thresholds, so classification is source-agnostic."""

    yaw_turn: float
    pitch_up: float
    pitch_down: float
    frontal_yaw: float
    frontal_pitch: float


def _thresholds(source: str) -> _Thresholds:
    s = get_settings()
    if source == "headpose":
        return _Thresholds(
            s.YAW_TURN_DEG, s.PITCH_UP_DEG, s.PITCH_DOWN_DEG,
            s.FRONTAL_MAX_DEG, s.FRONTAL_MAX_DEG,
        )
    return _Thresholds(
        s.YAW_TURN_THRESHOLD, s.PITCH_DELTA_THRESHOLD, s.PITCH_DELTA_THRESHOLD,
        s.FRONTAL_YAW_MAX, s.FRONTAL_PITCH_MAX_DELTA,
    )


def pose_source() -> str:
    source = get_settings().POSE_SOURCE.lower()
    if source not in ("headpose", "landmarks"):
        raise ValueError(f"Unknown POSE_SOURCE={source!r}")
    return source


def landmark_ratios(face: DetectedFace) -> tuple[float, float]:
    """(yaw_ratio, pitch_ratio) from the 5 landmarks. See conventions.py."""
    (lx, ly), (rx, ry), (nx, ny), (mlx, mly), (mrx, mry) = face.landmarks[:5]
    eye_mid_x, eye_mid_y = (lx + rx) / 2, (ly + ry) / 2
    mouth_mid_y = (mly + mry) / 2
    inter_eye = math.hypot(rx - lx, ry - ly)
    eye_to_mouth = mouth_mid_y - eye_mid_y
    if inter_eye < 1e-6 or abs(eye_to_mouth) < 1e-6:
        raise FaceError("Degenerate landmarks")
    return (nx - eye_mid_x) / inter_eye, (ny - eye_mid_y) / eye_to_mouth


def classify(dy: float, dp: float, t: _Thresholds) -> str:
    """One label from user-centric deviations.

    dy > 0 means turned toward the user's LEFT; dp > 0 means tilted UP. Both are
    already sign-corrected, so this function is the same for both sources.
    """
    if abs(dy) <= t.frontal_yaw and abs(dp) <= t.frontal_pitch:
        return FRONTAL
    ny = abs(dy) / t.yaw_turn
    np_ = abs(dp) / (t.pitch_up if dp > 0 else t.pitch_down)
    ratio = get_settings().POSE_DOMINANCE_RATIO
    if ny >= 1.0 and ny >= ratio * np_:
        return "left" if dy > 0 else "right"
    if np_ >= 1.0 and np_ >= ratio * ny:
        return "up" if dp > 0 else "down"
    return AMBIGUOUS


def _normalised(dy: float, dp: float, t: _Thresholds) -> float:
    """How far from frontal, in units of each axis's own threshold."""
    return max(abs(dy) / t.yaw_turn, abs(dp) / (t.pitch_up if dp > 0 else t.pitch_down))


def samples_for_frames(raw_frames: int, stride: int) -> int:
    """Pose samples needed to span `raw_frames` consecutive raw frames.

    k consecutive samples taken every `stride` frames span (k-1)*stride + 1
    raw frames, so k = ceil((raw_frames - 1) / stride) + 1. With stride 1 this
    is just raw_frames.
    """
    return max(1, math.ceil(max(0, raw_frames - 1) / max(1, stride)) + 1)


@dataclass
class _Frame:
    index: int
    image: object
    face: DetectedFace
    raw_yaw: float | None = None    # degrees or ratio, as the source reports
    raw_pitch: float | None = None  # degrees, or ratio (landmarks)
    dy: float | None = None         # user-centric: + = user's left
    dp: float | None = None         # user-centric: + = up
    label: str | None = None        # None = not pose-sampled (stride)


@dataclass
class BurstResult:
    passed: bool
    failure_reason: str | None
    message: str | None
    expected_steps: list[str]
    observed_sequence: list[str] = field(default_factory=list)
    pose_source: str = ""
    frames_received: int = 0
    trace: list[dict] = field(default_factory=list)
    # Index of the most frontal frame — the evidence image and the main match.
    best_index: int | None = None
    movement_ok: bool | None = None
    identity_ok: bool | None = None
    spoof_ok: bool | None = None
    spoof_score: float | None = None
    match_score: float | None = None
    # Enrolment: the template to store.
    template: list[float] | None = None
    timings_ms: dict[str, float] = field(default_factory=dict)

    @property
    def liveness_ok(self) -> bool:
        return bool(self.movement_ok and self.spoof_ok)


def _bbox_continuous(a: DetectedFace, b: DetectedFace) -> bool:
    s = get_settings()
    ax1, ay1, ax2, ay2 = a.bbox
    bx1, by1, bx2, by2 = b.bbox
    aw, bw = ax2 - ax1, bx2 - bx1
    area_a, area_b = aw * (ay2 - ay1), bw * (by2 - by1)
    if area_a <= 0 or area_b <= 0:
        return False
    if min(area_a, area_b) / max(area_a, area_b) < s.CONTINUITY_MIN_AREA_RATIO:
        return False
    shift = math.hypot((ax1 + ax2) / 2 - (bx1 + bx2) / 2, (ay1 + ay2) / 2 - (by1 + by2) / 2)
    return shift <= s.CONTINUITY_MAX_CENTER_SHIFT * max(aw, bw)


def _collapse(labels: list[str]) -> list[str]:
    out: list[str] = []
    for label in labels:
        if not out or out[-1] != label:
            out.append(label)
    return out


def analyze_burst(
    engine: FaceEngine,
    frames: list[bytes],
    steps: list[str],
    *,
    template: list[float] | None = None,
    enrol: bool = False,
) -> BurstResult:
    """Verify a challenge burst. `template` for matching; `enrol=True` to build one.

    Order, cheapest first: frame count -> decode -> detect (one face per frame)
    -> continuity -> pose -> movement sequence -> identity -> anti-spoof.
    """
    settings = get_settings()
    source = pose_source()
    t = _thresholds(source)
    stride = max(1, settings.POSE_FRAME_STRIDE)
    timings = {"decode": 0.0, "detect": 0.0, "pose": 0.0, "embed": 0.0, "antispoof": 0.0}
    started = time.perf_counter()

    result = BurstResult(
        passed=False, failure_reason=None, message=None,
        expected_steps=list(steps), pose_source=source, frames_received=len(frames),
    )

    def fail(reason: str, detail: str | None = None) -> BurstResult:
        result.failure_reason = reason
        result.message = detail or MESSAGES.get(reason)
        return finish()

    def finish() -> BurstResult:
        timings["total"] = (time.perf_counter() - started) * 1000
        result.timings_ms = {k: round(v, 1) for k, v in timings.items()}
        logger.info(
            "liveness burst source=%s frames=%d stride=%d result=%s "
            "decode=%.0fms detect=%.0fms pose=%.0fms embed=%.0fms antispoof=%.0fms total=%.0fms",
            source, len(frames), stride, result.failure_reason or "passed",
            timings["decode"], timings["detect"], timings["pose"],
            timings["embed"], timings["antispoof"], timings["total"],
        )
        return result

    if len(frames) < settings.CHALLENGE_MIN_FRAMES:
        return fail(
            TOO_FEW_FRAMES,
            f"{len(frames)} frames received, at least {settings.CHALLENGE_MIN_FRAMES} needed.",
        )

    # ─── decode + detect: exactly one confident face per frame ─────────
    analysed: list[_Frame] = []
    for i, data in enumerate(frames):
        t0 = time.perf_counter()
        try:
            image = engine.decode(data)
        except FaceError:
            timings["decode"] += (time.perf_counter() - t0) * 1000
            return fail(UNREADABLE_FRAME, f"Frame {i + 1} could not be read.")
        t1 = time.perf_counter()
        timings["decode"] += (t1 - t0) * 1000
        try:
            faces = engine.detect(image)
        except FaceError as exc:
            timings["detect"] += (time.perf_counter() - t1) * 1000
            return fail(NO_FACE, f"Frame {i + 1}: {exc}")
        timings["detect"] += (time.perf_counter() - t1) * 1000

        confident = [f for f in faces if f.confidence >= settings.FACE_DETECTOR_CONFIDENCE]
        if not confident:
            return fail(NO_FACE, f"No clear face in frame {i + 1}.")
        if len(confident) > 1:
            return fail(MULTIPLE_FACES, f"{len(confident)} faces in frame {i + 1}.")
        analysed.append(_Frame(index=i, image=image, face=confident[0]))

    # ─── continuity: one face moving smoothly, no jumps ────────────────
    # Checked over EVERY frame, including extreme-pose ones that are never
    # identity-matched, so a face swapped in mid-turn still breaks the chain.
    for prev, cur in zip(analysed, analysed[1:]):
        if not _bbox_continuous(prev.face, cur.face):
            return fail(
                FACE_DISCONTINUITY,
                f"The face jumped between frames {prev.index + 1} and {cur.index + 1}.",
            )

    # ─── pose on every stride-th frame ─────────────────────────────────
    sampled = analysed[::stride]
    t0 = time.perf_counter()
    try:
        for fr in sampled:
            if source == "headpose":
                angles = engine.pose(fr.image, fr.face)
                fr.raw_yaw, fr.raw_pitch = angles.yaw, angles.pitch
                fr.dy = HEADPOSE_YAW_SIGN_USER_LEFT * angles.yaw
                fr.dp = HEADPOSE_PITCH_SIGN_UP * angles.pitch
            else:
                fr.raw_yaw, fr.raw_pitch = landmark_ratios(fr.face)
    except FaceError as exc:
        timings["pose"] += (time.perf_counter() - t0) * 1000
        return fail(POSE_UNAVAILABLE, str(exc))
    timings["pose"] += (time.perf_counter() - t0) * 1000

    frontal_needed = samples_for_frames(settings.CHALLENGE_MIN_FRONTAL_FRAMES, stride)
    hold_needed = samples_for_frames(settings.CHALLENGE_MIN_STEP_FRAMES, stride)

    if source == "landmarks":
        # Per-user pitch baseline from the leading frames, which the protocol
        # requires to be frontal. They must be yaw-frontal and agree with each
        # other on pitch, or there is no trustworthy baseline to measure from.
        lead = sampled[:frontal_needed]
        if len(lead) < frontal_needed or any(
            abs(LANDMARK_YAW_SIGN_USER_LEFT * fr.raw_yaw) > t.frontal_yaw for fr in lead
        ):
            result.trace = _trace(sampled)
            return fail(NO_FRONTAL_START)
        baseline = statistics.median(fr.raw_pitch for fr in lead)
        if max(abs(fr.raw_pitch - baseline) for fr in lead) > t.frontal_pitch:
            result.trace = _trace(sampled)
            return fail(NO_FRONTAL_START)
        for fr in sampled:
            fr.dy = LANDMARK_YAW_SIGN_USER_LEFT * fr.raw_yaw
            fr.dp = LANDMARK_PITCH_SIGN_UP * (fr.raw_pitch - baseline)

    for fr in sampled:
        fr.label = classify(fr.dy, fr.dp, t)
    result.trace = _trace(sampled)

    # ─── movement sequence ─────────────────────────────────────────────
    runs: list[tuple[str, int]] = []
    for fr in sampled:
        if runs and runs[-1][0] == fr.label:
            runs[-1] = (fr.label, runs[-1][1] + 1)
        else:
            runs.append((fr.label, 1))

    if not runs or runs[0][0] != FRONTAL or runs[0][1] < frontal_needed:
        return fail(NO_FRONTAL_START)

    directional = [(label, n) for label, n in runs if label not in (FRONTAL, AMBIGUOUS)]
    held = _collapse([label for label, n in directional if n >= hold_needed])
    seen = _collapse([label for label, _ in directional])
    expected = [STEP_LABEL[s] for s in steps]
    result.observed_sequence = [LABEL_STEP[label] for label in held]

    if held != expected:
        result.movement_ok = False
        if seen == expected:
            result.observed_sequence = [LABEL_STEP[label] for label in seen]
            return fail(MOVEMENT_NOT_HELD)
        return fail(WRONG_MOVEMENT)
    result.movement_ok = True

    # ─── identity ──────────────────────────────────────────────────────
    frontal = [fr for fr in sampled if fr.label == FRONTAL]
    best = min(frontal, key=lambda fr: _normalised(fr.dy, fr.dp, t))
    result.best_index = best.index
    # Frontal frames always; direction frames only while the pose is moderate
    # enough for ArcFace to stay reliable. Extreme-pose frames are covered by
    # the continuity check instead.
    to_embed = [
        fr for fr in sampled
        if fr.label == FRONTAL
        or (
            fr.label not in (AMBIGUOUS, None)
            and _normalised(fr.dy, fr.dp, t) <= settings.IDENTITY_MAX_POSE_FACTOR
        )
    ]
    t0 = time.perf_counter()
    try:
        embeddings = {fr.index: engine.embed_face(fr.image, fr.face) for fr in to_embed}
    except FaceError as exc:
        timings["embed"] += (time.perf_counter() - t0) * 1000
        result.identity_ok = False
        return fail(IDENTITY_MISMATCH, str(exc))

    if enrol:
        # No template yet: the frontal frames must agree with EACH OTHER.
        frontal_vectors = [embeddings[fr.index] for fr in frontal]
        worst = 0.0
        for i in range(len(frontal_vectors)):
            for j in range(i + 1, len(frontal_vectors)):
                m = engine.compare(frontal_vectors[i], frontal_vectors[j])
                worst = max(worst, m.distance)
                if not m.matched:
                    timings["embed"] += (time.perf_counter() - t0) * 1000
                    result.identity_ok = False
                    result.match_score = m.distance
                    return fail(
                        IDENTITY_MISMATCH,
                        "The frontal frames do not all show the same person.",
                    )
        vectors = list(embeddings.values())
        dims = len(vectors[0])
        mean = [sum(v[k] for v in vectors) / len(vectors) for k in range(dims)]
        norm = math.sqrt(sum(x * x for x in mean)) or 1.0
        result.template = [x / norm for x in mean]
        result.match_score = worst
    else:
        if template is None:
            raise ValueError("analyze_burst needs a template unless enrol=True")
        main = engine.compare(embeddings[best.index], template)
        result.match_score = main.distance
        if not main.matched:
            timings["embed"] += (time.perf_counter() - t0) * 1000
            result.identity_ok = False
            return fail(IDENTITY_MISMATCH, "Face did not match the enrolled template.")
        for idx, vec in embeddings.items():
            if not engine.compare(vec, template).matched:
                timings["embed"] += (time.perf_counter() - t0) * 1000
                result.identity_ok = False
                return fail(
                    IDENTITY_MISMATCH, f"Frame {idx + 1} did not match the enrolled template."
                )
    timings["embed"] += (time.perf_counter() - t0) * 1000
    result.identity_ok = True

    # ─── anti-spoof on the most frontal frames ─────────────────────────
    count = max(2, min(3, settings.CHALLENGE_ANTISPOOF_FRAMES))
    most_frontal = sorted(frontal, key=lambda fr: _normalised(fr.dy, fr.dp, t))[:count]
    t0 = time.perf_counter()
    try:
        scores = [engine.antispoof_face(fr.image, fr.face) for fr in most_frontal]
    except FaceError as exc:
        timings["antispoof"] += (time.perf_counter() - t0) * 1000
        result.spoof_ok = False
        return fail(SPOOF_DETECTED, str(exc))
    timings["antispoof"] += (time.perf_counter() - t0) * 1000
    result.spoof_score = min(s.score for s in scores)
    result.spoof_ok = all(s.is_real for s in scores)
    if not result.spoof_ok:
        return fail(SPOOF_DETECTED)

    result.passed = True
    return finish()


def _trace(sampled: list[_Frame]) -> list[dict]:
    return [
        {
            "i": fr.index,
            "yaw": None if fr.dy is None else round(fr.dy, 4),
            "pitch": None if fr.dp is None else round(fr.dp, 4),
            "rawYaw": None if fr.raw_yaw is None else round(fr.raw_yaw, 4),
            "rawPitch": None if fr.raw_pitch is None else round(fr.raw_pitch, 4),
            "label": fr.label,
        }
        for fr in sampled
    ]
