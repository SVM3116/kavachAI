import logging
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import select, func

from app.core.config import settings

logger = logging.getLogger("kavachai.database")

# Initialize Async Engine & SessionLocal for PostgreSQL with serverless Cloud Run connection pooling
engine = create_async_engine(
    settings.DATABASE_URL,
    echo=False,
    pool_size=5,
    max_overflow=5,
    pool_timeout=30,
    pool_pre_ping=True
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

async def init_db():
    """Creates all tables, applies Phase 3 schema migrations, and seeds default data."""
    from app.models.models import Base
    from sqlalchemy import text
    async with engine.begin() as conn:
        # Phase 3 Safe PostgreSQL Schema Auto-Migration
        await conn.execute(text("""
            DO $$ 
            BEGIN 
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns 
                    WHERE table_name='complaints' AND column_name='case_reference_number'
                ) THEN 
                    ALTER TABLE complaints RENAME COLUMN case_reference_number TO complaint_reference_number;
                END IF;
            END $$;
        """))
        await conn.execute(text("ALTER TABLE complaints ADD COLUMN IF NOT EXISTS verification_method VARCHAR(50) DEFAULT 'Direct Workstation Registration' NULL;"))
        await conn.execute(text("ALTER TABLE complaints ADD COLUMN IF NOT EXISTS verification_status VARCHAR(50) DEFAULT 'VERIFIED' NULL;"))
        await conn.execute(text("ALTER TABLE complaints ALTER COLUMN verification_method DROP NOT NULL;"))
        await conn.execute(text("ALTER TABLE complaints ALTER COLUMN verification_status DROP NOT NULL;"))
        await conn.execute(text("ALTER TABLE complaints ADD COLUMN IF NOT EXISTS verified_at TIMESTAMP WITH TIME ZONE NULL;"))
        await conn.execute(text("ALTER TABLE complaints ALTER COLUMN mobile_number TYPE VARCHAR(255);"))
        await conn.execute(text("ALTER TABLE complaints ALTER COLUMN age TYPE VARCHAR(100);"))
        await conn.execute(text("ALTER TABLE complaints ALTER COLUMN gender TYPE VARCHAR(100);"))
        await conn.run_sync(Base.metadata.create_all)
    logger.info("All database tables created/verified & Phase 3 schema migrated")
    await seed_role_permissions()


async def get_db():
    """FastAPI Async DB session dependency."""
    async with AsyncSessionLocal() as session:
        yield session




