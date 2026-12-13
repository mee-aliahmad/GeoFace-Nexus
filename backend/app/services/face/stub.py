"""Deterministic stub engine.

Purpose: make the whole check-in loop buildable and testable without a model —
CI runs against this. It performs no real biometric verification. Never select
it in production; the factory and the app startup both log loudly when it is
active.

Identity
--------
Deterministic, not random: frames sharing their first _ID_PREFIX bytes of
payload are "the same person", so a frame enrolled and then presented at
check-in matches, and a different one does not.

Pose header (tests only)
------------------------
A frame may start with a synthetic header that describes the face in it:

    b"\\xff\\xd8\\xffSTUB" + json + b"\\n" + payload

The JPEG magic number lets it through the upload sniff. JSON keys, all optional:

    h  head turn toward the USER's left, degrees (negative = right)   default 0
    v  head tilt UP, degrees (negative = down)                         default 0
    n  number of faces in the frame                                    default 1
    c  detector confidence of the main face                            default 0.99
    o  this person's neutral pitch-ratio offset (landmark baseline)    default 0
    x  bbox centre shift in pixels, for continuity tests               default 0
    s  0 makes anti-spoof call the face fake                            default 1

From h and v the stub produces BOTH a head-pose reading and matching 5-point
landmarks, honouring the sign constants in conventions.py, so both
POSE_SOURCE values are exercised by the same frames.

The header is honoured ONLY while FACE_ENGINE=stub. Under any other setting it
is inert (and a real engine would simply fail to decode such a frame).
"""

import hashlib
import json
import math

from app.services.face.base import (
    AntiSpoofResult,
    DetectedFace,
    FaceEngine,
    FaceError,
    HeadPoseAngles,
    MatchResult,
)
from app.services.face.conventions import (
    HEADPOSE_PITCH_SIGN_UP,
    HEADPOSE_YAW_SIGN_USER_LEFT,
    LANDMARK_PITCH_SIGN_UP,
    LANDMARK_YAW_SIGN_USER_LEFT,
)

_DIMS = 128
# Payload bytes treated as the "identity" of the face; frames sharing this
# prefix are the same person at different angles.
_ID_PREFIX = 12
# Share of the vector that varies per frame. Small, so angles of one person
# cluster the way real embeddings do.
_VARIATION = 0.15

HEADER_PREFIX = b"\xff\xd8\xffSTUB"

# Synthetic face geometry, in pixels, for a 640x480 frame.
_CX, _CY, _FACE = 320.0, 240.0, 200.0
_EYE_HALF = 30.0  # inter-eye distance 60
_EYE_TO_MOUTH = 50.0
# Neutral pitch ratio for an average person; `o` shifts it per person.
_NEUTRAL_PITCH_RATIO = 0.45
# Degrees -> landmark ratio. Chosen so 20 deg of yaw is 0.25 and 12 deg of
# pitch is a 0.12 delta, i.e. both sources cross their default thresholds at
# roughly the same head angle.
_YAW_DEG_PER_RATIO = 80.0
_PITCH_DEG_PER_RATIO = 100.0


class StubImage:
    """A 'decoded' stub frame: the parsed header plus the identity payload."""

    __slots__ = ("raw", "payload", "meta")

    def __init__(self, raw: bytes, payload: bytes, meta: dict) -> None:
        self.raw = raw
        self.payload = payload
        self.meta = meta


def make_frame(payload: bytes, **meta) -> bytes:
    """Build a stub test frame. See the module docstring for the keys."""
    return HEADER_PREFIX + json.dumps(meta, separators=(",", ":")).encode() + b"\n" + payload


def _header_enabled() -> bool:
    # Imported lazily: config is cheap, but keeping the import here makes the
    # dependency obvious — the header is a test fixture gated on this setting.
    from app.core.config import get_settings

    return get_settings().FACE_ENGINE.lower() == "stub"


def _parse(image_bytes: bytes) -> StubImage:
    if not image_bytes:
        raise FaceError("Empty image")
    if image_bytes.startswith(HEADER_PREFIX) and _header_enabled():
        rest = image_bytes[len(HEADER_PREFIX):]
        head, sep, payload = rest.partition(b"\n")
        if not sep:
            raise FaceError("Malformed stub frame header")
        try:
            meta = json.loads(head)
        except json.JSONDecodeError:
            raise FaceError("Malformed stub frame header") from None
        return StubImage(image_bytes, payload, meta)
    # No header (or header disabled): one frontal face, identity = the bytes.
    return StubImage(image_bytes, image_bytes, {})


class StubFaceEngine(FaceEngine):
    name = "stub"

    def __init__(self, threshold: float) -> None:
        self.threshold = threshold

    # ─── identity ─────────────────────────────────────────────────────
    def _embedding(self, payload: bytes, whole: bytes) -> list[float]:
        # Modelled on how a real engine behaves, because the naive versions
        # produce misleading tests:
        #
        #  * Components span [-1, 1], not [0, 1]. Confined to the positive
        #    orthant every pair is ~0.75 similar, so two different people would
        #    match and the failure path could never fire.
        #  * The vector is dominated by an IDENTITY component derived from a
        #    prefix of the payload, plus a small per-frame variation. Hashing
        #    the whole image instead makes angles of one person mutually
        #    orthogonal, so a genuine face fails to match its own template.
        #
        # Real ArcFace embeddings of one person across angles sit ~0.8-0.95
        # cosine-similar, which is what this reproduces.
        identity = hashlib.sha256(payload[:_ID_PREFIX]).digest()
        variation = hashlib.sha256(whole).digest()

        raw = []
        for i in range(_DIMS):
            idx = i.to_bytes(2, "big")
            id_c = (hashlib.sha256(identity + idx).digest()[0] / 255.0) * 2.0 - 1.0
            var_c = (hashlib.sha256(variation + idx).digest()[0] / 255.0) * 2.0 - 1.0
            raw.append((1.0 - _VARIATION) * id_c + _VARIATION * var_c)

        norm = math.sqrt(sum(v * v for v in raw)) or 1.0
        return [v / norm for v in raw]

    def embed(self, image_bytes: bytes) -> list[float]:
        image = _parse(image_bytes)
        return self._embedding(image.payload, image.raw)

    def antispoof(self, image_bytes: bytes) -> AntiSpoofResult:
        image = _parse(image_bytes)
        # A stub cannot detect a spoof; it passes unless a test header says
        # otherwise. Stated plainly rather than faking a meaningful score.
        real = bool(image.meta.get("s", 1))
        return AntiSpoofResult(is_real=real, score=1.0 if real else 0.0)

    def compare(self, a: list[float], b: list[float]) -> MatchResult:
        if len(a) != len(b):
            raise FaceError("Embedding dimension mismatch")
        dot = sum(x * y for x, y in zip(a, b))
        distance = max(0.0, 1.0 - dot)
        return MatchResult(
            matched=distance <= self.threshold,
            distance=round(distance, 6),
            threshold=self.threshold,
        )

    # ─── burst API ────────────────────────────────────────────────────
    def decode(self, image_bytes: bytes) -> StubImage:
        return _parse(image_bytes)

    def detect(self, image: StubImage) -> list[DetectedFace]:
        meta = image.meta
        h = float(meta.get("h", 0.0))
        v = float(meta.get("v", 0.0))
        offset = float(meta.get("o", 0.0))
        cx = _CX + float(meta.get("x", 0.0))
        cy = _CY

        yaw_ratio = LANDMARK_YAW_SIGN_USER_LEFT * h / _YAW_DEG_PER_RATIO
        pitch_ratio = (
            _NEUTRAL_PITCH_RATIO + offset + LANDMARK_PITCH_SIGN_UP * v / _PITCH_DEG_PER_RATIO
        )
        eye_y = cy - 20.0
        mouth_y = eye_y + _EYE_TO_MOUTH
        landmarks = (
            (cx - _EYE_HALF, eye_y),
            (cx + _EYE_HALF, eye_y),
            (cx + yaw_ratio * 2 * _EYE_HALF, eye_y + pitch_ratio * _EYE_TO_MOUTH),
            (cx - 25.0, mouth_y),
            (cx + 25.0, mouth_y),
        )
        half = _FACE / 2
        main = DetectedFace(
            bbox=(cx - half, cy - half, cx + half, cy + half),
            confidence=float(meta.get("c", 0.99)),
            landmarks=landmarks,
            native={"h": h, "v": v},
        )
        faces = [main]
        # Extra faces sit well away from the main one.
        for k in range(1, int(meta.get("n", 1))):
            dx = 250.0 * k
            faces.append(DetectedFace(
                bbox=(cx + dx - half, cy - half, cx + dx + half, cy + half),
                confidence=0.95,
                landmarks=tuple((px + dx, py) for px, py in landmarks),
                native={"h": 0.0, "v": 0.0},
            ))
        return faces

    def pose(self, image: StubImage, face: DetectedFace) -> HeadPoseAngles:
        h = face.native["h"]
        v = face.native["v"]
        return HeadPoseAngles(
            yaw=HEADPOSE_YAW_SIGN_USER_LEFT * h,
            pitch=HEADPOSE_PITCH_SIGN_UP * v,
        )

    def embed_face(self, image: StubImage, face: DetectedFace) -> list[float]:
        return self._embedding(image.payload, image.raw)

    def antispoof_face(self, image: StubImage, face: DetectedFace) -> AntiSpoofResult:
        real = bool(image.meta.get("s", 1))
        return AntiSpoofResult(is_real=real, score=1.0 if real else 0.0)
