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

            # Clean legacy / unused columns and tables
            await session.execute(text("""
                ALTER TABLE panchanamas 
                DROP COLUMN IF EXISTS distance_from_ps,
                DROP COLUMN IF EXISTS direction_from_ps,
                DROP COLUMN IF EXISTS gps_latitude,
                DROP COLUMN IF EXISTS gps_longitude,
                DROP COLUMN IF EXISTS spot_shown_by,
                DROP COLUMN IF EXISTS scene_description,
                DROP COLUMN IF EXISTS incident_summary,
                DROP COLUMN IF EXISTS seizure_status,
                DROP COLUMN IF EXISTS panchanama_text,
                DROP COLUMN IF EXISTS boundaries_data,
                DROP COLUMN IF EXISTS seizure_items,
                DROP COLUMN IF EXISTS complainant_age,
                DROP COLUMN IF EXISTS complainant_address,
                DROP COLUMN IF EXISTS panchanama_pdf_path,
                DROP COLUMN IF EXISTS notice_p1_pdf_path,
                DROP COLUMN IF EXISTS notice_p2_pdf_path,
                DROP COLUMN IF EXISTS consent_p1_pdf_path,
                DROP COLUMN IF EXISTS consent_p2_pdf_path,
                DROP COLUMN IF EXISTS supurdnama_pdf_path,
                DROP COLUMN IF EXISTS companion_doc_path,
                DROP COLUMN IF EXISTS missing_checklist_flags;
            """))
            await session.execute(text("DROP TABLE IF EXISTS panchanama_media CASCADE;"))

            # Persistent token blacklist table (BUG-11)
            await session.execute(text("""
                CREATE TABLE IF NOT EXISTS revoked_tokens (
                    jti VARCHAR(64) PRIMARY KEY,
                    expires_at BIGINT NOT NULL,
                    revoked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            """))
            await session.execute(text("CREATE INDEX IF NOT EXISTS idx_revoked_tokens_exp ON revoked_tokens(expires_at)"))

            await session.commit()
            logger.info("Schema migration: Complaints, Panchanama & RevokedTokens tables cleaned & verified cleanly")
        except Exception as e:
            logger.warning("Schema migration warning", exc_info=True)



async def auto_assign_user_stations():
    """Auto-assigns default police station to non-developer officers if station_id is NULL."""
    from app.models.models import User, PoliceStation
    async with AsyncSessionLocal() as session:
        try:
            st_res = await session.execute(select(PoliceStation).order_by(PoliceStation.created_at.asc()))
            stations = st_res.scalars().all()
            if stations:
                default_station = stations[0]
                user_res = await session.execute(select(User).where(User.station_id.is_(None), User.role != "developer"))
                users = user_res.scalars().all()
                for u in users:
                    u.station_id = default_station.station_id
                if users:
                    await session.commit()
                    logger.info("Auto-assigned default station to users", extra={"count": len(users), "station": default_station.station_code})
        except Exception as e:
            logger.warning("User station auto-assignment warning", exc_info=True)


async def seed_default_users_and_stations():
    """Seeds default Udyambag Police Station & initial Officer accounts if DB is empty."""
    import uuid
    from datetime import datetime
    from app.models.models import PoliceStation, User
    from app.core.security import hash_password

    async with AsyncSessionLocal() as session:
        try:
            st_count = (await session.execute(select(func.count(PoliceStation.station_id)))).scalar()
            if st_count == 0:
                station = PoliceStation(
                    station_id     = uuid.UUID("40966192-8b75-4a86-a2a5-3a514e8497ce"),
                    station_code   = "BGM-UDY-001",
                    station_name   = "Udyambag Police Station",
                    district       = "Belagavi",
                    address        = "Udyambag Industrial Area, Belagavi, Karnataka 590008",
                    contact_number = "0831-2441100",
                )
                session.add(station)
                await session.commit()
                logger.info("Default Udyambag Police Station seeded")

            st_res = await session.execute(select(PoliceStation).where(PoliceStation.station_code == "BGM-UDY-001"))
            st_obj = st_res.scalar_one_or_none()
            st_id = st_obj.station_id if st_obj else None

            # Ensure default officer exists for testing & station administration
            off_res = await session.execute(select(User).where(User.kgid_number == "KGID-2000001"))
            if not off_res.scalar_one_or_none():
                now = datetime.utcnow()
                officer = User(
                    user_id=uuid.uuid4(),
                    station_id=st_id,
                    kgid_number="KGID-2000001",
                    full_name="Ramesh Patil",
                    designation="Sub-Inspector",
                    role="system_admin",
                    mobile_number="9876543210",
                    password_hash=hash_password("Password@123"),
                    is_mobile_verified=True,
                    mobile_verified_at=now,
                    status="active"
                )
                session.add(officer)
                await session.commit()
                logger.info("Default officer account KGID-2000001 seeded")
        except Exception as e:
            logger.warning("Default station/user seed warning", exc_info=True)


async def init_db():
    """Creates all tables, applies Phase 3 schema migrations, and seeds default data."""
    from app.models.models import Base
    import app.models.panchanama_models  # noqa: F401 - registers panchanama tables on Base.metadata
    import app.models.inquest_models     # noqa: F401 - registers inquest tables on Base.metadata
    import app.models.witness_models     # noqa: F401 - registers witness tables on Base.metadata
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("All database tables created & verified cleanly from models.py")
    await apply_schema_migrations()
    await seed_default_users_and_stations()
    await auto_assign_user_stations()
    await seed_role_permissions()


async def get_db():
    """FastAPI Async DB session dependency."""
    async with AsyncSessionLocal() as session:
        yield session




