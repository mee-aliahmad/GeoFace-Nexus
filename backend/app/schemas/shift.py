"""Shift schemas — mirrors the `Shift` interface in src/types/index.ts."""

import uuid
from datetime import date as date_type
from datetime import time

from pydantic import Field, field_serializer

from app.models.enums import ShiftStatus
from app.schemas.base import APIModel


class ShiftOut(APIModel):
    id: uuid.UUID
    # Human-readable code shown in the admin table; `id` stays the UUID.
    shift_code: str
    employee_id: uuid.UUID
    # Derived by join — the DB stores only assigned_to.
    employee_name: str | None = None
    site_id: uuid.UUID
    site_name: str | None = None
    # DB shift_date -> UI `date` (doc §5.5).
    date: date_type
    start_time: time
    end_time: time
    # Derived from start/end rather than stored.
    total_hours: float = 0.0
    alert_count: int = 0
    alert_response_time: int = 0
    # DB shift_status -> UI `status`.
    status: ShiftStatus
    notes: str | None = None

    @field_serializer("start_time", "end_time")
    def _hhmm(self, v: time) -> str:
        # The UI renders these raw; mock data used "08:00", so emit HH:MM
        # rather than Python's default "08:00:00".
        return v.strftime("%H:%M")


class ShiftCreate(APIModel):
    employee_id: uuid.UUID
    site_id: uuid.UUID
    date: date_type
    start_time: time
    end_time: time
    status: ShiftStatus = ShiftStatus.UPCOMING
    notes: str | None = None
    # Alert policy. The assign form collected both of these and they were
    # silently dropped, so no session alerts were ever generated.
    alert_count: int = Field(default=0, ge=0, le=24)
    alert_response_time: int = Field(default=10, ge=1, le=120)


class ShiftUpdate(APIModel):
    employee_id: uuid.UUID | None = None
    site_id: uuid.UUID | None = None
    date: date_type | None = None
    start_time: time | None = None
    end_time: time | None = None
    status: ShiftStatus | None = None
    notes: str | None = Field(default=None)
    # Supplying these regenerates the shift's *pending* session alerts, so a
    # shift assigned without any can be fixed without recreating it.
    alert_count: int | None = Field(default=None, ge=0, le=24)
    alert_response_time: int | None = Field(default=None, ge=1, le=120)
