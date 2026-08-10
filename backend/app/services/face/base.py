"""Pluggable face engine (doc §7.1).

Everything above this interface — the /check-in and /enroll endpoints, the
attendance writes, the audit trail — is engine-agnostic. Swapping DeepFace for
the v2 DINOv2 model, or for the ONNX engine on runtimes where TensorFlow has no
wheels, changes nothing outside this package.
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass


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


class FaceEngine(ABC):
    """Contract every implementation must satisfy."""

    name: str = "base"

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


class FaceError(RuntimeError):
    """No face found, image undecodable, or the model failed."""
