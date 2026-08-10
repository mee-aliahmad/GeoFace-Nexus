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

app = FastAPI(title=settings.PROJECT_NAME, version=settings.VERSION)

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
