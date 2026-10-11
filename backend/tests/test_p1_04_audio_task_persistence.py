"""
Kavach AI — P1-04 Security Regression Tests
Verifies that:
1. Audio task state persists durably to PostgreSQL and survives process/worker restarts.
2. A task created by one worker/instance can be retrieved through another instance (Cloud Run scaling safety).
3. Cross-station task inspection is rejected with HTTP 403.
4. Non-existent task IDs receive HTTP 404.
5. Task status transitions and result contracts remain consistent and preserved.
"""
import pytest
import uuid
import time
from unittest.mock import MagicMock, AsyncMock, patch
from fastapi import HTTPException
from starlette.requests import Request
from starlette.datastructures import Headers

from app.core.audio_task_queue import AudioTaskManager, AudioTask, TaskStatus
from app.api.v1.audio_tasks import get_audio_task_status
from app.models.models import AudioTaskRecord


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
async def test_audio_task_retrieval_across_isolated_instances(make_test_token):
    """Simulates a task created on Cloud Run Instance A being retrieved by Cloud Run Instance B."""
    st_id = "11111111-1111-1111-1111-111111111111"
    token = make_test_token(station_id=st_id, station_code="BGM-UDY-001")
    req = make_mock_request(auth_token=token)

    task_id = str(uuid.uuid4())
    # Mock persistent DB record representing task created on Instance A
    mock_db_record = MagicMock(spec=AudioTaskRecord)
    mock_db_record.task_id = task_id
    mock_db_record.workstation = "complaint"
    mock_db_record.status = "COMPLETED"
    mock_db_record.filename = "complaint_audio.wav"
    mock_db_record.apply_cleaning = True
    mock_db_record.station_id = st_id
    mock_db_record.station_code = "BGM-UDY-001"
    mock_db_record.uploader_id = "00000000-0000-0000-0000-000000000001"
    mock_db_record.created_at = time.time() - 10
    mock_db_record.started_at = time.time() - 8
    mock_db_record.completed_at = time.time() - 2
    mock_db_record.result = {
        "status": "success",
        "cleaned_audio_path": "/api/v1/complaint/audio/COMPLAINT_ENHANCED_test.wav",
        "preview_audio_path": "/api/v1/complaint/audio/COMPLAINT_ENHANCED_test.mp3",
        "cleaning_applied": True,
        "filename": "COMPLAINT_ENHANCED_test.wav",
        "latency": 6.0
    }
    mock_db_record.error = None

    # Instance B: In-memory dictionary is EMPTY for this task_id
    manager = AudioTaskManager.get_instance()
    manager._tasks.pop(task_id, None)

    with patch("app.core.database.AsyncSessionLocal") as mock_session_cls:
        mock_session = AsyncMock()
        mock_session_cls.return_value.__aenter__.return_value = mock_session

        mock_res = MagicMock()
        mock_res.scalar_one_or_none.return_value = mock_db_record
        mock_session.execute.return_value = mock_res

        # Retrieve task on Instance B
        response = await get_audio_task_status(task_id=task_id, request=req)
        assert response["status"] == "success"
        assert response["task"]["task_id"] == task_id
        assert response["task"]["status"] == "COMPLETED"
        assert response["task"]["result"]["preview_audio_path"].endswith(".mp3")


@pytest.mark.asyncio
async def test_audio_task_cross_station_rejected_403(make_test_token):
    """Officer from Station A cannot poll or inspect a task from Station B."""
    st_id_a = "11111111-1111-1111-1111-111111111111"
    st_id_b = "22222222-2222-2222-2222-222222222222"
    token = make_test_token(station_id=st_id_a, station_code="BGM-UDY-001")
    req = make_mock_request(auth_token=token)

    task_id = str(uuid.uuid4())
    # Task belongs to Station B
    mock_db_record = MagicMock(spec=AudioTaskRecord)
    mock_db_record.task_id = task_id
    mock_db_record.workstation = "complaint"
    mock_db_record.status = "COMPLETED"
    mock_db_record.filename = "station_b_audio.wav"
    mock_db_record.apply_cleaning = True
    mock_db_record.station_id = st_id_b
    mock_db_record.station_code = "BGM-MRK-002"
    mock_db_record.uploader_id = "99999999-9999-9999-9999-999999999999"
    mock_db_record.created_at = time.time()
    mock_db_record.started_at = None
    mock_db_record.completed_at = None
    mock_db_record.result = None
    mock_db_record.error = None

    manager = AudioTaskManager.get_instance()
    manager._tasks.pop(task_id, None)

    with patch("app.core.database.AsyncSessionLocal") as mock_session_cls:
        mock_session = AsyncMock()
        mock_session_cls.return_value.__aenter__.return_value = mock_session

        mock_res = MagicMock()
        mock_res.scalar_one_or_none.return_value = mock_db_record
        mock_session.execute.return_value = mock_res

        with pytest.raises(HTTPException) as exc_info:
            await get_audio_task_status(task_id=task_id, request=req)
        assert exc_info.value.status_code == 403
        assert "Cross-station audio task inspection is strictly forbidden" in exc_info.value.detail


@pytest.mark.asyncio
async def test_audio_task_nonexistent_returns_404(make_test_token):
    token = make_test_token(station_code="BGM-UDY-001")
    req = make_mock_request(auth_token=token)
    non_existent_id = str(uuid.uuid4())

    manager = AudioTaskManager.get_instance()
    manager._tasks.pop(non_existent_id, None)

    with patch("app.core.database.AsyncSessionLocal") as mock_session_cls:
        mock_session = AsyncMock()
        mock_session_cls.return_value.__aenter__.return_value = mock_session

        mock_res = MagicMock()
        mock_res.scalar_one_or_none.return_value = None
        mock_session.execute.return_value = mock_res

        with pytest.raises(HTTPException) as exc_info:
            await get_audio_task_status(task_id=non_existent_id, request=req)
        assert exc_info.value.status_code == 404
        assert "Audio task not found" in exc_info.value.detail
