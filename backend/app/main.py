from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
import os

# -----------------------------------------------------------------
# 1. Import all models so they register with Base.metadata
# -----------------------------------------------------------------
from app.models import *  # noqa: F401,F403 – registers all tables with Base.metadata

# -----------------------------------------------------------------
# 2. Engine creation
# -----------------------------------------------------------------
import sys
sys.path.insert(0, r'C:\Users\Mike Edeimu\OneDrive\Belgeler\agora suite\backend')
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql+asyncpg://agora:agora@localhost:5432/agora",
)

_async_engine: "AsyncEngine | None" = None


def get_engine() -> "AsyncEngine":
    global _async_engine
    if _async_engine is None:
        from sqlalchemy.ext.asyncio import create_async_engine
        _async_engine = create_async_engine(
            DATABASE_URL,
            echo=False,
            future=True,
            pool_size=20,
            max_overflow=0,
        )
    return _async_engine


# Async session factory
from sqlalchemy.orm import sessionmaker
from sqlalchemy.ext.asyncio import AsyncSession as _AsyncSession

AsyncSessionLocal = sessionmaker(
    bind=get_engine(),
    class_=_AsyncSession,
    expire_on_commit=False,
    autoflush=False,
    autocommit=False,
)


# -----------------------------------------------------------------
# 3. Lifespan / startup
# -----------------------------------------------------------------
@asynccontextmanager
async def lifespan(app):
    """Startup: ensure extensions (pgvector, pgcrypto) are available."""
    engine = get_engine()
    async with engine.begin() as conn:
        # pgvector + pgcrypto are usually installed by the Docker image;
        # in production you'd CREATE EXTENSION once via migration.
        # create_all is idempotent (IF NOT EXISTS).
        from sqlalchemy import Base as SABase
        await conn.run_sync(SABase.metadata.create_all)
    yield
    await engine.dispose()


# -----------------------------------------------------------------
# 4. FastAPI app instance
# -----------------------------------------------------------------
app = FastAPI(
    title="Agora API",
    version="0.1.0",
    description="Agora — school portal for Nigerian universities",
    docs_url="/docs", redoc_url="/redoc",
)

# -----------------------------------------------------------------
# 5. CORS — allow the Flutter web view and dev frontends
# -----------------------------------------------------------------
allowed_origins = [o.strip() for o in os.getenv(
    "CORS_ORIGINS", "http://localhost:3000,http://localhost:5173"
).split(",")]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["*"],
)

# -----------------------------------------------------------------
# 6. Global exception handler for consistent error output
# -----------------------------------------------------------------
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    detail = str(exc)
    if os.getenv("APP_ENV", "dev") == "dev":
        detail = f"{type(exc).__name__}: {detail}"
    code = 500 if not isinstance(exc, HTTPException) else exc.status_code
    return JSONResponse(status_code=code, content={"error": detail, "path": str(request.url)})

# -----------------------------------------------------------------
# 7. Include module routers
# -----------------------------------------------------------------
from app.api.v1 import api_router  # noqa: E402

app.include_router(api_router, prefix="/api/v1", tags=["Agora API"])

# -----------------------------------------------------------------
# 8. Root endpoint
# -----------------------------------------------------------------
@app.get("/", include_in_schema=False)
async def root():
    return {
        "message": "Agora API is running",
        "docs": "/docs",
        "version": "0.1.0",
        "env": os.getenv("APP_ENV", "dev"),
    }

# -----------------------------------------------------------------
# 9. Health check
# -----------------------------------------------------------------
@app.get("/api/v1/health", include_in_schema=False)
async def health():
    return {"status": "ok", "env": os.getenv("APP_ENV", "dev")}
