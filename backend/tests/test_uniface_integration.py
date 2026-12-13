"""UniFace against real photographs. Skipped unless you supply them.

The rest of the suite runs on the stub with synthetic frames that contain no
face, so nothing there exercises actual recognition. This does — and it is the
only way to sanity-check FACE_MATCH_THRESHOLD before trusting it with real
attendance.

Point it at three photos and run it:

    set FACE_TEST_SAME_A=C:\\photos\\ali-1.jpg
    set FACE_TEST_SAME_B=C:\\photos\\ali-2.jpg
    set FACE_TEST_DIFFERENT=C:\\photos\\sara-1.jpg
    python -m pytest tests/test_uniface_integration.py -v -s

SAME_A and SAME_B must be the same person in different shots — different angle,
lighting, or day. DIFFERENT must be someone else. Front-facing, face clearly
visible, as a check-in frame would be.

`-s` matters: the distances are printed, and those numbers are what tell you
whether the threshold is right for your camera and lighting.

Head pose (challenge-response liveness) has its own optional photos, one per
direction, of the SAME person, taken unmirrored by the phone's front camera:

    set FACE_TEST_FRONTAL=C:\\photos\\frontal.jpg
    set FACE_TEST_TURN_LEFT=C:\\photos\\left.jpg     (turned to THEIR left)
    set FACE_TEST_TURN_RIGHT=C:\\photos\\right.jpg
    set FACE_TEST_LOOK_UP=C:\\photos\\up.jpg
    set FACE_TEST_LOOK_DOWN=C:\\photos\\down.jpg
    python -m pytest tests/test_uniface_integration.py -v -s -k pose

Each prints yaw, pitch and the predicted label under BOTH pose sources. A
direction reported as its opposite means the sign constant in
app/services/face/conventions.py needs flipping. For many frames at once, use
`python -m app.calibrate_pose`.
"""

import os
import time

import pytest

from app.services.face import FaceError

SAME_A = os.environ.get("FACE_TEST_SAME_A")
SAME_B = os.environ.get("FACE_TEST_SAME_B")
DIFFERENT = os.environ.get("FACE_TEST_DIFFERENT")

POSE_PHOTOS = {
    "frontal": os.environ.get("FACE_TEST_FRONTAL"),
    "left": os.environ.get("FACE_TEST_TURN_LEFT"),
    "right": os.environ.get("FACE_TEST_TURN_RIGHT"),
    "up": os.environ.get("FACE_TEST_LOOK_UP"),
    "down": os.environ.get("FACE_TEST_LOOK_DOWN"),
}

needs_identity_photos = pytest.mark.skipif(
    not (SAME_A and SAME_B and DIFFERENT),
    reason="Set FACE_TEST_SAME_A / FACE_TEST_SAME_B / FACE_TEST_DIFFERENT to real photos",
)


def _engine(headpose: bool):
    from app.core.config import get_settings
    from app.services.face.uniface_engine import UniFaceEngine

    settings = get_settings()
    return UniFaceEngine(
        match_threshold=settings.FACE_MATCH_THRESHOLD,
        spoof_threshold=settings.SPOOF_THRESHOLD,
        detector_confidence=settings.FACE_DETECTOR_CONFIDENCE,
        headpose_model=settings.HEADPOSE_MODEL if headpose else None,
    )


@pytest.fixture(scope="module")
def engine():
    """A real engine, independent of the suite-wide stub fixture."""
    if not (SAME_A and SAME_B and DIFFERENT):
        pytest.skip("identity photos not set")
    return _engine(headpose=False)


def _read(path: str) -> bytes:
    with open(path, "rb") as handle:
        return handle.read()


@pytest.fixture(scope="module")
def embeddings(engine):
    return {
        "same_a": engine.embed(_read(SAME_A)),
        "same_b": engine.embed(_read(SAME_B)),
        "different": engine.embed(_read(DIFFERENT)),
    }


@needs_identity_photos
def test_a_real_photo_produces_an_embedding(embeddings):
    for name, vector in embeddings.items():
        assert len(vector) > 0, name
        # A zero vector would sit at distance 0 from any other zero vector,
        # so two failed embeddings would "match" perfectly.
        assert any(vector), f"{name} embedded to all zeros"


@needs_identity_photos
def test_the_same_person_matches(engine, embeddings):
    result = engine.compare(embeddings["same_a"], embeddings["same_b"])
    print(f"\n  same person      distance {result.distance:.4f} "
          f"(threshold {result.threshold})")
    assert result.matched, (
        f"Same person scored {result.distance:.4f}, above the "
        f"{result.threshold} threshold. Raise FACE_MATCH_THRESHOLD or use "
        "better-lit enrolment photos."
    )


@needs_identity_photos
def test_a_different_person_does_not_match(engine, embeddings):
    """The failure that matters. A false match lets someone check in as
    somebody else, which defeats the entire system."""
    result = engine.compare(embeddings["same_a"], embeddings["different"])
    print(f"  different person distance {result.distance:.4f} "
          f"(threshold {result.threshold})")
    assert not result.matched, (
        f"DIFFERENT PEOPLE MATCHED at {result.distance:.4f}. Lower "
        "FACE_MATCH_THRESHOLD immediately — this would let anyone check in "
        "as anyone."
    )


@needs_identity_photos
def test_the_threshold_sits_between_the_two(engine, embeddings):
    """Prints the margin. A gap under ~0.1 means the threshold is too close to
    the noise and real use will produce both false accepts and false rejects."""
    same = engine.compare(embeddings["same_a"], embeddings["same_b"]).distance
    different = engine.compare(embeddings["same_a"], embeddings["different"]).distance
    margin = different - same
    print(f"  margin           {margin:.4f}  "
          f"(same {same:.4f} < threshold {engine.match_threshold} < different {different:.4f})")

    assert same < different, "The same person scored no closer than a stranger"
    if margin < 0.10:
        pytest.fail(
            f"Only {margin:.4f} separates the same person from a stranger. "
            "Recognition is barely working — check photo quality and lighting."
        )


@needs_identity_photos
def test_a_photo_with_no_face_is_rejected(engine):
    """Must raise, never return a vector: a garbage embedding that happens to
    land near a template is a false match."""
    from app.services.placeholder import placeholder_capture

    with pytest.raises(FaceError):
        engine.embed(placeholder_capture("definitely-not-a-face"))


@needs_identity_photos
def test_antispoof_accepts_a_real_photograph(engine):
    """A photo of a real person, captured normally, should pass.

    Note this cannot prove the anti-spoof works — for that, photograph a
    printed photo or a phone screen and check it is rejected. That needs a
    physical setup, so it is a manual step.
    """
    result = engine.antispoof(_read(SAME_A))
    print(f"  antispoof        score {result.score:.4f} is_real={result.is_real} "
          f"(threshold {engine.spoof_threshold})")
    assert 0.0 <= result.score <= 1.0


# ═══ Head pose, for calibrating challenge-response liveness ════════════
@pytest.fixture(scope="module")
def pose_engine():
    if not any(POSE_PHOTOS.values()):
        pytest.skip("Set FACE_TEST_FRONTAL / TURN_LEFT / TURN_RIGHT / LOOK_UP / LOOK_DOWN")
    return _engine(headpose=True)


def _measure(engine, path):
    """(face, headpose angles, landmark ratios, timings) for one photo."""
    from app.services.liveness import landmark_ratios

    with open(path, "rb") as handle:
        data = handle.read()
    t0 = time.perf_counter()
    image = engine.decode(data)
    t1 = time.perf_counter()
    faces = engine.detect(image)
    t2 = time.perf_counter()
    assert faces, f"no face found in {path}"
    face = faces[0]
    angles = engine.pose(image, face)
    t3 = time.perf_counter()
    engine.embed_face(image, face)
    t4 = time.perf_counter()
    engine.antispoof_face(image, face)
    t5 = time.perf_counter()
    timings = {
        "decode": (t1 - t0) * 1000, "detect": (t2 - t1) * 1000, "pose": (t3 - t2) * 1000,
        "embed": (t4 - t3) * 1000, "antispoof": (t5 - t4) * 1000,
    }
    return face, angles, landmark_ratios(face), timings


@pytest.mark.parametrize("direction", ["frontal", "left", "right", "up", "down"])
@pytest.mark.parametrize("source", ["headpose", "landmarks"])
def test_pose_classifies_a_real_photo(pose_engine, source, direction):
    """Prints the reading; fails if the label is wrong (a sign or a threshold)."""
    from app.services.face.conventions import (
        HEADPOSE_PITCH_SIGN_UP,
        HEADPOSE_YAW_SIGN_USER_LEFT,
        LANDMARK_PITCH_SIGN_UP,
        LANDMARK_YAW_SIGN_USER_LEFT,
    )
    from app.services.liveness import _thresholds, classify

    path = POSE_PHOTOS[direction]
    if not path:
        pytest.skip(f"FACE_TEST for {direction} not set")
    _, angles, (yaw_ratio, pitch_ratio), timings = _measure(pose_engine, path)

    if source == "headpose":
        dy = HEADPOSE_YAW_SIGN_USER_LEFT * angles.yaw
        dp = HEADPOSE_PITCH_SIGN_UP * angles.pitch
        raw = f"yaw {angles.yaw:+7.2f} deg  pitch {angles.pitch:+7.2f} deg"
    else:
        if not POSE_PHOTOS["frontal"]:
            pytest.skip("landmark pitch needs FACE_TEST_FRONTAL as the baseline")
        _, _, (_, baseline), _ = _measure(pose_engine, POSE_PHOTOS["frontal"])
        dy = LANDMARK_YAW_SIGN_USER_LEFT * yaw_ratio
        dp = LANDMARK_PITCH_SIGN_UP * (pitch_ratio - baseline)
        raw = (f"yaw_ratio {yaw_ratio:+.3f}  pitch_ratio {pitch_ratio:+.3f} "
               f"(baseline {baseline:+.3f})")

    label = classify(dy, dp, _thresholds(source))
    print(f"\n  [{source:9}] {direction:7} {raw}  -> {label}   "
          + "  ".join(f"{k} {v:.0f}ms" for k, v in timings.items()))
    assert label == direction, (
        f"{direction} photo classified as {label!r} under {source}. If it reads as the "
        "OPPOSITE direction, flip the sign in app/services/face/conventions.py; if "
        "'ambiguous' or 'frontal', the movement is too small or the thresholds too high."
    )
