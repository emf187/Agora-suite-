"""
Agora API — database layer.

Provides:
  - async SQLAlchemy engine + SessionLocal
  - Base model for all tables
  - Migration runner (alembic-light style using raw SQL)
  - Convenience functions used by modules
"""
from contextlib import asynccontextmanager
import os
from typing import AsyncGenerator

from sqlalchemy import event, text
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, Session
from sqlalchemy.orm import sessionmaker

from app.core.config import settings

# ---------------------------------------------------------------------
# Engine creation
# ---------------------------------------------------------------------
DATABASE_URL = str(settings.database_url)

_async_engine: AsyncEngine | None = None


def get_engine() -> AsyncEngine:
    global _async_engine
    if _async_engine is None:
        _async_engine = create_async_engine(
            DATABASE_URL,
            echo=False,                           # set True for SQL debugging
            future=True,
            pool_size=20,
            max_overflow=0,
        )
    return _async_engine


# Async session factory
AsyncSessionLocal = sessionmaker(
    bind=get_engine(),
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
    autocommit=False,
)


# ---------------------------------------------------------------------
# Lifespan / startup
# ---------------------------------------------------------------------
@asynccontextmanager
async def lifespan(app):
    """Startup: ensure extensions (pgvector, pgcrypto) are available."""
    engine = get_engine()
    async with engine.begin() as conn:
        # pgvector + pgcrypto are usually installed by the Docker image;
        # in production you'd CREATE EXTENSION once via migration.
        await conn.run_sync(Base.metadata.create_all)  # creates tables if not exist
    yield
    await engine.dispose()


# ---------------------------------------------------------------------
# Base class for all SQLAlchemy models
# ---------------------------------------------------------------------
from sqlalchemy import Column, Uuid, SmallInteger, String, Boolean, DateTime, \
    Integer, Numeric, LargeBinary, JSON, Table, MetaData, ForeignKey, Index
from sqlalchemy.sql import func

import json as _json


class Base(DeclarativeBase):
    """SQLAlchemy 2.0 base. All models inherit from this."""

    # We keep metadata explicit so we can reflect + migrations stay in sync.
    pass




# ---------------------------------------------------------------------
# Helper: run raw SQL (for migrations that can't be expressed in ORM)
# ---------------------------------------------------------------------
async def execute_sql(db: AsyncSession, sql: str) -> None:
    """Execute raw SQL; wrap in try/except in callers."""
    await db.execute(text(sql))


# ---------------------------------------------------------------------
# Module: users, roles, permissions (core)
# ---------------------------------------------------------------------
from sqlalchemy import (
    Column as Col, Table, MetaData, Uuid, SmallInteger, String, Boolean,
    DateTime as DT, Integer, Text, ARRAY, JSON as JSONCol,
)
from sqlalchemy.sql import func as sql_func

# We'll import the actual model classes from their respective modules
# to avoid circular deps. The Base above is shared.

# ---------------------------------------------------------------------
# Models will be registered by importing them in app/main.py's startup.
# See app/main.py for the import order.
# ---------------------------------------------------------------------


# ---------------------------------------------------------------------
# Session dependency for FastAPI deps
# ---------------------------------------------------------------------
async def get_session() -> AsyncGenerator[AsyncSession, None]:
    """Yield an async DB session, auto-closing after the request."""
    async with AsyncSessionLocal() as session:
        yield session


# ---------------------------------------------------------------------
# Migration runner (very lightweight: reads .sql files from db/migrations/
# and executes them against the connected DB). Used in production via
# `alembic upgrade head`; this helper is for dev / one-shot runs.
# ---------------------------------------------------------------------
async def run_migrations(migration_dir: str = "./backend/db/migrations") -> None:
    """Run every .sql file in migration_dir in alphabetical order."""
    import os as _os
    files = sorted(
        f for f in _os.listdir(migration_dir) if f.endswith(".sql")
    )
    engine = get_engine()
    async with engine.begin() as conn:
        for f in files:
            path = _os.path.join(migration_dir, f)
            with open(path, encoding="utf-8") as handle:
                sql = handle.read()
            # Split on semicolons but keep them grouped sensibly
            statements = [s.strip() for s in sql.split(";") if s.strip()]
            for stmt in statements:
                if stmt:
                    await conn.execute(text(stmt))


# ---------------------------------------------------------------------
# Seed data runner
# ---------------------------------------------------------------------
async def run_seed(seed_file: str = "./backend/app/seed.py") -> None:
    """Import and run the seed module. Used by Docker entrypoint."""
    import importlib.util
    import sys as _sys
    spec = importlib.util.spec_from_file_location("agora_seed", seed_file)
    mod = importlib.util.module_from_spec(spec)
    # Ensure Base is available
    mod.globals = {"Base": Base, "execute_sql": execute_sql}
    spec.loader.exec_module(mod)
    if hasattr(mod, "seed"):
        await mod.seed()


__all__ = [
    "get_engine", "get_session", "lifespan", "execute_sql",
    "run_migrations", "run_seed",
    "Base",
]
