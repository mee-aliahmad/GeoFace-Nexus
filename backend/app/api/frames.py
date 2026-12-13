"""Reading a challenge burst out of a multipart upload."""

from fastapi import HTTPException, UploadFile

from app.core.config import get_settings
from app.services.storage import StorageError, validate_frame


def read_burst(uploads: list[UploadFile]) -> list[bytes]:
    """Every frame's bytes, or a 422 if the upload is malformed.

    Too MANY frames or a non-JPEG / oversized frame is a malformed request and
    is refused outright. Too FEW frames is not checked here: that is a
    verification outcome (`too_few_frames`), recorded on the attempt like any
    other failure.
    """
    settings = get_settings()
    if len(uploads) > settings.CHALLENGE_MAX_FRAMES:
        raise HTTPException(
            status_code=422,
            detail=f"{len(uploads)} frames sent; the limit is {settings.CHALLENGE_MAX_FRAMES}",
        )
    frames = []
    for i, upload in enumerate(uploads):
        # Read one byte past the limit so an oversized frame is caught without
        # pulling an arbitrarily large body into memory.
        data = upload.file.read(settings.CHALLENGE_MAX_FRAME_BYTES + 1)
        try:
            validate_frame(data, settings.CHALLENGE_MAX_FRAME_BYTES)
        except StorageError as exc:
            raise HTTPException(status_code=422, detail=f"Frame {i + 1}: {exc}") from None
        frames.append(data)
    return frames
