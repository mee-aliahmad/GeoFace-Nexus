"""Build challenge bursts for the stub engine.

A stub frame carries a synthetic header describing the face in it (see
app/services/face/stub.py). `perform` turns a list of challenge steps into the
frames a person following them would produce: a frontal lead-in, then each
movement held, with a return to centre between movements.

Identity is the payload's first 12 bytes, so b"FACE-EMP001-..." is EMP001's
face — the one the seed enrolled.
"""

from app.services.face.stub import make_frame

ALI = b"FACE-EMP001-"
IMPOSTOR = b"FACE-IMPOSTOR-9999"

# Clear, single-axis movements: past both sources' thresholds.
MOVES = {
    "turn_left": {"h": 35},
    "turn_right": {"h": -35},
    "look_up": {"v": 25},
    "look_down": {"v": -25},
}


def frames_of(payload: bytes, count: int, start: int = 0, **meta) -> list[bytes]:
    # A per-frame suffix keeps every frame's bytes distinct, like real captures.
    return [make_frame(payload + b"%04d" % (start + k), **meta) for k in range(count)]


def perform(
    steps, payload: bytes = ALI, *, lead: int = 10, hold: int = 6, pause: int = 3,
    base: dict | None = None, **per_step_meta,
) -> list[bytes]:
    """Frames of someone doing `steps` correctly."""
    base = base or {}
    out = frames_of(payload, lead, 0, **base)
    for step in steps:
        out += frames_of(payload, hold, len(out), **{**base, **MOVES[step], **per_step_meta})
        out += frames_of(payload, pause, len(out), **base)
    return out


def get_challenge(client, headers, purpose: str, **body) -> dict:
    response = client.post(
        "/verification/challenge", headers=headers, json={"purpose": purpose, **body}
    )
    assert response.status_code == 201, response.text
    return response.json()


def burst_files(frames: list[bytes]) -> list[tuple]:
    return [("frames", (f"f{i}.jpg", data, "image/jpeg")) for i, data in enumerate(frames)]
