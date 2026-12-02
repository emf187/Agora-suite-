"""
Agora API — v1 router.

Includes every module router under /api/v1. Import order is intentionally
alphabetical to keep things predictable; each module's router defines its
own prefix and tags.
"""
from fastapi import APIRouter

# Create the v1 parent router
api_v1_router = APIRouter(prefix="/v1", tags=["Agora API v1"])

# -----------------------------------------------------------------
# Dynamically include each module router.
# Import here so they register with the FastAPI app.
# -----------------------------------------------------------------
# Auth (must be early for /me, login, refresh)
from app.modules.auth.router import router as auth_router  # noqa: F401,F403
api_v1_router.include_router(auth_router, prefix="/auth", tags=["Authentication"])

# Academics (courses, rosters, documents)
from app.modules.academics.router import router as academics_router  # noqa: F401,F403
api_v1_router.include_router(academics_router, prefix="/academics", tags=["Academics"])

# Admin user management
from app.modules.admin.router import router as admin_router  # noqa: F401,F403
api_v1_router.include_router(admin_router, prefix="/admin", tags=["Admin"])

# Attendance logic + API
from app.modules.attendance.router import router as attendance_router  # noqa: F401,F403
api_v1_router.include_router(attendance_router, prefix="/attendance", tags=["Attendance"])

# Messaging (private messages)
from app.modules.messaging.router import router as messaging_router  # noqa: F401,F403
api_v1_router.include_router(messaging_router, prefix="/messaging", tags=["Messaging"])

# Notifications
from app.modules.notifications.router import router as notifications_router  # noqa: F401,F403
api_v1_router.include_router(notifications_router, prefix="/notifications", tags=["Notifications"])

# Phase 7-9 modules (imported but routers may be empty until implemented)
from app.modules.ai.router import router as ai_router  # noqa: F401,F403
api_v1_router.include_router(ai_router, prefix="/ai", tags=["AI Study Companion"])

from app.modules.office.router import router as office_router  # noqa: F401,F403
api_v1_router.include_router(office_router, prefix="/office", tags=["Lecturer Office Suite"])

# -----------------------------------------------------------------
# Root of the v1 API
# -----------------------------------------------------------------
@api_v1_router.get("/", include_in_schema=False, tags=["Root"])
async def v1_root():
    """List available v1 endpoints."""
    return {
        "message": "Agora API v1",
        "endpoints": [
            "/auth/* (login, refresh, me)",
            "/academics/courses, /academics/documents",
            "/admin/users, /admin/audit",
            "/attendance/sessions, /attendance/records",
            "/messaging/threads, /messaging/messages",
            "/notifications/inbox",
            "/ai/chats, /ai/ask",
            "/office/docs",
        ],
    }

# -----------------------------------------------------------------
# Export the router so main.py can include it
# -----------------------------------------------------------------
__all__ = ["api_v1_router"]
