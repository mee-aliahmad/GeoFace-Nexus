"""Generated placeholder captures for seeded demo data.

The seed script invents attendance that never happened, so there is no photo to
go with it. Rather than leave the demo with no pictures at all, it stores a
generated tile per record: a flat background, a coarse head-and-shoulders
silhouette, and diagonal hatching so it reads as a graphic at a glance and
cannot be mistaken for a photograph of a person.

They are written under a `seed-` key prefix, which is what makes the detail
screen label them as synthetic. Nothing here runs on the real capture path —
a genuine check-in stores the frame the camera produced.

Pure stdlib on purpose: Pillow has no place in the runtime dependencies for
something only the seed uses.
"""

from __future__ import annotations

import hashlib
import struct
import zlib

SIZE = 240


def _png(pixels: list[list[tuple[int, int, int]]]) -> bytes:
    """Encode RGB rows as a PNG (filter type 0 on every scanline)."""
    raw = b"".join(
        b"\x00" + b"".join(struct.pack("BBB", *px) for px in row) for row in pixels
    )

    def chunk(tag: bytes, data: bytes) -> bytes:
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", SIZE, SIZE, 8, 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(raw, 6))
        + chunk(b"IEND", b"")
    )


def placeholder_capture(seed: str) -> bytes:
    """A deterministic tile for `seed` — the same input always gives the same image."""
    digest = hashlib.sha256(seed.encode()).digest()
    # A muted, dark-ish hue so white silhouette strokes stay readable.
    base = (60 + digest[0] % 70, 60 + digest[1] % 70, 90 + digest[2] % 80)
    figure = tuple(min(255, c + 90) for c in base)

    cx, cy = SIZE // 2, SIZE // 2
    head_r = SIZE // 7
    head_cy = cy - SIZE // 9

    rows: list[list[tuple[int, int, int]]] = []
    for y in range(SIZE):
        row: list[tuple[int, int, int]] = []
        for x in range(SIZE):
            # Head: a filled circle. Shoulders: the top half of a wide ellipse
            # below it. Together they read as a generic avatar.
            in_head = (x - cx) ** 2 + (y - head_cy) ** 2 <= head_r**2
            sh_dx = (x - cx) / (SIZE * 0.30)
            sh_dy = (y - (cy + SIZE // 4)) / (SIZE * 0.26)
            in_shoulders = y > cy + SIZE // 12 and sh_dx**2 + sh_dy**2 <= 1

            if in_head or in_shoulders:
                row.append(figure)
            elif (x + y) % 16 < 2:
                # Diagonal hatch over the background — the "this is a graphic"
                # signal that survives being viewed at thumbnail size.
                row.append(tuple(max(0, c - 18) for c in base))
            else:
                row.append(base)
        rows.append(row)
    return _png(rows)
