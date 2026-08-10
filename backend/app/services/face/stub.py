"""Deterministic stub engine.

Purpose: make the whole check-in loop buildable and testable without a model —
CI runs against this, and it is the default until a real engine is configured.

Deterministic, not random: the same image always produces the same embedding,
so a frame enrolled and then presented at check-in matches, and a different
frame does not. That makes the endpoint's success *and* failure paths testable.

It performs no real biometric verification. Never select it in production; the
factory logs loudly when it is active.
"""

import hashlib
import math

from app.services.face.base import AntiSpoofResult, FaceEngine, FaceError, MatchResult

_DIMS = 128
# Bytes treated as the "identity" of the face; frames sharing this prefix are
# the same person at different angles.
_ID_PREFIX = 12
# Share of the vector that varies per frame. Small, so angles of one person
# cluster the way real embeddings do.
_VARIATION = 0.15


class StubFaceEngine(FaceEngine):
    name = "stub"

    def __init__(self, threshold: float) -> None:
        self.threshold = threshold

    def embed(self, image_bytes: bytes) -> list[float]:
        if not image_bytes:
            raise FaceError("Empty image")

        # Modelled on how a real engine behaves, because the naive versions
        # produce misleading tests:
        #
        #  * Components span [-1, 1], not [0, 1]. Confined to the positive
        #    orthant every pair is ~0.75 similar, so two different people would
        #    match and the failure path could never fire.
        #  * The vector is dominated by an IDENTITY component derived from a
        #    prefix of the bytes, plus a small per-frame variation. Hashing the
        #    whole image instead makes three angles of one person mutually
        #    orthogonal, so the enrolment centroid lands ~0.42 from each frame
        #    and a genuine face fails to match its own template.
        #
        # Real ArcFace embeddings of one person across angles sit ~0.8-0.95
        # cosine-similar, which is what this reproduces. Test frames therefore
        # represent "the same person" by sharing their first _ID_PREFIX bytes.
        identity = hashlib.sha256(image_bytes[:_ID_PREFIX]).digest()
        variation = hashlib.sha256(image_bytes).digest()

        raw = []
        for i in range(_DIMS):
            idx = i.to_bytes(2, "big")
            id_c = (hashlib.sha256(identity + idx).digest()[0] / 255.0) * 2.0 - 1.0
            var_c = (hashlib.sha256(variation + idx).digest()[0] / 255.0) * 2.0 - 1.0
            raw.append((1.0 - _VARIATION) * id_c + _VARIATION * var_c)

        norm = math.sqrt(sum(v * v for v in raw)) or 1.0
        return [v / norm for v in raw]

    def antispoof(self, image_bytes: bytes) -> AntiSpoofResult:
        if not image_bytes:
            raise FaceError("Empty image")
        # Always passes — a stub cannot detect a spoof. Stated plainly rather
        # than faking a score that might be mistaken for a real signal.
        return AntiSpoofResult(is_real=True, score=1.0)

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
