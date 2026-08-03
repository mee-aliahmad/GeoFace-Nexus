import logging

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_db

logger = logging.getLogger(__name__)
router = APIRouter(tags=["health"])


@router.get("/health", summary="Liveness check including database connectivity")
def health(db: Session = Depends(get_db)) -> JSONResponse:
    """Return 200 only if the API is up *and* the database answers.

    A reachable API sitting on top of a dead database is not healthy, so a
    failed `SELECT 1` returns 503 with the driver's error rather than a
    misleading 200.
    """
    settings = get_settings()
    body = {
        "status": "ok",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "database": "connected",
    }

    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        logger.exception("Health check failed: database unreachable")
        body["status"] = "error"
        body["database"] = "unreachable"
        # str(exc) carries the driver's diagnostic; the URL (with its password)
        # is not included in SQLAlchemy's message.
        body["detail"] = str(exc).strip().splitlines()[0]
        return JSONResponse(status_code=503, content=body)

    return JSONResponse(status_code=200, content=body)
