import uuid

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_admin
from app.api.responses import evidence_response
from app.core.security import hash_password
from app.db.session import get_db
from app.models.attendance import FaceTemplate
from app.models.enums import AuditAction, Role, Status
from app.models.user import EmployeeProfile, User
from app.schemas.employee import EmployeeCreate, EmployeeOut, EmployeeUpdate
from app.services.audit import record_audit

router = APIRouter(prefix="/employees", tags=["employees"])


def _row_to_out(user: User, profile: EmployeeProfile, face_enrolled: bool) -> EmployeeOut:
    return EmployeeOut(
        id=user.user_id,
        employee_code=profile.employee_code,
        name=user.name,
        email=user.email,
        phone=user.phone_no,
        designation=profile.designation,
        department=profile.department,
        assigned_site_id=profile.assigned_site_id,
        face_enrolled=face_enrolled,
        status=profile.status,
        avatar=user.avatar_url,
        join_date=profile.joining_date,
    )


def _base_query():
    """User joined to profile, with a face_enrolled flag computed in SQL so the
    list endpoint stays a single round trip."""
    enrolled = (
        select(func.count(FaceTemplate.face_template_id))
        .where(FaceTemplate.employee_id == User.user_id)
        .scalar_subquery()
    )
    return select(User, EmployeeProfile, (enrolled > 0)).join(
        EmployeeProfile, EmployeeProfile.employee_id == User.user_id
    )


@router.get("", response_model=list[EmployeeOut], summary="List employees")
def list_employees(
    site_id: uuid.UUID | None = None,
    status_filter: Status | None = None,
    q: str | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[EmployeeOut]:
    stmt = _base_query()
    if site_id:
        stmt = stmt.where(EmployeeProfile.assigned_site_id == site_id)
    if status_filter:
        stmt = stmt.where(EmployeeProfile.status == status_filter)
    if q:
        like = f"%{q.lower()}%"
        stmt = stmt.where(
            func.lower(User.name).like(like) | func.lower(EmployeeProfile.employee_code).like(like)
        )
    return [_row_to_out(u, p, e) for u, p, e in db.execute(stmt.order_by(User.name)).all()]


@router.get("/{employee_id}/face-reference",
            summary="The enrolled reference photo, to compare a capture against")
def face_reference(
    employee_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Response:
    if user.role != Role.ADMIN and employee_id != user.user_id:
        raise HTTPException(status_code=404, detail="Employee not found")
    template = db.scalar(
        select(FaceTemplate)
        .where(
            FaceTemplate.employee_id == employee_id,
            FaceTemplate.enrolled_image_url.is_not(None),
        )
        .order_by(FaceTemplate.created_at.desc())
    )
    if template is None or not template.enrolled_image_url:
        raise HTTPException(status_code=404, detail="No enrolled reference photo")
    return evidence_response(template.enrolled_image_url)


@router.get("/{employee_id}", response_model=EmployeeOut)
def get_employee(
    employee_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> EmployeeOut:
    row = db.execute(_base_query().where(User.user_id == employee_id)).first()
    if row is None:
        raise HTTPException(status_code=404, detail="Employee not found")
    return _row_to_out(*row)


@router.post("", response_model=EmployeeOut, status_code=status.HTTP_201_CREATED)
def create_employee(
    payload: EmployeeCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> EmployeeOut:
    if db.scalar(select(User).where(User.email == payload.email)):
        raise HTTPException(status_code=409, detail="Email already in use")
    if db.scalar(
        select(EmployeeProfile).where(EmployeeProfile.employee_code == payload.employee_code)
    ):
        raise HTTPException(status_code=409, detail="Employee code already in use")

    user = User(
        name=payload.name,
        email=payload.email,
        phone_no=payload.phone,
        avatar_url=payload.avatar,
        role=Role.EMPLOYEE,
        status=payload.status,
        # Nullable by design: an admin can provision the record before the
        # employee sets a password.
        password_hash=hash_password(payload.password) if payload.password else None,
    )
    db.add(user)
    db.flush()

    profile = EmployeeProfile(
        employee_id=user.user_id,
        employee_code=payload.employee_code,
        designation=payload.designation,
        department=payload.department,
        joining_date=payload.join_date,
        assigned_site_id=payload.assigned_site_id,
        status=payload.status,
    )
    db.add(profile)
    record_audit(
        db, admin, AuditAction.EMPLOYEE_CREATED, "employees", payload.name, "employee",
        f"Created employee {payload.employee_code}",
    )
    db.commit()
    return _row_to_out(user, profile, False)


@router.patch("/{employee_id}", response_model=EmployeeOut)
def update_employee(
    employee_id: uuid.UUID,
    payload: EmployeeUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> EmployeeOut:
    row = db.execute(_base_query().where(User.user_id == employee_id)).first()
    if row is None:
        raise HTTPException(status_code=404, detail="Employee not found")
    user, profile, enrolled = row

    data = payload.model_dump(exclude_unset=True)
    for field, column in (("name", "name"), ("email", "email"), ("phone", "phone_no"),
                          ("avatar", "avatar_url")):
        if field in data:
            setattr(user, column, data[field])
    for field, column in (("designation", "designation"), ("department", "department"),
                          ("assigned_site_id", "assigned_site_id"),
                          ("join_date", "joining_date"), ("status", "status")):
        if field in data:
            setattr(profile, column, data[field])
    if "status" in data:
        user.status = data["status"]
    if data.get("password"):
        user.password_hash = hash_password(data["password"])

    record_audit(
        db, admin, AuditAction.EMPLOYEE_UPDATED, "employees", user.name, "employee",
        # Recorded separately: a password reset by an administrator is exactly
        # the kind of change an audit trail exists to show.
        f"Updated employee {profile.employee_code}"
        + (" (password reset)" if data.get("password") else ""),
    )
    db.commit()
    return _row_to_out(user, profile, enrolled)


@router.delete("/{employee_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_employee(
    employee_id: uuid.UUID,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> None:
    user = db.get(User, employee_id)
    if user is None or user.role != Role.EMPLOYEE:
        raise HTTPException(status_code=404, detail="Employee not found")
    record_audit(
        db, admin, AuditAction.EMPLOYEE_UPDATED, "employees", user.name, "employee",
        f"Deleted employee {user.email}",
    )
    db.delete(user)  # cascades to employee_profile
    db.commit()
