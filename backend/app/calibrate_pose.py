"""Calibrate challenge-response liveness on real captures.

    python -m app.calibrate_pose PATH [--csv out.csv]

PATH is either

* a folder with one subfolder per true direction —
      frontal/  left/  right/  up/  down/
  (left/right from the PERSON's point of view; frames unmirrored, exactly as
  the phone uploads them), or
* a flat folder of frames, e.g. one burst saved in capture order.

For every frame it prints yaw, pitch and the predicted label under BOTH pose
sources (headpose and landmarks), and for a labelled folder a confusion
summary per direction plus the observed ranges, so you can choose thresholds
and see which source separates the directions more reliably.

Landmark pitch is measured from a per-person baseline, exactly as the server
does: the median pitch_ratio of frontal/ when labelled, else of the first
frames of a flat folder (which the capture protocol requires to be frontal).

Thresholds come from the current settings (backend/.env), so edit them there
and re-run to see the effect. The `yaw`/`pitch` columns are sign-corrected
(+yaw = user's LEFT, +pitch = UP); `raw` is what the source reported. If a
whole direction comes out as its opposite, flip the matching constant in
app/services/face/conventions.py.
"""

from __future__ import annotations

import argparse
import csv
import statistics
import sys
from collections import Counter, defaultdict
from pathlib import Path

from app.core.config import get_settings
from app.services.face.conventions import (
    HEADPOSE_PITCH_SIGN_UP,
    HEADPOSE_YAW_SIGN_USER_LEFT,
    LANDMARK_PITCH_SIGN_UP,
    LANDMARK_YAW_SIGN_USER_LEFT,
)
from app.services.liveness import _thresholds, classify, landmark_ratios

DIRECTIONS = ("frontal", "left", "right", "up", "down")
IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp"}


def _images(folder: Path) -> list[Path]:
    return sorted(p for p in folder.iterdir() if p.suffix.lower() in IMAGE_SUFFIXES)


def _collect(root: Path) -> list[tuple[str | None, Path]]:
    labelled = [d for d in DIRECTIONS if (root / d).is_dir()]
    if labelled:
        return [(d, p) for d in labelled for p in _images(root / d)]
    return [(None, p) for p in _images(root)]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("path", type=Path)
    parser.add_argument("--csv", type=Path, help="also write every reading to this CSV")
    parser.add_argument("--baseline-frames", type=int, default=3,
                        help="flat folder: frames used for the landmark pitch baseline")
    args = parser.parse_args()

    if not args.path.is_dir():
        print(f"Not a folder: {args.path}")
        return 1
    frames = _collect(args.path)
    if not frames:
        print(f"No images found in {args.path}")
        return 1

    settings = get_settings()
    from app.services.face.uniface_engine import UniFaceEngine

    try:
        engine = UniFaceEngine(
            match_threshold=settings.FACE_MATCH_THRESHOLD,
            spoof_threshold=settings.SPOOF_THRESHOLD,
            detector_confidence=settings.FACE_DETECTOR_CONFIDENCE,
            detector=settings.FACE_DETECTOR,
            recognizer=settings.FACE_RECOGNIZER,
            detector_input_size=settings.FACE_DETECTOR_INPUT_SIZE,
            headpose_model=settings.HEADPOSE_MODEL,
        )
    except Exception as exc:
        print(f"Could not load UniFace with head pose ({exc}). "
              "Run `python -m app.download_models` with POSE_SOURCE=headpose first.")
        return 1

    # ─── measure ───────────────────────────────────────────────────────
    readings = []
    for truth, path in frames:
        try:
            image = engine.decode(path.read_bytes())
            faces = [f for f in engine.detect(image)
                     if f.confidence >= settings.FACE_DETECTOR_CONFIDENCE]
        except Exception as exc:
            readings.append({"truth": truth, "file": path, "error": str(exc)})
            continue
        if len(faces) != 1:
            readings.append({"truth": truth, "file": path,
                             "error": f"{len(faces)} confident faces"})
            continue
        face = faces[0]
        angles = engine.pose(image, face)
        yaw_ratio, pitch_ratio = landmark_ratios(face)
        readings.append({
            "truth": truth, "file": path, "error": None,
            "hp_yaw": angles.yaw, "hp_pitch": angles.pitch,
            "lm_yaw": yaw_ratio, "lm_pitch": pitch_ratio,
        })

    good = [r for r in readings if not r["error"]]
    if not good:
        print("No frame had exactly one confident face.")
        return 1

    labelled = any(r["truth"] for r in good)
    base_pool = [r for r in good if r["truth"] == "frontal"] if labelled else good[: args.baseline_frames]
    if not base_pool:
        print("No frontal frames to take the landmark pitch baseline from "
              "(add a frontal/ folder).")
        return 1
    baseline = statistics.median(r["lm_pitch"] for r in base_pool)

    t_hp, t_lm = _thresholds("headpose"), _thresholds("landmarks")
    for r in good:
        r["hp_dy"] = HEADPOSE_YAW_SIGN_USER_LEFT * r["hp_yaw"]
        r["hp_dp"] = HEADPOSE_PITCH_SIGN_UP * r["hp_pitch"]
        r["lm_dy"] = LANDMARK_YAW_SIGN_USER_LEFT * r["lm_yaw"]
        r["lm_dp"] = LANDMARK_PITCH_SIGN_UP * (r["lm_pitch"] - baseline)
        r["hp_label"] = classify(r["hp_dy"], r["hp_dp"], t_hp)
        r["lm_label"] = classify(r["lm_dy"], r["lm_dp"], t_lm)

    # ─── per frame ─────────────────────────────────────────────────────
    print(f"\nLandmark pitch baseline {baseline:.3f} from {len(base_pool)} frame(s).")
    print(f"headpose thresholds: turn {t_hp.yaw_turn} deg, up {t_hp.pitch_up}, "
          f"down {t_hp.pitch_down}, frontal {t_hp.frontal_yaw}")
    print(f"landmark thresholds: turn {t_lm.yaw_turn}, pitch delta {t_lm.pitch_up}, "
          f"frontal yaw {t_lm.frontal_yaw}, frontal pitch {t_lm.frontal_pitch}")
    print(f"dominance ratio {settings.POSE_DOMINANCE_RATIO}\n")
    header = (f"{'truth':8} {'file':28} | {'HEADPOSE yaw':>12} {'pitch':>7} {'label':>9} | "
              f"{'LANDMARK yaw':>12} {'pitch':>7} {'label':>9}")
    print(header)
    print("-" * len(header))
    for r in readings:
        name = r["file"].name[:28]
        if r["error"]:
            print(f"{(r['truth'] or '-'):8} {name:28} | skipped: {r['error']}")
            continue
        flag_hp = "" if not r["truth"] or r["hp_label"] == r["truth"] else " x"
        flag_lm = "" if not r["truth"] or r["lm_label"] == r["truth"] else " x"
        print(f"{(r['truth'] or '-'):8} {name:28} | {r['hp_dy']:+12.1f} {r['hp_dp']:+7.1f} "
              f"{r['hp_label'] + flag_hp:>9} | {r['lm_dy']:+12.3f} {r['lm_dp']:+7.3f} "
              f"{r['lm_label'] + flag_lm:>9}")

    # ─── confusion + ranges ────────────────────────────────────────────
    if labelled:
        for source, key in (("HEADPOSE", "hp"), ("LANDMARKS", "lm")):
            print(f"\n{source}: true direction -> predicted labels")
            correct = total = 0
            by_truth = defaultdict(Counter)
            for r in good:
                by_truth[r["truth"]][r[f"{key}_label"]] += 1
            for truth in DIRECTIONS:
                if truth not in by_truth:
                    continue
                counts = by_truth[truth]
                n = sum(counts.values())
                ok = counts.get(truth, 0)
                correct += ok
                total += n
                rest = ", ".join(f"{lbl} {c}" for lbl, c in counts.most_common() if lbl != truth)
                print(f"  {truth:8} {ok:3}/{n:<3} correct" + (f"   (also: {rest})" if rest else ""))
                rows = [r for r in good if r["truth"] == truth]
                dy = [r[f"{key}_dy"] for r in rows]
                dp = [r[f"{key}_dp"] for r in rows]
                print(f"           yaw {min(dy):+.3f}..{max(dy):+.3f}   "
                      f"pitch {min(dp):+.3f}..{max(dp):+.3f}")
            print(f"  overall  {correct}/{total} = {100 * correct / max(total, 1):.0f}%")
    else:
        print("\nFlat folder: no ground truth, so no confusion summary. Sequence seen:")
        for source, key in (("headpose", "hp"), ("landmarks", "lm")):
            labels = [r[f"{key}_label"] for r in good]
            collapsed = [lbl for i, lbl in enumerate(labels) if i == 0 or lbl != labels[i - 1]]
            print(f"  {source:9} {' -> '.join(collapsed)}")

    if args.csv:
        with args.csv.open("w", newline="", encoding="utf-8") as handle:
            writer = csv.writer(handle)
            writer.writerow(["truth", "file", "error", "headpose_yaw_raw", "headpose_pitch_raw",
                             "headpose_label", "landmark_yaw_ratio", "landmark_pitch_ratio",
                             "landmark_pitch_delta", "landmark_label"])
            for r in readings:
                if r["error"]:
                    writer.writerow([r["truth"], r["file"].name, r["error"]] + [""] * 7)
                else:
                    writer.writerow([r["truth"], r["file"].name, "", f"{r['hp_yaw']:.3f}",
                                     f"{r['hp_pitch']:.3f}", r["hp_label"], f"{r['lm_yaw']:.4f}",
                                     f"{r['lm_pitch']:.4f}", f"{r['lm_dp']:.4f}", r["lm_label"]])
        print(f"\nWrote {args.csv}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
