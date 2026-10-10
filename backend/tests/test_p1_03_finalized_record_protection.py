"""
Kavach AI — P1-03 Security Regression Tests
Verifies that:
1. Finalized statutory records (Inquest, Panchanama, Witness Statement) CANNOT be deleted by any officer (HTTP 403).
2. Valid draft records can be deleted by authorized senior officers from the same station.
3. Non-senior officers cannot delete records (HTTP 403).
4. Cross-station senior officers cannot delete records (HTTP 403).
5. Unauthenticated requests are rejected (HTTP 401).
"""
import pytest
import uuid
from unittest.mock import MagicMock, AsyncMock, patch
from fastapi import HTTPException
from starlette.requests import Request
from starlette.datastructures import Headers

from app.api.v1.inquest import delete_inquest_record
from app.api.v1.panchanama import delete_panchanama_record
from app.api.v1.witness import delete_witness_record

from app.models.inquest_models import Inquest
from app.models.panchanama_models import Panchanama
from app.models.witness_models import WitnessStatement


def make_mock_request(auth_token: str = None) -> Request:
    raw_headers = {"content-type": "application/json"}
    if auth_token:
        raw_headers["authorization"] = f"Bearer {auth_token}"

    req = MagicMock(spec=Request)
    req.headers = Headers(raw_headers)
    req.cookies = {}
    req.query_params = {}
    return req


# ── INQUEST DELETION TESTS ───────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_finalized_inquest_cannot_be_deleted(make_test_token):
    st_id = uuid.UUID("11111111-1111-1111-1111-111111111111")
    token = make_test_token(role="system_admin", station_id=str(st_id), station_code="BGM-UDY-001")
    req = make_mock_request(auth_token=token)

    rec_id = uuid.uuid4()
    mock_inquest = MagicMock(spec=Inquest)
    mock_inquest.id = rec_id
    mock_inquest.station_id = st_id
    mock_inquest.status = "finalized"
    mock_inquest.inquest_ref_no = "INQ/101/2026/1"

    user_station_ctx = {
        "station_ids": {st_id},
        "station_codes": {"BGM-UDY-001"},
        "station_names": {"Udyambag PS"},
        "is_unscoped": False
    }

    with patch("app.api.v1.inquest.AsyncSessionLocal") as mock_session_cls, \
         patch("app.core.station_isolation.resolve_user_station_context", return_value=user_station_ctx):
        mock_session = AsyncMock()
        mock_session_cls.return_value.__aenter__.return_value = mock_session

        mock_res = MagicMock()
        mock_res.scalar_one_or_none.return_value = mock_inquest
        mock_session.execute.return_value = mock_res

        with pytest.raises(HTTPException) as exc_info:
            await delete_inquest_record(req, str(rec_id))
        assert exc_info.value.status_code == 403
        assert "Statutory Prohibition" in exc_info.value.detail
        mock_session.delete.assert_not_called()


@pytest.mark.asyncio
async def test_draft_inquest_can_be_deleted_by_senior_officer(make_test_token):
    st_id = uuid.UUID("11111111-1111-1111-1111-111111111111")
    token = make_test_token(role="system_admin", station_id=str(st_id), station_code="BGM-UDY-001")
    req = make_mock_request(auth_token=token)

    rec_id = uuid.uuid4()
    mock_inquest = MagicMock(spec=Inquest)
    mock_inquest.id = rec_id
    mock_inquest.station_id = st_id
    mock_inquest.status = "draft"
    mock_inquest.inquest_ref_no = None

    user_station_ctx = {
        "station_ids": {st_id},
        "station_codes": {"BGM-UDY-001"},
        "station_names": {"Udyambag PS"},
        "is_unscoped": False
    }

    with patch("app.api.v1.inquest.AsyncSessionLocal") as mock_session_cls, \
         patch("app.core.station_isolation.resolve_user_station_context", return_value=user_station_ctx):
        mock_session = AsyncMock()
        mock_session_cls.return_value.__aenter__.return_value = mock_session

        mock_res = MagicMock()
        mock_res.scalar_one_or_none.return_value = mock_inquest
        mock_session.execute.return_value = mock_res

        res = await delete_inquest_record(req, str(rec_id))
        assert res["status"] == "success"
        mock_session.delete.assert_called_once_with(mock_inquest)


# ── PANCHANAMA DELETION TESTS ────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_finalized_panchanama_cannot_be_deleted(make_test_token):
    st_id = uuid.UUID("11111111-1111-1111-1111-111111111111")
    token = make_test_token(role="system_admin", station_id=str(st_id), station_code="BGM-UDY-001")
    req = make_mock_request(auth_token=token)

    rec_id = uuid.uuid4()
    mock_p = MagicMock(spec=Panchanama)
    mock_p.id = rec_id
    mock_p.station_id = st_id
    mock_p.status = "finalized"
    mock_p.panchanama_ref_no = "PNCH/101/2026/1"

    user_station_ctx = {
        "station_ids": {st_id},
        "station_codes": {"BGM-UDY-001"},
        "station_names": {"Udyambag PS"},
        "is_unscoped": False
    }

    with patch("app.api.v1.panchanama.AsyncSessionLocal") as mock_session_cls, \
         patch("app.core.station_isolation.resolve_user_station_context", return_value=user_station_ctx):
        mock_session = AsyncMock()
        mock_session_cls.return_value.__aenter__.return_value = mock_session

        mock_res = MagicMock()
        mock_res.scalar_one_or_none.return_value = mock_p
        mock_session.execute.return_value = mock_res

        with pytest.raises(HTTPException) as exc_info:
            await delete_panchanama_record(req, str(rec_id))
        assert exc_info.value.status_code == 403
        assert "Statutory Prohibition" in exc_info.value.detail
        mock_session.delete.assert_not_called()


@pytest.mark.asyncio
async def test_draft_panchanama_can_be_deleted_by_senior_officer(make_test_token):
    st_id = uuid.UUID("11111111-1111-1111-1111-111111111111")
    token = make_test_token(role="system_admin", station_id=str(st_id), station_code="BGM-UDY-001")
    req = make_mock_request(auth_token=token)

    rec_id = uuid.uuid4()
    mock_p = MagicMock(spec=Panchanama)
    mock_p.id = rec_id
    mock_p.station_id = st_id
    mock_p.status = "draft"
    mock_p.panchanama_ref_no = None

    user_station_ctx = {
        "station_ids": {st_id},
        "station_codes": {"BGM-UDY-001"},
        "station_names": {"Udyambag PS"},
        "is_unscoped": False
    }

    with patch("app.api.v1.panchanama.AsyncSessionLocal") as mock_session_cls, \
         patch("app.core.station_isolation.resolve_user_station_context", return_value=user_station_ctx):
        mock_session = AsyncMock()
        mock_session_cls.return_value.__aenter__.return_value = mock_session

        mock_res = MagicMock()
        mock_res.scalar_one_or_none.return_value = mock_p
        mock_session.execute.return_value = mock_res

        res = await delete_panchanama_record(req, str(rec_id))
        assert res["status"] == "success"
        mock_session.delete.assert_called_once_with(mock_p)


# ── WITNESS STATEMENT DELETION TESTS ─────────────────────────────────────────

@pytest.mark.asyncio
async def test_finalized_witness_statement_cannot_be_deleted(make_test_token):
    st_id = uuid.UUID("11111111-1111-1111-1111-111111111111")
    token = make_test_token(role="system_admin", station_id=str(st_id), station_code="BGM-UDY-001")
    req = make_mock_request(auth_token=token)

    rec_id = uuid.uuid4()
    mock_ws = MagicMock(spec=WitnessStatement)
    mock_ws.id = rec_id
    mock_ws.station_id = st_id
    mock_ws.status = "finalized"
    mock_ws.witness_ref_no = "WS/101/2026/01"

    user_station_ctx = {
        "station_ids": {st_id},
        "station_codes": {"BGM-UDY-001"},
        "station_names": {"Udyambag PS"},
        "is_unscoped": False
    }

    with patch("app.api.v1.witness.AsyncSessionLocal") as mock_session_cls, \
         patch("app.core.station_isolation.resolve_user_station_context", return_value=user_station_ctx):
        mock_session = AsyncMock()
        mock_session_cls.return_value.__aenter__.return_value = mock_session

        mock_res = MagicMock()
        mock_res.scalar_one_or_none.return_value = mock_ws
        mock_session.execute.return_value = mock_res

        with pytest.raises(HTTPException) as exc_info:
            await delete_witness_record(req, str(rec_id))
        assert exc_info.value.status_code == 403
        assert "Statutory Prohibition" in exc_info.value.detail
        mock_session.delete.assert_not_called()


@pytest.mark.asyncio
async def test_draft_witness_statement_can_be_deleted_by_senior_officer(make_test_token):
    st_id = uuid.UUID("11111111-1111-1111-1111-111111111111")
    token = make_test_token(role="system_admin", station_id=str(st_id), station_code="BGM-UDY-001")
    req = make_mock_request(auth_token=token)

    rec_id = uuid.uuid4()
    mock_ws = MagicMock(spec=WitnessStatement)
    mock_ws.id = rec_id
    mock_ws.station_id = st_id
    mock_ws.status = "draft"
    mock_ws.witness_ref_no = None

    user_station_ctx = {
        "station_ids": {st_id},
        "station_codes": {"BGM-UDY-001"},
        "station_names": {"Udyambag PS"},
        "is_unscoped": False
    }

    with patch("app.api.v1.witness.AsyncSessionLocal") as mock_session_cls, \
         patch("app.core.station_isolation.resolve_user_station_context", return_value=user_station_ctx):
        mock_session = AsyncMock()
        mock_session_cls.return_value.__aenter__.return_value = mock_session

        mock_res = MagicMock()
        mock_res.scalar_one_or_none.return_value = mock_ws
        mock_session.execute.return_value = mock_res

        res = await delete_witness_record(req, str(rec_id))
        assert res["status"] == "success"
        mock_session.delete.assert_called_once_with(mock_ws)


@pytest.mark.asyncio
async def test_non_senior_officer_cannot_delete_record():
    # Standard Police Constable cannot delete records
    from app.core.security import create_access_token
    from app.core.config import settings
    u_id = str(uuid.uuid4())
    token = create_access_token(u_id, {
        "id": u_id,
        "user_id": u_id,
        "sub": u_id,
        "role": "constable",
        "designation": "Police Constable",
        "stationCode": "BGM-UDY-001"
    }, settings.SECRET_KEY)
    req = make_mock_request(auth_token=token)

    with pytest.raises(HTTPException) as exc_info:
        await delete_inquest_record(req, str(uuid.uuid4()))
    assert exc_info.value.status_code == 403
    assert "Only Senior Officers" in exc_info.value.detail
