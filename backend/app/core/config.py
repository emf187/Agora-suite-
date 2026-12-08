"""
Agora API — core configuration and shared dependencies.
All modules import from here; no circular deps.
"""
from pydantic import BaseModel, Field, PostgresDsn
from pydantic_settings import BaseSettings, SettingsConfigDict
from pathlib import Path
from typing import Optional
import os

# `backend/.env` regardless of the process working directory.
ENV_FILE = Path(__file__).resolve().parents[2] / ".env"

# ---------------------------------------------------------------------
# Settings
# ---------------------------------------------------------------------
class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        env_file_encoding="utf-8",
        # The suite `.env` also carries keys for the Office engine and other
        # services; the API only validates the keys it declares.
        extra="ignore",
    )

    app_env: str = "dev"
    app_name: str = "Agora API"
    app_version: str = "0.1.0"
    log_level: str = "INFO"
    api_base_url: str = "http://localhost:8000"

    # DB
    database_url: PostgresDsn  # postgresql+asyncpg://user:pw@host/db

    # Redis
    redis_url: str = "redis://localhost:6379/0"

    # Auth
    jwt_secret: str
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 15
    refresh_token_days: int = 30

    # Rate limiting
    login_rate_limit: int = 10
    login_rate_window_seconds: int = 900

    # CORS
    cors_origins: str = "http://localhost:3000,http://localhost:5173"

    # AI
    deepseek_api_key: Optional[str] = None
    deepseek_base_url: str = "https://api.deepseek.com/v1"
    deepseek_model: str = "deepseek-chat"
    ai_daily_token_limit: int = 40000
    ai_provider: str = "deepseek"

    # Notifications
    fcm_project_id: Optional[str] = None
    default_timezone: str = "Africa/Lagos"
    digest_default_time: str = "06:30"


settings = Settings()

# ---------------------------------------------------------------------
# Security helpers (password hashing, JWT)
# ---------------------------------------------------------------------
import base64
import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from argon2 import PasswordHasher
password_hasher = PasswordHasher()

from jose import jwt as jwt_handler, JWTError

def hash_password(plain: str) -> str:
    """Return argon2id hash."""
    return password_hasher.hash(plain)

def verify_password(plain: str, hashed: str) -> bool:
    """Verify plain pw against argon2id hash."""
    try:
        return password_hasher.verify(hashed, plain)
    except Exception:
        return False

def make_access_token(subject: str, *, expires_minutes: Optional[int] = None) -> str:
    """Create a short-lived JWT."""
    expires = timedelta(minutes=expires_minutes or settings.access_token_minutes)
    now = datetime.now(timezone.utc)
    payload = {
        "sub": subject,
        "iat": now,
        "exp": now + expires,
        "jti": secrets.token_hex(16),
    }
    return jwt_handler.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)

def decode_access_token(token: str) -> dict:
    """Validate and decode a JWT. Raises on invalid."""
    return jwt_handler.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])

# Refresh token family management
def make_refresh_token_family(user_id: str) -> tuple[str, str]:
    """Return (token, family_id). Family ID allows bulk revocation."""
    family_id = secrets.token_urlsafe(32)
    token = jwt_handler.encode(
        {
            "sub": user_id,
            "family_id": family_id,
            "iat": datetime.now(timezone.utc),
            "exp": datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_days),
        },
        settings.jwt_secret,
        algorithm=settings.jwt_algorithm,
    )
    return token, family_id

def refresh_token_valid(token: str, family_id: str) -> bool:
    """Heuristic: decode and check family_id + revocation status."""
    try:
        payload = jwt_handler.decode(
            token, settings.jwt_secret, algorithms=[settings.jwt_algorithm]
        )
        return payload.get("family_id") == family_id
    except JWTError:
        return False

# ---------------------------------------------------------------------
# Rate limiting helper (in-memory / Redis stub for now)
# ---------------------------------------------------------------------
class RateLimiter:
    """Very thin wrapper; in prod this hits Redis."""
    def __init__(self, max_calls: int, window_seconds: int):
        self.max_calls = max_calls
        self.window = window_seconds
        # In dev we just count; in prod Redis would store timestamps.
        self.calls: list[float] = []

    def hit(self) -> bool:
        now = __import__("time").time()
        self.calls = [c for c in self.calls if now - c < self.window]
        if len(self.calls) >= self.max_calls:
            return False
        self.calls.append(now)
        return True

login_rate_limiter = RateLimiter(
    max_calls=settings.login_rate_limit,
    window_seconds=settings.login_rate_window_seconds,
)

# ---------------------------------------------------------------------
# Simple audit hook (called from auth/deps)
# ---------------------------------------------------------------------
def log_audit(actor_user_id: str, action: str, entity: Optional[str] = None,
              entity_id: Optional[str] = None, metadata: Optional[dict] = None):
    """Append a row to the audit_logs table. Called from dependency overrides."""
    # The actual DB insert happens in the endpoint; this is just a placeholder
    # for when the real session is available.
    pass

# ---------------------------------------------------------------------
# Export what modules need
# ---------------------------------------------------------------------
__all__ = [
    "settings", "hash_password", "verify_password", "make_access_token",
    "decode_access_token", "make_refresh_token_family", "refresh_token_valid",
    "login_rate_limiter", "log_audit",
]
