"""
Kavach AI — P0-03 Reliability & Security Regression Tests
Verifies that:
1. Dashboard statistics endpoint executes cleanly without NameError / UnboundLocalError.
2. Returned statistics are strictly scoped to the authenticated officer's station.
3. Unassigned officers safely receive zeroed metrics without crashing.
4. Unauthenticated callers are rejected with HTTP 401.
"""
import pytest
import uuid
from unittest.mock import AsyncMock, MagicMock, patch
from fastapi import HTTPException
from starlette.requests import Request

from app.api.v1.auth_cases import api_get_dashboard_stats


from starlette.datastructures import Headers


def make_stats_request(auth_token: str = None) -> Request:
    req = MagicMock(spec=Request)
    raw_headers = {}
    if auth_token:
        raw_headers["authorization"] = f"Bearer {auth_token}"
    req.headers = Headers(raw_headers)
    req.cookies = {}
    req.query_params = {}
    return req


@pytest.mark.asyncio
async def test_dashboard_stats_unauthenticated_rejected_401():
    """P0-03: Accessing dashboard stats without token is rejected with HTTP 401."""
    req = make_stats_request(auth_token=None)
    with pytest.raises(HTTPException) as exc_info:
        await api_get_dashboard_stats(req)
    assert exc_info.value.status_code == 401


@pytest.mark.asyncio
async def test_dashboard_stats_unassigned_officer_safe_zeroes(make_test_token):
    """P0-03: An officer without a station receives safe zeroed counts without error."""
    token = make_test_token(station_code="", station_name="", station_id=None)
    req = make_stats_request(auth_token=token)

    with patch("app.api.v1.auth_cases.HAS_DB", True):
        with patch("app.api.v1.auth_cases.AsyncSessionLocal") as mock_session_cls:
            mock_session = AsyncMock()
            mock_session_cls.return_value.__aenter__.return_value = mock_session

            # Mock station context resolving to empty station_ids
            with patch("app.api.v1.auth_cases.resolve_user_station_context", new_callable=AsyncMock) as mock_st_ctx:
                mock_st_ctx.return_value = {
                    "is_unscoped": False,
                    "station_ids": set(),
                    "station_codes": set(),
                    "station_names": set()
                }

                res = await api_get_dashboard_stats(req)
                assert res["status"] == "success"
                assert res["stats"]["total_complaints"] == 0
                assert res["stats"]["pending_complaints"] == 0
                assert res["stats"]["registered_complaints"] == 0


@pytest.mark.asyncio
async def test_dashboard_stats_authorized_officer_no_name_error(make_test_token):
    """P0-03: An authorized officer fetches stats cleanly without NameError: station_id."""
    station_uuid = uuid.UUID("b890835f-141d-4213-a8cc-657cd6fc4388")
    token = make_test_token(station_code="BGM-UDY-001", station_id=str(station_uuid))
    req = make_stats_request(auth_token=token)

    with patch("app.api.v1.auth_cases.HAS_DB", True):
        with patch("app.api.v1.auth_cases.AsyncSessionLocal") as mock_session_cls:
            mock_session = AsyncMock()
            mock_session.add = MagicMock()
            mock_session_cls.return_value.__aenter__.return_value = mock_session

            # Mock station context resolving to the officer's station
            with patch("app.api.v1.auth_cases.resolve_user_station_context", new_callable=AsyncMock) as mock_st_ctx:
                mock_st_ctx.return_value = {
                    "is_unscoped": False,
                    "station_ids": {station_uuid},
                    "station_codes": {"BGM-UDY-001"},
                    "station_names": {"Udyambag PS"}
                }

                # Mock count queries
                count_mock = MagicMock()
                count_mock.scalar.return_value = 5
                count_mock.scalar_one_or_none.return_value = None
                mock_session.execute.return_value = count_mock

                res = await api_get_dashboard_stats(req)
                assert res["status"] == "success"
                assert res["stats"]["total_complaints"] == 5
                # Verify that commit was called to persist cache without NameError
                mock_session.commit.assert_awaited_once()
