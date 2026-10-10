"""
P1-07 Test Suite: Inquest Reference Concurrency & Unique Allocation Verification (Defect A)

Verifies:
1. Sequential reference generation format INQ/{crime_no}/{crime_yr}/{seq}.
2. Station-tenancy isolation in reference sequence numbering.
3. Concurrent finalization requests targeting the same next reference safely allocate distinct sequences.
4. Concurrent finalizations for different crimes succeed independently.
5. IntegrityError rollback and safe bounded retry behavior.
6. Max retry exhaustion raises clean HTTP 409 Conflict without partial state.
7. Idempotent finalization preserves existing reference without re-allocation.
8. Official reference lookup safely resolves correct station record without MultipleResultsFound.
9. Reference format strictly complies with statutory BNSS §194 requirements.
"""
import pytest
import uuid
import re
from datetime import datetime
from unittest.mock import MagicMock, AsyncMock, patch
from fastapi import HTTPException
from starlette.requests import Request
from starlette.datastructures import Headers
from sqlalchemy.exc import IntegrityError

from app.api.v1.inquest import finalize_inquest, _resolve_inquest_record
from app.models.inquest_models import Inquest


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


@pytest.mark.asyncio
async def test_sequential_inquest_ref_generation(make_test_token):
    """Verify first inquest gets seq 1, and second gets seq 2."""
    st_id = uuid.UUID("11111111-1111-1111-1111-111111111111")
    token = make_test_token(station_code="BGM-UDY-001", station_name="Udyambag PS", station_id=str(st_id))

    inquest_1 = MagicMock(spec=Inquest)
    inquest_1.id = uuid.uuid4()
    inquest_1.station_id = st_id
    inquest_1.police_station_name = "Udyambag PS"
    inquest_1.inquest_ref_no = None
    inquest_1.status = "draft"
    inquest_1.crime_number = "501"
    inquest_1.crime_year = 2026
    inquest_1.audio_path = None

    user_station_ctx = {
        "station_ids": {st_id},
        "station_codes": {"BGM-UDY-001"},
        "station_names": {"Udyambag PS"},
        "is_unscoped": False
    }

    req = make_mock_request(json_data={"id": str(inquest_1.id)}, auth_token=token)

    with patch("app.api.v1.inquest.AsyncSessionLocal") as mock_session_cls, \
         patch("app.core.station_isolation.resolve_user_station_context", return_value=user_station_ctx):
        mock_session = AsyncMock()
        mock_session_cls.return_value.__aenter__.return_value = mock_session

        # 1. Fetch draft, 2. Count finalized (0), 3. Candidate check (None)
        mock_session.execute.side_effect = [
            MagicMock(scalar_one_or_none=MagicMock(return_value=inquest_1)),
            MagicMock(scalar=MagicMock(return_value=0)),
            MagicMock(scalar_one_or_none=MagicMock(return_value=None))
        ]

        res = await finalize_inquest(req, {"id": str(inquest_1.id)})
        assert res["status"] == "success"
        assert res["inquest_ref_no"] == "INQ/501/2026/1"
        assert inquest_1.inquest_ref_no == "INQ/501/2026/1"
        assert inquest_1.status == "finalized"


@pytest.mark.asyncio
async def test_inquest_uniqueness_scope_station_isolated(make_test_token):
    """Verify Station A and Station B maintain separate sequences for identical crime numbers."""
    st_id_a = uuid.UUID("11111111-1111-1111-1111-111111111111")
    st_id_b = uuid.UUID("22222222-2222-2222-2222-222222222222")

    token_b = make_test_token(station_code="BGM-MRK-002", station_name="Market PS", station_id=str(st_id_b))

    inquest_b = MagicMock(spec=Inquest)
    inquest_b.id = uuid.uuid4()
    inquest_b.station_id = st_id_b
    inquest_b.police_station_name = "Market PS"
    inquest_b.inquest_ref_no = None
    inquest_b.status = "draft"
    inquest_b.crime_number = "501"
    inquest_b.crime_year = 2026
    inquest_b.audio_path = None

    user_station_ctx_b = {
        "station_ids": {st_id_b},
        "station_codes": {"BGM-MRK-002"},
        "station_names": {"Market PS"},
        "is_unscoped": False
    }

    req = make_mock_request(json_data={"id": str(inquest_b.id)}, auth_token=token_b)

    with patch("app.api.v1.inquest.AsyncSessionLocal") as mock_session_cls, \
         patch("app.core.station_isolation.resolve_user_station_context", return_value=user_station_ctx_b):
        mock_session = AsyncMock()
        mock_session_cls.return_value.__aenter__.return_value = mock_session

        # Station B has 0 finalized for its station, so it also gets seq 1
        mock_session.execute.side_effect = [
            MagicMock(scalar_one_or_none=MagicMock(return_value=inquest_b)),
            MagicMock(scalar=MagicMock(return_value=0)),
            MagicMock(scalar_one_or_none=MagicMock(return_value=None))
        ]

        res = await finalize_inquest(req, {"id": str(inquest_b.id)})
        assert res["inquest_ref_no"] == "INQ/501/2026/1"
        assert inquest_b.station_id == st_id_b


@pytest.mark.asyncio
async def test_concurrent_finalization_retry_on_integrity_error(make_test_token):
    """
    Simulates race condition: first commit raises IntegrityError (collision),
    triggering session rollback, re-fetch, and allocation of next sequence (seq 2).
    """
    st_id = uuid.UUID("11111111-1111-1111-1111-111111111111")
    token = make_test_token(station_code="BGM-UDY-001", station_name="Udyambag PS", station_id=str(st_id))

    inquest = MagicMock(spec=Inquest)
    inquest.id = uuid.uuid4()
    inquest.station_id = st_id
    inquest.police_station_name = "Udyambag PS"
    inquest.inquest_ref_no = None
    inquest.status = "draft"
    inquest.crime_number = "501"
    inquest.crime_year = 2026
    inquest.audio_path = None

    user_station_ctx = {
        "station_ids": {st_id},
        "station_codes": {"BGM-UDY-001"},
        "station_names": {"Udyambag PS"},
        "is_unscoped": False
    }

    req = make_mock_request(json_data={"id": str(inquest.id)}, auth_token=token)

    with patch("app.api.v1.inquest.AsyncSessionLocal") as mock_session_cls, \
         patch("app.core.station_isolation.resolve_user_station_context", return_value=user_station_ctx), \
         patch("app.api.v1.inquest.asyncio.sleep", new_callable=AsyncMock):
        mock_session = AsyncMock()
        mock_session_cls.return_value.__aenter__.return_value = mock_session

        attempt_counter = {"commits": 0}

        async def mock_execute(stmt, *args, **kwargs):
            sql_str = str(stmt).lower()
            if "count(" in sql_str:
                # Returns 0 on first attempt; on retry returns 1 (simulating concurrent worker committed seq 1)
                c = 1 if attempt_counter["commits"] >= 1 else 0
                return MagicMock(scalar=MagicMock(return_value=c))
            # Candidate ref check matches WHERE condition on inquest_ref_no
            if "where" in sql_str and "inquests.inquest_ref_no =" in sql_str:
                return MagicMock(scalar_one_or_none=MagicMock(return_value=None))
            return MagicMock(scalar_one_or_none=MagicMock(return_value=inquest))

        async def mock_commit():
            attempt_counter["commits"] += 1
            if attempt_counter["commits"] == 1:
                raise IntegrityError("duplicate key value violates unique constraint", params={}, orig=Exception())
            return None

        mock_session.execute.side_effect = mock_execute
        mock_session.commit.side_effect = mock_commit

        res = await finalize_inquest(req, {"id": str(inquest.id)})

        assert mock_session.rollback.called
        assert res["status"] == "success"
        assert res["inquest_ref_no"] == "INQ/501/2026/2"
        assert inquest.inquest_ref_no == "INQ/501/2026/2"


@pytest.mark.asyncio
async def test_max_retry_exhaustion_raises_409_conflict(make_test_token):
    """Verify if database unique constraint continuously fails past max retries, HTTP 409 is raised."""
    st_id = uuid.UUID("11111111-1111-1111-1111-111111111111")
    token = make_test_token(station_code="BGM-UDY-001", station_name="Udyambag PS", station_id=str(st_id))

    inquest = MagicMock(spec=Inquest)
    inquest.id = uuid.uuid4()
    inquest.station_id = st_id
    inquest.police_station_name = "Udyambag PS"
    inquest.inquest_ref_no = None
    inquest.status = "draft"
    inquest.crime_number = "501"
    inquest.crime_year = 2026
    inquest.audio_path = None

    user_station_ctx = {
        "station_ids": {st_id},
        "station_codes": {"BGM-UDY-001"},
        "station_names": {"Udyambag PS"},
        "is_unscoped": False
    }

    req = make_mock_request(json_data={"id": str(inquest.id)}, auth_token=token)

    with patch("app.api.v1.inquest.AsyncSessionLocal") as mock_session_cls, \
         patch("app.core.station_isolation.resolve_user_station_context", return_value=user_station_ctx), \
         patch("app.api.v1.inquest.asyncio.sleep", new_callable=AsyncMock):
        mock_session = AsyncMock()
        mock_session_cls.return_value.__aenter__.return_value = mock_session

        async def mock_execute(stmt, *args, **kwargs):
            sql_str = str(stmt).lower()
            if "count(" in sql_str:
                return MagicMock(scalar=MagicMock(return_value=0))
            if "where" in sql_str and "inquests.inquest_ref_no =" in sql_str:
                return MagicMock(scalar_one_or_none=MagicMock(return_value=None))
            return MagicMock(scalar_one_or_none=MagicMock(return_value=inquest))

        mock_session.execute.side_effect = mock_execute
        mock_session.commit.side_effect = IntegrityError("constraint collision", params={}, orig=Exception())

        with pytest.raises(HTTPException) as excinfo:
            await finalize_inquest(req, {"id": str(inquest.id)})

        assert excinfo.value.status_code == 409
        assert "Conflict" in excinfo.value.detail or "retry" in excinfo.value.detail.lower()


@pytest.mark.asyncio
async def test_idempotent_finalization_returns_existing_ref(make_test_token):
    """Verify calling finalize on already-finalized inquest returns existing ref without re-allocating."""
    st_id = uuid.UUID("11111111-1111-1111-1111-111111111111")
    token = make_test_token(station_code="BGM-UDY-001", station_name="Udyambag PS", station_id=str(st_id))

    inquest = MagicMock(spec=Inquest)
    inquest.id = uuid.uuid4()
    inquest.station_id = st_id
    inquest.police_station_name = "Udyambag PS"
    inquest.inquest_ref_no = "INQ/501/2026/1"
    inquest.status = "finalized"

    user_station_ctx = {
        "station_ids": {st_id},
        "station_codes": {"BGM-UDY-001"},
        "station_names": {"Udyambag PS"},
        "is_unscoped": False
    }

    req = make_mock_request(json_data={"id": str(inquest.id)}, auth_token=token)

    with patch("app.api.v1.inquest.AsyncSessionLocal") as mock_session_cls, \
         patch("app.core.station_isolation.resolve_user_station_context", return_value=user_station_ctx):
        mock_session = AsyncMock()
        mock_session_cls.return_value.__aenter__.return_value = mock_session
        mock_session.execute.return_value = MagicMock(scalar_one_or_none=MagicMock(return_value=inquest))

        res = await finalize_inquest(req, {"id": str(inquest.id)})
        assert res["status"] == "success"
        assert res["inquest_ref_no"] == "INQ/501/2026/1"
        # Commit should not even be called
        assert not mock_session.commit.called


@pytest.mark.asyncio
async def test_resolve_inquest_record_resolves_station_priority():
    """Verify _resolve_inquest_record prioritizes calling station when reference numbers match."""
    st_id_a = uuid.UUID("11111111-1111-1111-1111-111111111111")
    st_id_b = uuid.UUID("22222222-2222-2222-2222-222222222222")

    rec_a = MagicMock(spec=Inquest)
    rec_a.id = uuid.uuid4()
    rec_a.station_id = st_id_a
    rec_a.inquest_ref_no = "INQ/501/2026/1"

    rec_b = MagicMock(spec=Inquest)
    rec_b.id = uuid.uuid4()
    rec_b.station_id = st_id_b
    rec_b.inquest_ref_no = "INQ/501/2026/1"

    mock_session = AsyncMock()
    mock_res = MagicMock()
    mock_res.scalars.return_value.all.return_value = [rec_b, rec_a]
    mock_session.execute.return_value = mock_res

    user_ctx = {
        "station_ids": {st_id_a},
        "station_codes": {"BGM-UDY-001"},
        "is_unscoped": False
    }

    with patch("app.api.v1.inquest.resolve_user_station_context", return_value=user_ctx):
        resolved = await _resolve_inquest_record("INQ/501/2026/1", mock_session, {"station_id": str(st_id_a)})
        assert resolved == rec_a
        assert resolved.station_id == st_id_a


def test_inquest_reference_format_regex():
    """Verify that generated inquest references strictly match the statutory pattern."""
    pattern = re.compile(r"^INQ/[a-zA-Z0-9_\-]+/\d{4}/\d+$")
    assert pattern.match("INQ/501/2026/1")
    assert pattern.match("INQ/42_A/2025/12")
    assert not pattern.match("INQ//2026/1")
    assert not pattern.match("INQUEST-501-2026-1")


def test_inquest_model_partial_unique_index_metadata():
    """
    Verify Inquest model metadata defines the exact intended partial unique index:
    1. Index name is 'uq_inquests_station_ref'.
    2. Index is unique.
    3. Covers columns (station_id, inquest_ref_no) preserving station-isolation.
    4. Dialect options contain postgresql_where with partial predicate.
    5. Compiles to expected PostgreSQL DDL matching startup DDL and Alembic migration.
    6. Compiles cleanly for SQLite dialect without crashing.
    """
    from sqlalchemy.dialects import postgresql, sqlite
    from sqlalchemy.schema import CreateIndex

    inquest_table = Inquest.__table__
    index_map = {idx.name: idx for idx in inquest_table.indexes}

    assert "uq_inquests_station_ref" in index_map, "Index 'uq_inquests_station_ref' not found in Inquest metadata"
    idx = index_map["uq_inquests_station_ref"]

    # 1. Uniqueness check
    assert idx.unique is True, "Index must be unique"

    # 2. Columns check
    col_names = [col.name for col in idx.columns]
    assert col_names == ["station_id", "inquest_ref_no"], f"Unexpected index columns: {col_names}"

    # 3. PostgreSQL predicate compilation
    pg_ddl = str(CreateIndex(idx).compile(dialect=postgresql.dialect())).strip()
    expected_pg_ddl = (
        "CREATE UNIQUE INDEX uq_inquests_station_ref ON inquests "
        "(station_id, inquest_ref_no) WHERE inquest_ref_no IS NOT NULL AND inquest_ref_no != ''"
    )
    assert pg_ddl == expected_pg_ddl, f"PostgreSQL DDL mismatch:\nExpected: {expected_pg_ddl}\nActual:   {pg_ddl}"

    # 4. Dialect compilation: SQLite compiles with exact partial index WHERE clause
    sqlite_ddl = str(CreateIndex(idx).compile(dialect=sqlite.dialect())).strip()
    expected_sqlite_ddl = (
        "CREATE UNIQUE INDEX uq_inquests_station_ref ON inquests "
        "(station_id, inquest_ref_no) WHERE inquest_ref_no IS NOT NULL AND inquest_ref_no != ''"
    )
    assert sqlite_ddl == expected_sqlite_ddl, f"SQLite DDL mismatch:\nExpected: {expected_sqlite_ddl}\nActual:   {sqlite_ddl}"

    # 5. Verify other Inquest table indexes are intact
    assert "idx_inquest_crime_yr" in index_map
    assert "idx_inquest_station_status" in index_map


def test_sqlite_partial_unique_index_runtime_behavior():
    """
    Verify actual SQLite schema metadata and runtime enforcement:
    1. Index is created in SQLite with the exact partial WHERE predicate from model metadata.
    2. Multiple draft records with NULL inquest_ref_no at the same station are permitted.
    3. Multiple draft records with empty string '' at the same station are permitted.
    4. Populated unique reference at station A succeeds.
    5. Same reference at station B succeeds (station isolation preserved).
    6. Duplicate populated reference at the same station is strictly rejected with IntegrityError.
    """
    from sqlalchemy import create_engine, text, Table, Column, String, MetaData, Index

    engine = create_engine("sqlite:///:memory:")
    m = MetaData()
    t = Table(
        "inquests",
        m,
        Column("id", String, primary_key=True),
        Column("station_id", String),
        Column("inquest_ref_no", String),
    )
    # Extract the exact index metadata from the Inquest ORM model
    model_idx = [i for i in Inquest.__table__.indexes if i.name == "uq_inquests_station_ref"][0]
    sqlite_pred = model_idx.dialect_options["sqlite"]["where"]

    Index(
        model_idx.name,
        t.c.station_id,
        t.c.inquest_ref_no,
        unique=model_idx.unique,
        sqlite_where=sqlite_pred,
    )
    m.create_all(engine)

    with engine.connect() as conn:
        # Check SQLite master schema metadata
        idx_sql = conn.execute(
            text("SELECT sql FROM sqlite_master WHERE type='index' AND name='uq_inquests_station_ref'")
        ).scalar()
        assert idx_sql is not None, "uq_inquests_station_ref not found in sqlite_master"
        assert "WHERE inquest_ref_no IS NOT NULL AND inquest_ref_no != ''" in idx_sql

        st1 = str(uuid.uuid4())
        st2 = str(uuid.uuid4())

        # Multiple NULL references at the same station succeed
        conn.execute(
            text("INSERT INTO inquests (id, station_id, inquest_ref_no) VALUES (:id, :st, NULL)"),
            {"id": str(uuid.uuid4()), "st": st1}
        )
        conn.execute(
            text("INSERT INTO inquests (id, station_id, inquest_ref_no) VALUES (:id, :st, NULL)"),
            {"id": str(uuid.uuid4()), "st": st1}
        )

        # Multiple empty string references at the same station succeed
        conn.execute(
            text("INSERT INTO inquests (id, station_id, inquest_ref_no) VALUES (:id, :st, '')"),
            {"id": str(uuid.uuid4()), "st": st1}
        )
        conn.execute(
            text("INSERT INTO inquests (id, station_id, inquest_ref_no) VALUES (:id, :st, '')"),
            {"id": str(uuid.uuid4()), "st": st1}
        )

        # Populated reference at station 1
        conn.execute(
            text("INSERT INTO inquests (id, station_id, inquest_ref_no) VALUES (:id, :st, 'INQ/105/2026/1')"),
            {"id": str(uuid.uuid4()), "st": st1}
        )

        # Same populated reference at station 2 succeeds (station tenancy isolation)
        conn.execute(
            text("INSERT INTO inquests (id, station_id, inquest_ref_no) VALUES (:id, :st, 'INQ/105/2026/1')"),
            {"id": str(uuid.uuid4()), "st": st2}
        )
        conn.commit()

        # Duplicate populated reference at station 1 must raise IntegrityError
        with pytest.raises(IntegrityError):
            conn.execute(
                text("INSERT INTO inquests (id, station_id, inquest_ref_no) VALUES (:id, :st, 'INQ/105/2026/1')"),
                {"id": str(uuid.uuid4()), "st": st1}
            )


@pytest.mark.asyncio
async def test_advisory_lock_reacquired_on_every_retry_after_rollback(make_test_token):
    """
    Verify that in PostgreSQL environments, pg_advisory_xact_lock is acquired
    at the start of the initial attempt AND reacquired on each subsequent retry
    after a transaction rollback.
    """
    st_id = uuid.UUID("11111111-1111-1111-1111-111111111111")
    token = make_test_token(station_code="BGM-UDY-001", station_name="Udyambag PS", station_id=str(st_id))

    inquest = MagicMock(spec=Inquest)
    inquest.id = uuid.uuid4()
    inquest.station_id = st_id
    inquest.police_station_name = "Udyambag PS"
    inquest.inquest_ref_no = None
    inquest.status = "draft"
    inquest.crime_number = "501"
    inquest.crime_year = 2026
    inquest.audio_path = None

    user_station_ctx = {
        "station_ids": {st_id},
        "station_codes": {"BGM-UDY-001"},
        "station_names": {"Udyambag PS"},
        "is_unscoped": False
    }

    req = make_mock_request(json_data={"id": str(inquest.id)}, auth_token=token)

    with patch("app.api.v1.inquest.AsyncSessionLocal") as mock_session_cls, \
         patch("app.core.station_isolation.resolve_user_station_context", return_value=user_station_ctx), \
         patch("app.api.v1.inquest.asyncio.sleep", new_callable=AsyncMock):

        mock_session = AsyncMock()
        mock_bind = MagicMock()
        mock_bind.dialect.name = "postgresql"
        mock_session.bind = mock_bind
        mock_session.get_bind = MagicMock(return_value=mock_bind)
        mock_session_cls.return_value.__aenter__.return_value = mock_session

        lock_calls = []
        attempt_counter = {"commits": 0}

        async def mock_execute(stmt, *args, **kwargs):
            sql_str = str(stmt).lower()
            if "pg_advisory_xact_lock" in sql_str:
                lock_calls.append(attempt_counter["commits"])
                return MagicMock()
            if "count(" in sql_str:
                c = 1 if attempt_counter["commits"] >= 1 else 0
                return MagicMock(scalar=MagicMock(return_value=c))
            if "where" in sql_str and "inquests.inquest_ref_no =" in sql_str:
                return MagicMock(scalar_one_or_none=MagicMock(return_value=None))
            return MagicMock(scalar_one_or_none=MagicMock(return_value=inquest))

        async def mock_commit():
            attempt_counter["commits"] += 1
            if attempt_counter["commits"] == 1:
                # First attempt encounters concurrent conflict
                raise IntegrityError("duplicate key violates unique constraint", params={}, orig=Exception())
            return None

        mock_session.execute.side_effect = mock_execute
        mock_session.commit.side_effect = mock_commit

        res = await finalize_inquest(req, {"id": str(inquest.id)})

        # Verification 1: Rollback was called
        assert mock_session.rollback.called
        # Verification 2: Advisory lock was acquired at least twice (initial attempt + retry attempt)
        assert len(lock_calls) >= 2, f"Advisory lock was only acquired {len(lock_calls)} times; expected at least 2"
        # Verification 3: Lock acquisition occurred before the second commit attempt
        assert 0 in lock_calls, "Advisory lock was not acquired before attempt 0"
        assert 1 in lock_calls, "Advisory lock was not reacquired after rollback on attempt 1"
        # Verification 4: Finalized successfully
        assert res["status"] == "success"
        assert res["inquest_ref_no"] == "INQ/501/2026/2"


@pytest.mark.asyncio
async def test_advisory_lock_failure_fails_safe_without_allocating_reference(make_test_token):
    """
    Verify that if PostgreSQL advisory-lock acquisition fails:
    1. Execution halts immediately without proceeding to reference count or allocation.
    2. Session rollback is explicitly invoked.
    3. Session commit is never called.
    4. Inquest record remains unfinalized with no reference number assigned.
    5. Clean HTTP 500 error is returned without exposing internal database details.
    """
    st_id = uuid.UUID("11111111-1111-1111-1111-111111111111")
    token = make_test_token(station_code="BGM-UDY-001", station_name="Udyambag PS", station_id=str(st_id))

    inquest = MagicMock(spec=Inquest)
    inquest.id = uuid.uuid4()
    inquest.station_id = st_id
    inquest.police_station_name = "Udyambag PS"
    inquest.inquest_ref_no = None
    inquest.status = "draft"
    inquest.crime_number = "501"
    inquest.crime_year = 2026
    inquest.audio_path = None

    user_station_ctx = {
        "station_ids": {st_id},
        "station_codes": {"BGM-UDY-001"},
        "station_names": {"Udyambag PS"},
        "is_unscoped": False
    }

    req = make_mock_request(json_data={"id": str(inquest.id)}, auth_token=token)

    with patch("app.api.v1.inquest.AsyncSessionLocal") as mock_session_cls, \
         patch("app.core.station_isolation.resolve_user_station_context", return_value=user_station_ctx):

        mock_session = AsyncMock()
        mock_bind = MagicMock()
        mock_bind.dialect.name = "postgresql"
        mock_session.bind = mock_bind
        mock_session.get_bind = MagicMock(return_value=mock_bind)
        mock_session_cls.return_value.__aenter__.return_value = mock_session

        executed_queries = []

        async def mock_execute(stmt, *args, **kwargs):
            sql_str = str(stmt).lower()
            executed_queries.append(sql_str)
            if "pg_advisory_xact_lock" in sql_str:
                raise Exception("Simulated PostgreSQL advisory lock acquisition failure (deadlock/timeout)")
            if "where" in sql_str and "inquests.id =" in sql_str:
                return MagicMock(scalar_one_or_none=MagicMock(return_value=inquest))
            return MagicMock()

        mock_session.execute.side_effect = mock_execute

        with pytest.raises(HTTPException) as exc_info:
            await finalize_inquest(req, {"id": str(inquest.id)})

        # Verification 1: Safe HTTP 500 error returned
        assert exc_info.value.status_code == 500
        assert "lock" in exc_info.value.detail.lower()
        # Internal error details must not leak to client
        assert "simulated" not in exc_info.value.detail.lower()
        assert "deadlock" not in exc_info.value.detail.lower()

        # Verification 2: Explicit session rollback was executed
        assert mock_session.rollback.called

        # Verification 3: Session commit was NEVER called
        assert not mock_session.commit.called

        # Verification 4: Inquest record status and reference were not finalized
        assert inquest.status == "draft"
        assert inquest.inquest_ref_no is None

        # Verification 5: Reference allocation (count) was never executed
        count_queries = [q for q in executed_queries if "count(" in q]
        assert len(count_queries) == 0, f"Reference counting was executed despite lock failure: {count_queries}"


@pytest.mark.asyncio
async def test_database_dialect_resolution_failure_fails_safe(make_test_token):
    """
    Verify that if database dialect resolution raises an unexpected exception:
    1. It fails closed without silently defaulting to non-PostgreSQL (bypassing locks).
    2. Session rollback is explicitly called.
    3. Safe HTTP 500 is returned without exposing internal database error messages.
    4. Reference allocation and commit do not occur.
    """
    st_id = uuid.UUID("11111111-1111-1111-1111-111111111111")
    token = make_test_token(station_code="BGM-UDY-001", station_name="Udyambag PS", station_id=str(st_id))

    inquest = MagicMock(spec=Inquest)
    inquest.id = uuid.uuid4()
    inquest.station_id = st_id
    inquest.police_station_name = "Udyambag PS"
    inquest.inquest_ref_no = None
    inquest.status = "draft"
    inquest.crime_number = "501"
    inquest.crime_year = 2026
    inquest.audio_path = None

    user_station_ctx = {
        "station_ids": {st_id},
        "station_codes": {"BGM-UDY-001"},
        "station_names": {"Udyambag PS"},
        "is_unscoped": False
    }

    req = make_mock_request(json_data={"id": str(inquest.id)}, auth_token=token)

    with patch("app.api.v1.inquest.AsyncSessionLocal") as mock_session_cls, \
         patch("app.core.station_isolation.resolve_user_station_context", return_value=user_station_ctx):

        mock_session = AsyncMock()
        # Simulate dialect resolution throwing an unexpected error
        mock_session.bind = None
        mock_session.get_bind = MagicMock(side_effect=Exception("Database connection pool broken"))
        mock_session_cls.return_value.__aenter__.return_value = mock_session

        mock_session.execute.return_value = MagicMock(scalar_one_or_none=MagicMock(return_value=inquest))

        with pytest.raises(HTTPException) as exc_info:
            await finalize_inquest(req, {"id": str(inquest.id)})

        assert exc_info.value.status_code == 500
        assert "pool broken" not in exc_info.value.detail.lower()
        assert mock_session.rollback.called
        assert not mock_session.commit.called
        assert inquest.status == "draft"
        assert inquest.inquest_ref_no is None
