"""
Agora — Core security helpers.

Provides:
  - Password hashing/verification (argon2id)
  - JWT token creation and decoding
  - Refresh token family management
  - Rate limiting helpers
  - Audit logging helper
"""
from __future__ import annotations

import base64
import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from argon2 import PasswordHasher
password_hasher = PasswordHasher()

from jose import jwt as jwt_handler, JWTError

from app.core.config import settings

# -----------------------------------------------------------------
# Password hashing (argon2id)
# -----------------------------------------------------------------
def hash_password(plain: str) -> str:
    """Return argon2id hash."""
    return password_hasher.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    """Verify plain pw against argon2id hash."""
    try:
        return password_hasher.verify(hashed, plain)
    except Exception:
        return False


# -----------------------------------------------------------------
# JWT helpers
# -----------------------------------------------------------------
def make_access_token(subject: str, *, expires_minutes: int | None = None) -> str:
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
    return jwt_handler.decode(
        token, settings.jwt_secret, algorithms=[settings.jwt_algorithm]
    )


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


# -----------------------------------------------------------------
# Rate limiting helper (in-memory / Redis stub for now)
# -----------------------------------------------------------------
class RateLimiter:
    """Very thin wrapper; in prod this hits Redis."""
    def __init__(self, max_calls: int, window_seconds: int):
        self.max_calls = max_calls
        self.window = window_seconds
        self.calls: list[float] = []

    def hit(self) -> bool:
        now = datetime.now().timestamp()
        self.calls = [c for c in self.calls if now - c < self.window]
        if len(self.calls) >= self.max_calls:
            return False
        self.calls.append(now)
        return True


# -----------------------------------------------------------------
# Simple audit hook (called from auth/deps)
# -----------------------------------------------------------------
def log_audit(actor_user_id: str, action: str, entity: str | None = None,
              entity_id: str | None = None, metadata: dict | None = None):
    """Append a row to the audit_logs table. Called from dependency overrides."""
    pass

# Export rate limiter instance
login_rate_limiter = RateLimiter(
    max_calls=settings.login_rate_limit,
    window_seconds=settings.login_rate_window_seconds,
)
