"""
Agora — Office module.

Provides file storage endpoints mounted at /api/v1/office.
- GET /api/v1/office/files — list files for the authenticated user/lecturer
- PUT /api/v1/office/files — save or update a file (payload: { name, content, type, courseId, week, visibility })
- DELETE /api/v1/office/files/{fileId} — delete a file
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.db import get_session
from app.core.security import decode_access_token, Settings
from app.models import Users, Documents, DocumentVersions, DocumentChunks, OfficeDocuments, OfficeDocumentVersions
from app.core.config import settings

router = APIRouter(prefix="/v1/office", tags=["Office"])


def _get_user_from_token(db: AsyncSession, token: str) -> Users:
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
    authorization: str | None = None,
):
    """Return files created / uploaded by the authenticated lecturer."""
    # If no auth header, return empty list (for LocalRepository fallback)
    if not authorization or not authorization.startswith("Bearer "):
        return []

    token = authorization.split(" ", 1)[1]
    user = _get_user_from_token(db, token)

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
    authorization: str | None = None,
):
    """Persist a office document (Tiptap JSON or derived content).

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
    user = _get_user_from_token(db, token)

    name: str = payload.get("name") or "Untitled"
    content: str = payload.get("content") or ""
    doc_type: str = payload.get("type") or "document"
    course_id: str | None = payload.get("courseId")
    week: int | None = payload.get("week")
    visibility: str = payload.get("visibility") or "draft"

    # Upsert: if a document with same name+type+course exists, update it;
    # otherwise create a new one.
    # We use a simple approach: check for existing by (uploaded_by, title, course_id)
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
        # Update existing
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
        # Create new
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

        # Store a version row
        from sqlalchemy import inspect as _inspect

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
    authorization: str | None = None,
):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authorization header",
        )

    token = authorization.split(" ", 1)[1]
    user = _get_user_from_token(db, token)

    # Delete the office document + versions + chunks
    await db.execute(
        OfficeDocumentVersions.__table__.delete().where(
            OfficeDocumentVersions.c.document_id == file_id
        )
    )
    await db.execute(
        OfficeDocuments.__table__.delete().where(OfficeDocuments.c.id == file_id)
    )
    # Note: DocumentChunks have ondelete=CASCADE from models.py
    await db.commit()
    return {"deleted": True, "file_id": file_id}