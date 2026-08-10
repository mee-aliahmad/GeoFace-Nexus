"""Encryption for biometric templates (doc §9).

face_template.template_data must never sit in the database as a readable
embedding: an embedding is biometric data, and unlike a password it cannot be
reissued if it leaks.

The key is derived from JWT_SECRET via HKDF rather than stored separately, so
there is one secret to manage. Consequence worth knowing: rotating JWT_SECRET
makes existing templates undecryptable and everyone must re-enrol. Set a
dedicated TEMPLATE_KEY before that becomes a problem in production.
"""

import base64
import json
import struct

from cryptography.fernet import Fernet, InvalidToken
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

from app.core.config import get_settings

_INFO = b"geoface-nexus/face-template/v1"


def _fernet() -> Fernet:
    settings = get_settings()
    derived = HKDF(
        algorithm=hashes.SHA256(), length=32, salt=None, info=_INFO
    ).derive(settings.JWT_SECRET.encode("utf-8"))
    return Fernet(base64.urlsafe_b64encode(derived))


def encrypt_embedding(embedding: list[float]) -> bytes:
    """Pack as float32 then encrypt — compact and exactly round-trippable."""
    packed = struct.pack(f"<{len(embedding)}f", *embedding)
    return _fernet().encrypt(packed)


def decrypt_embedding(blob: bytes) -> list[float]:
    try:
        packed = _fernet().decrypt(blob)
    except InvalidToken as exc:
        raise ValueError(
            "Template could not be decrypted — JWT_SECRET may have been rotated "
            "since enrolment, which requires re-enrolling the employee."
        ) from exc
    count = len(packed) // 4
    return list(struct.unpack(f"<{count}f", packed))


def encrypt_json(payload: dict) -> bytes:
    return _fernet().encrypt(json.dumps(payload).encode("utf-8"))
