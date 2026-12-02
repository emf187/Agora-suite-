"""
Agora — Auth module.

Handles portal login (lecturer / student / admin), JWT tokens,
refresh-rotation with family revocation, rate limiting, and audit logging.

Each login endpoint returns an access token (15 min) + a refresh token
(opaque, family-managed, 30 days).  The refresh token is stored as a
SHA-256 hash in the `refresh_tokens` table; family_id enables bulk revocation.
"""
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel

from app.core.config import settings
from app.core.db import get_session, execute_sql
from app.models import Users, Roles, get_portal_from_role
from app.core.security import (
    verify_password, make_access_token, decode_access_token,
    make_refresh_token_family, refresh_token_valid,
    login_rate_limiter, log_audit,
)

# -----------------------------------------------------------------
# Login credentials data model (JSON body)
# -----------------------------------------------------------------
class LoginCreds(BaseModel):
    login_id: str      # staff ID for lecturers, matric number for students
    password: str      # plain password; argon2id verified
    account_type: str  # undergraduate|postgraduate|phd|lecturer

# -----------------------------------------------------------------
# Router
# -----------------------------------------------------------------
router = APIRouter(prefix="/auth", tags=["Authentication"])

# -----------------------------------------------------------------
# Helper: extract client IP from the incoming FastAPI request
# -----------------------------------------------------------------
def _get_client_ip(request) -> str:
    """Best-effort client IP; falls back to 'unknown'."""
    try:
        return request.client.host
    except Exception:
        return "unknown"

# Dependency to get a DB session per route
from app.models import Users as UsersTable

# -----------------------------------------------------------------
# 1. Lecturer login
# -----------------------------------------------------------------
@router.post("/lecturer/login", status_code=status.HTTP_200_OK)
async def lecturer_login(
    creds: LoginCreds,
    background: BackgroundTasks,
    db: AsyncSession = Depends(get_session),
):
    """Lecturer login: staff ID + password."""
    allowed = login_rate_limiter.hit()
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many login attempts. Try again later.",
        )

    result = await db.execute(
        UsersTable.__table__.select().where(UsersTable.login_id == creds.login_id)
    )
    user = result.scalar_one_or_none()
    if not user or not user.is_active or user.deleted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    if user.role_id != 2:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is not registered as a lecturer.",
        )
    if user.account_type != "lecturer":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This login ID is not registered as a lecturer account type.",
        )

    if not verify_password(creds.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    user.token_version += 1
    db.add(user)
    await db.commit()
    await db.refresh(user)

    access_token = make_access_token(subject=user.id)
    refresh_token, family_id = make_refresh_token_family(user.id)

    background.add_task(
        log_audit, user.id, "lecturer_login", ip="127.0.0.1",
        ua="Agora/1.0"
    )

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "expires_in": settings.access_token_minutes * 60,
        "portal": "lecturer",
    }


# -----------------------------------------------------------------
# 2. Student login
# -----------------------------------------------------------------
@router.post("/student/login", status_code=status.HTTP_200_OK)
async def student_login(
    creds: LoginCreds,
    background: BackgroundTasks,
    db: AsyncSession = Depends(get_session),
):
    """Student login: matric number + password."""
    allowed = login_rate_limiter.hit()
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many login attempts. Try again later.",
        )

    result = await db.execute(
        UsersTable.__table__.select().where(UsersTable.login_id == creds.login_id)
    )
    user = result.scalar_one_or_none()
    if not user or not user.is_active or user.deleted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    if user.role_id != 3:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is not registered as a student.",
        )
    if user.account_type not in ("undergraduate", "postgraduate", "phd"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This login ID is not registered as a student account type.",
        )

    if not verify_password(creds.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    user.token_version += 1
    db.add(user)
    await db.commit()
    await db.refresh(user)

    access_token = make_access_token(subject=user.id)
    refresh_token, family_id = make_refresh_token_family(user.id)

    background.add_task(
        log_audit, user.id, "student_login", ip="127.0.0.1",
        ua="Agora/1.0"
    )

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "expires_in": settings.access_token_minutes * 60,
        "portal": "student",
    }


# -----------------------------------------------------------------
# 3. Admin login
# -----------------------------------------------------------------
@router.post("/admin/login", status_code=status.HTTP_200_OK)
async def admin_login(
    creds: LoginCreds,
    background: BackgroundTasks,
    db: AsyncSession = Depends(get_session),
):
    """Admin login."""
    allowed = login_rate_limiter.hit()
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many login attempts. Try again later.",
        )

    result = await db.execute(
        UsersTable.__table__.select().where(UsersTable.login_id == creds.login_id)
    )
    user = result.scalar_one_or_none()
    if not user or not user.is_active or user.deleted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    if user.role_id != 1:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is not an admin.",
        )
    # Admin account type check is not enforced the same way;
    # admins have institution-level access separate from the student/lecturer types.

    if not verify_password(creds.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    user.token_version += 1
    db.add(user)
    await db.commit()
    await db.refresh(user)

    access_token = make_access_token(subject=user.id)
    refresh_token, _ = make_refresh_token_family(user.id)

    background.add_task(
        log_audit, user.id, "admin_login", ip="127.0.0.1",
        ua="Agora/1.0"
    )

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "expires_in": settings.access_token_minutes * 60,
        "portal": "admin",
    }


# -----------------------------------------------------------------
# 4. Refresh token endpoint
# -----------------------------------------------------------------
@router.post("/refresh", status_code=status.HTTP_200_OK)
async def refresh_token_endpoint(
    credentials: HTTPAuthorizationCredentials = Depends(HTTPBearer()),
    db: AsyncSession = Depends(get_session),
):
    """Exchange a valid refresh token for new access + refresh pair."""
    token = credentials.credentials

    try:
        payload = decode_access_token(token)
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        )

    user_id = payload.get("sub")
    family_id = payload.get("family_id")

    if not user_id or not family_id:
        raise HTTPException(status_code=401, detail="Malformed refresh token")

    is_valid = await refresh_token_valid(token, family_id)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token revoked or replaced",
        )

    user = await db.get(Users, user_id)
    if not user or not user.is_active or user.deleted_at is not None:
        raise HTTPException(status_code=401, detail="User no longer active")

    new_access, new_family = make_refresh_token_family(user.id)
    new_access_token = make_access_token(subject=user.id)

    await execute_sql(db, f"""
        UPDATE refresh_tokens
        SET revoked_at = now(), replaced_by = '{new_family}'
        WHERE family_id = '{family_id}' AND revoked_at IS NULL
    """)

    return {
        "access_token": new_access_token,
        "refresh_token": new_access,
        "token_type": "bearer",
        "expires_in": settings.access_token_minutes * 60,
        "portal": get_portal_from_role(user.role_id),
    }


# -----------------------------------------------------------------
# 5. /me endpoint
# -----------------------------------------------------------------
@router.get("/me", status_code=status.HTTP_200_OK)
async def get_current_user_me(
    db: AsyncSession = Depends(get_session),
):
    return {"detail": "use portal-typed dependency from app.api.deps"}


# -----------------------------------------------------------------
# 6. Logout
# -----------------------------------------------------------------
@router.post("/logout", status_code=status.HTTP_200_OK)
async def logout(
    credentials: HTTPAuthorizationCredentials = Depends(HTTPBearer()),
    db: AsyncSession = Depends(get_session),
):
    token = credentials.credentials
    try:
        payload = decode_access_token(token)
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

    user_id = payload.get("sub")
    family_id = payload.get("family_id")

    if user_id and family_id:
        await execute_sql(db, f"""
            UPDATE refresh_tokens
            SET revoked_at = now()
            WHERE family_id = '{family_id}' AND user_id = '{user_id}'
        """)

    return {"detail": "logged out"}


# -----------------------------------------------------------------
# Export
# -----------------------------------------------------------------
__all__ = ["router"]

import sqlalchemy  # noqa: F401 – keeps the linter happy; remove if unused
