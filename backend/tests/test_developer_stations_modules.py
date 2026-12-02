"""
Kavach AI — Developer Dashboard 4-Module Station Metrics Tests
=============================================================
Verifies that GET /api/developer/stations:
1. Enforces strict developer-only RBAC (rejects unauthenticated, officer, system_admin with HTTP 403).
2. Preserves existing station metadata, admin/subordinate mapping, and backward-compatible `casesCount`.
3. Returns accurate side-by-side counts (`total`, `finalized`, `draft`) across all 4 modules:
   - Complaints / FIR (distinguishing 'Registered' non-DRAFT from 'Draft'/'Pending Review')
   - Panchanamas (distinguishing 'finalized' from 'draft')
   - Witness Statements (distinguishing 'finalized' from 'draft')
   - Inquests (distinguishing 'finalized' from 'draft')
4. Deterministically attributes unlinked (`station_id IS NULL`) legacy/draft records without substring leakage.
5. Reconciles `total == finalized + draft` and station-wide `totalAllModules` against real PostgreSQL queries.
"""
import uuid
from datetime import date, time as dt_time
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
import asyncpg
from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import NullPool
from starlette.datastructures import Headers
from starlette.requests import Request

from app.api.v1.auth_cases import (
    _build_unlinked_station_matchers,
    _resolve_unlinked_station_id,
    api_get_developer_stations,
)
from app.core.security import hash_password
from app.models.inquest_models import Inquest
from app.models.models import Base, Complaint, PoliceStation, User
from app.models.panchanama_models import Panchanama
from app.models.witness_models import WitnessStatement

TEST_DB_NAME = "kavach_test_concurrency_db"
TEST_DB_URL = f"postgresql+asyncpg://kavach_user:kavach_pass@localhost:5432/{TEST_DB_NAME}"


def make_request(auth_token: str = None) -> Request:
    headers = {}
    if auth_token:
        headers["authorization"] = f"Bearer {auth_token}"
    req = MagicMock(spec=Request)
    req.headers = Headers(headers)
    req.cookies = {}
    req.query_params = {}
    return req


@pytest.mark.asyncio
async def test_developer_stations_rejects_unauthenticated_403():
    """Unauthenticated callers must be rejected from /api/developer/stations."""
    req = make_request(auth_token=None)
    with pytest.raises(HTTPException) as exc_info:
        await api_get_developer_stations(req)
    assert exc_info.value.status_code == 403


@pytest.mark.asyncio
@pytest.mark.parametrize("role", ["officer", "system_admin", "cp"])
async def test_developer_stations_rejects_non_developer_roles_403(make_test_token, role):
    """Non-developer roles must be rejected with HTTP 403."""
    token = make_test_token(role=role)
    req = make_request(auth_token=token)
    with pytest.raises(HTTPException) as exc_info:
        await api_get_developer_stations(req)
    assert exc_info.value.status_code == 403


def test_unlinked_station_resolver_prevents_substring_leakage():
    """Ensures unlinked resolution attributes station codes by boundary rather than substring."""
    st_short = SimpleNamespace(
        station_id=uuid.UUID("11111111-1111-1111-1111-111111111111"),
        station_code="APMC",
        station_name="Generic APMC Yard",
    )
    st_belagavi = SimpleNamespace(
        station_id=uuid.UUID("22222222-2222-2222-2222-222222222222"),
        station_code="BGM-APMC-002",
        station_name="APMC Police Station",
    )
    user_id = uuid.UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")
    users = [SimpleNamespace(user_id=user_id, station_id=st_belagavi.station_id)]

    matchers = _build_unlinked_station_matchers([st_short, st_belagavi], users)

    # Exact prefix ref matches BGM-APMC-002, never st_short ("APMC")
    assert _resolve_unlinked_station_id(None, ("BGM-APMC-002/2026/000010", None), None, matchers) == str(st_belagavi.station_id)
    # Hyphenated foreign code HBL-APMC-001 must NOT spuriously match short code "APMC"
    assert _resolve_unlinked_station_id(None, ("HBL-APMC-001/2026/000001", None), "Unknown PS", matchers) is None
    # Exact unique station name fallback
    assert _resolve_unlinked_station_id(None, (None, None), "APMC Police Station", matchers) == str(st_belagavi.station_id)
    # Officer io_id fallback when ref and name are generic
    assert _resolve_unlinked_station_id(user_id, ("DRAFT", None), "Police Station", matchers) == str(st_belagavi.station_id)


@pytest.mark.asyncio
async def test_developer_stations_mocked_ci_aggregation(make_test_token):
    """Runs without PostgreSQL so CI verifies 4-module station payload aggregation end-to-end."""
    st1_id = uuid.UUID("11111111-1111-1111-1111-111111111111")
    si_uid = uuid.UUID("22222222-2222-2222-2222-222222222222")
    off_uid = uuid.UUID("33333333-3333-3333-3333-333333333333")

    station_obj = SimpleNamespace(
        station_id=st1_id,
        station_code="HBL-KSB-PS",
        station_name="Kasabapeth Police Station, Hubbali",
        district="Hubballi-Dharwad",
        address="Near Bantikatti Circle",
        contact_number="0836-123456",
    )
    si_user = SimpleNamespace(
        user_id=si_uid,
        station_id=st1_id,
        full_name="Laxman Naik",
        kgid_number="1895780",
        designation="Inspector",
        mobile_number="948080202",
        role="system_admin",
        status="active",
    )
    sub_user = SimpleNamespace(
        user_id=off_uid,
        station_id=st1_id,
        full_name="Roopak D",
        kgid_number="2976868",
        designation="Police Sub-Inspector",
        mobile_number="9113557028",
        role="officer",
        status="active",
    )

    def _res_scalars(items):
        r = MagicMock()
        r.scalars.return_value.all.return_value = items
        return r

    def _res_rows(rows):
        r = MagicMock()
        r.all.return_value = rows
        return r

    # Sequence of 9 queries inside api_get_developer_stations:
    # 1. PoliceStation, 2. User, 3. Complaint grouped,
    # 4-5. Panchanama grouped + unlinked, 6-7. Witness grouped + unlinked, 8-9. Inquest grouped + unlinked
    mock_session = AsyncMock()
    mock_session.execute.side_effect = [
        _res_scalars([station_obj]),
        _res_scalars([si_user, sub_user]),
        _res_rows([(st1_id, 27, 24)]),
        _res_rows([(st1_id, 11, 9)]),
        _res_rows([(off_uid, "HBL-KSB-PS/2026/001", None, "Police Station", "draft")]),
        _res_rows([(st1_id, 18, 16)]),
        _res_rows([]),
        _res_rows([(st1_id, 4, 4)]),
        _res_rows([]),
    ]

    dev_token = make_test_token(role="developer", station_code="", station_name="", station_id=None)
    req = make_request(auth_token=dev_token)

    with patch("app.api.v1.auth_cases.HAS_DB", True), \
         patch("app.api.v1.auth_cases.AsyncSessionLocal") as mock_session_cls:
        mock_session_cls.return_value.__aenter__.return_value = mock_session
        res = await api_get_developer_stations(req)

    assert res["status"] == "success"
    assert len(res["stations"]) == 1
    st = res["stations"][0]
    assert st["casesCount"] == 27
    assert st["moduleCounts"]["complaints"] == {"total": 27, "finalized": 24, "draft": 3}
    assert st["moduleCounts"]["panchanamas"] == {"total": 12, "finalized": 9, "draft": 3}
    assert st["moduleCounts"]["witnessStatements"] == {"total": 18, "finalized": 16, "draft": 2}
    assert st["moduleCounts"]["inquests"] == {"total": 4, "finalized": 4, "draft": 0}
    assert st["moduleCounts"]["totalAllModules"] == 61
    assert st["moduleCounts"]["totalFinalized"] == 53
    assert st["moduleCounts"]["totalDraft"] == 8


@pytest.mark.asyncio
async def test_developer_stations_all_four_modules_real_postgres(make_test_token):
    """Integration test against PostgreSQL verifying per-station counts across all 4 modules."""
    try:
        admin_conn = await asyncpg.connect("postgresql://kavach_user:kavach_pass@localhost:5432/kavach_db", timeout=2.0)
    except Exception:
        pytest.skip("Local PostgreSQL server is unavailable")

    try:
        exists = await admin_conn.fetchval("SELECT 1 FROM pg_database WHERE datname = $1", TEST_DB_NAME)
        if not exists:
            await admin_conn.execute(f"CREATE DATABASE {TEST_DB_NAME}")
    finally:
        await admin_conn.close()

    engine = create_async_engine(TEST_DB_URL, poolclass=NullPool)
    TestSessionLocal = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    s1_id = uuid.uuid4()
    s2_id = uuid.uuid4()
    s1_code = f"TST-S1-{uuid.uuid4().hex[:6].upper()}"
    s2_code = f"TST-S2-{uuid.uuid4().hex[:6].upper()}"
    si_id = uuid.uuid4()
    off_id = uuid.uuid4()

    async with TestSessionLocal() as session:
        st1 = PoliceStation(
            station_id=s1_id,
            station_code=s1_code,
            station_name="Test Kasabapeth PS",
            district="Hubballi-Dharwad",
            address="Test Address 1",
            contact_number="0836-111111",
        )
        st2 = PoliceStation(
            station_id=s2_id,
            station_code=s2_code,
            station_name="Test Vidyanagar PS",
            district="Hubballi-Dharwad",
            address="Test Address 2",
            contact_number="0836-222222",
        )
        session.add_all([st1, st2])
        await session.flush()

        pw_hash = hash_password("Test@1234")
        u_si = User(
            user_id=si_id,
            station_id=s1_id,
            kgid_number=f"KGID-SI-{uuid.uuid4().hex[:6]}",
            full_name="Inspector S1",
            designation="Inspector",
            role="system_admin",
            password_hash=pw_hash,
            status="active",
        )
        u_off = User(
            user_id=off_id,
            station_id=s1_id,
            kgid_number=f"KGID-OF-{uuid.uuid4().hex[:6]}",
            full_name="Sub-Inspector S1",
            designation="Sub-Inspector",
            role="officer",
            password_hash=pw_hash,
            status="active",
        )
        session.add_all([u_si, u_off])
        await session.flush()

        # Station 1: 3 Complaints (2 Registered, 1 Draft), 3 Panchanamas (2 Final, 1 unlinked Draft),
        # 2 Witness Statements (1 Final, 1 Draft), 2 Inquests (1 Final, 1 Draft).
        # Station 2: 0 records across all 4 modules.
        session.add_all([
            Complaint(
                complaint_reference_number=f"{s1_code}/2026/000001",
                police_station_id=s1_id,
                receiving_officer_id=off_id,
                complainant_name="Comp 1",
                complaint_status="Registered",
            ),
            Complaint(
                complaint_reference_number=f"{s1_code}/2026/000002",
                police_station_id=s1_id,
                receiving_officer_id=off_id,
                complainant_name="Comp 2",
                complaint_status="Registered",
            ),
            Complaint(
                complaint_reference_number=f"DRAFT-{s1_code}-001",
                police_station_id=s1_id,
                receiving_officer_id=off_id,
                complainant_name="Comp 3 Draft",
                complaint_status="Draft",
            ),
            Panchanama(
                station_id=s1_id,
                io_id=off_id,
                case_ref_no=f"{s1_code}/2026/000001",
                crime_number="001",
                crime_year=2026,
                police_station_name="Test Kasabapeth PS",
                sections_of_law="BNS 303",
                panchanama_type="spot_panchanama",
                inspection_date=date.today(),
                start_time=dt_time(10, 0),
                panchanama_ref_no=f"PNCH/001/2026/1-{uuid.uuid4().hex[:4]}",
                status="finalized",
            ),
            Panchanama(
                station_id=s1_id,
                io_id=off_id,
                case_ref_no=f"{s1_code}/2026/000002",
                crime_number="002",
                crime_year=2026,
                police_station_name="Test Kasabapeth PS",
                sections_of_law="BNS 105",
                panchanama_type="seizure_panchanama",
                inspection_date=date.today(),
                start_time=dt_time(11, 0),
                panchanama_ref_no=f"PNCH/002/2026/1-{uuid.uuid4().hex[:4]}",
                status="finalized",
            ),
            # Unlinked legacy/draft panchanama attributed via case_ref_no/io_id
            Panchanama(
                station_id=None,
                io_id=off_id,
                case_ref_no=f"{s1_code}/2026/000003",
                crime_number="Draft",
                crime_year=2026,
                police_station_name="Police Station",
                sections_of_law="Under Investigation",
                panchanama_type="spot_panchanama",
                inspection_date=date.today(),
                start_time=dt_time(12, 0),
                status="draft",
            ),
            WitnessStatement(
                station_id=s1_id,
                io_id=off_id,
                case_ref_no=f"{s1_code}/2026/000001",
                witness_ref_no=f"WS/001/2026/1-{uuid.uuid4().hex[:4]}",
                crime_number="001",
                crime_year=2026,
                police_station_name="Test Kasabapeth PS",
                sections_of_law="BNS 303",
                statement_category="eye_witness",
                status="finalized",
            ),
            WitnessStatement(
                station_id=None,
                io_id=off_id,
                case_ref_no=f"{s1_code}/2026/000002",
                crime_number="002",
                crime_year=2026,
                police_station_name="Test Kasabapeth PS",
                sections_of_law="BNS 303",
                statement_category="general_witness",
                status="draft",
            ),
            Inquest(
                station_id=s1_id,
                io_id=off_id,
                case_ref_no=f"{s1_code}/2026/000001",
                inquest_ref_no=f"INQ/001/2026/1-{uuid.uuid4().hex[:4]}",
                crime_number="001",
                crime_year=2026,
                police_station_name="Test Kasabapeth PS",
                sections_of_law="BNSS 194",
                inspection_date=date.today(),
                start_time=dt_time(9, 0),
                status="finalized",
            ),
            Inquest(
                station_id=s1_id,
                io_id=off_id,
                crime_number="Draft",
                crime_year=2026,
                police_station_name="Test Kasabapeth PS",
                sections_of_law="BNSS 194",
                inspection_date=date.today(),
                start_time=dt_time(9, 30),
                status="draft",
            ),
        ])
        await session.commit()

    try:
        dev_token = make_test_token(role="developer", station_code="", station_name="", station_id=None)
        req = make_request(auth_token=dev_token)
        with patch("app.api.v1.auth_cases.AsyncSessionLocal", TestSessionLocal), \
             patch("app.api.v1.auth_cases.HAS_DB", True):
            res = await api_get_developer_stations(req)

        assert res["status"] == "success"
        by_code = {s["stationCode"]: s for s in res["stations"]}
        assert s1_code in by_code
        assert s2_code in by_code

        s1 = by_code[s1_code]
        assert s1["casesCount"] == 3
        assert s1["adminInfo"]["fullName"] == "Inspector S1"
        assert len(s1["subordinates"]) == 1

        mc1 = s1["moduleCounts"]
        assert mc1["complaints"] == {"total": 3, "finalized": 2, "draft": 1}
        assert mc1["panchanamas"] == {"total": 3, "finalized": 2, "draft": 1}
        assert mc1["witnessStatements"] == {"total": 2, "finalized": 1, "draft": 1}
        assert mc1["inquests"] == {"total": 2, "finalized": 1, "draft": 1}
        assert mc1["totalAllModules"] == 10
        assert mc1["totalFinalized"] == 6
        assert mc1["totalDraft"] == 4

        s2 = by_code[s2_code]
        assert s2["casesCount"] == 0
        mc2 = s2["moduleCounts"]
        assert mc2["complaints"] == {"total": 0, "finalized": 0, "draft": 0}
        assert mc2["panchanamas"] == {"total": 0, "finalized": 0, "draft": 0}
        assert mc2["witnessStatements"] == {"total": 0, "finalized": 0, "draft": 0}
        assert mc2["inquests"] == {"total": 0, "finalized": 0, "draft": 0}
        assert mc2["totalAllModules"] == 0
    finally:
        # Clean up test records cleanly from disposable test DB
        async with TestSessionLocal() as cleanup_sess:
            from sqlalchemy import delete
            await cleanup_sess.execute(delete(Complaint).where(Complaint.police_station_id.in_([s1_id, s2_id])))
            await cleanup_sess.execute(delete(Panchanama).where(Panchanama.io_id == off_id))
            await cleanup_sess.execute(delete(WitnessStatement).where(WitnessStatement.io_id == off_id))
            await cleanup_sess.execute(delete(Inquest).where(Inquest.station_id.in_([s1_id, s2_id])))
            await cleanup_sess.execute(delete(User).where(User.user_id.in_([si_id, off_id])))
            await cleanup_sess.execute(delete(PoliceStation).where(PoliceStation.station_id.in_([s1_id, s2_id])))
            await cleanup_sess.commit()
        await engine.dispose()
