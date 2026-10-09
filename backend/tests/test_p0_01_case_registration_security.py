"""
Kavach AI — P0-01 Security Regression Tests
Verifies that:
1. Case registration strictly rejects unauthenticated requests (HTTP 401).
2. Unauthenticated clients supplying valid station codes cannot bypass authentication.
3. Authenticated officers cannot perform cross-station case registrations (HTTP 403).
4. Unassigned officers without a valid police station cannot register cases (HTTP 403).
5. Authorized officers can successfully register valid cases with atomic reference numbers.
"""
import pytest
import json
import uuid
from unittest.mock import AsyncMock, MagicMock, patch
from fastapi import HTTPException
from starlette.requests import Request

from app.api.v1.auth_cases import api_create_case
from app.models.models import PoliceStation, Complaint


from starlette.datastructures import Headers


def make_mock_request(json_data: dict, auth_token: str = None) -> Request:
    """Creates a mock Starlette Request object with JSON body and optional Bearer token."""
    raw_headers = {"content-type": "application/json"}
    if auth_token:
        raw_headers["authorization"] = f"Bearer {auth_token}"

    req = MagicMock(spec=Request)
    req.headers = Headers(raw_headers)
    req.cookies = {}
    req.query_params = {}
    
    async def json_func():
        return json_data
    req.json = json_func
    return req


@pytest.mark.asyncio
async def test_unauthenticated_registration_rejected_401():
    """P0-01: An unauthenticated request must be immediately rejected with HTTP 401."""
    req = make_mock_request(json_data={"complainantName": "Anonymous"})
    with pytest.raises(HTTPException) as exc_info:
        await api_create_case(req)
    assert exc_info.value.status_code == 401
    assert "Authentication required" in exc_info.value.detail


@pytest.mark.asyncio
async def test_unauthenticated_with_station_code_cannot_bypass_auth():
    """P0-01: Supplying a valid station code without authentication MUST NOT bypass auth."""
    req = make_mock_request(json_data={
        "stationCode": "BGM-UDY-001",
        "complainantName": "Malicious Caller",
        "actAndSection": "BNS 303"
    })
    with pytest.raises(HTTPException) as exc_info:
        await api_create_case(req)
    assert exc_info.value.status_code == 401
    assert "Authentication required" in exc_info.value.detail


@pytest.mark.asyncio
async def test_unassigned_officer_registration_rejected_403(make_test_token):
    """P0-01: An officer with no assigned station must be rejected with HTTP 403."""
    # Token with empty stationCode
    token = make_test_token(station_code="", station_name="")
    req = make_mock_request(
        json_data={"complainantName": "Test Complainant"},
        auth_token=token
    )
    with patch("app.api.v1.auth_cases.HAS_DB", True):
        with patch("app.api.v1.auth_cases.AsyncSessionLocal") as mock_session_cls:
            mock_session = AsyncMock()
            mock_session_cls.return_value.__aenter__.return_value = mock_session

            with pytest.raises(HTTPException) as exc_info:
                await api_create_case(req)
            assert exc_info.value.status_code == 403
            assert "Officer must belong to a registered police station" in exc_info.value.detail


@pytest.mark.asyncio
async def test_cross_station_registration_rejected_403(make_test_token):
    """P0-01: An officer attempting to register a case for a different station is rejected."""
    # Officer belongs to BGM-UDY-001, but submits BGM-MAL-002 in payload
    token = make_test_token(station_code="BGM-UDY-001")
    req = make_mock_request(
        json_data={
            "stationCode": "BGM-MAL-002",
            "complainantName": "Cross Station Test"
        },
        auth_token=token
    )
    with patch("app.api.v1.auth_cases.HAS_DB", True):
        with patch("app.api.v1.auth_cases.AsyncSessionLocal") as mock_session_cls:
            mock_session = AsyncMock()
            mock_session_cls.return_value.__aenter__.return_value = mock_session

            with pytest.raises(HTTPException) as exc_info:
                await api_create_case(req)
            assert exc_info.value.status_code == 403
            assert "Cross-station registration is forbidden" in exc_info.value.detail


@pytest.mark.asyncio
async def test_authorized_officer_registration_succeeds(make_test_token, mock_station):
    """P0-01: An authorized officer can register a valid complaint and receive a reference number."""
    token = make_test_token(station_code="BGM-UDY-001")
    req = make_mock_request(
        json_data={
            "complainantName": "Ramesh Kumar",
            "complainantPhone": "9876543210",
            "actAndSection": "BNS 303(2)",
            "placeOfOccurrence": "Near Railway Station, Belagavi"
        },
        auth_token=token
    )

    with patch("app.api.v1.auth_cases.HAS_DB", True):
        with patch("app.api.v1.auth_cases.AsyncSessionLocal") as mock_session_cls:
            mock_session = AsyncMock()
            mock_session.add = MagicMock()
            mock_session_cls.return_value.__aenter__.return_value = mock_session

            # Mock finding the police station
            st_exec_mock = MagicMock()
            st_exec_mock.scalar_one_or_none.return_value = mock_station
            mock_session.execute.return_value = st_exec_mock

            # Mock reference number generation
            with patch("app.api.v1.auth_cases.generate_official_complaint_number", new_callable=AsyncMock) as mock_gen_ref:
                mock_gen_ref.return_value = "BGM-UDY-001/2026/000042"

                res = await api_create_case(req)

                assert res["status"] == "success"
                assert res["complaintReferenceNumber"] == "BGM-UDY-001/2026/000042"
                assert res["case"]["complaintReferenceNumber"] == "BGM-UDY-001/2026/000042"
                mock_session.commit.assert_awaited_once()
