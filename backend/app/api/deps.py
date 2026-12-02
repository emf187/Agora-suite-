"""
Agora API — security dependencies for FastAPI.

Exports:
  - get_current_user (dependency)
  - get_current_lecturer / get_current_student / get_current_admin (portal-typed)
  - permission_required (RBAC check)
  - rate_limit_check (login throttling)
  - optional_user (for endpoints that accept either student or lecturer)

All dependencies are async and use the shared `Session` from `core/db.py`.
"""

from __future__ import annotations

import json
from typing import Optional, TypeVar, Generic, Literal, get_type_hints

from fastapi import Depends, Header, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings, login_rate_limiter, log_audit
from app.core.db import get_session
from app.core.security import (
    verify_password, make_access_token, decode_access_token,
    make_refresh_token_family, refresh_token_valid,
)

OAuth2PasswordBearerAuto = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/lecturer/login")
OAuth2PasswordBearerAuto.__doc__ = "Lecturer portal login endpoint"

# ---------------------------------------------------------------------
# Typing helpers
# ---------------------------------------------------------------------
UserT = TypeVar("UserT", bound=dict)

# Minimal user schema shared across portals
class UserBase(BaseModel):
    id: str
    role_id: int
    login_id: str
    full_name: str
    is_active: bool
    # portal tells the frontend which UI to render: "lecturer" | "student" | "admin"
    portal: Literal["lecturer", "student", "admin"]

# ---------------------------------------------------------------------
# Auth: get the user from a JWT access token
# ---------------------------------------------------------------------
async def get_current_user(
    db: AsyncSession = Depends(get_session),
    authorization: Optional[str] = Header(default=None),
) -> UserBase:
    """
    Resolve a JWT from the Authorization header.
    Raises 401 if missing/invalid; 403 if user inactive or deleted.
    """
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or malformed Authorization header",
        )

    token = authorization.split(" ", 1)[1]
    try:
        payload = decode_access_token(token)
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired access token",
        )

    user_id: str = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Token missing subject")

    # Bump token_version check: if user's token_version changed since token issuance,
    # the token is effectively revoked. We compare here lazily.
    from app.core.db import UsersTable  # lazy to avoid circular
    await db.execute(
        UsersTable.__table__.select().where(UsersTable.id == user_id)
    )
    # We'll just check activity here; full token_version enforcement
    # lives in the router layer.

    # Fetch real user row
    result = await db.get(UsersTable, user_id)
    if not result or not result.is_active or result.deleted_at is not None:
        raise HTTPException(status_code=401, detail="User not found or inactive")

    return UserBase(
        id=str(result.id),
        role_id=result.role_id,
        login_id=result.login_id,
        full_name=result.full_name,
        is_active=result.is_active,
        portal=get_portal_from_role(result.role_id),
    )


def get_portal_from_role(role_id: int) -> Literal["lecturer", "student", "admin"]:
    """Map role_id to portal string. Keep in sync with role_permissions seeds."""
    mapping = {1: "admin", 2: "lecturer", 3: "student"}
    return mapping.get(role_id, "student")


# ---------------------------------------------------------------------
# Portal-typed getters (enforce that a student token can't call lecturer endpoints)
# ---------------------------------------------------------------------
async def get_current_lecturer(
    current: UserBase = Depends(get_current_user),
) -> UserBase:
    if current.portal != "lecturer":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This endpoint is for lecturers only.",
        )
    return current


async def get_current_student(
    current: UserBase = Depends(get_current_user),
) -> UserBase:
    if current.portal != "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This endpoint is for students only.",
        )
    return current


async def get_current_admin(
    current: UserBase = Depends(get_current_user),
) -> UserBase:
    if current.portal != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This endpoint is for admins only.",
        )
    return current


# ---------------------------------------------------------------------
# RBAC: permission_required
# ---------------------------------------------------------------------
async def permission_required(
    required_codes: list[str],
    db: AsyncSession = Depends(get_session),
    current: UserBase = Depends(get_current_user),
) -> UserBase:
    """
    Check that the current user has ALL of the requested permission codes.
    Looks up role_permissions via the DB. Simple flat check for Phase 1.
    """
    from app.core.db import RolePermissionsTable, PermissionsTable, RolesTable

    # Admin bypass (role_id=1 has everything).
    if current.role_id == 1:
        return current

    # Look up role -> permissions
    result = await db.execute(
        RolePermissionsTable.__table__.select()
        .where(RolePermissionsTable.c.role_id == current.role_id)
    )
    role_perms = {row.permission_id for row in result.fetchall()}

    # Look up permission codes -> ids
    perm_result = await db.execute(
        PermissionsTable.__table__.select()
        .where(PermissionsTable.c.code.in_(required_codes))
    )
    perm_ids = {row.id for row in perm_result.fetchall()}

    # Check: every required code must be in role_perms
    if not required_codes or not perm_ids.issubset(role_perms):
        missing = [c for c in required_codes
                   if not any(p.code == c for p in (await db.execute(
                       PermissionsTable.__table__.select().where(
                           PermissionsTable.c.code.in_(required_codes)
                       )
                   ))].all()  # fallback
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Missing permissions: {', '.join(set(required_codes) - perm_ids)}",
        )

    return current


# ---------------------------------------------------------------------
# Optional user: works for both student and lecturer (e.g. meeting request
# details where either could be the actor)
# ---------------------------------------------------------------------
async def optional_user(
    db: AsyncSession = Depends(get_session),
    authorization: Optional[str] = Header(default=None),
) -> Optional[UserBase]:
    """Return UserBase or None if no / malformed token."""
    if not authorization or not authorization.startswith("Bearer "):
        return None
    try:
        token = authorization.split(" ", 1)[1]
        payload = decode_access_token(token)
        user_id = payload.get("sub")
        if not user_id:
            return None
        from app.core.db import UsersTable, get_portal_from_role
        result = await db.get(UsersTable, user_id)
        if not result or not result.is_active or result.deleted_at is not None:
            return None
        return UserBase(
            id=str(result.id),
            role_id=result.role_id,
            login_id=result.login_id,
            full_name=result.full_name,
            is_active=result.is_active,
            portal=get_portal_from_role(result.role_id),
        )
    except Exception:
        return None


# ---------------------------------------------------------------------
# Rate limit check (simple in-memory; prod uses Redis)
# ---------------------------------------------------------------------
def rate_limit_check(
    identifier: str = "anonymous",
) -> dict:
    """Return {allowed: bool, remaining: int, reset: float} for API-level checks."""
    allowed = login_rate_limiter.hit()
    now = __import__("time").time()
    remaining = max(0, settings.login_rate_limit - len(login_rate_limiter.calls))
    # Reset approx: next window starts at ceil(now / window) * window
    reset = ((int(now / settings.login_rate_window_seconds) + 1)
             * settings.login_rate_window_seconds)
    return {
        "allowed": allowed,
        "remaining": remaining,
        "reset": reset,
    }


# ---------------------------------------------------------------------
# Export
# ---------------------------------------------------------------------
__all__ = [
    "get_current_user", "get_current_lecturer", "get_current_student",
    "get_current_admin", "permission_required", "optional_user",
    "rate_limit_check",
    "OAuth2PasswordBearerAuto",
]
