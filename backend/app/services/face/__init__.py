"""Face engine selection.

FACE_ENGINE picks the implementation:

    stub      deterministic, no model — default, and what CI uses
    deepface  doc §4/§8 target: ArcFace/Facenet512 + MiniFASNet anti-spoof.
              Requires TensorFlow, which has no wheels for Python 3.14 —
              install on 3.12 to enable.
    onnx      onnxruntime + an ArcFace ONNX model; the fallback that does
              install on 3.14.
"""

import logging
from functools import lru_cache

from app.core.config import get_settings
from app.services.face.base import AntiSpoofResult, FaceEngine, FaceError, MatchResult
from app.services.face.stub import StubFaceEngine

logger = logging.getLogger(__name__)

__all__ = ["FaceEngine", "FaceError", "AntiSpoofResult", "MatchResult", "get_face_engine"]


@lru_cache
def get_face_engine() -> FaceEngine:
    """Built once per process — loading a real model is expensive."""
    settings = get_settings()
    choice = settings.FACE_ENGINE.lower()

    if choice == "deepface":
        from app.services.face.deepface_engine import DeepFaceEngine

        return DeepFaceEngine(settings.FACE_MATCH_THRESHOLD)

    if choice == "onnx":
        from app.services.face.onnx_engine import OnnxFaceEngine

        return OnnxFaceEngine(settings.FACE_MATCH_THRESHOLD)

    if choice != "stub":
        raise ValueError(f"Unknown FACE_ENGINE={settings.FACE_ENGINE!r}")

    # ASCII only: this goes to the console, and Windows' default codepage
    # mangles non-ASCII punctuation into noise.
    logger.warning(
        "FACE_ENGINE=stub - face matching is SIMULATED and verifies no one's "
        "identity. Set FACE_ENGINE=deepface (or onnx) before any real use."
    )
    return StubFaceEngine(settings.FACE_MATCH_THRESHOLD)
