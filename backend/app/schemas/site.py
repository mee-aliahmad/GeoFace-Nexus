"""Site schemas — mirrors the `Site` interface in src/types/index.ts.

The geofence is folded into site (doc §5.1), so the UI's `radius` maps to
`geofence_radius_meters` and the centre is the site's own lat/lng.
"""

import uuid
from decimal import Decimal

from pydantic import Field

from app.models.enums import Status
from app.schemas.base import APIModel


class SiteOut(APIModel):
    id: uuid.UUID
    # Human-readable code shown in the admin table; `id` stays the UUID.
    site_code: str
    # DB site_name -> UI `name` (doc §5.5).
    name: str
    address: str | None = None
    # float, not Decimal: the column is Numeric(9,6) which Pydantic would
    # serialise as a JSON *string*, but src/types/index.ts declares
    # `latitude: number` and the geofence display does arithmetic on it.
    latitude: float
    longitude: float
    # DB geofence_radius_meters -> UI `radius`.
    radius: int | None = None
    # UI shows a supervisor *name*; the DB stores supervisor_id. Resolved by join.
    supervisor: str | None = None
    supervisor_id: uuid.UUID | None = None
    status: Status
    # Derived: employees whose assigned_site_id points here.
    employee_count: int = 0


class SiteCreate(APIModel):
    name: str = Field(min_length=1, max_length=255)
    address: str | None = None
    latitude: Decimal = Field(ge=-90, le=90)
    longitude: Decimal = Field(ge=-180, le=180)
    radius: int | None = Field(default=None, ge=10, le=10000)
    supervisor_id: uuid.UUID | None = None
    status: Status = Status.ACTIVE


class SiteUpdate(APIModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    address: str | None = None
    latitude: Decimal | None = Field(default=None, ge=-90, le=90)
    longitude: Decimal | None = Field(default=None, ge=-180, le=180)
    radius: int | None = Field(default=None, ge=10, le=10000)
    supervisor_id: uuid.UUID | None = None
    status: Status | None = None
