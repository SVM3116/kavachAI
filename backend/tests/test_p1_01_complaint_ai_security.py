"""
Kavach AI — P1-01 Security Regression Tests
Verifies that:
1. Complaint AI endpoints (/generate_letter, /extract_fields, /amend_letter) require valid authentication (HTTP 401).
2. Missing or invalid credentials reject requests before consuming Vertex AI quota.
3. Cross-station amendment with an existing case reference is rejected (HTTP 403).
4. Authorized officers can invoke the AI endpoints using mocked responses.
5. AI services are NOT invoked when requests are rejected.
"""
import pytest
from unittest.mock import MagicMock, patch
from fastapi import HTTPException
from starlette.requests import Request
from starlette.datastructures import Headers

from app.api.v1.complaint import (
    generate_letter_endpoint,
    extract_fields_endpoint,
    amend_letter_endpoint,
    LetterRequestPayload,
    ExtractionPayload,
    AmendLetterPayload
)


def make_mock_request(auth_token: str = None) -> Request:
    raw_headers = {"content-type": "application/json"}
    if auth_token:
        raw_headers["authorization"] = f"Bearer {auth_token}"

    req = MagicMock(spec=Request)
    req.headers = Headers(raw_headers)
    req.cookies = {}
    req.query_params = {}
    return req


@pytest.mark.asyncio
async def test_generate_letter_unauthenticated_rejected_401():
    req = make_mock_request(auth_token=None)
    payload = LetterRequestPayload(transcript="Test statement in Kannada")

    with patch("services.generate_complaint_letter") as mock_ai:
        with pytest.raises(HTTPException) as exc_info:
            await generate_letter_endpoint(req, payload)
        assert exc_info.value.status_code == 401
        assert "Authentication required" in exc_info.value.detail
        mock_ai.assert_not_called()


@pytest.mark.asyncio
async def test_generate_letter_invalid_token_rejected_401():
    req = make_mock_request(auth_token="invalid-garbage-token")
    payload = LetterRequestPayload(transcript="Test statement in Kannada")

    with patch("services.generate_complaint_letter") as mock_ai:
        with pytest.raises(HTTPException) as exc_info:
            await generate_letter_endpoint(req, payload)
        assert exc_info.value.status_code == 401
        mock_ai.assert_not_called()


@pytest.mark.asyncio
async def test_extract_fields_unauthenticated_rejected_401():
    req = make_mock_request(auth_token=None)
    payload = ExtractionPayload(complaint_letter="Formal complaint petition text")

    with patch("services.extract_complaint_fields") as mock_ai:
        with pytest.raises(HTTPException) as exc_info:
            await extract_fields_endpoint(req, payload)
        assert exc_info.value.status_code == 401
        assert "Authentication required" in exc_info.value.detail
        mock_ai.assert_not_called()


@pytest.mark.asyncio
async def test_amend_letter_unauthenticated_rejected_401():
    req = make_mock_request(auth_token=None)
    payload = AmendLetterPayload(
        existing_letter="Existing formal petition",
        supplementary_transcript="Additional statements"
    )

    with patch("services.gemini_service._create_vertex_client") as mock_ai:
        with pytest.raises(HTTPException) as exc_info:
            await amend_letter_endpoint(req, payload)
        assert exc_info.value.status_code == 401
        assert "Authentication required" in exc_info.value.detail
        mock_ai.assert_not_called()


@pytest.mark.asyncio
async def test_generate_letter_authenticated_officer_succeeds(make_test_token):
    token = make_test_token(station_code="BGM-UDY-001")
    req = make_mock_request(auth_token=token)
    payload = LetterRequestPayload(
        transcript="Test complaint narrative",
        station_name="Udyambag Police Station",
        district_name="Belagavi City"
    )

    with patch("app.api.v1.complaint.generate_complaint_letter", return_value=("Generated Complaint Letter", "1. Fact one\n2. Fact two")):
        res = await generate_letter_endpoint(req, payload)
        assert res["status"] == "success"
        assert res["complaint_letter"] == "Generated Complaint Letter"
        assert "latency_seconds" in res


@pytest.mark.asyncio
async def test_extract_fields_authenticated_officer_succeeds(make_test_token):
    token = make_test_token(station_code="BGM-UDY-001")
    req = make_mock_request(auth_token=token)
    payload = ExtractionPayload(complaint_letter="Approved formal complaint text")

    mock_fields = {"complainant_name": "Ramesh", "act_section": "BNS 303"}
    with patch("app.api.v1.complaint.extract_complaint_fields", return_value=mock_fields):
        res = await extract_fields_endpoint(req, payload)
        assert res["status"] == "success"
        assert res["extracted_fields"] == mock_fields
        assert "latency_seconds" in res


@pytest.mark.asyncio
async def test_amend_letter_cross_station_rejected_403(make_test_token):
    token = make_test_token(station_code="BGM-UDY-001")
    req = make_mock_request(auth_token=token)
    payload = AmendLetterPayload(
        existing_letter="Existing formal letter",
        supplementary_transcript="Additional information",
        case_ref_no="KSP/BGM/MRK/2026/C-00001"
    )

    mock_complaint = MagicMock()
    mock_complaint.police_station_id = "11111111-1111-1111-1111-111111111111"

    mock_station = MagicMock()
    mock_station.station_code = "BGM-MRK-001"

    with patch("app.api.v1.auth_cases.find_complaint_by_ref", return_value=mock_complaint), \
         patch("app.core.database.AsyncSessionLocal") as mock_session_cls, \
         patch("services.gemini_service._create_vertex_client") as mock_ai:

        mock_session = MagicMock()
        mock_session_cls.return_value.__aenter__.return_value = mock_session
        mock_scalar = MagicMock()
        mock_scalar.scalar_one_or_none.return_value = mock_station

        async def mock_execute(stmt):
            return mock_scalar
        mock_session.execute = mock_execute

        with pytest.raises(HTTPException) as exc_info:
            await amend_letter_endpoint(req, payload)
        assert exc_info.value.status_code == 403
        assert "Cross-station" in exc_info.value.detail
        mock_ai.assert_not_called()
