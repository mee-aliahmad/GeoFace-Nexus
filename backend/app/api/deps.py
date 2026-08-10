"""Shared FastAPI dependencies: current user and role gates.

Doc §9 — roles are enforced *server-side* on every mutating endpoint. The
prototype's client-side `isAuthenticated` flag is not trusted for anything.
"""

import uuid

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.enums import Role, Status
from app.models.user import User

# auto_error=False so a missing header produces our 401 with a consistent body
# rather than FastAPI's own 403.
_bearer = HTTPBearer(auto_error=False)

_UNAUTHENTICATED = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Not authenticated",
    headers={"WWW-Authenticate": "Bearer"},
)


def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> User:
    if creds is None or not creds.credentials:
        raise _UNAUTHENTICATED

    try:
        payload = decode_access_token(creds.credentials)
        user_id = uuid.UUID(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        # Expired, tampered, wrong algorithm, or unparseable subject.
        raise _UNAUTHENTICATED from None

    user = db.get(User, user_id)
    if user is None:
        raise _UNAUTHENTICATED
    if user.status != Status.ACTIVE:
        # Deactivating a user takes effect immediately, even on a token that
        # has not expired yet.
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is inactive")
    return user


def _require(role: Role):
    def dependency(user: User = Depends(get_current_user)) -> User:
        # Role comes from the database, not the token, so a stale token cannot
        # carry a role the user no longer holds.
        if user.role != role:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Requires {role.value} role",
            )
        return user

    return dependency


require_admin = _require(Role.ADMIN)
require_employee = _require(Role.EMPLOYEE)
