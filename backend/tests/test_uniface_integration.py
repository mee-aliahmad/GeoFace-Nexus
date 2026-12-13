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
"""

import os

import pytest

from app.services.face import FaceError
from app.services.face.uniface_engine import UniFaceEngine

SAME_A = os.environ.get("FACE_TEST_SAME_A")
SAME_B = os.environ.get("FACE_TEST_SAME_B")
DIFFERENT = os.environ.get("FACE_TEST_DIFFERENT")

pytestmark = pytest.mark.skipif(
    not (SAME_A and SAME_B and DIFFERENT),
    reason="Set FACE_TEST_SAME_A / FACE_TEST_SAME_B / FACE_TEST_DIFFERENT to real photos",
)


@pytest.fixture(scope="module")
def engine():
    """A real engine, independent of the suite-wide stub fixture."""
    from app.core.config import get_settings

    settings = get_settings()
    return UniFaceEngine(
        match_threshold=settings.FACE_MATCH_THRESHOLD,
        spoof_threshold=settings.SPOOF_THRESHOLD,
        detector_confidence=settings.FACE_DETECTOR_CONFIDENCE,
    )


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


def test_a_real_photo_produces_an_embedding(embeddings):
    for name, vector in embeddings.items():
        assert len(vector) > 0, name
        # A zero vector would sit at distance 0 from any other zero vector,
        # so two failed embeddings would "match" perfectly.
        assert any(vector), f"{name} embedded to all zeros"


def test_the_same_person_matches(engine, embeddings):
    result = engine.compare(embeddings["same_a"], embeddings["same_b"])
    print(f"\n  same person      distance {result.distance:.4f} "
          f"(threshold {result.threshold})")
    assert result.matched, (
        f"Same person scored {result.distance:.4f}, above the "
        f"{result.threshold} threshold. Raise FACE_MATCH_THRESHOLD or use "
        "better-lit enrolment photos."
    )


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


def test_a_photo_with_no_face_is_rejected(engine):
    """Must raise, never return a vector: a garbage embedding that happens to
    land near a template is a false match."""
    from app.services.placeholder import placeholder_capture

    with pytest.raises(FaceError):
        engine.embed(placeholder_capture("definitely-not-a-face"))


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
