import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, aliased

from app.api.deps import get_current_user, require_admin
from app.db.session import get_db
from app.models.enums import AuditAction
from app.models.site import Site
from app.models.user import EmployeeProfile, User
from app.schemas.site import SiteCreate, SiteOut, SiteUpdate
from app.services.audit import record_audit
from app.services.codes import next_code

router = APIRouter(prefix="/sites", tags=["sites"])


def _base_query():
    """Site + supervisor name + assigned-employee count, in one statement."""
    supervisor = aliased(User)
    headcount = (
        select(func.count(EmployeeProfile.employee_id))
        .where(EmployeeProfile.assigned_site_id == Site.site_id)
        .scalar_subquery()
    )
    return select(Site, supervisor.name, headcount).outerjoin(
        supervisor, supervisor.user_id == Site.supervisor_id
    )


def _row_to_out(site: Site, supervisor_name: str | None, headcount: int) -> SiteOut:
    return SiteOut(
        id=site.site_id,
        site_code=site.site_code,
        name=site.site_name,
        address=site.address,
        latitude=site.latitude,
        longitude=site.longitude,
        radius=site.geofence_radius_meters,
        supervisor=supervisor_name,
        supervisor_id=site.supervisor_id,
        status=site.status,
        employee_count=headcount,
    )


@router.get("", response_model=list[SiteOut], summary="List sites")
def list_sites(
    db: Session = Depends(get_db), _: User = Depends(get_current_user)
) -> list[SiteOut]:
    rows = db.execute(_base_query().order_by(Site.site_name)).all()
    return [_row_to_out(s, n, c) for s, n, c in rows]


@router.get("/{site_id}", response_model=SiteOut)
def get_site(
    site_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)
) -> SiteOut:
    row = db.execute(_base_query().where(Site.site_id == site_id)).first()
    if row is None:
        raise HTTPException(status_code=404, detail="Site not found")
    return _row_to_out(*row)


@router.post("", response_model=SiteOut, status_code=status.HTTP_201_CREATED)
def create_site(
    payload: SiteCreate, db: Session = Depends(get_db), admin: User = Depends(require_admin)
) -> SiteOut:
    site = Site(
        site_code=next_code(db, Site.site_code, 'S'),
        site_name=payload.name,
        address=payload.address,
        latitude=payload.latitude,
        longitude=payload.longitude,
        geofence_radius_meters=payload.radius,
        supervisor_id=payload.supervisor_id,
        status=payload.status,
    )
    db.add(site)
    record_audit(db, admin, AuditAction.SITE_CREATED, "sites", payload.name, "site",
                 f"Created site {payload.name}")
    db.commit()
    # Re-query rather than returning _row_to_out(site, None, 0): the supervisor
    # name comes from a join, and hardcoding None here made a site created with
    # a supervisor come back looking like it had none.
    row = db.execute(_base_query().where(Site.site_id == site.site_id)).first()
    return _row_to_out(*row)


@router.patch("/{site_id}", response_model=SiteOut)
def update_site(
    site_id: uuid.UUID,
    payload: SiteUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> SiteOut:
    site = db.get(Site, site_id)
    if site is None:
        raise HTTPException(status_code=404, detail="Site not found")

    data = payload.model_dump(exclude_unset=True)
    mapping = {
        "name": "site_name",
        "address": "address",
        "latitude": "latitude",
        "longitude": "longitude",
        "radius": "geofence_radius_meters",
        "supervisor_id": "supervisor_id",
        "status": "status",
    }
    for field, column in mapping.items():
        if field in data:
            setattr(site, column, data[field])

    record_audit(db, admin, AuditAction.SITE_UPDATED, "sites", site.site_name, "site",
                 f"Updated site {site.site_name}")
    db.commit()
    row = db.execute(_base_query().where(Site.site_id == site_id)).first()
    return _row_to_out(*row)


@router.delete("/{site_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_site(
    site_id: uuid.UUID, db: Session = Depends(get_db), admin: User = Depends(require_admin)
) -> None:
    site = db.get(Site, site_id)
    if site is None:
        raise HTTPException(status_code=404, detail="Site not found")
    record_audit(db, admin, AuditAction.SITE_UPDATED, "sites", site.site_name, "site",
                 f"Deleted site {site.site_name}")
    try:
        db.delete(site)
        db.commit()
    except Exception:
        db.rollback()
        # shift.site_id is ON DELETE RESTRICT — a site with shifts cannot vanish.
        raise HTTPException(
            status_code=409, detail="Site still has shifts; reassign or delete them first"
        ) from None
