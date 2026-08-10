import uuid

from pydantic import EmailStr, Field, model_validator

from app.models.enums import Role
from app.schemas.base import APIModel


class LoginRequest(APIModel):
    """Admins sign in with email, employees with their employee code —
    mirroring the two existing login screens."""

    email: EmailStr | None = None
    employee_code: str | None = None
    password: str

    @model_validator(mode="after")
    def _one_identifier(self) -> "LoginRequest":
        if not self.email and not self.employee_code:
            raise ValueError("Provide either email or employeeCode")
        return self


class UserOut(APIModel):
    """Matches the `User` interface in src/types/index.ts."""

    id: uuid.UUID
    name: str
    email: EmailStr
    role: Role
    # avatar_url in the DB; the UI calls it `avatar` (doc §5.5).
    avatar: str | None = Field(default=None)
    designation: str | None = None
    department: str | None = None
    # Whether this user has a face template yet. The employee app sends a new
    # hire to the photo setup screen on first login when this is false, so it
    # has to come from the database rather than a localStorage flag the
    # employee could clear (or set) themselves.
    face_enrolled: bool = False


class LoginResponse(APIModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ChangePasswordRequest(APIModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=72)
