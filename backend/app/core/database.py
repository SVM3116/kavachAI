import os
import logging
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import select, func

from app.core.config import settings

logger = logging.getLogger("kavachai.database")

from sqlalchemy.pool import NullPool

# Initialize Async Engine & SessionLocal for PostgreSQL with serverless Cloud Run connection pooling
import sys
pool_kwargs = {"poolclass": NullPool} if ("pytest" in sys.modules or settings.ENVIRONMENT in ["test", "testing"]) else {
    "pool_size": 5,
    "max_overflow": 5,
    "pool_timeout": 30,
    "pool_pre_ping": True
}
engine = create_async_engine(
    settings.DATABASE_URL,
    echo=False,
    **pool_kwargs
)
AsyncSessionLocal = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

# Default role permissions — seeded once on first startup
_DEFAULT_PERMISSIONS = [
    # Developer — full access to everything
    {"role": "developer", "module": "complaints",  "c": True,  "v": True,  "u": True,  "d": True,  "a": True},
    {"role": "developer", "module": "users",       "c": True,  "v": True,  "u": True,  "d": True,  "a": True},
    {"role": "developer", "module": "stations",    "c": True,  "v": True,  "u": True,  "d": True,  "a": True},
    {"role": "developer", "module": "audit_logs",  "c": False, "v": True,  "u": False, "d": False, "a": False},
    {"role": "developer", "module": "dashboard",   "c": False, "v": True,  "u": False, "d": False, "a": False},
    # System Admin (SI) — station-scoped access
    {"role": "system_admin", "module": "complaints",  "c": True,  "v": True,  "u": True,  "d": True,  "a": True},
    {"role": "system_admin", "module": "users",       "c": True,  "v": True,  "u": True,  "d": True,  "a": False},
    {"role": "system_admin", "module": "stations",    "c": False, "v": True,  "u": False, "d": False, "a": False},
    {"role": "system_admin", "module": "audit_logs",  "c": False, "v": True,  "u": False, "d": False, "a": False},
    {"role": "system_admin", "module": "dashboard",   "c": False, "v": True,  "u": False, "d": False, "a": False},
    # Officer — complaint access only
    {"role": "officer", "module": "complaints",  "c": True,  "v": True,  "u": True,  "d": False, "a": False},
    {"role": "officer", "module": "users",       "c": False, "v": False, "u": False, "d": False, "a": False},
    {"role": "officer", "module": "stations",    "c": False, "v": False, "u": False, "d": False, "a": False},
    {"role": "officer", "module": "audit_logs",  "c": False, "v": False, "u": False, "d": False, "a": False},
    {"role": "officer", "module": "dashboard",   "c": False, "v": True,  "u": False, "d": False, "a": False},
]

async def seed_role_permissions():
    """Seeds default role permissions only if the table is empty (never overwrites custom changes)."""
    from app.models.models import RolePermission
    async with AsyncSessionLocal() as session:
        count_res = await session.execute(select(func.count(RolePermission.permission_id)))
        count = count_res.scalar()
        if count == 0:
            for p in _DEFAULT_PERMISSIONS:
                session.add(RolePermission(
                    role=p["role"], module_name=p["module"],
                    can_create=p["c"], can_view=p["v"],
                    can_update=p["u"], can_delete=p["d"], can_approve=p["a"]
                ))
            await session.commit()
            logger.info("Role permissions seeded", extra={"rows": len(_DEFAULT_PERMISSIONS)})
        else:
            logger.info("Role permissions exist, skipping seed", extra={"rows": count})

async def apply_schema_migrations():
    """Applies idempotent ALTER TABLE migrations for any new columns added to existing tables."""
    from sqlalchemy import text
    async with AsyncSessionLocal() as session:
        try:
            await session.execute(text("ALTER TABLE complaints ADD COLUMN IF NOT EXISTS jurisdiction_details TEXT"))
            await session.execute(text("ALTER TABLE complaints ADD COLUMN IF NOT EXISTS letter_language VARCHAR(20) DEFAULT 'kn'"))
            
            # Panchanama Table Clean & Migrate (Authentic VTU Narrative Architecture)
            await session.execute(text("ALTER TABLE panchanamas ADD COLUMN IF NOT EXISTS raw_transcript_text TEXT"))
            await session.execute(text("ALTER TABLE panchanamas ADD COLUMN IF NOT EXISTS body_paragraph_1 TEXT"))
            await session.execute(text("ALTER TABLE panchanamas ADD COLUMN IF NOT EXISTS body_paragraph_2 TEXT"))
            await session.execute(text("ALTER TABLE panchanamas ADD COLUMN IF NOT EXISTS concluding_paragraph TEXT"))
            await session.execute(text("ALTER TABLE panchanamas ADD COLUMN IF NOT EXISTS io_name TEXT"))
            await session.execute(text("ALTER TABLE panchanamas ADD COLUMN IF NOT EXISTS io_designation TEXT"))
            await session.execute(text("ALTER TABLE panchanamas ADD COLUMN IF NOT EXISTS panchanama_ref_no VARCHAR(100)"))
            await session.execute(text("ALTER TABLE panchanamas ADD COLUMN IF NOT EXISTS type_specific_data JSONB"))
            await session.execute(text("ALTER TABLE panchanamas ADD COLUMN IF NOT EXISTS draft_step INTEGER DEFAULT 1"))
            await session.execute(text("ALTER TABLE panchanamas ADD COLUMN IF NOT EXISTS letter_language VARCHAR(20) DEFAULT 'kn'"))
            await session.execute(text("ALTER TABLE panchanamas ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP"))
            await session.execute(text("ALTER TABLE panchanamas ADD COLUMN IF NOT EXISTS supporting_documents JSONB DEFAULT '[]'::jsonb"))
            await session.execute(text("ALTER TABLE panchanamas ADD COLUMN IF NOT EXISTS audio_path TEXT"))
            await session.execute(text("ALTER TABLE panchanamas ADD COLUMN IF NOT EXISTS companion_docs JSONB DEFAULT '{}'::jsonb"))

            # Alter restrictive VARCHAR lengths to TEXT to avoid StringDataRightTruncationError
            await session.execute(text("ALTER TABLE panchanamas ALTER COLUMN complainant_name TYPE TEXT"))
            await session.execute(text("ALTER TABLE panchanamas ALTER COLUMN police_station_name TYPE TEXT"))
            await session.execute(text("ALTER TABLE panchanamas ALTER COLUMN sections_of_law TYPE TEXT"))
            await session.execute(text("ALTER TABLE panchanamas ALTER COLUMN case_ref_no TYPE TEXT"))
            await session.execute(text("ALTER TABLE panchanamas ALTER COLUMN panchanama_ref_no TYPE TEXT"))

            await session.execute(text("ALTER TABLE panchanama_panchas ALTER COLUMN full_name TYPE TEXT"))
            await session.execute(text("ALTER TABLE panchanama_panchas ALTER COLUMN father_name TYPE TEXT"))
            await session.execute(text("ALTER TABLE panchanama_panchas ALTER COLUMN caste TYPE TEXT"))
            await session.execute(text("ALTER TABLE panchanama_panchas ALTER COLUMN occupation TYPE TEXT"))
            await session.execute(text("ALTER TABLE panchanama_panchas ALTER COLUMN mobile_number TYPE VARCHAR(100)"))

            # REM-18: Destructive DDL (DROP COLUMN / DROP TABLE CASCADE) removed from application startup.
            # Schema changes are controlled via Alembic versioned migrations.

            # Persistent token blacklist table (BUG-11)
            await session.execute(text("""
                CREATE TABLE IF NOT EXISTS revoked_tokens (
                    jti VARCHAR(64) PRIMARY KEY,
                    expires_at BIGINT NOT NULL,
                    revoked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            """))
            await session.execute(text("CREATE INDEX IF NOT EXISTS idx_revoked_tokens_exp ON revoked_tokens(expires_at)"))

            # Witness Statements: composite unique index per station (BUG-06)
            await session.execute(text("CREATE INDEX IF NOT EXISTS ix_witness_statements_witness_ref_no ON witness_statements(witness_ref_no);"))
            await session.execute(text("""
                CREATE UNIQUE INDEX IF NOT EXISTS uq_witness_station_ref 
                ON witness_statements(station_id, witness_ref_no) 
                WHERE witness_ref_no IS NOT NULL;
            """))

            # Inquests: composite unique index per station (Defect A)
            await session.execute(text("CREATE INDEX IF NOT EXISTS ix_inquests_inquest_ref_no ON inquests(inquest_ref_no);"))
            await session.execute(text("""
                CREATE UNIQUE INDEX IF NOT EXISTS uq_inquests_station_ref
                ON inquests(station_id, inquest_ref_no)
                WHERE inquest_ref_no IS NOT NULL AND inquest_ref_no != '';
            """))

            # REM-10: Media Station Registry Table
            await session.execute(text("""
                CREATE TABLE IF NOT EXISTS media_station_registry (
                    file_key VARCHAR(255) PRIMARY KEY,
                    station_id UUID REFERENCES policestations(station_id) ON DELETE CASCADE,
                    station_code VARCHAR(50),
                    uploader_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            """))
            await session.execute(text("CREATE INDEX IF NOT EXISTS idx_media_station_id ON media_station_registry(station_id);"))
            await session.execute(text("CREATE INDEX IF NOT EXISTS idx_media_station_code ON media_station_registry(station_code);"))

            # P1-04: Persistent Audio Task Queue Table
            await session.execute(text("""
                CREATE TABLE IF NOT EXISTS audio_tasks (
                    task_id VARCHAR(64) PRIMARY KEY,
                    workstation VARCHAR(50) NOT NULL,
                    status VARCHAR(50) NOT NULL,
                    filename VARCHAR(255) NOT NULL,
                    apply_cleaning BOOLEAN NOT NULL DEFAULT TRUE,
                    station_id VARCHAR(64),
                    station_code VARCHAR(50),
                    uploader_id VARCHAR(64),
                    created_at DOUBLE PRECISION NOT NULL,
                    started_at DOUBLE PRECISION,
                    completed_at DOUBLE PRECISION,
                    result JSONB,
                    error TEXT
                );
            """))
            await session.execute(text("CREATE INDEX IF NOT EXISTS idx_audio_tasks_station_id ON audio_tasks(station_id);"))
            await session.execute(text("CREATE INDEX IF NOT EXISTS idx_audio_tasks_station_code ON audio_tasks(station_code);"))
            await session.execute(text("CREATE INDEX IF NOT EXISTS idx_audio_tasks_uploader_id ON audio_tasks(uploader_id);"))

            await session.commit()
            logger.info("Schema migration: Complaints, Panchanama, Witness, RevokedTokens, MediaRegistry & AudioTasks tables verified cleanly")
        except Exception as e:
            logger.warning("Schema migration warning", exc_info=True)



async def seed_developer_account():
    """Bootstrap routine for developer account.
    CRITICAL SECURITY (P0-02):
    1. NEVER resets or overwrites existing user passwords on startup.
    2. NEVER runs in production mode (settings.is_production).
    3. In non-production, only provisions if BOOTSTRAP_DEV_PASSWORD is explicitly set in environment.
    """
    from app.core.config import settings
    if settings.is_production:
        logger.info("Production mode: Privileged account auto-seed is strictly disabled.")
        return

    bootstrap_pw = os.getenv("BOOTSTRAP_DEV_PASSWORD")
    if not bootstrap_pw:
        logger.info("Startup: No BOOTSTRAP_DEV_PASSWORD configured; skipping developer account auto-seed.")
        return

    import uuid
    from datetime import datetime
    from app.models.models import User
    from app.core.security import hash_password

    async with AsyncSessionLocal() as session:
        try:
            dev_res = await session.execute(select(User).where(User.kgid_number == "KGID-1000001"))
            dev = dev_res.scalars().first()
            if not dev:
                now = datetime.utcnow()
                dev = User(
                    user_id=uuid.UUID("80e6ee51-141d-4213-a8cc-657cd6fc4388"),
                    station_id=None,
                    kgid_number="KGID-1000001",
                    full_name="Manoj Kumar V",
                    designation="Lead AI Developer / System Architect",
                    role="developer",
                    password_hash=hash_password(bootstrap_pw),
                    is_mobile_verified=True,
                    status="active",
                    created_at=now
                )
                session.add(dev)
                await session.commit()
                logger.info("Developer account provisioned via explicit BOOTSTRAP_DEV_PASSWORD.")
            else:
                # Existing account: Never overwrite credentials
                logger.info("Developer account KGID-1000001 already provisioned; preserving credentials.")
        except Exception as e:
            logger.warning("Developer account seed warning", exc_info=True)


async def init_db():
    """Initializes database schema and seed data cleanly without destructive DDL."""
    from app.models.models import Base
    import app.models.panchanama_models  # noqa: F401 - registers panchanama tables on Base.metadata
    import app.models.inquest_models     # noqa: F401 - registers inquest tables on Base.metadata
    import app.models.witness_models     # noqa: F401 - registers witness tables on Base.metadata

    if settings.is_production:
        # In production, schema is managed explicitly via Alembic migrations.
        # Startup verifies connection without executing unmanaged DDL.
        from sqlalchemy import text
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        logger.info("Production mode: Database connection verified; schema managed via Alembic")
    else:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        logger.info("All database tables verified cleanly from models.py")

    await apply_schema_migrations()
    await seed_developer_account()
    await seed_role_permissions()


async def get_db():
    """FastAPI Async DB session dependency."""
    async with AsyncSessionLocal() as session:
        yield session




