"""Employee schemas — mirrors the `Employee` interface in src/types/index.ts."""

import uuid
from datetime import date

from pydantic import EmailStr, Field

from app.models.enums import Status
from app.schemas.base import APIModel


class EmployeeOut(APIModel):
    id: uuid.UUID
    employee_code: str
    name: str
    email: EmailStr
    # DB phone_no -> UI `phone` (doc §5.5); alias set explicitly because the
    # camel generator would produce `phoneNo`.
    phone: str | None = Field(default=None)
    designation: str | None = None
    department: str | None = None
    assigned_site_id: uuid.UUID | None = None
    # Derived: true when a face_template row exists for this employee.
    face_enrolled: bool = False
    status: Status
    avatar: str | None = None
    # DB joining_date -> UI `joinDate`, not `joiningDate`.
    join_date: date | None = Field(default=None, alias="joinDate")


class EmployeeCreate(APIModel):
    employee_code: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=255)
    email: EmailStr
    password: str | None = Field(default=None, min_length=8, max_length=72)
    phone: str | None = None
    designation: str | None = None
    department: str | None = None
    assigned_site_id: uuid.UUID | None = None
    join_date: date | None = Field(default=None, alias="joinDate")
    status: Status = Status.ACTIVE
    avatar: str | None = None


class EmployeeUpdate(APIModel):
    """All optional — PATCH semantics."""

    name: str | None = Field(default=None, min_length=1, max_length=255)
    email: EmailStr | None = None
    # Omit to leave the password alone. This field was previously missing while
    # the admin form sent it, so Pydantic dropped it, the request returned 200,
    # and the password silently never changed.
    password: str | None = Field(default=None, min_length=8, max_length=72)
    phone: str | None = None
    designation: str | None = None
    department: str | None = None
    assigned_site_id: uuid.UUID | None = None
    join_date: date | None = Field(default=None, alias="joinDate")
    status: Status | None = None
    avatar: str | None = None
