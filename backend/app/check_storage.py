"""Verify the configured evidence storage actually works, end to end.

    python -m app.check_storage

Uploads a small generated image, reads it back, and compares the bytes. Run it
after filling in Cloudinary credentials: a wrong API secret shows up as a 401
on the first real check-in otherwise, which is a bad time to find out.
"""

import sys

from app.core.config import get_settings
from app.services.placeholder import placeholder_capture
from app.services.storage import StorageError, get_evidence_store, load_evidence


def main() -> int:
    settings = get_settings()
    print(f"STORAGE_BACKEND = {settings.STORAGE_BACKEND}")
    if settings.STORAGE_BACKEND.lower() == "cloudinary":
        print(f"  cloud name    = {settings.CLOUDINARY_CLOUD_NAME}")
        print(f"  folder        = {settings.CLOUDINARY_FOLDER}")
        print(f"  delivery type = {settings.CLOUDINARY_DELIVERY_TYPE}")
        if settings.CLOUDINARY_DELIVERY_TYPE != "authenticated":
            print("  WARNING: delivery type is not 'authenticated' — uploaded face")
            print("           photos are viewable by anyone with the URL.")

    try:
        store = get_evidence_store()
    except StorageError as exc:
        print(f"\nFAILED to initialise storage: {exc}")
        return 1

    image = placeholder_capture("storage-check")
    print(f"\nUploading a {len(image)} byte test image...")
    try:
        key = store.save(image, kind="storage-check", content_type="image/png")
    except StorageError as exc:
        print(f"FAILED to upload: {exc}")
        return 1
    print(f"  stored as: {key}")

    print("Reading it back...")
    try:
        data, content_type = load_evidence(key)
    except StorageError as exc:
        print(f"FAILED to read back: {exc}")
        print("  The upload worked but the stored reference is not readable.")
        return 1

    if data != image:
        print(f"FAILED: read back {len(data)} bytes, expected {len(image)}")
        return 1

    print(f"  read back {len(data)} bytes as {content_type} - identical")
    print("\nStorage is working. Delete the test image from your dashboard if you like;")
    print("it is under the 'storage-check' folder.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
