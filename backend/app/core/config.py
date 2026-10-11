"""
config.py — KavachAI Centralized Application Settings
Loads from environment variables and .env file.
Production validations enforce secure defaults.
"""
import os
import logging
from pathlib import Path
from typing import Optional
from pydantic import Field, validator, root_validator

try:
    from pydantic_settings import BaseSettings
except ImportError:
    try:
        from pydantic import BaseSettings
    except ImportError:
        from pydantic import BaseModel as BaseSettings

logger = logging.getLogger("kavachai.config")

# Locate root .env file
env_path = Path(__file__).resolve().parent.parent.parent.parent / '.env'

# Application version — single source of truth
APP_VERSION = "2.2.0"

# Disallowed development patterns and minimum secret bytes for HMAC-SHA256 (Defect B)
DISALLOWED_SECRET_PATTERNS = (
    "static_dev_secret_key",
    "changeme",
    "your_secret_key",
    "replace_with_secure_key",
    "default_jwt_secret",
)
MIN_JWT_SECRET_BYTES = 32


def validate_jwt_secret_strength(secret: Optional[str], is_production: bool = True) -> None:
    """
    Validates JWT signing secret strength (Defect B).
    Enforces fail-closed validation in production:
    - Rejects missing, empty, or whitespace-only keys.
    - Rejects keys shorter than 32 bytes (256 bits) of UTF-8 encoded key material.
    - Rejects known development defaults and generic placeholder values.
    Preserves security by never echoing or leaking secret key values in exception messages.
    """
    if not is_production:
        return

    raw = (secret or "").strip()
    if not raw:
        raise ValueError(
            "[SECURITY] Production environment requires a non-empty, cryptographically secure SECRET_KEY. "
            "Configure a secure SECRET_KEY via GCP Secret Manager."
        )

    byte_len = len(raw.encode("utf-8"))
    if byte_len < MIN_JWT_SECRET_BYTES:
        raise ValueError(
            f"[SECURITY] Production SECRET_KEY is too short ({byte_len} bytes). "
            f"A minimum of {MIN_JWT_SECRET_BYTES} bytes (256 bits) is required for HMAC-SHA256 signing. "
            "Configure a secure random key via GCP Secret Manager."
        )

    lower_raw = raw.lower()
    is_disallowed = (
        any(pat in lower_raw for pat in DISALLOWED_SECRET_PATTERNS)
        or lower_raw in {"secret", "placeholder", "password"}
        or lower_raw.startswith("placeholder_")
    )
    if is_disallowed:
        raise ValueError(
            "[SECURITY] Production environment detected with known development default or disallowed placeholder SECRET_KEY. "
            "Configure a cryptographically random SECRET_KEY via GCP Secret Manager."
        )


class Settings(BaseSettings):
    # ── Environment ─────────────────────────────────────────────────────────
    ENVIRONMENT: str = Field(default_factory=lambda: os.getenv("ENVIRONMENT", "development"))

    # ── Core API Keys & Secrets ─────────────────────────────────────────────
    GEMINI_API_KEY: str = Field(default_factory=lambda: os.getenv("GEMINI_API_KEY", ""))
    SECRET_KEY: str = Field(default_factory=lambda: os.getenv("SECRET_KEY", "kavachai_static_dev_secret_key_9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c"))

    # ── Database ────────────────────────────────────────────────────────────
    DATABASE_URL: str = Field(default_factory=lambda: os.getenv("DATABASE_URL", "postgresql+asyncpg://kavach_user:kavach_pass@localhost:5432/kavach_db"))

    # ── Server Ports & Host ─────────────────────────────────────────────────
    BACKEND_PORT: int = Field(default_factory=lambda: int(os.getenv("BACKEND_PORT", "8080")))
    BACKEND_HOST: str = Field(default_factory=lambda: os.getenv("BACKEND_HOST", "0.0.0.0"))
    PDF_SERVICE_PORT: int = Field(default_factory=lambda: int(os.getenv("PDF_SERVICE_PORT", "3001")))
    PDF_SERVICE_URL: str = Field(default_factory=lambda: os.getenv("PDF_SERVICE_URL", f"http://localhost:{os.getenv('PDF_SERVICE_PORT', '3001')}/generate-pdf"))
    PDF_INTERNAL_KEY: str = Field(default_factory=lambda: os.getenv("PDF_INTERNAL_KEY", "kavach_pdf_dev_key_2026"))

    # ── Storage (GCS for production, local disk for development) ────────────
    GCS_BUCKET_NAME: str = Field(default="")

    # ── Vertex AI Configuration (Exclusively used for Gemini AI integration) ──
    GCP_PROJECT_ID: str = Field(default_factory=lambda: os.getenv("GCP_PROJECT_ID", os.getenv("GOOGLE_CLOUD_PROJECT", "")))
    GCP_LOCATION: str = Field(default_factory=lambda: os.getenv("GCP_LOCATION", os.getenv("VERTEX_AI_LOCATION", "asia-south1")))

    @validator("GCS_BUCKET_NAME", "GEMINI_API_KEY", "SECRET_KEY", "DATABASE_URL", "GCP_PROJECT_ID", "GCP_LOCATION", pre=True, always=True)
    @classmethod
    def strip_secret_values(cls, v):
        """Strip trailing whitespace/newlines that Secret Manager may inject."""
        return str(v).strip() if v is not None else ""

    UPLOAD_DIR: str = Field(default=os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "storage", "media"))
    AUDIO_UPLOAD_DIR: str = Field(default=os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "storage", "media", "audio"))

    # ── FFmpeg Path (system PATH on Linux, configurable on Windows) ─────────
    FFMPEG_PATH: str = Field(default_factory=lambda: os.getenv("FFMPEG_PATH", "ffmpeg"))

    # ── Security & CORS ─────────────────────────────────────────────────────
    CORS_ORIGINS: str = Field(default_factory=lambda: os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173,http://localhost:8080"))

    # ── Authentication ──────────────────────────────────────────────────────
    # 480 minutes = 8 hours — designed for police officer shift coverage
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default_factory=lambda: int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "480")))

    # ── Cloud Health & SMTP Alerting ────────────────────────────────────────
    SMTP_HOST: str = Field(default_factory=lambda: os.getenv("SMTP_HOST", "smtp.gmail.com"))
    SMTP_PORT: int = Field(default_factory=lambda: int(os.getenv("SMTP_PORT", "587")))
    SMTP_USER: str = Field(default_factory=lambda: os.getenv("SMTP_USER", "kavachai.ksp.official@gmail.com"))
    SMTP_PASSWORD: str = Field(default_factory=lambda: os.getenv("SMTP_PASSWORD", ""))
    ALERT_RECIPIENT_EMAIL: str = Field(default_factory=lambda: os.getenv("ALERT_RECIPIENT_EMAIL", "svmmdrpu@gmail.com"))

    @property
    def cors_origins_list(self) -> list[str]:
        default_dev_origins = [
            "http://localhost:5173",
            "http://localhost:3000",
            "http://127.0.0.1:5173",
            "http://localhost:8080",
        ]
        if not self.CORS_ORIGINS or self.CORS_ORIGINS.strip() == "*":
            if self.is_production:
                logger.warning(
                    "[SECURITY] Wildcard CORS requested in production. "
                    "Wildcard CORS is disallowed with credentials. "
                    "Restricting to configured Cloud Run project domain."
                )
                proj = (self.GCP_PROJECT_ID or os.getenv("GOOGLE_CLOUD_PROJECT") or "kavachai").strip()
                return [f"https://kavachai-{proj}.asia-south1.run.app"]
            logger.warning(
                "[SECURITY] Wildcard CORS requested with credentials in development. "
                "Restricting to explicit local development origins."
            )
            return default_dev_origins

        raw_origins = [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]
        origins = [o for o in raw_origins if o != "*"]
        if not origins:
            if self.is_production:
                proj = (self.GCP_PROJECT_ID or os.getenv("GOOGLE_CLOUD_PROJECT") or "kavachai").strip()
                return [f"https://kavachai-{proj}.asia-south1.run.app"]
            return default_dev_origins
        return origins

    @property
    def pdf_service_url(self) -> str:
        return self.PDF_SERVICE_URL

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT.lower() == "production"

    @root_validator(skip_on_failure=True)
    def validate_production_settings(cls, values):
        env = values.get("ENVIRONMENT", "")
        if env and str(env).lower() == "production":
            secret = values.get("SECRET_KEY", "")
            validate_jwt_secret_strength(secret, is_production=True)
            if not values.get("GCS_BUCKET_NAME"):
                raise ValueError(
                    "[STORAGE] Production environment requires GCS_BUCKET_NAME. "
                    "Cloud Run containers are ephemeral — local file storage will lose data. "
                    "Create a GCS bucket and set GCS_BUCKET_NAME in Secret Manager."
                )
            gcp_proj = values.get("GCP_PROJECT_ID") or os.getenv("GOOGLE_CLOUD_PROJECT")
            if not gcp_proj:
                raise ValueError(
                    "[VERTEX_AI] Production environment requires GCP_PROJECT_ID or GOOGLE_CLOUD_PROJECT for Vertex AI. "
                    "Configure GCP_PROJECT_ID in environment or Secret Manager."
                )
        return values

    class Config:
        env_file = str(env_path)
        env_file_encoding = 'utf-8'
        extra = 'ignore'


settings = Settings()

# ── Production Security Validations ─────────────────────────────────────────

# 1. Secret key must not be empty, short, or development default in production
if settings.is_production:
    validate_jwt_secret_strength(settings.SECRET_KEY, is_production=True)

# 2. GCS must be configured in production (ephemeral Cloud Run containers lose local files)
if settings.is_production and not settings.GCS_BUCKET_NAME:
    raise ValueError(
        "[STORAGE] Production environment requires GCS_BUCKET_NAME. "
        "Cloud Run containers are ephemeral — local file storage will lose data. "
        "Create a GCS bucket and set GCS_BUCKET_NAME in Secret Manager."
    )

# 3. CORS must not contain localhost in production
if settings.is_production and "localhost" in settings.CORS_ORIGINS:
    logger.warning(
        "CORS_ORIGINS contains localhost in production. "
        "This should be replaced with the actual production domain."
    )

# 4. Vertex AI project configuration check (Production ADC mode)
if settings.is_production and not (settings.GCP_PROJECT_ID or os.getenv("GOOGLE_CLOUD_PROJECT")):
    raise ValueError(
        "[VERTEX_AI] Production environment requires GCP_PROJECT_ID or GOOGLE_CLOUD_PROJECT for Vertex AI. "
        "Configure GCP_PROJECT_ID in environment or Secret Manager."
    )

# ── Ensure storage directories exist (for local development) ────────────────
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
os.makedirs(settings.AUDIO_UPLOAD_DIR, exist_ok=True)

logger.info(
    "Configuration loaded",
    extra={
        "environment": settings.ENVIRONMENT,
        "gcs_configured": bool(settings.GCS_BUCKET_NAME),
        "version": APP_VERSION,
    }
)
