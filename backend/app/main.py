import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import (
    admin,
    attendance,
    auth,
    employees,
    health,
    operations,
    reports,
    shifts,
    sites,
    verification,
)
from app.core.config import get_settings

settings = get_settings()
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Load the face engine before accepting traffic.

    Eagerly, not on the first check-in: a misconfigured real engine should stop
    the server from starting at all, rather than surfacing as a failed
    verification for whoever happens to check in first. get_face_engine()
    raises FaceEngineUnavailable rather than falling back to the stub, so this
    propagates and the process exits.
    """
    from app.services.face import get_face_engine

    engine = get_face_engine()
    pose_source = settings.POSE_SOURCE.lower()
    if pose_source not in ("headpose", "landmarks"):
        raise ValueError(
            f"Unknown POSE_SOURCE={settings.POSE_SOURCE!r}. Expected headpose or landmarks."
        )
    if engine.name == "stub":
        # ASCII only: Windows consoles mangle anything else.
        logger.warning("=" * 72)
        logger.warning("FACE_ENGINE=stub - NO REAL FACE VERIFICATION IS HAPPENING.")
        logger.warning("Every identity, liveness and anti-spoof verdict is simulated.")
        logger.warning("Never run a real deployment like this. Set FACE_ENGINE=uniface.")
        logger.warning("=" * 72)
    logger.info(
        "Startup complete - face engine '%s' active, POSE_SOURCE=%s%s, "
        "challenge %d steps, %d-%d frames, pose stride %d.",
        engine.name, pose_source,
        f" ({settings.HEADPOSE_MODEL})" if pose_source == "headpose" else "",
        settings.CHALLENGE_STEP_COUNT, settings.CHALLENGE_MIN_FRAMES,
        settings.CHALLENGE_MAX_FRAMES, settings.POSE_FRAME_STRIDE,
    )
    yield


app = FastAPI(title=settings.PROJECT_NAME, version=settings.VERSION, lifespan=lifespan)

# The frontend is a separate Vite dev server, so it is cross-origin in dev.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(auth.router)
app.include_router(employees.router)
app.include_router(sites.router)
app.include_router(shifts.router)
app.include_router(attendance.router)
app.include_router(operations.alerts_router)
app.include_router(operations.leave_router)
app.include_router(operations.incidents_router)
app.include_router(operations.notifications_router)
app.include_router(operations.audit_router)
app.include_router(admin.router)
app.include_router(reports.router)
app.include_router(verification.router)


@app.get("/", include_in_schema=False)
def root() -> dict[str, str]:
    return {"service": settings.PROJECT_NAME, "docs": "/docs", "health": "/health"}
