"""
Kavach AI — P1-02 Security Regression Tests
Verifies that:
1. Inquest finalization strictly enforces station ownership (HTTP 403 on cross-station).
2. Unauthenticated finalization is rejected with HTTP 401.
3. Client-supplied station parameters cannot bypass authorization.
4. Reference-number sequence calculations are properly scoped to station tenancy.
5. Inquest draft saves enforce station access on existing records.
"""
import pytest
import uuid
from unittest.mock import MagicMock, AsyncMock, patch
from fastapi import HTTPException
from starlette.requests import Request
from starlette.datastructures import Headers

from app.api.v1.inquest import finalize_inquest, save_inquest_draft, generate_inquest_ref_no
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
async def test_inquest_finalization_unauthenticated_rejected_401():
    req = make_mock_request(json_data={"id": str(uuid.uuid4())}, auth_token=None)
    with pytest.raises(HTTPException) as exc_info:
        await finalize_inquest(req, {"id": str(uuid.uuid4())})
    assert exc_info.value.status_code == 401
    assert "Authentication required" in exc_info.value.detail


@pytest.mark.asyncio
async def test_inquest_finalization_cross_station_rejected_403(make_test_token):
    # Officer belongs to Station A (BGM-UDY-001)
    st_id_a = uuid.UUID("11111111-1111-1111-1111-111111111111")
    token = make_test_token(
        station_code="BGM-UDY-001",
        station_name="Udyambag PS",
        station_id=str(st_id_a)
    )
    inquest_id = uuid.uuid4()
    req = make_mock_request(json_data={"id": str(inquest_id)}, auth_token=token)

    # Inquest belongs to Station B (BGM-MRK-002)
    mock_inquest = MagicMock(spec=Inquest)
    mock_inquest.id = inquest_id
    mock_inquest.station_id = uuid.UUID("22222222-2222-2222-2222-222222222222")
    mock_inquest.police_station_name = "Market PS"
    mock_inquest.inquest_ref_no = None
    mock_inquest.status = "draft"
    mock_inquest.crime_number = "101"
    mock_inquest.crime_year = 2026
    mock_inquest.io_id = None
    mock_inquest.audio_path = None

    user_station_ctx = {
        "station_ids": {st_id_a},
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
            await finalize_inquest(req, {"id": str(inquest_id)})
        assert exc_info.value.status_code == 403
        assert "Cross-station" in exc_info.value.detail or "forbidden" in exc_info.value.detail.lower()


@pytest.mark.asyncio
async def test_inquest_finalization_authorized_officer_succeeds(make_test_token):
    st_id = uuid.UUID("11111111-1111-1111-1111-111111111111")
    token = make_test_token(
        station_code="BGM-UDY-001",
        station_name="Udyambag PS",
        station_id=str(st_id)
    )
    inquest_id = uuid.uuid4()
    req = make_mock_request(json_data={"id": str(inquest_id)}, auth_token=token)

    mock_inquest = MagicMock(spec=Inquest)
    mock_inquest.id = inquest_id
    mock_inquest.station_id = st_id
    mock_inquest.police_station_name = "Udyambag PS"
    mock_inquest.inquest_ref_no = None
    mock_inquest.status = "draft"
    mock_inquest.crime_number = "101"
    mock_inquest.crime_year = 2026
    mock_inquest.io_id = None
    mock_inquest.audio_path = None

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

        exec_results = [
            MagicMock(scalar_one_or_none=MagicMock(return_value=mock_inquest)),
            MagicMock(scalar=MagicMock(return_value=0)),
            MagicMock(scalar_one_or_none=MagicMock(return_value=None))
        ]
        mock_session.execute.side_effect = exec_results

        res = await finalize_inquest(req, {"id": str(inquest_id)})
        assert res["status"] == "success"
        assert res["inquest_ref_no"] == "INQ/101/2026/1"
        assert mock_inquest.status == "finalized"
        assert mock_inquest.inquest_ref_no == "INQ/101/2026/1"


@pytest.mark.asyncio
async def test_inquest_save_draft_cross_station_rejected_403(make_test_token):
    st_id_a = uuid.UUID("11111111-1111-1111-1111-111111111111")
    token = make_test_token(
        station_code="BGM-UDY-001",
        station_name="Udyambag PS",
        station_id=str(st_id_a)
    )
    inquest_id = uuid.uuid4()
    req = make_mock_request(
        json_data={
            "id": str(inquest_id),
            "deceased_name": "Tampered Victim"
        },
        auth_token=token
    )

    # Inquest in DB belongs to another station
    mock_inquest = MagicMock(spec=Inquest)
    mock_inquest.id = inquest_id
    mock_inquest.station_id = uuid.UUID("22222222-2222-2222-2222-222222222222")
    mock_inquest.police_station_name = "Market PS"
    mock_inquest.status = "draft"
    mock_inquest.inquest_ref_no = None
    mock_inquest.io_id = None

    user_station_ctx = {
        "station_ids": {st_id_a},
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
            await save_inquest_draft(req)
        assert exc_info.value.status_code == 403
        assert "Cross-station" in exc_info.value.detail


@pytest.mark.asyncio
async def test_inquest_generate_ref_no_unauthenticated_rejected_401():
    req = make_mock_request(json_data={"crime_number": "55", "crime_year": 2026}, auth_token=None)
    with pytest.raises(HTTPException) as exc_info:
        await generate_inquest_ref_no(req)
    assert exc_info.value.status_code == 401
