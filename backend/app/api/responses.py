"""Shared response helpers for the API layer."""

from fastapi import HTTPException, Response

from app.services.storage import StorageError, load_evidence


def evidence_response(key: str) -> Response:
    """Stream a stored capture back to an authorised caller.

    private + no-store: these are biometric captures, so they must not linger
    in a shared or disk cache once the reviewer closes the tab.
    """
    try:
        data, content_type = load_evidence(key)
    except StorageError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from None
    return Response(
        content=data,
        media_type=content_type,
        headers={
            "Cache-Control": "private, no-store",
            # The stored bytes are whatever the device uploaded. nosniff stops a
            # browser second-guessing our Content-Type and treating a mislabelled
            # upload as active content.
            "X-Content-Type-Options": "nosniff",
        },
    )
