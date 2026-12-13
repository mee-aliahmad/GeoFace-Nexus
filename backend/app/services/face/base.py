"""Pluggable face engine (doc §7.1).

Everything above this interface — the /check-in and /enroll endpoints, the
attendance writes, the audit trail — is engine-agnostic. Swapping DeepFace for
the v2 DINOv2 model, or for the ONNX engine on runtimes where TensorFlow has no
wheels, changes nothing outside this package.

Two levels of API:

* `embed` / `antispoof` take raw bytes and find the face themselves — the
  original single-frame interface, still used where one frame is enough.
* `decode` / `detect` / `pose` / `embed_face` / `antispoof_face` work on one
  decoded image and one detected face. The challenge-response liveness check
  (app/services/liveness.py) uses these to analyse a burst of frames without
  decoding or detecting any frame twice.
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class AntiSpoofResult:
    is_real: bool
    score: float


@dataclass(frozen=True)
class MatchResult:
    matched: bool
    # Cosine distance: LOWER is more similar. Kept as distance rather than
    # similarity because that is what ArcFace/DeepFace report natively.
    distance: float
    threshold: float


@dataclass(frozen=True)
class DetectedFace:
    """One face found in a frame.

    `landmarks` are the detector's 5 points in IMAGE coordinates, in this
    order (confirmed against uniface 3.7.1, `face_utils.reference_alignment`
    and RetinaFace's `(5, 2)` output):

        0  eye on the image's LEFT   (the subject's right eye, unmirrored)
        1  eye on the image's RIGHT  (the subject's left eye)
        2  nose tip
        3  mouth corner on the image's LEFT
        4  mouth corner on the image's RIGHT
    """

    bbox: tuple[float, float, float, float]  # x1, y1, x2, y2
    confidence: float
    landmarks: tuple[tuple[float, float], ...]
    # Engine-private handle (e.g. the uniface Face object). Never inspected
    # outside the engine that produced it.
    native: Any = None


@dataclass(frozen=True)
class HeadPoseAngles:
    """Model-estimated head pose in degrees, in the ENGINE's own convention.

    Sign conventions are interpreted in app/services/liveness.py
    (HEADPOSE_YAW_SIGN_USER_LEFT, HEADPOSE_PITCH_SIGN_UP), not here.
    """

    yaw: float
    pitch: float


class FaceEngine(ABC):
    """Contract every implementation must satisfy."""

    name: str = "base"

    # ─── single-frame API ─────────────────────────────────────────────
    @abstractmethod
    def embed(self, image_bytes: bytes) -> list[float]:
        """Return an embedding vector for the single face in the image.

        Raises FaceError when no usable face is present.
        """

    @abstractmethod
    def antispoof(self, image_bytes: bytes) -> AntiSpoofResult:
        """Passive anti-spoof on a received frame.

        Doc §3.1: the client's livenessPassed flag is a hint only — this runs
        server-side on the actual frame because a tampered app can claim anything.
        """

    @abstractmethod
    def compare(self, a: list[float], b: list[float]) -> MatchResult:
        """Compare two embeddings against the configured threshold."""

    # ─── burst API ────────────────────────────────────────────────────
    @abstractmethod
    def decode(self, image_bytes: bytes) -> Any:
        """Decode a frame once. The result is passed back to the methods below.

        Raises FaceError when the bytes are not a decodable image.
        """

    @abstractmethod
    def detect(self, image: Any) -> list[DetectedFace]:
        """Every face found in a decoded frame, highest confidence first.

        Not filtered by FACE_DETECTOR_CONFIDENCE — the caller decides, because
        "exactly one face above the threshold" needs to see the others too.
        """

    @abstractmethod
    def pose(self, image: Any, face: DetectedFace) -> HeadPoseAngles:
        """Head pose from the model. Only called when POSE_SOURCE=headpose.

        Raises FaceError if this engine has no head-pose model loaded.
        """

    @abstractmethod
    def embed_face(self, image: Any, face: DetectedFace) -> list[float]:
        """Embedding of one already-detected face."""

    @abstractmethod
    def antispoof_face(self, image: Any, face: DetectedFace) -> AntiSpoofResult:
        """Passive anti-spoof on one already-detected face."""


class FaceError(RuntimeError):
    """No face found, image undecodable, or the model failed."""
