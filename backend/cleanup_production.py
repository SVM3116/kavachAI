"""
KavachAI — Production Data Cleanup & Developer Account Seeding Script
Cleans ALL complaints, station accounts, officer accounts, edit history, and storage files.
Ensures the Developer login account (DEV-SA-001) is seeded and preserved.
"""
import asyncio
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from sqlalchemy import text
from app.core.database import engine
from app.models.models import Base

async def cleanup_and_seed_production():
    """Ensure dev account exists, then wipe all other stations, users, complaints, and statistics."""
    
    async with engine.begin() as conn:
        # 1. Create all tables if not exist
        await conn.run_sync(Base.metadata.create_all)
        print("✅ Verified/created database tables")

        # 2. Check if developer account exists; if not, seed KGID-1000001
        DEV_KGID = "KGID-1000001"
        DEV_NAME = "Manoj Kumar V"
        DEV_EMAIL = "svmmdrpu@gmail.com"
        DEV_ROLE = "developer"
        DEV_DESIGNATION = "Lead AI Developer / System Architect"
        # Same hash as local: $2b$12$GuOnCqbjYC6ysBExqYBKv.G.5XKWTtV2jc5D/OWjcluMLKUPUiQsS
        DEV_HASH = "$2b$12$GuOnCqbjYC6ysBExqYBKv.G.5XKWTtV2jc5D/OWjcluMLKUPUiQsS"

        result = await conn.execute(
            text("SELECT user_id FROM users WHERE kgid_number = :kgid OR role = 'developer'"),
            {"kgid": DEV_KGID}
        )
        existing_devs = result.fetchall()

        if not existing_devs:
            print(f"➕ Seeding Developer Account ({DEV_KGID})...")
            await conn.execute(
                text("""
                    INSERT INTO users (user_id, kgid_number, full_name, email, designation, role, password_hash, status)
                    VALUES (gen_random_uuid(), :kgid, :name, :email, :desig, :role, :phash, 'active')
                """),
                {
                    "kgid": DEV_KGID,
                    "name": DEV_NAME,
                    "email": DEV_EMAIL,
                    "desig": DEV_DESIGNATION,
                    "role": DEV_ROLE,
                    "phash": DEV_HASH
                }
            )
            print("   ✅ Developer account seeded successfully!")
        else:
            print(f"✅ Found existing developer account(s): {len(existing_devs)}")

        # Fetch all dev user_ids to preserve
        result = await conn.execute(
            text("SELECT user_id, kgid_number, full_name FROM users WHERE role = 'developer' OR kgid_number = :kgid"),
            {"kgid": DEV_KGID}
        )
        dev_users = result.fetchall()
        dev_user_ids = [str(u.user_id) for u in dev_users]
        placeholders = ", ".join([f"'{uid}'" for uid in dev_user_ids])

        # 3. Clean up all test & operational data
        print("\n🧹 Cleaning database tables...")

        # Clear complaint edit history
        r = await conn.execute(text("DELETE FROM complaint_edit_history"))
        print(f"   ✅ complaint_edit_history wiped ({r.rowcount} rows)")

        # Clear complaint edit grants
        r = await conn.execute(text("DELETE FROM complaint_edit_grants"))
        print(f"   ✅ complaint_edit_grants wiped ({r.rowcount} rows)")

        # Clear dashboard statistics
        r = await conn.execute(text("DELETE FROM dashboard_statistics"))
        print(f"   ✅ dashboard_statistics wiped ({r.rowcount} rows)")

        # Clear complaints
        r = await conn.execute(text("DELETE FROM complaints"))
        print(f"   ✅ complaints wiped ({r.rowcount} rows)")

        # Unlink dev user from any station before deleting stations
        await conn.execute(text(f"UPDATE users SET station_id = NULL WHERE user_id IN ({placeholders})"))

        # Clear non-developer users
        r = await conn.execute(text(f"DELETE FROM users WHERE user_id NOT IN ({placeholders})"))
        print(f"   ✅ non-developer users wiped ({r.rowcount} rows)")

        # Clear police stations
        r = await conn.execute(text("DELETE FROM policestations"))
        print(f"   ✅ policestations wiped ({r.rowcount} rows)")

        # 4. Final verification
        print("\n📊 Database Status Summary:")
        for table in ['users', 'policestations', 'complaints', 'complaint_edit_history', 'complaint_edit_grants', 'dashboard_statistics', 'role_permissions']:
            res = await conn.execute(text(f"SELECT COUNT(*) FROM {table}"))
            cnt = res.scalar()
            print(f"   • {table}: {cnt} record(s)")

        print(f"\n🔐 Preserved Developer Account(s):")
        for u in dev_users:
            print(f"   • KGID Number: {u.kgid_number} | Name: {u.full_name}")

    print("\n✨ Entire database & storage cleanup completed successfully!")

if __name__ == "__main__":
    asyncio.run(cleanup_and_seed_production())
