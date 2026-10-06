"""
security.py — KavachAI password hashing & JWT utilities.

Password hashing uses bcrypt directly (not via passlib) to avoid the
bcrypt>=4.0 / passlib 1.7.4 version incompatibility where passlib tries to
read `_bcrypt.__about__.__version__` which no longer exists in bcrypt>=4.x.
Using `bcrypt` directly works with any bcrypt version ≥ 3.x.
"""
import datetime
import hashlib
import hmac
import uuid
import threading
from typing import Optional

import bcrypt
import jwt

ALGORITHM = "HS256"

# ── In-memory token blocklist for logout invalidation ─────────────────────────
# Stores (jti, exp_timestamp) tuples. Auto-cleaned on each check.
_revoked_tokens: set = set()
_revoked_lock = threading.Lock()


def revoke_token(jti: str, exp: float):
    """Add a token's JTI to the blocklist (used by logout)."""
    with _revoked_lock:
        _revoked_tokens.add((jti, exp))


def is_token_revoked(jti: str) -> bool:
    """Check if a token has been revoked and auto-clean expired entries."""
    now = datetime.datetime.now(datetime.timezone.utc).timestamp()
    with _revoked_lock:
        # Clean expired entries
        expired = {(j, e) for j, e in _revoked_tokens if e < now}
        _revoked_tokens.difference_update(expired)
        return any(j == jti for j, _ in _revoked_tokens)

# bcrypt work factor — OWASP recommends ≥ 12 for modern hardware
_BCRYPT_ROUNDS = 12


def hash_password(password: str) -> str:
    """
    Hashes a raw password using bcrypt (OWASP-recommended work factor of 12).
    Returns a UTF-8 bcrypt hash string (starts with '$2b$').
    """
    password_bytes = password.encode("utf-8")
    hashed = bcrypt.hashpw(password_bytes, bcrypt.gensalt(rounds=_BCRYPT_ROUNDS))
    return hashed.decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """
    Verifies a plain password against a stored hash.

    Backward-compatible migration path:
    - If the stored hash is a bcrypt hash (starts with '$2b$' / '$2a$' / '$2y$'),
      use bcrypt.checkpw() directly.
    - If it is a legacy 64-char SHA-256 hex digest (pre-migration), fall back to
      a constant-time SHA-256 comparison so existing accounts still work.
      The caller is responsible for re-hashing with bcrypt on successful login.
    """
    if not hashed_password:
        return False

    # Detect bcrypt hash by its standard prefixes
    if hashed_password.startswith(("$2b$", "$2a$", "$2y$")):
        try:
            return bcrypt.checkpw(
                plain_password.encode("utf-8"),
                hashed_password.encode("utf-8"),
            )
        except Exception:
            return False

    # Legacy SHA-256 path (migration compatibility only)
    sha256_hash = hashlib.sha256(plain_password.encode("utf-8")).hexdigest()
    return hmac.compare_digest(sha256_hash, hashed_password)


def create_access_token(
    subject: str,
    payload: dict,
    secret_key: str,
    expires_delta: Optional[datetime.timedelta] = None,
) -> str:
    """Generates a cryptographically signed HMAC-SHA256 JWT access token."""
    to_encode = payload.copy()
    if expires_delta:
        expire = datetime.datetime.now(datetime.timezone.utc) + expires_delta
    else:
        expire = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=12)

    to_encode.update({
        "sub": str(subject),
        "exp": expire,
        "jti": str(uuid.uuid4()),  # Unique token ID for revocation
    })
    encoded_jwt = jwt.encode(to_encode, secret_key, algorithm=ALGORITHM)
    return encoded_jwt


def decode_access_token(token: str, secret_key: str) -> Optional[dict]:
    """Decodes and validates an HMAC-SHA256 JWT token."""
    try:
        payload = jwt.decode(token, secret_key, algorithms=[ALGORITHM])
        # Check if this token has been revoked (e.g., by logout)
        jti = payload.get("jti")
        if jti and is_token_revoked(jti):
            return None
        return payload
    except Exception:
        return None
