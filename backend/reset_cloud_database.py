"""
KavachAI — Cloud SQL Database Reset & Schema Synchronization Script
Drops all existing tables in Cloud SQL PostgreSQL database, recreates fresh tables
directly from models.py, and seeds official station and user accounts.
"""
import asyncio
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from sqlalchemy import text
from app.core.database import engine, seed_role_permissions
from app.models.models import Base, PoliceStation, User
from app.core.security import hash_password

async def reset_and_seed_cloud_database():
    print("⚠️ STARTING COMPLETE CLOUD SQL DATABASE RESET & RESEED...")
    
    async with engine.begin() as conn:
        # 1. Drop public schema completely with CASCADE to wipe all old constraints & tables
        print("1️⃣ Dropping public schema CASCADE in Cloud SQL PostgreSQL...")
        await conn.execute(text("DROP SCHEMA IF EXISTS public CASCADE;"))
        await conn.execute(text("CREATE SCHEMA public;"))
        await conn.execute(text("GRANT ALL ON SCHEMA public TO public;"))
        print("   ✅ Schema dropped and recreated clean.")

        # 2. Recreate all tables directly from current models.py
        print("2️⃣ Creating fresh database tables from models.py metadata...")
        await conn.run_sync(Base.metadata.create_all)
        print("   ✅ All database tables created clean.")

    # 3. Seed Role Permissions
    print("3️⃣ Seeding system role permissions...")
    await seed_role_permissions()
    print("   ✅ Role permissions seeded.")

    # 4. Seed Official Police Station & Accounts
    print("4️⃣ Seeding Police Station & Officer Accounts...")
    async with engine.begin() as conn:
        # Seed Station: Udyambag Police Station (BGM-UDY)
        st_res = await conn.execute(
            text("""
                INSERT INTO policestations (station_id, station_code, station_name, district, address, contact_number)
                VALUES (gen_random_uuid(), 'BGM-UDY', 'Udyambag Police Station', 'Belagavi', 'Udyambag Industrial Area, Belagavi, Karnataka', '0831-2400100')
                RETURNING station_id;
            """)
        )
        station_id = st_res.scalar()
        print(f"   ✅ Seeded Station: Udyambag Police Station (ID: {station_id})")

        # Seed Developer Account (DEV-SA-001)
        DEV_KGID = "KGID-1000001"
        DEV_HASH = "$2b$12$GuOnCqbjYC6ysBExqYBKv.G.5XKWTtV2jc5D/OWjcluMLKUPUiQsS"
        await conn.execute(
            text("""
                INSERT INTO users (user_id, kgid_number, full_name, email, designation, role, password_hash, status)
                VALUES (gen_random_uuid(), :kgid, 'Manoj Kumar V', 'svmmdrpu@gmail.com', 'Lead AI Developer', 'developer', :phash, 'active')
            """),
            {"kgid": DEV_KGID, "phash": DEV_HASH}
        )
        print(f"   ✅ Seeded Developer Account ({DEV_KGID})")

        # Seed Primary Station Officer Account (mycountry3104@gmail.com / KGID-8820194 / Officer@123)
        OFFICER_KGID = "KGID-8820194"
        OFFICER_EMAIL = "mycountry3104@gmail.com"
        OFFICER_HASH = hash_password("Officer@123")
        await conn.execute(
            text("""
                INSERT INTO users (user_id, station_id, kgid_number, full_name, email, designation, role, password_hash, status, is_email_verified, is_mobile_verified)
                VALUES (gen_random_uuid(), :station_id, :kgid, 'Police Station Inspector', :email, 'Station Inspector (SI)', 'system_admin', :phash, 'active', true, true)
            """),
            {
                "station_id": station_id,
                "kgid": OFFICER_KGID,
                "email": OFFICER_EMAIL,
                "phash": OFFICER_HASH
            }
        )
        print(f"   ✅ Seeded Primary Officer Account ({OFFICER_EMAIL} / {OFFICER_KGID})")

    print("\n🎉 CLOUD DATABASE RESET & SEEDING 100% COMPLETED SUCCESSFULLY!")

if __name__ == "__main__":
    asyncio.run(reset_and_seed_cloud_database())
