"""
Agora — Office module.

Provides file storage endpoints mounted at /api/v1/office.
- GET /api/v1/office/files — list files for the authenticated user/lecturer
- PUT /api/v1/office/files — save or update a file
- DELETE /api/v1/office/files/{fileId} — delete a file
- GET /api/v1/office/engine — report the Office conversion engine via the
  adapter gateway
"""

import asyncio
import json
import urllib.request

from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import func

from app.core.db import get_session
from app.core.security import decode_access_token
from app.models import Users, OfficeDocuments, OfficeDocumentVersions
from app.core.gateway import adapter_gateway

router = APIRouter(tags=["Office"])


async def _get_user_from_token(db: AsyncSession, token: str) -> Users:
    """Decode the JWT access token and return the user row, or raise 401."""
    try:
        payload = decode_access_token(token)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid access token: {e}",
        ) from e
    user_id: str = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Token missing subject")
    user = await db.get(Users, user_id)
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")
    return user


@router.get("/files", summary="List office files for the lecturer")
async def list_files(
    db: AsyncSession = Depends(get_session),
    authorization: str | None = Header(default=None, alias="Authorization"),
):
    """Return files created / uploaded by the authenticated lecturer."""
    # If no auth header, return empty list (for LocalRepository fallback)
    if not authorization or not authorization.startswith("Bearer "):
        return []

    token = authorization.split(" ", 1)[1]
    user = await _get_user_from_token(db, token)

    # List office documents uploaded by this user
    result = await db.execute(
        OfficeDocuments.__table__.select()
        .where(OfficeDocuments.c.uploaded_by == user.id)
        .order_by(OfficeDocuments.c.created_at.desc())
    )
    rows = result.fetchall()
    return [
        {
            "id": str(row.id),
            "name": row.title or "Untitled",
            "type": row.doc_type or "document",
            "courseId": str(row.course_id) if row.course_id else None,
            "week": row.week,
            "visibility": row.visibility,
            "createdAt": row.created_at.isoformat() if row.created_at else None,
        }
        for row in rows
    ]


@router.put("/files", summary="Save or update an office file")
async def save_file(
    payload: dict,
    db: AsyncSession = Depends(get_session),
    authorization: str | None = Header(default=None, alias="Authorization"),
):
    """Persist an office document (Tiptap JSON or derived content).

    Expected payload:
    {
      name: string,
      content: string (TipTap JSON or derived HTML),
      type: "document" | "spreadsheet" | "presentation",
      courseId?: string,
      week?: number,
      visibility: "draft" | "all",
    }
    """
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authorization header",
        )

    token = authorization.split(" ", 1)[1]
    user = await _get_user_from_token(db, token)

    name: str = payload.get("name") or "Untitled"
    content: str = payload.get("content") or ""
    doc_type: str = payload.get("type") or "document"
    course_id: str | None = payload.get("courseId")
    week: int | None = payload.get("week")
    visibility: str = payload.get("visibility") or "draft"

    # Upsert: if a document with same name+type+course exists, update it;
    # otherwise create a new one.
    existing = await db.execute(
        OfficeDocuments.__table__.select()
        .where(
            OfficeDocuments.c.uploaded_by == user.id,
            OfficeDocuments.c.title == name,
        )
    )
    row = existing.first()

    import uuid as _uuid

    if row:
        await db.execute(
            OfficeDocuments.__table__.update()
            .where(OfficeDocuments.c.id == row.id)
            .values(
                content=content,
                doc_type=doc_type,
                course_id=course_id if course_id else row.course_id,
                week=week if week is not None else row.week,
                visibility=visibility,
                updated_at=func.now(),
            )
        )
        doc_id = row.id
    else:
        new_doc = OfficeDocuments(
            id=_uuid.uuid4(),
            uploaded_by=user.id,
            title=name,
            doc_type=doc_type,
            course_id=course_id,
            week=week,
            visibility=visibility,
            content=content,
            created_at=func.now(),
            updated_at=func.now(),
        )
        db.add(new_doc)
        await db.flush()
        doc_id = new_doc.id

        dv = OfficeDocumentVersions(
            document_id=new_doc.id,
            version_no=1,
            storage_key=f"office/{_uuid.uuid4()}.json",
            file_name=f"{name.replace(chr(32), '_')}_{_uuid.uuid4().hex[:8]}.json",
            mime_type="application/json",
            size_bytes=len(content.encode("utf-8")),
            uploaded_by=user.id,
        )
        db.add(dv)

    await db.commit()
    return {"id": str(doc_id), "name": name, "type": doc_type, "saved": True}


@router.delete("/files/{file_id}", summary="Delete an office file")
async def delete_file(
    file_id: str,
    db: AsyncSession = Depends(get_session),
    authorization: str | None = Header(default=None, alias="Authorization"),
):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authorization header",
        )

    token = authorization.split(" ", 1)[1]
    user = await _get_user_from_token(db, token)

    await db.execute(
        OfficeDocumentVersions.__table__.delete().where(
            OfficeDocumentVersions.c.document_id == file_id,
            OfficeDocumentVersions.c.uploaded_by == user.id,
        )
    )
    await db.execute(
        OfficeDocuments.__table__.delete().where(
            OfficeDocuments.c.id == file_id,
            OfficeDocuments.c.uploaded_by == user.id,
        )
    )
    await db.commit()
    return {"deleted": True, "file_id": file_id}


def _read_engine_health(url: str, timeout_seconds: int) -> dict:
    with urllib.request.urlopen(f"{url}/health", timeout=timeout_seconds) as response:
        return json.loads(response.read().decode("utf-8"))


@router.get("/engine", summary="Report the Office conversion engine")
async def engine_health():
    """Ask the highest-priority `office-engine` adapter for its health.

    The Office UI can use this instead of talking to the engine host directly,
    so deployments can move the engine behind the API without changing the app.
    """
    adapter = adapter_gateway.require("office-engine")
    try:
        payload = await asyncio.to_thread(
            _read_engine_health, adapter.url, adapter.timeout_seconds
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "engine": adapter.url,
                "error": str(exc),
                "hint": "Start the Office engine (office-engine/start-engine.bat) "
                "or register a different office-engine adapter.",
            },
        ) from exc

    # Same shape as the engine's /health, so the Office client can point at this
    # endpoint instead of a hard-coded engine host.
    return {**payload, "url": adapter.url}
