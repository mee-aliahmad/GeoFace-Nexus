"""Real face recognition: RetinaFace detect + align, ArcFace embed, MiniFASNet anti-spoof.

Replaces the stub, which keyed identity off the frame's leading bytes and
verified no one. This is the engine the project's central claim depends on.

Models are ONNX and run under onnxruntime, which is what makes this possible at
all: DeepFace needs TensorFlow, and TensorFlow publishes no cp314 wheels.

Everything is loaded once in the constructor. The factory caches the engine per
process, so detector, recogniser and anti-spoof weights are read from disk on
the first call and never again — loading them per request would add seconds to
every check-in.
"""

from __future__ import annotations

import hashlib
import logging
import math

from app.services.face.base import (
    AntiSpoofResult,
    DetectedFace,
    FaceEngine,
    FaceError,
    HeadPoseAngles,
    MatchResult,
)

logger = logging.getLogger(__name__)


class UniFaceEngine(FaceEngine):
    name = "uniface"

    def __init__(
        self,
        match_threshold: float,
        spoof_threshold: float,
        detector_confidence: float,
        detector: str = "retinaface",
        recognizer: str = "arcface",
        headpose_model: str | None = None,
        detector_input_size: int = 640,
    ) -> None:
        # Imported here rather than at module scope so selecting a different
        # FACE_ENGINE does not pay for importing onnxruntime, opencv and numpy.
        import cv2
        import numpy as np
        from uniface import FaceAnalyzer, create_detector, create_recognizer
        from uniface.spoofing import MiniFASNet

        self._cv2 = cv2
        self._np = np
        self.match_threshold = match_threshold
        self.spoof_threshold = spoof_threshold
        self.detector_confidence = detector_confidence

        logger.info(
            "Loading UniFace models (detector=%s recognizer=%s) - first run downloads weights",
            detector, recognizer,
        )
        self._analyzer = FaceAnalyzer(
            detector=create_detector(
                detector, input_size=(detector_input_size, detector_input_size)
            ),
            recognizer=create_recognizer(recognizer),
        )
        self._spoofer = MiniFASNet()

        # Head pose is loaded only when POSE_SOURCE=headpose. A failure here is
        # fatal like any other model: the caller asked for this pose source, and
        # quietly switching to landmarks would change what "turn left" means.
        self._headpose = None
        if headpose_model:
            from uniface.constants import HeadPoseWeights
            from uniface.headpose import HeadPose

            try:
                weights = HeadPoseWeights[headpose_model.upper()]
            except KeyError:
                raise ValueError(
                    f"Unknown HEADPOSE_MODEL={headpose_model!r}. Expected one of: "
                    + ", ".join(w.name.lower() for w in HeadPoseWeights)
                ) from None
            logger.info("Loading UniFace head-pose model %s", weights.value)
            self._headpose = HeadPose(model_name=weights)

        # Detection is the expensive step and the pipeline asks for the same
        # frame twice — antispoof() then embed(). A one-entry memo keyed on the
        # frame's digest halves that without holding anything meaningful: it is
        # overwritten by the next frame and never consulted across images.
        self._last_digest: str | None = None
        self._last_faces: list | None = None

        logger.info(
            "UniFace ready - match threshold %.2f (cosine distance), spoof threshold %.2f",
            match_threshold, spoof_threshold,
        )

    # ─── internals ────────────────────────────────────────────────────
    def _decode(self, image_bytes: bytes):
        if not image_bytes:
            raise FaceError("Empty image")
        buffer = self._np.frombuffer(image_bytes, dtype=self._np.uint8)
        image = self._cv2.imdecode(buffer, self._cv2.IMREAD_COLOR)
        if image is None:
            raise FaceError("Image could not be decoded")
        return image

    def _faces(self, image_bytes: bytes) -> list:
        digest = hashlib.sha256(image_bytes).hexdigest()
        if digest == self._last_digest and self._last_faces is not None:
            return self._last_faces
        faces = self._analyzer.analyze(self._decode(image_bytes))
        self._last_digest, self._last_faces = digest, faces
        return faces

    def _best_face(self, image_bytes: bytes):
        """The most confident face above the detector threshold.

        A low-confidence detection is treated as no face at all. Accepting one
        would hand a garbage embedding to compare(), and a garbage embedding
        that happens to land near a template is a false match — the one failure
        mode this system must not have.
        """
        faces = self._faces(image_bytes)
        if not faces:
            raise FaceError("No face found in the frame")

        # Highest confidence rather than rejecting multi-face frames outright:
        # a colleague walking past in the background should not block a
        # legitimate check-in.
        best = max(faces, key=lambda f: float(f.confidence))
        if float(best.confidence) < self.detector_confidence:
            raise FaceError(
                f"Face detection confidence {float(best.confidence):.2f} is below "
                f"the {self.detector_confidence:.2f} minimum - move closer, "
                "with the face centred and well lit"
            )
        return best

    # ─── FaceEngine ───────────────────────────────────────────────────
    def embed(self, image_bytes: bytes) -> list[float]:
        face = self._best_face(image_bytes)
        embedding = getattr(face, "embedding", None)
        # Never fall back to a zero vector: it would sit at distance 1.0 from
        # everything and, worse, at distance 0 from another zero vector, so two
        # failed embeddings would "match" each other perfectly.
        if embedding is None or len(embedding) == 0:
            raise FaceError("Face was detected but produced no embedding")

        vector = [float(v) for v in embedding]
        if not any(vector):
            raise FaceError("Face produced an empty embedding")
        return vector

    def antispoof(self, image_bytes: bytes) -> AntiSpoofResult:
        """MiniFASNet on the detected face region.

        Needs the bounding box, so detection runs first — served from the memo
        when embed() has already looked at this frame.
        """
        face = self._best_face(image_bytes)
        image = self._decode(image_bytes)
        try:
            result = self._spoofer.predict(image, face.bbox)
        except Exception as exc:  # model/runtime failure
            raise FaceError(f"Anti-spoof check could not run: {exc}") from None

        score = float(result.confidence)
        # Both conditions: the model's own verdict AND the configured floor, so
        # SPOOF_THRESHOLD can be tightened beyond the model's default without
        # touching this code.
        is_real = bool(result.is_real) and score >= self.spoof_threshold
        return AntiSpoofResult(is_real=is_real, score=score)

    def compare(self, a: list[float], b: list[float]) -> MatchResult:
        if not a or not b:
            raise FaceError("Cannot compare an empty embedding")
        if len(a) != len(b):
            # Almost always a stub-era template meeting a UniFace embedding.
            raise FaceError(
                f"Embedding sizes differ ({len(a)} vs {len(b)}). The enrolled "
                "template was produced by a different engine - re-run "
                "python -m app.regenerate_templates"
            )

        dot = sum(x * y for x, y in zip(a, b))
        norm_a = math.sqrt(sum(x * x for x in a))
        norm_b = math.sqrt(sum(y * y for y in b))
        if norm_a == 0 or norm_b == 0:
            raise FaceError("Cannot compare a zero-length embedding")

        similarity = dot / (norm_a * norm_b)
        # Cosine DISTANCE, matching the rest of the codebase and the stored
        # match_score column: lower is more similar, threshold is an upper bound.
        distance = 1.0 - similarity
        return MatchResult(
            matched=distance < self.match_threshold,
            distance=distance,
            threshold=self.match_threshold,
        )

    # ─── burst API ────────────────────────────────────────────────────
    def decode(self, image_bytes: bytes):
        return self._decode(image_bytes)

    def detect(self, image) -> list[DetectedFace]:
        """Detection only — no embedding. FaceAnalyzer.analyze() would embed
        every face in every frame, which a 50-frame burst cannot afford."""
        try:
            faces = self._analyzer.detector.detect(image)
        except Exception as exc:  # model/runtime failure
            raise FaceError(f"Face detection could not run: {exc}") from None
        out = []
        for f in sorted(faces, key=lambda f: float(f.confidence), reverse=True):
            x1, y1, x2, y2 = (float(v) for v in f.bbox[:4])
            out.append(DetectedFace(
                bbox=(x1, y1, x2, y2),
                confidence=float(f.confidence),
                landmarks=tuple((float(x), float(y)) for x, y in f.landmarks[:5]),
                native=f,
            ))
        return out

    def pose(self, image, face: DetectedFace) -> HeadPoseAngles:
        if self._headpose is None:
            raise FaceError("No head-pose model loaded (POSE_SOURCE is not headpose)")
        h, w = image.shape[:2]
        x1, y1, x2, y2 = face.bbox
        # The detector's bbox, clipped to the frame — the same crop uniface's
        # own HeadPose example uses.
        x1, y1 = max(0, int(x1)), max(0, int(y1))
        x2, y2 = min(w, int(x2)), min(h, int(y2))
        if x2 - x1 < 8 or y2 - y1 < 8:
            raise FaceError("Face crop too small for head-pose estimation")
        try:
            result = self._headpose.estimate(image[y1:y2, x1:x2])
        except Exception as exc:
            raise FaceError(f"Head-pose estimation could not run: {exc}") from None
        return HeadPoseAngles(yaw=float(result.yaw), pitch=float(result.pitch))

    def embed_face(self, image, face: DetectedFace) -> list[float]:
        recognizer = self._analyzer.recognizer
        try:
            embedding = recognizer.get_normalized_embedding(
                image, self._np.asarray(face.landmarks, dtype=self._np.float32)
            )
        except Exception as exc:
            raise FaceError(f"Face embedding could not run: {exc}") from None
        vector = [float(v) for v in self._np.asarray(embedding).ravel()]
        if not vector or not any(vector):
            raise FaceError("Face produced an empty embedding")
        return vector

    def antispoof_face(self, image, face: DetectedFace) -> AntiSpoofResult:
        try:
            result = self._spoofer.predict(image, list(face.bbox))
        except Exception as exc:
            raise FaceError(f"Anti-spoof check could not run: {exc}") from None
        score = float(result.confidence)
        is_real = bool(result.is_real) and score >= self.spoof_threshold
        return AntiSpoofResult(is_real=is_real, score=score)
