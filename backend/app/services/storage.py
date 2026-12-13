"""Evidence storage — the captured frames behind "View Picture".

A check-in frame is the only proof that the person who marked attendance was
the enrolled employee, so it is kept rather than discarded after matching.

Two backends behind one interface, chosen by ``STORAGE_BACKEND``:

* ``local``    — files under ``backend/<STORAGE_LOCAL_DIR>/``. The default, and
  what runs today: the Supabase buckets from the plan's Gate 2 were never
  created, so nothing waits on them.
* ``supabase`` — private buckets. Selecting it without credentials raises at
  startup instead of silently writing to disk and losing the evidence on the
  next deploy.

Keys are ``<kind>/<uuid>.<ext>``; nothing is derived from user input, so a
crafted filename cannot escape the root.
"""

from __future__ import annotations

import uuid
from pathlib import Path

from app.core.config import BACKEND_DIR, get_settings

# What a browser will render in an <img>, mapped to the extension we store.
_ALLOWED_TYPES = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
}
# A face frame is a few hundred KB; anything larger is a misuse of the endpoint.
MAX_EVIDENCE_BYTES = 5 * 1024 * 1024


class StorageError(RuntimeError):
    """Raised when evidence cannot be written or read."""


def _sniff(data: bytes, declared: str | None) -> str:
    """Return a file extension from the *bytes*, not the client's say-so.

    A caller can label anything ``image/jpeg``; the magic number is what the
    browser will actually act on, so that is what decides.
    """
    if data[:3] == b"\xff\xd8\xff":
        return "jpg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    # Nothing recognised. Fall back to the declared type only if it is one we
    # allow, so an unknown blob is rejected rather than stored as-is.
    ext = _ALLOWED_TYPES.get((declared or "").lower())
    if ext is None:
        raise StorageError("Frame is not a JPEG, PNG or WebP image")
    return ext


def validate_frame(data: bytes, max_bytes: int) -> None:
    """Strict check for an uploaded challenge frame: non-empty, bounded, JPEG.

    Stricter than _sniff, which falls back to the declared type: the client
    always sends JPEG, so anything else is a malformed or hostile upload and
    is refused before it reaches a decoder.
    """
    if not data:
        raise StorageError("Empty frame")
    if len(data) > max_bytes:
        raise StorageError(f"Frame is {len(data)} bytes; the limit is {max_bytes}")
    if data[:3] != b"\xff\xd8\xff":
        raise StorageError("Frame is not a JPEG image")


class EvidenceStore:
    """Content-addressed-ish blob store for capture evidence."""

    def save(self, data: bytes, *, kind: str, content_type: str | None = None) -> str:
        raise NotImplementedError

    def load(self, key: str) -> tuple[bytes, str]:
        """Return ``(data, content_type)``. Raises StorageError if missing."""
        raise NotImplementedError


class LocalEvidenceStore(EvidenceStore):
    def __init__(self, root: Path) -> None:
        self.root = root

    def save(self, data: bytes, *, kind: str, content_type: str | None = None) -> str:
        if not data:
            raise StorageError("Frame is empty")
        if len(data) > MAX_EVIDENCE_BYTES:
            raise StorageError("Frame is larger than 5MB")
        ext = _sniff(data, content_type)
        key = f"{kind}/{uuid.uuid4()}.{ext}"
        path = self.root / key
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return key

    def load(self, key: str) -> tuple[bytes, str]:
        # resolve() then check containment: a stored key is always generated, but
        # this endpoint is reachable from the network and the check is one line.
        path = (self.root / key).resolve()
        if not path.is_relative_to(self.root.resolve()):
            raise StorageError("Invalid evidence key")
        if not path.is_file():
            raise StorageError("Evidence file is missing")
        ext = path.suffix.lstrip(".").lower()
        content_type = {"jpg": "image/jpeg", "png": "image/png", "webp": "image/webp"}.get(
            ext, "application/octet-stream"
        )
        return path.read_bytes(), content_type


def _multipart(fields: dict[str, str], file_field: str, filename: str,
               data: bytes, content_type: str) -> tuple[bytes, str]:
    """Build a multipart/form-data body. Cloudinary's upload API wants one and
    the stdlib has no encoder, so this is 15 lines instead of a dependency."""
    boundary = f"----geoface{uuid.uuid4().hex}"
    parts: list[bytes] = []
    for name, value in fields.items():
        parts.append(
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"{name}\"\r\n\r\n"
            f"{value}\r\n".encode()
        )
    parts.append(
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"{file_field}\"; "
        f"filename=\"{filename}\"\r\nContent-Type: {content_type}\r\n\r\n".encode()
    )
    parts.append(data)
    parts.append(f"\r\n--{boundary}--\r\n".encode())
    return b"".join(parts), f"multipart/form-data; boundary={boundary}"


class CloudinaryEvidenceStore(EvidenceStore):
    """Cloudinary-hosted evidence.

    Uploads are **signed** and stored with ``type=authenticated``, so the asset
    is not reachable from its public ID alone — a delivery URL only works with
    Cloudinary's signature on it. These are photographs of employees' faces;
    an unlisted-but-public URL is a link away from being a leak.

    What lands in the database is the full ``secure_url`` Cloudinary returns,
    which already carries that signature. Reads are proxied back through
    GET /attendance/marks/{id}/evidence rather than handing the URL to the
    browser, so the existing role check stays in force and the link never
    leaves the server.
    """

    API = "https://api.cloudinary.com/v1_1"

    def __init__(self, cloud_name: str, api_key: str, api_secret: str,
                 folder: str, delivery_type: str = "authenticated") -> None:
        self.cloud_name = cloud_name
        self.api_key = api_key
        self.api_secret = api_secret
        self.folder = folder.strip("/")
        self.delivery_type = delivery_type

    def _sign(self, params: dict[str, str]) -> str:
        # Cloudinary: sha1 of the alphabetically sorted "k=v&..." string with
        # the API secret appended. api_key and file are excluded.
        import hashlib

        payload = "&".join(f"{k}={params[k]}" for k in sorted(params))
        return hashlib.sha1(f"{payload}{self.api_secret}".encode()).hexdigest()

    def save(self, data: bytes, *, kind: str, content_type: str | None = None) -> str:
        import json as _json
        import time
        import urllib.error
        import urllib.request

        if not data:
            raise StorageError("Frame is empty")
        if len(data) > MAX_EVIDENCE_BYTES:
            raise StorageError("Frame is larger than 5MB")
        ext = _sniff(data, content_type)

        folder = f"{self.folder}/{kind}" if self.folder else kind
        signed = {
            "folder": folder,
            "public_id": uuid.uuid4().hex,
            "timestamp": str(int(time.time())),
            "type": self.delivery_type,
        }
        fields = {**signed, "signature": self._sign(signed), "api_key": self.api_key}
        body, content = _multipart(
            fields, "file", f"frame.{ext}", data,
            f"image/{'jpeg' if ext == 'jpg' else ext}",
        )
        request = urllib.request.Request(
            f"{self.API}/{self.cloud_name}/image/upload",
            data=body, method="POST", headers={"Content-Type": content},
        )
        try:
            with urllib.request.urlopen(request, timeout=20) as response:
                payload = _json.loads(response.read())
        except urllib.error.HTTPError as exc:
            raise StorageError(f"Cloudinary upload failed: {exc.read()[:200]!r}") from None
        except urllib.error.URLError as exc:
            raise StorageError(f"Cloudinary unreachable: {exc}") from None

        url = payload.get("secure_url")
        if not url:
            raise StorageError("Cloudinary returned no secure_url")
        return url

    def load(self, key: str) -> tuple[bytes, str]:
        import urllib.error
        import urllib.request

        if not key.startswith("https://"):
            raise StorageError("Not a Cloudinary URL")
        try:
            with urllib.request.urlopen(key, timeout=20) as response:
                return response.read(), response.headers.get("Content-Type", "image/jpeg")
        except urllib.error.URLError as exc:
            raise StorageError(f"Cloudinary fetch failed: {exc}") from None


class SupabaseEvidenceStore(EvidenceStore):
    """Private-bucket storage. Unused until the buckets exist (plan Gate 2)."""

    def __init__(self, url: str, service_key: str, bucket: str) -> None:
        self.url = url.rstrip("/")
        self.service_key = service_key
        self.bucket = bucket

    def _request(self, method: str, key: str, body: bytes | None, content_type: str | None):
        import urllib.error
        import urllib.request

        request = urllib.request.Request(
            f"{self.url}/storage/v1/object/{self.bucket}/{key}",
            data=body,
            method=method,
            headers={
                "Authorization": f"Bearer {self.service_key}",
                **({"Content-Type": content_type} if content_type else {}),
            },
        )
        try:
            with urllib.request.urlopen(request, timeout=15) as response:
                return response.read(), response.headers.get("Content-Type", "image/jpeg")
        except urllib.error.URLError as exc:
            raise StorageError(f"Supabase storage: {exc}") from None

    def save(self, data: bytes, *, kind: str, content_type: str | None = None) -> str:
        if not data:
            raise StorageError("Frame is empty")
        if len(data) > MAX_EVIDENCE_BYTES:
            raise StorageError("Frame is larger than 5MB")
        ext = _sniff(data, content_type)
        key = f"{kind}/{uuid.uuid4()}.{ext}"
        self._request("POST", key, data, f"image/{'jpeg' if ext == 'jpg' else ext}")
        return key

    def load(self, key: str) -> tuple[bytes, str]:
        return self._request("GET", key, None, None)


_store: EvidenceStore | None = None


def get_evidence_store() -> EvidenceStore:
    """Cached per process; mirrors get_face_engine()."""
    global _store
    if _store is not None:
        return _store

    settings = get_settings()
    backend = settings.STORAGE_BACKEND.lower()
    if backend == "cloudinary":
        missing = [
            name for name in ("CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY",
                              "CLOUDINARY_API_SECRET")
            if not getattr(settings, name)
        ]
        if missing:
            raise StorageError(
                f"STORAGE_BACKEND=cloudinary needs {', '.join(missing)} in backend/.env"
            )
        _store = CloudinaryEvidenceStore(
            settings.CLOUDINARY_CLOUD_NAME, settings.CLOUDINARY_API_KEY,
            settings.CLOUDINARY_API_SECRET, settings.CLOUDINARY_FOLDER,
            settings.CLOUDINARY_DELIVERY_TYPE,
        )
    elif backend == "supabase":
        if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_KEY:
            raise StorageError(
                "STORAGE_BACKEND=supabase needs SUPABASE_URL and SUPABASE_SERVICE_KEY"
            )
        _store = SupabaseEvidenceStore(
            settings.SUPABASE_URL, settings.SUPABASE_SERVICE_KEY,
            settings.SUPABASE_BUCKET_EVIDENCE,
        )
    elif backend == "local":
        root = Path(settings.STORAGE_LOCAL_DIR)
        if not root.is_absolute():
            root = BACKEND_DIR / root
        _store = LocalEvidenceStore(root)
    else:
        raise StorageError(f"Unknown STORAGE_BACKEND {settings.STORAGE_BACKEND!r}")
    return _store


def reset_evidence_store() -> None:
    """Drop the cached store — used by tests that repoint the root."""
    global _store
    _store = None


def load_evidence(key: str) -> tuple[bytes, str]:
    """Read a stored capture, dispatching on the key's own shape.

    Switching STORAGE_BACKEND does not rewrite rows already in the database, so
    a single deployment can hold local keys and Cloudinary URLs side by side.
    Reading has to follow the key, not the current setting, or every capture
    taken before the switch would 404.
    """
    if key.startswith("https://") or key.startswith("http://"):
        import urllib.error
        import urllib.request

        try:
            with urllib.request.urlopen(key, timeout=20) as response:
                return response.read(), response.headers.get("Content-Type", "image/jpeg")
        except urllib.error.URLError as exc:
            raise StorageError(f"Could not fetch the stored image: {exc}") from None

    store = get_evidence_store()
    if isinstance(store, LocalEvidenceStore):
        return store.load(key)
    # Configured for a remote backend but holding a bare key: it can only have
    # come from the local store, so read it from there.
    settings = get_settings()
    root = Path(settings.STORAGE_LOCAL_DIR)
    if not root.is_absolute():
        root = BACKEND_DIR / root
    return LocalEvidenceStore(root).load(key)


def store_frame(data: bytes, *, kind: str, content_type: str | None = None) -> str | None:
    """Save a frame, returning its key, or None if it could not be stored.

    Deliberately non-fatal: losing the evidence image must not fail an
    otherwise-valid check-in, since the employee cannot do anything about a
    full disk. The row simply carries no image and the UI shows no button.
    """
    try:
        return get_evidence_store().save(data, kind=kind, content_type=content_type)
    except StorageError:
        return None
