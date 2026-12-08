"""Agora API — application assembly.

Only the shell lives here: settings, lifespan, CORS, exception handling and
the gateway wiring. Feature endpoints and their prefixes are owned by
`app/modules/<id>/module.py`; external capabilities are owned by the adapter
gateway in `app/core/gateway`.
"""
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.core.db import lifespan as db_lifespan
from app.core.gateway import adapter_gateway, module_gateway

# Import all models so they register with Base.metadata before the lifespan
# runs `create_all`. The module routers import them too, but the order here is
# explicit on purpose.
from app.models import *  # noqa: F401,F403

from app.api.v1 import api_v1_router

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Agora — academic platform API",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=db_lifespan,
)

# -----------------------------------------------------------------
# CORS — portal, Office editor, mobile web view and dev servers
# -----------------------------------------------------------------
allowed_origins = [
    origin.strip()
    for origin in settings.cors_origins.split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["*"],
)


# -----------------------------------------------------------------
# Consistent error output
# -----------------------------------------------------------------
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    detail = str(exc)
    if settings.app_env == "dev":
        detail = f"{type(exc).__name__}: {detail}"
    code = exc.status_code if isinstance(exc, HTTPException) else 500
    return JSONResponse(
        status_code=code,
        content={"error": detail, "path": str(request.url)},
    )


# -----------------------------------------------------------------
# Feature routers — mounted by the module gateway
# -----------------------------------------------------------------
app.include_router(api_v1_router, prefix="/api", tags=["Agora API"])


# -----------------------------------------------------------------
# Root and health
# -----------------------------------------------------------------
@app.get("/", include_in_schema=False)
async def root():
    return {
        "message": "Agora API is running",
        "docs": "/docs",
        "version": settings.app_version,
        "env": settings.app_env,
    }


@app.get("/api/v1/health", include_in_schema=False)
async def health():
    """Liveness plus the active module and adapter inventory."""
    return {
        "status": "ok",
        "env": settings.app_env,
        "modules": [module.id for module in module_gateway.active()],
        "adapters": [adapter.id for adapter in adapter_gateway.list()],
    }
