from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models.attendance import FaceTemplate
from app.models.enums import Role, Status
from app.models.user import AdminProfile, EmployeeProfile, User
from app.schemas.auth import ChangePasswordRequest, LoginRequest, LoginResponse, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])

# One message for every failure mode so the response cannot be used to probe
# which emails or employee codes exist.
_BAD_CREDENTIALS = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials"
)


def _profile_fields(db: Session, user: User) -> tuple[str | None, str | None]:
    """designation/department live on whichever profile matches the role."""
    if user.role == Role.ADMIN:
        p = db.get(AdminProfile, user.user_id)
    else:
        p = db.get(EmployeeProfile, user.user_id)
    return (p.designation, p.department) if p else (None, None)


def _to_user_out(db: Session, user: User) -> UserOut:
    designation, department = _profile_fields(db, user)
    enrolled = db.scalar(
        select(FaceTemplate.face_template_id).where(FaceTemplate.employee_id == user.user_id)
    )
    return UserOut(
        id=user.user_id,
        name=user.name,
        email=user.email,
        role=user.role,
        avatar=user.avatar_url,
        designation=designation,
        department=department,
        face_enrolled=enrolled is not None,
    )


@router.post("/login", response_model=LoginResponse, summary="Exchange credentials for a JWT")
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> LoginResponse:
    if payload.email:
        user = db.scalar(select(User).where(User.email == payload.email))
    else:
        user = db.scalar(
            select(User)
            .join(EmployeeProfile, EmployeeProfile.employee_id == User.user_id)
            .where(EmployeeProfile.employee_code == payload.employee_code)
        )

    # verify_password runs even when the user is missing so a bad identifier and
    # a bad password take comparable time.
    hashed = user.password_hash if user else None
    if not verify_password(payload.password, hashed) or user is None:
        raise _BAD_CREDENTIALS
    if user.status != Status.ACTIVE:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is inactive")

    return LoginResponse(
        access_token=create_access_token(user.user_id, user.role.value),
        user=_to_user_out(db, user),
    )


@router.get("/me", response_model=UserOut, summary="Current user from the bearer token")
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> UserOut:
    return _to_user_out(db, user)


@router.post("/change-password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(
    payload: ChangePasswordRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect"
        )
    user.password_hash = hash_password(payload.new_password)
    db.commit()
