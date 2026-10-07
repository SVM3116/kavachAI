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

# ── Token Blocklist for Logout Invalidation (BUG-11) ─────────────────────────
# Stores (jti, exp_timestamp) in-memory cache AND persists to PostgreSQL table `revoked_tokens`
# so revocation survives process restarts and is shared across multi-worker deployments.
_revoked_tokens: set = set()
_revoked_lock = threading.Lock()
_db_pool = None
_db_pool_lock = threading.Lock()


def _get_db_pool():
    global _db_pool
    if _db_pool is None:
        with _db_pool_lock:
            if _db_pool is None:
                try:
                    from psycopg2 import pool
                    from app.core.config import settings
                    url = settings.DATABASE_URL
                    if "+asyncpg" in url:
                        url = url.replace("+asyncpg", "")
                    _db_pool = pool.ThreadedConnectionPool(1, 5, url)
                except Exception as e:
                    # In test environments without Postgres, fallback to memory
                    _db_pool = False
    return _db_pool if _db_pool is not False else None


def revoke_token(jti: str, exp: float):
    """Add a token's JTI to the blocklist (memory + PostgreSQL persistence)."""
    with _revoked_lock:
        _revoked_tokens.add((jti, exp))

    # Persist to database for multi-instance / restart persistence
    db_pool = _get_db_pool()
    if db_pool:
        conn = None
        try:
            conn = db_pool.getconn()
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO revoked_tokens (jti, expires_at)
                    VALUES (%s, %s)
                    ON CONFLICT (jti) DO UPDATE SET expires_at = EXCLUDED.expires_at;
                    """,
                    (jti, int(exp))
                )
            conn.commit()
        except Exception:
            if conn:
                try:
                    conn.rollback()
                except Exception:
                    pass
        finally:
            if conn:
                try:
                    db_pool.putconn(conn)
                except Exception:
                    pass


def is_token_revoked(jti: str) -> bool:
    """Check if a token has been revoked (memory cache -> PostgreSQL lookup)."""
    now = datetime.datetime.now(datetime.timezone.utc).timestamp()

    # 1. Check in-memory cache first (O(1))
    with _revoked_lock:
        # Clean expired memory entries
        expired = {(j, e) for j, e in _revoked_tokens if e < now}
        _revoked_tokens.difference_update(expired)
        if any(j == jti for j, _ in _revoked_tokens):
            return True

    # 2. Check PostgreSQL for persisted revocation (handles restarts & other workers)
    db_pool = _get_db_pool()
    if db_pool:
        conn = None
        try:
            conn = db_pool.getconn()
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT expires_at FROM revoked_tokens WHERE jti = %s;",
                    (jti,)
                )
                row = cur.fetchone()
                if row:
                    expires_at = row[0]
                    if expires_at >= now:
                        # Cache in memory for subsequent O(1) checks
                        with _revoked_lock:
                            _revoked_tokens.add((jti, float(expires_at)))
                        return True
                    else:
                        # Clean up expired entry from DB
                        cur.execute("DELETE FROM revoked_tokens WHERE jti = %s;", (jti,))
                        conn.commit()
                        return False
        except Exception:
            if conn:
                try:
                    conn.rollback()
                except Exception:
                    pass
        finally:
            if conn:
                try:
                    db_pool.putconn(conn)
                except Exception:
                    pass

    return False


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
