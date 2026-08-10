"""Storage backends — the parts that can be checked without an account."""

import pytest

from app.services.storage import (
    CloudinaryEvidenceStore,
    LocalEvidenceStore,
    StorageError,
    _multipart,
    _sniff,
)

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 32


def test_cloudinary_signature_follows_the_documented_construction():
    """Cloudinary signs sha1(<params sorted and &-joined><api_secret>).

    Pinned to the construction rather than to a published hash: this suite runs
    with no Cloudinary account, so the only honest check is that the pieces are
    assembled in the documented order. A wrong signature shows up as a 401 on
    the first real upload — see the setup steps for how to smoke-test that.
    """
    import hashlib

    store = CloudinaryEvidenceStore("demo", "key", "abcd", "folder")
    expected = hashlib.sha1(b"public_id=sample&timestamp=1315060510abcd").hexdigest()
    assert store._sign({"timestamp": "1315060510", "public_id": "sample"}) == expected


def test_cloudinary_signature_depends_on_the_secret():
    a = CloudinaryEvidenceStore("demo", "key", "secret-one", "f")
    b = CloudinaryEvidenceStore("demo", "key", "secret-two", "f")
    params = {"timestamp": "1", "public_id": "x"}
    assert a._sign(params) != b._sign(params)


def test_cloudinary_signature_sorts_parameters():
    """Cloudinary requires the parameters in alphabetical order; insertion
    order must not change the result."""
    store = CloudinaryEvidenceStore("demo", "key", "abcd", "folder")
    forwards = store._sign({"a": "1", "b": "2", "c": "3"})
    backwards = store._sign({"c": "3", "b": "2", "a": "1"})
    assert forwards == backwards


def test_multipart_body_is_well_formed():
    body, content_type = _multipart(
        {"timestamp": "123", "folder": "x"}, "file", "frame.png", PNG, "image/png"
    )
    boundary = content_type.split("boundary=")[1]
    assert body.startswith(f"--{boundary}".encode())
    assert body.endswith(f"\r\n--{boundary}--\r\n".encode())
    assert b'name="timestamp"' in body and b"123" in body
    assert b'filename="frame.png"' in body
    # The raw bytes must survive untouched or the upload is corrupt.
    assert PNG in body


def test_sniff_reads_the_magic_number_not_the_claim():
    assert _sniff(PNG, "image/jpeg") == "png"
    assert _sniff(JPEG, "image/png") == "jpg"


def test_sniff_rejects_an_unknown_type():
    with pytest.raises(StorageError):
        _sniff(b"not an image at all", "application/zip")


def test_local_store_rejects_a_key_escaping_its_root(tmp_path):
    store = LocalEvidenceStore(tmp_path)
    with pytest.raises(StorageError):
        store.load("../../../etc/passwd")


def test_local_store_round_trips(tmp_path):
    store = LocalEvidenceStore(tmp_path)
    key = store.save(PNG, kind="check-in", content_type="image/png")
    assert key.startswith("check-in/")
    data, content_type = store.load(key)
    assert data == PNG
    assert content_type == "image/png"


def test_local_store_rejects_an_empty_frame(tmp_path):
    with pytest.raises(StorageError):
        LocalEvidenceStore(tmp_path).save(b"", kind="check-in")


def test_local_store_rejects_an_oversized_frame(tmp_path):
    with pytest.raises(StorageError):
        LocalEvidenceStore(tmp_path).save(
            PNG + b"\x00" * (6 * 1024 * 1024), kind="check-in", content_type="image/png"
        )


def test_missing_evidence_reports_rather_than_crashes(tmp_path):
    with pytest.raises(StorageError):
        LocalEvidenceStore(tmp_path).load("check-in/does-not-exist.png")
