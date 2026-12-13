"""Face engine selection.

FACE_ENGINE picks the implementation:

    uniface   RetinaFace/SCRFD detect + align, ArcFace embed, MiniFASNet
              anti-spoof, all ONNX under onnxruntime. The real engine.
    stub      deterministic, no model. Verifies NOBODY — for tests and local
              development only.
    deepface  doc §4/§8's original target. Requires TensorFlow, which has no
              wheels for Python 3.14; install on 3.12 to enable.
    onnx      raw onnxruntime + a local ArcFace model, without UniFace's
              detection and alignment.

Selecting a real engine that cannot load is a hard startup failure. Falling
back to the stub would leave a deployment that looks healthy while verifying
no one's identity, which is worse than not starting.
"""

import logging
from functools import lru_cache

from app.core.config import get_settings
from app.services.face.base import AntiSpoofResult, FaceEngine, FaceError, MatchResult
from app.services.face.stub import StubFaceEngine

logger = logging.getLogger(__name__)

__all__ = ["FaceEngine", "FaceError", "AntiSpoofResult", "MatchResult", "get_face_engine"]


class FaceEngineUnavailable(RuntimeError):
    """The configured real engine could not be loaded. Fatal by design."""


@lru_cache
def get_face_engine() -> FaceEngine:
    """Built once per process — loading real models is expensive."""
    settings = get_settings()
    choice = settings.FACE_ENGINE.lower()

    if choice == "stub":
        # ASCII only: this goes to the console, and Windows' default codepage
        # mangles non-ASCII punctuation into noise.
        logger.warning(
            "FACE_ENGINE=stub - face matching is SIMULATED and verifies no one's "
            "identity. Set FACE_ENGINE=uniface before any real use."
        )
        return StubFaceEngine(settings.FACE_MATCH_THRESHOLD)

    if choice not in ("uniface", "deepface", "onnx"):
        raise ValueError(
            f"Unknown FACE_ENGINE={settings.FACE_ENGINE!r}. "
            "Expected one of: uniface, stub, deepface, onnx."
        )

    try:
        if choice == "uniface":
            from app.services.face.uniface_engine import UniFaceEngine

            engine = UniFaceEngine(
                match_threshold=settings.FACE_MATCH_THRESHOLD,
                spoof_threshold=settings.SPOOF_THRESHOLD,
                detector_confidence=settings.FACE_DETECTOR_CONFIDENCE,
                detector=settings.FACE_DETECTOR,
                recognizer=settings.FACE_RECOGNIZER,
                detector_input_size=settings.FACE_DETECTOR_INPUT_SIZE,
                headpose_model=(
                    settings.HEADPOSE_MODEL
                    if settings.POSE_SOURCE.lower() == "headpose" else None
                ),
            )
        elif choice == "deepface":
            from app.services.face.deepface_engine import DeepFaceEngine

            engine = DeepFaceEngine(settings.FACE_MATCH_THRESHOLD)
        else:
            from app.services.face.onnx_engine import OnnxFaceEngine

            engine = OnnxFaceEngine(settings.FACE_MATCH_THRESHOLD)
    except Exception as exc:
        # Deliberately not a fallback to the stub. A server that starts and
        # silently stops verifying identities is the worst possible outcome
        # here, so this refuses to start and says why.
        logger.critical(
            "FACE_ENGINE=%s could not be loaded: %s. Refusing to start - the "
            "server will not fall back to the stub, because that would accept "
            "every face while appearing healthy. Fix the engine, or set "
            "FACE_ENGINE=stub explicitly if you are developing without models.",
            choice, exc,
        )
        raise FaceEngineUnavailable(
            f"FACE_ENGINE={choice} failed to load: {exc}"
        ) from exc

    logger.info("FACE_ENGINE=%s loaded - face matching is live.", engine.name)
    return engine
