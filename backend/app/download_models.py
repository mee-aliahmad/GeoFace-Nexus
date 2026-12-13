"""Fetch every model the configured FACE_ENGINE and POSE_SOURCE need.

    python -m app.download_models

Run once after install (or after changing FACE_ENGINE, FACE_DETECTOR,
FACE_RECOGNIZER, POSE_SOURCE or HEADPOSE_MODEL), with network access, so the
server's first start does not stall on downloads.

It downloads by doing exactly what the server does at startup — constructing
the engine — so the list of models can never drift from what is actually
loaded. Weights land in uniface's cache (~/.uniface/models) and are verified
against their published SHA-256.

Exit code 0 when every model is present and loads; 1 otherwise. The server
keeps its fail-closed behaviour regardless: if a model is missing or broken at
startup, it refuses to start rather than fall back to the stub.
"""

import logging
import sys
from pathlib import Path

from app.core.config import get_settings


def _cache_listing(cache: Path) -> dict[str, int]:
    if not cache.is_dir():
        return {}
    return {p.name: p.stat().st_size for p in cache.iterdir() if p.is_file()}


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    settings = get_settings()
    engine_name = settings.FACE_ENGINE.lower()
    pose_source = settings.POSE_SOURCE.lower()

    print(f"FACE_ENGINE={engine_name}  POSE_SOURCE={pose_source}"
          + (f"  HEADPOSE_MODEL={settings.HEADPOSE_MODEL}" if pose_source == "headpose" else ""))

    if engine_name == "stub":
        print("The stub engine uses no models - nothing to download.")
        print("(It also verifies nobody. Set FACE_ENGINE=uniface for real use.)")
        return 0
    if engine_name != "uniface":
        print(f"FACE_ENGINE={engine_name} is not managed by this script; only uniface is.")
        return 1

    from uniface.model_store import get_cache_dir

    cache = Path(get_cache_dir())
    before = _cache_listing(cache)

    from app.services.face.uniface_engine import UniFaceEngine

    try:
        UniFaceEngine(
            match_threshold=settings.FACE_MATCH_THRESHOLD,
            spoof_threshold=settings.SPOOF_THRESHOLD,
            detector_confidence=settings.FACE_DETECTOR_CONFIDENCE,
            detector=settings.FACE_DETECTOR,
            recognizer=settings.FACE_RECOGNIZER,
            detector_input_size=settings.FACE_DETECTOR_INPUT_SIZE,
            headpose_model=settings.HEADPOSE_MODEL if pose_source == "headpose" else None,
        )
    except Exception as exc:  # network, checksum, or load failure
        print(f"\nFAILED: {exc}")
        print("Check network access and disk space, then run this again.")
        return 1

    after = _cache_listing(cache)
    print(f"\nModels in {cache}:")
    for name, size in sorted(after.items()):
        tag = "  (new)" if name not in before else ""
        print(f"  {name:40} {size / 1_048_576:7.1f} MB{tag}")
    print("\nAll models for this configuration are present and load.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
