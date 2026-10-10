"""
audio_tasks.py — REM-23: Asynchronous Audio Processing Router.

Provides HTTP endpoints to submit heavy audio processing jobs to the background worker pool,
poll job status, and retrieve station-scoped audio task results.
"""

from fastapi import APIRouter, HTTPException, Request, File, UploadFile, Form
from typing import Optional, List, Dict, Any

from app.api.v1.auth_cases import get_current_user_from_req
from app.core.audio_task_queue import AudioTaskManager, TaskStatus

router = APIRouter(prefix="/api/v1/audio/tasks", tags=["Asynchronous Audio Processing"])


@router.post("/preprocess", status_code=202)
async def create_audio_task(
    request: Request,
    file: UploadFile = File(...),
    apply_cleaning: bool = Form(True),
    workstation: str = Form("complaint")
):
    """
    Submits an audio file to the asynchronous background worker queue.
    Immediately returns 202 Accepted with a task_id and status URL.
    """
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to submit audio processing task.")

    if not file or not file.filename:
        raise HTTPException(status_code=400, detail="Missing required audio file.")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Empty audio file provided.")

    valid_workstations = {"complaint", "panchanama", "inquest", "witness"}
    target_workstation = workstation.lower().strip()
    if target_workstation not in valid_workstations:
        target_workstation = "complaint"

    manager = AudioTaskManager.get_instance()
    try:
        task = await manager.submit_task(
            file_bytes=content,
            filename=file.filename,
            apply_cleaning=apply_cleaning,
            user=user,
            workstation=target_workstation,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail="Failed to enqueue audio processing task.")

    return {
        "status": "accepted",
        "task_id": task.task_id,
        "task_status": task.status.value,
        "status_url": f"/api/v1/audio/tasks/{task.task_id}",
        "message": "Audio processing task queued successfully for background processing."
    }


@router.get("/{task_id}")
async def get_audio_task_status(task_id: str, request: Request):
    """
    Polls the status of an asynchronous audio processing task.
    Enforces strict station-isolation: officers cannot view other stations' tasks.
    """
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to view task status.")

    manager = AudioTaskManager.get_instance()
    task = await manager.get_task_for_user(task_id=task_id, user=user)
    if not task:
        # Check if task exists but belongs to another station (durable across Cloud Run instances)
        raw_task = await manager.get_raw_task(task_id)
        if raw_task:
            raise HTTPException(
                status_code=403,
                detail="Permission Denied: Cross-station audio task inspection is strictly forbidden."
            )
        raise HTTPException(status_code=404, detail="Audio task not found.")

    return {
        "status": "success",
        "task": task.to_dict()
    }


@router.get("")
async def list_station_audio_tasks(request: Request):
    """Lists recent audio processing tasks scoped to the authenticated officer's station."""
    user = get_current_user_from_req(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required to list audio tasks.")

    manager = AudioTaskManager.get_instance()
    tasks = await manager.list_tasks_for_user(user=user)
    return {
        "status": "success",
        "count": len(tasks),
        "tasks": [t.to_dict() for t in tasks]
    }
