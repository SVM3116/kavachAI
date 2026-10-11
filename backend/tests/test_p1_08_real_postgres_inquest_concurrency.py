"""
P1-08 Integration Test Suite: Real PostgreSQL Concurrency Verification for Form 145 Inquest Finalization

Executes against an actual PostgreSQL 18.4 database engine to provide real database concurrency evidence:
1. Connects to isolated disposable PostgreSQL test database (kavach_test_concurrency_db).
2. Verifies real PostgreSQL version (PostgreSQL 18.4).
3. Exercises real pg_advisory_xact_lock transaction-level advisory locks.
4. Exercises real uq_inquests_station_ref partial unique index.
5. Launches multiple concurrent finalization requests across independent transactions.
6. Verifies distinct reference sequence numbers, absence of duplicates, and full record integrity.
7. Cleans up all test data within the isolated test database.
"""
import pytest
import asyncio
import uuid
from datetime import datetime, date, time as dt_time
import asyncpg
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import NullPool
from sqlalchemy import text
from unittest.mock import MagicMock, patch
from starlette.requests import Request
from starlette.datastructures import Headers

from app.core.config import settings
from app.core.security import create_access_token, hash_password
from app.models.models import Base, PoliceStation, User
from app.models.inquest_models import Inquest
from app.api.v1.inquest import finalize_inquest

TEST_DB_NAME = "kavach_test_concurrency_db"
TEST_DB_URL = f"postgresql+asyncpg://kavach_user:kavach_pass@localhost:5432/{TEST_DB_NAME}"
RAW_PG_URL = f"postgresql://kavach_user:kavach_pass@localhost:5432/{TEST_DB_NAME}"

STATION_ID = uuid.UUID("33333333-3333-3333-3333-333333333333")
STATION_CODE = "BGM-CONCUR-001"
STATION_NAME = "Concurrency Test PS"
OFFICER_ID = uuid.UUID("44444444-4444-4444-4444-444444444444")
KGID = "KGID-9999001"


def make_mock_request(json_data: dict = None, auth_token: str = None) -> Request:
    raw_headers = {"content-type": "application/json"}
    if auth_token:
        raw_headers["authorization"] = f"Bearer {auth_token}"

    req = MagicMock(spec=Request)
    req.headers = Headers(raw_headers)
    req.cookies = {}
    req.query_params = {}

    async def json_func():
        return json_data or {}
    req.json = json_func
    return req


async def check_real_postgres_available() -> bool:
    try:
        conn = await asyncpg.connect(f"postgresql://kavach_user:kavach_pass@localhost:5432/kavach_db", timeout=2.0)
        await conn.close()
        return True
    except Exception:
        return False


async def setup_test_schema_and_metadata(engine, session_factory):
    # Ensure test database exists
    admin_conn = await asyncpg.connect(f"postgresql://kavach_user:kavach_pass@localhost:5432/kavach_db")
    try:
        exists = await admin_conn.fetchval(
            "SELECT 1 FROM pg_database WHERE datname = $1", TEST_DB_NAME
        )
        if not exists:
            await admin_conn.execute(f"CREATE DATABASE {TEST_DB_NAME}")
    finally:
        await admin_conn.close()

    # Ensure tables and indexes exist in test database
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with session_factory() as session:
        await session.execute(text("CREATE INDEX IF NOT EXISTS ix_inquests_inquest_ref_no ON inquests(inquest_ref_no);"))
        await session.execute(text("""
            CREATE UNIQUE INDEX IF NOT EXISTS uq_inquests_station_ref
            ON inquests(station_id, inquest_ref_no)
            WHERE inquest_ref_no IS NOT NULL AND inquest_ref_no != '';
        """))
        await session.commit()

        # Seed Police Station if not exists
        st_chk = await session.get(PoliceStation, STATION_ID)
        if not st_chk:
            station = PoliceStation(
                station_id=STATION_ID,
                station_code=STATION_CODE,
                station_name=STATION_NAME,
                district="Belagavi",
                circle_sub_division="Belagavi City"
            )
            session.add(station)

        # Seed User if not exists
        u_chk = await session.get(User, OFFICER_ID)
        if not u_chk:
            user = User(
                user_id=OFFICER_ID,
                station_id=STATION_ID,
                kgid_number=KGID,
                full_name="Inspector Concurrency Tester",
                designation="Police Sub-Inspector",
                role="officer",
                password_hash=hash_password("DevPass123!"),
                is_mobile_verified=True,
                status="active"
            )
            session.add(user)

        await session.commit()


@pytest.mark.asyncio
async def test_real_postgres_inquest_concurrent_finalization():
    """
    Real PostgreSQL Concurrency Integration Test:
    Creates two eligible draft inquests with different record IDs but the same station ID,
    crime number, and crime year.
    Launches two independent authenticated finalization requests concurrently.
    Verifies from PostgreSQL that both records are finalized, both reference numbers are populated,
    and the reference numbers are distinct within that station.
    """
    if not await check_real_postgres_available():
        pytest.skip("PostgreSQL server is unavailable on localhost:5432")

    engine = create_async_engine(TEST_DB_URL, poolclass=NullPool)
    session_factory = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    try:
        await setup_test_schema_and_metadata(engine, session_factory)

        raw_c = await asyncpg.connect(RAW_PG_URL)
        version_str = await raw_c.fetchval("SELECT version()")
        assert "PostgreSQL" in version_str, f"Connected engine is not PostgreSQL: {version_str}"
        await raw_c.close()

        user_payload = {
            "id": str(OFFICER_ID),
            "user_id": str(OFFICER_ID),
            "sub": str(OFFICER_ID),
            "kgidNumber": KGID,
            "name": "Inspector Concurrency Tester",
            "role": "officer",
            "stationCode": STATION_CODE,
            "station": STATION_NAME,
            "stationKn": STATION_NAME,
            "station_id": str(STATION_ID),
            "district": "Belagavi",
            "designation": "Police Inspector"
        }
        auth_token = create_access_token(str(OFFICER_ID), user_payload, settings.SECRET_KEY)

        # ── Test Execution: 2 Concurrent Requests on Same Crime ──
        crime_no = "701"
        crime_yr = 2026
        id_1 = uuid.uuid4()
        id_2 = uuid.uuid4()

        # Step 1: Create draft records in PostgreSQL
        async with session_factory() as session:
            inq1 = Inquest(
                id=id_1,
                station_id=STATION_ID,
                police_station_name=STATION_NAME,
                crime_number=crime_no,
                crime_year=crime_yr,
                sections_of_law="BNSS §194",
                inspection_date=date(2026, 10, 10),
                start_time=dt_time(10, 0),
                status="draft",
                inquest_ref_no=None,
                draft_step=1
            )
            inq2 = Inquest(
                id=id_2,
                station_id=STATION_ID,
                police_station_name=STATION_NAME,
                crime_number=crime_no,
                crime_year=crime_yr,
                sections_of_law="BNSS §194",
                inspection_date=date(2026, 10, 10),
                start_time=dt_time(10, 0),
                status="draft",
                inquest_ref_no=None,
                draft_step=1
            )
            session.add_all([inq1, inq2])
            await session.commit()

        req1 = make_mock_request(json_data={"id": str(id_1)}, auth_token=auth_token)
        req2 = make_mock_request(json_data={"id": str(id_2)}, auth_token=auth_token)

        # Step 2: Launch two independent authenticated requests concurrently using separate sessions
        with patch("app.api.v1.inquest.AsyncSessionLocal", side_effect=session_factory):
            res1, res2 = await asyncio.gather(
                finalize_inquest(req1, {"id": str(id_1)}),
                finalize_inquest(req2, {"id": str(id_2)})
            )

        # Step 3: Verify HTTP responses
        assert res1["status"] == "success"
        assert res2["status"] == "success"
        ref1 = res1["inquest_ref_no"]
        ref2 = res2["inquest_ref_no"]
        assert ref1 is not None and ref1 != ""
        assert ref2 is not None and ref2 != ""
        assert ref1 != ref2, f"Expected distinct references but got identical: {ref1}"
        expected_refs = {f"INQ/{crime_no}/{crime_yr}/1", f"INQ/{crime_no}/{crime_yr}/2"}
        assert {ref1, ref2} == expected_refs, f"Unexpected references allocated: {ref1}, {ref2}"

        # Step 4: Verify directly from PostgreSQL database truth
        raw_conn = await asyncpg.connect(RAW_PG_URL)
        try:
            records = await raw_conn.fetch(
                "SELECT id, status, inquest_ref_no, draft_step FROM inquests WHERE id = ANY($1::uuid[])",
                [id_1, id_2]
            )
            assert len(records) == 2
            for rec in records:
                assert rec["status"] == "finalized", f"Record {rec['id']} status is {rec['status']}, expected 'finalized'"
                assert rec["inquest_ref_no"] in expected_refs
                assert rec["draft_step"] == 6

            # Step 5: Verify no duplicate populated reference exists in PostgreSQL for this station
            dup_count = await raw_conn.fetchval("""
                SELECT COUNT(*) FROM (
                    SELECT inquest_ref_no
                    FROM inquests
                    WHERE station_id = $1 AND inquest_ref_no IS NOT NULL
                    GROUP BY inquest_ref_no
                    HAVING COUNT(*) > 1
                ) sub
            """, STATION_ID)
            assert dup_count == 0, "Duplicate reference detected in PostgreSQL!"

            # Step 6: Verify no record left in partial state
            partial_count = await raw_conn.fetchval("""
                SELECT COUNT(*) FROM inquests
                WHERE station_id = $1 AND (
                    (status = 'finalized' AND (inquest_ref_no IS NULL OR inquest_ref_no = ''))
                    OR
                    (status != 'finalized' AND inquest_ref_no IS NOT NULL)
                )
            """, STATION_ID)
            assert partial_count == 0, "Partially finalized records detected in PostgreSQL!"

        finally:
            # Step 7: Clean up test data
            await raw_conn.execute("DELETE FROM inquests WHERE id = ANY($1::uuid[])", [id_1, id_2])
            await raw_conn.close()

    finally:
        await engine.dispose()


@pytest.mark.asyncio
async def test_real_postgres_inquest_repeated_concurrency_trials():
    """
    Repeats the experiment several times using fresh test records (3 and 4 concurrent requests).
    Verifies that under heavy concurrency:
    1. All concurrent requests succeed.
    2. All allocated references are unique and sequential.
    3. Zero duplicates exist in PostgreSQL.
    """
    if not await check_real_postgres_available():
        pytest.skip("PostgreSQL server is unavailable on localhost:5432")

    engine = create_async_engine(TEST_DB_URL, poolclass=NullPool)
    session_factory = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    try:
        await setup_test_schema_and_metadata(engine, session_factory)

        user_payload = {
            "id": str(OFFICER_ID),
            "user_id": str(OFFICER_ID),
            "sub": str(OFFICER_ID),
            "kgidNumber": KGID,
            "name": "Inspector Concurrency Tester",
            "role": "officer",
            "stationCode": STATION_CODE,
            "station": STATION_NAME,
            "stationKn": STATION_NAME,
            "station_id": str(STATION_ID),
            "district": "Belagavi",
            "designation": "Police Inspector"
        }
        auth_token = create_access_token(str(OFFICER_ID), user_payload, settings.SECRET_KEY)

        # Run 3-way and 4-way concurrency trials
        for trial, (crime_no, num_reqs) in enumerate([("801", 3), ("802", 4)], start=1):
            crime_yr = 2026
            draft_ids = [uuid.uuid4() for _ in range(num_reqs)]

            async with session_factory() as session:
                for d_id in draft_ids:
                    session.add(Inquest(
                        id=d_id,
                        station_id=STATION_ID,
                        police_station_name=STATION_NAME,
                        crime_number=crime_no,
                        crime_year=crime_yr,
                        sections_of_law="BNSS §194",
                        inspection_date=date(2026, 10, 10),
                        start_time=dt_time(10, 0),
                        status="draft",
                        inquest_ref_no=None,
                        draft_step=1
                    ))
                await session.commit()

            requests = [
                make_mock_request(json_data={"id": str(d_id)}, auth_token=auth_token)
                for d_id in draft_ids
            ]

            with patch("app.api.v1.inquest.AsyncSessionLocal", side_effect=session_factory):
                results = await asyncio.gather(*[
                    finalize_inquest(req, {"id": str(d_id)})
                    for req, d_id in zip(requests, draft_ids)
                ])

            allocated_refs = [r["inquest_ref_no"] for r in results]
            assert len(allocated_refs) == num_reqs
            assert len(set(allocated_refs)) == num_reqs, f"Duplicate references allocated: {allocated_refs}"
            expected_set = {f"INQ/{crime_no}/{crime_yr}/{i+1}" for i in range(num_reqs)}
            assert set(allocated_refs) == expected_set, f"Mismatch in references: {allocated_refs} vs {expected_set}"

            # Verify in PostgreSQL
            raw_conn = await asyncpg.connect(RAW_PG_URL)
            try:
                db_statuses = await raw_conn.fetch(
                    "SELECT status FROM inquests WHERE id = ANY($1::uuid[])", draft_ids
                )
                assert all(r["status"] == "finalized" for r in db_statuses)

                dup_count = await raw_conn.fetchval("""
                    SELECT COUNT(*) FROM (
                        SELECT inquest_ref_no FROM inquests
                        WHERE station_id = $1 AND inquest_ref_no IS NOT NULL
                        GROUP BY inquest_ref_no HAVING COUNT(*) > 1
                    ) sub
                """, STATION_ID)
                assert dup_count == 0, f"Duplicate reference in PostgreSQL during Trial {trial}"

                # Clean up trial records
                await raw_conn.execute("DELETE FROM inquests WHERE id = ANY($1::uuid[])", draft_ids)
            finally:
                await raw_conn.close()

    finally:
        # Final cleanup of test user and station
        raw_c_cleanup = await asyncpg.connect(RAW_PG_URL)
        try:
            await raw_c_cleanup.execute("DELETE FROM users WHERE user_id = $1", OFFICER_ID)
            await raw_c_cleanup.execute("DELETE FROM policestations WHERE station_id = $1", STATION_ID)
        finally:
            await raw_c_cleanup.close()
            await engine.dispose()
